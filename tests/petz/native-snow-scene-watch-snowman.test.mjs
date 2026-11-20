import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSnowSceneWatchSnowman} from '../../web/petz/native-snow-scene-watch-snowman.js';
import {createNativeSnowSceneBehaviorRegistration,nativeSnowSceneBehaviorTables} from '../../web/petz/native-snow-scene-behavior-registration.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices,getNativeWatchSnowmanStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getScriptCallbackGlobals:()=>({field4fc:3})},module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256};const raw=w.allocateNativePetConstruction(0x5000),views=createNativeHeapRecordViews(h,raw);views.pointers.add(0);views.pointers.add(0x3d50);raw.execution=views.record(0,0x5000);const pet=raw;pet.execution.field0={address:0x5b7e28};pet.execution.field4900=-1;pet.execution.field3e04=42;
 const behavior=createNativeSnowSceneBehaviorRegistration(w),descriptor=behavior.project(w.allocateNativePetConstruction(44),'goal');behavior.construct(descriptor,'goal',20123,null,1,0x44454620);descriptor.field0=nativeSnowSceneBehaviorTables(module).watchSnowman;descriptor.flag1b=1;
 const empty=createNativePetUtilitySprites(pet,w).construct(w.allocateNativePetConstruction(0x3c6c),1),target=createNativePetUtilitySprites(pet,w).construct(w.allocateNativePetConstruction(0x3c6c),1);w.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];w.getEmptySprite=()=>empty;w.getShlGlobals=()=>({flag2b:0,field30:{}});
 function ref(a){const p=w.allocateNativePetConstruction(16),v=createNativeHeapRecordViews(h,p);for(const o of[0,4,8,12])v.pointers.add(o);const r=constructNativeSpriteReference(v.record(0,16));createNativeReferenceLink(w).assign(r,a);return r;}
 const first=ref(target),second=ref(target),priority={field0:3},calls=[];w.invokeNativeWatchSnowmanVirtual=(a,t,slot,...args)=>{calls.push([a,t,slot,...args]);return slot===0x7e8||slot===0x20?1:slot===0x18c?46:0;};const api=createNativeSnowSceneWatchSnowman(w);return{h,w,module,pet,descriptor,empty,target,first,second,priority,calls,api,ref,filter:()=>api.filter(descriptor,pet,0,13,priority,first,second)};}
