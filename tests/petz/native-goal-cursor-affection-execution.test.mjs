import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGoalCursorAffectionExecution} from '../../web/petz/native-goal-cursor-affection-execution.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0},alloc=world.allocateNativePetConstruction;
 const cursor=constructNativeCursor(heap,alloc(0x3cdc),world);world.global66a338=cursor;world.getNativeNullSprite=()=>cursor;world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
 const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');createNativePetConstruction(actor,world).construct(1);
 const raw=alloc(0x140),c=createNativeHeapRecordViews(heap,raw),token=c.record(0,0x140),plan=c.record(0x40,0xf4);c.embed(token,'field40',plan);
 for(const[owner,base,offsets]of[[token,0,[8,0x18]],[plan,0x40,[8,0x18,0xc0,0xd0,0xe4]]])for(const offset of offsets){const ref=c.record(base+offset,16);c.embed(owner,'field'+offset.toString(16),ref);for(let i=0;i<16;i+=4)c.pointers.add(base+offset+i);}
 createNativeGoalTokens(actor,world).constructGoal(token);token.field34=0;
 const calls=[],samples=[];world.nextRandom=()=>{calls.push('random');return samples.shift()??0;};world.invokeNativeCursorAffectionGoalVirtual=(a,t,s,...args)=>{assert.equal(a,actor);assert.equal(t,actor.execution.field0);calls.push([s,...args]);return s===0x18c?1:25;};
 return{heap,world,actor,cursor,token,plan,calls,samples,api:createNativeGoalCursorAffectionExecution(world)};
}
test('captured terminal status updates only flag139 and native completed statuses',()=>{for(const status of[-2147483648,-1,1,2,3,4,5,2147483647]){const f=fixture();f.token.field34=status;const before=f.heap.bytes(f.token).slice();f.api.execute(f.actor,f.token);const expected=before.slice(),d=new DataView(expected.buffer);expected[0x139]=1;if(status===3||status===4)d.setInt32(0x34,5,true);assert.deepEqual(f.heap.bytes(f.token),expected);assert.deepEqual(f.calls,[]);}});
test('both strict trait gates select83 and retain real Cursor in both native reference rings',()=>{const f=fixture(),before=f.heap.diagnostics();f.token.field70=456;f.samples.push(96,96);f.api.execute(f.actor,f.token);assert.deepEqual(f.calls,[[0x410,0,0,25],'random',[0x410,1,0,25],'random']);assert.deepEqual([f.token.flag138,f.token.flag139,f.token.field44,f.token.field68,f.token.field6c,f.token.field70],[1,1,83,0,0,456]);assert.equal(f.plan.field8.fieldc,f.cursor);assert.equal(f.token.field8.fieldc,f.cursor);assert.equal(f.cursor.execution.field3cd0.field4,f.token.field8);assert.equal(f.token.field8.field4,f.plan.field8);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('failed first or second strict gate uses dog trait9 and selects107 or2 without changing references',()=>{for(const[samples,plan,second]of[[[100,96],107,false],[[100,100],2,false],[[96,100,96],107,true]]){const f=fixture();f.samples.push(...samples);f.api.execute(f.actor,f.token);assert.equal(f.token.field44,plan);assert.equal(f.token.field8.fieldc,null);assert.equal(f.plan.field8.fieldc,null);assert.deepEqual(f.calls,[[0x410,0,0,25],'random',...(second?[[0x410,1,0,25],'random']:[]),[0x18c,1],[0x410,9,0,50],'random']);}});
test('non-dog failed gate publishes2 without extra trait or random calls',()=>{const f=fixture(),invoke=f.world.invokeNativeCursorAffectionGoalVirtual;f.samples.push(100);f.world.invokeNativeCursorAffectionGoalVirtual=(...args)=>args[2]===0x18c?(f.calls.push([0x18c,1]),2):invoke(...args);f.api.execute(f.actor,f.token);assert.equal(f.token.field44,2);assert.deepEqual(f.calls,[[0x410,0,0,25],'random',[0x18c,1]]);});
test('rand import is captured after first trait and retained across second trait mutation',()=>{const f=fixture(),invoke=f.world.invokeNativeCursorAffectionGoalVirtual;let count=0;f.world.nextRandom=()=>{throw Error('captured too early');};f.world.invokeNativeCursorAffectionGoalVirtual=(a,t,s,...args)=>{const result=invoke(a,t,s,...args);if(s===0x410&&args[0]===0)f.world.nextRandom=()=>{count++;return 0;};else if(s===0x410)f.world.nextRandom=()=>{throw Error('recaptured');};return result;};f.api.execute(f.actor,f.token);assert.equal(count,2);assert.equal(f.token.field44,83);});
test('first trait failure preserves both published flags and prior plan fields',()=>{for(const native of[false,true]){const f=fixture(),error=Object.assign(Error('trait'),native?{nativeCode:2}:{});f.token.field44=77;f.world.invokeNativeCursorAffectionGoalVirtual=()=>{throw error;};assert.throws(()=>f.api.execute(f.actor,f.token),e=>e===error);assert.equal(f.token.flag138,1);assert.equal(f.token.flag139,1);assert.equal(f.token.field44,77);assert.equal(f.token.field8.fieldc,null);}});
test('actual registry descriptor routes Goal3 to recovered executor',()=>{const f=fixture();f.world.getNativeGoalRegistry=()=>({field0:[null,null,null,{field0:{address:0x5be40c}}]});createNativePetGoalDispatch(f.world).dispatchGoal(f.actor,3,f.token);assert.equal(f.token.field44,83);assert.equal(f.plan.field8.fieldc,f.cursor);});

import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePersonalityStartup} from '../../web/petz/native-personality-startup.js';
test('default executor uses actual Personality trait mapping and Cursor references without virtual overrides',()=>{
 const f=fixture();delete f.world.invokeNativeCursorAffectionGoalVirtual;
 f.actor.execution.field4b64=constructNativePetzInfo(f.world.allocateNativePetConstruction(0x5bc88),f.world);
 const attitudes=f.world.allocateNativePetConstruction(12),values=f.world.allocateNativePetConstruction(22*32),views=createNativeHeapRecordViews(f.heap,values);f.heap.writePointer(attitudes,4,values);for(let i=0;i<22;i++)Object.assign(views.record(i*32,32),{field4:50,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0});f.actor.execution.field4b64.field5bb84=attitudes;
 f.actor.execution.field3d44=createNativePersonalityStartup(f.world).construct(f.world.allocateNativePetConstruction(24),{fieldc:f.actor});
 const before=f.heap.diagnostics();f.api.execute(f.actor,f.token);
 assert.equal(f.token.field44,83);assert.equal(f.token.field8.fieldc,f.cursor);assert.equal(f.plan.field8.fieldc,f.cursor);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('status is captured before flag publication and Cursor is fetched once for both retained references',()=>{
 const f=fixture();let reads=0;Object.defineProperty(f.world,'global66a338',{get(){reads++;assert.equal(reads,1);return f.cursor;}});
 const token=new Proxy(f.token,{set(target,key,value){target[key]=value;if(key==='flag139')target.field34=4;return true;}});
 f.api.execute(f.actor,token);assert.equal(f.token.field34,4);assert.equal(f.token.field44,83);assert.equal(reads,1);assert.equal(f.plan.field8.fieldc,f.cursor);assert.equal(f.token.field8.fieldc,f.cursor);
});
