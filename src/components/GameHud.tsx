import React from 'react';
import { Volume2, VolumeX, Pause, ArrowRight, Sparkles } from 'lucide-react';
import type { HudSnapshot } from '../types/game';
import { HEROES } from '../data/characters';
import { ELEMENTS } from '../data/elements';
import { ARTIFACTS } from '../data/items';
import { CharacterPortrait } from './CharacterPortrait';

interface GameHudProps {
  hud: HudSnapshot;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onSelectSlot: (idx: number) => void;
}

export const GameHud: React.FC<GameHudProps> = ({ hud, onTogglePause, onToggleMute, onSelectSlot }) => {
  const hero = HEROES[hud.heroId];
  const el = ELEMENTS[hero.element];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const fullOrbs = Math.floor(hud.chi / 100);

  const comboRank =
    hud.comboCount >= 25
      ? '齐天大圣!'
      : hud.comboCount >= 15
      ? 'EXCELLENT!'
      : hud.comboCount >= 8
      ? 'GREAT!'
      : 'NICE!';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Hero Status Panel */}
        <div className="pointer-events-auto flex items-center gap-3 bg-[#171228]/88 backdrop-blur-sm rounded-2xl p-2 pr-4 comic-card-sm max-w-sm">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 border-amber-300 shrink-0">
            <CharacterPortrait id={hud.heroId} alt={hero.name} className="w-full h-full" />
            <div
              className="absolute bottom-0 right-0 px-1.5 py-0.2 text-[10px] font-black text-[#1f1629] rounded-tl-lg border-t border-l border-[#24172d]"
              style={{ backgroundColor: el.color }}
            >
              {el.shortLabel}
            </div>
          </div>

          <div className="flex-1 min-w-[175px]">
            <div className="flex items-center justify-between text-xs font-black">
              <span className="text-white">{hero.name}</span>
              <span className="text-emerald-300">
                HP {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* HP Bar */}
            <div className="mt-1 h-3.5 w-full rounded-full bg-slate-900 border-2 border-[#24172d] overflow-hidden p-[1px]">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${hpPct}%`,
                  background:
                    hpPct > 35
                      ? 'linear-gradient(90deg, #22c55e, #86efac)'
                      : 'linear-gradient(90deg, #ef4444, #fb7185)',
                }}
              />
            </div>

            {/* 3 Chi Orbs + Charge Progress */}
            <div className="mt-1.5 flex items-center gap-1.5">
              {[0, 1, 2].map((orbIdx) => {
                const fill = Math.max(0, Math.min(1, (hud.chi - orbIdx * 100) / 100));
                const full = fill >= 1;
                return (
                  <div
                    key={orbIdx}
                    className={`relative h-3 flex-1 rounded-full border-2 border-[#24172d] overflow-hidden bg-slate-900 ${
                      full ? 'ring-1 ring-amber-300' : ''
                    }`}
                  >
                    <div
                      className="h-full transition-all duration-75"
                      style={{
                        width: `${fill * 100}%`,
                        background: full
                          ? 'linear-gradient(90deg, #f59e0b, #fef08a)'
                          : 'linear-gradient(90deg, #0284c7, #38bdf8)',
                      }}
                    />
                  </div>
                );
              })}
              <span className="text-[10px] font-black text-amber-300 ml-0.5">
                {fullOrbs >= 2 ? 'O合体!' : fullOrbs >= 1 ? 'I必杀' : hud.charging ? '蓄气!' : 'U蓄气'}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Center: Zone Name + Progress + Score */}
        <div className="hidden md:flex flex-col items-center bg-[#171228]/82 backdrop-blur-sm rounded-2xl px-4 py-1.5 comic-card-sm">
          <div className="flex items-center gap-3 text-xs font-black">
            <span className="text-amber-300">第 1 关 · {hud.zoneName}</span>
            <span className="text-white/40">|</span>
            <span className="text-white">得分 {hud.score.toLocaleString()}</span>
            {hud.secretFound && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300/20 text-amber-300 border border-amber-300/50 text-[10px]">
                <Sparkles className="w-3 h-3" /> 彩蛋已获
              </span>
            )}
          </div>
          <div className="mt-1 w-64 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-rose-400 transition-all duration-200"
              style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
            />
          </div>
        </div>

        {/* Top-Right: Controls & Renderer Pill + Combo Meter */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-slate-950/75 border border-sky-400/30 text-[10px] font-bold text-sky-200">
              {hud.rendererLabel}
            </span>
            <button
              onClick={onToggleMute}
              title="切换音效"
              className="cursor-pointer p-2 rounded-xl bg-[#171228]/88 hover:bg-[#271f42] text-amber-200 comic-card-sm"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onTogglePause}
              title="暂停 / 出招表 (Esc)"
              className="cursor-pointer inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#171228]/88 hover:bg-[#271f42] text-amber-200 text-xs font-black comic-card-sm"
            >
              <Pause className="w-4 h-4" />
              <span>出招表</span>
            </button>
          </div>

          {/* Dynamic Arcade Combo Counter */}
          {hud.comboCount >= 2 && (
            <div className="animate-pop-in text-right pr-1">
              <div className="text-4xl sm:text-5xl font-black italic text-amber-300 comic-outline leading-none">
                {hud.comboCount} <span className="text-2xl text-white">HIT!</span>
              </div>
              <div className="text-xs font-black tracking-widest text-rose-300 comic-outline-sm mt-0.5">
                {comboRank}
              </div>
              <div className="mt-1 ml-auto w-28 h-1.5 rounded-full bg-slate-900/90 overflow-hidden border border-[#24172d]">
                <div
                  className="h-full bg-gradient-to-r from-rose-400 to-amber-300"
                  style={{ width: `${Math.round(hud.comboTimer * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MIDDLE OVERLAYS: Banner / GO Arrow / Ten-Hit Rhythm Ring / Anime Unite Cut-In */}
      <div className="relative flex-1 flex items-center justify-center">
        {/* Stage Wave / Event Banner */}
        {hud.bannerNotice && !hud.cutIn && (
          <div className="absolute top-3 px-6 py-2 rounded-full bg-[#1e1533]/92 text-amber-200 font-black text-sm sm:text-base comic-card-sm animate-pop-in">
            {hud.bannerNotice}
          </div>
        )}

        {/* Classic Arcade GO! Arrow */}
        {hud.goArrowVisible && (
          <div className="absolute right-4 sm:right-8 top-1/3 flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-[#24172d] font-black text-xl comic-card animate-pulse-go">
            <span>GO!</span>
            <ArrowRight className="w-6 h-6 stroke-[3]" />
          </div>
        )}

        {/* Ten-Hit Rhythm Combo Prompt (课间十连击!) */}
        {hud.tenHit && (
          <div className="flex flex-col items-center animate-pop-in">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full border-4 border-amber-300"
                style={{
                  transform: `scale(${0.75 + hud.tenHit.windowProgress * 0.7})`,
                  opacity: 0.4 + hud.tenHit.windowProgress * 0.6,
                }}
              />
              <div className="w-24 h-24 rounded-full bg-gradient-to-b from-amber-300 to-orange-500 border-4 border-[#24172d] shadow-2xl flex flex-col items-center justify-center text-[#24172d]">
                <span className="text-xs font-black">连敲 J!</span>
                <span className="text-3xl font-black leading-none">
                  {hud.tenHit.step}/{hud.tenHit.maxSteps}
                </span>
              </div>
            </div>
            <div className="mt-1 px-4 py-1 rounded-full bg-[#1b142c]/90 text-amber-300 font-black text-sm comic-card-sm">
              课间十连击 · 追打 {hud.tenHit.targetName}！
            </div>
          </div>
        )}

        {/* FULL-SCREEN ANIME UNITE SUPER CUT-IN BANNER! */}
        {hud.cutIn && (
          <div className="fixed inset-x-0 top-1/2 -translate-y-1/2 z-40 pointer-events-none">
            <div className="animate-cut-in mx-auto w-full bg-gradient-to-r from-rose-600 via-amber-400 to-orange-500 border-y-4 border-[#24172d] py-3 px-6 shadow-[0_12px_40px_rgba(0,0,0,0.75)] flex items-center justify-center gap-6">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden comic-card shrink-0 -rotate-3">
                <CharacterPortrait id={hud.cutIn.heroId} className="w-full h-full" />
              </div>
              <div className="text-center">
                <div className="text-xs sm:text-sm font-black tracking-widest text-yellow-100 comic-outline-sm">
                  ★ {hud.cutIn.subtitle} ★
                </div>
                <div className="text-3xl sm:text-5xl font-black italic text-white comic-outline mt-1">
                  {hud.cutIn.title}
                </div>
              </div>
              {hud.cutIn.partnerId && (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden comic-card shrink-0 rotate-3">
                  <CharacterPortrait id={hud.cutIn.partnerId} className="w-full h-full" />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Artifact Inventory + BOSS Bar + Hint Strip */}
      <div className="flex flex-col gap-2">
        {/* BOSS HP & Break Shield Gauge */}
        {hud.boss && (
          <div className="max-w-2xl w-full mx-auto bg-[#181229]/92 backdrop-blur-sm rounded-2xl p-2.5 comic-card-sm animate-pop-in">
            {hud.boss.telegraphText && (
              <div className="mb-1.5 text-center text-xs font-black text-yellow-200 bg-rose-600/90 rounded-lg py-0.5 px-2 animate-pulse">
                {hud.boss.telegraphText}
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden border-2 border-emerald-400 shrink-0">
                <CharacterPortrait id="blackbear" alt="黑熊精" className="w-full h-full" />
                <div className="absolute bottom-0 right-0 px-1 text-[10px] font-black bg-emerald-400 text-[#1f1629] rounded-tl">
                  木
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-white">
                    {hud.boss.name}{' '}
                    <span className="text-emerald-300 font-bold ml-1">
                      {hud.boss.enraged ? '🔥 认真模式' : '弱点：金属性 / 相机'}
                    </span>
                  </span>
                  <span className="text-rose-300">
                    {Math.ceil(hud.boss.hp)} / {hud.boss.maxHp}
                  </span>
                </div>
                {/* Boss HP Bar */}
                <div className="mt-1 h-3.5 w-full rounded-full bg-slate-900 border-2 border-[#24172d] overflow-hidden p-[1px]">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%`,
                      background: hud.boss.enraged
                        ? 'linear-gradient(90deg, #dc2626, #f97316, #fde047)'
                        : 'linear-gradient(90deg, #e11d48, #fb7185)',
                    }}
                  />
                </div>
                {/* Boss Guard / Break Gauge */}
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[10px] font-black text-amber-300 shrink-0">
                    {hud.boss.broken ? '💥 破防晕眩 (+25%伤害!)' : '护盾槽'}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-900 border border-[#24172d] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        hud.boss.broken ? 'bg-rose-400 animate-pulse' : 'bg-amber-300'
                      }`}
                      style={{
                        width: `${Math.max(0, (hud.boss.shield / hud.boss.maxShield) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-end justify-between gap-3">
          {/* Bottom-Left: Campus Artifact Belt */}
          <div className="pointer-events-auto flex items-center gap-2 bg-[#171228]/88 backdrop-blur-sm rounded-2xl px-3 py-1.5 comic-card-sm">
            <span className="text-[11px] font-black text-amber-300 mr-1">[H] 法宝</span>
            {hud.inventory.length === 0 ? (
              <span className="text-xs text-slate-400 font-semibold">空（打贩卖机/公告栏获取！）</span>
            ) : (
              hud.inventory.map((slot, idx) => {
                const art = ARTIFACTS[slot.id];
                const active = idx === hud.selectedSlot;
                return (
                  <button
                    key={slot.id}
                    onClick={() => onSelectSlot(idx)}
                    title={`${art.name}：${art.description}`}
                    className={`cursor-pointer relative flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 text-xs font-black transition-all ${
                      active
                        ? 'bg-amber-300/25 border-amber-300 text-white scale-105'
                        : 'bg-slate-900/75 border-white/15 text-slate-300 hover:border-white/40'
                    }`}
                  >
                    <span className="text-base leading-none">{art.icon}</span>
                    <span className="hidden sm:inline">{art.name.slice(0, 5)}</span>
                    <span className="px-1.5 rounded-full bg-[#24172d] text-amber-300 text-[10px]">
                      ×{slot.count}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Bottom-Right: Live Tutorial / Tip Pill */}
          {hud.tutorialHint && (
            <div className="hidden lg:block bg-[#171228]/82 backdrop-blur-sm px-3.5 py-1.5 rounded-xl border border-white/15 text-xs font-bold text-amber-100/90">
              {hud.tutorialHint}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
