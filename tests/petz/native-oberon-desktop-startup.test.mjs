import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeOberonStorage,createNativeOberonConstruction,bindNativeOberonGlobals} from '../../web/petz/native-oberon-construction.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createNativeSpecialAreaConstruction} from '../../web/petz/native-special-area-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),entered=[];
 const world={...heap.hostServices,getPettingScene:()=>null,
  getNativeHostLoadStackBytes:n=>new Uint8Array(n).fill(0xa5),
  getNativeAreaConstructionScratch:()=>new Uint8Array(0x34).fill(0x7d),
  getScriptCallbackGlobals:()=>({field4fc:3,field278:0}),
  readNativeHostOption:()=>{},writeNativeHostOption:()=>{},
  enterNativeArea4aefd0:area=>entered.push(area),
 };
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));
 bindNativeOberonGlobals(world,manager);createNativeOberonConstruction(world).construct(manager);
 const special=createNativeSpecialAreaConstruction(world),desktop=special.transitory(world.allocateNativePetConstruction(0xb08));
 special.invoke(desktop,desktop.field0,0x94);
 const head={};head.field4=head;head.field8=head;
 const fallback={field0:NATIVE_AREA_TABLES.root,field4:{field4:0x10},field14:head};
 world.global668e30=heap.registerStaticStorage(new Uint8Array(0xbc));
 world.global66a840=null;
 world.getShlGlobals=()=>({field288:0,field28c:0,field290:1024,field294:742});
 const api=createNativeOberonInitialization(world);
 return {heap,world,manager,desktop,fallback,entered,select:()=>api.select(manager,fallback,'Fullscreen','Fullscreen')};
}

test('saved Desktop selects the Family Room when the desktop bridge is unavailable',()=>{
 for(const available of [undefined,false]){
  const f=fixture();f.world.desktopSceneAvailable=available;
  f.world.setDesktopSceneViewport=()=>assert.fail('browser startup must not enter Desktop');
  f.select();
  assert.deepEqual(f.entered,[f.fallback]);
  assert.equal(f.manager.field4.fieldc,f.fallback);
  assert.equal(f.manager.field14.fieldc,f.fallback);
  assert.equal(f.heap.bytes(f.world.global668e30)[0x11],0);
 }
});

test('saved Desktop reaches its monitor entry and preserves native startup failure fallback',()=>{
 const f=fixture(),viewports=[];
 f.world.desktopSceneAvailable=true;f.world.global6696c0=19;
 f.world.setDesktopSceneViewport=(active,mode)=>{
  viewports.push([active,mode]);
  assert.equal(f.manager.field4.fieldc,f.desktop);
  assert.equal(f.manager.field14.fieldc,f.desktop);
  assert.equal(f.heap.bytes(f.world.global668e30)[0x11],1);
  throw Object.assign(Error('monitor surface allocation failed'),{nativeCode:1});
 };
 f.select();
 assert.deepEqual(viewports,[[true,'monitor']]);
 assert.deepEqual(f.entered,[f.fallback]);
 assert.equal(f.manager.field4.fieldc,f.fallback);
 assert.equal(f.manager.field14.fieldc,f.fallback);
 assert.equal(f.world.global6696c4,19);
 assert.equal(f.world.global6696c0,0);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
