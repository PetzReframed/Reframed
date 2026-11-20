// XBitmap's secondary vtable5a8a54: pixels439410 and release4098f0.
//437d20 reads depth directly (434600/frame0 or its inline equivalent),
// not through the bit-depth virtual. Its destination stride is calculated
// from the SOURCE width; neither an allocation nor a stride virtual is called.
// Overrides/foreign vtables require synchronous lockNativeBitmapPixels(bitmap)
// and unlockNativeBitmapPixels(bitmap), with this=world and live owner records.
export const NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE = Object.freeze({ address: 0x5a8a54 });
const fail = name => { throw new Error(`Native bitmap surface requires ${name}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const unsigned = value => {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail("unsigned DWORD");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
function entry(shared, index) {
  const entries = record(shared).field84;
  if (!Array.isArray(entries) || index >= entries.length || index >= 1048576) fail("allocated bitmap sprite entry");
  return record(entries[index]);
}
function firstFrame(shared) {
  const count = unsigned(record(shared).field88);
  let index = 1;
  while (index < count && unsigned(entry(shared, index).field14) === 0) index++;
  const sprite = entry(shared, index - 1);
  if (index === count && ((unsigned(sprite.field14) + unsigned(sprite.field1c)) >>> 0) === 0) return null;
  return { sprite, frame: (-unsigned(sprite.field14)) >>> 0 };
}

export function createNativeBitmapSurface(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  // Bare codec records historically omit field8; an explicit foreign vtable
  // is never treated as the native implementation.
  const known = bitmap => bitmap.field8 === undefined || bitmap.field8 === NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE;
  function depth(bitmap) {
    switch (signed(record(bitmap).fieldc)) {
      case 2: return signed(record(bitmap.field11c).field8);
      case 1: {
        const selected = firstFrame(bitmap.field148);
        return selected ? signed(selected.sprite.field0) : 0;
      }
      default: return 0;
    }
  }
  function lock(bitmap) {
    record(bitmap);
    if (world?.lockNativeBitmapPixels !== undefined || !known(bitmap)) {
      return pointer(call("lockNativeBitmapPixels", bitmap));
    }
    switch (signed(bitmap.fieldc)) {
      case 2: return pointer(record(bitmap.field11c).fieldc);
      case 1: {
        const selected = firstFrame(bitmap.field148);
        if (!selected || selected.frame >= unsigned(selected.sprite.field1c)) return null;
        const sprite = selected.sprite, descriptors = sprite.field18;
        const offset = Math.imul(selected.frame, 24) >>> 0;
        if (!(descriptors instanceof Uint8Array) || offset + 16 > descriptors.length) fail("in-bounds sprite frame descriptor");
        const start = new DataView(descriptors.buffer, descriptors.byteOffset, descriptors.byteLength).getUint32(offset + 12, true);
        const pixels = pointer(sprite.field8);
        if ((pixels === null || pixels === 0) && start === 0) return pixels;
        if (!(pixels instanceof Uint8Array) || start > pixels.length) fail("in-bounds sprite pixel pointer");
        return pixels.subarray(start);
      }
      default: return null;
    }
  }
  function unlock(bitmap) {
    record(bitmap);
    if (world?.unlockNativeBitmapPixels !== undefined || !known(bitmap)) {
      return call("unlockNativeBitmapPixels", bitmap);
    }
    //4098f0 is a bare RET, independent of the current bitmap kind.
  }
  return { depth, lock, unlock };
}
