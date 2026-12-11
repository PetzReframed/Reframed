import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePettingCleanup} from '../../web/petz/native-petting-cleanup.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeSnowSceneWatchSnowman} from '../../web/petz/native-snow-scene-watch-snowman.js';
import {nativeSnowSceneBehaviorTables} from '../../web/petz/native-snow-scene-behavior-registration.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';

// WatchSnowman after its Plan 34 approach has succeeded, driven through the
// port's GoalManager UpdateGoals (51b520) and UpdatePlan (51cbd0). Execute
// (Snow Scene.env 10004860..10004989) sees status 3 in phase 0, moves to phase 1,
// resets the status to 0 and runs UpdateGoals again, which initializes the
// embedded plan to ID -1 (PlanToken::Initialize 51a060) before it calls Execute
// once more. Phase 1 marks the goal temporary (+138), looks at the decoration
// (+6c0) and selects Plan 53 only when (rand >> 2) % 100 is below 50 (10004900).
// Otherwise it jumps to the epilogue at 10004983 without a plan. Plan -1 reaches
// no plan body (DispatchPlan 50c160), so nothing finishes the priority-99 goal:
// the pet keeps its last pose and its look at the decoration until a goal of
// priority 99 or 100 replaces it, petting ends it, or the pet is picked up and
// put down. The original never gets here because its filter rejects every
// decoration (petz/world/bugs/original/watchsnowman-rejects-coal-and-carrots.md).
// The first case expects the goal to finish when the draw selects no plan. The
// second keeps the Plan 53 path as it is.
const WATCH = 120; // a goal ID that the dispatcher below routes to WatchSnowman
const snowScene = {container: 'Area/Snow Scene.env', sha256: NATIVE_SNOW_SCENE_MODULE_SHA256};
const reference = () => constructNativeSpriteReference({});

function plan(index) {
  const token = {};
  for (let offset = 4; offset <= 0xf0; offset += 4) token[`field${offset.toString(16)}`] = 0;
  return Object.assign(token, {field0: {address: 0x5b8824}, field4: 100 + index, field8: reference(), field18: reference(),
    field34: 1, field38: 5, field4c: -1, flag6c: 0, flag6d: 0, flag6e: 0,
    fieldc0: reference(), fieldd0: reference(), fielde4: reference()});
}

// A GoalToken embeds its PlanToken at +40, so the goal's +44, +68, +6c and +70
// are the plan's +4, +28, +2c and +30, and the goal's +14 is the target of its
// +8 reference.
function goal(index) {
  const token = {field0: {address: 0x5b8830}, field4: 20000 + index, field8: reference(), field18: reference(),
    field28: -1, field2c: -1, field30: -1, field34: 1, field38: 75, field3c: 0, field40: plan(index),
    field134: 0, flag138: 0, field13c: 0};
  for (const [own, embedded] of [['field44', 'field4'], ['field68', 'field28'], ['field6c', 'field2c'], ['field70', 'field30']]) {
    Object.defineProperty(token, own, {get: () => token.field40[embedded], set: value => { token.field40[embedded] = value; }});
  }
  Object.defineProperty(token, 'field14', {get: () => token.field8.fieldc});
  return token;
}

function fixture(draw) {
  const decoration = {field130: {field4: 0}, head: reference()};
  const manager = {field0: {address: 0x5bf1ec}, field14: Array.from({length: 10}, (_, index) => goal(index)),
    flag20: 1, field168: [], field16c: 0, field170: 10};
  const pet = {execution: {field0: {address: 0x5b7e28}, field3d50: manager, field338c: 0, field3ce4: 0}};
  manager.field10 = pet;
  const descriptor = {field0: nativeSnowSceneBehaviorTables(snowScene).watchSnowman};
  const looks = [], plans = [], finished = [];
  const world = {
    resolveReferenceLinkHead(resource, offset) { assert.equal(offset, 0x130); return resource.head; },
    getPettingGoalTime() { return 1; },
    invokeNativeWatchSnowmanVirtual(actor, _table, slot, target) { assert.equal(actor, pet); assert.equal(slot, 0x6c0); looks.push(target); },
    nextRandom() { return draw; },
    dispatchPettingGoalTask(owner, id, token) {
      assert.equal(owner, pet);
      return id === WATCH ? watchSnowman.executeGoalTask(descriptor, owner, token) : undefined;
    },
    dispatchPettingPlan(owner, token) { assert.equal(owner, pet); plans.push(token.field4); },
    maybeAddPettingPauseGoal(owner, id) { assert.equal(owner, pet); finished.push(id); return 0; },
  };
  const watchSnowman = createNativeSnowSceneWatchSnowman(world);
  // Slot 0 holds WatchSnowman as Plan 34 leaves it: plan done (goal status 3) in phase 0.
  const watch = manager.field14[0];
  Object.assign(watch, {field4: WATCH, field34: 3, field3c: 0, field38: 99});
  createNativeReferenceLink(world).assign(watch.field8, decoration);
  watch.field44 = 34;
  return {manager, watch, decoration, looks, plans, finished,
    update: () => createNativePettingCleanup(pet, world).updateGoals(manager)};
}

test('WatchSnowman ends its goal when the phase-1 draw selects no plan', () => {
  const f = fixture(200); // (200 >> 2) % 100 is 50: no Plan 53
  for (let tick = 0; tick < 1200; tick++) f.update(); // a minute at 20 updates a second
  assert.deepEqual(f.looks, [f.decoration]);
  assert.ok(f.manager.field14.every(token => token.field4 !== WATCH), 'WatchSnowman still holds a slot after a minute of updates');
  assert.deepEqual(f.finished, [WATCH]);
  assert.ok(!f.plans.includes(-1), 'an update ran the goal without a plan');
});

test('WatchSnowman keeps its goal for Plan 53 when the phase-1 draw passes, until the plan is done', () => {
  const f = fixture(196); // (196 >> 2) % 100 is 49
  f.update();
  assert.deepEqual(f.looks, [f.decoration]);
  assert.deepEqual([f.watch.field4, f.watch.field34, f.watch.field3c, f.watch.flag138], [WATCH, 1, 1, 1]);
  assert.deepEqual([f.watch.field44, f.watch.field68, f.watch.field6c, f.watch.field70], [53, 461, 1, 0]);
  assert.ok(f.plans.length > 0 && f.plans.every(id => id === 53));
  assert.deepEqual(f.finished, []);
  f.watch.field34 = 3; // Plan 53 done (GoalManager +54)
  f.update();
  assert.deepEqual(f.finished, [WATCH]);
});
