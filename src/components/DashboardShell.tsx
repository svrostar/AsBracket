import React, { useMemo, useState } from 'react';
import {
  FolderKanban,
  Gauge,
  LogOut,
  Menu,
  Plus,
  Search,
  Share2,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { OrganizerProfile, Tournament } from '../types/tournament';
import { formatScheduleLabel } from '../utils/logoHelper';
import { ARENA_STYLES, EsportsArenaBackdrop } from './EsportsArenaBackdrop';
import { LogoAvatar } from './LogoAvatar';

interface DashboardShellProps {
  organizer: OrganizerProfile;
  isSandbox: boolean;
  antiLag: boolean;
  onToggleAntiLag: () => void;
  tournaments: Tournament[];
  isLoading: boolean;
  onCreateNew: () => void;
  onOpenTournament: (tournament: Tournament) => void;
  onShareTournament: (tournament: Tournament) => void;
  onDeleteTournament: (tournament: Tournament) => void;
  onSignOut: () => void;
  onSwitchToGoogle?: () => void;
}

type StatusFilter = 'all' | 'active' | 'completed';

export const DashboardShell: React.FC<DashboardShellProps> = ({
  organizer,
  isSandbox,
  antiLag,
  onToggleAntiLag,
  tournaments,
  isLoading,
  onCreateNew,
  onOpenTournament,
  onShareTournament,
  onDeleteTournament,
  onSignOut,
  onSwitchToGoogle,
}) => {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const counts = useMemo(() => {
    const active = tournaments.filter((t) => t.status === 'active').length;
    const completed = tournaments.filter((t) => t.status === 'completed').length;
    return { all: tournaments.length, active, completed };
  }, [tournaments]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (filter !== 'all' && t.status !== filter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.matchFormat.toLowerCase().includes(q) ||
          (t.championName && t.championName.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [tournaments, filter, searchQuery]);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-slate-950/95 border-r border-slate-800/90 w-64 shrink-0 text-slate-100">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
          AsBracket
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Tutup menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onCreateNew();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Buat Bracket Baru</span>
        </button>
      </div>

      <nav aria-label="Filter dashboard" className="px-3 flex-1 space-y-1">
        <button
          type="button"
          onClick={() => {
            setFilter('all');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            filter === 'all'
              ? 'bg-blue-600/20 text-white border border-blue-500/30'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <FolderKanban className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span>Daftar Bracket</span>
          </span>
          <span className="font-mono text-xs tabular-nums text-slate-300">{counts.all}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter('active');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            filter === 'active'
              ? 'bg-blue-600/20 text-white border border-blue-500/30'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
          }`}
        >
          <span>Sedang Berlangsung</span>
          <span className="font-mono text-xs tabular-nums text-slate-300">{counts.active}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter('completed');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            filter === 'completed'
              ? 'bg-blue-600/20 text-white border border-blue-500/30'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
          }`}
        >
          <span>Selesai</span>
          <span className="font-mono text-xs tabular-nums text-slate-300">{counts.completed}</span>
        </button>
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{organizer.displayName}</p>
          <p className="text-xs font-mono text-amber-300 truncate">
            @{organizer.username || 'panitia_sandbox'}
          </p>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">{organizer.email}</p>
        </div>

        {isSandbox && onSwitchToGoogle && (
          <button
            type="button"
            onClick={onSwitchToGoogle}
            className="w-full px-3 py-2 text-xs font-semibold text-blue-200 bg-blue-600/20 border border-blue-500/40 rounded-lg hover:bg-blue-600/30 transition-colors whitespace-nowrap"
          >
            Masuk Google untuk Simpan Cloud
          </button>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isSandbox ? 'Keluar Mode Sandbox' : 'Keluar Akun'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-anti-lag={antiLag ? 'true' : 'false'}
      className="min-h-screen bg-[#070B16] text-slate-100 flex relative overflow-hidden"
    >
      {/* Animated MPL-style Esports Aura Background */}
      <EsportsArenaBackdrop arenaStyle="mpl" antiLag={antiLag} />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 relative z-20">{SidebarContent}</aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="h-16 bg-slate-950/85 border-b border-slate-800/90 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu dashboard"
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-400 min-w-0">
              <span className="hidden sm:inline whitespace-nowrap">AsBracket Arena</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
                {filter === 'all'
                  ? 'Daftar Bracket'
                  : filter === 'active'
                    ? 'Bracket Berlangsung'
                    : 'Bracket Selesai'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAntiLag}
              aria-pressed={antiLag}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                antiLag
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{antiLag ? 'Anti-Lag: Aktif' : 'Mode Anti-Lag'}</span>
            </button>

            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Buat Bracket</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {isSandbox && (
            <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 text-sm text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-amber-300">Anda berada di Mode Sandbox Lokal</p>
                <p className="text-xs text-amber-100/80 mt-0.5">
                  Perubahan hanya tersimpan sementara di browser. Masuk dengan Google untuk menyimpan turnamen, membuat username unik, dan mengundang kolaborator.
                </p>
              </div>
              {onSwitchToGoogle && (
                <button
                  type="button"
                  onClick={onSwitchToGoogle}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
                >
                  Masuk dengan Google
                </button>
              )}
            </div>
          )}

          {/* Search & Segmented Filter Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <label htmlFor="search-tournaments" className="sr-only">
                Cari bracket
              </label>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="search-tournaments"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama turnamen, cabang, BO, atau juara..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-slate-900/90 border border-slate-700 rounded-lg text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === 'all' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Semua ({counts.all})
              </button>
              <button
                type="button"
                onClick={() => setFilter('active')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === 'active' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Aktif ({counts.active})
              </button>
              <button
                type="button"
                onClick={() => setFilter('completed')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === 'completed' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Selesai ({counts.completed})
              </button>
            </div>
          </div>

          {/* Content States */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((skeleton) => (
                <div
                  key={skeleton}
                  className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 animate-pulse"
                >
                  <div className="h-5 bg-slate-800 rounded w-2/3 mb-3" />
                  <div className="h-4 bg-slate-800 rounded w-1/2 mb-5" />
                  <div className="h-2 bg-slate-800 rounded w-full mb-5" />
                  <div className="h-9 bg-slate-800 rounded w-36" />
                </div>
              ))}
            </div>
          ) : filteredTournaments.length === 0 ? (
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-10 text-center">
              <Trophy className="w-10 h-10 text-amber-400/60 mx-auto mb-3" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-white mb-1.5">
                {tournaments.length === 0
                  ? 'Belum Ada Bracket di Daftar Anda'
                  : 'Tidak Ada Bracket yang Cocok'}
              </h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
                {tournaments.length === 0
                  ? 'Buat bracket sistem gugur pertama Anda untuk 2 hingga 32 tim lengkap dengan logo, jadwal, format BO, dan aura turnamen.'
                  : 'Ubah kata kunci pencarian atau pilih tab filter status lainnya.'}
              </p>
              {tournaments.length === 0 && (
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Buat Bracket Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredTournaments.map((tournament) => {
                const totalMatches = tournament.matches.length;
                const completedMatches = tournament.matches.filter(
                  (m) => m.status === 'completed'
                ).length;
                const progressPct =
                  totalMatches > 0 ? Math.round((completedMatches / totalMatches) * 100) : 0;
                const isOwner = tournament.ownerId === organizer.uid || isSandbox;
                const aura = ARENA_STYLES[tournament.arenaStyle] || ARENA_STYLES.mpl;
                const eventLabel = formatScheduleLabel(tournament.eventDate);

                return (
                  <article
                    key={tournament.id}
                    className={`bg-slate-900/90 border ${aura.borderAccent} rounded-xl p-6 flex flex-col justify-between gap-5 relative overflow-hidden`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <LogoAvatar
                            src={tournament.logoUrl}
                            name={tournament.name}
                            size="md"
                            variant="tournament"
                            isDark={true}
                          />
                          <div className="min-w-0">
                            <h2 className="font-display text-lg font-bold text-white leading-snug truncate">
                              {tournament.name}
                            </h2>
                            <p className="text-xs text-slate-400 truncate">
                              {isOwner
                                ? `Pembuat: @${tournament.ownerUsername || organizer.username || 'anda'}`
                                : `Kolaborator · Pemilik @${tournament.ownerUsername || 'panitia'}`}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-mono font-bold shrink-0 ${
                            tournament.status === 'completed'
                              ? 'text-amber-300'
                              : 'text-blue-400'
                          }`}
                        >
                          {tournament.status === 'completed' ? 'Selesai' : 'Aktif'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-4">
                        <span className="tabular-nums font-medium text-slate-200">
                          {tournament.teamCount} Tim
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{tournament.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-amber-300">
                          {tournament.matchFormat}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{aura.label}</span>
                        {eventLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{eventLabel}</span>
                          </>
                        )}
                      </div>

                      {tournament.editorUsernames.length > 0 && (
                        <div className="mb-3 flex items-center gap-1.5 text-xs text-slate-300">
                          <Users className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            Kolaborator: {tournament.editorUsernames.map((u) => `@${u}`).join(', ')}
                          </span>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>Progres Pertandingan</span>
                          <span className="font-mono tabular-nums text-slate-200">
                            {completedMatches}/{totalMatches} ({progressPct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              tournament.status === 'completed'
                                ? 'bg-amber-400'
                                : 'bg-blue-500'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      {tournament.championName && (
                        <div className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-2 text-sm text-amber-300">
                          <Trophy className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                          <span className="font-semibold truncate">
                            Juara: {tournament.championName}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenTournament(tournament)}
                          className="px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap"
                        >
                          Buka Bracket
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareTournament(tournament)}
                          aria-label={`Bagikan link '${tournament.name}'`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
                        >
                          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Bagikan</span>
                        </button>
                      </div>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onDeleteTournament(tournament)}
                          aria-label={`Hapus '${tournament.name}'`}
                          className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
