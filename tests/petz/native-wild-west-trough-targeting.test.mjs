import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWildWestPump} from '../../web/petz/native-wild-west-pump.js';
import {createNativePetSocialObjects} from '../../web/petz/native-pet-social-objects.js';
import {createNativePetCandidateSelection} from '../../web/petz/native-pet-candidate-selection.js';
import {createNativeGoalEatFilter} from '../../web/petz/native-goal-eat-filter.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {createNativePetTargetGate} from '../../web/petz/native-pet-target-gate.js';
import {createNativePetAreaExit} from '../../web/petz/native-pet-area-exit.js';
import {createNativeGoalBatch3} from '../../web/petz/native-goal-batch-3.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativePlanEatDrinkFromBowl} from '../../web/petz/native-plan-eat-drink-from-bowl.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
function fixture(restored){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},owned=[];
 const alloc=n=>{const raw=world.allocateNativePetConstruction(n);owned.push(raw);return raw;};
 Object.assign(world,{
  getNativeWildWestPropsStackBytes:(_actor,n)=>new Uint8Array(n),getNativeWildWestPumpStackBytes:(_actor,n)=>new Uint8Array(n),
  getNativePetCandidateSelectionStackBytes:n=>new Uint8Array(n),getNativeGoalEatFilterStackBytes:n=>new Uint8Array(n),
  getNativeSpriteHolderQueryStackBytes:n=>new Uint8Array(n),getNativePetFoodPreferenceStackBytes:n=>new Uint8Array(n),
  readNativeFoodPreferenceAttitude(_personality,index){assert.ok([7,40].includes(index));},getNativeCurrentPet:()=>null,
  resolveReferenceLinkHead:(actor,offset)=>(actor.execution??actor)['field'+offset.toString(16)],
  nextUnixTime:()=>1000,nextRandom:()=>0,mapNativeLoadInfoId:id=>id,getScriptCallbackGlobals:()=>null,
  getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:1000}),global66a094:null,global66a810:{field4c:null,field50:0},
  global66acf8:null,global66a338:null,getShlGlobals:()=>({flag2d:1}),getShell:()=>({field30:1}),
  readNativeWildWestTroughOption:()=>false,writeNativeWildWestTroughOption(){},registerNativeWildWestProp(){},moveNativeWildWestPropHere(){},
  stepNativeToyFilmstrip435da0:()=>false,
  getNativeWildWestPumpFilmBounds:(_actor,out)=>Object.assign(out,{field0:100,field4:400,field8:240,fieldc:480}),
  loadNativeWildWestFilmstrip(film){
   const names=['Refill0to1','Refill1to2','Refill2to3','Refill3to3','LowerA','LowerB','LowerC'];
   film.fieldc=1;film.field112=-1;film.field118=1;
   film.field114={field90:0,field98:0,words:Array(64).fill(0)};
   film.field148={field84:names.map((name,index)=>({field10:Uint8Array.from(name+'\0',c=>c.charCodeAt(0)),field14:index*3,field1c:3,field18:new Uint8Array(72)})),field88:names.length};
  },
 });
 if(restored)world.restoredRoomSet={'Wild West':{}};
 const api=createNativeWildWestPump(world),trough=api.construct('trough',world.allocateNativePetConstruction(0x3c84),module);
 // The actual initializer publishes identity, category and water availability.
 // Only resource loading and renderer admission are isolated endpoints.
 api.initialize('trough',trough,1000,null,null);
 const pet=createNativeActorStorage(heap,alloc(0x4be4),'pet');pet.execution.field0={address:0x5b88c0};pet.execution.field4900=-1;
 constructNativeSpriteReference(pet.execution.field3b7c);
 const scene={flag8:1,field110:alloc(4),field114:1};heap.writePointer(scene.field110,0,trough);world.global66a820=scene;
 const social=createNativePetSocialObjects(world),adjective=index=>social.actorVirtual(trough,trough.execution.field0,0x18c,index);
 const types=createNativeGoalTargetTypes(world),gate=createNativePetTargetGate(world);
 function visibleObjects(){
  const output={field0:world.allocateNativePetConstruction(1),field4:0,field8:0},vectors=createNativeSocialCandidateQuery(world);
  social.query(pet,0,null,output,0,0);
  const targets=Array.from({length:output.field4},(_,i)=>vectors.refAt(output.field0,i).fieldc);
  vectors.destroyRows(output.field0,output.field4);world.freeNativePetConstruction(output.field0);return targets;
 }
 const select=()=>createNativePetCandidateSelection(world).select(pet,0,0,0,0,6,12,1,50,7,0,14,-1);
 const settle=()=>{const q=trough.execution.field3c24.field114;q.field98=q.field90;trough.execution.flag3c70=0;};
 const ref=()=>{const views=createNativeHeapRecordViews(heap,alloc(16));for(const n of[0,4,8,12])views.pointers.add(n);return constructNativeSpriteReference(views.record(0,16));};
 const links=createNativeReferenceLink(world),first=ref(),second=ref();links.assign(first,trough);
 assert.equal(trough.execution.field3c78.field4,first);
 const goalWorld={...world,invokeNativeGoalCandidateOwnerVirtual(actor,table,slot,...args){
  if(slot===0x260)return types.invoke(actor,table,slot,...args);
  if(actor===trough)return social.actorVirtual(actor,table,slot,...args);
  assert.equal(actor,pet);
  if(slot===0x35c)return gate.test(actor,...args);
  if([0x47c,0x480,0x7f4,0x798].includes(slot))return 0;
  if(slot===0x72c)return args[1]===1?9:30;
  if(slot===0x7f0)return 1;
  if(slot===0x33c)return null;
  if(slot===0x2ec)return pet;
  throw Error('Unexpected goal slot '+slot.toString(16));
 },evaluateNativeSocialGoalRelationship530b00:()=>0};
 const goal=()=>createNativeGoalEatFilter(goalWorld).filter({flag19:0,flag1a:0,flag1b:0},pet,1,3,{field0:0},first,second,{},{},{});
 function cleanup(){
  links.destroy(first,0);links.destroy(second,0);links.destroy(pet.execution.field3b7c,0);
  const film=trough.execution.field3c24;trough.execution.field3c24=null;world.freeNativePetConstruction(heap.owner(film));api.deleteActor(trough);
  for(const raw of owned.reverse())world.freeNativePetConstruction(raw);
  assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 }
 return{heap,world,api,trough,pet,adjective,select,visibleObjects,settle,goal,types,gate,cleanup};
}

