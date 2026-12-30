import React, { useState } from 'react';
import { ArrowLeft, Play, Sparkles, Swords, Zap } from 'lucide-react';
import type { HeroId } from '../types/game';
import { HERO_LIST, HEROES } from '../data/characters';
import { ELEMENTS } from '../data/elements';
import { CharacterPortrait } from './CharacterPortrait';

interface CharacterSelectProps {
  onBack: () => void;
  onConfirmHero: (heroId: HeroId) => void;
}

export const CharacterSelect: React.FC<CharacterSelectProps> = ({ onBack, onConfirmHero }) => {
  const [selectedId, setSelectedId] = useState<HeroId>('wukong');
  const hero = HEROES[selectedId];
  const el = ELEMENTS[hero.element];
  const partner = HEROES[hero.unitePartner];

  const renderStatBar = (label: string, val: number, color: string) => (
    <div className="flex items-center gap-2.5">
      <span className="text-xs font-bold text-slate-300 w-10">{label}</span>
      <div className="flex-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-2.5 flex-1 rounded-full border border-[#24172d]"
            style={{
              backgroundColor: i <= val ? color : 'rgba(255,255,255,0.12)',
            }}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative w-full h-screen overflow-y-auto bg-gradient-to-br from-[#161a36] via-[#1f294d] to-[#312e81] flex flex-col p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between max-w-6xl w-full mx-auto mb-4">
        <button
          onClick={onBack}
          className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-amber-100 font-bold text-sm comic-card-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          返回标题
        </button>

        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl font-black text-amber-300 comic-outline-sm">
            选择西游社出战角色
          </h2>
          <p className="text-xs text-sky-200 font-semibold mt-0.5">
            五行相克：金 → 木 → 土 → 水 → 火 → 金（克制伤害 1.5× · 破盾 2.5×）
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-950/80 border-2 border-emerald-400/70 text-emerald-200 text-xs font-bold">
          <span>第 1 关 BOSS：黑熊精（木 · 弱金）</span>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-center min-h-0">
        {/* Left: 5 Hero Selector Cards */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {HERO_LIST.map((h) => {
            const isSel = h.id === selectedId;
            const meta = ELEMENTS[h.element];
            const countersBoss = h.element === 'metal';
            return (
              <button
                key={h.id}
                onClick={() => setSelectedId(h.id)}
                className={`cursor-pointer w-full flex items-center gap-3.5 p-2.5 rounded-2xl text-left transition-all comic-card-sm ${
                  isSel
                    ? 'bg-gradient-to-r from-amber-300/25 via-amber-400/15 to-slate-900/90 ring-3 ring-amber-300 scale-[1.02]'
                    : 'bg-slate-900/70 hover:bg-slate-800/85 opacity-85 hover:opacity-100'
                }`}
              >
                <div className="relative w-16 h-16 rounded-xl overflow-hidden border-2 border-[#24172d] shrink-0">
                  <CharacterPortrait id={h.id} alt={h.name} className="w-full h-full" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-lg font-black text-white">{h.name}</span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-black text-[#1f1629] border border-[#24172d]"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.badgeText}
                    </span>
                    {countersBoss && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-300 text-red-900 border border-red-900">
                        ★ 克制第1关BOSS
                      </span>
                    )}
                    {h.id === 'wukong' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
                        主角推荐
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 truncate">
                    {h.title} · 武器：{h.weaponName}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Detailed Hero Showcase Card */}
        <div className="lg:col-span-7 bg-[#17132a]/92 rounded-3xl p-5 sm:p-6 comic-card flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
            <div className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-2xl overflow-hidden comic-card shrink-0">
              <CharacterPortrait id={hero.id} alt={hero.name} className="w-full h-full" />
              <div
                className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full text-xs font-black text-[#1f1629] border-2 border-[#24172d]"
                style={{ backgroundColor: el.color }}
              >
                {el.label} · {el.badgeText}
              </div>
            </div>

            <div className="flex-1 w-full">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h3 className="text-3xl font-black text-white comic-outline-sm">{hero.name}</h3>
                <span className="text-sm font-bold text-amber-300">{hero.club}</span>
              </div>
              <p className="text-sm text-slate-200 mt-1.5 leading-relaxed">{hero.description}</p>

              <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 bg-slate-900/65 rounded-xl p-3 border border-white/10">
                {renderStatBar('威力', hero.stats.power, '#fb7185')}
                {renderStatBar('速度', hero.stats.speed, '#38bdf8')}
                {renderStatBar('范围', hero.stats.range, '#34d399')}
                {renderStatBar('耐打', hero.stats.defense, '#fbbf24')}
              </div>
            </div>
          </div>

          {/* Signature Skills Panel */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-900/80 border border-sky-400/35 p-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-sky-300">
                <Zap className="w-3.5 h-3.5" />
                <span>[I] 五行小必杀 (1气)</span>
              </div>
              <div className="text-sm font-black text-white mt-1">{hero.specialName}</div>
              <p className="text-[11px] text-slate-300 mt-1 leading-snug">{hero.specialDesc}</p>
            </div>

            <div className="rounded-xl bg-slate-900/80 border border-amber-400/35 p-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Swords className="w-3.5 h-3.5" />
                <span>[前+I] 课间十连击 (1气)</span>
              </div>
              <div className="text-sm font-black text-white mt-1">{hero.tenHitName}</div>
              <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                致敬乾坤十连斩！命中后按节奏连敲 J 键打出华丽 10 连终结！
              </p>
            </div>

            <div className="rounded-xl bg-slate-900/80 border border-rose-400/40 p-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>[O] 社团合体大招 (2气)</span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-7 h-7 rounded-full overflow-hidden border border-amber-300 shrink-0">
                  <CharacterPortrait id={partner.id} alt={partner.name} className="w-full h-full" />
                </div>
                <div className="text-sm font-black text-white truncate">{hero.uniteName}</div>
              </div>
              <p className="text-[11px] text-slate-300 mt-1 leading-snug">{hero.uniteDesc}</p>
            </div>
          </div>

          <button
            onClick={() => onConfirmHero(selectedId)}
            className="cursor-pointer w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 text-[#24172d] font-black text-xl comic-card flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] hover:brightness-105 active:translate-y-0.5"
          >
            <Play className="w-6 h-6 fill-[#24172d]" />
            <span>以【{hero.name}】出击！闯荡第 1 关</span>
          </button>
        </div>
      </div>
    </div>
  );
};
