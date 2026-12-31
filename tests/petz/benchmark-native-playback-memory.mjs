import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { nativeBallzCartesianStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeBreedStartupDispatch } from '../../web/petz/native-breed-dispatch.js';
import { nativeCartesianRecordData } from '../../web/petz/native-cartesian-buffers.js';
import { createNativeLayeredActions } from '../../web/petz/native-layered-actions.js';
import { nativeScriptActionRecords } from '../../web/petz/native-script-action-storage.js';
import { nativeStackStorage } from '../../web/petz/native-stack-storage.js';

// Run in a fresh Node process for each revision. Hold the same actors, stacks
// and frames through the last reading. Measure the JS heap, excluding byte buffers.
if (!process.env.PETZ_GAME_DIR) throw Error('Set PETZ_GAME_DIR to the original Petz 5 installation.');
if (!global.gc) throw Error('Run Node with --expose-gc.');
const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
const allocate = heap.hostServices.allocateNativePetConstruction;
const world = { ...heap.hostServices, pushTransitionToNeutralPos() {} };
const breed = readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', 'Catz', 'Alley Cat.cat'));
const dispatch = await createNativeBreedStartupDispatch({}, breed, world);
world.getPrimaryActionWords = dispatch.hostServices.getPrimaryActionWords;

function used() {
  global.gc();
  global.gc();
  return process.memoryUsage().heapUsed;
}
function stack() {
  const s = nativeStackStorage(allocate(0xa4));
  s.words = allocate(256);
  s.field84 = -1;
  s.field94 = 64;
  return s;
}
const actors = Array.from({ length: 4 }, () => {
  const actor = createNativeActorStorage(heap, allocate(0x4be4), 'pet'), s = actor.execution;
  s.field0 = dispatch.vtable;
  s.field33a0 = allocate(32);
  s.field33a4 = 1;
  nativeScriptActionRecords(s.field33a0)[0].field4 = 2;
  s.field33c4 = allocate(46000 * 4);
  const commands = new DataView(s.field33c4.buffer, s.field33c4.byteOffset);
  [4, 0x40000000, 30, 0x40000063, 4, 0x40000000, 72, 0x40000063]
    .forEach((word, index) => commands.setInt32(index * 4, word, true));
  actor.stackReset.activeStack = stack();
  actor.stackReset.secondaryStacks[0] = stack();
  return actor;
});
const start = used();
for (const actor of actors) {
  assert.equal(dispatch.hostServices.pushStoredAction(actor, 0, 1, 0), 1);
  createNativeLayeredActions(actor, world).pushLayeredAction(0, 0, 1, 0, 7);
  const { activeStack, secondaryStacks } = actor.stackReset;
  assert.deepEqual(activeStack.words.slice(0, activeStack.field90), [0x40000002, 0, 0x40000000, 72, 0x40000003, 0x40000001]);
  assert.deepEqual(secondaryStacks[0].words.slice(0, secondaryStacks[0].field90), [0x4000003e, 7, 0, 0x40000000, 30]);
}
const played = used();
const balls = 67;
const frames = Array.from({ length: 100 }, (_, index) => {
  const frame = nativeBallzCartesianStorage(allocate(balls * 10));
  const data = nativeCartesianRecordData(frame.points);
  for (let i = 0; i < balls; i++) data.setInt16(i * 10, -index - i, true);
  return frame;
});
const packed = used();
let sum = 0;
for (const frame of frames) {
  for (let i = 0; i < balls; i++) sum += frame.points[i][0] + frame.rotations[i][2] + frame.trailingBytes[i];
}
assert.equal(sum, -frames.length * balls * (frames.length + balls - 2) / 2);
const expanded = used();
const mib = bytes => (bytes / 1048576).toFixed(2);
console.log({ actors: actors.length, playbackMiB: mib(played - start), frames: frames.length,
  packedMiB: mib(packed - played), allRowsMiB: mib(expanded - played) });
