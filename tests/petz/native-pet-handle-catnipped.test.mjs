import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetHandleCatnipped} from '../../web/petz/native-pet-handle-catnipped.js';
import {createNativePetUpdate} from '../../web/petz/native-pet-update.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
// Pet+510 51f0d0 with hooked pet, GoalManager, attitude and history virtuals:
// reaction order, goal tokens and the argument's default-goal gate
// (tests/petz/test_native_pet_handle_catnipped.py pins the bytes).
function fixture(bits,{catnip=null}={}){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],goals=[];
 const head={},empty={field130:{field4:0},head},actor=createNativeActorStorage(h,h.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 const history={history:true},personality={personality:true},manager={field0:{address:0x5bf1ec}};
 s.field0={address:0x5b88c0};s.field3d50=manager;s.field4b64={field5bb78:history};s.field3d44=personality;s.flag3e35=0;
 if(catnip)s.field3f28.fieldc=catnip;
 head.field4=head;head.field8=head;
 const world={...h.hostServices,global66acf8:empty,resolveReferenceLinkHead:a=>a.head,
  invokeNativePetHandleCatnippedVirtual:(a,t,slot,...args)=>{assert.equal(a,actor);events.push([slot,...args.map(x=>x===actor?'A':x)]);if(slot===0x72c)return 37;if(slot===0x2ec)return personality;},
  invokeNativePetHandleCatnippedManagerVirtual:(a,m,t,slot,...args)=>{assert.equal(m,manager);if(slot!==0x10){events.push(['m',slot,...args]);return;}const g=args[0];events.push(['m',0x10,g.field4]);goals.push([g.field4,g.field38,g.field8.fieldc===empty,g.field18.fieldc===empty,g.field28,g.field2c,g.field30]);},
  readNativeCatnipAttitude5303e0:(p,index,value)=>{assert.equal(p,personality);assert.equal(index,38);assert.equal(value.field0,0x5b68a0);assert.equal(value.field4,-1);events.push(['attitude']);value.field4=bits;},
  recordNativePetInteractionHistory4ee5a0:(...args)=>events.push(['record',...args.map(x=>x===history?'H':x)]),
  invokeUnknownNativeToyUpdateVirtual:(a,t,slot,...args)=>{assert.equal(a,catnip);events.push(['catnip',slot,...args]);}};
 return{h,actor,s,world,events,goals,run:quiet=>runNativeSynchronousTask(createNativePetHandleCatnipped(world).handleTask(actor,quiet)),locomote:()=>runNativeSynchronousTask(createNativePetHandleCatnipped(world).locomoteTask(actor))};
}
const head=[[0x72c,'A',4],['record','H',0x4341544e,37,60],[0x2ec],['attitude']];
test('HandleCatnipped records CATN, plays the remembered catnip foley and picks attitude 38',()=>{
 const catnip={execution:{field0:{address:0x1234}}},f=fixture(1,{catnip});f.run(0);
 assert.deepEqual(f.events,[[0x72c,'A',4],['record','H',0x4341544e,37,60],['catnip',0x2a8,5,-1],[0x2ec],['attitude'],['m',0x10,24]]);
 assert.deepEqual(f.goals,[[24,99,true,true,0x12e,0,-1]]);assert.equal(f.h.stackDiagnostics().frames,0);
});
test('each reaction state runs its original effects and goal',()=>{
 const D=['m',0x10,24],d=[24,99,true,true,0x12e,0,-1];
 const cases=[
  [-1,[D],[d],0],[1,[D],[d],0],[128,[D],[d],0], //state0 and state7 take the default
  [2,[D],[d],1], //state1 blinks
  [4,[['m',0x34,-1,0],[0x730,'A',0,0],['m',0x10,86],D],[[86,99,true,true,1,1,0],d],0],
  [8,[['m',0x34,-1,0],[0x730,'A',3,100],[0x730,'A',0,25],[0x3a0,-1,0x29a],['m',0x10,24]],[[24,99,true,true,0x198,0,0]],0],
  [16,[[0x418,'A',4,100],['m',0x10,61]],[[61,99,true,true,-1,-1,-1]],0],
  [32,[[0x730,'A',5,100],D],[d],0],
  [64,[['m',0x10,46]],[[46,99,true,true,-1,-1,-1]],0]];
 for(const [bits,effects,goals,blink]of cases){
  const f=fixture(bits);f.run(0);
  assert.deepEqual(f.events,[...head,...effects],`bits ${bits}`);assert.deepEqual(f.goals,goals,`bits ${bits}`);assert.equal(f.s.flag3e35,blink);assert.equal(f.h.stackDiagnostics().frames,0);
 }
});
test('a set argument (StatePerformLocomote 525efd) suppresses only the default goal',()=>{
 for(const [bits,goals]of[[1,[]],[4,[86]],[32,[]],[8,[24]],[64,[46]]]){const f=fixture(bits);f.run(1);assert.deepEqual(f.goals.map(g=>g[0]),goals);}
});
test('the zero attitude bitset is the original non-terminating PickState and fails explicitly',()=>{
 assert.throws(()=>fixture(0).run(0),/nonzero 4bdc90 bitset/);
});
test('production RunUpdate reaches HandleCatnipped(0) without a host binding',()=>{
 const f=fixture(1),shell={flag19:0,flag2da:0,field540:0},s=f.s;
 Object.assign(s,{flag3ed4:1,field3ed0:0,flag4916:0,field4930:null});s.field4b64.flag5bc80=1;
 const world=Object.assign(f.world,{getPetUpdateSceneName:()=>'Family Room',getScriptCallbackGlobals:()=>shell,getNativePetUpdateStackBytes:(_a,n)=>new Uint8Array(n),runAlpoUpdate:()=>{},updatePetLifecycle:()=>{}});
 assert.throws(()=>createNativePetUpdate(f.actor,world).runUpdate(),/pet linked reference/); //stops right after the catnip block
 assert.equal(s.flag3ed4,0);assert.deepEqual(f.events,[...head,['m',0x10,24]]);
});
test('StatePerformLocomote 525eac: a nonzero attitude-38 state and a 50% roll call +510(1), else action 0x12f and the catnip foley',()=>{
 const catnip={execution:{field0:{address:0x1234}}};
 for(const [bits,roll,draws,catnipped]of[[2,49*4,1,true],[2,50*4,1,false],[1,0,0,false],[-1,0,1,true]]){
  const f=fixture(bits,{catnip}),used=[];f.world.nextRandom=()=>{used.push(roll);return roll;};f.s.field3dc0=0;f.locomote();
  assert.equal(used.length,draws,`bits ${bits}`);
  if(catnipped){assert.deepEqual(f.events.slice(0,6),[[0x2ec],['attitude'],[0x72c,'A',4],['record','H',0x4341544e,37,60],['catnip',0x2a8,5,-1],[0x2ec]]);assert.equal(f.s.field3dc0,0);}
  else{assert.deepEqual(f.events,[[0x2ec],['attitude'],['catnip',0x2a8,5,-1]]);assert.equal(f.s.field3dc0,0x12f);}
 }
});
test('a native fault inside GoalToken 51a460 leaves the arguments to the constructor (RET 0x34) and unwinds once',()=>{
 for(const fault of [3,4,5,6]){
  const f=fixture(64),error=Object.assign(Error('native link'),{nativeCode:3}),empty=f.world.global66acf8,resolve=f.world.resolveReferenceLinkHead;let calls=0;
  f.world.resolveReferenceLinkHead=(...args)=>{if(++calls===fault)throw error;return resolve(...args);};
  assert.throws(()=>f.run(0),e=>e===error,String(fault));
  assert.equal(calls,fault);assert.deepEqual(f.goals,[]);assert.equal(f.h.stackDiagnostics().frames,0);
  assert.equal(empty.head.field4,empty.head);assert.equal(empty.head.field8,empty.head);
 }
});
