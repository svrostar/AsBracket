import React from 'react';
import type { ArenaStyle } from '../types/tournament';

interface EsportsArenaBackdropProps {
  arenaStyle?: ArenaStyle;
  antiLag?: boolean;
}

export const ARENA_STYLES: Record<
  ArenaStyle,
  {
    label: string;
    subtitle: string;
    bg: string;
    vignette: string;
    beamLeft: string;
    beamRight: string;
    sparkColor: string;
    accentHex: string;
    borderAccent: string;
  }
> = {
  mpl: {
    label: 'MPL Arena',
    subtitle: 'Sapphire & Championship Gold',
    bg: '#070B16',
    vignette:
      'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(37, 99, 235, 0.28), transparent 70%), radial-gradient(ellipse 70% 50% at 85% 100%, rgba(245, 158, 11, 0.16), transparent 65%)',
    beamLeft:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(59, 130, 246, 0.3), rgba(37, 99, 235, 0.06) 55%, transparent 78%)',
    beamRight:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(250, 204, 21, 0.24), rgba(245, 158, 11, 0.05) 55%, transparent 78%)',
    sparkColor: 'bg-amber-300/80',
    accentHex: '#FACC15',
    borderAccent: 'border-amber-500/35',
  },
  premier: {
    label: 'Premier League',
    subtitle: 'Royal Plum & Electric Cyan',
    bg: '#0C0618',
    vignette:
      'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(126, 34, 206, 0.3), transparent 70%), radial-gradient(ellipse 70% 50% at 85% 100%, rgba(6, 182, 212, 0.18), transparent 65%)',
    beamLeft:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(192, 38, 211, 0.26), rgba(126, 34, 206, 0.06) 55%, transparent 78%)',
    beamRight:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(34, 211, 238, 0.25), rgba(6, 182, 212, 0.05) 55%, transparent 78%)',
    sparkColor: 'bg-cyan-300/80',
    accentHex: '#22D3EE',
    borderAccent: 'border-fuchsia-500/35',
  },
  laliga: {
    label: 'LaLiga Broadcast',
    subtitle: 'Crimson Coral & Arena Gold',
    bg: '#12080B',
    vignette:
      'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(225, 29, 72, 0.28), transparent 70%), radial-gradient(ellipse 70% 50% at 85% 100%, rgba(245, 158, 11, 0.16), transparent 65%)',
    beamLeft:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(244, 63, 94, 0.28), rgba(225, 29, 72, 0.06) 55%, transparent 78%)',
    beamRight:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(251, 191, 36, 0.24), rgba(245, 158, 11, 0.05) 55%, transparent 78%)',
    sparkColor: 'bg-rose-300/80',
    accentHex: '#FB7185',
    borderAccent: 'border-rose-500/35',
  },
  champions: {
    label: 'Starlight Cup',
    subtitle: 'Midnight Navy & Silver Ice',
    bg: '#060A18',
    vignette:
      'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(56, 189, 248, 0.24), transparent 70%), radial-gradient(ellipse 70% 50% at 85% 100%, rgba(148, 163, 184, 0.16), transparent 65%)',
    beamLeft:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(96, 165, 250, 0.28), rgba(37, 99, 235, 0.06) 55%, transparent 78%)',
    beamRight:
      'radial-gradient(ellipse 50% 75% at 50% 15%, rgba(226, 232, 240, 0.22), rgba(148, 163, 184, 0.05) 55%, transparent 78%)',
    sparkColor: 'bg-sky-200/85',
    accentHex: '#38BDF8',
    borderAccent: 'border-sky-400/35',
  },
};

const ARENA_SPARKS = [
  { left: '10%', delay: '0s', duration: '9s', size: 3 },
  { left: '22%', delay: '2.2s', duration: '11s', size: 2 },
  { left: '36%', delay: '1.1s', duration: '8.5s', size: 3 },
  { left: '51%', delay: '3.4s', duration: '10.5s', size: 2 },
  { left: '66%', delay: '0.7s', duration: '9.5s', size: 3 },
  { left: '80%', delay: '2.8s', duration: '12s', size: 2 },
  { left: '92%', delay: '1.6s', duration: '10s', size: 3 },
];

export const EsportsArenaBackdrop: React.FC<EsportsArenaBackdropProps> = ({
  arenaStyle = 'mpl',
  antiLag = false,
}) => {
  const palette = ARENA_STYLES[arenaStyle] || ARENA_STYLES.mpl;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ backgroundColor: palette.bg }}
    >
      <div className="absolute inset-0" style={{ background: palette.vignette }} />

      <div
        className={`${antiLag ? '' : 'arena-grid-drift '}absolute -inset-8 opacity-[0.14] will-change-transform`}
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148, 163, 184, 0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.28) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {!antiLag && (
        <>
          <div
            className="arena-beam-left absolute -top-24 left-[8%] w-96 h-[520px] will-change-transform"
            style={{ background: palette.beamLeft }}
          />
          <div
            className="arena-beam-right absolute -top-24 right-[8%] w-96 h-[520px] will-change-transform"
            style={{ background: palette.beamRight }}
          />
          {ARENA_SPARKS.map((spark, idx) => (
            <div
              key={idx}
              style={{
                left: spark.left,
                width: spark.size,
                height: spark.size,
                animationDuration: spark.duration,
                animationDelay: spark.delay,
              }}
              className={`arena-spark-rise absolute top-0 rounded-full ${palette.sparkColor} will-change-transform`}
            />
          ))}
        </>
      )}
    </div>
  );
};
