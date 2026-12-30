import React from 'react';
import { X, RotateCcw, Users, Play } from 'lucide-react';

interface PauseControlsModalProps {
  mode: 'guide' | 'pause';
  onClose: () => void;
  onRestart?: () => void;
  onSwitchHero?: () => void;
}

const KEY_ROWS = [
  { keys: 'W A S D / 方向键', label: '2.5D 八向移动（双击左/右冲刺跑动）' },
  { keys: 'J', label: '普攻 4 段连招（含 360° 回旋与浮空终结；跑动+J 残影突击）' },
  { keys: 'K / 空中 J×2', label: '跳跃躲冲击波；空中连按 J 发动【空中斩 + 下劈弹地追击】！' },
  { keys: 'L', label: '闪避翻滚（攻击命中瞬间触发【极限闪避 +55 气】！）' },
  { keys: '按住 U', label: '主动集气蓄力（最多积攒 3 颗气珠）' },
  { keys: 'I', label: '五行小必杀（耗 1 格气 · 带元素克制破盾）' },
  { keys: '前 + I', label: '【课间十连击】（耗 1 格气 · 命中后连敲 J 打出 10 连终结）' },
  { keys: 'O', label: '【社团合体大招】（耗 2 格气 · 召唤队友全屏特写奥义）' },
  { keys: 'H / Q E', label: '使用当前校园法宝 / 切换背包法宝' },
];

export const PauseControlsModal: React.FC<PauseControlsModalProps> = ({
  mode,
  onClose,
  onRestart,
  onSwitchHero,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-[#1a142d] rounded-3xl p-6 comic-card animate-pop-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-2xl font-black text-amber-300 comic-outline-sm">
            {mode === 'pause' ? '⏸ 游戏暂停 · 出招表' : '📖 《西游校园》出招表 & 五行克制'}
          </h3>
          <button
            onClick={onClose}
            className="cursor-pointer p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Five Element Cycle Banner */}
        <div className="mb-4 p-3 rounded-2xl bg-slate-900/85 border border-amber-300/35 text-center">
          <div className="text-xs font-black text-amber-300 mb-1.5">★ 致敬《西游释厄传》五行相克机制 ★</div>
          <div className="flex items-center justify-center flex-wrap gap-2 text-sm font-black">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#1f1629]">金 · 小龙女</span>
            <span className="text-amber-200">克➔</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-[#1f1629]">木 · 白龙马 / 黑熊精</span>
            <span className="text-amber-200">克➔</span>
            <span className="px-2.5 py-0.5 rounded-full bg-orange-400 text-[#1f1629]">土 · 猪八戒</span>
            <span className="text-amber-200">克➔</span>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-400 text-[#1f1629]">水 · 沙悟净</span>
            <span className="text-amber-200">克➔</span>
            <span className="px-2.5 py-0.5 rounded-full bg-rose-400 text-[#1f1629]">火 · 孙悟空</span>
          </div>
          <p className="text-xs text-slate-300 mt-1.5">
            相克属性命中造成 <strong className="text-amber-300">1.5× 伤害</strong> +{' '}
            <strong className="text-amber-300">2.5× 破盾值</strong>，击破 BOSS 护盾进入 3.8 秒眩晕破防！
          </p>
        </div>

        {/* Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {KEY_ROWS.map((row) => (
            <div
              key={row.keys}
              className="flex items-center gap-2.5 bg-slate-900/75 px-3 py-2 rounded-xl border border-white/10"
            >
              <kbd className="px-2 py-1 rounded-lg bg-amber-300 text-[#24172d] font-black text-[11px] shrink-0 border border-[#24172d]">
                {row.keys}
              </kbd>
              <span className="text-slate-200 font-medium leading-snug">{row.label}</span>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 mt-5">
          {mode === 'pause' && onSwitchHero && (
            <button
              onClick={onSwitchHero}
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm comic-card-sm"
            >
              <Users className="w-4 h-4" />
              更换角色
            </button>
          )}
          {mode === 'pause' && onRestart && (
            <button
              onClick={onRestart}
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm comic-card-sm"
            >
              <RotateCcw className="w-4 h-4" />
              重玩第 1 关
            </button>
          )}
          <button
            onClick={onClose}
            className="cursor-pointer inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#24172d] font-black text-sm comic-card-sm"
          >
            <Play className="w-4 h-4 fill-[#24172d]" />
            {mode === 'pause' ? '继续战斗' : '知道了！'}
          </button>
        </div>
      </div>
    </div>
  );
};
