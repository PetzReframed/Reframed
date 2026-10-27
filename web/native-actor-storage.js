import { nativeRuntimeMemoryFor, nativeRuntimeByteAccessIsPure } from "./native-runtime-memory.js";

// Storage projections only: no native constructor stores, allocation policy,
// uninitialized-byte defaults, or resource acquisition happen here.
// Field widths/layouts follow48cc20,47bb50,4a6700,4c8f70 and4cf750.
// Embedded receivers and convenience aliases share the supplied allocation;
// pointer values use the same heap token map as every other native consumer.
const fail = name => { throw new Error(`Native actor storage requires ${name}.`); };
const key = offset => `field${offset.toString(16)}`;
const views = new WeakMap(), recordInfo = new WeakMap();
const originalSetHas=Set.prototype.has,originalReflectHas=Reflect.has;
const originalDataViewPrototype=DataView.prototype,originalDwordRead=DataView.prototype.getInt32,originalDwordWrite=DataView.prototype.setInt32;
const dataViewBuffer=Object.getOwnPropertyDescriptor(DataView.prototype,'buffer').get,dataViewOffset=Object.getOwnPropertyDescriptor(DataView.prototype,'byteOffset').get;
// Only the property spelling is invariant. Width, pointer membership, bytes and
// allocation lifetime remain live on every access.
const parsedFields = new Map();
function field(property) {
  if (typeof property !== "string") return null;
  const known = parsedFields.get(property);
  if (known !== undefined) return known;
  if (!/^(field|flag)[0-9a-f]+$/.test(property)) { if (parsedFields.size < 4096) parsedFields.set(property, null); return null; }
  const parsed = [parseInt(property.replace(/^(field|flag)/, ""), 16), property.startsWith("flag")];
  parsedFields.set(property, parsed); return parsed;
}
// A pure base-allocation access and its DataView are fixed per heap/allocation.
// Reuse still calls access() for each projection, retaining the freed check.
const pureBases = new WeakMap();
// Forwarding shape traps only record that a target gained, lost or froze own
// properties; every operation still reaches the target unchanged.
const reshaped = new WeakSet(), shapeTraps = {
  defineProperty(owner, property, descriptor) { reshaped.add(owner); return Reflect.defineProperty(owner, property, descriptor); },
  deleteProperty(owner, property) { reshaped.add(owner); return Reflect.deleteProperty(owner, property); },
  preventExtensions(owner) { reshaped.add(owner); return Reflect.preventExtensions(owner); },
  setPrototypeOf(owner, prototype) { reshaped.add(owner); return Reflect.setPrototypeOf(owner, prototype); },
};

