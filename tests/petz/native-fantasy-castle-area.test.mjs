import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeFantasyCastleConstruction,nativeFantasyCastleTables,NATIVE_FANTASY_CASTLE_MODULE_SHA256,isNativeFantasyCastleAreaTable}from'../../web/petz/native-fantasy-castle-construction.js';
import {createNativeFantasyCastleInitialization,NATIVE_FANTASY_CASTLE_REGION}from'../../web/petz/native-fantasy-castle-initialization.js';
import {createNativeFantasyCastleLifecycle,NATIVE_FANTASY_CASTLE_MINI_GAME_RECT}from'../../web/petz/native-fantasy-castle-lifecycle.js';
import {nativeFantasyCastlePropTables,NATIVE_FANTASY_CASTLE_BOOK_GROUPS}from'../../web/petz/native-fantasy-castle-props.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable}from'../../web/petz/native-kitchen-prop-tables.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop}from'../../web/petz/native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
import {isNativeModuleReleasingReferenceTable,NATIVE_REFERENCE_LINK_BASE_VTABLE}from'../../web/petz/native-reference-link.js';
import {runNativeSynchronousTask}from'../../web/petz/native-runtime-continuation.js';
import {createNativeAreaHeadDeletion}from'../../web/petz/native-area-head-deletion.js';
// Fantasy Castle.env Area_FantasyCastle: constructor 100021a0, GetSprite 10002f00, SetAdjRegion
// 10002a00, InitTempAlpo 10002400, RunUpdate 10002cd0, the deleting head 100031e0 -> 100022d0.
const bytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),
  getNativeFantasyCastleInitializationStackBytes:bytes,getNativeFantasyCastleLifecycleStackBytes:bytes,getNativeFantasyCastlePropsStackBytes:bytes},module={container:'Area/Fantasy Castle.env',sha256:NATIVE_FANTASY_CASTLE_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeFantasyCastleConstruction(world).construct(world.allocateNativePetConstruction(0xca8),module),api:createNativeFantasyCastleInitialization(world)};}
function shellOf(f,mode){const b=f.heap.registerStaticStorage(new Uint8Array(0x800));b.field278=mode;b.field2ac={field0:0};b.field2b0=0;b.field2b4=1024;b.field2b8=768;return b;}
test('Fantasy Castle constructs the DownloadArea with its tables, mini-game type 7, no day/night and two smart pointers',()=>{const f=fixture(),area=f.construct(),t=nativeFantasyCastleTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldc9c.field0,t.head);
 assert.equal(area.flag9d8,1);assert.equal(area.fieldae0,7);assert.equal(area.flag694,0);assert.equal(area.flagc80,0);for(const k of['field21c','fieldc6c'])assert.equal(area[k],null,k);
 for(const [key,table] of[['fieldc70','hostLink'],['fieldc8c','toyLink']]){const link=area[key];assert.equal(link.field0,t[table]);assert.equal(link.field4,link);assert.equal(link.fieldc,null);assert.ok(isNativeModuleReleasingReferenceTable(t[table]));}
 assert.ok(isNativeFantasyCastleAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&!nativeSceneExtendsWorldTop(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'fantasyCastle');});
test('Fantasy Castle module identity is verified and GetSprite answers the secondary XDownload for 1..4',()=>{const f=fixture(),library={};assert.throws(()=>nativeFantasyCastleTables({container:'Area/Fantasy Castle.env',sha256:'0'.repeat(64)}),/verified original module/);
 assert.equal(f.api.getSprite(f.module,{field308:5},library),null);for(const field308 of[1,2,3,4]){const out=f.api.getSprite(f.module,{field308},library);assert.equal(out.field0,nativeFantasyCastleTables(f.module).secondary);assert.equal(out.field4,library);}});
test('Fantasy Castle slots: its overrides, +cc true, +e4/+e8 false, no host slots, the knight rectangle and the region',()=>{const f=fixture(),t=nativeFantasyCastleTables(f.module),area=f.construct();
 for(const slot of[0x0,0x8,0x1c,0x78,0x7c,0x8c,0x90,0xcc,0xf4,0xf8])assert.ok(nativeSceneAreaOverrides(t.root,slot),slot.toString(16));
 for(const slot of[0x14,0x20,0x30,0x70,0x74,0x84,0xe4,0xe8,0xf0,0x120,0x134,0x138,0x13c])assert.ok(!nativeSceneAreaOverrides(t.root,slot),slot.toString(16));
 const v=createNativeSceneAreaVirtuals({...f.world,nextRandom:()=>{throw Error('no draw expected');}});assert.equal(v.flags(t.root,0xe4),0);assert.equal(v.flags(t.root,0xe8),0);assert.equal(v.invoke(area,t.root,0xcc),1);assert.equal(v.invoke(area,t.root,0x1c,0,0),undefined);
 assert.deepEqual(NATIVE_FANTASY_CASTLE_MINI_GAME_RECT,[765,50,825,300]);assert.deepEqual(NATIVE_FANTASY_CASTLE_REGION,[75,550,950,650]);});
