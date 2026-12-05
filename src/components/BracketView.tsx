import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CalendarClock,
  Gauge,
  ImagePlus,
  Moon,
  Pencil,
  RotateCcw,
  Share2,
  Shuffle,
  Sun,
  Trophy,
  UserPlus,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ArenaStyle,
  BracketMatch,
  MatchFormat,
  PublicBracket,
  Tournament,
} from '../types/tournament';
import {
  applyMatchScore,
  generateBracketMatches,
  getRoundLabel,
  getTournamentOutcome,
  renameTeamEverywhere,
  shuffleAndRegenerateBracket,
  updateMatchScheduleAndFormat,
} from '../utils/bracketEngine';
import { compressLogoFile, formatScheduleLabel } from '../utils/logoHelper';
import { BracketTree } from './BracketTree';
import { CollaboratorModal } from './CollaboratorModal';
import { ARENA_STYLES, EsportsArenaBackdrop } from './EsportsArenaBackdrop';
import { LiveBroadcastPanel } from './LiveBroadcastPanel';
import { LogoAvatar } from './LogoAvatar';
import { MatchEditModal } from './MatchEditModal';
import { PublicSpectatorView } from './PublicSpectatorView';
import { ShareBracketModal } from './ShareBracketModal';
import { TeamRosterDrawer } from './TeamRosterDrawer';

interface BracketViewProps {
  tournament: Tournament;
  currentUid: string;
  currentUsername: string;
  isSandbox: boolean;
  antiLag: boolean;
  onToggleAntiLag: () => void;
  onBackToDashboard: () => void;
  onUpdateTournament: (updated: Tournament) => Promise<void>;
}

const FORMAT_OPTIONS: MatchFormat[] = ['BO1', 'BO2', 'BO3', 'BO5', 'BO7'];

