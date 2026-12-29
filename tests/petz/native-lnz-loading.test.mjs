import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeLnzLoading, createNativeLnzLoadingStorage,
  createNativeLnzLoadingSectionStorage, NATIVE_LNZ_LOADING_CONSUMERS,
} from "../../web/petz/native-lnz-loading.js";
import { createNativeLnzConstruction } from "../../web/petz/native-lnz-construction.js";
import { nativeDefinitionColor } from "../../web/petz/color-state.js";
import { createNativeLnzAdjustmentStorage } from "../../web/petz/native-lnz-clothing-loading.js";
import { createNativeLnzPaintStorage } from "../../web/petz/native-lnz-lines-paint.js";
import { createNativeLnzClothingConstruction } from "../../web/petz/native-lnz-clothing-construction.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const headShotRows = ["7", "10", "20", "30", "40", "50", "60", "70,80", "90,100", "110,120"];
const nativeError = code => Object.assign(new Error("native failure"), { nativeCode: code });
const item = (name, lines) => ({
  field0: bytes(name), field4: lines.map(bytes), field8: lines.length, fieldc: lines.length, field10: 0,
});
function sectionFixture(entries) {
  const backing = Object.entries(entries).map(([name, lines]) => item(name, lines));
  return { field17c: {
    field0: backing, field4: backing.length, field8: backing.length,
    fieldc: 0, field10: null, field14: -1,
  } };
}
function fixture(entries = {}) {
  const events = [], retained = new Map();
  let token = 100;
  const world = {
    allocateNativePetConstruction(size) {
      events.push(["allocate", size]);
      if (size === 0x1c) {
        const allocation = { pointerToken: ++token };
        retained.set(token, allocation);
        return allocation;
      }
      if (size === 0x1a4) return createNativeLnzLoadingSectionStorage();
      if (size === 0x80) return Array.from({ length: 4 }, () => ({}));
      if (size === 0xa0) return Array.from({ length: 8 }, () => ({}));
      if (size === 0 || size === 0x18c) return [];
      if (size === 0x1b0) return createNativeLnzAdjustmentStorage(new Uint8Array(size).fill(0xa5));
      if (size % 0x90 === 0) return createNativeLnzPaintStorage(new Uint8Array(size).fill(0xcd));
      return {};
    },
    freeNativePetConstruction(value) { events.push(["free", value]); },
    getBallStateRetained(token) { return retained.get(token); },
    collectNativeLnzLoadingSections(section, name, seed, libraries, text) {
      assert.equal(this, world);
      events.push(["collect", name, seed, libraries, text]);
      const backing = Object.entries(entries).map(([name, lines]) => item(name, lines));
      Object.assign(section.field17c, {
        field0: backing, field4: backing.length, field8: backing.length,
        fieldc: 0, field10: null, field14: -1,
      });
      return 0;
    },
    nextNativeLnzSectionRandom() { events.push(["rand"]); return 0; },
    getNativeLnzParserLocale() { return "C"; },
    getNativeLnzTextureLocale() { return "C"; },
    // Explicit test doubles for the documented, unreconstructed consumers.
    updateNativeLnzLoadingBallGroups(lnz) { events.push(["groups", lnz.field4]); },
    loadNativeLnzLoadingBallTypes(lnz, section) { events.push(["types", lnz.field4, section]); },
    constructNativeLnzLoadingClothing(allocation, section, species) {
      events.push(["clothing", allocation, section, species]); return allocation;
    },
    loadNativeLnzLoadingAuxiliary(target, lnz, section) {
      events.push(["auxiliary", target.value, lnz.field4, section]);
    },
  };
  const construction = createNativeLnzConstruction(world), lnz = createNativeLnzLoadingStorage();
  construction.construct(lnz, null);
  construction.reset(lnz);
  events.length = 0;
  return { world, events, lnz, construction, api: createNativeLnzLoading(world) };
}
const direct = (f, seed = 9, reference = null) =>
  f.api.loadWithSections(f.lnz, bytes("cat.lnz"), seed, reference, f.lnz.field8b0);

test("outer loader defaults to native added-ball copy, texture fixup and morph counting", () => {
  const f = fixture({ "[Num Ballz]": ["1"], "[Species]": ["2"], "[Add Ball]": ["fixture"] });
  f.world.consumeNativeLnzLoadingSection = (lnz, section, descriptor) => {
    assert.equal(descriptor.name, "[Add Ball]");
    lnz.fieldc = 1;
    lnz.field15110 = Int32Array.from([0, 0, 0, 0, 23, 32, 34, 45, 56, 0, 4, 2, -1, 0]);
    lnz.field8dc[20].field8.field4 = 2;
  };
  direct(f);
  assert.deepEqual([f.lnz.fieldd7d4[1], f.lnz.fielddfd4[1], f.lnz.fielde7d4[1],
    f.lnz.field1ca70[1], f.lnz.fieldf7d4[1], f.lnz.fieldefd4[1], f.lnz.field74[1]], [23, 23, 32, 34, 45, 56, 4]);
  assert.equal(f.lnz.field8dc[1].field0, -1);
  assert.equal(f.lnz.field8dc[20].field8.field4, 0);
  assert.equal(f.lnz.field1510c, 3);
  assert.equal(f.lnz.field4, 1);
});
function resource(count = 0) {
  const head = {};
  head.field4 = head; head.field8 = head;
  return { field150: 17, field174: count, field168: head };
}

test("470570 runs real texture and scalar defaults, then explicit finalizers and publication", () => {
  const f = fixture({
    "[Texture List]": ["end"], "[Species]": ["2"], "[Num Ballz]": ["3"],
    "[Little one]": ["X"], "[Breed Name]": ["a breed"],
    "[Default Scales]": ["125", "140"], "[No Texture Rotate]": ["-1", "9"],
    "[Key Balls]": ["0", "2", "3", "4", "5", "6", "7"],
  });
  const oldAlternate = f.lnz.fielddfd4;
  f.world.loadNativeLnzLoadingAuxiliary = (target, lnz) => {
    assert.equal(lnz.field4, 0);
    target.value = { id: "aux" };
    lnz.fieldd7d4[2] = 19;
  };
  f.world.finishNativeLnzLoadingAuxiliary = auxiliary => {
    assert.equal(f.lnz.field4, 1);
    assert.equal(f.lnz.fielddfd4, oldAlternate);
    assert.equal(oldAlternate[2], 19);
    assert.equal(auxiliary, f.lnz.field3214);
    f.events.push(["finish"]);
  };
  assert.equal(direct(f), undefined);
  assert.equal(f.lnz.field8, 3);
  assert.equal(f.lnz.field18, 2);
  assert.equal(f.lnz.field8d8, 0);
  assert.equal(f.lnz.field33a8[0], 0);
  assert.equal(new TextDecoder().decode(f.lnz.field3344.subarray(0, 7)), "a breed");
  assert.deepEqual([f.lnz.field118fc, f.lnz.field11900], [125, 140]);
  assert.deepEqual([f.lnz.field89c, f.lnz.field89d, f.lnz.field89e], [1, 1, 1]);
  assert.equal(f.lnz.field322c, 2);
  assert.ok(f.lnz.field8dc.every(row => row.field4 === 0));
  assert.deepEqual(f.events.filter(e => e[0] !== "collect").map(e => e[0]),
    ["groups", "types", "allocate", "clothing", "finish"]);
  assert.equal(f.lnz.fieldffd4, 15);
  assert.equal(f.events.find(e => e[0] === "clothing")[2], f.lnz.field8b0);
});

test("counted reference binding precedes seed/text/collection; same-target load does not retain twice", () => {
  const f = fixture(), old = resource(), next = resource();
  const stop = 7;
  f.world.collectNativeLnzLoadingSections = (...args) => { f.events.push(["collect", ...args]); return stop; };
  direct(f, 2, old);
  assert.equal(old.field174, 1);
  assert.equal(old.field168.field4, f.lnz.field8bc);
  assert.equal(f.lnz.field8, 17);
  direct(f, -1, old);
  assert.equal(old.field174, 1);
  assert.equal(f.events.filter(e => e[0] === "rand").length, 0);
  f.events.length = 0;
  const newLibraries = {}, text = bytes("source");
  f.lnz.field8b4 = {};
  f.world.destroyNativeLnzReferenceResource = (value, flags) => {
    assert.equal(value, old); assert.equal(flags, 1);
    assert.equal(old.field174, 0); assert.equal(next.field174, 1);
    assert.equal(f.lnz.field8bc.fieldc, next);
    assert.equal(old.field168.field4, old.field168);
    f.lnz.field8b8 = newLibraries;
    f.events.push(["destroy"]);
  };
  f.world.getNativeLnzLoadingText = stream => {
    assert.equal(stream, f.lnz.field8b4);
    f.events.push(["text"]); return text;
  };
  direct(f, 0, next);
  assert.deepEqual(f.events.map(e => e[0]), ["destroy", "rand", "text", "collect"]);
  assert.deepEqual(f.events.at(-1).slice(3), [1, newLibraries, text]);
  assert.equal(f.lnz.field4, 0);
});

