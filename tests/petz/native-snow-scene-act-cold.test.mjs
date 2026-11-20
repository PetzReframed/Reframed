import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeSnowSceneActCold} from '../../web/petz/native-snow-scene-act-cold.js';
import {nativeSnowSceneBehaviorTables,createNativeSnowSceneBehaviorRegistration} from '../../web/petz/native-snow-scene-behavior-registration.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;s.field0={address:0x5b7e28};s.field4900=-1;
 const raw=world.allocateNativePetConstruction(0x18c),rows=nativePetzInfoTraits(raw);for(const row of rows)Object.assign(row,{field0:{address:0x5a95bc},field4:50,field1c:1});rows[8].field4=30;s.field4b64={field9b0:{field0:raw}};
 const source={field130:{field4:0},execution:{field3696:Uint8Array.from('ActCold\0',c=>c.charCodeAt(0))}},empty={field130:{field4:0}},heads=new Map();
 for(const value of[source,empty])heads.set(value,constructNativeSpriteReference({}));
 world.resolveReferenceLinkHead=a=>heads.get(a);world.global66acf8=empty;
 const first=constructNativeSpriteReference({}),second=constructNativeSpriteReference({}),links=createNativeReferenceLink(world);links.assign(first,source);links.assign(second,source);
 const descriptor={field0:nativeSnowSceneBehaviorTables(module).actCold,flag19:0,flag1a:0,flag1b:1},out={field0:-1},calls=[];
 const f={heap,world,module,actor,s,rows,first,second,descriptor,out,calls,empty,source,score:80,tolerance:50,worn:null,infant:0,child:0,shell:{flag2b:0,field30:{}}};
 Object.assign(world,{getShlGlobals:()=>f.shell,getNativeSnowActColdStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeSnowActColdWornBallz:()=>f.worn,nextRandom:()=>assert.fail('ActCold must not consume RNG'),
  invokeNativeGoalCandidateOwnerVirtual(a,t,slot,...args){assert.equal(a,actor);calls.push([slot,...args]);if(slot===0x47c)return f.infant;if(slot===0x480)return f.child;if(slot===0x414)return f.tolerance;if(slot===0x2ec)return {};if(slot===0x410)return 25;assert.fail('unexpected pet virtual '+slot.toString(16));},
  evaluateNativeSocialGoalTrait530a80(p,d,index){assert.equal(index,14);assert.deepEqual([d.field4,d.field8,d.fieldc],[0,75,100]);return f.score;}});
 f.api=createNativeSnowSceneActCold(world);f.filter=(context=0,event=13)=>f.api.filter(descriptor,actor,context,event,out,first,second);return f;
}

