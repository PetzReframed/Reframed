import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativePetSleepAfterPetting} from '../../web/petz/native-pet-sleep-after-petting.js';
import {createNativePettingStates} from '../../web/petz/native-petting-states.js';
// Long strokes reach PetSprite::CanGoToSleepAfterPetting 4d6330 from the petting states; it adds goal 86
// at 98 with empty targets and +28/+2c/+30 = 1, 1, 0, then runs CleanUpAfterPetting (+5e4).
test('original saved cat goes to sleep after petting: goal 86 at 98, +4a74 and the cleanup',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor})=>{
 const before=heap.stackDiagnostics(),manager=actor.execution.field3d50;let cleaned=0;actor.execution.flag4a74=0;
 assert.equal(runNativeSynchronousTask(createNativePetSleepAfterPetting(world).executeTask(actor,function*(){cleaned++;})),true);
 assert.equal(actor.execution.flag4a74,1);assert.equal(cleaned,1);assert.deepEqual(heap.stackDiagnostics(),before);
 const goal=manager.field14.find(g=>g.field4===86);assert.ok(goal,'goal 86 added');assert.equal(goal.field38,98);assert.deepEqual([goal.field28,goal.field2c,goal.field30],[1,1,0]);
 assert.equal(goal.field8.fieldc,world.global66acf8);assert.equal(goal.field18.fieldc,world.global66acf8);
 assert.equal(typeof createNativePettingStates(actor,world).dispatchPettingStateTask,'function');
}}));
