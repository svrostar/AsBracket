import type { User } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ArenaStyle,
  LiveFrameData,
  MatchFormat,
  OrganizerProfile,
  PublicBracket,
  Tournament,
} from '../types/tournament';
import { generateBracketMatches } from '../utils/bracketEngine';
import {
  isValidDocumentId,
  isValidUsername,
  normalizeUsername,
  sanitizeText,
  validateTournamentPayload,
} from '../utils/tournamentValidation';

export function generateTournamentId(): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `tr_${Date.now()}_${randomPart}`;
}

export async function syncOrganizerProfile(user: User): Promise<OrganizerProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const existingSnap = await getDoc(userRef);
    const displayName = sanitizeText(
      user.displayName || user.email?.split('@')[0] || 'Penyelenggara',
      100
    );
    const email = sanitizeText(user.email || 'user@example.com', 200);
    const photoURL = user.photoURL ? sanitizeText(user.photoURL, 500) : undefined;

    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        displayName,
        email,
        photoURL,
      };
    }

    const existingData = existingSnap.data() as { username?: string };
    await updateDoc(userRef, {
      displayName,
      email,
      ...(photoURL ? { photoURL } : {}),
      updatedAt: serverTimestamp(),
    });
    return {
      uid: user.uid,
      displayName,
      username: existingData.username,
      email,
      photoURL,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkUsernameAvailability(rawUsername: string): Promise<{
  normalized: string;
  valid: boolean;
  available: boolean;
  message?: string;
}> {
  const normalized = normalizeUsername(rawUsername);
  if (!isValidUsername(normalized)) {
    return {
      normalized,
      valid: false,
      available: false,
      message: 'Username harus 3–24 karakter (huruf kecil, angka, atau garis bawah _).',
    };
  }
  const snap = await getDoc(doc(db, 'usernames', normalized));
  if (snap.exists()) {
    return {
      normalized,
      valid: true,
      available: false,
      message: `Username @${normalized} sudah dipakai pengguna lain.`,
    };
  }
  return {
    normalized,
    valid: true,
    available: true,
  };
}

export async function claimUniqueUsername(user: User, rawUsername: string): Promise<string> {
  const normalized = normalizeUsername(rawUsername);
  if (!isValidUsername(normalized)) {
    throw new Error('Username harus 3–24 karakter (huruf kecil, angka, atau _).');
  }

  const displayName = sanitizeText(
    user.displayName || user.email?.split('@')[0] || normalized,
    100
  );
  const email = sanitizeText(user.email || 'user@example.com', 200);
  const photoURL = user.photoURL ? sanitizeText(user.photoURL, 500) : undefined;

  const unameRef = doc(db, 'usernames', normalized);
  const userRef = doc(db, 'users', user.uid);

  await runTransaction(db, async (tx) => {
    const unameSnap = await tx.get(unameRef);
    if (unameSnap.exists()) {
      throw new Error(`Username @${normalized} sudah dipakai pengguna lain. Silakan pilih username lain.`);
    }
    const userSnap = await tx.get(userRef);
    if (userSnap.exists() && (userSnap.data() as { username?: string }).username) {
      throw new Error('Akun ini sudah memiliki username terdaftar.');
    }

    tx.set(unameRef, {
      username: normalized,
      uid: user.uid,
      displayName,
      createdAt: serverTimestamp(),
    });

    if (userSnap.exists()) {
      tx.update(userRef, {
        username: normalized,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.set(userRef, {
        uid: user.uid,
        displayName,
        username: normalized,
        email,
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });

  return normalized;
}

export async function lookupUserByUsername(
  rawUsername: string
): Promise<{ uid: string; username: string; displayName: string } | null> {
  const normalized = normalizeUsername(rawUsername);
  if (!isValidUsername(normalized)) {
    throw new Error('Format username tidak valid (gunakan 3–24 karakter a-z, 0-9, _).');
  }
  const snap = await getDoc(doc(db, 'usernames', normalized));
  if (!snap.exists()) return null;
  const data = snap.data() as { uid: string; username: string; displayName: string };
  return data;
}

function normalizeTournamentDoc(docId: string, raw: Record<string, unknown>): Tournament {
  const data = raw as Partial<Tournament> & { updatedAt?: { toMillis?: () => number } };
  const updatedAtMs =
    typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : Date.now();
  return {
    ...(data as Tournament),
    id: docId,
    editorUids: Array.isArray(data.editorUids) ? data.editorUids : [],
    editorUsernames: Array.isArray(data.editorUsernames) ? data.editorUsernames : [],
    matchFormat: (data.matchFormat as MatchFormat) || 'BO3',
    arenaStyle: (data.arenaStyle as ArenaStyle) || 'mpl',
    isPublic: data.isPublic ?? true,
    updatedAtMs,
  };
}

export function subscribeOrganizerTournaments(
  uid: string,
  onData: (tournaments: Tournament[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'tournaments';
  const ownedMap = new Map<string, Tournament>();
  const sharedMap = new Map<string, Tournament>();

  const emitMerged = () => {
    const merged = new Map<string, Tournament>();
    for (const [id, item] of sharedMap.entries()) {
      merged.set(id, item);
    }
    for (const [id, item] of ownedMap.entries()) {
      merged.set(id, item);
    }
    const list = Array.from(merged.values()).sort(
      (a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0)
    );
    onData(list);
  };

  const ownedQuery = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  const sharedQuery = query(
    collection(db, path),
    where('editorUids', 'array-contains', uid),
    limit(50)
  );

  const unsubOwned = onSnapshot(
    ownedQuery,
    (snapshot) => {
      ownedMap.clear();
      for (const docSnap of snapshot.docs) {
        ownedMap.set(docSnap.id, normalizeTournamentDoc(docSnap.id, docSnap.data()));
      }
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubShared = onSnapshot(
    sharedQuery,
    (snapshot) => {
      sharedMap.clear();
      for (const docSnap of snapshot.docs) {
        sharedMap.set(docSnap.id, normalizeTournamentDoc(docSnap.id, docSnap.data()));
      }
      emitMerged();
    },
    (error) => {
      console.warn('Shared tournaments listener warning:', error.message);
    }
  );

  return () => {
    unsubOwned();
    unsubShared();
  };
}

export function subscribePublicBracket(
  tournamentId: string,
  onData: (bracket: PublicBracket) => void,
  onUnavailable: (reason: 'not-found' | 'private' | 'timeout') => void
): Unsubscribe {
  if (!isValidDocumentId(tournamentId)) {
    onUnavailable('not-found');
    return () => {};
  }

  let settled = false;
  const timeoutId = window.setTimeout(() => {
    if (!settled) {
      settled = true;
      onUnavailable('timeout');
    }
  }, 8000);

  const docRef = doc(db, 'public_brackets', tournamentId);
  const unsubscribe = onSnapshot(
    docRef,
    (snap) => {
      settled = true;
      window.clearTimeout(timeoutId);
      if (!snap.exists()) {
        onUnavailable('not-found');
        return;
      }
      const data = snap.data() as PublicBracket & { updatedAt?: { toMillis?: () => number } };
      if (!data.isPublic) {
        onUnavailable('private');
        return;
      }
      const updatedAtMs =
        typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : Date.now();
      onData({
        ...data,
        matchFormat: data.matchFormat || 'BO3',
        arenaStyle: data.arenaStyle || 'mpl',
        id: snap.id,
        updatedAtMs,
      });
    },
    (error) => {
      settled = true;
      window.clearTimeout(timeoutId);
      console.warn('Public bracket subscription unavailable:', error.message);
      onUnavailable('private');
    }
  );

  return () => {
    window.clearTimeout(timeoutId);
    unsubscribe();
  };
}

export interface CreateTournamentParams {
  ownerId: string;
  ownerUsername?: string;
  name: string;
  category: string;
  matchFormat: MatchFormat;
  arenaStyle: ArenaStyle;
  fillSystem?: 'bye' | 'playin';
  eventDate?: string;
  logoUrl?: string;
  teamLogos?: Record<string, string>;
  teamNames: string[];
  isPublic?: boolean;
}

export async function createTournamentInFirestore(
  params: CreateTournamentParams
): Promise<Tournament> {
  const id = generateTournamentId();
  const cleanName = sanitizeText(params.name, 100);
  const cleanCategory = sanitizeText(params.category, 50);
  const isPublic = params.isPublic ?? true;
  const fillSystem = params.fillSystem || 'bye';

  const generated = generateBracketMatches(params.teamNames, fillSystem);
  const payload: Tournament = {
    id,
    ownerId: params.ownerId,
    ...(params.ownerUsername ? { ownerUsername: params.ownerUsername } : {}),
    editorUids: [],
    editorUsernames: [],
    name: cleanName,
    category: cleanCategory,
    matchFormat: params.matchFormat,
    arenaStyle: params.arenaStyle,
    fillSystem,
    ...(params.eventDate ? { eventDate: sanitizeText(params.eventDate, 40) } : {}),
    ...(params.logoUrl ? { logoUrl: params.logoUrl } : {}),
    ...(params.teamLogos && Object.keys(params.teamLogos).length > 0
      ? { teamLogos: params.teamLogos }
      : {}),
    teamCount: generated.teams.length,
    bracketSize: generated.bracketSize,
    totalRounds: generated.totalRounds,
    status: 'active',
    isPublic,
    teams: generated.teams,
    matches: generated.matches,
  };

  const validation = validateTournamentPayload(payload);
  if (!validation.valid) {
    throw new Error(validation.error || 'Data turnamen tidak valid.');
  }

  const path = `tournaments/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournaments', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const publicDoc: Record<string, unknown> = {
      id,
      ownerId: params.ownerId,
      ...(params.ownerUsername ? { ownerUsername: params.ownerUsername } : {}),
      name: cleanName,
      category: cleanCategory,
      matchFormat: params.matchFormat,
      arenaStyle: params.arenaStyle,
      ...(params.eventDate ? { eventDate: sanitizeText(params.eventDate, 40) } : {}),
      ...(params.logoUrl ? { logoUrl: params.logoUrl } : {}),
      ...(params.teamLogos && Object.keys(params.teamLogos).length > 0
        ? { teamLogos: params.teamLogos }
        : {}),
      teamCount: generated.teams.length,
      bracketSize: generated.bracketSize,
      totalRounds: generated.totalRounds,
      status: 'active',
      isPublic,
      teams: generated.teams,
      matches: generated.matches,
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'public_brackets', id), publicDoc);
    await batch.commit();
    return {
      ...payload,
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveTournamentBracketInFirestore(
  tournament: Tournament,
  actingUid: string
): Promise<void> {
  const isOwner = tournament.ownerId === actingUid;
  const isPublic = tournament.isPublic ?? true;
  const validation = validateTournamentPayload({ ...tournament, isPublic });
  if (!validation.valid) {
    throw new Error(validation.error || 'Data turnamen tidak valid.');
  }

  const path = `tournaments/${tournament.id}`;
  const cleanName = sanitizeText(tournament.name, 100);
  const cleanCategory = sanitizeText(tournament.category, 50);
  const cleanTeams = tournament.teams.map((t) => sanitizeText(t, 80));

  const sharedFields: Record<string, unknown> = {
    name: cleanName,
    category: cleanCategory,
    matchFormat: tournament.matchFormat,
    arenaStyle: tournament.arenaStyle,
    eventDate: tournament.eventDate ? sanitizeText(tournament.eventDate, 40) : deleteField(),
    logoUrl: tournament.logoUrl ? tournament.logoUrl : deleteField(),
    teamLogos:
      tournament.teamLogos && Object.keys(tournament.teamLogos).length > 0
        ? tournament.teamLogos
        : deleteField(),
    teams: cleanTeams,
    matches: tournament.matches,
    status: tournament.status,
    championName: tournament.championName ? sanitizeText(tournament.championName, 80) : deleteField(),
    liveBroadcast: tournament.liveBroadcast ? tournament.liveBroadcast : deleteField(),
    updatedAt: serverTimestamp(),
  };

  try {
    const publicRef = doc(db, 'public_brackets', tournament.id);
    const publicSnap = await getDoc(publicRef);

    const batch = writeBatch(db);
    batch.update(doc(db, 'tournaments', tournament.id), {
      ...sharedFields,
      ...(isOwner
        ? {
            isPublic,
            editorUids: tournament.editorUids,
            editorUsernames: tournament.editorUsernames,
          }
        : {}),
    });

    if (publicSnap.exists()) {
      batch.update(publicRef, {
        ...sharedFields,
        ...(isOwner ? { isPublic } : {}),
      });
    } else if (isOwner) {
      batch.set(publicRef, {
        id: tournament.id,
        ownerId: tournament.ownerId,
        ...(tournament.ownerUsername ? { ownerUsername: tournament.ownerUsername } : {}),
        name: cleanName,
        category: cleanCategory,
        matchFormat: tournament.matchFormat,
        arenaStyle: tournament.arenaStyle,
        ...(tournament.eventDate ? { eventDate: sanitizeText(tournament.eventDate, 40) } : {}),
        ...(tournament.logoUrl ? { logoUrl: tournament.logoUrl } : {}),
        ...(tournament.teamLogos && Object.keys(tournament.teamLogos).length > 0
          ? { teamLogos: tournament.teamLogos }
          : {}),
        teamCount: tournament.teamCount,
        bracketSize: tournament.bracketSize,
        totalRounds: tournament.totalRounds,
        status: tournament.status,
        isPublic,
        ...(tournament.championName
          ? { championName: sanitizeText(tournament.championName, 80) }
          : {}),
        ...(tournament.liveBroadcast ? { liveBroadcast: tournament.liveBroadcast } : {}),
        teams: cleanTeams,
        matches: tournament.matches,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function publishLiveFrameToFirestore(payload: LiveFrameData): Promise<void> {
  if (!isValidDocumentId(payload.tournamentId)) return;
  const frameRef = doc(db, 'live_frames', payload.tournamentId);
  try {
    await setDoc(frameRef, {
      tournamentId: payload.tournamentId,
      active: payload.active,
      broadcasterName: sanitizeText(payload.broadcasterName || 'Penyelenggara', 60),
      ...(payload.matchLabel ? { matchLabel: sanitizeText(payload.matchLabel, 120) } : {}),
      ...(payload.frameData ? { frameData: payload.frameData.slice(0, 65000) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Live frame publish skipped:', err instanceof Error ? err.message : String(err));
  }
}

export function subscribeLiveFrame(
  tournamentId: string,
  onFrame: (frame: LiveFrameData | null) => void
): Unsubscribe {
  if (!isValidDocumentId(tournamentId)) return () => {};
  return onSnapshot(
    doc(db, 'live_frames', tournamentId),
    (snap) => {
      if (!snap.exists()) {
        onFrame(null);
        return;
      }
      const data = snap.data() as LiveFrameData & { updatedAt?: { toMillis?: () => number } };
      const updatedAtMs =
        typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : Date.now();
      onFrame({ ...data, updatedAtMs });
    },
    () => {
      onFrame(null);
    }
  );
}

export async function deleteTournamentInFirestore(tournamentId: string): Promise<void> {
  const path = `tournaments/${tournamentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'tournaments', tournamentId));
    batch.delete(doc(db, 'public_brackets', tournamentId));
    batch.delete(doc(db, 'live_frames', tournamentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
