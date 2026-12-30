export type ElementType = 'metal' | 'wood' | 'earth' | 'water' | 'fire';

export type HeroId = 'wukong' | 'xiaolongnv' | 'bajie' | 'wujing' | 'bailongma';

export type PortraitId = HeroId | 'blackbear' | 'tang';

export type ScreenMode = 'title' | 'select' | 'playing';

export type EnemyKind = 'xiaozuanfeng' | 'toad' | 'boar' | 'blackbear';

export type ArtifactId = 'camera' | 'metal_ruler' | 'spicy_noodle';

export type ConsumableId = 'sausage' | 'strawberry_milk' | 'bento';

export type PickupKind = ArtifactId | ConsumableId | 'energy_drink';

export type ExpressionKind = 'normal' | 'fierce' | 'happy' | 'hurt' | 'charge' | 'dizzy';

export interface HeroDefinition {
  id: HeroId;
  name: string;
  title: string;
  club: string;
  element: ElementType;
  maxHp: number;
  speed: number;
  baseDamage: number;
  attackReach: number;
  weaponName: string;
  description: string;
  specialName: string;
  specialDesc: string;
  tenHitName: string;
  uniteName: string;
  unitePartner: HeroId;
  uniteDesc: string;
  stats: {
    power: number;     // 1-5
    speed: number;     // 1-5
    range: number;     // 1-5
    defense: number;   // 1-5
  };
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    hair: string;
    hairHighlight: string;
    skin: string;
    eye: string;
    weaponMain: string;
    weaponAccent: string;
    aura: number;
  };
}

export interface ArtifactDefinition {
  id: ArtifactId;
  name: string;
  originName: string;
  element: ElementType | 'neutral';
  description: string;
  color: string;
  icon: string;
}

export interface DialogueLine {
  speakerId: PortraitId;
  speakerName: string;
  speakerRole: string;
  text: string;
  side: 'left' | 'right';
}

export interface InventorySlot {
  id: ArtifactId;
  count: number;
}

export interface BossHudInfo {
  name: string;
  subtitle: string;
  element: ElementType;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  broken: boolean;
  enraged: boolean;
  telegraphText: string | null;
}

export interface CutInOverlayState {
  active: boolean;
  heroId: HeroId;
  partnerId?: HeroId;
  title: string;
  subtitle: string;
  element: ElementType;
}

export interface TenHitOverlayState {
  active: boolean;
  step: number;       // 1..10
  maxSteps: number;
  windowProgress: number; // 0..1
  targetName: string;
}

export interface StageClearStats {
  stageName: string;
  heroId: HeroId;
  elapsedSec: number;
  maxCombo: number;
  score: number;
  perfectDodges: number;
  secretFound: boolean;
  hpRatio: number;
  grade: 'S' | 'A' | 'B' | 'C';
  enemiesDefeated: number;
}

export interface HudSnapshot {
  heroId: HeroId;
  hp: number;
  maxHp: number;
  chi: number;           // 0..300 (each 100 = 1 orb)
  maxChi: number;
  charging: boolean;
  comboCount: number;
  comboTimer: number;    // 0..1
  score: number;
  zoneIndex: number;     // 0, 1, 2
  zoneName: string;
  progressRatio: number; // 0..1
  goArrowVisible: boolean;
  secretFound: boolean;
  inventory: InventorySlot[];
  selectedSlot: number;
  boss: BossHudInfo | null;
  activeDialogue: DialogueLine[] | null;
  dialogueIndex: number;
  cutIn: CutInOverlayState | null;
  tenHit: TenHitOverlayState | null;
  bannerNotice: string | null;
  tutorialHint: string | null;
  paused: boolean;
  gameOver: boolean;
  stageClear: StageClearStats | null;
  rendererLabel: string;
  muted: boolean;
}
