import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { CalendarClock, Crown, Edit3, Flame, Trophy } from 'lucide-react';
import type { ArenaStyle, BracketMatch, MatchFormat } from '../types/tournament';
import { getRoundLabel } from '../utils/bracketEngine';
import { formatScheduleLabel, getFormatDescription } from '../utils/logoHelper';
import { ARENA_STYLES } from './EsportsArenaBackdrop';
import { LogoAvatar } from './LogoAvatar';

interface BracketTreeProps {
  matches: BracketMatch[];
  totalRounds: number;
  bracketSize: number;
  matchFormat: MatchFormat;
  arenaStyle: ArenaStyle;
  teamLogos?: Record<string, string>;
  canEdit: boolean;
  readOnlySpectator?: boolean;
  theme?: 'esports' | 'light';
  antiLag?: boolean;
  zoom: number;
  onSelectMatch: (match: BracketMatch) => void;
}

const CARD_WIDTH = 272;
const META_STRIP_HEIGHT = 24;
const ROW_HEIGHT = 42;
const CARD_HEIGHT = META_STRIP_HEIGHT + ROW_HEIGHT * 2 + 2; // 110px
const COL_GAP = 64;
const ROW_UNIT = 128;
const HEADER_HEIGHT = 48;

function getMatchCoordinates(round: number, matchIndex: number) {
  const x = (round - 1) * (CARD_WIDTH + COL_GAP);
  const stride = ROW_UNIT * Math.pow(2, round - 1);
  const y = HEADER_HEIGHT + (Math.pow(2, round - 1) - 1) * (ROW_UNIT / 2) + matchIndex * stride;
  return {
    x,
    y,
    centerY: y + CARD_HEIGHT / 2,
    rightX: x + CARD_WIDTH,
  };
}

