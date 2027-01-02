import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeReferenceLink, constructNativeSpriteReference } from '../../web/petz/native-reference-link.js';
import { createNativeGoalManagerRequest } from '../../web/petz/native-goal-manager-request.js';
import {
  createNativeGoalManagerCandidates,
  nativeGoalRequestRow,
  NATIVE_GOAL_REQUEST_ROW_TABLE,
} from '../../web/petz/native-goal-manager-candidates.js';
import { createNativeGoalCandidateFilters } from '../../web/petz/native-goal-candidate-filters.js';
import { createNativeGoalChaseFilter } from '../../web/petz/native-goal-chase-filter.js';
import { createNativeGoalGiftFilter } from '../../web/petz/native-goal-gift-filter.js';
import { createNativePetUpdateEnvironment } from '../../web/petz/native-pet-update-environment.js';
import {
  runNativeTask,
  isNativeTaskContinuation,
  claimNativeTaskContinuation,
} from '../../web/petz/native-runtime-continuation.js';
import {
  prepareNativeBallzStorage,
  nativeBallzFrameStorage,
  nativeBallzCartesianStorage,
  nativeBallzRetainedStorage,
} from '../../web/petz/native-ballz-storage.js';
import { createNativeBallFrameConstruction } from '../../web/petz/native-ball-frame-construction.js';
import { createNativeLnzStorage } from '../../web/petz/native-lnz-storage.js';
import { createNativeRawFrameStorage } from '../../web/petz/native-raw-frame-storage.js';
import { createNativeCartesianPoseState } from '../../web/petz/native-cartesian-pose-cache.js';
import { nativeCartesianRecordData } from '../../web/petz/native-cartesian-buffers.js';
import { createNativeHeapFrameGeometry } from '../../web/petz/native-heap-frame-geometry.js';
import { createNativeInitialFrameSizing } from '../../web/petz/native-initial-frame-sizing.js';

function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const randomInt = (next, low, high) => low + Math.floor(next() * (high - low + 1));

function makeLinkableTarget(heap, vtableAddress = 0x5b88c0) {
  const actor = createNativeActorStorage(heap, heap.hostServices.allocateNativePetConstruction(0x4be4), 'pet');
  actor.execution.field0 = { address: vtableAddress };
  actor.execution.field4900 = -1;
  actor.execution.field3d44 = { owner: actor };
  actor.field130 = { field4: 0 };
  const head = { field0: { address: 0x5a76ac } };
  head.field4 = head;
  head.field8 = head;
  actor.head = head;
  return actor;
}

function ringCount(head) {
  let count = 0;
  for (let node = head.field4; node !== head; node = node.field4) {
    assert.equal(node.field4.field8, node);
    assert.ok(++count < 64);
  }
  return count;
}

function referenceRequestRow(heap, storage, index = 0) {
  const owner = heap.owner(storage);
  const views = createNativeHeapRecordViews(heap, owner);
  const at = heap.bytes(storage).byteOffset - owner.byteOffset + Math.imul(index, 0x3c);
  views.pointers.add(at);
  const row = views.record(at, 0x3c);
  for (const [prop, rel] of [['field8', 8], ['field18', 0x18]]) {
    const offset = at + rel;
    for (let n = 0; n < 16; n += 4) views.pointers.add(offset + n);
    const projected = views.record(offset, 16);
    const canonical = heap.resolvePointer(heap.token(projected));
    if (canonical !== projected) {
      for (const field of ['field0', 'field4', 'field8', 'fieldc']) {
        Object.defineProperty(canonical, field, {
          configurable: true,
          get: () => projected[field],
          set: value => { projected[field] = value; },
        });
      }
    }
    views.embed(row, prop, canonical);
  }
  return row;
}

test('world-scoped goal, update-environment and heap-geometry factories reuse cached instances per world and isolate distinct worlds', () => {
  const worldA = {};
  const worldB = {};
  for (const factory of [
    createNativeGoalManagerRequest,
    createNativeGoalManagerCandidates,
    createNativeGoalCandidateFilters,
    createNativeGoalChaseFilter,
    createNativeGoalGiftFilter,
    createNativePetUpdateEnvironment,
    createNativeHeapFrameGeometry,
  ]) {
    const first = factory(worldA);
    assert.equal(factory(worldA), first);
    assert.notEqual(factory(worldB), first);
  }
});

