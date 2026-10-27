import { nativePetzInfoTraits } from './native-petz-info-storage.js';
import { randomSample } from './goal-selection.js';

// LoadBiorhythms57db10..57df2c. Each virtual call reloads PetzInfo and its
// trait allocation. Configuration deliberately visits6 before5. Saved values
// survive the recent-pet branch; no clock or RNG is consumed on skipped paths.
const fail = name => { throw new Error(`Native pet biorhythms requires ${name}.`); };
const record = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD');
  return value;
};
const truth = value => typeof value === 'boolean' ? value : (signed(value) & 255) !== 0;
const nil = value => value === null || value === 0;

export function createNativePetBiorhythms(actor, world) {
  const state = () => record(actor?.execution), info = () => record(state().field4b64);
  function call(name, ...args) {
    if (typeof world?.[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === 'function') fail(`synchronous ${name}`);
    return value;
  }
  const shell = () => call('getScriptCallbackGlobals', actor);
  function special() {
    if (world?.getPetLnzFlag3e14 !== undefined) return truth(call('getPetLnzFlag3e14', actor));
    if (![0x5b7e28, 0x5b88c0, 0x5b92d8].includes(state().field0?.address)) {
      fail('getPetLnzFlag3e14 for unknown virtual930');
    }
    return truth(state().flag3e14);
  }
  function trait(index, slot, ...args) {
    const receiver = record(nativePetzInfoTraits(record(info().field9b0).field0)?.[index]);
    const table = receiver.field0;
    if (world?.invokePetStartupBiorhythm !== undefined) {
      return call('invokePetStartupBiorhythm', actor, receiver, table, slot, ...args);
    }
    if (table?.address !== 0x5a95bc) fail('invokePetStartupBiorhythm for unknown trait virtual');
    if (slot === 4) { receiver.field20 = args[1]; receiver.field1c = args[0]; }
    else if (slot === 0x28) receiver.field14 = Math.max(0, Math.min(100, signed(args[0])));
    else if (slot === 0x2c) receiver.field18 = args[0];
    else if (slot === 0xc) return signed(receiver.field4);
    else if (slot === 0x10) {
      const value = Math.max(0, Math.min(100, signed(args[0])));
      // This loader has just installed modes1/2. A foreign callback that
      // changes mode to3 must supply the full timed45b590 implementation.
      if (signed(receiver.field1c) === 3) fail('invokePetStartupBiorhythm for timed mode3 setter');
      receiver.field4 = value;
    }
  }
  function chance(percent) {
    if (world?.percentChance !== undefined) return truth(call('percentChance', actor, percent));
    if (![0x5b7e28, 0x5b88c0, 0x5b92d8].includes(state().field0?.address)) {
      fail('percentChance for unknown virtual2b8');
    }
    return (randomSample(() => call('nextRandom')) >> 2) % 100 < percent;
  }
  const randomValue = () => 50 + (randomSample(() => call('nextRandom')) >> 2) % 51;
  function load() {
    for (const [index, mode, floor, change] of [
      [0, 2, 0, 30], [1, 2, 0, 30], [2, 1], [3, 2, 0, 5],
      [4, 2, 0, 5], [6, 2, 10, 10], [5, 1], [7, 1], [8, 1],
    ]) {
      trait(index, 4, mode, index);
      if (floor !== undefined) { trait(index, 0x28, floor); trait(index, 0x2c, change); }
    }
    if (nil(record(shell()).field274) || special()) {
      trait(2, 0x10, 50);
      trait(7, 0x10, 0);
      trait(8, 0x10, special() ? 30 : 12);
    }
    let reset = true;
    if (!nil(record(shell()).field274) && !special()) {
      const current = shell();
      if (nil(current) || !truth(record(shell()).flag2b)) {
        if (!truth(info().flag4)) {
          const now = signed(call('nextUnixTime', null));
          // MSVCRT difftime converts both time_t values separately to double.
          // Original-bug correction: the wrapped DWORD difference continues past 2038.
          const elapsed = (now - signed(info().field48)) | 0;
          reset = (Math.trunc(elapsed * (1 / 60)) | 0) > 30;
        }
      }
    }
    if (reset) {
      trait(0, 0x10, 100);
      trait(1, 0x10, 50);
      const probability = trait(2, 0xc) < 25 ? 25 : 5;
      const hunger = chance(probability) ? randomValue() : 0;
      trait(3, 0x10, hunger);
      trait(4, 0x10, 0);
      const illness = chance(5) && trait(8, 0xc) > 0 ? randomValue() : 0;
      trait(5, 0x10, illness);
      trait(6, 0x10, 0);
    }
    state().field3e44 = -1;
  }
  return { load };
}
