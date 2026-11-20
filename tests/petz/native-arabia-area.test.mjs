import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeArabiaConstruction,nativeArabiaTables,NATIVE_ARABIA_MODULE_SHA256,isNativeArabiaAreaTable}from'../../web/petz/native-arabia-construction.js';
import {createNativeArabiaInitialization}from'../../web/petz/native-arabia-initialization.js';
import {createNativeArabiaLifecycle,NATIVE_ARABIA_THEMED_TOYS,NATIVE_ARABIA_HOST_ARGUMENTS}from'../../web/petz/native-arabia-lifecycle.js';
import {createNativeHostCharacter}from'../../web/petz/native-host-character.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop}from'../../web/petz/native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
import {isNativeModuleReleasingReferenceTable}from'../../web/petz/native-reference-link.js';
import {runNativeSynchronousTask}from'../../web/petz/native-runtime-continuation.js';
// Arabia.env Area_Arabia: constructor 10001110, GetSprite 10002240, RealInitArea
// 10001870, SetAdjRegion 100017d0, RunUpdate 10001680 (street sounds 100013f0),
// InitTempAlpo 10001aa0, KillTempAlpo 10001c30, MakeHostCharacter 10001cf0.
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getNativeArabiaInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeArabiaLifecycleStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeHostCharacterStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},module={container:'Area/Arabia.env',sha256:NATIVE_ARABIA_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeArabiaConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),module),api:createNativeArabiaInitialization(world),life:createNativeArabiaLifecycle(world)};}
test('Arabia constructs the DownloadArea with its tables, mini-game type 4, smart pointer links and cleared lid slots',()=>{const f=fixture(),area=f.construct(),t=nativeArabiaTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldca8.field0,t.head);
 assert.equal(area.flag9d8,1);assert.equal(area.fieldae0,4);assert.equal(area.flag694,1);for(let o=0xc88;o<=0xc94;o+=4)assert.equal(area['field'+o.toString(16)],null);
 for(const [link,table] of [[area.fieldc6c,t.hostLink],[area.fieldc98,t.toyLink]]){assert.equal(link.field0,table);assert.equal(link.field4,link);assert.equal(link.fieldc,null);assert.ok(isNativeModuleReleasingReferenceTable(table));}
 assert.ok(isNativeArabiaAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&nativeSceneExtendsWorldTop(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'arabia');});
test('Arabia module identity is verified and GetSprite answers the secondary XDownload for 1..4',()=>{const f=fixture(),library={};assert.throws(()=>nativeArabiaTables({container:'Area/Arabia.env',sha256:'0'.repeat(64)}),/verified original module/);
 assert.equal(f.api.getSprite(f.module,{field308:5},library),null);for(const field308 of[1,2,3,4]){const out=f.api.getSprite(f.module,{field308},library);assert.equal(out.field0,nativeArabiaTables(f.module).secondary);assert.equal(out.field4,library);}});
test('Arabia RealInitArea adds two ledges and clears the host link and visit flag',()=>{const f=fixture(),area=f.construct();let base=0;f.world.initializeNativeArabiaDownloadArea=a=>{assert.equal(a,area);base++;};area.flagc84=1;
 f.api.initialize(area);assert.equal(base,1);assert.equal(area.field65c,2);assert.equal(area.field660,2);for(let i=0;i<2;i++)assert.equal(f.heap.readPointer(area.field658,i*4).field0,nativeArabiaTables(f.module).ledge);assert.equal(area.flagc84,0);});
test('Arabia overrides its own slots and answers +cc false, +e4 false, +e8 true',()=>{const f=fixture(),t=nativeArabiaTables(f.module),area=f.construct();
 for(const slot of[0x0,0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c])assert.ok(nativeSceneAreaOverrides(t.root,slot));for(const slot of[0x14,0x20,0x70,0x74,0x84,0x134,0x120])assert.ok(!nativeSceneAreaOverrides(t.root,slot));
 const v=createNativeSceneAreaVirtuals(f.world);assert.equal(v.flags(t.root,0xe4),0);assert.equal(v.flags(t.root,0xe8),1);assert.equal(v.invoke(area,t.root,0xcc),0);assert.equal(v.invoke(area,t.root,0x1c,0,1),undefined);
 assert.deepEqual(NATIVE_ARABIA_THEMED_TOYS,['Olive Treat Dish','Blue Tasselled Pillow','Genie Lamp','Snake Basket','Nest Bed']);assert.equal(NATIVE_ARABIA_HOST_ARGUMENTS.length,11);});
test('Arabia street sounds: every twentieth tick a 25% chance, then the original draw ladder',()=>{const f=fixture(),area=f.construct(),bytes=f.heap.registerStaticStorage(new Uint8Array(0x800));let tick=0,draws=[];
 const shell=Object.defineProperty(bytes,'field368',{get:()=>tick});f.world.getShlGlobals=()=>shell;f.world.nextRandom=()=>{if(!draws.length)throw Error('unexpected draw');return draws.shift()*4;};
 f.world.runNativeArabiaBaseAreaUpdateTask=()=>undefined;area.field9d4=null;const life=createNativeArabiaLifecycle(f.world);
 const run=(at,list)=>{tick=at;draws=[...list];runNativeSynchronousTask(life.runUpdateTask(area,()=>{}));assert.deepEqual(draws,[],`tick ${at}`);assert.equal(shell[1],0,'Shell +1 is cleared');};
 run(21,[]);                        // off-cycle: no draw
 run(40,[25]);                      // (rand>>2)%100 >= 25: nothing
 run(40,[0,7,2]);                   // < 8: sound 0xf7 + r%3
 run(40,[0,8,5,9,3,150]);           // 6/10 rung: 0x105 + r%4 with rand2(-100,100) pan
 run(40,[0,8,6,6,6,6,6]);           // every rung fails its first draw
 run(40,[0,8,5,10,5,0,1,100]);          // first rung fails its second draw, the 6/1 rung plays 0xfa + r%3 (rand2 drawn too)
});
test('CreateHostCharacter returns null at once with No Host Characters in Scene (Shell +3f0), before any draw',()=>{const f=fixture(),area=f.construct(),host=createNativeHostCharacter(f.world);
 f.world.global66a820=area;f.world.nextRandom=()=>{throw Error('no draw expected');};f.world.getShlGlobals=()=>({flag3f0:1,field278:0});
 assert.equal(host.create(area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);});
test('MakeHostCharacter skips 80% of calls after a host was made this visit',()=>{const f=fixture(),area=f.construct();let draws=[],created=0;
 f.world.nextRandom=()=>draws.shift()*4;f.world.invokeNativeArabiaLifecycleVirtual=undefined;area.flagc84=1;
 const life=createNativeArabiaLifecycle({...f.world,getNativeArabiaLifecycleStackBytes:f.world.getNativeArabiaLifecycleStackBytes});
 const original=life.invoke;draws=[79];life.makeHost(area);assert.equal(draws.length,0);assert.equal(area.fieldc6c.fieldc,null);});
