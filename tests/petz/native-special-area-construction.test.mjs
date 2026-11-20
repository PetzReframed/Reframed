import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeOberonStorage,createNativeOberonConstruction,bindNativeOberonGlobals,NATIVE_OBERON_REFERENCE_VTABLE} from '../../web/petz/native-oberon-construction.js';
import {createNativeSpecialAreaConstruction,NATIVE_SPECIAL_AREA_TABLES as T} from '../../web/petz/native-special-area-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),options=new Map(),events=[];
 const world={...heap.hostServices,getNativeHostLoadStackBytes:n=>new Uint8Array(n).fill(0xa5),getPettingScene:()=>null,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34).fill(0x7d),getScriptCallbackGlobals:()=>({field4fc:3,field278:0}),
  readNativeHostOption(_actor,key,cell){events.push(['read',key]);if(options.has(key))cell.field0=options.get(key);},
  writeNativeHostOption(_actor,key,cell){events.push(['write',key]);options.set(key,cell.field0);},
 };
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));bindNativeOberonGlobals(world,manager);createNativeOberonConstruction(world).construct(manager);
 return{heap,world,manager,options,events,api:createNativeSpecialAreaConstruction(world)};
}
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
for(const [kind,size,headOffset,name] of [['screenSaver',0xb34,0xb28,'Screen Saver'],['transitory',0xb08,0xafc,'Fullscreen']]){
 test(`${kind} constructs real Area members with distinct scene reference and displaced virtual head`,()=>{
  const f=fixture(),raw=f.world.allocateNativePetConstruction(size),area=f.api[kind](raw),head=area[`field${headOffset.toString(16)}`];
  assert.equal(area.field0,T[kind]);assert.equal(area.field4,T[kind+'Vb']);assert.equal(head.field0,T[kind+'Head']);assert.equal(head.field4,head);
  assert.equal(area.fieldae8.field0,NATIVE_OBERON_REFERENCE_VTABLE);assert.equal(area.fieldae8.field4,area.fieldae8);assert.equal(area.fieldae8.fieldc,null);
  assert.equal(area.field66c,31);assert.equal(area.field670,31);assert.equal(area.flag8,0);assert.equal(text(area.field32a),'');
  assert.equal(raw[0x52e],0xa5);assert.equal(raw[0x52f],0xa5);assert.equal(raw[0xaf9],0xa5);
  assert.equal(raw[0xaf8],kind==='screenSaver'?0:0xa5);if(kind==='screenSaver'){for(const o of [0xb04,0xb08,0xb0c,0xb20])assert.equal(new DataView(raw.buffer,raw.byteOffset).getInt32(o,true),0);assert.equal(raw[0xb24],0);assert.equal(raw[0xb25],0);assert.equal(raw[0xb26],0xa5);}
  f.api.invoke(area,area.field0,0x94);assert.equal(text(area.field32a),name);assert.equal(text(area.field9),name);assert.equal(area.flag8,1);assert.equal(area.flagaf8,0);
  assert.equal(f.manager.field38,1);assert.equal(f.manager.sceneReferences[0].fieldc,area);assert.equal(head.field4,f.manager.sceneReferences[0]);assert.equal(area.fieldae8.field4,area.fieldae8);
  assert.deepEqual(f.events.map(e=>e[1]),[`Host ${name}'s OnceOnly`,`Host ${name}'s OnceOnly`,`Host ${name}'s ListSize`]);assert.equal(f.world.global66a820,null);assert.equal(f.heap.stackDiagnostics().frames,0);
 });
 test(`${kind} only unwinds owned virtual head on a native base-constructor error`,()=>{
  for(const native of [false,true]){const f=fixture(),raw=f.world.allocateNativePetConstruction(size),failure=Object.assign(Error('base'),native?{nativeCode:5}:{});let area;
   f.world.constructNativeSpecialAreaBase=(value,flag)=>{assert.equal(flag,0);area=value;throw failure;};
   assert.throws(()=>f.api[kind](raw),e=>e===failure);const head=area[`field${headOffset.toString(16)}`];assert.equal(head.field4,head);assert.equal(head.field0.address,native?NATIVE_REFERENCE_LINK_BASE_VTABLE.address:0x5a76d0);assert.ok(f.heap.bytes(raw));
  }
 });
}
test('unknown captured Area identity never receives an inherited initialization body',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0xb34),area=f.api.screenSaver(raw);
 assert.throws(()=>f.api.invoke(area,{address:T.screenSaver.address},0x94),/invokeUnknownNativeSpecialAreaVirtual/);assert.equal(f.manager.field38,0);
});
