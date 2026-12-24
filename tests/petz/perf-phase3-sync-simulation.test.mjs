import test from 'node:test';
import assert from 'node:assert/strict';

import { createNativeGoalCandidateFilters } from '../../web/petz/native-goal-candidate-filters.js';
import { createNativeGoalManagerCandidates } from '../../web/petz/native-goal-manager-candidates.js';
import { createNativeGoalManagerRequest } from '../../web/petz/native-goal-manager-request.js';
import { createNativePetStateDispatch } from '../../web/petz/native-pet-state-dispatch.js';
import { createNativeWorldUpdate, NATIVE_WORLD_SCENE_VTABLE } from '../../web/petz/native-world-update.js';
import {
  runNativeTask,
  isNativeTaskContinuation,
  claimNativeTaskContinuation,
} from '../../web/petz/native-runtime-continuation.js';

test('world-scoped goal and pet-state dispatchers reuse cached singletons across ticks', () => {
  const world = {
    getScriptCallbackGlobals() {
      return { flag2b: 0 };
    },
  };
  assert.equal(createNativeGoalCandidateFilters(world), createNativeGoalCandidateFilters(world));
  assert.equal(createNativeGoalManagerCandidates(world), createNativeGoalManagerCandidates(world));
  assert.equal(createNativeGoalManagerRequest(world), createNativeGoalManagerRequest(world));
  assert.equal(createNativePetStateDispatch(world), createNativePetStateDispatch(world));

  const otherWorld = {};
  assert.notEqual(createNativeGoalCandidateFilters(world), createNativeGoalCandidateFilters(otherWorld));
  assert.notEqual(createNativePetStateDispatch(world), createNativePetStateDispatch(otherWorld));
});

test('world update completes synchronous steady-state ticks without outer continuations and suspends when an inner sprite yields an intent', () => {
  const shell = {
    flag29: 0,
    flag2b: 0,
    flag1d: 0,
    field274: 0,
    field348: 0,
    field34a: 0,
    field368: 10,
    field370: 100,
    field2f8: 120,
    field2fc: 90,
    flag2c4: 0,
    flag2da: 0,
    flag2d0: 0,
  };
  const childA = { execution: { field0: { address: 0x5aaaa0 }, field3430: { field0: { address: 0x5aaaa4 } } } };
  const childB = { execution: { field0: { address: 0x5bbbb0 }, field3430: { field0: { address: 0x5bbbb4 } } } };
  const scene = {
    field0: NATIVE_WORLD_SCENE_VTABLE,
    flag8: 1,
    field10c: 3,
    field110: [childA, childB],
    field114: 2,
  };
  const cursor = {};
  const cursorManager = {
    field11c: 0,
    field124: { field90: 0, field98: 0 },
    field128: 0,
    field12c: 0,
    field130: -1,
  };
  let yieldOnChildA = false;
  const events = [];
  const world = {
    global66a810: {
      field4: { fieldc: scene },
      field14: { fieldc: scene },
      field24: { fieldc: null },
      field58: [],
    },
    global66a098: { fieldc: null },
    global66a088: { fieldc: null },
    global66a678: 0,
    getCursorSprite: () => cursor,
    updateWorldCursorPosition: () => {},
    getPettingCursorManager: () => cursorManager,
    applyPettingCursorFrame: () => {},
    collectWorldSpriteOrdinals: () => events.push('ordinals'),
    *dispatchWorldSpriteUpdateTask(sprite, _receiver, slot) {
      events.push(`sprite:${sprite === childA ? 'A' : 'B'}:${slot}`);
      if (yieldOnChildA && sprite === childA && slot === 8) {
        const answer = yield { kind: 'asset-gate', slot };
        events.push(`resumed:${answer}`);
      }
    },
    updateWorldSceneCollisions: () => events.push('collisions'),
    collectWorldFrameOutput: () => events.push('collect'),
    publishWorldFrameOutput: () => events.push('publish'),
    resolveWorldSceneChanges: () => events.push('changes'),
  };

  const updater = createNativeWorldUpdate(shell, world);

  const syncResult = runNativeTask(updater.updateTask());
  assert.equal(isNativeTaskContinuation(syncResult), false);
  assert.equal(shell.field368, 11);
  assert.ok(events.includes('publish'));

  events.length = 0;
  yieldOnChildA = true;
  const suspended = runNativeTask(updater.updateTask());
  assert.equal(isNativeTaskContinuation(suspended), true);
  const iterator = claimNativeTaskContinuation(suspended);
  const first = iterator.next();
  assert.equal(first.done, false);
  assert.deepEqual(first.value, { kind: 'asset-gate', slot: 8 });
  const done = iterator.next('loaded');
  assert.equal(done.done, true);
  assert.ok(events.includes('resumed:loaded'));
  assert.ok(events.includes('publish'));
});