for(const restored of[false,true]){
 const edition=restored?'restored':'stock';
 test(`${edition} initialized trough is a water candidate until consumed and becomes eligible after manual refill`,()=>{
  const f=fixture(restored);
  assert.deepEqual([0,2,6,7].map(f.adjective),[6,5,9,14]);
  const visible=f.visibleObjects();assert.equal(visible.length,1);assert.equal(visible[0],f.trough);
  assert.equal(f.trough.execution.flag3667,0);assert.equal(f.gate.test(f.pet,f.trough),true);
  assert.equal(f.select(),f.trough);assert.ok(f.goal()>0);
  const drink=f.trough.execution.field3c60;f.settle();f.api.drinkable(drink,drink.field0,0,f.pet);
  assert.equal(f.adjective(12),0);assert.equal(f.select(),null);assert.equal(f.goal(),0);
  f.settle();f.api.refill(f.trough);
  assert.equal(f.select(),f.trough);assert.ok(f.goal()>0);
  f.cleanup();
 });
 test(`${edition} fixed trough reaches GoalEat Plan24 and remains valid during approach without becoming grabbable`,()=>{
  const f=fixture(restored),dispatch=createNativePetGoalDispatch(f.world);
  const ownerVirtual=(...args)=>runNativeSynchronousTask(dispatch.ownerVirtualTask(...args));
  const goal={field34:0,field134:0,field14:f.trough};
  createNativeGoalBatch3(f.world,{
   call:(name,...args)=>f.world[name](...args),cast:actor=>actor,ownerVirtual,
   managerVirtual(){assert.fail('The initial drinking goal must not call its manager.');},
  }).eat(f.pet,goal);
  assert.equal(goal.field34,0);assert.deepEqual([goal.field3c,goal.field44],[3,24]);
  assert.equal(createNativePetAreaExit(f.world).restricted(f.pet,f.trough),1);
  const plan={field4:24,field34:1,field38:1,field14:f.trough};
  createNativePlanEatDrinkFromBowl(f.world).execute(f.pet,plan);
  assert.equal(plan.field34,1);assert.equal(f.pet.execution.flag3b78,1);
  assert.equal(f.trough.execution.flag3667,0);assert.equal(f.gate.test(f.pet,f.trough),true);
  assert.equal(f.types.invoke(f.pet,f.pet.execution.field0,0x260),0);
  assert.throws(()=>f.types.invoke(f.trough,{...f.trough.execution.field0},0x260),/invokeUnknownNativeGoalTargetTypes/);
  f.cleanup();
 });
 test(`${edition} Plan24 docks at the trough's native mouth offset through the actual target dispatch`,()=>{
  const f=fixture(restored),docks=[];
  // Keep the plan and target dispatch real, isolating the pet's action leaves.
  f.world.invokeNativeFollowPlanOwnerVirtual=(actor,_table,slot,...args)=>{
   assert.equal(actor,f.pet);
   if(slot===0x374)return f.world.heading;
   if(slot===0xe8)return 10;
   if(slot===0x654){assert.equal(args[0],f.trough);assert.equal(args[1],-1);docks.push([actor.execution.field3c84,actor.execution.field3c88]);return;}
   assert.ok([0x3a0,0x744,0x3ac,0x68c].includes(slot));
  };
  const plan={field4:24,field34:1,field38:4,field14:f.trough},api=createNativePlanEatDrinkFromBowl(f.world);
  // Adjective reads also travel through the plan fallback; forward this leaf
  // to the existing actor query while leaving the missing +258 route exposed.
  const original=f.world.invokeNativeFollowPlanOwnerVirtual,social=createNativePetSocialObjects(f.world);
  f.world.invokeNativeFollowPlanOwnerVirtual=(actor,table,slot,...args)=>actor===f.trough?social.actorVirtual(actor,table,slot,...args):original(actor,table,slot,...args);
  for(const heading of[-80,-20,0,20,80]){f.world.heading=heading;api.execute(f.pet,plan);}
  assert.deepEqual(docks,[[12,-5],[5,-5],[0,-5],[-5,-5],[-12,-5]]);
  assert.throws(()=>api.ownerVirtual(f.trough,{...f.trough.execution.field0},0x258,{},0),/invokeUnknown/);
  f.cleanup();
 });
}