test("470390 resets before rebinding while direct470570 does not reset or clear publication", () => {
  const f = fixture(), target = resource();
  f.world.collectNativeLnzLoadingSections = () => 3;
  f.lnz.field4 = 1; f.lnz.field3224 = 77; f.lnz.field8d8 = 6;
  direct(f, 1, target);
  assert.deepEqual([f.lnz.field4, f.lnz.field3224, f.lnz.field8d8], [1, 77, 6]);
  f.api.load(f.lnz, bytes("cat.lnz"), target, 1);
  assert.deepEqual([f.lnz.field4, f.lnz.field3224, f.lnz.field8d8], [0, 0, 0]);
  assert.equal(target.field174, 1);
});

test("all substantial consumers run in native order with live callbacks, selected cursors and locals", () => {
  const entries = Object.fromEntries(NATIVE_LNZ_LOADING_CONSUMERS.map(d => [d.name, ["row"]]));
  entries["[Default Linez Thickness]"] = ["42"];
  entries["[Head Rotation Limits]"] = ["-10, 20"];
  entries["[Head Tilt Limits]"] = ["-30, 40"];
  entries["[Eyes]"] = ["1,2", "3,4"];
  entries["[Adjust Clothing]"] = ["row"];
  const f = fixture(entries), names = [], pairs = [];
  const consume = (lnz, section, descriptor, locals) => {
    assert.equal(lnz, f.lnz);
    assert.deepEqual(section.field17c.field10.field0, bytes(descriptor.name));
    assert.equal(section.field17c.field14, 0);
    assert.equal(section.field17c.field10.field10, 1);
    names.push(descriptor.name);
    if (descriptor.name === "[Head Shot]") locals.lineThickness = -1;
    if (descriptor.name === "[Linez]") assert.equal(locals.lineThickness, 42);
  };
  f.world.consumeNativeLnzLoadingSection = (...args) => {
    consume(...args);
    f.world.consumeNativeLnzLoadingSection = consume;
  };
  f.world.readNativeLnzLoadingPair = (section, left, right, flag) => {
    assert.equal(flag, 0); pairs.push(section.field17c.field10.field0);
    left.value = 12; right.value = 34;
  };
  f.world.constructNativeLnzLoadingAdjustment = (allocation, section) => {
    assert.deepEqual(section.field17c.field10.field0, bytes("[Adjust Clothing]"));
    return allocation;
  };
  direct(f);
  assert.deepEqual(names, NATIVE_LNZ_LOADING_CONSUMERS.map(d => d.name));
  assert.equal(pairs.length, 4);
  assert.equal(f.lnz.field35b0, 12); assert.equal(f.lnz.field35b4, 34);
  assert.ok(f.lnz.field3210);
});

test("missing native geometry or fur allocation backing fails before publication", () => {
  const f = fixture({ "[Add Ball]": ["0,1,2,3"] });
  assert.throws(() => direct(f), /field15110/);
  assert.equal(f.lnz.field4, 0);
  assert.equal(f.lnz.field8b0.field17c.field10.field10, 1);
  const empty = fixture();
  delete empty.world.loadNativeLnzLoadingAuxiliary;
  assert.throws(() => direct(empty), /actual byte allocation/);
  assert.equal(empty.lnz.field4, 0);
});

test("outer loader owns real parsed fur, preserves copied factors and deletes it on reset", () => {
  const f = fixture({ "[Num Ballz]": ["2"], "[Fur Color Areas]": ["1 7 0"],
    "[Fur Markings]": ["0 0,1"], "[Marking Factor]": ["25"], "[Spot Factor]": ["75"] });
  const owned = new Set();
  f.world.allocateNativePetConstruction = size => {
    const allocation = size === 0x218 ? {} : new Uint8Array(size).fill(0xa5);
    owned.add(allocation); return allocation;
  };
  f.world.freeNativePetConstruction = allocation => assert.ok(owned.delete(allocation), "free original allocation once");
  f.world.destroyNativeLnzClothing = allocation => f.world.freeNativePetConstruction(allocation);
  delete f.world.loadNativeLnzLoadingAuxiliary;
  f.lnz.fieldf7d4.set([0,0]);
  direct(f);
  const fur = f.lnz.field3214;
  assert.equal(fur.field0, f.lnz);
  assert.deepEqual([fur.field8c, fur.field90], [25,25]); // native copy uses8c twice
  assert.equal(fur.field4[0], 7); assert.equal(fur.field80.field4, 1);
  assert.deepEqual([...fur.field80.field0[0].field4.field0], [0,1]);
  assert.equal(fur.fieldac, 1); assert.equal(f.lnz.field4, 1);
  assert.ok(owned.size > 1);
  f.construction.reset(f.lnz);
  assert.equal(f.lnz.field3214, null); assert.equal(f.lnz.field3218, null);
  assert.equal(f.lnz.field4, 0); assert.equal(owned.size, 0);
});

test("default fur loader with no area or pattern rows releases temporary state and publishes no fur", () => {
  const f = fixture(), owned = new Set();
  f.world.allocateNativePetConstruction = size => {
    const allocation = size === 0x218 ? {} : new Uint8Array(size);
    owned.add(allocation); return allocation;
  };
  f.world.freeNativePetConstruction = allocation => assert.ok(owned.delete(allocation));
  delete f.world.loadNativeLnzLoadingAuxiliary;
  direct(f);
  assert.equal(f.lnz.field3214, null); assert.equal(f.lnz.field4, 1);
  assert.deepEqual([...owned], [f.lnz.field3218]);
});

test("main loader composes clothing removal rows and fur defaults, then resets every owned allocation", () => {
  const f = fixture({ "[Species]": ["0"], "[Num Ballz]": ["1"],
    "[Flat Clothing]": ['Hat "none" "unused"'],
    "[Add Clothing]": ['Shirt "none" "unused"'],
    "[Fur Color Areas]": ["1 7 0"] });
  const owned = new Set(), sizes = [];
  f.world.allocateNativePetConstruction = size => {
    sizes.push(size);
    const backing = new Uint8Array(size).fill(0xa5);
    const allocation = size === 0x218 ? {backing} : backing;
    owned.add(allocation); return allocation;
  };
  f.world.freeNativePetConstruction = allocation => assert.ok(owned.delete(allocation), "free original allocation once");
  delete f.world.constructNativeLnzLoadingClothing;
  delete f.world.loadNativeLnzLoadingAuxiliary;
  direct(f);
  assert.equal(f.lnz.field4, 1);
  assert.deepEqual([f.lnz.field3218.field4, f.lnz.field3218.field10], [0,0]);
  assert.ok(f.lnz.field3218.field18.every(byte => byte === 0));
  assert.equal(sizes.filter(size => size === 128).length, 2);
  assert.equal(sizes.filter(size => size === 160).length, 2);
  assert.equal(f.lnz.field3214.field4[0], 7);
  assert.equal(f.lnz.field3214.fieldac, 1);
  f.construction.reset(f.lnz);
  assert.deepEqual([f.lnz.field3218, f.lnz.field3214, f.lnz.field4], [null,null,0]);
  assert.equal(owned.size, 0);
});

