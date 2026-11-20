import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeLnzFlatClothingAttachment } from "../../web/petz/native-lnz-clothing-flat-attachment.js";
import { createNativeLnzClothingConstruction, createNativeLnzClothingRecordStorage } from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeLnzLinesPaint } from "../../web/petz/native-lnz-lines-paint.js";
import { createNativeLnzClothingFlat } from "../../web/petz/native-lnz-clothing-flat.js";
import { createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeLnzParser } from "../../web/petz/native-lnz-parser.js";
import { createNativeLnzSections } from "../../web/petz/native-lnz-sections.js";
import { createNativeMemoryLoading } from "../../web/petz/native-memory-loading.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";
import { nativeLnzAddedDefinition } from "../../web/petz/native-lnz-added-storage.js";

function fixture() {
  const live=new Set(),events=[];
  const world={
    allocateNativePetConstruction(size){const raw=new Uint8Array(size).fill(0xa5);live.add(raw);events.push(["allocate",size,raw]);return raw;},
    freeNativePetConstruction(raw){assert.ok(live.delete(raw),"free exact owned allocation once");events.push(["free",raw]);},
  };
  const clothing=createNativeLnzClothingConstruction(world),owner=createNativeLnzClothingRecordStorage(new Uint8Array(0x110).fill(0x95),"flat");
  clothing.initializeRecord(owner,"flat");
  const lnz={field8:20,field10:10,field18:1,field15110:new Int32Array(512*14),fieldffd4:2,
    fieldffd8:Int32Array.from([3,7,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1]),
    field8dc:Array.from({length:512},()=>({field0:-1,field4:1,field8:{field0:null,field4:0,field8:0}})),
    field3218:{field18:new Uint8Array(512)},field37cc:0,field37d0:0,
    field37d4:new Int32Array(5120),field87d4:new Int32Array(5120)};
  for(const [i,field] of ["fieldd7d4","fielddfd4","fielde7d4","field1ca70","fieldefd4","field1d270","fieldf7d4"].entries())lnz[field]=new Int32Array(512).fill(100+i);
  owner.fieldc8={fieldc:{field184:lnz}};owner.fieldcc=12;
  function part(ball,group=-1,texture=-1){
    const p=clothing.appendVector(owner,0xe0,"part");
    for(const [name,value] of Object.entries({field0:ball,field4:20,field8:21,fieldc:22,field10:23,field14:24,field18:5,field1c:group,field20:texture}))p[name]=value;
    return p;
  }
  const api=createNativeLnzFlatClothingAttachment(world);
  function cleanup(){
    clothing.destroyRecord(owner,"flat");
    for(const row of lnz.field8dc)if(row.field8.field0!==null){world.freeNativePetConstruction(row.field8.field0);row.field8.field0=null;}
  }
  return {world,live,events,owner,lnz,clothing,part,api,cleanup};
}

test("flat attach and detach preserve actual paint backups, apply native groups/textures/size and clear ownership",()=>{
  const f=fixture(),p=f.part(6,3,0);
  f.world.freeNativePetConstruction(f.owner.fieldd0);
  f.owner.fieldd0=[{},null];f.owner.fieldd4=2;f.owner.fieldd8=2;
  // The pointer vector is external to this test: geometry does not clone it.
  const input=f.clothing.appendVector(p,0x24,"paint");input.field18=82;input.field34=0;input.field48=2;
  const output=f.lnz.field8dc[6].field8;
  f.clothing.resizeVector(output,0,"paint",1);
  const original=f.clothing.vectorEntry(output,0,"paint",0);original.field18=43;original.field34=9;original.field48=8;
  original.backing[0x45]=0x62;original.backing[0x8c]=0x63;
  f.lnz.field8dc[6].field0=9;
  f.api.attach(f.owner);
  assert.equal(f.owner.fielddc,1);assert.equal(f.owner.fieldf0,1);
  assert.deepEqual([f.lnz.fieldd7d4[6],f.lnz.fielddfd4[6],f.lnz.fielde7d4[6],f.lnz.field1ca70[6],f.lnz.fieldefd4[6],f.lnz.field1d270[6],f.lnz.fieldf7d4[6]],[20,21,22,23,24,110,7]);
  assert.equal(f.lnz.field8dc[6].field0,12);assert.equal(f.lnz.field3218.field18[6],1);
  assert.deepEqual([original.field18,original.field34,original.field48],[82,12,3]);
  assert.equal(original.backing[0x45],0x62);assert.equal(original.backing[0x8c],0x63);
  assert.deepEqual([input.field34,input.field48],[0,2]);
  f.api.detach(f.owner);
  assert.deepEqual([f.lnz.fieldd7d4[6],f.lnz.field1d270[6],f.lnz.fieldf7d4[6]],[100,105,106]);
  assert.deepEqual([original.field18,original.field34,original.field48],[43,9,8]);
  assert.equal(f.lnz.field8dc[6].field0,9);assert.equal(f.lnz.field3218.field18[6],0);assert.equal(f.owner.fielddc,-1);
  f.owner.fieldd0=null;f.owner.fieldd4=0;f.owner.fieldd8=0;f.cleanup();assert.equal(f.live.size,0);
});

