// Pure, DOM-free breed transfer and breed packaging module for Breed Converter.
// Handles Petz 4/5/Reframed .pet and .pet.json saves, lossless LNZ section edits,
// cross-skeleton joint mapping, attachment cleanup, dynamic hair-chain extraction,
// and reframed-breed-v1 (.breed.json / .breed.zip) export.
import { writeReframedZip } from '../../shared/reframed-package-zip.js';
import { readCStringCp1252, writeCStringCp1252, splitLnzBytes, joinLnzLines } from '../../shared/reframed-byte-rle.js';
import { PETZ_SPECIES, PETZ_ENGINE_TYPES } from '../species.js';
import { NATIVE_BREED_CODE_EVIDENCE } from '../native-breed-code-evidence.js';
import { NATIVE_AFFINITY_LOOKS_PAIRS, NATIVE_AFFINITY_LOOKS_EAR_TIPS } from '../native-affinity-looks.js';
import { inspectPetAppearance, PET_HEADER_BYTES, replacePetLnz } from '../pet-save.js';
import {
  compileReframedPetToBinary,
  decompilePetSaveToReframedObject,
  isReframedPetSaveBytes,
} from '../reframed-pet-save.js';
import { REFRAMED_BREED_FORMAT, REFRAMED_BREED_MANIFEST } from '../reframed-breed-format.js';

const encoder = new TextEncoder();
const win1252 = new TextDecoder('windows-1252');
const CHECKSUM_OFFSET = 0x31c;
const PAYLOAD_CHECKSUM_OFFSET = 0x31e;
const PICTURE_MARKER = encoder.encode('PFMAGICPETZIII\0');

const CAT_TAIL_BALLS = new Set([43, 44, 45, 46, 47, 48]);
const DOG_TAIL_BALLS = new Set([57, 58, 59, 60, 61, 62]);

// Default sound list path and stock base LNZ metadata per species key.
export const CONVERTER_SPECIES_DEFAULTS = Object.freeze({
  catz: Object.freeze({ lnzSpecies: 1, sounds: '\\ptzfiles\\cat\\ca\\casnd.txt', defaultParent: 'Calico.cat', tailBase: [43, 44, 45, 46, 47, 48], neck: 36, head: 24, chest: 6, butt: 3 }),
  dogz: Object.freeze({ lnzSpecies: 2, sounds: '\\ptzfiles\\dog\\sc\\scsnd.txt', defaultParent: 'Scottie.dog', tailBase: [57, 58, 59, 60, 61, 62], neck: 54, head: 52, chest: 50, butt: 49 }),
  pigz: Object.freeze({ lnzSpecies: 2, sounds: '\\ptzfiles\\dog\\pg\\pgsnd.txt', defaultParent: 'Pig.dog', tailBase: [57, 58, 59, 60, 61, 62], neck: 54, head: 52, chest: 50, butt: 49 }),
  bunnyz: Object.freeze({ lnzSpecies: 1, sounds: '\\ptzfiles\\cat\\bn\\bnsnd.txt', defaultParent: 'Bunny.cat', tailBase: [43, 44, 45, 46, 47, 48], neck: 36, head: 24, chest: 6, butt: 3 }),
  horsez: Object.freeze({ lnzSpecies: 3, sounds: '\\ptzfiles\\horse\\horsesnd.txt', defaultParent: 'Tabby.cat', tailBase: [43, 44, 45, 46, 47, 48], neck: 36, head: 24, chest: 6, butt: 3, dynamicHair: true }),
});

export function speciesEntry(keyOrAnimal) {
  return PETZ_SPECIES.find(s => s.key === keyOrAnimal || s.animal === keyOrAnimal) ?? null;
}

export function stockBreedsForSpecies(key) {
  const row = speciesEntry(key);
  if (!row) return [];
  if (row.breed) {
    const match = NATIVE_BREED_CODE_EVIDENCE.find(b => b.name.toLowerCase() === (row.breed + '.' + row.engine).toLowerCase());
    return match ? [{ name: row.breed, fileName: row.breed + row.extension, parent: match.name, id: match.id }] : [];
  }
  if (row.port) {
    return [{ name: 'Mustang', fileName: 'Mustang' + row.extension, parent: CONVERTER_SPECIES_DEFAULTS[row.key]?.defaultParent ?? 'Tabby.cat', id: 1033, port: true }];
  }
  const suffix = '.' + row.engine;
  return NATIVE_BREED_CODE_EVIDENCE
    .filter(b => b.name.toLowerCase().endsWith(suffix) && !(b.flags & 8))
    .map(b => ({ name: b.name.slice(0, -4), fileName: b.name, parent: b.name, id: b.id }));
}

