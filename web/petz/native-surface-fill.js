import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';

//43f230..43f500. Palette COLORREF, GDI object ownership, the extra bottom/right
//pixel and live DC reloads are intentional. Actual graphics APIs stay supplied
//by the platform; this native body does not claim canvas or pixel output itself.
export function createNativeSurfaceFill(world) {
  const fail = name => { throw new Error(`Native surface fill requires ${name}.`); };
  const invoke = (service, name, ...args) => {
    if (typeof service !== 'function') fail(name);
    const value = service.call(world, ...args); if (value?.then) fail(`synchronous ${name}`); return value;
  };
  const call = (name, ...args) => invoke(world[name], name, ...args);
  const global = name => { const value = world[name]; if (value === undefined) fail(name); return value; };
  const nil = value => value === null || value === 0;
  function fill(surface, rectangle, index) {
    const memory = nativeRuntimeMemoryFor(surface); if (!memory) fail('shared surface');
    const views = createNativeHeapRecordViews(memory, surface);
    for (const n of [0x9c, 0xa0, 0xa8]) views.pointers.add(n);
    const s = views.record(0, 0xac);
    const raw = call('getNativeSurfaceFillStackBytes', 12);
    if (!(raw instanceof Uint8Array) || raw.length !== 12) fail('actual12-byte scratch');
    const stack = memory.registerStackStorage(raw);
    try {
      const palette = global('global662cb0'), bytes = nativeRuntimeMemoryFor(palette)?.bytes(palette);
      if (!bytes) fail('shared BITMAPINFO palette');
      // 662cb0's colour table (+0x28) is the game palette 662cd8 itself; the port keeps
      // that table as global662cd8, so its colours are read there when the world has it.
      const table = world.global662cd8 === undefined ? null : nativeRuntimeMemoryFor(world.global662cd8)?.bytes(world.global662cd8) ?? world.global662cd8;
      const data = table ? new DataView(table.buffer, table.byteOffset, table.byteLength) : new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), offset = ((table ? 0 : 40) + Math.imul(index, 4)) | 0;
      const red = data.getUint8(offset + 2), green = data.getUint8(offset + 1), blue = data.getUint8(offset);
      let color = red | (green << 8) | (blue << 16);
      if (call('getShell').field298 <= 8) color |= 0x02000000;
      const brush = call('createSolidBrush', color);
      if (nil(brush)) {
        const state = call('getRawMemoryErrorState'); state.parameter = 'CreateSolidBrush'; state.code = 2;
        call('reportRawMemoryDiagnostic', 0x63ac58, 0x63e49c, 0x4ca, 2);
        throw Object.assign(new Error(`Native surface brush failed (${state.code}).`), { nativeCode: state.code, code: state.code, parameter: state.parameter });
      }
      const screen = s.flag4 !== 0, dcName = screen ? 'global6626b0' : 'global6626b8';
      //Native captures SelectObject once after the first bitmap/DC arguments.
      const bitmap = screen ? brush : s.field9c, firstDC = global(dcName), select = world.selectObject;
      const selected = (...args) => invoke(select, 'selectObject', ...args);
      const original = selected(firstDC, bitmap);
      function paint() {
        const x = s.fieldc, y = s.field10;
        const bottom = (rectangle.fieldc + y + 1) | 0, right = (rectangle.field8 + x + 1) | 0;
        const top = (rectangle.field4 + y) | 0, left = (rectangle.field0 + x) | 0;
        call('rectangle', global(dcName), left, top, right, bottom);
      }
      function brushPass(oldBitmap) {
        const oldBrush = selected(global(dcName), brush);
        const pen = call('getStockObject', 8), oldPen = selected(global(dcName), pen);
        paint();
        selected(global(dcName), oldPen); selected(global(dcName), oldBrush); selected(global(dcName), oldBitmap);
      }
      if (screen) {
        const pen = call('getStockObject', 8), oldPen = selected(global(dcName), pen);
        paint(); selected(global(dcName), oldPen); selected(global(dcName), original);
      } else {
        brushPass(original);
        const secondary = s.fielda0;
        if (!nil(secondary) && !nil(s.fielda8)) brushPass(selected(global(dcName), secondary));
      }
      call('deleteObject', brush);
      memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) memory.releaseStackStorage(stack);
      throw error;
    }
  }
  return { fill, hostServices: { fillNativeSurface43f230: fill } };
}
