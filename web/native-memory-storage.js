import { nativeRuntimeMemoryFor, nativeRuntimeSpan } from "./native-runtime-memory.js";

// XMemory's 32-byte layout over the runtime's actual allocation. Installing
// aliases writes no constructor values and preserves receiver/free identity.
// Legacy explicit record receivers remain unchanged. Pointer tokens and byte
// copies use the same shared heap as actors, resource libraries and vectors.
const installed = new WeakSet();
// Whether nativeMemoryStorage installed its fields on receiver.
export const nativeMemoryStorageInstalled = receiver => installed.has(receiver);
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
  for (const [name, offset, kind] of [["field0",0,"word"],["field4",4,"pointer"],
    ["field8",8,"word"],["fieldc",12,"word"],["field10",16,"byte"],
    ["field14",20,"word"],["field18",24,"pointer"],["field1c",28,"pointer"]]) {
    Object.defineProperty(receiver, name, { configurable: true, enumerable: true,
      get: () => {
        if (span !== null && span.direct()) {
          if (span.life.freed) span.access();
          return kind === "pointer" ? span.resolvePointer(span.data.getUint32(offset, true))
            : kind === "byte" ? span.data.getUint8(offset) : span.data.getInt32(offset, true);
        }
        return kind === "pointer" ? heap.readPointer(receiver, offset)
          : kind === "byte" ? data().getUint8(offset) : data().getInt32(offset, true);
      },
      set: value => {
        if (kind === "pointer") heap.writePointer(receiver, offset, value);
        else if (span !== null && span.direct()) {
          if (span.life.freed) span.access();
          if (kind === "byte") span.data.setUint8(offset, value); else span.data.setInt32(offset, value, true);
        } else if (kind === "byte") data().setUint8(offset, value);
        else data().setInt32(offset, value, true);
      },
    });
  }
  Object.defineProperty(receiver, "pointerToken", { configurable: true, get: () => heap.token(receiver) });
  installed.add(receiver);
  return receiver;
}
