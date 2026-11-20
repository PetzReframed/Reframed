import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativeShiftSpriteUpdate } from '../../web/petz/native-shift-sprite-update.js';
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const make = () => createNativeActorStorage(heap, heap.hostServices.allocateNativePetConstruction(0x4be4), 'pet');
  const actor = make(), child = make(), other = make(), world = {};
  for (const a of [actor, child, other]) a.execution.field0 = {};
  actor.execution.field330c = null; actor.execution.field32fc = null;
  return { heap, actor, child, other, world, ops: createNativeShiftSpriteUpdate(world) };
}
test('both native null pointer paths finish without any virtual service', () => {
  const f = fixture(); f.ops.updateShiftSprite(f.actor);
});
test('carried child uses captured table and returned point pointer after owner callback mutation', () => {
  const f = fixture(), childTable = f.child.execution.field0;
  f.actor.execution.field330c = f.child; f.actor.execution.field3310 = 0;
  const calls = [];
  f.world.invokeNativeShiftSpriteUpdateVirtual = (actor, table, slot, ...args) => {
    calls.push(slot);
    if (slot === 0x3c) {
      f.child.execution.field0 = {}; f.actor.execution.field330c = f.other;
      Object.assign(args[0], { field0: 1, field4: 2 }); return { field0: 30, field4: 40 };
    }
    assert.equal(actor, f.child); assert.equal(table, childTable); assert.deepEqual(args, [30, 40]);
  };
  f.ops.updateShiftSprite(f.actor); assert.deepEqual(calls, [0x3c, 0x10c]);
});
test('held depth captures owner table before child call, then uses live owner and new held region', () => {
  const f = fixture(), oldTable = f.actor.execution.field0, later = {}, calls = [];
  f.actor.execution.field32fc = f.child;
  f.world.invokeNativeShiftSpriteUpdateVirtual = (actor, table, slot, ...args) => {
    calls.push(slot);
    if (slot === 0x28) { f.actor.execution.field0 = later; return 123; }
    if (slot === 0x48) { assert.equal(table, oldTable); assert.deepEqual(args, [123]); f.actor.execution.field32fc = f.other; return; }
    assert.equal(table, later); assert.equal(slot, 0x44); assert.equal(args[1], 0);
    assert.equal(f.heap.bytes(args[0]).byteOffset, f.heap.bytes(f.other).byteOffset + 0x160);
    args[0].field4 = 9;
    assert.equal(new DataView(f.heap.bytes(f.other).buffer).getInt32(0x164, true), 9);
  };
  f.ops.updateShiftSprite(f.actor); assert.deepEqual(calls, [0x28, 0x48, 0x44]);
});


import {runMouseShiftFixture} from './native-mouse-shift-fixture.js';
test('constructed Mouse +108 carries another Mouse through native hold geometry and merges held dirty region',()=>{
 const result=runMouseShiftFixture();
 assert.deepEqual(result.rect,[118,80,158,140]);assert.equal(result.dirty,1);
 assert.deepEqual(result.regions,[[118,80,158,140],[300,400,330,450]]);
 assert.deepEqual(result.stack,{frames:0,bytes:0});assert.match(result.unknownError,/invokeNativeShiftSpriteUpdateVirtual/);
});
test('a pet holding the Enchanted or Haunted Box reads its imported GetDrawRect 420c10 (+28)',async()=>{
  const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
  for(const container of['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']){
    const f=fixture(),{sha256}=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.find(r=>r.container===container);f.child.execution.field0=nativeEnchantedBoxTables(Object.freeze({container,sha256})).root;f.actor.execution.field0={address:0x5b88c0};f.actor.execution.field32fc=f.child;
    let reached=null;try{f.ops.updateShiftSprite(f.actor);}catch(e){reached=e;}
    assert.doesNotMatch(String(reached?.message??''),/invokeNativeShiftSpriteUpdateVirtual/,container);
  }
});