export function createNativeHeapRecordViews(memory, allocation) {
  let bases = pureBases.get(memory), base = bases?.get(allocation);
  if (!base) {
    const access = memory.createByteAccess ? memory.createByteAccess(allocation) : () => memory.bytes(allocation);
    const backing = access(), data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
    base = { access, backing, data, pureAccess: nativeRuntimeByteAccessIsPure(access) && nativeRuntimeMemoryFor(backing)===memory };
    if (base.pureAccess && backing === allocation) { if (!bases) pureBases.set(memory, bases = new WeakMap()); bases.set(allocation, base); }
  } else base.access();
  const { access, backing, data, pureAccess } = base;
  const pointers = new Set(), cache = new Map();
  function record(offset, length, { bytes = [], words = [], unsigned = [] } = {}) {
    if (offset < 0 || length < 0 || offset + length > backing.length) fail("allocated receiver backing");
    if (cache.has(offset)) return cache.get(offset);
    const byteFields = new Set(bytes), wordFields = new Set(words), unsignedFields = new Set(unsigned);
    const target = { backing: backing.subarray(offset, offset + length) };
    const proxy = new Proxy(target, {
      __proto__: shapeTraps,
      get(owner, property, receiver) {
        if (Reflect.has(owner, property)) return Reflect.get(owner, property, receiver);
        const parsed = field(property); if (!parsed) return undefined;
        access();
        const relative = parsed[0], flag = parsed[1], absolute = offset + relative;
        const width = flag || byteFields.has(relative) ? 1 : wordFields.has(relative) ? 2 : 4;
        if (relative + width > length) fail(`allocated ${String(property)} backing`);
        if (width === 1) return data.getUint8(absolute);
        if (width === 2) return data.getInt16(absolute, true);
        if (pointers.has(absolute)) return memory.readPointer(backing, absolute);
        return unsignedFields.has(relative) ? data.getUint32(absolute, true) : data.getInt32(absolute, true);
      },
      set(owner, property, value, receiver) {
        if (Reflect.has(owner, property)) return Reflect.set(owner, property, value, receiver);
        const parsed = field(property); if (!parsed) return Reflect.set(owner, property, value, receiver);
        access();
        const relative = parsed[0], flag = parsed[1], absolute = offset + relative;
        const width = flag || byteFields.has(relative) ? 1 : wordFields.has(relative) ? 2 : 4;
        if (relative + width > length) fail(`allocated ${String(property)} backing`);
        if (width === 1) data.setUint8(absolute, value);
        else if (width === 2) data.setInt16(absolute, value, true);
        else if (value === null || typeof value === "object" || pointers.has(absolute)) {
          pointers.add(absolute); memory.writePointer(backing, absolute, value);
        } else data.setInt32(absolute, value, true);
        return true;
      },
    });
    recordInfo.set(proxy, { target, pointers, offset, length, byteFields, wordFields, unsignedFields, narrowFields:[...byteFields,...wordFields,...unsignedFields], memory, pureAccess, backing, data, access });
    cache.set(offset, proxy); memory.bindView(proxy, allocation); return proxy;
  }
  // Binding an embedded view must not overwrite the native bytes at its start.
  const embed = (owner, property, value) => Object.defineProperty(owner, property, {
    configurable: true, enumerable: true, value, writable: true,
  });
  return { record, embed, backing, pointers };
}
// Call-site reuse of createNativeHeapRecordViews(memory, owner), its pointer
// slots and record(offset, length). The proxy is reused only while it matches a
// fresh projection: unchanged pointer slots, backing and target (no aliases or
// embeds). Callers still validate the receiver; bytes and lifetime stay live.
const plainRecords = new WeakMap();
export function nativePlainHeapRecord(memory, owner, offset, length, pointers = []) {
  let layouts = plainRecords.get(owner);
  const layout = pointers.length ? `${offset}:${length}:${pointers}` : `${offset}:${length}`, cached = layouts?.get(layout);
  if (cached && cached.slots.size === cached.size && !reshaped.has(cached.target)) return cached.proxy;
  const views = createNativeHeapRecordViews(memory, owner);
  for (const p of pointers) views.pointers.add(offset + p);
  const proxy = views.record(offset, length), { target } = recordInfo.get(proxy);
  if (!layouts) plainRecords.set(owner, layouts = new Map());
  layouts.set(layout, { proxy, slots: views.pointers, size: views.pointers.size, target });
  return proxy;
}

// A conservative purity guard for native loops which contain no callbacks.
// Custom aliases, pointers promoted into scalar slots, foreign wrappers and
// freed storage keep the ordinary live-access path.
export function nativeActorStorageExecution(actor) {
  const memory = nativeRuntimeMemoryFor(actor);
  if (!memory || views.get(memory.owner(actor)) !== actor || Reflect.has(actor, 'backing')) return null;
  const execution = Object.getOwnPropertyDescriptor(actor, 'execution')?.value;
  return recordInfo.has(execution) ? execution : null;
}
export function nativeHeapRecordHasDirectFields(value, names, scalar = false) {
  const info = recordInfo.get(value); if (!info) return false;
  for (const name of names) {
    const parsed = field(name);
    if (!parsed || Reflect.has(info.target, name)) return false;
    const [relative, flag] = parsed, width = flag || info.byteFields.has(relative) ? 1 : info.wordFields.has(relative) ? 2 : 4;
    if (relative + width > info.length || (scalar && info.pointers.has(info.offset + relative))) return false;
  }
  return true;
}