export function pickUnusedBreedId(extraTaken = []) {
  const taken = new Set(NATIVE_BREED_CODE_EVIDENCE.map(b => b.id));
  for (const id of extraTaken) if (Number.isInteger(id)) taken.add(id);
  for (let id = 1040; id <= 32767; id++) if (!taken.has(id)) return id;
  for (let id = 1; id < 1040; id++) if (!taken.has(id)) return id;
  throw new Error('No unused breed ID is available.');
}

function sum16(bytes) {
  let s = 0;
  for (let i = 0; i < bytes.length; i++) s += bytes[i];
  return s & 0xffff;
}

function findSinglePictureMarker(bytes) {
  let found = -1;
  for (let at = PET_HEADER_BYTES; at <= bytes.length - PICTURE_MARKER.length; at++) {
    if (bytes[at] !== PICTURE_MARKER[0]) continue;
    let ok = true;
    for (let i = 1; i < PICTURE_MARKER.length; i++) {
      if (bytes[at + i] !== PICTURE_MARKER[i]) { ok = false; break; }
    }
    if (!ok) continue;
    if (found !== -1) throw new Error('Ambiguous picture marker in pet save.');
    found = at;
  }
  if (found < 0) throw new Error('Missing picture marker in pet save.');
  return found;
}

function normalizeBinaryPet(inputBytes) {
  if (!(inputBytes instanceof Uint8Array)) throw new TypeError('Expected Uint8Array pet bytes.');
  if (isReframedPetSaveBytes(inputBytes)) {
    return { binary: compileReframedPetToBinary(inputBytes, { target: 'source' }), fromJson: true };
  }
  return { binary: inputBytes.slice(), fromJson: false };
}

function buildSkeletonMap(fromFamily, toFamily) {
  if (fromFamily === toFamily) return null;
  const map = new Map();
  if (fromFamily === 'cat' && toFamily === 'dog') {
    for (const [c, d] of NATIVE_AFFINITY_LOOKS_PAIRS) map.set(c, d);
    for (const [c, dogs] of NATIVE_AFFINITY_LOOKS_EAR_TIPS) map.set(c, dogs[0]);
  } else if (fromFamily === 'dog' && toFamily === 'cat') {
    for (const [c, d] of NATIVE_AFFINITY_LOOKS_PAIRS) map.set(d, c);
    for (const [, dogs] of NATIVE_AFFINITY_LOOKS_EAR_TIPS) {
      const catTip = NATIVE_AFFINITY_LOOKS_EAR_TIPS.find(([, d]) => d === dogs)[0];
      for (const d of dogs) map.set(d, catTip);
    }
  }
  return map;
}

function stripComment(line) {
  const semi = line.indexOf(';');
  const slash = line.indexOf('//');
  let cut = -1;
  if (semi >= 0 && slash >= 0) cut = Math.min(semi, slash);
  else cut = semi >= 0 ? semi : slash;
  return (cut >= 0 ? line.slice(0, cut) : line).trim();
}

// Parse LNZ into ordered blocks: [{header: '[Name]'|null, key: 'name'|null, lines: [...]}].
export function parseLnzSectionsOrdered(text) {
  const eol = text.includes('\r\n') ? '\r\n' : text.includes('\r') ? '\r' : '\n';
  const rawLines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks = [];
  let current = { header: null, key: null, lines: [] };
  for (const raw of rawLines) {
    const clean = stripComment(raw);
    const match = /^\[([^\]]+)\]/.exec(clean);
    if (match) {
      if (current.header !== null || current.lines.length) blocks.push(current);
      current = { header: clean, key: match[1].toLowerCase(), lines: [] };
    } else {
      current.lines.push(raw);
    }
  }
  blocks.push(current);
  return { eol, blocks };
}

export function serializeLnzSectionsOrdered({ eol = '\r\n', blocks }) {
  const out = [];
  for (const block of blocks) {
    if (block.header !== null) out.push(block.header);
    for (const line of block.lines) out.push(line);
  }
  return out.join(eol);
}

function setSingleSectionValue(blocks, key, headerName, value) {
  const existing = blocks.find(b => b.key === key);
  if (existing) {
    const idx = existing.lines.findIndex(line => stripComment(line) !== '');
    if (idx >= 0) existing.lines[idx] = String(value);
    else existing.lines.unshift(String(value));
    return;
  }
  blocks.push({ header: `[${headerName}]`, key, lines: [String(value)] });
}

