import {nativeLnzPointerView} from './native-lnz-pointer-view.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// MixTongueColor488b90..488d1e: eight local bytes and the live source argument.
export function createNativePhenotypeMixTongue(world, invoke) {
  function mix(receiver, source) {
    const heap = nativeRuntimeMemoryFor(receiver);
    if (!heap || typeof world.getNativePhenotypeMixTongueStackBytes !== 'function')
      throw Error('Native tongue mixing requires shared storage and getNativePhenotypeMixTongueStackBytes.');
    const bytes = world.getNativePhenotypeMixTongueStackBytes(12);
    if (!(bytes instanceof Uint8Array) || bytes.length !== 12)
      throw Error('Native tongue mixing requires twelve automatic bytes.');
    const raw = heap.registerStackStorage(bytes), views = createNativeHeapRecordViews(heap, raw);
    views.pointers.add(8);
    const frame = views.record(0, 12);
    frame.field8 = source;
    const sourceExtraCount = source.fieldc, sourceBaseCount = source.field8;
    const sourceCount = (sourceBaseCount + sourceExtraCount) | 0;
    frame.field0 = -1;
    frame.field4 = -1;
    try {
      for (let index = 0; index < sourceCount; index++) {
        if (source.field74[index] === 16) {
          frame.field0 = source.fielddfd4[index];
          if (frame.field4 < 0) frame.field4 = index;
        }
      }
      if (frame.field0 < 0) frame.field0 = 1;
      const colors = receiver.fieldd7d4, outlines = receiver.fieldf7d4;
      const textures = receiver.field8dc, added = receiver.field15110;
      for (let index = 0; index < ((receiver.fieldc + receiver.field8) | 0); index++) {
        if (receiver.field74[index] !== 16) continue;
        const textureIndex = frame.field4, table = receiver.field0;
        invoke(receiver, table, 0x4c, textures[index], textureIndex, source);
        const color = frame.field0;
        outlines[index] = -1;
        colors[index] = color;
        const baseCount = receiver.field8;
        if (index >= baseCount) {
          added[(index - baseCount) * 14 + 7] = outlines[index];
          added[(index - receiver.field8) * 14 + 4] = colors[index];
          added[(index - receiver.field8) * 14 + 12] = textures[index].field0;
        }
        source = nativeLnzPointerView(frame.field8);
      }
      const lines = receiver.field37d4;
      for (let index = 0; index < source.field37cc; index++) {
        const offset = index * 10;
        if (receiver.field74[lines[offset]] !== 16 || receiver.field74[lines[offset + 1]] !== 16) continue;
        const mode = lines[offset + 8];
        lines[offset + 5] = -1;
        if (mode === -1) {
          lines[offset + 7] = -1;
          lines[offset + 6] = -1;
        } else {
          if (lines[offset + 6] !== 244) lines[offset + 6] = frame.field0;
          if (lines[offset + 7] !== 244) lines[offset + 7] = frame.field0;
        }
      }
      heap.releaseStackStorage(raw);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) heap.releaseStackStorage(raw);
      throw error;
    }
  }
  return {mix};
}
