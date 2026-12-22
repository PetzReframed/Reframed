import { map0To100ToRange } from './goal-selection.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';

// MapTraitToRange4b8b40, GetTraitValue2530350, DataValue4be090/4be0f0,
// assignment4be340, decay4be1f0 and destructor4be1e0. Source values mutate
// before assignment; local timestamp stays0 and is decayed independently.
// No neutral trait is substituted for absent Personality. Only a null native
// attitudes pointer selects the original50-valued temporary.
const fail = detail => { throw new Error(`Native trait mapping requires ${detail}.`); };
const record = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD');
  return value;
};
const nil = value => value === null || value === 0;
const aliases = new WeakMap();
function valueAt(storage, index) {
  const heap = nativeRuntimeMemoryFor(storage);
  if (!heap) return record(storage?.[index]);
  let context = aliases.get(storage);
  if (!context) { context = createNativeHeapRecordViews(heap, storage); aliases.set(storage, context); }
  return context.record((index << 5) >>> 0, 32, { unsigned: [0x1c] });
}
// A picture uses the stored DataValue. The live evaluator decays both the
// source and its temporary copy and is reserved for simulation updates.
export function storedNativeTraitValue(info, index) {
  const attitudes = info.field5bb84;
  if (nil(attitudes)) return 50;
  if (!attitudes || !Number.isInteger(index) || index < 0 || index >= 22) return null;
  const heap = nativeRuntimeMemoryFor(attitudes);
  let values;
  if (heap) {
    const bytes = heap.bytes(attitudes);
    if (bytes.length < 12 || new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt32(8, true) !== 22) return null;
    values = heap.readPointer(attitudes, 4);
    if (!values || nativeRuntimeMemoryFor(values) !== heap || heap.bytes(values).length < 22 * 32) return null;
  } else {
    values = attitudes.field4;
    if (!Array.isArray(values) || !values[index]) return null;
  }
  const value = valueAt(values, index);
  if (!Number.isInteger(value.field4) || !Number.isInteger(value.field14)) return null;
  return (value.field4 + value.field14) | 0;
}
function construct(base = -1) {
  return { field0: 0x5b68a0, field4: base, field8: 0, fieldc: 100,
    flag10: 1, flag11: 0, flag12: 0, field14: 0, field18: 60, field1c: 0 };
}
export function createNativeTraitMapping(actor, world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === 'function') fail(`synchronous ${name}`);
    return value;
  };
  function decay(value) {
    record(value);
    if (value.flag12 !== 0 || signed(value.field14) === 0) return;
    const sample = call('nextMilliseconds');
    if (!Number.isInteger(sample) || sample < 0 || sample > 0xffffffff) fail('unsigned millisecond sample');
    const tick = Math.floor(sample / 17), stamp = value.field1c >>> 0;
    if (stamp >= tick) return;
    const duration = Math.imul(signed(value.field18), 60) >>> 0;
    if (duration === 0) fail('nonzero native unsigned DIV divisor');
    const modifier = signed(value.field14), steps = Math.floor((tick - stamp) / duration) | 0;
    if (modifier > 0) {
      if (steps > modifier) {
        value.field14 = 0; value.field1c = (tick + duration) >>> 0; return;
      }
      value.field1c = (tick + duration) >>> 0;
      value.field14 = (modifier - steps) | 0;
      return;
    }
    if (modifier < 0) {
      if (steps > ((-modifier) | 0)) {
        value.field14 = 0; value.field1c = (tick + duration) >>> 0; return;
      }
      value.field14 = (modifier + steps) | 0;
    }
    value.field1c = (tick + duration) >>> 0;
  }
  function assign(destination, source) {
    decay(source);
    const flag = source.flag12;
    destination.flag12 = flag;
    destination.field4 = source.field4;
    if (flag === 0) destination.field8 = source.field8;
    destination.fieldc = source.fieldc;
    destination.flag10 = source.flag10;
    destination.flag11 = source.flag11;
    destination.field14 = source.field14;
    destination.field18 = source.field18;
    return destination;
  }
  function evaluate(index, target, transform) {
    signed(index);
    const local = construct();
    try {
      let personality;
      if (world?.getPetStartupPersonality !== undefined) personality = call('getPetStartupPersonality', target);
      else {
        const state = record(target.execution);
        if (![0x5b7e28, 0x5b88c0, 0x5b92d8].includes(state.field0?.address)) fail('getPetStartupPersonality for virtual2ec');
        personality = state.field3d44; //4cfde0
      }
      if (!personality || typeof personality !== 'object') fail('live Personality owner');
      const personalityHeap = nativeRuntimeMemoryFor(personality);
      const owner = record(personalityHeap ? personalityHeap.readPointer(personality, 0x14) : personality.field14);
      const info = record(record(owner.execution).field4b64);
      const attitudes = info.field5bb84;
      if (attitudes === undefined) fail('explicit attitudes pointer');
      if (nil(attitudes)) {
        const temporary = construct(50);
        assign(local, temporary); temporary.field0 = 0x5b6888;
      } else {
        record(attitudes);
        const heap = nativeRuntimeMemoryFor(attitudes);
        assign(local, valueAt(heap ? heap.readPointer(attitudes, 4) : attitudes.field4, index));
      }
      decay(local);
      const result = transform((signed(local.field4) + signed(local.field14)) | 0);
      local.field0 = 0x5b6888;
      return result;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) local.field0 = 0x5b6888;
      throw error;
    }
  }
  function map(index, first, last) {
    signed(index); signed(first); signed(last);
    return evaluate(index, actor, value => map0To100ToRange(value, first, last));
  }
  // GetTraitValue4b8ca0 receives the target sprite explicitly. It returns the
  // signed sum directly, without Map0To100ToRange's floating-point conversion.
  const value = (index, target = actor) => evaluate(index, target, result => result);
  return { map, value, decay, assign };
}
