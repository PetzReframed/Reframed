import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanInBasket} from '../../web/petz/native-plan-in-basket.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,getShlGlobals:()=>({}),getNativeBasketPlanStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]};
 const make=()=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');createNativePetConstruction(a,world).construct(1);return a;},actor=make(),target=make(),views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),goal=createNativePetGoalNotification(world).projectGoal(views,0);
 createNativeGoalTokens(actor,world).constructGoal(goal);const plan=goal.field40;plan.field4=40;plan.field34=1;plan.field38=-1;const links=createNativeReferenceLink(world);links.assign(plan.field8,target);
 actor.execution.field3d50={field0:{address:0x5bf1ec},field14:[goal]};world.invokeNativeBasketPlanOwnerVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);return 0;};world.invokeNativeBasketPlanManagerVirtual=(a,m,t,slot,...args)=>{events.push(['manager',slot,...args]);if(slot===0xc)return goal;};
 const api=createNativePlanInBasket(world);return{heap,world,events,actor,target,goal,plan,links,api,run:()=>api.execute(actor,plan)};
}
const balanced=f=>assert.equal(f.heap.stackDiagnostics().frames,0);
test('Basket initialization stores exact AL while preserving adjacent plan bytes, then selects correct jump',()=>{
 for(const inside of[0,256,257,258]){const f=fixture();f.plan.field34=0;f.plan.field6c=0x12345600;f.world.invokeNativeBasketPlanOwnerVirtual=(_a,_t,slot)=>slot===0x360?inside:null;f.run();assert.equal(f.plan.field6c,0x12345600+(inside&255));assert.equal(f.plan.field34,1);assert.deepEqual(f.events.map(e=>e.slice(0,2)),inside&255?[['manager',0x68]]:[]);if(inside&255)assert.equal(f.events[0][3],8);balanced(f);}
});
test('Basket initial holder jump4 and phase0 approach preserve child arguments',()=>{
 const f=fixture();f.plan.field34=0;f.world.invokeNativeBasketPlanOwnerVirtual=(_a,_t,slot)=>slot===0x33c?f.target:0;f.run();assert.equal(f.events[0][3],4);f.events.length=0;f.plan.field38=0;f.world.invokeNativeBasketPlanOwnerVirtual=(_a,_t,slot,...args)=>f.events.push([slot,...args]);f.run();assert.deepEqual(f.events,[[0x720,f.target,1,0]]);balanced(f);
});
test('Basket phase2 retries or aborts held target, and completes when holder has gone',()=>{
 for(const count of[10,11])for(const held of[false,true]){const f=fixture();f.plan.field38=2;f.plan.field40=count;f.world.invokeNativeBasketPlanOwnerVirtual=()=>held?f.target:null;f.run();assert.equal(f.events[0][1],held?(count>10?0x58:0x68):0x50);assert.equal(f.plan.field34,held?1:5);balanced(f);}
});
test('Basket phase4 preserves point/ref captures, retains actual target ring, and guards replaced plan',()=>{
 const f=fixture(),s=f.actor.execution;f.plan.field38=4;const first=s.field0,second={address:0x5b88c0};
 f.world.invokeNativeBasketPlanOwnerVirtual=(_a,t,slot,...args)=>{f.events.push([slot,...args]);if(slot===0x318){args[0].field0=45;args[0].field4=300;s.field0=second;}if(slot===0x6b4){assert.equal(t,second);assert.deepEqual(args,[45,100]);assert.equal(s.field3de4,f.target);f.plan.field4=99;}return 0;};f.run();assert.equal(s.field3d68,128);assert.equal(f.events.some(e=>e[0]===0x6c0),false);assert.notEqual(first,second);balanced(f);
});
test('Basket phase4 compares captured old target before point-store mutation',()=>{
 const f=fixture(),s=f.actor.execution;f.plan.field38=4;f.links.assign(s.field3dd8,f.target);
 f.world.invokeNativeBasketPlanOwnerVirtual=(_a,_t,slot,...args)=>{if(slot===0x318){const point=args[0];let y=300;point.field0=45;Object.defineProperty(point,'field4',{configurable:true,get:()=>y,set:value=>{y=value;s.field3dd8.fieldc=null;}});}return 0;};f.run();assert.equal(s.field3dd8.fieldc,null);balanced(f);
});
test('Basket phase8 captures root before byte/target reads and passes byte booleans',()=>{
 for(const mode of[0,1,257])for(const entered of[0,2]){const f=fixture(),table=f.actor.execution.field0;f.plan.field38=8;f.plan.field28=mode;Object.defineProperty(f.plan,'flag6c',{configurable:true,get(){f.actor.execution.field0={address:77};return entered;}});f.world.invokeNativeBasketPlanOwnerVirtual=(_a,t,slot,...args)=>{assert.equal(t,table);assert.equal(slot,0x694);assert.deepEqual(args,[f.target,Number(!entered),Number(mode===1)]);};f.run();balanced(f);}
});
test('Basket common phase1 gates outside target and redirects only live phases4 through7',()=>{
 for(const phase of[1,5,9])for(const outside of[0,1]){const f=fixture();f.plan.field38=phase;f.world.invokeNativeBasketPlanOwnerVirtual=(_a,_t,slot)=>slot===0x358?outside:f.target;f.run();assert.deepEqual(f.events.map(e=>e.slice(0,2)),outside?[['manager',0x58]]:phase===5?[['manager',0x68]]:[]);balanced(f);}
});
test('Basket phase12 captures goal target/root across Empty and reloads manager for completion',()=>{
 const f=fixture(),table=f.actor.execution.field0,replacement={field0:{address:77}};f.plan.field38=12;f.links.assign(f.goal.field8,f.target);f.world.getNativeNullSprite=()=>{f.actor.execution.field0={address:88};return null;};f.world.invokeNativeBasketPlanOwnerVirtual=(_a,t,slot,...args)=>{assert.equal(t,table);assert.equal(slot,0x8a8);assert.deepEqual(args,[f.target,null,1,0]);f.actor.execution.field3d50=replacement;};f.world.invokeNativeBasketPlanManagerVirtual=(_a,m,_t,slot)=>{if(slot===0xc)return f.goal;assert.equal(slot,0x54);assert.equal(m,replacement);};f.run();balanced(f);
});
test('Basket native failures release only automatic bytes; host failures retain diagnostic frame',()=>{
 for(const native of[false,true]){const f=fixture(),error=Object.assign(Error('approach'),native?{nativeCode:9}:{});f.plan.field38=0;f.world.invokeNativeBasketPlanOwnerVirtual=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.plan.field34,1);}
});

test('Basket request694 publishes priority and actual target before byte-gated state transition',()=>{
 for(const enter of[0,256,257])for(const immediate of[0,256,257])for(const remembered of[0,1]){
  const f=fixture();Object.assign(f.actor,{kind:'pet',id:1,guidHex:'0'.repeat(32)});delete f.world.invokeNativeBasketPlanOwnerVirtual;f.actor.execution.field3e84=remembered;f.world.resetStack=(a,...args)=>{assert.equal(a,f.actor);assert.deepEqual(args,[0,5]);assert.equal(a.execution.field4b1c,f.target);};
  f.world.petStateMachineNewState=(a,id)=>{assert.equal(a,f.actor);assert.equal(id,(immediate&255)?41:(enter&255)?39:remembered===1?40:41);};
  f.api.ownerVirtual(f.actor,f.actor.execution.field0,0x694,f.target,enter,immediate);assert.equal(f.goal.field38,100);assert.deepEqual(f.events.map(e=>e.slice(0,2)),[['manager',0xc],['manager',0x28]]);balanced(f);
 }
});
