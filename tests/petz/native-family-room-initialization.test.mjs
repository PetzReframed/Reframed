import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomConstruction,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from '../../web/petz/native-family-room-initialization.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[];
 const world={...heap.hostServices,getShell:()=>({field288:0,field28c:0,field290:1024,field294:768}),getNativeAreaConstructionScratch:()=>new Uint8Array(52).fill(0xa5),getScriptCallbackGlobals:()=>({field4fc:3}),getNativeRegionAddStackBytes:n=>new Uint8Array(n).fill(0xa5),
  getNativeFamilyRoomInitializationScratch:(_area,n)=>{const raw=heap.registerStackStorage(new Uint8Array(n).fill(0xa5));frames.push(raw);return raw;}};
 const area=createNativeFamilyRoomConstruction(world).construct(world.allocateNativePetConstruction(0xc8c),{container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256});
 return {heap,world,area,frames,api:createNativeFamilyRoomInitialization(world)};
}

test('Family Room owns unregistered regions, once-only and RealInit frames but retains diagnostic failure prefix',()=>{const f=fixture();f.world.getNativeFamilyRoomInitializationScratch=(_a,n)=>new Uint8Array(n).fill(0xa5);f.api.configureRegions(f.area);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.initializeNativeHostToy=()=>{};f.api.onceOnly(f.area,2,0);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.initializeNativeFamilyRoomDownloadArea=()=>{};f.world.getShell=()=>({field278:1});f.world.registerNativeFamilyRoomWatchFireGoal=()=>{};f.api.initialize(f.area);assert.equal(f.heap.stackDiagnostics().frames,0);for(const native of [true,false]){const g=fixture(),error=Object.assign(Error('child'),native?{nativeCode:3}:{});g.world.getNativeFamilyRoomInitializationScratch=(_a,n)=>new Uint8Array(n);g.world.initializeNativeFamilyRoomDownloadArea=()=>{throw error;};assert.throws(()=>g.api.initialize(g.area),e=>e===error);assert.equal(g.heap.stackDiagnostics().frames,native?0:1);}});
test('Family Room region override builds actual unions and preserves distinct inaccessible and action regions',()=>{
 const f=fixture();f.api.configureRegions(f.area);const views=createNativeHeapRecordViews(f.heap,f.area.field668);
 for(const [offset,bounds]of [[0x9c,[0,0,1024,289]],[0x2a4,[32,234,77,292]]]){
  views.pointers.add(offset);views.pointers.add(offset+12);const r=views.record(offset,52);assert.ok(r.field4>0);assert.equal(r.field4,r.field10);
  const bytes=f.heap.bytes(r.field0),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const rows=Array.from({length:r.field4},(_,i)=>Array.from({length:4},(_,j)=>v.getInt32(i*16+j*4,true)));
  assert.deepEqual([Math.min(...rows.map(r=>r[0])),Math.min(...rows.map(r=>r[1])),Math.max(...rows.map(r=>r[2])),Math.max(...rows.map(r=>r[3]))],bounds);
 }
 assert.equal(views.record(0,52).field4,0);for(const raw of f.frames)f.heap.releaseStackStorage(raw);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Family Room OnceOnly preserves explicit byte, species toy branches and per-call captured root',()=>{
 for(const mode of [0,1,2,3])for(const explicit of [0,1,256]){
  const f=fixture(),calls=[],foreign={};let scratch;
  const visit=(area,table,slot,name,zero,point)=>{assert.equal(area,f.area);assert.equal(slot,0x20);assert.equal(zero,0);if(scratch)assert.equal(point,scratch);scratch=point;calls.push([Buffer.from(name.subarray(0,name.indexOf(0))).toString(),point.field0,point.field4,table]);area.field0=foreign;};
  f.world.initializeNativeHostToy=(area,...args)=>visit(area,area.field0,0x20,...args);f.world.invokeUnknownNativeFamilyRoomVirtual=visit;
  const original=f.area.field0;f.api.onceOnly(f.area,mode,explicit);
  const expected=[];if((explicit&255)===0)expected.push(['Cuckoo Clock',140,55],['Yellow Picture Frame',547,55]);
  if(mode===0||mode===2)expected.push(['White Pillow',355,405],['Wool Scratching Post',85,470]);
  if(mode===1||mode===2)expected.push(['Blue Pillow',428,430],['Blue Dog Brush',380,109]);
  assert.deepEqual(calls.map(c=>c.slice(0,3)),expected);if(calls.length)assert.equal(calls[0][3],original);for(const c of calls.slice(1))assert.equal(c[3],foreign);
  for(const raw of f.frames)f.heap.releaseStackStorage(raw);
 }
});
test('Family Room RealInit owns two ledges and two real Lairs, captures library before ID callbacks and registers goal last',()=>{
 for(const viewport of [0,1,2]){
  const f=fixture(),library={},changed={},events=[];f.area.fieldaec=library;
  f.world.initializeNativeFamilyRoomDownloadArea=area=>{assert.equal(area,f.area);events.push('base');};
  f.world.getShell=()=>({field278:viewport});let ids=0;
  f.world.mapNativeLoadInfoId=id=>{assert.equal(id,1000);ids++;f.area.fieldaec=changed;return 1100+ids;};
  f.world.invokeNativeLairVirtual=(actor,table,slot,id,lib,path,rect)=>{
   assert.equal(slot,0x2d8);assert.equal(table,actor.execution.field0);assert.equal(table.module,f.area.field0.module);
   assert.equal(lib,ids===1?library:changed);assert.equal(id,1100+ids);assert.ok(path.endsWith(ids===1?'Lair_A.spr':'Lair_B.spr'));
   assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],[125,235,205,250]);events.push('lair');
   if(ids===2)f.area.field0={};
  };
  f.world.invokeUnknownNativeFamilyRoomVirtual=(area,table,slot,actor,zero)=>{assert.equal(area,f.area);assert.equal(slot,0x14);assert.equal(zero,0);assert.equal(f.heap.readPointer(area.field680,(events.filter(x=>x==='admit').length)*4),actor);events.push('admit');};
  f.world.registerNativeFamilyRoomWatchFireGoal=(module,lib,goal)=>{assert.equal(module.container,'Area/Family Room.env');assert.equal(lib,viewport===1?library:changed);assert.equal(f.heap.bytes(goal).length,44);events.push('goal');};
  f.api.initialize(f.area);assert.equal(f.area.field65c,2);assert.equal(f.area.field684,viewport===1?0:2);
  const ledge=f.heap.readPointer(f.area.field658,0);assert.deepEqual([ledge.fieldc,ledge.field10,ledge.field14,ledge.field18],[320,115,735,125]);assert.equal(ledge.field0.rva,0x7828);
  assert.deepEqual(events,viewport===1?['base','goal']:['base','lair','lair','admit','admit','goal']);
  for(const raw of f.frames)f.heap.releaseStackStorage(raw);
 }
});
test('Family Room GetSprite returns actual secondary receiver and auxiliary owners without cloning supplied library',()=>{
 const f=fixture(),module=f.area.field0.module,library={},seen=[];
 f.world.initializeNativeFamilyRoomDownload=(area,info,owner)=>{assert.equal(owner,library);assert.equal(info.field308,0);assert.equal(f.heap.bytes(area).length,0xc8c);seen.push(area);};
 const member=f.api.getSprite(module,{field308:0},library);assert.equal(member,seen[0].fieldae8);
 for(let selector=1;selector<=4;selector++){
  const target=f.api.getSprite(module,{field308:selector},library);assert.equal(f.heap.bytes(target).length,8);assert.equal(target.field0.module,module);assert.equal(target.field0.rva,0x7838);assert.equal(target.field4,library);
 }
 f.world.allocateNativePetConstruction=()=>assert.fail('invalid selector must not allocate');
 assert.equal(f.api.getSprite(module,{field308:5},library),null);assert.equal(f.api.getSprite(module,{field308:-1},library),null);
});

test('canonical Family Host initializes Area name and invokes real once-only placement',()=>{
 const f=fixture(),placements=[];f.world.getScriptCallbackGlobals=()=>({field278:2});f.world.getNativeFamilyRoomInitializationScratch=(_a,n)=>new Uint8Array(n);f.world.readNativeHostOption=()=>{};f.world.writeNativeHostOption=()=>{};f.world.initializeNativeHostToy=(...args)=>placements.push(args);
 f.area.field32a.set(new TextEncoder().encode('Family Room\0'));createNativeHostInitialization(f.area,f.world).init(f.area,3,0,0);
 assert.equal(new TextDecoder().decode(f.area.field9).split('\0')[0],'Family Room');assert.equal(placements.length,6);assert.equal(f.area.field10c,3);assert.equal(f.heap.stackDiagnostics().frames,0);
});
