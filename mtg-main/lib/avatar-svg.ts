/**
 * Custom MTG class avatar SVG generator.
 *
 * Every avatar is a fully self-contained 120×120 SVG rendered server-side.
 * A seeded PRNG (mulberry32) drives all random choices so the same
 * seed always produces the same image.
 *
 * Each of the 20 MTG classes has a unique visual design:
 *   silhouette shape, color palette, and decorative elements.
 */

import type { MtgCreatureType } from './mtg-avatars';

// ── Seeded PRNG ──────────────────────────────────────────────────────────────

function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (Math.imul(h, 0x01000193) >>> 0);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let t = seed;
  return function () {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a random item from an array using the given rng. */
function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)]!;
}

/** Linearly interpolate between two hex colors by t ∈ [0,1]. */
function lerpColor(a: string, b: string, t: number): string {
  const parse = (h: string): [number, number, number] => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const r   = Math.round(ar + (br - ar) * t);
  const g   = Math.round(ag + (bg - ag) * t);
  const bl2 = Math.round(ab + (bb - ab) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl2.toString(16).padStart(2, '0')}`;
}

// ── Shared SVG helpers ───────────────────────────────────────────────────────

const W  = 120;
const H  = 120;
const CX = W / 2;

function circle(cx: number, cy: number, r: number, fill: string, extra = '') {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
}
function rect(x: number, y: number, w: number, h: number, fill: string, rx = 0, extra = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}" ${extra}/>`;
}
function ellipse(cx: number, cy: number, rx: number, ry: number, fill: string, extra = '') {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
}
function path(d: string, fill: string, stroke = 'none', sw = 0) {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function wrap(inner: string, bg: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<rect width="${W}" height="${H}" rx="${W / 2}" fill="${bg}"/>` +
    inner +
    `</svg>`
  );
}

// ── Facial feature variant libraries ────────────────────────────────────────
//
// Each variant is a function of (cx, cy, col, pupil?) → SVG string.
// cx/cy is the horizontal centre and vertical baseline of the face region.

export type EyebrowVariant = 'arch' | 'flat' | 'angry' | 'raised' | 'bushy';
export type EyeVariant     = 'round' | 'almond' | 'wide' | 'slit' | 'hollow' | 'star';
export type GlassesVariant = 'none' | 'round' | 'square' | 'monocle' | 'goggles';
export type MouthVariant   = 'smile' | 'grin' | 'flat' | 'frown' | 'open' | 'fangs';

export const EYEBROW_VARIANTS: EyebrowVariant[] = ['arch','flat','angry','raised','bushy'];
export const EYE_VARIANTS:     EyeVariant[]     = ['round','almond','wide','slit','hollow','star'];
export const GLASSES_VARIANTS: GlassesVariant[] = ['none','round','square','monocle','goggles'];
export const MOUTH_VARIANTS:   MouthVariant[]   = ['smile','grin','flat','frown','open','fangs'];

// ── eyebrow renderers ───────────────────────────────────────────────────────

function drawEyebrows(
  v: EyebrowVariant,
  cx: number, cy: number,
  spread: number, col: string,
): string {
  const lx = cx - spread, rx = cx + spread;
  // Brows sit above the eye centre — base is cy-8, peak up to cy-14.
  // All variants add a further local offset so they clear even the tallest eyes.
  switch (v) {
    case 'arch':
      return `<path d="M ${lx-6} ${cy-8} Q ${lx} ${cy-13} ${lx+6} ${cy-8}" stroke="${col}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
             `<path d="M ${rx-6} ${cy-8} Q ${rx} ${cy-13} ${rx+6} ${cy-8}" stroke="${col}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    case 'flat':
      return `<line x1="${lx-6}" y1="${cy-9}" x2="${lx+6}" y2="${cy-9}" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>` +
             `<line x1="${rx-6}" y1="${cy-9}" x2="${rx+6}" y2="${cy-9}" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'angry':
      return `<path d="M ${lx-6} ${cy-11} L ${lx+6} ${cy-7}" stroke="${col}" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
             `<path d="M ${rx-6} ${cy-7} L ${rx+6} ${cy-11}" stroke="${col}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    case 'raised':
      return `<path d="M ${lx-6} ${cy-13} Q ${lx} ${cy-11} ${lx+6} ${cy-13}" stroke="${col}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
             `<path d="M ${rx-6} ${cy-13} Q ${rx} ${cy-11} ${rx+6} ${cy-13}" stroke="${col}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    case 'bushy':
      return `<path d="M ${lx-7} ${cy-9} Q ${lx} ${cy-14} ${lx+7} ${cy-9}" stroke="${col}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
             `<path d="M ${rx-7} ${cy-9} Q ${rx} ${cy-14} ${rx+7} ${cy-9}" stroke="${col}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  }
}

// ── eye renderers ────────────────────────────────────────────────────────────

function drawEyes(
  v: EyeVariant,
  cx: number, cy: number,
  spread: number, col: string, pupil: string,
  size = 4,
): string {
  const lx = cx - spread, rx = cx + spread;
  const ps = size * 0.55;
  switch (v) {
    case 'round':
      return circle(lx, cy, size + 1, col) + circle(rx, cy, size + 1, col) +
             circle(lx, cy, ps, pupil) + circle(rx, cy, ps, pupil);
    case 'almond':
      return `<ellipse cx="${lx}" cy="${cy}" rx="${size+3}" ry="${size-1}" fill="${col}"/>` +
             `<ellipse cx="${rx}" cy="${cy}" rx="${size+3}" ry="${size-1}" fill="${col}"/>` +
             circle(lx, cy, ps, pupil) + circle(rx, cy, ps, pupil);
    case 'wide':
      return circle(lx, cy, size + 2.5, col) + circle(rx, cy, size + 2.5, col) +
             circle(lx, cy, ps + 0.5, pupil) + circle(rx, cy, ps + 0.5, pupil) +
             circle(lx - 1, cy - 1, 1, '#fff') + circle(rx - 1, cy - 1, 1, '#fff');
    case 'slit':
      return `<ellipse cx="${lx}" cy="${cy}" rx="${size+2}" ry="${size+1}" fill="${col}"/>` +
             `<ellipse cx="${rx}" cy="${cy}" rx="${size+2}" ry="${size+1}" fill="${col}"/>` +
             `<ellipse cx="${lx}" cy="${cy}" rx="${size * 0.35}" ry="${size+1}" fill="${pupil}"/>` +
             `<ellipse cx="${rx}" cy="${cy}" rx="${size * 0.35}" ry="${size+1}" fill="${pupil}"/>`;
    case 'hollow':
      return `<circle cx="${lx}" cy="${cy}" r="${size+1}" fill="none" stroke="${col}" stroke-width="2"/>` +
             `<circle cx="${rx}" cy="${cy}" r="${size+1}" fill="none" stroke="${col}" stroke-width="2"/>` +
             circle(lx, cy, ps * 0.8, pupil) + circle(rx, cy, ps * 0.8, pupil);
    case 'star': {
      const star = (x: number, y: number) => {
        const pts = Array.from({ length: 5 }, (_, i) => {
          const a1 = (i * 72 - 90) * Math.PI / 180;
          const a2 = (i * 72 - 54) * Math.PI / 180;
          return `${x + size * Math.cos(a1)},${y + size * Math.sin(a1)} ${x + size * 0.4 * Math.cos(a2)},${y + size * 0.4 * Math.sin(a2)}`;
        }).join(' ');
        return `<polygon points="${pts}" fill="${col}"/>`;
      };
      return star(lx, cy) + star(rx, cy) + circle(lx, cy, ps * 0.8, pupil) + circle(rx, cy, ps * 0.8, pupil);
    }
  }
}

// ── glasses renderers ────────────────────────────────────────────────────────

function drawGlasses(
  v: GlassesVariant,
  cx: number, cy: number,
  spread: number, col: string,
): string {
  if (v === 'none') return '';
  const lx = cx - spread, rx = cx + spread;
  switch (v) {
    case 'round':
      return `<circle cx="${lx}" cy="${cy}" r="7" fill="none" stroke="${col}" stroke-width="1.5"/>` +
             `<circle cx="${rx}" cy="${cy}" r="7" fill="none" stroke="${col}" stroke-width="1.5"/>` +
             `<line x1="${lx+7}" y1="${cy}" x2="${rx-7}" y2="${cy}" stroke="${col}" stroke-width="1.5"/>` +
             `<line x1="${lx-7}" y1="${cy}" x2="${lx-12}" y2="${cy+2}" stroke="${col}" stroke-width="1.5"/>` +
             `<line x1="${rx+7}" y1="${cy}" x2="${rx+12}" y2="${cy+2}" stroke="${col}" stroke-width="1.5"/>`;
    case 'square':
      return `<rect x="${lx-7}" y="${cy-5}" width="14" height="10" rx="1" fill="none" stroke="${col}" stroke-width="1.5"/>` +
             `<rect x="${rx-7}" y="${cy-5}" width="14" height="10" rx="1" fill="none" stroke="${col}" stroke-width="1.5"/>` +
             `<line x1="${lx+7}" y1="${cy}" x2="${rx-7}" y2="${cy}" stroke="${col}" stroke-width="1.5"/>` +
             `<line x1="${lx-7}" y1="${cy}" x2="${lx-12}" y2="${cy+2}" stroke="${col}" stroke-width="1.5"/>` +
             `<line x1="${rx+7}" y1="${cy}" x2="${rx+12}" y2="${cy+2}" stroke="${col}" stroke-width="1.5"/>`;
    case 'monocle':
      return `<circle cx="${rx}" cy="${cy}" r="8" fill="none" stroke="${col}" stroke-width="1.5"/>` +
             `<line x1="${rx+8}" y1="${cy+4}" x2="${rx+14}" y2="${cy+10}" stroke="${col}" stroke-width="1"/>`;
    case 'goggles':
      return `<rect x="${lx-9}" y="${cy-6}" width="18" height="12" rx="3" fill="${col}" opacity="0.18"/>` +
             `<rect x="${rx-9}" y="${cy-6}" width="18" height="12" rx="3" fill="${col}" opacity="0.18"/>` +
             `<rect x="${lx-9}" y="${cy-6}" width="18" height="12" rx="3" fill="none" stroke="${col}" stroke-width="2"/>` +
             `<rect x="${rx-9}" y="${cy-6}" width="18" height="12" rx="3" fill="none" stroke="${col}" stroke-width="2"/>` +
             `<line x1="${lx+9}" y1="${cy}" x2="${rx-9}" y2="${cy}" stroke="${col}" stroke-width="2"/>` +
             `<line x1="${lx-9}" y1="${cy}" x2="${lx-14}" y2="${cy+2}" stroke="${col}" stroke-width="2"/>` +
             `<line x1="${rx+9}" y1="${cy}" x2="${rx+14}" y2="${cy+2}" stroke="${col}" stroke-width="2"/>`;
  }
}

// ── mouth renderers ──────────────────────────────────────────────────────────

function drawMouth(
  v: MouthVariant,
  cx: number, cy: number,
  w: number, col: string,
): string {
  const hw = w / 2;
  switch (v) {
    case 'smile':
      return `<path d="M ${cx-hw} ${cy} Q ${cx} ${cy+hw*0.9} ${cx+hw} ${cy}" stroke="${col}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    case 'grin':
      return `<path d="M ${cx-hw} ${cy} Q ${cx} ${cy+hw*0.9} ${cx+hw} ${cy}" stroke="${col}" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
             `<path d="M ${cx-hw+1} ${cy} Q ${cx} ${cy+hw*0.8} ${cx+hw-1} ${cy}" fill="${col}" opacity="0.15"/>` +
             `<line x1="${cx-4}" y1="${cy}" x2="${cx-4}" y2="${cy+4}" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/>` +
             `<line x1="${cx+4}" y1="${cy}" x2="${cx+4}" y2="${cy+4}" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/>`;
    case 'flat':
      return `<line x1="${cx-hw}" y1="${cy}" x2="${cx+hw}" y2="${cy}" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'frown':
      return `<path d="M ${cx-hw} ${cy+hw*0.7} Q ${cx} ${cy} ${cx+hw} ${cy+hw*0.7}" stroke="${col}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    case 'open':
      return `<path d="M ${cx-hw} ${cy} Q ${cx} ${cy+hw*1.1} ${cx+hw} ${cy}" stroke="${col}" stroke-width="1.5" fill="${col}" opacity="0.7"/>` +
             `<path d="M ${cx-hw} ${cy} Q ${cx} ${cy+hw*1.1} ${cx+hw} ${cy}" stroke="${col}" stroke-width="2" fill="none"/>`;
    case 'fangs':
      return `<path d="M ${cx-hw} ${cy} Q ${cx} ${cy+hw*0.7} ${cx+hw} ${cy}" stroke="${col}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
             `<line x1="${cx-5}" y1="${cy}" x2="${cx-5}" y2="${cy+7}" stroke="#f8f8f8" stroke-width="3" stroke-linecap="round"/>` +
             `<line x1="${cx+5}" y1="${cy}" x2="${cx+5}" y2="${cy+7}" stroke="#f8f8f8" stroke-width="3" stroke-linecap="round"/>`;
  }
}

// ── FaceOptions — passed from route query params ─────────────────────────────

export interface FaceOptions {
  eyebrows?:      EyebrowVariant;
  eyes?:          EyeVariant;
  glasses?:       GlassesVariant;
  mouth?:         MouthVariant;
  /** Override the primary clothing / body color (6-char hex, no #) */
  clothingColor?: string;
}

/**
 * Draw the full face: eyebrows → eyes → glasses → mouth.
 * Unspecified features are chosen from the PRNG.
 */
function drawFace(
  rng: () => number,
  face: FaceOptions,
  cx: number,
  eyeY: number,
  mouthY: number,
  spread: number,
  eyeCol: string,
  pupilCol: string,
  browCol: string,
  mouthCol: string,
  glassesCol = '#333333',
  eyeSize = 4,
): string {
  const eyebrows = face.eyebrows ?? pick(rng, EYEBROW_VARIANTS);
  const eyeV     = face.eyes     ?? pick(rng, EYE_VARIANTS);
  const glasses  = face.glasses  ?? (rng() < 0.25 ? pick(rng, GLASSES_VARIANTS.filter(g => g !== 'none')) : 'none' as GlassesVariant);
  const mouth    = face.mouth    ?? pick(rng, MOUTH_VARIANTS);

  // Eyes first, then eyebrows on top — brow strokes are never covered by eye fills.
  return drawEyes(eyeV, cx, eyeY, spread, eyeCol, pupilCol, eyeSize) +
         drawEyebrows(eyebrows, cx, eyeY, spread, browCol) +
         drawGlasses(glasses, cx, eyeY, spread, glassesCol) +
         drawMouth(mouth, cx, mouthY, spread * 1.8, mouthCol);
}

// ── Per-class renderers ──────────────────────────────────────────────────────

type Renderer = (rng: () => number, bg: string, face: FaceOptions) => string;

const RENDERERS: Record<MtgCreatureType, Renderer> = {

  Wizard(rng, bg, face) {
    const robe = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#3b4fa8', '#5b3fa8', '#2d6ea8', '#1a3a7c']);
    const skin = pick(rng, ['#f5d6b8', '#e8b98a', '#c8956a']);
    const star = pick(rng, ['#ffd700', '#c8a020', '#e8e030']);
    const hat = pick(rng, ['#23235a', '#3a1a6a', '#1a3a5a']);
    // robe body
    let svg = path('M 30 120 Q 30 80 60 75 Q 90 80 90 120 Z', robe);
    // head
    svg += circle(CX, 60, 22, skin);
    // wizard hat brim + cone
    svg += ellipse(CX, 41, 26, 7, hat);
    svg += path('M 40 41 L 60 2 L 80 41 Z', hat);
    // stars on hat
    for (let i = 0; i < 3; i++) {
      const sx = 44 + i * 12 + rng() * 4;
      const sy = 15 + i * 8 + rng() * 4;
      svg += `<polygon points="${sx},${sy - 4} ${sx + 2},${sy} ${sx + 5},${sy} ${sx + 2.5},${sy + 3} ${sx + 3.5},${sy + 6} ${sx},${sy + 3.5} ${sx - 3.5},${sy + 6} ${sx - 2.5},${sy + 3} ${sx - 5},${sy} ${sx - 2},${sy}" fill="${star}"/>`;
    }
    // face
    svg += drawFace(rng, face, CX, 63, 72, 7, '#fff', '#222', lerpColor(skin, '#000', 0.4), '#7a4020');
    // staff tip glint
    svg += circle(20 + rng() * 6, 50 + rng() * 10, 5, star, 'opacity="0.85"');
    return wrap(svg, bg);
  },

  Warrior(rng, bg, face) {
    const armor = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#7a7a7a', '#8a6020', '#3a5a8a', '#5a3a2a']);
    const skin  = pick(rng, ['#f5d6b8', '#d4a870', '#a06040']);
    const trim  = pick(rng, ['#ffd700', '#c84020', '#20a040']);
    // body armour
    let svg = path('M 28 120 L 32 78 Q 60 70 88 78 L 92 120 Z', armor);
    svg += rect(38, 78, 44, 5, trim, 2);
    // pauldrons
    svg += ellipse(35, 80, 12, 7, armor);
    svg += ellipse(85, 80, 12, 7, armor);
    // head
    svg += circle(CX, 62, 22, skin);
    // helmet
    svg += path('M 38 62 Q 38 38 60 35 Q 82 38 82 62 L 78 58 Q 60 40 42 58 Z', armor);
    svg += rect(42, 56, 36, 6, trim, 1);
    // face in visor
    svg += drawFace(rng, face, CX, 60, 68, 8, '#e8d050', '#5a3a00', trim, armor, trim, 3);
    return wrap(svg, bg);
  },

  Human(rng, bg, face) {
    const shirt = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#4a7abf', '#bf4a4a', '#4abf7a', '#bf9a3a', '#7a4abf']);
    const skin  = pick(rng, ['#f5d6b8', '#e8b98a', '#c8956a', '#9a6040', '#614335']);
    const hair  = pick(rng, ['#2c1b18', '#b58143', '#d6b370', '#f5e6d0', '#1a1a1a']);
    // torso
    let svg = path('M 32 120 Q 32 82 60 78 Q 88 82 88 120 Z', shirt);
    // head
    svg += circle(CX, 62, 22, skin);
    // hair
    const hairStyle = Math.floor(rng() * 3);
    if (hairStyle === 0) {
      svg += path('M 38 58 Q 60 30 82 58 Q 60 35 38 58 Z', hair);
    } else if (hairStyle === 1) {
      svg += ellipse(CX, 52, 22, 14, hair);
    } else {
      svg += path('M 38 64 Q 38 35 60 32 Q 82 35 82 64 Q 72 55 60 53 Q 48 55 38 64 Z', hair);
    }
    svg += drawFace(rng, face, CX, 64, 73, 7, '#fff', '#333', lerpColor(skin, '#000', 0.45), '#7a4020');
    return wrap(svg, bg);
  },

  Elf(rng, bg, face) {
    const tunic = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#2d6e3a', '#3a8a50', '#1a4e28', '#5a9a3a']);
    const skin  = pick(rng, ['#e8dcc0', '#d4c090', '#c0a870']);
    const hair  = pick(rng, ['#d4c040', '#c8b830', '#a89020', '#2c1b18']);
    // lithe body
    let svg = path('M 34 120 Q 34 80 60 76 Q 86 80 86 120 Z', tunic);
    svg += rect(46, 80, 28, 4, lerpColor(tunic, '#1a1a1a', 0.3), 1);
    // head
    svg += circle(CX, 61, 20, skin);
    // long flowing hair
    svg += path(`M 40 61 Q 32 90 36 115`, skin, hair, 0);
    svg += path('M 40 61 Q 30 85 28 112', hair, 'none', 0);
    svg += path(`M 80 61 Q 88 90 84 115`, skin, hair, 0);
    svg += path('M 80 61 Q 90 85 92 112', hair, 'none', 0);
    svg += ellipse(CX, 54, 20, 12, hair);
    // pointy ears
    svg += path('M 40 61 L 32 55 L 38 65 Z', skin);
    svg += path('M 80 61 L 88 55 L 82 65 Z', skin);
    svg += drawFace(rng, face, CX, 63, 71, 6, '#e8f0a0', '#1a3a10', lerpColor(skin, '#000', 0.4), '#8a6030', '#2a4a20', 3.5);
    return wrap(svg, bg);
  },

  Zombie(rng, bg, face) {
    const flesh = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#6a8a60', '#7a9a50', '#508a6a', '#7a7a50']);
    const rot   = pick(rng, ['#2a3a28', '#1a2a30', '#3a2a18']);
    const eye   = pick(rng, ['#ff2020', '#ff6020', '#e0e000']);
    // tattered body
    let svg = path('M 28 120 L 34 78 Q 60 70 86 78 L 92 120 Z', flesh);
    // rips / tears
    svg += path('M 40 90 L 44 100 L 38 112', 'none', rot, 2);
    svg += path('M 72 85 L 70 98 L 76 108', 'none', rot, 2);
    // head
    svg += circle(CX, 61, 22, flesh);
    // exposed bone patches
    svg += ellipse(48, 55, 5, 3, '#e8e0c8', 'opacity="0.6"');
    svg += ellipse(72, 52, 4, 3, '#e8e0c8', 'opacity="0.5"');
    // face — force frown/hollow eyes thematically but honour overrides
    svg += drawFace(rng, { eyes: 'hollow', mouth: 'frown', ...face }, CX, 61, 72, 7, '#1a1a1a', eye, rot, rot);
    return wrap(svg, bg);
  },

  Goblin(rng, bg, face) {
    const skin = pick(rng, ['#4a8a30', '#3a7a20', '#5a9a38', '#6aaa40']);
    const gear = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#8a6020', '#6a4010', '#505050', '#9a3020']);
    const eye  = pick(rng, ['#ff6000', '#ffcc00', '#ff3030']);
    // squat body
    let svg = path('M 30 120 L 36 84 Q 60 76 84 84 L 90 120 Z', skin);
    svg += rect(42, 84, 36, 5, gear, 1);
    // large head
    svg += circle(CX, 64, 26, skin);
    // big ears
    svg += ellipse(32, 64, 10, 14, skin);
    svg += ellipse(88, 64, 10, 14, skin);
    svg += ellipse(32, 64, 5, 8, lerpColor(skin, '#ff8080', 0.3));
    svg += ellipse(88, 64, 5, 8, lerpColor(skin, '#ff8080', 0.3));
    // tiny nose
    svg += ellipse(CX, 68, 5, 3, lerpColor(skin, '#000', 0.25));
    // face — goblin defaults to wide eyes + grin
    svg += drawFace(rng, { eyes: 'wide', mouth: 'grin', ...face }, CX, 60, 76, 10, '#fff', eye, lerpColor(skin, '#000', 0.5), '#1a1a1a', gear, 6);
    return wrap(svg, bg);
  },

  Soldier(rng, bg, face) {
    const armor = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#c0c0c0', '#9abadc', '#c8a050', '#a0c0a0']);
    const trim  = pick(rng, ['#1a3a8a', '#8a1a1a', '#1a6a1a', '#6a4a10']);
    const skin  = pick(rng, ['#f5d6b8', '#e8b98a', '#c8956a']);
    // armored torso
    let svg = path('M 30 120 L 34 78 Q 60 72 86 78 L 90 120 Z', armor);
    svg += rect(34, 78, 52, 6, trim, 1);
    svg += ellipse(36, 82, 12, 8, armor);
    svg += ellipse(84, 82, 12, 8, armor);
    svg += rect(44, 84, 32, 3, trim, 1);
    // head
    svg += circle(CX, 61, 22, skin);
    // great helm
    svg += path('M 37 65 Q 37 36 60 33 Q 83 36 83 65 L 80 60 Q 60 38 40 60 Z', armor);
    svg += rect(37, 60, 46, 6, trim, 1);
    svg += drawFace(rng, face, CX, 63, 71, 8, '#fff', trim, trim, armor, trim, 3);
    return wrap(svg, bg);
  },

  Cleric(rng, bg, face) {
    const robe   = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#f0f0e8', '#e8e0d0', '#f0e8d8', '#e0d8c0']);
    const accent = pick(rng, ['#c89820', '#c84020', '#2060c8', '#40a060']);
    const skin   = pick(rng, ['#f5d6b8', '#e8b98a', '#c8956a', '#9a6040']);
    const glow   = pick(rng, ['#ffd070', '#80c8ff', '#c0ffc0', '#ffc0c0']);
    // robes
    let svg = path('M 28 120 Q 30 80 60 76 Q 90 80 92 120 Z', robe);
    svg += path('M 46 76 L 74 76 L 70 120 L 50 120 Z', lerpColor(robe, accent, 0.15));
    // holy symbol on chest
    svg += circle(CX, 88, 8, accent, 'opacity="0.85"');
    svg += path(`M ${CX} 82 L ${CX} 94 M ${CX - 6} 88 L ${CX + 6} 88`, 'none', '#fff', 2);
    // head
    svg += circle(CX, 61, 22, skin);
    // halo / divine glow
    svg += circle(CX, 47, 18, glow, 'opacity="0.25"');
    svg += circle(CX, 47, 14, glow, 'opacity="0.15"');
    svg += `<circle cx="${CX}" cy="47" r="17" fill="none" stroke="${glow}" stroke-width="2.5" opacity="0.7"/>`;
    svg += drawFace(rng, face, CX, 63, 72, 7, '#fff', '#333', lerpColor(skin, '#000', 0.4), '#7a4020', '#888', 3.5);
    return wrap(svg, bg);
  },

  Rogue(rng, bg, face) {
    const cloth = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#1a1a2a', '#2a1a1a', '#1a2a1a', '#2a2010']);
    const trim  = pick(rng, ['#6a3a9a', '#9a3a3a', '#3a6a9a', '#9a7a20']);
    const skin  = pick(rng, ['#f5d6b8', '#e8b98a', '#c8956a', '#9a6040']);
    const mask  = lerpColor(cloth, '#000', 0.4);
    // dark body
    let svg = path('M 30 120 L 34 80 Q 60 73 86 80 L 90 120 Z', cloth);
    svg += rect(40, 80, 40, 3, trim, 1);
    // daggers
    svg += path('M 26 90 L 24 110 L 28 110 L 30 90 Z', '#c0c8d0');
    svg += path('M 24 88 L 22 92 L 30 92 L 28 88 Z', trim);
    // head
    svg += circle(CX, 62, 22, skin);
    // hood shadow
    svg += path('M 38 58 Q 38 35 60 32 Q 82 35 82 58 Q 70 50 60 48 Q 50 50 38 58 Z', cloth, 'none', 0);
    // eye mask
    svg += rect(38, 58, 44, 10, mask, 3, 'opacity="0.8"');
    svg += drawFace(rng, face, CX, 63, 74, 8, '#c0c8ff', '#1a1a3a', trim, '#7a4020', trim, 3.5);
    return wrap(svg, bg);
  },

  Knight(rng, bg, face) {
    const plate = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#d4d8e0', '#c8a850', '#8ab4d0', '#a0c890']);
    const sable = pick(rng, ['#1a1a2a', '#2a1010', '#102a10', '#201810']);
    const plume = pick(rng, ['#c83030', '#c89030', '#3080c8', '#308030']);
    // full plate body
    let svg = path('M 28 120 L 32 76 Q 60 68 88 76 L 92 120 Z', plate);
    svg += ellipse(35, 80, 14, 9, plate);
    svg += ellipse(85, 80, 14, 9, plate);
    svg += rect(32, 76, 56, 4, sable, 1);
    svg += rect(44, 84, 32, 2, sable, 1);
    // great helm
    svg += path('M 37 66 Q 37 36 60 33 Q 83 36 83 66 L 80 62 Q 60 40 40 62 Z', plate);
    svg += rect(37, 60, 46, 8, sable, 1, 'opacity="0.6"');
    // plume
    svg += path('M 55 33 Q 50 10 45 5 Q 55 12 60 20 Q 65 12 75 5 Q 70 10 65 33 Z', plume);
    svg += drawFace(rng, face, CX, 64, 72, 7, '#e8f0e0', sable, sable, plate, sable, 2.5);
    return wrap(svg, bg);
  },

  Vampire(rng, bg, face) {
    const coat = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#1a0a14', '#2a0a0a', '#0a0a2a', '#140a20']);
    const skin = pick(rng, ['#e8d8e8', '#d4c4d0', '#c8b8c4']);
    const blood = pick(rng, ['#cc1a1a', '#aa0a2a', '#cc3a3a']);
    const cape  = lerpColor(coat, blood, 0.15);
    // dramatic cape sweep
    let svg = path('M 10 120 Q 20 70 60 68 Q 100 70 110 120 Z', cape);
    svg += path('M 28 120 L 34 78 Q 60 71 86 78 L 92 120 Z', coat);
    // high collar
    svg += path('M 38 76 L 28 60 L 38 68 L 60 64 L 82 68 L 92 60 L 82 76 Z', cape);
    // head
    svg += circle(CX, 61, 22, skin);
    // slick dark hair
    svg += path('M 38 61 Q 38 36 60 33 Q 82 36 82 61 Q 70 40 60 38 Q 50 40 38 61 Z', '#1a0a14');
    // face — fangs mouth is drawn separately; honour overrides for eyes/brows
    svg += drawFace(rng, { mouth: 'fangs', ...face }, CX, 62, 72, 7, '#fff', blood, '#1a0a14', blood, coat, 4);
    return wrap(svg, bg);
  },

  Angel(rng, bg, face) {
    const robe  = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#f4f0e8', '#e8f0f8', '#f8f0f0', '#f0f4e0']);
    const skin  = pick(rng, ['#f8e8d8', '#f0dcc8', '#e8d0b8']);
    const wing  = pick(rng, ['#f8f4e8', '#e8f4f8', '#f8f0e8']);
    const glow  = pick(rng, ['#ffd870', '#80d8ff', '#ffc0c8', '#c0ffc0']);
    // wings
    let svg = path('M 60 72 Q 10 55 8 25 Q 24 40 40 52 Q 20 30 38 18 Q 52 32 60 48 Z', wing);
    svg += path('M 60 72 Q 110 55 112 25 Q 96 40 80 52 Q 100 30 82 18 Q 68 32 60 48 Z', wing);
    // robe body
    svg += path('M 32 120 Q 32 80 60 76 Q 88 80 88 120 Z', robe);
    // head
    svg += circle(CX, 61, 22, skin);
    // halo
    svg += `<ellipse cx="${CX}" cy="36" rx="18" ry="5" fill="none" stroke="${glow}" stroke-width="3.5" opacity="0.9"/>`;
    svg += `<ellipse cx="${CX}" cy="36" rx="18" ry="5" fill="${glow}" opacity="0.15"/>`;
    svg += drawFace(rng, face, CX, 63, 72, 7, '#fff', '#334466', lerpColor(skin, '#000', 0.35), '#a07060', '#888', 3.5);
    return wrap(svg, bg);
  },

  Dragon(rng, bg, face) {
    const scale = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#8a2020', '#204a8a', '#206a20', '#6a2080', '#7a5020']);
    const belly = pick(rng, ['#d4b08a', '#c8a070', '#b89060']);
    const eye   = pick(rng, ['#ffd700', '#ff6020', '#20ff60']);
    // wings
    let svg = path('M 60 70 Q 5 45 2 10 Q 20 30 38 55 Z', lerpColor(scale, '#000', 0.2));
    svg += path('M 60 70 Q 115 45 118 10 Q 100 30 82 55 Z', lerpColor(scale, '#000', 0.2));
    // body / neck
    svg += ellipse(CX, 80, 30, 22, scale);
    svg += ellipse(CX, 60, 22, 28, scale);
    svg += ellipse(CX, 72, 16, 10, belly);
    // snout
    svg += ellipse(CX, 50, 14, 9, scale);
    svg += ellipse(CX, 47, 6, 3, belly);
    // nostrils
    svg += circle(CX - 4, 45, 2, '#1a1a1a');
    svg += circle(CX + 4, 45, 2, '#1a1a1a');
    // dragon uses slit eyes always; drawFace handles 'slit' variant
    svg += drawFace(rng, { eyes: 'slit', mouth: 'open', ...face }, CX, 58, 67, 9, '#fff', eye, lerpColor(scale, '#000', 0.3), belly, lerpColor(scale, '#000', 0.4), 5);
    // horns
    svg += path('M 45 42 L 38 22 L 50 38 Z', lerpColor(scale, '#fff', 0.1));
    svg += path('M 75 42 L 82 22 L 70 38 Z', lerpColor(scale, '#fff', 0.1));
    return wrap(svg, bg);
  },

  Beast(rng, bg, face) {
    const fur   = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#8a6040', '#6a4020', '#4a3820', '#7a5a30', '#9a7a50']);
    const dark  = lerpColor(fur, '#1a1a1a', 0.5);
    const muzzle = lerpColor(fur, '#f0dcc0', 0.4);
    // broad shoulders
    let svg = ellipse(CX, 90, 38, 22, fur);
    // head — large predator
    svg += circle(CX, 60, 28, fur);
    svg += ellipse(CX, 68, 16, 10, muzzle);
    // brow ridge
    svg += path('M 34 55 Q 60 48 86 55', 'none', dark, 3);
    // ears
    svg += path('M 38 45 L 30 28 L 46 40 Z', fur);
    svg += path('M 82 45 L 90 28 L 74 40 Z', fur);
    svg += path('M 40 43 L 34 30 L 46 40 Z', muzzle);
    svg += path('M 80 43 L 86 30 L 74 40 Z', muzzle);
    // beast defaults to wide eyes + fangs
    svg += drawFace(rng, { eyes: 'wide', mouth: 'fangs', ...face }, CX, 58, 74, 10, '#f0d040', '#1a1a1a', dark, muzzle, dark, 5);
    // nose
    svg += ellipse(CX, 66, 6, 4, dark);
    svg += circle(CX - 3, 65, 1.5, '#000');
    svg += circle(CX + 3, 65, 1.5, '#000');
    return wrap(svg, bg);
  },

  Shaman(rng, bg, face) {
    const vest  = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#7a4a20', '#5a6a20', '#4a3a70', '#6a3040']);
    const skin  = pick(rng, ['#c8956a', '#a06040', '#d4a870', '#7a4828']);
    const paint = pick(rng, ['#c83030', '#3080c8', '#30a830', '#c8a030']);
    const bone  = '#e8e0c8';
    // hide vest
    let svg = path('M 30 120 Q 32 80 60 76 Q 88 80 90 120 Z', vest);
    // bone necklace
    for (let i = 0; i < 5; i++) {
      svg += circle(CX - 16 + i * 8, 78 + (i % 2) * 3, 3, bone);
    }
    // head
    svg += circle(CX, 62, 22, skin);
    // war paint stripes across face
    svg += rect(34, 58, 52, 6, paint, 2, 'opacity="0.55"');
    // feathers in hair
    for (let i = 0; i < 3; i++) {
      const fx = 46 + i * 10;
      svg += path(`M ${fx} 42 Q ${fx - 3} 28 ${fx + 1} 18 Q ${fx + 5} 28 ${fx + 4} 42 Z`, pick(rng, [paint, '#e8c840', '#50a850']));
    }
    svg += ellipse(CX, 50, 20, 12, skin);
    svg += drawFace(rng, face, CX, 63, 72, 7, '#fff', '#2a1a10', lerpColor(skin, '#000', 0.45), '#5a3010', paint, 3.5);
    return wrap(svg, bg);
  },

  Druid(rng, bg, face) {
    const robe  = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#3a5a2a', '#4a6a30', '#2a4a1a', '#5a7a3a']);
    const skin  = pick(rng, ['#e8d0a8', '#d4b888', '#c0a068']);
    const leaf  = pick(rng, ['#408830', '#50a840', '#306820', '#60b050']);
    // leafy robe
    let svg = path('M 28 120 Q 30 80 60 76 Q 90 80 92 120 Z', robe);
    for (let i = 0; i < 5; i++) {
      const lx = 34 + rng() * 52;
      const ly = 82 + rng() * 30;
      svg += path(`M ${lx} ${ly} Q ${lx + 5} ${ly - 8} ${lx + 10} ${ly} Q ${lx + 5} ${ly + 3} ${lx} ${ly} Z`, leaf, 'none', 0);
    }
    // head
    svg += circle(CX, 61, 22, skin);
    // ivy crown
    svg += `<circle cx="${CX}" cy="43" r="20" fill="none" stroke="${leaf}" stroke-width="5" opacity="0.7"/>`;
    for (let i = 0; i < 4; i++) {
      const bx = CX - 18 + i * 12;
      svg += circle(bx, 40 + (i % 2) * 5, 3.5, '#c83020', 'opacity="0.9"');
    }
    svg += drawFace(rng, face, CX, 63, 72, 7, '#fff', '#1a2a10', lerpColor(skin, '#000', 0.4), '#5a3010', leaf, 3.5);
    return wrap(svg, bg);
  },

  Merfolk(rng, bg, face) {
    const scale = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#1a6a8a', '#1a8a6a', '#1a4a8a', '#3a6aa0']);
    const skin  = pick(rng, ['#a8d8d0', '#88c8c0', '#c0e0d8', '#78b8b0']);
    const fin   = pick(rng, ['#0a3a6a', '#0a5a4a', '#0a2a5a']);
    const gem   = pick(rng, ['#a0d8f8', '#a0f8d8', '#d8a0f8']);
    // tail
    let svg = path('M 35 90 Q 60 82 85 90 L 90 120 Q 75 108 60 105 Q 45 108 30 120 Z', scale);
    // tail fin
    svg += path('M 38 116 Q 30 130 20 124 Q 32 118 38 120 Z', fin);
    svg += path('M 82 116 Q 90 130 100 124 Q 88 118 82 120 Z', fin);
    // upper body
    svg += ellipse(CX, 82, 22, 12, scale);
    // head
    svg += circle(CX, 61, 22, skin);
    // flowing hair / fins
    svg += path('M 38 58 Q 26 80 24 108', fin, 'none', 0);
    svg += path('M 82 58 Q 94 80 96 108', fin, 'none', 0);
    svg += ellipse(CX, 52, 22, 12, fin, 'opacity="0.7"');
    // gem forehead
    svg += path('M 56 44 L 60 38 L 64 44 L 60 48 Z', gem);
    svg += drawFace(rng, { eyes: 'almond', ...face }, CX, 63, 72, 7, '#d0f8ff', '#003040', fin, '#006080', fin, 4);
    return wrap(svg, bg);
  },

  Demon(rng, bg, face) {
    const hide  = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#3a0a0a', '#1a0a3a', '#2a0a1a', '#0a1a3a']);
    const glow  = pick(rng, ['#ff2020', '#ff6000', '#cc00cc', '#ff0060']);
    const horn  = lerpColor(hide, '#000', 0.3);
    // wings
    let svg = path('M 60 72 Q 4 50 2 10 Q 18 40 40 58 Q 16 28 36 14 Q 50 34 60 52 Z', horn);
    svg += path('M 60 72 Q 116 50 118 10 Q 102 40 80 58 Q 104 28 84 14 Q 70 34 60 52 Z', horn);
    // body
    svg += path('M 28 120 L 32 78 Q 60 68 88 78 L 92 120 Z', hide);
    svg += ellipse(CX, 82, 22, 8, lerpColor(hide, glow, 0.1));
    // head
    svg += circle(CX, 61, 23, hide);
    // horns
    svg += path('M 46 45 L 36 22 L 52 40 Z', horn);
    svg += path('M 74 45 L 84 22 L 68 40 Z', horn);
    // demon: hollow/star eyes + open/fangs mouth by default
    svg += drawFace(rng, { eyes: 'hollow', mouth: 'open', ...face }, CX, 61, 72, 8, '#1a0808', glow, glow, glow, glow, 4);
    return wrap(svg, bg);
  },

  Spirit(rng, bg, face) {
    const mist  = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#c0d0f8', '#d0c8f8', '#c8f0f0', '#f0d8f8']);
    const core  = pick(rng, ['#e8f0ff', '#f0e8ff', '#e8ffff', '#fff0ff']);
    const trail = lerpColor(mist, bg, 0.5);
    // wispy trail
    let svg = path('M 48 90 Q 30 105 20 120 L 50 120 Q 55 108 60 100 Q 65 108 70 120 L 100 120 Q 90 105 72 90 Z', trail, 'none', 0);
    // translucent body
    svg += `<ellipse cx="${CX}" cy="75" rx="24" ry="28" fill="${mist}" opacity="0.65"/>`;
    svg += `<ellipse cx="${CX}" cy="65" rx="22" ry="24" fill="${mist}" opacity="0.75"/>`;
    // face region
    svg += `<circle cx="${CX}" cy="62" r="20" fill="${core}" opacity="0.7"/>`;
    // floating wisps
    for (let i = 0; i < 4; i++) {
      const wx = 18 + rng() * 84;
      const wy = 20 + rng() * 50;
      svg += `<ellipse cx="${wx}" cy="${wy}" rx="${3 + rng() * 5}" ry="${2 + rng() * 3}" fill="${mist}" opacity="${0.2 + rng() * 0.3}"/>`;
    }
    // spirit: star or hollow eyes, flat/smile mouth
    svg += drawFace(rng, { eyes: 'star', mouth: 'flat', ...face }, CX, 61, 71, 7, mist, '#334488', '#334488', '#334488', mist, 3);
    return wrap(svg, bg);
  },

  Cat(rng, bg, face) {
    const fur    = face.clothingColor ? `#${face.clothingColor}` : pick(rng, ['#c8a060', '#8a6030', '#f0e0c0', '#404040', '#d08040', '#f09060']);
    const stripe = lerpColor(fur, '#1a1a1a', 0.35);
    const eye    = pick(rng, ['#60c820', '#c8a020', '#2080c8', '#c04020']);
    const nose   = '#e87090';
    // body
    let svg = ellipse(CX, 86, 26, 20, fur);
    // tail
    svg += path('M 86 92 Q 104 80 106 64 Q 108 50 100 48 Q 102 60 96 70 Q 92 82 82 90 Z', fur);
    // head
    svg += circle(CX, 61, 26, fur);
    // stripes on forehead
    for (let i = 0; i < 3; i++) {
      svg += path(`M ${CX - 6 + i * 6} 42 Q ${CX - 5 + i * 6} 36 ${CX - 4 + i * 6} 42`, 'none', stripe, 2);
    }
    // ears
    svg += path('M 36 52 L 28 34 L 46 46 Z', fur);
    svg += path('M 84 52 L 92 34 L 74 46 Z', fur);
    svg += path('M 38 50 L 32 37 L 46 46 Z', lerpColor(fur, '#ff8080', 0.35));
    svg += path('M 82 50 L 88 37 L 74 46 Z', lerpColor(fur, '#ff8080', 0.35));
    // cat: slit eyes always; whiskers/nose drawn separately
    svg += drawFace(rng, { eyes: 'slit', ...face }, CX, 60, 73, 9, '#fff', eye, stripe, nose, stripe, 3.5);
    // nose triangle + whiskers on top of face
    svg += path(`M ${CX - 3} 68 L ${CX} 71 L ${CX + 3} 68 Z`, nose);
    for (let i = 0; i < 3; i++) {
      svg += `<line x1="${CX - 4}" y1="${69 + i * 2}" x2="${CX - 18 + i}" y2="${68 + i * 2}" stroke="${stripe}" stroke-width="1" opacity="0.7"/>`;
      svg += `<line x1="${CX + 4}" y1="${69 + i * 2}" x2="${CX + 18 - i}" y2="${68 + i * 2}" stroke="${stripe}" stroke-width="1" opacity="0.7"/>`;
    }
    return wrap(svg, bg);
  },
};

// ── Public API ───────────────────────────────────────────────────────────────

export interface TransformOptions {
  /** Mirror horizontally */
  flip?: boolean;
  /** Scale percent, 50–150. 100 = no change. */
  scale?: number;
  /** Rotation degrees, -30 to 30. 0 = no change. */
  rotate?: number;
}

/**
 * Render a custom MTG class avatar as an SVG string.
 *
 * @param creatureType    - One of the 20 MTG creature classes
 * @param seed            - Arbitrary string; same seed → same avatar
 * @param backgroundColor - 6-char hex (no #). Defaults to the class's thematic colour.
 * @param face            - Optional face feature overrides; unset features are PRNG-chosen.
 * @param transform       - Optional flip/scale/rotate applied to the character group.
 */
export function renderMtgAvatarSvg(
  creatureType: MtgCreatureType,
  seed: string,
  backgroundColor = 'e5e7eb',
  face: FaceOptions = {},
  transform: TransformOptions = {},
): string {
  const rng = mulberry32(hashSeed(seed + creatureType));
  const renderer = RENDERERS[creatureType];
  let svg = renderer(rng, `#${backgroundColor}`, face);

  const { flip = false, scale = 100, rotate = 0 } = transform;
  if (!flip && scale === 100 && rotate === 0) return svg;

  // Build SVG transform string — applied to a <g> wrapping the character
  // content (everything after the background rect).
  // All transforms pivot around the canvas centre (CX, H/2).
  const cx = W / 2;
  const cy = H / 2;
  const parts: string[] = [];
  if (flip)        parts.push(`translate(${W} 0) scale(-1 1)`);
  if (scale !== 100) parts.push(`translate(${cx} ${cy}) scale(${scale / 100}) translate(${-cx} ${-cy})`);
  if (rotate !== 0)  parts.push(`rotate(${rotate} ${cx} ${cy})`);

  const xform = parts.join(' ');

  // The SVG from renderer() ends with </svg>. We insert a wrapping <g> around
  // the character content (i.e. after the background <rect …/> element).
  // Find the end of the first element after the opening <svg> tag — the bg rect.
  const bgEnd = svg.indexOf('/>') + 2; // end of <rect ... />
  const svgClose = svg.lastIndexOf('</svg>');
  const inner = svg.slice(bgEnd, svgClose);
  const bgRect = svg.slice(svg.indexOf('<rect'), bgEnd);
  const svgOpen = svg.slice(0, svg.indexOf('<rect'));

  return (
    svgOpen +
    bgRect +
    `<g transform="${xform}">` +
    inner +
    `</g>` +
    `</svg>`
  );
}
