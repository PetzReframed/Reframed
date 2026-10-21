import { nativeLnzFurAllocationView as allocationView, nativeLnzFurAllocationOwner as allocationOwner } from "./native-lnz-fur-storage.js";

// Load46a7d0, destructor46ab80/scalar delete474e70, vector copy46c0f0,
//46c160/46c280/46c480, marking construction46ca50/destruction46b5e0 and
// assignment46c4e0. Original bodies AND unwind maps are pinned by Python tests.
// load({value:furOrNull},lnz,section) calls injected recovered parse(fur,section)
// with this=world. Native AL controls copying. Returns void; delete(fur,flags)
// returns fur, freeing the root only when flags&1. destroy(fur) frees members.
//
// Required reached synchronous services: allocateNativePetConstruction(bytes)
// and freeNativePetConstruction(originalAllocation). Generic Uint8Array malloc
// works through storage views; no type-by-size dispatch or replacement heap.
// The temporary is actual initialized local state; its five zero-size vectors
// are still separately allocated. Copy allocates every vector including empty
// vectors, retains full triple padding, and copies source8c into BOTH8c/90.
// The root is published only after the complete copy, before temporary cleanup.
//
// Only exceptions carrying integer nativeCode take native C++ unwind paths.
// Missing-service/backing contract errors retain the reached partial state.
// Unfinished copy members are NOT destroyed: the original copy helpers have no
// local unwind for their allocations.46ca50 unwinds only the current partially
// constructed marking, not earlier records. No speculative rollback is added.
const fail = name => { throw new Error(`Native LnZ fur lifecycle requires ${name}.`); };
const nativeError = error => Number.isInteger(error?.nativeCode);
const nil = value => value === null || value === 0;
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
function member(value, name) {
  if (value[name] === undefined) value[name] = {};
  return record(value[name]);
}
function read(backing, index, bytes = false) {
  index = bytes ? index >>> 0 : (Math.imul(index, 4) >>> 0) / 4;
  if (!(backing instanceof (bytes ? Uint8Array : Int32Array)) || index >= backing.length) fail(`allocated ${bytes ? "byte" : "DWORD"} backing[${index}]`);
  return backing[index];
}
function write(backing, index, value, bytes = false) {
  read(backing, index, bytes);
  backing[bytes ? index >>> 0 : (Math.imul(index, 4) >>> 0) / 4] = value;
}
function markingAt(backing, index) {
  index = (Math.imul(index, 0x38) >>> 0) / 0x38;
  if (!Array.isArray(backing) || !Number.isInteger(index) || index >= backing.length) fail(`allocated marking[${index}]`);
  return record(backing[index]);
}
function initializeInts(backing, first, count, width) {
  const words = width === 1 ? count >>> 0 : Math.imul(count, width * 4) >>> 2;
  for (let i = 0; i < words; i++) write(backing, first + i, 0);
  if (width > 1) for (let i = 0; i < (count >>> 0); i++) {
    write(backing, first + i * width, -1); write(backing, first + i * width + 1, -1);
  }
}
function copyWords(destination, source, count, width, bytes = false) {
  for (let i = 0; i < count; i++) for (let word = 0; word < width; word++) {
    const offset = i * width + word;
    write(destination, offset, read(source, offset, bytes), bytes);
  }
}

