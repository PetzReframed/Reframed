import {describe, test} from 'node:test';
import assert from 'node:assert/strict';
import {authoredChildBinding, breedFilesAvailable, originalBreedBinding} from './admitted-breed-fixture.mjs';
import {createNativeBreedVocalActions} from '../../web/petz/native-breed-vocal-actions.js';
import {createNativePetActionMapping} from '../../web/petz/native-pet-action-mapping.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

for (const [source,bind] of [['authored breed children',authoredChildBinding],['original breed files',originalBreedBinding]]) {
 describe(source,{skip:bind===originalBreedBinding&&!breedFilesAvailable},()=>{
  async function setup(name){
   const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
   const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
   const parent=NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===name);
   const binding=await bind(parent,world);actor.execution.field0=binding.vtable;
   return{actor,world,table:binding.vtable,api:createNativeBreedVocalActions(world),mapping:createNativePetActionMapping(world)};
  }

  test('all 32 breed families map every vocal index through the inherited dispatcher',async()=>{
   assert.equal(NATIVE_BREED_STARTUP_EVIDENCE.length,32);
   for(const row of NATIVE_BREED_STARTUP_EVIDENCE){
    const f=await setup(row.name);
    f.actor.execution.field3ac8=99; // Breed mapping precedes species classification.
    f.world.nextRandom=()=>{throw Error('vocal mapping must not draw RNG');};
    for(let index=620;index<728;index++){
     const value=f.api.invoke(f.actor,f.table,0x8d4,index);
     assert.equal(f.mapping.invoke(f.actor,f.table,0x8bc,index),value,`${row.name}:${index}`);
     assert.ok(Number.isInteger(value));
    }
    assert.equal(f.world.global66b770,1);
   }
  });

  test('captured module identity chooses distinct breed maps; forged tables and base purecalls stay explicit',async()=>{
   const a=await setup('Alley Cat.cat'),b=await setup('Bunny.cat');
   a.actor.execution.field0=b.table;
   assert.equal(a.api.invoke(a.actor,a.table,0x8d4,727),1683);
   assert.equal(a.api.invoke(a.actor,b.table,0x8d4,727),1686);
   assert.throws(()=>a.api.invoke(a.actor,{...a.table},0x8d4,620),/invokeUnknownNativeBreedVocalAction/);
   for(const address of[0x5b7e28,0x5b88c0,0x5b92d8])
    assert.throws(()=>a.mapping.invoke(a.actor,{address},0x8d4,620),/invokeUnknownNativePetActionMappingVirtual/);
  });

  test('Sheepdog publishes its first-use byte before out-of-range lookup and preserves nonzero values',async()=>{
   const f=await setup('Sheepdog.dog');let reads=0;
   f.world.readNativeBreedVocalActionOutsideTable=(actor,table,rva,index)=>{
    reads++;assert.equal(actor,f.actor);assert.equal(table,f.table);assert.equal(rva,0x3108);assert.equal(index,728);
    assert.equal(actor.execution.flag4bd8,1);return 77;
   };
   assert.equal(f.actor.execution.flag4bd8,0);
   assert.equal(f.api.invoke(f.actor,f.table,0x8d4,728),77);assert.equal(reads,1);
   f.actor.execution.flag4bd8=255;
   assert.equal(f.api.invoke(f.actor,f.table,0x8d4,620),432);assert.equal(f.actor.execution.flag4bd8,255);
  });

  test('layered mapping uses concrete breed action and suppresses absent entries without initializing species tables',async()=>{
   const f=await setup('Sheepdog.dog'),calls=[];
   f.world.invokeNativePetActionMappingVirtual=(actor,table,slot,...args)=>{
    if(slot===0xb8){calls.push(args);return 19;}
    return f.mapping.invoke(actor,table,slot,...args);
   };
   assert.equal(f.mapping.invoke(f.actor,f.table,0x8c8,620,2,3),19);
   assert.deepEqual(calls,[[432,-1,2,3,-1]]);
   assert.equal(f.mapping.invoke(f.actor,f.table,0x8c8,719,2,3),undefined);
   assert.equal(calls.length,1);assert.equal(f.world.global66b770,undefined);
  });
 });
}
