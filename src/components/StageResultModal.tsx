import React from 'react';
import { RotateCcw, Users, Trophy, Sparkles, Clock, Flame, ShieldCheck } from 'lucide-react';
import type { StageClearStats } from '../types/game';
import { HEROES } from '../data/characters';
import { CharacterPortrait } from './CharacterPortrait';

interface StageResultModalProps {
  clearStats: StageClearStats | null;
  gameOver: boolean;
  onRetry: () => void;
  onSwitchHero: () => void;
}

export const StageResultModal: React.FC<StageResultModalProps> = ({
  clearStats,
  gameOver,
  onRetry,
  onSwitchHero,
}) => {
  if (!clearStats && !gameOver) return null;

  if (gameOver) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#1b142c] rounded-3xl p-7 comic-card text-center animate-pop-in">
          <div className="text-5xl mb-2">💫</div>
          <h2 className="text-3xl font-black text-rose-400 comic-outline-sm">体测不及格…差点就过了！</h2>
          <p className="text-sm text-slate-300 mt-2">
            小提示：善用 <strong className="text-amber-300">L 键极限闪避</strong> 攒气，敲开贩卖机和公告栏拿{' '}
            <strong className="text-amber-300">金属性三角尺 / 高清相机</strong> 可以秒破黑熊精护盾！
          </p>
          <div className="flex items-center justify-center gap-3 mt-6">
            <button
              onClick={onSwitchHero}
              className="cursor-pointer inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold comic-card-sm"
            >
              <Users className="w-4 h-4" />
              换个角色
            </button>
            <button
              onClick={onRetry}
              className="cursor-pointer inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#24172d] font-black comic-card-sm"
            >
              <RotateCcw className="w-4 h-4" />
              立刻重战！
            </button>
          </div>
        </div>
      </div>
    );
  }

  const st = clearStats!;
  const hero = HEROES[st.heroId];
  const gradeColor =
    st.grade === 'S'
      ? 'text-amber-300 border-amber-300 bg-amber-500/20'
      : st.grade === 'A'
      ? 'text-rose-300 border-rose-400 bg-rose-500/20'
      : 'text-sky-300 border-sky-400 bg-sky-500/20';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-xl w-full bg-[#fef9ef] text-[#24172d] rounded-3xl p-6 sm:p-7 comic-card animate-pop-in relative overflow-hidden">
        {/* School Report Card Header */}
        <div className="flex items-center justify-between border-b-2 border-dashed border-[#24172d]/30 pb-3 mb-4">
          <div>
            <div className="text-xs font-black text-rose-600 tracking-widest">取经实验中学 · 通关成绩单</div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#24172d] mt-0.5">{st.stageName} · 过关！</h2>
          </div>
          <div
            className={`w-20 h-20 rounded-full border-4 flex flex-col items-center justify-center rotate-[-10deg] shadow-inner ${gradeColor}`}
          >
            <span className="text-4xl font-black leading-none text-rose-600">{st.grade}</span>
            <span className="text-[10px] font-black text-rose-700">综合评级</span>
          </div>
        </div>

        {/* Hero & Stats */}
        <div className="flex items-center gap-4 mb-4">
          <div className="w-20 h-20 rounded-2xl overflow-hidden comic-card-sm shrink-0">
            <CharacterPortrait id={st.heroId} alt={hero.name} className="w-full h-full" />
          </div>
          <div className="flex-1 grid grid-cols-2 gap-2.5 text-sm">
            <div className="bg-amber-100/90 rounded-xl px-3 py-2 border border-amber-300">
              <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" /> 总得分
              </div>
              <div className="text-lg font-black text-[#24172d]">{st.score.toLocaleString()}</div>
            </div>
            <div className="bg-sky-100/90 rounded-xl px-3 py-2 border border-sky-300">
              <div className="text-[11px] font-bold text-sky-800 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> 通关用时
              </div>
              <div className="text-lg font-black text-[#24172d]">{st.elapsedSec} 秒</div>
            </div>
            <div className="bg-rose-100/90 rounded-xl px-3 py-2 border border-rose-300">
              <div className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" /> 最高连击 / 闪避
              </div>
              <div className="text-lg font-black text-[#24172d]">
                {st.maxCombo} HIT / {st.perfectDodges} 次
              </div>
            </div>
            <div className="bg-emerald-100/90 rounded-xl px-3 py-2 border border-emerald-300">
              <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> 隐藏彩蛋（公告栏）
              </div>
              <div className="text-base font-black text-emerald-900">
                {st.secretFound ? '✨ 已发掘 (+1500)' : '未发现（再找找！）'}
              </div>
            </div>
          </div>
        </div>

        {/* Next Stage Preview Teaser */}
        <div className="rounded-2xl bg-[#1f1735] text-amber-100 p-3.5 mb-5 border-2 border-[#24172d] flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
          <div className="text-xs leading-relaxed">
            <span className="font-black text-amber-300">下一关预告 · 第 2 关《烟火大食堂与后厨》：</span>
            爆辣小吃社社长【红孩儿（火属性）】正霸占后厨煮三昧特辣火锅！第 1 关试玩版体验完毕，你可以换其他五行主角再刷 S 评！
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            onClick={onSwitchHero}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm comic-card-sm"
          >
            <Users className="w-4 h-4" />
            更换五行主角重玩
          </button>
          <button
            onClick={onRetry}
            className="cursor-pointer inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 hover:brightness-105 text-[#24172d] font-black text-sm comic-card-sm"
          >
            <RotateCcw className="w-4 h-4" />
            再打一次冲 S 评！
          </button>
        </div>
      </div>
    </div>
  );
};