export function createNativeLnzFurLifecycle(world, {parse} = {}) {
  function call(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const allocate = (bytes, kind) => allocationView(pointer(call("allocateNativePetConstruction", bytes >>> 0)), kind);
  const free = value => call("freeNativePetConstruction", allocationOwner(value));
  function freeVector(vector) {
    const old = pointer(vector.field0);
    if (!nil(old)) { free(old); vector.field0 = 0; }
  }
  function unwind(actions) { while (actions.length) actions.pop()(); }
  function withUnwind(actions, operation) {
    try { return operation(); }
    catch (error) { if (nativeError(error)) unwind(actions); throw error; }
  }
  function constructVector(vector, kind, capacityFirst = false) {
    if (capacityFirst) vector.field8 = 0;
    vector.field0 = 0; vector.field4 = 0;
    if (!capacityFirst) vector.field8 = 0;
    vector.field0 = allocate(0, kind);
  }
  function constructMarking(marking, inline = false) {
    record(marking);
    const cleanup = [];
    return withUnwind(cleanup, () => {
      marking.field0 = 0;
      for (const name of ["field4", "field10", "field1c", "field28"]) {
        const vector = member(marking, name);
        constructVector(vector, "ints", !inline); cleanup.push(() => freeVector(vector));
      }
      marking.field34 = -1;
      return marking;
    });
  }
  function destroyFields(object, fields, markings = false) {
    const cleanup = fields.map(name => () => {
      const vector = record(object[name]);
      if (markings && name === "field80") destroyMarkingVector(vector);
      else freeVector(vector);
    });
    // Each unwind state is advanced BEFORE the member destructor call.
    return withUnwind(cleanup, () => unwind(cleanup));
  }
  function destroyMarking(marking) {
    destroyFields(record(marking), ["field4", "field10", "field1c", "field28"]);
  }
  function destroyMarkings(backing, count, first = 0) {
    for (let i = 0; i < (signed(count) >>> 0); i++) destroyMarking(markingAt(backing, first + i));
  }
  function destroyMarkingVector(vector, count = signed(vector.field4)) {
    const backing = pointer(vector.field0);
    destroyMarkings(backing, count);
    freeVector(vector); // pointer is reread after destroying records
  }
  function initializeMarkings(backing, count, first = 0) {
    signed(count);
    if (backing?.backing instanceof Uint8Array) {
      const bytes = backing.backing, end = Math.imul(count, 0x38) >>> 0;
      for (let i = 0; i < end; i++) write(bytes, Math.imul(first, 0x38) + i, 0, true);
    }
    // All records are memset before the first constructor. Reset sidecar
    // pointers too, so reinitializing existing storage observes that same zero.
    for (let i = 0; i < (count >>> 0); i++) {
      const row = markingAt(backing, first + i); row.field0 = 0; row.field34 = 0;
      for (const name of ["field4", "field10", "field1c", "field28"]) {
        const vector = member(row, name); vector.field0 = 0; vector.field4 = 0; vector.field8 = 0;
      }
    }
    for (let i = 0; i < (count >>> 0); i++) constructMarking(markingAt(backing, first + i), true);
  }
  function reserve(vector, requested, width) {
    signed(requested);
    if (width !== 1 && width !== 3) fail("integer/triple vector width");
    const capacity = signed(vector.field8);
    if (requested <= capacity) return vector;
    const grown = Math.max(1, capacity << 1, requested), old = pointer(vector.field0);
    vector.field8 = grown;
    const allocation = allocate(Math.imul(grown, width * 4), "ints"), count = signed(vector.field4);
    vector.field0 = allocation;
    initializeInts(allocation, 0, count, width);
    const copyCount = signed(vector.field4), destination = pointer(vector.field0);
    copyWords(destination, old, copyCount, width);
    if (!nil(old)) free(old);
    return vector;
  }
  function resize(vector, requested, width) {
    reserve(vector, requested, width);
    const count = signed(vector.field4);
    if (requested > count) initializeInts(pointer(vector.field0), Math.imul(count, width), (requested - count) | 0, width);
    //519180 on a removed tail is an actual RET8.
    vector.field4 = requested;
    return vector;
  }
  function copyMarking(destination, source, mode = false) {
    record(destination); record(source);
    destination.field0 = signed(source.field0);
    for (const [name, width] of [["field4", 1], ["field10", 1], ["field1c", 3], ["field28", 3]]) {
      const input = record(source[name]), output = record(destination[name]);
      const count = signed(input.field4);
      const reloadCount = mode === "shrink" || (mode === "grow" && name !== "field4") || (mode === true && width === 1);
      let destinationBacking;
      if (reloadCount) resize(output, count, width);
      else {
        reserve(output, count, width);
        const previous = signed(output.field4);
        if (count > previous) initializeInts(pointer(output.field0), Math.imul(previous, width), (count - previous) | 0, width);
        if (!(mode === true && name === "field28")) destinationBacking = pointer(output.field0);
        output.field4 = count;
      }
      //46c280's inlined integer copy reloads destination count after4ca750;
      //46c4e0 passes the count captured before resize to49f220/46ccc0.
      const copied = reloadCount ? signed(output.field4) : count;
      const sourceBacking = pointer(input.field0);
      if (destinationBacking === undefined) destinationBacking = pointer(output.field0);
      copyWords(destinationBacking, sourceBacking, copied, width);
    }
    destination.field34 = signed(source.field34);
    return destination;
  }
  function copyVector(destination, source, kind, width) {
    destination.field0 = 0;
    destination.field4 = signed(source.field4);
    const capacity = signed(source.field4); destination.field8 = capacity;
    const allocation = allocate(Math.imul(capacity, kind === "bytes" ? 1 : kind === "markings" ? 0x38 : width * 4), kind);
    const count = signed(destination.field4);
    destination.field0 = allocation;
    if (kind === "markings") initializeMarkings(allocation, count);
    else if (kind === "bytes") for (let i = 0; i < (count >>> 0); i++) write(allocation, i, 0, true);
    else initializeInts(allocation, 0, count, width);
    const copied = signed(destination.field4), sourceBacking = pointer(source.field0), destinationBacking = pointer(destination.field0);
    if (kind === "markings") {
      for (let i = 0; i < copied; i++) copyMarking(markingAt(destinationBacking, i), markingAt(sourceBacking, i), true);
    } else copyWords(destinationBacking, sourceBacking, copied, width, kind === "bytes");
  }
  function destroy(fur) {
    destroyFields(record(fur), ["field68", "field74", "field80", "field94", "fielda0"], true);
  }
  function destroyInline(fur) {
    const cleanup = ["field68", "field74", "field80", "field94", "fielda0"].map(name => () => {
      const vector = record(fur[name]);
      const count = signed(vector.field4); // argument read even by48ad00/519180's empty element destructor
      if (name === "field80") destroyMarkingVector(vector, count);
      else freeVector(vector);
    });
    withUnwind(cleanup, () => unwind(cleanup));
  }
  function deleteFur(fur, flags) {
    destroy(fur);
    if (signed(flags) & 1) free(fur);
    return fur;
  }
  // The inline copy in473100 has the same member constructors as46a7d0.
  // Its caller owns the root allocation; only completed members unwind here.
  function copyConstruct(root, source, lnz) {
    root = allocationView(root, "fur"); source = allocationView(source, "fur");
    const cleanup = [];
    return withUnwind(cleanup, () => {
      root.field0 = lnz;
      copyWords(root.field4, source.field4, 10, 1);
      copyWords(root.field2c, source.field2c, 15, 1);
      for (const [name, kind, width] of [["field68", "ints", 2], ["field74", "bytes", 1], ["field80", "markings", 1], ["field94", "ints", 1], ["fielda0", "ints", 1]]) {
        if (name === "field94") { root.field8c = signed(source.field8c); root.field90 = signed(source.field8c); }
        const vector = member(root, name);
        copyVector(vector, record(source[name]), kind, width);
        if (name !== "fielda0") cleanup.push(() => kind === "markings" ? destroyMarkingVector(vector) : freeVector(vector));
      }
      root.fieldac = signed(source.fieldac instanceof Uint8Array ? source.fieldac[0] : source.fieldac) & 255;
      return root;
    });
  }
  function load(cell, lnz, section) {
    record(cell);
    const temp = {field0: lnz, field4: new Int32Array(10).fill(-1)}, cleanup = [];
    return withUnwind(cleanup, () => {
      for (const [name, kind] of [["field68", "ints"], ["field74", "bytes"], ["field80", "markings"], ["field94", "ints"], ["fielda0", "ints"]]) {
        if (name === "field94") { temp.field8c = 100; temp.field90 = 100; }
        const vector = member(temp, name);
        constructVector(vector, kind, name === "field94" || name === "fielda0");
        cleanup.push(() => name === "field80" ? destroyMarkingVector(vector) : freeVector(vector));
      }
      temp.fieldac = 0; temp.field2c = new Int32Array(15).fill(-1);
      cleanup.length = 0; cleanup.push(() => destroy(temp));
      const old = pointer(cell.value);
      if (!nil(old)) { destroyInline(old); free(old); cell.value = null; }
      if (typeof parse !== "function") fail("recovered parse");
      const parsed = parse.call(world, temp, section);
      if (parsed && typeof parsed.then === "function") fail("synchronous parse");
      const success = typeof parsed === "boolean" ? parsed : (signed(parsed) & 255) !== 0;
      if (success) {
        const root = allocate(0xb0, "fur");
        if (nil(root)) cell.value = null;
        else {
          cleanup.push(() => free(root));
          root.field0 = lnz;
          copyWords(root.field4, temp.field4, 10, 1);
          copyWords(root.field2c, temp.field2c, 15, 1);
          for (const [name, kind, width] of [["field68", "ints", 2], ["field74", "bytes", 1], ["field80", "markings", 1], ["field94", "ints", 1], ["fielda0", "ints", 1]]) {
            if (name === "field94") { root.field8c = signed(temp.field8c); root.field90 = signed(temp.field8c); }
            const vector = member(root, name);
            copyVector(vector, record(temp[name]), kind, width);
            if (name !== "fielda0") cleanup.push(() => kind === "markings" ? destroyMarkingVector(vector) : freeVector(vector));
          }
          root.fieldac = signed(temp.fieldac instanceof Uint8Array ? temp.fieldac[0] : temp.fieldac) & 255;
          cell.value = root;
          cleanup.length = 1; // published root no longer belongs to this frame
        }
      }
      cleanup.length = 0;
      destroyInline(temp);
    });
  }
  return Object.freeze({load, destroy, delete: deleteFur, copyConstruct, constructMarking, destroyMarking,
    initializeMarkings, destroyMarkings, copyMarking, reserve, resize});
}
