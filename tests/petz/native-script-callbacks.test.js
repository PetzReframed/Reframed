import { createNativeScriptCallbacks } from "/petz/native-script-callbacks.js";

export default async function(test, equal, assert) {
  const throws = (work, text) => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error instanceof Error && error.message.includes(text), error?.message ?? `Expected ${text}`);
  };
  await test("native callbacks: base chance and parity consume one shared sample each", () => {
    const samples = [399, 400, 0, 4, 8, 32767], calls = [];
    const world = { nextRandom() { assert(this === world); const value = samples.shift(); calls.push(value); return value; } };
    const callbacks = createNativeScriptCallbacks({}, world);
    equal([callbacks.handleBaseCallbacks(0, 100), callbacks.handleBaseCallbacks(0, 0)], [1, 0]);
    equal(Array.from({ length: 4 }, () => callbacks.handleBaseCallbacks(1)), [0, 1, 0, 1]);
    equal(calls, [399, 400, 0, 4, 8, 32767]);
  });
  await test("native callbacks: pet dispatch retains receiver and low return byte", () => {
    const actor = {}, calls = [];
    const world = {
      percentChance(a, parameter) { assert(a === actor && this === world); calls.push(parameter); return 0x107; },
      canSoundAdult(a) { assert(a === actor); return -1; },
    };
    const callbacks = createNativeScriptCallbacks(actor, world);
    equal(callbacks.handlePetCallbacks(0, -12), 7);
    equal(callbacks.handlePetCallbacks(1), 255);
    equal(calls, [-12]);
  });
  await test("native callbacks: pet globals are read freshly and unknown types need no context", () => {
    const globals = { field30: 0 };
    const callbacks = createNativeScriptCallbacks({}, { getScriptCallbackGlobals: () => globals });
    equal(callbacks.handlePetCallbacks(2), 1);
    globals.field30 = -1;
    equal(callbacks.handlePetCallbacks(2), 0);
    const empty = createNativeScriptCallbacks(null, null);
    equal([-1, 3, 2147483647].map(type => empty.handlePetCallbacks(type)), [0, 0, 0]);
    equal(empty.handleBaseCallbacks(2), 0);
  });
  await test("native callbacks: base draws before reading its threshold and pet dispatch validates its argument", () => {
    let draws = 0;
    const callbacks = createNativeScriptCallbacks({}, { nextRandom: () => { draws++; return 0; } });
    throws(() => callbacks.handleBaseCallbacks(0, NaN), "callback parameter");
    equal(draws, 1);
    throws(() => callbacks.handlePetCallbacks(0, NaN), "callback parameter");
    equal(draws, 1);
  });
  await test("native callbacks: reached missing and asynchronous predicates fail explicitly", () => {
    throws(() => createNativeScriptCallbacks({}, {}).handlePetCallbacks(1), "canSoundAdult");
    throws(() => createNativeScriptCallbacks({}, { canSoundAdult: () => Promise.resolve(1) }).handlePetCallbacks(1), "synchronous");
    throws(() => createNativeScriptCallbacks({}, { canSoundAdult: () => true }).handlePetCallbacks(1), "callback return");
    throws(() => createNativeScriptCallbacks({}, {}).handleBaseCallbacks(0, 50), "nextRandom");
    throws(() => createNativeScriptCallbacks({}, { getScriptCallbackGlobals: () => ({}) }).handlePetCallbacks(2), "globals.field30");
  });
}
