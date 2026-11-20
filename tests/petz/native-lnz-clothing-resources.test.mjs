import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzClothingResources } from "../../web/petz/native-lnz-clothing-resources.js";

const bytes = value => new TextEncoder().encode(`${value}\0`);
const text = value => new TextDecoder().decode(value.subarray(0, value.indexOf(0)));
function fixture() {
  const events = [], owned = new Set(), shell = {}, module = {};
  const item = { field0: 0x5a89ac, field4: 0, field8: new Uint8Array(64).fill(0xa5), field48: new Uint8Array(128).fill(0xa5) };
  const remove = { value: 77 }; let defaultRows = 0;
  const world = {
    allocateNativePetConstruction(size) {
      events.push(["allocate", size]);
      const allocation = size === 28 ? { backing: new Uint8Array(size) } : Array.from({ length: size / 4 }, () => ({}));
      owned.add(allocation); return allocation;
    },
    freeNativePetConstruction(value) { assert.ok(owned.delete(value)); events.push(["free", value]); },
    freeNativeResourceLibraryObject(value) { this.freeNativePetConstruction(value); },
    queueNativeResourceLibraryModule(value) { assert.equal(value, module); events.push(["queue"]); },
    getNativeLnzParserLocale: () => "C",
    getShlGlobals() { events.push(["globals"]); return shell; },
    loadNativeClothingModule(owner, name, flag, first, second) {
      assert.equal(owner, shell); events.push(["module", text(name), flag, first, second]); return module;
    },
    reloadNativeClothingSections(section, name, seed, library, source) {
      events.push(["reload", text(name), seed, library.field10, source]);
      const header = { field0: bytes("[Flat Clothing]"), field4: [], field8: 0, fieldc: 0, field10: 0 };
      owned.add(header.field4);
      section.field17c.field0[0] = header; section.field17c.field4 = 1;
      return 0;
    },
    loadNativeFlatClothingSection(record, section, library) {
      assert.equal(record, item); assert.equal(section.field17c.field10.field10, 1);
      assert.equal(library.field10, module); events.push(["row"]); record.field4 = 8; return defaultRows++ === 0;
    },
  };
  const api = createNativeLnzClothingResources(world);
  return { world, item, remove, events, owned, api, run: (row = 'Hat "hat.clo" "hat.lnz"', species = 0) => api.loadRow(item, bytes(row), species, remove) };
}