test('nativeGoalRequestRow caches canonical row projections with exact pointer token numbering and falls back on mutated rows or wrapped heap methods', () => {
  function runVectorSequence(useCached) {
    const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
    const world = {
      ...heap.hostServices,
      resolveReferenceLinkHead: target => target.head,
    };
    const links = createNativeReferenceLink(world);
    const candidates = createNativeGoalManagerCandidates(world);
    const targetA = makeLinkableTarget(heap, 0x5b88c0);
    const targetB = makeLinkableTarget(heap, 0x5b92d8);
    const raw = heap.hostServices.allocateNativePetConstruction(3 * 0x3c);
    const rowAt = (storage, i) => (useCached ? nativeGoalRequestRow(storage, i) : referenceRequestRow(heap, storage, i));

    raw.fill(0);
    for (let i = 0; i < 3; i++) {
      const r = rowAt(raw, i);
      constructNativeSpriteReference(r.field8);
      constructNativeSpriteReference(r.field18);
      r.field0 = { address: 0x5b87c8 };
      r.field4 = 10 + i;
      links.assign(r.field8, i % 2 === 0 ? targetA : targetB);
      links.assign(r.field18, i === 1 ? targetA : null);
      r.field28 = 100 + i;
      r.field2c = 200 + i;
      r.field30 = 300 + i;
      r.field0 = NATIVE_GOAL_REQUEST_ROW_TABLE;
      r.field38 = 50 + i;
      r.field34 = 7 * (i + 1);
    }
    candidates.copyRow(rowAt(raw, 2), rowAt(raw, 0));
    assert.equal(ringCount(targetA.head), 3);
    assert.equal(ringCount(targetB.head), 1);
    for (let i = 0; i < 3; i++) {
      const r = rowAt(raw, i);
      candidates.destroyRow(r, r.field0, 0);
    }
    assert.equal(ringCount(targetA.head), 0);
    assert.equal(ringCount(targetB.head), 0);
    const nextToken = heap.token({});
    return { heap, world, raw, bytes: [...raw], nextToken };
  }

  const cachedRun = runVectorSequence(true);
  const referenceRun = runVectorSequence(false);
  assert.equal(cachedRun.nextToken, referenceRun.nextToken);
  assert.deepEqual(cachedRun.bytes, referenceRun.bytes);

  const r0 = nativeGoalRequestRow(cachedRun.raw, 0);
  const r0Again = nativeGoalRequestRow(cachedRun.raw, 0);
  assert.equal(r0, r0Again);
  assert.equal(r0.field8, r0Again.field8);
  assert.equal(r0.field18, r0Again.field18);

  // Interior slice storage resolves the exact same row offset within the base owner.
  const slice = cachedRun.heap.bytes(cachedRun.raw, 0x3c, 0x3c);
  assert.equal(nativeGoalRequestRow(slice, 0), nativeGoalRequestRow(cachedRun.raw, 1));

  // Mutating an own property on the cached row invalidates reuse and falls back to a fresh projection.
  r0.field4 = 42;
  Object.defineProperty(r0, 'field4', { configurable: true, value: 999 });
  const freshRow = nativeGoalRequestRow(cachedRun.raw, 0);
  assert.notEqual(freshRow, r0);
  assert.equal(freshRow.field4, 42);
  assert.equal(freshRow.field8, r0.field8);

  // Wrapped heap pointer readers bypass the base cache and observe custom readPointer hooks.
  const wrappedRaw = cachedRun.heap.hostServices.allocateNativePetConstruction(0x3c);
  createNativeGoalManagerCandidates(cachedRun.world).constructRows(wrappedRaw, 0, 1);
  let pointerReads = 0;
  const originalReadPointer = cachedRun.heap.readPointer;
  cachedRun.heap.readPointer = function (...args) {
    pointerReads++;
    return originalReadPointer.apply(this, args);
  };
  try {
    const wrappedRow = nativeGoalRequestRow(wrappedRaw, 0);
    assert.equal(wrappedRow.field0, NATIVE_GOAL_REQUEST_ROW_TABLE);
    assert.ok(pointerReads > 0);
  } finally {
    cachedRun.heap.readPointer = originalReadPointer;
  }

  cachedRun.heap.hostServices.freeNativePetConstruction(wrappedRaw);
  assert.throws(() => nativeGoalRequestRow(wrappedRaw, 0), /freed/);
});