function removeSection(blocks, key) {
  for (let i = blocks.length - 1; i >= 0; i--) {
    if (blocks[i].key === key) blocks.splice(i, 1);
  }
}

// Group [Add Ball] rows by (parent, bodyArea, textureIndex) so the UI can inspect and bind parts.
export function detectAttachmentGroups(lnzText, species = 'cat') {
  const { blocks } = parseLnzSectionsOrdered(lnzText);
  const addBlock = blocks.find(b => b.key === 'add ball');
  const omitBlock = blocks.find(b => b.key === 'omissions');
  const moveBlock = blocks.find(b => b.key === 'move');
  const projBlock = blocks.find(b => b.key === 'project ball');
  const texBlock = blocks.find(b => b.key === 'texture list');
  const baseCountBlock = blocks.find(b => b.key === 'num ballz');
  const baseCount = baseCountBlock ? Number(baseCountBlock.lines.map(stripComment).find(Boolean)) || 67 : 67;
  const tailSet = species === 'dog' ? DOG_TAIL_BALLS : CAT_TAIL_BALLS;

  const textures = (texBlock?.lines ?? [])
    .map(stripComment)
    .filter(l => l && !l.startsWith('#'))
    .map(l => l.split(/\s+/)[0].split(/[\\/]/).pop());

  const omitted = new Set();
  for (const raw of omitBlock?.lines ?? []) {
    const clean = stripComment(raw);
    if (!clean || clean.startsWith('#')) continue;
    const n = Number(clean.split(/\s+/)[0]);
    if (Number.isInteger(n)) omitted.add(n);
  }
  const hiddenTailBalls = [...tailSet].filter(b => omitted.has(b));

  const groupsMap = new Map();
  let addIndex = 0;
  for (const raw of addBlock?.lines ?? []) {
    const clean = stripComment(raw);
    if (!clean || clean.startsWith('#')) continue;
    const cols = clean.split(/[\s,]+/).filter(Boolean).map(Number);
    if (cols.length < 4 || cols.some(Number.isNaN)) { addIndex++; continue; }
    const ballId = baseCount + addIndex;
    const parent = cols[0];
    const bodyArea = cols.length >= 12 ? cols[11] : 0;
    const texIndex = cols.length >= 14 ? cols[13] : -1;
    const groupKey = `${parent}:${bodyArea}:${texIndex}`;
    let entry = groupsMap.get(groupKey);
    if (!entry) {
      entry = {
        key: groupKey,
        parent,
        bodyArea,
        textureIndex: texIndex,
        textureName: texIndex >= 0 ? (textures[texIndex] ?? `tex#${texIndex}`) : 'none',
        balls: [],
        firstBall: ballId,
        lastBall: ballId,
      };
      groupsMap.set(groupKey, entry);
    }
    entry.balls.push(ballId);
    entry.lastBall = ballId;
    addIndex++;
  }

  let tailMoveRows = 0;
  for (const raw of moveBlock?.lines ?? []) {
    const clean = stripComment(raw);
    if (!clean || clean.startsWith('#')) continue;
    const ball = Number(clean.split(/[\s,]+/)[0]);
    if (tailSet.has(ball)) tailMoveRows++;
  }
  let tailProjectRows = 0;
  for (const raw of projBlock?.lines ?? []) {
    const clean = stripComment(raw);
    if (!clean || clean.startsWith('#')) continue;
    const cols = clean.split(/[\s,]+/).map(Number);
    if (tailSet.has(cols[0]) || tailSet.has(cols[1])) tailProjectRows++;
  }

  return {
    baseCount,
    addedCount: addIndex,
    textures,
    hiddenTailBalls,
    tailMoveRows,
    tailProjectRows,
    groups: [...groupsMap.values()],
  };
}

function splitStrandsByDirection(balls, rowsByBall, maxStrandLen = 6) {
  // Group contiguous runs in authored order so every strand stays ordered root-to-tip.
  const strands = [];
  let current = [];
  for (const id of balls) {
    const row = rowsByBall.get(id);
    if (!row) continue;
    if (current.length >= maxStrandLen) {
      strands.push(current);
      current = [];
    }
    current.push(id);
  }
  if (current.length) strands.push(current);
  return strands;
}

