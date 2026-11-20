import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeLnzClothingFlat } from "../../web/petz/native-lnz-clothing-flat.js";
import { createNativeLnzClothingConstruction, createNativeLnzClothingRecordStorage,
  nativeLnzClothingPointerView } from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeLnzParser } from "../../web/petz/native-lnz-parser.js";
import { createNativeLnzSections } from "../../web/petz/native-lnz-sections.js";
import { createNativeMemoryLoading } from "../../web/petz/native-memory-loading.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

const encoded = text => new TextEncoder().encode(`${text}\0`);
const text = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0)));
const data = row => new DataView(row.backing.buffer, row.backing.byteOffset, row.backing.byteLength);
function fixture() {
  const allocations = new Set(), frees = [], events = [];
  const scratch = new Uint8Array(0x14c).fill(0x5a), paintScratch = new Uint8Array(28).fill(0x6b);
  const cache = { field0: null, field4: 0, field8: 0 };
  const world = {
    allocateNativePetConstruction(size) {
      const bytes = new Uint8Array(size).fill(0xa5);
      const allocation = size === 0x144 ? createNativeTextureStorage(bytes) :
        size === 0x184 ? createNativeTextureDataStorage(bytes) : bytes;
      allocations.add(allocation); events.push(["allocate", size, allocation]); return allocation;
    },
    freeNativePetConstruction(allocation) {
      assert.ok(allocations.delete(allocation), "free actual live allocation exactly once");
      frees.push(allocation); events.push(["free", allocation]);
    },
    getNativeLnzParserLocale() { return "C"; },
    getNativeLnzTextureLocale() { return "C"; },
    getNativeLnzFlatClothingScratch(record, section) { events.push(["scratch", record, section]); return scratch; },
    getNativeLnzPaintColorScratch() { return paintScratch; },
    getNativeTextureCache() { return cache; },
    compareNativeTexturePaths(a, b) { return text(a).toLowerCase().localeCompare(text(b).toLowerCase()); },
    allocateNativeTextureCache(size) { return createNativeTextureCacheStorage(new Uint8Array(size)); },
    freeNativeTextureCache() {},
    getShlGlobals() { return null; },
    getRawMemoryLibrary(library) { return { parent: library }; },
    deleteRawMemoryLibrary(library) { events.push(["release-library", library]); },
    lockNativeTexturePixels(texture) { events.push(["lock-pixels", texture]); return new Uint8Array(1); },
    unlockNativeTexturePixels(texture) { events.push(["unlock-pixels", texture]); },
  };
  const clothing = createNativeLnzClothingConstruction(world);
  const record = createNativeLnzClothingRecordStorage(new Uint8Array(0x110).fill(0x7c), "flat");
  clothing.initializeRecord(record, "flat");
  function nextLine(section) {
    const c = section.field17c, entry = c.field10;
    events.push(["line", c.field14]);
    if (entry === null || c.field14 < 0 || c.field14 >= entry.field8) return null;
    const row = entry.field4[c.field14];
    if (row === null || row[0] === 0) return null;
    c.field14++; return row;
  }
  const api = createNativeLnzClothingFlat(world, { nextLine, clothing });
  function section(rows) { return { field17c: { field10: { field4: rows.map(encoded), field8: rows.length }, field14: 0 } }; }
  const load = rows => api.load(record, section(rows), null);
  const part = index => clothing.vectorEntry(record, 0xe0, "part", index);
  return { world, clothing, record, api, load, section, part, allocations, frees, events, scratch, paintScratch, cache };
}

test("initial null or full end clears owned children and textures while retaining vector allocations", () => {
  for (const rows of [[], ["END"]]) {
    const f = fixture(), part = f.clothing.appendVector(f.record, 0xe0, "part");
    f.clothing.appendVector(part, 0x24, "paint");
    const paintOwner = part.field24, parts = f.record.fielde0;
    f.clothing.appendVector(f.record, 0xec, "part");
    f.clothing.appendVector(f.record, 0xf8, "line");
    f.clothing.appendVector(f.record, 0x104, "ball");
    f.record.fielddc = 91; f.record.field4 = 12;
    assert.equal(f.load(rows), false);
    assert.deepEqual([f.record.field4, f.record.fielde4, f.record.fieldf0, f.record.fieldfc, f.record.field108], [0,0,0,0,0]);
    assert.equal(f.record.fielde0, parts); assert.equal(f.record.fielde8, 1);
    assert.ok(f.frees.includes(paintOwner)); assert.equal(f.record.fielddc, 91);
    assert.equal(f.events.some(event => event[0] === "scratch"), false);
  }
});

