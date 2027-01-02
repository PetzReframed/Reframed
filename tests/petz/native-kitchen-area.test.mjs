import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeKitchenConstruction,nativeKitchenTables,NATIVE_KITCHEN_MODULE_SHA256,isNativeKitchenAreaTable}from'../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenInitialization}from'../../web/petz/native-kitchen-initialization.js';
import {createNativeKitchenLifecycle}from'../../web/petz/native-kitchen-lifecycle.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,isNativeSceneDownloadTable,isNativeSceneBannerTable}from'../../web/petz/native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
import {isNativeDownloadAreaDownloadTable,isNativeDownloadAreaBannerTable}from'../../web/petz/native-download-area-construction.js';
import {runNativeSynchronousTask}from'../../web/petz/native-runtime-continuation.js';
import {nativeSoundCacheStorage}from'../../web/petz/native-sound-cache-storage.js';
// Kitchen.env Area_Kitchen: constructor 10002310, GetSprite 10003260,
// RealInitArea 10002660, SetAdjRegion 10002d20, RealFillOnce 10002b00, RunUpdate 10002490.
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getNativeKitchenInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeKitchenLifecycleStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},module={container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256};return{heap,world,module,construct:raw=>createNativeKitchenConstruction(world).construct(raw,module),api:createNativeKitchenInitialization(world),life:createNativeKitchenLifecycle(world)};}
test('Kitchen constructs the shared DownloadArea with its own tables, inline sound handle and cleared sprite slots',()=>{const f=fixture(),area=f.construct(f.world.allocateNativePetConstruction(0xcc0)),t=nativeKitchenTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldcb4.field0,t.head);assert.equal(area.fieldcb4.field4,area.fieldcb4);
 assert.equal(area.flag694,1);for(let o=0xc6c;o<=0xc90;o+=4)assert.equal(area['field'+o.toString(16)],null);for(const k of['fieldca0','fieldca4','fieldcac','fieldcb0','fieldc98','fieldc9c'])assert.equal(area[k],0);assert.equal(area.flagca8,0);assert.equal(area.flagc94,0);
 assert.ok(isNativeKitchenAreaTable(t.root)&&isNativeSceneAreaTable(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'kitchen');assert.ok(isNativeSceneDownloadTable(t.download)&&isNativeDownloadAreaDownloadTable(t.download));assert.ok(isNativeSceneBannerTable(t.banner)&&isNativeDownloadAreaBannerTable(t.banner));});
test('Kitchen GetSprite rejects unknown selectors and returns the secondary XDownload for 1..4',()=>{const f=fixture(),library={};assert.equal(f.api.getSprite(f.module,{field308:5},library),null);for(const field308 of[1,2,3,4]){const out=f.api.getSprite(f.module,{field308},library);assert.equal(out.field0,nativeKitchenTables(f.module).secondary);assert.equal(out.field4,library);}});
test('Kitchen module identity is verified',()=>{assert.throws(()=>nativeKitchenTables({container:'Area/Kitchen.env',sha256:'0'.repeat(64)}),/verified original module/);});
test('Kitchen RealInitArea adds four ledges; a Dogz-only shell builds no lairs; the hum flag rolls (rand>>2)%100<5',()=>{for(const [roll,flag]of[[4*4,1],[4*5,0]]){const f=fixture(),area=f.construct(f.world.allocateNativePetConstruction(0xcc0));let base=0;
  f.world.initializeNativeKitchenDownloadArea=a=>{assert.equal(a,area);base++;};f.world.getShlGlobals=()=>({field278:1});f.world.nextRandom=()=>roll;
  f.api.initialize(area);assert.equal(base,1);assert.equal(area.field65c,4);assert.equal(area.field660,4);
  const rects=[...Array(4)].map((_,i)=>{const l=f.heap.readPointer(area.field658,i*4);assert.equal(l.field0,nativeKitchenTables(f.module).ledge);return l;});assert.equal(rects.length,4);
  assert.equal(area.field684,0);assert.equal(area.fieldc98,0);assert.equal(area.fieldc9c,-9000);assert.equal(area.flagc94,flag);}});