test("native added-ball propagation skips first mapped part, copies later matches, then removes extensions",()=>{
  const f=fixture();f.part(2);const second=f.part(3);
  const paint=f.clothing.appendVector(second,0x24,"paint");paint.field18=71;paint.field34=-1;paint.field48=-1;
  f.lnz.field10=12;nativeLnzAddedDefinition(f.lnz.field15110,10).field0=2;nativeLnzAddedDefinition(f.lnz.field15110,11).field0=3;
  f.api.attach(f.owner);
  assert.equal(f.owner.fielddc,2);assert.equal(f.owner.fielde4,3);
  const extension=f.clothing.vectorEntry(f.owner,0xe0,"part",2);assert.equal(extension.field0,31);
  assert.equal(f.lnz.field3218.field18[30],0);assert.equal(f.lnz.field3218.field18[31],1);
  assert.equal(f.clothing.vectorEntry(f.lnz.field8dc[31].field8,0,"paint",0).field18,71);
  f.api.detach(f.owner);assert.equal(f.owner.fielde4,2);assert.equal(f.lnz.field3218.field18[31],0);
  f.cleanup();assert.equal(f.live.size,0);
});

test("duplicate part rows save all original values before applying either size increment",()=>{
  const f=fixture();f.part(6);f.part(6);
  f.api.attach(f.owner);assert.equal(f.lnz.field1d270[6],115);
  assert.equal(f.clothing.vectorEntry(f.owner,0xec,"part",0).field18,105);
  assert.equal(f.clothing.vectorEntry(f.owner,0xec,"part",1).field18,105);
  f.api.detach(f.owner);assert.equal(f.lnz.field1d270[6],105);
  f.cleanup();assert.equal(f.live.size,0);
});

test("line replacement matches either endpoint order, preserves all forty bytes and rebuilds adjacency",()=>{
  const f=fixture(),line=f.clothing.appendVector(f.owner,0xf8,"line");
  for(let word=0;word<10;word++)line[`field${(word*4).toString(16)}`]=word+40;
  line.field0=4;line.field4=3;line.field24=0x77665501;
  f.lnz.field37cc=1;f.lnz.field37d0=2;
  f.lnz.field37d4.set([3,4,1,2,3,4,5,6,7,0x22334400]);f.lnz.field37d4[10]=-1;
  const before=f.lnz.field37d4.slice(0,10);
  f.api.attach(f.owner);assert.equal(line.field28,0);assert.equal(f.lnz.field37d4[9],0x77665501);
  assert.equal(f.lnz.field87d4[3*10],1);assert.equal(f.lnz.field87d4[4*10],1);
  assert.equal(new Uint8Array(f.lnz.field87d4.buffer)[3*40+36],1);
  f.api.detach(f.owner);assert.deepEqual(f.lnz.field37d4.slice(0,10),before);assert.equal(line.field28,-1);
  assert.equal(new Uint8Array(f.lnz.field87d4.buffer)[3*40+36],0);
  f.cleanup();assert.equal(f.live.size,0);
});

test("species zero still allocates and frees its map without changing clothing and detach is an immediate return",()=>{
  const f=fixture();f.lnz.field18=0;f.part(2);const before=f.owner.fielddc,baseline=new Set(f.live);
  f.api.attach(f.owner);assert.deepEqual(f.live,baseline);assert.equal(f.owner.fielddc,before);assert.equal(f.owner.fieldf0,0);
  f.api.detach(f.owner);assert.deepEqual(f.live,baseline);
  f.cleanup();assert.equal(f.live.size,0);
});

