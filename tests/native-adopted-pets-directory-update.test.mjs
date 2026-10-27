import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeAdoptedPetsDirectoryUpdate} from '../web/native-adopted-pets-directory-update.js';
import {createNativeDirectoryChangeMessages} from '../web/native-directory-change-messages.js';
test('a change the game announced itself (watcher+15) takes the 41c510 short path and retires both scratch vectors',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),baseline=heap.diagnostics().heapAllocations,owner={flag15:1,field10:7};
 const world={...heap.hostServices,rescanNativeAdoptedPets41c5c4:()=>assert.fail('full rescan')};
 assert.equal(createNativeAdoptedPetsDirectoryUpdate(world).update(owner,'\\Adopted Petz'),0);
 assert.equal(owner.flag15,0);assert.equal(heap.diagnostics().heapAllocations,baseline);
});
test('a foreign Adopted Petz change still requires the unrecovered rescan, routed from the watcher message',()=>{
 const owner={flag15:0,field10:7},calls=[],world={global6597e4:owner,global6597e8:null,global6597ec:null,global6597f0:null,global6597f4:null,global6597f8:null,setEvent:()=>1,rescanNativeAdoptedPets41c5c4:(o,path)=>{calls.push([o,String.fromCharCode(...path.subarray(0,path.indexOf(0)))]);return 0;}};
 createNativeDirectoryChangeMessages(world).dispatch(7);
 assert.deepEqual(calls,[[owner,'\\Adopted Petz']]);
});