test('GoalManager request burst supports re-entrant nested pet requests, live hook overrides, zero stack leaks and exact RNG sequence', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const alloc = heap.hostServices.allocateNativePetConstruction;
  const dogOwner = makeLinkableTarget(heap, 0x5b92d8);
  const catPeer = makeLinkableTarget(heap, 0x5b88c0);
  const giftSprite = makeLinkableTarget(heap, 0x5b0e28);

  function makeManager(owner) {
    const views = createNativeHeapRecordViews(heap, alloc(0x24));
    for (const offset of [0, 4, 0x10, 0x14]) views.pointers.add(offset);
    const manager = views.record(0, 0x24);
    manager.field0 = { address: 0x5bf1ec };
    manager.field4 = alloc(1);
    manager.field8 = 0;
    manager.fieldc = 0;
    manager.field10 = owner;
    manager.field14 = [{ field4: -1 }];
    owner.execution.field3d50 = manager;
    return manager;
  }

  const managerDog = makeManager(dogOwner);
  const managerCat = makeManager(catPeer);
  const descriptors = [
    { field0: { address: 0x5be448 }, field20: 10, field1c: 'zero0', flag19: 1, flag1a: 1, flag1b: 1 },
    { field0: { address: 0x5be420 }, field20: 11, field1c: 'social1', flag19: 1, flag1a: 1, flag1b: 1 },
    { field0: { address: 0x5be330 }, field20: 12, field1c: 'chase2', flag19: 1, flag1a: 1, flag1b: 1 },
    { field0: { address: 0x5be204 }, field20: 13, field1c: 'gift3', flag19: 1, flag1a: 1, flag1b: 1 },
  ];

  const rngLog = [];
  const chosenSnapshots = [];
  let nestedTriggered = false;
  const world = {
    ...heap.hostServices,
    global66acf8: null,
    global66b0c0: descriptors,
    global66b0c4: descriptors.length,
    resolveReferenceLinkHead: target => target.head,
    getShell: () => ({ field30: 1 }),
    nextRandom: () => {
      const sample = 48;
      rngLog.push(sample);
      return sample;
    },
    getNativeGoalManagerRequestStackBytes: n => new Uint8Array(n).fill(0xa5),
    getNativeGoalManagerCandidatesStackBytes: n => new Uint8Array(n).fill(0xa5),
    getNativeGoalCandidateFilterStackBytes: n => new Uint8Array(n).fill(0xa5),
    getNativeGoalChaseFilterStackBytes: n => new Uint8Array(n).fill(0xa5),
    getNativeGoalGiftFilterStackBytes: n => new Uint8Array(n).fill(0xa5),
    checkNativeGoalRequestRelationship5300d0: (_personality, ref) => Number(ref.fieldc !== null),
    evaluateNativeSocialGoalRelationship530b00: () => 9,
    evaluateNativeSocialGoalTrait530a80: (_personality, _value, index) => ({ 2: 30, 7: 50, 3: 15 }[index] ?? 20),
    evaluateNativePersonalityGoalWillingness52fcd0: () => 100,
    invokeNativeGoalCandidateOwnerVirtual(actor, _table, slot, ...args) {
      if (slot === 0x47c || slot === 0x480 || slot === 0x7e0 || slot === 0x7f4 || slot === 0x35c) return 0;
      if (slot === 0x7e8 || slot === 0x26c || slot === 0x7f0 || slot === 0x818 || slot === 0x814) return 1;
      if (slot === 0x920) return actor === dogOwner ? 1 : 0;
      if (slot === 0x2ec) return actor.execution.field3d44;
      if (slot === 0x18c) return args[0] === 1 ? Number(actor === dogOwner) : 0;
      if (slot === 0x7f8) return 80;
      if (slot === 0x760) {
        args[1].field8 = 2;
        args[1].fieldc = 1;
        return 0;
      }
      if (slot === 0x858 || slot === 0x860 || slot === 0x84c) return giftSprite;
      if (slot === 0x810) {
        if (actor === dogOwner && !nestedTriggered) {
          nestedTriggered = true;
          createNativeGoalManagerRequest(world).request(managerCat, 0, 19, null, dogOwner, 0);
        }
        return actor === dogOwner ? 25 : 15;
      }
      throw new Error(`unexpected slot 0x${slot.toString(16)}`);
    },
    chooseNativeGoalManagerRequest(manager, flag) {
      assert.equal(flag, 0);
      const rows = [];
      for (let i = 0; i < manager.field8; i++) {
        const r = nativeGoalRequestRow(manager.field4, i);
        rows.push({
          id: r.field4,
          weight: r.field34,
          priority: r.field38,
          first: r.field8.fieldc,
          second: r.field18.fieldc,
          v28: r.field28,
        });
      }
      chosenSnapshots.push({ owner: manager.field10, rows });
    },
  };

  const requestApi = createNativeGoalManagerRequest(world);
  requestApi.request(managerDog, 0, 35, null, catPeer, 0);

  assert.equal(nestedTriggered, true);
  assert.equal(chosenSnapshots.length, 2);
  assert.equal(chosenSnapshots[0].owner, catPeer);
  assert.equal(chosenSnapshots[1].owner, dogOwner);
  // Only the nested cat chase filter at priority 19 draws once from nextRandom.
  assert.deepEqual(rngLog, [48]);
  assert.deepEqual(
    chosenSnapshots[0].rows.map(r => [r.id, r.weight, r.priority, r.v28]),
    [
      [11, 30, 0, -1],
      [12, 660, 98, 1],
      [13, 480, 75, -1],
    ],
  );
  assert.deepEqual(
    chosenSnapshots[1].rows.map(r => [r.id, r.weight, r.priority, r.v28]),
    [
      [11, 50, 0, -1],
      [12, 660, 98, 0],
      [13, 960, 98, -1],
    ],
  );
  assert.deepEqual(heap.stackDiagnostics(), { frames: 0, bytes: 0 });

  // Adding live world overrides mid-session takes effect on the cached world request service.
  let overrideCalls = 0;
  world.invokeNativeGoalCandidateDescriptorVirtual = (descriptor, _table, slot, _owner, _mode, priority, out) => {
    assert.equal(slot, 0xc);
    overrideCalls++;
    out.value = priority + 5;
    return descriptor.field20 === 10 ? 7 : 0;
  };
  requestApi.request(managerDog, 0, 20, null, null, 0);
  assert.equal(overrideCalls, 4);
  assert.equal(chosenSnapshots.length, 3);
  assert.deepEqual(
    chosenSnapshots[2].rows.map(r => [r.id, r.weight, r.priority]),
    [[10, 14, 25]],
  );

  requestApi.clear(managerDog);
  requestApi.clear(managerCat);
  assert.equal(ringCount(dogOwner.head), 0);
  assert.equal(ringCount(catPeer.head), 0);
  assert.equal(ringCount(giftSprite.head), 0);
  assert.deepEqual(heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});