test('cold filter gates clothing, event, context and native pet eligibility before touching references',()=>{
 for(const mutate of[f=>{f.worn={};},f=>{f.infant=1;},f=>{f.child=1;f.descriptor.flag1b=0;},f=>{f.s.field4900=0;},f=>{f.shell.flag2b=1;},f=>{f.shell.field30=null;},f=>{f.source.execution.field3696=Uint8Array.from([88,0]);}]){
  const f=fixture();mutate(f);assert.equal(f.filter(),0);assert.equal(f.first.fieldc,f.source);assert.equal(f.out.field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 for(const [context,event]of[[1,13],[0,12]]){const f=fixture();assert.equal(f.filter(context,event),0);assert.equal(f.first.fieldc,f.source);}
});

test('cold filter releases both trigger references before tolerance rejection and publishes priority98',()=>{
 const f=fixture();f.tolerance=75;assert.equal(f.filter(),0);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.empty);assert.equal(f.out.field0,98);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('cold scoring distinguishes juvenile multiplier and adult biorhythm3 thresholds without RNG',()=>{
 for(const [age,hunger,expected]of[[29,100,88],[30,60,80],[30,61,104],[30,100,120]]){const f=fixture();f.rows[8].field4=age;f.rows[3].field4=hunger;assert.equal(f.filter(),expected);assert.equal(f.out.field0,98);assert.equal(f.heap.stackDiagnostics().frames,0);}
});

test('cold filter native scoring failure unwinds automatic storage while retaining published references',()=>{
 const f=fixture(),error={nativeCode:7};f.world.evaluateNativeSocialGoalTrait530a80=()=>{throw error;};assert.throws(()=>f.filter(),e=>e===error);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.empty);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('cold execution launches plan53 script459 and changes real energy/sickness with independently mapped divisors',()=>{
 const f=fixture(),token={field34:0},base=f.world.invokeNativeGoalCandidateOwnerVirtual;let mappings=0;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot,...args)=>slot===0x410?(assert.deepEqual(args,[14,1,50]),++mappings===1?20:25):base(a,t,slot,...args);
 f.api.executeGoal(f.descriptor,f.actor,token);assert.deepEqual(token,{field34:0,flag138:1,field44:53,field68:459,field6c:0,field70:0});assert.equal(f.rows[0].field4,45);assert.equal(f.rows[3].field4,54);assert.equal(mappings,2);assert.equal(f.rows[5].field4,50);
});

test('cold execution preserves status branches and fails native zero-divisor after token publication',()=>{
 for(const status of[1,2,3,4,5]){const f=fixture(),token={field34:status};f.api.executeGoal(f.descriptor,f.actor,token);assert.deepEqual(token,{field34:status===3||status===4?5:status});assert.equal(f.calls.length,0);}
 const f=fixture(),token={field34:0};f.world.invokeNativeGoalCandidateOwnerVirtual=()=>0;assert.throws(()=>f.api.executeGoal(f.descriptor,f.actor,token),e=>e.nativeCode===0xc0000094);assert.equal(token.field68,459);assert.equal(f.rows[0].field4,50);assert.equal(f.rows[3].field4,50);
});

test('cold execution reloads signed module effect constants after each mapping callback',()=>{
 const f=fixture(),g=createNativeSnowSceneBehaviorRegistration(f.world).globals(f.module,f.heap);let count=0;
 f.world.invokeNativeGoalCandidateOwnerVirtual=()=>{if(++count===1)g.field8=40;else g.fielda=80;return 20;};f.api.executeGoal(f.descriptor,f.actor,{field34:0});assert.equal(f.rows[0].field4,48);assert.equal(f.rows[3].field4,54);
});

test('cold filter retains automatic storage across early gates and captures imported shell and EmptySprite functions',()=>{
 const f=fixture(),base=f.world.invokeNativeGoalCandidateOwnerVirtual;let shells=0,empties=0;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(...args)=>{assert.equal(f.heap.stackDiagnostics().frames,1);return base(...args);};
 f.world.getShlGlobals=()=>{shells++;f.world.getShlGlobals=()=>assert.fail('must keep captured shell import');assert.equal(f.heap.stackDiagnostics().frames,1);return f.shell;};
 f.world.getEmptySprite=()=>{empties++;f.world.getEmptySprite=()=>assert.fail('must keep captured empty import');return f.empty;};
 assert.equal(f.filter(),80);assert.equal(shells,3);assert.equal(empties,2);assert.equal(f.heap.stackDiagnostics().frames,0);
 const early=fixture(),error={nativeCode:6};early.world.invokeNativeGoalCandidateOwnerVirtual=()=>{assert.equal(early.heap.stackDiagnostics().frames,1);throw error;};assert.throws(()=>early.filter(),e=>e===error);assert.equal(early.heap.stackDiagnostics().frames,0);
});

import {createNativeGoalCandidateFilters} from '../../web/petz/native-goal-candidate-filters.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {initializeNativeBehaviorRegistryStorage,getNativeGoalRegistry,releaseNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
test('registered cold descriptor flags reach actual candidate filter and goal execution dispatch',()=>{
 const f=fixture(),filters=createNativeGoalCandidateFilters(f.world);
 initializeNativeBehaviorRegistryStorage(f.world);f.world.getNativeSnowSceneBehaviorStackBytes=n=>new Uint8Array(n);
 const registry=createNativeSnowSceneBehaviorRegistration(f.world),raw=f.heap.registerStackStorage(new Uint8Array(44)),source=registry.project(raw,'goal'),g=registry.globals(f.module,f.heap);
 registry.construct(source,'goal',g.field0,g.fieldc,1,0x44454620);source.field0=f.descriptor.field0;source.flag18=source.flag1b=1;
 assert.equal(registry.register('goal',source,null),0);f.heap.releaseStackStorage(raw);
 const descriptor=getNativeGoalRegistry(f.world).field0[0];assert.ok(descriptor instanceof Uint8Array);
 assert.deepEqual([descriptor.flag18,descriptor.flag19,descriptor.flag1a,descriptor.flag1b],[1,0,0,1]);
 assert.equal(filters.invoke(descriptor,descriptor.field0,0xc,f.actor,0,13,f.out,f.first,f.second),80);
 const token={field34:0};createNativePetGoalDispatch(f.world).dispatchGoal(f.actor,0,token);
 assert.equal(token.field68,459);assert.equal(f.rows[0].field4,46);assert.equal(f.rows[3].field4,54);
 releaseNativeBehaviorRegistries(f.world);assert.throws(()=>f.heap.bytes(descriptor),/freed|retired|released/);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

import {createNativeLnzClothingStorage,createNativeLnzClothingArrayStorage,createNativeLnzClothingConstruction} from '../../web/petz/native-lnz-clothing-construction.js';
import {nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
test('cold filter reads real flat/added clothing bindings and compares actual attitude14 without mutating it',()=>{
 for(const kind of['flat','added','empty']){
  const f=fixture(),clothes=createNativeLnzClothingStorage(new Uint8Array(0x218)),k=createNativeLnzClothingConstruction(f.world);f.s.field4b64.field462c=clothes;delete f.world.getNativeSnowActColdWornBallz;
  if(kind!=='empty'){const at=kind==='flat'?0:12;clothes['field'+at.toString(16)]=createNativeLnzClothingArrayStorage(new Uint8Array(kind==='flat'?0x110:0x128));clothes['field'+(at+4).toString(16)]=1;k.vectorEntry(clothes,at,kind,0).fieldc8={};assert.equal(f.filter(),0);assert.equal(f.first.fieldc,f.source);continue;}
  const allocate=n=>f.world.allocateNativePetConstruction(n),personality=allocate(24),attitudes=allocate(16),valuesRaw=allocate(15*32),values=nativeGenomeValues(valuesRaw,32);
  f.heap.writePointer(personality,20,f.actor);f.heap.writePointer(attitudes,4,valuesRaw);f.s.field4b64.field5bb84=attitudes;
  Object.assign(values[14],{field0:0x5b68a0,field4:25,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:17,field18:90,field1c:123});const before=f.heap.bytes(values[14]).slice();
  delete f.world.evaluateNativeSocialGoalTrait530a80;f.world.getNativePersonalityTraitScoringStackBytes=n=>new Uint8Array(n).fill(0xa5);
  const base=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot,...args)=>slot===0x2ec?personality:base(a,t,slot,...args);
  assert.equal(f.filter(),68);assert.deepEqual(f.heap.bytes(values[14]),before);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

// Execute 100044e0 calls Pet +410 MapTraitToRange 4b8b40 (14, 1, 50) twice. Without a test
// hook the pet's own slot must reach the trait mapping: the gift and chase filters'
// slot chains do not route +410, so ActCold stopped the game (soak 2026-11-02).
test('cold execution maps trait 14 through the pet itself when no candidate hook is installed',async()=>{
 const {createNativeTraitMapping}=await import('../../web/petz/native-trait-mapping.js');
 const f=fixture(),token={field34:0};delete f.world.invokeNativeGoalCandidateOwnerVirtual;f.s.field3d44={field14:f.actor};f.s.field4b64.field5bb84=null;
 const mapped=createNativeTraitMapping(f.actor,f.world).map(14,1,50);assert.ok(mapped>=1&&mapped<=50,mapped);
 f.api.executeGoal(f.descriptor,f.actor,token);assert.deepEqual(token,{field34:0,flag138:1,field44:53,field68:459,field6c:0,field70:0});
 assert.equal(f.rows[0].field4,50-Math.trunc(100/mapped));assert.equal(f.rows[3].field4,Math.min(100,50+Math.trunc(100/mapped)));
});

import {createNativeSnowSceneConstruction} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeSnowSceneLifecycle} from '../../web/petz/native-snow-scene-lifecycle.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {nativeGoalRequestRow} from '../../web/petz/native-goal-manager-candidates.js';
import {createNativeGoalManagerRequest} from '../../web/petz/native-goal-manager-request.js';

test('controlled Snow update queues original event13 and reaches the actual ActCold candidate with owned empty references',()=>{
 for(const trigger of[false,true]){
  const f=fixture(),{world:w,heap:h,actor,s}=f,allocate=n=>w.allocateNativePetConstruction(n);
  const personality=allocate(24),attitudes=allocate(16),valuesRaw=allocate(15*32),values=nativeGenomeValues(valuesRaw,32);
  h.writePointer(personality,20,actor);h.writePointer(attitudes,4,valuesRaw);s.field4b64.field5bb84=attitudes;f.tolerance=62;
  Object.assign(values[14],{field0:0x5b68a0,field4:62,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0});
  delete w.evaluateNativeSocialGoalTrait530a80;w.getNativePersonalityTraitScoringStackBytes=n=>new Uint8Array(n);
  const ownerVirtual=w.invokeNativeGoalCandidateOwnerVirtual;w.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot,...args)=>slot===0x2ec?personality:ownerVirtual(a,t,slot,...args);
  const ringSize=target=>{const head=w.resolveReferenceLinkHead(target);let count=0;for(let r=head.field4;r!==head;r=r.field4){assert.equal(r.field4.field8,r);assert.ok(++count<30);}return count;};
  const originalRings=[ringSize(f.source),ringSize(f.empty)];
  // Keep this test bounded at candidate selection. Physiology, relationship and
  // willingness services are fixture inputs; lifecycle, notification, event
  // queue, dispatch, request/enumeration and ActCold's filter are native code.
  w.getNativeAreaConstructionScratch=()=>new Uint8Array(52);
  w.getScriptCallbackGlobals=()=>({field4fc:0});
  const area=createNativeSnowSceneConstruction(w).construct(allocate(0xcf4),f.module);
  area.fieldcb4=f.source;area.fieldcb8=f.empty;area.fieldc78={};
  area.fieldce0=null;area.fieldce4=null;area.flagc90=area.flagc91=area.flagc9c=0;
  const shellRaw=h.registerStaticStorage(new Uint8Array(0x400)),shellViews=createNativeHeapRecordViews(h,shellRaw);
  shellViews.pointers.add(0x30);const shell=shellViews.record(0,0x400);shell.field30=area;shell.field368=20;
  area.field690={flag14:0};w.getShlGlobals=()=>shell;
  Object.assign(s,{field3b64:area,field3ee4:null,flag3e0c:0,flag3ea0:0,flag3ea1:0,flag4b54:0,flag1c8:0,field39a8:0});
  const events=s.field4b48;events.field0=allocate(1);events.field4=events.field8=0;
  const manager={field0:{address:0x5bf1ec},field10:actor,field4:allocate(1),field8:0,fieldc:0};s.field3d50=manager;
  w.global66a85c=[actor];w.global66a860=1;w.global66a338={};
  initializeNativeBehaviorRegistryStorage(w);w.getNativeSnowSceneBehaviorStackBytes=n=>new Uint8Array(n);
  const registration=createNativeSnowSceneBehaviorRegistration(w),raw=h.registerStackStorage(new Uint8Array(44)),descriptor=registration.project(raw,'goal'),globals=registration.globals(f.module,h);
  registration.construct(descriptor,'goal',globals.field0,globals.fieldc,1,0x44454620);descriptor.field0=f.descriptor.field0;descriptor.flag18=descriptor.flag1b=1;
  const goalId=registration.register('goal',descriptor,null);h.releaseStackStorage(raw);
  w.getNativeSnowSceneLifecycleStackBytes=(_a,n)=>new Uint8Array(n);
  w.runNativeSnowSceneBaseAreaUpdateTask=()=>undefined;
  const draws=trigger?[99,99,0,0,99,99,99]:[99,99,99,99,99,99],seen=[];
  w.nextRandom=()=>{assert.ok(draws.length,'no additional RNG');const n=draws.shift();seen.push(n);return n*4;};
  createNativeSnowSceneLifecycle(w).runUpdate(area,()=>{});
  assert.equal(draws.length,0);assert.equal(events.field4,Number(trigger));
  if(trigger){
   const event=nativePetEventRow(events.field0);assert.equal(event.field4,13);assert.equal(event.field8.fieldc,f.source);assert.equal(event.field18.fieldc,f.empty);
   assert.equal(manager.field8,0,'notification queues, not immediate filtering');
   w.getNativePetEventDispatchStackBytes=n=>new Uint8Array(n);
   w.getNativeGoalManagerRequestStackBytes=n=>new Uint8Array(n);
   w.getNativeGoalManagerCandidatesStackBytes=n=>new Uint8Array(n);
   w.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{
    if(a===f.source&&slot===0x18c)return args[0]===0?5:0;
    assert.equal(a,actor);assert.ok([0x47c,0x908,0x26c,0x270,0x798,0x18c].includes(slot),slot.toString(16));return slot===0x908?null:0;
   };
   w.invokeNativeGoalRequestOwnerVirtual=(_a,_table,slot)=>{assert.ok([0x908,0x2ec].includes(slot));return slot===0x908?null:{};};
   w.checkNativeGoalRequestRelationship5300d0=(_p,ref)=>{assert.equal(ref.fieldc,f.source);return true;};
   w.evaluateNativePersonalityGoalWillingness52fcd0=(_p,token)=>{assert.equal(token.field4,goalId);assert.equal(token.field14,f.empty);assert.equal(token.field24,f.empty);return 50;};
   let selected=0;
   w.chooseNativeGoalManagerRequest=(m,flag)=>{assert.equal(flag,0);assert.equal(m.field8,1);const candidate=nativeGoalRequestRow(m.field4);assert.equal(candidate.field4,goalId);assert.equal(candidate.field38,98);assert.equal(candidate.field34,19);assert.equal(candidate.field8.fieldc,f.empty);assert.equal(candidate.field18.fieldc,f.empty);selected++;};
   createNativePetEventDispatch(w).handle(actor);assert.equal(selected,1);assert.equal(events.field4,0);
   createNativeGoalManagerRequest(w).clear(manager);
  }
  assert.deepEqual([ringSize(f.source),ringSize(f.empty)],originalRings);assert.deepEqual(h.stackDiagnostics(),{frames:0,bytes:0});
  assert.equal(manager.field8,0);w.freeNativePetConstruction(events.field0);w.freeNativePetConstruction(manager.field4);releaseNativeBehaviorRegistries(w);
  assert.deepEqual(seen,trigger?[99,99,0,0,99,99,99]:[99,99,99,99,99,99]);
 }
});
