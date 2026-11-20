import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';

//Area4adaa0..4adb69. Samples two media owners and queues the original four-state
//transition. No playback completion, media creation or time is synthesized.
export function updateNativeAreaMediaState(area) {
  const heap = nativeRuntimeMemoryFor(area);
  if (!heap) throw new Error('Native Area media state requires shared heap receiver.');
  const bytes = heap.bytes(area), data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const flag = (owner, offset) => {
    const memory = nativeRuntimeMemoryFor(owner);
    if (!memory) throw new Error('Native Area media state requires shared media owner.');
    const raw = memory.bytes(owner);
    return new DataView(raw.buffer, raw.byteOffset, raw.length).getUint8(offset);
  };
  if (data.getInt32(0x9c4, true) !== 0) return;
  const firstToken = data.getUint32(0x9b8, true);
  let running = 0, pending = 0;
  if (firstToken !== 0 && data.getUint8(0x6a9)) {
    const first = heap.readPointer(area, 0x9b8);
    running = flag(first, 0xc); pending = flag(first, 0xd);
  }
  let secondActive = 0;
  if (data.getUint8(0x694)) {
    const second = heap.readPointer(area, 0x690);
    if (second !== null && second !== 0) secondActive = flag(second, 0x14);
  }
  let next = Number(secondActive !== 0) + (running || pending ? 2 : 0);
  const previous = data.getInt32(0x6a4, true);
  if (previous === next) return;
  const special = data.getUint8(0x9bf);
  data.setInt32(0x9c0, 0, true); data.setUint8(0x9c8, 1);
  if (special) {
    if (previous === 0 && next === 2) {
      next++; data.setInt32(0x9c0, 1, true); data.setUint8(0x9c8, 0);
      data.setInt32(0x9c4, next, true); return;
    }
    if (previous === 2 && next === 0) { data.setInt32(0x9c0, 2, true); data.setUint8(0x9c8, 0); }
  }
  data.setInt32(0x9c4, next + 1, true);
}