test('WatchSnowman corrected gate accepts stable Coal46 or Carrot47 once and rejects other adjectives',()=>{for(const adjective of[46,47,48]){const f=fixture(),base=f.w.invokeNativeWatchSnowmanVirtual;f.w.invokeNativeWatchSnowmanVirtual=(a,t,s,...args)=>s===0x18c?(f.calls.push([a,t,s,...args]),adjective):base(a,t,s,...args);assert.equal(f.filter(),adjective===48?0:50);assert.equal(f.calls.filter(x=>x[2]===0x18c).length,1);assert.equal(f.second.fieldc,adjective===48?f.target:f.empty);assert.equal(f.priority.field0,adjective===48?3:99);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});}});
test('WatchSnowman captures shell/Empty getters, reloads first target and captures its adjective once, then resets only second reference',()=>{const f=fixture(),replacement={execution:{field0:{id:1}}},newTable={id:2},base=f.w.invokeNativeWatchSnowmanVirtual;let shells=0,empties=0,adjectives=0;f.w.getShlGlobals=()=>{shells++;f.w.getShlGlobals=()=>assert.fail('captured shell');return{flag2b:0,field30:{}};};f.w.getEmptySprite=()=>{empties++;f.w.getEmptySprite=()=>assert.fail('captured Empty');return f.empty;};f.w.invokeNativeWatchSnowmanVirtual=(a,t,s,...args)=>{if(s===0x20){assert.equal(a,f.target);f.first.fieldc=replacement;return 1;}if(s===0x18c){assert.equal(a,replacement);assert.equal(args[0],2);adjectives++;assert.equal(t,replacement.execution.field0);replacement.execution.field0=newTable;f.first.fieldc=f.target;return 46;}if(s===0x358){assert.equal(args[0],f.target);return 0;}return base(a,t,s,...args);};assert.equal(f.filter(),50);assert.equal(f.priority.field0,99);assert.equal(f.first.fieldc,f.target);assert.equal(f.second.fieldc,f.empty);assert.equal(shells,3);assert.equal(empties,2);assert.equal(adjectives,1);assert.equal(f.empty.execution.field3c60.field4,f.second);assert.equal(f.second.field4,f.empty.execution.field3c60);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('WatchSnowman allocates its original16-byte frame before failing RTTI and unwinds native errors',()=>{const f=fixture(),error={nativeCode:77};f.pet.execution.field0={};f.w.castNativeGoalCandidateOwnerToPet=()=>{assert.equal(f.h.stackDiagnostics().frames,1);throw error;};assert.throws(()=>f.filter(),e=>e===error);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('WatchSnowman descriptor byte flags are captured before pet callbacks change the descriptor',()=>{const f=fixture();f.descriptor.flag1a=0;f.w.invokeNativeWatchSnowmanVirtual=(a,t,s)=>{assert.equal(s,0x47c);f.descriptor.flag1a=1;return 1;};assert.equal(f.filter(),0);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('WatchSnowman first execution sets actual plan reference and reads pet size after reference insertion',()=>{const f=fixture(),planRef=f.ref(f.empty),token={field34:0,field3c:0,field14:f.target,field40:{field8:planRef}};f.w.nextRandom=()=>assert.fail('first phase has no RNG');f.api.executeGoal(f.descriptor,f.pet,token);assert.equal(planRef.fieldc,f.target);assert.deepEqual([token.field44,token.field68,token.field6c,token.field70],[34,-4,42,1]);});
test('WatchSnowman second execution calls Alert before one live RNG draw and preserves fields on failed50percent draw',()=>{for(const draw of[49,50]){const f=fixture(),token={field34:0,field3c:1,field14:f.target,field44:7,field68:8,field6c:9,field70:10},calls=[];f.w.nextRandom=()=>assert.fail('must observe callback RNG replacement');f.w.invokeNativeWatchSnowmanVirtual=(a,t,s,target)=>{assert.equal(s,0x6c0);assert.equal(target,f.target);assert.equal(token.flag138,1);calls.push('alert');f.w.nextRandom=()=>{calls.push('rand');return draw*4;};};f.api.executeGoal(f.descriptor,f.pet,token);assert.deepEqual(calls,['alert','rand']);assert.deepEqual([token.field44,token.field68,token.field6c,token.field70],draw<50?[53,461,1,0]:[7,8,9,10]);}});
test('WatchSnowman retry resets actual first manager row and retains continuation; repeated failure finishes',()=>{const f=fixture(),current={field34:3},m={field0:{},field14:[current]},token={field34:3,field3c:0};f.pet.execution.field3d50=m;f.w.invokeNativeWatchSnowmanManagerVirtual=function*(a,receiver,t,slot){assert.equal(receiver,m);assert.equal(slot,20);assert.equal(current.field34,0);assert.equal(token.field3c,1);yield{kind:'test-update-goals'};};const task=f.api.executeGoalTask(f.descriptor,f.pet,token);assert.deepEqual(task.next(),{done:false,value:{kind:'test-update-goals'}});assert.equal(task.next().done,true);f.api.executeGoal(f.descriptor,f.pet,token);assert.equal(token.field34,5);});

import {initializeNativeBehaviorRegistryStorage,getNativeGoalRegistry,releaseNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeGoalGiftFilter} from '../../web/petz/native-goal-gift-filter.js';
import {createNativeGoalCandidateFilters} from '../../web/petz/native-goal-candidate-filters.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
test('registered WatchSnowman accepts actual Carrot scalar adjective and dispatches its real plan reference',()=>{
 const f=fixture(),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Carrot Seeds.toy');
 f.w.nextRandom=()=>0;
 const carrot=createNativeFamilyRoomToyConstruction(f.w).construct(f.w.allocateNativePetConstruction(0x3ca4),module,true);carrot.execution.field3acc=47;
 const links=createNativeReferenceLink(f.w);links.assign(f.first,carrot);links.assign(f.second,carrot);
 initializeNativeBehaviorRegistryStorage(f.w);f.w.getNativeSnowSceneBehaviorStackBytes=n=>new Uint8Array(n);
 assert.equal(createNativeSnowSceneBehaviorRegistration(f.w).register('goal',f.descriptor,null),0);
 const descriptor=getNativeGoalRegistry(f.w).field0[0],base=f.w.invokeNativeWatchSnowmanVirtual,child=createNativeGoalGiftFilter(f.w).child;
 f.w.invokeNativeWatchSnowmanVirtual=(a,t,s,...args)=>a===carrot?child(a,t,s,...args):base(a,t,s,...args);
 assert.equal(createNativeGoalCandidateFilters(f.w).invoke(descriptor,descriptor.field0,12,f.pet,0,13,f.priority,f.first,f.second),50);
 assert.equal(f.priority.field0,99);assert.equal(f.first.fieldc,carrot);assert.equal(f.second.fieldc,f.empty);
 const planRef=f.ref(f.empty),token={field34:0,field3c:0,field14:carrot,field40:{field8:planRef}};
 createNativePetGoalDispatch(f.w).dispatchGoal(f.pet,0,token);assert.equal(planRef.fieldc,carrot);assert.deepEqual([token.field44,token.field68,token.field6c,token.field70],[34,-4,42,1]);
 releaseNativeBehaviorRegistries(f.w);assert.throws(()=>f.h.bytes(descriptor),/freed|released|retired/);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});
});

import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeSnowSceneConstruction} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeCarrotSeed} from '../../web/petz/native-carrot-seed.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {nativeGoalRequestRow} from '../../web/petz/native-goal-manager-candidates.js';
import {createNativeGoalManagerRequest} from '../../web/petz/native-goal-manager-request.js';

test('controlled Carrot decoration reaches native WatchSnowman candidate through owned event references',()=>{
 const f=fixture(),{w,h}=f,allocate=n=>w.allocateNativePetConstruction(n);
 const actor=createNativeActorStorage(h,allocate(0x4be4),'pet'),s=actor.execution;
 Object.assign(s,{field0:{address:0x5b7e28},field4900:-1,field3ee4:null,flag3e0c:0,flag3ea0:0,flag3ea1:0,flag4b54:0,flag1c8:0,field39a8:0});
 w.getNativeAreaConstructionScratch=()=>new Uint8Array(52);
 const area=createNativeSnowSceneConstruction(w).construct(allocate(0xcf4),f.module);
 area.field114=0;s.field3b64=area;w.global66a820=area;w.global66a338={};w.global66acf8=f.empty;
 w.global66a85c=[actor];w.global66a860=1;w.getShlGlobals=()=>({flag2b:0,field30:area});
 const events=s.field4b48;events.field0=allocate(1);events.field4=events.field8=0;
 const manager={field0:{address:0x5bf1ec},field10:actor,field4:allocate(1),field8:0,fieldc:0};s.field3d50=manager;
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Carrot Seeds.toy');
 w.nextRandom=()=>0; // Known constructor-only seed input, outside decoration count.
 const carrot=createNativeFamilyRoomToyConstruction(w).construct(allocate(0x3ca4),module,true),cs=carrot.execution;
 Object.assign(cs,{field3b64:area,flag3c68:0,flag3c70:0,field3c90:0,field140:139,field144:71,field148:199,field14c:159});
 new DataView(h.bytes(carrot,0x3bd0,8).buffer,h.bytes(carrot,0x3bd0,8).byteOffset,8).setFloat64(0,0,true);
 const region=rect=>{const raw=allocate(16),d=new DataView(h.bytes(raw).buffer,h.bytes(raw).byteOffset,16);rect.forEach((v,i)=>d.setInt32(i*4,v,true));return{field0:raw,field4:1,field2c:null};};
 // Actual authored Snow regions and valid center169,115. Rendering/audio and
 // physiology/relationship/willingness are fixture services; notification,
 // event ownership, dispatch, enumeration and descriptor filtering are native.
 const regions=[region([113,83,210,273]),region([159,93,180,137])];
 w.invokeNativeCarrotAreaVirtual=(_a,_t,slot,index)=>{assert.equal(slot,0xb0);return regions[index-11];};
 w.getNativeCarrotSeedStackBytes=(_a,n)=>new Uint8Array(n);
 const toy=createNativeToyUpdateVirtuals(w),released=[],sounds=[];
 const virtual=(a,t,slot,...args)=>{if(slot===0x2a8){sounds.push(args);return;}return toy(a,t,slot,...args);};
 w.releaseNativeCarrotToy=(a,...groups)=>{assert.equal(a,carrot);released.push(groups);};
 let draws=0;w.nextRandom=()=>{draws++;return 4;};
 const ringSize=a=>{const head=w.resolveReferenceLinkHead(a,(0x130+a.field130.field4)|0);let count=0;for(let r=head.field4;r!==head;r=r.field4){assert.equal(r.field4.field8,r);assert.ok(++count<30);}return count;};
 const before=[ringSize(carrot),ringSize(f.empty)];
 initializeNativeBehaviorRegistryStorage(w);w.getNativeSnowSceneBehaviorStackBytes=n=>new Uint8Array(n);
 const goalId=createNativeSnowSceneBehaviorRegistration(w).register('goal',f.descriptor,null);
 createNativeCarrotSeed(w,virtual).dropped(carrot,'GrabbedB','RestingB');
 assert.equal(draws,1);assert.equal(cs.field3acc,47);assert.equal(cs.flag3669,0);assert.equal(cs.flag366a,1);
 assert.deepEqual(released,[['UsedBE','UsedBE']]);assert.deepEqual(sounds,[[5,-1]]);
 assert.equal(events.field4,1);assert.equal(manager.field8,0);
 const event=nativePetEventRow(events.field0);assert.equal(event.field4,13);assert.equal(event.field8.fieldc,carrot);assert.equal(event.field18.fieldc,f.empty);
 assert.deepEqual([ringSize(carrot),ringSize(f.empty)],before.map(n=>n+1));
 w.getNativePetEventDispatchStackBytes=n=>new Uint8Array(n);
 w.getNativeGoalManagerRequestStackBytes=n=>new Uint8Array(n);
 w.getNativeGoalManagerCandidatesStackBytes=n=>new Uint8Array(n);
 w.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(a===carrot&&slot===0x18c)return toy(a,t,slot,...args);assert.equal(a,actor);assert.ok([0x47c,0x908,0x26c,0x270,0x798,0x18c].includes(slot),slot.toString(16));return slot===0x908?null:0;};
 let readiness=0;const child=createNativeGoalGiftFilter(w).child;
 w.invokeNativeWatchSnowmanVirtual=(a,t,slot,...args)=>{if(a===carrot)return child(a,t,slot,...args);assert.equal(a,actor);if(slot===0x7e8){readiness++;return 1;}assert.ok([0x47c,0x480,0x358].includes(slot));return 0;};
 w.invokeNativeGoalRequestOwnerVirtual=(_a,_t,slot)=>{assert.ok([0x908,0x2ec].includes(slot));return slot===0x908?null:{};};
 w.checkNativeGoalRequestRelationship5300d0=(_p,ref)=>{assert.equal(ref.fieldc,carrot);return true;};
 w.evaluateNativePersonalityGoalWillingness52fcd0=(_p,token)=>{assert.equal(token.field4,goalId);assert.equal(token.field14,carrot);assert.equal(token.field24,f.empty);return 50;};
 let choices=0;w.chooseNativeGoalManagerRequest=(m,flag)=>{assert.equal(flag,0);assert.equal(m.field8,1);const row=nativeGoalRequestRow(m.field4);assert.equal(row.field4,goalId);assert.equal(row.field38,99);assert.equal(row.field34,50);assert.equal(row.field8.fieldc,carrot);assert.equal(row.field18.fieldc,f.empty);choices++;};
 createNativePetEventDispatch(w).handle(actor);
 assert.equal(choices,1);assert.equal(readiness,1);assert.equal(draws,1);assert.equal(events.field4,0);
 assert.deepEqual([ringSize(carrot),ringSize(f.empty)],before.map(n=>n+1),'candidate owns targets after event retirement');
 createNativeGoalManagerRequest(w).clear(manager);
 assert.equal(manager.field8,0);assert.deepEqual([ringSize(carrot),ringSize(f.empty)],before);assert.deepEqual(h.stackDiagnostics(),{frames:0,bytes:0});
 w.freeNativePetConstruction(events.field0);w.freeNativePetConstruction(manager.field4);for(const r of regions)w.freeNativePetConstruction(r.field0);releaseNativeBehaviorRegistries(w);
});
