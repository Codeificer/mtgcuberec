import { NextRequest, NextResponse } from 'next/server';
import {
  renderMtgAvatarSvg,
  EYEBROW_VARIANTS, EYE_VARIANTS, GLASSES_VARIANTS, MOUTH_VARIANTS,
  type FaceOptions, type TransformOptions, type EyebrowVariant, type EyeVariant,
  type GlassesVariant, type MouthVariant,
} from '@/lib/avatar-svg';
import type { MtgCreatureType } from '@/lib/mtg-avatars';

const VALID_CLASSES = new Set<string>([
  'Wizard','Warrior','Human','Elf','Zombie','Goblin','Soldier',
  'Cleric','Rogue','Knight','Vampire','Angel','Dragon','Beast',
  'Shaman','Druid','Merfolk','Demon','Spirit','Cat',
]);

export async function GET(
  request: NextRequest,
  { params }: { params: { class: string } },
) {
  const creatureType = params.class;

  if (!VALID_CLASSES.has(creatureType)) {
    return new NextResponse('Unknown class', { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const seed = searchParams.get('seed') ?? creatureType;
  const bg   = (searchParams.get('backgroundColor') ?? 'e5e7eb').replace(/^#/, '');

  // Optional face feature overrides — validated against known variants
  const face: FaceOptions = {};
  const eb = searchParams.get('eyebrows');
  const ey = searchParams.get('eyes');
  const gl = searchParams.get('glasses');
  const mo = searchParams.get('mouth');
  const cc = searchParams.get('clothingColor');
  if (eb && (EYEBROW_VARIANTS as readonly string[]).includes(eb)) face.eyebrows = eb as EyebrowVariant;
  if (ey && (EYE_VARIANTS     as readonly string[]).includes(ey)) face.eyes     = ey as EyeVariant;
  if (gl && (GLASSES_VARIANTS as readonly string[]).includes(gl)) face.glasses  = gl as GlassesVariant;
  if (mo && (MOUTH_VARIANTS   as readonly string[]).includes(mo)) face.mouth    = mo as MouthVariant;
  if (cc && /^[0-9a-fA-F]{6}$/.test(cc))                         face.clothingColor = cc;

  // Optional geometric transforms
  const transform: TransformOptions = {};
  if (searchParams.get('flip') === 'true') transform.flip = true;
  const scaleParam = searchParams.get('scale');
  if (scaleParam !== null) {
    const s = parseInt(scaleParam, 10);
    if (!isNaN(s) && s >= 50 && s <= 150) transform.scale = s;
  }
  const rotateParam = searchParams.get('rotate');
  if (rotateParam !== null) {
    const r = parseInt(rotateParam, 10);
    if (!isNaN(r) && r >= -30 && r <= 30) transform.rotate = r;
  }

  const svg = renderMtgAvatarSvg(
    creatureType as MtgCreatureType,
    seed,
    bg,
    face,
    transform,
  );

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      // Don't cache — transforms are part of the URL, but varying params need fresh responses
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
