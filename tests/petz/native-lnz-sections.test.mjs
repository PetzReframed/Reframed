import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzSections, compareNativeLnzSectionNames } from "../../web/petz/native-lnz-sections.js";
import { createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

const bytes = value => Uint8Array.from([...value].map(c => c.charCodeAt(0)).concat(0));
const item = (name, lines = []) => ({
  field0: bytes(name), field4: lines.map(bytes), field8: lines.length, fieldc: 4, field10: 0,
});
const collection = items => ({
  field0: items, field4: items.length, field8: items.length, fieldc: 0, field10: null, field14: -1,
});
const resource = items => ({
  field0: new Uint8Array(260).fill(0x66), field104: -1, field108: new Int32Array(26),
  field170: { field0: [], field4: 0, field8: 0 }, field17c: collection(items),
});
const nativeError = code => Object.assign(new Error("native failure"), { nativeCode: code });

test("unsigned case-sensitive name comparison stops at NUL without trimming", () => {
  assert.equal(compareNativeLnzSectionNames(bytes("[Texture List]"), bytes("[texture list]")), -1);
  assert.equal(compareNativeLnzSectionNames(Uint8Array.of(255, 0), Uint8Array.of(127, 0)), 1);
  assert.equal(compareNativeLnzSectionNames(Uint8Array.of(65, 0, 1), Uint8Array.of(65, 0, 2)), 0);
  assert.equal(compareNativeLnzSectionNames(bytes("A "), bytes("A")), 1);
});

test("unsorted first duplicate, find start, selection used flag, miss preserves cursor", () => {
  const a = item("[Texture List]"), b = item("[Texture List]"), c = collection([a, b]);
  const api = createNativeLnzSections({});
  assert.equal(api.find(c, bytes("[Texture List]"), 1), b);
  assert.equal(api.select(c, bytes("[Texture List]")), true);
  assert.equal(c.field10, a); assert.equal(a.field10, 1); assert.equal(b.field10, 0);
  c.field14 = 9;
  assert.equal(api.select(c, bytes("[texture list]")), false);
  assert.equal(c.field10, a); assert.equal(c.field14, 9);
});

test("sorted CRT boundary preserves returned duplicate identity and live callback replacement", () => {
  const a = item("[Texture List]"), b = item("[Texture List]"), c = collection([a, b]);
  const world = {
    sortNativeLnzSections(backing, count, size, compare) {
      assert.equal(this, world); assert.equal(c.fieldc, 0);
      assert.deepEqual([backing, count, size], [c.field0, 2, 20]);
      assert.equal(compare(a, b), 0);
      world.searchNativeLnzSections = (name, list, n, width, cmp) => {
        assert.deepEqual([list, n, width], [c.field0, 2, 20]);
        assert.equal(cmp(name, b), 0); return b;
      };
    },
  };
  const api = createNativeLnzSections(world);
  api.sort(c); assert.equal(c.fieldc, 1);
  assert.equal(api.find(c, bytes("[Texture List]"), 999), b);
  assert.equal(api.select(c, bytes("[Texture List]")), true);
  assert.equal(c.field10, b);
  world.searchNativeLnzSections = () => null;
  assert.equal(api.select(c, bytes("[Texture List]")), false);
  assert.equal(c.field10, b);
  world.searchNativeLnzSections = () => Promise.resolve(a);
  assert.throws(() => api.select(c, bytes("[Texture List]")), /synchronous/);
});

test("clear frees only row-pointer arrays forward and keeps names, flags, capacity and cursor", () => {
  const a = item("a"), b = item("b"), c = collection([a, b]), calls = [], selected = {};
  c.field10 = selected; c.field14 = 7; c.fieldc = 1;
  const oldA = a.field4, oldB = b.field4;
  const world = { freeNativePetConstruction(value) {
    calls.push(value);
    world.freeNativePetConstruction = value => calls.push(["new", value]);
  } };
  assert.equal(createNativeLnzSections(world).clear(c), c);
  assert.deepEqual(calls, [oldA, ["new", oldB]]);
  assert.deepEqual([a.field4, b.field4, c.field4, c.field8, c.fieldc, c.field10, c.field14],
    [null, null, 0, 2, 1, selected, 7]);
  assert.deepEqual(a.field0, bytes("a"));
});

test("default CRT sorting moves payloads in fixed slots before native section selection", () => {
  const slots = [item("Z"), item("[Texture List]", ["end"]), item("A")];
  const originalSlots = slots.slice(), textureRows = slots[1].field4, c = collection(slots);
  const api = createNativeLnzSections({});
  api.sort(c);
  assert.equal(c.fieldc, 1);
  slots.forEach((slot, index) => assert.equal(slot, originalSlots[index]));
  assert.deepEqual(slots.map(slot => new TextDecoder().decode(slot.field0)), ["A\0", "Z\0", "[Texture List]\0"]);
  assert.equal(api.select(c, bytes("[Texture List]")), true);
  assert.equal(c.field10, originalSlots[2]);
  assert.equal(c.field10.field4, textureRows);
  assert.equal(c.field14, 0);
});

function reloadFixture() {
  const a = item("old"), section = resource([a]), events = [], library = {}, state = { code: 33 };
  section.field170 = { field0: [{ id: 1 }, { id: 2 }], field4: 2, field8: 2 };
  const world = {
    resetNativeLnzResourceEntry(value) { events.push(["reset", value.id]); },
    destroyNativeLnzResourceEntry(value, flags) { events.push(["destroy", value.id, flags]); },
    freeNativePetConstruction(value) { events.push(["free", value]); },
    seedNativeLnzSectionRandom(seed) { events.push(["seed", seed]); },
    nextNativeLnzSectionRandom() { events.push(["rand"]); return events.length * 4; },
    getNativeLnzSectionTickCount() { events.push(["tick"]); return 170; },
    readNativeLnzSectionResource(owner, name, libraries, text) {
      assert.equal(this, world); assert.equal(owner, section);
      events.push(["read", name, libraries, text]); return name;
    },
    parseNativeLnzSectionResource(owner, buffer) {
      events.push(["parse", buffer]);
      owner.field17c.field0[0] = item("[Texture List]", ["end"]);
      owner.field17c.field4 = 1;
      return null;
    },
    getRawMemoryErrorState() { return state; },
    reportNativeLnzSectionsDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  return { section, world, events, library, state, api: createNativeLnzSections(world) };
}

test("reload resets owned resources backward, destroys forward, clears flags and seeds 26 descending slots", () => {
  const f = reloadFixture(), name = bytes("Cat.lnz");
  assert.equal(f.api.reload(f.section, name, -1, f.library), 0);
  assert.deepEqual(f.events.slice(0, 4), [["reset", 2], ["reset", 1], ["destroy", 1, 0], ["destroy", 2, 0]]);
  assert.deepEqual(f.events.filter(e => e[0] === "seed"), [["seed", 0], ["seed", 10]]);
  assert.equal(f.events.filter(e => e[0] === "rand").length, 26);
  assert.ok(f.section.field108[25] < f.section.field108[0]);
  assert.deepEqual(f.events.find(e => e[0] === "read"), ["read", name, f.library, null]);
  assert.equal(f.section.field104, -1); assert.equal(f.section.field0[8], 0x66);
  assert.deepEqual([f.section.field170.field4, f.section.field17c.fieldc,
    f.section.field17c.field10, f.section.field17c.field14], [0, 1, null, -1]);
});

test("resource-name chaining re-resolves reader; supplied text ignores returned include name", () => {
  for (const supplied of [false, true]) {
    const f = reloadFixture(), first = bytes("one"), second = bytes("two"), text = supplied ? bytes("") : null;
    f.world.parseNativeLnzSectionResource = (_section, buffer) => {
      f.world.readNativeLnzSectionResource = (_owner, name, libraries, source) => {
        f.events.push(["second", name, libraries, source]); return name;
      };
      return buffer === first ? second : null;
    };
    f.api.reload(f.section, first, 4, f.library, text);
    assert.equal(f.events.filter(e => e[0] === "second").length, supplied ? 0 : 1);
    if (!supplied) assert.deepEqual(f.events.find(e => e[0] === "second"), ["second", second, f.library, null]);
  }
});

test("native errors reseed and report/rethrow live state; contract errors do not masquerade as missing sections", () => {
  const f = reloadFixture();
  f.world.parseNativeLnzSectionResource = () => { throw nativeError(7); };
  f.world.reportNativeLnzSectionsDiagnostic = (...args) => {
    f.events.push(["diagnostic", ...args]); f.state.code = 44;
  };
  assert.throws(() => f.api.reload(f.section, bytes("bad"), 1, null), e => e.nativeCode === 44);
  assert.deepEqual(f.events.at(-1), ["diagnostic", 0x63ac58, 0x63e0d8, 0x1ab, 33]);
  assert.equal(f.section.field17c.fieldc, 0);
  const g = reloadFixture();
  delete g.world.parseNativeLnzSectionResource;
  assert.throws(() => g.api.reload(g.section, bytes("bad"), 1, null), /Native LnZ parser requires live record/);
  assert.equal(g.events.some(e => e[0] === "tick"), false);
});

// As in native-lnz-resource.test.mjs: without the LnZ hook the world's reportRawMemoryDiagnostic (4098f0) is used.
test("native errors report through the world's raw memory trace when no LnZ hook is supplied, then rethrow", () => {
  const f = reloadFixture();
  f.world.parseNativeLnzSectionResource = () => { throw nativeError(7); };
  delete f.world.reportNativeLnzSectionsDiagnostic;
  f.world.reportRawMemoryDiagnostic = (...args) => { f.events.push(["memoryDiagnostic", ...args]); f.state.code = 44; };
  assert.throws(() => f.api.reload(f.section, bytes("bad"), 1, null), e => e.nativeCode === 44);
  assert.deepEqual(f.events.at(-1), ["memoryDiagnostic", 0x63ac58, 0x63e0d8, 0x1ab, 33]);
  assert.equal(f.section.field17c.fieldc, 0);
});

test("load connects resource collection to sorted selection and populate without claiming other sections", () => {
  const f = reloadFixture();
  const lnz = { field4: 77, field8b8: f.library, field8cc: { field0: [], field4: 0, field8: 0 }, field8d8: 99 };
  f.world.getNativeLnzTextureLocale = () => "C";
  f.world.searchNativeLnzSections = (name, backing, count, size, compare) => {
    assert.deepEqual([count, size], [1, 20]);
    return compare(name, backing[0]) === 0 ? backing[0] : null;
  };
  assert.equal(f.api.load(lnz, f.section, bytes("Cat.lnz"), 7), true);
  assert.equal(lnz.field8d8, 0);
  assert.equal(lnz.field4, 77);
  assert.equal(f.section.field17c.field14, 1);
  assert.equal(f.section.field17c.field10, f.section.field17c.field0[0]);
  assert.equal(f.section.field17c.field0[0].field10, 1);
});

test("selection reaches literal native CRT row -> real texture ownership/cache/populate", () => {
  const section = { field17c: collection([item("[Texture List]", ["coat.bmp 1 2,2", "end"])]) };
  const lnz = { field8cc: { field0: [], field4: 0, field8: 0 }, field8b8: null, field8d8: 77 };
  const cache = { field0: null, field4: 0, field8: 0 }, sources = [];
  const world = {
    getNativeLnzTextureLocale() { return "C"; },
    getNativeTextureCache() { return cache; },
    allocateNativeTextureCache(size) { return createNativeTextureCacheStorage(new Uint8Array(size)); },
    freeNativeTextureCache() {},
    allocateNativePetConstruction(size) {
      return size === 0x144 ? createNativeTextureStorage(new Uint8Array(size)) :
        size === 0x184 ? createNativeTextureDataStorage(new Uint8Array(size)) : new Array(size / 4);
    },
    freeNativePetConstruction() {},
    getShlGlobals() { return null; },
    globalAlloc(_flags, size) { return { bytes: new Uint8Array(size) }; },
    globalLock(handle) { return handle.bytes; }, globalUnlock() {}, globalFree() {},
    loadNativeTextureSource(data, texture) {
      sources.push(texture);
      const memory = createNativeRawMemory(world);
      memory.allocate(data.field134, 8, 2);
      memory.lock(data.field134, 0, 0).fill(19);
    },
  };
  const api = createNativeLnzSections(world);
  assert.equal(api.populate(lnz, section), true);
  assert.equal(section.field17c.field14, 2);
  assert.equal(section.field17c.field10.field10, 1);
  assert.equal(lnz.field8d8, 1);
  assert.equal(sources.length, 1);
  const texture = lnz.field8cc.field0[0];
  assert.deepEqual([texture.fieldc, texture.field10, texture.field11c], [2, 2, 1]);
  assert.deepEqual(texture.field18.subarray(0, 9), bytes("coat.bmp"));
  section.field17c.field0[0].field0 = bytes("[texture list]");
  assert.equal(api.populate(lnz, section), false);
  assert.equal(lnz.field8cc.field0[0], texture);
  assert.equal(lnz.field8d8, 1);
});
