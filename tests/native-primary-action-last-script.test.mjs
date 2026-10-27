import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePrimaryActionCommands} from '../web/native-primary-action-commands.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {nativeBallzDwords} from '../web/native-ballz-storage.js';
// SetLastScriptIndex47e6a0 on a shared-heap actor writes the native +33fc DWORD
// vector only below +339c; no projected stackReset.lastScriptIndices is required.
test('shared-heap SetLastScriptIndex writes +33fc below +339c and ignores higher actions',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field339c=3;s.field33fc=heap.hostServices.allocateNativePetConstruction(12);const last=nativeBallzDwords(s.field33fc);last.fill?.(-1);for(let i=0;i<3;i++)last[i]=-1;
 assert.equal(actor.stackReset.lastScriptIndices,undefined);
 const api=createNativePrimaryActionCommands(actor,{});api.setLastScriptIndex(1,42);api.setLastScriptIndex(3,77);
 assert.deepEqual([...nativeBallzDwords(s.field33fc)],[-1,42,-1]);
});
