// Deterministic Mustang coat variants and foal coat genetics (port addition).
// Uses stock Petz 256-color palette ramps so horses match classic Petz lighting, outlines, and textures.
// Zero shared-RNG draws: uses an independent NativeRandom seeded from the pet's own seed.
import { NativeRandom } from './goal-selection.js';

export const HORSE_COAT_PRESETS = Object.freeze([
  Object.freeze({
    id: 'classic',
    label: 'Classic Bay',
    palette: null,
    bodyColor: 53,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 27,
    muzzleColor: 34,
    eyelidColor: 53,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'sun',
    label: 'Sorrel',
    palette: null,
    bodyColor: 83,
    bodyOutline: 244,
    maneColor: 64,
    hoofColor: 45,
    muzzleColor: 85,
    eyelidColor: 83,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'oak',
    label: 'Seal Bay',
    palette: null,
    bodyColor: 95,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 27,
    muzzleColor: 34,
    eyelidColor: 95,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'chestnut',
    label: 'Chestnut',
    palette: null,
    bodyColor: 63,
    bodyOutline: 244,
    maneColor: 66,
    hoofColor: 46,
    muzzleColor: 65,
    eyelidColor: 63,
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
    hoofColor: 27,
    muzzleColor: 34,
    eyelidColor: 44,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'grullo',
    label: 'Grullo',
    palette: null,
    bodyColor: 24,
    bodyOutline: 244,
    maneColor: 36,
    hoofColor: 27,
    muzzleColor: 34,
    eyelidColor: 24,
    textureBody: 0,
    textureMane: 1,
    markingsAllowed: true,
  }),
  Object.freeze({
    id: 'black',
    label: 'Black',
    palette: null,
    bodyColor: 35,
    bodyOutline: 244,
    maneColor: 37,
    hoofColor: 27,
    muzzleColor: 34,
    eyelidColor: 35,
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
export function horseCoatSeed({ coatId = 'classic', marking = 'none', variant = 0 } = {}) {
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

function shiftRampShade(idx, targetBase) {
  const shade = ((idx % 10) - 3);
  const band = targetBase - (targetBase % 10);
  const clamped = Math.max(0, Math.min(9, (targetBase % 10) + shade));
  return band + clamped;
}

// Recolor Mustang LNZ text for the chosen stock-palette coat preset and facial/leg markings.
export function applyHorseCoatToLnz(lnzText, choice) {
  const spec = typeof choice === 'string'
    ? HORSE_COAT_PRESETS.find(c => c.id === choice)
    : choice?.coat ?? null;
  if (!spec) return lnzText;
  const marking = typeof choice === 'object' && choice?.marking ? choice.marking : 'none';
  const showStar = marking === 'star' || marking === 'blaze' || marking === 'star_and_socks';
  const showBlaze = marking === 'blaze';
  const showSocks = marking === 'socks' || marking === 'star_and_socks';

  const lines = lnzText.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let section = '';
  let ballIndex = 0;
  let addedIndex = 0;
  let hasPalette = false;
  const addedIndexBase = 67;

  const isBayBase = spec.id === 'classic';
  const isPointBase = new Set([0, 1, 34, 35, 63, 64]);
  const isSockBase = new Set([34, 35]);
  const isHoofBase = new Set([22, 23, 41, 42]);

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
      if (spec.palette && trimmed) out.push(spec.palette);
      continue;
    }
    if (section === '256 eyelid color' && /^\s*\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      toks[0] = String(spec.eyelidColor);
      out.push(toks.join(' '));
      continue;
    }
    if (section === 'paint ballz' && /^\s*\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      const baseBall = Number(toks[0]);
      if (baseBall === 24 && !showStar) continue;
      if (baseBall === 40 && !showBlaze) continue;
      out.push(raw);
      continue;
    }
    if (section === 'ballz info' && /^\s*-?\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      const b = ballIndex++;
      if (toks.length >= 8) {
        const col = Number(toks[0]);
        if (showSocks && isSockBase.has(b)) {
          toks[0] = '10';
          out.push(toks.join(' '));
          continue;
        }
        if (!isBayBase) {
          if (b >= 43 && b <= 48) toks[0] = String(spec.maneColor);
          else if (b === 9 || b === 11) toks[0] = String(spec.maneColor);
          else if (isHoofBase.has(b)) toks[0] = String(spec.hoofColor);
          else if (b === 7 || b === 30 || b === 31) toks[0] = String(spec.muzzleColor);
          else if (isPointBase.has(b)) toks[0] = String(spec.maneColor);
          else if (col >= 50 && col <= 59) toks[0] = String(shiftRampShade(col, spec.bodyColor));
        }
        out.push(toks.join(' '));
        continue;
      }
    }
    if (section === 'add ball' && /^\s*-?\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      const absBall = addedIndexBase + addedIndex++;
      if (toks.length >= 14) {
        const parent = Number(toks[0]);
        const col = Number(toks[4]);
        // Front fetlock add balls (parent 63/64) become white socks when socks are enabled.
        if (showSocks && (parent === 63 || parent === 64)) {
          toks[4] = '10';
          out.push(toks.join(' '));
          continue;
        }
        if (!isBayBase) {
          if (col === 36) toks[4] = String(spec.maneColor);
          else if (col === 30 || col === 32) toks[4] = String(spec.hoofColor);
          else if (col === 35 && (parent === 63 || parent === 64)) toks[4] = String(spec.maneColor);
          else if (col >= 50 && col <= 59) toks[4] = String(shiftRampShade(col, spec.bodyColor));
        }
        out.push(toks.join(' '));
        continue;
      }
      void absBall;
    }
    if (!isBayBase && section === 'linez' && /^\s*\d+/.test(raw)) {
      const toks = raw.trim().split(/\s+/);
      if (toks.length >= 4 && Number(toks[3]) === 36) {
        toks[3] = String(spec.maneColor);
        out.push(toks.join(' '));
        continue;
      }
      if (toks.length >= 4 && (Number(toks[3]) === 30 || Number(toks[3]) === 32)) {
        toks[3] = String(spec.hoofColor);
        out.push(toks.join(' '));
        continue;
      }
    }
    out.push(raw);
  }

  let result = out.join('\n');
  if (spec.palette && !hasPalette) {
    result = result.replace('[Texture List]', `[Palette]\n${spec.palette}\n\n[Texture List]`);
  }
  return result;
}

// Deterministic foal coat inheritance from sire and dam coat codes / breed seeds.
export function breedHorseCoatSeed(sireSeed, damSeed, foalSeed) {
  const rng = new NativeRandom(((foalSeed >>> 0) ^ (sireSeed >>> 0) ^ 0x464f414c) >>> 0);
  for (let i = 0; i < 4; i++) rng.next();
  const draw = () => rng.next() >> 2;
  const sire = horseAdoptionChoice(sireSeed);
  const dam = horseAdoptionChoice(damSeed);
  const roll = draw() % 100;
  let coat;
  if (roll < 42) coat = sire.coat;
  else if (roll < 84) coat = dam.coat;
  else coat = HORSE_COAT_PRESETS[draw() % HORSE_COAT_PRESETS.length];
  const mRoll = draw() % 100;
  const marking = mRoll < 40 ? sire.marking : mRoll < 80 ? dam.marking : HORSE_MARKINGS[draw() % HORSE_MARKINGS.length];
  return horseCoatSeed({ coatId: coat.id, marking, variant: draw() & 0xfffff });
}
