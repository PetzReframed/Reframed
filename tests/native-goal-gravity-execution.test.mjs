import {createNativeReferenceLink} from '../web/native-reference-link.js';
import {createNativePetManagers} from '../web/native-pet-managers.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGoalGravityExecution} from '../web/native-goal-gravity-execution.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {constructNativeCursor} from '../web/native-cursor-construction.js';
import {createNativePetConstruction} from '../web/native-pet-construction.js';
import {createNativeGoalTokens} from '../web/native-petting-cleanup.js';
import {createNativePetGoalDispatch} from '../web/native-pet-goal-dispatch.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0},alloc=world.allocateNativePetConstruction;
 const cursor=constructNativeCursor(heap,alloc(0x3cdc),world);world.global66a338=cursor;world.getNativeNullSprite=()=>cursor;world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
 const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');createNativePetConstruction(actor,world).construct(1);
 const raw=alloc(0x140),c=createNativeHeapRecordViews(heap,raw),token=c.record(0,0x140),plan=c.record(0x40,0xf4);c.embed(token,'field40',plan);
 for(const[owner,base,offsets]of[[token,0,[8,0x18]],[plan,0x40,[8,0x18,0xc0,0xd0,0xe4]]])for(const offset of offsets){const ref=c.record(base+offset,16);c.embed(owner,'field'+offset.toString(16),ref);for(let i=0;i<16;i+=4)c.pointers.add(base+offset+i);}
 createNativeGoalTokens(actor,world).constructGoal(token);token.field34=0;
 const calls=[],samples=[],responses=new Map([[0x35c,0],[0x358,0],[0x364,0],[0x260,0],[0x39c,0],[0x330,0],[0x398,0],[0x270,0]]);world.nextRandom=()=>{calls.push('random');return samples.shift()??0;};world.getShell=()=>({field30:1});world.invokeNativePlaySpriteGoalVirtual=(a,t,slot,...args)=>{calls.push([a===actor?'owner':'target',slot,...args]);if(slot===0x18c)return a===actor?1:0;if(slot===0x3a0)return;return responses.get(slot)??0;};
 actor.execution.field3d50=createNativePetManagers(actor,world).constructGoalManager(alloc(0x174));const goal=actor.execution.field3d50.field14[0];goal.field34=9;world.invokeNativePlaySpriteGoalManagerVirtual=(m,t,slot)=>{calls.push(['manager',slot]);return slot===0xc?goal:undefined;};createNativeReferenceLink(world).assign(token.field8,cursor);createNativeReferenceLink(world).assign(token.field40.field8,cursor);actor.execution.field330c=null;

 return{heap,world,actor,cursor,token,plan,calls,samples,responses,goal,api:createNativeGoalGravityExecution(world)};
}

test('inactive and failed statuses write only native flags/status',()=>{for(const status of[-1,1,2,4,5]){const f=fixture();f.token.field34=status;const expected=f.heap.bytes(f.token).slice();expected[0x139]=1;if(status===4)new DataView(expected.buffer).setInt32(0x34,5,true);f.api.execute(f.actor,f.token);assert.deepEqual(f.heap.bytes(f.token),expected);assert.deepEqual(f.calls,[]);}});
test('completed phase uses exact80 threshold and retries without RNG below category2',()=>{for(const[phase,draw,end]of[[-1,99,false],[1,99,false],[2,79,false],[2,80,true],[3,99,true]]){const f=fixture();f.token.field34=3;f.token.field3c=phase;f.samples.push(draw*4);f.api.execute(f.actor,f.token);assert.equal(f.token.field34,end?5:3);assert.equal(f.calls.includes('random'),phase>=2);assert.equal(f.goal.field34,end?9:0);assert.equal(f.calls.filter(x=>Array.isArray(x)&&x[0]==='manager').length,end?0:2);}});
test('rejected and restricted target short circuits preserve untouched payload',()=>{for(const gate of[0,1]){const f=fixture();f.responses.set(0x35c,gate);f.responses.set(0x358,1);f.token.flag138=7;f.token.field68=123;f.token.field6c=456;f.api.execute(f.actor,f.token);assert.equal(f.token.field34,gate?5:0);assert.equal(f.token.flag138,gate?7:0);if(!gate){assert.equal(f.token.field44,96);assert.equal(f.token.field3c,0);}assert.equal(f.token.field68,123);assert.equal(f.token.field6c,456);assert.equal(f.calls.length,gate?1:2);}});
test('pickup versus snag preserves short circuit order and flag138',()=>{for(const[capable,motion,shell,expected]of[[0,1,1,64],[1,0,1,64],[1,1,0,64],[1,1,1,83]]){const f=fixture();f.responses.set(0x39c,capable);f.responses.set(0x330,motion);let shellReads=0;f.world.getShell=()=>{shellReads++;return{field30:shell};};f.token.flag138=7;f.token.field68=1;f.token.field6c=2;f.api.execute(f.actor,f.token);assert.equal(f.token.field3c,1);assert.equal(f.token.field44,expected);assert.equal(f.token.flag138,7);assert.equal(f.token.field68,0);assert.equal(f.token.field6c,0);assert.equal(shellReads,capable&&motion?1:0);}});
test('attached target binds actual persistent plan reference to null sprite with no stack ownership',()=>{const f=fixture();f.actor.execution.field330c=f.cursor;f.token.field6c=44;f.world.global66acf8=f.actor;const before=f.heap.diagnostics();f.api.execute(f.actor,f.token);assert.equal(f.token.field3c,2);assert.equal(f.token.flag138,1);assert.equal(f.token.field44,5);assert.equal(f.token.field68,0);assert.equal(f.token.field6c,44);assert.equal(f.token.field40.field8.fieldc,f.actor);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('retry reloads manager and writes current returned goal before update',()=>{const f=fixture();f.token.field34=3;f.token.field3c=1;const first=f.actor.execution.field3d50,replacement=createNativePetManagers(f.actor,f.world).constructGoalManager(f.world.allocateNativePetConstruction(0x174));f.world.invokeNativePlaySpriteGoalManagerVirtual=(m,t,slot)=>{if(slot===0xc){assert.equal(m,first);f.actor.execution.field3d50=replacement;return f.goal;}assert.equal(m,replacement);assert.equal(f.goal.field34,0);};f.api.execute(f.actor,f.token);});
