import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSnowSceneConstruction,nativeSnowSceneTables,isNativeSnowSceneAreaTable,NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {nativeSceneOfAreaTable,nativeSceneExtendsWorldTop} from '../../web/petz/native-scene-area-tables.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE,isNativeModuleReleasingReferenceTable} from '../../web/petz/native-reference-link.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,
  getNativeAreaConstructionScratch:()=>new Uint8Array(52).fill(0xa5),getScriptCallbackGlobals:()=>({field4fc:3}),nextRandom:()=>assert.fail('constructor must not consume RNG')};
 const module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeSnowSceneConstruction(world).construct(world.allocateNativePetConstruction(0xcf4),module)};
}

test('Snow constructor uses actual DownloadArea, canonical virtual head and host link while preserving untouched extension bytes',()=>{
 const f=fixture(),area=f.construct(),tables=nativeSnowSceneTables(f.module),bytes=f.heap.bytes(area);
 assert.equal(area.field0,tables.root);assert.equal(area.fieldae8.field0,tables.download);assert.equal(area.fieldc18.field0,tables.banner);assert.equal(area.field4,tables.vb);
 assert.equal(area.fieldce8.field0,tables.head);assert.equal(area.fieldce8.field4,area.fieldce8);assert.equal(area.fieldce8.field8,area.fieldce8);
 assert.equal(area.fieldc6c.field0,tables.hostLink);assert.equal(area.fieldc6c.field4,area.fieldc6c);assert.equal(area.fieldc6c.field8,area.fieldc6c);assert.equal(area.fieldc6c.fieldc,null);
 assert.equal(area.fieldce0,null);assert.equal(area.fieldce4,null);assert.deepEqual([area.flag694,area.flag9bc,area.flag9bd],[1,1,1]);
 assert.deepEqual([...bytes.subarray(0xc7c,0xce0)],Array(0x64).fill(0xa5));
 assert.ok(isNativeSnowSceneAreaTable(tables.root));assert.equal(nativeSceneOfAreaTable(tables.root),'snowScene');assert.equal(nativeSceneExtendsWorldTop(tables.root),true);assert.ok(isNativeModuleReleasingReferenceTable(tables.hostLink));
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Snow storage projects actual pointer slots and leaves eight cooldown DWORDs scalar',()=>{
 const f=fixture(),area=f.construct(),owner=f.world.allocateNativePetConstruction(12);
 for(const offset of [0xae4,0xcb0,0xcb4,0xcb8,0xce0,0xce4]){area['field'+offset.toString(16)]=owner;assert.equal(f.heap.readPointer(area,offset),owner);}
 for(let i=0;i<8;i++){const offset=0xcc0+i*4,value=0x12345000+i;area['field'+offset.toString(16)]=value;assert.equal(new DataView(f.heap.bytes(area).buffer,f.heap.bytes(area).byteOffset).getInt32(offset,true),value);}
 const canonical=area.fieldc6c;assert.equal(f.heap.readPointer(area,0xc70),canonical);assert.equal(f.heap.readPointer(area,0xc74),canonical);
});

test('Snow canonical tables reject cloned table identity and wrong original module identities',()=>{
 const f=fixture(),tables=nativeSnowSceneTables(f.module);assert.equal(nativeSnowSceneTables(f.module),tables);assert.equal(isNativeSnowSceneAreaTable({...tables.root}),false);
 for(const module of [{...f.module,sha256:'0'},{...f.module,container:'Area/South Seas.env'}])assert.throws(()=>nativeSnowSceneTables(module),/verified original module/);
 assert.equal(tables.goalUtilVb.field4,0x3b38);assert.equal(tables.goalUtilHostVb.field4,0x834);
});