test('Kitchen overrides only its own Area slots and answers +e4 true, +e8 false',()=>{const f=fixture(),t=nativeKitchenTables(f.module);for(const slot of[0x8,0x1c,0x30,0x8c,0x90,0xe4,0xf4])assert.ok(nativeSceneAreaOverrides(t.root,slot));for(const slot of[0x0,0x78,0x7c,0x80,0x84,0xcc,0xe8,0xf0,0xf8])assert.ok(!nativeSceneAreaOverrides(t.root,slot));const v=createNativeSceneAreaVirtuals(f.world);assert.equal(v.flags(t.root,0xe4),1);assert.equal(v.flags(t.root,0xe8),0);});
test('Kitchen RealFillOnce places cat bowls for mode 0, dog bowls for mode 1 and all four for mode 2 at the original random points',()=>{for(const [mode,names]of[[0,['Green Cat Food Bowl','Brown Water Bowl']],[1,['Gray Dog Food Bowl','White Water Bowl']],[2,['Green Cat Food Bowl','Brown Water Bowl','Gray Dog Food Bowl','White Water Bowl']],[3,[]]]){
  const f=fixture(),area=f.construct(f.world.allocateNativePetConstruction(0xcc0)),placed=[];let draws=0;
  f.world.getShlGlobals=()=>({field2ac:0,field2b0:0,field2b4:640,field2b8:480});f.world.nextRandom=()=>4*(1000+draws++);
  f.world.invokeNativeKitchenLifecycleVirtual=(a,t,slot,point)=>{assert.equal(slot,0xbc);assert.deepEqual([point.field0,point.field4],[320,240]);return 200;};
  f.world.initializeNativeHostToy=(a,name,selector,point)=>placed.push([String.fromCharCode(...name.slice(0,name.indexOf(0))),selector,point.field0,point.field4]);
  createNativeKitchenLifecycle(f.world).fillOnce(area,mode,1);
  // max(480-250, horizon 200)=230, deflated by 50: x=50+a%540, y=280+b%150; the x draw comes first.
  assert.deepEqual(placed,names.map((name,i)=>[name,0,50+(1000+2*i)%540,280+(1001+2*i)%150]));}});
test('Kitchen refrigerator hum starts only on every twentieth tick, with its original chance and timers',()=>{const f=fixture(),area=f.construct(f.world.allocateNativePetConstruction(0xcc0)),shell=f.heap.registerStaticStorage(new Uint8Array(0x400));
  const view=new DataView(shell.buffer,shell.byteOffset,0x400);
  f.world.getShlGlobals=()=>Object.assign(shell,{get field368(){return view.getInt32(0x368,true);}});
  area.fieldc6c={execution:{field353c:0}};area.fieldc9c=-9000;let roll=0;f.world.nextRandom=()=>roll;f.world.runNativeKitchenBaseAreaUpdateTask=()=>undefined;
  const life=createNativeKitchenLifecycle(f.world),tick=n=>{view.setInt32(0x368,n,true);runNativeSynchronousTask(life.runUpdateTask(area,()=>{}));};
  tick(41);assert.equal(area.flagc94,0,'off-cycle ticks do nothing');assert.equal(shell[1],1,'Shell+1 is set every update');
  roll=4*2;tick(40);assert.equal(area.flagc94,0,'a draw of 2 is not below 2 with the door shut');
  roll=0;tick(40);assert.equal(area.flagc94,1);assert.equal(area.fieldc98,90);assert.equal(area.fieldc9c,40);
  tick(60);assert.equal(area.flagc94,1,'draws below 95 keep the hum on');assert.equal(area.fieldc98,90);
  roll=4*99;tick(100);assert.equal(area.flagc94,1,'not before c9c+200');
  tick(240);assert.equal(area.flagc94,0,'a draw of 99 after c9c+200 stops the hum');});
