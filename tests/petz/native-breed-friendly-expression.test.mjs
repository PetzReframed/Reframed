import {describe, test} from 'node:test';
import assert from 'node:assert/strict';
import {authoredChildBinding, breedFilesAvailable, originalBreedBinding} from './admitted-breed-fixture.mjs';
import {prepareNativePetzInfoStorage, nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativeBreedFriendlyExpression, NATIVE_BREED_FRIENDLY_EVIDENCE} from '../../web/petz/native-breed-friendly-expression.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

const offsets = ['0x6e8','0x630','0x858','0x7a0'];

for (const [source,bind] of [['authored breed children',authoredChildBinding],['original breed files',originalBreedBinding]]) {
  describe(source,{skip:bind===originalBreedBinding&&!breedFilesAvailable},()=>{
    async function setup(name) {
      const heap = createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
      const world = {...heap.hostServices};
      const actor = createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
      const parent = NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===name);
      const {vtable} = await bind(parent,world);
      actor.execution.field0 = vtable;
      for (const key of offsets) actor.fudgers[key].field0 = 0;
      return {heap,world,actor,vtable,api:createNativeBreedFriendlyExpression(world)};
    }

    test('all 32 breeds retain their four expression targets and Alley Cat tail action',async()=>{
      assert.equal(NATIVE_BREED_FRIENDLY_EVIDENCE.length,32);
      for (const row of NATIVE_BREED_FRIENDLY_EVIDENCE) {
        const f = await setup(row.name);
        const samples = [0,4,8,12];
        let tail = 0, draws = 0;
        f.world.nextRandom = ()=>{ draws++; return samples.shift(); };
        f.world.invokeNativeBreedFriendlyVirtual = (actor,table,slot,...args)=>{
          tail++;
          assert.equal(slot,0x730);
          assert.deepEqual(args,[actor,2,0]);
        };
        f.api.invoke(f.actor,f.vtable,0x3b8);
        assert.deepEqual(offsets.map(key=>f.actor.fudgers[key].field10),row.aims??[20,21,7,8],row.name);
        assert.deepEqual(offsets.map(key=>f.actor.fudgers[key].field8),[2,2,2,2]);
        assert.equal(draws,row.aims?0:4);
        assert.equal(tail,row.name==='Alley Cat.cat'?1:0);
      }
    });

    test('random import remains captured and each aim publishes before next draw',async()=>{
      const f = await setup('Calico.cat');
      let count = 0;
      f.world.nextRandom = ()=>{
        if (count) assert.equal(f.actor.fudgers[offsets[count-1]].field8,2);
        f.world.nextRandom = ()=>{throw Error('reloaded');};
        count++;
        return 4;
      };
      f.api.invoke(f.actor,f.vtable,0x3b8);
      assert.equal(count,4);
      assert.deepEqual(offsets.map(key=>f.actor.fudgers[key].field10),[21,21,6,6]);
    });

    test('captured module table selects values even when live root differs; forged root rejects',async()=>{
      const f = await setup('Pig.dog');
      f.actor.execution.field0 = {address:0x5b88c0};
      f.api.invoke(f.actor,f.vtable,0x3b8);
      assert.deepEqual(offsets.map(key=>f.actor.fudgers[key].field10),[42,42,0,0]);
      assert.throws(()=>f.api.invoke(f.actor,{...f.vtable},0x3b8),/invokeUnknown/);
    });

    test('Alley tail composes actual target Pet trait setter without a callback',async()=>{
      const f = await setup('Alley Cat.cat');
      const info = prepareNativePetzInfoStorage(f.heap,f.world.allocateNativePetConstruction(0x5bc88));
      f.actor.execution.field4b64 = info;
      info.field9b0.field0 = f.world.allocateNativePetConstruction(9*44);
      const trait = nativePetzInfoTraits(info.field9b0.field0)[2];
      trait.field0 = {address:0x5a95bc};
      trait.field4 = 77;
      trait.field8 = 0;
      f.api.invoke(f.actor,f.vtable,0x3b8);
      assert.equal(trait.field4,0);
    });
  });
}
