import { Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { ElementType, EnemyKind, ExpressionKind, HeroId } from '../types/game';
import { HEROES } from '../data/characters';
import { ELEMENTS } from '../data/elements';
import { getCharacterSheet, type BakedCharacterSheet, type BakedPart } from './ChibiArtBaker';

const INK = 0x26182f;

function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makePartSprite(part: BakedPart): Sprite {
  const s = new Sprite(part.texture);
  s.width = part.width;
  s.height = part.height;
  s.anchor.set(part.anchorX, part.anchorY);
  return s;
}

export interface RigPoseInput {
  time: number;
  dt: number;
  state:
    | 'idle'
    | 'walk'
    | 'sprint'
    | 'jump'
    | 'attack'
    | 'special'
    | 'tenhit'
    | 'unite'
    | 'dodge'
    | 'charge'
    | 'hurt'
    | 'knockdown'
    | 'dizzy'
    | 'windup'
    | 'dead';
  attackStep: number; // 1..4 ground, 5..6 air, 1..10 tenhit
  attackProgress: number; // 0..1
  aiAction?: 'none' | 'melee' | 'shoot' | 'charge' | 'slam' | 'spin';
  facing: 1 | -1;
  vx: number;
  vz: number;
  z: number;
  hitFlash: number; // 0..1
  expression: ExpressionKind;
  elementAura?: number;
  auraIntensity: number; // 0..1
  enraged?: boolean;
  hpRatio?: number;
  showMiniHp?: boolean;
  telegraphExclaim?: boolean;
}

export class ChibiRig extends Container {
  public readonly isHero: boolean;
  public readonly heroId?: HeroId;
  public readonly enemyKind?: EnemyKind;
  public readonly element: ElementType | 'neutral';
  public readonly baseScale: number;

  private sheet: BakedCharacterSheet;

  // Layered skeletal hierarchy
  private shadow = new Graphics();
  private auraGfx = new Graphics();
  private bodyRoot = new Container();
  private pelvisPivot = new Container();
  private backAccSprite: Sprite;
  private backLegPivot = new Container();
  private frontLegPivot = new Container();
  private backArmPivot = new Container();
  private torsoPivot = new Container();
  private headPivot = new Container();
  private faceSprite: Sprite;
  private frontArmPivot = new Container();
  private weaponPivot = new Container();
  private weaponSprite: Sprite;
  private offhandWeaponSprite?: Sprite;
  private slashGfx = new Graphics();
  private dizzyGfx = new Graphics();
  private overhead = new Container();
  private miniHpBg = new Graphics();
  private miniHpFill = new Graphics();
  private exclaimText: Text;

  // Secondary spring-damper physics state for silky hair/ribbon/head motion
  private ribbonAngle = 0;
  private ribbonVel = 0;
  private headTilt = 0;
  private headTiltVel = 0;
  private squashX = 1;
  private squashY = 1;
  private prevZ = 0;
  private lastFaceKey: ExpressionKind | 'blink' = 'normal';
  private blinkSeed = Math.random() * 10;

  constructor(opts: {
    isHero: boolean;
    heroId?: HeroId;
    enemyKind?: EnemyKind;
    element: ElementType | 'neutral';
    scale?: number;
    elite?: boolean;
  }) {
    super();
    this.isHero = opts.isHero;
    this.heroId = opts.heroId;
    this.enemyKind = opts.enemyKind;
    this.element = opts.element;
    this.baseScale = opts.scale ?? (opts.enemyKind === 'blackbear' ? 1.62 : opts.isHero ? 1.16 : opts.elite ? 1.2 : 1.08);
    this.sheet = getCharacterSheet({ isHero: opts.isHero, heroId: opts.heroId, enemyKind: opts.enemyKind });

    // 1. Soft multi-ring ambient contact shadow on pavement (z = 0)
    this.shadow.ellipse(0, 0, 32 * this.baseScale, 11 * this.baseScale).fill({ color: 0x161028, alpha: 0.24 });
    this.shadow.ellipse(0, 0, 21 * this.baseScale, 7 * this.baseScale).fill({ color: 0x161028, alpha: 0.28 });
    this.addChild(this.shadow);

    // 2. Elemental aura layer
    this.auraGfx.blendMode = 'add';
    this.addChild(this.auraGfx);

    // 3. Articulated Skeleton Hierarchy
    this.bodyRoot.scale.set(this.baseScale);
    this.addChild(this.bodyRoot);
    this.bodyRoot.addChild(this.pelvisPivot);

    const isBear = opts.enemyKind === 'blackbear';
    const hipY = isBear ? -25 : -24;
    const shoulderY = isBear ? -32 : -29;

    // Back Accessory (Ribbons / Backpack / Ponytail)
    this.backAccSprite = makePartSprite(this.sheet.backAcc);
    this.backAccSprite.position.set(opts.heroId === 'bajie' ? -10 : -11, opts.heroId === 'bajie' ? -16 : -45);

    // Legs attached to Pelvis
    const backLegSprite = makePartSprite(this.sheet.legBack);
    backLegSprite.tint = 0xdcd6e8; // Subtle depth shading on back leg!
    this.backLegPivot.addChild(backLegSprite);
    this.backLegPivot.position.set(isBear ? -10 : -7.5, 0);

    const frontLegSprite = makePartSprite(this.sheet.legFront);
    this.frontLegPivot.addChild(frontLegSprite);
    this.frontLegPivot.position.set(isBear ? 10 : 7.5, 0);

    const pelvisSprite = makePartSprite(this.sheet.pelvis);

    // Torso attached to Pelvis
    const torsoSprite = makePartSprite(this.sheet.torso);
    this.torsoPivot.position.set(0, -1);

    // Back Arm attached to Torso
    const backArmSprite = makePartSprite(this.sheet.armBack);
    backArmSprite.tint = 0xded8eb;
    this.backArmPivot.addChild(backArmSprite);
    this.backArmPivot.position.set(isBear ? -21 : -14, shoulderY);
    if (this.sheet.offhandWeapon) {
      this.offhandWeaponSprite = makePartSprite(this.sheet.offhandWeapon);
      this.offhandWeaponSprite.position.set(2, 16);
      this.offhandWeaponSprite.scale.set(0.88);
      this.backArmPivot.addChild(this.offhandWeaponSprite);
    }

    // Head Hierarchy attached to Torso
    const backHairSprite = makePartSprite(this.sheet.backHair);
    const headBaseSprite = makePartSprite(this.sheet.headBase);
    this.faceSprite = makePartSprite(this.sheet.faces.normal);
    const hairFrontSprite = makePartSprite(this.sheet.hairFront);
    this.headPivot.addChild(backHairSprite, headBaseSprite, this.faceSprite, hairFrontSprite);
    this.headPivot.position.set(0, isBear ? -54 : -49);

    // Front Arm + Articulated Weapon Socket attached to Torso
    const frontArmSprite = makePartSprite(this.sheet.armFront);
    this.weaponSprite = makePartSprite(this.sheet.weapon);
    this.weaponPivot.addChild(this.weaponSprite);
    this.weaponPivot.position.set(2, isBear ? 19 : 16);
    this.frontArmPivot.addChild(frontArmSprite, this.weaponPivot);
    this.frontArmPivot.position.set(isBear ? 19 : 13, shoulderY);

    // Compose Torso & Pelvis in crisp depth order
    this.torsoPivot.addChild(
      this.backAccSprite,
      this.backArmPivot,
      torsoSprite,
      this.headPivot,
      this.frontArmPivot,
    );

    this.pelvisPivot.position.set(0, hipY);
    this.pelvisPivot.addChild(this.backLegPivot, pelvisSprite, this.frontLegPivot, this.torsoPivot);

    // Normal blend mode with cel-shaded saturated layers so anime smears POP vividly on bright daylight pavement!
    this.bodyRoot.addChild(this.slashGfx);
    this.bodyRoot.addChild(this.dizzyGfx);

    // 4. Overhead Mini HP Bar, Element Pill & Attack Exclamation
    this.addChild(this.overhead);
    this.overhead.addChild(this.miniHpBg, this.miniHpFill);

    this.exclaimText = new Text({
      text: '!',
      style: new TextStyle({
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fontSize: 32,
        fontWeight: '900',
        fill: '#fde047',
        stroke: { color: '#7f1d1d', width: 6 },
      }),
    });
    this.exclaimText.anchor.set(0.5);
    this.exclaimText.visible = false;
    this.overhead.addChild(this.exclaimText);

    if (!this.isHero && this.element !== 'neutral' && this.enemyKind !== 'blackbear') {
      const meta = ELEMENTS[this.element];
      const badge = new Container();
      badge.position.set(-36, -112 * this.baseScale);
      const bg = new Graphics();
      bg.circle(0, 0, 11.5).fill(hexToNum(meta.color)).stroke({ color: INK, width: 2.3 });
      const label = new Text({
        text: meta.shortLabel,
        style: new TextStyle({
          fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
          fontSize: 12,
          fontWeight: '900',
          fill: '#1e1328',
        }),
      });
      label.anchor.set(0.5);
      badge.addChild(bg, label);
      this.overhead.addChild(badge);
    }
  }

  public cloneSilhouetteColor(): number {
    if (this.isHero && this.heroId) return HEROES[this.heroId].palette.aura;
    return 0x38bdf8;
  }

  public updatePose(p: RigPoseInput): void {
    const t = p.time;
    const dt = Math.min(0.05, Math.max(0.001, p.dt));
    const isBear = this.enemyKind === 'blackbear';
    const hipBaseY = isBear ? -25 : -24;

    // Landing squash impulse!
    if (this.prevZ > 8 && p.z <= 1) {
      this.squashX = 1.24;
      this.squashY = 0.78;
    }
    this.prevZ = p.z;

    // Spring-relax squash back to 1,1
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

    // Shadow scaling with jump height
    const shadowScale = Math.max(0.42, 1 - p.z / 280);
    this.shadow.scale.set(shadowScale, shadowScale * 0.94);
    this.shadow.alpha = 0.9 * shadowScale;
    this.bodyRoot.y = -p.z;

    // Expression & automatic cute blinking
    const blinkCycle = (t + this.blinkSeed) % 3.5;
    const faceKey: ExpressionKind | 'blink' =
      p.expression === 'normal' && blinkCycle > 3.36 ? 'blink' : p.expression;
    if (faceKey !== this.lastFaceKey) {
      this.faceSprite.texture = this.sheet.faces[faceKey].texture;
      this.lastFaceKey = faceKey;
    }

    // Target bone channels
    let pelvisY = hipBaseY;
    let pelvisRot = 0;
    let torsoRot = 0;
    let headY = isBear ? -54 : -49;
    let headTargetRot = 0;
    let backLegRot = 0;
    let frontLegRot = 0;
    let backArmRot = 0.25;
    let frontArmRot = -0.3;
    let weaponRot = 0;
    let weaponScaleX = 1;
    let scaleModX = 1;
    let scaleModY = 1;
    let visualFacing = p.facing;

    this.slashGfx.clear();
    this.dizzyGfx.clear();

    // =========================================================================
    // CHOREOGRAPHED ACTION KEYFRAME CURVES!
    // =========================================================================
    if (p.state === 'idle') {
      const breath = Math.sin(t * 4.4);
      pelvisY += breath * 1.8;
      scaleModY = 1 + breath * 0.025;
      scaleModX = 1 - breath * 0.015;
      headY += Math.sin(t * 4.4 - 0.6) * 1.5;
      frontArmRot = -0.35 + breath * 0.08;
      backArmRot = 0.3 - breath * 0.08;
      weaponRot = -0.25 + breath * 0.06;
    } else if (p.state === 'walk' || p.state === 'sprint') {
      const isSprint = p.state === 'sprint';
      const freq = isSprint ? 17 : 12;
      const stride = isSprint ? 0.85 : 0.56;
      const phase = t * freq;
      pelvisY -= Math.abs(Math.sin(phase)) * (isSprint ? 8.5 : 5.2);
      torsoRot = isSprint ? 0.24 : 0.09;
      headTargetRot = isSprint ? -0.14 : -0.04;
      frontLegRot = Math.sin(phase) * stride;
      backLegRot = -Math.sin(phase) * stride;
      frontArmRot = -0.45 - Math.sin(phase) * stride * 0.72;
      backArmRot = 0.25 + Math.sin(phase) * stride * 0.8;
      weaponRot = isSprint ? -0.75 : -0.35;
      scaleModX = isSprint ? 1.06 : 1.02;
      scaleModY = isSprint ? 0.95 : 0.98;
    } else if (p.state === 'jump') {
      const rising = p.vz > 0;
      torsoRot = rising ? -0.08 : 0.12;
      scaleModX = rising ? 0.91 : 1.05;
      scaleModY = rising ? 1.11 : 0.95;
      frontLegRot = rising ? -0.58 : 0.38;
      backLegRot = rising ? 0.45 : -0.32;
      frontArmRot = rising ? -1.35 : -0.65;
      backArmRot = rising ? -0.85 : 0.65;
      weaponRot = rising ? -0.5 : 0.25;
    } else if (p.state === 'dodge') {
      // Aerodynamic anime dash/roll tumble!
      pelvisRot = 0.58;
      torsoRot = 0.28;
      scaleModX = 1.18;
      scaleModY = 0.84;
      frontLegRot = 0.75;
      backLegRot = -0.85;
      frontArmRot = 1.1;
      backArmRot = -1.1;
      this.bodyRoot.alpha = 0.76;
    } else if (p.state === 'charge') {
      // Super Saiyan / 西游释厄传 active chi gather crouch!
      const vibe = Math.sin(t * 36);
      pelvisY += 4 + vibe * 1.4;
      scaleModX = 1.08 + vibe * 0.03;
      scaleModY = 0.92 - vibe * 0.03;
      torsoRot = -0.1;
      headTargetRot = -0.18;
      frontLegRot = -0.32;
      backLegRot = 0.32;
      frontArmRot = -1.55 + vibe * 0.08;
      backArmRot = -1.45 - vibe * 0.08;
      weaponRot = -0.6;
    } else if (p.state === 'windup') {
      const prog = p.attackProgress;
      if (isBear && p.aiAction === 'charge') {
        // Football-rusher low coil crouch + whistle blow!
        pelvisY += 7;
        torsoRot = 0.28;
        scaleModX = 1.12;
        scaleModY = 0.87;
        frontLegRot = 0.55;
        backLegRot = -0.65;
        frontArmRot = -0.9;
        backArmRot = -1.35; // Hand up near whistle!
        weaponRot = 0.35;
      } else if (isBear && p.aiAction === 'slam') {
        // Raise giant barrier pole overhead with both arms!
        pelvisY += 5 - prog * 12;
        torsoRot = -0.25;
        scaleModX = 0.94;
        scaleModY = 1.08;
        frontArmRot = -2.45;
        backArmRot = -2.25;
        weaponRot = -0.65;
      } else {
        // Clear snappy melee anticipation coil!
        pelvisY += 3;
        torsoRot = -0.26;
        scaleModX = 1.08;
        scaleModY = 0.92;
        frontArmRot = -2.1;
        backArmRot = 0.55;
        weaponRot = -0.5;
      }
    } else if (p.state === 'attack' || p.state === 'special' || p.state === 'tenhit' || p.state === 'unite') {
      const prog = Math.min(1, Math.max(0, p.attackProgress));
      const smearCol = p.elementAura ?? (this.isHero && this.heroId ? HEROES[this.heroId].palette.aura : 0xfde047);

      if (isBear && p.aiAction === 'spin') {
        // Smooth continuous 360-degree Barrier Cyclone!
        visualFacing = Math.cos(t * 20) >= 0 ? 1 : -1;
        scaleModX = 0.72 + 0.36 * Math.abs(Math.cos(t * 20));
        pelvisY -= 6;
        frontArmRot = -0.1;
        backArmRot = 0.1;
        weaponRot = 0;
        weaponScaleX = 1.25;
        this.drawSpinHurricaneVfx(0xef4444, 0xffffff, 108);
      } else if (p.state === 'special' && this.heroId === 'wukong') {
        // Blazing Spear-Thrust Dash with telescoping Golden Staff!
        torsoRot = 0.34;
        scaleModX = 1.18;
        scaleModY = 0.88;
        frontLegRot = -0.65;
        backLegRot = 0.75;
        frontArmRot = -0.05;
        backArmRot = 1.1;
        weaponRot = 0;
        weaponScaleX = 2.15;
        this.drawThrustConeVfx(smearCol, 155, 0.85);
      } else if (p.state === 'special' && this.heroId === 'wujing') {
        // Spinning Hydro-Vortex Sweep!
        visualFacing = Math.cos(t * 22) >= 0 ? 1 : -1;
        frontArmRot = 0;
        weaponScaleX = 1.38;
        this.drawSpinHurricaneVfx(0x38bdf8, 0xe0f2fe, 122);
      } else if (p.state === 'attack' && p.attackStep === 1) {
        // HIT 1: Snappy Horizontal Slash (0..0.2 coil -> 0.2..0.55 snap -> 0.55..1.0 follow)
        const swing = prog < 0.2 ? -easeInOutCubic(prog / 0.2) * 0.6 : -0.6 + easeOutExpo((prog - 0.2) / 0.8) * 2.55;
        torsoRot = -0.16 + Math.max(0, swing) * 0.18;
        frontArmRot = -1.65 + swing * 1.15;
        backArmRot = 0.55 - swing * 0.3;
        weaponRot = -0.35 + swing * 0.4;
        frontLegRot = -0.35;
        backLegRot = 0.4;
        scaleModX = 1 + Math.sin(prog * Math.PI) * 0.14;
        scaleModY = 1 - Math.sin(prog * Math.PI) * 0.09;
        weaponScaleX = this.heroId === 'wukong' ? 1.38 : 1.18;
        if (prog > 0.18 && prog < 0.72) {
          this.drawCrescentSmear(smearCol, 76, -1.3, 0.85, 14, 1 - (prog - 0.18) / 0.54);
        }
      } else if (p.state === 'attack' && p.attackStep === 2) {
        // HIT 2: Crisp Reverse Rising Uppercut Slash!
        const snap = prog < 0.18 ? 0 : easeOutExpo((prog - 0.18) / 0.82);
        pelvisY -= Math.sin(snap * Math.PI) * 7;
        torsoRot = 0.18 - snap * 0.36;
        frontArmRot = 1.05 - snap * 2.95;
        backArmRot = -0.5 + snap * 1.1;
        weaponRot = 0.35 - snap * 0.85;
        frontLegRot = -0.25;
        backLegRot = 0.45;
        weaponScaleX = this.heroId === 'wukong' ? 1.45 : 1.22;
        if (prog > 0.16 && prog < 0.74) {
          this.drawCrescentSmear(smearCol, 82, -0.75, 1.35, 16, 1 - (prog - 0.16) / 0.58);
        }
      } else if (p.state === 'attack' && p.attackStep === 3) {
        // HIT 3: Dynamic 360° Whirlwind Spin Strike!
        const spinPhase = easeInOutCubic(prog) * Math.PI * 2;
        visualFacing = Math.cos(spinPhase) >= 0 ? p.facing : ((p.facing * -1) as 1 | -1);
        scaleModX = 0.65 + 0.45 * Math.abs(Math.cos(spinPhase));
        pelvisY -= Math.sin(prog * Math.PI) * 14;
        torsoRot = 0.16;
        frontArmRot = -0.15;
        backArmRot = 0.75;
        weaponRot = 0.1;
        weaponScaleX = this.heroId === 'wukong' ? 1.6 : 1.28;
        if (prog > 0.12 && prog < 0.82) {
          this.drawSpinHurricaneVfx(smearCol, 0xffffff, 90);
        }
      } else if (p.state === 'attack' && p.attackStep === 5) {
        // AIR HIT 1: Mid-air crescent flip slash!
        const snap = easeOutExpo(prog);
        pelvisRot = -0.35 + snap * 0.75;
        frontArmRot = -1.9 + snap * 2.9;
        weaponScaleX = 1.35;
        if (prog > 0.15 && prog < 0.75) {
          this.drawCrescentSmear(smearCol, 78, -1.5, 1.1, 15, 1 - (prog - 0.15) / 0.6);
        }
      } else if (p.state === 'attack' && p.attackStep === 6) {
        // AIR HIT 2: Downward Helm-Breaker Meteor Slam!
        const snap = easeOutExpo(prog);
        pelvisRot = 0.35;
        torsoRot = 0.3;
        frontArmRot = -2.3 + snap * 3.35;
        backArmRot = -1.8 + snap * 2.6;
        weaponScaleX = this.heroId === 'wukong' ? 1.8 : 1.35;
        if (prog > 0.15 && prog < 0.85) {
          this.drawCrescentSmear(smearCol, 92, -1.7, 1.25, 20, 1 - (prog - 0.15) / 0.7);
        }
      } else {
        // HIT 4 HEAVY FINISHER / SPECIAL / TEN-HIT / UNITE:
        // Deep dramatic anticipation coil -> explosive mega-strike!
        const isUp = p.attackStep % 2 === 1;
        const snap = prog < 0.22 ? 0 : easeOutExpo((prog - 0.22) / 0.78);
        if (prog < 0.22) {
          pelvisY += 6;
          scaleModX = 1.14;
          scaleModY = 0.85;
          torsoRot = -0.28;
          frontArmRot = isUp ? 1.1 : -2.35;
          backArmRot = -0.8;
        } else {
          pelvisY -= Math.sin(snap * Math.PI) * 10;
          torsoRot = -0.25 + snap * 0.62;
          scaleModX = 1 + (1 - snap) * 0.22;
          scaleModY = 1 - (1 - snap) * 0.12;
          frontArmRot = isUp ? 1.1 - snap * 3.1 : -2.35 + snap * 3.25;
          backArmRot = -frontArmRot * 0.45;
          weaponRot = isUp ? -0.55 : 0.35;
          weaponScaleX = this.heroId === 'wukong' ? 2.15 : 1.42;
          if (prog < 0.82) {
            this.drawCrescentSmear(
              smearCol,
              p.state === 'special' || p.state === 'unite' ? 106 : 96,
              isUp ? -0.85 : -1.65,
              isUp ? 1.35 : 1.05,
              p.state === 'special' ? 22 : 18,
              1 - (prog - 0.22) / 0.6,
            );
          }
        }
      }
    } else if (p.state === 'hurt') {
      torsoRot = -0.38;
      headTargetRot = -0.28;
      scaleModX = 0.88;
      scaleModY = 1.12;
      frontArmRot = -1.35;
      backArmRot = 1.05;
      frontLegRot = 0.25;
      backLegRot = -0.35;
    } else if (p.state === 'knockdown' || p.state === 'dead') {
      // Dynamic mid-air tumble spin when launched high!
      if (p.z > 14) {
        pelvisRot = -1.2 - p.z * 0.012;
        frontLegRot = 0.45;
        backLegRot = -0.4;
        frontArmRot = -1.5;
        backArmRot = 1.2;
      } else {
        pelvisRot = -1.48;
        pelvisY = -10;
        frontLegRot = 0.2;
        backLegRot = -0.15;
        frontArmRot = -0.8;
      }
    } else if (p.state === 'dizzy') {
      const sway = Math.sin(t * 7.5);
      torsoRot = sway * 0.16;
      headTargetRot = sway * 0.22;
      frontArmRot = 0.3 + sway * 0.15;
      backArmRot = -0.3 - sway * 0.15;
      for (let i = 0; i < 3; i++) {
        const ang = t * 5.2 + (i * Math.PI * 2) / 3;
        const sxStar = Math.cos(ang) * 28;
        const syStar = (isBear ? -122 : -108) + Math.sin(ang) * 7.5;
        this.dizzyGfx.star(sxStar, syStar, 5, 7, 3.2).fill(0xfde047).stroke({ color: INK, width: 1.6 });
      }
    }

    if (p.state !== 'dodge') {
      this.bodyRoot.alpha = p.state === 'dead' ? 0.72 : 1;
    }

    // Secondary Spring-Damper Physics for Hair Ribbons / Ponytail / Head Follow-through!
    const speedDrag = Math.max(-0.65, Math.min(0.65, (-p.vx * visualFacing) / 680));
    const ribbonTarget = speedDrag + Math.sin(t * 8.5) * 0.08 + (p.vz / 1600);
    this.ribbonVel += (ribbonTarget - this.ribbonAngle) * 140 * dt;
    this.ribbonVel *= Math.exp(-10 * dt);
    this.ribbonAngle += this.ribbonVel * dt;

    this.headTiltVel += (headTargetRot - this.headTilt) * 160 * dt;
    this.headTiltVel *= Math.exp(-12 * dt);
    this.headTilt += this.headTiltVel * dt;

    // Apply composed bone transforms!
    this.bodyRoot.scale.set(
      visualFacing * this.baseScale * scaleModX * this.squashX,
      this.baseScale * scaleModY * this.squashY,
    );
    this.pelvisPivot.y = pelvisY;
    this.pelvisPivot.rotation = pelvisRot;
    this.torsoPivot.rotation = torsoRot;
    this.headPivot.y = headY;
    this.headPivot.rotation = this.headTilt;
    this.backAccSprite.rotation = this.ribbonAngle;
    this.backLegPivot.rotation = backLegRot;
    this.frontLegPivot.rotation = frontLegRot;
    this.backArmPivot.rotation = backArmRot;
    this.frontArmPivot.rotation = frontArmRot;
    this.weaponPivot.rotation = weaponRot;
    this.weaponPivot.scale.set(weaponScaleX, 1);

    // Crisp impact white/gold hit-flash!
    if (p.hitFlash > 0.08) {
      this.torsoPivot.tint = 0xfff8dc;
      this.bodyRoot.alpha = 0.75 + Math.sin(t * 90) * 0.25;
    } else if (p.enraged) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 14);
      this.torsoPivot.tint = pulse > 0.5 ? 0xffcfd2 : 0xffffff;
    } else {
      this.torsoPivot.tint = 0xffffff;
    }

    // Elemental Aura + Rising Chi Streaks
    this.auraGfx.clear();
    if (p.auraIntensity > 0.02) {
      const auraColor = p.elementAura ?? 0xfbbf24;
      const r1 = (36 + Math.sin(t * 16) * 6) * this.baseScale;
      const r2 = (54 + Math.cos(t * 12) * 8) * this.baseScale;
      this.auraGfx.ellipse(0, -p.z - 2, r2, r2 * 0.34).fill({ color: auraColor, alpha: 0.28 * p.auraIntensity });
      this.auraGfx.circle(0, -p.z - 48 * this.baseScale, r1).fill({ color: auraColor, alpha: 0.16 * p.auraIntensity });
      for (let i = 0; i < 5; i++) {
        const phase = (t * 2.8 + i * 0.2) % 1;
        const ax = Math.sin(i * 2.3 + t * 5) * 28 * this.baseScale;
        const ay = -p.z - phase * 105 * this.baseScale;
        this.auraGfx
          .roundRect(ax - 2.2, ay, 4.4, 22 * this.baseScale, 2.2)
          .fill({ color: 0xffffff, alpha: (1 - phase) * 0.7 * p.auraIntensity });
      }
    }

    // Mini overhead HP bar for regular enemies
    this.miniHpBg.clear();
    this.miniHpFill.clear();
    if (p.showMiniHp && p.hpRatio !== undefined && p.hpRatio > 0 && p.hpRatio < 1) {
      const bw = 52;
      const bh = 7.5;
      const by = -114 * this.baseScale - p.z;
      this.miniHpBg.roundRect(-bw / 2, by, bw, bh, 3.8).fill(0x1f1629).stroke({ color: 0xffffff, width: 1.6 });
      this.miniHpFill
        .roundRect(-bw / 2 + 1.5, by + 1.5, Math.max(2, (bw - 3) * p.hpRatio), bh - 3, 2.5)
        .fill(p.hpRatio > 0.35 ? 0xfb7185 : 0xfbbf24);
    }

    this.exclaimText.visible = Boolean(p.telegraphExclaim);
    if (this.exclaimText.visible) {
      this.exclaimText.position.set(0, -132 * this.baseScale - p.z + Math.sin(t * 28) * 3.5);
    }
  }

  private drawCrescentSmear(
    color: number,
    radius: number,
    startAng: number,
    endAng: number,
    width: number,
    alpha: number,
  ): void {
    const a = Math.max(0, Math.min(1, alpha));
    // 1. Crisp dark anime ink outer rim for unmistakable daylight contrast!
    this.slashGfx
      .arc(16, -42, radius + 3, startAng - 0.04, endAng + 0.04)
      .stroke({ color: INK, width: width + 5, alpha: a * 0.52 });
    // 2. Deep saturated elemental main crescent ribbon
    this.slashGfx
      .arc(16, -42, radius, startAng, endAng)
      .stroke({ color, width: width + 1, alpha: a * 0.94 });
    // 3. Luminous golden-yellow secondary ribbon
    this.slashGfx
      .arc(16, -42, radius - width * 0.16, startAng + 0.08, endAng - 0.05)
      .stroke({ color: 0xfef08a, width: Math.max(5, width * 0.52), alpha: a * 0.9 });
    // 4. Razor-sharp white anime highlight core!
    this.slashGfx
      .arc(16, -42, radius - width * 0.3, startAng + 0.18, endAng - 0.1)
      .stroke({ color: 0xffffff, width: Math.max(3, width * 0.28), alpha: a * 0.98 });
  }

  private drawSpinHurricaneVfx(primary: number, secondary: number, radius: number): void {
    this.slashGfx.ellipse(0, -38, radius + 4, (radius + 4) * 0.35).stroke({ color: INK, width: 22, alpha: 0.42 });
    this.slashGfx.ellipse(0, -38, radius, radius * 0.34).stroke({ color: primary, width: 17, alpha: 0.9 });
    this.slashGfx.ellipse(0, -44, radius * 0.86, radius * 0.28).stroke({ color: 0xfef08a, width: 9, alpha: 0.92 });
    this.slashGfx.ellipse(0, -44, radius * 0.82, radius * 0.26).stroke({ color: secondary, width: 4, alpha: 0.95 });
  }

  private drawThrustConeVfx(color: number, length: number, alpha: number): void {
    // Blazing cel-shaded multi-layer anime spear/fire cone!
    this.slashGfx
      .moveTo(4, -66)
      .lineTo(length + 18, -42)
      .lineTo(4, -18)
      .closePath()
      .fill({ color: 0x991b1b, alpha: alpha * 0.72 })
      .stroke({ color: INK, width: 3, alpha: alpha * 0.7 });
    this.slashGfx
      .moveTo(10, -58)
      .lineTo(length + 12, -42)
      .lineTo(10, -26)
      .closePath()
      .fill({ color, alpha: alpha * 0.92 });
    this.slashGfx
      .moveTo(18, -50)
      .lineTo(length + 4, -42)
      .lineTo(18, -34)
      .closePath()
      .fill({ color: 0xfef08a, alpha: alpha * 0.95 });
    this.slashGfx
      .moveTo(26, -45)
      .lineTo(length - 4, -42)
      .lineTo(26, -39)
      .closePath()
      .fill({ color: 0xffffff, alpha: alpha * 0.98 });
  }
}
