import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_GOLDFISH_MODULE,nativeGoldfishInterface,nativeGoldfishInterfaceTable,invokeNativeGoldfishInterface} from '../../web/petz/native-goldfish-interface.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeGoalBatch3} from '../../web/petz/native-goal-batch-3.js';
import {createNativePlanEatDrinkFromBowl} from '../../web/petz/native-plan-eat-drink-from-bowl.js';
import {createNativePetState37} from '../../web/petz/native-pet-state37.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';

// Real module constructors and target virtuals, with no original assets. The
// pet's selected approach/animation callbacks are controlled at their boundary.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),owned=new Set();
 let draws=0;
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>{draws++;return 4;},
  getNativeGoldfishBowlStackBytes:(_a,n)=>new Uint8Array(n),getNativeGoldfishStackBytes:(_a,n)=>new Uint8Array(n)};
 const allocate=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;
 world.allocateNativePetConstruction=n=>{const raw=allocate(n);owned.add(raw);return raw;};
 world.freeNativePetConstruction=raw=>{const owner=heap.owner(raw);free(raw);owned.delete(owner);};
 const construction=createNativeFamilyRoomToyConstruction(world),module={...NATIVE_GOLDFISH_MODULE};
 const bowl=construction.construct(world.allocateNativePetConstruction(0x3c8c),module),fish=construction.construct(world.allocateNativePetConstruction(0x3db4),module,true);
 bowl.execution.field3c7c=fish;fish.execution.field3b64=bowl.execution.field3430;
 const virtual=createNativeToyUpdateVirtuals(world),property=index=>virtual(bowl,bowl.execution.field0,0x18c,index);
 return{heap,world,bowl,fish,module,virtual,property,draws:()=>draws,
  properties:first=>virtual(bowl,bowl.execution.field0,0x2e4,first),
  cleanup(){for(const raw of [...owned].reverse())world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);}};
}

test('Goldfish Bowl gains water properties on creation and reload while retaining its fish category and interface',()=>{
 const f=fixture();try{
  const {bowl,fish,module}=f,member=nativeGoldfishInterface(bowl),table=member.field0,tail=f.heap.bytes(bowl,0x3c68,0x24).slice(),before=f.draws();
  f.properties(1);
  assert.equal(f.draws()-before,4,'water setup adds no random draws to the original properties');
  assert.equal(nativeFamilyRoomToyKind(bowl.execution.field0),'goldfishbowl');
  assert.ok(bowl.execution.field0===nativeFamilyRoomToyTables(module).root,'the Bowl keeps its canonical table');
  assert.deepEqual([2,7,11,12,14].map(f.property),[52,14,50,80,95]);
  assert.ok(member.field0===nativeGoldfishInterfaceTable(module),'the Bowl keeps its canonical FishInterface');
  assert.deepEqual(Uint8Array.from(f.heap.bytes(bowl,0x3c68,0x24)),tail,'water properties do not replace fish containment storage with Bowl fields');
  for(const index of [7,11,12,14])f.virtual(bowl,bowl.execution.field0,0x190,index,0);
  const learned=f.property(8),after=f.draws();f.properties(0);
  assert.equal(f.draws(),after);assert.equal(f.property(8),learned);
  assert.deepEqual([2,7,11,12,14].map(f.property),[52,14,50,80,95],'restored older bowls acquire the same water behavior');
  assert.ok(bowl.execution.field3c7c===fish,'the Bowl retains the same fish');assert.ok(fish.execution.field3b64===bowl.execution.field3430,'the fish retains the Bowl host');
  invokeNativeGoldfishInterface(member,table,0,1);assert.equal(f.heap.bytes(fish,0x3d9c,1)[0],1);
  invokeNativeGoldfishInterface(member,table,0,0);assert.equal(f.heap.bytes(fish,0x3d9c,1)[0],0);
 }finally{f.cleanup();}
});