test("main loader scans clothing resource categories, parses both geometry types and owns deep copies until reset", () => {
  const f=fixture({"[Num Ballz]":["1"],"[Species]":["0"],
    "[Flat Clothing]":['Shirt "flat.clo" "flat.clz"'],
    "[Add Clothing]":['Hat "added.clo" "added.clz"']});
  const owned=new Set(), modules=[], queued=[], reloads=[];
  f.world.allocateNativePetConstruction=size=>{
    const backing=new Uint8Array(size).fill(0xcd);
    const value=size===0x218||size===28 ? {backing} :
      size===128||size===160 ? Object.assign([], {backing}) : backing;
    owned.add(value); return value;
  };
  f.world.freeNativePetConstruction=value=>assert.ok(owned.delete(value),"free original live allocation once");
  f.world.freeNativeResourceLibraryObject=value=>f.world.freeNativePetConstruction(value);
  f.world.queueNativeResourceLibraryModule=value=>queued.push(value);
  f.world.getShlGlobals=()=>null;
  f.world.loadLibraryA=path=>{const module={path}; modules.push(module); return module;};
  f.world.getProcAddress=()=>({});
  f.world.getNativeLnzFlatClothingScratch=()=>new Uint8Array(0x14c).fill(0x5a);
  f.world.getNativeLnzPaintColorScratch=()=>new Uint8Array(28).fill(0x6b);
  f.world.getNativeLnzTextureLocale=()=>"C";
  f.world.reloadNativeClothingSections=(section,name,seed,library)=>{
    const resource=new TextDecoder().decode(name.subarray(0,name.indexOf(0)));
    reloads.push([resource,seed]); assert.equal(library.field10,modules.at(-1));
    const flat=resource==="flat.clz";
    const rows=flat ? ["Pant","end","9,8,9,1,2,3,4,-1","end","end","end",
      "Shirt","end","0,8,9,1,2,3,4,-1","end","0,50,3,4,0,8,9,2,1,7,-1,0","end","0,0","end"] :
      ["Hat","end","110,104,77","0,1,2,3,8,9,4,1,5,6,-1","end","0,0","end","0,-24","end"];
    const header=item(flat?"[Flat Clothing]":"[Add Clothing]",rows);
    owned.add(header.field4);
    section.field17c.field0[0]=header; section.field17c.field4=1;
    return 0;
  };
  delete f.world.constructNativeLnzLoadingClothing;
  delete f.world.loadNativeLnzLoadingAuxiliary;
  direct(f);
  assert.equal(f.lnz.field4,1); assert.deepEqual(reloads,[["flat.clz",3],["added.clz",3]]);
  assert.deepEqual(modules.map(module=>module.path),[".\\flat.clo",".\\added.clo"]);
  assert.deepEqual(queued,modules);
  const api=createNativeLnzClothingConstruction(f.world), container=f.lnz.field3218;
  assert.deepEqual([container.field4,container.field10],[1,1]);
  const flat=api.vectorEntry(container,0,"flat",0), added=api.vectorEntry(container,0xc,"added",0);
  assert.equal(flat.field4,1); assert.equal(flat.fielde4,1); assert.equal(flat.fieldfc,1);
  const part=api.vectorEntry(flat,0xe0,"part",0), paint=api.vectorEntry(part,0x24,"paint",0);
  assert.deepEqual([part.field0,part.field4,part.fieldc],[0,248,7]);
  assert.equal(paint.field18,50); assert.deepEqual([...paint.backing.subarray(0x65,0x68)],[0x6b,0x6b,0x6b]);
  assert.deepEqual([...api.vectorEntry(flat,0xf8,"line",0).backing.subarray(0x25,0x28)],[0x5a,0x5a,0x5a]);
  assert.deepEqual([added.field4,added.fieldec,added.fieldf0,added.field104,added.field118],[8,1,1,1,1]);
  assert.equal(api.vectorEntry(added,0xf4,"index",0).field0,-24);
  assert.equal(api.vectorEntry(added,0x100,"addBall",0).field4,1);
  f.construction.reset(f.lnz);
  assert.equal(owned.size,0); assert.equal(f.lnz.field3218,null); assert.equal(f.lnz.field4,0);
});

test("outer loader composes added definitions, line adjacency, ball info and both overrides", () => {
  const f = fixture({
    "[Num Ballz]": ["2"], "[Species]": ["0"],
    "[Add Ball]": ["0,1,2,3,8,9,777,4,2,5,6,7,3,-1"],
    "[Linez]": ["0,1"], "[Default Linez Thickness]": ["73"],
    "[Ballz Info]": ["0,255,999,2,3,14,0,-1", "8,9,999,4,5,16,1,-1"],
    "[Color Info Override]": ["0,9,4,-1", "2,255,5,-1"],
    "[Add Ball Override]": ["2,10,20,30"],
  });
  f.lnz.field15110 = new Int32Array(28).fill(0x12345678);
  delete f.world.updateNativeLnzLoadingBallGroups;
  delete f.world.loadNativeLnzLoadingBallTypes;
  direct(f);
  assert.deepEqual([f.lnz.fieldc, f.lnz.field10, f.lnz.field1510c], [1, 1, 4]);
  assert.deepEqual([...f.lnz.field15110.slice(0, 14)], [0,10,20,30,245,7,4,5,5,6,7,3,-1,-1]);
  assert.ok(f.lnz.field15110.slice(14).every(value => value === 0x12345678));
  assert.deepEqual([...f.lnz.fieldd7d4.slice(0, 3)], [7,248,245]);
  assert.deepEqual([...f.lnz.fielddfd4.slice(0, 3)], [7,248,245]);
  assert.deepEqual([...f.lnz.fielde7d4.slice(0, 3)], [245,7,7]);
  assert.deepEqual([...f.lnz.fieldf7d4.slice(0, 3)], [4,1,5]);
  assert.deepEqual([f.lnz.field37cc, f.lnz.field37d0], [1,1]);
  assert.deepEqual([...f.lnz.field37d4.slice(0, 8)], [0,1,0,73,73,-1,244,244]);
  assert.deepEqual([f.lnz.field87d4[0], f.lnz.field87d4[10]], [1,1]);
  assert.equal(f.lnz.fieldffd4, 12);
  assert.equal(f.lnz.field4, 1);
});

test("outer loader parses paints before adjustment, auxiliary work and final group availability", () => {
  const f = fixture({ "[Num Ballz]": ["2"], "[Species]": ["0"],
    "[Paint Ballz]": ["1,20,3,4,0,9,255,2,1,4,-1,1"],
    "[Adjust Clothing]": ["Hat 1,2,3,1.25"],
  });
  f.world.getNativeLnzPaintColorScratch = () => new Uint8Array(28).fill(0x5a);
  f.world.loadNativeLnzLoadingAuxiliary = (target, lnz) => {
    assert.equal(lnz.field4, 0);
    assert.equal(lnz.field8dc[1].field8.field4, 1);
    const adjustment = new DataView(lnz.field3210.backing.buffer);
    assert.equal(adjustment.getUint8(8 * 0x18), 1);
    assert.deepEqual([4,8,12].map(offset => adjustment.getInt32(8 * 0x18 + offset, true)), [1,2,3]);
    assert.equal(adjustment.getFloat64(8 * 0x18 + 16, true), 1.25);
  };
  direct(f);
  const paint = f.lnz.field8dc[1].field8.field0[0];
  assert.deepEqual([paint.field18, paint.field38, paint.field48], [20,7,4]);
  assert.deepEqual([...paint.backing.subarray(0x65,0x68)], [0x5a,0x5a,0x5a]);
  assert.equal(f.lnz.fieldffd4, 14);
  assert.ok(!f.lnz.fieldffd8.includes(4));
  assert.equal(f.lnz.field4, 1);
});

test("first unread paint parent retains the preceding whisker loop index", () => {
  const f = fixture({ "[Num Ballz]": ["2"], "[Whiskers]": ["0,1"], "[Paint Ballz]": [" "] });
  f.world.getNativeLnzPaintColorScratch = () => new Uint8Array(28);
  direct(f);
  assert.equal(f.lnz.field8dc[0].field8.field4, 0);
  assert.equal(f.lnz.field8dc[1].field8.field4, 1);
  assert.equal(f.lnz.field4, 1);
});

test("outer loader defaults to real fur finalization after alternate colors and publication", () => {
  const f = fixture({ "[Num Ballz]": ["2"] });
  const fur = {
    get field0() { assert.equal(f.lnz.field4, 1); return f.lnz; },
    field4: new Int32Array(10), field2c: new Int32Array(15).fill(-1),
    field68: { field0: Int32Array.of(4,1), field4: 1, field8: 1 },
    field80: { field0: [], field4: 0, field8: 0 },
    field94: { field0: new Int32Array(2), field4: 0, field8: 2 },
    fielda0: { field0: new Int32Array(2), field4: 0, field8: 2 }, fieldac: 0,
  };
  f.world.loadNativeLnzLoadingAuxiliary = (target, lnz) => {
    lnz.fieldf7d4.set([1,-1]); target.value = fur;
  };
  direct(f);
  assert.deepEqual([...fur.field94.field0], [14,18]);
  assert.deepEqual([...fur.fielda0.field0], [-1,-1]);
  assert.equal(fur.fieldac, 1);
  assert.equal(f.lnz.field3214, fur);
});

