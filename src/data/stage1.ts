import type { DialogueLine, EnemyKind, HeroId } from '../types/game';
import { HEROES } from './characters';

export const STAGE_1_CONFIG = {
  id: 1,
  name: '第 1 关 · 开学迟到危机',
  subtitle: '银杏校门与教学楼长廊',
  worldWidth: 3600,
  walkMinY: 445,
  walkMaxY: 668,
  zones: [
    { index: 0, startX: 0, endX: 1200, name: '银杏校门与保安亭' },
    { index: 1, startX: 1200, endX: 2400, name: '金色银杏林荫大道' },
    { index: 2, startX: 2400, endX: 3600, name: '教学楼前庭与长廊' },
  ],
};

export interface WaveSpawn {
  kind: EnemyKind;
  offsetX: number; // relative to arena center or left/right edge
  y: number;
  side: 'left' | 'right' | 'center';
  elite?: boolean;
}

export interface EncounterWave {
  id: string;
  triggerX: number;
  lockMinX: number;
  lockMaxX: number;
  isBossWave?: boolean;
  banner?: string;
  spawns: WaveSpawn[];
}

export const STAGE_1_WAVES: EncounterWave[] = [
  {
    id: 'wave_gate',
    triggerX: 460,
    lockMinX: 80,
    lockMaxX: 1180,
    banner: '第 1 波 · 校门口的迟到拦截！',
    spawns: [
      { kind: 'xiaozuanfeng', side: 'right', offsetX: 80, y: 510 },
      { kind: 'xiaozuanfeng', side: 'right', offsetX: 140, y: 615 },
      { kind: 'toad', side: 'right', offsetX: 200, y: 555 },
      { kind: 'xiaozuanfeng', side: 'left', offsetX: -70, y: 565 },
    ],
  },
  {
    id: 'wave_avenue',
    triggerX: 1680,
    lockMinX: 1200,
    lockMaxX: 2380,
    banner: '第 2 波 · 林荫大道不良生突袭！',
    spawns: [
      { kind: 'boar', side: 'right', offsetX: 90, y: 530 },
      { kind: 'xiaozuanfeng', side: 'right', offsetX: 150, y: 625 },
      { kind: 'toad', side: 'left', offsetX: -80, y: 505 },
      { kind: 'boar', side: 'right', offsetX: 240, y: 595 },
      { kind: 'toad', side: 'right', offsetX: 190, y: 475 },
    ],
  },
  {
    id: 'wave_courtyard',
    triggerX: 2560,
    lockMinX: 2220,
    lockMaxX: 3320,
    banner: '第 3 波 · 教学楼前哨精锐小队！',
    spawns: [
      { kind: 'xiaozuanfeng', side: 'right', offsetX: 80, y: 500, elite: true },
      { kind: 'boar', side: 'right', offsetX: 140, y: 605 },
      { kind: 'toad', side: 'left', offsetX: -80, y: 545 },
      { kind: 'boar', side: 'left', offsetX: -140, y: 620 },
      { kind: 'toad', side: 'right', offsetX: 220, y: 515 },
    ],
  },
  {
    id: 'wave_boss',
    triggerX: 3060,
    lockMinX: 2420,
    lockMaxX: 3560,
    isBossWave: true,
    banner: 'BOSS 登场 · 黑熊精保安队长！',
    spawns: [
      { kind: 'blackbear', side: 'right', offsetX: -120, y: 555 },
    ],
  },
];

export function buildIntroDialogue(heroId: HeroId): DialogueLine[] {
  const hero = HEROES[heroId];
  return [
    {
      speakerId: 'tang',
      speakerName: '唐老师',
      speakerRole: '西游班班主任（广播求助）',
      side: 'right',
      text: '喂喂！救命呀！妖怪社团把期末《满分真经》抢走了，连我的教案袋也被校门口的黑熊保安扣下了！',
    },
    {
      speakerId: heroId,
      speakerName: hero.name,
      speakerRole: hero.club,
      side: 'left',
      text:
        heroId === 'xiaolongnv'
          ? '放心吧唐老师！黑熊队长是木属性，正好被我的金属性音刃克得死死的！大家出发！'
          : heroId === 'wukong'
          ? '岂有此理，敢扣咱们班的满分秘籍？看俺老孙抄起伸缩金箍棒，从校门口一路打到天台！'
          : `收到唐老师！${hero.name}马上就位，先教训校门口那帮捣蛋鬼，再把黑熊队长拿下！`,
    },
    {
      speakerId: 'tang',
      speakerName: '唐老师',
      speakerRole: '贴心提示',
      side: 'right',
      text: '注意啦：路边贩卖机和公告栏里藏着校园法宝！用金属性攻击或高清相机，能一举打破黑熊精的护盾哦！',
    },
  ];
}

export function buildBossIntroDialogue(heroId: HeroId): DialogueLine[] {
  const hero = HEROES[heroId];
  return [
    {
      speakerId: 'blackbear',
      speakerName: '黑熊精 · 保安队长',
      speakerRole: '木属性 BOSS（弱金）',
      side: 'right',
      text: '哔——！都给俺站住登记！没穿统一校鞋、还带武器进校园？这袋锦襕教案俺就笑纳啦！',
    },
    {
      speakerId: heroId,
      speakerName: hero.name,
      speakerRole: hero.club,
      side: 'left',
      text: '黑熊学长别装正经了！快把唐老师的教案交出来，不然让你尝尝西游社的「课间十连击」！',
    },
    {
      speakerId: 'blackbear',
      speakerName: '黑熊精 · 保安队长',
      speakerRole: '木属性 BOSS（弱金）',
      side: 'right',
      text: '哼哼，俺可是校运会橄榄球冠军！吃俺一招「黑风保安直冲」——撞不飞你算俺输！',
    },
  ];
}

export function buildVictoryDialogue(heroId: HeroId): DialogueLine[] {
  const hero = HEROES[heroId];
  return [
    {
      speakerId: 'blackbear',
      speakerName: '黑熊精 · 保安队长',
      speakerRole: '头晕眼花中',
      side: 'right',
      text: '呜哇…星星好多…别打啦！教案袋还你们！真正抢走《满分真经》的是食堂后厨的红孩儿他们呀！',
    },
    {
      speakerId: heroId,
      speakerName: hero.name,
      speakerRole: hero.club,
      side: 'left',
      text: '干得漂亮！第一份线索到手！下一站——烟火大食堂，咱们一定要把唐老师和满分真经全救回来！',
    },
  ];
}