test("native failure unwinds the local map while host backing failure preserves its allocation and mutation prefix",()=>{
  for(const native of [true,false]){
    const f=fixture();f.part(6);const baseline=new Set(f.live),allocate=f.world.allocateNativePetConstruction,error=new Error("backup allocation");
    if(native)error.nativeCode=7;
    let calls=0;f.world.allocateNativePetConstruction=size=>{if(++calls===2)throw error;return allocate(size);};
    assert.throws(()=>f.api.attach(f.owner),value=>value===error);
    assert.equal(f.owner.fielddc,1);assert.equal(f.owner.fieldf8.length,0);assert.equal(f.lnz.field3218.field18[6],0);
    if(native)assert.deepEqual(f.live,baseline);else assert.equal(f.live.size,baseline.size+1);
  }
});

test("missing backing fails at reached map indexing without invented negative index or silent attachment success",()=>{
  const f=fixture();f.part(20);
  assert.throws(()=>f.api.attach(f.owner),/indexed backing/);
  assert.equal(f.owner.fielddc,1);assert.equal(f.owner.fieldf0,0);assert.equal(f.lnz.field3218.field18[20],0);
});

test("adjacency rebuild skips negative first endpoints but retains real byte wrapping and duplicate endpoint writes",()=>{
  const f=fixture();f.lnz.field37d0=257;
  for(let i=0;i<257;i++)f.lnz.field37d4[i*10]=-1;
  f.lnz.field37d4[2560]=4;f.lnz.field37d4[2561]=4;
  createNativeLnzLinesPaint({},{}).rebuildLines(f.lnz);
  assert.equal(f.lnz.field87d4[40],2);assert.equal(new Uint8Array(f.lnz.field87d4.buffer)[164],0);
  f.cleanup();assert.equal(f.live.size,0);
});

test("native extension append failure frees its completed temporary paint vector before the map",()=>{
  const f=fixture();f.part(2);f.part(3);f.lnz.field10=11;f.lnz.field15110[140]=3;
  const baseline=new Set(f.live),allocate=f.world.allocateNativePetConstruction,error=Object.assign(new Error("part growth"),{nativeCode:9});
  f.world.allocateNativePetConstruction=size=>{if(size===4*0x30)throw error;return allocate(size);};
  assert.throws(()=>f.api.attach(f.owner),value=>value===error);
  assert.deepEqual(f.live,baseline);assert.equal(f.owner.fielde4,2);assert.equal(f.owner.fielde8,4);
  const freed=f.events.filter(event=>event[0]==="free").slice(-2).map(event=>event[1].length);
  assert.deepEqual(freed,[0,80]);
});

test("species-zero cleanup clears its unwind state before a native free failure",()=>{
  const f=fixture();f.lnz.field18=0;const error=Object.assign(new Error("free"),{nativeCode:5}),freed=[];
  f.world.freeNativePetConstruction=pointer=>{freed.push(pointer);throw error;};
  assert.throws(()=>f.api.attach(f.owner),value=>value===error);assert.equal(freed.length,1);
});

test("nonnegative groups use native modulo fallback or zero only when no group slots are available",()=>{
  for(const [available,expected] of [[2,7],[0,0]]){
    const f=fixture();f.lnz.fieldffd4=available;f.part(6,3);
    f.api.attach(f.owner);assert.equal(f.lnz.fieldf7d4[6],expected);
    f.api.detach(f.owner);f.cleanup();assert.equal(f.live.size,0);
  }
});

