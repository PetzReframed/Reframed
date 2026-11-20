import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createNativeLnzClothingAdded } from "../../web/petz/native-lnz-clothing-added.js";
import { createNativeLnzClothingConstruction,
  createNativeLnzClothingStorage } from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

const encode = text => new TextEncoder().encode(`${text}\0`);
const decode = bytes => new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
function fixture(rows) {
  const allocations = new Set(), events = [], cache = { field0: null, field4: 0, field8: 0 };
  const scratch = new Uint8Array(56).fill(0xa5);
  const world = {
    getNativeLnzParserLocale() { assert.equal(this, world); return "C"; },
    getNativeLnzTextureLocale() { return "C"; },
    getNativeLnzAddedClothingScratch() { events.push(["scratch"]); return scratch; },
    allocateNativePetConstruction(size) {
      const backing = new Uint8Array(size).fill(0xcd);
      const result = size === 0x144 ? createNativeTextureStorage(backing) :
        size === 0x184 ? createNativeTextureDataStorage(backing) : backing;
      allocations.add(result); events.push(["allocate", size]); return result;
    },
    freeNativePetConstruction(allocation) {
      assert.ok(allocations.delete(allocation), "free actual live owner once"); events.push(["free", allocation]);
    },
    getNativeTextureCache() { return cache; },
    compareNativeTexturePaths(a, b) { const x = decode(a).toLowerCase(), y = decode(b).toLowerCase(); return x === y ? 0 : x < y ? -1 : 1; },
    allocateNativeTextureCache(size) { return createNativeTextureCacheStorage(new Uint8Array(size)); },
    freeNativeTextureCache() {},
    getShlGlobals() { return null; },
    getRawMemoryLibrary(parent) { return { parent }; },
    deleteRawMemoryLibrary() {},
    globalAlloc(_flags, size) { return { bytes: new Uint8Array(size) }; },
    globalLock(handle) { return handle.bytes; }, globalUnlock() {}, globalFree() {},
    // Explicit test image provider, not production pixels or a parser override.
    loadNativeTextureSource(data, texture) {
      events.push(["texture", decode(texture.field18)]);
      const memory = createNativeRawMemory(world);
      memory.allocate(data.field134, 4, 2); memory.lock(data.field134, 0, 0).set([10,19,149,150]);
    },
  };
  const clothing = createNativeLnzClothingConstruction(world);
  const container = createNativeLnzClothingStorage(new Uint8Array(0x218));
  container.field0 = world.allocateNativePetConstruction(0); container.field4 = 0; container.field8 = 0;
  container.fieldc = world.allocateNativePetConstruction(0); container.field10 = 0; container.field14 = 0;
  clothing.resizeVector(container, 0xc, "added", 1);
  const row = clothing.vectorEntry(container, 0xc, "added", 0);
  const section = { field17c: { field10: { field4: rows.map(encode), field8: rows.length }, field14: 0 } };
  const nextLine = s => {
    assert.equal(s, section); const cursor = s.field17c;
    events.push(["next", cursor.field14]);
    return cursor.field14 < cursor.field10.field8 ? cursor.field10.field4[cursor.field14++] : null;
  };
  const api = createNativeLnzClothingAdded(world, { nextLine, clothing });
  const cleanup = () => { clothing.destroy(container, 0); assert.equal(allocations.size, 0); };
  const setRows = rows => {
    section.field17c.field10 = { field4: rows.map(encode), field8: rows.length }; section.field17c.field14 = 0;
  };
  events.length = 0;
  return { world, clothing, row, section, scratch, allocations, events, cleanup, setRows,
    run: () => api.load(row, section, null),
    entry: (offset, kind, index = 0) => clothing.vectorEntry(row, offset, kind, index),
  };
}
const input = (balls = [], lines = [], maps = [], dimensions = "110,104,77") =>
  ["Hat", "end", dimensions, ...balls, "end", ...lines, "end", ...maps, "end"];
const integers = row => [...new Int32Array(row.backing.buffer, row.backing.byteOffset, row.backing.length / 4)];