// Optional REP MOVSD path for plain shared records. Eligibility never writes;
// rejected records use the caller's ordinary property path, including its
// original partial-write/failure order. Pointer slots, custom aliases and shifted
// overlap retain the full live property implementation; callers recheck after
// any intervening callback. No pointer read, token conversion or write is skipped.
const copyRangeNames=new Map();
function copyNames(start,count){const id=`${start}:${count}`;let names=copyRangeNames.get(id);if(!names){names=Array.from({length:count},(_,i)=>key(start+i*4));if(copyRangeNames.size<32)copyRangeNames.set(id,names);}return names;}
export function tryCopyNativeHeapRecordDwords(destination,destinationOffset,source,sourceOffset,count){
  const d=recordInfo.get(destination),s=recordInfo.get(source);
  if(!d||!s||!d.pureAccess||!s.pureAccess||d.memory!==s.memory||!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(destinationOffset)||!Number.isSafeInteger(sourceOffset)||destinationOffset<0||sourceOffset<0||destinationOffset%4||sourceOffset%4)return false;
  if(Object.getOwnPropertyDescriptor(Set.prototype,'has')?.value!==originalSetHas||Object.getOwnPropertyDescriptor(Reflect,'has')?.value!==originalReflectHas)return false;
  if(Object.getOwnPropertyDescriptor(originalDataViewPrototype,'getInt32')?.value!==originalDwordRead||Object.getOwnPropertyDescriptor(originalDataViewPrototype,'setInt32')?.value!==originalDwordWrite)return false;
  for(const info of[s,d])if(Object.getPrototypeOf(info.target)!==Object.prototype||Object.getPrototypeOf(info.pointers)!==Set.prototype||Object.hasOwn(info.pointers,'has')||Object.getPrototypeOf(info.data)!==originalDataViewPrototype||Object.hasOwn(info.data,'getInt32')||Object.hasOwn(info.data,'setInt32'))return false;
  const size=count*4;
  if(!Number.isSafeInteger(size)||destinationOffset+size>d.length||sourceOffset+size>s.length)return false;
  for(const [info,start]of[[s,sourceOffset],[d,destinationOffset]]){
    for(let i=0;i<info.narrowFields.length;i++){const relative=info.narrowFields[i];if(relative>=start&&relative<start+size)return false;}
    const names=copyNames(start,count);
    for(let i=0;i<count;i++){
      const relative=start+i*4;
      if(originalReflectHas(info.target,names[i])||originalSetHas.call(info.pointers,info.offset+relative))return false;
    }
  }
  const from=s.offset+sourceOffset,to=d.offset+destinationOffset;
  try{
    const sourceAddress=dataViewOffset.call(s.data)+from,destinationAddress=dataViewOffset.call(d.data)+to;
    if(dataViewBuffer.call(s.data)===dataViewBuffer.call(d.data)&&sourceAddress!==destinationAddress&&sourceAddress<destinationAddress+size&&destinationAddress<sourceAddress+size)return false;
    // Base allocations have stable storage; mutable alias-backed records are
    // excluded. Access closures still enforce heap/automatic-frame lifetime.
    for(const info of[s,d]){
      const live=info.access();
      if(live!==info.backing)return false;
    }
  }catch{return false;}
  for(let i=0;i<size;i+=4)originalDwordWrite.call(d.data,to+i,originalDwordRead.call(s.data,from+i,true),true);
  return true;
}

export function createNativeActorRetainedStorage(memory, allocation) {
  if (views.has(allocation)) return views.get(allocation);
  const { record, embed, pointers } = createNativeHeapRecordViews(memory, allocation), retained = record(0, 0x1c);
  for (const offset of [0, 0xc, 0x10, 0x14, 0x18]) pointers.add(offset);
  embed(retained, "fieldc", record(0xc, 0x10));
  views.set(allocation, retained); return retained;
}

export function nativeActorRetainedView(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  return memory ? createNativeActorRetainedStorage(memory, allocation) : allocation;
}

export function nativeActorDwords(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation;
  const raw = memory.bytes(allocation);
  if (raw.byteOffset % 4 || raw.byteLength % 4) fail("aligned DWORD vector backing");
  return new Int32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
}

export function nativeActorPointers(allocation) {
  if (Array.isArray(allocation)) return allocation;
  const memory = nativeRuntimeMemoryFor(allocation);
  return memory ? memory.pointerWords(allocation) : allocation;
}

export function nativeGlobalPetStateStorage(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory || views.has(allocation)) return allocation;
  const { record, embed, pointers } = createNativeHeapRecordViews(memory, allocation);
  const machine = record(0, 0x54, { unsigned: [0x38, 0x3c] });
  for (const offset of [0, 0x44, 0x48, 0x4c, 0x50]) pointers.add(offset);
  embed(machine, "field44", record(0x44, 16));
  Object.defineProperty(allocation, "backing", { value: machine.backing });
  const fields = [...Array.from({ length: 16 }, (_, index) => key(index * 4)), "flag40", "flag41", "field44"];
  for (const name of fields) Object.defineProperty(allocation, name, {
    configurable: true, enumerable: true, get: () => machine[name], set: value => { machine[name] = value; },
  });
  views.set(allocation, allocation); return allocation;
}