test('Fantasy Castle sprite classes join the scene prop registry with their Host tables and film subclass',()=>{const f=fixture(),t=nativeFantasyCastlePropTables(f.module);
 for(const [kind,name] of[['fcarmor','armor'],['fcarm','arm'],['fcknight','knight'],['fcbook','book']]){assert.equal(nativeKitchenPropKind(t[name]),kind);assert.equal(nativeKitchenPropHostKind(t[name+'Host']),kind);}
 assert.ok(isNativeKitchenFilmTable(t.film));});
test('Fantasy Castle InitTempAlpo: Petz 5 picks by parity; odd asks InitFillToyz for the Unicorn at a point drawn x first',()=>{const f=fixture(),area=f.construct();const shell=shellOf(f,2),calls=[];
 const draws=[3,300,700];const life=createNativeFantasyCastleLifecycle({...f.world,getShlGlobals:()=>shell,nextRandom:()=>draws.shift()*4,invokeNativeFantasyCastleLifecycleVirtual:(a,t,slot,...args)=>{if(slot===0xbc)return 400;if(slot===0x8c)return life2.initTemp(a);calls.push([slot,String.fromCharCode(...args[0].subarray(0,7)),args[1],args[2].field0,args[2].field4]);return null;}});
 const life2=life;life.initTemp(area);assert.equal(draws.length,0);assert.deepEqual(calls,[[0x20,'Unicorn',0,(300%(974-50))+50,(700%(718-568))+568]]);assert.equal(area.fieldc8c.fieldc,null);});
test('Fantasy Castle InitTempAlpo: Catz loads the Cat Night Light by path without a draw; Dogz always the Unicorn',()=>{const f=fixture(),area=f.construct(),loads=[];
 const life=createNativeFantasyCastleLifecycle({...f.world,getShlGlobals:()=>shellOf(f,0),nextRandom:()=>{throw Error('no draw before a loaded toy');},loadNativeFantasyCastleToy:(type,path,selector)=>{loads.push([type,String.fromCharCode(...path.subarray(0,path.indexOf(0))),selector]);return null;},
  invokeNativeFantasyCastleLifecycleVirtual:(a,t,slot,...args)=>{if(slot===0xbc)return 400;return life2.initTemp(a);}});const life2=life;
 life.initTemp(area);assert.deepEqual(loads,[[2,'\\Resource\\Toyz\\Cat Night Light.toy',0]]);
 const draws=[300,700],calls=[];const dogz=createNativeFantasyCastleLifecycle({...f.world,getShlGlobals:()=>shellOf(f,1),nextRandom:()=>draws.shift()*4,invokeNativeFantasyCastleLifecycleVirtual:(a,t,slot,...args)=>{if(slot===0xbc)return 400;if(slot===0x8c)return dogz2.initTemp(a);calls.push(slot);return null;}});const dogz2=dogz;
 dogz.initTemp(area);assert.deepEqual(calls,[0x20]);assert.equal(draws.length,0);});
test('Fantasy Castle RunUpdate: the played-out book closes, then rests; nothing while the mini-game runs',()=>{const f=fixture(),area=f.construct();const shell=shellOf(f,2);const played=[];
 const controller=f.heap.registerStaticStorage(new Uint8Array(0x18));controller.flag14=0;area.field9d4=controller;
 const film={field10:Uint8Array.from('magicBookopen\0',c=>c.charCodeAt(0)),field114:{field90:2,field98:2}};area.fieldc6c={execution:{field0:null,field3c24:film}};
 const life=createNativeFantasyCastleLifecycle({...f.world,getShlGlobals:()=>shell,runNativeFantasyCastleBaseAreaUpdateTask:()=>undefined,playNativeFantasyCastleBookGroup:(b,g)=>{assert.equal(b,area.fieldc6c);played.push(g);}});
 const book=n=>{film.field10=Uint8Array.from(n+' ',c=>c.charCodeAt(0));};const run=()=>runNativeSynchronousTask(life.runUpdateTask(area,()=>{}));
 run();book(NATIVE_FANTASY_CASTLE_BOOK_GROUPS.closed);run();book(NATIVE_FANTASY_CASTLE_BOOK_GROUPS.close);run();
 film.field114.field90=3;book('magicBookopen');run();film.field114.field90=2;controller.flag14=1;run();
 assert.deepEqual(played,['magicBookclose','magicBookclosestill']);assert.equal(shell[1],0);});
test('Fantasy Castle deleting head deletes the spell book, unlinks the toy and host links, runs ~DownloadArea and frees',()=>{const f=fixture(),area=f.construct(),t=nativeFantasyCastleTables(f.module);let destroyed=0,freed=null;const deleted=[];
 const book=area.fieldc6c=f.world.allocateNativePetConstruction(16);
 const world={...f.world,destroyNativeAreaDownload4afee0:a=>{assert.equal(a,area);for(const k of['fieldc70','fieldc8c'])assert.equal(area[k].field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);destroyed++;},freeNativePetConstruction:p=>{freed=p;},invokeNativeDerivedAreaOwnedVirtual:(target,_t,slot,flags)=>{deleted.push([target,slot,flags]);}};
 createNativeAreaHeadDeletion(world).invoke(area,area.fieldc9c,t.head,8,1);assert.equal(destroyed,1);assert.equal(f.heap.owner(area),freed);assert.deepEqual(deleted,[[book,0,1]]);assert.equal(area.fieldc6c,null);});
