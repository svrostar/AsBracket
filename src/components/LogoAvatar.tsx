import React, { useState } from 'react';
import { Shield, Trophy } from 'lucide-react';
import { isSafeLogoUrl } from '../utils/tournamentValidation';

interface LogoAvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'team' | 'tournament';
  isDark?: boolean;
}

export const LogoAvatar: React.FC<LogoAvatarProps> = ({
  src,
  name,
  size = 'sm',
  variant = 'team',
  isDark = false,
}) => {
  const [broken, setBroken] = useState(false);

  const dims =
    size === 'xs'
      ? 'w-5 h-5 text-[10px]'
      : size === 'sm'
        ? 'w-6 h-6 text-[10px]'
        : size === 'md'
          ? 'w-9 h-9 text-xs'
          : 'w-12 h-12 text-sm';

  const safeSrc = src && isSafeLogoUrl(src) && !broken ? src : null;

  if (safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={`Logo ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`${dims} rounded-md object-cover shrink-0 border ${
          isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
        }`}
      />
    );
  }

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <span
      aria-hidden="true"
      className={`${dims} rounded-md inline-flex items-center justify-center shrink-0 font-display font-bold border ${
        variant === 'tournament'
          ? isDark
            ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
            : 'bg-amber-50 border-amber-200 text-amber-700'
          : isDark
            ? 'bg-slate-800 border-slate-700 text-slate-300'
            : 'bg-slate-100 border-slate-200 text-slate-600'
      }`}
    >
      {variant === 'tournament' ? (
        <Trophy className={size === 'lg' ? 'w-5 h-5' : 'w-3.5 h-3.5'} />
      ) : initials ? (
        initials
      ) : (
        <Shield className="w-3 h-3" />
      )}
    </span>
  );
};
