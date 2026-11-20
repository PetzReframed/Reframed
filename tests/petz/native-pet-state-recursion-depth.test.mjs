import test from 'node:test';import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';

// A plan whose locomotion target is already reached re-enters the state
// machine from inside the state it entered: Locomote's entry finds the target
// reached and runs UpdateGoals, the plan jumps to its next phase and calls
// LocomoteToPoint, whose NewState enters Locomote again. Plan74 RunAround in a
// narrow region does this until 300 plan updates (two per level). The browser
// worker overflowed at 32 levels of that chain. Here each level is one plan step
// re-entering NewState from the entered state's dispatch, run on a 1 MB worker
// stack, with a fresh state owner per level as the native callers create.
const body=`
const {parentPort,workerData}=require('node:worker_threads');
(async()=>{
 const {createNativePetState}=await import(workerData.state);
 const {runNativeSynchronousTask,runNativeTask,claimNativeTaskContinuation}=await import(workerData.continuation);
 const depth=workerData.depth,events=[];
 const actor={kind:'pet',id:1,guidHex:'a'.repeat(32),execution:{field31fc:0,field3200:0},stateMachine:{field4:3,field8:4,field34:0,field38:0,field3c:0,flag40:0,flag41:0}};
 for(let o=12;o<=48;o+=4)actor.stateMachine['field'+o.toString(16)]=o;
 let level=0;
 const world={nextMilliseconds:()=>1700,
  *petStateMachineNewStateTask(pet,state){yield* createNativePetState(pet,world).baseNewStateTask(state);},
  *dispatchPetStateTask(pet,machine,enter,exit){
   if(!enter)return;
   const at=++level;events.push(at);
   try{
    if(at===workerData.suspendAt){const answer=yield {kind:'save',at};events.push(answer);}
    if(at===workerData.throwAt)throw Object.assign(Error('native failure'),{at});
    if(at<depth)yield* createNativePetState(pet,world).newStateTask(at%2?3:4);
   }finally{events.push(-at);}
  }};
 const task=createNativePetState(actor,world).newStateTask(3);
 let resumed=false,failure=null;
 if(workerData.suspendAt){const c=runNativeTask(task),i=claimNativeTaskContinuation(c);const first=i.next();resumed=first.value.kind==='save'&&first.value.at===workerData.suspendAt&&i.next('saved').done;}
 else try{runNativeSynchronousTask(task);}catch(error){if(!workerData.throwAt)throw error;failure=error.at;}
 parentPort.postMessage({events,resumed,failure,machine:{field4:actor.stateMachine.field4,flag40:actor.stateMachine.flag40,flag41:actor.stateMachine.flag41}});
})().catch(error=>parentPort.postMessage({error:String(error?.stack??error)}));`;
function run(depth,suspendAt=0,throwAt=0){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(body,{eval:true,resourceLimits:{stackSizeMb:1},workerData:{depth,suspendAt,throwAt,state:new URL('../../web/petz/native-pet-state.js',import.meta.url).href,continuation:new URL('../../web/petz/native-runtime-continuation.js',import.meta.url).href}});
  worker.once('message',value=>{worker.terminate();value.error?reject(Error(value.error)):resolve(value);});
  worker.once('error',reject);
 });
}
const nestedOrder=depth=>[...Array.from({length:depth},(_,i)=>i+1),...Array.from({length:depth},(_,i)=>-(depth-i))];

test('plans re-entering NewState 2,000 levels deep fit a 1 MB worker stack and keep nested order',async()=>{
 const result=await run(2000);
 assert.deepEqual(result.events,nestedOrder(2000));
 // The outermost transition completes last: every inner entry has returned.
 assert.deepEqual(result.machine,{field4:3,flag40:0,flag41:0});
});

test('a platform intent deep in the re-entered chain suspends and resumes the whole chain once',async()=>{
 const result=await run(400,250),events=nestedOrder(400);
 events.splice(250,0,'saved');
 assert.equal(result.resumed,true);
 assert.deepEqual(result.events,events);
});

test('a failure deep in the re-entered chain unwinds every outer level in order to the caller',async()=>{
 const result=await run(400,0,300);
 assert.equal(result.failure,300);
 assert.deepEqual(result.events,nestedOrder(300));
});
