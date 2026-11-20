import { createNativeRawMemory } from './native-raw-memory.js';
import { createNativeRawFrameGroups, NATIVE_RAW_FRAME_GROUP_VTABLE } from './native-raw-frame-groups.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';

// XBallGroupMaster451640..451683. Static initializer451690 constructs the
// process-wide663150 receiver with a 2 MiB budget. Storage is supplied by the
// world; this constructor neither allocates it nor publishes the global.
export function createNativeBallGroupMaster(world) {
  function construct(receiver, budget = 0x200000) {
    const heap = nativeRuntimeMemoryFor(receiver);
    if (!heap || heap.bytes(receiver).length < 0x3c) throw new Error('Native BallGroupMaster requires shared 0x3c-byte storage.');
    if (!Number.isInteger(budget) || budget < 0 || budget > 0xffffffff) throw new Error('Native BallGroupMaster requires a DWORD budget.');
    for (const offset of [0x30, 0x34, 0x38]) {
      Object.defineProperty(receiver, `field${offset.toString(16)}`, { configurable: true, enumerable: true,
        get() { const bytes = heap.bytes(receiver); return new DataView(bytes.buffer, bytes.byteOffset).getInt32(offset, true); },
        set(value) { const bytes = heap.bytes(receiver); new DataView(bytes.buffer, bytes.byteOffset).setInt32(offset, value, true); },
      });
    }
    createNativeRawMemory(world).construct(receiver, null);
    const head = createNativeRawFrameGroups(world).link(receiver);
    head.field0 = 0x5a76ac;
    head.field8 = head;
    head.field4 = head;
    head.field0 = 0x5a94c4;
    head.fieldc = receiver;
    receiver.field38 = budget;
    receiver.field0 = NATIVE_RAW_FRAME_GROUP_VTABLE;
    receiver.field30 = 0;
    receiver.field34 = 0;
    return receiver;
  }
  return { construct };
}