test("none removes exact category without module lookup and releases all three temporary allocations", () => {
  const f = fixture(); assert.equal(f.run('Hat "none" "ignored"'), false);
  assert.equal(f.remove.value, 8); assert.equal(text(f.item.field8), "none");
  assert.equal(text(f.item.field48), "ignored"); assert.equal(f.owned.size, 0);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [128,160,0]);
  assert.equal(f.events.some(e => e[0] === "module"), false);
});
test("real Small library scans mismatched categories and stops at the first matching row", () => {
  const f = fixture(); let calls = 0;
  f.world.loadNativeFlatClothingSection = record => { record.field4 = ++calls === 1 ? 7 : 8; return true; };
  //425ddc JNE425dc1 repeats while the parsed category differs from the request.
  assert.equal(f.run(), true); assert.equal(calls, 2); assert.equal(f.remove.value, 0);
  assert.deepEqual(f.events.find(e => e[0] === "module"), ["module", "hat.clo", 0,-1,-1]);
  assert.equal(f.owned.size, 0);
  const g = fixture(); calls = 0;
  g.world.loadNativeFlatClothingSection = record => { calls++; record.field4 = 8; return calls < 3; };
  assert.equal(g.run(undefined, 1), true); assert.equal(calls, 1);
  assert.equal(g.events.find(e => e[0] === "reload")[2], 2);
  assert.equal(g.owned.size, 0);
});
test("exhausted mismatches fail, but a failed reload retains the record's existing matching category", () => {
  const f = fixture(); let calls = 0;
  f.world.loadNativeFlatClothingSection = record => { calls++; record.field4 = 7; return calls < 3; };
  assert.equal(f.run(), false); assert.equal(calls, 3); assert.equal(f.owned.size, 0);
  const g = fixture(); g.item.field4 = 8;
  g.world.reloadNativeClothingSections = () => 1;
  assert.equal(g.run(), true); assert.equal(g.owned.size, 0);
  assert.equal(g.events.some(event => event[0] === "row"), false);
});
test("row virtual result is tested as AL, including zero low byte with nonzero upper bytes", () => {
  const f = fixture(); let calls = 0;
  f.world.loadNativeFlatClothingSection = record => {
    assert.equal(++calls, 1); record.field4 = 7; return 0x100;
  };
  assert.equal(f.run(), false); assert.equal(f.owned.size, 0);
});
test("resource row defaults to native module path resolution and export validation", () => {
  const f=fixture(), shell={field38:"C:\\Petz\\Resource\\Clothes"};
  const module={}; delete f.world.loadNativeClothingModule;
  f.world.getShlGlobals=()=>shell;
  f.world.updateInitGasGuage=value=>assert.equal(value,shell);
  f.world.loadLibraryA=path=>{ assert.equal(path,"C:\\Petz\\Resource\\Clothes\\hat.clo"); return module; };
  f.world.getProcAddress=(value,name)=>{ assert.equal(value,module); assert.equal(name,"GetDLLVersion"); return {}; };
  f.world.reloadNativeClothingSections=(_section,_name,_seed,library)=>{ assert.equal(library.field10,module); return 1; };
  f.world.queueNativeResourceLibraryModule=value=>assert.equal(value,module);
  assert.equal(f.run(),false); assert.equal(f.owned.size,0);
});
test("delimiters are arbitrary characters, whitespace inside strings survives, and none is case sensitive", () => {
  const f = fixture(); assert.equal(f.run('Shirt |none| !a path with spaces!'), false);
  assert.equal(f.remove.value, 1); assert.equal(text(f.item.field48), "a path with spaces");
  const g = fixture(); assert.equal(g.run('Hat "None" "hat.lnz"'), true);
  assert.equal(g.events.find(e => e[0] === "module")[1], "None");
});
test("missing category maps18 and capped get does not consume the next byte", () => {
  const f = fixture(); assert.equal(f.run('Unknown "none" "x"'), false); assert.equal(f.remove.value, 18);
  const g = fixture(); g.world.reloadNativeClothingSections = () => 1;
  const name = "a".repeat(63);
  assert.equal(g.run(`Hat "${name}ZrestZ`), false);
  assert.equal(text(g.item.field8), name); assert.equal(text(g.item.field48), "rest");
  assert.equal(g.owned.size, 0);
});
test("null module bypasses Small allocation but still reloads sections with a null library", () => {
  const f = fixture(); f.world.loadNativeClothingModule = () => null;
  f.world.reloadNativeClothingSections = (_section, _name, seed, library) => {
    assert.equal(seed, 5); assert.equal(library, null); return 1;
  };
  assert.equal(f.run(undefined, 2), false); assert.equal(f.owned.size, 0);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [128,160,0]);
});
test("native row failure deletes the temporary library before section allocations and rethrows unchanged", () => {
  const f = fixture(), error = Object.assign(new Error("native"), { nativeCode: 91 });
  f.world.loadNativeFlatClothingSection = () => { throw error; };
  assert.throws(() => f.run(), value => value === error);
  assert.equal(f.owned.size, 0); assert.equal(f.remove.value, 0);
  assert.equal(text(f.item.field8), "hat.clo");
  const tail = f.events.slice(f.events.findIndex(e => e[0] === "queue"));
  assert.deepEqual(tail.map(e => e[0]), ["queue","free","free","free","free","free"]);
});
test("partial temporary construction unwinds only completed allocations on native exceptions", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const error = Object.assign(new Error("native allocation"), { nativeCode: 4 });
  f.world.allocateNativePetConstruction = function (size) { if (size === 160) throw error; return allocate.call(this, size); };
  assert.throws(() => f.run(), value => value === error); assert.equal(f.owned.size, 0);
  assert.equal(f.remove.value, 77);
});
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
test("shared-heap clothing section exposes the same record vectors as 433120 and frees their allocations", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), baseline = heap.diagnostics().heapAllocations;
  const api = createNativeLnzClothingResources({ ...heap.hostServices, getNativeLnzParserLocale: () => "C" });
  const section = api.createSection();
  assert.ok(Array.isArray(section.field170.field0)); assert.equal(section.field170.field0.length, 4);
  assert.ok(Array.isArray(section.field17c.field0)); assert.equal(section.field17c.field0.length, 8);
  assert.ok(section.field198.field0 instanceof Int32Array);
  api.destroySection(section);
  assert.equal(heap.diagnostics().heapAllocations, baseline);
});
