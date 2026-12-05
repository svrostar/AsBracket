export type MatchSlotKey = 'teamA' | 'teamB';

export type MatchStatus = 'pending' | 'completed';

export type MatchFormat = 'BO1' | 'BO2' | 'BO3' | 'BO5' | 'BO7';

export type ArenaStyle = 'mpl' | 'premier' | 'laliga' | 'champions';

export interface BracketParticipant {
  name: string;
  seedIndex: number | null; // 0-based index into tournament.teams, null when TBD or BYE
  isBye: boolean;
}

export interface BracketMatch {
  id: string;
  round: number; // 1-indexed (1 = first round, totalRounds = Final)
  matchIndex: number; // 0-indexed within the round
  teamA: BracketParticipant | null;
  teamB: BracketParticipant | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerSlot: MatchSlotKey | null;
  status: MatchStatus;
  nextMatchId: string | null;
  nextMatchSlot: MatchSlotKey | null;
  scheduledAt?: string; // ISO local datetime string e.g. 2026-12-05T19:30
  matchFormat?: MatchFormat; // optional per-match override
}

export type TournamentStatus = 'active' | 'completed' | 'archived';

export interface LiveBroadcastMeta {
  active: boolean;
  broadcasterName: string;
  matchLabel?: string;
  mode?: 'screen' | 'scoreboard';
  updatedAtMs: number;
}

export interface LiveFrameData {
  tournamentId: string;
  active: boolean;
  broadcasterName: string;
  matchLabel?: string;
  frameData?: string;
  updatedAtMs?: number;
}

export type FillSystem = 'bye' | 'playin';

export interface Tournament {
  id: string;
  ownerId: string;
  ownerUsername?: string;
  editorUids: string[];
  editorUsernames: string[];
  name: string;
  category: string;
  matchFormat: MatchFormat;
  arenaStyle: ArenaStyle;
  fillSystem?: FillSystem;
  eventDate?: string;
  logoUrl?: string;
  teamLogos?: Record<string, string>;
  teamCount: number;
  bracketSize: number;
  totalRounds: number;
  status: TournamentStatus;
  isPublic: boolean;
  championName?: string;
  liveBroadcast?: LiveBroadcastMeta;
  teams: string[];
  matches: BracketMatch[];
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedAtMs?: number;
}

export interface PublicBracket {
  id: string;
  ownerId: string;
  ownerUsername?: string;
  name: string;
  category: string;
  matchFormat: MatchFormat;
  arenaStyle: ArenaStyle;
  fillSystem?: FillSystem;
  eventDate?: string;
  logoUrl?: string;
  teamLogos?: Record<string, string>;
  teamCount: number;
  bracketSize: number;
  totalRounds: number;
  status: TournamentStatus;
  isPublic: boolean;
  championName?: string;
  liveBroadcast?: LiveBroadcastMeta;
  teams: string[];
  matches: BracketMatch[];
  updatedAt?: unknown;
  updatedAtMs?: number;
}

export interface OrganizerProfile {
  uid: string;
  displayName: string;
  username?: string;
  email: string;
  photoURL?: string;
}
