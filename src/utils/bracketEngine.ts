import type { BracketMatch, BracketParticipant, MatchSlotKey, TournamentStatus } from '../types/tournament';

export function nextPowerOfTwo(count: number): number {
  if (count <= 2) return 2;
  if (count <= 4) return 4;
  if (count <= 8) return 8;
  if (count <= 16) return 16;
  return 32;
}

/**
 * Generates standard balanced tournament seed pairings for bracketSize (2..32).
 * Example for 8: [1, 8, 4, 5, 2, 7, 3, 6]
 * Ensures top seeds receive BYEs first and two BYEs never face each other.
 */
export function generateSeedOrder(bracketSize: number): number[] {
  let seeds = [1, 2];
  let currentSize = 2;
  while (currentSize < bracketSize) {
    const nextSize = currentSize * 2;
    const expanded: number[] = [];
    for (const seed of seeds) {
      expanded.push(seed, nextSize + 1 - seed);
    }
    seeds = expanded;
    currentSize = nextSize;
  }
  return seeds;
}

export function getRoundLabel(round: number, totalRounds: number): string {
  const roundsFromEnd = totalRounds - round;
  if (roundsFromEnd === 0) return 'Final';
  if (roundsFromEnd === 1) return 'Semifinal';
  if (roundsFromEnd === 2) return 'Perempat Final';
  if (roundsFromEnd === 3) return '16 Besar';
  if (roundsFromEnd === 4) return '32 Besar';
  return `Ronde ${round}`;
}

function cloneParticipant(participant: BracketParticipant | null): BracketParticipant | null {
  if (!participant) return null;
  return { ...participant };
}

function cloneMatches(matches: BracketMatch[]): BracketMatch[] {
  return matches.map((m) => ({
    ...m,
    teamA: cloneParticipant(m.teamA),
    teamB: cloneParticipant(m.teamB),
  }));
}

/**
 * Clears downstream slots starting from a given match when an upstream winner changes or is cleared.
 */
function clearDownstreamFrom(
  matchMap: Map<string, BracketMatch>,
  sourceMatch: BracketMatch
): void {
  if (!sourceMatch.nextMatchId || !sourceMatch.nextMatchSlot) return;
  const nextMatch = matchMap.get(sourceMatch.nextMatchId);
  if (!nextMatch) return;

  nextMatch[sourceMatch.nextMatchSlot] = null;
  nextMatch.scoreA = null;
  nextMatch.scoreB = null;
  nextMatch.winnerSlot = null;
  nextMatch.status = 'pending';

  clearDownstreamFrom(matchMap, nextMatch);
}

/**
 * Generates a full single-elimination bracket for 2 to 32 teams.
 * Automatically resolves Round 1 BYE matchups into Round 2.
 */
export function generateBracketMatches(
  rawTeams: string[],
  fillSystem: 'bye' | 'playin' = 'bye'
): {
  teams: string[];
  bracketSize: number;
  totalRounds: number;
  matches: BracketMatch[];
  fillSystem: 'bye' | 'playin';
} {
  if (rawTeams.length < 2 || rawTeams.length > 32) {
    throw new Error('Jumlah tim harus antara 2 hingga 32.');
  }

  const teams = rawTeams.map((t, idx) => {
    const trimmed = t.trim().slice(0, 80);
    return trimmed.length > 0 ? trimmed : `Tim ${idx + 1}`;
  });

  const bracketSize = nextPowerOfTwo(teams.length);
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = generateSeedOrder(bracketSize);

  const matches: BracketMatch[] = [];
  const matchMap = new Map<string, BracketMatch>();

  for (let round = 1; round <= totalRounds; round++) {
    const matchCount = bracketSize / Math.pow(2, round);
    for (let matchIndex = 0; matchIndex < matchCount; matchIndex++) {
      const id = `r${round}-m${matchIndex + 1}`;
      const nextRound = round + 1;
      const nextMatchId =
        round < totalRounds ? `r${nextRound}-m${Math.floor(matchIndex / 2) + 1}` : null;
      const nextMatchSlot: MatchSlotKey | null =
        round < totalRounds ? (matchIndex % 2 === 0 ? 'teamA' : 'teamB') : null;

      const match: BracketMatch = {
        id,
        round,
        matchIndex,
        teamA: null,
        teamB: null,
        scoreA: null,
        scoreB: null,
        winnerSlot: null,
        status: 'pending',
        nextMatchId,
        nextMatchSlot,
      };
      matches.push(match);
      matchMap.set(id, match);
    }
  }

  // Populate Round 1 with seeded teams and BYEs or L vs L
  const round1Count = bracketSize / 2;
  for (let i = 0; i < round1Count; i++) {
    const match = matchMap.get(`r1-m${i + 1}`)!;
    const seedA = seedOrder[i * 2];
    const seedB = seedOrder[i * 2 + 1];

    if (fillSystem === 'playin') {
      const teamIdxA = (seedA - 1) % teams.length;
      const teamIdxB = (seedB - 1) % teams.length;
      match.teamA = { name: teams[teamIdxA], seedIndex: teamIdxA, isBye: false };
      match.teamB = { name: teams[teamIdxB], seedIndex: teamIdxB, isBye: false };
    } else {
      match.teamA =
        seedA <= teams.length
          ? { name: teams[seedA - 1], seedIndex: seedA - 1, isBye: false }
          : { name: 'BYE', seedIndex: null, isBye: true };

      match.teamB =
        seedB <= teams.length
          ? { name: teams[seedB - 1], seedIndex: seedB - 1, isBye: false }
          : { name: 'BYE', seedIndex: null, isBye: true };

      // Auto-advance when paired against a BYE
      if (match.teamA && !match.teamA.isBye && match.teamB?.isBye) {
        match.winnerSlot = 'teamA';
        match.status = 'completed';
        if (match.nextMatchId && match.nextMatchSlot) {
          const nextMatch = matchMap.get(match.nextMatchId)!;
          nextMatch[match.nextMatchSlot] = cloneParticipant(match.teamA);
        }
      } else if (match.teamB && !match.teamB.isBye && match.teamA?.isBye) {
        match.winnerSlot = 'teamB';
        match.status = 'completed';
        if (match.nextMatchId && match.nextMatchSlot) {
          const nextMatch = matchMap.get(match.nextMatchId)!;
          nextMatch[match.nextMatchSlot] = cloneParticipant(match.teamB);
        }
      }
    }
  }

  return { teams, bracketSize, totalRounds, matches, fillSystem };
}

