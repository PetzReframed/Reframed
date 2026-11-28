import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeOberonStorage,createNativeOberonConstruction,bindNativeOberonGlobals,NATIVE_OBERON_REFERENCE_VTABLE} from '../../web/petz/native-oberon-construction.js';
import {createNativeSpecialAreaConstruction,NATIVE_SPECIAL_AREA_TABLES as T} from '../../web/petz/native-special-area-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeAdoptionAreaLifecycle} from '../../web/petz/native-adoption-area-lifecycle.js';
import {invokeNativeScreenSaverArea} from '../../web/petz/native-screen-saver-area.js';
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
test('standalone Screen Saver enters mode four with immediate adopted pet admission and restores the stage on exit',()=>{
 const {world,heap,api}=fixture(),area=api.screenSaver(world.allocateNativePetConstruction(0xb34));
 const shell=heap.registerStaticStorage(new Uint8Array(0x764)),stage=heap.registerStaticStorage(new Uint8Array(0xbc)),posts=[];
 const main={},viewportCalls=[];shell.field540=main;shell.field368=17;shell.field370=400;
 shell.field288=0;shell.field28c=0;shell.field290=2560;shell.field294=1440;
 shell.field29c=0;shell.field2a0=0;shell.field2a4=2560;shell.field2a8=1440;
 Object.assign(world,{global668e30:stage,global6587fc:null,global663238:{},getShlGlobals:()=>shell,
  getCursorPos:out=>{new DataView(out.buffer,out.byteOffset).setInt32(0,77,true);},
  resetNativeAlpoInputCursor:(cursor,id,force)=>assert.deepEqual([cursor,id,force],[world.global663238,-100,1]),
  setDesktopSceneViewport:(active,mode)=>viewportCalls.push([active,mode]),
  enterNativeArea4aefd0:a=>{shell.field274=invokeNativeScreenSaverArea(world,a,0x54);
   assert.deepEqual(viewportCalls,[[true,'showcase']]);
   const width={},height={};invokeNativeScreenSaverArea(world,a,0x48,width,height);
   assert.deepEqual([width.field0,height.field0],[2560,1440]);},
  exitNativeArea4af3c0:()=>assert.equal(shell.flag2b,0),getNativeShellGlobalStorage:()=>({global668a84:{flag10:1}}),
  showWindow(){},updateWindow(){},postMessageA:(...args)=>posts.push(args),nativeApplicationInitialize416980:()=>posts.push('splash')
 });
 const dispatcher=createNativeAdoptionAreaLifecycle(world);
 dispatcher.invoke(area,T.screenSaver,0x70);
 assert.deepEqual([area.fieldafc,shell.field274,shell.flag2b,shell.field370,stage[0x11],stage[0xb4]],[77,4,1,0,1,1]);
 assert.deepEqual(posts,['splash',[main,0x859,0x84a50000,0]]);
 dispatcher.invoke(area,T.screenSaver,0x74);
 assert.deepEqual(viewportCalls,[[true,'showcase'],[false,'showcase']]);
 assert.deepEqual([stage[0xb4],shell.flag2b,area.flagb24,area.fieldb20],[0,0,1,17]);
});
test('unknown captured Area identity never receives an inherited initialization body',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0xb34),area=f.api.screenSaver(raw);
 assert.throws(()=>f.api.invoke(area,{address:T.screenSaver.address},0x94),/invokeUnknownNativeSpecialAreaVirtual/);assert.equal(f.manager.field38,0);
});