test('candidate filter dispatch preserves argument arity across 12-argument fast paths and variable-arity calls', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const pet = makeLinkableTarget(heap, 0x5b88c0);
  const descriptor = { field0: { address: 0x5be420 }, field20: 5, flag19: 1, flag1a: 1, flag1b: 1 };
  const seenOwnerCalls = [];
  const seenUnknownCalls = [];
  const world = {
    getNativeGoalCandidateFilterStackBytes: n => new Uint8Array(n),
    invokeNativeGoalCandidateOwnerVirtual(_actor, _table, slot, ...args) {
      if (slot === 0x810) seenOwnerCalls.push(args);
      return slot === 0x810 ? 11 : 0;
    },
    invokeUnknownNativeGoalCandidateDescriptorVirtual(...args) {
      seenUnknownCalls.push(args);
      return 91;
    },
  };
  const filters = createNativeGoalCandidateFilters(world);

  // 12-argument canonical enumeration call (owner + 8 parameters).
  const out = { field0: 0 };
  const ref = { fieldc: null };
  const v28 = { field0: -1 };
  const v2c = { field0: -1 };
  const v30 = { field0: -1 };
  assert.equal(filters.invoke(descriptor, descriptor.field0, 0xc, pet, 1, 7, out, ref, ref, v28, v2c, v30), 11);
  assert.equal(seenOwnerCalls.at(-1).length, 20);

  // Variable-arity social call (owner + 2 parameters -> 5 total arguments to invoke + 9 config + -1).
  assert.equal(filters.invoke(descriptor, descriptor.field0, 0xc, pet, 1, 7), 11);
  assert.equal(seenOwnerCalls.at(-1).length, 14);

  // Unknown descriptor virtual preserves exact argument count for both 12-arg and 5-arg invocations.
  const unknownTable = { address: 0x123456 };
  assert.equal(filters.invoke(descriptor, unknownTable, 0xc, pet, 1, 7, out, ref, ref, v28, v2c, v30), 91);
  assert.equal(seenUnknownCalls.at(-1).length, 12);
  assert.equal(filters.invoke(descriptor, unknownTable, 0xc, null, [0, 30]), 91);
  assert.equal(seenUnknownCalls.at(-1).length, 5);

  // Both mothering descriptor tables route cleanly through the shared cached filter.
  const motherWorld = {
    invokeNativeGoalCandidateOwnerVirtual: () => 0,
  };
  const motherFilters = createNativeGoalCandidateFilters(motherWorld);
  for (const address of [0x5be664, 0x5be678]) {
    assert.equal(
      motherFilters.invoke({ flag19: 0, flag1a: 0, flag1b: 0 }, { address }, 0xc, pet, 1, 7, out, ref, ref, v28, v2c, v30),
      0,
    );
  }

  // GoalMate::Filter (0x5be63c -> 0x543020) preserves the species/pig-bunny gate, stack release, and x20 score scaling.
  const candidateFilterSource = readFileSync(new URL('../../web/petz/native-goal-candidate-filters.js', import.meta.url), 'utf8');
  assert.match(
    candidateFilterSource,
    /if\(!low\(v\(0x14\)\)&&!low\(v\(0x18\)\)&&nativePigBunnyBreed\(world,pet\)===null&&!\(world\.nativeHorses!==false&&isNativeHorseBreedTable\(pet\.execution\.field0\)\)\)return finish\(0\);/,
  );
  const mateDescriptor = { field0: { address: 0x5be63c }, field20: 9, flag19: 1, flag1a: 1, flag1b: 1 };
  const basePet = makeLinkableTarget(heap, 0x5b7e28);
  basePet.execution.field4900 = -1;
  basePet.execution.field4b64 = { field5bb90: null };
  pet.execution.field4900 = -1;
  pet.execution.field4b64 = { field5bb90: null };
  const mateWorld = {
    global66a338: { execution: { field3cbc: 0 } },
    getNativeGoalCandidateFilterStackBytes: n => new Uint8Array(n),
    invokeNativeGoalCandidateOwnerVirtual(actor, table, slot) {
      if (slot === 0x14) return table.address === 0x5b88c0 ? 1 : 0;
      if (slot === 0x18) return table.address === 0x5b92d8 ? 1 : 0;
      if (slot === 0x810) return 11;
      return 0;
    },
  };
  const mateFilters = createNativeGoalCandidateFilters(mateWorld);
  assert.equal(mateFilters.invoke(mateDescriptor, mateDescriptor.field0, 0xc, basePet, 1, 7, out, ref, ref, v28, v2c, v30), 0);
  assert.deepEqual(heap.stackDiagnostics(), { frames: 0, bytes: 0 });
  assert.equal(mateFilters.invoke(mateDescriptor, mateDescriptor.field0, 0xc, pet, 1, 7, out, ref, ref, v28, v2c, v30), 220);
  assert.deepEqual(heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});

