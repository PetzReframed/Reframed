import { allocateNativeAutomaticBytes, nativeRuntimeMemoryFor, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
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
  function directSpan(surface) {
    const span = nativeRuntimeSpan(surface);
    return span !== null && span.direct() && span.length >= 0xa0 && !((span.bytes.byteOffset + span.offset) & 3) ? span : null;
  }
  function readFlag4(span, record, surface) {
    if (span === null) return record.flag4;
    if (span.life.freed) span.access();
    return span.direct() ? span.bytes[span.offset + 4] : span.memory.bytes(surface)[4];
  }
  function readField9c(span, record, surface) {
    if (span === null) return record.field9c;
    if (span.life.freed) span.access();
    return span.direct() ? span.resolvePointer(span.data.getUint32(span.offset + 0x9c, true)) : span.memory.readPointer(surface, 0x9c);
  }
  function blit(source, destination, sourceRect, destinationRect, _ignored) {
    const sSpan = directSpan(source), s = sSpan === null ? state(source) : null;
    const dSpan = directSpan(destination), d = dSpan === null ? state(destination) : null;
    const memory = sSpan !== null ? sSpan.memory : nativeRuntimeMemoryFor(source);
    const provide = world.getNativeSurfaceBlitStackBytes;
    if (typeof provide !== 'function') fail('getNativeSurfaceBlitStackBytes');
    const deferred = provide === allocateNativeAutomaticBytes ? Uint8Array : null;
    let stack = null;
    if (deferred === null) {
      const raw = provide.call(world, 0x28);
      if (raw?.then) fail('synchronous getNativeSurfaceBlitStackBytes');
      if (!(raw instanceof Uint8Array) || raw.length !== 0x28) fail('actual40-byte scratch');
      stack = memory.registerStackStorage(raw);
    }
    try {
      let left = sourceRect.field0, top = sourceRect.field4, right = sourceRect.field8, bottom = sourceRect.fieldc;
      let out0 = destinationRect.field0 | 0, out4 = destinationRect.field4 | 0;
      let out8 = destinationRect.field8 | 0, outc = destinationRect.fieldc | 0;
      let sFieldc, sField10, sField14, sField18, dFieldc, dField10, dField14, dField18;
      if (sSpan !== null && sSpan.direct()) {
        if (sSpan.life.freed) sSpan.access();
        const sData = sSpan.data, sOff = sSpan.offset;
        sFieldc = sData.getInt32(sOff + 0xc, true); sField10 = sData.getInt32(sOff + 0x10, true);
        sField14 = sData.getInt32(sOff + 0x14, true); sField18 = sData.getInt32(sOff + 0x18, true);
      } else {
        const sr = s ?? state(source);
        sFieldc = sr.fieldc; sField10 = sr.field10; sField14 = sr.field14; sField18 = sr.field18;
      }
      if (dSpan !== null && dSpan.direct()) {
        if (dSpan.life.freed) dSpan.access();
        const dData = dSpan.data, dOff = dSpan.offset;
        dFieldc = dData.getInt32(dOff + 0xc, true); dField10 = dData.getInt32(dOff + 0x10, true);
        dField14 = dData.getInt32(dOff + 0x14, true); dField18 = dData.getInt32(dOff + 0x18, true);
      } else {
        const dr = d ?? state(destination);
        dFieldc = dr.fieldc; dField10 = dr.field10; dField14 = dr.field14; dField18 = dr.field18;
      }
      left = (left + sFieldc) | 0; right = (right + sFieldc) | 0; top = (top + sField10) | 0; bottom = (bottom + sField10) | 0;
      out0 = (out0 + dFieldc) | 0; out4 = (out4 + dField10) | 0;
      out8 = (out8 + dFieldc) | 0; outc = (outc + dField10) | 0;
      if (left < 0) { out0 = (out0 - left) | 0; left = 0; }
      if (top < 0) { out4 = (out4 - top) | 0; top = 0; }
      if (right > sField14) { out8 = (out8 + ((sField14 - right) | 0)) | 0; right = sField14; }
      if (bottom > sField18) { outc = (outc + ((sField18 - bottom) | 0)) | 0; bottom = sField18; }
      if (out0 < 0) { left = (left - out0) | 0; out0 = 0; }
      if (out4 < 0) { top = (top - out4) | 0; out4 = 0; }
      if (out8 > dField14) { right = (right + ((dField14 - out8) | 0)) | 0; out8 = dField14; }
      if (outc > dField18) { bottom = (bottom + ((dField18 - outc) | 0)) | 0; outc = dField18; }
      if (left < right && top < bottom && out0 < out8 && out4 < outc) {
        let acquired = false, sourceDC;
        if (readFlag4(sSpan, s, source) !== 0) {
          if (readFlag4(dSpan, d, destination) !== 0) sourceDC = global('global6626b0');
          else { sourceDC = call('getDC', null); acquired = true; }
        } else sourceDC = global('global6626b4');
        const destinationDC = readFlag4(dSpan, d, destination) !== 0 ? global('global6626b0') : readFlag4(sSpan, s, source) !== 0 ? global('global6626b4') : global('global6626b8');
        const select = world.selectObject; //43eb47 retains the import through all four calls
        const oldSource = invoke(select, 'selectObject', sourceDC, readField9c(sSpan, s, source));
        const oldDestination = invoke(select, 'selectObject', destinationDC, readField9c(dSpan, d, destination));
        call('stretchBlt', destinationDC, out0, out4,
          (out8 - out0) | 0, (outc - out4) | 0,
          sourceDC, left, top, (right - left) | 0, (bottom - top) | 0, 0xcc0020);
        invoke(select, 'selectObject', destinationDC, oldDestination);
        invoke(select, 'selectObject', sourceDC, oldSource);
        if (acquired) call('releaseDC', null, sourceDC);
      }
      if (stack !== null) memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) { if (stack !== null) memory.releaseStackStorage(stack); }
      else if (stack === null) memory.registerStackStorage(new deferred(0x28));
      throw error;
    }
  }
  return { blit, hostServices: { blitNativeFramePublicationSurface: blit } };
}