function originalText(source, name) {
  const module={},resource={},handles=new Set();
  const world={getShlGlobals:()=>({flag18:0,field518:module,field520:0}),updateInitGasGuage(){},getLastError:()=>0,
    findResource(owner,id,type){assert.equal(owner,module);assert.equal(id,name);assert.equal(type,"CLZ");return resource;},
    sizeofResource:()=>source.length,loadResource:()=>resource,lockResource:()=>source,freeResource(){},
    globalAlloc(_flags,size){const handle={bytes:new Uint8Array(size)};handles.add(handle);return handle;},
    globalLock:handle=>handle.bytes,globalUnlock(){},globalFree(handle){assert.ok(handles.delete(handle));}};
  const raw=createNativeRawMemory(world),memory=raw.construct({});
  assert.equal(createNativeMemoryLoading(world).load(memory,`${name}.CLZ`,"rt",4,1),0);
  const bytes=raw.lock(memory,0,0);assert.equal(bytes.includes(13),false);
  return {bytes,release(){raw.free(memory);assert.equal(handles.size,0);}};
}
for(const [name,offset,size,digest,resource,counts] of [
  ["Argyle Sweater.clo",18632,1701,"cac2e75b25b0a1bfa47a4d9cb5e62d28e360496b0abbc399c001e9ce292d8d28","CLOT_SWEATERARGILE",[7,8]],
  ["Reindeer Sweater.clo",17264,1866,"018d4a8def13ef955353fcd351ed6fb828ada0b32c214141b09a83c25aa4f4fd","CLOT_SWEATERREINDEER",[9,8]],
]) for(const species of [0,1]) test(`original ${name}, branch${species}: native rt/parser/flat loader then attach and detach`,{skip:!process.env.PETZ_GAME_DIR},()=>{
  const source=readFileSync(join(process.env.PETZ_GAME_DIR,"Resource","Clothes",name)).subarray(offset,offset+size);
  assert.equal(createHash("sha256").update(source).digest("hex"),digest);
  const f=fixture(),cache={field0:null,field4:0,field8:0},cacheOwners=new Set(),parserOwners=new Set(),allocate=f.world.allocateNativePetConstruction;
  Object.assign(f.world,{
    allocateNativePetConstruction(size){
      if(size!==0x144&&size!==0x184)return allocate(size);
      const bytes=new Uint8Array(size).fill(0xa5),allocation=size===0x144?createNativeTextureStorage(bytes):createNativeTextureDataStorage(bytes);
      f.live.add(allocation);return allocation;
    },
    getNativeLnzParserLocale:()=>"C",getNativeLnzTextureLocale:()=>"C",
    getNativeLnzFlatClothingScratch:()=>new Uint8Array(0x14c).fill(0x5a),getNativeLnzPaintColorScratch:()=>new Uint8Array(28).fill(0x6b),
    getNativeTextureCache:()=>cache,getShlGlobals:()=>null,
    compareNativeTexturePaths(a,b){const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));return text(a).toLowerCase().localeCompare(text(b).toLowerCase());},
    allocateNativeTextureCache(size){const allocation=createNativeTextureCacheStorage(new Uint8Array(size));cacheOwners.add(allocation);return allocation;},
    freeNativeTextureCache(allocation){assert.ok(cacheOwners.delete(allocation));},
    // Explicit test probe: this test covers native parsing/mutation/ownership,
    // not image decoding or actor startup. Data/cache ownership remains real.
    lockNativeTexturePixels:()=>new Uint8Array(1),unlockNativeTexturePixels(){},
  });
  const parserWorld={getNativeLnzParserLocale:()=>"C",seedNativeLnzSectionRandom(){},
    nextNativeLnzSectionRandom(){throw new Error("unexpected random directive");},
    allocateNativePetConstruction(size){const allocation=Array(size/4);parserOwners.add(allocation);return allocation;},
    freeNativePetConstruction(allocation){assert.ok(parserOwners.delete(allocation));},
    reportNativeLnzParserWarning(){throw new Error("unexpected outside-section row");}};
  const section={field104:13,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},
    field17c:{field0:Array(8),field4:0,field8:8,fieldc:0,field10:null,field14:-1}};
  section.field108[0]=species;
  const text=originalText(source,resource);
  assert.equal(createNativeLnzParser(parserWorld).parse(section,text.bytes),null);
  assert.equal(createNativeLnzSections(parserWorld).select(section.field17c,new TextEncoder().encode("[Flat Clothing]\0")),true);
  function nextLine(){const cursor=section.field17c,entry=cursor.field10;if(cursor.field14>=entry.field8)return null;return entry.field4[cursor.field14++];}
  assert.equal(createNativeLnzClothingFlat(f.world,{nextLine,clothing:f.clothing}).load(f.owner,section,null),true);
  assert.equal(f.owner.fielde4,counts[species]);assert.equal(f.owner.field4,1);
  f.lnz.field8=67;f.lnz.field18=species?1:2;
  const before=f.lnz.fieldd7d4.slice(),sizeBefore=f.lnz.field1d270.slice();
  f.api.attach(f.owner);
  for(let i=0;i<f.owner.fielde4;i++){
    const part=f.clothing.vectorEntry(f.owner,0xe0,"part",i);assert.equal(f.lnz.field3218.field18[part.field0],1);
  }
  if(name.startsWith("Reindeer")){
    const parent=species?50:6,paint=f.clothing.vectorEntry(f.lnz.field8dc[parent].field8,0,"paint",0);
    assert.equal(paint.field18,82);
  }
  f.api.detach(f.owner);assert.deepEqual(f.lnz.fieldd7d4,before);assert.deepEqual(f.lnz.field1d270,sizeBefore);
  assert.ok(f.lnz.field3218.field18.every(value=>value===0));
  f.cleanup();assert.equal(f.live.size,0);
  if(cache.field0!==null)f.world.freeNativeTextureCache(cache.field0);assert.equal(cacheOwners.size,0);
  for(let i=0;i<section.field17c.field4;i++)parserWorld.freeNativePetConstruction(section.field17c.field0[i].field4);
  if(parserOwners.has(section.field17c.field0))parserWorld.freeNativePetConstruction(section.field17c.field0);
  assert.equal(parserOwners.size,0);text.release();
});

