import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { nativeHeapRecordDwordRuns, copyNativeHeapRecordDwordRuns, equalNativeHeapRecordDwordRuns, nativeHeapRecordHasDirectFields, tryCopyNativeHeapRecordDwords, tryEqualNativeHeapRecordDwords } from './native-actor-storage.js';
import { createNativeReferenceLink,nativeReferenceRow, NATIVE_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";
import { createNativeRetainedVector, nativeBallStateCapacity } from './native-retained-vector.js';

// Original Petz 5.exe (8679424 bytes), SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// BallState::operator= 4512b0..4513a4 (244 bytes, exclusive end):
// 1e2b4c3dfb6010f6b5b42d3f125038024f08a31b040cf6e837529f60220b790d.
// ScriptSprite::AdvanceToNextBallState 47e700..47e749 (73 bytes):
// 9ddb85a685751211047c68d7cd5d41cd2f5336f96cff42aaeebbdd38a80d7f93.
// BallState::Clear 451110..451188 (120 bytes):
// 885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6.
// ScriptSprite::InitBallStates 4823e0..482402 (34 bytes):
// a110a9d293a99540ae99fccb8af937a205c548384916ef4fb1d29a7868554c3d.
// ScriptSprite::InvalidateBallState 47e5f0..47e5f7 (7 bytes):
// 4dd6ab0a7064d8d1212b9dc4cf5a6c927fb113a4c4b3d1e75ea0f84722ad8251.
// Pins: 4512bb=b94d000000; 4512ca=f3a5; 4512cc=8998e4000000;
// 45132d=8b2b; 451346=e8350b0300; 451395=ff5204;
// 47e712=b939000000; 47e71e=f3a7; 47e723=888b482d0000;
// 47e734=c683492d000001; 47e73f=ff4504.
//
// BallStates are LIVE execution.field<hex> DWORDs, not byte-array snapshots.
// +3084..+31b4 and +31b8..+32e8 (stride 4) contain signed i32 words,
// except +3168/+329c, the reference-list pointers (BallState+e4).
// Output bytes +2d48/+2d49 use execution.flag2d48/flag2d49 (numeric 0/1).
// Raw helpers also copy opaque object/null pointer words at other offsets,
// allowing overlapping projections without converting pointers to JS numbers.
// Comparison stops at the first unequal word among 57; assignment copies 77
// forward DWORDs, including the pointer, then restores the destination pointer.
// This agrees with texture-body's byte lengths, but its immutable snapshot copy
// cannot preserve REP MOVSD overlap, helper side effects or reference ownership.
//
// Reference list: field0 is an array allocation (or null when never indexed),
// field4 signed count, field8 signed capacity, fieldc the embedded link at +c.
// That link has field0 (vtable identity), field4 (next), field8 (previous),
// fieldc (resource identity or null); link.fieldc is list+18, NOT a second copy.
// Links are object identities; an unlinked link points next/previous to itself.
// Every 16-byte array record is an object with fieldc (resource or null).
// A non-null list resource has field130.field4: signed virtual-base displacement.
//
// Synchronous world hooks, required only on the native paths that call them:
// ballStateCapacity(list, signedCount) -> signed capacity             [42e0b0]
// resizeBallStateReferences(list, capacity)                          [45b240]
// constructBallStateReferences(list, allocation, byteOffset, count)  [45b1f0]
// destroyBallStateReferences(list, allocation, byteOffset, count)    [4eaa20]
// assignBallStateReference(destinationRecord, resource)              [481e80]
// linkBallStateResource(link, vtable, resource, signedAdjustedOffset) [vtable+4]
// destroyRetainedReference(record, 0)                               [vtable+8]
// Shared heap actors compose the recovered retained-vector and link bodies.
// Non-heap projections continue to require the explicit hooks above.
// adjustedOffset is (0x130 + resource.field130.field4)|0, relative to resource.
// Hooks retain the world receiver; returned promises are rejected.
const fail = message => { throw new Error(`Native frame reference requires ${message}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const integer = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`${name} signed DWORD`);
  return value === 0 ? 0 : value;
};
const key = offset => `field${offset.toString(16)}`;
// Cache property spelling only, never field contents or descriptors. Bound the
// cache so arbitrary external offsets cannot retain unbounded metadata.
const stateFieldNames = new Map();
function stateKeys(start) {
  let names = stateFieldNames.get(start);
  if (!names) {
    names = Array.from({length:77}, (_, i) => key(start + i * 4));
    if (stateFieldNames.size < 32) stateFieldNames.set(start, names);
  }
  return names;
}
const read = (memory, offset) => integer(memory[key(offset)], key(offset));
const offset = value => {
  if (!Number.isSafeInteger(value) || value < 0 || value % 4 !== 0 || value > 0xfffffecc) fail("aligned DWORD offset");
};
const call = (world, name, ...args) => {
  const callback = world?.[name];
  if (typeof callback !== "function") fail(name);
  const result = callback.call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  return result;
};
const pointer = (value, name) => value === null ? null : object(value, name);
const retainedViews = new WeakMap();
const allocation = value => {
  if (value === null || Array.isArray(value)) return value;
  const memory = nativeRuntimeMemoryFor(value);
  if (!memory) fail("reference allocation or null");
  const owner = memory.owner(value), pointer = memory.bytes(value);
  if (pointer.byteOffset !== owner.byteOffset) fail('base retained array allocation');
  value = owner;
  const bytes = memory.bytes(owner);
  if (retainedViews.has(value)) return retainedViews.get(value);
  // Canonical row identity without resolving stale unused resource pointers.
  const result = Array.from({ length: Math.floor(bytes.length / 16) }, (_, index) => nativeReferenceRow(value,index));
  memory.bindView(result, value); retainedViews.set(value, result);
  return result;
};
const entry = (storage, index) => object(allocation(storage)?.[index], `reference record ${index}`);

const heapWorlds = new WeakMap();
function frameWorld(memory, world) {
  if (!world || !nativeRuntimeMemoryFor(memory)) return world;
  if (heapWorlds.has(world)) return heapWorlds.get(world);
  const lists = new WeakMap();
  const list = value => {
    if (lists.has(value)) return lists.get(value);
    const view = {get field0() {return allocation(value.field0);}, set field0(rows) {value.field0=rows;},
      get field4() {return value.field4;}, set field4(n) {value.field4=n;},
      get field8() {return value.field8;}, set field8(n) {value.field8=n;}};
    lists.set(value,view);return view;
  };
  const destroy = (ref, flags) => {
    if (ref.field0 !== NATIVE_REFERENCE_LINK_VTABLE) fail('destroyRetainedReference for captured table');
    return links.destroy(ref,flags);
  };
  const services = {
    allocateRetainedReferences: size => allocation(call(world,'allocateNativePetConstruction',size)),
    freeRetainedReferences: rows => call(world,'freeNativePetConstruction',rows),
    ballStateCapacity: nativeBallStateCapacity,
    resizeBallStateReferences: (value,capacity) => vectors.resize(list(value),capacity),
    constructBallStateReferences: (_value,rows,start,count) => vectors.construct(rows,start>>>0,count),
    destroyBallStateReferences: (_value,rows,start,count) => {for(let i=0;i<(count>>>0);i++)destroy(rows[start/16+i],0);},
    assignBallStateReference: (ref,resource) => links.assign(ref,resource),
    destroyRetainedReference: destroy,
    resolveReferenceLinkHead: (resource,relative) => (resource.execution??resource)[key(relative)],
    linkBallStateResource(ref,table,resource,relative) {
      if (table !== NATIVE_REFERENCE_LINK_VTABLE) fail('linkBallStateResource for captured table');
      links.link(ref,call(scoped,'resolveReferenceLinkHead',resource,relative));
    },
  };
  const scoped = new Proxy(world,{get(target,name) {
    const value=Reflect.get(target,name,target);
    return value===undefined?services[name]:typeof value==='function'?value.bind(world):value;
  }});
  const links=createNativeReferenceLink(scoped),vectors=createNativeRetainedVector(scoped);
  heapWorlds.set(world,scoped);return scoped;
}

// Offsets identify BallState starts within the supplied raw memory objects.
export function nativeBallStatesEqualRaw(left, leftOffset, right, rightOffset) {
  object(left, "left memory"); object(right, "right memory");
  offset(leftOffset); offset(rightOffset);
  // A new animation frame or an incremented counter settles the comparison
  // before we check the rest of the record. A getter may change later fields.
  let start = 0;
  if (leftOffset === 0x3084 && rightOffset === 0x31b8) {
    if (integer(left.field3084, "field3084") !== integer(right.field31b8, "field31b8")) return false;
    if (integer(left.field3088, "field3088") !== integer(right.field31bc, "field31bc")) return false;
    start = 8;
  }
  const equal = tryEqualNativeHeapRecordDwords(left, leftOffset + start, right, rightOffset + start, 57 - start / 4);
  if (equal !== null) return equal;
  for (let i = start; i < 0xe4; i += 4) {
    if (read(left, leftOffset + i) !== read(right, rightOffset + i)) return false;
  }
  return true;
}

function zeroPlainWords(memory, offset, count) {
  const run = nativeHeapRecordDwordRuns(memory, offset, memory, offset, count);
  if (!run) return false;
  const [view, start] = run;
  for (let at = start; at < start + count * 4; at += 4) view.setInt32(at, 0, true);
  return true;
}

export function zeroNativeBallStateWords(memory, stateOffset) {
  const names = stateKeys(stateOffset);
  let first = 0;
  if ((stateOffset === 0x3084 || stateOffset === 0x31b8) && zeroPlainWords(memory, stateOffset, 57)) {
    // The retained list setter can change the following fields or free
    // the allocation. Check the trailing words only after that store.
    memory[names[57]] = 0;
    if (zeroPlainWords(memory, stateOffset + 0xe8, 19)) return;
    first = 58;
  }
  for (let i = first; i < names.length; i++) memory[names[i]] = 0;
}

// Clear preserves the live list and allocation, not a numeric pointer token.
// Even a null retained pointer faults only after the zero stores and restore.
export function clearNativeBallStateRaw(memory, stateOffset, world) {
  object(memory, "state memory"); offset(stateOffset);
  world = frameWorld(memory, world);
  const retained = memory[key(stateOffset + 0xe4)];
  zeroNativeBallStateWords(memory, stateOffset);
  memory[key(stateOffset + 0xe4)] = retained;
  object(retained, "reference list");
  const count = integer(retained.field4, "field4"), storage = retained.field0;
  for (let i = 0; i < (count >>> 0); i++) {
    call(world, "destroyRetainedReference", entry(storage, i), 0);
  }
  retained.field4 = 0;
  createNativeReferenceLink(world).assign(object(retained.fieldc, "embedded link"), null);
  memory[key(stateOffset + 0xa0)] = -2;
  return memory;
}

// The reference-list pointer (BallState+e4) by its spelled name for the two
// ScriptSprite BallStates (+3084, +31b8), any other by its computed name
// names[57]; the same property either way.
const getList = (memory, offset, names) => offset === 0x3084 ? memory.field3168 : offset === 0x31b8 ? memory.field329c : memory[names[57]];
const setList = (memory, offset, names, value) => { if (offset === 0x3084) memory.field3168 = value; else if (offset === 0x31b8) memory.field329c = value; else memory[names[57]] = value; };
export function copyNativeBallStateRaw(destination, destinationOffset, source, sourceOffset, world) {
  object(destination, "destination memory"); object(source, "source memory");
  offset(destinationOffset); offset(sourceOffset);
  world = frameWorld(destination, world);
  const destinationNames = stateKeys(destinationOffset), sourceNames = stateKeys(sourceOffset);
  const retained = object(getList(destination, destinationOffset, destinationNames), "destination reference list");
  // The flag setter and retained-list getter may have replaced source fields
  // since the comparison. Validate the range after both have run.
  const copiedPrefix=tryCopyNativeHeapRecordDwords(destination,destinationOffset,source,sourceOffset,57);
  // Keep the retained pointer's read/token/write on the ordinary live path.
  // Recheck the trailing scalar range after that operation can invoke aliases.
  for (let i = copiedPrefix?57:0; i < 77; i++) {
    if(copiedPrefix&&i===58&&tryCopyNativeHeapRecordDwords(destination,destinationOffset+232,source,sourceOffset+232,19))break;
    const name = sourceNames[i];
    if (i === 57) {
      const value = getList(source, sourceOffset, sourceNames);
      setList(destination, destinationOffset, destinationNames, value === null || (value && typeof value === "object") ? value : integer(value, name));
      continue;
    }
    const value = source[name];
    destination[destinationNames[i]] = value === null || (value && typeof value === "object")
      ? value : integer(value, name);
  }
  setList(destination, destinationOffset, destinationNames, retained);
  // The source pointer is loaded AFTER the restore, even for self-assignment.
  const incoming = object(getList(source, sourceOffset, sourceNames), "source reference list");
  // read(record, offset) with each name spelled at its access.
  const capacity = integer(retained.field8, "field8"), count = integer(incoming.field4, "field4");
  if (count > capacity) {
    const next = integer(call(world, "ballStateCapacity", retained, count), "capacity result");
    call(world, "resizeBallStateReferences", retained, next);
  }
  const previousCount = integer(retained.field4, "field4");
  if (previousCount < count) {
    call(world, "constructBallStateReferences", retained, allocation(retained.field0),
      previousCount << 4, (count - previousCount) | 0);
  } else if (count < previousCount) {
    call(world, "destroyBallStateReferences", retained, allocation(retained.field0),
      count << 4, (previousCount - count) | 0);
  }
  const destinationRecords = allocation(retained.field0);
  retained.field4 = count;
  const sourceRecords = allocation(incoming.field0);
  for (let i = 0; i < count; i++) {
    const target = entry(destinationRecords, i);
    const resource = pointer(entry(sourceRecords, i).fieldc, "record resource or null");
    call(world, "assignBallStateReference", target, resource);
  }
  const link = object(retained.fieldc, "destination embedded link");
  const resource = pointer(object(incoming.fieldc, "source embedded link").fieldc, "list resource or null");
  if (resource !== pointer(link.fieldc, "destination list resource or null")) {
    const next = object(link.field4, "next link");
    if (next !== link) {
      next.field8 = object(link.field8, "previous link");
      // Native reloads these pointers between writes; aliases can change them.
      object(link.field8, "previous link").field4 = object(link.field4, "next link");
      link.field8 = link;
      link.field4 = link;
    }
    link.fieldc = resource;
    if (resource !== null) {
      const base = object(resource.field130, "resource.field130");
      const vtable = object(link.field0, "link vtable");
      const displacement = integer(base.field4, "field4");
      call(world, "linkBallStateResource", link, vtable, resource, (displacement + 0x130) | 0);
    }
  }
  return destination;
}

const BALL_STATE_META_FIELDS=Object.freeze(['flag2d48','flag2d49','field3168','field329c']);
const RETAINED_HEADER_FIELDS=Object.freeze(['field0','field4','field8']);
const RETAINED_LINK_FIELDS=Object.freeze(['field0','field4','field8','fieldc']);
const BALL_STATE_HOOKS=['ballStateCapacity','resizeBallStateReferences','constructBallStateReferences','destroyBallStateReferences','assignBallStateReference','linkBallStateResource','destroyRetainedReference'];
function fastAdvanceEmptyBallState(execution,flag,world){
  if(world)for(let i=0;i<BALL_STATE_HOOKS.length;i++)if(world[BALL_STATE_HOOKS[i]]!==undefined)return false;
  if(!nativeHeapRecordHasDirectFields(execution,BALL_STATE_META_FIELDS))return false;
  const runs1=nativeHeapRecordDwordRuns(execution,0x3084,execution,0x31b8,57);
  if(!runs1)return false;
  const runs2=nativeHeapRecordDwordRuns(execution,0x3084+232,execution,0x31b8+232,19);
  if(!runs2)return false;
  const retained=execution.field3168,incoming=execution.field329c;
  if(!retained||!incoming||typeof retained!=='object'||typeof incoming!=='object')return false;
  if(!nativeHeapRecordHasDirectFields(retained,RETAINED_HEADER_FIELDS)||!nativeHeapRecordHasDirectFields(incoming,RETAINED_HEADER_FIELDS))return false;
  if(retained.field4!==0||incoming.field4!==0||retained.field8<0)return false;
  const r0=retained.field0,i0=incoming.field0;
  if((r0!==null&&!nativeRuntimeMemoryFor(r0))||(i0!==null&&!nativeRuntimeMemoryFor(i0)))return false;
  const rLink=Object.getOwnPropertyDescriptor(retained,'fieldc')?.value,iLink=Object.getOwnPropertyDescriptor(incoming,'fieldc')?.value;
  if(!rLink||!iLink||!nativeHeapRecordHasDirectFields(rLink,RETAINED_LINK_FIELDS)||!nativeHeapRecordHasDirectFields(iLink,RETAINED_LINK_FIELDS))return false;
  if(rLink.fieldc!==null||iLink.fieldc!==null)return false;
  const equal=equalNativeHeapRecordDwordRuns(runs1);
  const baseOffset=runs1[3]-0x3084,dstView=runs1[2];
  dstView.setUint8(baseOffset+0x2d48,equal?0:1);
  copyNativeHeapRecordDwordRuns(runs1);
  copyNativeHeapRecordDwordRuns(runs2);
  dstView.setUint8(baseOffset+0x2d49,1);
  if(flag)dstView.setInt32(baseOffset+0x31bc,(dstView.getInt32(baseOffset+0x31bc,true)+1)|0,true);
  return true;
}

export function createNativeFrameReference(actor, world) {
  return {
    initBallStates() {
      const execution = object(actor?.execution, "actor.execution");
      clearNativeBallStateRaw(execution, 0x3084, world);
      clearNativeBallStateRaw(execution, 0x31b8, world);
      execution.flag2d49 = 1;
    },
    invalidateBallState() {
      const execution = object(actor?.execution, "actor.execution");
      execution.field3234 = (integer(execution.field3234, "field3234") + 1) | 0;
    },
    advanceToNextBallState(flag) {
      if (typeof flag !== "boolean") fail("boolean advance flag");
      const execution = object(actor?.execution, "actor.execution");
      if (fastAdvanceEmptyBallState(execution, flag, world)) return;
      execution.flag2d48 = Number(!nativeBallStatesEqualRaw(execution, 0x3084, execution, 0x31b8));
      copyNativeBallStateRaw(execution, 0x3084, execution, 0x31b8, world);
      execution.flag2d49 = 1;
      if (flag) execution.field31bc = (integer(execution.field31bc, "field31bc") + 1) | 0;
    },
  };
}
