import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalPause} from '../../web/petz/native-pet-goal-pause.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');
 actor.execution.field0={address:0x5b88c0};actor.execution.field3310=5;actor.execution.field3e04=100;
 const goal={field4:-1,field14:null,field24:null,field38:0},manager={field0:{address:0x5bf1ec},field14:[goal]},events=[],cursor={},head={};head.field4=head;head.field8=head;actor.execution.field3d50=manager;
 const world={global66a094:null,global66acf8:null,global66a338:cursor,getNativePetGoalPauseStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:()=>head,
 invokeNativePetGoalPauseVirtual(_actor,table,slot,...args){events.push(['child',table,slot,...args]);if(slot===0x47c)return 0;if(slot===0x908)return null;if(slot===0xe8)return 5;if(slot===0x2b8)return 0;throw Error('unexpected child '+slot);},
 invokeNativePetGoalPauseManagerVirtual(_actor,receiver,table,slot,token){events.push(['manager',slot]);if(slot===0xc)return receiver.field14[0];if(slot===0x10){events.push(['insert',token.field4,token.field38,token.field28,token.field2c,token.field30]);return;}throw Error('unexpected manager');}};
 return{heap,actor,goal,manager,events,cursor,head,world,api:createNativePetGoalPause(world)};
}
test('finished pause IDs return without owner reads or RNG; descriptor lookup remains live twice',()=>{
 const f=fixture();for(const id of [51,68])assert.equal(f.api.maybeAdd(f.actor,id),false);assert.deepEqual(f.events,[]);
 let reads=0;f.world.invokeNativePetGoalPauseVirtual=(_a,_t,slot)=>{if(slot===0x47c)return 0;if(slot===0x908)return ++reads===1?{}:{flag17:1};throw Error('unreached');};
 assert.equal(f.api.maybeAdd(f.actor,95),false);assert.equal(reads,2);
});
test('cursor callback runs before the live target comparison and near90 gate suppresses allocation',()=>{
 const f=fixture();delete f.world.global66a338;let reads=0;f.world.getNativeCursorSprite4ba5a0=()=>{reads++;f.goal.field14=f.cursor;return f.cursor;};
 const original=f.world.invokeNativePetGoalPauseVirtual;f.world.invokeNativePetGoalPauseVirtual=(...args)=>args[2]===0x2b8?(assert.equal(args[3],90),1):original(...args);
 const before=f.heap.diagnostics().heapAllocations;assert.equal(f.api.maybeAdd(f.actor,95),false);assert.equal(reads,1);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('both20-percent branches construct actual goal bytes and retire borrowed reference rings',()=>{
 for(const choice of [0,1]){
  const f=fixture(),target={field130:{field4:0}};f.world.global66acf8=target;
  const original=f.world.invokeNativePetGoalPauseVirtual;f.world.invokeNativePetGoalPauseVirtual=(...a)=>a[2]===0x2b8?(assert.equal(a[3],20),choice):original(...a);
  const insert=f.world.invokeNativePetGoalPauseManagerVirtual;f.world.invokeNativePetGoalPauseManagerVirtual=(a,m,t,slot,token)=>{if(slot===0x10){assert.equal(token.field8.fieldc,target);assert.equal(token.field18.fieldc,target);assert.notEqual(f.head.field4,f.head);}return insert(a,m,t,slot,token);};
  assert.equal(f.api.maybeAdd(f.actor,95),true);assert.deepEqual(f.events.at(-1),['insert',choice?51:68,choice?75:99,-1,-1,-1]);
  assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('native insertion failure destroys temporary references; host contract failure retains reached prefix',()=>{
 for(const native of [true,false]){const f=fixture(),target={field130:{field4:0}},error=new Error('insert');if(native)error.nativeCode=9;f.world.global66acf8=target;
 const original=f.world.invokeNativePetGoalPauseManagerVirtual;f.world.invokeNativePetGoalPauseManagerVirtual=(...a)=>{if(a[3]===0x10)throw error;return original(...a);};
 assert.throws(()=>f.api.maybeAdd(f.actor,95),e=>e===error);assert.equal(f.head.field4===f.head,native);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});
test('canonical percentChance consumes one shared draw and uses shifted modulo100',()=>{const f=fixture();delete f.world.invokeNativePetGoalPauseVirtual;let draws=0;f.world.nextRandom=()=>{draws++;return 80;};assert.equal(f.api.child(f.actor,f.actor.execution.field0,0x2b8,20),0);assert.equal(draws,1);f.world.nextRandom=()=>79;assert.equal(f.api.child(f.actor,f.actor.execution.field0,0x2b8,20),1);});

test('canonical47c reads the actual age trait and respects signed0..5 bounds',()=>{
 const f=fixture();delete f.world.invokeNativePetGoalPauseVirtual;
 const raw=f.heap.hostServices.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw);
 f.actor.execution.field4b64={field9b0:{field0:raw}};traits[8].field0={address:0x5a95bc};
 for(const age of [-1,0,5,6]){traits[8].field4=age;assert.equal(f.api.child(f.actor,f.actor.execution.field0,0x47c),Number(age>=0&&age<6));}
});

test('high priority, registry flag15 and excluded goal IDs stop before chance or token allocation',()=>{
 for(const mode of ['priority','flag',36,81,98,103,96]){
  const f=fixture();f.goal.field4=typeof mode==='number'?mode:7;f.goal.field38=mode==='priority'?98:0;
  const rows=Array.from({length:110},()=>({flag15:mode==='flag'?1:0}));let looked=0;
  f.world.getNativeGoalRegistry=()=>{looked++;return{field0:rows,field4:rows.length};};
  const original=f.world.invokeNativePetGoalPauseVirtual;f.world.invokeNativePetGoalPauseVirtual=(...a)=>{assert.notEqual(a[2],0x2b8);return original(...a);};
  assert.equal(f.api.maybeAdd(f.actor,95),false);assert.equal(looked,mode==='priority'?0:1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const f=fixture();f.goal.field4=999;f.world.getNativeGoalRegistry=()=>({field0:[],field4:0});
 assert.throws(()=>f.api.maybeAdd(f.actor,95),error=>error.nativeCode===0xc0000005);
});

test('pause insertion keeps automatic token until pending callback settles or throws natively',()=>{for(const fail of[false,true]){const f=fixture(),base=f.world.invokeNativePetGoalPauseManagerVirtual;let calls=0,token;f.world.invokeNativePetGoalPauseManagerVirtual=(a,m,t,slot,g)=>{if(slot!==0x10)return base(a,m,t,slot,g);calls++;token=g;return(function*(){yield 'durable-save';if(fail)throw {nativeCode:19};})();};const task=f.api.maybeAddTask(f.actor,95);assert.equal(task.next().value,'durable-save');assert.equal(token.field4,68);assert.equal(f.heap.stackDiagnostics().frames,1);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.deepEqual(task.next(),{done:true,value:true});assert.equal(calls,1);assert.equal(f.heap.stackDiagnostics().frames,0);}});
