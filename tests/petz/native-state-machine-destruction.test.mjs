import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativeGlobalPetStateMachine,NATIVE_STATE_MACHINE_VTABLE} from '../../web/petz/native-pet-state.js';
import {createNativeStateMachineDestruction} from '../../web/petz/native-state-machine-destruction.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {createNativePetStateNames} from '../../web/petz/native-pet-state-names.js';
import {loadNativeStateNameResources} from '../../web/petz/native-state-name-resources.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,getShlGlobals:()=>null};
 const machine=constructNativeGlobalPetStateMachine(world.allocateNativePetConstruction(0x54));
 const raw=createNativeRawMemory(world),api=createNativeStateMachineDestruction(world);
 function memory(){const m=raw.construct(world.allocateNativePetConstruction(32),null);raw.allocate(m,12,1);raw.lock(m,0,0);return m;}
 return{heap,world,machine,raw,api,memory};
}
test('shared heap deletion releases both locked allocations and preserves unowned bytes and pointer slots',()=>{
 const f=fixture(),first=f.memory(),second=f.memory(),m=f.machine;
 m.field38=first.pointerToken;m.field3c=second.pointerToken;m.field8=123;m.field34=456;
 const tokens=[m.field38,m.field3c];assert.equal(f.heap.diagnostics().globalLocks,2);
 f.api.destroy(m);
 assert.equal(m.field0,NATIVE_STATE_MACHINE_VTABLE);assert.deepEqual([m.field38,m.field3c],tokens);
 assert.deepEqual([m.field8,m.field34],[123,456]);
 assert.deepEqual(f.heap.diagnostics(),{heapAllocations:1,globalAllocations:0,globalLocks:0,allocatedBytes:0x54});
 for(const value of [first,second])assert.throws(()=>f.heap.bytes(value),/freed/);
});
test('global deletion unlinks its owner before memory deletion and frees the outer receiver only for bit one',()=>{
 for(const flags of [0,1,2,3]){
  const f=fixture(),link=f.machine.field44,head={field0:0};head.field4=head;head.field8=head;
  createNativeReferenceLink(f.world).link(link,head);link.fieldc={owner:true};
  const first=f.memory();f.machine.field38=first.pointerToken;
  const free=f.world.globalFree;f.world.globalFree=function(handle){assert.equal(head.field4,head);assert.equal(link.field4,link);return free.call(this,handle);};
  assert.equal(f.api.deleteGlobal(f.machine,flags),f.machine);
  assert.equal(f.heap.diagnostics().heapAllocations,flags&1?0:1);
  if(!(flags&1)){assert.equal(link.fieldc.owner,true);assert.equal(f.machine.field0,NATIVE_STATE_MACHINE_VTABLE);}
 }
});
test('second child is reloaded after first destructor and foreign tables require explicit dispatch',()=>{
 const f=fixture(),first=f.memory(),second=f.memory(),replacement=f.memory();
 first.field0=0x1234;f.machine.field38=first.pointerToken;f.machine.field3c=second.pointerToken;
 assert.throws(()=>f.api.destroy(f.machine),/invokeUnknownNativeStateMachineDestructor/);
 f.world.invokeUnknownNativeStateMachineDestructor=(memory,table,slot,flags)=>{
  assert.equal(memory,first);assert.deepEqual([table,slot,flags],[0x1234,0,1]);
  f.machine.field3c=replacement.pointerToken;
 };
 f.api.destroy(f.machine);
 assert.throws(()=>f.heap.bytes(replacement),/freed/);assert.equal(f.heap.bytes(second).length,32);
});
test('child failure does not clean later owners or free the receiver, including native errors',()=>{
 for(const nativeCode of [undefined,12]){
  const f=fixture(),first=f.memory(),second=f.memory();first.field0=0x1234;
  f.machine.field38=first.pointerToken;f.machine.field3c=second.pointerToken;
  const error=Object.assign(Error('child failed'),{nativeCode});
  f.world.invokeUnknownNativeStateMachineDestructor=()=>{throw error;};
  assert.throws(()=>f.api.deleteMachine(f.machine,1),e=>e===error);
  assert.equal(f.heap.diagnostics().heapAllocations,3);assert.equal(f.heap.diagnostics().globalLocks,2);
 }
});
test('original STBL owners load and fully release through the same runtime heap',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const source=readFileSync(join(process.env.PETZ_GAME_DIR,'Petz 5.exe'));
 const sourceSha256='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';
 assert.equal(createHash('sha256').update(source).digest('hex'),sourceSha256);
 const packet={format:'petz-native-state-names-v1',source:'Petz 5.exe',sourceSha256,resources:[
  {kind:'STBL',name:'1000',language:'1033',offset:2487392,size:2249,sha256:'e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511'},
  {kind:'STBL',name:'3000',language:'1033',offset:2490096,size:1125,sha256:'482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91'},
 ].map(row=>({...row,encoded:source.subarray(row.offset,row.offset+row.size).toString('base64')}))};
 const provider=await loadNativeStateNameResources({fetchImpl:async()=>({ok:true,json:async()=>packet})});
 for(const [id,count] of [[1000,86],[3000,2]]){
  const f=fixture();Object.assign(f.world,provider.hostServices,{getShlGlobals:()=>({field518:provider.module}),updateInitGasGuage(){}});
  createNativePetStateNames({},f.world).load(f.machine,id,count);
  assert.equal(f.heap.diagnostics().globalAllocations,2);assert.equal(provider.diagnostics().outstandingLoads,0);
  f.api.deleteGlobal(f.machine,1);
  assert.deepEqual(f.heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});
 }
});
