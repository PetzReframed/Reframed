import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGoalEmotionalExecution} from '../../web/petz/native-goal-emotional-execution.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const registry={field0:Array.from({length:26},(_,i)=>({field0:{address:i===24?0x5be268:0},flag14:i===3?1:0})),field4:26};
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,getNativeCurrentPet:()=>null,getShlGlobals:()=>({}),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeEmotionalGoalStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeGoalRegistry:()=>registry};
 const allocate=n=>world.allocateNativePetConstruction(n),makePet=()=>{const a=createNativeActorStorage(heap,allocate(0x4be4),'pet');createNativePetConstruction(a,world).construct(1);return a;},actor=makePet(),peer=makePet(),links=createNativeReferenceLink(world);
 actor.execution.field3d50={field0:{address:0x5bf1ec},field10:actor};
 const goal=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,allocate(320)),0);createNativeGoalTokens(actor,world).constructGoal(goal);
 world.invokeNativeEmotionalGoalManagerVirtual=(m,t,s,g)=>{events.push({manager:m,slot:s,id:g.field4,rank:g.field38,first:g.field14,second:g.field24,values:[g.field28,g.field2c,g.field30],token:g});};
 const api=createNativeGoalEmotionalExecution(world),run=()=>createNativePetGoalDispatch(world).dispatchGoal(actor,24,goal),baseline=heap.diagnostics().heapAllocations;
 return{heap,world,registry,actor,peer,goal,links,events,api,run,baseline};
}
const balanced=f=>{assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);};
test('Emotional status0 installs Plan25 and transfers all three arguments exactly once',()=>{
 const f=fixture();f.goal.field34=0;f.goal.field28=515;f.goal.field2c=0;f.goal.field30=-1;f.run();
 assert.deepEqual([f.goal.flag139,f.goal.flag138,f.goal.field44,f.goal.field68,f.goal.field6c,f.goal.field70],[1,1,25,515,0,-1]);
 assert.deepEqual([f.goal.field28,f.goal.field2c,f.goal.field30],[-1,-1,-1]);assert.deepEqual(f.events,[]);balanced(f);
});
test('Emotional target is captured across Empty callback and both live reference assignments',()=>{
 const f=fixture();f.links.assign(f.goal.field18,f.peer);f.world.getNativeCurrentPet=()=>{f.links.assign(f.goal.field18,null);return null;};f.run();assert.equal(f.goal.field54,f.peer);assert.equal(f.goal.field14,f.peer);balanced(f);
});
test('Emotional status3 without followup and status4 finish; other phases preserve status and plan',()=>{
 for(const phase of[-1,1,2,3,4,5]){const f=fixture();f.goal.field34=phase;f.goal.field28=-1;f.goal.field44=72;f.goal.flag138=7;f.run();assert.equal(f.goal.field34,phase===3||phase===4?5:phase);assert.equal(f.goal.field44,72);assert.equal(f.goal.flag138,7);assert.equal(f.goal.flag139,1);balanced(f);}
});
test('Emotional status is captured before flag139 publication',()=>{
 const f=fixture();f.goal.field34=0;Object.defineProperty(f.goal,'flag139',{configurable:true,set(){f.goal.field34=4;}});f.run();assert.equal(f.goal.field44,25);assert.equal(f.goal.field34,4);balanced(f);
});
test('Emotional completed plan constructs actual followup token and retires all reference rings',()=>{
 const f=fixture();f.goal.field34=3;f.goal.field28=28;f.goal.field2c=41;f.goal.field30=27;f.goal.field38=99;f.links.assign(f.goal.field8,f.peer);
 const head=f.peer.execution.field4bd8,oldNext=head.field4,oldPrevious=head.field8;f.run();assert.equal(f.goal.field34,5);
 assert.deepEqual(f.events.map(e=>[e.slot,e.id,e.rank,e.first,e.second,e.values]),[[0x10,28,99,f.peer,null,[41,27,-1]]]);assert.equal(head.field4,oldNext);assert.equal(head.field8,oldPrevious);balanced(f);
});
test('Emotional followup samples values before Empty but ID and priority after both reference arguments',()=>{
 const f=fixture();f.goal.field34=3;f.goal.field28=28;f.goal.field2c=41;f.goal.field30=27;f.goal.field38=75;
 f.world.getNativeCurrentPet=()=>{f.goal.field28=25;f.goal.field2c=99;f.goal.field30=100;f.goal.field38=98;return null;};f.run();assert.deepEqual([f.events[0].id,f.events[0].rank,f.events[0].values],[25,98,[41,27,-1]]);balanced(f);
});
test('Emotional peer gate consumes low byte and reloads second target/root after type callback',()=>{
 for(const committed of[256,257]){const f=fixture();f.goal.field34=3;f.goal.field28=28;const initial=f.actor.execution.field0,changed={address:0x5b88c0};
 f.world.invokeNativeEmotionalGoalVirtual=(a,t,s,arg)=>{if(s===0x26c){assert.equal(f.goal.field34,5);assert.equal(t,initial);f.links.assign(f.goal.field18,f.peer);f.actor.execution.field0=changed;return 257;}assert.equal(s,0x7e4);assert.equal(t,changed);assert.equal(arg,f.peer);return committed;};f.run();assert.equal(f.events.length,committed===256?1:0);balanced(f);}
});
test('Emotional native manager failure destroys actual temporary token; host failure retains diagnostics',()=>{
 for(const native of[true,false]){const f=fixture();f.goal.field34=3;f.goal.field28=28;f.links.assign(f.goal.field8,f.peer);const head=f.peer.execution.field4bd8,next=head.field4,previous=head.field8,error=Object.assign(Error('manager'),native?{nativeCode:8}:{});
 f.world.invokeNativeEmotionalGoalManagerVirtual=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.goal.field34,5);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);if(native){assert.equal(head.field4,next);assert.equal(head.field8,previous);}}
});
test('peer commitment scans ten live manager rows, checks descriptor flag and priority threshold',()=>{
 for(const index of[0,1,9])for(const priority of[97,98]){const f=fixture();const goals=Array.from({length:10},()=>({field4:0,field24:null,field38:0}));goals[index]={field4:3,field24:f.actor,field38:priority};f.peer.execution.field3d50={field14:goals};assert.equal(f.api.peerCommitted(f.peer),index===0||priority>=98?1:0);balanced(f);}
});
test('peer commitment stops at -1 and rejects false AL even with high bits set',()=>{
 const f=fixture();f.peer.execution.field3d50={field14:[{field4:-1}]};assert.equal(f.api.peerCommitted(f.peer),0);
 f.peer.execution.field3d50={field14:[{field4:3,field24:f.actor,field38:99},{field4:-1}]};f.world.invokeNativeEmotionalGoalVirtual=()=>256;assert.equal(f.api.peerCommitted(f.peer),0);balanced(f);
});
test('peer commitment captures priority across target callback and reloads manager for next row',()=>{
 const f=fixture(),row={field4:3,field24:f.actor,field38:97};f.peer.execution.field3d50={field14:[{field4:0,field24:null,field38:0},row]};f.world.invokeNativeEmotionalGoalVirtual=()=>{row.field38=99;f.peer.execution.field3d50={field14:[null,null,{field4:-1}]};return 1;};assert.equal(f.api.peerCommitted(f.peer),0);balanced(f);
});

