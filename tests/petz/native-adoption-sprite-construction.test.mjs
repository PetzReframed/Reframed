import {initializeNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { constructNativeAdoptionSprite, constructNativeAdoptionReference, assignNativeAdoptionReference,
  constructNativeAdoptionEnvironmentSprite, isNativeAdoptionSpriteTable,
  NATIVE_ADOPTION_SPRITE_TABLES as T } from '../../web/petz/native-adoption-sprite-construction.js';

function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...memory.hostServices, nextUnixTime: () => 123, nextRandom: () => 0,
    getNativeNullSprite: () => null };
  const allocation = world.allocateNativePetConstruction(0x3d2c);
  return { memory, world, allocation };
}

test('Sprite_Adpt runs actual base construction and overlays displaced head with real fields', () => {
  const { memory, world, allocation } = fixture();
  const actor = constructNativeAdoptionSprite(memory, allocation, world), s = actor.execution;
  assert.equal(s.field0, T.root); assert.equal(s.field3430.field0, T.update);
  assert.equal(s.field364c.field0, T.member); assert.equal(s.field3d20.field0, T.head);
  assert.equal(s.field3d20.field4, s.field3d20); assert.equal(s.field3d20.field8, s.field3d20);
  assert.equal(s.field130, T.vb); assert.equal(s.field3434, T.updateVb);
  assert.equal(s.field3c60, 0);
  assert.ok(allocation.subarray(0x3c60, 0x3ce4).every(x => x === 0));
  for (const ref of [s.field3ce4, s.field3cf4]) {
    assert.equal(ref.field0.address, 0x5b6400);
    assert.equal(ref.field4, ref); assert.equal(ref.field8, ref); assert.equal(ref.fieldc, null);
  }
  assert.equal(s.field3d04, -1); assert.equal(s.field3d18, null);
  assert.equal(allocation[0x3666], 1); assert.equal(allocation[0x3665], 0);
  assert.equal(s.field3ba8, 8); assert.equal(s.field3c1c, 5);
  s.field3ca0 = 23;
  assert.equal(new DataView(allocation.buffer).getInt32(0x3ca0, true), 23);
});

test('static adoption reference publishes a live alias and splices actual actor head', () => {
  const f = fixture(), actor = constructNativeAdoptionSprite(f.memory, f.allocation, f.world);
  const raw = f.memory.registerStaticStorage(new Uint8Array(16).fill(0xa5));
  const ref = constructNativeAdoptionReference(f.memory, raw, f.world);
  assert.equal(f.world.global66aacc, null);
  assert.equal(assignNativeAdoptionReference(ref, actor, f.world), actor);
  assert.equal(f.world.global66aacc, actor);
  assert.equal(actor.execution.field3d20.field4, ref);
  assert.equal(f.memory.readPointer(raw, 12), actor);
  f.world.global66aacc = null;
  assert.equal(ref.field4, ref); assert.equal(ref.field8, ref);
  assert.equal(actor.execution.field3d20.field4, actor.execution.field3d20);
});

test('construction host errors retain reached native prefix without publishing a sprite', () => {
  const f = fixture(), error = new Error('platform allocation');
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => constructNativeAdoptionSprite(f.memory, f.allocation, f.world), error);
  assert.equal(f.memory.readPointer(f.allocation, 0x130), T.vb);
  assert.equal(f.world.global66aacc, undefined);
});

test('ENV derived tables retain canonical verified module ownership and reject lookalike addresses', () => {
  const f = fixture(), module = Object.freeze({ container: 'Area/Adoption Center.env',
    sha256: '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6' });
  const actor = constructNativeAdoptionEnvironmentSprite(f.memory, f.allocation, f.world, module);
  assert.equal(actor.execution.field0.rva, 0x5e34);
  assert.equal(actor.execution.field0.address, undefined);
  assert.equal(actor.execution.field0.module, module);
  assert.equal(actor.execution.field3430.field0, T.update);
  assert.equal(isNativeAdoptionSpriteTable(actor.execution.field0), true);
  assert.equal(isNativeAdoptionSpriteTable({ address: 0x10005e34, module }), false);
  const other = f.world.allocateNativePetConstruction(0x3d2c);
  assert.equal(constructNativeAdoptionEnvironmentSprite(f.memory, other, f.world, module).execution.field0, actor.execution.field0);
  const foreign = Object.freeze({ ...module });
  const third = f.world.allocateNativePetConstruction(0x3d2c);
  const foreignActor = constructNativeAdoptionEnvironmentSprite(f.memory, third, f.world, foreign);
  assert.notEqual(foreignActor.execution.field0, actor.execution.field0);
  assert.notEqual(f.memory.token(foreignActor.execution.field0), f.memory.token(actor.execution.field0));
  assert.equal(isNativeAdoptionSpriteTable({ rva: 0x5e34, module: foreign }), false);
  assert.throws(() => constructNativeAdoptionEnvironmentSprite(f.memory, other, f.world, { ...module, sha256: 'bad' }), /verified/);
});

test('original CRT registers static reference exit that detaches without deleting target',()=>{const f=fixture(),exits=[];f.world.registerNativeExitHandler=fn=>exits.push(fn);const ref=initializeNativeAdoptionReference(f.memory,f.memory.registerStaticStorage(new Uint8Array(16)),f.world),head={};head.field4=head;head.field8=head;const target={};ref.fieldc=target;createNativeReferenceLink(f.world).link(ref,head);exits[0]();assert.equal(ref.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(ref.fieldc,target);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(ref.field4,ref);});