test('Snow constructor retires its virtual reference head when actual base construction raises a native error',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0xcf4),error=Object.assign(Error('original allocation failure'),{nativeCode:1});
 f.world.allocateNativePetConstruction=()=>{throw error;};
 assert.throws(()=>createNativeSnowSceneConstruction(f.world).construct(raw,f.module),e=>e===error);
 assert.equal(f.heap.readPointer(raw,0xce8),NATIVE_REFERENCE_LINK_BASE_VTABLE);
 assert.equal(f.heap.readPointer(raw,0xcec),f.heap.readPointer(raw,0xcf0));
 assert.notEqual(f.heap.readPointer(raw,0xce8),NATIVE_AREA_TABLES.linkHead);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

import {createNativeSnowSceneInitialization,NATIVE_SNOW_SCENE_REGIONS} from '../../web/petz/native-snow-scene-initialization.js';
import {initializeNativeBehaviorRegistries,getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeSnowSceneBehaviorRegistration,nativeSnowSceneBehaviorTables} from '../../web/petz/native-snow-scene-behavior-registration.js';
function initializationFixture(mode=1){const f=fixture(),calls=[],shell={field278:mode},draws=[0,0,0,0,0,0,0];let next=4000;
 Object.assign(f.world,{getNativeSnowSceneInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeSnowSceneBehaviorStackBytes:n=>new Uint8Array(n).fill(0xa5),
  initializeNativeSnowSceneDownloadArea:()=>calls.push('base'),getShlGlobals:()=>shell,nextRandom:()=>{assert.ok(draws.length,'unexpected RNG draw');return draws.shift()*4;},mapNativeLoadInfoId:id=>id===1000?1000:next++,
  initializeNativeSnowSceneUtility:(a,id,name)=>{assert.equal(name,null);calls.push(['utility',a,id]);},getRawMemoryLibrary:x=>x,deleteRawMemoryLibrary:()=>{},
  invokeNativeLairVirtual:(a,t,slot,id,library,unused,rect)=>{assert.equal(slot,0x2d8);calls.push(['lair',a,[rect.field0,rect.field4,rect.field8,rect.fieldc]]);},
  invokeNativeSnowSceneInitializationVirtual:(a,t,slot,...args)=>{calls.push(['virtual',slot,a,...args]);if(slot===0x190)a.execution.field3ac4=args[1];}});
 initializeNativeBehaviorRegistries(f.world);draws.splice(0,draws.length,...Array(7).fill(0));const area=f.construct();return{...f,area,draws,calls,api:createNativeSnowSceneInitialization(f.world)};
}
test('Snow RealInit executes actual utility construction and five descriptor registrations, leaving dog mode without lairs',()=>{const f=initializationFixture();f.api.initialize(f.area);const a=f.area,t=nativeSnowSceneTables(f.module);
 assert.equal(a.field684,0);assert.equal(f.draws.length,0);assert.equal(f.calls[0],'base');assert.deepEqual(f.calls.filter(x=>Array.isArray(x)&&x[0]==='utility').map(x=>x[2]),[4000,4001]);
 assert.equal(a.fieldcb4.execution.field0,t.util);assert.equal(a.fieldcb8.execution.field0,t.goalUtil);assert.equal(a.fieldcb8.execution.field3c68.field0,t.goalUtilHead);assert.equal(a.fieldcb8.execution.field3c68.field4,a.fieldcb8.execution.field3c68);
 for(const [actor,name] of[[a.fieldcb4,'ActCold'],[a.fieldcb8,'RunAndSlide']])assert.equal(new TextDecoder().decode(f.heap.bytes(actor,0x3696,name.length)),name);
 assert.deepEqual([a.flagc90,a.flagc91,a.flagc9c,a.fieldc98,a.fieldca4],[1,1,1,-90,-90]);for(let n=0xcc0;n<=0xcdc;n+=4)assert.equal(a['field'+n.toString(16)],0);
 const goals=getNativeGoalRegistry(f.world),plans=getNativePlanRegistry(f.world),states=getNativeActionRegistry(f.world),bt=nativeSnowSceneBehaviorTables(f.module);
 for(const t of[bt.actCold,bt.runAndSlide,bt.watchSnowman]){const rows=goals.field0.filter(x=>x.field0===t);assert.equal(rows.length,1);assert.deepEqual([rows[0].flag18,rows[0].flag19,rows[0].flag1a,rows[0].flag1b],[1,0,0,1]);}
 assert.equal(plans.field0[a.fieldcb8.execution.field3c60].field0,bt.plan);assert.equal(states.field0[a.fieldcb8.execution.field3c64].field0,bt.state);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Snow Catz and mixed modes construct two original lairs and admit them after both initializations',()=>{for(const mode of[0,2]){const f=initializationFixture(mode);f.api.initialize(f.area);const calls=f.calls.filter(x=>Array.isArray(x)&&(x[0]==='lair'||x[1]===0x14));assert.deepEqual(calls.map(x=>x[0]),['lair','lair','virtual','virtual']);assert.deepEqual(calls.slice(0,2).map(x=>x[2]),[[-50,700,-49,701],[1100,275,1101,276]]);assert.equal(f.area.field684,2);assert.equal(f.area.field65c,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}});
test('Snow selector factory initializes the actual Area and preserves native secondary library ownership',()=>{const f=fixture(),api=createNativeSnowSceneInitialization(f.world),library={};f.world.initializeNativeSnowSceneDownload=(a,i,l)=>{assert.equal(a.field0,nativeSnowSceneTables(f.module).root);assert.equal(l,library);};const primary=api.getSprite(f.module,{field308:0},library);assert.equal(primary.field0,nativeSnowSceneTables(f.module).download);for(let field308=1;field308<=4;field308++){const p=api.getSprite(f.module,{field308},library);assert.equal(p.field4,library);assert.equal(p.field0,nativeSnowSceneTables(f.module).secondary);}assert.equal(api.getSprite(f.module,{field308:5},library),null);});

test('Snow RealInit captures outer rand but rand2 sees the live CRT replacement, retaining exact seven-draw order',()=>{const f=initializationFixture(),calls=[];let old=0;f.world.nextRandom=function(){calls.push('captured');if(++old===1)f.world.nextRandom=()=>{calls.push('live');return 4*40;};return 0;};f.api.initialize(f.area);assert.deepEqual(calls,['captured','captured','captured','live','captured','captured','live']);assert.deepEqual([f.area.fieldc98,f.area.fieldca4],[-50,-50]);});
test('Snow descriptor registration native failure destroys the current automatic goal exactly once and releases its frame',()=>{const f=initializationFixture(),owned={},error={nativeCode:91},deleted=[];f.world.registerNativeSnowSceneGoal=(target)=>{target.field4=owned;throw error;};f.world.deleteRawMemoryLibrary=(p,flags)=>deleted.push([p,flags]);assert.throws(()=>f.api.initialize(f.area),e=>e===error);assert.deepEqual(deleted,[[owned,1]]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.area.fieldcb8.execution.field0,nativeSnowSceneTables(f.module).goalUtil);});
test('Snow descriptor clones retain the original library, observe post-retain fields, and unwind failed clone ownership',()=>{const f=initializationFixture(),api=createNativeSnowSceneBehaviorRegistration(f.world),t=nativeSnowSceneBehaviorTables(f.module),raw=f.world.allocateNativePetConstruction(44),goal=api.project(raw,'goal'),g=api.globals(f.module,f.heap);api.construct(goal,'goal',g.field0,g.fieldc,1,0x44454620);goal.field0=t.actCold;const library={},retained={};goal.field4=library;f.world.getRawMemoryLibrary=p=>{assert.equal(p,library);goal.field18=7;return retained;};const clone=api.invoke(goal,8);assert.equal(clone.field18,7);assert.equal(clone.field4,retained);assert.equal(clone.field0,t.actCold);const deleted=[];f.world.deleteRawMemoryLibrary=p=>deleted.push(p);api.invoke(clone,0,1);assert.deepEqual(deleted,[retained]);assert.throws(()=>f.heap.bytes(clone),/freed/);const before=f.heap.diagnostics(),error={nativeCode:2};f.world.getRawMemoryLibrary=()=>{throw error;};assert.throws(()=>api.invoke(goal,8),e=>e===error);assert.deepEqual(f.heap.diagnostics(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

import {clearNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
test('Snow actual registry clear and canonical utility deletion retire the moved head without interpreting plan/state indices as links',()=>{const f=initializationFixture();f.api.initialize(f.area);const actors=[f.area.fieldcb4,f.area.fieldcb8];f.world.getShlGlobals=()=>({flag2d:1});f.world.global66a810={field4c:null,field50:0};clearNativeBehaviorRegistries(f.world);for(const actor of actors){createNativeActorDeletion(f.world).invoke(actor,actor.execution.field0,0,1);assert.throws(()=>f.heap.bytes(actor),/freed/);}assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
test('Snow GoalUtil canonical Host casts to its actual owner and inherited history phase uses captured table identity',()=>{const f=initializationFixture();f.api.initialize(f.area);const router=createNativeSharedWorldRouting(f.world,f.heap);router.install();const a=f.area.fieldcb8,s=a.execution,host=s.field3430,t=host.field0;assert.equal(f.world.castNativeHost(a,host,'AlpoSprite'),a);assert.equal(f.world.castNativeHost(a,host,'Area'),null);assert.equal(f.world.getAlpoInitializationId(a),211);const before=s.field3ba4;f.world.dispatchWorldSpriteUpdate(a,host,4,t);assert.equal(s.field3ba4,before+1);assert.equal(s.flag3690,1);host.field0={...t};assert.throws(()=>f.world.castNativeHost(a,host,'AlpoSprite'),/canonical/);assert.throws(()=>f.world.dispatchWorldSpriteUpdate(a,host,4,host.field0),/registered native update owner/);f.world.dispatchWorldSpriteUpdate(a,host,4,t);assert.equal(s.field3ba4,before+2);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

import {createNativeSnowSceneLifecycle,NATIVE_SNOW_SCENE_HOST_ARGUMENTS} from '../../web/petz/native-snow-scene-lifecycle.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
function lifecycleFixture(){const f=fixture(),area=f.construct(),raw=f.heap.registerStaticStorage(new Uint8Array(0x400)),shell=createNativeHeapRecordViews(f.heap,raw).record(0,0x400);shell.field2ac=0;shell.field2b0=0;shell.field2b4=1024;shell.field2b8=768;shell.field368=1;const opts=f.heap.registerStaticStorage(new Uint8Array(24));area.field690=createNativeHeapRecordViews(f.heap,opts).record(0,24);Object.assign(f.world,{getShlGlobals:()=>shell,getNativeSnowSceneLifecycleStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),runNativeSnowSceneBaseAreaUpdateTask:()=>undefined});return{...f,area,shell,life:createNativeSnowSceneLifecycle(f.world)};}
test('Snow world boundary composes original Area expansion and extends only top by another1000',()=>{const f=lifecycleFixture(),out={};f.world.getShlGlobals=()=>({field2ac:{field0:10,field4:20,field8:1034,fieldc:788}});f.life.invoke(f.area,f.area.field0,0xf0,out);assert.deepEqual(out,{field0:-190,field8:1234,field4:-1180,fieldc:988});});
test('Snow first fill computes bounds even on explicit refill and draws only the original Coal Bag/Sled sequence',()=>{const f=lifecycleFixture(),calls=[],draws=[10,20,30,40];f.world.nextRandom=()=>draws.shift()*4;f.world.invokeNativeSnowSceneLifecycleVirtual=(a,t,slot,...args)=>{if(slot===0xbc){calls.push(['horizon',args[0].field0,args[0].field4]);return 552;}assert.equal(slot,0x20);calls.push([new TextDecoder().decode(args[0]).replace(/\0$/,''),args[1],args[2].field0,args[2].field4]);};f.life.fillOnce(f.area,1,1);assert.equal(draws.length,4);assert.deepEqual(calls,[['horizon',512,384]]);calls.length=0;f.life.fillOnce(f.area,0,0);assert.deepEqual(calls,[['horizon',512,384],['Coal Bag',0,60,622],['Sled',0,80,642]]);assert.equal(draws.length,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('Snow update retains its automatic frame across native base continuation and toggles the live replacement lights before tick gating',()=>{const f=lifecycleFixture(),a=f.area,first={execution:{flag3c60:0}},replacement={execution:{flag3c60:1}},smoke={execution:{flag3c60:0}};a.fieldce0=smoke;a.fieldce4=first;a.field690.flag14=1;f.world.runNativeSnowSceneBaseAreaUpdateTask=function*(){yield{kind:'test-native-base'};};f.world.nextRandom=()=>{a.fieldce4=replacement;return 0;};const task=f.life.runUpdateTask(a,()=>{});assert.deepEqual(task.next(),{done:false,value:{kind:'test-native-base'}});assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(task.next().done,true);assert.equal(smoke.execution.flag3c60,1);assert.equal(first.execution.flag3c60,0);assert.equal(replacement.execution.flag3c60,0);assert.equal(f.heap.bytes(f.shell,1,1)[0],1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('Snow day update skips lights RNG and twentieth-tick ambience consumes exact gated draws without spawning geese',()=>{const f=lifecycleFixture(),a=f.area,light={execution:{flag3c60:1}},events=[];a.fieldce4=light;a.flagc90=0;a.flagc91=0;a.flagc9c=0;f.shell.field368=60;let count=0;f.world.nextRandom=()=>{count++;return 396;};f.world.invokeNativeSnowSceneLifecycleVirtual=(owner,t,slot)=>{assert.equal(slot,0x138);events.push('host');};f.life.runUpdate(a,()=>{});assert.equal(light.execution.flag3c60,0);assert.equal(count,6);assert.deepEqual(events,['host']);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('Snow KillTemp clears each slot only after native deletion and preserves later owners after failure',()=>{const f=lifecycleFixture(),a=f.area,actors=[0,1,2].map(i=>({execution:{field0:{i}}})),seen=[],error={nativeCode:9};[a.fieldae4,a.fieldce0,a.fieldce4]=actors;f.world.invokeNativeSnowSceneTemporaryVirtual=(actor,t,slot,flag)=>{assert.equal(slot,0);assert.equal(flag,1);seen.push(actor);if(actor===actors[1])throw error;};assert.throws(()=>f.life.killTemp(a),e=>e===error);assert.equal(a.fieldae4,null);assert.equal(a.fieldce0,actors[1]);assert.equal(a.fieldce4,actors[2]);assert.deepEqual(seen,actors.slice(0,2));assert.equal(NATIVE_SNOW_SCENE_HOST_ARGUMENTS[10],1);});

import {NATIVE_SNOW_SPRITE_TABLES} from '../../web/petz/native-snow-sprite.js';
import {nativeSnowScenePropTables} from '../../web/petz/native-snow-scene-props.js';
test('Snow keeps its loose or mounted carrot on repeat entry and repairs older duplicates',()=>{
 const f=lifecycleFixture(),area=f.area,module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Carrot Seeds.toy');
 const factory=createNativeFamilyRoomToyConstruction(f.world);
 f.world.nextRandom=()=>0;
 const make=()=>{const actor=factory.construct(f.world.allocateNativePetConstruction(0x3ca4),module,true);
  actor.execution.flag3c68=0;return actor;};
 const floor=make(),nose=make(),oldNose=make(),packet=make(),plant=make();
 packet.execution.flag3c68=1;plant.execution.flag3c70=1;
 for(const actor of [nose,oldNose]){actor.execution.flag366a=1;actor.execution.flag3669=0;actor.execution.field3c90=4;}
 area.field110=f.world.allocateNativePetConstruction(20);
 const children=[floor,packet,plant,nose,oldNose];
 children.forEach((actor,i)=>f.heap.writePointer(area.field110,i*4,actor));
 area.field114=3;
 assert.equal(f.life.makeCarrotSeeds(area),floor);
 area.field114=5;
 assert.equal(f.life.makeCarrotSeeds(area),nose);
 assert.deepEqual(children.map(a=>a.execution.flag1c8),[1,0,0,0,1]);
 assert.equal(oldNose.execution.flag366a,0);
 const counterpart=f.construct(),membership=createNativeSceneMembership(f.world);
 area.field118=5;counterpart.field118=5;counterpart.field110=f.world.allocateNativePetConstruction(20);
 nose.execution.field3b58.fieldc=area;
 for(const target of [counterpart,area]){
  membership.rebindEquivalentArea(nose,target);
  assert.equal(f.life.makeCarrotSeeds(target),nose);
  assert.equal(nose.execution.field3b64,target);
  assert.equal(nose.execution.field3c90,4);
  assert.equal(nose.execution.flag366a,1);
 }
 // Once the player drops it again, entry and Bring still reuse that actor.
 nose.execution.flag366a=0;nose.execution.flag3669=1;
 assert.equal(f.life.makeCarrotSeeds(area),nose);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Snow InitTemp constructs actual ground, optional smoke and lights, then places selector1 seed without owning its later deletion',()=>{for(const smoke of[true,false]){const f=lifecycleFixture(),a=f.area,calls=[],draws=[smoke?0:1,10,20],film={field112:-1,field114:{field90:0,field98:0,words:Array(8).fill(0)},field148:{field84:[{field10:new TextEncoder().encode('RestingB\0'),field14:0,field1c:1}],field88:1}},seed={execution:{flag3c68:1,field3c24:film}};let id=4000;f.world.mapNativeLoadInfoId=start=>{assert.equal(start,4000);return id++;};f.world.nextRandom=()=>draws.shift()*4;f.world.castNativeSnowSceneCarrotSeed=p=>{assert.equal(p,seed);return seed;};f.world.moveNativeSnowSceneTemporaryHere=p=>calls.push(['here',p]);f.world.invokeNativeSnowSceneTemporaryVirtual=(p,t,slot,...args)=>{if(slot===0)return createNativeActorDeletion(f.world).invoke(p,t,slot,...args);assert.equal(slot,0x2d8);calls.push(['init',p,t,...args]);};f.world.invokeNativeSnowSceneLifecycleVirtual=(p,t,slot,...args)=>{if(slot===0xbc)return 552;assert.equal(slot,0x20);assert.equal(new TextDecoder().decode(args[0]),'Carrot Seeds\0');assert.equal(args[1],1);assert.deepEqual([args[2].field0,args[2].field4],[60,622]);return seed;};f.life.initTemp(a);assert.equal(a.fieldae4.execution.field0,NATIVE_SNOW_SPRITE_TABLES.root);assert.equal(a.fieldce4.execution.field0,nativeSnowScenePropTables(f.module).lights.root);assert.equal(a.fieldce0!==null,smoke);assert.equal(calls.filter(c=>c[0]==='init').length,smoke?3:2);assert.equal(calls.filter(c=>c[0]==='here').length,1);assert.equal(seed.execution.flag3c68,0);assert.equal(film.field114.field90,1);assert.equal(draws.length,0);const owners=[a.fieldae4,a.fieldce0,a.fieldce4].filter(Boolean);f.shell.flag2d=1;f.world.global66a810={field4c:null,field50:0};f.life.killTemp(a);for(const p of owners)assert.throws(()=>f.heap.bytes(p),/freed/);assert.equal(seed.execution.field3c24,film);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}});
test('Snow patch retains vector ownership through loading and captures both clock reads before live replacement',()=>{const f=lifecycleFixture(),pet={execution:{field338c:0,flag3389:0,flag3e0c:0,field3d50:{flag20:1}}},scene={},calls=[];f.world.global66a810={field4:{fieldc:scene}};f.world.queryNativeSnowScenePets=(a,out,predicate)=>{assert.equal(a,scene);assert.equal(predicate.fieldc,0);f.world.freeNativePetConstruction(out.field0);out.field0=f.world.allocateNativePetConstruction(12);for(let i=0;i<3;i++)f.heap.writePointer(out.field0,i*4,i===0||i===2?pet:{});out.field4=3;out.field8=3;};f.area.fieldcc8=0;let clockCalls=0;f.world.timeGetTime=()=>{clockCalls++;f.world.timeGetTime=()=>assert.fail('must retain captured clock');return 17*(200+clockCalls);};f.world.loadNativeDownloadedScripts47d2f0=(a,script,flag,library)=>{assert.equal(a,pet);assert.equal(script,'script.scp');assert.equal(flag,1);assert.equal(f.area.fieldcc8,202);calls.push('load');return 1;};assert.equal(f.life.patch(f.area,pet,'script.scp',1),1);assert.equal(clockCalls,2);assert.equal(f.area.fieldcb0,pet);assert.equal(f.area.fieldcbc,2);assert.deepEqual(calls,['load']);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

test('Snow MakeHost uses exact species arguments and real GoalToken references, retiring all temporary links after insertion',()=>{const f=initializationFixture(),a=f.area;f.api.initialize(a);const life=createNativeSnowSceneLifecycle(f.world),empty=a.fieldcb4,manager={field0:{}},host={execution:{field130:a.fieldcb8.execution.field130,field3c68:a.fieldcb8.execution.field3c68,field3d50:manager}},calls=[];f.world.getNativeSnowSceneLifecycleStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);f.world.nextRandom=()=>0;f.world.getEmptySprite=()=>empty;f.world.resolveReferenceLinkHead=(p,o)=>p.execution['field'+o.toString(16)];f.world.invokeNativeSnowSceneLifecycleVirtual=(owner,t,slot,...args)=>{assert.equal(slot,0x134);assert.deepEqual(args,NATIVE_SNOW_SCENE_HOST_ARGUMENTS);return host;};f.world.invokeNativePetAreaExitVirtual=(owner,m,t,slot,...args)=>{assert.equal(m,manager);assert.equal(slot,0x34);assert.deepEqual(args,[-1,0]);calls.push('clear');};f.world.addNativeSnowSceneHostGoal=(owner,token)=>{assert.equal(owner,host);assert.equal(token.field4,42);assert.equal(token.field38,99);assert.equal(token.field8.fieldc,empty);assert.equal(token.field18.fieldc,empty);assert.ok(f.heap.stackDiagnostics().frames>=1);calls.push('add');};life.makeHost(a);assert.deepEqual(calls,['clear','add']);assert.equal(a.fieldc78,host);assert.equal(a.flagc7c,1);assert.equal(empty.execution.field3c60.field4,empty.execution.field3c60);assert.equal(host.execution.field3c68.field4,a.fieldc6c);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

import {createNativeAreaHeadDeletion} from '../../web/petz/native-area-head-deletion.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {NATIVE_OBERON_REFERENCE_VTABLE} from '../../web/petz/native-oberon-construction.js';
test('Snow deleting head unlinks the host before DownloadArea, retires observers and frees only when requested',()=>{
 for(const flag of[0,1,256]){const f=fixture(),area=f.construct(),table=nativeSnowSceneTables(f.module),link=area.fieldc6c,peer={};peer.field4=peer.field8=link;link.field4=link.field8=peer;
  const ref={field0:NATIVE_OBERON_REFERENCE_VTABLE,fieldc:null};ref.field4=ref.field8=ref;createNativeAreaRegistration(f.world).assign(ref,area);let base=0;
  f.world.destroyNativeAreaDownload4afee0=owner=>{assert.equal(owner,area);assert.equal(link.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(link.field4,link);assert.equal(link.field8,link);assert.equal(peer.field4,peer);assert.equal(peer.field8,peer);assert.equal(ref.fieldc,area);base++;};
  createNativeAreaHeadDeletion(f.world).invoke(area,area.fieldce8,table.head,8,flag);assert.equal(base,1);assert.equal(ref.fieldc,null);assert.equal(ref.field4,ref);if(flag&1)assert.throws(()=>f.heap.bytes(area),/freed/);else assert.equal(f.heap.bytes(area).length,0xcf4);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
