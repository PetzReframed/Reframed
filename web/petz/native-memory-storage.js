import { nativeRuntimeMemoryFor, nativeRuntimeSpan } from "../shared/native-runtime-memory.js";

// XMemory's 32-byte layout over the runtime's actual allocation. Installing
// aliases writes no constructor values and preserves receiver/free identity.
// Legacy explicit record receivers remain unchanged. Pointer tokens and byte
// copies use the same shared heap as actors, resource libraries and vectors.
// Installed receivers, each with the span its accessors read (or null).
const installed = new WeakMap();
// Whether nativeMemoryStorage installed its fields on receiver.
export const nativeMemoryStorageInstalled = receiver => installed.has(receiver);
// The span an installed receiver's field accessors read while it is direct()
// (see below), or null: a DWORD-aligned base allocation of its heap.
export const nativeMemoryStorageSpan = receiver => installed.get(receiver) ?? null;
export function nativeMemoryStorage(receiver) {
  const heap = nativeRuntimeMemoryFor(receiver);
  if (!heap || installed.has(receiver)) return receiver;
  const backing = heap.bytes(receiver);
  if (backing.byteLength < 32) throw new Error("Native XMemory storage requires 32 allocated bytes.");
  // bytes(receiver) is checked on every access; a DataView is made only
  // when it returns a different byte view than last time.
  let viewed = null, view = null;
  const data = () => {
    const bytes = heap.bytes(receiver);
    if (bytes !== viewed) { view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); viewed = bytes; }
    return view;
  };
  // While the heap's byte and pointer methods are its own (span.direct()), a
  // DWORD-aligned base allocation's field reads and scalar writes are the
  // span's: heap.bytes(receiver) is the freed check (span.access(), the same
  // failure) and the allocation's own bytes, and heap.readPointer(receiver,
  // offset) at an aligned in-range offset is the token lookup of its DWORD.
  const found = nativeRuntimeSpan(receiver), span = found !== null && found.bytes === receiver && !(found.bytes.byteOffset & 3) ? found : null;
  // Each field's accessors are made for its kind (and for whether there is a
  // span), with the branches the shared accessor took for that kind.
  const pointerGet = offset => span !== null ? () => {
    if (span.direct()) { if (span.life.freed) span.access(); return span.resolvePointer(span.data.getUint32(offset, true)); }
    return heap.readPointer(receiver, offset);
  } : () => heap.readPointer(receiver, offset);
  const byteGet = offset => span !== null ? () => {
    if (span.direct()) { if (span.life.freed) span.access(); return span.data.getUint8(offset); }
    return data().getUint8(offset);
  } : () => data().getUint8(offset);
  const wordGet = offset => span !== null ? () => {
    if (span.direct()) { if (span.life.freed) span.access(); return span.data.getInt32(offset, true); }
    return data().getInt32(offset, true);
  } : () => data().getInt32(offset, true);
  const pointerSet = offset => value => { heap.writePointer(receiver, offset, value); };
  const byteSet = offset => span !== null ? value => {
    if (span.direct()) { if (span.life.freed) span.access(); span.data.setUint8(offset, value); }
    else data().setUint8(offset, value);
  } : value => { data().setUint8(offset, value); };
  const wordSet = offset => span !== null ? value => {
    if (span.direct()) { if (span.life.freed) span.access(); span.data.setInt32(offset, value, true); }
    else data().setInt32(offset, value, true);
  } : value => { data().setInt32(offset, value, true); };
  for (const [name, offset, kind] of [["field0",0,"word"],["field4",4,"pointer"],
    ["field8",8,"word"],["fieldc",12,"word"],["field10",16,"byte"],
    ["field14",20,"word"],["field18",24,"pointer"],["field1c",28,"pointer"]]) {
    Object.defineProperty(receiver, name, { configurable: true, enumerable: true,
      get: kind === "pointer" ? pointerGet(offset) : kind === "byte" ? byteGet(offset) : wordGet(offset),
      set: kind === "pointer" ? pointerSet(offset) : kind === "byte" ? byteSet(offset) : wordSet(offset),
    });
  }
  Object.defineProperty(receiver, "pointerToken", { configurable: true, get: () => heap.token(receiver) });
  installed.set(receiver, span);
  return receiver;
}
