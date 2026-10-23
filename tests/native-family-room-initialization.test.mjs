import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeFamilyRoomConstruction,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../web/native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from '../web/native-family-room-initialization.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[];
 const world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52).fill(0xa5),getScriptCallbackGlobals:()=>({field4fc:3}),getNativeRegionAddStackBytes:n=>new Uint8Array(n).fill(0xa5),
  getNativeFamilyRoomInitializationScratch:(_area,n)=>{const raw=heap.registerStackStorage(new Uint8Array(n).fill(0xa5));frames.push(raw);return raw;}};
 const area=createNativeFamilyRoomConstruction(world).construct(world.allocateNativePetConstruction(0xc8c),{container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256});
 return {heap,world,area,frames,api:createNativeFamilyRoomInitialization(world)};
}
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