for(const restored of [false,true]){
 const edition=restored?'restored':'stock';
 test(`${edition} Kitchen Disable Refrigerator Hum stops an active hum immediately and resumes when unchecked`,()=>{
  const f=fixture();if(restored)f.world.restoredRoomSet={Kitchen:{}};
  const area=f.construct(f.world.allocateNativePetConstruction(0xcc0)),shell=f.heap.registerStaticStorage(new Uint8Array(0x400));
  const view=new DataView(shell.buffer,shell.byteOffset,0x400);shell[0x3ed]=1;
  const sounds=[],stopped=[];let bufferStatus=0;
  const mixer={field0:{}},buffer={field0:{}};
  const cacheRaw=f.heap.registerStaticStorage(new Uint8Array(80*0x15c));
  f.heap.bytes(cacheRaw,8,8).set(new TextEncoder().encode('hum.wav\0'));
  const field65b4c0=Array.from({length:80},(_,i)=>f.heap.bytes(cacheRaw,i*0x15c+8+0x120,4));
  const mixerGlobals={field662070:{},field65b390:1,field65b4c0};
  const [slot]=nativeSoundCacheStorage(mixerGlobals).slots;
  slot.field120=buffer;slot.field124=100;slot.field128=-40;slot.field12c=0;slot.field134=0;slot.field14c=0;slot.flag150=1;
  slot.handle[0]=0;slot.handle[1]=7;slot.handle[2]=1;slot.handle[3]=0;slot.handle[4]=99;
  area.fieldae8.field28=mixer;
  Object.assign(f.world,{
   getShlGlobals:()=>Object.assign(shell,{get field368(){return view.getInt32(0x368,true);}}),
   nextRandom:()=>0,
   runNativeKitchenBaseAreaUpdateTask:()=>undefined,
   getNativeDownloadAreaSoundStackBytes:n=>new Uint8Array(n),
   playNativeDownloadAreaSound48c040:(_actor,out,id,fx)=>{
    sounds.push([id,fx.flagc]);
    out[0]=0;out[1]=7;out[2]=fx.flagc?1:0;out[3]=0;out[4]=99;
   },
   getNativeSoundMixerGlobals:()=>mixerGlobals,
   enterCriticalSection(){},
   leaveCriticalSection(){},
   invokeNativeSoundBuffer:(_buf,_t,method)=>{if(method===0x48)return bufferStatus;if(method===0x34)stopped.push(method);return 0;},
   nativeGameplay:{disableRefrigeratorHum:false},
  });
  area.fieldc6c={execution:{field353c:0}};area.fieldc9c=-9000;
  const life=createNativeKitchenLifecycle(f.world),tick=n=>{view.setInt32(0x368,n,true);runNativeSynchronousTask(life.runUpdateTask(area,()=>{}));};
  tick(40);assert.deepEqual(sounds,[[0xf0,0]]);assert.equal(area.flagc94,1);
  tick(100);assert.deepEqual(sounds,[[0xf0,0],[0xf1,1]]);assert.equal(area.flagca8,1);
  // Toggling Disable Refrigerator Hum stops the looping hum on the next tick without waiting for a 20-tick boundary or playing 0xf2.
  f.world.nativeGameplay.disableRefrigeratorHum=true;
  tick(101);
  assert.equal(area.flagc94,0);assert.equal(area.fieldc98,-1);assert.equal(area.flagca8,0);
  assert.deepEqual(stopped,[0x34]);
  assert.deepEqual(sounds,[[0xf0,0],[0xf1,1]]);
  tick(4000);assert.deepEqual(sounds,[[0xf0,0],[0xf1,1]],'no new hum starts while disabled');
  f.world.nativeGameplay.disableRefrigeratorHum=false;
  tick(4020);assert.deepEqual(sounds,[[0xf0,0],[0xf1,1],[0xf0,0]],'hum cycle resumes when re-enabled');
  assert.equal(area.flagc94,1);
 });
}
