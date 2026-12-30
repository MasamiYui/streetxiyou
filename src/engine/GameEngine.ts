import { Application, Container, Graphics, RendererType, Text, TextStyle } from 'pixi.js';
import { ShockwaveFilter } from 'pixi-filters';
import type {
  ArtifactId,
  BossHudInfo,
  ConsumableId,
  CutInOverlayState,
  DialogueLine,
  ElementType,
  EnemyKind,
  ExpressionKind,
  HeroId,
  HudSnapshot,
  InventorySlot,
  PickupKind,
  StageClearStats,
  TenHitOverlayState,
} from '../types/game';
import { HEROES } from '../data/characters';
import { ELEMENTS, getElementMultiplier } from '../data/elements';
import { ARTIFACTS, CONSUMABLES } from '../data/items';
import {
  buildBossIntroDialogue,
  buildIntroDialogue,
  buildVictoryDialogue,
  STAGE_1_CONFIG,
  STAGE_1_WAVES,
} from '../data/stage1';
import { AudioEngine } from './AudioEngine';
import { InputManager } from './InputManager';
import { ChibiRig } from './ChibiRenderer';
import { CampusSceneRenderer } from './CampusSceneRenderer';
import { VfxManager } from './VfxManager';

const VIEW_W = 1280;
const VIEW_H = 720;
const GRAVITY = 1750;

interface FighterEntity {
  id: number;
  isHero: boolean;
  heroId?: HeroId;
  enemyKind?: EnemyKind;
  name: string;
  element: ElementType | 'neutral';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldBrokenTimer: number;
  enraged: boolean;
  summonedReinforcements: boolean;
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
  stateTimer: number;
  stateDuration: number;
  attackStep: number;
  attackBuffered: boolean;
  attackDidHit: Set<number>;
  invulnTimer: number;
  hitFlash: number;
  slipCooldown: number;
  slowTimer: number;
  aiCooldown: number;
  aiAction: 'none' | 'melee' | 'shoot' | 'charge' | 'slam' | 'spin';
  aiTelegraphText: string | null;
  chargeDir: 1 | -1;
  rig: ChibiRig;
  deathFade: number;
  elite?: boolean;
  bouncedOnce?: boolean;
  airComboCount?: number;
}

interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  element: ElementType | 'neutral';
  kind: 'chalk' | 'paper_plane' | 'ruler' | 'noodle' | 'boomerang';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  shieldDamage: number;
  radius: number;
  life: number;
  maxLife: number;
  hitIds: Set<number>;
  gfx: Graphics;
  returning?: boolean;
}

interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  vz: number;
  age: number;
  container: Container;
}

interface BreakablePropState {
  id: 'vending' | 'noticeboard';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  hitFlash: number;
}

export class GameEngine {
  private app = new Application();
  private hostEl: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  public readonly audio = new AudioEngine();
  private input = new InputManager();

  private rootContainer = new Container();
  private worldContainer = new Container();
  private entityLayer = new Container();
  private scene!: CampusSceneRenderer;
  private vfx = new VfxManager();

  private shockwaveFilter: ShockwaveFilter | null = null;
  private shockwaveTime = -1;

  private heroId: HeroId;
  private player!: FighterEntity;
  private partnerRig: ChibiRig | null = null;
  private partnerTimer = 0;
  private enemies: FighterEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private breakables: BreakablePropState[] = [];

  private nextId = 1;
  private time = 0;
  private elapsedStageSec = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private shakeAmp = 0;
  private cameraZoom = 1;
  private targetCameraZoom = 1;
  private afterimageAccum = 0;
  private lastDt = 1 / 60;
  private cameraX = 0;
  private lockMinX = 0;
  private lockMaxX = STAGE_1_CONFIG.worldWidth;
  private activeWaveIdx = -1;
  private clearedWaves = new Set<number>();
  private bossTriggered = false;
  private bossDefeated = false;

  // Player combat resources & stats
  private chi = 100; // start with 1 full orb so players can test skills right away!
  private readonly maxChi = 300;
  private chargeSfxAccum = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private score = 0;
  private perfectDodges = 0;
  private enemiesDefeated = 0;
  private secretFound = false;
  private inventory: InventorySlot[] = [{ id: 'spicy_noodle', count: 1 }];
  private selectedSlot = 0;

  // Ten-Hit Rhythm Combo state (课间十连击)
  private tenHitActive = false;
  private tenHitTargetId = -1;
  private tenHitStep = 0;
  private tenHitWindowTimer = 0;
  private readonly tenHitWindowMax = 0.58;

  // Overlays & flow
  private activeDialogue: DialogueLine[] | null = null;
  private dialogueIndex = 0;
  private dialogueOnFinish: (() => void) | null = null;
  private cutIn: CutInOverlayState | null = null;
  private cutInTimer = 0;
  private bannerNotice: string | null = null;
  private bannerTimer = 0;
  private tutorialHint: string | null = 'WASD移动 · J连招 · K跳跃 · L闪避 · 按住U蓄气 · I小必杀 · 前+I十连击 · O合体技';
  private paused = false;
  private gameOver = false;
  private stageClear: StageClearStats | null = null;
  private paperPlaneTimer = 3.5;

  private hudPushAccum = 0;
  private destroyed = false;
  private rendererLabel = 'WebGL2';

  constructor(hostEl: HTMLElement, heroId: HeroId, onHudUpdate: (snap: HudSnapshot) => void) {
    this.hostEl = hostEl;
    this.heroId = heroId;
    this.onHudUpdate = onHudUpdate;
  }

  public async init(): Promise<void> {
    await this.app.init({
      width: VIEW_W,
      height: VIEW_H,
      preference: 'webgpu',
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      backgroundColor: 0x161b2e,
    });

    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }

    this.rendererLabel = this.app.renderer.type === RendererType.WEBGPU ? 'PixiJS v8 · WebGPU' : 'PixiJS v8 · WebGL2';

    const canvas = this.app.canvas;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.objectFit = 'contain';
    canvas.style.display = 'block';
    this.hostEl.innerHTML = '';
    this.hostEl.appendChild(canvas);

    this.scene = new CampusSceneRenderer(VIEW_W, VIEW_H);

    // Layer hierarchy
    this.app.stage.addChild(this.rootContainer);
    this.rootContainer.addChild(this.scene.farLayer);
    this.rootContainer.addChild(this.scene.midLayer);
    this.rootContainer.addChild(this.scene.worldBgLayer);
    this.rootContainer.addChild(this.worldContainer);
    this.worldContainer.addChild(this.vfx.groundOverlayLayer);
    this.worldContainer.addChild(this.entityLayer);
    this.worldContainer.addChild(this.vfx.worldVfxLayer);
    this.rootContainer.addChild(this.scene.sunbeamLayer);
    this.rootContainer.addChild(this.scene.foregroundLayer);
    this.rootContainer.addChild(this.vfx.screenFlashGfx);

    this.initStage1Entities();
    this.input.attach();
    this.audio.unlock();
    this.audio.setBgm('campus');

    // Open with cute campus story dialogue
    this.startDialogue(buildIntroDialogue(this.heroId), () => {
      this.showBanner('第 1 关 · 银杏校门出发！', 2.2);
    });

