import type { ArenaStyle, MatchFormat } from '../types/tournament';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const VALID_BRACKET_SIZES = new Set([2, 4, 8, 16, 32]);
const VALID_FORMATS = new Set<MatchFormat>(['BO1', 'BO2', 'BO3', 'BO5', 'BO7']);
const VALID_ARENA_STYLES = new Set<ArenaStyle>(['mpl', 'premier', 'laliga', 'champions']);

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export interface TournamentPayloadLike {
  id: unknown;
  ownerId: unknown;
  ownerUsername?: unknown;
  editorUids: unknown;
  editorUsernames: unknown;
  name: unknown;
  category: unknown;
  matchFormat: unknown;
  arenaStyle: unknown;
  eventDate?: unknown;
  logoUrl?: unknown;
  teamLogos?: unknown;
  teamCount: unknown;
  bracketSize: unknown;
  totalRounds: unknown;
  status: unknown;
  isPublic: unknown;
  championName?: unknown;
  teams: unknown;
  matches: unknown;
}

export function isValidDocumentId(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 128 && VALID_ID_REGEX.test(value);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

export function isValidUsername(value: unknown): value is string {
  return typeof value === 'string' && VALID_USERNAME_REGEX.test(value);
}

export function isSafeLogoUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 40000) return false;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed.length <= 500;
  }
  return /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[a-zA-Z0-9+/=]+$/.test(trimmed);
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function validateTournamentPayload(payload: TournamentPayloadLike): ValidationResult {
  if (!isValidDocumentId(payload.id)) {
    return { valid: false, error: 'ID turnamen tidak valid.' };
  }
  if (!isValidDocumentId(payload.ownerId)) {
    return { valid: false, error: 'ID pemilik tidak valid.' };
  }
  if (payload.ownerUsername !== undefined && !isValidUsername(payload.ownerUsername)) {
    return { valid: false, error: 'Username pemilik tidak valid.' };
  }
  if (!Array.isArray(payload.editorUids) || payload.editorUids.length > 10) {
    return { valid: false, error: 'Daftar kolaborator maksimal 10 akun.' };
  }
  for (const uid of payload.editorUids) {
    if (!isValidDocumentId(uid)) {
      return { valid: false, error: 'ID kolaborator tidak valid.' };
    }
  }
  if (!Array.isArray(payload.editorUsernames) || payload.editorUsernames.length > 10) {
    return { valid: false, error: 'Daftar username kolaborator maksimal 10.' };
  }
  for (const uname of payload.editorUsernames) {
    if (!isValidUsername(uname)) {
      return { valid: false, error: 'Format username kolaborator tidak valid.' };
    }
  }
  if (typeof payload.name !== 'string' || payload.name.trim().length < 2 || payload.name.length > 100) {
    return { valid: false, error: 'Nama turnamen harus antara 2 hingga 100 karakter.' };
  }
  if (typeof payload.category !== 'string' || payload.category.trim().length < 2 || payload.category.length > 50) {
    return { valid: false, error: 'Kategori turnamen harus antara 2 hingga 50 karakter.' };
  }
  if (typeof payload.matchFormat !== 'string' || !VALID_FORMATS.has(payload.matchFormat as MatchFormat)) {
    return { valid: false, error: 'Format pertandingan (BO1–BO7) tidak valid.' };
  }
  if (typeof payload.arenaStyle !== 'string' || !VALID_ARENA_STYLES.has(payload.arenaStyle as ArenaStyle)) {
    return { valid: false, error: 'Tema arena tidak valid.' };
  }
  if (
    (payload as { fillSystem?: unknown }).fillSystem !== undefined &&
    (payload as { fillSystem?: unknown }).fillSystem !== 'bye' &&
    (payload as { fillSystem?: unknown }).fillSystem !== 'playin'
  ) {
    return { valid: false, error: 'Sistem pengisian bracket (BYE / L vs L) tidak valid.' };
  }
  if (payload.eventDate !== undefined && (typeof payload.eventDate !== 'string' || payload.eventDate.length > 40)) {
    return { valid: false, error: 'Format tanggal turnamen tidak valid.' };
  }
  if (payload.logoUrl !== undefined && payload.logoUrl !== '' && !isSafeLogoUrl(payload.logoUrl)) {
    return { valid: false, error: 'Logo turnamen harus berupa URL https atau gambar terkompresi yang valid.' };
  }
  if (payload.teamLogos !== undefined) {
    if (typeof payload.teamLogos !== 'object' || payload.teamLogos === null || Array.isArray(payload.teamLogos)) {
      return { valid: false, error: 'Format logo tim tidak valid.' };
    }
    const entries = Object.entries(payload.teamLogos as Record<string, unknown>);
    if (entries.length > 32) {
      return { valid: false, error: 'Maksimal 32 logo tim.' };
    }
    for (const [k, v] of entries) {
      if (!/^\d{1,2}$/.test(k) || !isSafeLogoUrl(v)) {
        return { valid: false, error: 'Salah satu URL logo tim tidak valid.' };
      }
    }
  }
  if (
    typeof payload.teamCount !== 'number' ||
    !Number.isInteger(payload.teamCount) ||
    payload.teamCount < 2 ||
    payload.teamCount > 32
  ) {
    return { valid: false, error: 'Jumlah tim harus bilangan bulat antara 2 hingga 32.' };
  }
  if (typeof payload.bracketSize !== 'number' || !VALID_BRACKET_SIZES.has(payload.bracketSize)) {
    return { valid: false, error: 'Ukuran bracket harus 2, 4, 8, 16, atau 32.' };
  }
  if (
    typeof payload.totalRounds !== 'number' ||
    !Number.isInteger(payload.totalRounds) ||
    payload.totalRounds < 1 ||
    payload.totalRounds > 5
  ) {
    return { valid: false, error: 'Total ronde harus antara 1 hingga 5.' };
  }
  if (payload.status !== 'active' && payload.status !== 'completed' && payload.status !== 'archived') {
    return { valid: false, error: 'Status turnamen tidak valid.' };
  }
  if (typeof payload.isPublic !== 'boolean') {
    return { valid: false, error: 'Status akses publik tidak valid.' };
  }
  if (
    payload.championName !== undefined &&
    (typeof payload.championName !== 'string' || payload.championName.length > 80)
  ) {
    return { valid: false, error: 'Nama juara maksimal 80 karakter.' };
  }
  if (!Array.isArray(payload.teams) || payload.teams.length < 2 || payload.teams.length > 32) {
    return { valid: false, error: 'Daftar tim harus berisi 2 hingga 32 tim.' };
  }
  for (const team of payload.teams) {
    if (typeof team !== 'string' || team.trim().length === 0 || team.length > 80) {
      return { valid: false, error: 'Setiap nama tim harus 1 hingga 80 karakter.' };
    }
  }
  if (!Array.isArray(payload.matches) || payload.matches.length < 1 || payload.matches.length > 31) {
    return { valid: false, error: 'Jumlah pertandingan harus antara 1 hingga 31.' };
  }

  return { valid: true };
}