test("native body-group defaults initialize stock categories before type loading and publication", () => {
  const f = fixture({ "[Species]": ["2"], "[Num Ballz]": ["67"] });
  delete f.world.updateNativeLnzLoadingBallGroups;
  let observed = 0;
  f.world.loadNativeLnzLoadingBallTypes = function (lnz) {
    assert.equal(this, f.world);
    assert.equal(lnz.field4, 0);
    assert.equal(lnz.field70, 28);
    assert.deepEqual([...lnz.field74.slice(0, 4)], [3, 18, 18, 18]);
    observed++;
  };
  direct(f);
  assert.equal(observed, 1);
  assert.equal(f.lnz.field4, 1);
});

test("named body-type defaults override stock categories in native order and recount before publication", () => {
  const f = fixture({
    "[Extra Head Balls]": ["0", "5"], "[Body Balls]": ["0"],
    "[Species]": ["1"], "[Lnz Version]": ["2"], "[Num Ballz]": ["67"],
  });
  delete f.world.updateNativeLnzLoadingBallGroups;
  delete f.world.loadNativeLnzLoadingBallTypes;
  direct(f);
  assert.deepEqual([f.lnz.field74[0], f.lnz.field74[5]], [20, 20]);
  assert.equal(f.lnz.field6c, 2);
  assert.equal(f.lnz.field70, 27);
  assert.equal(f.lnz.field4, 1);
});

test("all19 named body categories use exact labels; category16 has no named override", () => {
  const names = [
    "[Body Balls]", "[Right Leg Balls]", "[Left Leg Balls]", "[Right Hand Balls]",
    "[Left Hand Balls]", "[Right Foot Balls]", "[Left Foot Balls]", "[Head Balls]",
    "[Right Arm Balls]", "[Left Arm Balls]", "[Right Ear Balls]", "[Left Ear Balls]",
    "[Tail Balls]", "[Whisker Balls]", "[Jowlz Balls]", null, "[Right Brow Balls]",
    "[Left Brow Balls]", "[Extra Balls]", "[Extra Head Balls]",
  ];
  const entries = Object.fromEntries(names.flatMap((name, i) => name === null ? [] : [[name, [`${i + 1}`]]]));
  entries["[body balls]"] = ["16"];
  const section = sectionFixture(entries), f = fixture();
  delete f.world.loadNativeLnzLoadingBallTypes;
  f.lnz.field8 = 21;
  f.api.loadBallTypes(f.lnz, section);
  assert.deepEqual([...f.lnz.field74.slice(0, 21)], [0, ...names.map((name, i) => name === null ? 0 : i + 1)]);
  assert.equal(f.lnz.field70, 8);
  assert.equal(section.field17c.field0.at(-1).field10, 0);
  assert.ok(section.field17c.field0.slice(0, -1).every(entry => entry.field10 === 1));
});

for (const version of [-2147483648, -1, 0, 1]) {
  test(`nonzero species version ${version} skips section access but still recounts`, () => {
    const f = fixture();
    delete f.world.loadNativeLnzLoadingBallTypes;
    f.lnz.field18 = -1;
    f.lnz.field14 = version;
    f.lnz.field8 = 3;
    f.lnz.field74.set([5, 8, 20]);
    f.lnz.field70 = 99;
    f.world.getNativeLnzParserLocale = () => { throw new Error("gated rows must not parse"); };
    f.api.loadBallTypes(f.lnz, undefined);
    assert.equal(f.lnz.field70, 2);
    assert.equal(f.lnz.field3c, 1);
    assert.equal(f.lnz.field6c, 1);
  });
}

test("species zero bypasses version access; arbitrary nonzero species use signed version>1", () => {
  const f = fixture();
  delete f.world.loadNativeLnzLoadingBallTypes;
  f.lnz.field8 = 3;
  Object.defineProperty(f.lnz, "field14", { configurable: true, get() { throw new Error("version not reached"); } });
  f.api.loadBallTypes(f.lnz, sectionFixture({ "[Head Balls]": ["2"] }));
  assert.equal(f.lnz.field74[2], 8);
  assert.equal(f.lnz.field70, 1);
  Object.defineProperty(f.lnz, "field14", { value: 2147483647, writable: true });
  f.lnz.field18 = -1;
  f.api.loadBallTypes(f.lnz, sectionFixture({ "[Extra Balls]": ["2"] }));
  assert.equal(f.lnz.field74[2], 19);
  assert.equal(f.lnz.field70, 0);
});

test("body-type rows use native decimal atoi, not pair-row autobase or comma lists", () => {
  const f = fixture();
  delete f.world.loadNativeLnzLoadingBallTypes;
  f.lnz.field8 = 12;
  const section = sectionFixture({ "[Head Balls]": ["010", "0x10", "bad", "2,3", "", "4"] });
  f.api.loadBallTypes(f.lnz, section);
  assert.deepEqual([...f.lnz.field74.slice(0, 12)], [8, 0, 8, 0, 0, 0, 0, 0, 0, 0, 8, 0]);
  assert.equal(f.lnz.field70, 3);
  assert.equal(section.field17c.field14, 4);
});

test("named overrides can target inactive allocated balls without changing stored added definitions", () => {
  const f = fixture();
  delete f.world.loadNativeLnzLoadingBallTypes;
  f.lnz.field8 = 2; f.lnz.fieldc = 1;
  f.lnz.field74[2] = 14;
  f.lnz.field15110 = new Int32Array(14);
  f.lnz.field15110[10] = 14;
  f.api.loadBallTypes(f.lnz, sectionFixture({ "[Body Balls]": ["2"], "[Extra Head Balls]": ["511"] }));
  assert.equal(f.lnz.field74[2], 1);
  assert.equal(f.lnz.field74[511], 20);
  assert.equal(f.lnz.field15110[10], 14);
  assert.equal(f.lnz.field70, 0);
});

test("body-type failures retain earlier stores and cursor advancement without an early recount", () => {
  for (const index of [-1, 512]) {
    const f = fixture();
    delete f.world.loadNativeLnzLoadingBallTypes;
    f.lnz.field8 = 3;
    f.lnz.field70 = 99; f.lnz.field3c = 77;
    const section = sectionFixture({ "[Head Balls]": ["1", `${index}`, "2"] });
    assert.throws(() => f.api.loadBallTypes(f.lnz, section), /in-bounds body-type index/);
    assert.equal(f.lnz.field74[1], 8);
    assert.equal(f.lnz.field74[2], 0);
    assert.equal(section.field17c.field14, 2);
    assert.equal(f.lnz.field3c, 77);
    assert.equal(f.lnz.field70, 99);
    assert.equal(f.lnz.field4, 0);
  }
});

test("empty and missing named sections preserve categories, mark selection correctly, and need no locale", () => {
  const f = fixture();
  delete f.world.loadNativeLnzLoadingBallTypes;
  delete f.world.getNativeLnzParserLocale;
  f.lnz.field8 = 1; f.lnz.field74[0] = 16;
  const section = sectionFixture({ "[Head Balls]": [""] });
  f.api.loadBallTypes(f.lnz, section);
  assert.equal(f.lnz.field74[0], 16);
  assert.equal(f.lnz.field70, 1);
  assert.equal(section.field17c.field10, section.field17c.field0[0]);
  assert.equal(section.field17c.field14, 0);
  assert.equal(section.field17c.field10.field10, 1);
});

test("named body-type overrides remain live and synchronous without running defaults afterward", () => {
  const f = fixture(), section = {};
  f.lnz.field70 = 99;
  f.world.loadNativeLnzLoadingBallTypes = function (lnz, supplied) {
    assert.equal(this, f.world); assert.equal(lnz, f.lnz); assert.equal(supplied, section);
    lnz.field70 = 77;
    return 123;
  };
  assert.equal(f.api.loadBallTypes(f.lnz, section), 123);
  assert.equal(f.lnz.field70, 77);
  f.world.loadNativeLnzLoadingBallTypes = async () => 123;
  assert.throws(() => f.api.loadBallTypes(f.lnz, section), /synchronous/);
});

