import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),targets=[];
 actor.execution.field0={address:0x5b88c0};actor.execution.field3d50={field0:{address:0x5bf1ec}};actor.execution.flag4912=0;
 for(let i=0;i<2;i++){const raw=heap.registerStaticStorage(new Uint8Array(16)),v=createNativeHeapRecordViews(heap,raw);for(const o of[0,4,8,12])v.pointers.add(o);const head=v.record(0,16);head.field4=head;head.field8=head;targets.push({field130:{field4:0},head});}
 world.resolveReferenceLinkHead=t=>t.head;
 const frames=[];world.getNativePetPaintReactionStackBytes=n=>{assert.equal(n,0x148);const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;};
 const event={field4:14,field8:{fieldc:targets[0]},field18:{fieldc:targets[1]}},goals=[];
 world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,g)=>{assert.equal(a,actor);assert.equal(slot,0x10);assert.equal(g.field14,event.field8.fieldc);assert.equal(g.field24,event.field18.fieldc);assert.equal(heap.bytes(g).byteOffset-frames.at(-1).byteOffset,8);goals.push([g.field4,g.field38,g.field28,g.field2c,g.field30]);};
 return{heap,world,actor,event,targets,frames,goals,api:createNativePetEventDispatch(world),close(){for(const t of targets){assert.equal(t.head.field4,t.head);assert.equal(t.head.field8,t.head);}assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});world.freeNativePetConstruction(actor);assert.equal(heap.diagnostics().heapAllocations,0);}};
}
test('Paint14 marks the actual pet byte and Used20 both insert GoalPainted67 at fixed priority99',()=>{
 for(const id of[14,20]){const f=fixture();f.event.field4=id;assert.equal(f.api.child(f.actor,f.actor.execution.field0,0x7cc,f.event,-123),undefined);assert.deepEqual(f.goals,[[67,99,-1,-1,-1]]);assert.equal(f.heap.bytes(f.actor,0x4912,1)[0],id===14?1:0);assert.ok(f.frames[0].subarray(0,8).every(n=>n===0xa5));f.close();}
});
test('Paint ignores self-sent and unrelated events without changing state or constructing goals',()=>{
 for(const id of[0,13,15,19,21,14,20]){const f=fixture();f.event.field4=id;if(id===14||id===20)f.event.field18.fieldc=f.actor;f.actor.execution.flag4912=7;f.api.child(f.actor,f.actor.execution.field0,0x7cc,f.event,100);assert.deepEqual(f.goals,[]);assert.equal(f.actor.execution.flag4912,7);assert.ok(f.frames[0].every(n=>n===0xa5));f.close();}
});
test('Paint insertion continuation retains the exact GoalToken frame and both borrowed target links',()=>{
 const f=fixture(),add=f.world.invokeNativePetUpdateGoalManagerVirtual;f.world.invokeNativePetUpdateGoalManagerVirtual=function*(...args){add(...args);yield {kind:'paint-goal'};for(const t of f.targets)assert.notEqual(t.head.field4,t.head);};
 const task=f.api.childTask(f.actor,f.actor.execution.field0,0x7cc,f.event,100);assert.deepEqual(task.next(),{value:{kind:'paint-goal'},done:false});assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:0x148});for(const t of f.targets)assert.notEqual(t.head.field4,t.head);assert.equal(task.next().done,true);f.close();
});
test('Paint native insertion failure releases borrowed goals and frames but preserves the painted flag',()=>{
 const f=fixture(),error=Object.assign(Error('insert'),{nativeCode:9});f.world.invokeNativePetUpdateGoalManagerVirtual=()=>{throw error;};assert.throws(()=>f.api.child(f.actor,f.actor.execution.field0,0x7cc,f.event,100),e=>e===error);assert.equal(f.actor.execution.flag4912,1);f.close();
});
test('Paint copies the sender before reading the live event target and captures manager after references',()=>{
 const f=fixture(),original=f.world.resolveReferenceLinkHead,replacement={field0:{address:0x5bf1ec},replacement:true};let first=true;f.world.resolveReferenceLinkHead=t=>{if(first){first=false;assert.equal(t,f.targets[1]);f.event.field8.fieldc=f.targets[1];f.actor.execution.field3d50=replacement;}return original(t);};
 const add=f.world.invokeNativePetUpdateGoalManagerVirtual;f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,...rest)=>{assert.equal(m,replacement);return add(a,m,...rest);};f.api.child(f.actor,f.actor.execution.field0,0x7cc,f.event,0);f.close();
});
test('Paint native reference-copy failure retires completed argument owners',()=>{
 const f=fixture(),error=Object.assign(Error('copy'),{nativeCode:8}),resolve=f.world.resolveReferenceLinkHead;let calls=0;f.world.resolveReferenceLinkHead=t=>{if(++calls===2)throw error;return resolve(t);};assert.throws(()=>f.api.child(f.actor,f.actor.execution.field0,0x7cc,f.event,100),e=>e===error);f.close();
});
test('Paint reads the event ID once after the self-sender gate',()=>{
 const f=fixture();let reads=0;Object.defineProperty(f.event,'field4',{get(){reads++;return reads===1?14:20;}});f.api.child(f.actor,f.actor.execution.field0,0x7cc,f.event,0);assert.equal(reads,1);assert.equal(f.actor.execution.flag4912,1);f.close();
 const self=fixture();self.event.field18.fieldc=self.actor;Object.defineProperty(self.event,'field4',{get(){assert.fail('self-sent ID read');}});self.api.child(self.actor,self.actor.execution.field0,0x7cc,self.event,0);self.close();
});
test('Paint disarms its completed goal before a native retirement failure',()=>{
 const f=fixture(),error=Object.assign(Error('retire'),{nativeCode:7});let attempts=0;
 f.world.invokeNativePetUpdateGoalManagerVirtual=(_a,_m,_t,_slot,token)=>{const ref=token.field40.fielde4;ref.field4={set field8(_value){attempts++;throw error;}};};
 assert.throws(()=>f.api.child(f.actor,f.actor.execution.field0,0x7cc,f.event,0),e=>e===error);assert.equal(attempts,1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
