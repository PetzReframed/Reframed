import { createNativeHeapRecordViews } from "./native-actor-storage.js";
import { createNativeLnzStorage } from "./native-lnz-storage.js";
import { createNativeBallzAppearanceOverride } from "./native-ballz-appearance.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Only view metadata is installed. The actual4d7b10/4d75e0/4c7100 bodies
// remain responsible for every initialization store and allocation.
const prepared = new WeakSet(), traits = new WeakMap(), descriptors = new WeakSet();
const key = offset => `field${offset.toString(16)}`;
function decorate(allocation, view, names) {
  Object.defineProperty(allocation, "backing", { configurable: true, value: view.backing });
  for (const name of names) Object.defineProperty(allocation, name, {
    enumerable: true, configurable: true, get: () => view[name], set: value => { view[name] = value; },
  });
  return allocation;
}

export function prepareNativePetzInfoStorage(memory, allocation) {
  if (prepared.has(allocation)) return allocation;
  // UpdateAdoptedPets constructs this object inside its automatic frame.
  // Keep its real interior address and bind every projection to that frame.
  const owner = memory.owner(allocation), raw = memory.bytes(allocation);
  const offset = raw.byteOffset - memory.bytes(owner).byteOffset;
  const base = createNativeHeapRecordViews(memory, owner);
  const context = offset === 0 ? base : { ...base, backing: raw,
    record: (at, ...args) => base.record(offset + at, ...args),
    pointers: { add: at => base.pointers.add(offset + at) },
  };
  const { record, embed, backing, pointers } = context, info = record(0, 0x5bc88);
  for (const offset of [0, 0x9b0, 0x1408, 0x140c, 0x1410, 0x5bb90, 0x5bb94,
    0x5bb78, 0x5bb7c, 0x5bb80, 0x5bb84, 0x5bb88, 0x5bba0, 0x5bba4, 0x5bba8, 0x5bbac, 0x5bbb4, 0x5bbb8, 0x5bbbc,
    0x5bbc0, 0x5bbdc, 0x5bbe8, 0x5bbf4, 0x5bc84]) pointers.add(offset);
  embed(info, "field9b0", record(0x9b0, 12));
  embed(info, "field9c0", createNativeBallzAppearanceOverride(backing.subarray(0x9c0, 0x1404)));
  embed(info, "field1408", record(0x1408, 12));
  const aggregate = createNativeLnzStorage(memory, owner, 0x1414, 0x5a764, context);
  embed(info, "field1414", aggregate);
  embed(aggregate, "field1e274", createNativeLnzStorage(memory, owner, 0x1f688, 0x1e274, context));
  embed(aggregate, "field3c4e8", createNativeLnzStorage(memory, owner, 0x3d8fc, 0x1e274, context));
  pointers.add(0x1414 + 0x5a760);
  for (const [offset, length] of [[0x50, 0x960], [0x5bc44, 40], [0x5bc6c, 24]]) embed(info, key(offset), backing.subarray(offset, offset + length));
  for (const offset of [0x5bbc0, 0x5bbdc, 0x5bbe8, 0x5bbf4]) embed(info, key(offset), record(offset, 12));
  for (let i = 0; i < 4; i++) {
    const offset = 0x5bc04 + i * 16;
    for (const relative of [0, 4, 8, 12]) pointers.add(offset + relative);
    embed(info, key(offset), record(offset, 16));
  }
  const names = new Set(["field0", "flag4", "flag2c", "field50", "field9b0", "field9bc",
    "field9c0", "flag9c0", "flag9c1", "field1404", "field1408", "field1414", "field12d14",
    "flag5bb9c", "flag5bbb0", "flag5bbb1", "flag5bbb2", "flag5bbd8", "flag5bc80"]);
  for (let offset = 8; offset <= 0x4c; offset += 4) if (offset !== 0x2c) names.add(key(offset));
  for (let offset = 0x5bb78; offset <= 0x5bc84; offset += 4) names.add(key(offset));
  decorate(allocation, info, names); prepared.add(allocation); return allocation;
}

export function nativePetzInfoTraits(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation;
  if (traits.has(allocation)) return traits.get(allocation);
  const { record, pointers, backing } = createNativeHeapRecordViews(memory, allocation), result = [];
  Object.defineProperty(result, "backing", { value: backing });
  for (let i = 0; i < 9; i++) { pointers.add(i * 0x2c); result.push(record(i * 0x2c, 0x2c)); }
  traits.set(allocation, result); return result;
}

export function prepareNativePetzInfoDescriptors(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory || descriptors.has(allocation)) return allocation;
  const { record, embed, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  const root = record(0, 0xdd8), names = ["fielddc8", "fielddcc"];
  for (let index = 0; index < 18; index++) {
    const offset = index * 0xc4;
    // Row0 and descriptor root share offset0 but have different structural
    // roles. Its category is a DWORD, never the root's embedded field0 view.
    const row = index === 0 ? {} : record(offset, 0xc4);
    if (index === 0) {
      const data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
      Object.defineProperty(row, "backing", { value: backing.subarray(0, 0xc4) });
      Object.defineProperty(row, "field0", { get: () => data.getInt32(0, true), set: value => data.setInt32(0, value, true) });
    }
    embed(row, "field4", backing.subarray(offset + 4, offset + 0x44));
    embed(row, "field44", backing.subarray(offset + 0x44, offset + 0xc4));
    embed(root, key(offset), row); names.push(key(offset));
  }
  pointers.add(0xdc8); pointers.add(0xdcc); embed(root, "fielddcc", record(0xdcc, 12));
  decorate(allocation, root, names); descriptors.add(allocation); return allocation;
}