// Losslessly rewrite an LNZ string for target species/breed, optional Cat<->Dog skeleton mapping,
// tail base restoration, and optional dynamic hair-chain extraction.
export function remapLnzSkeletonAndParts(lnzText, options = {}) {
  const {
    sourceFamily = 'cat',
    targetFamily = 'cat',
    targetSpeciesKey = null,
    targetBreedName = null,
    targetLnzSpecies = null,
    targetSounds = null,
    targetLittleOne = null,
    palette = undefined,
    adultScale = null,
    remapSkeleton = false,
    restoreTailBase = false,
    bindDynamicHairParts = false,
    dynamicHairGroupKeys = null,
  } = options;

  const parsed = parseLnzSectionsOrdered(lnzText);
  const { blocks } = parsed;
  const warnings = [];
  const summary = {
    mappedSkeleton: false,
    restoredTailBalls: [],
    removedTailMoves: 0,
    removedProjections: 0,
    maneStrands: 0,
    forelockStrands: 0,
    tailStrands: 0,
  };

  if (targetBreedName) setSingleSectionValue(blocks, 'breed name', 'Breed Name', targetBreedName);
  if (Number.isInteger(targetLnzSpecies)) setSingleSectionValue(blocks, 'species', 'Species', targetLnzSpecies);
  if (targetSounds) setSingleSectionValue(blocks, 'sounds', 'Sounds', targetSounds);
  if (targetLittleOne) setSingleSectionValue(blocks, 'little one', 'Little one', targetLittleOne);
  if (palette !== undefined) {
    if (palette) setSingleSectionValue(blocks, 'palette', 'Palette', palette.replace(/\.bmp$/i, ''));
    else removeSection(blocks, 'palette');
  }
  if (Number.isInteger(adultScale) && adultScale >= 25 && adultScale <= 512) {
    const scaleBlock = blocks.find(b => b.key === 'default scales');
    if (scaleBlock) {
      let wrote = 0;
      for (let i = 0; i < scaleBlock.lines.length && wrote < 2; i++) {
        if (stripComment(scaleBlock.lines[i]) !== '') { scaleBlock.lines[i] = String(adultScale); wrote++; }
      }
      while (wrote < 2) { scaleBlock.lines.push(String(adultScale)); wrote++; }
    } else {
      blocks.push({ header: '[Default Scales]', key: 'default scales', lines: [String(adultScale), String(adultScale)] });
    }
  }

  const baseCountBlock = blocks.find(b => b.key === 'num ballz');
  const baseCount = baseCountBlock ? Number(baseCountBlock.lines.map(stripComment).find(Boolean)) || 67 : 67;
  const map = remapSkeleton ? buildSkeletonMap(sourceFamily, targetFamily) : null;
  const mapBall = id => (map && id >= 0 && id < baseCount && map.has(id) ? map.get(id) : id);

  if (map) {
    summary.mappedSkeleton = true;
    const remapFirstCol = key => {
      const b = blocks.find(sec => sec.key === key);
      if (!b) return;
      b.lines = b.lines.map(raw => {
        const clean = stripComment(raw);
        if (!clean || clean.startsWith('#')) return raw;
        return raw.replace(/^(\s*)(-?\d+)/, (_, ws, num) => ws + mapBall(Number(num)));
      });
    };
    const remapPairCols = (key, indices) => {
      const b = blocks.find(sec => sec.key === key);
      if (!b) return;
      b.lines = b.lines.map(raw => {
        const clean = stripComment(raw);
        if (!clean || clean.startsWith('#')) return raw;
        const m = /^(\s*)([^;/]*)(.*)$/.exec(raw);
        if (!m) return raw;
        const tokens = m[2].trim().split(/([\s,]+)/);
        let col = 0;
        for (let i = 0; i < tokens.length; i++) {
          if (/^-?\d+$/.test(tokens[i])) {
            if (indices.includes(col)) tokens[i] = String(mapBall(Number(tokens[i])));
            col++;
          }
        }
        return m[1] + tokens.join('') + m[3];
      });
    };
    remapFirstCol('add ball');
    remapFirstCol('omissions');
    remapFirstCol('paint ballz');
    remapPairCols('move', [0, 4]);
    remapPairCols('project ball', [0, 1]);
    remapPairCols('linez', [0, 1]);
    remapPairCols('whiskers', [0, 1]);
    remapPairCols('eyes', [0, 1]);
    remapFirstCol('key balls');
    remapFirstCol('default glue ball');
    const ballzInfo = blocks.find(b => b.key === 'ballz info');
    if (ballzInfo) {
      const dataIdx = [];
      for (let i = 0; i < ballzInfo.lines.length; i++) {
        const clean = stripComment(ballzInfo.lines[i]);
        if (clean && !clean.startsWith('#')) dataIdx.push(i);
      }
      if (dataIdx.length >= baseCount) {
        const original = dataIdx.map(i => ballzInfo.lines[i]);
        const target = original.slice();
        for (const [src, dst] of map.entries()) {
          if (src < baseCount && dst < baseCount) target[dst] = original[src];
        }
        for (let i = 0; i < dataIdx.length; i++) ballzInfo.lines[dataIdx[i]] = target[i];
      } else {
        warnings.push('Ballz Info row count did not match [Num Ballz]; Ballz Info rows were left in place.');
      }
    }
  }

  const effectiveFamily = map ? targetFamily : sourceFamily;
  const tailSet = effectiveFamily === 'dog' ? DOG_TAIL_BALLS : CAT_TAIL_BALLS;

  if (restoreTailBase) {
    const omitBlock = blocks.find(b => b.key === 'omissions');
    if (omitBlock) {
      const kept = [];
      for (const raw of omitBlock.lines) {
        const clean = stripComment(raw);
        const n = clean && !clean.startsWith('#') ? Number(clean.split(/\s+/)[0]) : NaN;
        if (tailSet.has(n)) {
          summary.restoredTailBalls.push(n);
          continue;
        }
        kept.push(raw);
      }
      omitBlock.lines = kept;
    }
    const moveBlock = blocks.find(b => b.key === 'move');
    if (moveBlock) {
      const kept = [];
      for (const raw of moveBlock.lines) {
        const clean = stripComment(raw);
        const n = clean && !clean.startsWith('#') ? Number(clean.split(/[\s,]+/)[0]) : NaN;
        if (tailSet.has(n)) {
          summary.removedTailMoves++;
          continue;
        }
        kept.push(raw);
      }
      moveBlock.lines = kept;
    }
    const projBlock = blocks.find(b => b.key === 'project ball');
    if (projBlock) {
      const kept = [];
      for (const raw of projBlock.lines) {
        const clean = stripComment(raw);
        const cols = clean && !clean.startsWith('#') ? clean.split(/[\s,]+/).map(Number) : [];
        if (cols.length >= 2 && (tailSet.has(cols[0]) || tailSet.has(cols[1]))) {
          summary.removedProjections++;
          continue;
        }
        kept.push(raw);
      }
      projBlock.lines = kept;
    }
  }

  const defaults = CONVERTER_SPECIES_DEFAULTS[targetSpeciesKey];
  if (bindDynamicHairParts && defaults?.dynamicHair) {
    const addBlock = blocks.find(b => b.key === 'add ball');
    const rowsByBall = new Map();
    const hairGroups = [];
    let addIdx = 0;
    for (const raw of addBlock?.lines ?? []) {
      const clean = stripComment(raw);
      if (!clean || clean.startsWith('#')) continue;
      const cols = clean.split(/[\s,]+/).filter(Boolean).map(Number);
      if (cols.length >= 14) {
        const id = baseCount + addIdx;
        const parent = cols[0];
        const bodyArea = cols[11];
        const texIndex = cols[13];
        const key = `${parent}:${bodyArea}:${texIndex}`;
        rowsByBall.set(id, { id, parent, bodyArea, texIndex, x: cols[1], y: cols[2], z: cols[3] });
        if (!dynamicHairGroupKeys || dynamicHairGroupKeys.includes(key)) {
          let g = hairGroups.find(item => item.key === key);
          if (!g) { g = { key, parent, bodyArea, texIndex, balls: [] }; hairGroups.push(g); }
          g.balls.push(id);
        }
      }
      addIdx++;
    }

    const maneRows = [];
    const forelockRows = [];
    const tailRows = [];
    const dynamicBalls = new Set();

    for (const g of hairGroups) {
      // Auto-select hair groups when caller did not pick explicit keys: texture > 0 on butt, neck, or head.
      const autoHair = dynamicHairGroupKeys === null
        ? (g.texIndex > 0 && [defaults.butt, defaults.neck, defaults.head].includes(g.parent))
        : true;
      if (!autoHair) continue;

      if (g.parent === defaults.butt || tailSet.has(g.parent)) {
        const strands = splitStrandsByDirection(g.balls, rowsByBall, 5);
        for (const s of strands) {
          tailRows.push(`${defaults.tailBase[0]} 6 88 2 ${s.join(' ')}`);
          for (const id of s) dynamicBalls.add(id);
        }
      } else if (g.parent === defaults.neck) {
        const strands = splitStrandsByDirection(g.balls, rowsByBall, 4);
        strands.forEach((s, idx) => {
          const t = strands.length <= 1 ? 50 : Math.round((idx * 100) / (strands.length - 1));
          const side = idx % 2 === 0 ? -1 : 1;
          maneRows.push(`${t} ${side} 28 84 ${s.join(' ')}`);
          for (const id of s) dynamicBalls.add(id);
        });
      } else if (g.parent === defaults.head) {
        const strands = splitStrandsByDirection(g.balls, rowsByBall, 3);
        for (const s of strands) {
          forelockRows.push(`${defaults.head} 35 82 ${s.join(' ')}`);
          for (const id of s) dynamicBalls.add(id);
        }
      }
    }

    if (dynamicBalls.size > 0) {
      const projBlock = blocks.find(b => b.key === 'project ball');
      if (projBlock) {
        const kept = [];
        for (const raw of projBlock.lines) {
          const clean = stripComment(raw);
          const cols = clean && !clean.startsWith('#') ? clean.split(/[\s,]+/).map(Number) : [];
          if (cols.length >= 2 && (dynamicBalls.has(cols[0]) || dynamicBalls.has(cols[1]))) {
            summary.removedProjections++;
            continue;
          }
          kept.push(raw);
        }
        projBlock.lines = kept;
      }
      removeSection(blocks, 'horse mane');
      removeSection(blocks, 'horse forelock');
      removeSection(blocks, 'horse tail');
      if (maneRows.length) blocks.push({ header: '[Horse Mane]', key: 'horse mane', lines: maneRows });
      if (forelockRows.length) blocks.push({ header: '[Horse Forelock]', key: 'horse forelock', lines: forelockRows });
      if (tailRows.length) blocks.push({ header: '[Horse Tail]', key: 'horse tail', lines: tailRows });
      summary.maneStrands = maneRows.length;
      summary.forelockStrands = forelockRows.length;
      summary.tailStrands = tailRows.length;
    }
  }

  return { text: serializeLnzSectionsOrdered(parsed), summary, warnings };
}

