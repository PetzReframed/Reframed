import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeAsianTempleConstruction,nativeAsianTempleTables,NATIVE_ASIAN_TEMPLE_MODULE_SHA256,isNativeAsianTempleAreaTable}from'../../web/petz/native-asian-temple-construction.js';
import {createNativeAsianTempleInitialization,NATIVE_ASIAN_TEMPLE_REGIONS}from'../../web/petz/native-asian-temple-initialization.js';
import {createNativeAsianTempleLifecycle,NATIVE_ASIAN_TEMPLE_MINI_GAME_RECT}from'../../web/petz/native-asian-temple-lifecycle.js';
import {nativeAsianTemplePropTables}from'../../web/petz/native-asian-temple-props.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable}from'../../web/petz/native-kitchen-prop-tables.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop}from'../../web/petz/native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
import {isNativeModuleReleasingReferenceTable}from'../../web/petz/native-reference-link.js';
import {runNativeSynchronousTask}from'../../web/petz/native-runtime-continuation.js';
import {createNativeAreaHeadDeletion}from'../../web/petz/native-area-head-deletion.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE}from'../../web/petz/native-reference-link.js';
// AsianTemple.env Area_AsianTemple: constructor 10001dc0, GetSprite 10002bb0, RealInitArea
// 10002690, SetAdjRegion 10002490, RunUpdate 10002190, RealFillOnce 10002960, the deleting head 10002d90.
const bytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),
  getNativeAsianTempleInitializationStackBytes:bytes,getNativeAsianTempleLifecycleStackBytes:bytes,getNativeAsianTemplePropsStackBytes:bytes},module={container:'Area/AsianTemple.env',sha256:NATIVE_ASIAN_TEMPLE_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeAsianTempleConstruction(world).construct(world.allocateNativePetConstruction(0xca0),module),api:createNativeAsianTempleInitialization(world)};}
function shellAt(f,tick){const b=f.heap.registerStaticStorage(new Uint8Array(0x800));Object.defineProperty(b,'field368',{get:()=>tick.value});b.field278=0;b.field2ac={field0:0};b.field2b0=0;b.field2b4=1024;b.field2b8=768;return b;}
test('AsianTemple constructs the DownloadArea with its tables, mini-game, weather and night flags and the host smart pointer',()=>{const f=fixture(),area=f.construct(),t=nativeAsianTempleTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldc94.field0,t.head);
 for(const k of['flag9d8','flag694','flag6a9','flag9bc','flag9bd','flag9be','flag9bf'])assert.equal(area[k],1,k);assert.equal(area.fieldae0,1);
 for(const k of['field21c','fieldc88','fieldc8c','fieldc90'])assert.equal(area[k],null,k);
 const link=area.fieldc6c;assert.equal(link.field0,t.hostLink);assert.equal(link.field4,link);assert.equal(link.fieldc,null);assert.ok(isNativeModuleReleasingReferenceTable(t.hostLink));
 assert.ok(isNativeAsianTempleAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&nativeSceneExtendsWorldTop(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'asianTemple');});
test('AsianTemple module identity is verified and GetSprite answers the secondary XDownload for 1..4',()=>{const f=fixture(),library={};assert.throws(()=>nativeAsianTempleTables({container:'Area/AsianTemple.env',sha256:'0'.repeat(64)}),/verified original module/);
 assert.equal(f.api.getSprite(f.module,{field308:5},library),null);for(const field308 of[1,2,3,4]){const out=f.api.getSprite(f.module,{field308},library);assert.equal(out.field0,nativeAsianTempleTables(f.module).secondary);assert.equal(out.field4,library);}});
test('AsianTemple slots: the module overrides, +cc false, +e4 false, +e8 true, an empty MakeHostCharacter and the monkey rectangle',()=>{const f=fixture(),t=nativeAsianTempleTables(f.module),area=f.construct();
 for(const slot of[0x0,0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c])assert.ok(nativeSceneAreaOverrides(t.root,slot));for(const slot of[0x14,0x20,0x70,0x74,0x84,0x134,0x120])assert.ok(!nativeSceneAreaOverrides(t.root,slot));
 const v=createNativeSceneAreaVirtuals({...f.world,nextRandom:()=>{throw Error('no draw expected');}});assert.equal(v.flags(t.root,0xe4),0);assert.equal(v.flags(t.root,0xe8),1);assert.equal(v.invoke(area,t.root,0xcc),0);
 assert.equal(v.invoke(area,t.root,0x138),undefined);assert.equal(area.fieldc6c.fieldc,null);
 assert.deepEqual(NATIVE_ASIAN_TEMPLE_MINI_GAME_RECT,[454,265,565,372]);assert.deepEqual(NATIVE_ASIAN_TEMPLE_REGIONS,[[0,480,1024,768],[190,425,415,480],[600,425,790,480]]);});