test("category lookup is case sensitive while each geometry end delimiter is a full case-insensitive match", () => {
  for (const [name, expected] of [["Shirt",1],["Pant_Long",17],["shirt",18],["ending",18]]) {
    const f = fixture(); delete f.world.getNativeLnzFlatClothingScratch;
    assert.equal(f.load([name, "end", "EnD", "END", "end"]), true);
    assert.equal(f.record.field4, expected); assert.equal(f.record.fielde4, 0);
  }
});

test("ball rows preserve native field order, color conversion, duplicate base color and exact shrink", () => {
  const f = fixture();
  assert.equal(f.load(["Shirt","end","18,0,255,2,-1,3,4,5","42 8 9 -2 -3 -4 -5 -6","50 35 -1 0 -1 1 0 0","end","end","end"]), true);
  assert.deepEqual([f.record.fielde4, f.record.fielde8], [3,3]);
  assert.deepEqual(Array.from({length:9}, (_, i) => data(f.part(0)).getInt32(i * 4, true)), [18,244,244,245,2,-1,3,4,5]);
  assert.deepEqual(Array.from({length:9}, (_, i) => data(f.part(1)).getInt32(i * 4, true)), [42,248,248,7,-2,-3,-4,-5,-6]);
  assert.equal(f.part(2).field0,50); assert.equal(f.part(2).field28,0);
  assert.ok(f.part(2).field24 instanceof Uint8Array);
  assert.equal(f.events.filter(event => event[0] === "scratch").length,1);
});

test("failed integer prefix writes zero then later fields reuse the actual previous stack bytes", () => {
  const f = fixture();
  f.load(["Hat","end","7 9 8 4 5 6 7 8","bad","end","end","end"]);
  assert.deepEqual(Array.from({length:9}, (_, i) => data(f.part(1)).getInt32(i * 4,true)), [0,7,7,248,4,5,6,7,8]);
  const g = fixture(); new DataView(g.scratch.buffer).setInt32(0xc,123,true);
  g.load(["Hat","end","   ","end","end","end"]);
  assert.equal(g.part(0).field0,123);
  assert.equal(g.part(0).field4,0x5a5a5a5a);
});

test("paint attaches to the first duplicate ID, retains unread parent and never remaps its texture index", () => {
  const f = fixture();
  f.load(["Shirt","end","50 35 -1 0 -1 1 0 0","50 35 -1 0 -1 1 0 0","end",
    "50 82 -.1,.9,-.7 45 -1 4 -1 1 -1 0", "   ", "end", "end"]);
  const part = f.part(0), row = f.clothing.vectorEntry(part,0x24,"paint",0), v = data(row);
  assert.deepEqual([part.field28,part.field2c,f.part(1).field28],[2,2,0]);
  assert.equal(v.getInt32(0x18,true),82);
  assert.equal(v.getInt32(0x68,true),-1);
  const magnitude = Math.sqrt(.01+.81+.49);
  assert.ok(Math.abs(v.getFloat64(0,true)-(-.1/magnitude)) < 1e-15);
  assert.deepEqual([...row.backing.subarray(0x65,0x68)], [0x6b,0x6b,0x6b]);
});

test("missing paint parent reaches native one-past-count storage boundary after the prior rows were published", () => {
  const f = fixture();
  assert.throws(() => f.load(["Shirt","end","7 35 -1 0 -1 1 0 0","end","8 50 0 1 0 35 -1 0 -1 0 -1 0","end"]), /allocated part vector backing/);
  assert.equal(f.record.fielde4,1); assert.equal(f.part(0).field28,0);
});

test("line defaults, raw padding and -1 sentinel are copied from the caller's retained stack frame", () => {
  const f = fixture();
  f.load(["Pant","end","end","end","3 2 2 -1 35,35,100 90 1,0,","bad","end"]);
  assert.deepEqual([f.record.fieldfc,f.record.field100],[2,2]);
  const first = f.clothing.vectorEntry(f.record,0xf8,"line",0), second = f.clothing.vectorEntry(f.record,0xf8,"line",1);
  assert.deepEqual(Array.from({length:9},(_,i)=>data(first).getInt32(i*4,true)),[3,2,2,100,90,-1,35,35,1]);
  assert.deepEqual([...first.backing.subarray(0x24)],[0,0x5a,0x5a,0x5a,255,255,255,255]);
  assert.deepEqual([second.field0,second.field4,second.fieldc,second.field10],[0,2,100,100]);
  assert.equal(data(second).getUint8(0x24),0);
});

