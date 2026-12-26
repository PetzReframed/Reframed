import { nativeByteDataView, nativeRuntimeAttachments, nativeRuntimeMemoryFor, nativeRuntimeByteAccessIsPure, NativeRuntimeView } from "../shared/native-runtime-memory.js";

// Storage projections only: no native constructor stores, allocation policy,
// uninitialized-byte defaults, or resource acquisition happen here.
// Field widths/layouts follow48cc20,47bb50,4a6700,4c8f70 and4cf750.
// Embedded receivers and convenience aliases share the supplied allocation;
// pointer values use the same heap token map as every other native consumer.
const fail = name => { throw new Error(`Native actor storage requires ${name}.`); };
const key = offset => `field${offset.toString(16)}`;
const views = new WeakMap();
const originalSetHas=Set.prototype.has,ownProperty=Object.hasOwn,prototypeOf=Object.getPrototypeOf;
const originalDataViewPrototype=DataView.prototype,originalDwordRead=DataView.prototype.getInt32,originalDwordWrite=DataView.prototype.setInt32;
const dataViewBuffer=Object.getOwnPropertyDescriptor(DataView.prototype,'buffer').get,dataViewOffset=Object.getOwnPropertyDescriptor(DataView.prototype,'byteOffset').get;
// Typed-array byteOffset, length and subarray through the intrinsic
// %TypedArray%.prototype members, as the property spelling reaches them on any
// typed array without own properties of these names. Heap allocations carry
// private fields and so have many hidden classes; the spelled lookups missed
// these shared functions' inline caches. toStringTag is undefined for every
// value that is not a typed array, which then keeps the spelled lookups.
const TYPED_ARRAY=Object.getPrototypeOf(Uint8Array.prototype),typedMember=name=>Object.getOwnPropertyDescriptor(TYPED_ARRAY,name);
const typedBuffer=typedMember('buffer').get,typedOffset=typedMember('byteOffset').get,typedLength=typedMember('length').get,typedSubarray=typedMember('subarray').value,typedTag=typedMember(Symbol.toStringTag).get;
const resizableBuffer=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'resizable')?.get;
const growableBuffer=typeof SharedArrayBuffer==='function'?Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype,'growable')?.get:undefined;
function isFixedUint8Array(backing){
  if(!(backing instanceof Uint8Array))return false;
  const buffer=typedBuffer.call(backing);
  if(buffer instanceof ArrayBuffer)return !resizableBuffer?.call(buffer);
  return typeof SharedArrayBuffer==='function'&&buffer instanceof SharedArrayBuffer&&!growableBuffer?.call(buffer);
}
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

