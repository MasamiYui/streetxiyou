import React, { useState } from 'react';
import { Play, BookOpen, Sparkles, Flame, Shield } from 'lucide-react';
import { HERO_LIST } from '../data/characters';
import { ELEMENTS } from '../data/elements';
import { CharacterPortrait } from './CharacterPortrait';

interface TitleScreenProps {
  onStartSelect: () => void;
  onOpenGuide: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStartSelect, onOpenGuide }) => {
  const [hasKeyArt, setHasKeyArt] = useState(true);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-gradient-to-b from-[#1e3a8a] via-[#3b82f6] to-[#f59e0b] flex flex-col items-center justify-between py-6 px-6">
      {/* Studio Key Art Backdrop */}
      {hasKeyArt && (
        <img
          src="/assets/art/title_keyart.jpg"
          alt="西游校园主视觉"
          onError={() => setHasKeyArt(false)}
          className="absolute inset-0 w-full h-full object-cover opacity-78 pointer-events-none"
        />
      )}

      {/* Warm Autumn Morning Sunburst & Soft Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.22) 38%, rgba(15,23,42,0.68) 100%)',
        }}
      />

      {/* Top Tech & Version Ribbon */}
      <div className="relative z-10 w-full max-w-6xl flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1e1530]/85 border-2 border-amber-300/70 text-amber-200 text-xs font-bold tracking-wider shadow-lg">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>第 1 关试玩版 · 取经实验中学</span>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/75 border border-sky-300/40 text-sky-200 text-xs font-semibold">
          <span>PixiJS v8 WebGPU / WebGL2 · 60fps 2.5D 横版动作</span>
        </div>
      </div>

      {/* Main Center Logo + 5 Hero Showcase Strip */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-5xl w-full my-auto gap-6">
        <div className="animate-float-slow flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 border-2 border-[#24172d] text-white text-xs sm:text-sm font-black tracking-widest shadow-md mb-3">
            <Flame className="w-4 h-4 fill-yellow-200 text-yellow-200" />
            <span>致敬《西游释厄传》 · Q版现代校园清版过关</span>
          </div>
          <h1
            className="text-6xl sm:text-8xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-yellow-100 via-amber-300 to-orange-500 drop-shadow-[0_8px_0_#24172d]"
            style={{ WebkitTextStroke: '3px #24172d' }}
          >
            西游校园
          </h1>
          <p className="mt-2 text-base sm:text-lg font-bold text-amber-100 comic-outline-sm">
            五行相克 · 课间十连击 · 社团合体奥义 · 校园法宝大乱斗
          </p>
        </div>

        {/* 5 Q-Version Hero Portrait Showcase Cards */}
        <div className="grid grid-cols-5 gap-3 sm:gap-4 w-full max-w-4xl px-2">
          {HERO_LIST.map((hero, idx) => {
            const el = ELEMENTS[hero.element];
            const tilt = idx % 2 === 0 ? '-rotate-1' : 'rotate-1';
            return (
              <div
                key={hero.id}
                className={`group relative rounded-2xl overflow-hidden comic-card bg-slate-900/90 transition-transform duration-200 hover:-translate-y-2 hover:scale-105 ${tilt}`}
              >
                <div className="aspect-square w-full overflow-hidden">
                  <CharacterPortrait
                    id={hero.id}
                    alt={hero.name}
                    className="w-full h-full transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full text-[11px] font-black border-2 border-[#24172d] text-[#1f1629] shadow"
                  style={{ backgroundColor: el.color }}
                >
                  {el.shortLabel}
                </div>
                <div className="bg-[#1b1429]/95 px-2 py-1.5 text-center border-t-2 border-[#24172d]">
                  <div className="text-xs sm:text-sm font-black text-white leading-tight">{hero.name}</div>
                  <div className="text-[10px] text-amber-200/80 truncate">{hero.title}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* CTA Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-2">
          <button
            onClick={onStartSelect}
            className="cursor-pointer group relative inline-flex items-center gap-3 px-10 py-4 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-[#24172d] font-black text-xl sm:text-2xl comic-card transition-all hover:scale-105 hover:brightness-105 active:translate-y-1"
          >
            <Play className="w-7 h-7 fill-[#24172d]" />
            <span>选择角色 · 进入第 1 关</span>
          </button>

          <button
            onClick={onOpenGuide}
            className="cursor-pointer inline-flex items-center gap-2.5 px-6 py-4 rounded-2xl bg-[#1e1633]/90 hover:bg-[#2a1f45] text-amber-100 font-bold text-base sm:text-lg comic-card transition-all hover:scale-105 active:translate-y-1"
          >
            <BookOpen className="w-5 h-5 text-amber-300" />
            <span>出招表 & 五行说明</span>
          </button>
        </div>
      </div>

      {/* Footer Story Hint */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm text-amber-100/90 font-medium bg-[#181227]/70 px-5 py-2 rounded-full border border-white/15">
        <span className="inline-flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-emerald-300" />
          第 1 关 BOSS：黑熊精保安队长（木属性 · 弱金）
        </span>
        <span>|</span>
        <span>支持键盘 WASD + JKLUI / 手柄即插即玩</span>
      </div>
    </div>
  );
};
