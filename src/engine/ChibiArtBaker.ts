import { Texture } from 'pixi.js';
import type { EnemyKind, ExpressionKind, HeroId } from '../types/game';
import { HEROES } from '../data/characters';

/**
 * 3x Supersampled Painterly Cel-Shaded Art Baker
 * Renders high-detail anime chibi body parts onto HiDPI offscreen canvases using
 * smooth cubic Beziers, multi-stop gradients, clipped cel-shading, glossy anime
 * hair angel-rings, specular metal highlights, and crisp tapered ink outlines.
 */

const SCALE = 3; // 3x supersampling for razor-sharp HiDPI Retina quality
const INK = '#26182f';

export interface BakedPart {
  texture: Texture;
  width: number;
  height: number;
  anchorX: number; // 0..1
  anchorY: number; // 0..1
}

export interface BakedCharacterSheet {
  backAcc: BakedPart;
  backHair: BakedPart;
  torso: BakedPart;
  pelvis: BakedPart;
  legBack: BakedPart;
  legFront: BakedPart;
  armBack: BakedPart;
  armFront: BakedPart;
  weapon: BakedPart;
  offhandWeapon?: BakedPart;
  headBase: BakedPart;
  hairFront: BakedPart;
  headgear?: BakedPart;
  faces: Record<ExpressionKind | 'blink', BakedPart>;
}

const cache = new Map<string, BakedCharacterSheet>();

