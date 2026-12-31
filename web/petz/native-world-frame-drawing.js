import {WIDE_ROOM_WING} from './wide-room-geometry.js';
import { nativeRuntimeMemoryFor, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeSurfaceBlit } from './native-surface-blit.js';
import { invokeNativeFramePublicationVirtual } from './native-surface-virtuals.js';

// Background48e040 and buffer copy48e230. Surface43e970 remains a required
// pixel/platform service, with its original source receiver and four arguments.
const fail = name => { throw new Error(`Native world frame drawing requires ${name}.`); };
const divide = (a, b) => {
  if (b === 0 || (a === -2147483648 && b === -1)) fail('non-faulting native IDIV');
  return Math.trunc(a / b) | 0;
};
const copy = (destination, source) => {
  destination.field0 = source.field0;
  destination.field8 = source.field8;
  destination.field4 = source.field4;
  destination.fieldc = source.fieldc;
};
export function createNativeWorldFrameDrawing(world) {
  const blitting = createNativeSurfaceBlit(world).hostServices;
  function call(name, ...args) {
    const service = world[name] === undefined ? blitting[name] : world[name];
    if (typeof service !== 'function') fail(name);
    const result = service.call(world, ...args); if (result?.then) fail(`synchronous ${name}`); return result;
  }
  const virtual = (receiver, slot, ...args) => {
    const span = nativeRuntimeSpan(receiver);
    let table;
    if (span !== null && span.bytes === receiver && span.length >= 4 && !(span.bytes.byteOffset & 3)) {
      table = (span.resolveWord ?? span.resolvePointer)(span.data.getUint32(0, true));
    } else {
      const memory = nativeRuntimeMemoryFor(receiver);
      table = memory ? memory.readPointer(receiver, 0) : receiver.field0;
    }
    return invokeNativeFramePublicationVirtual(world, receiver, table, slot, ...args);
  };
  function state(renderer) {
    const memory = nativeRuntimeMemoryFor(renderer); if (!memory) fail('actual renderer storage');
    const views = createNativeHeapRecordViews(memory, renderer);
    for (const n of [0, 4, 8, 12]) views.pointers.add(n);
    return views.record(0, 0xbc);
  }
  function background(renderer, destination, dirty) {
    const rSpan = nativeRuntimeSpan(renderer);
    const directRenderer = rSpan !== null && rSpan.direct() && rSpan.length >= 0xbc && !((rSpan.bytes.byteOffset + rSpan.offset) & 3) ? rSpan : null;
    const memory = directRenderer !== null ? directRenderer.memory : nativeRuntimeMemoryFor(renderer);
    if (!memory) fail('actual renderer storage');
    const wide=world.wideRoomBackground?.();
    if(wide){
      if (directRenderer === null) state(renderer);
      const source={field0:dirty.field0+WIDE_ROOM_WING,field4:dirty.field4,field8:dirty.field8+WIDE_ROOM_WING,fieldc:dirty.fieldc};
      call('blitNativeFramePublicationSurface',wide,destination,source,dirty,0);
      return dirty;
    }
    let s = directRenderer === null ? state(renderer) : null;
    const rendererPtr = offset => {
      if (directRenderer !== null && directRenderer.direct()) {
        if (directRenderer.life.freed) directRenderer.access();
        return (directRenderer.resolveWord ?? directRenderer.resolvePointer)(directRenderer.data.getUint32(directRenderer.offset + offset, true));
      }
      return (s ??= state(renderer))[offset === 4 ? 'field4' : 'field8'];
    };
    const stack = memory.registerStackStorage(call('getNativeFrameDrawingStackBytes', 0x48));
    const views = createNativeHeapRecordViews(memory, stack), locals = views.record(0, 0x48);
    const sourceRect = views.record(8, 16), destinationRect = views.record(0x18, 16);
    const firstBounds = views.record(0x28, 16), scratchBounds = views.record(0x38, 16);
    locals.field0 = renderer;
    try {
      const bounds = virtual(rendererPtr(4), 12, firstBounds);
      const boundLeft = bounds.field0, boundRight = bounds.field8, boundTop = bounds.field4, boundBottom = bounds.fieldc;
      let width = (boundRight - boundLeft) | 0, height = (boundBottom - boundTop) | 0;
      let shell = call('getShell');
      let left = (Math.imul(divide(dirty.field0, width), width) - shell.field2bc) | 0;
      const initialLeft = left;
      shell = call('getShell');
      const top = (Math.imul(divide(dirty.field4, height), height) - shell.field2c0) | 0;
      let right = (width + left) | 0, bottom = (height + top) | 0;
      locals.field4 = top; locals.field2c = top;
      copy(sourceRect, virtual(rendererPtr(4), 12, scratchBounds));
      copy(destinationRect, virtual(rendererPtr(8), 12, scratchBounds));
      if (locals.field4 < dirty.fieldc) do {
        while (left < dirty.field8) {
          copy(sourceRect, virtual(rendererPtr(4), 12, scratchBounds));
          destinationRect.field0 = left; destinationRect.field8 = right;
          destinationRect.field4 = locals.field2c; destinationRect.fieldc = bottom;
          let edge = dirty.field0;
          if (left < edge) { destinationRect.field0 = edge; sourceRect.field0 = (sourceRect.field0 + ((edge - left) | 0)) | 0; }
          edge = dirty.field4;
          if (locals.field2c < edge) { destinationRect.field4 = edge; sourceRect.field4 = (sourceRect.field4 + ((edge - locals.field2c) | 0)) | 0; }
          edge = dirty.field8;
          if (right > edge) { destinationRect.field8 = edge; sourceRect.field8 = (sourceRect.field8 + ((edge - right) | 0)) | 0; }
          edge = dirty.fieldc;
          if (bottom > edge) { destinationRect.fieldc = edge; sourceRect.fieldc = (sourceRect.fieldc + ((edge - bottom) | 0)) | 0; }
          call('blitNativeFramePublicationSurface', rendererPtr(4), destination, sourceRect, destinationRect, 0);
          width = (right - left) | 0; left = (left + width) | 0; right = (right + width) | 0;
        }
        const xReset = (initialLeft - left) | 0;
        height = (bottom - locals.field2c) | 0;
        left = (left + xReset) | 0;
        const nextTop = (locals.field2c + height) | 0;
        bottom = (bottom + height) | 0; right = (right + xReset) | 0; locals.field2c = nextTop;
      } while (locals.field2c < dirty.fieldc);
      memory.releaseStackStorage(stack); return dirty;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) memory.releaseStackStorage(stack);
      throw error;
    }
  }
  function bufferCopy(renderer, destination, dirty) {
    const span = nativeRuntimeSpan(renderer);
    if (span !== null && span.direct() && span.length >= 0xbc && !((span.bytes.byteOffset + span.offset) & 3)) {
      const o = span.offset;
      if (span.bytes[o + 0xb4] !== 0) virtual(destination, 0x18, dirty, span.data.getInt32(o + 0xb0, true));
      else call('blitNativeFramePublicationSurface', (span.resolveWord ?? span.resolvePointer)(span.data.getUint32(o + 8, true)), destination, dirty, dirty, 0);
      return dirty;
    }
    const s = state(renderer);
    if (s.flagb4 !== 0) virtual(destination, 0x18, dirty, s.fieldb0);
    else call('blitNativeFramePublicationSurface', s.field8, destination, dirty, dirty, 0);
    return dirty;
  }
  return { background, bufferCopy, hostServices: {
    drawNativeFramePublicationBackground: background,
    copyNativeFramePublicationBuffer: bufferCopy,
  } };
}