    this.pushHud();
    this.app.ticker.add(this.onTick);
  }

  public destroy(): void {
    this.destroyed = true;
    this.input.detach();
    this.audio.dispose();
    try {
      this.app.ticker.remove(this.onTick);
      this.app.destroy(true, { children: true });
    } catch {
      // safe cleanup
    }
  }

  public togglePause(): void {
    if (this.gameOver || this.stageClear) return;
    this.paused = !this.paused;
    this.audio.playUiClick();
    this.pushHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.pushHud();
  }

  public advanceDialogue(): void {
    if (!this.activeDialogue) return;
    this.audio.unlock();
    this.audio.playUiClick();
    this.dialogueIndex++;
    if (this.dialogueIndex >= this.activeDialogue.length) {
      const cb = this.dialogueOnFinish;
      this.activeDialogue = null;
      this.dialogueIndex = 0;
      this.dialogueOnFinish = null;
      cb?.();
    }
    this.pushHud();
  }

  public skipDialogue(): void {
    if (!this.activeDialogue) return;
    this.audio.unlock();
    const cb = this.dialogueOnFinish;
    this.activeDialogue = null;
    this.dialogueIndex = 0;
    this.dialogueOnFinish = null;
    cb?.();
    this.pushHud();
  }

  public selectArtifactSlot(idx: number): void {
    if (idx >= 0 && idx < this.inventory.length) {
      this.selectedSlot = idx;
      this.audio.playUiClick();
      this.pushHud();
    }
  }

  private initStage1Entities(): void {
    const hero = HEROES[this.heroId];
    const rig = new ChibiRig({
      isHero: true,
      heroId: this.heroId,
      element: hero.element,
    });
    this.entityLayer.addChild(rig);

    this.player = {
      id: this.nextId++,
      isHero: true,
      heroId: this.heroId,
      name: hero.name,
      element: hero.element,
      x: 190,
      y: 560,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: 1,
      hp: hero.maxHp,
      maxHp: hero.maxHp,
      shield: 0,
      maxShield: 0,
      shieldBrokenTimer: 0,
      enraged: false,
      summonedReinforcements: false,
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      attackStep: 0,
      attackBuffered: false,
      attackDidHit: new Set(),
      invulnTimer: 0,
      hitFlash: 0,
      slipCooldown: 0,
      slowTimer: 0,
      aiCooldown: 0,
      aiAction: 'none',
      aiTelegraphText: null,
      chargeDir: 1,
      rig,
      deathFade: 1,
    };

    // Breakable interactive campus props
    this.breakables = [
      { id: 'vending', x: 920, y: 452, hp: 3, maxHp: 3, broken: false, hitFlash: 0 },
      { id: 'noticeboard', x: 2150, y: 452, hp: 4, maxHp: 4, broken: false, hitFlash: 0 },
    ];
  }

  private startDialogue(lines: DialogueLine[], onFinish?: () => void): void {
    this.activeDialogue = lines;
    this.dialogueIndex = 0;
    this.dialogueOnFinish = onFinish ?? null;
    this.pushHud();
  }

  private showBanner(text: string, duration = 2.0): void {
    this.bannerNotice = text;
    this.bannerTimer = duration;
  }

  private triggerShockwave(worldX: number, worldY: number): void {
    try {
      const screenX = (worldX - this.cameraX) / VIEW_W;
      const screenY = worldY / VIEW_H;
      this.shockwaveFilter = new ShockwaveFilter({
        center: { x: screenX * VIEW_W, y: screenY * VIEW_H },
        speed: 520,
        amplitude: 22,
        wavelength: 110,
        radius: 560,
        time: 0,
      });
      this.rootContainer.filters = [this.shockwaveFilter];
      this.shockwaveTime = 0;
    } catch {
      this.shockwaveFilter = null;
    }
  }

  private onTick = (): void => {
    const rawDt = Math.min(this.app.ticker.deltaMS / 1000, 0.05);
    const inp = this.input.poll(this.player.facing);

    if (inp.pausePressed && !this.activeDialogue && !this.gameOver && !this.stageClear) {
      this.togglePause();
    }

    if (this.activeDialogue) {
      if (inp.confirmPressed) {
        this.advanceDialogue();
      }
      this.scene.update(rawDt * 0.4, this.time, this.cameraX);
      this.time += rawDt * 0.4;
      this.updateVisualTransforms();
      return;
    }

    if (this.paused || this.gameOver || this.stageClear) {
      return;
    }

    // Cut-in cinematic freeze moment
    if (this.cutInTimer > 0) {
      this.cutInTimer -= rawDt;
      if (this.cutInTimer <= 0) {
        this.cutIn = null;
        this.pushHud();
      }
      this.vfx.update(rawDt * 0.25, VIEW_W, VIEW_H);
      return;
    }

    // Hitstop (punchy impact freeze!)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateShake(rawDt);
      return;
    }

    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      dt = rawDt * 0.35;
    }

    this.time += dt;
    this.lastDt = dt;
    this.elapsedStageSec += rawDt;

    // Smooth camera zoom punch recovery
    this.targetCameraZoom += (1 - this.targetCameraZoom) * Math.min(1, rawDt * 4.5);
    this.cameraZoom += (this.targetCameraZoom - this.cameraZoom) * Math.min(1, rawDt * 12);

    // Update GPU shockwave filter
    if (this.shockwaveFilter && this.shockwaveTime >= 0) {
      this.shockwaveTime += rawDt;
      this.shockwaveFilter.time = this.shockwaveTime;
      if (this.shockwaveTime > 0.72) {
        this.rootContainer.filters = [];
        this.shockwaveFilter = null;
        this.shockwaveTime = -1;
      }
    }

    // Timers
    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) this.bannerNotice = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboTimer = 0;
      }
    }

    // Update partner assist visual
    if (this.partnerRig && this.partnerTimer > 0) {
      this.partnerTimer -= dt;
      this.partnerRig.x += this.player.facing * 520 * dt;
      this.partnerRig.updatePose({
        time: this.time,
        dt,
        state: 'unite',
        attackStep: Math.floor(this.time * 12) % 4,
        attackProgress: (this.time * 4) % 1,
        facing: this.player.facing,
        vx: this.player.facing * 520,
        vz: 0,
        z: 18 + Math.sin(this.time * 14) * 14,
        hitFlash: 0,
        expression: 'fierce',
        auraIntensity: 1,
        elementAura: HEROES[HEROES[this.heroId].unitePartner].palette.aura,
      });
      if (this.partnerTimer <= 0) {
        this.partnerRig.destroy();
        this.partnerRig = null;
      }
    }

    this.vfx.clearTelegraphs();
    this.updatePlayer(dt, inp);
    this.updateStageWavesAndHazards(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateCamera(dt);
    this.scene.update(dt, this.time, this.cameraX);
    this.updateBreakableVisuals(dt);
    this.vfx.update(dt, VIEW_W, VIEW_H);
    this.updateVisualTransforms();
    this.updateShake(rawDt);

    // Push throttled HUD snapshot (~20fps for React UI, zero jank)
    this.hudPushAccum += rawDt;
    if (this.hudPushAccum >= 0.05) {
      this.hudPushAccum = 0;
      this.pushHud();
    }
  };

  private updatePlayer(dt: number, inp: ReturnType<InputManager['poll']>): void {
    const p = this.player;
    const hero = HEROES[this.heroId];

    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt * 5;
    if (p.slipCooldown > 0) p.slipCooldown -= dt;
    if (p.slowTimer > 0) p.slowTimer -= dt;

    // Artifact slot switching
    if (inp.cyclePrevPressed && this.inventory.length > 1) {
      this.selectedSlot = (this.selectedSlot - 1 + this.inventory.length) % this.inventory.length;
      this.audio.playUiClick();
    }
    if (inp.cycleNextPressed && this.inventory.length > 1) {
      this.selectedSlot = (this.selectedSlot + 1) % this.inventory.length;
      this.audio.playUiClick();
    }

    // Use Campus Artifact (H)
    if (inp.itemPressed && p.state !== 'hurt' && p.state !== 'knockdown' && p.state !== 'dead') {
      this.useSelectedArtifact();
    }

    // Handle Ten-Hit Rhythm Combo state (课间十连击!)
    if (this.tenHitActive) {
      this.updateTenHitCombo(dt, inp);
      this.applyPlayerPhysics(dt);
      return;
    }

    // Hurt / Knockdown recovery
    if (p.state === 'hurt' || p.state === 'knockdown') {
      p.stateTimer += dt;
      p.vx *= 0.88;
      p.vy *= 0.88;
      if (p.stateTimer >= p.stateDuration && p.z <= 0.5) {
        p.state = 'idle';
        p.stateTimer = 0;
      }
      this.applyPlayerPhysics(dt);
      return;
    }

    // Unite Super Move (O, costs 200 Chi) — can cancel idle/walk/attack!
    if (inp.unitePressed && this.chi >= 200 && p.state !== 'unite') {
      this.launchUniteSuper();
      return;
    }

    // Dodge Roll (L) — cancels most moves for responsive modern action feel!
    if (inp.dodgePressed && p.state !== 'dodge' && p.state !== 'unite') {
      this.startPlayerDodge(inp);
      return;
    }

    // Dodge update + stylish afterimage trail!
    if (p.state === 'dodge') {
      p.stateTimer += dt;
      this.afterimageAccum += dt;
      if (this.afterimageAccum >= 0.055) {
        this.afterimageAccum = 0;
        this.vfx.spawnAfterimage(p.x, p.y, p.z, p.facing, 0x38bdf8, 1.15);
      }
      if (p.stateTimer >= p.stateDuration) {
        p.state = 'idle';
        p.vx *= 0.4;
        p.vy *= 0.4;
      }
      this.applyPlayerPhysics(dt);
      return;
    }

    // Active Unite state
    if (p.state === 'unite') {
      p.stateTimer += dt;
      p.vx *= 0.9;
      if (p.stateTimer >= p.stateDuration) {
        p.state = 'idle';
      }
      this.applyPlayerPhysics(dt);
      return;
    }

    // Active Elemental Special (I)
    if (p.state === 'special') {
      p.stateTimer += dt;
      const prog = Math.min(1, p.stateTimer / p.stateDuration);
      this.afterimageAccum += dt;
      if (this.afterimageAccum >= 0.06) {
        this.afterimageAccum = 0;
        this.vfx.spawnAfterimage(p.x, p.y, p.z, p.facing, hero.palette.aura, 1.18);
      }
      if (this.heroId === 'wukong') {
        p.vx = p.facing * 540 * (1 - prog * 0.42);
        if (prog > 0.14 && prog < 0.84) {
          this.checkPlayerMeleeHit({
            rangeX: 128,
            rangeY: 58,
            damage: hero.baseDamage * 2.15,
            shieldDamage: 50,
            knockX: 290,
            launchZ: 440,
            heavy: true,
            element: hero.element,
          });
        }
      } else if (this.heroId === 'bajie') {
        if (prog < 0.45) {
          p.vx = p.facing * 185;
        } else if (p.attackDidHit.size === 0 && prog >= 0.48) {
          this.shakeAmp = 15;
          this.targetCameraZoom = 1.05;
          this.audio.playHit(true, false);
          this.vfx.spawnElementBurst(p.x + p.facing * 35, p.y, 8, hero.palette.aura, 30);
          this.triggerShockwave(p.x + p.facing * 35, p.y);
          this.checkPlayerMeleeHit({
            rangeX: 190,
            rangeY: 96,
            damage: hero.baseDamage * 2.35,
            shieldDamage: 62,
            knockX: 300,
            launchZ: 500,
            heavy: true,
            element: hero.element,
            centered: true,
          });
          p.attackDidHit.add(-999);
        }
      } else if (this.heroId === 'wujing') {
        p.vx = p.facing * 145;
        if (prog > 0.15 && prog < 0.85) {
          if (Math.random() < 0.4) {
            this.vfx.spawnHitSparks(p.x + (Math.random() - 0.5) * 150, p.y, 35, hero.palette.aura, false);
          }
          this.checkPlayerMeleeHit({
            rangeX: 160,
            rangeY: 88,
            damage: hero.baseDamage * 1.95,
            shieldDamage: 48,
            knockX: 220,
            launchZ: 300,
            heavy: true,
            element: hero.element,
            centered: true,
            applySlow: true,
          });
        }
      } else if (this.heroId === 'bailongma') {
        p.vx = p.facing * 390 * (1 - prog * 0.48);
        if (prog > 0.12 && prog < 0.8) {
          this.checkPlayerMeleeHit({
            rangeX: 126,
            rangeY: 64,
            damage: hero.baseDamage * 2.15,
            shieldDamage: 48,
            knockX: 220,
            launchZ: 560,
            heavy: true,
            element: hero.element,
          });
        }
      } else if (this.heroId === 'xiaolongnv') {
        p.vx *= 0.82;
      }

      if (p.stateTimer >= p.stateDuration) {
        p.state = 'idle';
      }
      this.applyPlayerPhysics(dt);
      return;
    }

    // Choreographed 4-Hit Ground Combo + 2-Hit Aerial Juggle & Helm-Breaker Slam!
    if (p.state === 'attack') {
      p.stateTimer += dt;
      const isAirHit1 = p.attackStep === 5;
      const isAirSlam = p.attackStep === 6;

      if (inp.attackPressed && p.stateTimer > p.stateDuration * 0.22) {
        if (p.z <= 4 && p.attackStep < 4) {
          p.attackBuffered = true;
        } else if (isAirHit1 && (p.airComboCount ?? 0) < 2) {
          p.attackBuffered = true;
        }
      }

      const prog = p.stateTimer / p.stateDuration;
      if (isAirSlam) {
        // Helm-breaker downward plunge!
        p.vz = Math.min(p.vz, -760);
      }

      if (prog >= 0.2 && prog <= 0.68) {
        const isFinisher = p.attackStep === 4 || isAirSlam;
        const isSpin3 = p.attackStep === 3;
        const dmgMult = isFinisher ? 1.65 : isSpin3 ? 1.28 : isAirHit1 ? 1.15 : 1.0;
        this.checkPlayerMeleeHit({
          rangeX: hero.attackReach + (isFinisher ? 34 : isSpin3 ? 20 : 6),
          rangeY: isSpin3 ? 68 : 50,
          damage: hero.baseDamage * dmgMult,
          shieldDamage: isFinisher ? 32 : isSpin3 ? 18 : 13,
          knockX: isFinisher ? 330 : isSpin3 ? 110 : 85,
          launchZ: isAirSlam ? 420 : isFinisher ? 420 : isAirHit1 ? 260 : isSpin3 ? 140 : 0,
          heavy: isFinisher || isSpin3,
          element: isFinisher || isSpin3 ? hero.element : 'neutral',
          centered: isSpin3,
        });
      }
      p.vx *= 0.86;
      p.vy *= 0.84;

      if (p.stateTimer >= p.stateDuration) {
        if (p.attackBuffered && isAirHit1 && p.z > 8) {
          p.airComboCount = 2;
          this.startPlayerMelee(6); // Air Helm-Breaker Slam!
        } else if (p.attackBuffered && p.attackStep < 4) {
          this.startPlayerMelee(p.attackStep + 1);
        } else {
          p.state = p.z > 1 ? 'jump' : 'idle';
          p.attackStep = 0;
        }
      }
      this.applyPlayerPhysics(dt);
      return;
    }

    // Trigger Ten-Hit Rhythm Combo (前 + I, costs 100 Chi)
    if (inp.tenHitPressed && this.chi >= 100 && p.z <= 5) {
      this.tryStartTenHitCombo();
      this.applyPlayerPhysics(dt);
      return;
    }

    // Trigger Elemental Special (I, costs 100 Chi)
    if (inp.specialPressed && this.chi >= 100) {
      this.startElementalSpecial();
      this.applyPlayerPhysics(dt);
      return;
    }

    // Active Chi Charging (Hold U)
    if (inp.chargeHeld && p.z <= 2) {
      p.state = 'charge';
      p.vx *= 0.78;
      p.vy *= 0.78;
      this.chi = Math.min(this.maxChi, this.chi + 92 * dt);
      this.chargeSfxAccum += dt;
      if (this.chargeSfxAccum > 0.16) {
        this.chargeSfxAccum = 0;
        this.audio.playChargeTick();
      }
      this.applyPlayerPhysics(dt);
      return;
    }

    // Start Melee Attack (J)
    if (inp.attackPressed) {
      if (p.z > 10) {
        p.airComboCount = 1;
        p.vz = Math.max(p.vz, 210); // Slight air-hang lift!
        this.startPlayerMelee(5); // Air Juggle Slash 1 -> can cancel into 6 Helm-Breaker!
      } else if (p.state === 'sprint') {
        this.vfx.spawnAfterimage(p.x, p.y, p.z, p.facing, hero.palette.aura, 1.18);
        this.startPlayerMelee(4); // Dash power launcher!
        p.vx = p.facing * 450;
      } else {
        this.startPlayerMelee(1);
      }
      this.applyPlayerPhysics(dt);
      return;
    }

    // Jump (K)
    if (inp.jumpPressed && p.z <= 2) {
      p.vz = 680;
      p.state = 'jump';
      this.audio.playJump();
      this.vfx.spawnDustPuff(p.x, p.y, 4);
    }

    // Movement (8-way 2.5D) + Sprint Afterimage Trail!
    const speedMult = (p.slowTimer > 0 ? 0.65 : 1) * (inp.sprinting ? 1.48 : 1.0);
    const len = Math.hypot(inp.moveX, inp.moveY);
    if (len > 0.1) {
      const nx = inp.moveX / Math.max(1, len);
      const ny = inp.moveY / Math.max(1, len);
      p.vx = nx * hero.speed * speedMult;
      p.vy = ny * hero.speed * 0.64 * speedMult;
      if (Math.abs(nx) > 0.15) p.facing = nx > 0 ? 1 : -1;
      if (p.z <= 2) {
        p.state = inp.sprinting ? 'sprint' : 'walk';
        if (inp.sprinting) {
          this.afterimageAccum += dt;
          if (this.afterimageAccum >= 0.085) {
            this.afterimageAccum = 0;
            this.vfx.spawnAfterimage(p.x, p.y, p.z, p.facing, hero.palette.aura, 1.1);
            this.vfx.spawnDustPuff(p.x, p.y, 1);
          }
        }
      }
    } else {
      p.vx *= 0.72;
      p.vy *= 0.72;
      if (p.z <= 2) p.state = 'idle';
    }

    this.applyPlayerPhysics(dt);
  }

  private applyPlayerPhysics(dt: number): void {
    const p = this.player;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.z > 0 || p.vz !== 0) {
      p.vz -= GRAVITY * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
        p.airComboCount = 0;
        this.vfx.spawnDustPuff(p.x, p.y, 5);
        if (p.state === 'jump') p.state = 'idle';
      }
    }

    // Arena & Campus Walkable Bounds
    p.x = Math.max(this.lockMinX + 40, Math.min(this.lockMaxX - 40, p.x));
    p.y = Math.max(STAGE_1_CONFIG.walkMinY, Math.min(STAGE_1_CONFIG.walkMaxY, p.y));

    // Check Slippery Puddle Hazard (only when on ground and not dodging)
    if (p.z <= 4 && p.state !== 'dodge' && p.slipCooldown <= 0 && Math.abs(p.vx) > 80) {
      for (const sz of this.scene.slipZones) {
        const dx = (p.x - sz.x) / sz.rx;
        const dy = (p.y - sz.y) / sz.ry;
        if (dx * dx + dy * dy < 0.85) {
          p.slipCooldown = 2.4;
          p.state = 'hurt';
          p.stateTimer = 0;
          p.stateDuration = 0.48;
          p.vx = p.facing * 260;
          p.vz = 220;
          this.audio.playSlip();
          this.vfx.spawnDamagePopup(p.x, p.y, 40, '哎呀打滑!', { color: '#38bdf8', size: 22 });
        }
      }
    }
  }

  private startPlayerMelee(step: number): void {
    const p = this.player;
    p.state = 'attack';
    p.attackStep = step;
    p.stateTimer = 0;
    p.stateDuration = step === 4 ? 0.4 : step === 3 ? 0.34 : step === 6 ? 0.34 : 0.24;
    p.attackBuffered = false;
    p.attackDidHit.clear();
    p.vx = p.facing * (step === 4 ? 220 : step === 3 ? 130 : 85);
    this.audio.playSwing(0.88 + (step % 4) * 0.13);
  }

  private startPlayerDodge(inp: ReturnType<InputManager['poll']>): void {
    const p = this.player;
    // Check if an incoming enemy attack or projectile is dangerously close => PERFECT DODGE!
    let isPerfect = false;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dist = Math.hypot(e.x - p.x, (e.y - p.y) * 1.6);
      if ((e.state === 'attack' || e.state === 'windup') && dist < 160) {
        isPerfect = true;
        break;
      }
    }
    if (!isPerfect) {
      for (const proj of this.projectiles) {
        if (proj.fromPlayer) continue;
        if (Math.hypot(proj.x - p.x, (proj.y - p.y) * 1.5) < 95) {
          isPerfect = true;
          break;
        }
      }
    }

    p.state = 'dodge';
    p.stateTimer = 0;
    p.stateDuration = 0.28;
    p.invulnTimer = isPerfect ? 0.52 : 0.34;
    const dirX = Math.abs(inp.moveX) > 0.1 ? Math.sign(inp.moveX) : p.facing;
    const dirY = Math.abs(inp.moveY) > 0.1 ? Math.sign(inp.moveY) : 0;
    p.vx = dirX * 560;
    p.vy = dirY * 260;
    this.vfx.spawnDustPuff(p.x, p.y, 7);

    if (isPerfect) {
      this.perfectDodges++;
      this.chi = Math.min(this.maxChi, this.chi + 55);
      this.score += 350;
      this.slowMoTimer = 0.34;
      this.targetCameraZoom = 1.07;
      this.vfx.triggerScreenFlash(0x38bdf8, 0.35);
      this.vfx.spawnRing(p.x, p.y, 0x38bdf8, 130, 0.34, true);
      this.vfx.spawnDamagePopup(p.x, p.y, 60, '★ 极限闪避! +55气', { color: '#38bdf8', size: 28 });
      this.audio.playDodge(true);
    } else {
      this.audio.playDodge(false);
    }
  }

  private startElementalSpecial(): void {
    const p = this.player;
    const hero = HEROES[this.heroId];
    this.chi -= 100;
    p.state = 'special';
    p.stateTimer = 0;
    p.stateDuration = this.heroId === 'xiaolongnv' ? 0.38 : 0.52;
    p.attackStep = 4;
    p.attackDidHit.clear();
    p.invulnTimer = 0.45;
    this.audio.playSpecial();
    this.vfx.spawnElementBurst(p.x, p.y, 40, hero.palette.aura, 18);
    this.vfx.spawnDamagePopup(p.x, p.y, 75, hero.specialName + '!', {
      color: ELEMENTS[hero.element].color,
      size: 27,
    });

    if (this.heroId === 'bajie') {
      p.vz = 560;
    } else if (this.heroId === 'bailongma') {
      p.vz = 520;
    } else if (this.heroId === 'xiaolongnv') {
      // Launch twin piercing golden tuning-fork boomerangs!
      for (const offsetY of [-20, 20]) {
        this.spawnProjectile({
          fromPlayer: true,
          element: 'metal',
          kind: 'boomerang',
          x: p.x + p.facing * 40,
          y: p.y + offsetY,
          z: 42,
          vx: p.facing * 640,
          vy: 0,
          vz: 0,
          damage: hero.baseDamage * 1.45,
          shieldDamage: 38,
          radius: 36,
          maxLife: 1.05,
        });
      }
    }
  }

  private tryStartTenHitCombo(): void {
    const p = this.player;
    const hero = HEROES[this.heroId];
    // Find nearest living enemy in front or close by
    let target: FighterEntity | null = null;
    let bestDist = 260;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - p.x, (e.y - p.y) * 1.6);
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }

    if (!target) {
      // No target nearby -> fall back to elemental special so the input never feels wasted!
      this.startElementalSpecial();
      return;
    }

    this.chi -= 100;
    this.tenHitActive = true;
    this.tenHitTargetId = target.id;
    this.tenHitStep = 1;
    this.tenHitWindowTimer = this.tenHitWindowMax;
    p.state = 'tenhit';
    p.invulnTimer = 0.8;
    this.audio.playSpecial();
    this.vfx.spawnDamagePopup(p.x, p.y, 82, `✦ ${hero.tenHitName} ✦`, { color: '#fde047', size: 28 });
    this.executeTenHitStrike(target, 1);
  }

  private updateTenHitCombo(dt: number, inp: ReturnType<InputManager['poll']>): void {
    const target = this.enemies.find((e) => e.id === this.tenHitTargetId && e.state !== 'dead');
    if (!target) {
      this.endTenHitCombo();
      return;
    }

    this.tenHitWindowTimer -= dt;
    this.player.stateTimer += dt;
    this.player.invulnTimer = 0.4;

    if (inp.attackPressed && this.tenHitStep < 10) {
      this.tenHitStep++;
      this.tenHitWindowTimer = Math.max(0.36, this.tenHitWindowMax - this.tenHitStep * 0.02);
      this.executeTenHitStrike(target, this.tenHitStep);
      if (this.tenHitStep >= 10) {
        this.endTenHitCombo();
      }
    } else if (this.tenHitWindowTimer <= 0) {
      this.endTenHitCombo();
    }
  }

  private executeTenHitStrike(target: FighterEntity, step: number): void {
    const p = this.player;
    const hero = HEROES[this.heroId];
    // Flash-step ghost at previous spot!
    this.vfx.spawnAfterimage(p.x, p.y, p.z, p.facing, hero.palette.aura, 1.18);

    const side: 1 | -1 = step % 2 === 1 ? -1 : 1;
    p.x = Math.max(this.lockMinX + 45, Math.min(this.lockMaxX - 45, target.x + side * 66));
    p.y = target.y + (step % 3 === 0 ? -12 : step % 3 === 1 ? 10 : 0);
    p.z = step === 8 || step === 9 ? 46 : 0;
    p.facing = side === -1 ? 1 : -1;
    p.stateTimer = 0;
    p.stateDuration = 0.2;
    p.attackStep = step;

    const isFinal = step === 10;
    this.vfx.spawnSlashLine(
      target.x,
      target.y,
      target.z + 48,
      hero.palette.aura,
      side * (0.45 + (step % 3) * 0.35),
      isFinal ? 210 : 128,
    );
    this.audio.playSwing(1.0 + step * 0.075);
    this.damageEnemy(
      target,
      hero.baseDamage * (isFinal ? 2.5 : 0.7),
      isFinal ? 55 : 13,
      hero.element,
      p.facing * (isFinal ? 400 : 30),
      isFinal ? 520 : 100,
      isFinal,
    );
    if (isFinal) {
      this.targetCameraZoom = 1.09;
      this.triggerShockwave(target.x, target.y);
      this.vfx.triggerScreenFlash(hero.palette.aura, 0.5);
      this.vfx.spawnDamagePopup(target.x, target.y, 96, '★ 十连终结! ★', { color: '#fde047', size: 36 });
      this.shakeAmp = 16;
    }
  }

  private endTenHitCombo(): void {
    this.tenHitActive = false;
    this.tenHitTargetId = -1;
    this.tenHitStep = 0;
    this.player.state = 'idle';
  }

  private launchUniteSuper(): void {
    const p = this.player;
    const hero = HEROES[this.heroId];
    const partner = HEROES[hero.unitePartner];
    this.chi -= 200;

    p.state = 'unite';
    p.stateTimer = 0;
    p.stateDuration = 0.95;
    p.invulnTimer = 1.6;

    // Anime full-screen Cut-In Banner!
    this.cutIn = {
      active: true,
      heroId: this.heroId,
      partnerId: partner.id,
      title: `社团合体奥义 · ${hero.uniteName}!`,
      subtitle: `${hero.name} × ${partner.name} 联手出击`,
      element: hero.element,
    };
    this.cutInTimer = 1.15;
    this.audio.playUniteCutIn();

    // Spawn animated Partner Rig rushing across screen!
    if (this.partnerRig) this.partnerRig.destroy();
    this.partnerRig = new ChibiRig({
      isHero: true,
      heroId: partner.id,
      element: partner.element,
      scale: 1.08,
    });
    this.partnerRig.position.set(p.x - p.facing * 260, p.y + 16);
    this.entityLayer.addChild(this.partnerRig);
    this.partnerTimer = 1.1;

    // Massive Screen-Wide Dual-Element Blast!
    this.vfx.triggerScreenFlash(hero.palette.aura, 0.65);
    this.triggerShockwave(p.x + p.facing * 120, p.y);
    this.shakeAmp = 18;
    for (let i = 0; i < 4; i++) {
      const bx = this.cameraX + 200 + i * 280;
      const by = 500 + (i % 2) * 90;
      this.vfx.spawnElementBurst(bx, by, 30, i % 2 === 0 ? hero.palette.aura : partner.palette.aura, 22);
    }

    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (e.x >= this.cameraX - 80 && e.x <= this.cameraX + VIEW_W + 80) {
        // Applies whichever of hero/partner element is stronger against the enemy!
        const m1 = getElementMultiplier(hero.element, e.element);
        const m2 = getElementMultiplier(partner.element, e.element);
        const bestEl = m2.damageMult > m1.damageMult ? partner.element : hero.element;
        this.damageEnemy(e, hero.baseDamage * 4.2, 95, bestEl, p.facing * 360, 460, true);
      }
    }
    this.pushHud();
  }

  private useSelectedArtifact(): void {
    const slot = this.inventory[this.selectedSlot];
    if (!slot || slot.count <= 0) return;
    const p = this.player;
    const art = ARTIFACTS[slot.id];

    slot.count--;
    if (slot.count <= 0) {
      this.inventory.splice(this.selectedSlot, 1);
      this.selectedSlot = Math.max(0, Math.min(this.selectedSlot, this.inventory.length - 1));
    }

    if (art.id === 'camera') {
      // 教导主任的高清相机（照妖镜）— Full-screen shutter flash stuns everyone & shreds boss shield!
      this.audio.playCameraShutter();
      this.vfx.triggerScreenFlash(0xfef9c3, 0.92);
      this.shakeAmp = 10;
      this.vfx.spawnDamagePopup(p.x, p.y, 90, '📷 咔嚓！定身破防！', { color: '#fde047', size: 30 });
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (e.x >= this.cameraX - 60 && e.x <= this.cameraX + VIEW_W + 60) {
          e.state = 'dizzy';
          e.stateTimer = 0;
          e.stateDuration = 2.8;
          e.aiTelegraphText = null;
          e.vx = 0;
          e.vy = 0;
          this.damageEnemy(e, 26, 95, 'neutral', 0, 0, true);
        }
      }
    } else if (art.id === 'metal_ruler') {
      // 3 Fanning High-Speed Metal-Element Triangle Rulers (1.5x counter vs Black Bear!)
      this.audio.playSpecial();
      this.vfx.spawnDamagePopup(p.x, p.y, 75, '📐 金属性三角尺连射！', { color: '#fbbf24', size: 25 });
      for (const vy of [-110, 0, 110]) {
        this.spawnProjectile({
          fromPlayer: true,
          element: 'metal',
          kind: 'ruler',
          x: p.x + p.facing * 35,
          y: p.y,
          z: 45,
          vx: p.facing * 680,
          vy,
          vz: 0,
          damage: 28,
          shieldDamage: 48,
          radius: 30,
          maxLife: 1.2,
        });
      }
    } else if (art.id === 'spicy_noodle') {
      // Explosive Fiery Noodle Bomb!
      this.audio.playSwing(0.8);
      this.vfx.spawnDamagePopup(p.x, p.y, 75, '🍜 爆辣火鸡面投掷！', { color: '#fb7185', size: 25 });
      this.spawnProjectile({
        fromPlayer: true,
        element: 'fire',
        kind: 'noodle',
        x: p.x + p.facing * 30,
        y: p.y,
        z: 55,
        vx: p.facing * 440,
        vy: 0,
        vz: 320,
        damage: 45,
        shieldDamage: 42,
        radius: 34,
        maxLife: 1.2,
      });
    }
    this.pushHud();
  }

  private checkPlayerMeleeHit(opts: {
    rangeX: number;
    rangeY: number;
    damage: number;
    shieldDamage: number;
    knockX: number;
    launchZ: number;
    heavy: boolean;
    element: ElementType | 'neutral';
    centered?: boolean;
    applySlow?: boolean;
  }): void {
    const p = this.player;

    // 1. Check enemies
    for (const e of this.enemies) {
      if (e.state === 'dead' || p.attackDidHit.has(e.id)) continue;
      const dx = e.x - p.x;
      const inFront = opts.centered ? Math.abs(dx) <= opts.rangeX : dx * p.facing >= -28 && dx * p.facing <= opts.rangeX;
      const dy = Math.abs(e.y - p.y);
      if (inFront && dy <= opts.rangeY) {
        p.attackDidHit.add(e.id);
        this.damageEnemy(
          e,
          opts.damage,
          opts.shieldDamage,
          opts.element,
          (dx >= 0 ? 1 : -1) * opts.knockX,
          opts.launchZ,
          opts.heavy,
        );
        if (opts.applySlow) e.slowTimer = 3.0;
        this.chi = Math.min(this.maxChi, this.chi + (opts.heavy ? 18 : 10));
      }
    }

    // 2. Check breakable campus props (Vending Machine & Secret Notice Board!)
    for (const prop of this.breakables) {
      if (prop.broken || p.attackDidHit.has(prop.id === 'vending' ? -10 : -20)) continue;
      const dx = prop.x - p.x;
      const dy = Math.abs(prop.y - p.y);
      if (Math.abs(dx) <= opts.rangeX + 35 && dy <= 76) {
        p.attackDidHit.add(prop.id === 'vending' ? -10 : -20);
        prop.hp--;
        prop.hitFlash = 0.25;
        this.audio.playHit(false, false);
        this.vfx.spawnHitSparks(prop.x, prop.y, 45, 0xfef08a, false);
        this.shakeAmp = 4;
        if (prop.hp <= 0) {
          prop.broken = true;
          this.onPropBroken(prop);
        }
      }
    }

    // 3. Deflect/Smash mischievous paper airplanes & chalk projectiles!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (proj.fromPlayer) continue;
      if (Math.abs(proj.x - p.x) <= opts.rangeX + 18 && Math.abs(proj.y - p.y) <= 56) {
        this.vfx.spawnHitSparks(proj.x, proj.y, proj.z, 0xfef08a, false);
        this.vfx.spawnDamagePopup(proj.x, proj.y, proj.z + 10, '打飞! +20气', { color: '#fef08a', size: 20 });
        this.chi = Math.min(this.maxChi, this.chi + 20);
        this.score += 120;
        this.audio.playHit(false, false);
        proj.gfx.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private onPropBroken(prop: BreakablePropState): void {
    this.audio.playGuardBreak();
    this.vfx.spawnElementBurst(prop.x, prop.y, 40, 0xfde047, 22);
    this.shakeAmp = 9;
    if (prop.id === 'vending') {
      this.showBanner('🥤 敲开自动贩卖机！掉落补给与金属性三角尺！', 2.8);
      this.spawnPickup('strawberry_milk', prop.x - 36, prop.y + 42);
      this.spawnPickup('metal_ruler', prop.x + 36, prop.y + 46);
      this.spawnPickup('metal_ruler', prop.x + 8, prop.y + 68);
    } else if (prop.id === 'noticeboard') {
      this.secretFound = true;
      this.score += 1500;
      this.showBanner('✨ 发现隐藏彩蛋！获得【教导主任的高清相机】+ 豪华便当！', 3.4);
      this.vfx.spawnDamagePopup(prop.x, prop.y, 85, '★ 隐藏彩蛋发现! +1500', { color: '#fde047', size: 30 });
      this.spawnPickup('camera', prop.x - 32, prop.y + 48);
      this.spawnPickup('camera', prop.x + 32, prop.y + 48);
      this.spawnPickup('bento', prop.x, prop.y + 72);
    }
  }

  private damageEnemy(
    e: FighterEntity,
    baseDamage: number,
    shieldDamage: number,
    attackerElement: ElementType | 'neutral',
    knockX: number,
    launchZ: number,
    heavy: boolean,
  ): void {
    if (e.state === 'dead') return;
    const mult = getElementMultiplier(attackerElement, e.element);
    const brokenBonus = e.shieldBrokenTimer > 0 ? 1.25 : 1.0;
    const finalDamage = Math.max(1, Math.round(baseDamage * mult.damageMult * brokenBonus));

    e.hp = Math.max(0, e.hp - finalDamage);
    e.hitFlash = 1.0;
    this.comboCount++;
    this.comboTimer = 2.6;
    if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
    this.score += finalDamage * (mult.isCounter ? 18 : 10);

    // Boss Shield / Super Armor handling
    let didBreakShield = false;
    if (e.maxShield > 0 && e.shield > 0 && e.shieldBrokenTimer <= 0) {
      e.shield = Math.max(0, e.shield - shieldDamage * mult.shieldMult);
      if (e.shield <= 0) {
        didBreakShield = true;
        e.shieldBrokenTimer = 3.8;
        e.state = 'dizzy';
        e.stateTimer = 0;
        e.stateDuration = 3.8;
        e.aiTelegraphText = null;
        e.vx = knockX * 0.4;
        this.audio.playGuardBreak();
        this.targetCameraZoom = 1.07;
        this.vfx.triggerScreenFlash(0xfde047, 0.55);
        this.triggerShockwave(e.x, e.y);
        this.vfx.spawnDamagePopup(e.x, e.y, 110, '💥 破盾! BREAK!', { color: '#fde047', size: 34 });
        this.hitstopTimer = 0.1;
        this.shakeAmp = 14;
      }
    }

    // Regular stagger / knockback (Boss with intact shield resists light stagger during attacks)
    const hasArmor = e.maxShield > 0 && e.shield > 0 && (e.state === 'windup' || e.state === 'attack');
    if (e.hp <= 0) {
      e.state = 'dead';
      e.stateTimer = 0;
      e.aiTelegraphText = null;
      e.vx = knockX * 1.15;
      e.vz = Math.max(300, launchZ);
      this.enemiesDefeated++;
      this.hitstopTimer = e.enemyKind === 'blackbear' ? 0.18 : 0.06;
      this.shakeAmp = e.enemyKind === 'blackbear' ? 18 : 7;
      if (e.enemyKind === 'blackbear') {
        this.onBossDefeated();
      } else if (Math.random() < 0.28) {
        this.spawnPickup(Math.random() < 0.7 ? 'sausage' : 'metal_ruler', e.x, e.y);
      }
    } else if (!hasArmor && !didBreakShield && e.state !== 'dizzy') {
      e.state = launchZ > 220 ? 'knockdown' : 'hurt';
      e.stateTimer = 0;
      e.stateDuration = launchZ > 220 ? 0.65 : 0.28;
      e.aiTelegraphText = null;
      e.vx = knockX;
      if (launchZ > 0) {
        e.vz = launchZ;
        if (launchZ >= 340) e.bouncedOnce = false;
      }
    }

    // Hit juice!
    const sparkCol =
      mult.isCounter && attackerElement !== 'neutral'
        ? ELEMENTS[attackerElement].glowHex
        : heavy
        ? 0xfef08a
        : 0xffffff;
    this.vfx.spawnHitSparks(e.x, e.y, e.z + 45, sparkCol, heavy || mult.isCounter);
    this.audio.playHit(heavy || mult.isCounter, mult.isCounter);
    if (!didBreakShield && e.hp > 0) {
      this.hitstopTimer = Math.max(this.hitstopTimer, heavy ? 0.055 : 0.025);
      this.shakeAmp = Math.max(this.shakeAmp, heavy ? 7 : 3);
    }

    if (mult.isCounter) {
      this.vfx.spawnDamagePopup(e.x, e.y, e.z + 32, `克制! -${finalDamage}`, {
        color: '#fde047',
        size: 31,
        strokeColor: '#991b1b',
      });
    } else {
      this.vfx.spawnDamagePopup(e.x, e.y, e.z + 24, `-${finalDamage}`, {
        color: heavy ? '#fed7aa' : '#ffffff',
        size: heavy ? 28 : 23,
      });
    }
  }

  private damagePlayer(amount: number, knockX: number, heavy = false): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.state === 'dead' || this.gameOver) return;

    p.hp = Math.max(0, p.hp - amount);
    p.hitFlash = 1.0;
    p.invulnTimer = 0.85;
    p.state = heavy ? 'knockdown' : 'hurt';
    p.stateTimer = 0;
    p.stateDuration = heavy ? 0.55 : 0.3;
    p.vx = knockX;
    if (heavy) p.vz = 260;
    this.tenHitActive = false;
    this.comboCount = 0;
    this.comboTimer = 0;

    this.audio.playHit(heavy, false);
    this.vfx.spawnHitSparks(p.x, p.y, p.z + 44, 0xfb7185, heavy);
    this.vfx.spawnDamagePopup(p.x, p.y, p.z + 36, `-${amount}`, { color: '#fb7185', size: 28 });
    this.shakeAmp = heavy ? 11 : 6;
    this.hitstopTimer = 0.045;

    if (p.hp <= 0) {
      p.state = 'dead';
      this.gameOver = true;
      this.audio.setBgm('none');
      this.pushHud();
    }
  }

  private updateStageWavesAndHazards(dt: number): void {
    // Check if active wave is cleared
    if (this.activeWaveIdx >= 0) {
      const anyAlive = this.enemies.some((e) => e.state !== 'dead');
      if (!anyAlive && !this.bossDefeated) {
        this.clearedWaves.add(this.activeWaveIdx);
        this.activeWaveIdx = -1;
        this.lockMinX = Math.max(0, this.cameraX - 80);
        this.lockMaxX = STAGE_1_CONFIG.worldWidth;
        this.showBanner('✨ 通路开启！继续向右前进 →', 2.0);
        if (this.clearedWaves.size === 1) {
          this.tutorialHint = '提示：路边红色贩卖机 & 林荫道闪光公告栏都可以打碎拿到强力法宝哦！';
        } else if (this.clearedWaves.size === 2) {
          this.tutorialHint = '提示：小心纸飞机和湿滑水洼！留好 2 格气可以对黑熊精放【O 合体大招】！';
        }
      }
    }

    // Trigger next wave when player walks past triggerX
    if (this.activeWaveIdx === -1) {
      for (let i = 0; i < STAGE_1_WAVES.length; i++) {
        if (this.clearedWaves.has(i)) continue;
        const w = STAGE_1_WAVES[i];
        if (this.player.x >= w.triggerX) {
          this.activeWaveIdx = i;
          this.lockMinX = w.lockMinX;
          this.lockMaxX = w.lockMaxX;
          if (w.isBossWave && !this.bossTriggered) {
            this.bossTriggered = true;
            this.spawnWaveEnemies(i);
            this.audio.setBgm('boss');
            this.tutorialHint = 'BOSS 技巧：引黑熊精撞墙会晕眩！用【金属性攻击】或【高清相机 H】可极速破盾！';
            this.startDialogue(buildBossIntroDialogue(this.heroId), () => {
              this.showBanner('⚠️ BOSS 战 · 黑熊精保安队长（木属性 · 弱金）！', 2.8);
            });
          } else {
            this.spawnWaveEnemies(i);
            if (w.banner) this.showBanner(w.banner, 2.2);
          }
          break;
        }
      }
    }

    // Zone 2 Mischievous Paper Airplanes hazard (x: 1200..2350)
    if (this.player.x > 1180 && this.player.x < 2350 && !this.bossTriggered) {
      this.paperPlaneTimer -= dt;
      if (this.paperPlaneTimer <= 0) {
        this.paperPlaneTimer = 3.8 + Math.random() * 1.8;
        this.spawnProjectile({
          fromPlayer: false,
          element: 'neutral',
          kind: 'paper_plane',
          x: this.cameraX + VIEW_W + 40,
          y: Math.max(STAGE_1_CONFIG.walkMinY + 25, Math.min(STAGE_1_CONFIG.walkMaxY - 25, this.player.y + (Math.random() - 0.5) * 90)),
          z: 52,
          vx: -390,
          vy: 0,
          vz: 0,
          damage: 9,
          shieldDamage: 0,
          radius: 26,
          maxLife: 4.5,
        });
      }
    }
  }

  private spawnWaveEnemies(waveIdx: number): void {
    const wave = STAGE_1_WAVES[waveIdx];
    for (const sp of wave.spawns) {
      const spawnX =
        sp.side === 'left'
          ? wave.lockMinX + sp.offsetX
          : sp.side === 'right'
          ? wave.lockMaxX + sp.offsetX
          : (wave.lockMinX + wave.lockMaxX) * 0.5 + sp.offsetX;
      this.spawnEnemy(sp.kind, spawnX, sp.y, sp.elite);
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, elite = false): void {
    const isBoss = kind === 'blackbear';
    const element: ElementType | 'neutral' =
      kind === 'blackbear' ? 'wood' : kind === 'toad' ? 'water' : kind === 'boar' ? 'earth' : 'wood';
    const maxHp = isBoss ? 580 : kind === 'boar' ? 92 : kind === 'toad' ? 62 : elite ? 85 : 58;
    const maxShield = isBoss ? 160 : 0;

    const rig = new ChibiRig({
      isHero: false,
      enemyKind: kind,
      element,
      elite,
    });
    this.entityLayer.addChild(rig);

    this.enemies.push({
      id: this.nextId++,
      isHero: false,
      enemyKind: kind,
      name:
        kind === 'blackbear'
          ? '黑熊精 · 保安队长'
          : kind === 'boar'
          ? '野猪精不良生'
          : kind === 'toad'
          ? '蛤蟆精值日生'
          : elite
          ? '小钻风纪检队长'
          : '小钻风纪检生',
      element,
      x,
      y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: x > this.player.x ? -1 : 1,
      hp: maxHp,
      maxHp,
      shield: maxShield,
      maxShield,
      shieldBrokenTimer: 0,
      enraged: false,
      summonedReinforcements: false,
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      attackStep: 0,
      attackBuffered: false,
      attackDidHit: new Set(),
      invulnTimer: 0,
      hitFlash: 0,
      slipCooldown: 0,
      slowTimer: 0,
      aiCooldown: 0.7 + Math.random() * 0.7,
      aiAction: 'none',
      aiTelegraphText: null,
      chargeDir: -1,
      rig,
      deathFade: 1,
      elite,
    });
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt * 5;
      if (e.slipCooldown > 0) e.slipCooldown -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;

      // Dead fadeout
      if (e.state === 'dead') {
        e.x += e.vx * dt;
        e.vx *= 0.92;
        if (e.z > 0 || e.vz !== 0) {
          e.vz -= GRAVITY * dt;
          e.z = Math.max(0, e.z + e.vz * dt);
          if (e.z === 0) e.vz = 0;
        }
        if (e.enemyKind !== 'blackbear') {
          e.deathFade -= dt * 0.85;
          e.rig.alpha = Math.max(0, e.deathFade);
          if (e.deathFade <= 0) {
            e.rig.destroy();
            this.enemies.splice(i, 1);
          }
        }
        continue;
      }

      // Shield broken recovery
      if (e.shieldBrokenTimer > 0) {
        e.shieldBrokenTimer -= dt;
        if (e.shieldBrokenTimer <= 0 && e.maxShield > 0) {
          e.shield = e.maxShield;
          if (e.state === 'dizzy') e.state = 'idle';
        }
      }

      // Dizzy / Hurt / Knockdown
      if (e.state === 'hurt' || e.state === 'knockdown' || e.state === 'dizzy') {
        e.stateTimer += dt;
        e.vx *= 0.86;
        e.vy *= 0.86;
        this.applyEnemyPhysics(e, dt);
        if (e.stateTimer >= e.stateDuration && e.z <= 0.5) {
          e.state = 'idle';
          e.aiCooldown = 0.55;
        }
        continue;
      }

      // Boss vs Regular Enemy AI
      if (e.enemyKind === 'blackbear') {
        this.updateBlackBearBossAi(e, dt);
      } else {
        this.updateMinionAi(e, dt);
      }

      this.applyEnemyPhysics(e, dt);

      // Slippery puddle check for rushing Boar!
      if (e.enemyKind === 'boar' && e.state === 'attack' && e.slipCooldown <= 0) {
        for (const sz of this.scene.slipZones) {
          const dx = (e.x - sz.x) / sz.rx;
          const dy = (e.y - sz.y) / sz.ry;
          if (dx * dx + dy * dy < 0.9) {
            e.slipCooldown = 4;
            e.state = 'dizzy';
            e.stateTimer = 0;
            e.stateDuration = 2.0;
            e.vx = e.chargeDir * 140;
            e.vz = 260;
            this.audio.playSlip();
            this.vfx.spawnDamagePopup(e.x, e.y, 65, '野猪滑倒啦!', { color: '#38bdf8', size: 24 });
          }
        }
      }
    }
    void p;
  }

  private updateMinionAi(e: FighterEntity, dt: number): void {
    const p = this.player;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const speedFactor = e.slowTimer > 0 ? 0.55 : 1;

    if (e.state === 'windup') {
      e.stateTimer += dt;
      e.vx *= 0.8;
      e.vy *= 0.8;
      if (e.aiAction === 'charge') {
        this.vfx.drawChargeLaneTelegraph(e.x, e.y, e.chargeDir, 300, this.time);
      }
      if (e.stateTimer >= e.stateDuration) {
        e.state = 'attack';
        e.stateTimer = 0;
        e.attackDidHit.clear();
        if (e.aiAction === 'shoot') {
          e.stateDuration = 0.35;
          this.spawnProjectile({
            fromPlayer: false,
            element: 'water',
            kind: 'chalk',
            x: e.x + e.facing * 26,
            y: e.y,
            z: 46,
            vx: e.facing * 380,
            vy: 0,
            vz: 40,
            damage: 11,
            shieldDamage: 0,
            radius: 22,
            maxLife: 2.2,
          });
          this.audio.playSwing(1.3);
        } else if (e.aiAction === 'charge') {
          e.stateDuration = 0.72;
          e.vx = e.chargeDir * 440;
          this.audio.playSwing(0.75);
        } else {
          e.stateDuration = 0.34;
          this.audio.playSwing(1.0);
        }
      }
      return;
    }

    if (e.state === 'attack') {
      e.stateTimer += dt;
      if (e.aiAction === 'charge') {
        e.vx = e.chargeDir * 420 * speedFactor;
        if (!e.attackDidHit.has(p.id) && Math.abs(p.x - e.x) < 56 && Math.abs(p.y - e.y) < 38 && p.z < 42) {
          e.attackDidHit.add(p.id);
          this.damagePlayer(15, e.chargeDir * 240, true);
        }
      } else if (e.aiAction === 'melee') {
        e.vx *= 0.85;
        const prog = e.stateTimer / e.stateDuration;
        if (prog > 0.25 && prog < 0.7 && !e.attackDidHit.has(p.id)) {
          if ((p.x - e.x) * e.facing > -15 && (p.x - e.x) * e.facing < 76 && Math.abs(p.y - e.y) < 42 && p.z < 50) {
            e.attackDidHit.add(p.id);
            this.damagePlayer(e.elite ? 11 : 8, e.facing * 140, false);
          }
        }
      }
      if (e.stateTimer >= e.stateDuration) {
        e.state = 'idle';
        e.aiCooldown = 1.45 + Math.random() * 0.9;
      }
      return;
    }

    // Approach / Positioning
    e.facing = dx >= 0 ? 1 : -1;
    e.aiCooldown -= dt;

    if (e.enemyKind === 'toad') {
      const desiredX = p.x + (e.x >= p.x ? 240 : -240);
      const mdx = desiredX - e.x;
      if (Math.abs(mdx) > 35 || Math.abs(dy) > 24) {
        const l = Math.hypot(mdx, dy);
        e.vx = (mdx / l) * 125 * speedFactor;
        e.vy = (dy / l) * 90 * speedFactor;
        e.state = 'walk';
      } else {
        e.vx *= 0.8;
        e.vy *= 0.8;
        e.state = 'idle';
      }
      if (e.aiCooldown <= 0 && Math.abs(dy) < 42 && dist < 440) {
        e.state = 'windup';
        e.aiAction = 'shoot';
        e.stateTimer = 0;
        e.stateDuration = 0.55;
      }
    } else if (e.enemyKind === 'boar') {
      if (Math.abs(dx) > 175 || Math.abs(dy) > 26) {
        const l = Math.max(1, Math.hypot(dx, dy));
        e.vx = (dx / l) * 130 * speedFactor;
        e.vy = (dy / l) * 92 * speedFactor;
        e.state = 'walk';
      } else {
        e.vx *= 0.8;
        e.vy *= 0.8;
        e.state = 'idle';
      }
      if (e.aiCooldown <= 0 && Math.abs(dy) < 36 && Math.abs(dx) < 310) {
        e.state = 'windup';
        e.aiAction = 'charge';
        e.chargeDir = dx >= 0 ? 1 : -1;
        e.facing = e.chargeDir;
        e.stateTimer = 0;
        e.stateDuration = 0.68;
      }
    } else {
      // 小钻风 melee brawler
      if (Math.abs(dx) > 64 || Math.abs(dy) > 26) {
        const l = Math.max(1, Math.hypot(dx, dy));
        e.vx = (dx / l) * (e.elite ? 175 : 148) * speedFactor;
        e.vy = (dy / l) * 105 * speedFactor;
        e.state = 'walk';
      } else {
        e.vx *= 0.8;
        e.vy *= 0.8;
        e.state = 'idle';
      }
      if (e.aiCooldown <= 0 && Math.abs(dx) < 82 && Math.abs(dy) < 36) {
        e.state = 'windup';
        e.aiAction = 'melee';
        e.stateTimer = 0;
        e.stateDuration = 0.45;
      }
    }
  }

  private updateBlackBearBossAi(b: FighterEntity, dt: number): void {
    const p = this.player;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const speedFactor = b.slowTimer > 0 ? 0.68 : 1;

    // Phase 2 Enrage at < 55% HP!
    if (!b.enraged && b.hp < b.maxHp * 0.55) {
      b.enraged = true;
      this.showBanner('🔥 黑熊队长进入认真模式！解锁【栏杆大风车】！', 2.6);
      this.vfx.spawnElementBurst(b.x, b.y, 60, 0x34d399, 28);
      this.audio.playWhistle();
      this.shakeAmp = 10;
      if (!b.summonedReinforcements) {
        b.summonedReinforcements = true;
        this.spawnEnemy('xiaozuanfeng', this.lockMinX + 45, 515);
        this.spawnEnemy('xiaozuanfeng', this.lockMaxX - 45, 610);
      }
    }

    if (b.state === 'windup') {
      b.stateTimer += dt;
      b.vx *= 0.8;
      b.vy *= 0.8;
      const prog = Math.min(1, b.stateTimer / b.stateDuration);
      if (b.aiAction === 'charge') {
        this.vfx.drawChargeLaneTelegraph(b.x, b.y, b.chargeDir, 560, this.time);
      } else if (b.aiAction === 'slam') {
        this.vfx.drawGroundRingTelegraph(b.x, b.y, 185, prog);
      }
      if (b.stateTimer >= b.stateDuration) {
        b.state = 'attack';
        b.stateTimer = 0;
        b.attackDidHit.clear();
        if (b.aiAction === 'charge') {
          b.stateDuration = 1.15;
          b.vx = b.chargeDir * (b.enraged ? 620 : 540);
          this.audio.playSwing(0.65);
        } else if (b.aiAction === 'slam') {
          b.stateDuration = 0.55;
          this.shakeAmp = 14;
          this.audio.playHit(true, false);
          this.vfx.spawnElementBurst(b.x, b.y, 12, 0x4ade80, 26);
          this.triggerShockwave(b.x, b.y);
          // Ground shockwave hit check (jumpable!)
          const d = Math.hypot(p.x - b.x, (p.y - b.y) * 2.1);
          if (d < 185 && p.z < 36) {
            this.damagePlayer(20, (p.x >= b.x ? 1 : -1) * 290, true);
          }
        } else if (b.aiAction === 'spin') {
          b.stateDuration = 1.65;
          this.audio.playSwing(0.8);
        }
      }
      return;
    }

    if (b.state === 'attack') {
      b.stateTimer += dt;
      if (b.aiAction === 'charge') {
        b.vx = b.chargeDir * (b.enraged ? 620 : 540) * speedFactor;
        if (Math.random() < 0.35) this.vfx.spawnDustPuff(b.x, b.y, 1);

        // Hit player?
        if (!b.attackDidHit.has(p.id) && Math.abs(p.x - b.x) < 76 && Math.abs(p.y - b.y) < 48 && p.z < 64) {
          b.attackDidHit.add(p.id);
          this.damagePlayer(22, b.chargeDir * 330, true);
        }

        // Hit Arena Wall => Iconic Self-Stun Dizzy Opening!!
        if ((b.chargeDir === -1 && b.x <= this.lockMinX + 68) || (b.chargeDir === 1 && b.x >= this.lockMaxX - 68)) {
          b.state = 'dizzy';
          b.stateTimer = 0;
          b.stateDuration = 2.6;
          b.aiTelegraphText = null;
          b.vx = -b.chargeDir * 160;
          b.vz = 220;
          this.shakeAmp = 14;
          this.audio.playGuardBreak();
          this.vfx.spawnElementBurst(b.x, b.y, 55, 0xfde047, 20);
          this.vfx.spawnDamagePopup(b.x, b.y, 115, '💫 撞墙晕眩! 快连击!', { color: '#fde047', size: 30 });
          return;
        }
      } else if (b.aiAction === 'spin') {
        // Spinning barrier pole chase!
        const l = Math.max(1, Math.hypot(dx, dy));
        b.vx = (dx / l) * 205 * speedFactor;
        b.vy = (dy / l) * 135 * speedFactor;
        b.facing = Math.floor(b.stateTimer * 12) % 2 === 0 ? 1 : -1;
        b.attackStep = Math.floor(b.stateTimer * 10);
        if (Math.hypot(p.x - b.x, (p.y - b.y) * 1.7) < 105 && p.z < 55) {
          this.damagePlayer(14, (p.x >= b.x ? 1 : -1) * 220, false);
        }
      } else {
        b.vx *= 0.85;
      }

      if (b.stateTimer >= b.stateDuration) {
        b.state = 'idle';
        b.aiTelegraphText = null;
        b.aiCooldown = b.enraged ? 1.05 : 1.45;
      }
      return;
    }

    // Approach & choose next signature move
    b.facing = dx >= 0 ? 1 : -1;
    b.aiCooldown -= dt;

    if (Math.abs(dx) > 125 || Math.abs(dy) > 34) {
      const l = Math.max(1, Math.hypot(dx, dy));
      b.vx = (dx / l) * (b.enraged ? 165 : 138) * speedFactor;
      b.vy = (dy / l) * 105 * speedFactor;
      b.state = 'walk';
    } else {
      b.vx *= 0.8;
      b.vy *= 0.8;
      b.state = 'idle';
    }

    if (b.aiCooldown <= 0) {
      const roll = Math.random();
      if (b.enraged && roll < 0.34) {
        b.state = 'windup';
        b.aiAction = 'spin';
        b.aiTelegraphText = '⚠️ 栏杆大风车预警！';
        b.stateTimer = 0;
        b.stateDuration = 0.72;
        this.audio.playWhistle();
      } else if (Math.abs(dx) < 185 && roll < 0.65) {
        b.state = 'windup';
        b.aiAction = 'slam';
        b.aiTelegraphText = '⚠️ “站住登记！”震地大吼（跳跃躲避）';
        b.stateTimer = 0;
        b.stateDuration = 0.82;
      } else {
        b.state = 'windup';
        b.aiAction = 'charge';
        b.chargeDir = dx >= 0 ? 1 : -1;
        b.facing = b.chargeDir;
        b.aiTelegraphText = '⚠️ 黑风保安直冲！（上下闪开引他撞墙）';
        b.stateTimer = 0;
        b.stateDuration = 0.88;
        this.audio.playWhistle();
      }
    }
  }

  private applyEnemyPhysics(e: FighterEntity, dt: number): void {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.z > 0 || e.vz !== 0) {
      e.vz -= GRAVITY * dt;
      e.z += e.vz * dt;
      if (e.z <= 0) {
        e.z = 0;
        // Satisfying Arcade Ground Bounce (弹地!) on heavy launches!
        if (e.state === 'knockdown' && e.bouncedOnce === false && e.vz < -380) {
          e.bouncedOnce = true;
          e.vz = 310;
          this.vfx.spawnDustPuff(e.x, e.y, 7);
          this.vfx.spawnRing(e.x, e.y, 0xfef3c7, 52, 0.22, true);
          this.audio.playHit(false, false);
        } else {
          e.vz = 0;
        }
      }
    }
    e.x = Math.max(this.lockMinX + 42, Math.min(this.lockMaxX - 42, e.x));
    e.y = Math.max(STAGE_1_CONFIG.walkMinY, Math.min(STAGE_1_CONFIG.walkMaxY, e.y));
  }

  private spawnProjectile(opts: Omit<ProjectileEntity, 'id' | 'life' | 'hitIds' | 'gfx'>): void {
    const gfx = new Graphics();
    if (opts.kind === 'chalk') {
      gfx.roundRect(-10, -4, 20, 8, 3).fill(0xffffff).stroke({ color: 0x38bdf8, width: 2.2 });
    } else if (opts.kind === 'paper_plane') {
      gfx
        .moveTo(-22, 0)
        .lineTo(18, -12)
        .lineTo(10, 0)
        .lineTo(18, 12)
        .closePath()
        .fill(0xffffff)
        .stroke({ color: 0x24172d, width: 2.4 });
      gfx.moveTo(-18, 0).lineTo(12, 0).stroke({ color: 0x94a3b8, width: 1.8 });
    } else if (opts.kind === 'ruler') {
      // Glowing Gold Metal Triangle Ruler!
      gfx
        .moveTo(0, -18)
        .lineTo(20, 14)
        .lineTo(-18, 14)
        .closePath()
        .fill(0xfbbf24)
        .stroke({ color: 0x24172d, width: 2.4 });
      gfx.moveTo(-6, 6).lineTo(6, 6).lineTo(0, -5).closePath().fill(0xfef9c3);
    } else if (opts.kind === 'boomerang') {
      // Spinning Golden Tuning-Fork Crescent!
      gfx.circle(0, 0, 20).stroke({ color: 0xfde047, width: 6 });
      gfx.star(0, 0, 4, 24, 9).fill(0xfbbf24).stroke({ color: 0x24172d, width: 2 });
    } else if (opts.kind === 'noodle') {
      // Fiery Spicy Noodle Bowl!
      gfx.roundRect(-14, -10, 28, 20, 6).fill(0xef4444).stroke({ color: 0x24172d, width: 2.4 });
      gfx.ellipse(0, -10, 14, 5).fill(0xfde047).stroke({ color: 0x24172d, width: 2 });
    }

    this.entityLayer.addChild(gfx);
    this.projectiles.push({
      ...opts,
      id: this.nextId++,
      life: opts.maxLife,
      hitIds: new Set(),
      gfx,
    });
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;

      if (pr.kind === 'boomerang' && pr.life < pr.maxLife * 0.5 && !pr.returning) {
        pr.returning = true;
        pr.vx = -pr.vx;
        pr.hitIds.clear();
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.kind === 'noodle' || pr.kind === 'chalk') {
        pr.vz -= (pr.kind === 'noodle' ? 980 : 120) * dt;
        pr.z = Math.max(0, pr.z + pr.vz * dt);
      }

      pr.gfx.position.set(pr.x, pr.y - pr.z);
      pr.gfx.zIndex = pr.y;
      if (pr.kind === 'ruler' || pr.kind === 'boomerang' || pr.kind === 'noodle') {
        pr.gfx.rotation += 14 * dt;
      }

      let destroy = pr.life <= 0;

      // Explosive noodle hits ground!
      if (pr.kind === 'noodle' && pr.z <= 2) {
        this.vfx.spawnElementBurst(pr.x, pr.y, 12, 0xff5722, 26);
        this.audio.playHit(true, false);
        this.shakeAmp = 10;
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (Math.hypot(e.x - pr.x, (e.y - pr.y) * 1.6) < 145) {
            this.damageEnemy(e, pr.damage, pr.shieldDamage, 'fire', (e.x >= pr.x ? 1 : -1) * 260, 320, true);
          }
        }
        destroy = true;
      } else if (pr.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'dead' || pr.hitIds.has(e.id)) continue;
          if (Math.abs(e.x - pr.x) < pr.radius + 32 && Math.abs(e.y - pr.y) < 48) {
            pr.hitIds.add(e.id);
            this.damageEnemy(e, pr.damage, pr.shieldDamage, pr.element, Math.sign(pr.vx) * 160, 120, true);
            if (pr.kind !== 'boomerang') {
              destroy = true;
              break;
            }
          }
        }
      } else {
        // Enemy projectile hitting player
        if (Math.abs(p.x - pr.x) < pr.radius + 22 && Math.abs(p.y - pr.y) < 34 && Math.abs(p.z + 32 - pr.z) < 48) {
          this.damagePlayer(pr.damage, Math.sign(pr.vx) * 150, false);
          destroy = true;
        }
      }

      if (destroy) {
        pr.gfx.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnPickup(kind: PickupKind, x: number, y: number): void {
    const container = new Container();
    const bg = new Graphics();
    const isArtifact = kind in ARTIFACTS;
    const colorHex = isArtifact
      ? ARTIFACTS[kind as ArtifactId].color
      : kind in CONSUMABLES
      ? CONSUMABLES[kind as ConsumableId].color
      : '#38bdf8';
    const iconStr = isArtifact
      ? ARTIFACTS[kind as ArtifactId].icon
      : kind in CONSUMABLES
      ? CONSUMABLES[kind as ConsumableId].icon
      : '⚡';

    bg.ellipse(0, 10, 20, 7).fill({ color: 0x16122b, alpha: 0.32 });
    bg.circle(0, -14, 21).fill(parseInt(colorHex.replace('#', ''), 16)).stroke({ color: 0x24172d, width: 2.8 });
    bg.circle(0, -14, 26).stroke({ color: 0xffffff, width: 2, alpha: 0.55 });
    const txt = new Text({
      text: iconStr,
      style: new TextStyle({ fontSize: 22 }),
    });
    txt.anchor.set(0.5);
    txt.position.set(0, -14);
    container.addChild(bg, txt);
    this.entityLayer.addChild(container);

    this.pickups.push({
      id: this.nextId++,
      kind,
      x: Math.max(this.lockMinX + 60, Math.min(this.lockMaxX - 60, x)),
      y: Math.max(STAGE_1_CONFIG.walkMinY + 12, Math.min(STAGE_1_CONFIG.walkMaxY - 12, y)),
      z: 36,
      vz: 280,
      age: 0,
      container,
    });
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      if (pk.z > 0 || pk.vz !== 0) {
        pk.vz -= GRAVITY * dt;
        pk.z = Math.max(0, pk.z + pk.vz * dt);
        if (pk.z === 0) pk.vz = 0;
      }
      const bob = Math.sin(pk.age * 5.5) * 4;
      pk.container.position.set(pk.x, pk.y - pk.z + bob);
      pk.container.zIndex = pk.y;

      if (Math.abs(p.x - pk.x) < 48 && Math.abs(p.y - pk.y) < 40) {
        this.audio.playPickup();
        this.vfx.spawnRing(pk.x, pk.y, 0xfef08a, 70, 0.25, true);
        if (pk.kind in ARTIFACTS) {
          const aid = pk.kind as ArtifactId;
          const existing = this.inventory.find((s) => s.id === aid);
          if (existing) existing.count++;
          else this.inventory.push({ id: aid, count: 1 });
          this.vfx.spawnDamagePopup(p.x, p.y, 70, `获得 ${ARTIFACTS[aid].name}!`, { color: '#fde047', size: 22 });
        } else if (pk.kind in CONSUMABLES) {
          const c = CONSUMABLES[pk.kind as ConsumableId];
          const heal = Math.round(p.maxHp * c.healRatio);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.chi = Math.min(this.maxChi, this.chi + c.chiBonus);
          this.vfx.spawnDamagePopup(p.x, p.y, 70, `${c.name} +${heal} HP`, { color: '#4ade80', size: 24 });
        }
        pk.container.destroy();
        this.pickups.splice(i, 1);
        this.pushHud();
      }
    }
  }

  private onBossDefeated(): void {
    if (this.bossDefeated) return;
    this.bossDefeated = true;
    this.slowMoTimer = 0.85;
    this.targetCameraZoom = 1.1;
    this.vfx.triggerScreenFlash(0xffffff, 0.85);
    this.audio.setBgm('victory');

    // Clear any remaining helper minions dramatically
    for (const e of this.enemies) {
      if (e.enemyKind !== 'blackbear' && e.state !== 'dead') {
        e.hp = 0;
        e.state = 'dead';
        e.vz = 320;
      }
    }

    window.setTimeout(() => {
      if (this.destroyed) return;
      this.startDialogue(buildVictoryDialogue(this.heroId), () => {
        const hpRatio = this.player.hp / this.player.maxHp;
        let pts = 0;
        if (this.elapsedStageSec < 120) pts += 30;
        else if (this.elapsedStageSec < 180) pts += 20;
        else pts += 10;
        if (this.maxCombo >= 20) pts += 25;
        else if (this.maxCombo >= 10) pts += 15;
        else pts += 8;
        if (this.secretFound) pts += 25;
        if (hpRatio >= 0.7) pts += 20;
        else if (hpRatio >= 0.35) pts += 12;
        else pts += 5;

        const grade: 'S' | 'A' | 'B' | 'C' = pts >= 85 ? 'S' : pts >= 65 ? 'A' : pts >= 45 ? 'B' : 'C';
        this.stageClear = {
          stageName: STAGE_1_CONFIG.name,
          heroId: this.heroId,
          elapsedSec: Math.round(this.elapsedStageSec),
          maxCombo: this.maxCombo,
          score: this.score + (this.secretFound ? 1500 : 0) + Math.round(hpRatio * 1000),
          perfectDodges: this.perfectDodges,
          secretFound: this.secretFound,
          hpRatio,
          grade,
          enemiesDefeated: this.enemiesDefeated,
        };
        this.pushHud();
      });
    }, 950);
  }

  private updateCamera(dt: number): void {
    const targetCamX = this.player.x - VIEW_W * 0.42;
    const minCam = this.lockMinX;
    const maxCam = Math.max(minCam, this.lockMaxX - VIEW_W);
    const clamped = Math.max(minCam, Math.min(maxCam, targetCamX));
    this.cameraX += (clamped - this.cameraX) * Math.min(1, dt * 7.5);
    this.worldContainer.x = -this.cameraX;
  }

  private updateShake(dt: number): void {
    const zoom = this.cameraZoom;
    this.rootContainer.scale.set(zoom);
    const zoomOffX = -(VIEW_W * (zoom - 1)) * 0.5;
    const zoomOffY = -(VIEW_H * (zoom - 1)) * 0.5;

    if (this.shakeAmp > 0.2) {
      this.rootContainer.x = zoomOffX + (Math.random() - 0.5) * this.shakeAmp * 2;
      this.rootContainer.y = zoomOffY + (Math.random() - 0.5) * this.shakeAmp * 2;
      this.shakeAmp *= Math.pow(0.015, dt);
    } else {
      this.shakeAmp = 0;
      this.rootContainer.x = zoomOffX;
      this.rootContainer.y = zoomOffY;
    }
  }

  private updateBreakableVisuals(dt: number): void {
    for (const st of this.breakables) {
      if (st.hitFlash > 0) st.hitFlash = Math.max(0, st.hitFlash - dt * 4);
      const vis = this.scene.props.find((pr) => pr.id === st.id);
      vis?.updateState(st.hp / st.maxHp, st.broken, st.hitFlash, this.time);
    }
  }

  private updateVisualTransforms(): void {
    // Player pose
    const p = this.player;
    const hero = HEROES[this.heroId];
    const pExpr: ExpressionKind =
      p.state === 'hurt' || p.state === 'knockdown'
        ? 'hurt'
        : p.state === 'charge'
        ? 'charge'
        : p.state === 'attack' || p.state === 'special' || p.state === 'tenhit' || p.state === 'unite'
        ? 'fierce'
        : this.bossDefeated
        ? 'happy'
        : 'normal';

    p.rig.position.set(p.x, p.y);
    p.rig.zIndex = p.y;
    p.rig.updatePose({
      time: this.time,
      dt: this.lastDt,
      state: p.state,
      attackStep: p.attackStep,
      attackProgress: p.stateDuration > 0 ? Math.min(1, p.stateTimer / p.stateDuration) : 0,
      facing: p.facing,
      vx: p.vx,
      vz: p.vz,
      z: p.z,
      hitFlash: p.hitFlash,
      expression: pExpr,
      elementAura: hero.palette.aura,
      auraIntensity: p.state === 'charge' ? 1 : p.state === 'special' || p.state === 'unite' ? 0.9 : this.chi >= 200 ? 0.38 : 0,
    });

    // Enemies poses
    for (const e of this.enemies) {
      const eExpr: ExpressionKind =
        e.state === 'dizzy'
          ? 'dizzy'
          : e.state === 'hurt' || e.state === 'knockdown' || e.state === 'dead'
          ? 'hurt'
          : e.state === 'windup' || e.state === 'attack' || e.enraged
          ? 'fierce'
          : 'normal';
      e.rig.position.set(e.x, e.y);
      e.rig.zIndex = e.y;
      e.rig.updatePose({
        time: this.time,
        dt: this.lastDt,
        state: e.state,
        attackStep: e.attackStep,
        attackProgress: e.stateDuration > 0 ? Math.min(1, e.stateTimer / e.stateDuration) : 0,
        aiAction: e.aiAction,
        facing: e.facing,
        vx: e.vx,
        vz: e.vz,
        z: e.z,
        hitFlash: e.hitFlash,
        expression: eExpr,
        elementAura: e.enraged ? 0x34d399 : undefined,
        auraIntensity: e.enraged ? 0.65 : 0,
        enraged: e.enraged,
        hpRatio: e.hp / e.maxHp,
        showMiniHp: e.enemyKind !== 'blackbear',
        telegraphExclaim: e.state === 'windup',
      });
    }

    // 2.5D Belt-scroller Y-Sort!
    this.entityLayer.sortableChildren = true;
    this.entityLayer.sortChildren();
  }

  private pushHud(): void {
    const boss = this.enemies.find((e) => e.enemyKind === 'blackbear' && e.state !== 'dead');
    const bossHud: BossHudInfo | null = boss
      ? {
          name: '黑熊精 · 保安队长',
          subtitle: '体育特长保安队长（木属性 · 弱金）',
          element: 'wood',
          hp: boss.hp,
          maxHp: boss.maxHp,
          shield: boss.shield,
          maxShield: boss.maxShield,
          broken: boss.shieldBrokenTimer > 0,
          enraged: boss.enraged,
          telegraphText: boss.aiTelegraphText,
        }
      : null;

    const zoneIdx = this.player.x < 1200 ? 0 : this.player.x < 2400 ? 1 : 2;
    const tenHitTarget = this.tenHitActive ? this.enemies.find((e) => e.id === this.tenHitTargetId) : null;
    const tenHit: TenHitOverlayState | null =
      this.tenHitActive && tenHitTarget
        ? {
            active: true,
            step: this.tenHitStep,
            maxSteps: 10,
            windowProgress: Math.max(0, this.tenHitWindowTimer / this.tenHitWindowMax),
            targetName: tenHitTarget.name,
          }
        : null;

    this.onHudUpdate({
      heroId: this.heroId,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      chi: Math.floor(this.chi),
      maxChi: this.maxChi,
      charging: this.player.state === 'charge',
      comboCount: this.comboCount,
      comboTimer: Math.min(1, this.comboTimer / 2.6),
      score: this.score,
      zoneIndex: zoneIdx,
      zoneName: STAGE_1_CONFIG.zones[zoneIdx].name,
      progressRatio: Math.min(1, this.player.x / (STAGE_1_CONFIG.worldWidth - 360)),
      goArrowVisible: this.activeWaveIdx === -1 && !this.bossTriggered && !this.activeDialogue && this.player.x < 3020,
      secretFound: this.secretFound,
      inventory: this.inventory.map((s) => ({ ...s })),
      selectedSlot: this.selectedSlot,
      boss: bossHud,
      activeDialogue: this.activeDialogue,
      dialogueIndex: this.dialogueIndex,
      cutIn: this.cutIn,
      tenHit,
      bannerNotice: this.bannerNotice,
      tutorialHint: this.tutorialHint,
      paused: this.paused,
      gameOver: this.gameOver,
      stageClear: this.stageClear,
      rendererLabel: this.rendererLabel,
      muted: this.audio.isMuted(),
    });
  }
}
