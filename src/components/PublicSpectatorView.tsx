import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CalendarClock, Eye, Gauge, Lock, Moon, Sun, Trophy, ZoomIn, ZoomOut } from 'lucide-react';
import type { PublicBracket } from '../types/tournament';
import { formatScheduleLabel } from '../utils/logoHelper';
import { BracketTree } from './BracketTree';
import { ARENA_STYLES, EsportsArenaBackdrop } from './EsportsArenaBackdrop';
import { LiveBroadcastPanel } from './LiveBroadcastPanel';
import { LogoAvatar } from './LogoAvatar';

interface PublicSpectatorViewProps {
  bracket: PublicBracket | null;
  status: 'loading' | 'ready' | 'not-found' | 'private' | 'timeout';
  isPreview?: boolean;
  isSandbox?: boolean;
  antiLag?: boolean;
  onToggleAntiLag?: () => void;
  onExit: () => void;
  onGoToOrganizerLogin?: () => void;
}

export const PublicSpectatorView: React.FC<PublicSpectatorViewProps> = ({
  bracket,
  status,
  isPreview = false,
  isSandbox = false,
  antiLag = false,
  onToggleAntiLag,
  onExit,
  onGoToOrganizerLogin,
}) => {
  const [zoom, setZoom] = useState(1);
  const [arenaTheme, setArenaTheme] = useState<'esports' | 'light'>('esports');
  const [localAntiLag, setLocalAntiLag] = useState(false);

  const effectiveAntiLag = onToggleAntiLag ? antiLag : localAntiLag;
  const handleToggleAntiLag = onToggleAntiLag || (() => setLocalAntiLag((v) => !v));

  const isDark = arenaTheme === 'esports';
  const arenaStyle = bracket?.arenaStyle || 'mpl';

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#070B16] text-slate-100 flex items-center justify-center p-6 relative overflow-hidden">
        <EsportsArenaBackdrop arenaStyle="mpl" antiLag={effectiveAntiLag} />
        <div className="relative z-10 text-center space-y-2">
          <p className="font-display text-lg font-semibold">Memuat Siaran AsBracket...</p>
          <p className="text-xs text-slate-400">Menghubungkan data pertandingan secara langsung.</p>
        </div>
      </div>
    );
  }

  if (status === 'not-found' || status === 'private' || status === 'timeout' || !bracket) {
    return (
      <div className="min-h-screen bg-[#070B16] text-slate-100 flex items-center justify-center p-6 relative overflow-hidden">
        <EsportsArenaBackdrop arenaStyle="mpl" antiLag={effectiveAntiLag} />
        <div className="relative z-10 max-w-md w-full bg-slate-900/90 border border-slate-800 rounded-xl p-8 text-center">
          <Lock className="w-9 h-9 text-slate-400 mx-auto mb-3" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold text-white mb-2">
            {status === 'private'
              ? 'Bracket Bersifat Privat'
              : status === 'timeout'
                ? 'Koneksi Siaran Terputus'
                : 'Bracket Tidak Ditemukan'}
          </h1>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            {status === 'private'
              ? 'Pembuat bracket belum mengaktifkan akses link penonton publik untuk turnamen ini.'
              : status === 'timeout'
                ? 'Tidak dapat terhubung ke server turnamen saat ini. Pastikan koneksi internet aktif atau coba lagi.'
                : 'Periksa kembali tautan bracket yang Anda terima dari penyelenggara turnamen.'}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  const completedMatches = bracket.matches.filter((m) => m.status === 'completed').length;
  const totalMatches = bracket.matches.length;
  const eventLabel = formatScheduleLabel(bracket.eventDate);

  return (
    <div
      data-anti-lag={effectiveAntiLag ? 'true' : 'false'}
      className={`min-h-screen flex flex-col relative overflow-hidden transition-colors duration-300 ${
        isDark ? 'text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
      style={isDark ? { backgroundColor: ARENA_STYLES[arenaStyle]?.bg || '#070B16' } : undefined}
    >
      {isDark && <EsportsArenaBackdrop arenaStyle={arenaStyle} antiLag={effectiveAntiLag} />}

      {/* Broadcast Header */}
      <header
        className={`relative z-20 border-b px-4 sm:px-8 py-4 ${
          isDark ? 'bg-slate-950/90 border-slate-800/90' : 'bg-white border-slate-200'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isDark
                  ? 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isPreview ? 'Kembali ke Editor' : 'Beranda'}</span>
            </button>

            <LogoAvatar
              src={bracket.logoUrl}
              name={bracket.name}
              size="md"
              variant="tournament"
              isDark={isDark}
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-bold truncate">
                  {bracket.name}
                </h1>
              </div>

              <div
                className={`flex flex-wrap items-center gap-2 text-xs mt-0.5 ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                <span className={isDark ? 'text-slate-200 font-medium tabular-nums' : 'text-slate-700 font-medium tabular-nums'}>
                  {bracket.teamCount} Tim
                </span>
                <span aria-hidden="true">·</span>
                <span>{bracket.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-bold text-amber-400">{bracket.matchFormat}</span>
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
                <span className="font-mono tabular-nums">
                  {completedMatches}/{totalMatches} Laga Selesai
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-blue-400">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isPreview ? 'Pratinjau Penonton' : 'Penonton (Hanya Lihat)'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleAntiLag}
              aria-pressed={effectiveAntiLag}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                effectiveAntiLag
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : isDark
                    ? 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{effectiveAntiLag ? 'Anti-Lag ON' : 'Anti-Lag'}</span>
            </button>

            <button
              type="button"
              onClick={() => setArenaTheme((t) => (t === 'esports' ? 'light' : 'esports'))}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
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
                className={`p-2 border-r ${
                  isDark
                    ? 'text-slate-300 hover:bg-slate-800 border-slate-700'
                    : 'text-slate-600 hover:bg-slate-100 border-slate-200'
                }`}
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs font-mono tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.15).toFixed(2))))}
                aria-label="Perbesar bracket"
                className={`p-2 border-l ${
                  isDark
                    ? 'text-slate-300 hover:bg-slate-800 border-slate-700'
                    : 'text-slate-600 hover:bg-slate-100 border-slate-200'
                }`}
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {onGoToOrganizerLogin && !isPreview && (
              <button
                type="button"
                onClick={onGoToOrganizerLogin}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Masuk AsBracket
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
        {bracket.status === 'completed' && bracket.championName && (
          <motion.div
            initial={effectiveAntiLag ? false : { opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: effectiveAntiLag ? 0 : 0.4, ease: [0.16, 1, 0.3, 1] }}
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
                <h2 className="font-display text-xl font-bold">{bracket.championName}</h2>
              </div>
            </div>
          </motion.div>
        )}

        <BracketTree
          matches={bracket.matches}
          totalRounds={bracket.totalRounds}
          bracketSize={bracket.bracketSize}
          matchFormat={bracket.matchFormat}
          arenaStyle={arenaStyle}
          teamLogos={bracket.teamLogos}
          canEdit={false}
          readOnlySpectator={true}
          theme={arenaTheme}
          antiLag={effectiveAntiLag}
          zoom={zoom}
          onSelectMatch={() => {}}
        />

        {/* Spectator Live Screen Preview Below Bracket */}
        <LiveBroadcastPanel
          tournamentId={bracket.id}
          tournamentName={bracket.name}
          arenaStyle={arenaStyle}
          matchFormat={bracket.matchFormat}
          matches={bracket.matches}
          canEdit={false}
          isSandbox={isSandbox}
          broadcasterName={bracket.ownerUsername || 'panitia'}
          liveBroadcast={bracket.liveBroadcast}
          antiLag={effectiveAntiLag}
          isDark={isDark}
        />
      </main>
    </div>
  );
};
