import type { ElementType } from '../types/game';

export interface ElementMeta {
  id: ElementType;
  label: string;
  shortLabel: string;
  counters: ElementType;
  weakTo: ElementType;
  color: string;
  bgColor: string;
  glowHex: number;
  badgeText: string;
}

export const ELEMENTS: Record<ElementType, ElementMeta> = {
  metal: {
    id: 'metal',
    label: '金属性',
    shortLabel: '金',
    counters: 'wood',
    weakTo: 'fire',
    color: '#fbbf24',
    bgColor: '#78350f',
    glowHex: 0xffd54f,
    badgeText: '金 · 克木',
  },
  wood: {
    id: 'wood',
    label: '木属性',
    shortLabel: '木',
    counters: 'earth',
    weakTo: 'metal',
    color: '#34d399',
    bgColor: '#064e3b',
    glowHex: 0x4ade80,
    badgeText: '木 · 克土',
  },
  earth: {
    id: 'earth',
    label: '土属性',
    shortLabel: '土',
    counters: 'water',
    weakTo: 'wood',
    color: '#f59e0b',
    bgColor: '#7c2d12',
    glowHex: 0xfb923c,
    badgeText: '土 · 克水',
  },
  water: {
    id: 'water',
    label: '水属性',
    shortLabel: '水',
    counters: 'fire',
    weakTo: 'earth',
    color: '#38bdf8',
    bgColor: '#0c4a6e',
    glowHex: 0x38bdf8,
    badgeText: '水 · 克火',
  },
  fire: {
    id: 'fire',
    label: '火属性',
    shortLabel: '火',
    counters: 'metal',
    weakTo: 'water',
    color: '#fb7185',
    bgColor: '#881337',
    glowHex: 0xff5722,
    badgeText: '火 · 克金',
  },
};

export function getElementMultiplier(
  attacker: ElementType | 'neutral',
  defender: ElementType | 'neutral',
): { damageMult: number; shieldMult: number; isCounter: boolean; isResisted: boolean } {
  if (attacker === 'neutral' || defender === 'neutral') {
    return { damageMult: 1, shieldMult: 1, isCounter: false, isResisted: false };
  }
  if (ELEMENTS[attacker].counters === defender) {
    return { damageMult: 1.5, shieldMult: 2.5, isCounter: true, isResisted: false };
  }
  if (ELEMENTS[defender].counters === attacker) {
    return { damageMult: 0.85, shieldMult: 0.8, isCounter: false, isResisted: true };
  }
  return { damageMult: 1, shieldMult: 1, isCounter: false, isResisted: false };
}