// Record projections are ordinary objects. Own properties are the projection's
// backing plus any embedded or aliased members, as before. Field names resolve
// through one shared prototype: each canonical fieldN/flagN name gains one
// accessor on first use, and every access repeats the owner lifetime check,
// the record's range and width rules and the live pointer-slot lookup.
// Other spellings, names not yet defined and non-field names reach the
// fallback below, which applies the same rules. Unlike the former Proxy,
// `in` reports names that have accessors, and replacing a record's prototype
// replaces its field accessors.
const BYTE = 1, WORD = 2, DWORD = 4, UNSIGNED = 12;
// Receivers that wrap or inherit from a record (a forwarding Proxy, or
// Object.create(record)) reach its state through this non-enumerable own
// data property; direct records use the private field.
const STATE = Symbol("native heap record state");
class NativeHeapRecordState extends NativeRuntimeView {
  #state; backing;
  constructor(state, backing) { super(); this.#state = state; this.backing = backing; Object.defineProperty(this, STATE, { value: state }); }
  static direct(value) { return typeof value === "object" && value !== null && #state in value ? value.#state : undefined; }
  // A direct record's STATE property is fixed (non-writable and
  // non-configurable) and equals its #state, so one property lookup serves
  // every receiver. Field accessors see records of many shapes, where the
  // private brand check and load cost about twice as much as this lookup.
  static of(value) {
    if (typeof value === "object" && value !== null) {
      const state = value[STATE];
      if (state !== undefined) return state;
    }
    return fail("native heap record receiver");
  }
}
const recordState = NativeHeapRecordState.direct, stateOf = NativeHeapRecordState.of;
// Field accessors live on a fixed chain of class prototypes, at most
// FIELDS_PER_LINK on each; the first link is every record's prototype and the
// last one inherits from the fallback below. A single prototype holding
// thousands of accessors (or one that had a property deleted) is in V8's
// dictionary mode, where each field access cost about 100 ns instead of a few.
// The chain is built once by class extension: linking or deleting later would
// also turn a prototype into a dictionary. Lookups see the same accessors.
const FIELD_LINKS = 32, FIELDS_PER_LINK = 1000;
let FieldLink = class {};
const fieldLinks = [FieldLink.prototype];
for (let i = 1; i < FIELD_LINKS; i++) { FieldLink = class extends FieldLink {}; fieldLinks.unshift(FieldLink.prototype); }
class NativeHeapRecord extends FieldLink {}
const recordPrototype = NativeHeapRecord.prototype;
fieldLinks.unshift(recordPrototype);
const createRecord = (state, backing, type = NativeHeapRecord) => Reflect.construct(NativeHeapRecordState, [state, backing], type);
let fieldLink = 0, fieldLinkSize = 0;
// A layout is the record length with its byte, word and unsigned relative
// offsets. Shared integer layouts precompute kinds[relative] so the accessor
// reads one byte; custom Set or non-integer layouts keep kinds null.
function kindOf(layout, relative, flag) {
  if (flag) return BYTE;
  if (layout.kinds !== null) return relative < layout.length ? layout.kinds[relative] : BYTE;
  return layout.bytes.has(relative) ? BYTE : layout.words.has(relative) ? WORD : layout.unsigned.has(relative) ? UNSIGNED : DWORD;
}
// Base allocation of an unmodified heap: the access check already
// established a live owner; misaligned or out-of-range words and replaced
// readPointer methods take the heap's public path.
// A record views' pointer slots: a Set, which also keeps its integer members
// below POINTER_BITS as a bitmap (16 bits per cell), updated by its own add,
// delete and clear. While a set's has is the intrinsic one, the field
// accessors test membership there instead of hashing.
const POINTER_BITS = 0x100000;
class NativePointerSlots extends Set {
  // A draw projects a fresh BallState with one typed pointer high in the
  // pet allocation. Keep its offset directly until a second slot needs a bitmap.
  #bits = -1;
  add(value) {
    super.add(value);
    if (typeof value === "number" && (value >>> 0) === value && value < POINTER_BITS) {
      let bits = this.#bits;
      if (typeof bits === "number") {
        if (bits < 0 || bits === value) {
          this.#bits = value;
          return this;
        }
        const first = bits;
        bits = this.#bits = new Array((first >>> 4) + 1).fill(0);
        bits[first >>> 4] = 1 << (first & 15);
      }
      const w = value >>> 4;
      while (bits.length <= w) bits.push(0);
      bits[w] |= 1 << (value & 15);
    }
    return this;
  }
  delete(value) {
    const result = super.delete(value), bits = this.#bits;
    if (bits === -1) return result;
    if (typeof bits === "number") {
      if (value === bits) this.#bits = -1;
    } else if (typeof value === "number" && (value >>> 0) === value && (value >>> 4) < bits.length) bits[value >>> 4] &= ~(1 << (value & 15));
    return result;
  }
  clear() { super.clear(); this.#bits = -1; }
  static isEmpty(p) { return p.#bits === -1; }
  static hasFudgerPointer(p) {
    const bits = p.#bits;
    if (bits === -1) return false;
    if (typeof bits === "number") return bits >= 0x1e0 && bits < 0x2c48;
    for (let i = 0x1e0 >>> 4; i < (0x2c40 >>> 4) && i < bits.length; i++) if (bits[i]) return true;
    return bits.length > (0x2c40 >>> 4) && (bits[0x2c40 >>> 4] & 255) !== 0;
  }
  // pointers.has(absolute): one read of has and its call, or, while has is
  // the intrinsic one, the bitmap for an integer below POINTER_BITS.
  static has(p, absolute) {
    const has = p.has;
    if (has !== originalSetHas) return Reflect.apply(has, p, [absolute]);
    if ((absolute >>> 0) !== absolute || absolute >= POINTER_BITS) return originalSetHas.call(p, absolute);
    const bits = p.#bits;
    if (bits === -1) return false;
    if (typeof bits === "number") return bits === absolute;
    const w = absolute >>> 4;
    return w < bits.length && (bits[w] & (1 << (absolute & 15))) !== 0;
  }
  // has(p, absolute) for a set whose has the caller has established is the
  // intrinsic one: the bitmap below POINTER_BITS, else the intrinsic lookup.
  static intrinsicHas(p, absolute) {
    if ((absolute >>> 0) !== absolute || absolute >= POINTER_BITS) return originalSetHas.call(p, absolute);
    const bits = p.#bits;
    if (bits === -1) return false;
    if (typeof bits === "number") return bits === absolute;
    const w = absolute >>> 4;
    return w < bits.length && (bits[w] & (1 << (absolute & 15))) !== 0;
  }
}
const intrinsicPointerMember = NativePointerSlots.intrinsicHas;
const pointerMember = NativePointerSlots.has;
function readPointerSlot(s, absolute) {
  const base = s.base;
  if (base && s.memory.readPointer === base.readPointer && !(absolute & 3) && absolute + 4 <= s.slotLimit) return base.resolvePointer(s.data.getUint32(absolute, true));
  if (base && s.slotLimit < 0 && s.memory.readPointer === base.readPointer && !(absolute & 3) && !(typedOffset.call(s.backing) & 3) && absolute + 4 <= typedLength.call(s.backing)) return base.resolvePointer(s.data.getUint32(absolute, true));
  return s.memory.readPointer(s.backing, absolute);
}
function writePointerSlot(s, absolute, value) {
  s.pointers.add(absolute);
  const base = s.base, write = s.memory.writePointer;
  if (base && write === base.writePointer) base.writeSlot(absolute, value);
  else Reflect.apply(write, s.memory, [s.backing, absolute, value]);
}
// The Case ring head has three fixed pointer slots. Actor and temporary
// reference links have a fourth for the target. Callbacks can replace values and heap hooks.
class NativeLinkHead extends NativeHeapRecord {}
class NativeLinkRecord extends NativeLinkHead {}
NativeLinkHead.prototype.constructor = NativeLinkRecord.prototype.constructor = Object;
for (const offset of [0, 4, 8, 12]) Object.defineProperty(offset === 12 ? NativeLinkRecord.prototype : NativeLinkHead.prototype, key(offset), {
  configurable: true,
  get() {
    const s = stateOf(this);
    if (s.life.freed) s.access();
    return readPointerSlot(s, s.offset + offset);
  },
  set(value) {
    const s = stateOf(this);
    if (s.life.freed) s.access();
    const absolute = s.offset + offset, write = s.memory.writePointer;
    if (write === s.base.writePointer) s.base.writeSlot(absolute, value);
    else Reflect.apply(write, s.memory, [s.backing, absolute, value]);
  },
});
// The raw frame group starts with a numeric table address. Only the
// two ring links and the manager at +c are fixed pointer slots.
class RawFrameLink extends NativeHeapRecord {}
RawFrameLink.prototype.constructor = Object;
for (const name of ['field4', 'field8', 'fieldc']) {
  const from = name === 'fieldc' ? NativeLinkRecord.prototype : NativeLinkHead.prototype;
  Object.defineProperty(RawFrameLink.prototype, name, Object.getOwnPropertyDescriptor(from, name));
}
const rawFrameLinkTypes = {};
export function createNativeRawFrameLink(views) {
  for (const offset of [0x24, 0x28, 0x2c]) views.pointers.add(offset);
  return views.record(0x20, 16, rawFrameLinkTypes);
}
const fixedLinkTypes = {};
// For private records whose four slots remain pointers for their entire lifetime.
// Ordinary 16-byte records can also be rectangles or change pointer membership.
export function createNativeFixedLink(views, offset) {
  for (let i = 0; i < 16; i += 4) views.pointers.add(offset + i);
  return views.record(offset, 16, fixedLinkTypes);
}
const caseHeadTypes = {};
export function createNativeCaseLinkHead(views) {
  for (const offset of [0x43b0, 0x43b4, 0x43b8]) views.pointers.add(offset);
  return views.record(0x43b0, 12, caseHeadTypes);
}
export function createNativeEventLinks(memory, raw, pointers) {
  const base = NativeRuntimeView.base(memory, raw);
  if (!base || !base.fixed || memory.bindView !== base.bindView || raw.length !== 104 || raw.byteOffset % 4 !== 0) return null;
  const layout = layoutFor(16, noFieldOffsets, noFieldOffsets, noFieldOffsets);
  return offset => {
    if (offset < 8 || offset > 88 || (offset - 8) % 16) fail("event link offset");
    for (let i = 0; i < 16; i += 4) pointers.add(offset + i);
    const info = { layout, kinds: layout.kinds, length: 16, offset, access: base.access, life: base.life,
      data: base.data, backing: raw, memory, pointers, pureAccess: true, base, slotLimit: 104 };
    const ref = createRecord(info, raw.subarray(offset, offset + 16), NativeLinkRecord);
    base.attach(ref);
    return ref;
  };
}
function read(s, relative, kind) {
  const absolute = s.offset + relative;
  if (kind === BYTE) return s.data.getUint8(absolute);
  if (kind === WORD) return s.data.getInt16(absolute, true);
  if (s.pointers.has(absolute)) return readPointerSlot(s, absolute);
  return kind === UNSIGNED ? s.data.getUint32(absolute, true) : s.data.getInt32(absolute, true);
}
function write(s, relative, kind, value) {
  const absolute = s.offset + relative;
  if (kind === BYTE) s.data.setUint8(absolute, value);
  else if (kind === WORD) s.data.setInt16(absolute, value, true);
  else if (value === null || typeof value === "object" || s.pointers.has(absolute)) {
    writePointerSlot(s, absolute, value);
  } else s.data.setInt32(absolute, value, true);
}
// Generic field access: the owner check precedes width and range checks.
// A heap base allocation's access only checks its lifetime flag (life), so
// it is called only once that flag is set, to raise the same failure.
function access(s, property, relative, flag) {
  const life = s.life;
  if (life === null || life.freed) s.access();
  const kind = kindOf(s.layout, relative, flag);
  if (relative + (kind & 7) > s.layout.length) fail(`allocated ${String(property)} backing`);
  return kind;
}
// stateOf, access and read/write written out in each accessor, in that
// order, with byte (flag) names in their own literals.
const byteAccessor = (property, relative) => ({ configurable: true, enumerable: false,
  get() {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    if (relative + 1 > s.length) fail(`allocated ${property} backing`);
    return s.data.getUint8(s.offset + relative);
  },
  set(value) {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    if (relative + 1 > s.length) fail(`allocated ${property} backing`);
    s.data.setUint8(s.offset + relative, value);
  },
});
const fieldAccessor = (property, relative) => ({ configurable: true, enumerable: false,
  get() {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    const kinds = s.kinds, kind = kinds !== null ? (relative < s.length ? kinds[relative] : BYTE) : kindOf(s.layout, relative, false);
    if (relative + (kind & 7) > s.length) fail(`allocated ${property} backing`);
    const absolute = s.offset + relative;
    if (kind === BYTE) return s.data.getUint8(absolute);
    if (kind === WORD) return s.data.getInt16(absolute, true);
    if (pointerMember(s.pointers, absolute)) return readPointerSlot(s, absolute);
    return kind === UNSIGNED ? s.data.getUint32(absolute, true) : s.data.getInt32(absolute, true);
  },
  set(value) {
    let s; if (typeof this === "object" && this !== null) s = this[STATE];
    if (s === undefined) return fail("native heap record receiver");
    const life = s.life; if (life === null || life.freed) s.access();
    const kinds = s.kinds, kind = kinds !== null ? (relative < s.length ? kinds[relative] : BYTE) : kindOf(s.layout, relative, false);
    if (relative + (kind & 7) > s.length) fail(`allocated ${property} backing`);
    const absolute = s.offset + relative;
    if (kind === BYTE) s.data.setUint8(absolute, value);
    else if (kind === WORD) s.data.setInt16(absolute, value, true);
    else if (value === null || typeof value === "object" || pointerMember(s.pointers, absolute)) writePointerSlot(s, absolute, value);
    else s.data.setInt32(absolute, value, true);
  },
});
// Every name defineAccessor has given an accessor. Nothing deletes a field
// accessor from the links, so each of these names is found on the chain of
// every record prototype.
const definedNames = new Set();
function defineAccessor(property, relative, flag) {
  if (fieldLinkSize >= FIELDS_PER_LINK && fieldLink < fieldLinks.length - 1) { fieldLink++; fieldLinkSize = 0; }
  fieldLinkSize++;
  definedNames.add(property);
  Object.defineProperty(fieldLinks[fieldLink], property, flag ? byteAccessor(property, relative) : fieldAccessor(property, relative));
}
// Names inherited from Object.prototype keep their ordinary meaning, as they
// did on the former Proxy target.
const fallbackTarget = {}, fallback = new Proxy(fallbackTarget, {
  get(target, property, receiver) {
    const parsed = property in target ? null : field(property);
    if (!parsed) return Reflect.get(target, property, receiver);
    const s = stateOf(receiver), kind = access(s, property, parsed[0], parsed[1]);
    if (property === (parsed[1] ? "flag" : "field") + parsed[0].toString(16)) defineAccessor(property, parsed[0], parsed[1]);
    return read(s, parsed[0], kind);
  },
  set(target, property, value, receiver) {
    const parsed = property in target ? null : field(property);
    if (!parsed) return Reflect.set(target, property, value, receiver);
    const s = stateOf(receiver), kind = access(s, property, parsed[0], parsed[1]);
    if (property === (parsed[1] ? "flag" : "field") + parsed[0].toString(16)) defineAccessor(property, parsed[0], parsed[1]);
    write(s, parsed[0], kind, value); return true;
  },
});
Object.setPrototypeOf(fieldLinks.at(-1), fallback);
// record.constructor is Object, as through the fallback target; assigning
// (not deleting) the class's own constructor keeps the prototype fast.
for (const link of fieldLinks) link.constructor = Object;
const plainLayouts = new Map(), layouts = new Map();
const noFieldOffsets = Object.freeze([]), defaultRecordOptions = Object.freeze({});
const integers = values => Array.isArray(values) && values.every(Number.isInteger);
function layoutFor(length, bytes, words, unsigned) {
  const plain = (bytes === noFieldOffsets && words === noFieldOffsets && unsigned === noFieldOffsets) ||
    (Array.isArray(bytes) && Array.isArray(words) && Array.isArray(unsigned) && !bytes.length && !words.length && !unsigned.length);
  const shared = Number.isInteger(length) && length >= 0 && (plain || (integers(bytes) && integers(words) && integers(unsigned)));
  const id = shared && !plain ? `${length}|${bytes}|${words}|${unsigned}` : null;
  let layout = shared ? (plain ? plainLayouts.get(length) : layouts.get(id)) : undefined;
  if (layout) return layout;
  layout = { length, bytes: new Set(bytes), words: new Set(words), unsigned: new Set(unsigned), kinds: null };
  layout.narrow = [...layout.bytes, ...layout.words, ...layout.unsigned];
  if (shared) {
    const kinds = layout.kinds = new Uint8Array(length).fill(DWORD);
    if (plain) plainLayouts.set(length, layout);
    else {
      for (const [set, kind] of [[layout.unsigned, UNSIGNED], [layout.words, WORD], [layout.bytes, BYTE]]) for (const relative of set) if (relative >= 0 && relative < length) kinds[relative] = kind;
      layouts.set(id, layout);
    }
  }
  return layout;
}

// The 59 Fudgers of an actor (0x1e0 + i*0xb8) are records over the same
// allocation, and the execution record exposes each of their 46 DWORDs under
// its absolute name (byte members as flag<absolute>). Those 2,714 aliases are
// shared accessors on a prototype chain between the execution record and
// recordPrototype, not own properties: defining them per actor (and again in
// ScriptSprite construction) dominated actor construction. Each access still
// reads the actor's own Fudger record, exactly as the former closures did.
const FUDGER_ALIASES = Symbol("native fudger aliases"), FUDGER_BYTES = [4, 0x34, 0x70, 0x7c];
const FUDGER_UNSIGNED = [0x28, 0x2c, 0x38, 0x3c, 0x40, 0x44, 0x48, 0x4c, 0x50, 0x54,
  0x58, 0x5c, 0x60, 0x64, 0x88, 0x8c, 0x90, 0x94, 0xa0, 0xa4, 0xb0, 0xb4];
const FUDGER_TYPES = { bytes: FUDGER_BYTES, unsigned: FUDGER_UNSIGNED };
const fudgerLayout = layoutFor(0xb8, FUDGER_BYTES, noFieldOffsets, FUDGER_UNSIGNED);
const fudgerRecords = new WeakMap(), fudgerAliasNames = new Map(), fudgerAliasNamesByIndex = [];
let FudgerAliasRecord = NativeHeapRecord;
const fudgerAliasLinks = [];
for (let i = 0; i < 3; i++) { FudgerAliasRecord = class extends FudgerAliasRecord {}; fudgerAliasLinks.unshift(FudgerAliasRecord.prototype); }
const fudgerAliasPrototype = fudgerAliasLinks[0];
for (const link of fudgerAliasLinks) link.constructor = Object;
for (let index = 0, count = 0; index < 59; index++) {
  for (let relative = 0; relative < 0xb8; relative += 4) {
    const offset = 0x1e0 + index * 0xb8 + relative, target = key(relative);
    const name = `${FUDGER_BYTES.includes(relative) ? "flag" : "field"}${offset.toString(16)}`;
    fudgerAliasNames.set(name, [index, target]);
    (fudgerAliasNamesByIndex[index] ??= []).push(name);
    Object.defineProperty(fudgerAliasLinks[Math.floor(count++ / 1000)], name, { configurable: true, enumerable: true,
      get() { return fudgerRecords.get(stateOf(this))[index][target]; },
      set(value) { fudgerRecords.get(stateOf(this))[index][target] = value; },
    });
  }
}
// True when owner already reads and writes property as target[targetProperty]
// through the shared Fudger aliases; redefining it would change nothing.
export function nativeActorHasFudgerAlias(owner, property, target, targetProperty) {
  const alias = fudgerAliasNames.get(property), state = recordState(owner);
  return alias !== undefined && state !== undefined && alias[1] === targetProperty && !ownProperty(owner, property)
    && prototypeOf(owner) === fudgerAliasPrototype && fudgerRecords.get(state)?.[alias[0]] === target;
}

// nativeActorHasFudgerAlias(owner, name, target, fieldN) for all 46 alias
// names of Fudger `index` (fieldN being each name's Fudger-relative field).
export function nativeActorHasFudgerAliases(owner, index, target) {
  const names = fudgerAliasNamesByIndex[index], state = recordState(owner);
  if (names === undefined || state === undefined || prototypeOf(owner) !== fudgerAliasPrototype || fudgerRecords.get(state)?.[index] !== target) return false;
  for (const name of names) if (ownProperty(owner, name)) return false;
  return true;
}

export function createNativeHeapRecordViews(memory, allocation, checkedBase = NativeRuntimeView.base(memory, allocation)) {
  // A heap base allocation shares its projection state; its checked lookup
  // fails exactly as the byte access below would.
  let base = checkedBase, heapBase = base, pureAccess = true;
  if (!base) {
    const bases = pureBases.get(memory); base = bases?.get(allocation);
    if (!base) {
      const access = memory.createByteAccess ? memory.createByteAccess(allocation) : () => memory.bytes(allocation);
      const backing = access(), data = isFixedUint8Array(backing) ? nativeByteDataView(backing) : new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
      base = { access, backing, data, pureAccess: nativeRuntimeByteAccessIsPure(access) && nativeRuntimeMemoryFor(backing)===memory };
      if (base.pureAccess && backing === allocation) { if (!bases) pureBases.set(memory, new WeakMap([[allocation, base]])); else bases.set(allocation, base); }
    } else base.access();
    pureAccess = base.pureAccess;
  }
  const { access, backing, data } = base, typed = typedTag.call(backing) !== undefined;
  const pointers = new NativePointerSlots();
  // A pet draw projects just its BallState (or its bounds) from this factory.
  // Keep that first record directly and allocate a map only for other offsets.
  let firstOffset, firstRecord, additional;
  // A fixed-length, DWORD-aligned heap base allocation keeps the bound its
  // pointer reads test; otherwise -1, and each read tests the live backing.
  const slotLimit = heapBase && heapBase.fixed && !(typedOffset.call(backing) & 3) ? typedLength.call(backing) : -1;
  function record(offset, length, options = defaultRecordOptions, initialBase = null) {
    let bytes = noFieldOffsets, words = noFieldOffsets, unsigned = noFieldOffsets, fudgerAliases = false;
    const knownOption = options === defaultRecordOptions || options === FUDGER_TYPES ||
      options === fixedLinkTypes || options === caseHeadTypes || options === rawFrameLinkTypes;
    if (!knownOption) {
      ({ bytes = noFieldOffsets, words = noFieldOffsets, unsigned = noFieldOffsets, [FUDGER_ALIASES]: fudgerAliases = false } = options);
    }
    if (offset < 0 || length < 0 || offset + length > (typed ? typedLength.call(backing) : backing.length)) fail("allocated receiver backing");
    if (firstRecord !== undefined && (offset === firstOffset || (Number.isNaN(offset) && Number.isNaN(firstOffset)))) return firstRecord;
    if (additional !== undefined) {
      const existing = additional.get(offset);
      if (existing !== undefined) return existing;
    }
    const layout = options === FUDGER_TYPES ? fudgerLayout : layoutFor(length, bytes, words, unsigned);
    const type = options === defaultRecordOptions ? NativeHeapRecord :
      options === fixedLinkTypes && slotLimit >= 0 ? NativeLinkRecord :
      options === caseHeadTypes && slotLimit >= 0 ? NativeLinkHead :
      options === rawFrameLinkTypes && slotLimit >= 0 ? RawFrameLink : fudgerAliases ? FudgerAliasRecord : NativeHeapRecord;
    const value = createRecord({ layout, kinds: layout.kinds, length: layout.length, offset, access, life: heapBase ? heapBase.life : null, data, backing, memory, pointers, pureAccess, base: heapBase, slotLimit }, typed ? typedSubarray.call(backing, offset, offset + length) : backing.subarray(offset, offset + length), type);
    if (firstRecord === undefined) { firstOffset = offset; firstRecord = value; }
    else (additional ??= new Map()).set(offset, value);
    if (heapBase && (heapBase === initialBase || memory.bindView === heapBase.bindView)) heapBase.attach(value);
    else {
      const owner = interiorOwners.get(allocation) ?? allocation;
      if (!NativeRuntimeView.attachIfDirect(value, memory, owner)) memory.bindView(value, owner);
    }
    return value;
  }
  // Binding an embedded view must not overwrite the native bytes at its start.
  const embed = (owner, property, value) => Object.defineProperty(owner, property, {
    configurable: true, enumerable: true, value, writable: true,
  });
  return { record, embed, backing, pointers };
}
// Call-site reuse of createNativeHeapRecordViews(memory, owner), its pointer
// slots and record(offset, length). The record is reused only while it matches
// a fresh projection: unchanged pointer slots, prototype, extensibility and
// sole own backing property (no aliases or embeds). Callers still validate the
// receiver; bytes and lifetime stay live.
const PLAIN_RECORDS = Symbol("native plain records");
const plainRecords = new WeakMap();
function plainOwnerCache(owner) {
  const attached = nativeRuntimeAttachments(owner);
  if (attached !== null) {
    let cache = attached[PLAIN_RECORDS];
    if (cache === undefined) {
      cache = plainRecords.get(owner);
      if (cache !== undefined) attached[PLAIN_RECORDS] = cache;
    }
    return cache;
  }
  return plainRecords.get(owner);
}
function storePlainOwnerCache(owner, cache) {
  const attached = nativeRuntimeAttachments(owner);
  if (attached !== null) attached[PLAIN_RECORDS] = cache;
  else plainRecords.set(owner, cache);
}
function plainShape(cached) {
  const value = cached.record, keys = Reflect.ownKeys(value), backing = keys.length === 2 && Object.getOwnPropertyDescriptor(value, "backing");
  return Boolean(backing) && backing.value === cached.backing && backing.writable && backing.enumerable && backing.configurable
    && Object.isExtensible(value) && prototypeOf(value) === recordPrototype;
}
// Short 1- and 2-element plain pointer arrays memoize canonical string keys by
// packed integer code so fast hits allocate no strings while matching `${length}:${pointers}`
// across Array.prototype.join hooks. Frozen plain arrays of 3+ own numeric
// elements memoize per-length keys, rechecking Array.prototype conversion methods on hit.
const arrayToString = Array.prototype.toString, arrayJoin = Array.prototype.join;
const nativeWeakMapGet = WeakMap.prototype.get, nativeMapGet = Map.prototype.get, nativeMapSet = Map.prototype.set;
const shortLayoutKeys = new Map(), layoutKeys = new WeakMap();
function short1LayoutKey(length, p0) {
  const code = (length << 14) | p0;
  let key = nativeMapGet.call(shortLayoutKeys, code);
  if (key === undefined) nativeMapSet.call(shortLayoutKeys, code, key = `${length}:${p0}`);
  return key;
}
function short2LayoutKey(length, p0, p1) {
  const code = -1 - ((length << 20) | (p0 << 10) | p1);
  let key = nativeMapGet.call(shortLayoutKeys, code);
  if (key === undefined) nativeMapSet.call(shortLayoutKeys, code, key = `${length}:${p0},${p1}`);
  return key;
}
function layoutKey(length, pointers) {
  const count = pointers.length;
  if (WeakMap.prototype.get === nativeWeakMapGet && (count === 1 || count === 2) && Array.isArray(pointers) &&
      pointers[Symbol.toPrimitive] === undefined && pointers.toString === arrayToString && pointers.join === arrayJoin &&
      typeof length === "number" && (length >>> 0) === length) {
    if (count === 1 && length < 0x4000) {
      const p0 = pointers[0];
      if (typeof p0 === "number") {
        if ((p0 >>> 0) === p0 && p0 < 0x4000) return short1LayoutKey(length, p0);
        return `${length}:${p0}`;
      }
      return `${length}:${p0 === null || p0 === undefined ? "" : p0}`;
    }
    if (count === 2 && length < 0x400) {
      const p0 = pointers[0];
      if (typeof p0 === "number") {
        const p1 = pointers[1];
        if (typeof p1 === "number") {
          if ((p0 >>> 0) === p0 && p0 < 0x400 && (p1 >>> 0) === p1 && p1 < 0x400) {
            return short2LayoutKey(length, p0, p1);
          }
          return `${length}:${p0},${p1}`;
        }
        return `${length}:${p0},${p1 === null || p1 === undefined ? "" : p1}`;
      }
      const s0 = p0 === null || p0 === undefined ? "" : `${p0}`;
      const p1 = pointers[1];
      return `${length}:${s0},${p1 === null || p1 === undefined ? "" : p1}`;
    }
  }
  const known = typeof pointers === "object" && pointers !== null ? layoutKeys.get(pointers) : undefined;
  if (known !== undefined) {
    if (Array.prototype[Symbol.toPrimitive] === undefined && Array.prototype.toString === arrayToString && Array.prototype.join === arrayJoin) {
      if (known.length === length) return known.key;
      if (known.more !== null) {
        const hit = known.more.get(length);
        if (hit !== undefined) return hit;
      }
      if (typeof length === "number" && length === length) {
        const key = `${length}:${known.joined}`;
        (known.more ??= new Map()).set(length, key);
        return key;
      }
    }
    return `${length}:${pointers}`;
  }
  const key = `${length}:${pointers}`;
  if (typeof length === "number" && length === length && Array.isArray(pointers) &&
      prototypeOf(pointers) === Array.prototype && Object.isFrozen(pointers) &&
      !ownProperty(pointers, Symbol.toPrimitive) && !ownProperty(pointers, "toString") && !ownProperty(pointers, "join") &&
      Array.prototype[Symbol.toPrimitive] === undefined && Array.prototype.toString === arrayToString && Array.prototype.join === arrayJoin) {
    for (let i = 0; i < count; i++) {
      const desc = Object.getOwnPropertyDescriptor(pointers, i);
      if (desc === undefined || !("value" in desc) || typeof desc.value !== "number") return key;
    }
    const joined = key.slice(key.indexOf(":") + 1);
    layoutKeys.set(pointers, { length, key, joined, more: null });
  }
  return key;
}
export function nativePlainHeapRecord(memory, owner, offset, length, pointers = noFieldOffsets) {
  const layout = pointers.length ? layoutKey(length, pointers) : length;
  let cache = plainOwnerCache(owner), cached;
  if (cache !== undefined) {
    if (cache.offset === offset && cache.layout === layout) {
      cached = cache.entry;
    } else if (cache.offsets !== null) {
      cached = cache.offsets.get(offset)?.get(layout);
      if (cached !== undefined) {
        cache.offset = offset;
        cache.layout = layout;
        cache.entry = cached;
      }
    }
  }
  if (cached !== undefined && cached.slots.size === cached.size && plainShape(cached)) return cached.record;
  const views = createNativeHeapRecordViews(memory, owner);
  for (const p of pointers) views.pointers.add(offset + p);
  const record = views.record(offset, length);
  const entry = { record, slots: views.pointers, size: views.pointers.size, backing: record.backing };
  if (cache === undefined) {
    storePlainOwnerCache(owner, { offset, layout, entry, offsets: null });
  } else {
    if (cache.offsets === null) {
      if (cache.offset === offset && cache.layout === layout) {
        cache.entry = entry;
        return record;
      }
      cache.offsets = new Map([[cache.offset, new Map([[cache.layout, cache.entry]])]]);
    }
    let layouts = cache.offsets.get(offset);
    if (layouts === undefined) cache.offsets.set(offset, layouts = new Map());
    layouts.set(layout, entry);
    cache.offset = offset;
    cache.layout = layout;
    cache.entry = entry;
  }
  return record;
}

// A conservative purity guard for native loops which contain no callbacks.
// Custom aliases, pointers promoted into scalar slots, foreign wrappers and
// freed storage keep the ordinary live-access path.
export function nativeActorStorageExecution(actor) {
  const memory = nativeRuntimeMemoryFor(actor);
  if (!memory || Reflect.has(actor, 'backing')) return null;
  const owner = memory.owner(actor), canonical = views.get(owner);
  const execution = Object.getOwnPropertyDescriptor(actor, 'execution')?.value;
  // Native factories can expose their canonical execution on the raw base
  // allocation (Snowflake does this). Accept only that exact data alias;
  // foreign wrappers, interior views and observable accessors stay live.
  if (canonical !== actor && (!(actor instanceof Uint8Array) || actor !== owner || !canonical ||
      Reflect.has(canonical, 'backing') || Object.getOwnPropertyDescriptor(canonical, 'execution')?.value !== execution)) return null;
  return recordState(execution) ? execution : null;
}
// Direct fields are neither own (aliased or embedded) properties, inherited
// Object.prototype names, nor shadowed through a replaced prototype: a name is
// direct on value when it is not an own property of value nor in
// fallbackTarget, and value's prototype is recordPrototype, or
// fudgerAliasPrototype and the name is not a Fudger alias name.
// The names a names array held when tryWriteNativeHeapRecordScalars first
// stored through it, with field() of each. A name read later is parsed again
// unless it is that same string, so a changed element only loses the reuse.
const parsedNameLists = new WeakMap();
const parsedField = (parsed, i, name) => i < parsed.names.length && parsed.names[i] === name ? parsed.fields[i] : field(name);
export function nativeHeapRecordHasDirectFields(value, names, scalar = false) {
  const info = recordState(value); if (!info) return false;
  // The direct-name test for each name, with the prototype read once.
  const prototype = prototypeOf(value), plain = prototype === recordPrototype;
  if (!plain && prototype !== fudgerAliasPrototype) { for (const name of names) return false; return true; }
  // Fast typed path for frozen constant name lists.
  let list = parsedNameLists.get(names);
  const kinds = info.kinds, length = info.length;
  if (list?.frozen) {
    if (!plain && list.hasFudgerAlias) return false;
    const listNames = list.names, offsets = list.offsets, flags = list.flags, count = listNames.length;
    const cleanFallback = prototypeOf(fallbackTarget) === Object.prototype;
    const pointers = info.pointers, baseOffset = info.offset;
    const checkScalar = scalar && (pointers.has !== originalSetHas || !NativePointerSlots.isEmpty(pointers));
    const intrinsicPtr = checkScalar && pointers.has === originalSetHas;
    const plainDword = info.layout === plainLayouts.get(length);
    if (plainDword && list.maxEnd > length) return false;
    if (cleanFallback) {
      if (!checkScalar && plainDword) {
        for (let i = 0; i < count; i++) if (ownProperty(value, listNames[i])) return false;
        return true;
      }
      for (let i = 0; i < count; i++) {
        if (ownProperty(value, listNames[i])) return false;
        const relative = offsets[i];
        if (!plainDword) {
          const kind = flags[i] ? BYTE : (kinds !== null ? (relative < length ? kinds[relative] : BYTE) : kindOf(info.layout, relative, false));
          if (relative + (kind & 7) > length) return false;
        }
        if (checkScalar && (intrinsicPtr ? intrinsicPointerMember(pointers, baseOffset + relative) : pointerMember(pointers, baseOffset + relative))) return false;
      }
      return true;
    }
    for (let i = 0; i < count; i++) {
      const name = listNames[i];
      if (ownProperty(value, name) || name in fallbackTarget) return false;
      const relative = offsets[i];
      const kind = flags[i] ? BYTE : (kinds !== null ? (relative < length ? kinds[relative] : BYTE) : kindOf(info.layout, relative, false));
      if (relative + (kind & 7) > length || (checkScalar && pointerMember(pointers, baseOffset + relative))) return false;
    }
    return true;
  }
  const isPlainArray = Array.isArray(names) && prototypeOf(names) === Array.prototype && !ownProperty(names, Symbol.iterator);
  const canCache = list === undefined && isPlainArray;
  const newNames = canCache ? [] : null, newFields = canCache ? [] : null;
  let step = 0, hasFudgerAlias = false;
  for (const name of names) {
    const parsed = list !== undefined ? parsedField(list, step++, name) : field(name);
    if (!parsed || ownProperty(value, name) || name in fallbackTarget || (!plain && fudgerAliasNames.has(name))) return false;
    if (canCache) {
      newNames.push(name); newFields.push(parsed);
      if (fudgerAliasNames.has(name)) hasFudgerAlias = true;
    }
    const [relative, flag] = parsed;
    const kind = flag ? BYTE : (kinds !== null ? (relative < length ? kinds[relative] : BYTE) : kindOf(info.layout, relative, false));
    if (relative + (kind & 7) > length || (scalar && pointerMember(info.pointers, info.offset + relative))) return false;
  }
  if (canCache) {
    if (Object.isFrozen(names) && prototypeOf(fallbackTarget) === Object.prototype) {
      const offsets = new Int32Array(newFields.length), flags = new Uint8Array(newFields.length);
      let maxEnd = 0;
      for (let i = 0; i < newFields.length; i++) {
        const rel = newFields[i][0], fl = newFields[i][1] ? 1 : 0;
        offsets[i] = rel; flags[i] = fl;
        const end = rel + (fl ? 1 : 4);
        if (end > maxEnd) maxEnd = end;
      }
      parsedNameLists.set(names, { frozen: true, names: newNames, fields: newFields, offsets, flags, maxEnd, hasFudgerAlias });
    } else {
      parsedNameLists.set(names, { frozen: false, names: newNames, fields: newFields });
    }
  }
  return true;
}

// Assigns values[i] to value[names[i]] in order for a record whose names are
// all direct scalar fields (nativeHeapRecordHasDirectFields(..., true)) and
// whose values are numbers, with one owner lifetime check instead of one per
// store. Accessors are defined as the first ordinary store would define them.
// Returns false without storing anything when the record is not eligible.
export function tryWriteNativeHeapRecordScalars(value, names, values) {
  if (!nativeHeapRecordHasDirectFields(value, names, true) || names.length !== values.length) return false;
  for (const item of values) if (typeof item !== "number") return false;
  const s = recordState(value);
  s.access();
  // write() with a number into a slot that is not a pointer slot: the check
  // above excluded pointer slots and nothing here adds one.
  // Every name is direct: not own, not inherited from Object.prototype and,
  // past the record's prototype, only on the field links, so a name that
  // defineAccessor has defined is in value without walking the chain.
  let list = parsedNameLists.get(names);
  const first = list === undefined;
  if (first) { list = { names: [], fields: [] }; parsedNameLists.set(names, list); }
  for (let i = 0; i < names.length; i++) {
    const name = names[i], parsed = first ? field(name) : parsedField(list, i, name), relative = parsed[0], flag = parsed[1];
    if (first) { list.names.push(name); list.fields.push(parsed); }
    if (!definedNames.has(name) && !(name in value)) defineAccessor(name, relative, flag);
    const kind = kindOf(s.layout, relative, flag), absolute = s.offset + relative;
    if (kind === BYTE) s.data.setUint8(absolute, values[i]);
    else if (kind === WORD) s.data.setInt16(absolute, values[i], true);
    else s.data.setInt32(absolute, values[i], true);
  }
  return true;
}

// Only the canonical Fudger layout can prove the motionless Aim case
// without invoking a getter. Every field Aim would touch must already
// use its scalar projection, including the fields it writes back.
const aimFields = [0, 0x10, 0x14, 0x18, 0x20, 0x28, 0x2c, 0x38, 0x3c, 0x58, 0x5c, 0x6c];
const aimNames = aimFields.map(key);
let aimNamesReady = false;
export function nativeFudgerAtTarget(value, input) {
  const s = recordState(value);
  if (s?.layout !== fudgerLayout || !s.base?.fixed || s.life.freed || prototypeOf(value) !== recordPrototype ||
      !(dataViewBuffer.call(s.data) instanceof ArrayBuffer) || prototypeOf(s.pointers) !== NativePointerSlots.prototype ||
      ownProperty(s.pointers, "has") || Set.prototype.has !== originalSetHas) return false;
  // A positive zero speed stays positive zero under finite nonnegative
  // damping. The high word excludes negative zero, infinities and NaNs.
  const d = s.data, at = s.offset;
  if (typedLength.call(s.backing) < at + 0xb8) return false;
  if (d.getInt32(at + 0x10, true) !== input || d.getInt32(at + 0x28, true) !== 0 ||
      d.getInt32(at + 0x2c, true) !== 0 || !(d.getFloat64(at + 0x38, true) >= 0) ||
      d.getUint32(at + 0x5c, true) >= 0x7ff00000) return false;
  // Field names stay installed. Overrides and pointer slots can change on each step.
  if (!aimNamesReady) {
    if (!aimNames.every(name => definedNames.has(name))) return false;
    aimNamesReady = true;
  }
  for (let i = 0; i < aimFields.length; i++) {
    if (ownProperty(value, aimNames[i]) || intrinsicPointerMember(s.pointers, at + aimFields[i])) return false;
  }
  return true;
}

const fudgerKeys = Array.from({ length: 59 }, (_, i) => "0x" + (0x1e0 + 0xb8 * i).toString(16));
const originalByteWrite = originalDataViewPrototype.setUint8, copyBytes = Uint8Array.prototype.set;

// Only the original table and rows can be checked without invoking user code.
// On any override the ordinary loop must still perform the preceding writes.
function directFudgerGroup(actor, execution) {
  const s = recordState(execution);
  if (!s?.base?.fixed || !s.pureAccess || s.life.freed || s.offset !== 0 || views.get(s.backing) !== actor ||
      prototypeOf(execution) !== fudgerAliasPrototype || typedLength.call(s.backing) < 0x2c48 ||
      !(dataViewBuffer.call(s.data) instanceof ArrayBuffer) ||
      Object.getOwnPropertyDescriptor(actor, "execution")?.value !== execution) return null;
  const rows = fudgerRecords.get(s), table = Object.getOwnPropertyDescriptor(actor, "fudgers")?.value;
  if (!rows || fudgerRecords.get(table) !== rows || !ordinaryDwordAccess(s) || ownProperty(s.data, "setUint8") ||
      Object.getOwnPropertyDescriptor(originalDataViewPrototype, "getInt32")?.value !== originalDwordRead ||
      Object.getOwnPropertyDescriptor(originalDataViewPrototype, "setUint8")?.value !== originalByteWrite ||
      Object.getOwnPropertyDescriptor(originalDataViewPrototype, "setInt32")?.value !== originalDwordWrite ||
      prototypeOf(NativePointerSlots.prototype) !== Set.prototype || ownProperty(NativePointerSlots.prototype, "has") ||
      Object.getOwnPropertyDescriptor(Set.prototype, "has")?.value !== originalSetHas ||
      NativePointerSlots.hasFudgerPointer(s.pointers)) return null;
  for (const name of Object.getOwnPropertyNames(execution)) if (fudgerAliasNames.has(name)) return null;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (Object.getOwnPropertyDescriptor(table, fudgerKeys[i])?.value !== row ||
        prototypeOf(row) !== recordPrototype || Object.getOwnPropertyNames(row).length !== 1 ||
        !ownProperty(row, "backing")) return null;
  }
  return s.access() === s.backing ? s : null;
}

// Each ScriptSprite initializes 59 Fudgers with the same ordered stores.
// Only the names, widths and values are constant. Aliases, promoted pointers
// and allocation lifetime must still be checked for each record.
export function createNativeFudgerInitializer(fields) {
  const offsets = fields.map(([offset]) => offset);
  const names = offsets.map(key);
  const values = fields.map(([, value]) => value);
  let ready = false;
  function initialize(value) {
    const s = recordState(value);
    if (!ready || s?.layout !== fudgerLayout || prototypeOf(value) !== recordPrototype) {
      const written = tryWriteNativeHeapRecordScalars(value, names, values);
      if (written && !ready && s.layout === fudgerLayout) ready = names.every(name => definedNames.has(name));
      return written;
    }
    // Once ready, every name resolves on the field links before the fallback.
    // An own override or a promoted pointer still needs the ordinary stores.
    for (let i = 0; i < names.length; i++) {
      if (ownProperty(value, names[i]) || pointerMember(s.pointers, s.offset + offsets[i])) return false;
    }
    s.access();
    const data = s.data, start = s.offset, kinds = s.kinds;
    for (let i = 0; i < offsets.length; i++) {
      const at = offsets[i];
      if (kinds[at] === BYTE) data.setUint8(start + at, values[i]);
      else data.setInt32(start + at, values[i], true);
    }
    return true;
  }

  // Only the full constructor writes all aligned slots except +24 and +ac.
  initialize.group = () => false;
  if (offsets.length !== 44 || new Set(offsets).size !== 44 || values.some(v => !Number.isInteger(v)) ||
      offsets.some(at => !Number.isInteger(at) || at < 0 || at >= 0xb8 || (at & 3) || at === 0x24 || at === 0xac)) return initialize;
  const image = new Uint8Array(59 * 0xb8), template = new DataView(image.buffer);
  for (let i = 0; i < offsets.length; i++) {
    if (fudgerLayout.kinds[offsets[i]] === BYTE) template.setUint8(offsets[i], values[i]);
    else template.setInt32(offsets[i], values[i], true);
  }
  for (let i = 1; i < 59; i++) image.copyWithin(i * 0xb8, 0, 0xb8);
  initialize.group = (actor, execution) => {
    const s = ready && directFudgerGroup(actor, execution);
    if (!s) return false;
    // Refresh all 20 unassigned bytes per row from this actor before copying.
    // The four byte fields leave the upper three bytes of each word untouched.
    for (let start = 0; start < image.length; start += 0xb8) {
      const at = start + 0x1e0;
      template.setInt32(start + 0x24, s.data.getInt32(at + 0x24, true), true);
      template.setInt32(start + 0xac, s.data.getInt32(at + 0xac, true), true);
      for (let i = 0; i < FUDGER_BYTES.length; i++) {
        const offset = FUDGER_BYTES[i], high = s.data.getInt32(at + offset, true) & ~255;
        template.setInt32(start + offset, high | image[start + offset], true);
      }
    }
    copyBytes.call(s.backing, image, 0x1e0);
    return true;
  };
  return initialize;
}

// Optional REP MOVSD path for plain shared records. Eligibility never writes;
// rejected records use the caller's ordinary property path, including its
// original partial-write/failure order. Pointer slots, custom aliases and shifted
// overlap retain the full live property implementation; callers recheck after
// any intervening callback. No pointer read, token conversion or write is skipped.
// The names of count DWORDs from start and whether any of them is a Fudger
// alias name (fudgerAliasNames never changes): property spelling only,
// bounded like the former name arrays.
const copyRanges=new Map();
const fieldNamed=keys=>{for(let i=0;i<keys.length;i++){const k=keys[i];if(typeof k==='string'&&(k.startsWith('field')||k.startsWith('flag')))return true;}return false;};
function copyRange(start,count){
  // The common animation ranges fit in 20 bits of offset and eight of
  // count. Longer ranges keep a string key so no pair shares an entry.
  const id=start<0x100000&&count<256?start*256+count:`${start}:${count}`;
  let range=copyRanges.get(id);
  if(!range){
    const names=Array.from({length:count},(_,i)=>key(start+i*4));
    let fudger=false;
    for(let i=0;i<count;i++)if(fudgerAliasNames.has(names[i]))fudger=true;
    range={names,fudger,allDefined:false};
    if(copyRanges.size<32)copyRanges.set(id,range);
  }
  if(!range.allDefined){
    let all=true;
    for(let i=0;i<range.names.length;i++)if(!definedNames.has(range.names[i])){all=false;break;}
    if(all)range.allDefined=true;
  }
  return range;
}
// A BallState reset asks for the same record and range twice. No callback
// runs between the two eligibility checks, so a single scan covers both.
function plainDwordRange(info,value,start,count,size,inherited){
  for(let i=0;i<info.layout.narrow.length;i++){const relative=info.layout.narrow[i];if(relative>=start&&relative<start+size)return false;}
  // The direct-name test for each name, with the prototype read once and
  // the range's Fudger alias test: value is a direct record, an ordinary
  // object, so no user code runs between these reads.
  const {names,fudger}=copyRange(start,count),prototype=prototypeOf(value);
  if(prototype!==recordPrototype&&(prototype!==fudgerAliasPrototype||fudger))return false;
  for(let i=0;i<count;i++){
    const relative=start+i*4,name=names[i];
    // Pointer membership through the set's bitmap, which its own add,
    // delete and clear keep equal to the intrinsic has (as before, a has
    // defined on the set's class is not consulted).
    if(ownProperty(value,name)||(inherited&&name in fallbackTarget)||intrinsicPointerMember(info.pointers,info.offset+relative))return false;
  }
  return true;
}
function ordinaryDwordAccess(info){
  return Object.getPrototypeOf(info.pointers)===NativePointerSlots.prototype&&!Object.hasOwn(info.pointers,'has')&&
    Object.getPrototypeOf(info.data)===originalDataViewPrototype&&!Object.hasOwn(info.data,'getInt32')&&!Object.hasOwn(info.data,'setInt32');
}
function dwordRuns(destination,destinationOffset,source,sourceOffset,count){
  const d=recordState(destination),s=recordState(source);
  if(!d||!s||!d.pureAccess||!s.pureAccess||d.memory!==s.memory||!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(destinationOffset)||!Number.isSafeInteger(sourceOffset)||destinationOffset<0||sourceOffset<0||destinationOffset%4||sourceOffset%4)return null;
  if(Object.getOwnPropertyDescriptor(Set.prototype,'has')?.value!==originalSetHas)return null;
  if(Object.getOwnPropertyDescriptor(originalDataViewPrototype,'getInt32')?.value!==originalDwordRead||Object.getOwnPropertyDescriptor(originalDataViewPrototype,'setInt32')?.value!==originalDwordWrite)return null;
  if(!ordinaryDwordAccess(s)||(d!==s&&!ordinaryDwordAccess(d)))return null;
  // name in fallbackTarget, for every name below: while fallbackTarget's only
  // prototype is Object.prototype (whose own prototype is always null), true
  // only for an own property of one of the two. With no own name of either
  // starting with field or flag, it is false for every name; otherwise each
  // is tested. No other code runs between this and the tests below.
  const size=count*4;
  if(!Number.isSafeInteger(size)||destinationOffset+size>d.layout.length||sourceOffset+size>s.layout.length)return null;
  const srcRange=copyRange(sourceOffset,count);
  const sameRange=source===destination&&sourceOffset===destinationOffset;
  const dstRange=sameRange?srcRange:copyRange(destinationOffset,count);
  const allDefined=srcRange.allDefined&&dstRange.allDefined&&prototypeOf(fallbackTarget)===Object.prototype;
  const inherited=!allDefined&&(prototypeOf(fallbackTarget)!==Object.prototype||fieldNamed(Reflect.ownKeys(fallbackTarget))||fieldNamed(Reflect.ownKeys(Object.prototype)));
  if(!plainDwordRange(s,source,sourceOffset,count,size,inherited))return null;
  if(!sameRange&&!plainDwordRange(d,destination,destinationOffset,count,size,inherited))return null;
  const from=s.offset+sourceOffset,to=d.offset+destinationOffset;
  try{
    const sourceAddress=dataViewOffset.call(s.data)+from,destinationAddress=dataViewOffset.call(d.data)+to;
    if(dataViewBuffer.call(s.data)===dataViewBuffer.call(d.data)&&sourceAddress!==destinationAddress&&sourceAddress<destinationAddress+size&&destinationAddress<sourceAddress+size)return null;
    // Base allocations have stable storage; mutable alias-backed records are
    // excluded. Access closures still enforce heap/automatic-frame lifetime.
    if(s.access()!==s.backing||d.access()!==d.backing)return null;
  }catch{return null;}
  return [s.data,from,d.data,to,size];
}
export function tryCopyNativeHeapRecordDwords(destination,destinationOffset,source,sourceOffset,count){
  const runs=dwordRuns(destination,destinationOffset,source,sourceOffset,count);if(!runs)return false;
  copyNativeHeapRecordDwordRuns(runs);
  return true;
}
// The eligibility tryCopy/tryEqual establish, for a caller that compares and
// then copies the same ranges (BallState advance): null, or runs that stay
// valid while no record of the pair gains an own or aliased field, pointer
// slot, prototype, layout or lifetime change and the intrinsics stay intact.
export function nativeHeapRecordDwordRuns(destination,destinationOffset,source,sourceOffset,count){
  return dwordRuns(destination,destinationOffset,source,sourceOffset,count);
}
// dwordRuns excluded partly overlapping ranges of one buffer, so moving the
// bytes at once stores what the DWORDs copied one after another would.
const typedCopyWithin=typedMember('copyWithin').value,typedSet=typedMember('set').value,bufferBytes=new WeakMap();
function wholeBuffer(buffer){let bytes=bufferBytes.get(buffer);if(bytes===undefined){bytes=new Uint8Array(buffer);bufferBytes.set(buffer,bytes);}return bytes;}
export function copyNativeHeapRecordDwordRuns(runs){
  const [from,start,to,end,size]=runs,source=dataViewBuffer.call(from),target=dataViewBuffer.call(to),at=dataViewOffset.call(from)+start,into=dataViewOffset.call(to)+end;
  if(source===target)typedCopyWithin.call(wholeBuffer(target),into,at,at+size);
  else typedSet.call(wholeBuffer(target),new Uint8Array(source,at,size),into);
}
// tryEqual's comparison over runs for (left, right) = (destination, source).
export function equalNativeHeapRecordDwordRuns(runs){
  const [r,rightStart,l,leftStart,size]=runs;
  for(let i=0;i<size;i+=4)if(originalDwordRead.call(l,leftStart+i,true)!==originalDwordRead.call(r,rightStart+i,true))return false;
  return true;
}
// The comparison counterpart (BallState::operator== style, first unequal DWORD
// stops it) for records eligible for the copy above: true or false, or null
// (nothing read) when they are not eligible. Eligible DWORDs read through the
// record are exactly these signed words, and reading has no other effect.
export function tryEqualNativeHeapRecordDwords(left,leftOffset,right,rightOffset,count){
  const runs=dwordRuns(left,leftOffset,right,rightOffset,count);if(!runs)return null;
  return equalNativeHeapRecordDwordRuns(runs);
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

const GLOBAL_MACHINE = Symbol("native global pet state machine");
const stateMachineUnsigned = Object.freeze([0x38, 0x3c]);
const stateMachineRecordTypes = Object.freeze({ unsigned: stateMachineUnsigned });
const globalPetStateDescriptors = [...Array.from({ length: 16 }, (_, index) => key(index * 4)), "flag40", "flag41", "field44"].map(name => [
  name,
  {
    configurable: true,
    enumerable: true,
    get() { return this[GLOBAL_MACHINE][name]; },
    set(value) { this[GLOBAL_MACHINE][name] = value; },
  },
]);

export function nativeGlobalPetStateStorage(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory || views.has(allocation)) return allocation;
  const { record, embed, pointers } = createNativeHeapRecordViews(memory, allocation);
  const machine = record(0, 0x54, stateMachineRecordTypes);
  for (const offset of [0, 0x44, 0x48, 0x4c, 0x50]) pointers.add(offset);
  embed(machine, "field44", record(0x44, 16));
  Object.defineProperty(allocation, "backing", { value: machine.backing });
  Object.defineProperty(allocation, GLOBAL_MACHINE, { value: machine });
  for (let i = 0; i < globalPetStateDescriptors.length; i++) {
    const [name, descriptor] = globalPetStateDescriptors[i];
    Object.defineProperty(allocation, name, descriptor);
  }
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

// Interior actors: an object whose AlpoSprite part sits inside its allocation,
// such as a garment's ToySprite at +0x20 behind its Clot base (Sprite_Clot_Flat
// 496bb0). The actor is projected over the interior bytes, its views bind to
// the allocation, its backing gives it its own pointer token (offset +0x20) and
// heap.bytes(actor) its own bytes. Rebuilding an actor from the allocation
// (createNativeActorStorage(memory, memory.owner(x))) returns the interior
// actor. Record views of the allocation itself are unchanged.
const interiorOwners = new WeakMap();
export function createNativeInteriorActorStorage(memory, allocation, offset, length, kind = "alpo") {
  if (memory.owner(allocation) !== allocation) fail("base allocation for an interior actor");
  if (views.has(allocation)) return views.get(allocation);
  const inner = memory.bytes(allocation, offset, length);
  interiorOwners.set(inner, allocation);
  const actor = createNativeActorStorage(memory, inner, kind);
  Object.defineProperty(actor, "backing", { value: inner });
  interiorOwners.set(actor, allocation); //record views of the actor itself bind to the allocation too
  memory.token(actor);
  views.set(allocation, actor);
  return actor;
}
// Record views of an actor's own storage: its allocation for an ordinary actor
// (exactly createNativeHeapRecordViews(memory, memory.owner(actor))), its
// interior bytes for an interior actor, so actor offsets stay actor offsets.
export function nativeActorRecordViews(memory, actor) {
  const inner = actor?.backing;
  return createNativeHeapRecordViews(memory, inner instanceof Uint8Array && interiorOwners.has(inner) ? inner : memory.owner(actor));
}
// Only a base actor can retain its token without consulting a backing view.
export function isNativeBaseActor(allocation, actor) {
  return allocation === actor || (views.get(allocation) === actor && !Reflect.has(actor, 'backing'));
}
// Only a base actor with ordinary class and availability fields can
// continue a compact scene scan without restarting its field checks.
export function isNativeDirectCandidate(raw, actor) {
  if (views.get(raw) !== actor || Reflect.has(actor, "backing")) return false;
  const s = Object.getOwnPropertyDescriptor(actor, "execution")?.value;
  if (!recordState(s) || ownProperty(s, "field0") || ownProperty(s, "flag1c8")) return false;
  const proto = prototypeOf(s);
  return proto === recordPrototype || proto === fudgerAliasPrototype;
}
// The interior actor projected over part of allocation, or null.
export function nativeInteriorActor(allocation) {
  const actor = views.get(allocation);
  return actor !== undefined && interiorOwners.get(actor.backing) === allocation ? actor : null;
}
// The byte offset of an interior actor inside its allocation, or 0.
export function nativeInteriorActorOffset(actor) {
  const inner = actor?.backing;
  return inner instanceof Uint8Array && interiorOwners.has(inner) ? inner.byteOffset - interiorOwners.get(inner).byteOffset : 0;
}
const ALIAS_TARGET = Symbol("native actor alias target");
const STACK_RESET_STATE = Symbol("native stack reset state");
const EXECUTION_TARGETS = Symbol("native actor execution targets");
const actorLengths = Object.freeze({ sprite: 0x1d8, script: 0x343c, alpo: 0x3c6c, utility: 0x3c6c, door: 0x3ca4, pet: 0x4be4 });
const actorWords = Object.freeze([0x3692, 0x3694, 0x39b0, 0x39b2, 0x3e16, 0x4900, 0x4902]);
const actorPetUnsigned = Object.freeze([0x3d38, 0x3d3c]);
const actorSpriteRecordTypes = Object.freeze({ words: actorWords, unsigned: noFieldOffsets, [FUDGER_ALIASES]: false });
const actorExecutionRecordTypes = Object.freeze({ words: actorWords, unsigned: noFieldOffsets, [FUDGER_ALIASES]: true });
const actorPetRecordTypes = Object.freeze({ words: actorWords, unsigned: actorPetUnsigned, [FUDGER_ALIASES]: true });
const spriteBasePointers = Object.freeze([0, 4, 0x20, 0x24, 0x28, 0x130, 0x160, 0x16c, 0x194, 0x1a0]);
const spriteTailPointers = Object.freeze([0x1cc, 0x1d0, 0x1d4]);
const scriptLinkOffsets = Object.freeze([0x3074, 0x32f0, 0x3300, 0x3314, 0x3324, 0x3334, 0x3344, 0x3358, 0x3368, 0x3378]);
const scriptPointers = Object.freeze([0x3168, 0x329c, 0x3354, 0x3390, 0x33a0, 0x33ac, 0x33b8, 0x33c4, 0x33c8, 0x33d4, 0x33e0, 0x33f4, 0x33f8, 0x33fc]);
const scriptTailPointers = Object.freeze([0x3430, 0x3434, 0x3438]);
const alpoPointers = Object.freeze([0x3430, 0x3434, 0x3540, 0x364c, 0x3650, 0x3ba0, 0x3c18]);
const alpoLinkOffsets = Object.freeze([0x3b58, 0x3b7c, 0x3c2c, 0x3c3c, 0x3c4c]);
const doorTailPointers = Object.freeze([0x3c24, 0x3c98, 0x3c9c, 0x3ca0]);
const alpoTailPointers = Object.freeze([0x3c60, 0x3c64, 0x3c68]);
const petMemberLinkOffsets = Object.freeze([0x3cd0, 0x3dc8, 0x3dd8, 0x3ed8, 0x3ee8, 0x3ef8, 0x3f08, 0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0, 0x4930, 0x495c, 0x4a80, 0x4a90, 0x4aa0, 0x4ab0, 0x4ac0, 0x4ad0, 0x4ae0, 0x4af0, 0x4b00, 0x4b10, 0x4b20, 0x4b34, 0x4b58, 0x4ba0, 0x4bb0]);
const petExtraLinkOffsets = Object.freeze([0x3eac, 0x3ebc]);
const petPointers = Object.freeze([0x48e0, 0x48ec, 0x4b48, 0x4bc0, 0x3c28, 0x3d00, 0x3d44, 0x3d48, 0x3d4c, 0x3d50, 0x3d54, 0x3d58, 0x3ea4, 0x4bd8, 0x4bdc, 0x4be0]);
const petShortMembers = Object.freeze([0x48e0, 0x48ec, 0x4b48, 0x4bc0]);
const alpoByteSlices = Object.freeze([[0x3696, 256, key(0x3696)], [0x3796, 256, key(0x3796)], [0x3896, 260, key(0x3896)], [0x39c4, 256, key(0x39c4)]]);
const stackResetPointerDescriptors = [
  ["normalActions", 0x33a0], ["specialActions", 0x33ac],
  ["baseActions", 0x33b8], ["transitions", 0x33c8],
  ["downloadActionIndices", 0x33d4], ["downloadOffsets", 0x33e0],
  ["activeStack", 0x3418], ["selectorValues", 0x33f4],
].map(([name, offset]) => [
  name,
  {
    enumerable: true,
    configurable: true,
    get() { const s = this[STACK_RESET_STATE]; return s.memory.readPointer(s.backing, offset); },
    set(value) { const s = this[STACK_RESET_STATE]; s.memory.writePointer(s.backing, offset, value); },
  },
  key(offset),
  {
    configurable: true,
    enumerable: true,
    get() { return this[EXECUTION_TARGETS].stackReset[name]; },
    set(value) { this[EXECUTION_TARGETS].stackReset[name] = value; },
  },
]);
const capturedValueDescriptors = Array.from({ length: 100 }, (_, i) => {
  const fieldName = key(0x2df8 + i * 4);
  return {
    configurable: true,
    enumerable: true,
    get() { return this[ALIAS_TARGET][fieldName]; },
    set(value) { this[ALIAS_TARGET][fieldName] = value; },
  };
});
const executionStackAliasDescriptors = [];
for (const [group, base, count] of [["stackSlots", 0x3400, 6], ["secondaryStacks", 0x341c, 5]]) {
  for (let i = 0; i < count; i++) {
    executionStackAliasDescriptors.push([
      key(base + i * 4),
      {
        configurable: true,
        enumerable: true,
        get() { return this[EXECUTION_TARGETS][group][i]; },
        set(value) { this[EXECUTION_TARGETS][group][i] = value; },
      },
    ]);
  }
}
const executionField3439Descriptor = {
  configurable: true,
  enumerable: true,
  get() { return this[EXECUTION_TARGETS].update.field9; },
  set(value) { this[EXECUTION_TARGETS].update.field9 = value; },
};
const executionField354cDescriptor = {
  configurable: true,
  enumerable: true,
  get() { return this[EXECUTION_TARGETS].update.field11c; },
  set(value) { this[EXECUTION_TARGETS].update.field11c = value; },
};
const pettingModeDescriptors = Array.from({ length: 40 }, (_, i) => {
  const fieldName = key(0x49ac + i * 4);
  return {
    configurable: true,
    enumerable: true,
    get() { return this[ALIAS_TARGET][fieldName]; },
    set(value) { this[ALIAS_TARGET][fieldName] = value; },
  };
});

export function createNativeActorStorage(memory, allocation, kind = "alpo") {
  if (views.has(allocation)) return views.get(allocation);
  if (!ownProperty(actorLengths, kind)) fail("known actor layout");
  const { record, embed, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  // Pointer classification is layout metadata, independent of constructor
  // writes. A raw copy into a fresh projection must resolve its pointers too.
  const pointerSlots = offsets => { for (let i = 0; i < offsets.length; i++) pointers.add(offsets[i]); };
  const links = offsets => {
    for (let i = 0; i < offsets.length; i++) {
      const offset = offsets[i];
      pointers.add(offset); pointers.add(offset + 4); pointers.add(offset + 8); pointers.add(offset + 12);
    }
  };
  pointerSlots(spriteBasePointers);
  if (kind === "sprite") pointerSlots(spriteTailPointers);
  else {
    links(scriptLinkOffsets);
    pointerSlots(scriptPointers);
    if (kind === "script") pointerSlots(scriptTailPointers);
    else {
      pointerSlots(alpoPointers);
      links(alpoLinkOffsets);
      if (kind === "door") pointerSlots(doorTailPointers);
      else if (kind !== "pet") pointerSlots(alpoTailPointers);
      else {
        links(petMemberLinkOffsets);
        links(petExtraLinkOffsets);
        pointerSlots(petPointers);
      }
    }
  }
  const execution = record(0, actorLengths[kind], kind === "sprite" ? actorSpriteRecordTypes : kind === "pet" ? actorPetRecordTypes : actorExecutionRecordTypes);
  const actor = { execution, fudgers: {}, stackReset: {} };
  embed(execution, "field2c", backing.subarray(0x2c, 0x130));
  memory.bindView(actor, interiorOwners.get(allocation) ?? allocation);
  // Scene-prop views copy Object.getOwnPropertyDescriptor(actor, "field130")
  // directly onto their raw Uint8Array base allocation, so keep field130 receiver-independent.
  Object.defineProperty(actor, "field130", {
    configurable: true,
    enumerable: true,
    get: () => execution.field130,
    set: value => { execution.field130 = value; },
  });
  const member = (offset, length = 16, types) => {
    const value = record(offset, length, types); embed(execution, key(offset), value); return value;
  };
  if (kind === "sprite") member(0x1cc, 12);
  else {
    const fudgers = new Array(59);
    for (let i = 0; i < 59; i++) {
      const fudger = record(0x1e0 + i * 0xb8, 0xb8, FUDGER_TYPES);
      actor.fudgers[fudgerKeys[i]] = fudger; fudgers[i] = fudger;
    }
    fudgerRecords.set(recordState(execution), fudgers);
    fudgerRecords.set(actor.fudgers, fudgers);
    for (let i = 0; i < scriptLinkOffsets.length; i++) member(scriptLinkOffsets[i], 16, fixedLinkTypes);
    const stackReset = actor.stackReset;
    const executionTargets = { stackReset, stackSlots: null, secondaryStacks: null, update: null };
    Object.defineProperty(stackReset, STACK_RESET_STATE, { value: { memory, backing } });
    Object.defineProperty(execution, EXECUTION_TARGETS, { value: executionTargets });
    for (let i = 0; i < stackResetPointerDescriptors.length; i++) {
      const [name, resetDesc, execField, execDesc] = stackResetPointerDescriptors[i];
      Object.defineProperty(stackReset, name, resetDesc);
      Object.defineProperty(execution, execField, execDesc);
    }
    stackReset.requestedFudgers = memory.pointerWords(backing, 0x2c48, 59);
    const capturedValues = stackReset.capturedValues = new Array(100);
    Object.defineProperty(capturedValues, ALIAS_TARGET, { value: execution });
    for (let i = 0; i < 100; i++) Object.defineProperty(capturedValues, i, capturedValueDescriptors[i]);
    const stackSlots = stackReset.stackSlots = memory.pointerWords(backing, 0x3400, 6);
    const secondaryStacks = stackReset.secondaryStacks = memory.pointerWords(backing, 0x341c, 5);
    executionTargets.stackSlots = stackSlots;
    executionTargets.secondaryStacks = secondaryStacks;
    for (let i = 0; i < executionStackAliasDescriptors.length; i++) {
      const [execField, execDesc] = executionStackAliasDescriptors[i];
      Object.defineProperty(execution, execField, execDesc);
    }
    if (kind === "script") member(0x3430, 12);
    else {
      const update = member(0x3430, 0x21c);
      executionTargets.update = update;
      embed(update, "field9", backing.subarray(0x3439, 0x3539));
      embed(update, "field11c", backing.subarray(0x354c, 0x364c));
      Object.defineProperty(execution, "field3439", executionField3439Descriptor);
      Object.defineProperty(execution, "field354c", executionField354cDescriptor);
      member(0x364c);
      for (let i = 0; i < alpoByteSlices.length; i++) {
        const [offset, length, sliceKey] = alpoByteSlices[i];
        embed(execution, sliceKey, backing.subarray(offset, offset + length));
      }
      for (let i = 0; i < alpoLinkOffsets.length; i++) member(alpoLinkOffsets[i], 16, fixedLinkTypes);
      if (kind === "door") member(0x3c98, 12);
      else if (kind !== "pet") member(0x3c60, 12);
      else {
        for (let i = 0; i < petMemberLinkOffsets.length; i++) member(petMemberLinkOffsets[i], 16, fixedLinkTypes);
        for (let i = 0; i < petShortMembers.length; i++) member(petShortMembers[i], 12);
        const event = member(0x3ea4, 0x28);
        embed(event, "field8", record(0x3eac, 16, fixedLinkTypes)); embed(event, "field18", record(0x3ebc, 16, fixedLinkTypes));
        actor.stateMachine = record(0x3d00, 0x44, stateMachineRecordTypes);
        const pettingModes = actor.pettingModes = new Array(40);
        Object.defineProperty(pettingModes, ALIAS_TARGET, { value: execution });
        for (let i = 0; i < 40; i++) Object.defineProperty(pettingModes, i, pettingModeDescriptors[i]);
        member(0x4bd8, 12);
      }
    }
  }
  views.set(allocation, actor); return actor;
}
