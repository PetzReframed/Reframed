import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeApplicationMenuCommand} from '../../web/petz/native-application-menu-command.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {NATIVE_PETZ_PROFILE_DIALOG} from '../../web/petz/native-petz-profile.js';

function fixture(count=1000,modal=0){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field518:{resources:true},field540:'main',field550:modal},lifecycle={field34:7},queued=[];
 const world={...heap.hostServices,global66aa04:count,global66aa00:heap.hostServices.allocateNativePetConstruction(Math.max(1,count)*0x430),global6587ec:1,global6587ed:1,
  getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>lifecycle,getNativeApplicationCommandStackBytes:n=>new Uint8Array(n),queueNativeApplicationTask:t=>queued.push(t)};
 const app=world.allocateNativePetConstruction(0x40),dispatch=command=>createNativeApplicationMenuCommand(world).dispatch(app,'main',command,0);
 return{heap,shell,lifecycle,queued,world,dispatch};
}

test('application profile menu range uses roster index and suspends the actual profile task',()=>{
 for(const index of [0,1,999]){
  const f=fixture();assert.equal(f.dispatch(28000+index),1);assert.equal(f.queued.length,1);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:0x58});assert.equal(f.shell.field550,1);assert.equal(f.lifecycle.field34,8);
  assert.deepEqual([f.world.global6587ec,f.world.global6587ed],[0,0]);
  const task=claimNativeTaskContinuation(f.queued[0]),first=task.next();assert.equal(first.done,false);
  assert.deepEqual(first.value,{kind:'dialog',module:f.shell.field518,id:183,parent:'main',procedure:NATIVE_PETZ_PROFILE_DIALOG,param:index});
  assert.deepEqual(task.next(0),{done:true,value:1});assert.equal(f.shell.field550,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

test('out-of-roster and already-modal profile commands retain original handled no-op behavior',()=>{
 for(const [count,modal,command] of [[0,0,28000],[2,0,28002],[3,2,28000]]){
  const f=fixture(count,modal);assert.equal(f.dispatch(command),1);assert.deepEqual(f.queued,[]);assert.equal(f.shell.field550,modal);
  assert.equal(f.lifecycle.field34,7);assert.deepEqual([f.world.global6587ec,f.world.global6587ed],[1,1]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

test('commands adjacent to the profile range remain unhandled',()=>{
 const f=fixture();for(const id of [27999,29000])assert.equal(f.dispatch(id),0);
 assert.deepEqual(f.queued,[]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.shell.field550,0);
});
