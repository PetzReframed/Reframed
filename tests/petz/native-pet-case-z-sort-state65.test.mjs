import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetCaseZSort } from '../../web/petz/native-pet-case-z-sort.js';
import { NATIVE_AREA_TABLES } from '../../web/petz/native-area-construction.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { NATIVE_CASE_TABLES } from '../../web/petz/native-case-construction.js';

// RF-7FDA7E3F: PetSprite::HandleCaseZSort 51d9d0 asks the pet's own +21c
// (AlpoSprite::GetGrabbing 420960) only in state 65, the tumble a disciplined
// cat can enter. Production has no invokeNativePetCaseVirtual, so every Pet
// slot the routine reaches must be routed by the module itself.
const PET_TABLES = [0x5b7e28, 0x5b88c0, 0x5b92d8];
function scene(table, holder) {
  const area = { field0: NATIVE_AREA_TABLES.root }, cursor = { execution: { field0: {} } };
  const head = {}; head.field4 = head; head.field8 = head;
  // The closed Case at the bottom left of the room, well away from the pet.
  const shelf = { field130: { field4: 0 }, execution: { field0: NATIVE_CASE_TABLES.root, field3b64: area, field3c38: null,
    field140: 500, field144: 300, field148: 600, field14c: 400 } };
  const actor = { execution: { field0: { address: table }, field4924: 9, field492c: 0, flag4920: 1, flag3e0c: 0, field3d04: 65,
    field3b64: area, field3c38: holder === 'cursor' ? cursor : null, field3080: {}, field32dc: 0,
    field140: 10, field144: 20, field148: 30, field14c: 60,
    field3de8: 0, field3dec: 0, field3df8: 0, field3dfc: 0, field3e00: 8 } };
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  heap.bindView(actor, heap.hostServices.allocateNativePetConstruction(8));
  const world = { global66ab54: shelf, global66a820: area, global66a338: cursor,
    resolveReferenceLinkHead: () => head, getScriptCallbackGlobals: () => ({ flag2b: 0 }),
    getNativePetCaseZSortStackBytes: n => new Uint8Array(n).fill(0xa5),
    getAdjValue: () => 0, getGazeBallOffset: (owner, resource, base, rect, ball) => ({ x: ball, y: ball + 100 }) };
  return { actor, s: actor.execution, world, head, heap, ops: createNativePetCaseZSort(world) };
}

test('a held state-65 pet skips the Case sort through its own GetGrabbing', () => {
  for (const table of PET_TABLES) {
    const f = scene(table, 'cursor');
    f.ops.handleCaseZSort(f.actor);
    // The routine leaves for its tail (51e199): the movement fields are untouched.
    assert.deepEqual([f.s.field4924, f.s.field492c, f.s.field3e00], [0, 0, 8]);
    assert.deepEqual([f.s.field3de8, f.s.field3dec, f.s.field3df0, f.s.field3df4], [23, 123, 20, 40]);
    assert.equal(f.head.field4, f.head); assert.equal(f.head.field8, f.head);
    assert.equal(f.heap.stackDiagnostics().frames, 0);
  }
});

test('a free state-65 pet carries on into the Case sort', () => {
  for (const table of PET_TABLES) {
    const f = scene(table, null);
    f.ops.handleCaseZSort(f.actor);
    // Away from the Case with no side recorded: the movement reset runs.
    assert.deepEqual([f.s.field4924, f.s.field492c, f.s.field3df8, f.s.field3dfc, f.s.field3e00], [0, 0, 0, 0, 0]);
    assert.deepEqual([f.s.field3de8, f.s.field3dec, f.s.field3df0, f.s.field3df4], [23, 123, 20, 40]);
    assert.equal(f.head.field4, f.head); assert.equal(f.head.field8, f.head);
  }
});

test('Pet +21c returns the live holder and keeps an explicit dispatch override', () => {
  for (const table of PET_TABLES) {
    const f = scene(table, 'cursor'), own = f.s.field0;
    assert.equal(f.ops.invoke(f.actor, own, 0x21c), f.world.global66a338);
    f.s.field3c38 = null; assert.equal(f.ops.invoke(f.actor, own, 0x21c), null);
    f.world.invokeNativePetCaseVirtual = (owner, dispatched, slot) => [owner, dispatched, slot];
    assert.deepEqual(f.ops.invoke(f.actor, own, 0x21c), [f.actor, own, 0x21c]);
  }
});