test('pet update environment handleEventsTask returns synchronous DONE_TASK on empty queues and handles dirty or suspended queues', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const actor = makeLinkableTarget(heap, 0x5b7e28);
  const s = actor.execution;
  const destroyed = [];
  let suspendNonempty = false;
  const world = {
    destroyNativePetEvent: (_actor, storage, index) => destroyed.push([storage, index]),
  };
  const env = createNativePetUpdateEnvironment(world);

  s.field4b4c = 0;
  s.flag4b54 = 0;
  const savedQueueHeader = Object.getOwnPropertyDescriptor(s, 'field4b48');
  Object.defineProperty(s, 'field4b48', {
    configurable: true,
    get() {
      throw new Error('empty event queue must not touch field4b48');
    },
  });
  const firstTask = env.handleEventsTask(actor);
  const secondTask = env.handleEventsTask(actor);
  assert.equal(firstTask, secondTask);
  assert.deepEqual(firstTask.next(), { value: undefined, done: true });
  const delegated = runNativeTask((function* () {
    yield* env.handleEventsTask(actor);
    return 'completed';
  })());
  assert.equal(isNativeTaskContinuation(delegated), false);
  assert.equal(delegated, 'completed');
  if (savedQueueHeader) Object.defineProperty(s, 'field4b48', savedQueueHeader);

  // Dirty empty queue calls GoalManager+28 and destroys newly introduced rows synchronously.
  const queueRows = { marker: 'rows' };
  s.flag4b54 = 1;
  s.field3d50 = { field0: { address: 0x9999 } };
  world.invokeNativePetUpdateGoalManagerVirtual = (_actor, _manager, _table, slot) => {
    assert.equal(slot, 0x28);
    s.field4b4c = 2;
    s.field4b48.field0 = queueRows;
  };
  assert.equal(isNativeTaskContinuation(runNativeTask(env.handleEventsTask(actor))), false);
  assert.deepEqual(destroyed, [[queueRows, 0], [queueRows, 1]]);
  assert.equal(s.field4b4c, 0);
  assert.equal(s.flag4b54, 0);

  // Nonempty queue delegates to generator and supports suspension/resumption.
  s.field4b4c = 1;
  suspendNonempty = true;
  world.handleNativeNonemptyPetEvents4ffea0 = function* (target) {
    assert.equal(target, actor);
    if (suspendNonempty) {
      const token = yield { kind: 'event-gate' };
      s.field4b4c = token;
    }
  };
  const outcome = runNativeTask(env.handleEventsTask(actor));
  assert.equal(isNativeTaskContinuation(outcome), true);
  const iterator = claimNativeTaskContinuation(outcome);
  assert.deepEqual(iterator.next(), { done: false, value: { kind: 'event-gate' } });
  assert.deepEqual(iterator.next(0), { done: true, value: undefined });
  assert.equal(s.field4b4c, 0);
});