/**
 * Updates scores on a match and automatically advances the winner when scores are decisive.
 * If an earlier match winner changes or reverts to a tie, downstream matches are cleanly invalidated.
 */
export function applyMatchScore(
  currentMatches: BracketMatch[],
  matchId: string,
  scoreA: number | null,
  scoreB: number | null
): BracketMatch[] {
  const matches = cloneMatches(currentMatches);
  const matchMap = new Map<string, BracketMatch>(matches.map((m) => [m.id, m]));
  const match = matchMap.get(matchId);
  if (!match) {
    throw new Error('Pertandingan tidak ditemukan.');
  }
  if (!match.teamA || !match.teamB || match.teamA.isBye || match.teamB.isBye) {
    throw new Error('Pertandingan belum memiliki dua tim aktif.');
  }

  const normalizedA = scoreA === null ? null : Math.max(0, Math.floor(scoreA));
  const normalizedB = scoreB === null ? null : Math.max(0, Math.floor(scoreB));

  const previousWinnerSlot = match.winnerSlot;
  match.scoreA = normalizedA;
  match.scoreB = normalizedB;

  let nextWinnerSlot: MatchSlotKey | null = null;
  if (normalizedA !== null && normalizedB !== null && normalizedA !== normalizedB) {
    nextWinnerSlot = normalizedA > normalizedB ? 'teamA' : 'teamB';
  }

  if (nextWinnerSlot !== null) {
    match.winnerSlot = nextWinnerSlot;
    match.status = 'completed';
    const winnerParticipant = cloneParticipant(match[nextWinnerSlot]);

    if (previousWinnerSlot !== nextWinnerSlot) {
      clearDownstreamFrom(matchMap, match);
    }

    if (match.nextMatchId && match.nextMatchSlot) {
      const nextMatch = matchMap.get(match.nextMatchId);
      if (nextMatch) {
        nextMatch[match.nextMatchSlot] = winnerParticipant;
      }
    }
  } else {
    match.winnerSlot = null;
    match.status = 'pending';
    if (previousWinnerSlot !== null) {
      clearDownstreamFrom(matchMap, match);
    }
  }

  return matches;
}

/**
 * Renames a team by its 0-based seedIndex and propagates the new name across all rounds.
 */
export function renameTeamEverywhere(
  currentTeams: string[],
  currentMatches: BracketMatch[],
  seedIndex: number,
  rawNewName: string
): { teams: string[]; matches: BracketMatch[] } {
  if (seedIndex < 0 || seedIndex >= currentTeams.length) {
    throw new Error('Indeks tim tidak valid.');
  }
  const cleanName = rawNewName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama tim tidak boleh kosong.');
  }

  const teams = [...currentTeams];
  teams[seedIndex] = cleanName;

  const matches = cloneMatches(currentMatches);
  for (const match of matches) {
    if (match.teamA && !match.teamA.isBye && match.teamA.seedIndex === seedIndex) {
      match.teamA.name = cleanName;
    }
    if (match.teamB && !match.teamB.isBye && match.teamB.seedIndex === seedIndex) {
      match.teamB.name = cleanName;
    }
  }

  return { teams, matches };
}

/**
 * Shuffles team seed positions and generates a fresh bracket with reset scores.
 */
export function shuffleAndRegenerateBracket(
  currentTeams: string[],
  fillSystem: 'bye' | 'playin' = 'bye'
): {
  teams: string[];
  matches: BracketMatch[];
} {
  const shuffled = [...currentTeams];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const regenerated = generateBracketMatches(shuffled, fillSystem);
  return { teams: regenerated.teams, matches: regenerated.matches };
}

export function updateMatchScheduleAndFormat(
  currentMatches: BracketMatch[],
  matchId: string,
  scheduledAt?: string,
  matchFormat?: BracketMatch['matchFormat']
): BracketMatch[] {
  const matches = cloneMatches(currentMatches);
  const target = matches.find((m) => m.id === matchId);
  if (!target) {
    throw new Error('Pertandingan tidak ditemukan.');
  }
  if (scheduledAt && scheduledAt.trim()) {
    target.scheduledAt = scheduledAt.trim().slice(0, 40);
  } else {
    delete target.scheduledAt;
  }
  if (matchFormat) {
    target.matchFormat = matchFormat;
  } else {
    delete target.matchFormat;
  }
  return matches;
}

export function getTournamentOutcome(
  matches: BracketMatch[],
  totalRounds: number
): { status: TournamentStatus; championName?: string } {
  const finalMatch = matches.find((m) => m.round === totalRounds);
  if (finalMatch && finalMatch.status === 'completed' && finalMatch.winnerSlot) {
    const winner = finalMatch[finalMatch.winnerSlot];
    if (winner && !winner.isBye) {
      return { status: 'completed', championName: winner.name };
    }
  }
  return { status: 'active' };
}
