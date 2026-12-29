import type { RichStickerId } from '../core/sticker-packs.ts';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [238, 81, 67];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function hsl(h: number, s: number, l: number, a = 1) {
  const hue = ((h % 360) + 360) % 360;
  return `hsla(${hue.toFixed(1)}, ${(clamp(s, 0, 1) * 100).toFixed(1)}%, ${(clamp(l, 0, 1) * 100).toFixed(1)}%, ${a})`;
}

type Palette = {
  bright: string;
  light: string;
  mid: string;
  deep: string;
  rim: string;
  shadow: string;
  h: number;
  s: number;
  l: number;
};

function makePalette(color: string): Palette {
  const [r, g, b] = hexToRgb(color);
  const [h, s, l] = rgbToHsl(r, g, b);
  return {
    bright: hsl(h - 8, Math.min(1, s * 0.82), Math.max(l + 0.34, 0.88)),
    light: hsl(h - 4, Math.min(1, s * 1.02), Math.min(0.86, l + 0.16)),
    mid: hsl(h, s, l),
    deep: hsl(h + 12, Math.min(1, s * 1.12), Math.max(0.14, l - 0.22)),
    rim: hsl(h - 18, Math.min(1, s * 0.9), Math.min(0.92, l + 0.26), 0.72),
    shadow: hsl(h + 18, Math.min(0.55, s * 0.45), 0.12, 0.24),
    h,
    s,
    l,
  };
}

function softShadow(
  ctx: CanvasRenderingContext2D,
  color = 'rgba(20, 18, 32, 0.22)',
  blur = 7,
  y = 4,
) {
  const m = ctx.getTransform();
  const scale = Math.hypot(m.c, m.d);
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * scale;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = y * scale;
}

function clearShadow(ctx: CanvasRenderingContext2D) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

