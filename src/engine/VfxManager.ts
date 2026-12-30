import { Container, Graphics, Text, TextStyle } from 'pixi.js';

interface Particle {
  gfx: Graphics;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
  gravity: number;
  fadeOut: boolean;
}

interface FloatingPopup {
  text: Text;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  scalePop: number;
}

interface RingWave {
  gfx: Graphics;
  x: number;
  y: number;
  color: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  flatY: boolean;
}

interface SlashStreak {
  gfx: Graphics;
  life: number;
  maxLife: number;
}

interface AfterimageGhost {
  gfx: Graphics;
  life: number;
  maxLife: number;
}

export class VfxManager {
  public readonly worldVfxLayer = new Container();
  public readonly groundOverlayLayer = new Container();
  public readonly screenFlashGfx = new Graphics();

  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];
  private rings: RingWave[] = [];
  private slashStreaks: SlashStreak[] = [];
  private ghosts: AfterimageGhost[] = [];
  private flashAlpha = 0;
  private flashColor = 0xffffff;
  private telegraphGfx = new Graphics();

  constructor() {
    this.groundOverlayLayer.addChild(this.telegraphGfx);
    this.screenFlashGfx.alpha = 0;
  }

  public clearTelegraphs(): void {
    this.telegraphGfx.clear();
  }

  public drawChargeLaneTelegraph(x: number, y: number, dir: 1 | -1, length: number, pulse: number): void {
    const startX = dir === 1 ? x : x - length;
    const alpha = 0.22 + 0.22 * Math.abs(Math.sin(pulse * 18));
    this.telegraphGfx
      .roundRect(startX, y - 28, length, 56, 12)
      .fill({ color: 0xef4444, alpha })
      .stroke({ color: 0xfef08a, width: 3, alpha: alpha + 0.3 });
    for (let i = 1; i <= 4; i++) {
      const cx = x + dir * ((length / 5) * i);
      this.telegraphGfx
        .moveTo(cx - dir * 14, y - 14)
        .lineTo(cx + dir * 10, y)
        .lineTo(cx - dir * 14, y + 14)
        .stroke({ color: 0xfef08a, width: 4, alpha: 0.85 });
    }
  }

  public drawGroundRingTelegraph(x: number, y: number, radius: number, progress: number): void {
    this.telegraphGfx
      .ellipse(x, y, radius, radius * 0.42)
      .fill({ color: 0xef4444, alpha: 0.16 + progress * 0.24 })
      .stroke({ color: 0xfde047, width: 3.5, alpha: 0.85 });
    this.telegraphGfx
      .ellipse(x, y, radius * progress, radius * 0.42 * progress)
      .fill({ color: 0xf97316, alpha: 0.28 });
  }

  public triggerScreenFlash(color = 0xffffff, alpha = 0.72): void {
    this.flashColor = color;
    this.flashAlpha = alpha;
  }

  /**
   * Spawns a vivid cel-shaded anime silhouette afterimage ghost for dashes, dodges & specials!
   */
  public spawnAfterimage(x: number, y: number, z: number, facing: 1 | -1, color: number, scale = 1.15): void {
    const g = new Graphics();
    g.circle(0, -76 * scale, 24 * scale).fill({ color, alpha: 0.48 }).stroke({ color: 0x26182f, width: 2, alpha: 0.35 });
    g.roundRect(-16 * scale, -54 * scale, 32 * scale, 36 * scale, 10 * scale).fill({ color, alpha: 0.44 });
    g.roundRect(-14 * scale, -22 * scale, 11 * scale, 20 * scale, 4 * scale).fill({ color, alpha: 0.38 });
    g.roundRect(4 * scale, -22 * scale, 11 * scale, 20 * scale, 4 * scale).fill({ color, alpha: 0.38 });
    g.roundRect(-52 * facing * scale, -72 * scale, 38 * scale, 4.5, 2).fill({ color, alpha: 0.72 });
    g.roundRect(-58 * facing * scale, -44 * scale, 46 * scale, 5.5, 2.5).fill({ color: 0xfef08a, alpha: 0.78 });
    g.position.set(x, y - z);
    this.worldVfxLayer.addChild(g);
    this.ghosts.push({ gfx: g, life: 0.24, maxLife: 0.24 });
  }

  /**
   * Spawns razor-sharp cel-shaded anime cross-slash lines with bold rim contrast!
   */
  public spawnSlashLine(x: number, y: number, z: number, color: number, angleRad?: number, length = 115): void {
    const g = new Graphics();
    const ang = angleRad ?? (Math.random() - 0.5) * 1.4 - 0.35;
    const half = length * 0.5;
    g.moveTo(-half - 4, 0)
      .quadraticCurveTo(0, -13, half + 4, 0)
      .quadraticCurveTo(0, 13, -half - 4, 0)
      .closePath()
      .fill({ color: 0x26182f, alpha: 0.48 });
    g.moveTo(-half, 0)
      .quadraticCurveTo(0, -10, half, 0)
      .quadraticCurveTo(0, 10, -half, 0)
      .closePath()
      .fill({ color, alpha: 0.94 });
    g.moveTo(-half * 0.85, 0)
      .quadraticCurveTo(0, -4, half * 0.85, 0)
      .quadraticCurveTo(0, 4, -half * 0.85, 0)
      .closePath()
      .fill({ color: 0xffffff, alpha: 0.98 });
    g.position.set(x, y - z);
    g.rotation = ang;
    this.worldVfxLayer.addChild(g);
    this.slashStreaks.push({ gfx: g, life: 0.24, maxLife: 0.24 });
  }

  public spawnHitSparks(x: number, y: number, z: number, color: number, heavy = false): void {
    const count = heavy ? 18 : 10;
    const star = new Graphics();
    star
      .star(0, 0, heavy ? 8 : 6, heavy ? 36 : 22, heavy ? 12 : 8)
      .fill(0xfef9c3)
      .stroke({ color, width: 4.5 });
    this.worldVfxLayer.addChild(star);
    this.particles.push({
      gfx: star,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.17,
      maxLife: 0.17,
      rotSpeed: 9,
      gravity: 0,
      fadeOut: true,
    });

    if (heavy) {
      this.spawnSlashLine(x, y, z, color, -0.55, 138);
      this.spawnSlashLine(x, y, z, 0xfef08a, 0.55, 102);
    }

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (heavy ? 270 : 180) + Math.random() * 230;
      const g = new Graphics();
      const size = (heavy ? 7 : 5) + Math.random() * 4.5;
      if (i % 3 === 0) {
        g.star(0, 0, 4, size * 1.45, size * 0.45).fill(0xfef08a).stroke({ color: 0x26182f, width: 1.5 });
      } else {
        g.roundRect(-size * 1.4, -size * 0.4, size * 2.8, size * 0.8, 2).fill(color).stroke({ color: 0x26182f, width: 1.4 });
      }
      this.worldVfxLayer.addChild(g);
      this.particles.push({
        gfx: g,
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.35,
        vz: 100 + Math.random() * 210,
        life: 0.24 + Math.random() * 0.25,
        maxLife: 0.49,
        rotSpeed: (Math.random() - 0.5) * 18,
        gravity: 700,
        fadeOut: true,
      });
    }
  }

  public spawnDustPuff(x: number, y: number, count = 5): void {
    for (let i = 0; i < count; i++) {
      const g = new Graphics();
      const r = 6 + Math.random() * 8;
      g.circle(0, 0, r).fill({ color: 0xfef3c7, alpha: 0.65 });
      this.worldVfxLayer.addChild(g);
      this.particles.push({
        gfx: g,
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 10,
        z: 4,
        vx: (Math.random() - 0.5) * 110,
        vy: (Math.random() - 0.5) * 22,
        vz: 38 + Math.random() * 75,
        life: 0.3 + Math.random() * 0.18,
        maxLife: 0.48,
        rotSpeed: 0,
        gravity: 40,
        fadeOut: true,
      });
    }
  }

  public spawnElementBurst(x: number, y: number, z: number, color: number, count = 24): void {
    this.spawnRing(x, y, color, 175, 0.38, true);
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 140 + Math.random() * 280;
      const g = new Graphics();
      g.circle(0, 0, 5.5 + Math.random() * 6).fill(i % 2 === 0 ? color : 0xffffff);
      g.blendMode = 'add';
      this.worldVfxLayer.addChild(g);
      this.particles.push({
        gfx: g,
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.4,
        vz: 95 + Math.random() * 240,
        life: 0.38 + Math.random() * 0.28,
        maxLife: 0.66,
        rotSpeed: 6,
        gravity: 440,
        fadeOut: true,
      });
    }
  }

  public spawnRing(x: number, y: number, color: number, maxRadius = 140, duration = 0.38, flatY = true): void {
    const gfx = new Graphics();
    this.groundOverlayLayer.addChild(gfx);
    this.rings.push({
      gfx,
      x,
      y,
      color,
      maxRadius,
      life: duration,
      maxLife: duration,
      flatY,
    });
  }

  public spawnDamagePopup(
    x: number,
    y: number,
    z: number,
    label: string,
    opts?: { color?: string; size?: number; strokeColor?: string },
  ): void {
    const txt = new Text({
      text: label,
      style: new TextStyle({
        fontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
        fontSize: opts?.size ?? 26,
        fontWeight: '900',
        fill: opts?.color ?? '#ffffff',
        stroke: { color: opts?.strokeColor ?? '#24172d', width: 5.5 },
        dropShadow: {
          color: '#120b1b',
          alpha: 0.65,
          distance: 3,
          angle: Math.PI / 2,
          blur: 1,
        },
      }),
    });
    txt.anchor.set(0.5);
    txt.position.set(x + (Math.random() - 0.5) * 22, y - z - 80);
    this.worldVfxLayer.addChild(txt);
    this.popups.push({
      text: txt,
      x: txt.x,
      y: txt.y,
      vy: -86,
      life: 0.8,
      maxLife: 0.8,
      scalePop: 1.42,
    });
  }

  public update(dt: number, screenW: number, screenH: number): void {
    // Update Afterimage Ghosts
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const gh = this.ghosts[i];
      gh.life -= dt;
      if (gh.life <= 0) {
        gh.gfx.destroy();
        this.ghosts.splice(i, 1);
        continue;
      }
      gh.gfx.alpha = (gh.life / gh.maxLife) * 0.72;
    }

    // Update Cross-Slash Streaks
    for (let i = this.slashStreaks.length - 1; i >= 0; i--) {
      const s = this.slashStreaks[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.gfx.destroy();
        this.slashStreaks.splice(i, 1);
        continue;
      }
      const ratio = s.life / s.maxLife;
      s.gfx.alpha = ratio;
      s.gfx.scale.set(1 + (1 - ratio) * 0.45, Math.max(0.15, ratio));
    }

    // Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.gfx.destroy();
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= p.gravity * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.gfx.position.set(p.x, p.y - p.z);
      p.gfx.rotation += p.rotSpeed * dt;
      const ratio = p.life / p.maxLife;
      if (p.fadeOut) {
        p.gfx.alpha = Math.min(1, ratio * 1.4);
        p.gfx.scale.set(0.45 + ratio * 0.65);
      }
    }

    // Update Shockwave Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        r.gfx.destroy();
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const curR = 16 + r.maxRadius * (1 - Math.pow(1 - prog, 2.2));
      const alpha = (1 - prog) * 0.88;
      r.gfx.clear();
      if (r.flatY) {
        r.gfx.ellipse(r.x, r.y, curR, curR * 0.4).stroke({ color: r.color, width: 9 * (1 - prog) + 2, alpha });
      } else {
        r.gfx.circle(r.x, r.y, curR).stroke({ color: r.color, width: 9 * (1 - prog) + 2, alpha });
      }
    }

    // Update Floating Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const f = this.popups[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.text.destroy();
        this.popups.splice(i, 1);
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.92;
      f.text.position.set(f.x, f.y);
      const prog = 1 - f.life / f.maxLife;
      const scale =
        prog < 0.16
          ? 0.68 + (prog / 0.16) * (f.scalePop - 0.68)
          : Math.max(0.92, f.scalePop - (prog - 0.16) * 0.48);
      f.text.scale.set(scale);
      f.text.alpha = prog > 0.65 ? (1 - prog) / 0.35 : 1;
    }

    // Screen Flash
    if (this.flashAlpha > 0.005) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.5);
      this.screenFlashGfx.clear();
      this.screenFlashGfx.rect(0, 0, screenW, screenH).fill({ color: this.flashColor, alpha: this.flashAlpha });
      this.screenFlashGfx.alpha = 1;
    } else if (this.screenFlashGfx.alpha > 0) {
      this.screenFlashGfx.clear();
      this.screenFlashGfx.alpha = 0;
    }
  }
}