test('reference argument constructors unwind their own native failure before outer second-reference cleanup',()=>{
 for(const which of['first','second'])for(const native of[true,false]){
  const f=fixture(),error=Object.assign(Error('link argument'),native?{nativeCode:9}:{});f.goal.field34=3;f.goal.field28=28;
  if(which==='first')f.links.assign(f.goal.field8,f.peer);else f.world.getNativeCurrentPet=()=>f.peer;
  const head=f.peer.execution.field4bd8,next=head.field4,previous=head.field8;f.world.resolveReferenceLinkHead=()=>{throw error;};
  assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:2);assert.equal(f.events.length,0);assert.equal(head.field4,next);assert.equal(head.field8,previous);
 }
});

test('normal followup retirement captures second next before publishing outer interaction table',()=>{
 const f=fixture();f.goal.field34=3;f.goal.field28=28;let mutations=0;
 f.world.invokeNativeEmotionalGoalManagerVirtual=(_m,_t,_s,token)=>{
  let root=token.field0;Object.defineProperty(token,'field0',{configurable:true,get:()=>root,set:value=>{root=value;if(value.address===0x5b87c8){mutations++;token.field18.field4=null;}}});
 };
 f.run();assert.equal(mutations,1);balanced(f);
});

test('followup insertion retains GoalToken across pending callback and unwinds native failure once',()=>{for(const fail of[false,true]){const f=fixture();Object.assign(f.goal,{field34:3,field28:62,field38:100});f.world.invokeNativeEmotionalGoalVirtual=()=>0;let calls=0,token;f.world.invokeNativeEmotionalGoalManagerVirtual=(_m,_t,slot,g)=>{assert.equal(slot,0x10);calls++;token=g;return(function*(){yield 'durable-save';if(fail)throw {nativeCode:19};})();};const task=f.api.executeTask(f.actor,f.goal);assert.equal(task.next().value,'durable-save');assert.equal(f.goal.field34,5);assert.equal(token.field4,62);assert.equal(f.heap.stackDiagnostics().frames,1);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);assert.equal(calls,1);balanced(f);}});
