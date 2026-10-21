// Layout-only adapters for actual fur allocations. No allocation or byte
// initialization occurs here. Generic malloc may return Uint8Array; the caller
// selects the native layout, never inferring it from an allocation's size.
// Typed/record views share bytes and retain the original malloc identity for
// free. Existing explicit Int32Array/Uint8Array/Array/record storage also works.
// Object pointers use live sidecars, as elsewhere in the native record ABI;
// scalar words, flag/padding bytes and embedded vector counts alias backing.
const owners = new WeakMap(), views = new WeakMap();
const fail = name => { throw new Error(`Native LnZ fur storage requires ${name}.`); };
const nil = value => value === null || value === 0;

export function nativeLnzFurAllocationOwner(value) {
  return value && typeof value === "object" ? owners.get(value) ?? value : value;
}
function scalar(object, name, data, offset, byte = false) {
  Object.defineProperty(object, name, { enumerable: true,
    get: () => byte ? data.getUint8(offset) : data.getInt32(offset, true),
    set: value => byte ? data.setUint8(offset, value) : data.setInt32(offset, value, true) });
}
function pointer(object, name, data, offset) {
  let stored;
  Object.defineProperty(object, name, { enumerable: true,
    get: () => stored === undefined ? data.getUint32(offset, true) : stored,
    set(value) {
      stored = value;
      if (typeof value === "number" || value === null) data.setUint32(offset, value ?? 0, true);
    } });
}
function vector(data, offset) {
  const result = {};
  pointer(result, "field0", data, offset);
  scalar(result, "field4", data, offset + 4); scalar(result, "field8", data, offset + 8);
  return result;
}
function marking(backing) {
  const data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength), result = {backing};
  scalar(result, "field0", data, 0); scalar(result, "field34", data, 0x34);
  for (const offset of [4, 0x10, 0x1c, 0x28]) result[`field${offset.toString(16)}`] = vector(data, offset);
  return result;
}
export function nativeLnzFurAllocationView(allocation, kind) {
  if (nil(allocation)) return allocation;
  if (!allocation || typeof allocation !== "object") fail("explicit allocation");
  if (kind === "ints" && allocation instanceof Int32Array) return allocation;
  if (kind === "bytes" && allocation instanceof Uint8Array) return allocation;
  if (kind === "markings" && Array.isArray(allocation)) return allocation;
  if (kind === "fur" && !ArrayBuffer.isView(allocation) && !Array.isArray(allocation)) return allocation;
  let cached = views.get(allocation);
  if (cached?.has(kind)) return cached.get(kind);
  const backing = allocation instanceof Uint8Array ? allocation : allocation instanceof Int32Array
    ? new Uint8Array(allocation.buffer, allocation.byteOffset, allocation.byteLength) : null;
  if (!backing) fail("actual byte allocation");
  let result;
  if (kind === "bytes") result = backing;
  else if (kind === "ints") {
    if (backing.byteOffset % 4 || backing.byteLength % 4) fail("DWORD-aligned allocation");
    result = new Int32Array(backing.buffer, backing.byteOffset, backing.byteLength / 4);
  } else if (kind === "markings") {
    if (backing.length % 0x38) fail("0x38-stride marking allocation");
    result = [];
    Object.defineProperty(result, "backing", {value: backing});
    for (let offset = 0; offset < backing.length; offset += 0x38) result.push(marking(backing.subarray(offset, offset + 0x38)));
  } else if (kind === "fur") {
    if (backing.length < 0xb0 || backing.byteOffset % 4) fail("aligned0xb0-byte fur allocation");
    result = {backing};
    const data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
    pointer(result, "field0", data, 0);
    result.field4 = new Int32Array(backing.buffer, backing.byteOffset + 4, 10);
    result.field2c = new Int32Array(backing.buffer, backing.byteOffset + 0x2c, 15);
    for (const offset of [0x68, 0x74, 0x80, 0x94, 0xa0]) result[`field${offset.toString(16)}`] = vector(data, offset);
    scalar(result, "field8c", data, 0x8c); scalar(result, "field90", data, 0x90);
    scalar(result, "fieldac", data, 0xac, true);
  } else fail("known allocation layout");
  owners.set(result, nativeLnzFurAllocationOwner(allocation));
  if (!cached) { cached = new Map(); views.set(allocation, cached); }
  cached.set(kind, result);
  return result;
}
