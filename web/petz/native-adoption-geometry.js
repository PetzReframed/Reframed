import { createNativeFilmstripFrames } from './native-filmstrip-frames.js';
import { createNativeAlpoDrawPoint } from './native-alpo-draw-point.js';
import { createNativeAdoptionDoor } from './native-adoption-door.js';
import { isNativeAdoptionSpriteTable } from './native-adoption-sprite-construction.js';

// Sprite_Adpt4ddbb0..4ddd6d. The four button frame offsets are low WORDs;
// both icon rectangles intentionally use CatF's first frame, regardless of
// its selected frame. Local rectangles are fully written before use.
export function createNativeAdoptionGeometry(world) {
  const frames = createNativeFilmstripFrames(world);
  const fail = name => { throw new Error(`Native adoption geometry requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  function invoke(actor, slot, ...args) {
    const table = actor.execution.field0;
    if (world.invokeNativeAdoptionGeometryVirtual !== undefined)
      return call('invokeNativeAdoptionGeometryVirtual', actor, table, slot, ...args);
    if (isNativeAdoptionSpriteTable(table)) {
      if (slot === 0x238) return actor.execution.flag3bcc;
      if (slot === 0x23c) { actor.execution.flag3bcc = Number(args[0]) & 255; return; }
    }
    if (table?.address === 0x5bad18) {
      if (slot === 0x2c) return createNativeAlpoDrawPoint(actor, world).setDrawRect(...args);
      if (slot === 0x1ac) return createNativeAdoptionDoor(world).updateGeometry(actor, ...args);
    }
    fail(`captured actor table/slot ${slot.toString(16)}`);
  }
  function iconBounds(strip) {
    const table = strip.field8, output = {};
    if (world.getNativeAdoptionIconBounds !== undefined)
      return call('getNativeAdoptionIconBounds', strip, table, output);
    if (table?.address !== 0x5a8a54) fail('captured XBitmap secondary bounds');
    // Secondary+c439490 uses frame zero, not Filmstrip.field112.
    if (strip.fieldc === 1) return frames.rectangle(strip, output, 0);
    if (strip.fieldc === 2) {
      const dib = strip.field11c;
      return { field0: 0, field4: 0, field8: dib.field4, fieldc: dib.field0 };
    }
    const bytes = call('getNativeAdoptionIconBoundsStackBytes', 0x20);
    if (!(bytes instanceof Uint8Array) || bytes.length !== 0x20) fail('actual32-byte bounds scratch');
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (const offset of [0, 4, 8, 12]) output[`field${offset.toString(16)}`] = data.getInt32(offset, true);
    return output;
  }
  function store(state, offset, rect) {
    for (const field of [0, 8, 4, 12])
      state[`field${(offset + field).toString(16)}`] = rect[`field${field.toString(16)}`];
  }
  const globalOffset = name => { const value = world[name]; return value === undefined ? 5 : value; };
  function update(actor, force) {
    if (!(Number(invoke(actor, 0x238)) & 255) && !(Number(force) & 255)) return;
    invoke(actor, 0x23c, 0);
    const s = actor.execution;
    for (const [i, name] of ['ButtA', 'ButtB', 'ButtC', 'ButtD'].entries()) {
      const first = frames.find(s.field3c24, name);
      const offset = s[`field${(0x3cb0 + i * 4).toString(16)}`];
      const index = ((first + offset) << 16) >> 16;
      store(s, 0x3c60 + i * 16, frames.rectangle(s.field3c24, {}, index));
    }
    world.nativeAdoptionRehome?.layout(s); // port addition: Rehome a Pet narrows Go To (native-adoption-rehome.js)
    for (const [i, name] of ['IconA', 'IconB'].entries()) {
      const offset = 0x3cc4 + i * 16;
      store(s, offset, iconBounds(s.field3d08));
      const index = frames.find(s.field3c24, name);
      const anchor = frames.rectangle(s.field3c24, {}, index);
      const dx = (anchor.field0 - s[`field${offset.toString(16)}`]) | 0;
      const dy = (anchor.field4 - s[`field${(offset + 4).toString(16)}`]) | 0;
      for (const field of [0, 4, 8, 12]) {
        const key = `field${(offset + field).toString(16)}`;
        s[key] = (s[key] + (field & 4 ? dy : dx)) | 0;
      }
      // In the restored artwork IconA and IconB already mark the full inset.
      if (world.restoredRoomSet?.['Adoption Center']) continue;
      //4ddcc3..4ddcf6 captures right before the left store and bottom before
      //the right store. Each global is reloaded at its actual native point.
      const xFirst = globalOffset('global64a3e0');
      const left = s[`field${offset.toString(16)}`], right = s[`field${(offset + 8).toString(16)}`];
      s[`field${offset.toString(16)}`] = (left + xFirst) | 0;
      const yFirst = globalOffset('global64a3e4');
      s[`field${(offset + 4).toString(16)}`] = (s[`field${(offset + 4).toString(16)}`] + yFirst) | 0;
      const xSecond = globalOffset('global64a3e0'), bottom = s[`field${(offset + 12).toString(16)}`];
      s[`field${(offset + 8).toString(16)}`] = (right + xSecond) | 0;
      const ySecond = globalOffset('global64a3e4');
      s[`field${(offset + 12).toString(16)}`] = (bottom + ySecond) | 0;
    }
    const strip = s.field3d1c.execution.field3c24;
    const rectangle = frames.rectangle(strip, {}, strip.field112);
    invoke(s.field3d1c, 0x2c, rectangle);
    invoke(s.field3d1c, 0x1ac, 0);
  }
  return { update, hostServices: { updateNativeAdoptionGeometry: update } };
}