test("native failure unwinds a completed temporary part but preserves published destination ownership", () => {
  const f = fixture(), original = f.clothing.copyRecord;
  const boom = Object.assign(new Error("copy"),{nativeCode:7});
  let temporary;
  f.clothing.copyRecord = (destination, source) => { temporary=source.field24; throw boom; };
  assert.throws(()=>f.load(["Shirt","end","7 35 -1 0 -1 1 0 0"]),error=>error===boom);
  assert.equal(f.record.fielde4,1); assert.ok(f.frees.includes(temporary));
  assert.ok(f.allocations.has(f.part(0).field24));
  f.clothing.copyRecord=original;
});

test("host boundary failure does not invent native unwind, and missing scratch is lazy after texture consumption", () => {
  const f=fixture(), boom=new Error("platform"); let temporary;
  f.clothing.copyRecord=(_destination,source)=>{temporary=source.field24;throw boom;};
  assert.throws(()=>f.load(["Shirt","end","7 35 -1 0 -1 1 0 0"]),error=>error===boom);
  assert.ok(f.allocations.has(temporary));
  const g=fixture(), section=g.section(["Shirt","end","7 35 -1 0 -1 1 0 0"]);
  delete g.world.getNativeLnzFlatClothingScratch;
  assert.throws(()=>g.api.load(g.record,section,null),/getNativeLnzFlatClothingScratch/);
  assert.equal(section.field17c.field14,3); assert.equal(g.record.field4,1); assert.equal(g.record.fielde4,0);
});

test("EOF proceeds through the following two native block reads without synthesizing geometry", () => {
  const f=fixture(), section=f.section(["Shirt","end"]);
  assert.equal(f.api.load(f.record,section,null),true);
  assert.deepEqual(f.events.filter(event=>event[0]==="line").map(event=>event[1]),[0,2,2,2]);
});

test("missing parent uses a reachable spare record when actual capacity exceeds count", () => {
  const f=fixture();
  for(let i=0;i<3;i++) f.clothing.appendVector(f.record,0xe0,"part");
  const spare=f.part(1), vector=f.record.fielde0;
  assert.equal(f.record.fielde8,4);
  f.load(["Shirt","end","7 35 -1 0 -1 1 0 0","end","99 50 0 1 0 35 -1 0 -1 0 -1 0","end","end"]);
  assert.equal(spare.field28,1);
  assert.equal(f.clothing.vectorEntry(spare,0x24,"paint",0).field18,50);
  assert.equal(f.part(0).field28,0); assert.equal(f.record.fielde4,1);
  assert.ok(f.frees.includes(vector));
  // The original does not own this out-of-count write during shrink either.
  assert.ok(f.allocations.has(spare.field24));
});

test("final shrinking visits parts, lines, then live nested paints and preserves unused fields", () => {
  const f=fixture(), events=[], shrink=f.clothing.shrinkVector;
  f.clothing.shrinkVector=(owner,offset,kind)=>{events.push([offset,kind]);return shrink(owner,offset,kind);};
  f.record.fielddc=91; f.record.fieldcc=73;
  f.load(["Shirt","end","7 35 -1 0 -1 1 0 0","8 35 -1 0 -1 1 0 0","end","end","end"]);
  assert.deepEqual(events,[[0xe0,"part"],[0xf8,"line"],[0x24,"paint"],[0x24,"paint"]]);
  assert.deepEqual([f.record.fielddc,f.record.fieldcc],[91,73]);
});

test("caller scratch rejects invented sizes and asynchronous values after the reached row", () => {
  for(const scratch of [new Uint8Array(0x14b),Promise.resolve(new Uint8Array(0x14c))]) {
    const f=fixture(); f.world.getNativeLnzFlatClothingScratch=()=>scratch;
    assert.throws(()=>f.load(["Shirt","end","7 35 -1 0 -1 1 0 0"]),/stack backing|synchronous/);
    assert.equal(f.record.fielde4,0); assert.equal(f.record.field4,1);
  }
});

test("texture end-prefix remains distinct and reset releases owned clones while retaining pointer capacity", () => {
  const f=fixture();
  f.load(["Shirt","Coat.bmp 0","ending","end","end","end"]);
  assert.equal(f.record.fieldd4,1);
  const pointer=f.record.fieldd0, texture=nativeLnzClothingPointerView(pointer)[0];
  assert.equal(f.load(["end"]),false);
  assert.equal(f.record.fieldd4,0); assert.equal(f.record.fieldd0,pointer); assert.equal(f.record.fieldd8,1);
  assert.ok(f.frees.includes(texture)); assert.equal(nativeLnzClothingPointerView(pointer)[0],null);
});

