import { randomSample } from './goal-selection.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeLnzStorage } from './native-lnz-storage.js';
import { nativeLnzFurAllocationView } from './native-lnz-fur-storage.js';

const fail = detail => { throw new Error(`Native genome phenotypes require ${detail}.`); };
const nil = value => value === null || value === 0;
export const NATIVE_GENOME_PALETTE_CANDIDATES = Object.freeze([
  Object.freeze([75,20,21,22,23,24,25,26,27,28,29,244,171,172,173,174,175,176,177,178,6,110,111,112,113,114,115,116,117,118,119,130,131,132,133,134,135,2,136,137,138,139,203,120,121,122,123,124,125,126,127,128,129,100,101,102,103,104,105,106,107,108,109,60,61,62,63,64,65,66,67,68,69,50,51,52,53,54,55,56,57,58,59,90,91,92,93,94,95,96,97,98,99]),
  Object.freeze([18,19,25,28,29,30,35,36,39,59,65,91,95,99,105,109,125,244]),
]);
// PetzA's Change eyelid genes swaps two palette entries. The carried indices stay the same.
const alternateEyelids = Object.freeze(NATIVE_GENOME_PALETTE_CANDIDATES[1].map(color =>
  color === 30 ? 115 : color === 91 ? 45 : color));
export function nativeGenomePaletteCandidates(world, index) {
  return index === 13 && world.nativeHexOptions?.tweakEyelidColors
    ? alternateEyelids : NATIVE_GENOME_PALETTE_CANDIDATES[index - 12];
}
// Actual global665818 constructor4764e0. Its inverse table is initialized by
// code; reading the executable's zero-filled BSS would lose the mapping.
export function initializeNativeGenomePhenotypeTables(storage) {
  const bytes = nativeRuntimeMemoryFor(storage)?.bytes(storage) ?? storage;
  if (!(bytes instanceof Uint8Array) || bytes.length < 0x74) fail('0x74-byte table storage');
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < 14; i++) data.setInt32(0x28 + i * 4, 0, true);
  [0,1,2,3,4,5,8,9,10,11].forEach((value, i) => {
    data.setInt32(i * 4, value, true); data.setInt32(0x28 + value * 4, i, true);
  });
  [0,5,2,7,1].forEach((value, i) => data.setInt32(0x60 + i * 4, value, true));
  return storage;
}
const originalTables = initializeNativeGenomePhenotypeTables(new Uint8Array(0x74));
const lnzViews = new WeakMap();
function lnzView(raw) {
  if (!raw || typeof raw !== 'object') fail('live LnZ receiver');
  if ('fielddfd4' in raw) return raw;
  const heap = nativeRuntimeMemoryFor(raw);
  if (!heap) return raw;
  if (!lnzViews.has(raw)) lnzViews.set(raw, createNativeLnzStorage(heap, raw));
  return lnzViews.get(raw);
}
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD storage');
  return value;
};

export function createNativeGenomePhenotypes(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === 'function') fail(`synchronous ${name}`);
    return value;
  };
  const fur = lnz => nativeLnzFurAllocationView(lnz.field3214, 'fur');
  function distance(source, target) { //4775f0, BGR0 bytes at662cd8
    const palette = call('getNativeBitmapDibPalette');
    if (!(palette instanceof Uint8Array) || palette.length !== 1024) fail('live1024-byte BGR0 palette');
    if (source < 0 || source > 255) fail('palette index within original storage');
    const tr = palette[target * 4 + 2], tg = palette[target * 4 + 1], tb = palette[target * 4];
    const r = palette[source * 4 + 2] - tr, g = palette[source * 4 + 1] - tg, b = palette[source * 4] - tb;
    return r * r + g * g + b * b;
  }
  function map(index, raw) { //4765e0
    index = signed(index);
    if (index < 12 || index > 24 || index === 21 || index === 22) return 0;
    const lnz = lnzView(raw);
    if (index === 12 || index === 13) {
      const color = index === 12 ? signed(lnz.fielde7d4[signed(lnz.field8a8)]) : signed(lnz.field35c4);
      const candidates = nativeGenomePaletteCandidates(world, index);
      let selected = 0, minimum = distance(color, candidates[0]);
      for (let i = 1; i < candidates.length; i++) {
        const next = distance(color, candidates[i]);
        if (next < minimum) { minimum = next; selected = i; if (next <= 0) break; }
      }
      return selected;
    }
    if (index === 23) { const right = signed(lnz.field118e8), left = signed(lnz.field118e4); return Math.trunc(((right + left) | 0) / 2) | 0; }
    if (index === 24) return signed(lnz.field118d8);
    const initial = fur(lnz);
    if (index >= 19) return nil(initial) ? 100 : signed(initial[index === 19 ? 'field8c' : 'field90']);
    if (nil(initial)) return 0;
    let category = index - 14;
    if (signed(initial.field4[category * 2]) < 0) {
      const temporary = call('allocateNativePetConstruction', 20);
      let active = true;
      const words = () => {
        const bytes = nativeRuntimeMemoryFor(temporary)?.bytes(temporary) ?? temporary;
        if (!(bytes instanceof Uint8Array) || bytes.length < 20) fail('temporary candidate vector backing');
        return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      };
      try {
        let count = 0;
        for (let i = 0; i < 5; i++) {
          if (signed(fur(lnz).field4[i * 2]) >= 0) { words().setInt32(count * 4, i, true); count++; }
        }
        if (count > 0) {
          const selected = index < 18 ? (randomSample(() => call('nextRandom')) >> 2) % count : 0;
          category = words().getInt32(selected * 4, true);
        }
        active = false;
        if (!nil(temporary)) call('freeNativePetConstruction', temporary);
      } catch (error) {
        if (active && Number.isInteger(error?.nativeCode) && !nil(temporary)) call('freeNativePetConstruction', temporary);
        throw error;
      }
    }
    const selectedFur = fur(lnz), ball = signed(selectedFur.field4[category * 2]);
    if (ball < 0) return 0;
    let color = signed(lnzView(selectedFur.field0).fielddfd4[ball]);
    if (color >= 10 && color < 150) color = (Math.trunc((color - 10) / 10) + 1) * 10; //45adc0
    const bucket = color === 244 ? 2 : color >= 10 && color < 150 ? Math.trunc((color - 10) / 10) : 0;
    // A host may bind the original initialized global storage to its heap.
    const table = world?.nativeGenomePhenotypeTables ?? originalTables;
    const bytes = nativeRuntimeMemoryFor(table)?.bytes(table) ?? table;
    if (!(bytes instanceof Uint8Array) || bytes.length < 0x74) fail('initialized phenotype table storage');
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt32(0x28 + bucket * 4, true);
  }
  return { map };
}