test("Head Shot defaults write the live pose words without replacing its retained state", () => {
  const f = fixture({ "[Head Shot]": headShotRows });
  f.lnz.field118fc = 123;
  const pose = f.lnz.field30dc, expected = pose.words.slice();
  for (const [offset, value] of [
    [0, 7], [0x14, 123], [0x40, 10], [0x48, 20], [0x44, 30],
    [0x54, 40], [0x58, 50], [0x5c, 60], [0x70, 70], [0x74, 80],
    [0x64, 90], [0x60, 100], [0x80, 110], [0x84, 120], [0x88, 1],
  ]) expected[offset / 4] = value;
  direct(f);
  assert.equal(f.lnz.field30dc, pose);
  assert.deepEqual(pose.words, expected);
  assert.equal(pose.field40, 10);
  assert.equal(pose.field44, 30);
  assert.equal(pose.field48, 20);
  assert.equal(Object.hasOwn(f.lnz, "field311c"), false);
});

for (const [row, expected] of [
  ["0,0", [77, -88, 9]], ["0,1", [0, 1, 1]], ["-1,0", [-1, 0, 1]],
  ["010,0x10", [8, 16, 1]], ["5,bad", [5, 0, 1]],
]) {
  test(`Head Shot final pair ${JSON.stringify(row)} preserves native extraction and zero-pair behavior`, () => {
    const f = fixture({ "[Head Shot]": [...headShotRows.slice(0, 9), row, "999"] });
    const pose = f.lnz.field30dc;
    [pose.field80, pose.field84, pose.field88] = [77, -88, 9];
    f.world.getNativeLnzLoadingAddress = () => { throw new Error("no address read expected"); };
    direct(f);
    assert.deepEqual([pose.field80, pose.field84, pose.field88], expected);
    assert.equal(f.lnz.field8b0.field17c.field14, 10);
  });
}

for (const [tail, x, cursor] of [
  [[], 0x640e28, 9], [[""], 0x640e28, 9], [[" "], 0x640e28, 10],
  [["0"], 0, 10], [["bad"], 0, 10],
]) {
  test(`Head Shot partial final pair ${JSON.stringify(tail)} retains the last descriptor pointers`, () => {
    const f = fixture({ "[Head Shot]": [...headShotRows.slice(0, 9), ...tail] });
    let calls = 0;
    f.world.getNativeLnzLoadingAddress = function (lnz) {
      assert.equal(this, f.world); assert.equal(lnz, f.lnz);
      calls++;
      return 0x80000000;
    };
    direct(f);
    const pose = f.lnz.field30dc;
    assert.deepEqual([pose.field80, pose.field84, pose.field88], [x, 0x800035b8 | 0, 1]);
    assert.equal(calls, 1);
    assert.equal(f.lnz.field8b0.field17c.field14, cursor);
  });
}

test("Head Shot reuses the first four scalar reads but retains unread direct destinations", () => {
  const f = fixture({ "[Head Shot]": ["010", ""] }), pose = f.lnz.field30dc;
  const retained = [0x54, 0x58, 0x5c, 0x70, 0x74, 0x64, 0x60];
  for (const offset of retained) pose[`field${offset.toString(16)}`] = -offset;
  f.world.getNativeLnzLoadingAddress = () => 0x10000000;
  direct(f);
  assert.deepEqual([pose.field0, pose.field40, pose.field48, pose.field44], [10, 10, 10, 10]);
  for (const offset of retained) assert.equal(pose[`field${offset.toString(16)}`], -offset);
  assert.deepEqual([pose.field80, pose.field84, pose.field88], [0x640e28, 0x100035b8, 1]);
  assert.equal(f.lnz.field8b0.field17c.field14, 1);
});

test("Head Shot direct pair destinations retain only unwritten members", () => {
  const f = fixture({ "[Head Shot]": [...headShotRows.slice(0, 7), "010", "bad", "0,0"] });
  const pose = f.lnz.field30dc;
  [pose.field70, pose.field74, pose.field64, pose.field60] = [11, 22, 33, 44];
  direct(f);
  assert.deepEqual([pose.field70, pose.field74, pose.field64, pose.field60], [8, 22, 0, 44]);
});

test("Head Shot never invents the uninitialized first scalar or an unread receiver address", () => {
  for (const rows of [[], [""], [...headShotRows.slice(0, 9), "0"]]) {
    const f = fixture({ "[Head Shot]": rows }), pose = f.lnz.field30dc;
    f.lnz.field118fc = 123;
    pose.field0 = 99;
    [pose.field80, pose.field84, pose.field88] = [77, -88, 9];
    assert.throws(() => direct(f), rows.length === 10
      ? /getNativeLnzLoadingAddress/ : /initialized Head Shot scratch DWORD/);
    assert.equal(pose.field14, 123);
    assert.equal(pose.field0, rows.length === 10 ? 7 : 99);
    assert.deepEqual([pose.field80, pose.field84, pose.field88], [77, -88, 9]);
    assert.equal(f.lnz.field8b0.field17c.field14, rows.length === 10 ? 10 : 0);
    assert.equal(f.lnz.field4, 0);
  }
});

test("Head Shot requires a synchronous nonzero uint32 address only on the retained-pointer path", () => {
  for (const address of [0, -1, 0x100000000, 1.5, Promise.resolve(1)]) {
    const f = fixture({ "[Head Shot]": headShotRows.slice(0, 9) });
    f.world.getNativeLnzLoadingAddress = () => address;
    assert.throws(() => direct(f), /nonzero uint32 LnZ receiver address|synchronous getNativeLnzLoadingAddress/);
    assert.equal(f.lnz.field4, 0);
  }
});

test("Head Shot parse failures preserve prior stores and cursor advancement without publishing", () => {
  for (const locale of ["C", "unsupported"]) {
    const f = fixture({ "[Head Shot]": ["11", "2147483648"] }), pose = f.lnz.field30dc;
    f.lnz.field118fc = 123;
    pose.field0 = 99; pose.field40 = 88;
    f.world.getNativeLnzParserLocale = () => locale;
    assert.throws(() => direct(f), /in-range native atoi|explicit C locale/);
    assert.equal(pose.field14, 123);
    assert.equal(pose.field0, locale === "C" ? 11 : 99);
    assert.equal(pose.field40, 88);
    assert.equal(f.lnz.field8b0.field17c.field14, locale === "C" ? 2 : 1);
    assert.equal(f.lnz.field4, 0);
  }
});

test("Head Shot whole-consumer override still takes precedence over all defaults", () => {
  const f = fixture({ "[Head Shot]": [] });
  f.lnz.field118fc = 123;
  f.world.consumeNativeLnzLoadingSection = function (lnz, section, descriptor, locals) {
    assert.equal(this, f.world); assert.equal(lnz, f.lnz); assert.equal(section, lnz.field8b0);
    assert.equal(descriptor, NATIVE_LNZ_LOADING_CONSUMERS[0]);
    assert.equal(locals.lineThickness, undefined);
    lnz.field30dc.field0 = 55;
  };
  direct(f);
  assert.equal(f.lnz.field30dc.field0, 55);
  assert.equal(f.lnz.field30dc.field14, 0);
  assert.equal(f.lnz.field4, 1);
});

test("native numeric pairs populate head limits and eyes without reader overrides", () => {
  const f = fixture({
    "[Head Rotation Limits]": ["-010,0x20"], "[Head Tilt Limits]": ["-30 40"],
    "[Eyes]": ["1,2", "3,4"],
  });
  direct(f);
  assert.deepEqual([f.lnz.field35b0, f.lnz.field35b4, f.lnz.field35b8, f.lnz.field35bc], [-8, 32, -30, 40]);
  assert.deepEqual([f.lnz.field8a0, f.lnz.field8a4, f.lnz.field8a8, f.lnz.field8ac], [1, 2, 3, 4]);
});

test("eyelid colors use native definition aliases and preserve the second pair member", () => {
  const f = fixture({ "[256 Eyelid Color]": ["255, 9"] });
  direct(f);
  assert.deepEqual([f.lnz.field35c0, f.lnz.field35c4, f.lnz.field35c8], [245, 245, 9]);
});