test("empty category resets counts/defaults, retains vector ownership and consumes only one line", () => {
  const f = fixture(input(["0 1 2 3"], ["0 0"])); f.run();
  const pointers = [f.row.fieldf4, f.row.field100, f.row.field114];
  f.setRows(["EnD", "unread"]); assert.equal(f.run(), false);
  assert.deepEqual([f.row.fieldf4,f.row.field100,f.row.field114], pointers);
  assert.deepEqual([f.row.field4,f.row.fielddc,f.row.fielde0,f.row.fielde4,f.row.fielde8,
    f.row.fieldec,f.row.fieldf0,f.row.fieldf8,f.row.field104,f.row.field118], [0,0,256,256,0,-1,-1,0,0,0]);
  assert.equal(f.section.field17c.field14, 1); f.cleanup();
  const g = fixture([]); assert.equal(g.run(), false); g.cleanup();
});

test("category lookup is exact, while block end comparisons are case insensitive and whole-string", () => {
  for (const [category, expected] of [["Hat",8],["hat",18],["Hat ",18],["Pant_Long",17],["endmore",18]]) {
    const rows = input(); rows[0] = category;
    const f = fixture(rows); assert.equal(f.run(), true);
    assert.equal(f.row.field4, expected); assert.equal(f.row.fielddc, expected); f.cleanup();
  }
  const f = fixture(input(["endmore"])); assert.equal(f.run(), true);
  assert.equal(f.row.field104, 1); assert.equal(f.entry(0x100,"addBall").field0, 0); f.cleanup();
});

test("added rows retain eleven-column layout, defaults, color aliases and native capacities", () => {
  const f = fixture(input(["-24 1 2 3 0 255 6 7 8 9 10", "0 0 0 0 8 9", " "]));
  assert.equal(f.run(), true); assert.equal(f.events.some(e => e[0] === "scratch"), false);
  assert.deepEqual(integers(f.entry(0x100,"addBall")), [-24,1,2,3,244,245,6,7,8,9,19,0,10,-1]);
  assert.deepEqual(integers(f.entry(0x100,"addBall",1)), [0,0,0,0,248,7,0,-1,-1,0,19,0,-1,-1]);
  assert.deepEqual(integers(f.entry(0x100,"addBall",2)), [-1,0,0,0,248,-1,0,-1,-1,0,19,0,-1,-1]);
  assert.deepEqual([f.row.fieldf8,f.row.fieldfc,f.row.field104,f.row.field108], [3,4,3,4]);
  assert.deepEqual([f.row.fieldec,f.row.fieldf0], [3,0]);
  for (let i=0;i<3;i++) assert.equal(f.entry(0xf4,"index",i).field0,-1);
  f.cleanup();
});

test("line rows use kind ball/40 bytes and inherit preceding added-row padding", () => {
  const f = fixture(input(["0 0 0 0 15 15 0 0 0 287454020"], ["1 2", "3 4 5 0 8 9 25 50 1 1"]));
  f.run(); const a=f.entry(0x114,"ball"),b=f.entry(0x114,"ball",1);
  assert.equal(a.backing.length,40);
  assert.deepEqual(integers(a).slice(0,9),[1,2,0,100,100,-1,244,244,0]);
  assert.deepEqual([...a.backing.subarray(36)],[0,0x33,0x22,0x11]);
  assert.deepEqual(integers(b).slice(0,9),[3,4,5,25,50,244,248,7,1]);
  assert.deepEqual([...b.backing.subarray(36)],[1,0x33,0x22,0x11]);
  assert.deepEqual([f.row.fieldec,f.row.fieldf0],[1,2]); f.cleanup();
});

test("line-first rows preserve supplied unknown scratch, and missing scratch is a reached failure", () => {
  const f=fixture(input([], [" "])); f.run(); const row=f.entry(0x114,"ball");
  assert.deepEqual(integers(row).slice(0,2),[0xa5a5a5a5|0,0xa5a5a5a5|0]);
  assert.deepEqual([...row.backing.subarray(36)],[0,0xa5,0xa5,0xa5]); f.cleanup();
  const g=fixture(input([], ["1 2"])); delete g.world.getNativeLnzAddedClothingScratch;
  assert.throws(g.run,/getNativeLnzAddedClothingScratch/); assert.equal(g.row.field118,0); g.cleanup();
});

test("dimension defaults and optional native values survive failed prefixes without clamping", () => {
  const f=fixture(input(["0"],["0 0"],[],"020 0x100 -7 -2 0")); f.run();
  assert.deepEqual([f.row.fielde0,f.row.fielde4,f.row.fielde8,f.row.fieldec,f.row.fieldf0],[16,256,-7,1,0]); f.cleanup();
  const g=fixture(input([],[],[],"bad")); g.run();
  assert.deepEqual([g.row.fielde0,g.row.fielde4,g.row.fielde8,g.row.fieldec,g.row.fieldf0],[0,256,0,0,0]); g.cleanup();
  const h=fixture(["Hat","end"]); assert.throws(h.run,/NUL-terminated/);
  assert.equal(h.row.field4,8); assert.equal(h.row.fielddc,0); h.cleanup();
});

