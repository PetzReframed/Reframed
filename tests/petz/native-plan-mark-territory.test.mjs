import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanMarkTerritory} from '../../web/petz/native-plan-mark-territory.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66acf8:null};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3d50={field0:{address:0x5bf1ec}};
 const views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),goal=createNativePetGoalNotification(world).projectGoal(views,0);createNativeGoalTokens(actor,world).constructGoal(goal);
 const plan=goal.field40;plan.field4=51;plan.field34=0;plan.field38=0;
 const events=[],values=[];world.nextRandom=()=>{events.push('random');assert.ok(values.length,'Unexpected RNG consumption');return values.shift();};
 world.getShlGlobals=()=>({field2ac:10,field2b0:20,field2b4:650,field2b8:500});
 world.invokeNativeMarkTerritoryOwnerVirtual=(a,t,s,...args)=>{events.push([s,...args]);if(s===0x3e8)return 0;};
 world.invokeNativeMarkTerritoryManagerVirtual=(a,m,t,s,...args)=>{events.push(['manager',s,...args]);if(s===0xc)return goal;};
 return{heap,world,actor,plan,goal,events,values,api:createNativePlanMarkTerritory(world)};
}

test('initial lookup writes through actual embedded plan storage; found destination avoids shell and range RNG',()=>{
 const f=fixture();f.values.push(96);f.world.getShlGlobals=()=>assert.fail('Found territory should not read shell');
 f.world.invokeNativeMarkTerritoryOwnerVirtual=(a,t,s,...args)=>{f.events.push([s,...args]);if(s===0x3e8){assert.equal(f.heap.owner(args[0]),f.heap.owner(f.plan));args[0].field0=-30;args[0].field4=72;assert.equal(f.plan.field78,-30);return 0x101;}};
 f.api.execute(f.actor,f.plan);assert.equal(f.plan.field34,1);assert.equal(f.actor.execution.field3d84,4);assert.equal(f.actor.execution.flag3d71,0);assert.equal(f.actor.execution.flag3d70,1);
 assert.deepEqual(f.events.map(e=>Array.isArray(e)?e[0]:e),[0x3e8,0x740,'random',0x3ac,0x6b4]);assert.deepEqual(f.events.at(-1),[0x6b4,-30,72]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('large-area fallback uses live dimensions and no origin addition, consuming X then Y then speed RNG',()=>{
 const f=fixture();f.values.push(1760,1120,100);f.api.execute(f.actor,f.plan);
 assert.deepEqual([f.plan.field78,f.plan.field7c],[540,380]);assert.equal(f.actor.execution.flag3d70,0);
 assert.deepEqual(f.events.filter(e=>e==='random'||Array.isArray(e)&&e[0]===0x6b4),['random','random','random',[0x6b4,540,380]]);
});

test('small-area fallback rereads captured shells after getter calls and rounds negative halves toward zero',()=>{
 const f=fixture();f.plan.field38=1;let calls=0;const width={field2ac:0,field2b4:99},height={field2b0:0,field2b8:99};
 f.world.getShlGlobals=()=>{switch(++calls){case 1:return{field2ac:0,field2b4:199};case 2:return width;case 3:width.field2b4=-5;return{field2ac:17};case 4:return height;case 5:height.field2b8=-7;return{field2b0:30};default:assert.fail('Extra shell read');}};
 f.api.execute(f.actor,f.plan);assert.equal(calls,5);assert.deepEqual([f.plan.field78,f.plan.field7c],[15,27]);assert.equal(f.events.filter(e=>e==='random').length,0);
});

test('200-pixel viewport uses equal ranges without random draws and actual embedded shell RECT bytes',()=>{
 const f=fixture(),shell=createNativeShellStorage(f.world.allocateNativePetConstruction(0x764)),bytes=f.heap.bytes(shell),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 for(const [offset,value]of[[0x2ac,500],[0x2b0,-80],[0x2b4,700],[0x2b8,120]])data.setInt32(offset,value,true);
 f.world.getShlGlobals=()=>shell;f.plan.field38=1;f.api.execute(f.actor,f.plan);assert.deepEqual([f.plan.field78,f.plan.field7c],[100,100]);
});

test('phase4 preserves wait length and captured locomotion table after reset',()=>{
 const f=fixture();f.plan.field34=1;f.plan.field38=4;f.plan.field78=19;f.plan.field7c=27;f.plan.field44=9;f.values.push(36);const captured={address:17};
 f.world.invokeNativeMarkTerritoryOwnerVirtual=(a,t,s,...args)=>{if(s===0x740){assert.equal(f.plan.field64,10);f.actor.execution.field0=captured;}else{assert.equal(s,0x6b4);assert.equal(t,captured);assert.deepEqual(args,[19,27]);}};
 f.api.execute(f.actor,f.plan);assert.equal(f.plan.field44,0);assert.equal(f.actor.execution.field3d78,-1);assert.equal(f.actor.execution.field3d84,4);assert.equal(f.actor.execution.flag3d71,0);
});

test('phase5 compares signed wait counters and redirects at equality without executing phase8',()=>{
 for(const [count,wait,jump]of[[2,3,false],[3,3,true],[-1,0,false],[0,-1,true]]){const f=fixture();f.plan.field34=1;f.plan.field38=5;f.plan.field3c=count;f.plan.field64=wait;f.api.execute(f.actor,f.plan);assert.deepEqual(f.events,jump?[['manager',0x68,f.plan,8]]:[]);}
});

test('phase8 uses returned point, captured table for marking, and live references for action417',()=>{
 const f=fixture();f.plan.field34=1;f.plan.field38=8;const original=f.actor.execution.field0,next={address:2},first={},second={};
 f.world.invokeNativeMarkTerritoryOwnerVirtual=(a,t,s,...args)=>{
  if(s===0x318){assert.equal(t,original);assert.equal(args[1],f.actor);assert.equal(f.heap.bytes(args[0]).length,8);f.actor.execution.field0=next;return{field0:71,field4:-9};}
  if(s===0x3ec){assert.equal(t,original);assert.deepEqual(args,[71,-9,100]);f.plan.field14=first;f.plan.field24=second;return;}
  assert.equal(s,0x6e0);assert.equal(t,next);assert.deepEqual(args,[417,1,first,second,1]);f.plan.field38=10;
 };
 f.api.execute(f.actor,f.plan);assert.equal(f.plan.field34,5);assert.deepEqual(f.events,[['manager',0x50,f.plan]]);
});

test('phase12 retains notification target and table across null-sprite accessor before live manager completion',()=>{
 const f=fixture();f.plan.field34=1;f.plan.field38=12;delete f.world.global66acf8;const target={},empty={},captured=f.actor.execution.field0,newManager={field0:{address:33}};f.goal.field14=target;
 f.world.getNativeNullSprite=()=>{f.actor.execution.field0={address:99};return empty;};
 f.world.invokeNativeMarkTerritoryOwnerVirtual=(a,t,s,...args)=>{assert.equal(t,captured);assert.equal(s,0x8a8);assert.deepEqual(args,[target,empty,1,0]);f.actor.execution.field3d50=newManager;};
 f.world.invokeNativeMarkTerritoryManagerVirtual=(a,m,t,s)=>{if(s===0xc)return f.goal;assert.equal(s,0x54);assert.equal(m,newManager);f.events.push('complete');};
 f.api.execute(f.actor,f.plan);assert.deepEqual(f.events,['complete']);
});

test('common tail preserves signed phase remainder and captured plan identity',()=>{
 for(const [phase,slot]of[[-1,null],[-2,null],[2,0x50],[3,0x58],[14,0x50],[15,0x58],[0x7fffffff,0x58]]){const f=fixture();f.plan.field34=1;f.plan.field38=phase;f.api.execute(f.actor,f.plan);assert.deepEqual(f.events,slot===null?[]:slot===0x50?[['manager',slot,f.plan]]:[['manager',slot]]);}
 const f=fixture();f.plan.field34=1;f.plan.field38=0;f.values.push(0);f.world.invokeNativeMarkTerritoryOwnerVirtual=(a,t,s)=>{if(s===0x6b4){f.plan.field4=64;f.plan.field38=2;}};f.api.execute(f.actor,f.plan);assert.equal(f.plan.field34,1);assert.deepEqual(f.events,['random']);
});

test('native exception retires automatic bytes while preserving the already-published plan state',()=>{
 const f=fixture();f.world.invokeNativeMarkTerritoryOwnerVirtual=()=>{throw{nativeCode:7};};assert.throws(()=>f.api.execute(f.actor,f.plan),e=>e.nativeCode===7);assert.equal(f.plan.field34,1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('canonical descriptor dispatch executes plan51 without a fallback virtual',()=>{
 const f=fixture();f.plan.field34=1;f.plan.field38=5;f.plan.field3c=1;f.plan.field64=1;
 const rows=Array(52).fill(null);rows[51]={field0:{address:0x5bed78}};f.world.getNativePlanRegistry=()=>({field0:rows,field4:52});
 createNativePetGoalDispatch(f.world).dispatchPlan(f.actor,f.plan);assert.deepEqual(f.events,[['manager',0x68,f.plan,8]]);
});