function bakeCanvas(
  logicalW: number,
  logicalH: number,
  anchorX: number,
  anchorY: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): BakedPart {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(logicalW * SCALE);
  canvas.height = Math.ceil(logicalH * SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  ctx.translate(logicalW * anchorX, logicalH * anchorY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  const texture = Texture.from(canvas);
  return { texture, width: logicalW, height: logicalH, anchorX, anchorY };
}

function drawOutlinedPath(
  ctx: CanvasRenderingContext2D,
  fill: string | CanvasGradient,
  lineWidth = 2.6,
  stroke = INK,
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function makeLinear(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: [number, string][],
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  return g;
}

function makeRadial(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
  stops: [number, string][],
): CanvasGradient {
  const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  return g;
}

// ============================================================================
// EXPRESSIVE PAINTERLY ANIME FACES (6 states + blink)
// ============================================================================
function bakeFaces(opts: {
  irisTop: string;
  irisBot: string;
  isBear?: boolean;
  isGirl?: boolean;
  isMonster?: boolean;
}): Record<ExpressionKind | 'blink', BakedPart> {
  const expressions: (ExpressionKind | 'blink')[] = [
    'normal',
    'blink',
    'fierce',
    'happy',
    'hurt',
    'dizzy',
    'charge',
  ];
  const out = {} as Record<ExpressionKind | 'blink', BakedPart>;
  const sep = opts.isBear ? 11.5 : 10.5;
  const ey = opts.isBear ? -4 : 1.5;
  const mouthY = opts.isBear ? 12.5 : 11.5;
  const inkCol = opts.isBear ? '#ffffff' : INK;

  for (const expr of expressions) {
    out[expr] = bakeCanvas(76, 60, 0.5, 0.5, (ctx) => {
      if (expr === 'dizzy') {
        for (const dir of [-1, 1]) {
          const cx = dir * sep;
          ctx.strokeStyle = inkCol;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let a = 0; a < Math.PI * 4.5; a += 0.25) {
            const r = a * 0.48;
            const px = cx + Math.cos(a) * r;
            const py = ey + Math.sin(a) * r;
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        // Wavy dizzy mouth
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, mouthY);
        ctx.quadraticCurveTo(-3, mouthY - 3, 0, mouthY);
        ctx.quadraticCurveTo(3, mouthY + 3, 6, mouthY);
        ctx.stroke();
        return;
      }

      if (expr === 'hurt') {
        // Comical squeezed > < eyes + gleaming tear + anime sweat drop!
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-sep - 5, ey - 4);
        ctx.lineTo(-sep + 4, ey);
        ctx.lineTo(-sep - 5, ey + 4);
        ctx.moveTo(sep + 5, ey - 4);
        ctx.lineTo(sep - 4, ey);
        ctx.lineTo(sep + 5, ey + 4);
        ctx.stroke();

        // Sparkling tear droplets
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(-sep - 4, ey + 5, 3, 2, 0.3, 0, Math.PI * 2);
        ctx.ellipse(sep + 4, ey + 5, 3, 2, -0.3, 0, Math.PI * 2);
        ctx.fill();

        // Open comical crying mouth
        ctx.beginPath();
        ctx.ellipse(0, mouthY + 1, 5.5, 5.5, 0, 0, Math.PI * 2);
        drawOutlinedPath(ctx, makeLinear(ctx, 0, mouthY - 4, 0, mouthY + 7, [[0, '#9f1239'], [1, '#fb7185']]), 2);

        // Anime sweat drop on temple
        ctx.beginPath();
        ctx.moveTo(22, -13);
        ctx.quadraticCurveTo(26, -6, 22, -3);
        ctx.quadraticCurveTo(18, -6, 22, -13);
        drawOutlinedPath(ctx, makeLinear(ctx, 20, -13, 24, -3, [[0, '#e0f2fe'], [1, '#0284c7']]), 1.5);
        return;
      }

      if (expr === 'happy') {
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 2.8;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(dir * sep, ey + 2.5, 5.5, Math.PI + 0.25, -0.25);
          ctx.stroke();
        }
        // Cheerful open D smile
        ctx.beginPath();
        ctx.moveTo(-6, mouthY - 2);
        ctx.lineTo(6, mouthY - 2);
        ctx.quadraticCurveTo(6, mouthY + 6.5, 0, mouthY + 6.5);
        ctx.quadraticCurveTo(-6, mouthY + 6.5, -6, mouthY - 2);
        drawOutlinedPath(ctx, makeLinear(ctx, 0, mouthY - 2, 0, mouthY + 7, [[0, '#be123c'], [0.65, '#fb7185'], [1, '#fda4af']]), 2);
        return;
      }

      if (expr === 'blink') {
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 2.6;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(dir * sep, ey + 2, 5.2, Math.PI + 0.3, -0.3);
          ctx.stroke();
        }
      } else {
        // High-craft layered Japanese Anime Eyes!
        for (const dir of [-1, 1]) {
          const cx = dir * sep;
          const ew = opts.isGirl ? 6.4 : 6.0;
          const eh = opts.isGirl ? 7.2 : 6.6;

          // 1. Sclera with soft upper eyelid shadow
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(cx, ey + 1, ew, eh, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.clip();

          // Soft lavender top shadow on sclera
          ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
          ctx.fillRect(cx - ew, ey - eh, ew * 2, eh * 0.65);

          // 2. Vertical gradient anime iris!
          const irisGrad = makeLinear(ctx, cx, ey - eh + 2, cx, ey + eh, [
            [0, expr === 'charge' ? '#fef08a' : opts.irisTop],
            [0.58, expr === 'charge' ? '#f59e0b' : opts.irisBot],
            [1, '#fef9c3'],
          ]);
          ctx.beginPath();
          ctx.ellipse(cx + 0.5, ey + 1.5, ew * 0.78, eh * 0.84, 0, 0, Math.PI * 2);
          ctx.fillStyle = irisGrad;
          ctx.fill();

          // 3. Deep anime pupil + top shadow crescent
          ctx.beginPath();
          ctx.ellipse(cx + 0.5, ey + 1.0, ew * 0.44, eh * 0.46, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#1f1229';
          ctx.fill();

          // 4. Luminous lower iris bounce crescent
          ctx.beginPath();
          ctx.arc(cx + 0.5, ey + 3.4, ew * 0.52, 0.2, Math.PI - 0.2);
          ctx.strokeStyle = 'rgba(255, 253, 224, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // 5. Dual glossy catchlights + tiny star glint
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(cx - 1.9, ey - 1.5, 2.2, 1.9, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx + 2.3, ey + 3.6, 1.15, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();

          // 6. Sculpted thick tapered upper eyelash arch with cute outer wing!
          ctx.beginPath();
          ctx.moveTo(cx - ew - (dir === -1 ? 1.8 : 0.4), ey - 0.8);
          ctx.quadraticCurveTo(cx, ey - eh - 2.2, cx + ew + (dir === 1 ? 1.8 : 0.4), ey - 0.8);
          ctx.strokeStyle = opts.isBear ? '#140c1c' : INK;
          ctx.lineWidth = opts.isGirl ? 3.4 : 3.0;
          ctx.stroke();

          // Delicate lower lash accent
          ctx.beginPath();
          ctx.arc(cx, ey + 1.5, ew * 0.72, 0.45, Math.PI - 0.45);
          ctx.strokeStyle = 'rgba(38, 24, 47, 0.42)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // Eyebrows & Mouth
      if (expr === 'fierce' || expr === 'charge') {
        ctx.strokeStyle = opts.isBear ? '#fde047' : INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-sep - 6, ey - 9.5);
        ctx.lineTo(-sep + 5, ey - 5.5);
        ctx.moveTo(sep + 6, ey - 9.5);
        ctx.lineTo(sep - 5, ey - 5.5);
        ctx.stroke();

        // Energetic anime battle grin with teeth & pink tongue!
        ctx.beginPath();
        ctx.moveTo(-6.5, mouthY - 2);
        ctx.quadraticCurveTo(0, mouthY - 3, 6.5, mouthY - 2);
        ctx.quadraticCurveTo(6, mouthY + 6.5, 0, mouthY + 6.5);
        ctx.quadraticCurveTo(-6, mouthY + 6.5, -6.5, mouthY - 2);
        ctx.closePath();
        ctx.save();
        ctx.fillStyle = '#9f1239';
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-7, mouthY - 3, 14, 3.2);
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(0, mouthY + 5.5, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.lineWidth = 1.9;
        ctx.strokeStyle = INK;
        ctx.stroke();
      } else {
        // Expressive soft eyebrows
        ctx.strokeStyle = opts.isBear ? '#fde047' : 'rgba(38, 24, 47, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-sep, ey - 6.5, 4.5, Math.PI + 0.4, -0.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sep, ey - 6.5, 4.5, Math.PI + 0.4, -0.4);
        ctx.stroke();

        // Cute tiny nose shadow dot + confident anime smile
        if (!opts.isBear) {
          ctx.fillStyle = 'rgba(180, 100, 80, 0.45)';
          ctx.beginPath();
          ctx.arc(0.5, ey + 6.5, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(-4.8, mouthY - 1);
        ctx.quadraticCurveTo(0, mouthY + 4.2, 5.2, mouthY - 1.5);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
    });
  }
  return out;
}

// ============================================================================
// SCULPTED CHIBI HEAD BASE (Cute Tapered Anime Jawline + Blush + Ears!)
// ============================================================================
function bakeChibiHeadBase(skinTop: string, skinBot: string, blushAlpha = 0.5): BakedPart {
  return bakeCanvas(80, 74, 0.5, 0.54, (ctx) => {
    // Ears with inner ear contour
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(dir * 27, 4, 6.2, 7.2, dir * -0.15, 0, Math.PI * 2);
      drawOutlinedPath(ctx, skinBot, 2.4);
      ctx.beginPath();
      ctx.arc(dir * 26.5, 4.5, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(217, 119, 87, 0.35)';
      ctx.fill();
    }

    // Sculpted adorable chibi face (plump cheeks + soft tapered chin — NOT a plain circle!)
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.bezierCurveTo(19, -27, 29, -15, 28, 2);
    ctx.bezierCurveTo(27.5, 17, 15, 24.5, 0, 25);
    ctx.bezierCurveTo(-15, 24.5, -27.5, 17, -28, 2);
    ctx.bezierCurveTo(-29, -15, -19, -27, 0, -27);
    ctx.closePath();

    const grad = makeRadial(ctx, -6, -8, 4, 0, 2, 32, [
      [0, skinTop],
      [0.72, skinBot],
      [1, '#f3b794'],
    ]);
    drawOutlinedPath(ctx, grad, 2.7);

    // Translucent rosy anime cheek blush gradients + cute gloss highlight dot!
    for (const dir of [-1, 1]) {
      const bx = dir * 14.5;
      const by = 9.5;
      const bGrad = makeRadial(ctx, bx, by, 1, bx, by, 7.5, [
        [0, `rgba(251, 113, 133, ${blushAlpha})`],
        [1, 'rgba(251, 113, 133, 0)'],
      ]);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(bx, by, 7.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(bx - 2, by - 1, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// ============================================================================
// DETAILED CHIBI LEG WITH ARTICULATED SOCKS & SNEAKERS / ROLLERBLADES
// ============================================================================
function bakeChibiLeg(opts: {
  pantsTop: string;
  pantsBot: string;
  shoeMain: string;
  shoeAccent: string;
  isSkirtLeg?: boolean;
  rollerblade?: boolean;
  isBear?: boolean;
}): BakedPart {
  return bakeCanvas(42, 48, 0.45, 0.16, (ctx) => {
    const w = opts.isBear ? 16 : 12.5;
    const h = opts.isBear ? 18 : 16;

    // Upper leg / pants or bare leg + high sock
    roundRectPath(ctx, -w / 2, 0, w, h, 5);
    drawOutlinedPath(
      ctx,
      makeLinear(ctx, -w / 2, 0, w / 2, h, [
        [0, opts.pantsTop],
        [1, opts.pantsBot],
      ]),
      2.3,
    );

    if (opts.isSkirtLeg) {
      // Crisp white thigh-high sock cuff with navy stripe
      roundRectPath(ctx, -w / 2 - 0.5, 7, w + 1, 10, 3);
      drawOutlinedPath(ctx, '#ffffff', 2.0);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-w / 2 + 1, 9.5, w - 2, 2);
    } else if (!opts.isBear) {
      // Sporty white ankle sock cuff
      roundRectPath(ctx, -w / 2 - 0.4, 11.5, w + 0.8, 5.5, 2.5);
      drawOutlinedPath(ctx, '#ffffff', 1.8);
    }

    // Detailed Chunky Anime Sneaker / School Loafer!
    const sw = opts.isBear ? 23 : 19;
    const sh = opts.isBear ? 12 : 10.5;
    const sy = opts.isBear ? 15 : 14.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 1, sy);
    ctx.lineTo(w / 2 + 3, sy);
    ctx.quadraticCurveTo(sw - 4, sy, sw - 3, sy + sh - 3);
    ctx.lineTo(sw - 3, sy + sh);
    ctx.lineTo(-w / 2 - 1.5, sy + sh);
    ctx.closePath();
    drawOutlinedPath(
      ctx,
      makeLinear(ctx, 0, sy, 0, sy + sh, [
        [0, opts.shoeMain],
        [1, opts.shoeAccent],
      ]),
      2.4,
    );
    // Crisp white sneaker sole + toe cap shine
    roundRectPath(ctx, -w / 2 - 1.5, sy + sh - 3.2, sw - 1.5 + w / 2, 3.6, 1.8);
    drawOutlinedPath(ctx, '#ffffff', 1.7);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(7, sy + 3.2, 3.5, 1.8, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Emerald Rollerblade Wheels for Bailongma!
    if (opts.rollerblade) {
      for (const wx of [-2, 5, 11.5]) {
        ctx.beginPath();
        ctx.arc(wx, sy + sh + 3.2, 3.4, 0, Math.PI * 2);
        drawOutlinedPath(ctx, '#34d399', 1.6);
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.arc(wx, sy + sh + 3.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

// ============================================================================
// ARTICULATED CHIBI ARM WITH SLEEVE CUFF & CUTE HAND / GLOVE
// ============================================================================
function bakeChibiArm(opts: {
  sleeveTop: string;
  sleeveBot: string;
  cuffColor: string;
  handColor: string;
  wrappedTape?: boolean;
  isBear?: boolean;
}): BakedPart {
  return bakeCanvas(36, 44, 0.5, 0.2, (ctx) => {
    const w = opts.isBear ? 15 : 11.5;
    const h = opts.isBear ? 21 : 17.5;
    // Tapered sleeve with fold shading
    roundRectPath(ctx, -w / 2, -3, w, h, 5.5);
    drawOutlinedPath(
      ctx,
      makeLinear(ctx, -w / 2, 0, w / 2, h, [
        [0, opts.sleeveTop],
        [1, opts.sleeveBot],
      ]),
      2.3,
    );
    // Sleeve cuff band
    roundRectPath(ctx, -w / 2 - 0.8, h - 7, w + 1.6, 5, 2.5);
    drawOutlinedPath(ctx, opts.cuffColor, 1.8);

    // Cute rounded anime fist/hand (with Wukong sports wrist tape option!)
    ctx.beginPath();
    ctx.arc(0.5, h + 1.5, opts.isBear ? 7.5 : 5.8, 0, Math.PI * 2);
    drawOutlinedPath(ctx, opts.wrappedTape ? '#f8fafc' : opts.handColor, 2.2);
    if (opts.wrappedTape) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, h);
      ctx.lineTo(4, h + 3);
      ctx.stroke();
    }
  });
}

// ============================================================================
// HERO SHEETS (ALL 5 CAMPUS HEROES IN HIGH-CRAFT PAINTERLY DETAIL!)
// ============================================================================
function buildHeroSheet(id: HeroId): BakedCharacterSheet {
  const h = HEROES[id];
  const skinTop = '#fff0e0';
  const skinBot = h.palette.skin;

  const headBase = bakeChibiHeadBase(skinTop, skinBot, id === 'bajie' ? 0.62 : 0.48);

  const faces = bakeFaces({
    irisTop:
      id === 'wukong'
        ? '#b45309'
        : id === 'xiaolongnv'
        ? '#0369a1'
        : id === 'bajie'
        ? '#7c2d12'
        : id === 'wujing'
        ? '#0c4a6e'
        : '#047857',
    irisBot:
      id === 'wukong'
        ? '#fbbf24'
        : id === 'xiaolongnv'
        ? '#38bdf8'
        : id === 'bajie'
        ? '#d97706'
        : id === 'wujing'
        ? '#38bdf8'
        : '#34d399',
    isGirl: id === 'xiaolongnv',
  });

  // Back accessory (Fluttering ribbons / Backpack / Ponytail)
  const backAcc = bakeCanvas(110, 100, 0.72, 0.52, (ctx) => {
    if (id === 'wukong') {
      // Dynamic twin red-gold headband ribbons matching wukong.jpg!
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.bezierCurveTo(-24, -22, -46, -12, -58, 6);
      ctx.quadraticCurveTo(-40, 2, -26, 6);
      ctx.quadraticCurveTo(-14, -4, 0, -2);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -14, -56, 6, [[0, '#dc2626'], [1, '#f97316']]), 2.4);

      ctx.beginPath();
      ctx.moveTo(-2, -3);
      ctx.bezierCurveTo(-22, -2, -38, 12, -46, 26);
      ctx.quadraticCurveTo(-30, 18, -16, 16);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, 0, -45, 24, [[0, '#f59e0b'], [1, '#fef08a']]), 2.2);
    } else if (id === 'bajie') {
      // Plump golden-yellow overstuffed campus snack backpack!
      roundRectPath(ctx, -38, -22, 32, 38, 10);
      drawOutlinedPath(ctx, makeLinear(ctx, -38, -22, -6, 16, [[0, '#fbbf24'], [1, '#d97706']]), 2.6);
      roundRectPath(ctx, -34, -4, 24, 15, 5);
      drawOutlinedPath(ctx, '#fef3c7', 2.0);
      // Cute snack charm poking out!
      roundRectPath(ctx, -28, -28, 12, 9, 3);
      drawOutlinedPath(ctx, '#fb7185', 1.8);
    } else if (id === 'bailongma') {
      // Flowing layered silver-white ponytail with mint streaks!
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(-26, -34, -56, -18, -62, 16);
      ctx.quadraticCurveTo(-44, 6, -34, 24);
      ctx.quadraticCurveTo(-24, 4, -14, 14);
      ctx.quadraticCurveTo(-12, -4, 0, -3);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -24, -58, 22, [[0, '#ffffff'], [0.65, '#e2e8f0'], [1, '#cbd5e1']]), 2.5);
      // Mint hair streak
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.bezierCurveTo(-30, -20, -46, -8, -52, 10);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 4.5;
      ctx.stroke();
    } else if (id === 'xiaolongnv') {
      // Flowing gold sailor scarf tails
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-24, 18);
      ctx.lineTo(-14, 25);
      ctx.lineTo(-2, 10);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, 0, -22, 24, [[0, '#fde047'], [1, '#f59e0b']]), 2.1);
    }
  });

  // Back hair / Hood silhouette behind head
  const backHair = bakeCanvas(106, 98, 0.5, 0.56, (ctx) => {
    if (id === 'xiaolongnv') {
      // Lush teal twin buns with sculpted curved golden dragon horns!
      for (const dir of [-1, 1]) {
        const bx = dir * 28;
        const by = -22;
        ctx.beginPath();
        ctx.arc(bx, by, 14.5, 0, Math.PI * 2);
        drawOutlinedPath(ctx, makeRadial(ctx, bx - 3, by - 4, 2, bx, by, 16, [[0, '#2dd4bf'], [0.55, '#115e59'], [1, '#0f3d3a']]), 2.6);
        // Sculpted curved golden dragon horn clip!
        ctx.beginPath();
        ctx.moveTo(dir * 20, -30);
        ctx.quadraticCurveTo(dir * 34, -46, dir * 40, -44);
        ctx.quadraticCurveTo(dir * 34, -34, dir * 26, -24);
        ctx.closePath();
        drawOutlinedPath(ctx, makeLinear(ctx, dir * 20, -26, dir * 38, -44, [[0, '#d97706'], [0.5, '#fbbf24'], [1, '#fef9c3']]), 2.2);
      }
      // Soft side hair silhouette behind neck
      ctx.beginPath();
      ctx.ellipse(0, 8, 28, 22, 0, 0, Math.PI * 2);
      drawOutlinedPath(ctx, '#0f3d3a', 2.4);
    } else if (id === 'bajie') {
      // Adorable fluffy pink pig-ear hoodie hood!
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(dir * 23, -24);
        ctx.rotate(dir * 0.35);
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
        drawOutlinedPath(ctx, makeLinear(ctx, 0, -16, 0, 16, [[0, '#fbcfe8'], [1, '#f472b6']]), 2.6);
        ctx.beginPath();
        ctx.ellipse(0, 1, 6.5, 9.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#fda4af';
        ctx.fill();
        ctx.restore();
      }
      // Cozy plush hood wrapping around head
      ctx.beginPath();
      ctx.arc(0, -1, 32.5, 0, Math.PI * 2);
      drawOutlinedPath(ctx, makeRadial(ctx, -8, -10, 4, 0, 0, 34, [[0, '#fbcfe8'], [0.7, '#f472b6'], [1, '#db2777']]), 2.8);
    } else if (id === 'wukong') {
      // Spiky back hair volume framing nape
      ctx.beginPath();
      ctx.moveTo(-26, -6);
      ctx.lineTo(-37, 4);
      ctx.lineTo(-27, 11);
      ctx.lineTo(-32, 20);
      ctx.lineTo(0, 18);
      ctx.lineTo(32, 20);
      ctx.lineTo(27, 11);
      ctx.lineTo(37, 4);
      ctx.lineTo(26, -6);
      ctx.closePath();
      drawOutlinedPath(ctx, '#6b3216', 2.4);
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 2, 28, 25, 0, 0, Math.PI * 2);
      drawOutlinedPath(ctx, h.palette.hair, 2.4);
    }
  });

  // Sculpted Front Hair Bangs + Glossy Angel-Ring Specular + Headgear!
  const hairFront = bakeCanvas(106, 98, 0.5, 0.58, (ctx) => {
    if (id === 'wukong') {
      // Iconic energetic spiky chestnut-orange anime hair (matching wukong.jpg!)
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.quadraticCurveTo(-34, -18, -22, -28);
      ctx.lineTo(-28, -38);
      ctx.lineTo(-13, -33);
      ctx.lineTo(-8, -48);
      ctx.lineTo(2, -35);
      ctx.lineTo(13, -47);
      ctx.lineTo(17, -32);
      ctx.lineTo(32, -36);
      ctx.lineTo(25, -21);
      ctx.quadraticCurveTo(34, -12, 28, 0);
      // Tapered spiky forehead bangs cleanly above eyes
      ctx.lineTo(21, -11);
      ctx.lineTo(14, -4);
      ctx.lineTo(7, -13);
      ctx.lineTo(0, -3);
      ctx.lineTo(-8, -13);
      ctx.lineTo(-15, -4);
      ctx.lineTo(-22, -12);
      ctx.closePath();
      drawOutlinedPath(
        ctx,
        makeLinear(ctx, 0, -48, 0, 0, [
          [0, '#d97706'],
          [0.45, '#b45309'],
          [1, '#7c2d12'],
        ]),
        2.6,
      );
      // Glossy anime angel-ring hair highlights!
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.arc(0, -18, 17, -2.45, -1.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -18, 17, -1.4, -0.7);
      ctx.stroke();

      // Stylish Red-Gold Modern Jingu Headband with cloud-scroll golden crest!
      roundRectPath(ctx, -26.5, -23.5, 53, 8.5, 4);
      drawOutlinedPath(ctx, makeLinear(ctx, -26, -23, 26, -15, [[0, '#b91c1c'], [0.5, '#ef4444'], [1, '#b91c1c']]), 2.2);
      // Golden cloud emblem in center
      ctx.beginPath();
      ctx.moveTo(-11, -18.5);
      ctx.bezierCurveTo(-11, -24, -2, -24, 0, -19);
      ctx.bezierCurveTo(2, -24, 11, -24, 11, -18.5);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    } else if (id === 'xiaolongnv') {
      ctx.beginPath();
      ctx.moveTo(-28, 6);
      ctx.bezierCurveTo(-30, -24, -14, -32, 0, -32);
      ctx.bezierCurveTo(14, -32, 30, -24, 28, 6);
      ctx.lineTo(22, -7);
      ctx.lineTo(15, -2);
      ctx.lineTo(9, -12);
      ctx.lineTo(2, -3);
      ctx.lineTo(-4, -12);
      ctx.lineTo(-11, -2);
      ctx.lineTo(-19, -11);
      ctx.lineTo(-24, -2);
      ctx.closePath();
      drawOutlinedPath(
        ctx,
        makeLinear(ctx, 0, -32, 0, 4, [
          [0, '#14b8a6'],
          [0.5, '#115e59'],
          [1, '#0f3d3a'],
        ]),
        2.5,
      );
      ctx.strokeStyle = 'rgba(153, 246, 228, 0.78)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -16, 17, -2.4, -0.75);
      ctx.stroke();
    } else if (id === 'bajie') {
      // Soft dark-brown fluffy bangs peeking from adorable pig hoodie!
      ctx.beginPath();
      ctx.moveTo(-22, -10);
      ctx.quadraticCurveTo(0, -28, 22, -10);
      ctx.lineTo(14, -5);
      ctx.lineTo(6, -13);
      ctx.lineTo(-1, -4);
      ctx.lineTo(-9, -13);
      ctx.lineTo(-16, -5);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -26, 0, -4, [[0, '#78350f'], [1, '#451a03']]), 2.2);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -14, 12, -2.2, -0.9);
      ctx.stroke();
    } else if (id === 'wujing') {
      // Clean parted dark-navy anime hair + gleaming gold round glasses!
      ctx.beginPath();
      ctx.moveTo(-28, 2);
      ctx.bezierCurveTo(-30, -25, -14, -32, 0, -32);
      ctx.bezierCurveTo(14, -32, 30, -25, 28, 2);
      ctx.lineTo(20, -10);
      ctx.lineTo(10, -4);
      ctx.lineTo(2, -13);
      ctx.lineTo(-7, -4);
      ctx.lineTo(-17, -12);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -32, 0, 0, [[0, '#334155'], [0.6, '#1e293b'], [1, '#0f172a']]), 2.5);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(0, -17, 16, -2.35, -0.8);
      ctx.stroke();

      // Gleaming gold-rimmed round glasses with crisp diagonal glass glint!
      for (const dir of [-1, 1]) {
        const gx = dir * 10.5;
        ctx.beginPath();
        ctx.arc(gx, 2.5, 8.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.24)';
        ctx.fill();
        ctx.lineWidth = 2.3;
        ctx.strokeStyle = '#fbbf24';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx - 4, -1);
        ctx.lineTo(gx - 1, -4);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-2.2, 2.5);
      ctx.lineTo(2.2, 2.5);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (id === 'bailongma') {
      // Sleek silver-white spiky cool transfer-student bangs with mint streak!
      ctx.beginPath();
      ctx.moveTo(-28, 3);
      ctx.bezierCurveTo(-30, -26, -12, -33, 2, -33);
      ctx.bezierCurveTo(18, -32, 30, -24, 28, 1);
      ctx.lineTo(19, -11);
      ctx.lineTo(11, -3);
      ctx.lineTo(3, -13);
      ctx.lineTo(-5, -3);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-22, -4);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -33, 0, 2, [[0, '#ffffff'], [0.65, '#e2e8f0'], [1, '#cbd5e1']]), 2.5);
      // Cool mint-emerald streak!
      ctx.beginPath();
      ctx.moveTo(4, -29);
      ctx.quadraticCurveTo(15, -20, 14, -6);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 4.2;
      ctx.stroke();
    }
  });

  // High-Detail Campus Uniform Torso!
  const torso = bakeCanvas(68, 60, 0.5, 0.76, (ctx) => {
    const w = id === 'bajie' ? 42 : 34;
    const x0 = -w / 2;

    if (id === 'wukong') {
      // Red-white sporty varsity jacket over gray hoodie + sleek neck headphones!
      roundRectPath(ctx, x0, -38, w, 36, 11);
      drawOutlinedPath(ctx, makeLinear(ctx, x0, -38, x0 + w, -2, [[0, '#ef4444'], [0.7, '#dc2626'], [1, '#991b1b']]), 2.7);
      // Inner gray hoodie & zipper detail
      roundRectPath(ctx, -9, -37, 18, 34, 4);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -37, 0, -3, [[0, '#f8fafc'], [1, '#cbd5e1']]), 2.0);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.lineTo(0, -4);
      ctx.stroke();
      // Striped varsity hem & gold pocket badge
      roundRectPath(ctx, x0 + 1, -7, w - 2, 5.5, 2.5);
      drawOutlinedPath(ctx, '#fff7ed', 1.8);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(12, -23, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Sleek dark-gold headphones resting around neck!
      ctx.beginPath();
      ctx.arc(0, -36, 14, 0.15, Math.PI - 0.15);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(dir * 12, -33, 5.5, 7, dir * -0.25, 0, Math.PI * 2);
        drawOutlinedPath(ctx, makeLinear(ctx, dir * 8, -39, dir * 16, -27, [[0, '#475569'], [1, '#0f172a']]), 2.0);
        ctx.beginPath();
        ctx.ellipse(dir * 12, -33, 2.8, 4, dir * -0.25, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
      }
    } else if (id === 'xiaolongnv') {
      // Crisp white sailor blouse + deep navy V-collar with twin white stripes + golden music-note ribbon!
      roundRectPath(ctx, x0, -38, w, 24, 9);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -38, 0, -14, [[0, '#ffffff'], [1, '#e2e8f0']]), 2.6);
      // Sailor collar
      ctx.beginPath();
      ctx.moveTo(-16, -38);
      ctx.lineTo(0, -21);
      ctx.lineTo(16, -38);
      ctx.closePath();
      drawOutlinedPath(ctx, '#1e3a8a', 2.3);
      ctx.beginPath();
      ctx.moveTo(-13, -36);
      ctx.lineTo(0, -24);
      ctx.lineTo(13, -36);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Golden music-note bow tie!
      ctx.beginPath();
      ctx.moveTo(-8, -22);
      ctx.lineTo(0, -24);
      ctx.lineTo(8, -22);
      ctx.lineTo(5, -16);
      ctx.lineTo(0, -20);
      ctx.lineTo(-5, -16);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -25, 0, -15, [[0, '#fef08a'], [1, '#f59e0b']]), 1.9);
      // Crisp pleated navy sailor skirt with individual pleats!
      ctx.beginPath();
      ctx.moveTo(-16, -17);
      ctx.lineTo(16, -17);
      ctx.lineTo(22, -1);
      ctx.lineTo(-22, -1);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -17, 0, -1, [[0, '#1e40af'], [1, '#172554']]), 2.6);
      for (const px of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(px * 0.8, -16);
        ctx.lineTo(px * 1.15, -2);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-20, -4.5);
      ctx.lineTo(20, -4.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else if (id === 'bajie') {
      // Cozy plush pink hoodie over school shirt & red tie!
      roundRectPath(ctx, x0, -39, w, 38, 14);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -39, 0, -1, [[0, '#fbcfe8'], [0.6, '#f472b6'], [1, '#db2777']]), 2.7);
      // Cute white shirt V + red tie peek
      ctx.beginPath();
      ctx.moveTo(-8, -38);
      ctx.lineTo(0, -26);
      ctx.lineTo(8, -38);
      ctx.closePath();
      drawOutlinedPath(ctx, '#ffffff', 1.8);
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.lineTo(0, -27);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      // Kangaroo hoodie pocket + soft drawstrings
      roundRectPath(ctx, -13, -18, 26, 13, 6);
      drawOutlinedPath(ctx, '#f9a8d4', 2.0);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, -34);
      ctx.lineTo(-6, -24);
      ctx.moveTo(6, -34);
      ctx.lineTo(6, -24);
      ctx.stroke();
    } else if (id === 'wujing') {
      // Sporty teal swim-club track jacket + white side stripes + colorful stopwatch-buoy beads!
      roundRectPath(ctx, x0, -38, w, 36, 10);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -38, 0, -2, [[0, '#0ea5e9'], [0.65, '#0284c7'], [1, '#075985']]), 2.7);
      roundRectPath(ctx, -6, -37, 12, 34, 3);
      drawOutlinedPath(ctx, '#f0f9ff', 1.8);
      // Colorful stopwatch & buoy beads necklace
      const beads = ['#fef08a', '#38bdf8', '#fb7185', '#4ade80', '#fb923c'];
      beads.forEach((col, i) => {
        const bx = -12 + i * 6;
        const by = -32 + Math.abs(i - 2) * 2.0;
        ctx.beginPath();
        ctx.arc(bx, by, 4.0, 0, Math.PI * 2);
        drawOutlinedPath(ctx, col, 1.7);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(bx - 1.2, by - 1.2, 1.2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (id === 'bailongma') {
      // Fresh emerald preppy knit vest + crisp white school shirt & tie!
      roundRectPath(ctx, x0, -38, w, 36, 10);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -38, 0, -2, [[0, '#34d399'], [0.65, '#10b981'], [1, '#047857']]), 2.7);
      ctx.beginPath();
      ctx.moveTo(-11, -38);
      ctx.lineTo(0, -21);
      ctx.lineTo(11, -38);
      ctx.closePath();
      drawOutlinedPath(ctx, '#ffffff', 2.0);
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.lineTo(0, -22);
      ctx.strokeStyle = '#065f46';
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-15, -7);
      ctx.lineTo(15, -7);
      ctx.stroke();
    }
  });

  const pelvis = bakeCanvas(40, 16, 0.5, 0.5, (ctx) => {
    if (id !== 'xiaolongnv') {
      roundRectPath(ctx, -14, -5, 28, 10, 4);
      drawOutlinedPath(ctx, id === 'bajie' ? '#334155' : '#1e293b', 2.2);
    }
  });

  const legFront = bakeChibiLeg({
    pantsTop: id === 'xiaolongnv' ? skinBot : id === 'bajie' ? '#475569' : '#334155',
    pantsBot: id === 'xiaolongnv' ? skinBot : '#1e293b',
    shoeMain: h.palette.primary,
    shoeAccent: id === 'xiaolongnv' ? '#172554' : h.palette.primary,
    isSkirtLeg: id === 'xiaolongnv',
    rollerblade: id === 'bailongma',
  });
  const legBack = legFront;

  const armFront = bakeChibiArm({
    sleeveTop: id === 'wukong' ? '#ffffff' : h.palette.primary,
    sleeveBot: id === 'wukong' ? '#e2e8f0' : h.palette.primary,
    cuffColor: id === 'wukong' ? '#ef4444' : '#ffffff',
    handColor: skinBot,
    wrappedTape: id === 'wukong',
  });
  const armBack = armFront;

  // High-Detail Specular Campus Weapons!
  const weapon = bakeCanvas(128, 56, 0.24, 0.5, (ctx) => {
    if (id === 'wukong') {
      // Gleaming Red-and-Gold Extendable Alloy Ruyi Baton (matching wukong.jpg!)
      roundRectPath(ctx, -20, -5, 92, 10, 5);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -5, 0, 5, [[0, '#ef4444'], [0.5, '#b91c1c'], [1, '#7f1d1d']]), 2.5);
      // Golden endcaps with specular highlight
      for (const gx of [-22, 54]) {
        roundRectPath(ctx, gx, -6.5, 20, 13, 3.5);
        drawOutlinedPath(ctx, makeLinear(ctx, gx, -6.5, gx, 6.5, [[0, '#fef9c3'], [0.45, '#fbbf24'], [1, '#b45309']]), 2.3);
      }
      // Center metallic shine streak
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(-16, -3.2, 84, 2.2);
    } else if (id === 'xiaolongnv') {
      // Sleek Luminous Golden Tuning-Fork Twin Blade (matching xiaolongnv.jpg!)
      roundRectPath(ctx, -10, -3.5, 18, 7, 3);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -4, 0, 4, [[0, '#fde047'], [1, '#b45309']]), 2.1);
      roundRectPath(ctx, 6, -10, 8, 20, 3);
      drawOutlinedPath(ctx, '#fbbf24', 2.2);
      // Twin vibrating golden tines!
      for (const ty of [-9.5, 4.5]) {
        roundRectPath(ctx, 12, ty, 44, 5, 2.5);
        drawOutlinedPath(ctx, makeLinear(ctx, 12, ty, 56, ty + 5, [[0, '#fef9c3'], [0.5, '#fbbf24'], [1, '#d97706']]), 2.2);
      }
    } else if (id === 'bajie') {
      // Giant Polished Stainless-Steel Cafeteria 9-Tooth Ladle!
      roundRectPath(ctx, -14, -4, 62, 8, 4);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -4, 0, 4, [[0, '#f8fafc'], [0.5, '#94a3b8'], [1, '#475569']]), 2.4);
      // Metallic rake-ladle bowl
      roundRectPath(ctx, 44, -18, 20, 36, 8);
      drawOutlinedPath(ctx, makeLinear(ctx, 44, -18, 64, 18, [[0, '#ffffff'], [0.5, '#cbd5e1'], [1, '#64748b']]), 2.6);
      // Gleaming steel prongs
      for (let py = -13; py <= 13; py += 6.5) {
        roundRectPath(ctx, 61, py - 2.3, 14, 4.6, 2.3);
        drawOutlinedPath(ctx, '#f8fafc', 2.0);
      }
    } else if (id === 'wujing') {
      // High-Tech Aqua Water-Jet Twin-Head Mop Staff!
      roundRectPath(ctx, -22, -4, 86, 8, 4);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -4, 0, 4, [[0, '#bae6fd'], [0.5, '#0284c7'], [1, '#0c4a6e']]), 2.4);
      // Pressurized water nozzle head + translucent mop splash tufts
      roundRectPath(ctx, 56, -15, 16, 30, 6);
      drawOutlinedPath(ctx, makeLinear(ctx, 56, -15, 72, 15, [[0, '#e0f2fe'], [1, '#38bdf8']]), 2.4);
      ctx.beginPath();
      ctx.arc(-22, 0, 7, 0, Math.PI * 2);
      drawOutlinedPath(ctx, '#38bdf8', 2.2);
    } else if (id === 'bailongma') {
      // Sculpted Emerald Bamboo Kendo Sword with golden tsuba & jade leaf charm!
      roundRectPath(ctx, -12, -3.5, 20, 7, 2.5);
      drawOutlinedPath(ctx, '#14532d', 2.1);
      roundRectPath(ctx, 7, -10, 6, 20, 2.5);
      drawOutlinedPath(ctx, '#fbbf24', 2.1);
      roundRectPath(ctx, 13, -4.2, 62, 8.4, 3.5);
      drawOutlinedPath(ctx, makeLinear(ctx, 13, -4, 13, 4, [[0, '#dcfce7'], [0.5, '#4ade80'], [1, '#15803d']]), 2.4);
      // Bamboo segment nodes
      for (const nx of [28, 46, 62]) {
        ctx.beginPath();
        ctx.moveTo(nx, -4.2);
        ctx.lineTo(nx, 4.2);
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }
  });

  const offhandWeapon = id === 'xiaolongnv' ? weapon : undefined;

  return {
    backAcc,
    backHair,
    torso,
    pelvis,
    legBack,
    legFront,
    armBack,
    armFront,
    weapon,
    offhandWeapon,
    headBase,
    hairFront,
    faces,
  };
}

