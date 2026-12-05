import { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import type {
  ArenaStyle,
  MatchFormat,
  OrganizerProfile,
  PublicBracket,
  Tournament,
} from './types/tournament';
import {
  createTournamentInFirestore,
  deleteTournamentInFirestore,
  generateTournamentId,
  saveTournamentBracketInFirestore,
  subscribeOrganizerTournaments,
  subscribePublicBracket,
  syncOrganizerProfile,
} from './services/tournamentService';
import { generateBracketMatches } from './utils/bracketEngine';
import { sanitizeText } from './utils/tournamentValidation';
import { createSandboxSeedTournaments } from './data/sandboxSeed';
import { LandingView } from './components/LandingView';
import { DashboardShell } from './components/DashboardShell';
import { CreateBracketModal } from './components/CreateBracketModal';
import { BracketView } from './components/BracketView';
import { PublicSpectatorView } from './components/PublicSpectatorView';
import { ShareBracketModal } from './components/ShareBracketModal';
import { UsernameSetupModal } from './components/UsernameSetupModal';

function isAutostartRequested(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function getSharedBracketIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('bracket');
  return id && id.trim().length > 0 ? id.trim() : null;
}

export default function App() {
  const [sharedBracketId, setSharedBracketId] = useState<string | null>(() =>
    getSharedBracketIdFromUrl()
  );
  const [publicBracket, setPublicBracket] = useState<PublicBracket | null>(null);
  const [publicStatus, setPublicStatus] = useState<
    'loading' | 'ready' | 'not-found' | 'private' | 'timeout'
  >('loading');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [organizerProfile, setOrganizerProfile] = useState<OrganizerProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [isSandbox, setIsSandbox] = useState<boolean>(() => isAutostartRequested());
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [antiLag, setAntiLag] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('asbracket_antilag') === '1';
    } catch {
      return false;
    }
  });

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(false);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [activeTournamentId, setActiveTournamentId] = useState<string | null>(null);
  const [shareTournamentId, setShareTournamentId] = useState<string | null>(null);
  const [previewPublicBracketId, setPreviewPublicBracketId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  if (runtimeError) {
    throw runtimeError;
  }

  const toggleAntiLag = () => {
    setAntiLag((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('asbracket_antilag', next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  // Subscribe to public share link (?bracket=<id>) without requiring login
  useEffect(() => {
    if (!sharedBracketId) return;
    setPublicStatus('loading');
    const unsubscribe = subscribePublicBracket(
      sharedBracketId,
      (data) => {
        setPublicBracket(data);
        setPublicStatus('ready');
      },
      (reason) => {
        setPublicBracket(null);
        setPublicStatus(reason);
      }
    );
    return unsubscribe;
  }, [sharedBracketId]);

  // Subscribe to Firebase Auth state & load organizer profile (including unique username)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setIsSandbox(false);
        setIsProfileLoading(true);
        void syncOrganizerProfile(user)
          .then((profile) => {
            setOrganizerProfile(profile);
            setIsProfileLoading(false);
          })
          .catch((err) => {
            setIsProfileLoading(false);
            setRuntimeError(err instanceof Error ? err : new Error(String(err)));
          });
      } else {
        setOrganizerProfile(null);
      }
    });
    return unsubscribe;
  }, []);

  // Load owned + collaborated Firestore tournaments when authenticated and username is ready
  useEffect(() => {
    if (!authReady || !firebaseUser || isSandbox || !organizerProfile?.username) return;
    setIsLoadingTournaments(true);
    const unsubscribe = subscribeOrganizerTournaments(
      firebaseUser.uid,
      (items) => {
        setTournaments(items);
        setIsLoadingTournaments(false);
      },
      (err) => {
        setIsLoadingTournaments(false);
        setRuntimeError(err);
      }
    );
    return unsubscribe;
  }, [authReady, firebaseUser, isSandbox, organizerProfile?.username]);

  // Load deterministic seed tournament in Sandbox Mode
  useEffect(() => {
    if (!isSandbox || firebaseUser) return;
    let cancelled = false;
    setIsLoadingTournaments(true);
    void createSandboxSeedTournaments().then((seeded) => {
      if (!cancelled) {
        setTournaments(seeded);
        setIsLoadingTournaments(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isSandbox, firebaseUser]);

  const clearShareParam = () => {
    setSharedBracketId(null);
    setPublicBracket(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('bracket');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setIsSandbox(false);
      clearShareParam();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('popup-closed-by-user')) {
        setAuthError('Jendela login Google ditutup sebelum selesai. Silakan coba lagi.');
      } else if (message.includes('popup-blocked')) {
        setAuthError('Popup login diblokir browser. Izinkan popup atau gunakan Mode Sandbox.');
      } else {
        setAuthError('Gagal masuk dengan Google. Pastikan koneksi internet stabil.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEnterSandbox = () => {
    setAuthError(null);
    clearShareParam();
    setActiveTournamentId(null);
    setIsSandbox(true);
  };

  const handleSignOut = async () => {
    setActiveTournamentId(null);
    if (isSandbox) {
      setIsSandbox(false);
      setTournaments([]);
      return;
    }
    await signOut(auth);
    setOrganizerProfile(null);
    setTournaments([]);
  };

  const handleCreateTournament = async (data: {
    name: string;
    category: string;
    matchFormat: MatchFormat;
    arenaStyle: ArenaStyle;
    fillSystem: 'bye' | 'playin';
    eventDate?: string;
    logoUrl?: string;
    teamLogos?: Record<string, string>;
    teamNames: string[];
  }) => {
    if (isSandbox) {
      const id = generateTournamentId();
      const generated = generateBracketMatches(data.teamNames, data.fillSystem);
      const created: Tournament = {
        id,
        ownerId: 'sandbox_organizer',
        ownerUsername: 'panitia_sandbox',
        editorUids: [],
        editorUsernames: [],
        name: sanitizeText(data.name, 100),
        category: sanitizeText(data.category, 50),
        matchFormat: data.matchFormat,
        arenaStyle: data.arenaStyle,
        fillSystem: data.fillSystem,
        ...(data.eventDate ? { eventDate: data.eventDate } : {}),
        ...(data.logoUrl ? { logoUrl: data.logoUrl } : {}),
        ...(data.teamLogos ? { teamLogos: data.teamLogos } : {}),
        teamCount: generated.teams.length,
        bracketSize: generated.bracketSize,
        totalRounds: generated.totalRounds,
        status: 'active',
        isPublic: true,
        teams: generated.teams,
        matches: generated.matches,
        updatedAtMs: Date.now(),
      };
      setTournaments((prev) => [created, ...prev]);
      setActiveTournamentId(created.id);
      return;
    }

    if (!firebaseUser) return;
    const created = await createTournamentInFirestore({
      ownerId: firebaseUser.uid,
      ownerUsername: organizerProfile?.username,
      isPublic: true,
      ...data,
    });
    setActiveTournamentId(created.id);
  };

  const handleUpdateTournament = async (updated: Tournament) => {
    if (isSandbox) {
      setTournaments((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      return;
    }
    if (!firebaseUser) return;
    await saveTournamentBracketInFirestore(updated, firebaseUser.uid);
  };

  const handleDeleteTournament = async (tournament: Tournament) => {
    if (activeTournamentId === tournament.id) {
      setActiveTournamentId(null);
    }
    if (isSandbox) {
      setTournaments((prev) => prev.filter((t) => t.id !== tournament.id));
      return;
    }
    await deleteTournamentInFirestore(tournament.id);
  };

  // Public Spectator Link Mode (?bracket=<id>) — accessible without login
  if (sharedBracketId) {
    return (
      <MotionConfig reducedMotion="user">
        <PublicSpectatorView
          bracket={publicBracket}
          status={publicStatus}
          isSandbox={false}
          antiLag={antiLag}
          onToggleAntiLag={toggleAntiLag}
          onExit={clearShareParam}
          onGoToOrganizerLogin={() => {
            clearShareParam();
          }}
        />
      </MotionConfig>
    );
  }

  if (!authReady && !isSandbox) {
    return (
      <div className="min-h-screen bg-[#070B16] text-slate-200 flex items-center justify-center">
        <div className="text-sm font-medium">Memuat AsBracket...</div>
      </div>
    );
  }

  const isAuthenticatedView = Boolean(firebaseUser) || isSandbox;

  if (!isAuthenticatedView) {
    return (
      <MotionConfig reducedMotion="user">
        <LandingView
          onGoogleSignIn={handleGoogleSignIn}
          onEnterSandbox={handleEnterSandbox}
          isSigningIn={isSigningIn}
          authError={authError}
        />
      </MotionConfig>
    );
  }

  // Enforce unique username setup immediately after Google Login
  if (firebaseUser && !isSandbox) {
    if (isProfileLoading || !organizerProfile) {
      return (
        <div className="min-h-screen bg-[#070B16] text-slate-200 flex items-center justify-center">
          <div className="text-sm font-medium">Memeriksa profil akun...</div>
        </div>
      );
    }
    if (!organizerProfile.username) {
      return (
        <UsernameSetupModal
          user={firebaseUser}
          onClaimed={(claimedUsername) =>
            setOrganizerProfile((prev) =>
              prev ? { ...prev, username: claimedUsername } : prev
            )
          }
          onSignOut={() => void handleSignOut()}
        />
      );
    }
  }

  const organizer: OrganizerProfile = firebaseUser
    ? organizerProfile!
    : {
        uid: 'sandbox_organizer',
        displayName: 'Penyelenggara Sandbox',
        username: 'panitia_sandbox',
        email: 'Mode Uji Coba Lokal',
      };

  const previewTournament = tournaments.find((t) => t.id === previewPublicBracketId) || null;
  if (previewTournament) {
    const projection: PublicBracket = {
      id: previewTournament.id,
      ownerId: previewTournament.ownerId,
      ownerUsername: previewTournament.ownerUsername,
      name: previewTournament.name,
      category: previewTournament.category,
      matchFormat: previewTournament.matchFormat,
      arenaStyle: previewTournament.arenaStyle,
      eventDate: previewTournament.eventDate,
      logoUrl: previewTournament.logoUrl,
      teamLogos: previewTournament.teamLogos,
      teamCount: previewTournament.teamCount,
      bracketSize: previewTournament.bracketSize,
      totalRounds: previewTournament.totalRounds,
      status: previewTournament.status,
      isPublic: previewTournament.isPublic ?? true,
      championName: previewTournament.championName,
      liveBroadcast: previewTournament.liveBroadcast,
      teams: previewTournament.teams,
      matches: previewTournament.matches,
    };
    return (
      <MotionConfig reducedMotion="user">
        <PublicSpectatorView
          bracket={projection}
          status="ready"
          isPreview={true}
          isSandbox={isSandbox}
          antiLag={antiLag}
          onToggleAntiLag={toggleAntiLag}
          onExit={() => setPreviewPublicBracketId(null)}
        />
      </MotionConfig>
    );
  }

  const activeTournament = tournaments.find((t) => t.id === activeTournamentId) || null;
  const shareModalTournament = tournaments.find((t) => t.id === shareTournamentId) || null;

  return (
    <MotionConfig reducedMotion="user">
      {activeTournament ? (
        <BracketView
          key={activeTournament.id}
          tournament={activeTournament}
          currentUid={organizer.uid}
          currentUsername={organizer.username || 'panitia'}
          isSandbox={isSandbox}
          antiLag={antiLag}
          onToggleAntiLag={toggleAntiLag}
          onBackToDashboard={() => setActiveTournamentId(null)}
          onUpdateTournament={handleUpdateTournament}
        />
      ) : (
        <DashboardShell
          organizer={organizer}
          isSandbox={isSandbox}
          antiLag={antiLag}
          onToggleAntiLag={toggleAntiLag}
          tournaments={tournaments}
          isLoading={isLoadingTournaments}
          onCreateNew={() => setShowCreateModal(true)}
          onOpenTournament={(t) => setActiveTournamentId(t.id)}
          onShareTournament={(t) => setShareTournamentId(t.id)}
          onDeleteTournament={handleDeleteTournament}
          onSignOut={handleSignOut}
          onSwitchToGoogle={isSandbox ? handleGoogleSignIn : undefined}
        />
      )}

      {shareModalTournament && (
        <ShareBracketModal
          isOpen={true}
          tournament={shareModalTournament}
          isSandbox={isSandbox}
          onClose={() => setShareTournamentId(null)}
          onTogglePublic={async (nextPublic) => {
            await handleUpdateTournament({
              ...shareModalTournament,
              isPublic: nextPublic,
              updatedAtMs: Date.now(),
            });
          }}
          onPreviewSpectator={() => setPreviewPublicBracketId(shareModalTournament.id)}
        />
      )}

      <CreateBracketModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateTournament}
      />
    </MotionConfig>
  );
}
