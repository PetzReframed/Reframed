import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';

// Goal history vector reserve51d3f0, capacity42e0b0, row construction51d490,
// row deleting destructor51b130 and parameterized row constructor51b150.
const table = Object.freeze({ address: 0x5bf1e4 }), arrays = new WeakMap();
export function nativeGoalHistoryArray(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation;
  if (arrays.has(allocation)) return arrays.get(allocation);
  const views = createNativeHeapRecordViews(memory, allocation);
  if (views.backing.length % 12) throw new Error('Native goal history requires whole rows.');
  const result = Array.from({ length: views.backing.length / 12 }, (_, index) => {
    views.pointers.add(index * 12); return views.record(index * 12, 12);
  });
  Object.defineProperty(result, 'backing', { value: views.backing });
  memory.bindView(result, allocation); arrays.set(allocation, result); return result;
}
export function setNativeGoalHistory(manager, id, time, world) {
  const memory = nativeRuntimeMemoryFor(manager);
  if (!memory) throw new Error('Native goal history requires shared heap manager.');
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== 'function') throw new Error(`Native goal history requires ${name}.`);
    const result = world[name](...args);
    if (result?.then) throw new Error(`Native goal history requires synchronous ${name}.`);
    return result;
  };
  const old = nativeGoalHistoryArray(manager.field168), count = manager.field16c;
  for (let i = 0; i < count; i++) if (old[i].field4 === id) { old[i].field8 = time; return; }
  const required = (count + 1) | 0;
  if (required > manager.field170) {
    const capacity = Math.max(required, (manager.field170 * 2) | 0, 1);
    manager.field170 = capacity;
    const allocation = invoke('allocateNativePetConstruction', (capacity * 12) >>> 0);
    const output = nativeGoalHistoryArray(allocation);
    manager.field168 = output;
    if (count > 0) {
      memory.bytes(output).fill(0, 0, count * 12);
      for (let i = 0; i < count; i++) {
        output[i].field8 = invoke('nextUnixTime', null);
        output[i].field0 = table; output[i].field4 = -1;
        output[i].field8 = invoke('nextUnixTime', null);
      }
      for (let i = 0; i < count; i++) {
        output[i].field4 = old[i].field4; output[i].field8 = old[i].field8;
      }
      for (let i = 0; i < count; i++) {
        if (old[i].field0?.address !== table.address) invoke('destroyNativeGoalHistoryRow', old[i], 0);
        else old[i].field0 = table;
      }
    }
    if (old !== null) invoke('freeNativePetConstruction', old);
  }
  manager.field16c = (manager.field16c + 1) | 0;
  const output = nativeGoalHistoryArray(manager.field168)[manager.field16c - 1];
  output.field4 = id; output.field8 = time; output.field0 = table;
}