test('GoalEat selects Plan24 for the canonical Goldfish Bowl without changing category52',()=>{
 const f=fixture();try{
  f.properties(1);
  const pet={execution:{field0:{address:0x5b88c0},field330c:null}},token={field34:0,field134:0,field14:f.bowl},dispatch=createNativePetGoalDispatch(f.world);
  const ownerVirtual=(actor,table,slot,...args)=>{
   if(slot===0x900)return runNativeSynchronousTask(dispatch.ownerVirtualTask(actor,table,slot,...args));
   if(slot===0x4dc)return 1;
   if(slot===0x35c||slot===0x358)return 0;
   assert.fail('unexpected goal virtual '+slot.toString(16));
  };
  createNativeGoalBatch3(f.world,{cast:x=>x,ownerVirtual,managerVirtual:()=>assert.fail('unexpected goal manager'),
   call:name=>{assert.equal(name,'getNativeCurrentPet');return null;}}).eat(pet,token);
  assert.deepEqual([token.field3c,token.field44],[3,24]);assert.equal(f.property(2),52);
 }finally{f.cleanup();}
});

test('Goldfish Bowl docking uses the same bounded offset through Plan24 and ordinary toy dispatch',()=>{
 const f=fixture();try{
  f.properties(1);const plan=createNativePlanEatDrinkFromBowl(f.world),table=f.bowl.execution.field0;
  for(const [angle,x]of [[-999,12],[-50,12],[0,0],[50,-12],[999,-12]]){
   const throughPlan={},throughToy={};
   assert.ok(plan.ownerVirtual(f.bowl,table,0x258,throughPlan,angle)===throughPlan,'Plan24 returns its caller-owned point');
   assert.ok(f.virtual(f.bowl,table,0x258,throughToy,angle)===throughToy,'toy dispatch returns its caller-owned point');
   assert.deepEqual(throughPlan,{field0:x,field4:-5});assert.deepEqual(throughToy,throughPlan);
  }
 }finally{f.cleanup();}
});

test('State37 repeatedly drinks Goldfish Bowl water without depleting it or mutating the contained fish',()=>{
 const f=fixture();try{
  f.properties(1);
  const pet={execution:{field0:{address:0x5b88c0},field4b1c:f.bowl,field3068:0,field4b30:0,field4b68:0,field4b70:10,field4b74:20,flag3e35:1}},events=[],native=createNativePetState37(f.world);
  const controlled={...f.world,invokeNativeState37Virtual(actor,table,slot,...args){
   if(actor!==pet){events.push(['target',slot]);return native.invoke(actor,table,slot,...args);}
   events.push(['pet',slot]);
   if(slot===0x374)return 100;
   if(slot===0x318)return Object.assign(args[0],{field0:10,field4:20});
   if(slot===0x4a0){args[0].field0=0;return 0;}
   if(slot===0xf8)return Object.assign(args[0],{field0:0,field4:0});
   if(slot===0x328)return Object.assign(args[0],{fieldc:100});
   if(slot===0x8b8||slot===0xe8)return 0;
   assert.fail('unexpected drinking virtual '+slot.toString(16));
  }};
  const state=createNativePetState37(controlled),bowlBytes=f.heap.bytes(f.bowl).slice(),fishBytes=f.heap.bytes(f.fish).slice();
  state.execute(pet,1,0);assert.equal(pet.execution.field4b30,0x19d);
  events.length=0;pet.execution.field3068=1<<17;
  for(let sip=0;sip<12;sip++){
   pet.execution.flag3e35=1;state.execute(pet,0,0);
   assert.equal(pet.execution.flag3e35,0,'the drinking animation cue is accepted');
   assert.deepEqual([7,12,14].map(f.property),[14,80,95]);
  }
  assert.equal(events.some(([kind,slot])=>kind==='pet'&&slot===0x84),false,'an empty-water reset never fires');
  assert.ok(events.filter(([kind])=>kind==='target').every(([,slot])=>slot===0x18c),'water does not enter edible or fish interface slots');
  // Actor allocations can also carry projected owners as JS properties. Only
  // compare their bytes, not those cyclic view objects against a plain snapshot.
  assert.deepEqual(Uint8Array.from(f.heap.bytes(f.bowl)),bowlBytes);assert.deepEqual(Uint8Array.from(f.heap.bytes(f.fish)),fishBytes);
  assert.ok(f.bowl.execution.field3c7c===f.fish,'drinking retains the same contained fish');
 }finally{f.cleanup();}
});