test("omissions clear exactly 512 bytes and consume selected integer rows", () => {
  const f = fixture({ "[Omissions]": ["1", "511", "1", "", "2"] });
  f.lnz.field35cc = new Uint8Array(514).fill(7);
  direct(f);
  assert.deepEqual([...f.lnz.field35cc].flatMap((value, index) => value ? [[index, value]] : []),
    [[1, 1], [511, 1], [512, 7], [513, 7]]);
});

for (const [line, expected] of [
  ["", [111, 222]], [" \t", [111, 222]], ["4", [4, 222]], ["4,", [4, 222]],
  ["4,8", [4, 8]], ["4 8", [4, 8]], ["4x8", [4, 0]], ["4,,8", [4, 0]],
  ["bad,8", [0, 222]], ["+,8", [0, 222]], ["0x,8", [0, 222]],
  ["09,8", [0, 9]], ["+0x10,-010", [16, -8]], ["1.5 6", [1, 0]],
  ["\t\r\n\v\f4 \t,\v8", [4, 8]], ["4,8 trailing", [4, 8]],
  ["1234567890123456,2", [2147483647, 6]],
  ["-2147483649,2147483648", [-2147483648, 2147483647]],
]) {
  test(`433dd0 shares legacy extraction and preserves unwritten cells: ${JSON.stringify(line)}`, () => {
    const api = createNativeLnzLoading({ getNativeLnzParserLocale: () => "C" });
    const section = { field17c: { field10: item("[Pairs]", [line]), field14: 0 } };
    const left = { value: 111 }, right = { value: 222 };
    assert.equal(api.readPair(section, left, right, 99), line.length !== 0);
    assert.deepEqual([left.value, right.value], expected);
    assert.equal(section.field17c.field14, line.length ? 1 : 0);
  });
}

test("433dd0 absence does not touch cells or locale; failure preserves advanced cursor and prior writes", () => {
  const world = {}, api = createNativeLnzLoading(world);
  const collection = { field10: null, field14: -1 }, section = { field17c: collection };
  assert.equal(api.readPair(section, null, null), false);
  for (const row of [null, bytes("")]) {
    collection.field10 = { field4: [row], field8: 1 }; collection.field14 = 0;
    assert.equal(api.readPair(section, null, null), false);
    assert.equal(collection.field14, 0);
  }
  collection.field10 = item("[Pairs]", ["7,9"]); collection.field14 = 0;
  assert.throws(() => api.readPair(section, {}, {}), /getNativeLnzParserLocale/);
  assert.equal(collection.field14, 1);
  for (const locale of [() => "en-US", async () => "C"]) {
    collection.field14 = 0; world.getNativeLnzParserLocale = locale;
    assert.throws(() => api.readPair(section, {}, {}), /explicit C locale|synchronous/);
    assert.equal(collection.field14, 1);
  }
  world.getNativeLnzParserLocale = () => "C"; collection.field14 = 0;
  const left = {}, error = nativeError(9);
  assert.throws(() => api.readPair(section, left, { set value(_) { throw error; } }), value => value === error);
  assert.equal(left.value, 7);
  assert.equal(collection.field14, 1);
  collection.field14 = 0;
  assert.equal(api.readPair(section, left, left), true);
  assert.equal(left.value, 9);
});

test("native definition aliases are shared with paintball colors without palette clamping", () => {
  for (const [input, output] of [[0, 244], [255, 245], [8, 248], [9, 7], [-1, -1], [256, 256]]) {
    assert.equal(nativeDefinitionColor(input), output);
    const f = fixture({ "[256 Eyelid Color]": [`${input},2`] });
    direct(f);
    assert.deepEqual([f.lnz.field35c0, f.lnz.field35c4, f.lnz.field35c8], [output, output, 2]);
  }
  assert.throws(() => nativeDefinitionColor("0"), /signed DWORD/);
  const f = fixture({ "[256 Eyelid Color]": [""] });
  f.lnz.field35c0 = 8; f.lnz.field35c8 = 17;
  direct(f);
  assert.deepEqual([f.lnz.field35c0, f.lnz.field35c4, f.lnz.field35c8], [248, 248, 17]);
});

test("pair overrides stay live, synchronous and retain their explicit flag argument", () => {
  const world = {}, api = createNativeLnzLoading(world), section = {}, left = {}, right = {};
  world.readNativeLnzLoadingPair = function (...args) {
    assert.equal(this, world);
    assert.deepEqual(args, [section, left, right, 1]);
    left.value = 12;
    return false;
  };
  assert.equal(api.readPair(section, left, right, 1), false);
  assert.equal(left.value, 12);
  world.readNativeLnzLoadingPair = async () => true;
  assert.throws(() => api.readPair(section, left, right), /synchronous/);
});

test("omission index boundaries preserve completed writes and do not publish success", () => {
  for (const index of [-1, 512]) {
    const f = fixture({ "[Omissions]": ["2", `${index}`, "3"] });
    f.lnz.field35cc.fill(7);
    assert.throws(() => direct(f), /in-bounds omission index/);
    assert.equal(f.lnz.field35cc[2], 1);
    assert.equal(f.lnz.field35cc[3], 0);
    assert.equal(f.lnz.field4, 0);
    assert.equal(f.lnz.field8b0.field17c.field14, 2);
  }
  const absent = fixture();
  absent.lnz.field35cc[2] = 7;
  direct(absent);
  assert.equal(absent.lnz.field35cc[2], 7);
  const invalid = fixture({ "[Omissions]": [""] });
  invalid.lnz.field35cc = new Uint8Array(511);
  assert.throws(() => direct(invalid), /512 omission bytes/);
  const nonnumeric = fixture({ "[Omissions]": ["text"] });
  direct(nonnumeric);
  assert.equal(nonnumeric.lnz.field35cc[0], 1);
});

test("Thin/Fat defaults clear both native tables and load rows without a consumer override", () => {
  const f = fixture({ "[Thin/Fat]": ["4,-15,15", "010,0x20,-010", "4 7 9", "511,1,2", "", "3,8,9"] });
  f.lnz.field11904 = new Int32Array(514).fill(77);
  f.lnz.field12104 = new Int32Array(514).fill(88);
  direct(f);
  assert.deepEqual([...f.lnz.field11904].flatMap((value, index) => value ? [[index, value]] : []),
    [[4, 7], [8, 32], [511, 1], [512, 77], [513, 77]]);
  assert.deepEqual([...f.lnz.field12104].flatMap((value, index) => value ? [[index, value]] : []),
    [[4, 9], [8, -8], [511, 2], [512, 88], [513, 88]]);
  assert.equal(f.lnz.field4, 1);
});

for (const [rows, slot, expected] of [
  [["2,10,20", "2,30"], 2, [30, 20]],
  [["2,10,20", "2,,99"], 2, [0, 20]],
  [["2,10,20", "bad,9,10"], 2, [10, 20]],
  [[" \t", "2,3,4"], 2, [3, 4]],
  [["512", "2,3,4"], 2, [3, 4]],
  [["-1,", "2,3,4"], 2, [3, 4]],
  [["2,10,20", "2,  "], 2, [10, 20]],
  [["2,10,20", "2,7x9"], 2, [7, 0]],
  [["2,10,20", "2,7,"], 2, [7, 20]],
  [["010,010,-0X10"], 8, [8, -16]],
  [["511,-2147483649,2147483648"], 511, [-2147483648, 2147483647]],
  [["2,1234567890123456,7"], 2, [2147483647, 6]],
  [["09,1,2"], 0, [9, 1]],
  [["end", "2,3,4"], 2, [3, 4]],
]) {
  test(`Thin/Fat preserves native duplicate and failed-extraction behavior: ${JSON.stringify(rows)}`, () => {
    const f = fixture({ "[Thin/Fat]": rows });
    direct(f);
    assert.deepEqual([f.lnz.field11904[slot], f.lnz.field12104[slot]], expected);
    assert.equal(f.lnz.field4, 1);
  });
}

test("Thin/Fat checks bounds only on actual writes and keeps completed rows on failure", () => {
  for (const index of [-1, 512, 2147483647]) {
    const f = fixture({ "[Thin/Fat]": ["2,10,20", `${index},1,2`, "3,5,6"] });
    assert.throws(() => direct(f), /in-bounds Thin\/Fat index/);
    assert.deepEqual([f.lnz.field11904[2], f.lnz.field12104[2]], [10, 20]);
    assert.deepEqual([f.lnz.field11904[3], f.lnz.field12104[3]], [0, 0]);
    assert.equal(f.lnz.field8b0.field17c.field14, 2);
    assert.equal(f.lnz.field4, 0);
  }
  const f = fixture({ "[Thin/Fat]": ["512", "-1,", "2147483648"] });
  direct(f);
  assert.ok(f.lnz.field11904.every(value => value === 0));
  assert.ok(f.lnz.field12104.every(value => value === 0));
});

