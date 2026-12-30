import React from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import type { DialogueLine } from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';

interface DialogueOverlayProps {
  lines: DialogueLine[];
  index: number;
  onAdvance: () => void;
  onSkip: () => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({ lines, index, onAdvance, onSkip }) => {
  const line = lines[index];
  if (!line) return null;

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end px-4 sm:px-8 pb-16 pt-6 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent"
      onClick={onAdvance}
    >
      <div className="max-w-4xl w-full mx-auto relative flex items-end gap-4 animate-pop-in">
        {line.side === 'left' && (
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl overflow-hidden comic-card shrink-0 bg-slate-900">
            <CharacterPortrait id={line.speakerId} alt={line.speakerName} className="w-full h-full" />
          </div>
        )}

        <div className="flex-1 bg-[#1b1530]/96 rounded-3xl p-4 sm:p-5 comic-card relative">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-0.5 rounded-full bg-amber-300 text-[#24172d] font-black text-sm border-2 border-[#24172d]">
                {line.speakerName}
              </span>
              <span className="text-xs font-bold text-amber-200/80">{line.speakerRole}</span>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSkip();
              }}
              className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200"
            >
              <FastForward className="w-3.5 h-3.5" />
              跳过剧情
            </button>
          </div>

          <p className="text-base sm:text-lg font-bold text-white leading-relaxed min-h-[3.2rem]">
            {line.text}
          </p>

          <div className="flex items-center justify-between mt-2 text-xs text-amber-200/80 font-semibold">
            <span>
              {index + 1} / {lines.length}
            </span>
            <span className="inline-flex items-center gap-1 animate-pulse text-amber-300 font-black">
              按 Space / J / 点击继续
              <ChevronRight className="w-4 h-4" />
            </span>
          </div>
        </div>

        {line.side === 'right' && (
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl overflow-hidden comic-card shrink-0 bg-slate-900">
            <CharacterPortrait id={line.speakerId} alt={line.speakerName} className="w-full h-full" />
          </div>
        )}
      </div>
    </div>
  );
};
