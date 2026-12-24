import test from 'node:test';import assert from 'node:assert/strict';
import {NATIVE_PET_VBTABLE,NATIVE_PET_UPDATE_VBTABLE} from '../../web/petz/native-pet-construction.js';
import {createNativeAlpoConstruction} from '../../web/petz/native-alpo-construction.js';
import {createNativeWeatherDormancy} from '../../web/petz/native-weather-dormancy.js';
import {canShortenHolderQuery} from '../../web/petz/native-pet-area-exit.js';
import {createNativePetTargetRemoval} from '../../web/petz/native-pet-target-removal.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {allocateNativeAutomaticBytes,createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(allocateBytes=n=>new Uint8Array(n)){const h=createNativeRuntimeMemory({allocateBytes}),world={...h.hostServices,nextUnixTime:()=>100,global66acf8:null},actor=createNativeActorStorage(h,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};for(const x of ['field48d0','field48c0','field3f28'])constructNativeSpriteReference(actor.execution[x]);const managers=createNativePetManagers(actor,world),m=world.allocateNativePetConstruction(0x174);managers.constructGoalManager(m);managers.initGoalManager(m);m.field10=actor;actor.execution.field3d50=m;const emotion={field0:{address:9}};actor.execution.field3d54=emotion;return{h,world,actor,m,api:createNativePetTargetRemoval(world)};}
function roomFixture(privateScene=false){
 const f=fixture(allocateNativeAutomaticBytes),scene={field0:NATIVE_AREA_TABLES.root,field114:0};
 if(privateScene)f.world.nativePrivateHolderScene=true;
 f.world.global66a820=scene;f.world.global66a338={};
 f.actor.execution.field3b64=scene;
 f.m.field14[0].field4=3;
 return f;
}
test('the live Alpo attachment can shorten a forced search until its getter is replaced',()=>{
 const {world,actor}=roomFixture(true),s=actor.execution;
 s.field130=NATIVE_PET_VBTABLE;s.field3434=NATIVE_PET_UPDATE_VBTABLE;
 createNativeAlpoConstruction(actor,world).construct(0);
 s.field0={address:0x5b88c0};
 s.field3b58.fieldc=world.global66a820;
 assert.equal(canShortenHolderQuery(world,actor),true);
 world.getNativeSpriteHolderQueryStackBytes=allocateNativeAutomaticBytes;
 assert.equal(canShortenHolderQuery(world,actor),true);
 world.getNativeSpriteHolderQueryStackBytes=n=>allocateNativeAutomaticBytes(n);
 assert.equal(canShortenHolderQuery(world,actor),false);
 world.getNativeSpriteHolderQueryStackBytes=allocateNativeAutomaticBytes;
 let observed=false;
 Object.defineProperty(s.field3b58,'fieldc',{configurable:true,get(){observed=true;return world.global66a820;}});
 assert.equal(canShortenHolderQuery(world,actor),false);
 assert.equal(observed,false);
 delete s.field3b58.fieldc;
 Object.defineProperty(s,'field3b64',{get(){observed=true;return world.global66a820;}});
 assert.equal(canShortenHolderQuery(world,actor),false);
 assert.equal(observed,false);
});
test('forced cleanup keeps the same pointer sequence as the full holder query',()=>{
 for(const count of [0,1,50]){
  const {api,h,m,world,actor}=roomFixture(true),scene=world.global66a820,target={};
  world.getNativeSpriteHolderQueryStackBytes=allocateNativeAutomaticBytes;
  scene.field114=count;
  if(count){
   scene.field110=world.allocateNativePetConstruction(count*4);
   for(let i=0;i<count;i++)h.writePointer(scene.field110,4*i,actor);
  }
  const start=h.token({});
  api.removeGoals(m,target,0);
  const ordinary=h.token({});
  api.removeGoals(m,target,1);
  assert.equal(h.token({})-ordinary,ordinary-start);
  assert.equal(m.field14[0].field4,3);
  assert.equal(h.stackDiagnostics().frames,0);
 }
});
test('a hidden sprite and a later holder keep the same links and pointer sequence after forced cleanup',()=>{
 const {api,h,m,world,actor}=roomFixture(true),scene=world.global66a820;
 const pet=()=>{
  const p=createNativeActorStorage(h,world.allocateNativePetConstruction(0x4be4),'pet');
  p.execution.field0=actor.execution.field0;
  return p;
 };
 const hidden=pet(),holder=pet();
 hidden.execution.flag1c8=1;
 holder.execution.field32fc=actor;
 scene.field110=world.allocateNativePetConstruction(12);scene.field114=3;
 for(const [i,p] of [hidden,actor,holder].entries())h.writePointer(scene.field110,i*4,p);
 world.getNativeSpriteHolderQueryStackBytes=allocateNativeAutomaticBytes;
 world.global66a338.execution={field0:NATIVE_CURSOR_TABLES.root};
 for(const cursor of [null,world.global66a338]){
  actor.execution.field3c38=cursor;
  const start=h.token({});
  api.removeGoals(m,{},0);
  const ordinary=h.token({});
  api.removeGoals(m,{},1);
  assert.equal(h.token({})-ordinary,ordinary-start);
  assert.equal(actor.execution.field3c38,cursor);
  assert.equal(holder.execution.field32fc,actor);
  assert.equal(h.stackDiagnostics().frames,0);
 }
});
test('custom scenes observe held sprites and later candidates even during forced cleanup',()=>{
 for(const field of ['field32fc','flag1c8']){
  const {world,actor,h,m,api}=roomFixture(),scene=world.global66a820;
  const other=createNativeActorStorage(h,world.allocateNativePetConstruction(0x4be4),'pet');
  other.execution.field0=actor.execution.field0;
  scene.field114=2;scene.field110=world.allocateNativePetConstruction(8);
  h.writePointer(scene.field110,0,actor);h.writePointer(scene.field110,4,other);
  const signal={nativeCode:7};
  Object.defineProperty(other.execution,field,{get(){throw signal;}});
  assert.throws(()=>api.removeGoals(m,{},1),e=>e===signal);
  assert.equal(h.stackDiagnostics().frames,0);
 }
});
test('a forced removal still unlinks matching goals, and a non-Area attachment still runs its cast',()=>{
 const {api,actor,world,m}=roomFixture(),target={field130:{field4:0}},head=constructNativeSpriteReference({});
 world.resolveReferenceLinkHead=()=>head;
 createNativeReferenceLink(world).assign(m.field14[0].field8,target);
 api.removeGoals(m,target,1);
 assert.equal(m.field14[0].field4,-1);
 assert.equal(head.field4,head);assert.equal(head.field8,head);
 const host={field0:{}};
 actor.execution.field3b64=host;
 let casts=0;
 world.castNativePetAreaExitHostAlpo=value=>{assert.equal(value,host);casts++;return null;};
 api.removeGoals(m,target,1);
 assert.equal(casts,1);
});
test('forced cleanup keeps the full search when weather checks can observe each candidate',()=>{
 const {world,api,h,m,actor}=roomFixture(true),scene=world.global66a820;
 const weather=world.nativeWeatherDormancy=createNativeWeatherDormancy(world);
 scene.field114=2;scene.field110=world.allocateNativePetConstruction(8);
 h.writePointer(scene.field110,0,actor);h.writePointer(scene.field110,4,actor);
 assert.equal(canShortenHolderQuery(world,actor),true);
 const particle=weather.particle;
 let visits=0;
 weather.particle=child=>{visits++;return particle(child);};
 api.removeGoals(m,{},1);
 assert.equal(visits,2);
 weather.particle=particle;
 Object.defineProperty(weather,'unavailableByte',{get(){assert.fail('unexpected weather lookup');}});
 assert.equal(canShortenHolderQuery(world,actor),false);
});
test('forced cleanup preserves custom holder queries, failures and the ordinary restriction gate',()=>{
 const {api,world,m}=roomFixture(true),target={},calls=[];
 world.invokeNativeGoalCandidateOwnerVirtual=(actor,table,slot)=>{calls.push(slot);return null;};
 api.removeGoals(m,target,1);
 assert.deepEqual(calls,[0x21c]);
 delete world.invokeNativeGoalCandidateOwnerVirtual;
 world.getNativeSpriteHolderQueryStackBytes=n=>{calls.push(n);return new Uint8Array(n);};
 api.removeGoals(m,target,1);
 assert.deepEqual(calls,[0x21c,28]);
 delete world.getNativeSpriteHolderQueryStackBytes;
 const allocate=world.allocateNativePetConstruction,error={nativeCode:7};
 world.allocateNativePetConstruction=()=>{throw error;};
 assert.throws(()=>api.removeGoals(m,target,1),e=>e===error);
 world.allocateNativePetConstruction=allocate;
 world.invokeNativePetTargetRemovalVirtual=()=>{calls.push('restriction');return 1;};
 api.removeGoals(m,target,1);
 api.removeGoals(m,target,0);
 assert.deepEqual(calls,[0x21c,28,'restriction','restriction']);
});
test('event reaction retires real matching rings and rereads live targets after child callbacks',()=>{const f=fixture(),s=f.actor.execution,target={field130:{field4:0}},head=constructNativeSpriteReference({}),links=createNativeReferenceLink(f.world),events=[];f.world.resolveReferenceLinkHead=()=>head;for(const key of ['field48d0','field48c0','field3f28'])links.assign(s[key],target);s.field3384=target;const next={address:88};f.world.invokeNativeTargetRemovalManagerVirtual=(a,m,t,slot,...args)=>{events.push(slot);assert.equal(args[0],target);if(slot===0x30){assert.equal(args[1],1);s.field3d54={field0:next};}else assert.equal(t,next);};f.world.invokeNativePetTargetRemovalVirtual=(a,t,slot)=>{events.push(slot);if(slot===0x600){assert.equal(s.field48dc,null);links.detach(s.field48c0);s.field48c0.fieldc=null;}};f.api.invoke(f.actor,s.field0,0x508,target,0xdeadbeef);assert.deepEqual(events,[0x30,0x24,0x600,0x3ac]);assert.equal(s.field3f34,null);assert.equal(head.field4,head);assert.equal(head.field8,head);});
test('manager removal scans goal and plan references, compacts actual tokens, and restarts',()=>{const f=fixture(),target={field130:{field4:0}},other={field130:{field4:0}},head=constructNativeSpriteReference({}),links=createNativeReferenceLink(f.world);f.world.resolveReferenceLinkHead=()=>head;f.world.invokeNativePetTargetRemovalVirtual=(a,t,s,arg)=>{assert.equal(s,0x358);assert.equal(arg,a);return 0;};for(let i=0;i<3;i++)f.m.field14[i].field4=i+1;links.assign(f.m.field14[0].field8,target);links.assign(f.m.field14[1].field40.field18,target);links.assign(f.m.field14[2].field8,other);f.api.removeGoals(f.m,target,1);assert.equal(f.m.field14[0].field4,3);assert.equal(f.m.field14[0].field8.fieldc,other);assert.equal(f.m.field14[1].field4,-1);});
test('null sentinel and restriction gates preserve tokens, forced low byte allows removal',()=>{const f=fixture(),target={};f.m.field14[0].field4=3;f.world.global66acf8=target;f.world.invokeNativePetTargetRemovalVirtual=()=>assert.fail();f.api.removeGoals(f.m,target,1);f.world.global66acf8=null;let calls=0;f.world.invokeNativePetTargetRemovalVirtual=()=>{calls++;return 1;};f.api.removeGoals(f.m,target,256);assert.equal(calls,1);assert.equal(f.m.field14[0].field4,3);});
test('native manager failure preserves reference links and prevents subsequent managers',()=>{const f=fixture(),signal={nativeCode:9};f.world.invokeNativeTargetRemovalManagerVirtual=()=>{throw signal;};assert.throws(()=>f.api.remove(f.actor,{},0),e=>e===signal);assert.equal(f.actor.execution.field48d0.field4,f.actor.execution.field48d0);});
test('native delete guard permits eleven deletes then stops even when foreign callback leaves row unchanged',()=>{const f=fixture(),target={};f.m.field14[0].field4=8;f.m.field14[0].field8.fieldc=target;f.world.invokeNativePetTargetRemovalVirtual=()=>0;let deletes=0;f.world.invokeNativeTargetRemovalManagerVirtual=()=>{deletes++;};f.api.removeGoals(f.m,target,1);assert.equal(deletes,11);});
