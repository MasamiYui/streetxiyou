import { Container, Graphics, Text, TextStyle, FillGradient } from 'pixi.js';
import { STAGE_1_CONFIG } from '../data/stage1';

const INK = 0x2c1d30;
const SOFT_INK = 0x4a3347;

interface FallingLeaf {
  gfx: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  foreground: boolean;
}

export interface InteractivePropVisual {
  id: 'vending' | 'noticeboard';
  x: number;
  y: number;
  container: Container;
  updateState: (hpRatio: number, broken: boolean, hitFlash: number, time: number) => void;
}

export interface SlipZoneVisual {
  x: number;
  y: number;
  rx: number;
  ry: number;
  container: Container;
}

export class CampusSceneRenderer {
  public readonly farLayer = new Container();
  public readonly midLayer = new Container();
  public readonly worldBgLayer = new Container();
  public readonly sunbeamLayer = new Container();
  public readonly foregroundLayer = new Container();

  public props: InteractivePropVisual[] = [];
  public slipZones: SlipZoneVisual[] = [];

  private clouds: { gfx: Graphics; baseX: number; speed: number }[] = [];
  private leaves: FallingLeaf[] = [];
  private sunbeams: Graphics[] = [];
  private clockMinuteHand!: Graphics;

  constructor(viewW: number, viewH: number) {
    this.buildFarSky(viewW, viewH);
    this.buildMidSilhouette();
    this.buildMainWorld();
    this.buildSunbeams(viewW, viewH);
    this.buildFallingLeaves();
  }

  private buildFarSky(viewW: number, viewH: number): void {
    // Rich Makoto-Shinkai style golden autumn morning sky gradient
    const skyGrad = new FillGradient(0, 0, 0, 445);
    skyGrad.addColorStop(0, 0x3b82f6);
    skyGrad.addColorStop(0.36, 0x7dd3fc);
    skyGrad.addColorStop(0.68, 0xdbeafe);
    skyGrad.addColorStop(0.88, 0xfef3c7);
    skyGrad.addColorStop(1, 0xfed7aa);

    const sky = new Graphics();
    sky.rect(0, 0, viewW + 460, 465).fill(skyGrad);
    this.farLayer.addChild(sky);

    // Warm radiant morning sun in upper-right sky with soft concentric bloom
    const sun = new Graphics();
    sun.circle(1060, 108, 160).fill({ color: 0xfef08a, alpha: 0.14 });
    sun.circle(1060, 108, 96).fill({ color: 0xfef9c3, alpha: 0.28 });
    sun.circle(1060, 108, 48).fill({ color: 0xffffff, alpha: 0.85 });
    sun.blendMode = 'add';
    this.farLayer.addChild(sun);

    // Painterly anime cumulus clouds (multi-lobe warm cream & cool sky underside)
    const cloudConfigs = [
      { x: 140, y: 96, s: 1.15, spd: 7 },
      { x: 510, y: 66, s: 0.9, spd: 5.5 },
      { x: 850, y: 112, s: 1.3, spd: 8.5 },
      { x: 1240, y: 78, s: 1.0, spd: 6.5 },
    ];
    for (const c of cloudConfigs) {
      const g = new Graphics();
      const s = c.s;
      g.ellipse(0, 13 * s, 82 * s, 21 * s).fill({ color: 0x93c5fd, alpha: 0.45 });
      g.circle(-46 * s, 6 * s, 22 * s).fill({ color: 0xe0f2fe, alpha: 0.9 });
      g.circle(-18 * s, -9 * s, 32 * s).fill(0xffffff);
      g.circle(16 * s, -12 * s, 36 * s).fill(0xfffdf5);
      g.circle(48 * s, -1 * s, 25 * s).fill(0xffffff);
      g.circle(68 * s, 9 * s, 17 * s).fill({ color: 0xfffbeb, alpha: 0.92 });
      g.position.set(c.x, c.y);
      this.farLayer.addChild(g);
      this.clouds.push({ gfx: g, baseX: c.x, speed: c.spd });
    }

    // Soft distant atmospheric mountains & campus horizon
    const hills = new Graphics();
    const hillGrad = new FillGradient(0, 260, 0, 445);
    hillGrad.addColorStop(0, 0x93b8e8);
    hillGrad.addColorStop(1, 0xc7daf2);
    hills
      .moveTo(0, 430)
      .quadraticCurveTo(240, 285, 520, 352)
      .quadraticCurveTo(800, 260, 1140, 342)
      .quadraticCurveTo(1420, 278, 1800, 355)
      .lineTo(1800, 455)
      .lineTo(0, 455)
      .closePath()
      .fill({ fill: hillGrad, alpha: 0.72 });
    this.farLayer.addChild(hills);
    void viewH;
  }

