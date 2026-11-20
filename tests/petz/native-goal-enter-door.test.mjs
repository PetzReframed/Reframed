import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeGoalRegistry:()=>({field0:Array.from({length:26},(_,i)=>i===25?{field0:{address:0x5be254}}:null)})},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};const token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),0);createNativeGoalTokens(actor,world).constructGoal(token);return{heap,world,actor,token,run:()=>createNativePetGoalDispatch(world).dispatchGoal(actor,25,token)};}

test('EnterDoor uses canonical screen byte and writes only original GoalToken plan fields',()=>{
 for(const screen of [0,1])for(const status of [-1,0,1,2,3,4,5]){const f=fixture();f.actor.execution.flag3e14=screen;f.token.field34=status;f.token.flag139=9;f.token.flag138=8;f.token.field44=91;f.token.field68=123;f.run();assert.equal(f.token.flag139,0);assert.equal(f.token.field34,screen||status===3||status===4?5:status);assert.equal(f.token.field44,!screen&&status===0?26:91);assert.equal(f.token.flag138,!screen&&status===0?1:8);assert.equal(f.token.field68,123);assert.equal(f.heap.stackDiagnostics().frames,0);}
});

test('EnterDoor reads live status after screen callback and consumes only AL',()=>{
 for(const result of [256,257]){const f=fixture();f.token.field34=4;f.world.callNativePetGoalOwnerVirtual=(actor,slot)=>{assert.equal(actor,f.actor);assert.equal(slot,0x930);assert.equal(f.token.flag139,0);f.token.field34=0;return result;};f.run();assert.equal(f.token.field34,result===257?5:0);assert.equal(f.token.field44,result===257?-1:26);}
});

test('EnterDoor failing screen callback retains cleared flag without inventing a plan',()=>{
 const f=fixture(),error=Object.assign(Error('screen'),{nativeCode:6});f.token.field34=0;f.token.flag139=9;f.world.callNativePetGoalOwnerVirtual=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.token.flag139,0);assert.equal(f.token.field34,0);assert.equal(f.token.field44,-1);
});
