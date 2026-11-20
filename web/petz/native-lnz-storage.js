import { createNativeHeapRecordViews } from "./native-actor-storage.js";
import { createNativeCartesianPoseState } from "./native-cartesian-pose-cache.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Views of original1e274-byte LnZ storage and1a4-byte section storage.
// No constructor/reset stores are performed; every array aliases its actual
// inline byte range, including bytes the native constructor leaves unwritten.
const sections = new WeakMap();
const resourceVectors = new WeakMap(), sectionVectors = new WeakMap();
const field = offset => `field${offset.toString(16)}`;

function records(allocation, width, cache, pointerOffsets, byteOffsets) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation;
  if (cache.has(allocation)) return cache.get(allocation);
  const { record, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  if (backing.length % width) throw new Error('Native LnZ storage requires whole vector records.');
  const result = Array.from({ length: backing.length / width }, (_, index) => {
    const offset = index * width;
    for (const relative of pointerOffsets) pointers.add(offset + relative);
    return record(offset, width, { bytes: byteOffsets });
  });
  Object.defineProperty(result, 'backing', { value: backing });
  memory.bindView(result, allocation); cache.set(allocation, result); return result;
}
export const nativeLnzResourceVector = allocation => records(allocation, 0x20, resourceVectors, [4, 0x18, 0x1c], [0x10, 0x11, 0x12, 0x13]);
export const nativeLnzSectionVector = allocation => records(allocation, 0x14, sectionVectors, [0, 4], [0x10]);
export function nativeLnzPointerVector(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  return memory ? memory.pointerWords(allocation) : allocation;
}
export function nativeLnzIntegerVector(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation;
  const backing = memory.bytes(allocation);
  return new Int32Array(backing.buffer, backing.byteOffset, backing.length / 4);
}

export function createNativeLnzStorage(memory, allocation, offset = 0, length = 0x1e274, context) {
  const views = context ?? createNativeHeapRecordViews(memory, allocation);
  const { record, embed, backing, pointers } = views;
  const lnz = record(offset, length, { bytes: [4, 0x89c, 0x89d, 0x89e, 0x15108, 0x1b268] });
  for (const relative of [0, 0x8b0, 0x8b4, 0x8b8, 0x8bc, 0x8c0, 0x8c4, 0x8c8,
    0x8cc, 0x3210, 0x3214, 0x3218]) pointers.add(offset + relative);
  const inline = (relative, count, Type) => {
    const array = new Type(backing.buffer, backing.byteOffset + offset + relative, count);
    embed(lnz, field(relative), array); return array;
  };
  inline(0x74, 512, Int32Array);
  embed(lnz, "field8bc", record(offset + 0x8bc, 16));
  embed(lnz, "field8cc", record(offset + 0x8cc, 12));
  const rows = [];
  for (let i = 0; i < 512; i++) {
    const start = offset + 0x8dc + i * 0x14, row = record(start, 0x14, { bytes: [4] });
    pointers.add(start + 8); embed(row, "field8", record(start + 8, 12)); rows.push(row);
  }
  embed(lnz, "field8dc", rows);
  const pose = createNativeCartesianPoseState(new Uint32Array(backing.buffer, backing.byteOffset + offset + 0x30dc, 77));
  Object.defineProperty(pose, "backing", { value: pose.bytes });
  memory.bindView(pose, allocation); embed(lnz, "field30dc", pose);
  for (const [relative, count] of [[0x3240, 260], [0x3344, 100], [0x33a8, 260], [0x34ac, 260], [0x35cc, 512]]) inline(relative, count, Uint8Array);
  for (const [relative, count] of [[0x37d4, 5120], [0x87d4, 5120], [0xd7d4, 512],
    [0xdfd4, 512], [0xe7d4, 512], [0xefd4, 512], [0xf7d4, 512], [0xffd8, 15],
    [0x10014, 48], [0x100d4, 1536], [0x11904, 512], [0x12104, 512],
    [0x12908, 2560], [0x15110, 6230], [0x1b270, 1536], [0x1ca70, 512],
    [0x1d270, 512], [0x1da70, 512]]) inline(relative, count, Int32Array);
  return lnz;
}

export function createNativeLnzSectionStorage(memory, allocation) {
  if (sections.has(allocation)) return sections.get(allocation);
  const { record, embed, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  const section = record(0, 0x1a4);
  embed(section, "field0", backing.subarray(0, 260));
  embed(section, "field108", new Int32Array(backing.buffer, backing.byteOffset + 0x108, 26));
  for (const offset of [0x170, 0x17c, 0x198]) {
    pointers.add(offset); embed(section, field(offset), record(offset, offset === 0x17c ? 0x1c : 12, { bytes: offset === 0x17c ? [12] : [] }));
  }
  pointers.add(0x18c);
  // The first row and its allocation have one native address. Decode the
  // selected-row pointer at this typed callsite without changing heap identity.
  Object.defineProperty(section.field17c, 'field10', {
    enumerable: true, configurable: true,
    get() {
      const selected = memory.readPointer(allocation, 0x18c);
      return Array.isArray(selected) ? selected[0] : selected;
    },
    set: value => memory.writePointer(allocation, 0x18c, value),
  });
  sections.set(allocation, section); return section;
}

export function nativeLnzSectionView(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  return memory ? createNativeLnzSectionStorage(memory, allocation) : allocation;
}