export function createNativeUpdateInterfaceStorage(memory, allocation) {
  if (views.has(allocation)) return views.get(allocation);
  const { record, embed, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  const value = record(0, 0x228);
  for (const offset of [0, 4, 0x110, 0x21c, 0x220, 0x224]) pointers.add(offset);
  embed(value, "field9", backing.subarray(9, 0x109));
  embed(value, "field11c", backing.subarray(0x11c, 0x21c));
  embed(value, "field21c", record(0x21c, 12));
  views.set(allocation, value); return value;
}

export function createNativeActorStorage(memory, allocation, kind = "alpo") {
  if (views.has(allocation)) return views.get(allocation);
  const lengths = { sprite: 0x1d8, script: 0x343c, alpo: 0x3c6c, utility: 0x3c6c, door: 0x3ca4, pet: 0x4be4 };
  if (!(kind in lengths)) fail("known actor layout");
  const { record, embed, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  // Pointer classification is layout metadata, independent of constructor
  // writes. A raw copy into a fresh projection must resolve its pointers too.
  const pointerSlots = offsets => { for (const offset of offsets) pointers.add(offset); };
  const links = offsets => { for (const offset of offsets) pointerSlots([offset, offset + 4, offset + 8, offset + 12]); };
  pointerSlots([0, 4, 0x20, 0x24, 0x28, 0x130, 0x160, 0x16c, 0x194, 0x1a0]);
  if (kind === "sprite") pointerSlots([0x1cc, 0x1d0, 0x1d4]);
  else {
    links([0x3074, 0x32f0, 0x3300, 0x3314, 0x3324, 0x3334, 0x3344, 0x3358, 0x3368, 0x3378]);
    pointerSlots([0x3168, 0x329c, 0x3354, 0x3390, 0x33a0, 0x33ac,
      0x33b8, 0x33c4, 0x33c8, 0x33d4, 0x33e0, 0x33f4, 0x33f8, 0x33fc]);
    if (kind === "script") pointerSlots([0x3430, 0x3434, 0x3438]);
    else {
      pointerSlots([0x3430, 0x3434, 0x3540, 0x364c, 0x3650, 0x3ba0, 0x3c18]);
      links([0x3b58, 0x3b7c, 0x3c2c, 0x3c3c, 0x3c4c]);
      if (kind === "door") pointerSlots([0x3c24, 0x3c98, 0x3c9c, 0x3ca0]);
      else if (kind !== "pet") pointerSlots([0x3c60, 0x3c64, 0x3c68]);
      else {
        links([0x3cd0, 0x3dc8, 0x3dd8, 0x3ed8, 0x3ee8, 0x3ef8, 0x3f08,
          0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0, 0x4930, 0x495c, 0x4a80, 0x4a90,
          0x4aa0, 0x4ab0, 0x4ac0, 0x4ad0, 0x4ae0, 0x4af0, 0x4b00, 0x4b10, 0x4b20,
          0x4b34, 0x4b58, 0x4ba0, 0x4bb0, 0x3eac, 0x3ebc]);
        pointerSlots([0x48e0, 0x48ec, 0x4b48, 0x4bc0, 0x3c28, 0x3d00, 0x3d44,
          0x3d48, 0x3d4c, 0x3d50, 0x3d54, 0x3d58, 0x3ea4, 0x4bd8, 0x4bdc, 0x4be0]);
      }
    }
  }
  const execution = record(0, lengths[kind], { words: [0x3692, 0x3694, 0x39b0, 0x39b2, 0x3e16, 0x4900, 0x4902],
    unsigned: kind === "pet" ? [0x3d38, 0x3d3c] : [] });
  const actor = { execution, fudgers: {}, stackReset: {} };
  embed(execution, "field2c", backing.subarray(0x2c, 0x130));
  memory.bindView(actor, allocation);
  const alias = (owner, property, target, targetProperty) => Object.defineProperty(owner, property, {
    configurable: true, enumerable: true, get: () => target[targetProperty], set: value => { target[targetProperty] = value; },
  });
  alias(actor, "field130", execution, "field130");
  const member = (offset, length = 16, types) => {
    const value = record(offset, length, types); embed(execution, key(offset), value); return value;
  };
  if (kind === "sprite") member(0x1cc, 12);
  else {
    const unsigned = [0x28, 0x2c, 0x38, 0x3c, 0x40, 0x44, 0x48, 0x4c, 0x50, 0x54,
      0x58, 0x5c, 0x60, 0x64, 0x88, 0x8c, 0x90, 0x94, 0xa0, 0xa4, 0xb0, 0xb4];
    for (let i = 0; i < 59; i++) {
      const offset = 0x1e0 + i * 0xb8;
      const fudger = record(offset, 0xb8, { bytes: [4, 0x34, 0x70, 0x7c], unsigned });
      actor.fudgers[`0x${offset.toString(16)}`] = fudger;
      for (let relative = 0; relative < 0xb8; relative += 4) {
        alias(execution, `${[4, 0x34, 0x70, 0x7c].includes(relative) ? "flag" : "field"}${(offset + relative).toString(16)}`, fudger, key(relative));
      }
    }
    for (const offset of [0x3074, 0x32f0, 0x3300, 0x3314, 0x3324, 0x3334, 0x3344, 0x3358, 0x3368, 0x3378]) member(offset);
    for (const [name, offset] of [["normalActions", 0x33a0], ["specialActions", 0x33ac],
      ["baseActions", 0x33b8], ["transitions", 0x33c8],
      ["downloadActionIndices", 0x33d4], ["downloadOffsets", 0x33e0],
      ["activeStack", 0x3418], ["selectorValues", 0x33f4]]) {
      Object.defineProperty(actor.stackReset, name, { enumerable: true, configurable: true,
        get: () => memory.readPointer(backing, offset), set: value => memory.writePointer(backing, offset, value) });
      alias(execution, key(offset), actor.stackReset, name);
    }
    actor.stackReset.requestedFudgers = memory.pointerWords(backing, 0x2c48, 59);
    actor.stackReset.capturedValues = new Array(100);
    for (let i = 0; i < 100; i++) alias(actor.stackReset.capturedValues, i, execution, key(0x2df8 + i * 4));
    actor.stackReset.stackSlots = memory.pointerWords(backing, 0x3400, 6);
    actor.stackReset.secondaryStacks = memory.pointerWords(backing, 0x341c, 5);
    for (const [name, base, count] of [["stackSlots", 0x3400, 6], ["secondaryStacks", 0x341c, 5]]) {
      for (let i = 0; i < count; i++) alias(execution, key(base + i * 4), actor.stackReset[name], i);
    }
    if (kind === "script") member(0x3430, 12);
    else {
      const update = member(0x3430, 0x21c);
      embed(update, "field9", backing.subarray(0x3439, 0x3539));
      embed(update, "field11c", backing.subarray(0x354c, 0x364c));
      alias(execution, "field3439", update, "field9");
      alias(execution, "field354c", update, "field11c");
      member(0x364c);
      for (const [offset, length] of [[0x3696, 256], [0x3796, 256], [0x3896, 260], [0x39c4, 256]]) {
        embed(execution, key(offset), backing.subarray(offset, offset + length));
      }
      for (const offset of [0x3b58, 0x3b7c, 0x3c2c, 0x3c3c, 0x3c4c]) member(offset);
      if (kind === "door") member(0x3c98, 12);
      else if (kind !== "pet") member(0x3c60, 12);
      else {
        for (const offset of [0x3cd0, 0x3dc8, 0x3dd8, 0x3ed8, 0x3ee8, 0x3ef8, 0x3f08,
          0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0, 0x4930, 0x495c, 0x4a80, 0x4a90,
          0x4aa0, 0x4ab0, 0x4ac0, 0x4ad0, 0x4ae0, 0x4af0, 0x4b00, 0x4b10, 0x4b20,
          0x4b34, 0x4b58, 0x4ba0, 0x4bb0]) member(offset);
        for (const offset of [0x48e0, 0x48ec, 0x4b48, 0x4bc0]) member(offset, 12);
        const event = member(0x3ea4, 0x28);
        embed(event, "field8", record(0x3eac, 16)); embed(event, "field18", record(0x3ebc, 16));
        actor.stateMachine = record(0x3d00, 0x44, { unsigned: [0x38, 0x3c] });
        actor.pettingModes = new Array(40);
        for (let i = 0; i < 40; i++) alias(actor.pettingModes, i, execution, key(0x49ac + i * 4));
        member(0x4bd8, 12);
      }
    }
  }
  views.set(allocation, actor); return actor;
}