export const BracketView: React.FC<BracketViewProps> = ({
  tournament,
  currentUid,
  currentUsername,
  isSandbox,
  antiLag,
  onToggleAntiLag,
  onBackToDashboard,
  onUpdateTournament,
}) => {
  const [zoom, setZoom] = useState(1);
  const [arenaTheme, setArenaTheme] = useState<'esports' | 'light'>('esports');
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCollabModal, setShowCollabModal] = useState(false);
  const [isSpectatorPreview, setIsSpectatorPreview] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<BracketMatch | null>(null);
  const [showRosterDrawer, setShowRosterDrawer] = useState(false);
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [metaName, setMetaName] = useState(tournament.name);
  const [metaCategory, setMetaCategory] = useState(tournament.category);
  const [metaFormat, setMetaFormat] = useState<MatchFormat>(tournament.matchFormat);
  const [metaEventDate, setMetaEventDate] = useState(tournament.eventDate || '');
  const [actionError, setActionError] = useState<string | null>(null);

  const isDark = arenaTheme === 'esports';
  const isOwner = isSandbox || tournament.ownerId === currentUid;
  const isCollaborator = tournament.editorUids.includes(currentUid);
  const canEdit = isOwner || isCollaborator;

  if (isSpectatorPreview) {
    const projection: PublicBracket = {
      id: tournament.id,
      ownerId: tournament.ownerId,
      ownerUsername: tournament.ownerUsername,
      name: tournament.name,
      category: tournament.category,
      matchFormat: tournament.matchFormat,
      arenaStyle: tournament.arenaStyle,
      eventDate: tournament.eventDate,
      logoUrl: tournament.logoUrl,
      teamLogos: tournament.teamLogos,
      teamCount: tournament.teamCount,
      bracketSize: tournament.bracketSize,
      totalRounds: tournament.totalRounds,
      status: tournament.status,
      isPublic: tournament.isPublic ?? true,
      championName: tournament.championName,
      liveBroadcast: tournament.liveBroadcast,
      teams: tournament.teams,
      matches: tournament.matches,
    };
    return (
      <PublicSpectatorView
        bracket={projection}
        status="ready"
        isPreview={true}
        isSandbox={isSandbox}
        antiLag={antiLag}
        onToggleAntiLag={onToggleAntiLag}
        onExit={() => setIsSpectatorPreview(false)}
      />
    );
  }

  const handleSaveMatch = async (payload: {
    matchId: string;
    scoreA: number | null;
    scoreB: number | null;
    scheduledAt?: string;
    matchFormat?: MatchFormat;
    renameTeamA?: { seedIndex: number; newName: string };
    renameTeamB?: { seedIndex: number; newName: string };
    logoTeamA?: { seedIndex: number; logoUrl: string };
    logoTeamB?: { seedIndex: number; logoUrl: string };
  }) => {
    setActionError(null);
    let nextTeams = [...tournament.teams];
    let nextMatches = [...tournament.matches];
    const nextLogos: Record<string, string> = { ...(tournament.teamLogos || {}) };

    if (payload.renameTeamA) {
      const res = renameTeamEverywhere(
        nextTeams,
        nextMatches,
        payload.renameTeamA.seedIndex,
        payload.renameTeamA.newName
      );
      nextTeams = res.teams;
      nextMatches = res.matches;
    }

    if (payload.renameTeamB) {
      const res = renameTeamEverywhere(
        nextTeams,
        nextMatches,
        payload.renameTeamB.seedIndex,
        payload.renameTeamB.newName
      );
      nextTeams = res.teams;
      nextMatches = res.matches;
    }

    if (payload.logoTeamA) {
      if (payload.logoTeamA.logoUrl) {
        nextLogos[String(payload.logoTeamA.seedIndex)] = payload.logoTeamA.logoUrl;
      } else {
        delete nextLogos[String(payload.logoTeamA.seedIndex)];
      }
    }

    if (payload.logoTeamB) {
      if (payload.logoTeamB.logoUrl) {
        nextLogos[String(payload.logoTeamB.seedIndex)] = payload.logoTeamB.logoUrl;
      } else {
        delete nextLogos[String(payload.logoTeamB.seedIndex)];
      }
    }

    nextMatches = updateMatchScheduleAndFormat(
      nextMatches,
      payload.matchId,
      payload.scheduledAt,
      payload.matchFormat
    );

    const targetMatch = nextMatches.find((m) => m.id === payload.matchId);
    const hasTwoTeams = Boolean(
      targetMatch?.teamA &&
        targetMatch?.teamB &&
        !targetMatch.teamA.isBye &&
        !targetMatch.teamB.isBye
    );
    if (hasTwoTeams) {
      nextMatches = applyMatchScore(nextMatches, payload.matchId, payload.scoreA, payload.scoreB);
    }

    const outcome = getTournamentOutcome(nextMatches, tournament.totalRounds);
    await onUpdateTournament({
      ...tournament,
      teams: nextTeams,
      teamLogos: nextLogos,
      matches: nextMatches,
      status: outcome.status,
      ...(outcome.championName ? { championName: outcome.championName } : { championName: undefined }),
      updatedAtMs: Date.now(),
    });
  };

  const handleSaveAllTeams = async (
    updatedTeams: string[],
    updatedLogos: Record<string, string>
  ) => {
    setActionError(null);
    let nextTeams = [...tournament.teams];
    let nextMatches = [...tournament.matches];

    for (let i = 0; i < updatedTeams.length; i++) {
      if (updatedTeams[i] !== nextTeams[i]) {
        const res = renameTeamEverywhere(nextTeams, nextMatches, i, updatedTeams[i]);
        nextTeams = res.teams;
        nextMatches = res.matches;
      }
    }

    const outcome = getTournamentOutcome(nextMatches, tournament.totalRounds);
    await onUpdateTournament({
      ...tournament,
      teams: nextTeams,
      teamLogos: updatedLogos,
      matches: nextMatches,
      status: outcome.status,
      ...(outcome.championName ? { championName: outcome.championName } : { championName: undefined }),
      updatedAtMs: Date.now(),
    });
  };

  const handleShuffleSeed = async () => {
    setActionError(null);
    try {
      const zipped = tournament.teams.map((t, idx) => ({
        name: t,
        logo: tournament.teamLogos?.[String(idx)],
      }));
      const shuffled = shuffleAndRegenerateBracket(tournament.teams);
      // Remap teamLogos to match new seed positions by team name
      const nextLogos: Record<string, string> = {};
      shuffled.teams.forEach((teamName, newIdx) => {
        const found = zipped.find((z) => z.name === teamName && z.logo);
        if (found?.logo) nextLogos[String(newIdx)] = found.logo;
      });
      await onUpdateTournament({
        ...tournament,
        teams: shuffled.teams,
        teamLogos: nextLogos,
        matches: shuffled.matches,
        status: 'active',
        championName: undefined,
        updatedAtMs: Date.now(),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengacak seed.');
    }
  };

  const handleResetScores = async () => {
    setActionError(null);
    try {
      const fresh = generateBracketMatches(tournament.teams);
      await onUpdateTournament({
        ...tournament,
        matches: fresh.matches,
        status: 'active',
        championName: undefined,
        updatedAtMs: Date.now(),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mereset skor.');
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (metaName.trim().length < 2) return;
    await onUpdateTournament({
      ...tournament,
      name: metaName.trim(),
      category: metaCategory.trim() || tournament.category,
      matchFormat: metaFormat,
      eventDate: metaEventDate.trim() || undefined,
      updatedAtMs: Date.now(),
    });
    setIsEditingMeta(false);
  };

  const handleBracketLogoUpload = async (file?: File) => {
    if (!file || !canEdit) return;
    setActionError(null);
    try {
      const compressed = await compressLogoFile(file, 128);
      await onUpdateTournament({
        ...tournament,
        logoUrl: compressed,
        updatedAtMs: Date.now(),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui logo bracket.');
    }
  };

  const eventLabel = formatScheduleLabel(tournament.eventDate);

  return (
    <div
      data-anti-lag={antiLag ? 'true' : 'false'}
      className={`min-h-screen flex flex-col relative overflow-hidden transition-colors duration-300 ${
        isDark ? 'text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
      style={isDark ? { backgroundColor: ARENA_STYLES[tournament.arenaStyle]?.bg || '#070B16' } : undefined}
    >
      {isDark && <EsportsArenaBackdrop arenaStyle={tournament.arenaStyle} antiLag={antiLag} />}

      {/* Top Workspace Header */}
      <header
        className={`relative z-20 border-b px-4 sm:px-8 py-4 ${
          isDark ? 'bg-slate-950/90 border-slate-800/90' : 'bg-white border-slate-200'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col gap-3.5">
          {/* Row 1: Identity & Share/Collaboration Actions */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={onBackToDashboard}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Daftar Bracket</span>
              </button>

              <div className="relative shrink-0">
                <LogoAvatar
                  src={tournament.logoUrl}
                  name={tournament.name}
                  size="md"
                  variant="tournament"
                  isDark={isDark}
                />
                {canEdit && (
                  <label
                    title="Ubah logo bracket"
                    aria-label="Ubah logo bracket"
                    className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center cursor-pointer hover:bg-blue-700"
                  >
                    <ImagePlus className="w-2.5 h-2.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => void handleBracketLogoUpload(e.target.files?.[0])}
                    />
                  </label>
                )}
              </div>

              <div className="min-w-0 flex-1">
                {isEditingMeta && canEdit ? (
                  <form onSubmit={handleSaveMeta} className="flex flex-wrap items-center gap-2">
                    <input
                      aria-label="Edit nama turnamen"
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={metaName}
                      onChange={(e) => setMetaName(e.target.value)}
                      className="px-2.5 py-1 text-sm font-semibold bg-white text-slate-900 border border-slate-300 rounded-md"
                    />
                    <input
                      aria-label="Edit kategori turnamen"
                      type="text"
                      required
                      minLength={2}
                      maxLength={50}
                      value={metaCategory}
                      onChange={(e) => setMetaCategory(e.target.value)}
                      className="w-32 px-2.5 py-1 text-sm bg-white text-slate-900 border border-slate-300 rounded-md"
                    />
                    <select
                      aria-label="Edit format seri"
                      value={metaFormat}
                      onChange={(e) => setMetaFormat(e.target.value as MatchFormat)}
                      className="px-2 py-1 text-xs font-mono bg-white text-slate-900 border border-slate-300 rounded-md"
                    >
                      {FORMAT_OPTIONS.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {fmt}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Edit jadwal turnamen"
                      type="datetime-local"
                      value={metaEventDate}
                      onChange={(e) => setMetaEventDate(e.target.value)}
                      className="px-2 py-1 text-xs bg-white text-slate-900 border border-slate-300 rounded-md"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 whitespace-nowrap"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingMeta(false)}
                      className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                        isDark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Batal
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2 min-w-0">
                    <h1 className="font-display text-lg sm:text-xl font-bold truncate">
                      {tournament.name}
                    </h1>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setMetaName(tournament.name);
                          setMetaCategory(tournament.category);
                          setMetaFormat(tournament.matchFormat);
                          setMetaEventDate(tournament.eventDate || '');
                          setIsEditingMeta(true);
                        }}
                        aria-label="Edit info turnamen"
                        className={`p-1 rounded shrink-0 ${
                          isDark
                            ? 'text-slate-400 hover:text-amber-300'
                            : 'text-slate-400 hover:text-blue-600'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                <div
                  className={`flex flex-wrap items-center gap-2 text-xs mt-0.5 ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  <span
                    className={`tabular-nums font-medium ${
                      isDark ? 'text-slate-200' : 'text-slate-700'
                    }`}
                  >
                    {tournament.teamCount} Tim
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{tournament.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-bold text-amber-400">{tournament.matchFormat}</span>
                  {eventLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <CalendarClock className="w-3 h-3 text-blue-400" aria-hidden="true" />
                        <span>{eventLabel}</span>
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
                    {isOwner
                      ? `Pembuat (@${tournament.ownerUsername || currentUsername})`
                      : `Kolaborator (@${currentUsername})`}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setShowCollabModal(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    isDark
                      ? 'bg-slate-900 text-slate-100 border-slate-700 hover:bg-slate-800'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  <span>Kolaborator ({tournament.editorUsernames.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Bagikan Link</span>
              </button>
            </div>
          </div>

          {/* Row 2: Broadcast, Theme, Zoom & Roster Toolbar */}
          <div
            className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${
              isDark ? 'border-slate-800/80' : 'border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pilih aura turnamen"
                value={tournament.arenaStyle}
                disabled={!canEdit}
                onChange={(e) =>
                  void onUpdateTournament({
                    ...tournament,
                    arenaStyle: e.target.value as ArenaStyle,
                    updatedAtMs: Date.now(),
                  })
                }
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border ${
                  isDark
                    ? 'bg-slate-900 text-slate-200 border-slate-700'
                    : 'bg-white text-slate-800 border-slate-200'
                }`}
              >
                {(Object.keys(ARENA_STYLES) as ArenaStyle[]).map((key) => (
                  <option key={key} value={key}>
                    Aura: {ARENA_STYLES[key].label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onToggleAntiLag}
                aria-pressed={antiLag}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  antiLag
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : isDark
                      ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{antiLag ? 'Anti-Lag ON' : 'Anti-Lag'}</span>
              </button>

              <button
                type="button"
                onClick={() => setArenaTheme((t) => (t === 'esports' ? 'light' : 'esports'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  isDark
                    ? 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {isDark ? (
                  <>
                    <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tema Terang</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Arena Gelap</span>
                  </>
                )}
              </button>

              <div
                className={`inline-flex items-center border rounded-lg overflow-hidden ${
                  isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                  aria-label="Perkecil bracket"
                  className={`p-1.5 border-r ${
                    isDark
                      ? 'text-slate-300 hover:bg-slate-800 border-slate-700'
                      : 'text-slate-600 hover:bg-slate-100 border-slate-200'
                  }`}
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2.5 text-xs font-mono tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.15).toFixed(2))))}
                  aria-label="Perbesar bracket"
                  className={`p-1.5 border-l ${
                    isDark
                      ? 'text-slate-300 hover:bg-slate-800 border-slate-700'
                      : 'text-slate-600 hover:bg-slate-100 border-slate-200'
                  }`}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRosterDrawer(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    isDark
                      ? 'bg-slate-900 text-slate-100 border-slate-700 hover:bg-slate-800'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tim & Logo</span>
                </button>

                <button
                  type="button"
                  onClick={handleShuffleSeed}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    isDark
                      ? 'bg-slate-900 text-slate-100 border-slate-700 hover:bg-slate-800'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Acak</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetScores}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    isDark
                      ? 'bg-slate-900 text-slate-100 border-slate-700 hover:bg-slate-800'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
        {actionError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-500/15 border border-red-500/40 text-sm text-red-200"
          >
            {actionError}
          </div>
        )}

        {/* Champion Celebration Banner */}
        {tournament.status === 'completed' && tournament.championName && (
          <motion.div
            initial={antiLag ? false : { opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: antiLag ? 0 : 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`p-5 rounded-xl border flex items-center justify-between gap-4 ${
              isDark
                ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                : 'bg-amber-50 border-amber-300 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-11 h-11 rounded-lg border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-amber-500/25 border-amber-400/50'
                    : 'bg-amber-100 border-amber-300'
                }`}
              >
                <Trophy
                  className={`w-5 h-5 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}
                  aria-hidden="true"
                />
              </div>
              <div>
                <p
                  className={`text-xs font-mono font-semibold ${
                    isDark ? 'text-amber-300' : 'text-amber-800'
                  }`}
                >
                  Juara Turnamen Terkonfirmasi
                </p>
                <h2 className="font-display text-xl font-bold">{tournament.championName}</h2>
              </div>
            </div>
          </motion.div>
        )}

        {/* Interactive Animated Bracket Canvas */}
        <BracketTree
          matches={tournament.matches}
          totalRounds={tournament.totalRounds}
          bracketSize={tournament.bracketSize}
          matchFormat={tournament.matchFormat}
          arenaStyle={tournament.arenaStyle}
          teamLogos={tournament.teamLogos}
          canEdit={canEdit}
          theme={arenaTheme}
          antiLag={antiLag}
          zoom={zoom}
          onSelectMatch={(match) => setSelectedMatch(match)}
        />

        {/* Live Match Broadcast Preview Below the Bracket */}
        <LiveBroadcastPanel
          tournamentId={tournament.id}
          tournamentName={tournament.name}
          arenaStyle={tournament.arenaStyle}
          matchFormat={tournament.matchFormat}
          matches={tournament.matches}
          canEdit={canEdit}
          isSandbox={isSandbox}
          broadcasterName={currentUsername}
          liveBroadcast={tournament.liveBroadcast}
          antiLag={antiLag}
          isDark={isDark}
          onBroadcastStateChange={async (meta) => {
            await onUpdateTournament({
              ...tournament,
              liveBroadcast: meta,
              updatedAtMs: Date.now(),
            });
          }}
        />
      </main>

      <CollaboratorModal
        isOpen={showCollabModal}
        tournament={tournament}
        isSandbox={isSandbox}
        currentUid={currentUid}
        onClose={() => setShowCollabModal(false)}
        onUpdateCollaborators={async (editorUids, editorUsernames) => {
          await onUpdateTournament({
            ...tournament,
            editorUids,
            editorUsernames,
            updatedAtMs: Date.now(),
          });
        }}
      />

      <ShareBracketModal
        isOpen={showShareModal}
        tournament={tournament}
        isSandbox={isSandbox}
        onClose={() => setShowShareModal(false)}
        onTogglePublic={async (nextPublic) => {
          await onUpdateTournament({
            ...tournament,
            isPublic: nextPublic,
            updatedAtMs: Date.now(),
          });
        }}
        onPreviewSpectator={() => setIsSpectatorPreview(true)}
      />

      {selectedMatch && (
        <MatchEditModal
          key={selectedMatch.id}
          match={selectedMatch}
          roundLabel={getRoundLabel(selectedMatch.round, tournament.totalRounds)}
          defaultFormat={tournament.matchFormat}
          teamLogos={tournament.teamLogos}
          onClose={() => setSelectedMatch(null)}
          onSave={handleSaveMatch}
        />
      )}

      {showRosterDrawer && (
        <TeamRosterDrawer
          key={`roster-${tournament.id}-${tournament.teams.join('|')}`}
          isOpen={showRosterDrawer}
          teams={tournament.teams}
          teamLogos={tournament.teamLogos}
          onClose={() => setShowRosterDrawer(false)}
          onSaveTeams={handleSaveAllTeams}
        />
      )}
    </div>
  );
};