test('AsianTemple sprite classes join the scene prop registry with their Host tables and film subclass',()=>{const f=fixture(),t=nativeAsianTemplePropTables(f.module);
 for(const [kind,name] of[['atmonkey','monkey'],['atweather','weather'],['atcloudy','cloudy']]){assert.equal(nativeKitchenPropKind(t[name]),kind);assert.equal(nativeKitchenPropHostKind(t[name+'Host']),kind);}
 assert.ok(isNativeKitchenFilmTable(t.film));});
test('AsianTemple RealFillOnce adds the Bacon Treat Box only on the first fill, x drawn first',()=>{const f=fixture(),area=f.construct(),tick={value:0};const shell=shellAt(f,tick);const draws=[300,700],calls=[];
 const world={...f.world,getShlGlobals:()=>shell,nextRandom:()=>draws.shift()*4,invokeNativeAsianTempleLifecycleVirtual:undefined};
 const life=createNativeAsianTempleLifecycle({...world,invokeNativeAsianTempleLifecycleVirtual:(a,t,slot,...args)=>{if(slot===0xbc)return 400;if(slot===0x1c)return life2.fillOnce(a,...args);calls.push([slot,String.fromCharCode(...args[0].subarray(0,15)),args[1],args[2].field0,args[2].field4]);}});
 const life2=life;life.fillOnce(area,0,1);assert.equal(calls.length,0);assert.equal(draws.length,2);
 life.fillOnce(area,2,0);assert.deepEqual(calls,[[0x20,'Bacon Treat Box',0,(300%(974-50))+50,(700%(718-568))+568]]);});
test('AsianTemple RunUpdate: no host off tick 51+, the chime ladder stops at its draws, the cloud transition finishes',()=>{const f=fixture(),area=f.construct(),tick={value:40};const shell=shellAt(f,tick);
 const draws=[24,50,5,12];const life=createNativeAsianTempleLifecycle({...f.world,getShlGlobals:()=>shell,nextRandom:()=>draws.shift()*4,runNativeAsianTempleBaseAreaUpdateTask:()=>undefined,invokeNativeAsianTempleLifecycleVirtual:()=>{throw Error('no host before tick 51');}});
 const controller=f.heap.registerStaticStorage(new Uint8Array(0x18));controller.flag14=0;area.field9d4=controller;
 const night=f.world.allocateNativePetConstruction(0x24);f.heap.bytes(night,0x14,1)[0]=1;area.field690=night;
 const sprite=()=>({execution:{flag3c60:0,flag3c81:0,field3c24:{field114:{field90:0,field98:3}}}});area.fieldc88=sprite();area.fieldc8c=sprite();area.fieldc90=sprite();area.field9c0=3;
 runNativeSynchronousTask(life.runUpdateTask(area,()=>{}));assert.equal(draws.length,0);assert.equal(shell[1],0);assert.equal(area.field9c0,4);});
test('AsianTemple deleting head deletes the three weather sprites, unlinks the host link, runs ~DownloadArea and frees',()=>{const f=fixture(),area=f.construct(),t=nativeAsianTempleTables(f.module);let destroyed=0,freed=null;const deleted=[];
 const sprites=['fieldc88','fieldc8c','fieldc90'].map(k=>(area[k]=f.world.allocateNativePetConstruction(16),area[k]));
 const world={...f.world,destroyNativeAreaDownload4afee0:a=>{assert.equal(a,area);assert.equal(area.fieldc6c.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);destroyed++;},freeNativePetConstruction:p=>{freed=p;},invokeNativeDerivedAreaOwnedVirtual:(target,_t,slot,flags)=>{deleted.push([target,slot,flags]);}};
 createNativeAreaHeadDeletion(world).invoke(area,area.fieldc94,t.head,8,1);assert.equal(destroyed,1);assert.equal(f.heap.owner(area),freed);
 assert.deepEqual(deleted,sprites.map(s=>[s,0,1]));for(const k of['fieldc88','fieldc8c','fieldc90'])assert.equal(area[k],null);});