import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeLnzStorage } from "../../web/petz/native-lnz-storage.js";
import { prepareNativeBallzStorage } from "../../web/petz/native-ballz-storage.js";
import { nativeLnzClothingAllocationView } from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeLnzClothingAttachment } from "../../web/petz/native-lnz-clothing-attachment.js";
test("shared-heap Ballz binding is its decorated allocation through flat attach, detach and 454570",()=>{
  const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),initial=h.diagnostics(),world={...h.hostServices},alloc=n=>world.allocateNativePetConstruction(n);
  const lnzRaw=alloc(0x1e274),lnz=createNativeLnzStorage(h,lnzRaw);
  Object.assign(lnz,{field8:20,field10:10,field18:1,fieldffd4:2});lnz.fieldffd8.fill(-1);lnz.fieldffd8.set([3,7]);
  for(const [i,name] of ["fieldd7d4","fielddfd4","fielde7d4","field1ca70","fieldefd4","field1d270","fieldf7d4"].entries())lnz[name].fill(100+i);
  for(const row of lnz.field8dc)row.field0=-1;
  const construction=createNativeLnzClothingConstruction(world),container=nativeLnzClothingAllocationView(alloc(0x218));lnz.field3218=container;
  const row=construction.appendVector(container,0,"flat"),part=construction.appendVector(row,0xe0,"part");
  Object.assign(part,{field0:6,field4:20,field8:21,fieldc:22,field10:23,field14:24,field18:5,field1c:1,field20:-1});
  // 453920 storage: XBallz pointers resolve to this same decorated allocation.
  const ballz=prepareNativeBallzStorage(h,alloc(0xb220));ballz.fieldc=ballz;ballz.field184=lnz;
  const frames=[0,1,2,3].map(()=>({field10:5,field130:1}));frames.forEach((frame,i)=>{ballz.field10cc[i]=frame;});
  const changed=[];world.initAddedBallz=(_actor,node)=>changed.push(["added",node]);world.loadTextures=(_actor,node,clothes)=>changed.push(["textures",node,clothes]);
  const attachment=createNativeLnzClothingAttachment(null,world);
  attachment.attach(container,ballz,1);
  assert.ok(ArrayBuffer.isView(row.fieldc8));assert.equal(row.fieldc8,ballz);
  assert.deepEqual([lnz.fieldd7d4[6],lnz.field1d270[6],lnz.fieldf7d4[6],container.field18[6]],[20,110,7,1]);
  assert.equal(attachment.detach(container),ballz);
  assert.deepEqual([lnz.fieldd7d4[6],lnz.field1d270[6],lnz.fieldf7d4[6],container.field18[6]],[100,105,106,0]);
  // Without a legacy node-key service, ClothesAddBallzChanged receives the actual XBallz.
  assert.deepEqual(changed,[["added",ballz],["textures",ballz,true]]);
  assert.ok(frames.every(frame=>frame.field10===-1&&frame.field130===0));
  assert.equal(row.fieldc8,null);
  for(const row of lnz.field8dc)assert.equal(row.field8.field4,0);
  construction.destroy(container,1);
  for(const raw of [ballz,lnzRaw])world.freeNativePetConstruction(raw);
  assert.deepEqual(h.diagnostics(),initial);
});