function sheen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  alpha = 0.78,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createRadialGradient(0, -ry * 0.2, 0, 0, 0, Math.max(rx, ry));
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(0.55, `rgba(255,255,255,${alpha * 0.42})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function draw3DHeart(ctx: CanvasRenderingContext2D, p: Palette) {
  const path = new Path2D(
    'M50 92C41 80 6 58 6 29C6 9 23 3 36 8C43 11 47 16 50 22C53 16 57 11 64 8C77 3 94 9 94 29C94 58 59 80 50 92Z',
  );
  ctx.save();
  softShadow(ctx, p.shadow, 8, 5);
  const body = ctx.createRadialGradient(34, 24, 5, 50, 48, 58);
  body.addColorStop(0, p.bright);
  body.addColorStop(0.28, p.light);
  body.addColorStop(0.68, p.mid);
  body.addColorStop(1, p.deep);
  ctx.fillStyle = body;
  ctx.fill(path);
  clearShadow(ctx);

  // Inner bounce rim along bottom-right curve
  ctx.save();
  ctx.clip(path);
  const rim = ctx.createRadialGradient(66, 78, 2, 56, 68, 42);
  rim.addColorStop(0, p.rim);
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, 100, 100);
  // Subtle right lobe depth
  const rightGlow = ctx.createRadialGradient(74, 26, 2, 72, 30, 26);
  rightGlow.addColorStop(0, 'rgba(255,255,255,0.48)');
  rightGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();

  // Primary & secondary glossy specular glints
  sheen(ctx, 28, 25, 13, 7.5, -0.55, 0.88);
  sheen(ctx, 22, 38, 4.5, 3, -0.35, 0.72);
  sheen(ctx, 73, 24, 7.5, 4.5, 0.52, 0.55);
  ctx.restore();
}

function draw3DStar(ctx: CanvasRenderingContext2D, p: Palette) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 45 : 22;
    pts.push([50 + Math.cos(a) * r, 52 + Math.sin(a) * r]);
  }
  ctx.save();
  softShadow(ctx, p.shadow, 8, 5);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = p.mid;
  ctx.stroke();
  ctx.fillStyle = p.mid;
  ctx.fill();
  clearShadow(ctx);

  // Faceted beveled planes meeting at center
  const cx = 50;
  const cy = 51;
  for (let i = 0; i < 10; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % 10];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    const isLit = i === 0 || i === 1 || i === 8 || i === 9;
    const isDeep = i === 4 || i === 5 || i === 6;
    const grad = ctx.createLinearGradient(cx, cy, (x1 + x2) / 2, (y1 + y2) / 2);
    if (isLit) {
      grad.addColorStop(0, p.bright);
      grad.addColorStop(1, i % 2 === 0 ? p.light : p.mid);
    } else if (isDeep) {
      grad.addColorStop(0, p.mid);
      grad.addColorStop(1, p.deep);
    } else {
      grad.addColorStop(0, i % 2 === 0 ? p.light : p.mid);
      grad.addColorStop(1, i % 2 === 0 ? p.mid : p.deep);
    }
    ctx.fillStyle = grad;
    ctx.fill();
  }
  sheen(ctx, 42, 34, 14, 7, -0.45, 0.72);
  ctx.restore();
}

function draw3DSmile(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  softShadow(ctx, p.shadow, 8, 5);
  const g = ctx.createRadialGradient(34, 28, 6, 50, 50, 48);
  g.addColorStop(0, p.bright);
  g.addColorStop(0.32, p.light);
  g.addColorStop(0.7, p.mid);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(50, 50, 44, 0, Math.PI * 2);
  ctx.fill();
  clearShadow(ctx);

  // Rosy inflated cheeks
  for (const x of [28, 72]) {
    const cg = ctx.createRadialGradient(x, 58, 1, x, 58, 11);
    cg.addColorStop(0, 'rgba(255, 115, 130, 0.42)');
    cg.addColorStop(1, 'rgba(255, 115, 130, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, 58, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy dark recessed eyes
  for (const x of [35, 65]) {
    ctx.fillStyle = '#251e28';
    ctx.beginPath();
    ctx.ellipse(x, 42, 5.2, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x - 1.6, 39.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Plush smiling mouth
  ctx.strokeStyle = '#251e28';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(50, 51, 20, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  sheen(ctx, 32, 22, 16, 7.5, -0.45, 0.76);
  sheen(ctx, 64, 78, 12, 5, -0.35, 0.28);
  ctx.restore();
}

function draw3DCloud(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  softShadow(ctx, 'rgba(30, 38, 62, 0.2)', 8, 5);
  const drawShape = () => {
    ctx.beginPath();
    ctx.arc(28, 60, 19, 0, Math.PI * 2);
    ctx.arc(46, 40, 23, 0, Math.PI * 2);
    ctx.arc(69, 48, 20, 0, Math.PI * 2);
    ctx.arc(73, 62, 17, 0, Math.PI * 2);
    ctx.roundRect(24, 52, 52, 27, 13);
  };
  const body = ctx.createLinearGradient(0, 16, 0, 82);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.45, p.bright);
  body.addColorStop(0.82, p.light);
  body.addColorStop(1, p.mid);
  drawShape();
  ctx.fillStyle = body;
  ctx.fill();
  clearShadow(ctx);

  // Soft puff highlights
  sheen(ctx, 43, 30, 14, 8, -0.2, 0.92);
  sheen(ctx, 67, 40, 10, 6, 0.25, 0.8);
  sheen(ctx, 25, 50, 9, 5.5, -0.35, 0.85);
  ctx.restore();
}

function draw3DFlower(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  softShadow(ctx, p.shadow, 8, 5);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const px = 50 + Math.cos(a) * 24;
    const py = 50 + Math.sin(a) * 24;
    const pg = ctx.createRadialGradient(px - 6, py - 6, 2, px, py, 24);
    pg.addColorStop(0, p.bright);
    pg.addColorStop(0.42, p.light);
    pg.addColorStop(0.8, p.mid);
    pg.addColorStop(1, p.deep);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fill();
  }
  clearShadow(ctx);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    sheen(ctx, 50 + Math.cos(a) * 24 - 5, 50 + Math.sin(a) * 24 - 6, 7, 4.2, a + 0.6, 0.62);
  }
  // Golden domed center
  const cg = ctx.createRadialGradient(44, 43, 2, 50, 50, 19);
  cg.addColorStop(0, '#fff7b2');
  cg.addColorStop(0.35, '#ffdc58');
  cg.addColorStop(0.82, '#f59f1f');
  cg.addColorStop(1, '#c86c0c');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(50, 50, 17, 0, Math.PI * 2);
  ctx.fill();
  sheen(ctx, 44, 43, 6.5, 4, -0.5, 0.85);
  ctx.restore();
}

function draw3DGem(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  softShadow(ctx, p.shadow, 8, 5);
  ctx.beginPath();
  ctx.moveTo(24, 16);
  ctx.lineTo(76, 16);
  ctx.lineTo(94, 39);
  ctx.lineTo(50, 91);
  ctx.lineTo(6, 39);
  ctx.closePath();
  ctx.fillStyle = p.mid;
  ctx.fill();
  clearShadow(ctx);

  const facets: [[number, number], [number, number], [number, number], string][] = [
    [[24, 16], [50, 16], [32, 39], p.bright],
    [[24, 16], [32, 39], [6, 39], p.light],
    [[50, 16], [76, 16], [68, 39], p.light],
    [[50, 16], [68, 39], [32, 39], p.bright],
    [[76, 16], [94, 39], [68, 39], p.mid],
    [[6, 39], [32, 39], [50, 91], p.mid],
    [[32, 39], [68, 39], [50, 91], p.light],
    [[68, 39], [94, 39], [50, 91], p.deep],
  ];
  for (const [a, b, c, fill] of facets) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(6, 39);
  ctx.lineTo(94, 39);
  ctx.moveTo(32, 39);
  ctx.lineTo(50, 91);
  ctx.lineTo(68, 39);
  ctx.stroke();
  sheen(ctx, 36, 26, 10, 4.5, -0.25, 0.85);
  ctx.restore();
}

function draw3DBolt(ctx: CanvasRenderingContext2D, p: Palette) {
  const path = new Path2D('M55 5H80L56 41H82L25 95L41 54H16Z');
  ctx.save();
  // Extruded side depth
  ctx.save();
  ctx.translate(4, 3);
  softShadow(ctx, p.shadow, 7, 4);
  ctx.fillStyle = p.deep;
  ctx.fill(path);
  ctx.restore();
  clearShadow(ctx);

  const g = ctx.createLinearGradient(20, 4, 80, 94);
  g.addColorStop(0, p.bright);
  g.addColorStop(0.32, p.light);
  g.addColorStop(0.68, p.mid);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke(path);
  sheen(ctx, 48, 22, 16, 6, -0.85, 0.8);
  ctx.restore();
}

function draw3DBalloon(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  // Gently curled string
  ctx.strokeStyle = 'rgba(70, 68, 86, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(50, 77);
  ctx.bezierCurveTo(42, 84, 58, 90, 49, 98);
  ctx.stroke();

  softShadow(ctx, p.shadow, 8, 5);
  // Balloon knot
  ctx.fillStyle = p.deep;
  ctx.beginPath();
  ctx.moveTo(45, 76);
  ctx.lineTo(55, 76);
  ctx.lineTo(53, 71);
  ctx.lineTo(47, 71);
  ctx.closePath();
  ctx.fill();

  // Teardrop body
  const body = new Path2D(
    'M50 5C72 5 83 22 83 41C83 59 66 71 50 74C34 71 17 59 17 41C17 22 28 5 50 5Z',
  );
  const g = ctx.createRadialGradient(35, 25, 4, 50, 40, 46);
  g.addColorStop(0, p.bright);
  g.addColorStop(0.28, p.light);
  g.addColorStop(0.7, p.mid);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.fill(body);
  clearShadow(ctx);

  ctx.save();
  ctx.clip(body);
  const bounce = ctx.createRadialGradient(67, 62, 1, 62, 58, 22);
  bounce.addColorStop(0, p.rim);
  bounce.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bounce;
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();

  sheen(ctx, 32, 26, 7.5, 13, 0.35, 0.88);
  sheen(ctx, 29, 43, 3.2, 3.8, 0.2, 0.72);
  ctx.restore();
}

function draw3DCrescent(ctx: CanvasRenderingContext2D, p: Palette) {
  const path = new Path2D('M62 7A43 43 0 1 0 92 67A34 34 0 0 1 62 7Z');
  ctx.save();
  softShadow(ctx, p.shadow, 8, 5);
  const g = ctx.createRadialGradient(26, 30, 5, 48, 56, 56);
  g.addColorStop(0, p.bright);
  g.addColorStop(0.35, p.light);
  g.addColorStop(0.72, p.mid);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.fill(path);
  clearShadow(ctx);
  sheen(ctx, 25, 34, 8.5, 13, 0.55, 0.72);
  sheen(ctx, 42, 74, 10, 4.5, 0.15, 0.34);
  ctx.restore();
}

function draw3DOrb(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  softShadow(ctx, p.shadow, 9, 5);
  const g = ctx.createRadialGradient(34, 28, 4, 50, 50, 46);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.24, p.bright);
  g.addColorStop(0.58, p.mid);
  g.addColorStop(0.88, p.deep);
  g.addColorStop(1, p.rim);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(50, 49, 42, 0, Math.PI * 2);
  ctx.fill();
  clearShadow(ctx);

  // Caustic bottom reflection
  const caustic = ctx.createRadialGradient(54, 77, 2, 52, 72, 26);
  caustic.addColorStop(0, p.rim);
  caustic.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.arc(50, 49, 41, 0, Math.PI * 2);
  ctx.fill();

  sheen(ctx, 32, 26, 13, 8, -0.58, 0.92);
  sheen(ctx, 26, 40, 4.5, 3.2, -0.4, 0.75);
  ctx.restore();
}

function draw3DMusic(ctx: CanvasRenderingContext2D, p: Palette) {
  const path = new Path2D('M38 19L83 10V66A14 12 0 1 1 69 57V30L46 35V76A14 12 0 1 1 32 67V21Z');
  ctx.save();
  ctx.save();
  ctx.translate(3.5, 3.5);
  softShadow(ctx, p.shadow, 7, 4);
  ctx.fillStyle = p.deep;
  ctx.fill(path);
  ctx.restore();
  clearShadow(ctx);

  const g = ctx.createLinearGradient(16, 10, 86, 90);
  g.addColorStop(0, p.bright);
  g.addColorStop(0.32, p.light);
  g.addColorStop(0.7, p.mid);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.fill(path);

  sheen(ctx, 29, 71, 6.5, 4, -0.35, 0.8);
  sheen(ctx, 68, 62, 6.5, 4, -0.35, 0.8);
  sheen(ctx, 56, 20, 12, 3.2, -0.2, 0.65);
  ctx.restore();
}

function draw3DSpark(ctx: CanvasRenderingContext2D, p: Palette) {
  const path = new Path2D('M50 5Q58 42 95 50Q58 58 50 95Q42 58 5 50Q42 42 50 5Z');
  ctx.save();
  softShadow(ctx, p.shadow, 8, 5);
  const g = ctx.createRadialGradient(40, 34, 4, 50, 50, 50);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.26, p.bright);
  g.addColorStop(0.62, p.mid);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.fill(path);
  clearShadow(ctx);

  // Inner facet cross
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(50, 12);
  ctx.lineTo(50, 88);
  ctx.moveTo(12, 50);
  ctx.lineTo(88, 50);
  ctx.stroke();

  // Orbiting mini sparkle
  ctx.fillStyle = p.bright;
  ctx.beginPath();
  const mini = new Path2D('M78 14Q80 21 87 23Q80 25 78 32Q76 25 69 23Q76 21 78 14Z');
  ctx.fill(mini);
  sheen(ctx, 42, 38, 10, 6, -0.65, 0.82);
  ctx.restore();
}

function drawPolaroid(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  ctx.translate(50, 50);
  ctx.rotate(0.06);
  ctx.translate(-50, -50);
  softShadow(ctx, 'rgba(20,18,32,0.24)', 8, 5);
  ctx.fillStyle = '#fdfbf7';
  roundRect(ctx, 13, 8, 74, 84, 3);
  ctx.fill();
  clearShadow(ctx);

  // Soft tinted landscape scene inside Polaroid window
  ctx.save();
  roundRect(ctx, 19, 14, 62, 56, 2);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 14, 0, 70);
  sky.addColorStop(0, p.light);
  sky.addColorStop(0.65, p.bright);
  sky.addColorStop(1, '#fff3dc');
  ctx.fillStyle = sky;
  ctx.fillRect(19, 14, 62, 56);
  ctx.fillStyle = '#fff9d6';
  ctx.beginPath();
  ctx.arc(62, 30, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.deep;
  ctx.beginPath();
  ctx.moveTo(19, 70);
  ctx.lineTo(38, 42);
  ctx.lineTo(54, 58);
  ctx.lineTo(68, 45);
  ctx.lineTo(81, 70);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle inner frame edge
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  roundRect(ctx, 19, 14, 62, 56, 2);
  ctx.stroke();

  // Decorative mint tape strip at top
  ctx.save();
  ctx.translate(50, 9);
  ctx.rotate(-0.08);
  ctx.fillStyle = 'rgba(182, 224, 210, 0.85)';
  ctx.fillRect(-16, -6, 32, 11);
  ctx.restore();
  ctx.restore();
}

function drawWashi(ctx: CanvasRenderingContext2D, base: string, stripe: string, tilt: number) {
  ctx.save();
  ctx.translate(50, 50);
  ctx.rotate(tilt);
  ctx.translate(-50, -50);
  const path = new Path2D('M3 20L97 20L93 34L97 50L93 66L97 80L3 80L7 66L3 50L7 34Z');
  softShadow(ctx, 'rgba(24,20,16,0.16)', 5, 2.5);
  ctx.fillStyle = base;
  ctx.fill(path);
  clearShadow(ctx);

  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = stripe;
  for (let x = -20; x < 120; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x + 6, 16);
    ctx.lineTo(x - 10, 84);
    ctx.lineTo(x - 16, 84);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke(path);
  ctx.restore();
}

function drawPostage(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  softShadow(ctx, 'rgba(22,20,34,0.22)', 7, 4);
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  const x0 = 12;
  const y0 = 10;
  const w = 76;
  const h = 80;
  const step = 9.5;
  ctx.moveTo(x0, y0);
  for (let x = x0; x < x0 + w; x += step) ctx.arc(x + step / 2, y0, 3.2, Math.PI, 0, true);
  for (let y = y0; y < y0 + h; y += step)
    ctx.arc(x0 + w, y + step / 2, 3.2, -Math.PI / 2, Math.PI / 2, true);
  for (let x = x0 + w; x > x0; x -= step) ctx.arc(x - step / 2, y0 + h, 3.2, 0, Math.PI, true);
  for (let y = y0 + h; y > y0; y -= step)
    ctx.arc(x0, y - step / 2, 3.2, Math.PI / 2, -Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();
  clearShadow(ctx);

  // Inner stamp artwork
  const g = ctx.createLinearGradient(20, 18, 80, 80);
  g.addColorStop(0, p.light);
  g.addColorStop(1, p.mid);
  ctx.fillStyle = g;
  ctx.fillRect(21, 19, 58, 62);
  ctx.fillStyle = p.bright;
  ctx.beginPath();
  ctx.arc(58, 36, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.deep;
  ctx.beginPath();
  ctx.moveTo(21, 81);
  ctx.lineTo(42, 48);
  ctx.lineTo(58, 65);
  ctx.lineTo(79, 44);
  ctx.lineTo(79, 81);
  ctx.closePath();
  ctx.fill();

  // Cancelation wave marks
  ctx.strokeStyle = 'rgba(36, 30, 42, 0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(46, 26 + i * 7);
    ctx.quadraticCurveTo(60, 20 + i * 7, 74, 26 + i * 7);
    ctx.quadraticCurveTo(84, 30 + i * 7, 94, 25 + i * 7);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSunburst(ctx: CanvasRenderingContext2D, p: Palette) {
  const build = (outer: number, inner: number) => {
    const path = new Path2D();
    const spikes = 16;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const r = i % 2 === 0 ? outer : inner;
      const x = 50 + Math.cos(a) * r;
      const y = 50 + Math.sin(a) * r;
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
    path.closePath();
    return path;
  };
  ctx.save();
  softShadow(ctx, 'rgba(22,18,32,0.22)', 7, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fill(build(47, 37));
  clearShadow(ctx);

  const g = ctx.createRadialGradient(38, 34, 4, 50, 50, 42);
  g.addColorStop(0, p.light);
  g.addColorStop(0.65, p.mid);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.fill(build(41, 32));

  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(50, 50, 25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center sparkle glyph
  ctx.fillStyle = '#ffffff';
  ctx.fill(new Path2D('M50 32Q54 46 68 50Q54 54 50 68Q46 54 32 50Q46 46 50 32Z'));
  ctx.restore();
}

function drawPaperclip(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  ctx.translate(50, 50);
  ctx.rotate(-0.42);
  ctx.translate(-50, -50);
  const clipPath = new Path2D(
    'M65 24V68A15 15 0 0 1 35 68V22A9.5 9.5 0 0 1 54 22V63A4 4 0 0 1 46 63V29',
  );
  softShadow(ctx, 'rgba(18,22,36,0.26)', 5, 3);
  ctx.strokeStyle = p.s < 0.08 ? '#9aa3b2' : p.deep;
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(clipPath);
  clearShadow(ctx);

  const metal = ctx.createLinearGradient(28, 12, 72, 86);
  metal.addColorStop(0, '#ffffff');
  metal.addColorStop(0.28, '#dce2ea');
  metal.addColorStop(0.55, '#98a2b2');
  metal.addColorStop(0.8, '#e6ebf2');
  metal.addColorStop(1, '#7a8496');
  ctx.strokeStyle = p.s < 0.08 ? metal : p.light;
  ctx.lineWidth = 5.4;
  ctx.stroke(clipPath);

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke(clipPath);
  ctx.restore();
}

function drawPushpin(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  // Cast ground shadow
  ctx.fillStyle = 'rgba(20, 18, 30, 0.22)';
  ctx.beginPath();
  ctx.ellipse(54, 92, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Steel pin shaft
  const pin = ctx.createLinearGradient(47, 56, 53, 56);
  pin.addColorStop(0, '#7e8796');
  pin.addColorStop(0.45, '#f2f5f9');
  pin.addColorStop(1, '#586070');
  ctx.fillStyle = pin;
  ctx.beginPath();
  ctx.moveTo(47, 56);
  ctx.lineTo(53, 56);
  ctx.lineTo(50, 94);
  ctx.closePath();
  ctx.fill();

  // Domed glossy cap
  softShadow(ctx, p.shadow, 7, 4);
  const neck = ctx.createLinearGradient(34, 42, 66, 58);
  neck.addColorStop(0, p.light);
  neck.addColorStop(0.55, p.mid);
  neck.addColorStop(1, p.deep);
  ctx.fillStyle = neck;
  ctx.beginPath();
  ctx.moveTo(27, 48);
  ctx.quadraticCurveTo(50, 62, 73, 48);
  ctx.lineTo(63, 33);
  ctx.lineTo(37, 33);
  ctx.closePath();
  ctx.fill();
  clearShadow(ctx);

  const head = ctx.createRadialGradient(40, 20, 3, 50, 28, 28);
  head.addColorStop(0, p.bright);
  head.addColorStop(0.32, p.light);
  head.addColorStop(0.7, p.mid);
  head.addColorStop(1, p.deep);
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.ellipse(50, 28, 25, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  sheen(ctx, 39, 21, 10, 5.5, -0.42, 0.88);
  sheen(ctx, 62, 34, 5, 3, 0.3, 0.4);
  ctx.restore();
}

function drawFilmStrip(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  softShadow(ctx, 'rgba(16,16,24,0.28)', 7, 4);
  ctx.fillStyle = '#1e1f26';
  roundRect(ctx, 4, 15, 92, 70, 5);
  ctx.fill();
  clearShadow(ctx);

  // Sprocket holes top and bottom
  ctx.fillStyle = '#f4f2ec';
  for (let i = 0; i < 6; i++) {
    const x = 9 + i * 14.5;
    roundRect(ctx, x, 19.5, 8.5, 6.5, 1.5);
    ctx.fill();
    roundRect(ctx, x, 74, 8.5, 6.5, 1.5);
    ctx.fill();
  }

  // Two film exposure frames
  for (const fx of [9, 53]) {
    const fg = ctx.createLinearGradient(fx, 31, fx + 38, 69);
    fg.addColorStop(0, p.light);
    fg.addColorStop(1, p.deep);
    ctx.fillStyle = fg;
    roundRect(ctx, fx, 31, 38, 38, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(fx, 69);
    ctx.lineTo(fx + 22, 31);
    ctx.lineTo(fx + 38, 31);
    ctx.lineTo(fx + 14, 69);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawTicketStub(ctx: CanvasRenderingContext2D, p: Palette) {
  const path = new Path2D('M4 22H96V41A9 9 0 0 0 96 59V78H4V59A9 9 0 0 0 4 41Z');
  ctx.save();
  softShadow(ctx, 'rgba(22,18,32,0.22)', 7, 4);
  ctx.fillStyle = '#fff9ee';
  ctx.fill(path);
  clearShadow(ctx);

  ctx.save();
  ctx.clip(path);
  // Top accent ribbon
  const band = ctx.createLinearGradient(0, 22, 96, 22);
  band.addColorStop(0, p.light);
  band.addColorStop(1, p.mid);
  ctx.fillStyle = band;
  ctx.fillRect(4, 22, 92, 13);

  // Dashed tear perforation
  ctx.strokeStyle = 'rgba(40,34,48,0.28)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(70, 22);
  ctx.lineTo(70, 78);
  ctx.stroke();
  ctx.setLineDash([]);

  // Minimal editorial bars on ticket body
  ctx.fillStyle = p.mid;
  roundRect(ctx, 18, 45, 34, 6, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(40,34,48,0.28)';
  roundRect(ctx, 18, 56, 24, 4, 2);
  ctx.fill();
  roundRect(ctx, 18, 64, 40, 4, 2);
  ctx.fill();

  // Vertical stub barcode ticks
  ctx.fillStyle = 'rgba(40,34,48,0.45)';
  for (let i = 0; i < 4; i++) ctx.fillRect(77, 45 + i * 6, 10, 2.5);
  ctx.restore();

  ctx.strokeStyle = 'rgba(36, 30, 44, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.stroke(path);
  ctx.restore();
}

export function drawRichSticker(
  ctx: CanvasRenderingContext2D,
  id: RichStickerId,
  w: number,
  h: number,
  color: string,
) {
  const p = makePalette(color);
  ctx.save();
  ctx.translate(-w / 2, -h / 2);
  ctx.scale(w / 100, h / 100);
  switch (id) {
    case '3D Heart':
      draw3DHeart(ctx, p);
      break;
    case '3D Star':
      draw3DStar(ctx, p);
      break;
    case '3D Smile':
      draw3DSmile(ctx, p);
      break;
    case '3D Cloud':
      draw3DCloud(ctx, p);
      break;
    case '3D Flower':
      draw3DFlower(ctx, p);
      break;
    case '3D Gem':
      draw3DGem(ctx, p);
      break;
    case '3D Bolt':
      draw3DBolt(ctx, p);
      break;
    case '3D Balloon':
      draw3DBalloon(ctx, p);
      break;
    case '3D Crescent':
      draw3DCrescent(ctx, p);
      break;
    case '3D Orb':
      draw3DOrb(ctx, p);
      break;
    case '3D Music':
      draw3DMusic(ctx, p);
      break;
    case '3D Spark':
      draw3DSpark(ctx, p);
      break;
    case 'Polaroid':
      drawPolaroid(ctx, p);
      break;
    case 'Washi Mint':
      drawWashi(ctx, hsl(p.h, p.s, p.l, 0.86), 'rgba(255, 255, 255, 0.42)', -0.04);
      break;
    case 'Washi Kraft':
      drawWashi(
        ctx,
        hsl(p.h, p.s, p.l, 0.9),
        hsl(p.h, Math.min(1, p.s * 1.15), Math.max(0.2, p.l - 0.24), 0.26),
        0.04,
      );
      break;
    case 'Postage':
      drawPostage(ctx, p);
      break;
    case 'Sunburst':
      drawSunburst(ctx, p);
      break;
    case 'Paperclip':
      drawPaperclip(ctx, p);
      break;
    case 'Pushpin':
      drawPushpin(ctx, p);
      break;
    case 'Film Strip':
      drawFilmStrip(ctx, p);
      break;
    case 'Ticket Stub':
      drawTicketStub(ctx, p);
      break;
  }
  ctx.restore();
}
