// Deterministic Mustang coat variants and foal coat genetics (port addition).
// Zero shared-RNG draws: uses an independent NativeRandom seeded from the pet's own seed.
import { NativeRandom } from './goal-selection.js';

export const HORSE_COAT_PRESETS = Object.freeze([
  Object.freeze({
    id: 'sun',
    label: 'Sun Bay',
    palette: 'MBaySun',
    bodyColor: 53,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 38,
    muzzleColor: 35,
    eyelidColor: 53,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'oak',
    label: 'Oak Bay',
    palette: 'MBayOak',
    bodyColor: 53,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 38,
    muzzleColor: 35,
    eyelidColor: 53,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'classic',
    label: 'Classic Bay',
    palette: null,
    bodyColor: 53,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 38,
    muzzleColor: 35,
    eyelidColor: 53,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'chestnut',
    label: 'Chestnut',
    palette: null,
    bodyColor: 64,
    bodyOutline: 244,
    maneColor: 63,
    hoofColor: 44,
    muzzleColor: 65,
    eyelidColor: 64,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'buckskin',
    label: 'Buckskin',
    palette: null,
    bodyColor: 44,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 38,
    muzzleColor: 35,
    eyelidColor: 44,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'grullo',
    label: 'Grullo',
    palette: null,
    bodyColor: 25,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 38,
    muzzleColor: 27,
    eyelidColor: 25,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'black',
    label: 'Black',
    palette: null,
    bodyColor: 36,
    bodyOutline: 244,
    maneColor: 38,
    hoofColor: 39,
    muzzleColor: 34,
    eyelidColor: 36,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
]);

export const HORSE_MARKINGS = Object.freeze([
  'none',
  'star',
  'blaze',
  'socks',
  'star_and_socks',
]);

// Coat code encoding: bit 30 set, bits 24..27 coat preset index (0..15),
// bits 20..23 marking index (0..15), bits 0..19 variant.
export function horseCoatSeed({ coatId = 'sun', marking = 'none', variant = 0 } = {}) {
  const coatIndex = HORSE_COAT_PRESETS.findIndex(c => c.id === coatId);
  if (coatIndex < 0 || coatIndex > 15) throw new Error(`Unknown horse coat: ${coatId}`);
  const markIndex = HORSE_MARKINGS.indexOf(marking);
  if (markIndex < 0 || markIndex > 15) throw new Error(`Unknown horse marking: ${marking}`);
  const v = variant & 0xfffff;
  return (0x40000000 | (coatIndex << 24) | (markIndex << 20) | v) >>> 0;
}

export function decodeHorseCoatSeed(seed) {
  if (!Number.isInteger(seed)) return null;
  const u = seed >>> 0;
  if ((u >>> 30) !== 1) return null;
  const coatIndex = (u >>> 24) & 0x0f;
  const markIndex = (u >>> 20) & 0x0f;
  const coat = HORSE_COAT_PRESETS[coatIndex];
  const marking = HORSE_MARKINGS[markIndex];
  if (!coat || !marking) return null;
  return { coat, marking, variant: u & 0xfffff };
}

export const isHorseCoatSeed = seed => decodeHorseCoatSeed(seed) !== null;

export function horseAdoptionChoice(seed) {
  if (isHorseCoatSeed(seed)) return decodeHorseCoatSeed(seed);
  const rng = new NativeRandom(((seed >>> 0) ^ 0x484f5253) >>> 0);
  for (let i = 0; i < 4; i++) rng.next();
  const draw = () => rng.next() >> 2;
  const coat = HORSE_COAT_PRESETS[draw() % HORSE_COAT_PRESETS.length];
  const marking = HORSE_MARKINGS[draw() % HORSE_MARKINGS.length];
  const variant = draw() & 0xfffff;
  return { coat, marking, variant, seed: horseCoatSeed({ coatId: coat.id, marking, variant }) };
}

// Re-color Mustang LNZ text for the chosen coat preset and optional facial/leg markings.
export function applyHorseCoatToLnz(lnzText, choice) {
  const spec = typeof choice === 'string'
    ? HORSE_COAT_PRESETS.find(c => c.id === choice)
    : choice?.coat ?? null;
  if (!spec) return lnzText;
  const marking = typeof choice === 'object' && choice?.marking ? choice.marking : 'none';

  const lines = lnzText.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let section = '';
  let ballIndex = 0;
  let hasPalette = false;
  const addedIndexBase = 67;
  let addedIndex = 0;

  const isAuthoredBay = spec.id === 'sun' || spec.id === 'oak' || spec.id === 'classic';
  const shiftShade = (idx, targetBase) => {
    const shade = (idx - 50) % 10;
    return targetBase - (targetBase % 10) + shade;
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      section = trimmed.slice(1, -1).toLowerCase();
      if (section === 'ballz info') ballIndex = 0;
      if (section === 'add ball') addedIndex = 0;
      if (section === 'palette') {
        hasPalette = true;
        if (!spec.palette) continue;
      }
      out.push(raw);
      continue;
    }
    if (section === 'palette') {
      if (spec.palette && trimmed) {
        out.push(spec.palette);
      }
      continue;
    }
    if (!isAuthoredBay && section === '256 eyelid color' && /^\s*\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      toks[0] = String(spec.eyelidColor);
      out.push(toks.join(' '));
      continue;
    }
    if (section === 'ballz info' && /^\s*-?\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      const b = ballIndex++;
      if (toks.length >= 8) {
        const col = Number(toks[0]);
        const isSock = (marking === 'socks' || marking === 'star_and_socks') && [63, 64, 34, 35].includes(b);
        if (isSock) {
          toks[0] = '15';
          out.push(toks.join(' '));
          continue;
        }
        if (!isAuthoredBay) {
          if (b >= 43 && b <= 48) toks[0] = String(spec.maneColor);
          else if (col >= 50 && col <= 59) toks[0] = String(shiftShade(col, spec.bodyColor));
        }
        out.push(toks.join(' '));
        continue;
      }
    }
    if (section === 'add ball' && /^\s*-?\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      const absBall = addedIndexBase + addedIndex++;
      if (!isAuthoredBay && toks.length >= 14) {
        const col = Number(toks[4]);
        if (absBall >= 228 && absBall <= 343) toks[4] = String(spec.maneColor);
        else if (col >= 50 && col <= 59) toks[4] = String(shiftShade(col, spec.bodyColor));
        out.push(toks.join(' '));
        continue;
      }
    }
    out.push(raw);
  }

  // Insert [Palette] right after [Breed Name] when requested and absent.
  if (spec.palette && !hasPalette) {
    const idx = out.findIndex(line => line.trim().toLowerCase() === '[breed name]');
    if (idx >= 0) {
      out.splice(idx + 2, 0, '', '[Palette]', spec.palette);
    }
  }

  // Add subtle forehead star or blaze paintball on head ball 24 when selected.
  const paintLines = [];
  if (marking === 'star' || marking === 'star_and_socks') {
    paintLines.push('24 22 0 -0.25 -0.92 15 -1 0 -1 -1 -1 0');
  } else if (marking === 'blaze') {
    paintLines.push('24 26 0 -0.35 -0.88 15 -1 0 -1 -1 -1 0');
    paintLines.push('24 22 0 -0.05 -0.95 15 -1 0 -1 -1 -1 0');
    paintLines.push('37 28 0 -0.20 -0.92 15 -1 0 -1 -1 -1 0');
  }
  if (paintLines.length) {
    const paintIdx = out.findIndex(line => line.trim().toLowerCase() === '[paint ballz]');
    if (paintIdx >= 0) {
      out.splice(paintIdx + 1, 0, ...paintLines);
    } else {
      const insertBefore = out.findIndex(line => line.trim().toLowerCase() === '[horse tail]');
      const block = ['[Paint Ballz]', ...paintLines, ''];
      if (insertBefore >= 0) out.splice(insertBefore, 0, ...block);
      else out.push('', ...block);
    }
  }

  return out.join('\n');
}
