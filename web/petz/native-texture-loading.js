import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeTextureBitmapBase } from "./native-texture-bitmap-base.js";

// Complete source4919a0, including its typed handler after the normal return.
// Bitmap codecs/drawing remain explicit in native-texture-bitmap-base.js.
// The tiling bounds are inclusive. Offset arithmetic and final bitmap deletion
// are outside the initial ErrorType catch; no universal cleanup/finally.
const fail = name => { throw new Error(`Native texture loading requires ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const difference = (right, left) => (signed(right) - signed(left)) | 0;
function divide(numerator, denominator) {
  if (denominator === 0 || (numerator === -2147483648 && denominator === -1)) fail("valid x86 signed division");
  return Math.trunc(numerator / denominator);
}

export function createNativeTextureLoading(world) {
  const memory = createNativeRawMemory(world), bitmaps = createNativeTextureBitmapBase(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function load(data, texture) {
    record(data);
    const path = data.field24;
    call("reportRawMemoryDiagnostic", 0x644ee4, path);
    data.field180 = -1; data.field17c = -1;
    let bitmap = null;
    try {
      const allocation = pointer(call("allocateNativePetConstruction", 0x150));
      if (!nil(allocation)) {
        try { bitmap = bitmaps.construct(allocation, pointer(data.field150)); }
        catch (error) {
          if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocation);
          throw error;
        }
      }
      const trial = world.trialTexturePath;
      bitmaps.load(bitmap, path, 1, 1, 1, trial ? trial(path) : world.localTexturePath?.(path), Boolean(trial));
      const area = {};
      bitmaps.rectangle(bitmap, area);
      // Cropping an entirely transparent pattern leaves no tile. Let the
      // texture-list probe skip it through the usual bitmap error path.
      if (area.field8 === area.field0 && area.fieldc === area.field4) {
        const state = record(call("getRawMemoryErrorState"));
        state.code = 9; state.parameter = "(Empty texture)";
        throw Object.assign(new Error(state.parameter), { nativeCode: state.code });
      }
      const size = Math.imul(difference(data.field1c, data.field14), signed(data.field20));
      const source = record(data.field134);
      if (world?.allocateRawMemory === undefined && source.field0 === NATIVE_RAW_MEMORY_VTABLE) {
        memory.allocate(source, size, 2);
      } else call("allocateRawMemory", source, size, 2);
      memory.lock(source, 0, 0);
      let steps = 0;
      while (signed(area.field4) <= signed(data.field1c)) {
        while (signed(area.field0) <= signed(data.field18)) {
          if (++steps > 1048576) fail("terminating bitmap tiling");
          bitmaps.draw(bitmap, 0, texture, area, null, -1);
          const width = difference(area.field8, area.field0);
          if (width <= 0) fail("positive bitmap tile width");
          area.field0 = (signed(area.field0) + width) | 0;
          area.field8 = (signed(area.field8) + width) | 0;
        }
        const height = difference(area.fieldc, area.field4);
        if (height <= 0) fail("positive bitmap tile height");
        area.field4 = (signed(area.field4) + height) | 0;
        area.field8 = difference(area.field8, area.field0);
        area.field0 = 0;
        area.fieldc = (signed(area.fieldc) + height) | 0;
      }
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (!nil(bitmap)) bitmaps.destroy(bitmap, 1);
      const source = record(data.field134);
      if (world?.freeRawMemory === undefined && source.field0 === NATIVE_RAW_MEMORY_VTABLE) memory.free(source);
      else call("freeRawMemory", source);
      const state = record(call("getRawMemoryErrorState"));
      call("reportRawMemoryDiagnostic", 0x63ac58, 0x644e30, 0x74, state.code);
      const live = record(call("getRawMemoryErrorState"));
      const raised = new Error(`Native texture source failed (${live.code}): ${live.parameter}`);
      raised.code = raised.nativeCode = live.code; raised.parameter = live.parameter;
      throw raised;
    }
    const temporary = {};
    const extent = vertical => vertical ? difference(data.field1c, data.field14) : difference(data.field18, data.field10);
    const tileSize = (area, vertical) => vertical ? difference(area.fieldc, area.field4) : difference(area.field8, area.field0);
    for (const vertical of [false, true]) {
      const area = record(bitmaps.rectangle(bitmap, temporary));
      const count = divide(extent(vertical), tileSize(area, vertical));
      let offset;
      if (count >= 2 && Math.imul(tileSize(record(bitmaps.rectangle(bitmap, temporary)), vertical), count) === extent(vertical)) {
        const rectangle = record(bitmaps.rectangle(bitmap, vertical ? {} : temporary));
        offset = Math.imul(tileSize(rectangle, vertical), Math.trunc(count / 2));
      } else {
        const rectangle = record(bitmaps.rectangle(bitmap, temporary));
        const size = tileSize(rectangle, vertical), length = extent(vertical);
        call("reportRawMemoryDiagnostic", vertical ? 0x644e5c : 0x644ea0, data.field24, size, length);
        offset = Math.trunc(extent(vertical) / 2);
      }
      data[vertical ? "field180" : "field17c"] = offset;
    }
    if (!nil(bitmap)) bitmaps.destroy(bitmap, 1);
  }
  return { load };
}