function writeBinaryHeaderFields(bytes, { name, breedName, definitionPath, engineType, characterId }) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (name !== undefined && name !== null && name !== '') {
    writeCStringCp1252(bytes, 2, 256, name, 'pet name');
  }
  writeCStringCp1252(bytes, 0x102, 256, breedName, 'breed name');
  writeCStringCp1252(bytes, 0x202, 260, definitionPath, 'definition path');
  view.setInt32(0x310, engineType, true);
  if (Number.isInteger(characterId)) view.setInt16(0, characterId, true);
  const payloadEnd = findSinglePictureMarker(bytes);
  view.setUint16(PAYLOAD_CHECKSUM_OFFSET, sum16(bytes.subarray(PET_HEADER_BYTES, payloadEnd)), true);
  const headerSum = (sum16(bytes.subarray(0, PET_HEADER_BYTES)) - bytes[CHECKSUM_OFFSET] - bytes[CHECKSUM_OFFSET + 1]) & 0xffff;
  view.setUint16(CHECKSUM_OFFSET, headerSum, true);
}

// Mode A: Move a pet save (.pet or .pet.json) to another breed/species.
export function convertPetToTargetBreed(inputBytes, options = {}) {
  const {
    targetSpeciesKey,
    targetBreedName,
    petName,
    outputFormat = 'pet',
    remapSkeleton = false,
    restoreTailBase = false,
    bindDynamicHairParts = false,
    dynamicHairGroupKeys = null,
    palette = undefined,
    characterId = null,
  } = options;

  const targetSpecies = speciesEntry(targetSpeciesKey);
  if (!targetSpecies) throw new Error(`Unknown target species: ${targetSpeciesKey}`);
  const breedStem = String(targetBreedName ?? '').trim();
  if (!/^[\x20-\x7e]{1,96}$/.test(breedStem) || /[\\/:*?"<>|]/.test(breedStem)) {
    throw new Error('Breed name must be 1 to 96 printable ASCII characters without path characters.');
  }
  if (targetSpecies.port && (outputFormat === 'petz4' || outputFormat === 'petz5')) {
    throw new Error(`${targetSpecies.folder} pets are supported in Reframed formats only.`);
  }

  const { binary } = normalizeBinaryPet(inputBytes);
  const appearance = inspectPetAppearance(binary, { allowPetz4: true, needs: 'report' });
  const sourceFamily = appearance.species;
  const targetFamily = targetSpecies.engine;
  const defaults = CONVERTER_SPECIES_DEFAULTS[targetSpecies.key] ?? CONVERTER_SPECIES_DEFAULTS[targetFamily + 'z'];

  const adultText = win1252.decode(binary.subarray(appearance.appearance.adult.offset, appearance.appearance.adult.offset + appearance.appearance.adult.byteLength));
  const juvText = win1252.decode(binary.subarray(appearance.appearance.juvenile.offset, appearance.appearance.juvenile.offset + appearance.appearance.juvenile.byteLength));

  const sharedOpts = {
    sourceFamily,
    targetFamily,
    targetSpeciesKey: targetSpecies.key,
    targetBreedName: breedStem,
    targetLnzSpecies: defaults.lnzSpecies,
    targetSounds: defaults.sounds,
    palette,
    remapSkeleton: remapSkeleton && sourceFamily !== targetFamily,
    restoreTailBase,
    bindDynamicHairParts: bindDynamicHairParts && Boolean(defaults.dynamicHair),
    dynamicHairGroupKeys,
  };

  const adultRes = remapLnzSkeletonAndParts(adultText, {
    ...sharedOpts,
    targetLittleOne: breedStem.replace(/\s+/g, '').slice(0, 12) + 'kit.lnz',
  });
  const juvRes = remapLnzSkeletonAndParts(juvText, {
    ...sharedOpts,
    targetLittleOne: null,
  });

  const replaced = replacePetLnz(binary, [
    { stage: 'adult', before: binary.subarray(appearance.appearance.adult.offset, appearance.appearance.adult.offset + appearance.appearance.adult.byteLength), after: encoder.encode(adultRes.text) },
    { stage: 'juvenile', before: binary.subarray(appearance.appearance.juvenile.offset, appearance.appearance.juvenile.offset + appearance.appearance.juvenile.byteLength), after: encoder.encode(juvRes.text) },
  ], { allowPetz4: true, needs: 'report' });

  const definitionPath = `\\Resource\\${targetSpecies.folder}\\${breedStem}${targetSpecies.extension}`;
  const engineType = PETZ_ENGINE_TYPES[targetSpecies.engine];
  writeBinaryHeaderFields(replaced, {
    name: petName,
    breedName: breedStem,
    definitionPath,
    engineType,
    characterId,
  });

  if (outputFormat === 'pet.json') {
    const doc = decompilePetSaveToReframedObject(replaced);
    doc.header.targetSpecies = targetSpecies.key;
    doc.header.breedPath = definitionPath;
    doc.header.breed = breedStem;
    return {
      bytes: encoder.encode(JSON.stringify(doc, null, 2) + '\n'),
      fileName: `${(petName || appearance.name || breedStem).replace(/[\\/:*?"<>|]/g, '_')}.pet.json`,
      summary: adultRes.summary,
      warnings: [...adultRes.warnings, ...juvRes.warnings],
    };
  }

  return {
    bytes: replaced,
    fileName: `${(petName || appearance.name || breedStem).replace(/[\\/:*?"<>|]/g, '_')}.pet`,
    summary: adultRes.summary,
    warnings: [...adultRes.warnings, ...juvRes.warnings],
  };
}

function autoScaleJuvenileLnz(adultText, scalePercent = 70) {
  const { eol, blocks } = parseLnzSectionsOrdered(adultText);
  const scaleBlock = blocks.find(b => b.key === 'default scales');
  const ratio = Math.max(25, Math.min(100, Number(scalePercent) || 70)) / 100;
  if (scaleBlock) {
    let seen = 0;
    for (let i = 0; i < scaleBlock.lines.length && seen < 2; i++) {
      const clean = stripComment(scaleBlock.lines[i]);
      if (clean && !clean.startsWith('#')) {
        const val = Math.max(25, Math.min(512, Math.round(Number(clean) * ratio)));
        scaleBlock.lines[i] = String(val);
        seen++;
      }
    }
  } else {
    const v = Math.round(100 * ratio);
    blocks.push({ header: '[Default Scales]', key: 'default scales', lines: [String(v), String(v)] });
  }
  return serializeLnzSectionsOrdered({ eol, blocks });
}

// Mode B: Package a pet save into a reframed-breed-v1 (.breed.zip / .breed.json) archive.
export function packagePetAsAdoptableBreed(inputBytes, options = {}) {
  const {
    targetSpeciesKey,
    parentBreed,
    breedName,
    petName,
    listedName,
    breedId,
    zip = true,
    juvenileMode = 'keep',
    juvenileScalePercent = 70,
    textures = [],
    palette = undefined,
    paletteFile = null,
    remapSkeleton = false,
    restoreTailBase = false,
    bindDynamicHairParts = false,
    dynamicHairGroupKeys = null,
  } = options;

  const targetSpecies = speciesEntry(targetSpeciesKey);
  if (!targetSpecies) throw new Error(`Unknown target species: ${targetSpeciesKey}`);
  const stem = String(breedName ?? '').trim();
  if (!/^[\x20-\x7e]{1,63}$/.test(stem) || /[\\/:*?"<>|]/.test(stem)) {
    throw new Error('Breed name must be 1 to 63 printable ASCII characters without path characters.');
  }
  const id = Number.isInteger(breedId) && breedId >= 1 && breedId <= 32767 ? breedId : pickUnusedBreedId();
  const defaults = CONVERTER_SPECIES_DEFAULTS[targetSpecies.key] ?? CONVERTER_SPECIES_DEFAULTS[targetSpecies.engine + 'z'];
  const parentName = parentBreed || defaults.defaultParent;

  const { binary } = normalizeBinaryPet(inputBytes);
  const appearance = inspectPetAppearance(binary, { allowPetz4: true, needs: 'report' });
  const sourceFamily = appearance.species;
  const targetFamily = targetSpecies.engine;

  const adultRaw = win1252.decode(binary.subarray(appearance.appearance.adult.offset, appearance.appearance.adult.offset + appearance.appearance.adult.byteLength));
  const juvRaw = win1252.decode(binary.subarray(appearance.appearance.juvenile.offset, appearance.appearance.juvenile.offset + appearance.appearance.juvenile.byteLength));

  const code = stem.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) || 'CUSTOM';
  const juvName = `${code}KIT`;

  const sharedOpts = {
    sourceFamily,
    targetFamily,
    targetSpeciesKey: targetSpecies.key,
    targetBreedName: stem,
    targetLnzSpecies: defaults.lnzSpecies,
    targetSounds: defaults.sounds,
    palette,
    remapSkeleton: remapSkeleton && sourceFamily !== targetFamily,
    restoreTailBase,
    bindDynamicHairParts: bindDynamicHairParts && Boolean(defaults.dynamicHair),
    dynamicHairGroupKeys,
  };

  const adultRes = remapLnzSkeletonAndParts(adultRaw, {
    ...sharedOpts,
    targetLittleOne: `${juvName.toLowerCase()}.lnz`,
  });
  const juvBaseText = juvenileMode === 'auto'
    ? autoScaleJuvenileLnz(adultRes.text, juvenileScalePercent)
    : remapLnzSkeletonAndParts(juvRaw, { ...sharedOpts, targetLittleOne: null }).text;

  const doc = {
    format: REFRAMED_BREED_FORMAT,
    species: targetSpecies.engine,
    animal: targetSpecies.animal,
    parent: parentName,
    id,
    breedName: stem,
    petName: String(petName || stem).slice(0, 63),
    listedName: String(listedName || stem).slice(0, 63),
    ...(palette ? { palette: palette.replace(/\.bmp$/i, '') } : {}),
  };

  const adultSplit = splitLnzLinesBytes(adultRes.text);
  const juvSplit = splitLnzLinesBytes(juvBaseText);

  if (!zip) {
    doc.lnz = {
      [code]: adultSplit,
      [juvName]: juvSplit,
    };
    return {
      bytes: encoder.encode(JSON.stringify(doc, null, 2) + '\n'),
      fileName: `${stem}${targetSpecies.extension}.json`,
      manifest: doc,
      summary: adultRes.summary,
      warnings: adultRes.warnings,
    };
  }

  const entries = [
    { path: REFRAMED_BREED_MANIFEST, bytes: encoder.encode(JSON.stringify(doc, null, 2) + '\n') },
    { path: `lnz/${code}.lnz`, bytes: encoder.encode(adultRes.text) },
    { path: `lnz/${juvName}.lnz`, bytes: encoder.encode(juvBaseText) },
  ];
  for (const tex of textures) {
    if (!tex?.name || !(tex.bytes instanceof Uint8Array)) continue;
    const texStem = tex.name.replace(/^.*[\\/]/, '').replace(/\.bmp$/i, '');
    entries.push({ path: `bitmaps/${texStem}.bmp`, bytes: tex.bytes });
  }
  if (paletteFile?.name && paletteFile.bytes instanceof Uint8Array) {
    const palLeaf = paletteFile.name.replace(/^.*[\\/]/, '');
    adultRes.warnings.push(`Palette "${palLeaf}" is referenced by name; place it in your game's Palettes folder alongside the breed archive.`);
  }

  return {
    bytes: writeReframedZip(entries),
    fileName: `${stem}${targetSpecies.extension}.zip`,
    manifest: doc,
    summary: adultRes.summary,
    warnings: adultRes.warnings,
  };
}

function splitLnzLinesBytes(text) {
  return splitLnzLines(text);
}

function splitLnzLines(text) {
  const norm = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return norm.endsWith('\n') ? norm.slice(0, -1).split('\n') : norm.split('\n');
}

export { splitLnzBytes, joinLnzLines, readCStringCp1252 };