test('heap frame geometry reuses live FrameGeometryPose views per slot and skips no-op resize while growing undersized frames', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const world = { ...memory.hostServices };
  const allocate = world.allocateNativePetConstruction;
  const geometry = createNativeHeapFrameGeometry(world);
  Object.assign(world, geometry.hostServices);

  const actor = allocate(0x4000);
  actor.execution = createNativeHeapRecordViews(memory, actor).record(0, actor.length);
  const node = prepareNativeBallzStorage(memory, allocate(0xb220));
  const lnz = createNativeLnzStorage(memory, allocate(0x1e274));
  actor.execution.field3080 = node;
  node.fieldc = node;
  node.field4 = node;
  node.field184 = lnz;
  node.field150 = 2;
  node.field10c0 = 0;
  node.field154 = 4;
  node.field158 = 0;
  node.field9a18 = 0;
  lnz.field18 = 0;
  lnz.field8 = 2;
  lnz.field87c = 0;
  lnz.field8a0 = -1;
  lnz.field8a4 = -1;
  lnz.field15108 = 0;
  lnz.field1b268 = 0;
  lnz.field323c = 0;
  lnz.field74.fill(0);
  lnz.field35cc.fill(0);
  node.field188[0] = 12;
  node.field188[1] = 20;

  world.allocateBallFrameRetained = size => nativeBallzRetainedStorage(allocate(size));
  const constructor = createNativeBallFrameConstruction(world);
  for (let i = 0; i < 4; i++) {
    node.field10cc[i] = constructor.construct(nativeBallzFrameStorage(allocate(0x550)), 2);
  }
  const source = constructor.construct(nativeBallzFrameStorage(allocate(0x550)), 2);

  const raw2 = createNativeRawFrameStorage(allocate(16 + 2 * 10), 2);
  raw2.points[0][0] = 15;
  raw2.points[0][1] = -25;
  raw2.points[0][2] = 35;
  raw2.points[1][0] = -5;
  raw2.points[1][1] = 10;
  raw2.points[1][2] = -15;
  const raw4 = createNativeRawFrameStorage(allocate(16 + 4 * 10), 4);
  for (let b = 0; b < 4; b++) {
    raw4.points[b][0] = (b + 1) * 10;
    raw4.points[b][1] = (b + 1) * -6;
    raw4.points[b][2] = (b + 1) * 4;
    node.field188[b] = 16;
  }

  const heapAllocations = [];
  world.allocateNativePetConstruction = size => {
    heapAllocations.push(size);
    return allocate(size);
  };

  const state = createNativeCartesianPoseState(
    new Uint32Array(memory.bytes(actor).buffer, memory.bytes(actor).byteOffset + 0x31b8, 77),
  );
  state.fielde4 = source.fieldf4;
  state.field14 = 256;
  state.field3c = 256;
  state.field50 = 1;

  world.getRawFrameNode = (_actor, pointer) => pointer;
  world.acquireRawFrame = (_actor, _pointer, id) => (id === 0 ? raw2 : raw4);
  world.releaseRawFrame = () => {};

  const poseCold = world.getFrameGeometryPose(actor, node, 0x31b8);
  const poseWarm = world.getFrameGeometryPose(actor, node, 0x31b8);
  assert.equal(poseCold, poseWarm);
  assert.equal(poseCold.bounds, poseWarm.bounds);
  assert.deepEqual(heapAllocations, []);
  assert.deepEqual([...poseWarm.points[0]], [15, -25, 35]);

  // Growing baseCount past slot capacity triggers buffers.resize and updates the live pose view.
  const nextSlotOldStorage = node.field10cc[2].field544;
  node.field150 = 4;
  lnz.field8 = 4;
  state.field0 = 1;
  const poseGrown = world.getFrameGeometryPose(actor, node, 0x31b8);
  assert.deepEqual(heapAllocations, [40]);
  assert.deepEqual([...poseGrown.points[3]], [40, -24, 16]);
  const slotFrame = node.field10cc[node.field7b28];
  assert.notEqual(slotFrame.field544, nextSlotOldStorage);
  assert.equal(slotFrame.field548, 4);
  assert.equal(slotFrame.field54c, 4);
  slotFrame.bounds[0] = -123;
  assert.equal(poseGrown.bounds.left, -123);
});

