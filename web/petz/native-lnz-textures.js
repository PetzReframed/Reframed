import { createNativeTextureOwnership, NATIVE_TEXTURE_VTABLE } from "./native-texture-ownership.js";
import { createNativeLnzTextureRows } from "./native-lnz-texture-row.js";
import { nativeLnzPointerVector } from "./native-lnz-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Texture-list producer46dfc0, iterator433050, reserve42c550 and probe4922e0.
// populate is ONLY the reached [Texture List] branch470693..4706b6, after
// the upstream parser has selected that section. It is not LnZ construction.
// load(section, vector, libraries) also serves the other native callers.
// section.field17c is the actual cursor: field10 points to {field4: line
// pointers, field8: count}; field14 is its current index. Lines are NUL bytes.
//
// Optional synchronous CRT override (this=world):
// readNativeLnzTextureRow(line, row) constructs/retains the istrstream and
// writes row.path (NUL bytes), row.mode (signed int), row.end (boolean).
// It performs >>path >>mode, _strnicmp(path,"end",3); unless end, ws, optional
// >>width, ws, optional >>char/putback when char!=',', then >>height.
// row.width/height start at 256. Without an override native-lnz-texture-row
// supplies the traced legacy CRT scanner, requiring an explicit C locale.
// destroyNativeLnzTextureRow(row) destroys istrstream then ios, after use;
// failed reader construction must unwind its own partially built stream.
// reportNativeLnzTextureLoadFailure(0x40,0x640c6c,path) is printf4098f0.
// All allocator/library/cache/image services reuse texture-ownership's ABI.
// Optional lockNativeTexturePixels/unlockNativeTexturePixels dispatch virtual
// +4/+8; unknown vtables require them. Only nativeCode exceptions are caught
// by probe4922e0, publishing previousCode then zeroing code in the live
// getRawMemoryErrorState(). Contract failures never become missing textures.
// Optional pointerView/pointerOwner adapt generic byte allocations to live
// pointer slots and back to their original malloc owner. Clothing supplies
// these at its known texture-vector callsite; allocation size never selects a type.
const fail = name => { throw new Error(`Native LnZ textures requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const slot = (backing, index) => {
  if (!Array.isArray(backing) || index < 0 || index >= backing.length || index >= 1048576) fail("allocated pointer slot");
  return index;
};
const path = value => {
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL-terminated path/line bytes");
  return value;
};

export function createNativeLnzTextures(world, { pointerView = nativeLnzPointerVector, pointerOwner = value => value } = {}) {
  const ownership = createNativeTextureOwnership(world);
  const rows = createNativeLnzTextureRows(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function nextLine(cursor) {
    const lines = pointer(record(cursor).field10);
    if (nil(lines)) return null;
    const index = signed(cursor.field14);
    if (index >= signed(record(lines).field8)) return null;
    const line = pointer(lines.field4[slot(lines.field4, index)]);
    if (nil(line) || path(line)[0] === 0) return null;
    cursor.field14 = (index + 1) | 0;
    return line;
  }
  function initialize(backing, start, count) {
    for (let i = 0; i < count; i++) backing[slot(backing, start + i)] = 0;
    for (let i = 0; i < count; i++) backing[slot(backing, start + i)] = null;
  }
  function reserve(vector, requested) {
    const capacity = signed(vector.field8);
    if (requested <= capacity) return;
    const old = pointer(vector.field0), grown = Math.max(requested, 1, (capacity * 2) | 0);
    vector.field8 = grown;
    const allocated = pointer(call("allocateNativePetConstruction", (grown * 4) >>> 0));
    const initialCount = signed(vector.field4);
    vector.field0 = nativeRuntimeMemoryFor(allocated) ? nativeLnzPointerVector(allocated) : allocated;
    if (initialCount !== 0) initialize(pointerView(allocated), 0, initialCount >>> 0);
    const count = signed(vector.field4), destination = vector.field0;
    for (let i = 0; i < count; i++) ownership.copySlot(pointerView(destination), i, pointerView(old), i);
    const deletedCount = signed(vector.field4) >>> 0;
    for (let i = 0; i < deletedCount; i++) ownership.clearSlot(pointerView(old), i);
    if (!nil(old)) call("freeNativePetConstruction", pointerOwner(old));
  }
  function probe(texture) {
    try {
      if (world?.lockNativeTexturePixels === undefined && record(texture).field0 === NATIVE_TEXTURE_VTABLE) {
        ownership.lockPixels(texture);
      } else call("lockNativeTexturePixels", record(texture));
      if (world?.unlockNativeTexturePixels === undefined && record(texture).field0 === NATIVE_TEXTURE_VTABLE) {
        ownership.unlockPixels(texture);
      } else call("unlockNativeTexturePixels", record(texture));
      return true;
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      const state = record(call("getRawMemoryErrorState"));
      state.previousCode = signed(state.code);
      state.code = 0;
      return false;
    }
  }
  function load(section, vector, libraries, coat = false) {
    record(vector);
    const previous = pointer(vector.field0), count = signed(vector.field4) >>> 0;
    for (let i = 0; i < count; i++) ownership.clearSlot(pointerView(previous), i);
    vector.field4 = 0;
    const cursor = record(record(section).field17c);
    const rowStack = {};
    for (let line = nextLine(cursor); line !== null; line = nextLine(cursor)) {
      const row = { width: 256, height: 256 };
      const builtInReader = world?.readNativeLnzTextureRow === undefined;
      if (builtInReader) rows.read(line, row, rowStack);
      else call("readNativeLnzTextureRow", line, row);
      const destroyRow = () => {
        if (builtInReader && world?.destroyNativeLnzTextureRow === undefined) rows.destroy(row);
        else call("destroyNativeLnzTextureRow", row);
      };
      const end = row.end;
      let temporary = null, ownsTemporary = false;
      try {
        if (typeof end !== "boolean") fail("CRT end-prefix result");
        if (!end) {
          const mode = signed(row.mode), flag = Number(mode > 0);
          const color = mode <= 1 ? -1 : mode >= 10 && mode < 150 ? Math.trunc((mode - 10) / 10) : 0;
          const allocation = pointer(call("allocateNativePetConstruction", 0x144));
          if (!nil(allocation)) {
            try {
              temporary = ownership.constructSource(allocation, libraries, path(row.path),
                signed(row.width), signed(row.height), flag, color, coat);
            } catch (error) {
              if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocation);
              throw error;
            }
          }
          if (!probe(temporary)) {
            call("reportNativeLnzTextureLoadFailure", 0x40, 0x640c6c, record(temporary).field18);
            ownership.destroy(temporary, 1);
            temporary = null;
          }
          ownsTemporary = true;
          reserve(vector, (signed(vector.field4) + 1) | 0);
          const next = (signed(vector.field4) + 1) | 0, allocated = vector.field0;
          vector.field4 = next;
          const backing = pointerView(allocated);
          initialize(backing, next - 1, 1);
          ownership.copySlot(backing, next - 1, [temporary], 0);
          ownsTemporary = false;
          if (!nil(temporary)) ownership.destroy(temporary, 1);
        }
      } catch (error) {
        if (!Number.isInteger(error?.nativeCode)) throw error;
        if (ownsTemporary && !nil(temporary)) ownership.destroy(temporary, 1);
        destroyRow();
        throw error;
      }
      destroyRow();
      if (end) break;
    }
  }
  function populate(lnz, section) {
    record(lnz);
    load(section, record(lnz.field8cc), pointer(lnz.field8b8), true);
    lnz.field8d8 = signed(record(lnz.field8cc).field4);
  }
  function copy(destination, source) {
    const input = record(source.field8cc), output = record(destination.field8cc), count = signed(input.field4);
    reserve(output, count);
    const previous = signed(output.field4);
    if (count > previous) initialize(pointerView(output.field0), previous, count - previous);
    else if (count < previous) {
      const removedAllocation = output.field0;
      for (let i = count; i < previous; i++) ownership.clearSlot(pointerView(removedAllocation), i);
    }
    output.field4 = count;
    const sourceAllocation = input.field0, destinationAllocation = output.field0;
    for (let i = 0; i < count; i++) ownership.copySlot(pointerView(destinationAllocation), i, pointerView(sourceAllocation), i);
    destination.field8d8 = signed(source.field8d8);
  }
  return { load, populate, copy };
}