test("Thin/Fat clears in native order, requires locale only for actual rows, and honors overrides", () => {
  const absent = fixture();
  absent.lnz.field11904[2] = 7; absent.lnz.field12104[2] = 8;
  direct(absent);
  assert.deepEqual([absent.lnz.field11904[2], absent.lnz.field12104[2]], [7, 8]);

  const empty = fixture({ "[Thin/Fat]": [""] });
  empty.lnz.field11904.fill(7); empty.lnz.field12104.fill(8);
  delete empty.world.getNativeLnzParserLocale;
  direct(empty);
  assert.ok(empty.lnz.field11904.every(value => value === 0));
  assert.ok(empty.lnz.field12104.every(value => value === 0));

  const invalid = fixture({ "[Thin/Fat]": ["2,3,4"] });
  invalid.lnz.field11904.fill(7); invalid.lnz.field12104 = new Int32Array(511).fill(8);
  assert.throws(() => direct(invalid), /Int32Array\(512\)/);
  assert.ok(invalid.lnz.field11904.every(value => value === 0));
  assert.ok(invalid.lnz.field12104.every(value => value === 8));
  assert.equal(invalid.lnz.field8b0.field17c.field14, 0);

  for (const locale of [() => "en-US", async () => "C"]) {
    const f = fixture({ "[Thin/Fat]": ["2,3,4"] });
    f.lnz.field11904.fill(7); f.lnz.field12104.fill(8);
    f.world.getNativeLnzParserLocale = locale;
    assert.throws(() => direct(f), /explicit C locale|synchronous/);
    assert.ok(f.lnz.field11904.every(value => value === 0));
    assert.ok(f.lnz.field12104.every(value => value === 0));
    assert.equal(f.lnz.field8b0.field17c.field14, 1);
  }

  const overridden = fixture({ "[Thin/Fat]": ["unused"] });
  overridden.lnz.field11904[2] = 7;
  let calls = 0;
  overridden.world.consumeNativeLnzLoadingSection = function (lnz, section, descriptor) {
    assert.equal(this, overridden.world);
    assert.equal(lnz, overridden.lnz);
    assert.equal(descriptor.name, "[Thin/Fat]");
    assert.equal(section.field17c.field14, 0);
    calls++;
  };
  direct(overridden);
  assert.equal(calls, 1);
  assert.equal(overridden.lnz.field11904[2], 7);
});

test("movement defaults populate retained records before native publication", () => {
  const f = fixture({
    "[Num Ballz]": ["67"], "[Move]": ["7,0,0,-3", "30,-2,0,0"],
    "[Project Ball]": ["47,48,80"],
  });
  const moves = f.lnz.field12908, projections = f.lnz.field1b270;
  direct(f);
  assert.equal(f.lnz.field12908, moves);
  assert.equal(f.lnz.field1b270, projections);
  assert.deepEqual(moves.slice(0, 10), [7, 0, 0, -3, 7, 30, -2, 0, 0, 30]);
  assert.deepEqual(projections.slice(0, 3), [47, 48, 80]);
  assert.deepEqual([f.lnz.field12904, f.lnz.field1b26c, f.lnz.field1b268], [2, 1, 0]);
  assert.equal(10 in moves, false);
  assert.equal(3 in projections, false);
  assert.equal(f.lnz.field4, 1);
});

test("project default marks added endpoints without inventing an added definition", () => {
  const f = fixture({ "[Num Ballz]": ["67"], "[Project Ball]": ["67,48,80"] });
  direct(f);
  assert.deepEqual(f.lnz.field1b270.slice(0, 3), [67, 48, 80]);
  assert.deepEqual([f.lnz.field1b268, f.lnz.fieldc, f.lnz.field4], [1, 0, 1]);
});

test("scalar override defaults route base and added members without color aliasing or an added-count gate", () => {
  const f = fixture({
    "[Num Ballz]": ["3"],
    "[Ball Size Override]": ["1,-6", "3,9"],
    "[Fuzz Override]": ["1,8", "3,5"],
    "[Outline Color Override]": ["1,255", "3,8"],
  });
  f.lnz.field15110 = new Int32Array(14).fill(-1);
  direct(f);
  assert.deepEqual([f.lnz.field1d270[1], f.lnz.field1ca70[1], f.lnz.fielde7d4[1]], [-6, 8, 255]);
  assert.deepEqual([f.lnz.field15110[9], f.lnz.field15110[6], f.lnz.field15110[5]], [9, 5, 8]);
  assert.equal(f.lnz.fieldc, 0);
  assert.equal(f.lnz.field4, 1);
});

test("loading storage preserves uninitialized movement words and their backing across native reset", () => {
  const f = fixture();
  const moves = f.lnz.field12908, projections = f.lnz.field1b270;
  assert.equal(moves.length, 2560);
  assert.equal(projections.length, 1536);
  assert.equal(0 in moves, false);
  assert.equal(0 in projections, false);
  moves[0] = 17; projections[0] = 29;
  f.lnz.field12904 = 1; f.lnz.field1b26c = 1; f.lnz.field1b268 = 1;
  f.construction.reset(f.lnz);
  assert.equal(f.lnz.field12908, moves);
  assert.equal(f.lnz.field1b270, projections);
  assert.deepEqual([moves[0], projections[0]], [17, 29]);
  assert.equal(1 in moves, false);
  assert.equal(1 in projections, false);
  assert.deepEqual([f.lnz.field12904, f.lnz.field1b26c, f.lnz.field1b268], [0, 0, 0]);
});

test("scalar override failure retains earlier writes and prevents outer publication", () => {
  const f = fixture({ "[Num Ballz]": ["3"], "[Ball Size Override]": ["0,5", "-1,6"] });
  assert.throws(() => direct(f));
  assert.equal(f.lnz.field1d270[0], 5);
  assert.equal(f.lnz.field8b0.field17c.field14, 2);
  assert.equal(f.lnz.field4, 0);
});

test("whisker defaults precede outline fixup, body grouping and publication", () => {
  const f = fixture({ "[Num Ballz]": ["67"], "[Species]": ["1"], "[Whiskers]": ["30,57", "30,58", "31,60"] });
  delete f.world.updateNativeLnzLoadingBallGroups;
  for (const [ball, color] of [[57, 7], [58, 8], [60, 9]]) f.lnz.fieldd7d4[ball] = color;
  f.world.loadNativeLnzLoadingBallTypes = lnz => {
    assert.equal(lnz.field4, 0);
    assert.deepEqual([...lnz.field10014.slice(0, 12)], [30, 57, 7, 30, 58, 8, 31, 60, 9, 0, 0, 0]);
    assert.deepEqual([lnz.field74[57], lnz.field74[58], lnz.field74[60]], [14, 14, 14]);
  };
  direct(f);
  assert.equal(f.lnz.field4, 1);
});

test("only a selected whisker section clears its definition and adjacency buffers", () => {
  for (const selected of [false, true]) {
    const f = fixture(selected ? { "[Whiskers]": [] } : {});
    f.lnz.field10014.fill(7);
    f.lnz.field100d4.fill(8);
    delete f.world.getNativeLnzParserLocale;
    direct(f);
    assert.ok(f.lnz.field10014.every(value => value === (selected ? 0 : 7)));
    assert.ok(f.lnz.field100d4.every(value => value === (selected ? 0 : 8)));
  }
});

test("collection errors keep binding and raw error state unchanged; native body has no catch", () => {
  const f = fixture(), reference = resource(), error = nativeError(57);
  const errorState = { code: 57, previousCode: 12 };
  f.world.getRawMemoryErrorState = () => { throw new Error("outer loader must not consult error state"); };
  f.world.collectNativeLnzLoadingSections = () => { throw error; };
  assert.throws(() => direct(f, 0, reference), value => value === error);
  assert.equal(reference.field174, 1);
  assert.equal(f.lnz.field8c8, reference);
  assert.equal(f.lnz.field8, 17);
  assert.equal(f.lnz.field4, 0);
  assert.deepEqual(errorState, { code: 57, previousCode: 12 });
});