test('initial frame sizing matches checked execution across seeded poses, narrowed states, shadow getters and overridden field323c', () => {
  const NARROWED = {
    field50: { get() { return this.bytes[0x50]; } },
    field68: { get() { const b = this.bytes; return ((b[0x68] | (b[0x69] << 8)) << 16) >> 16; } },
    field6c: { get() { const b = this.bytes; return ((b[0x6c] | (b[0x6d] << 8)) << 16) >> 16; } },
  };

  function makeSizingFixture(seed, options = {}) {
    const next = seededRandom(seed);
    const allocations = [];
    const memory = createNativeRuntimeMemory({
      allocateBytes(size) {
        const raw = new Uint8Array(size);
        for (let i = 0; i < size; i++) raw[i] = randomInt(next, 0, 255);
        allocations.push(raw);
        return raw;
      },
    });
    const allocate = memory.hostServices.allocateNativePetConstruction;
    const base = options.base ?? randomInt(next, 1, 18);
    const added = options.added ?? randomInt(next, 0, 6);
    const capacity = options.capacity ?? base + added + randomInt(next, 0, 2);
    const node = prepareNativeBallzStorage(memory, allocate(0xb220));
    const frame = nativeBallzFrameStorage(allocate(0x550));
    const cartesian = nativeBallzCartesianStorage(allocate(Math.max(1, capacity) * 10));
    const lnz = createNativeLnzStorage(memory, allocate(0x1e274));
    node.field150 = base;
    node.field10c0 = added;
    node.field184 = lnz;
    frame.field544 = cartesian;
    for (let i = 0; i < 16; i++) node.field9cc[i] = options.activity?.[i] ?? randomInt(next, -1, 2);
    for (let i = 0; i < 32; i++) {
      node.field188[i] = randomInt(next, -4, 80);
      node.field9218[i] = randomInt(next, -8, 12);
    }
    lnz.field323c = options.small ?? randomInt(next, 0, 1);
    const data = new DataView(cartesian.bytes.buffer, cartesian.bytes.byteOffset, cartesian.bytes.byteLength);
    for (let b = 0; b < capacity; b++) {
      for (let axis = 0; axis < 3; axis++) {
        data.setInt16(b * 10 + axis * 2, randomInt(next, -16000, 16000), true);
      }
    }
    const words = new Uint32Array(77);
    for (let i = 0; i < 77; i++) words[i] = randomInt(next, -128, 128) >>> 0;
    const state = createNativeCartesianPoseState(words);
    state.field14 = randomInt(next, 64, 4096);
    state.field3c = randomInt(next, -64, 512);
    if (next() < 0.5) {
      state.fielda4 = 0;
      state.fielda8 = 0;
      state.fieldac = 0;
      state.fieldb0 = 0;
    }
    for (const [k, v] of Object.entries(options.state ?? {})) state[k] = v;
    return {
      memory,
      allocations,
      node,
      frame,
      cartesian,
      lnz,
      state,
      words,
      count: options.count ?? base + added,
    };
  }

  const snap = f => ({
    bytes: f.allocations.map(a => Buffer.from(a).toString('hex')),
    words: [...f.words],
  });

  for (let seed = 1; seed <= 80; seed++) {
    const fastNarrowed = makeSizingFixture(seed);
    const fastDirect = makeSizingFixture(seed);
    const slowChecked = makeSizingFixture(seed);
    const prior = Object.getOwnPropertyDescriptor(slowChecked.node, 'field150');
    Object.defineProperty(slowChecked.node, 'field150', {
      configurable: true,
      enumerable: true,
      get() { return prior.get.call(this); },
      set(v) { prior.set.call(this, v); },
    });

    let fastReads = 0;
    let checkedReads = 0;
    if (seed <= 20) {
      const fb = fastDirect.memory.bytes;
      fastDirect.memory.bytes = (...args) => { fastReads++; return fb.apply(fastDirect.memory, args); };
      const sb = slowChecked.memory.bytes;
      slowChecked.memory.bytes = (...args) => { checkedReads++; return sb.apply(slowChecked.memory, args); };
    }

    const narrowed = Object.preventExtensions(Object.create(fastNarrowed.state, NARROWED));
    createNativeInitialFrameSizing({}, { getRawFrameNode: () => fastNarrowed.node })
      .apply('node', narrowed, fastNarrowed.frame, fastNarrowed.count, fastNarrowed.words);
    createNativeInitialFrameSizing({}, { getRawFrameNode: () => fastDirect.node })
      .apply('node', fastDirect.state, fastDirect.frame, fastDirect.count);
    createNativeInitialFrameSizing({}, { getRawFrameNode: () => slowChecked.node })
      .apply('node', slowChecked.state, slowChecked.frame, slowChecked.count);

    const expected = snap(slowChecked);
    assert.deepEqual(snap(fastNarrowed), expected, `narrowed seed ${seed}`);
    assert.deepEqual(snap(fastDirect), expected, `direct seed ${seed}`);
    if (seed <= 20) {
      assert.ok(fastReads < checkedReads, `wrapped memory.bytes still takes rawSizing for seed ${seed}`);
    }
  }

  // Shadow buffer and resizable getters are never consulted on the raw sizing path.
  for (const kind of ['buffer', 'resizable']) {
    const f = makeSizingFixture(101, { base: 6, added: 0, capacity: 6 });
    const data = nativeCartesianRecordData(f.cartesian.points);
    const backing = data.buffer;
    const shadowReads = [];
    Object.defineProperty(kind === 'buffer' ? data : backing, kind, {
      configurable: true,
      get() {
        shadowReads.push(kind);
        return kind === 'buffer' ? backing : false;
      },
    });
    createNativeInitialFrameSizing({}, { getRawFrameNode: () => f.node })
      .apply('node', f.state, f.frame, 6, f.words);
    assert.deepEqual(shadowReads, []);
  }

  // Overriding field323c with a live getter on heap LNZ storage declines rawSizing and rereads per ball.
  const overridden = makeSizingFixture(102, { base: 4, added: 0, capacity: 4 });
  overridden.state.field3c = 0;
  for (let i = 0; i < 4; i++) {
    overridden.node.field188[i] = 10;
    overridden.node.field9218[i] = 0;
  }
  let flagReads = 0;
  Object.defineProperty(overridden.lnz, 'field323c', {
    configurable: true,
    get() {
      return ++flagReads & 1;
    },
  });
  createNativeInitialFrameSizing({}, { getRawFrameNode: () => overridden.node })
    .apply('node', overridden.state, overridden.frame, 4, overridden.words);
  assert.equal(flagReads, 4);
  assert.deepEqual([...overridden.frame.field144.subarray(0, 4)], [1, 0, 1, 0]);

  // Extensible Object.create(poseState) with watched scale/auxiliary getters preserves exact getter calls.
  const derived = makeSizingFixture(103, { base: 2, added: 0, capacity: 2 });
  const observed = [];
  const extensibleView = Object.create(derived.state, {
    field14: {
      configurable: true,
      get() {
        observed.push('field14');
        return 256;
      },
    },
    fielda4: {
      configurable: true,
      get() {
        observed.push('fielda4');
        return 0;
      },
    },
  });
  createNativeInitialFrameSizing({}, { getRawFrameNode: () => derived.node })
    .apply('node', extensibleView, derived.frame, 2, derived.words);
  assert.deepEqual(observed, ['field14', 'fielda4']);
});
