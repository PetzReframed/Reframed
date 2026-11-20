// Original57a2f0 decision tables: five signed DWORDs per20-byte row.
// These are native behavior constants, not decoded animation resources.
export const NATIVE_STARTUP_TRICK_TABLES = new Map([
  [0x652000, [[99, 560, -1, -1, 0], [100, -1, -1, -1, 0]]],
  [0x652028, [[99, 561, -1, -1, 0], [105, 562, 563, -1, 0]]],
  [0x652050, [[102, 531, -1, -1, 0], [102, 533, -1, -1, 0], [102, 534, -1, -1, 0]]],
  [0x652090, [[102, 535, -1, -1, 0], [102, 532, -1, -1, 0], [102, 536, -1, -1, 0], [102, 537, -1, -1, 0], [102, 538, -1, -1, 0], [102, 539, -1, -1, 0], [102, 540, -1, -1, 0], [102, 541, 542, -1, 0], [102, 543, 544, -1, 0], [104, 1, -1, -1, 0], [102, 545, -1, -1, 0]]],
  [0x652170, [[102, 546, -1, -1, 0], [102, 547, -1, -1, 0], [102, 548, -1, -1, 0], [102, 549, -1, -1, 0]]],
  [0x6521c0, [[102, 550, -1, -1, 0], [102, 551, -1, -1, 0]]],
  [0x6521e8, [[101, 553, -1, 0, 0], [101, 555, -1, 0, 0], [101, 557, -1, 0, 0]]],
  [0x652228, [[101, 558, -1, 64, 0], [101, 559, -1, 64, 0], [104, 3, -1, -1, 0]]],
  [0x652268, [[101, 552, -1, 0, 0], [101, 554, -1, 0, 0], [101, 556, -1, 0, 0]]],
  [0x6522a8, [[101, 558, -1, -64, 0], [101, 559, -1, -64, 0], [104, 4, -1, -1, 0]]],
  [0x6522e8, [[100, -1, -1, -1, 0]]],
  [0x652300, [[102, 564, -1, -1, 0], [102, 565, -1, -1, 0], [102, 567, -1, -1, 0], [102, 568, -1, -1, 0], [102, 569, -1, -1, 0]]],
  [0x652368, [[102, 573, -1, -1, 0], [102, 566, -1, -1, 0], [102, 570, -1, -1, 0]]],
  [0x6523a8, [[101, 574, -1, 64, 0], [101, 571, -1, 64, 0], [101, 572, -1, 64, 0]]],
  [0x6523e8, [[101, 574, -1, -64, 0], [101, 571, -1, -64, 0], [101, 572, -1, -64, 0]]],
].map(([address, rows]) => [address, rows.map((row, index) => Object.freeze({
  address: address + index * 20, field0: row[0], field4: row[1], field8: row[2], fieldc: row[3], field10: row[4],
}))]));

import { randomSample } from "./goal-selection.js";
import { nativePetzInfoTraits } from "./native-petz-info-storage.js";
import { createNativeTraitMapping } from "./native-trait-mapping.js";
//57a2f0 and young-age test4db2c0. Trait mapping4b8b40 reuses the startup
// mapPetStartupTraitToRange override or actual native trait mapping.
export function createNativePetTrickSelection(actor, world) {
  const fail = name => { throw new Error(`Native pet trick selection requires ${name}.`); };
  const record = value => { if (!value || typeof value !== "object") fail("live record"); return value; };
  const signed = value => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
    return value;
  };
  const state = () => record(actor.execution);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const byte = value => typeof value === "boolean" ? Number(value) : signed(value) & 255;
  const sample = () => randomSample(() => {
    if (typeof world?.nextRandom !== "function") fail("nextRandom");
    return world.nextRandom();
  }) >> 2;
  function virtualAt(table, name, body, ...args) {
    if (world?.[name] !== undefined) return call(name, ...args);
    if (![0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table?.address)) fail(name);
    return body(...args);
  }
  const virtual = (name, body, ...args) => virtualAt(state().field0, name, body, ...args);
  function youngAge() {
    const info = record(state().field4b64);
    function age() {
      const trait = record(nativePetzInfoTraits(info.field9b0?.field0)?.[8]);
      if (world?.getPetLnzAgeTrait !== undefined) return signed(call("getPetLnzAgeTrait", trait));
      if (trait.field0?.address !== 0x5a95bc) fail("getPetLnzAgeTrait");
      return signed(trait.field4);
    }
    if (age() < 12) return 0;
    const value = age();
    if (value >= 12 && value < 30) {
      const draw = sample();
      if (draw % 100 < Math.trunc((value - 12) * 5.555555555555555)) return 0;
    }
    return 1;
  }
  function select(gesture) {
    const shell = record(call("getScriptCallbackGlobals"));
    let advanced = false;
    if (signed(shell.field274) !== 0 &&
        !byte(virtual("getPetLnzFlag3e14", () => state().flag3e14)) &&
        byte(virtual("getPetStartupYoungAge", youngAge))) {
      const table = state().field0; // EDI survives trait mapping for the chance call.
      const threshold = signed(world?.mapPetStartupTraitToRange === undefined
        ? createNativeTraitMapping(actor, world).map(5, 25, 75)
        : call("mapPetStartupTraitToRange", 5, 25, 75));
      advanced = byte(virtualAt(table, "petStartupChance", () => sample() % 100 < threshold, threshold)) !== 0;
    }
    signed(gesture);
    if ((gesture >>> 0) > 4) return null;
    const species = signed(virtual("getPetStartupTrickSpecies", () => state().field3ac8, 1));
    const normal = [0x652000,0x652050,0x652170,0x6521e8,0x652268];
    const extra = [0x652028,0x652090,0x6521c0,0x652228,0x6522a8];
    const other = [0x6522e8,0x652300,0x652368,0x6523a8,0x6523e8];
    const table = NATIVE_STARTUP_TRICK_TABLES.get((species === 1 ? advanced ? extra : normal : other)[gesture]);
    // rand2(0,0) returns immediately without consuming rand.
    return table[table.length === 1 ? 0 : sample() % table.length];
  }
  return { select, youngAge };
}
