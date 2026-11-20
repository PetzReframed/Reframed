import { createNativeHeapRecordViews } from "./native-actor-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// LoadScripts47d910 and action consumers480860/47f810 share 32-byte rows.
// These views alias the original allocation; they neither copy nor initialize it.
const views = new WeakMap();
// The loader copies a DWORD at+10, while actionStart/reset read only its low
// signed WORD. Keep the upper two bytes intact in the canonical record.
export function nativeScriptActionWord(record, offset) {
  const memory = nativeRuntimeMemoryFor(record);
  if (!memory) return record[`field${offset.toString(16)}`];
  const bytes = memory.bytes(record, offset, 2);
  return new DataView(bytes.buffer, bytes.byteOffset, 2).getInt16(0, true);
}
export function nativeScriptActionRecords(allocation) {
  if (allocation === null || allocation === 0 || Array.isArray(allocation)) return allocation;
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation; // Explicit legacy record fixtures keep their consumer validation.
  memory.bytes(allocation);
  if (views.has(allocation)) return views.get(allocation);
  const { record, backing } = createNativeHeapRecordViews(memory, allocation);
  if (backing.length % 32) throw new Error("Native script actions require 32-byte action records.");
  const result = Array.from({ length: backing.length / 32 }, (_, index) =>
    record(index * 32, 32, { words: [20, 22, 24, 26] }));
  memory.bindView(result, allocation);
  views.set(allocation, result);
  return result;
}
