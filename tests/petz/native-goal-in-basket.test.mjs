import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],world={...heap.hostServices,getNativeGoalRegistry:()=>({field0:Array.from({length:46},(_,i)=>i===45?{field0:{address:0x5be560}}:null)})};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3d50={field0:{address:0x5bf1ec},field10:actor};
 const token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),0);createNativeGoalTokens(actor,world).constructGoal(token);
 world.callNativePetGoalOwnerVirtual=(a,slot,...args)=>{calls.push([slot,...args]);return 0;};world.callNativePetManagerVirtual=(m,slot,...args)=>{calls.push(['manager',slot,...args]);if(slot===0xc)return token;};
 return{heap,world,calls,actor,token,run:()=>createNativePetGoalDispatch(world).dispatchGoal(actor,45,token)};
}
test('Basket priority publication precedes target gates and selects original plans/parameter',()=>{
 for(const outside of[256,257]){const f=fixture();f.token.field28=123;f.token.field6c=99;f.world.callNativePetGoalOwnerVirtual=(_a,slot)=>{assert.deepEqual(f.calls[0],['manager',0x28]);assert.equal(f.token.field38,98);return slot===0x358?outside:0;};f.run();assert.deepEqual([f.token.flag139,f.token.flag138,f.token.field44,f.token.field3c],[0,1,outside===257?96:40,outside===257?0:1]);assert.equal(f.token.field68,outside===257?-1:123);assert.equal(f.token.field6c,99);}
});
test('Basket unavailable target completes after priority stores and skips second gate',()=>{const f=fixture();f.world.callNativePetGoalOwnerVirtual=(_a,slot)=>{assert.equal(slot,0x35c);return 257;};f.run();assert.equal(f.token.field34,5);assert.equal(f.token.field44,-1);assert.equal(f.token.field38,98);});
test('Basket retry rereads live manager after active goal status publication',()=>{const f=fixture(),replacement={field0:{address:7}};f.token.field34=3;f.token.field3c=0;const current={set field34(value){assert.equal(value,0);f.actor.execution.field3d50=replacement;}};f.world.callNativePetManagerVirtual=(m,slot)=>{if(slot===0xc)return current;assert.equal(slot,0x14);assert.equal(m,replacement);};f.run();assert.equal(f.token.field34,3);});
test('Basket terminal and inactive states retain unrelated plan fields',()=>{for(const status of[-1,1,2,3,4,5])for(const phase of[-1,1]){const f=fixture();f.token.field34=status;f.token.field3c=phase;f.token.field44=17;f.token.flag138=8;f.run();assert.equal(f.token.field34,status===3||status===4?5:status);assert.equal(f.token.field44,17);assert.equal(f.token.flag138,8);assert.equal(f.token.flag139,0);assert.deepEqual(f.calls,[]);}});
test('Basket callback failure retains priority publication without inventing a plan',()=>{const f=fixture(),error=Object.assign(Error('print'),{nativeCode:9});f.world.callNativePetManagerVirtual=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.deepEqual([f.token.flag138,f.token.flag139,f.token.field38,f.token.field44],[1,0,98,-1]);});
test('Basket captures status before flag and reloads selected phase before plan publication',()=>{const f=fixture();Object.defineProperty(f.token,'flag139',{configurable:true,set(){f.token.field34=4;}});let phase=0;Object.defineProperty(f.token,'field3c',{configurable:true,get:()=>phase,set(){phase=7;}});f.run();assert.equal(f.token.field34,4);assert.equal(f.token.field44,-1);assert.equal(f.token.field38,98);});