export const BracketTree: React.FC<BracketTreeProps> = ({
  matches,
  totalRounds,
  bracketSize,
  matchFormat,
  arenaStyle,
  teamLogos,
  canEdit,
  readOnlySpectator = false,
  theme = 'esports',
  antiLag = false,
  zoom,
  onSelectMatch,
}) => {
  const isDark = theme === 'esports';
  const aura = ARENA_STYLES[arenaStyle] || ARENA_STYLES.mpl;
  const totalWidth = totalRounds * CARD_WIDTH + Math.max(0, totalRounds - 1) * COL_GAP;
  const totalHeight = HEADER_HEIGHT + (bracketSize / 2) * ROW_UNIT + 28;

  const matchMap = useMemo(() => {
    return new Map<string, BracketMatch>(matches.map((m) => [m.id, m]));
  }, [matches]);

  const rounds = useMemo(() => {
    return Array.from({ length: totalRounds }, (_, idx) => {
      const roundNum = idx + 1;
      const roundMatches = matches
        .filter((m) => m.round === roundNum)
        .sort((a, b) => a.matchIndex - b.matchIndex);
      return {
        roundNum,
        label: getRoundLabel(roundNum, totalRounds),
        matches: roundMatches,
      };
    });
  }, [matches, totalRounds]);

  const connectors = useMemo(() => {
    const paths: {
      id: string;
      d: string;
      isCompleted: boolean;
    }[] = [];

    for (const match of matches) {
      if (!match.nextMatchId) continue;
      const target = matchMap.get(match.nextMatchId);
      if (!target) continue;

      const from = getMatchCoordinates(match.round, match.matchIndex);
      const to = getMatchCoordinates(target.round, target.matchIndex);

      const startX = from.rightX;
      const startY = from.centerY;
      const endX = to.x;
      const endY =
        match.nextMatchSlot === 'teamA'
          ? to.y + META_STRIP_HEIGHT + ROW_HEIGHT / 2
          : to.y + META_STRIP_HEIGHT + ROW_HEIGHT + ROW_HEIGHT / 2;
      const midX = startX + COL_GAP / 2;

      const d = `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${endY} L ${endX} ${endY}`;
      paths.push({
        id: `${match.id}->${target.id}`,
        d,
        isCompleted: match.status === 'completed' && match.winnerSlot !== null,
      });
    }
    return paths;
  }, [matches, matchMap]);

  const pendingConnectors = connectors.filter((c) => !c.isCompleted);
  const completedConnectors = connectors.filter((c) => c.isCompleted);

  return (
    <div className="space-y-3">
      {/* Prominent Format & League Aura Bar Directly Above Bracket */}
      <div
        className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          isDark ? `bg-slate-950/90 ${aura.borderAccent} text-slate-200` : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-1.5 font-display font-bold">
            <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span>Format Seri: {getFormatDescription(matchFormat)}</span>
          </span>
          <span aria-hidden="true" className={isDark ? 'text-slate-600' : 'text-slate-300'}>
            ·
          </span>
          <span className={isDark ? 'text-slate-300' : 'text-slate-600'}>
            Aura Turnamen: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{aura.label}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-500">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" aria-hidden="true" />
            <span>Menang (Kuning)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-red-500">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" aria-hidden="true" />
            <span>Kalah (Merah)</span>
          </span>
        </div>
      </div>

      {/* Bracket Canvas */}
      <div
        data-testid="bracket-canvas-scroll"
        className={`w-full overflow-auto rounded-xl border p-6 transition-colors ${
          isDark ? `bg-slate-950/90 ${aura.borderAccent}` : 'bg-white border-slate-200'
        }`}
      >
        <div
          style={{
            width: totalWidth * zoom,
            height: totalHeight * zoom,
            position: 'relative',
          }}
        >
          <div
            style={{
              width: totalWidth,
              height: totalHeight,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              position: 'relative',
            }}
          >
            {/* Round Headers */}
            {rounds.map((round) => {
              const x = (round.roundNum - 1) * (CARD_WIDTH + COL_GAP);
              return (
                <div
                  key={`header-${round.roundNum}`}
                  style={{ left: x, top: 0, width: CARD_WIDTH, height: 34 }}
                  className={`absolute flex items-center justify-between px-1 border-b ${
                    isDark ? 'border-slate-800' : 'border-slate-200'
                  }`}
                >
                  <span
                    className={`font-display text-sm font-semibold ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  >
                    {round.label}
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {round.matches.length} Laga
                  </span>
                </div>
              );
            })}

            {/* SVG Connectors: Gold/Yellow Winner Stream Layered Over Pending Paths */}
            <svg
              width={totalWidth}
              height={totalHeight}
              className="absolute inset-0 pointer-events-none"
              aria-hidden="true"
            >
              <g>
                {pendingConnectors.map((conn) => (
                  <path
                    key={conn.id}
                    d={conn.d}
                    fill="none"
                    stroke={isDark ? '#1E293B' : '#E2E8F0'}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
              <g>
                {completedConnectors.map((conn) => (
                  <g key={conn.id}>
                    <motion.path
                      d={conn.d}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={antiLag ? false : { pathLength: 0, opacity: 0.6 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ duration: antiLag ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}
                    />
                    {isDark && !antiLag && (
                      <path
                        d={conn.d}
                        fill="none"
                        stroke="#FDE047"
                        strokeWidth={1.75}
                        strokeDasharray="6 18"
                        strokeLinecap="round"
                        opacity={0.85}
                        className="bracket-pulse-flow"
                      />
                    )}
                  </g>
                ))}
              </g>
            </svg>

            {/* Match Cards */}
            {matches.map((match, idx) => {
              const { x, y } = getMatchCoordinates(match.round, match.matchIndex);
              const hasTwoTeams =
                Boolean(match.teamA) &&
                Boolean(match.teamB) &&
                !match.teamA?.isBye &&
                !match.teamB?.isBye;
              const hasEditableByeTeam =
                match.round === 1 &&
                ((match.teamA && !match.teamA.isBye) || (match.teamB && !match.teamB.isBye));
              const canInteract =
                !readOnlySpectator && canEdit && (hasTwoTeams || hasEditableByeTeam);

              const isWinnerA = match.winnerSlot === 'teamA';
              const isWinnerB = match.winnerSlot === 'teamB';
              const matchBo = match.matchFormat || matchFormat;
              const scheduleText = formatScheduleLabel(match.scheduledAt);

              const renderRow = (
                participant: BracketMatch['teamA'],
                score: number | null,
                isWinner: boolean,
                isLoser: boolean
              ) => {
                const isBye = participant?.isBye;
                const isTbd = !participant;
                const logoSrc =
                  participant && participant.seedIndex !== null && teamLogos
                    ? teamLogos[String(participant.seedIndex)]
                    : undefined;

                const rowClasses = isDark
                  ? isWinner
                    ? 'bg-amber-500/20 text-amber-100 font-semibold'
                    : isLoser
                      ? 'bg-red-950/55 text-red-200/80'
                      : 'bg-slate-900/95 text-slate-100'
                  : isWinner
                    ? 'bg-amber-50 text-amber-950 font-semibold'
                    : isLoser
                      ? 'bg-red-50/90 text-red-700'
                      : 'bg-white text-slate-800';

                return (
                  <div
                    className={`relative h-[42px] px-2.5 flex items-center justify-between gap-2 overflow-hidden transition-colors ${rowClasses}`}
                  >
                    {/* Animated Yellow Winner Sweep */}
                    {isWinner && !isBye && !antiLag && (
                      <div
                        aria-hidden="true"
                        className="winner-gold-sweep pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-amber-300/35 to-transparent"
                      />
                    )}
                    {/* Animated Red Loser Pulse */}
                    {isLoser && !isBye && !antiLag && (
                      <div
                        aria-hidden="true"
                        className="loser-red-pulse pointer-events-none absolute inset-0 bg-red-500/10"
                      />
                    )}

                    <div className="relative z-10 flex items-center gap-2 min-w-0">
                      {participant && !isBye ? (
                        <LogoAvatar
                          src={logoSrc}
                          name={participant.name}
                          size="xs"
                          variant="team"
                          isDark={isDark}
                        />
                      ) : (
                        <span className="w-5 shrink-0" aria-hidden="true" />
                      )}

                      <span
                        className={`text-xs truncate ${
                          isTbd
                            ? isDark
                              ? 'text-slate-500 italic'
                              : 'text-slate-400 italic'
                            : isBye
                              ? isDark
                                ? 'text-slate-500 italic font-mono'
                                : 'text-slate-400 italic font-mono'
                              : isLoser
                                ? 'line-through decoration-red-400/70'
                                : ''
                        }`}
                      >
                        {isTbd ? 'Menunggu Pemenang' : participant.name}
                      </span>
                    </div>

                    <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                      {isWinner && !isBye && (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-mono font-bold ${
                            isDark ? 'text-amber-300' : 'text-amber-700'
                          }`}
                        >
                          <Crown className="w-3 h-3" aria-hidden="true" />
                          <span>WIN</span>
                        </span>
                      )}
                      {isLoser && !isBye && (
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            isDark ? 'text-red-400' : 'text-red-600'
                          }`}
                        >
                          LOSE
                        </span>
                      )}
                      <span
                        className={`font-mono text-xs tabular-nums min-w-[18px] text-right ${
                          isWinner
                            ? isDark
                              ? 'text-amber-300 font-bold'
                              : 'text-amber-800 font-bold'
                            : isLoser
                              ? isDark
                                ? 'text-red-300'
                                : 'text-red-600'
                              : isDark
                                ? 'text-slate-300'
                                : 'text-slate-600'
                        }`}
                      >
                        {isBye ? '—' : score !== null ? score : '·'}
                      </span>
                    </div>
                  </div>
                );
              };

              const cardBorder =
                match.status === 'completed'
                  ? isDark
                    ? 'border-amber-400/60'
                    : 'border-amber-400'
                  : isDark
                    ? 'border-slate-800'
                    : 'border-slate-200';

              const dividerColor = isDark ? 'divide-slate-800' : 'divide-slate-100';

              const metaHeader = (
                <div
                  className={`h-[24px] px-2.5 flex items-center justify-between gap-2 text-[10px] font-mono border-b ${
                    isDark
                      ? 'bg-slate-950/90 border-slate-800 text-slate-400'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span
                      className={`font-bold uppercase px-1 py-0.5 rounded ${
                        isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {match.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <CalendarClock className="w-3 h-3 shrink-0 text-blue-400" aria-hidden="true" />
                    <span className="truncate">{scheduleText || 'Jadwal belum diatur'}</span>
                  </span>
                  <span
                    className={`font-bold shrink-0 ${
                      isDark ? 'text-amber-300' : 'text-blue-700'
                    }`}
                  >
                    {matchBo}
                  </span>
                </div>
              );

              return (
                <motion.div
                  key={match.id}
                  initial={antiLag ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: antiLag ? 0 : 0.25,
                    delay: antiLag ? 0 : Math.min(idx * 0.015, 0.25),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ left: x, top: y, width: CARD_WIDTH, height: CARD_HEIGHT }}
                  className="absolute"
                >
                  {readOnlySpectator || !canEdit ? (
                    <div
                      role="group"
                      aria-label={`Pertandingan ${match.id.toUpperCase()}: ${match.teamA?.name ?? 'TBD'} vs ${match.teamB?.name ?? 'TBD'}`}
                      className={`w-full h-full text-left rounded-lg border overflow-hidden ${cardBorder}`}
                    >
                      {metaHeader}
                      <div className={`divide-y ${dividerColor}`}>
                        {renderRow(match.teamA, match.scoreA, isWinnerA, isWinnerB)}
                        {renderRow(match.teamB, match.scoreB, isWinnerB, isWinnerA)}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canInteract}
                      onClick={() => {
                        if (!canInteract) return;
                        onSelectMatch(match);
                      }}
                      aria-label={`Edit pertandingan ${match.id.toUpperCase()}: ${match.teamA?.name ?? 'TBD'} vs ${match.teamB?.name ?? 'TBD'}`}
                      className={`group w-full h-full text-left rounded-lg border overflow-hidden transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${cardBorder} ${
                        canInteract
                          ? isDark
                            ? 'hover:border-amber-400 cursor-pointer'
                            : 'hover:border-blue-500 hover:shadow-sm cursor-pointer'
                          : 'cursor-default opacity-85'
                      }`}
                    >
                      {metaHeader}
                      <div className={`divide-y ${dividerColor} relative`}>
                        {renderRow(match.teamA, match.scoreA, isWinnerA, isWinnerB)}
                        {renderRow(match.teamB, match.scoreB, isWinnerB, isWinnerA)}

                        {canInteract && (
                          <span
                            aria-hidden="true"
                            className={`absolute right-8 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none rounded p-0.5 ${
                              isDark ? 'bg-slate-800/95' : 'bg-white/90'
                            }`}
                          >
                            <Edit3
                              className={`w-3 h-3 ${isDark ? 'text-amber-300' : 'text-blue-600'}`}
                            />
                          </span>
                        )}
                      </div>
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