const originals = [
  ["Argyle Sweater.clo",18632,1701,"cac2e75b25b0a1bfa47a4d9cb5e62d28e360496b0abbc399c001e9ce292d8d28",[18,42,50,48,7,31,23,47],[38,39,6,2,12,13,36],1],
  ["Reindeer Sweater.clo",17264,1866,"018d4a8def13ef955353fcd351ed6fb828ada0b32c214141b09a83c25aa4f4fd",[18,42,50,48,7,31,23,47],[38,39,6,2,12,13,36,13,36],2],
  ["Sphinx Pants ArabHost.clo",28752,1683,"a1741b115ca27444e16086deaefadae3fe60a1ab3e0df827e90e9276161060ef",[49,19,16,43,40,0,24],[3,25,32,26,33,0,1],2],
];
function acquireOriginalText(source, name) {
  const module={}, resource={source}, handles=new Set(), releases=[];
  const globals={flag18:0,field518:module,field520:0};
  const world={
    getShlGlobals:()=>globals, updateInitGasGuage(){}, getLastError:()=>0,
    findResource(received,id,type){assert.equal(received,module);assert.equal(id,name);assert.equal(type,"CLZ");return resource;},
    sizeofResource(received,found){assert.equal(received,module);assert.equal(found,resource);return source.length;},
    loadResource(received,found){assert.equal(received,module);assert.equal(found,resource);return resource;},
    lockResource(handle){assert.equal(handle,resource);return source;},
    freeResource(handle){assert.equal(handle,resource);releases.push(handle);},
    globalAlloc(_flags,size){const handle={bytes:new Uint8Array(size)};handles.add(handle);return handle;},
    globalLock(handle){assert.ok(handles.has(handle));return handle.bytes;},
    globalUnlock(handle){assert.ok(handles.has(handle));},
    globalFree(handle){assert.ok(handles.delete(handle));},
  };
  const memoryOps=createNativeRawMemory(world), memory=memoryOps.construct({});
  assert.equal(createNativeMemoryLoading(world).load(memory,`${name}.CLZ`,"rt",4,1),0);
  assert.deepEqual(releases,[resource]);
  const bytes=memoryOps.lock(memory,0,0);
  assert.equal(bytes.includes(13),false);assert.equal(bytes.at(-1),0);
  return {bytes,release(){memoryOps.free(memory);assert.equal(handles.size,0);}};
}
for(const [name,offset,size,digest,dog,cat,textureCount] of originals) {
  test(`verified original ${name} is consumed through native preprocessor, textures and both species branches`,{skip:!process.env.PETZ_GAME_DIR},()=>{
    const source=readFileSync(join(process.env.PETZ_GAME_DIR,"Resource","Clothes",name)).subarray(offset,offset+size);
    assert.equal(createHash("sha256").update(source).digest("hex"),digest);
    for(const [branch,expected] of [[1,dog],[0,cat]]) {
      const f=fixture(), section={field104:13,field194:0,field108:new Int32Array(26),
        field198:{field0:[],field4:0,field8:0},field17c:{field0:Array(8),field4:0,field8:8,fieldc:0,field10:null,field14:-1}};
      section.field108[0]=branch;
      const parserWorld={getNativeLnzParserLocale:()=>"C",seedNativeLnzSectionRandom(){},
        nextNativeLnzSectionRandom(){throw new Error("unexpected random directive");},
        allocateNativePetConstruction:size=>Array(size/4),freeNativePetConstruction(){},
        reportNativeLnzParserWarning(){throw new Error("unexpected outside-section row");}};
      const resourceName=name.startsWith("Argyle")?"CLOT_SWEATERARGILE":
        name.startsWith("Reindeer")?"CLOT_SWEATERREINDEER":"CLOT_PANTSSXARABHOST";
      const textOwner=acquireOriginalText(source,resourceName);
      assert.equal(createNativeLnzParser(parserWorld).parse(section,textOwner.bytes),null);
      assert.equal(createNativeLnzSections(parserWorld).select(section.field17c,encoded("[Flat Clothing]")),true);
      assert.equal(f.api.load(f.record,section,null),true);
      assert.equal(f.record.field4,name.startsWith("Sphinx")?2:1);
      assert.deepEqual(Array.from({length:f.record.fielde4},(_,i)=>f.part(i).field0),expected);
      assert.equal(f.record.fieldd4,textureCount);
      const texture=nativeLnzClothingPointerView(f.record.fieldd0)[0];
      assert.match(text(texture.field18),/\.bmp$/i);
      if(name.startsWith("Reindeer")) {
        const parent=Array.from({length:f.record.fielde4},(_,i)=>f.part(i)).find(row=>row.field0===(branch?50:6));
        assert.equal(parent.field28,1);
        assert.equal(f.clothing.vectorEntry(parent,0x24,"paint",0).field18,82);
      }
      if(name.startsWith("Sphinx")) assert.equal(f.record.fieldfc,branch?0:1);
      else assert.equal(f.record.fieldfc,0);
      textOwner.release();
    }
  });
}
