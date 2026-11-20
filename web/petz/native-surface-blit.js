import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';

//43e970..43ebcf. Offsets and clipping use wrapped signed DWORD arithmetic.
//The fourth argument is ignored by the native body. GDI is a required platform
//adapter; a successful draw is never inferred from completing the clip math.
export function createNativeSurfaceBlit(world) {
  const fail = name => { throw new Error(`Native surface blit requires ${name}.`); };
  const invoke = (service, name, ...args) => {
    if (typeof service !== 'function') fail(name);
    const result = service.call(world, ...args); if (result?.then) fail(`synchronous ${name}`); return result;
  };
  const call = (name, ...args) => invoke(world[name], name, ...args);
  const global = name => { const value = world[name]; if (value === undefined) fail(name); return value; };
  function state(surface) {
    const memory = nativeRuntimeMemoryFor(surface); if (!memory) fail('actual shared surface');
    const views = createNativeHeapRecordViews(memory, surface); views.pointers.add(0); views.pointers.add(0x9c);
    return views.record(0, 0xa0);
  }
  function blit(source, destination, sourceRect, destinationRect, _ignored) {
    const s = state(source), d = state(destination), memory = nativeRuntimeMemoryFor(source);
    const raw = call('getNativeSurfaceBlitStackBytes', 0x28);
    if (!(raw instanceof Uint8Array) || raw.length !== 0x28) fail('actual40-byte scratch');
    const stack = memory.registerStackStorage(raw), views = createNativeHeapRecordViews(memory, stack);
    const out = views.record(8, 16), input = views.record(0x18, 16);
    try {
      let left = sourceRect.field0, top = sourceRect.field4, right = sourceRect.field8, bottom = sourceRect.fieldc;
      out.field0 = destinationRect.field0; out.field4 = destinationRect.field4;
      out.field8 = destinationRect.field8; out.fieldc = destinationRect.fieldc;
      let x = s.fieldc, y = s.field10;
      left = (left + x) | 0; right = (right + x) | 0; top = (top + y) | 0; bottom = (bottom + y) | 0;
      x = d.fieldc; y = d.field10;
      out.field0 = (out.field0 + x) | 0; out.field4 = (out.field4 + y) | 0;
      out.field8 = (out.field8 + x) | 0; out.fieldc = (out.fieldc + y) | 0;
      if (left < 0) { out.field0 = (out.field0 - left) | 0; left = 0; }
      if (top < 0) { out.field4 = (out.field4 - top) | 0; top = 0; }
      if (right > s.field14) { out.field8 = (out.field8 + ((s.field14 - right) | 0)) | 0; right = s.field14; }
      if (bottom > s.field18) { out.fieldc = (out.fieldc + ((s.field18 - bottom) | 0)) | 0; bottom = s.field18; }
      if (out.field0 < 0) { left = (left - out.field0) | 0; out.field0 = 0; }
      if (out.field4 < 0) { top = (top - out.field4) | 0; out.field4 = 0; }
      if (out.field8 > d.field14) { right = (right + ((d.field14 - out.field8) | 0)) | 0; out.field8 = d.field14; }
      if (out.fieldc > d.field18) { bottom = (bottom + ((d.field18 - out.fieldc) | 0)) | 0; out.fieldc = d.field18; }
      input.field0 = left; input.field4 = top; input.field8 = right; input.fieldc = bottom;
      if (left < right && top < bottom && out.field0 < out.field8 && out.field4 < out.fieldc) {
        let acquired = false, sourceDC;
        if (s.flag4 !== 0) {
          if (d.flag4 !== 0) sourceDC = global('global6626b0');
          else { sourceDC = call('getDC', null); acquired = true; }
        } else sourceDC = global('global6626b4');
        const destinationDC = d.flag4 !== 0 ? global('global6626b0') : s.flag4 !== 0 ? global('global6626b4') : global('global6626b8');
        const select = world.selectObject; //43eb47 retains the import through all four calls
        const oldSource = invoke(select, 'selectObject', sourceDC, s.field9c);
        const oldDestination = invoke(select, 'selectObject', destinationDC, d.field9c);
        call('stretchBlt', destinationDC, out.field0, out.field4,
          (out.field8 - out.field0) | 0, (out.fieldc - out.field4) | 0,
          sourceDC, left, top, (right - left) | 0, (bottom - top) | 0, 0xcc0020);
        invoke(select, 'selectObject', destinationDC, oldDestination);
        invoke(select, 'selectObject', sourceDC, oldSource);
        if (acquired) call('releaseDC', null, sourceDC);
      }
      memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) memory.releaseStackStorage(stack);
      throw error;
    }
  }
  return { blit, hostServices: { blitNativeFramePublicationSurface: blit } };
}