  private buildMidSilhouette(): void {
    // Mid-parallax sunlit distant school wings & painterly autumn tree ridge
    const g = new Graphics();

    // Distant sunlit school wing peeking behind gate
    const wingGrad = new FillGradient(0, 210, 0, 430);
    wingGrad.addColorStop(0, 0xfffbeb);
    wingGrad.addColorStop(1, 0xfde68a);
    g.roundRect(170, 225, 420, 210, 6).fill(wingGrad).stroke({ color: 0x92400e, width: 1.8, alpha: 0.45 });
    g.rect(164, 216, 432, 14).fill(0xd97706);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 7; col++) {
        g.roundRect(194 + col * 54, 248 + row * 48, 36, 30, 3).fill({ color: 0x93c5fd, alpha: 0.78 });
      }
    }

    // Distant second building & gym roof
    g.roundRect(790, 238, 430, 196, 6).fill(0xfef3c7).stroke({ color: 0xb45309, width: 1.8, alpha: 0.4 });
    g.rect(784, 228, 442, 14).fill(0x0284c7);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 8; col++) {
        g.roundRect(814 + col * 48, 258 + row * 46, 32, 28, 3).fill({ color: 0x7dd3fc, alpha: 0.75 });
      }
    }

    // Soft atmospheric golden treeline ridge
    for (let x = -30; x < 2350; x += 72) {
      const r = 34 + ((x * 23) % 24);
      const y = 378 + ((x * 13) % 18);
      g.circle(x, y, r).fill({ color: x % 144 === 0 ? 0xf59e0b : 0xfbbf24, alpha: 0.65 });
      g.circle(x - 8, y - 10, r * 0.58).fill({ color: 0xfef08a, alpha: 0.55 });
    }
    this.midLayer.addChild(g);
  }

  private buildMainWorld(): void {
    const W = STAGE_1_CONFIG.worldWidth;

    // 1. Walkable Campus Road + Beveled Stone Curb + Flagstone Pavement (0..3600)
    const ground = new Graphics();

    // Lush lawn strip behind curb
    const grassGrad = new FillGradient(0, 400, 0, 434);
    grassGrad.addColorStop(0, 0x84cc16);
    grassGrad.addColorStop(1, 0x4d7c0f);
    ground.rect(0, 400, W, 34).fill(grassGrad);

    // Raised granite stone curb with crisp bevel highlight & mortar joints
    ground.rect(0, 424, W, 19).fill(0xe2e8f0).stroke({ color: SOFT_INK, width: 2 });
    ground.rect(0, 425, W, 5).fill(0xffffff);
    ground.rect(0, 437, W, 5).fill({ color: 0x94a3b8, alpha: 0.55 });
    for (let x = 0; x < W; x += 68) {
      ground.moveTo(x, 424).lineTo(x, 443).stroke({ color: 0x94a3b8, width: 1.5 });
    }

    // Warm sunlit flagstone campus road matching title_keyart.jpg palette!
    const roadGrad = new FillGradient(0, 443, 0, 720);
    roadGrad.addColorStop(0, 0xf7eee0);
    roadGrad.addColorStop(0.48, 0xebdcc6);
    roadGrad.addColorStop(1, 0xd8c3a5);
    ground.rect(0, 443, W, 277).fill(roadGrad);

    // Soft ambient occlusion strip right below the curb
    ground.rect(0, 443, W, 18).fill({ color: 0x3b2848, alpha: 0.14 });

    // Subtle stone flagstone tile grid with warm alternating tones
    for (let row = 0; row < 5; row++) {
      const yTop = 450 + row * 54;
      for (let col = 0; col < Math.ceil(W / 108) + 1; col++) {
        const xLeft = col * 108 + (row % 2 === 1 ? 54 : 0) - 40;
        const tintAlpha = ((col * 7 + row * 13) % 4) * 0.025;
        if (tintAlpha > 0) {
          ground.rect(xLeft, yTop, 104, 50).fill({ color: 0xb49773, alpha: tintAlpha });
        }
      }
      ground.moveTo(0, yTop).lineTo(W, yTop).stroke({ color: 0xb8a082, width: 1.3, alpha: 0.36 });
    }
    for (let x = 0; x < W; x += 108) {
      ground.moveTo(x, 443).lineTo(x - 32, 720).stroke({ color: 0xb8a082, width: 1.3, alpha: 0.3 });
    }

    // Crisp campus crosswalk near school front gate
    for (let cy = 468; cy <= 645; cy += 36) {
      ground.roundRect(198, cy, 134, 17, 4).fill({ color: 0xffffff, alpha: 0.62 });
    }

    // Courtyard decorative warm-gold plaza inlay in Zone 3
    ground.roundRect(2455, 466, 1070, 214, 20).stroke({ color: 0xd97706, width: 4.5, alpha: 0.35 });
    ground.roundRect(2470, 480, 1040, 186, 14).stroke({ color: 0xffffff, width: 2.2, alpha: 0.5 });

    // Soft dappled autumn sunlight pools & scattered golden ginkgo leaves on pavement
    for (let x = 80; x < W - 60; x += 195) {
      // Soft diagonal tree shadow patch
      ground.ellipse(x + 30, 486 + ((x * 7) % 38), 115, 24).fill({ color: 0x3b2a54, alpha: 0.075 });
      // Warm sunlit dapple spots
      ground.ellipse(x + 95, 535 + ((x * 11) % 60), 54, 14).fill({ color: 0xfef9c3, alpha: 0.22 });
      // Cute fan-shaped fallen golden leaves resting along the curb & road
      for (let k = 0; k < 7; k++) {
        const lx = x + ((k * 39) % 165) - 55;
        const ly = 447 + ((k * 23) % 34);
        ground
          .moveTo(lx, ly + 4)
          .lineTo(lx - 6, ly - 3)
          .lineTo(lx + 6, ly - 3)
          .closePath()
          .fill(k % 2 === 0 ? 0xfbbf24 : 0xf59e0b);
      }
    }

    this.worldBgLayer.addChild(ground);

    // 2. Zone 1 (0..1200): Security Booth + Iconic Red-Brick School Gate + Painterly Ginkgo Trees
    this.buildZone1Gate();

    // 3. Zone 2 (1200..2400): Brick Fence + Ginkgo Avenue + Lamp Posts + Benches + Hedges
    this.buildZone2Avenue();

    // 4. Zone 3 (2400..3600): Grand Teaching Building Courtyard + Clock Tower + Pennants
    this.buildZone3Courtyard();

    // 5. Interactive Props (Vending Machine in Zone 1, Secret Noticeboard in Zone 2)
    this.props.push(this.createVendingMachine(920, 434));
    this.props.push(this.createSecretNoticeBoard(2150, 432));

    // 6. Slippery Water Puddle Hazard in Zone 2
    this.slipZones.push(this.createSlipZone(1560, 565, 92, 34));
  }

  /**
   * Painterly Kyoto-Animation / Makoto-Shinkai style Golden Ginkgo Tree!
   * Uses layered organic foliage clusters with warm shadows, translucent sunlit leaves,
   * visible dark wooden boughs, and ZERO ugly geometric circle borders.
   */
  private drawPainterlyGinkgoTree(parent: Container, x: number, y: number, scale = 1, seed = 1): void {
    const t = new Container();
    t.position.set(x, y);
    t.scale.set(scale);
    const g = new Graphics();

    // Soft tree base shadow
    g.ellipse(0, 2, 34, 9).fill({ color: 0x2c1d30, alpha: 0.25 });

    // Sculpted bark trunk with sunlit left rim and branched boughs
    const trunkGrad = new FillGradient(-20, 0, 22, 0);
    trunkGrad.addColorStop(0, 0x92400e);
    trunkGrad.addColorStop(0.55, 0x713f12);
    trunkGrad.addColorStop(1, 0x451a03);
    g.moveTo(-22, 0)
      .quadraticCurveTo(-13, -72, -14, -180)
      .lineTo(14, -180)
      .quadraticCurveTo(13, -72, 24, 0)
      .closePath()
      .fill(trunkGrad)
      .stroke({ color: SOFT_INK, width: 2.4 });
    // Warm bark highlight lines
    g.moveTo(-10, -14).quadraticCurveTo(-6, -85, -7, -165).stroke({ color: 0xd97706, width: 3.5, alpha: 0.65 });
    // Organic reaching branches
    g.moveTo(-6, -138).quadraticCurveTo(-36, -172, -74, -205).stroke({ color: 0x5c2d0c, width: 10 });
    g.moveTo(6, -148).quadraticCurveTo(38, -178, 72, -208).stroke({ color: 0x5c2d0c, width: 9 });
    g.moveTo(0, -158).lineTo(-14, -225).stroke({ color: 0x5c2d0c, width: 8 });

    // Deterministic pseudo-random helper for lush organic leaf clusters
    const rand = (n: number) => {
      const v = Math.sin(seed * 91.7 + n * 47.3) * 43758.5453;
      return v - Math.floor(v);
    };

    // Layer 1: Deep warm amber back-shadow canopy puffs (no harsh inner ink!)
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rx = 86 + rand(i) * 28;
      const ry = 54 + rand(i + 20) * 22;
      const cx = Math.cos(ang) * rx * 0.72 + (rand(i + 40) - 0.5) * 22;
      const cy = -228 + Math.sin(ang) * ry * 0.72 + (rand(i + 60) - 0.5) * 16;
      const r = 28 + rand(i + 80) * 20;
      g.circle(cx, cy, r).fill(0xc25e08);
    }

    // Layer 2: Rich golden-orange mid canopy
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + 0.2;
      const dist = 20 + rand(i + 100) * 72;
      const cx = Math.cos(ang) * dist * 1.15;
      const cy = -238 + Math.sin(ang) * dist * 0.65;
      const r = 24 + rand(i + 120) * 18;
      g.circle(cx, cy, r).fill(0xf59e0b);
    }

    // Layer 3: Luminous sun-kissed ginkgo gold crown
    for (let i = 0; i < 18; i++) {
      const cx = (rand(i + 140) - 0.45) * 145;
      const cy = -255 + (rand(i + 160) - 0.5) * 72;
      const r = 16 + rand(i + 180) * 16;
      g.circle(cx, cy, r).fill(0xfbbf24);
    }

    // Layer 4: Bright morning sunlight leaf flecks & glowing top rim!
    for (let i = 0; i < 24; i++) {
      const cx = (rand(i + 200) - 0.4) * 155;
      const cy = -268 + (rand(i + 220) - 0.5) * 75;
      const lr = 7 + rand(i + 240) * 8;
      g.ellipse(cx, cy, lr, lr * 0.65).fill({ color: i % 3 === 0 ? 0xfef9c3 : 0xfde047, alpha: 0.9 });
    }

    t.addChild(g);
    parent.addChild(t);
  }

  private drawShrubPlanter(g: Graphics, x: number, y: number, w: number): void {
    // Stone planter box matching title_keyart.jpg
    g.roundRect(x, y - 34, w, 34, 4).fill(0xe2e8f0).stroke({ color: SOFT_INK, width: 2.2 });
    g.rect(x - 4, y - 40, w + 8, 9).fill(0xf8fafc).stroke({ color: SOFT_INK, width: 2 });
    // Lush multi-tone autumn shrub puffs
    const puffs = Math.max(3, Math.floor(w / 24));
    for (let i = 0; i < puffs; i++) {
      const px = x + 16 + (i * (w - 32)) / Math.max(1, puffs - 1);
      g.circle(px, y - 48 - (i % 2) * 5, 19).fill(0x65a30d);
      g.circle(px - 3, y - 53 - (i % 2) * 5, 13).fill(0x84cc16);
      g.circle(px + 3, y - 56, 6).fill(0xfef08a); // tiny sunlight/blossom flecks
    }
  }

  private buildZone1Gate(): void {
    // Lush Golden Ginkgo Trees behind the wall & framing the gate (painterly depth!)
    this.drawPainterlyGinkgoTree(this.worldBgLayer, 235, 422, 0.96, 1);
    this.drawPainterlyGinkgoTree(this.worldBgLayer, 785, 422, 1.08, 2);
    this.drawPainterlyGinkgoTree(this.worldBgLayer, 1125, 422, 1.0, 3);

    const g = new Graphics();

    // Red-brick perimeter wall with warm gradient & detailed brick courses
    const drawBrickWall = (sx: number, w: number) => {
      const wallGrad = new FillGradient(0, 315, 0, 424);
      wallGrad.addColorStop(0, 0xc95a49);
      wallGrad.addColorStop(1, 0x9b3a2e);
      g.rect(sx, 326, w, 98).fill(wallGrad).stroke({ color: SOFT_INK, width: 2.4 });
      g.rect(sx, 318, w, 14).fill(0xfef3c7).stroke({ color: SOFT_INK, width: 2 });
      g.rect(sx, 319, w, 4).fill(0xffffff);
      for (let bx = sx + 12; bx < sx + w - 20; bx += 42) {
        g.rect(bx, 344, 24, 10).fill({ color: 0x7f1d1d, alpha: 0.24 });
        g.rect(bx + 18, 368, 24, 10).fill({ color: 0x7f1d1d, alpha: 0.24 });
        g.rect(bx + 6, 392, 24, 10).fill({ color: 0x7f1d1d, alpha: 0.24 });
      }
      // Ornate dark-iron fence railings above wall
      g.rect(sx, 260, w, 5).fill(0x1e293b);
      for (let ix = sx + 12; ix < sx + w; ix += 22) {
        g.rect(ix, 260, 3.5, 58).fill(0x334155);
        g.circle(ix + 1.7, 257, 2.8).fill(0xfbbf24);
      }
    };

    drawBrickWall(0, 290);
    drawBrickWall(710, 490);

    // Cozy Modern Blue-White Security Booth (x: 34..198)
    const boothGrad = new FillGradient(0, 246, 0, 424);
    boothGrad.addColorStop(0, 0xffffff);
    boothGrad.addColorStop(1, 0xe2e8f0);
    g.roundRect(34, 248, 166, 176, 8).fill(boothGrad).stroke({ color: INK, width: 2.8 });
    g.rect(34, 358, 166, 66).fill(0x2563eb).stroke({ color: INK, width: 2.5 });
    // Striped blue-white awning roof + soft cast shadow
    g.rect(36, 255, 162, 10).fill({ color: 0x1e293b, alpha: 0.16 });
    g.roundRect(22, 224, 190, 30, 8).fill(0x1d4ed8).stroke({ color: INK, width: 2.8 });
    for (let sx = 32; sx < 204; sx += 26) {
      g.rect(sx, 226, 13, 26).fill(0xf8fafc);
    }
    // Reflective sky-tinted booth glass
    const glassGrad = new FillGradient(0, 266, 0, 344);
    glassGrad.addColorStop(0, 0x38bdf8);
    glassGrad.addColorStop(1, 0xbae6fd);
    g.roundRect(50, 268, 134, 76, 6).fill(glassGrad).stroke({ color: INK, width: 2.4 });
    g.moveTo(68, 340).lineTo(112, 272).stroke({ color: 0xffffff, width: 11, alpha: 0.55 });
    g.moveTo(96, 340).lineTo(128, 286).stroke({ color: 0xffffff, width: 4, alpha: 0.45 });

    // Grand Red-Brick Archway School Gate matching title_keyart.jpg!
    for (const px of [288, 650]) {
      const pGrad = new FillGradient(px, 0, px + 64, 0);
      pGrad.addColorStop(0, 0xd46350);
      pGrad.addColorStop(0.7, 0xb94a3e);
      pGrad.addColorStop(1, 0x8f3328);
      g.roundRect(px, 196, 64, 228, 5).fill(pGrad).stroke({ color: INK, width: 2.8 });
      // Stone plinth & top cap molding
      g.roundRect(px - 7, 186, 78, 22, 5).fill(0xfef3c7).stroke({ color: INK, width: 2.6 });
      g.roundRect(px - 4, 404, 72, 20, 3).fill(0xe2e8f0).stroke({ color: SOFT_INK, width: 2.2 });
      // Glowing warm lantern globe on pillar
      g.circle(px + 32, 168, 24).fill({ color: 0xfef08a, alpha: 0.25 });
      g.circle(px + 32, 168, 14).fill(0xfef9c3).stroke({ color: SOFT_INK, width: 2.2 });
    }

    // Ornate School Signboard Arch
    g.roundRect(340, 148, 322, 54, 14).fill(0x1e3a8a).stroke({ color: INK, width: 3 });
    g.roundRect(350, 156, 302, 38, 10).fill(0xfffbeb).stroke({ color: 0xd97706, width: 3 });

    // Open decorative wrought-iron school gates
    const drawIronDoor = (dx: number) => {
      g.roundRect(dx, 242, 76, 180, 4).stroke({ color: 0x1e293b, width: 4 });
      for (let gx = dx + 13; gx < dx + 74; gx += 13) {
        g.moveTo(gx, 244).lineTo(gx, 420).stroke({ color: 0x334155, width: 2.8 });
      }
      g.moveTo(dx, 290).lineTo(dx + 76, 290).stroke({ color: 0x1e293b, width: 3 });
      g.moveTo(dx, 372).lineTo(dx + 76, 372).stroke({ color: 0x1e293b, width: 3 });
      g.circle(dx + 38, 266, 9).stroke({ color: 0xfbbf24, width: 2.4 });
    };
    drawIronDoor(352);
    drawIronDoor(574);

    // Stone shrub planters flanking the gate!
    this.drawShrubPlanter(g, 206, 424, 76);
    this.drawShrubPlanter(g, 722, 424, 96);

    this.worldBgLayer.addChild(g);

    const gateTitle = new Text({
      text: '★ 取经实验中学 ★',
      style: new TextStyle({
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fontSize: 22,
        fontWeight: '900',
        fill: '#991b1b',
        letterSpacing: 4,
      }),
    });
    gateTitle.anchor.set(0.5);
    gateTitle.position.set(501, 175);
    this.worldBgLayer.addChild(gateTitle);

    const boothSign = new Text({
      text: '校园保安室',
      style: new TextStyle({
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fontSize: 15,
        fontWeight: '900',
        fill: '#fef08a',
        stroke: { color: '#1e3a8a', width: 3 },
      }),
    });
    boothSign.anchor.set(0.5);
    boothSign.position.set(117, 391);
    this.worldBgLayer.addChild(boothSign);
  }

  private buildZone2Avenue(): void {
    // Cozy cream-and-blue campus library wing peeking behind wall
    const bgWing = new Graphics();
    const wingGrad = new FillGradient(0, 120, 0, 345);
    wingGrad.addColorStop(0, 0xfffdf7);
    wingGrad.addColorStop(1, 0xfef3c7);
    bgWing.roundRect(1300, 122, 470, 220, 8).fill(wingGrad).stroke({ color: SOFT_INK, width: 2.6 });
    bgWing.roundRect(1290, 108, 490, 22, 6).fill(0x0284c7).stroke({ color: SOFT_INK, width: 2.6 });
    for (let col = 0; col < 6; col++) {
      const wx = 1334 + col * 69;
      bgWing.roundRect(wx, 156, 46, 56, 5).fill(0x7dd3fc).stroke({ color: SOFT_INK, width: 2.2 });
      bgWing.moveTo(wx + 8, 208).lineTo(wx + 36, 160).stroke({ color: 0xffffff, width: 6, alpha: 0.48 });
      bgWing.roundRect(wx, 230, 46, 56, 5).fill(0x7dd3fc).stroke({ color: SOFT_INK, width: 2.2 });
    }
    this.worldBgLayer.addChild(bgWing);

    // Painterly Golden Ginkgo Avenue trees!
    this.drawPainterlyGinkgoTree(this.worldBgLayer, 1280, 422, 1.04, 4);
    this.drawPainterlyGinkgoTree(this.worldBgLayer, 1635, 422, 1.1, 5);
    this.drawPainterlyGinkgoTree(this.worldBgLayer, 1975, 422, 1.02, 6);
    this.drawPainterlyGinkgoTree(this.worldBgLayer, 2345, 422, 0.98, 7);

    const g = new Graphics();
    // Continuous red-brick campus fence wall (1200..2400)
    const wallGrad = new FillGradient(0, 330, 0, 424);
    wallGrad.addColorStop(0, 0xc95a49);
    wallGrad.addColorStop(1, 0x9b3a2e);
    g.rect(1200, 338, 1200, 86).fill(wallGrad).stroke({ color: SOFT_INK, width: 2.4 });
    g.rect(1200, 332, 1200, 12).fill(0xfef3c7).stroke({ color: SOFT_INK, width: 2 });
    g.rect(1200, 270, 1200, 5).fill(0x1e293b);
    for (let ix = 1212; ix < 2395; ix += 24) {
      g.rect(ix, 270, 3.5, 62).fill(0x334155);
    }

    // Wooden park benches, warm vintage campus lamps & planters
    for (const bx of [1395, 1835]) {
      g.rect(bx - 54, 232, 8, 192).fill(0x1e293b).stroke({ color: INK, width: 2 });
      g.circle(bx - 50, 222, 28).fill({ color: 0xfef08a, alpha: 0.24 });
      g.circle(bx - 50, 222, 14).fill(0xfef9c3).stroke({ color: SOFT_INK, width: 2.2 });
      // Wooden bench
      g.roundRect(bx, 376, 98, 18, 4).fill(0xd97706).stroke({ color: INK, width: 2.2 });
      g.roundRect(bx, 398, 98, 12, 4).fill(0xf59e0b).stroke({ color: INK, width: 2.2 });
      g.rect(bx + 12, 410, 8, 16).fill(0x334155);
      g.rect(bx + 78, 410, 8, 16).fill(0x334155);
    }
    this.drawShrubPlanter(g, 1525, 424, 90);
    this.drawShrubPlanter(g, 1985, 424, 86);

    // Colorful campus recycle bins
    g.roundRect(1715, 378, 30, 46, 5).fill(0x3b82f6).stroke({ color: INK, width: 2.2 });
    g.roundRect(1750, 378, 30, 46, 5).fill(0x22c55e).stroke({ color: INK, width: 2.2 });

    this.worldBgLayer.addChild(g);
  }

  private buildZone3Courtyard(): void {
    const g = new Graphics();

    // Grand Sunlit Teaching Building Main Facade (x: 2430..3565)
    const facadeGrad = new FillGradient(0, 96, 0, 426);
    facadeGrad.addColorStop(0, 0xfffdf5);
    facadeGrad.addColorStop(1, 0xfef3c7);
    g.roundRect(2430, 96, 1135, 330, 8).fill(facadeGrad).stroke({ color: INK, width: 3 });
    g.rect(2430, 344, 1135, 82).fill(0xb94a3e).stroke({ color: SOFT_INK, width: 2.4 });
    g.roundRect(2418, 76, 1159, 26, 6).fill(0x991b1b).stroke({ color: INK, width: 3 });
    g.rect(2426, 98, 1143, 10).fill(0xfef08a);

    const drawWindowBlock = (startX: number, cols: number) => {
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = startX + c * 84;
          const wy = 128 + r * 108;
          const winGrad = new FillGradient(wx, wy, wx, wy + 82);
          winGrad.addColorStop(0, 0x38bdf8);
          winGrad.addColorStop(1, 0xbae6fd);
          g.roundRect(wx, wy, 64, 82, 5).fill(winGrad).stroke({ color: SOFT_INK, width: 2.5 });
          g.moveTo(wx + 32, wy).lineTo(wx + 32, wy + 82).stroke({ color: 0xffffff, width: 3 });
          g.moveTo(wx, wy + 44).lineTo(wx + 64, wy + 44).stroke({ color: 0xffffff, width: 3 });
          g.moveTo(wx + 8, wy + 74).lineTo(wx + 48, wy + 10).stroke({ color: 0xffffff, width: 8, alpha: 0.45 });
        }
      }
    };
    drawWindowBlock(2472, 4);
    drawWindowBlock(3194, 4);

    // Central Arched Entrance Portico + Clock Tower
    g.roundRect(2855, 58, 280, 368, 10).fill(0xfffbeb).stroke({ color: INK, width: 3 });
    g.moveTo(2842, 62)
      .lineTo(2995, 6)
      .lineTo(3148, 62)
      .closePath()
      .fill(0xb91c1c)
      .stroke({ color: INK, width: 3 });
    g.circle(2995, 114, 42).fill(0xffffff).stroke({ color: 0xd97706, width: 6 });
    g.circle(2995, 114, 45).stroke({ color: INK, width: 2.4 });
    for (let h = 0; h < 12; h++) {
      const ang = (h * Math.PI) / 6;
      g.circle(2995 + Math.cos(ang) * 32, 114 + Math.sin(ang) * 32, h % 3 === 0 ? 3.2 : 1.8).fill(INK);
    }
    g.moveTo(2995, 114).lineTo(2976, 126).stroke({ color: INK, width: 4.5 });

    // Entrance glass double doors + stone steps
    g.roundRect(2915, 224, 160, 174, 10).fill(0x38bdf8).stroke({ color: INK, width: 2.8 });
    g.moveTo(2995, 224).lineTo(2995, 398).stroke({ color: INK, width: 3 });
    g.roundRect(2888, 396, 214, 14, 3).fill(0xe2e8f0).stroke({ color: SOFT_INK, width: 2 });
    g.roundRect(2876, 410, 238, 16, 3).fill(0xcbd5e1).stroke({ color: SOFT_INK, width: 2 });

    // Culture Festival Pennants
    const flagColors = [0xef4444, 0xfbbf24, 0x38bdf8, 0x34d399, 0xf472b6];
    g.moveTo(2440, 198).quadraticCurveTo(2700, 245, 2860, 198).stroke({ color: SOFT_INK, width: 2.2 });
    g.moveTo(3130, 198).quadraticCurveTo(3340, 245, 3555, 198).stroke({ color: SOFT_INK, width: 2.2 });
    for (let i = 0; i < 10; i++) {
      const t = (i + 0.5) / 10;
      const fx1 = 2440 + t * 420;
      const fy1 = 198 + Math.sin(t * Math.PI) * 26;
      g.moveTo(fx1 - 10, fy1).lineTo(fx1 + 10, fy1).lineTo(fx1, fy1 + 24).closePath().fill(flagColors[i % 5]).stroke({ color: SOFT_INK, width: 1.6 });
      const fx2 = 3130 + t * 425;
      const fy2 = 198 + Math.sin(t * Math.PI) * 26;
      g.moveTo(fx2 - 10, fy2).lineTo(fx2 + 10, fy2).lineTo(fx2, fy2 + 24).closePath().fill(flagColors[(i + 2) % 5]).stroke({ color: SOFT_INK, width: 1.6 });
    }

    // Courtyard planters
    this.drawShrubPlanter(g, 2445, 424, 88);
    this.drawShrubPlanter(g, 2765, 424, 86);
    this.drawShrubPlanter(g, 3145, 424, 86);
    this.drawShrubPlanter(g, 3465, 424, 88);

    this.worldBgLayer.addChild(g);

    this.clockMinuteHand = new Graphics();
    this.clockMinuteHand.moveTo(0, 0).lineTo(0, -28).stroke({ color: 0xef4444, width: 3.5 });
    this.clockMinuteHand.circle(0, 0, 4.5).fill(0xd97706);
    this.clockMinuteHand.position.set(2995, 114);
    this.worldBgLayer.addChild(this.clockMinuteHand);

    const banner = new Text({
      text: '✦ 期末文化祭 · 教学主楼 ✦',
      style: new TextStyle({
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fontSize: 17,
        fontWeight: '900',
        fill: '#ffffff',
        stroke: { color: '#991b1b', width: 4 },
      }),
    });
    banner.anchor.set(0.5);
    banner.position.set(2995, 188);
    this.worldBgLayer.addChild(banner);
  }

  private createVendingMachine(x: number, y: number): InteractivePropVisual {
    const container = new Container();
    container.position.set(x, y);
    const body = new Graphics();
    const label = new Text({
      text: '💥 可敲出补给!',
      style: new TextStyle({
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fontSize: 13,
        fontWeight: '900',
        fill: '#fef08a',
        stroke: { color: '#1f1629', width: 3.5 },
      }),
    });
    label.anchor.set(0.5);
    label.position.set(0, -134);
    container.addChild(body, label);
    this.worldBgLayer.addChild(container);

    const draw = (broken: boolean, flash: number) => {
      body.clear();
      body.ellipse(0, 4, 44, 12).fill({ color: 0x16122b, alpha: 0.3 });
      if (broken) {
        body.roundRect(-34, -54, 68, 54, 8).fill(0x94a3b8).stroke({ color: INK, width: 2.8 });
        body.roundRect(-24, -44, 48, 22, 4).fill(0x334155);
        label.visible = false;
        return;
      }
      body.roundRect(-35, -118, 70, 118, 9).fill(flash > 0 ? 0xffffff : 0xe11d48).stroke({ color: INK, width: 3 });
      body.roundRect(-33, -116, 12, 114, 6).fill({ color: 0xffffff, alpha: 0.18 });
      body.roundRect(-26, -105, 52, 54, 5).fill(0xe0f2fe).stroke({ color: INK, width: 2.4 });
      const cols = [0x38bdf8, 0xf472b6, 0xfbbf24, 0x4ade80];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          body.roundRect(-21 + c * 11, -99 + r * 23, 8, 16, 2).fill(cols[(c + r) % 4]).stroke({ color: INK, width: 1.2 });
        }
      }
      body.roundRect(-24, -36, 36, 22, 4).fill(0x1e293b).stroke({ color: INK, width: 2 });
      body.roundRect(16, -42, 12, 24, 3).fill(0xfef08a).stroke({ color: INK, width: 1.8 });
    };
    draw(false, 0);

    return {
      id: 'vending',
      x,
      y: y + 18,
      container,
      updateState: (_hpRatio, broken, hitFlash, time) => {
        draw(broken, hitFlash);
        if (!broken) {
          label.y = -134 + Math.sin(time * 5) * 4;
          body.x = hitFlash > 0 ? Math.sin(time * 70) * 5 : 0;
        }
      },
    };
  }

  private createSecretNoticeBoard(x: number, y: number): InteractivePropVisual {
    const container = new Container();
    container.position.set(x, y);
    const body = new Graphics();
    const hint = new Text({
      text: '✨ 闪光通缉公告栏',
      style: new TextStyle({
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fontSize: 13,
        fontWeight: '900',
        fill: '#fde047',
        stroke: { color: '#24172d', width: 3.5 },
      }),
    });
    hint.anchor.set(0.5);
    hint.position.set(0, -138);
    container.addChild(body, hint);
    this.worldBgLayer.addChild(container);

    const draw = (broken: boolean, flash: number, time: number) => {
      body.clear();
      body.ellipse(0, 4, 56, 12).fill({ color: 0x16122b, alpha: 0.25 });
      body.rect(-46, -44, 10, 46).fill(0x78350f).stroke({ color: INK, width: 2.2 });
      body.rect(36, -44, 10, 46).fill(0x78350f).stroke({ color: INK, width: 2.2 });
      body.roundRect(-60, -124, 120, 14, 5).fill(0x991b1b).stroke({ color: INK, width: 2.6 });

      if (broken) {
        body.roundRect(-54, -110, 108, 72, 6).fill(0x1e1b4b).stroke({ color: INK, width: 2.8 });
        body.star(0, -74, 6, 18, 8).fill({ color: 0xfde047, alpha: 0.55 });
        hint.text = '★ 隐藏密室已开启！';
        return;
      }

      body.roundRect(-54, -110, 108, 72, 6).fill(flash > 0 ? 0xffffff : 0xd97706).stroke({ color: INK, width: 2.8 });
      body.roundRect(-46, -102, 92, 56, 4).fill(0x14532d).stroke({ color: INK, width: 2 });
      body.roundRect(-38, -94, 24, 34, 2).fill(0xfef08a).stroke({ color: INK, width: 1.5 });
      body.roundRect(-8, -96, 32, 40, 2).fill(0xfecdd3).stroke({ color: INK, width: 1.6 });
      body.circle(8, -80, 7).fill(0xef4444);
      body.roundRect(28, -92, 14, 28, 2).fill(0xbae6fd).stroke({ color: INK, width: 1.4 });
      const s = 0.7 + 0.45 * Math.sin(time * 6);
      body.star(38, -98, 4, 11 * s, 4 * s).fill(0xfef08a);
    };
    draw(false, 0, 0);

    return {
      id: 'noticeboard',
      x,
      y: y + 20,
      container,
      updateState: (_hpRatio, broken, hitFlash, time) => {
        draw(broken, hitFlash, time);
        hint.y = -138 + Math.sin(time * 4.5) * 4;
        body.x = hitFlash > 0 ? Math.sin(time * 70) * 5 : 0;
      },
    };
  }

  private createSlipZone(x: number, y: number, rx: number, ry: number): SlipZoneVisual {
    const container = new Container();
    container.position.set(x, y);
    const g = new Graphics();
    g.ellipse(0, 0, rx, ry).fill({ color: 0x38bdf8, alpha: 0.48 }).stroke({ color: 0xe0f2fe, width: 3, alpha: 0.85 });
    g.ellipse(-22, -6, rx * 0.45, ry * 0.35).fill({ color: 0xffffff, alpha: 0.48 });
    g.ellipse(26, 8, rx * 0.28, ry * 0.25).fill({ color: 0xbae6fd, alpha: 0.55 });

    const signX = -rx - 12;
    const signY = -ry - 6;
    g.moveTo(signX, signY - 38)
      .lineTo(signX - 18, signY + 4)
      .lineTo(signX + 18, signY + 4)
      .closePath()
      .fill(0xfacc15)
      .stroke({ color: INK, width: 2.4 });
    g.circle(signX, signY - 10, 3).fill(INK);
    g.roundRect(signX - 2.5, signY - 27, 5, 13, 2).fill(INK);

    container.addChild(g);
    this.worldBgLayer.addChild(container);
    return { x, y, rx, ry, container };
  }

  private buildSunbeams(viewW: number, viewH: number): void {
    const beamConfigs = [
      { x: 180, w: 155, alpha: 0.09 },
      { x: 560, w: 195, alpha: 0.08 },
      { x: 980, w: 170, alpha: 0.1 },
    ];
    for (const b of beamConfigs) {
      const g = new Graphics();
      const grad = new FillGradient(0, 0, 0, viewH);
      grad.addColorStop(0, 0xfef9c3);
      grad.addColorStop(0.68, 0xfde68a);
      grad.addColorStop(1, 0xfdba74);
      g.moveTo(b.x, 0)
        .lineTo(b.x + b.w, 0)
        .lineTo(b.x + b.w - 280, viewH)
        .lineTo(b.x - 280, viewH)
        .closePath()
        .fill(grad);
      g.alpha = b.alpha;
      g.blendMode = 'add';
      this.sunbeamLayer.addChild(g);
      this.sunbeams.push(g);
    }
    void viewW;
  }

  private buildFallingLeaves(): void {
    const count = 42;
    for (let i = 0; i < count; i++) {
      const fg = i % 4 === 0;
      const g = new Graphics();
      const s = fg ? 1.3 : 0.8 + Math.random() * 0.4;
      g.moveTo(0, 6 * s)
        .quadraticCurveTo(-10 * s, -4 * s, -7 * s, -10 * s)
        .quadraticCurveTo(0, -6 * s, 0, -11 * s)
        .quadraticCurveTo(0, -6 * s, 7 * s, -10 * s)
        .quadraticCurveTo(10 * s, -4 * s, 0, 6 * s)
        .closePath()
        .fill(i % 2 === 0 ? 0xfbbf24 : 0xfde047)
        .stroke({ color: 0xb45309, width: 1.1 });
      g.alpha = fg ? 0.68 : 0.88;
      if (fg) {
        this.foregroundLayer.addChild(g);
      } else {
        this.sunbeamLayer.addChild(g);
      }
      this.leaves.push({
        gfx: g,
        x: Math.random() * 1400,
        y: Math.random() * 720,
        vx: -26 - Math.random() * 34,
        vy: 24 + Math.random() * 36,
        phase: Math.random() * Math.PI * 2,
        speed: 1.8 + Math.random() * 2.2,
        foreground: fg,
      });
    }
  }

  public update(dt: number, time: number, cameraX: number): void {
    this.farLayer.x = -cameraX * 0.1;
    this.midLayer.x = -cameraX * 0.35;
    this.worldBgLayer.x = -cameraX;

    for (const c of this.clouds) {
      c.gfx.x = ((c.baseX + time * c.speed) % 1650) - 180;
    }

    this.sunbeams.forEach((b, idx) => {
      b.alpha = 0.065 + 0.03 * Math.sin(time * 0.9 + idx * 1.4);
      b.x = -((cameraX * 0.16) % 320);
    });

    if (this.clockMinuteHand) {
      this.clockMinuteHand.rotation = time * 0.15;
    }

    for (const l of this.leaves) {
      l.x += (l.vx + Math.sin(time * l.speed + l.phase) * 24) * dt;
      l.y += l.vy * dt;
      if (l.y > 745) {
        l.y = -25;
        l.x = Math.random() * 1450;
      }
      if (l.x < -60) l.x = 1380;
      l.gfx.position.set(l.x, l.y);
      l.gfx.rotation = Math.sin(time * l.speed + l.phase) * 0.9;
      l.gfx.scale.x = 0.35 + 0.65 * Math.abs(Math.cos(time * l.speed * 1.3 + l.phase));
    }
  }
}
