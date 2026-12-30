import type { ArtifactDefinition, ArtifactId, ConsumableId } from '../types/game';

export const ARTIFACTS: Record<ArtifactId, ArtifactDefinition> = {
  camera: {
    id: 'camera',
    name: '教导主任的高清相机',
    originName: '照妖镜',
    element: 'neutral',
    description: '全屏金色快门闪光！强制眩晕所有敌人 2.5 秒并直接破除 BOSS 蓄力霸体。',
    color: '#fde047',
    icon: '📷',
  },
  metal_ruler: {
    id: 'metal_ruler',
    name: '金属三角尺飞镖',
    originName: '金属性法宝',
    element: 'metal',
    description: '扇形投出 3 枚高能金属性三角尺，对木属性黑熊精造成 1.5× 克制与巨额破盾！',
    color: '#fbbf24',
    icon: '📐',
  },
  spicy_noodle: {
    id: 'spicy_noodle',
    name: '爆辣火鸡面炸弹',
    originName: '火云刀',
    element: 'fire',
    description: '投掷爆辣火鸡面引发猛烈范围火焰爆炸，击飞周围成群小怪！',
    color: '#fb7185',
    icon: '🍜',
  },
};

export const CONSUMABLES: Record<
  ConsumableId,
  { name: string; healRatio: number; chiBonus: number; color: string; icon: string }
> = {
  sausage: {
    name: '小卖部烤肠',
    healRatio: 0.25,
    chiBonus: 15,
    color: '#f97316',
    icon: '🌭',
  },
  strawberry_milk: {
    name: '草莓牛奶',
    healRatio: 0.45,
    chiBonus: 35,
    color: '#f472b6',
    icon: '🍓',
  },
  bento: {
    name: '豪华食堂便当',
    healRatio: 0.75,
    chiBonus: 80,
    color: '#facc15',
    icon: '🍱',
  },
};
