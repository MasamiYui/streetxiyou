import React, { useState } from 'react';
import type { PortraitId } from '../types/game';

interface CharacterPortraitProps {
  id: PortraitId;
  alt?: string;
  className?: string;
}

const FALLBACK_COLORS: Record<PortraitId, string> = {
  wukong: 'from-orange-500 to-red-600',
  xiaolongnv: 'from-amber-400 to-sky-500',
  bajie: 'from-pink-400 to-amber-500',
  wujing: 'from-sky-400 to-cyan-600',
  bailongma: 'from-emerald-400 to-teal-600',
  blackbear: 'from-emerald-600 to-slate-800',
  tang: 'from-amber-300 to-yellow-500',
};

const FALLBACK_LABEL: Record<PortraitId, string> = {
  wukong: '悟',
  xiaolongnv: '龙',
  bajie: '八',
  wujing: '沙',
  bailongma: '白',
  blackbear: '熊',
  tang: '唐',
};

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({ id, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br ${FALLBACK_COLORS[id]} text-white font-black text-3xl ${className}`}
      >
        {FALLBACK_LABEL[id]}
      </div>
    );
  }

  return (
    <img
      src={`/assets/portraits/${id}.jpg`}
      alt={alt ?? id}
      draggable={false}
      onError={() => setFailed(true)}
      className={`object-cover select-none ${className}`}
    />
  );
};
