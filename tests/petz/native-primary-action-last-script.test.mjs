import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePrimaryActionCommands} from '../../web/petz/native-primary-action-commands.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativeBallzDwords} from '../../web/petz/native-ballz-storage.js';
// SetLastScriptIndex47e6a0 on a shared-heap actor writes the native +33fc DWORD
// vector only below +339c; no projected stackReset.lastScriptIndices is required.
test('shared-heap SetLastScriptIndex writes +33fc below +339c and ignores higher actions',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field339c=3;s.field33fc=heap.hostServices.allocateNativePetConstruction(12);const last=nativeBallzDwords(s.field33fc);last.fill?.(-1);for(let i=0;i<3;i++)last[i]=-1;
 assert.equal(actor.stackReset.lastScriptIndices,undefined);
 const api=createNativePrimaryActionCommands(actor,{});api.setLastScriptIndex(1,42);api.setLastScriptIndex(3,77);
 assert.deepEqual([...nativeBallzDwords(s.field33fc)],[-1,42,-1]);
});
// Primary 2e (48330f): PushStackList (+130), then ScriptSprite::PushTransitionToAction 480440 (48334b).
// A shared-heap actor with no host override reaches the recovered transition body: a special
// action whose start (+8) is negative becomes the position +3028 without a push.
test('shared-heap primary 2e pushes the stack list, then runs PushTransitionToAction 480440',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[];
 Object.assign(s,{field3016:7,field3022:0,field3028:0,field301e:-2,field301a:-3,flag3015:0,field33a4:100,field33ec:7,field33f0:0});
 actor.stackReset={normalActions:[],specialActions:[{field8:-3}],neutralGraph:{normalWords:Array(49).fill(0),normalToSpecialWords:[],specialWords:[]}};
 const api=createNativePrimaryActionCommands(actor,{pushStackList:a=>{assert.equal(a,actor);events.push('push');}});
 let reads=0;assert.equal(api.execute(0x4000002e,()=>{reads++;return 100000;},{}),true);
 assert.deepEqual(events,['push']);assert.equal(reads,1);assert.equal(s.field3028,-3);
});
