// Seventeenth speed pass: actor rotations are validated without a key array
// and closure per call, and rotateNativeActorPoint runs both of its stages on
// scalars. Every export that takes an actor rotation is run against the copy
// made before the pass (texture-orientation-seventeenth-reference.js) on
// seeded inputs, with rotations whose properties are logging getters, so the
// values (Object.is, -0 included), the errors and the order of every property
// read match.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as current from '../../web/shared/texture-orientation.js';
import * as reference from './texture-orientation-seventeenth-reference.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; }; }
const show = value => JSON.stringify(value, (_, v) => Object.is(v, -0) ? '-0' : v);
test('actor rotations match the former module: values, errors and read order', () => {
  const random = rng(17), int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1)), pick = a => a[Math.floor(random() * a.length)];
  const angle = () => pick([() => int(-128, 128), () => int(-128, 128), () => int(-128, 128), () => int(-128, 128), () => 0, () => int(-131, 131), () => 0.5, () => '3', () => -0, () => undefined])();
  const coord = () => pick([() => int(-32768, 32767), () => int(-0x80000000, 0x7fffffff), () => 0, () => -0, () => 2 ** 31, () => int(-300, 300)])();
  let valid = 0;
  for (let i = 0; i < 60000; i++) {
    const values = { yaw: angle(), pitch: angle(), roll: angle(), tilt: angle() }, point = [coord(), coord(), coord()];
    const odd = random() < 0.03 ? pick([null, undefined, 0, [], 'x']) : false, name = pick(['point', 'point', 'validate', 'transforms', 'transform']);
    const short = [int(-32768, 32767), int(-32768, 32767), int(-32768, 32767)], auxiliary = random() < 0.5;
    const run = m => {
      const log = [];
      let rotation = odd;
      if (odd === false) { rotation = {}; for (const k of ['yaw', 'pitch', 'roll', 'tilt']) Object.defineProperty(rotation, k, { enumerable: true, get() { log.push(k); return values[k]; } }); }
      try {
        if (name === 'point') return { value: m.rotateNativeActorPoint([...point], rotation), log };
        if (name === 'validate') return { value: m.validateNativeActorRotations([rotation, rotation], 2), log };
        if (name === 'transforms') return { value: m.validateNativeCoordinateTransforms([{ scaleOffsets: [1, 2, 3], auxiliaryRotation: rotation }], 1), log };
        return { value: m.transformNativeActorPoint([...short], 256, auxiliary ? { scaleOffsets: [0, 1, -1], auxiliaryRotation: rotation } : null, rotation), log };
      } catch (error) { return { value: `error ${error.message}`, log }; }
    };
    const a = run(reference), b = run(current);
    assert.equal(show(b.value), show(a.value), `${name} ${i}`);
    assert.deepEqual(b.log, a.log, `${name} ${i} reads`);
    if (!String(a.value).startsWith('error')) valid++;
  }
  assert.ok(valid > 10000, String(valid));
});
