import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetAlertActions} from '../../web/petz/native-pet-alert-actions.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};return{heap,world,actor,api:createNativePetAlertActions(world)};}

test('purr level queues native start and stop only across zero, leaves dog state unchanged and publishes after cue',()=>{
 const f=fixture(),s=f.actor.execution,calls=[];s.field3e9c=0;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x18c){assert.deepEqual(args,[1]);return s.field3ac8;}assert.equal(slot,0x8c8);calls.push([s.field3e9c,...args]);};
 f.api.purr(f.actor,1);f.api.purr(f.actor,2);f.api.purr(f.actor,0);f.api.purr(f.actor,0);
 assert.deepEqual(calls,[[0,614,1,0],[2,617,1,0]]);s.field3ac8=1;s.field3e9c=9;f.api.purr(f.actor,0);assert.equal(s.field3e9c,9);
 s.field3ac8=0;s.field3e9c=0;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot)=>{if(slot===0x18c)return 0;throw Error('queue');};assert.throws(()=>f.api.purr(f.actor,2),/queue/);assert.equal(s.field3e9c,0);
});
test('820 active layer allows only five exact reset events, resets before mapping, reloads tables',()=>{for(const event of[1,2,17,24,30,32,33,-1]){const f=fixture(),calls=[],replacement={address:777};f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{calls.push([s,...args]);if(s===0x94)return 3;if(s===0xb4){f.actor.execution.field0=replacement;return;}assert.equal(t,replacement);if(s===0x824)return 123;assert.equal(s,0x8c8);};f.api.alert(f.actor,event);assert.deepEqual(calls,[2,17,24,30,32].includes(event)?[[0x94,0],[0xb4,0],[0x824,event],[0x8c8,123,1,0]]:[[0x94,0]]);}});
test('824 queries full DWORD adult callback even for out-of-range events',()=>{const f=fixture();let calls=0;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{assert.equal(s,0x11c);assert.deepEqual(args,[1,0]);calls++;return 0x100;};assert.equal(f.api.map(f.actor,24),642);assert.equal(f.api.map(f.actor,0),0);assert.equal(f.api.map(f.actor,58),0);assert.equal(calls,3);});
test('824 composes real callbacks and actual age trait without mapping override',()=>{const f=fixture(),traits=Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:50}));f.actor.execution.field4b64={field9b0:{field0:traits}};f.world.getShell=()=>({field30:0});assert.equal(f.api.map(f.actor,24),642);traits[8].field4=0;assert.equal(f.api.map(f.actor,24),668);});
test('820 empty layer maps every event without reset and6c0 forwards exact gaze arguments',()=>{const f=fixture(),calls=[],target={};f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{calls.push([s,...args]);return s===0x94?-1:s===0x824?668:undefined;};f.api.alert(f.actor,24);f.api.look(f.actor,target);assert.deepEqual(calls,[[0x94,0],[0x824,24],[0x8c8,668,1,0],[0xdc,1,target,0,2500,0]]);});
