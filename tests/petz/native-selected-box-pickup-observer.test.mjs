import test from 'node:test';
import assert from 'node:assert/strict';
import {observePickup} from './native-selected-box-pickup-fixture.mjs';
import {createNativeRuntimeMemory,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeEnchantedBoxConstruction,isNativeEnchantedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
for(const branch of [18,24])for(const name of ['Enchanted Box','Haunted Box'])test(`${branch} observer reads actual small ${name} without pet-only fields`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n),getShlGlobals:()=>({field368:3})};
 const box=createNativeEnchantedBoxConstruction(world).construct(world.allocateNativePetConstruction(name==='Haunted Box'?0x3cec:0x3cfc),inventory.find(x=>x.container===`Toyz/${name}.toy`));
 const caller=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');caller.execution.field3d04=branch;
 let calls=0;const trace={};const run=(actor,table,slot,...args)=>observePickup(world,()=>{calls++;return 17;},actor,table,slot,args,branch,trace);
 assert.equal(run(box,box.execution.field0,0x274,caller),17);assert.equal(calls,1);assert.equal(trace.__pigoPickupTraceError,undefined);
 assert.equal(trace.__pigoPickupTrace[0].completed,true);assert.equal(trace.__pigoPickupTrace[0].branch,branch);assert.equal(trace.__pigoPickupTrace[0].callerState,branch);assert.equal(trace.__pigoPickupTrace[0].box,true);
});