test("remaps retain unchecked allocation access, scanner writes and failed-prefix nonwrites", () => {
  const f=fixture(input(["0","0","0"],["0 1"],["2, 7","0, -3","2147483647"]));
  f.run(); assert.deepEqual([0,1,2].map(i=>f.entry(0xf4,"index",i).field0),[-3,-1,7]); f.cleanup();
  // Capacity4 has a physically allocated fourth slot despite active count3.
  const g=fixture(input(["0","0","0"],[],["3,22"])); g.run();
  assert.equal(g.entry(0xf4,"index",3).field0,22); g.cleanup();
  const h=fixture(input(["0"],[],["-1,5"])); assert.throws(h.run,/backing|index|extent/); h.cleanup();
});

test("allocation failure preserves published remap prefix and added-vector capacity", () => {
  const f=fixture(input(["0 1 2 3"])); const allocate=f.world.allocateNativePetConstruction;
  const error=Object.assign(new Error("malloc56"),{nativeCode:12});
  f.world.allocateNativePetConstruction=function(size){if(size===56)throw error;return allocate.call(this,size);};
  assert.throws(f.run,e=>e===error);
  assert.deepEqual([f.row.fieldf8,f.row.field104,f.row.field108],[1,0,1]);
  assert.equal(f.entry(0xf4,"index").field0,-1); f.cleanup();
});

test("reparse clears actual texture owners and reuses geometry allocations", () => {
  const rows=input(["0"],["0 0"]); rows.splice(1,0,"coat.bmp 1");
  const f=fixture(rows); f.run(); const texture=f.entry(0xd0,"texture");
  assert.equal(f.row.fieldd4,1); assert.ok(f.allocations.has(texture));
  const add=f.row.field100,line=f.row.field114;
  f.setRows(input()); f.run();
  assert.equal(f.allocations.has(texture),false); assert.equal(f.row.fieldd4,0);
  assert.equal(f.row.field100,add); assert.equal(f.row.field114,line); f.cleanup();
});

test("original Bowler Hat and Antlers CLZ rows compose with actual texture ownership and species selection", {
  skip: !process.env.PETZ_GAME_DIR,
}, () => {
  const root=fileURLToPath(new URL("../..",import.meta.url));
  const script=String.raw`
import os,json
from pathlib import Path
from hashlib import sha256
from server.petz.assets import PeFile
result=[]
for filename,name,digest in [('Bowler Hat.clo','CLOT_HATBOWLER','3d71f4764a1b2c1b55274864bfbd39e7386f20347dfa1d2b19fda2e2c0e47213'),('Antlers.clo','CLOT_HATANTLERS','d6e94a9680a8272fa7068dbee8340f03fbe4149872163a64702dfe04e9051766')]:
 data=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Clothes'/filename).get('CLZ',name)
 assert sha256(data).hexdigest()==digest
 for species in [1,2]:
  rows=[]; enabled=True
  for raw in data.decode('cp1252').splitlines():
   line=raw.split(';',1)[0].strip()
   if not line or line.startswith('['):continue
   if line.startswith('#'):
    assert line in ['#1','#2.A','##']
    enabled=line=='##' or line==('#1' if species==1 else '#2.A');continue
   if enabled:rows.append(line)
  result.append({'name':name,'species':species,'rows':rows})
print(json.dumps(result))`;
  const result=spawnSync(`${root}/.venv/Scripts/python.exe`,["-c",script],{cwd:root,encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  for(const source of JSON.parse(result.stdout)) {
    const f=fixture(source.rows); assert.equal(f.run(),true);
    const bowler=source.name==="CLOT_HATBOWLER";
    assert.deepEqual([f.row.field4,f.row.fieldd4,f.row.field104,f.row.field118],[8,1,bowler?18:31,bowler?16:27]);
    assert.equal(f.entry(0x100,"addBall").field0,source.species===1?-24:-52);
    assert.deepEqual([f.row.fielde0,f.row.fielde4,f.row.fielde8],bowler?[110,104,77]:[90,103,65]);
    assert.equal(f.events.filter(e=>e[0]==="texture").length,1);
    assert.equal(f.section.field17c.field14,source.rows.length); f.cleanup();
  }
});
