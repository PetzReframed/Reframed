import { nativeRuntimeSpan } from "../shared/native-runtime-memory.js";
import { nativeMemoryStorageInstalled } from "./native-memory-storage.js";

// XMemory fgets491590..49162d and rewind491630..491638. The length bounds
// source bytes, not output bytes: a full read can write length+1 including NUL.
// CR is skipped only AFTER consuming another byte. Embedded NUL terminates
// only at entry; it is copied in the middle of a line. No lock is taken here.
const fail = name => { throw new Error(`Native memory lines requires ${name}.`); };
const signed = value => { if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD"); return value; };
const byte = (array, index) => {
  if (!(array instanceof Uint8Array) || !Number.isInteger(index) || index < 0 || index >= array.length) fail("allocated byte backing");
  return index;
};
// True when a view's bytes include the record's +14 DWORD.
const overlaps = (view, buffer, at) => view.buffer === buffer && view.byteOffset < at + 4 && at < view.byteOffset + view.byteLength;
export function createNativeMemoryLines() {
  function rewind(memory) { memory.field14 = 0; }
  function read(memory, output, length) {
    output[byte(output, 0)] = 0;
    let cursor = signed(memory.field14), written = 0;
    const size = signed(memory.field8), limit = Math.min((cursor + signed(length)) | 0, size);
    if (limit > signed(memory.field8) || cursor === limit) return null;
    const source = memory.field4;
    if (source[byte(source, cursor)] === 0) return null;
    if (cursor < limit) {
      // Speed pass: an XMemory over its own heap bytes (native-memory-storage,
      // the heap's own byte methods, live) keeps +14 in a local and stores it
      // once, also before any failure, when neither the source nor the output
      // bytes include that DWORD. +14 is only ever cursor's int32 value here,
      // so the bytes, return value and failures are the per-byte loop's.
      if (ArrayBuffer.isView(memory) && nativeMemoryStorageInstalled(memory) && nativeRuntimeSpan(memory)
        && !overlaps(source, memory.buffer, memory.byteOffset + 20) && !overlaps(output, memory.buffer, memory.byteOffset + 20)) {
        const start = cursor, sourceLength = source.length, outputLength = output.length;
        let stored = cursor;
        try {
          for (;;) {
            if (cursor >= sourceLength) fail("allocated byte backing");
            const value = source[cursor];
            if (written >= outputLength) fail("allocated byte backing");
            output[written++] = value;
            stored = (stored + 1) | 0;
            cursor++;
            if (cursor !== size || cursor !== sourceLength) {
              if (cursor >= sourceLength) fail("allocated byte backing");
              if (source[cursor] === 13) { cursor++; stored = (stored + 1) | 0; }
            }
            if (value === 10 || stored >= limit) break;
          }
        } finally {
          if (cursor !== start) memory.field14 = stored;
        }
      } else for (;;) {
        const value = source[byte(source, cursor)];
        output[byte(output, written++)] = value;
        memory.field14 = (signed(memory.field14) + 1) | 0;
        cursor++;
        //4915e7/49160e peek before the native length check. An unterminated
        //final line reaches one byte past its exact XMemory allocation. Avoid
        //that overread only at the declared and physical end; short backing
        //still fails, and an allocated CR beyond the logical limit still skips.
        if (cursor !== size || cursor !== source.length) {
          const next = source[byte(source, cursor)];
          if (next === 13) { cursor++; memory.field14 = (signed(memory.field14) + 1) | 0; }
        }
        if (value === 10 || signed(memory.field14) >= limit) break;
      }
    }
    output[byte(output, written)] = 0;
    return output;
  }
  return { read, rewind };
}
