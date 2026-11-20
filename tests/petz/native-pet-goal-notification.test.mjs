import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),events=[],head={};head.field4=head;head.field8=head;
 actor.execution.field0={address:0x5b88c0};const currentGoal={};actor.execution.field3d50={field0:{address:0x5bf1ec},field14:[currentGoal]};
 const target={field130:{field4:0}},world={global66acf8:null,getNativePetGoalNotificationStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:()=>head,nextRandom:()=>396,
 invokeNativePetGoalNotificationVirtual(_actor,table,slot,...args){events.push([table,slot,...args]);if(slot===0x2b8)return 0;if(slot!==0x8b0)throw Error('unexpected child');}};
 return {heap,actor,events,head,target,world,currentGoal,api:createNativePetGoalNotification(world)};
}
test('both null-sprite arguments return before RNG, manager or temporary ownership',()=>{const f=fixture();f.api.notify(f.actor,null,null,1,0);assert.deepEqual(f.events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('optional RNG gate uses live root and prevents manager access on native true result',()=>{const f=fixture();delete f.world.invokeNativePetGoalNotificationVirtual;f.world.nextRandom=()=>0;f.actor.execution.field3d50=null;f.api.notify(f.actor,f.target,null,1,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('normal notification retains both target links through second consumer and destroys them afterward',()=>{
 const f=fixture();let token;f.world.invokeNativePetGoalNotificationVirtual=(_a,_t,slot,...args)=>{if(slot===0x2b8)return 0;assert.equal(slot,0x8b0);if(args[0]!==f.currentGoal){token=args[0];assert.equal(token.field8.fieldc,f.target);assert.equal(f.head.field4,token.field8);assert.equal(token.field40.field0.address,0x5b8824);}f.events.push(args);};
 f.api.notify(f.actor,f.target,null,1,9);assert.equal(f.events.length,2);assert.deepEqual(f.events.map(e=>e.slice(1)),[[1,1,9],[1,1,9]]);assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native second-consumer exception retires temporary rings; missing host preserves reached storage',()=>{
 for(const native of [true,false]){const f=fixture(),error=new Error('second');if(native)error.nativeCode=9;let calls=0;
 f.world.invokeNativePetGoalNotificationVirtual=(_a,_t,slot)=>{if(slot===0x2b8)return 0;if(++calls===2)throw error;};
 assert.throws(()=>f.api.notify(f.actor,f.target,null,1,0),e=>e===error);assert.equal(f.head.field4===f.head,native);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});

test('existing4eace0 null-sprite provider is reused with both native live accessor reads',()=>{
 const f=fixture();delete f.world.global66acf8;let reads=0;
 f.world.getNativeNullSprite=()=>{reads++;return null;};f.api.notify(f.actor,null,null,1,0);
 assert.equal(reads,2);assert.deepEqual(f.events,[]);
});