test("472970 counts actual ball and paint groups after an explicit added-ball fixup override", () => {
  const f = fixture({ "[Num Ballz]": ["2"] });
  f.world.loadNativeLnzLoadingAuxiliary = (_target, lnz) => {
    lnz.fieldc = 1;
    lnz.field10 = 1;
    lnz.fieldf7d4.set([0, 2, 4]);
    lnz.field8dc[0].field8 = { field0: [{ field48: 6 }], field4: 1, field8: 1 };
  };
  f.world.copyNativeLnzLoadingAddedBalls = (lnz, first, count) => {
    assert.equal(lnz, f.lnz);
    assert.deepEqual([first, count], [0, 1]);
    assert.equal(lnz.field4, 0);
    lnz.field1510c = 3;
  };
  direct(f);
  assert.equal(f.lnz.field1510c, 3);
  assert.equal(f.lnz.fieldffd4, 11);
  assert.deepEqual([...f.lnz.fieldffd8], [1, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, -1, -1, -1, -1]);
});

test("native errors propagate unchanged, constructor unwinds free allocation, and post-publication failure stays published", () => {
  for (const native of [true, false]) {
    const f = fixture(), error = native ? nativeError(91) : new Error("contract");
    f.world.constructNativeLnzLoadingClothing = () => { throw error; };
    assert.throws(() => direct(f), value => value === error);
    assert.equal(f.events.filter(e => e[0] === "free").length, Number(native));
    assert.equal(f.lnz.field3218, null); assert.equal(f.lnz.field4, 0);
  }
  const f = fixture(), error = nativeError(12), aux = {};
  f.world.loadNativeLnzLoadingAuxiliary = target => { target.value = aux; };
  f.world.finishNativeLnzLoadingAuxiliary = () => { throw error; };
  assert.throws(() => direct(f), value => value === error);
  assert.equal(f.lnz.field4, 1);
  assert.equal(f.lnz.field3214, aux);
});

test("null allocation skips construction, live auxiliary replacement is honored, async hooks rejected", () => {
  const f = fixture({ "[Adjust Clothing]": ["row"] });
  f.world.allocateNativePetConstruction = () => null;
  delete f.world.constructNativeLnzLoadingClothing;
  direct(f);
  assert.equal(f.lnz.field3218, null); assert.equal(f.lnz.field3210, null);
  const async = fixture();
  async.world.updateNativeLnzLoadingBallGroups = () => Promise.resolve();
  assert.throws(() => direct(async), /synchronous updateNativeLnzLoadingBallGroups/);
  assert.equal(async.lnz.field4, 0);
});

test("clothing reads species and resolves its constructor after allocation, not before", () => {
  const f = fixture(), allocation = {};
  f.world.allocateNativePetConstruction = size => {
    assert.equal(size, 0x218);
    f.lnz.field18 = 7;
    f.world.constructNativeLnzLoadingClothing = (value, section, species) => {
      assert.equal(value, allocation); assert.equal(section, f.lnz.field8b0);
      assert.equal(species, 7);
      return value;
    };
    return allocation;
  };
  direct(f);
  assert.equal(f.lnz.field3218, allocation);
});

test("atoi default preserves missing destinations, consumes invalid numeric lines as zero, and rejects overflow", () => {
  const f = fixture({ "[Num Ballz]": ["  -12tail"], "[Species]": ["not a number"] });
  direct(f);
  assert.equal(f.lnz.field8, -12); assert.equal(f.lnz.field18, 0);
  const cursor = f.lnz.field8b0.field17c, target = { value: 81 };
  cursor.field10 = item("x", []); cursor.field14 = 0;
  assert.equal(f.api.readInteger(f.lnz.field8b0, target), false);
  assert.equal(target.value, 81);
  cursor.field10 = item("x", ["2147483648"]); cursor.field14 = 0;
  assert.throws(() => f.api.readInteger(f.lnz.field8b0, target), /in-range native atoi/);
  assert.equal(cursor.field14, 1);
  assert.equal(target.value, 81);
});

test("490050's real truncation store is not replaced with standard safe-string behavior", () => {
  const f = fixture(), section = f.lnz.field8b0, destination = new Uint8Array(8).fill(99);
  section.field17c.field10 = item("x", ["abcdef"]); section.field17c.field14 = 0;
  f.api.readString(section, destination, 4);
  assert.deepEqual([...destination], [97, 98, 99, 100, 99, 99, 99, 0]);
});

test("default433b80 collection is reused with reset, text, RNG and actual parser before outer consumers", () => {
  const f = fixture();
  delete f.world.collectNativeLnzLoadingSections;
  f.world.seedNativeLnzSectionRandom = seed => f.events.push(["seed", seed]);
  f.world.nextNativeLnzSectionRandom = () => 4;
  f.world.getNativeLnzSectionTickCount = () => 170;
  f.world.readNativeLnzSectionResource = (section, name, libraries, text) => {
    f.events.push(["read", section, name, libraries, text]);
    return bytes("[Species]\n2\n[Little one]\nX\n");
  };
  f.world.getNativeLnzParserLocale = () => "C";
  f.world.nextNativeLnzParserRandom = () => 4;
  f.world.reportNativeLnzParserDiagnostic = () => {};
  // The real parser's section/row growth requires concrete allocated slots.
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = size => {
    if (size === 0x10 || size === 0x20) return Array(size / 4);
    return allocate.call(f.world, size);
  };
  direct(f);
  assert.equal(f.lnz.field18, 2);
  assert.equal(f.lnz.field33a8[0], 0);
  assert.deepEqual(f.events.filter(e => e[0] === "seed"), [["seed", 10], ["seed", 9], ["seed", 10]]);
  assert.equal(f.lnz.field8b0.field104, 9);
  assert.equal(f.lnz.field4, 1);
});

import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
test('available groups reads shared paint rows at base/interior storage and preserves every owner byte',()=>{
 for(const offset of [0,12]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),base=heap.hostServices.allocateNativePetConstruction(offset+0x120),raw=heap.bytes(base,offset,0x120),data=new DataView(raw.buffer,raw.byteOffset,raw.length);data.setInt32(0x48,4,true);data.setInt32(0xd8,7,true);const before=raw.slice(),lnz={field8:1,field10:0,fieldf7d4:Int32Array.of(2),field8dc:[{field8:{field0:raw,field4:2,field8:2}}],fieldffd8:new Int32Array(15)};createNativeLnzLoading({}).availableGroups(lnz);assert.equal(lnz.fieldffd4,12);assert.deepEqual([...lnz.fieldffd8],[0,1,3,5,6,8,9,10,11,12,13,14,-1,-1,-1]);assert.deepEqual(raw,before);}
});

test('outer loader clears added-ball, base-ball and paint texture indices past a four-slot Texture List',()=>{
 for(const baseTexture of [0,4]){
  const f=fixture({
   '[Num Ballz]':['2'],
   '[Species]':['1'],
   '[Lnz Version]':['2'],
   '[Ballz Info]':['65,244,0,1,-1,0,0,1',`65,244,0,1,-1,0,0,${baseTexture}`],
   '[Add Ball]':['0,1,2,3,65,244,0,1,0,-1,12,0,0,3,-1','0,1,2,3,65,244,0,1,0,-1,12,0,0,4,-1'],
   '[Paint Ballz]':['0,25,1,0,0,45,-1,1,-1,0,2,1','1,25,1,0,0,45,-1,1,-1,0,4,1'],
  });
  f.lnz.field15110=new Int32Array(14*4);
  f.world.getNativeLnzPaintColorScratch=()=>new Uint8Array(28);
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),slots=heap.hostServices.allocateNativePetConstruction(16);
  for(let i=0;i<4;i++)heap.writePointer(slots,i*4,heap.hostServices.allocateNativePetConstruction(4));
  f.lnz.field8cc={field0:slots,field4:4,field8:4};
  direct(f);
  assert.deepEqual([f.lnz.field8dc[0].field0,f.lnz.field8dc[1].field0,f.lnz.field8dc[2].field0,f.lnz.field8dc[3].field0],[1,baseTexture<4?baseTexture:-1,3,-1]);
  assert.equal(f.lnz.field8dc[0].field8.field0[0].field34,2);
  assert.equal(f.lnz.field8dc[1].field8.field0[0].field34,-1);
  assert.equal(f.lnz.field4,1);
 }
});
