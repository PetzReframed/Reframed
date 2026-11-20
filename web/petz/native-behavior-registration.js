import { getNativeGoalRegistry, getNativePlanRegistry, getNativeActionRegistry } from './native-behavior-registry.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';

// RegisterGoal50be90..50bf5d, RegisterPlan50bf60..50c02b and
// RegisterState50c030..50c0fd. Existing vectors remain the only global owners.
// Plan compares the actual name POINTER, never its text. Duplicate registration
// neither clones nor replaces the existing library. Count is captured for the
// search, then reread after clone and after any capacity allocation callback.
export function createNativeBehaviorRegistration(world, invokeDescriptor) {
  const fail = name => { throw new Error(`Native behavior registration requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  const invoke = (receiver, slot, ...args) => {
    const value = invokeDescriptor ? invokeDescriptor(receiver, slot, ...args)
      : call('callNativeBehaviorDescriptorVirtual', receiver, slot, ...args);
    if (value?.then) fail('synchronous descriptor virtual');
    return value;
  };
  const word = value => value & 65535;
  function reserve(vector, capacity) {
    const old = vector.field0;
    vector.field8 = capacity;
    const allocation = call('allocateNativePetConstruction', Math.imul(capacity, 4) >>> 0);
    const memory = nativeRuntimeMemoryFor(allocation);
    if (!memory) fail('shared heap registry pointer allocation');
    memory.bytes(allocation).fill(0); // PetzNew463ff0, before publishing storage
    vector.field0 = memory.pointerWords(allocation);
    const zeroCount = vector.field4, storage = vector.field0;
    for (let i = 0; i < zeroCount; i++) storage[i] = null;
    const copyCount = vector.field4, destination = vector.field0;
    for (let i = 0; i < copyCount; i++) destination[i] = old[i];
    if (old !== null) call('freeNativePetConstruction', old);
  }
  function register(kind, source, library) {
    const vector = kind === 'goal' ? getNativeGoalRegistry(world) : kind === 'plan'
      ? getNativePlanRegistry(world) : getNativeActionRegistry(world);
    const count = vector.field4;
    const first = count > 0 ? kind === 'goal' ? source.field24 : kind === 'plan' ? source.field10 : word(source.field10) : undefined;
    const entries = count > 0 ? vector.field0 : null;
    for (let index = 0; index < count; index++) {
      const current = entries[index];
      if (kind === 'goal' && first === current.field24 && word(source.field28) === word(current.field28)) return index;
      if (kind === 'plan' && first === current.field10 && source.field8 === current.field8) return index;
      if (kind === 'state' && first === word(current.field10) && source.fieldc === current.fieldc) return index;
    }
    const cloned = invoke(source, 8);
    const required = (vector.field4 + 1) | 0;
    if (required > vector.field8) reserve(vector, Math.max(1, (vector.field8 * 2) | 0, required));
    const next = (vector.field4 + 1) | 0, storage = vector.field0;
    vector.field4 = next;
    storage[next - 1] = null;
    storage[next - 1] = cloned;
    const index = (vector.field4 - 1) | 0;
    cloned[kind === 'goal' ? 'field20' : kind === 'plan' ? 'fieldc' : 'field8'] = index;
    const previous = cloned.field4;
    if (previous !== null && previous !== 0) { call('deleteRawMemoryLibrary', previous, 1); cloned.field4 = null; }
    cloned.field4 = library === null || library === 0 ? null : call('getRawMemoryLibrary', library);
    return index;
  }
  return { registerGoal: (source, library) => register('goal', source, library),
    registerPlan: (source, library) => register('plan', source, library),
    registerState: (source, library) => register('state', source, library) };
}