// ============================================================================
// ENEMY & STAGE 1 BLACK BEAR BOSS HIGH-DETAIL SHEETS!
// ============================================================================
function buildEnemySheet(kind: EnemyKind): BakedCharacterSheet {
  const isBear = kind === 'blackbear';
  const isToad = kind === 'toad';
  const isBoar = kind === 'boar';

  const faces = bakeFaces({
    irisTop: isBear ? '#92400e' : isToad ? '#15803d' : '#991b1b',
    irisBot: isBear ? '#fbbf24' : isToad ? '#4ade80' : '#f97316',
    isBear,
    isMonster: true,
  });

  const backAcc = bakeCanvas(40, 40, 0.5, 0.5, (ctx) => {
    if (isBear) {
      // Fluffy round bear tail!
      ctx.beginPath();
      ctx.arc(-12, 6, 8.5, 0, Math.PI * 2);
      drawOutlinedPath(ctx, '#332f42', 2.4);
    }
  });

  const backHair = bakeCanvas(110, 100, 0.5, 0.58, (ctx) => {
    if (isBear) {
      // Fluffy rounded bear ears with cute pink inner ear!
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(dir * 23, -24, 11.5, 0, Math.PI * 2);
        drawOutlinedPath(ctx, makeRadial(ctx, dir * 21, -26, 2, dir * 23, -24, 12, [[0, '#524d66'], [1, '#252132']]), 2.8);
        ctx.beginPath();
        ctx.arc(dir * 23, -24, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#fda4af';
        ctx.fill();
      }
    } else if (kind === 'xiaozuanfeng') {
      // Pointy mischievous imp ears!
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 22, -4);
        ctx.lineTo(dir * 38, -13);
        ctx.lineTo(dir * 22, 8);
        ctx.closePath();
        drawOutlinedPath(ctx, '#fde68a', 2.4);
      }
    } else if (isBoar) {
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(dir * 20, -21, 9, 11, dir * 0.3, 0, Math.PI * 2);
        drawOutlinedPath(ctx, '#92400e', 2.4);
      }
    }
  });

  const headBase = bakeCanvas(92, 86, 0.5, 0.54, (ctx) => {
    if (isBear) {
      // Fluffy adorable Black Bear head with soft fur-tuft cheeks!
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.bezierCurveTo(22, -30, 33, -15, 31, 3);
      ctx.bezierCurveTo(30, 20, 17, 28, 0, 28);
      ctx.bezierCurveTo(-17, 28, -30, 20, -31, 3);
      ctx.bezierCurveTo(-33, -15, -22, -30, 0, -30);
      ctx.closePath();
      drawOutlinedPath(ctx, makeRadial(ctx, -6, -10, 4, 0, 2, 34, [[0, '#524e66'], [0.65, '#332f42'], [1, '#1f1c2b']]), 3.0);
      // Warm light-tan bear snout + shiny black nose
      ctx.beginPath();
      ctx.ellipse(0, 9.5, 16, 11.5, 0, 0, Math.PI * 2);
      drawOutlinedPath(ctx, makeRadial(ctx, 0, 6, 2, 0, 10, 16, [[0, '#fef3c7'], [1, '#e5b88a']]), 2.2);
      ctx.beginPath();
      ctx.ellipse(0, 4.5, 6.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#181222';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-2, 3.5, 2, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rosy bear cheeks!
      for (const dir of [-1, 1]) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
        ctx.beginPath();
        ctx.ellipse(dir * 18, 8, 6.2, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (isToad) {
      // Adorable plush green Frog Hoodie wrapping face!
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(dir * 14, -24, 10.5, 0, Math.PI * 2);
        drawOutlinedPath(ctx, makeRadial(ctx, dir * 12, -26, 2, dir * 14, -24, 11, [[0, '#4ade80'], [1, '#16a34a']]), 2.5);
        ctx.beginPath();
        ctx.arc(dir * 14, -24, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(dir * 14 + 1, -24, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = INK;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 27.5, 0, Math.PI * 2);
      drawOutlinedPath(ctx, makeRadial(ctx, -6, -8, 3, 0, 0, 29, [[0, '#4ade80'], [0.7, '#22c55e'], [1, '#15803d']]), 2.7);
      ctx.beginPath();
      ctx.ellipse(0, 3, 21, 19, 0, 0, Math.PI * 2);
      drawOutlinedPath(ctx, makeRadial(ctx, -4, -3, 2, 0, 3, 22, [[0, '#fff1e2'], [1, '#ffd5b8']]), 2.2);
    } else if (isBoar) {
      // Chunky cute punk Boar student with rosy cheeks & gleaming little tusks!
      ctx.beginPath();
      ctx.arc(0, 1, 27, 0, Math.PI * 2);
      drawOutlinedPath(ctx, makeRadial(ctx, -6, -8, 3, 0, 2, 29, [[0, '#f3c19d'], [1, '#c88459']]), 2.8);
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 13, 16);
        ctx.lineTo(dir * 18, 5);
        ctx.lineTo(dir * 7, 14);
        ctx.closePath();
        drawOutlinedPath(ctx, '#ffffff', 1.9);
      }
    } else {
      // 小钻风 imp patrol face
      ctx.beginPath();
      ctx.arc(0, 1, 24.5, 0, Math.PI * 2);
      drawOutlinedPath(ctx, makeRadial(ctx, -5, -7, 3, 0, 1, 26, [[0, '#fff0dc'], [1, '#f5c79e']]), 2.6);
    }
  });

  const hairFront = bakeCanvas(102, 92, 0.5, 0.62, (ctx) => {
    if (isBear) {
      // Hilariously tiny tilted navy security cap perched on big bear head (matching blackbear.jpg!)
      ctx.save();
      ctx.translate(4, -31);
      ctx.rotate(0.14);
      roundRectPath(ctx, -17, -13, 34, 15, 6);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -13, 0, 2, [[0, '#3b82f6'], [1, '#1e3a8a']]), 2.4);
      roundRectPath(ctx, -19, -1, 40, 6, 3);
      drawOutlinedPath(ctx, '#0f172a', 2.2);
      ctx.beginPath();
      ctx.arc(0, -6.5, 4.2, 0, Math.PI * 2);
      drawOutlinedPath(ctx, '#fde047', 1.6);
      ctx.restore();
    } else if (kind === 'xiaozuanfeng') {
      // Neat hall-monitor peaked cap with gold star!
      ctx.beginPath();
      ctx.arc(0, -10, 24, Math.PI, 0);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -34, 0, -10, [[0, '#3b82f6'], [1, '#1d4ed8']]), 2.5);
      roundRectPath(ctx, -26, -13, 56, 6.5, 3);
      drawOutlinedPath(ctx, '#1e3a8a', 2.2);
      ctx.beginPath();
      ctx.arc(0, -21, 4.5, 0, Math.PI * 2);
      drawOutlinedPath(ctx, '#fde047', 1.6);
    } else if (isBoar) {
      // Fiery orange punk delinquent mohawk!
      ctx.beginPath();
      ctx.moveTo(-16, -22);
      ctx.lineTo(-10, -40);
      ctx.lineTo(-1, -27);
      ctx.lineTo(8, -42);
      ctx.lineTo(16, -22);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -42, 0, -22, [[0, '#fb923c'], [1, '#ea580c']]), 2.4);
    }
  });

  const torso = bakeCanvas(78, 66, 0.5, 0.78, (ctx) => {
    if (isBear) {
      // Tight navy school security guard uniform with star badge, epaulets & silver whistle!
      roundRectPath(ctx, -26, -44, 52, 42, 16);
      drawOutlinedPath(ctx, makeLinear(ctx, -26, -44, 26, -2, [[0, '#2563eb'], [0.6, '#1e3a8a'], [1, '#172554']]), 3.0);
      // Collar & silver whistle lanyard
      ctx.beginPath();
      ctx.moveTo(-12, -44);
      ctx.lineTo(0, -30);
      ctx.lineTo(12, -44);
      ctx.closePath();
      drawOutlinedPath(ctx, '#f8fafc', 2.0);
      // Shoulder epaulets
      roundRectPath(ctx, -27, -43, 12, 6, 2.5);
      drawOutlinedPath(ctx, '#3b82f6', 1.8);
      roundRectPath(ctx, 15, -43, 12, 6, 2.5);
      drawOutlinedPath(ctx, '#3b82f6', 1.8);
      // Shiny silver security whistle on cord!
      ctx.beginPath();
      ctx.moveTo(-5, -40);
      ctx.lineTo(-1, -22);
      ctx.lineTo(5, -40);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      roundRectPath(ctx, -6, -24, 10, 6.5, 2.5);
      drawOutlinedPath(ctx, makeLinear(ctx, -6, -24, 4, -18, [[0, '#ffffff'], [1, '#94a3b8']]), 1.8);
      // Golden star badge
      ctx.beginPath();
      ctx.arc(14, -30, 6, 0, Math.PI * 2);
      drawOutlinedPath(ctx, '#fde047', 1.8);
      // Heavy security belt
      roundRectPath(ctx, -26, -11, 52, 8, 2);
      drawOutlinedPath(ctx, '#0f172a', 2.2);
      roundRectPath(ctx, -7, -12, 14, 10, 2.5);
      drawOutlinedPath(ctx, '#fbbf24', 2.0);
    } else if (kind === 'xiaozuanfeng') {
      roundRectPath(ctx, -16, -37, 32, 34, 10);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -37, 0, -3, [[0, '#60a5fa'], [1, '#2563eb']]), 2.6);
      roundRectPath(ctx, -6, -36, 12, 31, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      roundRectPath(ctx, 8, -29, 9, 10, 2);
      drawOutlinedPath(ctx, '#ef4444', 1.8); // Red hall-monitor armband!
    } else if (isToad) {
      roundRectPath(ctx, -20, -37, 40, 35, 14);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -37, 0, -2, [[0, '#4ade80'], [1, '#16a34a']]), 2.6);
      ctx.beginPath();
      ctx.ellipse(0, -19, 13, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#dcfce7';
      ctx.fill();
    } else if (isBoar) {
      roundRectPath(ctx, -21, -39, 42, 37, 12);
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -39, 0, -2, [[0, '#4b384c'], [1, '#271d29']]), 2.8);
      roundRectPath(ctx, -8, -37, 16, 33, 4);
      drawOutlinedPath(ctx, '#f97316', 1.8);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-12, -26, 2.8, 0, Math.PI * 2);
      ctx.arc(12, -26, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const pelvis = bakeCanvas(48, 16, 0.5, 0.5, (ctx) => {
    roundRectPath(ctx, isBear ? -20 : -14, -5, isBear ? 40 : 28, 10, 4);
    drawOutlinedPath(ctx, '#0f172a', 2.2);
  });

  const legFront = bakeChibiLeg({
    pantsTop: isBear ? '#1e293b' : '#334155',
    pantsBot: '#0f172a',
    shoeMain: isBear ? '#1e293b' : isBoar ? '#9a3412' : isToad ? '#15803d' : '#334155',
    shoeAccent: '#0f172a',
    isBear,
  });

  const armFront = bakeChibiArm({
    sleeveTop: isBear ? '#2563eb' : isBoar ? '#4b384c' : isToad ? '#4ade80' : '#60a5fa',
    sleeveBot: isBear ? '#1e3a8a' : isBoar ? '#271d29' : isToad ? '#16a34a' : '#2563eb',
    cuffColor: isBear ? '#fbbf24' : '#ffffff',
    handColor: isBear ? '#332f42' : isToad ? '#86efac' : '#ffdab9',
    isBear,
  });

  const weapon = bakeCanvas(140, 60, 0.2, 0.5, (ctx) => {
    if (isBear) {
      // Iconic Glossy Red-and-White Striped Campus Gate Barrier Pole!
      roundRectPath(ctx, -16, -7, 102, 14, 6);
      drawOutlinedPath(ctx, '#ffffff', 2.8);
      ctx.save();
      roundRectPath(ctx, -15, -6, 100, 12, 5);
      ctx.clip();
      for (let sx = -10; sx < 90; sx += 20) {
        ctx.beginPath();
        ctx.moveTo(sx, -8);
        ctx.lineTo(sx + 10, -8);
        ctx.lineTo(sx + 4, 8);
        ctx.lineTo(sx - 6, 8);
        ctx.closePath();
        ctx.fillStyle = '#ef4444';
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-16, -5.5, 102, 3.2);
      ctx.restore();
      roundRectPath(ctx, 78, -8.5, 10, 17, 3.5);
      drawOutlinedPath(ctx, '#fbbf24', 2.2);
    } else if (kind === 'xiaozuanfeng') {
      // Bright yellow-red patrol megaphone!
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(26, -13);
      ctx.lineTo(26, 13);
      ctx.lineTo(0, 5);
      ctx.closePath();
      drawOutlinedPath(ctx, makeLinear(ctx, 0, -13, 0, 13, [[0, '#fef08a'], [1, '#eab308']]), 2.4);
      roundRectPath(ctx, 21, -13, 6, 26, 2.5);
      drawOutlinedPath(ctx, '#ef4444', 2.2);
    } else if (isToad) {
      // Blue blackboard eraser + chalk
      roundRectPath(ctx, 0, -6, 20, 12, 3.5);
      drawOutlinedPath(ctx, '#38bdf8', 2.2);
      roundRectPath(ctx, 3, -3.5, 14, 5, 1.5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (isBoar) {
      // Detailed wooden high-school desk used as a battering ram!
      roundRectPath(ctx, 4, -24, 34, 20, 4);
      drawOutlinedPath(ctx, makeLinear(ctx, 4, -24, 38, -4, [[0, '#fbbf24'], [1, '#b45309']]), 2.6);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.lineTo(10, 14);
      ctx.moveTo(32, -4);
      ctx.lineTo(32, 14);
      ctx.stroke();
    }
  });

  return {
    backAcc,
    backHair,
    torso,
    pelvis,
    legBack: legFront,
    legFront,
    armBack: armFront,
    armFront,
    weapon,
    headBase,
    hairFront,
    faces,
  };
}

export function getCharacterSheet(opts: {
  isHero: boolean;
  heroId?: HeroId;
  enemyKind?: EnemyKind;
}): BakedCharacterSheet {
  const key = opts.isHero ? `hero:${opts.heroId}` : `enemy:${opts.enemyKind}`;
  let sheet = cache.get(key);
  if (!sheet) {
    sheet = opts.isHero && opts.heroId ? buildHeroSheet(opts.heroId) : buildEnemySheet(opts.enemyKind ?? 'xiaozuanfeng');
    cache.set(key, sheet);
  }
  return sheet;
}
