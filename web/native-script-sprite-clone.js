import {nativeRuntimeMemoryFor, nativeRuntimeSpan} from './native-runtime-memory.js';
import {createNativeActorStorage, createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeScriptSpriteConstruction, NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES as T} from './native-script-sprite-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE, NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {copyNativeBallStateRaw} from './native-frame-reference.js';
import {createNativeRetainedVector, nativeBallStateCapacity} from './native-retained-vector.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {saveNativeStackState, restoreNativeStackState} from './native-stack-state.js';

// ScriptSprite Clone47c550, Restore47c5d0, assignment47c5e0 and deleting
// destructor47c000. XSprite assignment48ce20 owns four history vectors.
// The copy deliberately excludes the snapshot pointer, tables, owned action
// vectors and derived Pet fields. Its raw block preserves padding and pointer
// DWORDs; Stack snapshots preserve the live stack identities.
export function createNativeScriptSpriteClone(world) {
  const fail = name => { throw Error(`Native ScriptSprite clone requires ${name}.`); };
  const nil = value => value === null || value === 0;
  const key = offset => `field${offset.toString(16)}`;
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name](...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  const memory = value => {
    const heap = nativeRuntimeMemoryFor(value);
    if (!heap) fail('shared heap backing');
    heap.bytes(value); return heap;
  };
  const allocate = size => call('allocateNativePetConstruction', size);
  const free = value => call('freeNativePetConstruction', value);
  const arrays = new WeakMap(), facades = new WeakMap();
  function references(raw) {
    if (nil(raw) || Array.isArray(raw)) return raw;
    const heap = memory(raw), owner = heap.owner(raw);
    if (arrays.has(owner)) return arrays.get(owner);
    const views = createNativeHeapRecordViews(heap, owner), rows = [];
    for (let offset = 0; offset < heap.bytes(owner).length; offset += 16) {
      for (const relative of [0, 4, 8, 12]) views.pointers.add(offset + relative);
      const row = views.record(offset, 16), existing = heap.resolvePointer(heap.token(row));
      rows.push(existing?.fieldc !== undefined ? existing : row);
    }
    heap.bindView(rows, owner); arrays.set(owner, rows); return rows;
  }
  function list(raw) {
    if (facades.has(raw)) return facades.get(raw);
    const facade = {};
    Object.defineProperty(facade, 'field0', {get: () => references(raw.field0), set: v => { raw.field0 = v; }});
    for (const name of ['field4', 'field8']) Object.defineProperty(facade, name, {get: () => raw[name], set: v => { raw[name] = v; }});
    facades.set(raw, facade); return facade;
  }
  const services = {
    allocateRetainedReferences: size => references(allocate(size)),
    freeRetainedReferences: free,
    ballStateCapacity: nativeBallStateCapacity,
    resizeBallStateReferences: (value, capacity) => retained.resize(list(value), capacity),
    constructBallStateReferences: (_value, rows, offset, count) => retained.construct(rows, offset >>> 0, count),
    destroyBallStateReferences: (_value, rows, offset, count) => { for (let i = 0; i < (count >>> 0); i++) links.destroy(rows[offset / 16 + i], 0); },
    assignBallStateReference: (ref, resource) => links.assign(ref, resource),
    destroyRetainedReference: (ref, flags) => links.destroy(ref, flags),
    linkBallStateResource(ref, table, resource, offset) {
      if (![T.scriptReference, T.ballzReference, NATIVE_REFERENCE_LINK_VTABLE].includes(table))
        return call('linkBallStateResource', ref, table, resource, offset);
      const head = world.resolveReferenceLinkHead === undefined
        ? (resource.execution ?? resource)[key(offset)] : call('resolveReferenceLinkHead', resource, offset);
      links.link(ref, head);
    },
    resolveReferenceLinkHead(resource, offset) { return (resource.execution ?? resource)[key(offset)]; },
  };
  const scoped = new Proxy(world, {get(target, name) { return Reflect.get(target, name, target) ?? services[name]; }});
  const links = createNativeReferenceLink(scoped), retained = createNativeRetainedVector(scoped);
  function read(raw, offset) { const b = memory(raw).bytes(raw, offset, 4); return new DataView(b.buffer, b.byteOffset, 4).getInt32(0, true); }
  function write(raw, offset, value) { const b = memory(raw).bytes(raw, offset, 4); new DataView(b.buffer, b.byteOffset, 4).setInt32(0, value, true); }
  // copy()'s 0xba9-DWORD loop as one block copy, when both values are live,
  // read through their heaps' own byte access (nativeRuntimeSpan), hold every
  // DWORD the loop reads or writes, and the two ranges do not overlap. The
  // loop calls nothing else and none of its accesses could fail, and a
  // forward copy between separate ranges stores the same bytes. Otherwise
  // false, and the loop runs with its checks and failure order.
  function copyBlock(destination, source) {
    const to = nativeRuntimeSpan(destination), from = nativeRuntimeSpan(source), end = 0x1cc + 0xba9 * 4;
    if (to === null || from === null || to.length < end || from.length < end) return false;
    const target = to.bytes.byteOffset + to.offset + 0x1cc, start = from.bytes.byteOffset + from.offset + 0x1cc;
    if (to.bytes.buffer === from.bytes.buffer && target < start + 0xba9 * 4 && start < target + 0xba9 * 4) return false;
    to.bytes.set(from.bytes.subarray(from.offset + 0x1cc, from.offset + end), to.offset + 0x1cc);
    return true;
  }
  function copyRows(destination, source, count, width) {
    for (let i = 0; i < count; i++) for (const part of width === 16 ? [0, 8, 4, 12] : [0]) {
      const value = read(source, i * width + part); write(destination, i * width + part, value);
    }
  }
  function zero(raw, offset, bytes) { for (let i = 0; i < bytes; i += 4) write(raw, offset + i, 0); }
  //48d360/4ca750 publish capacity before allocation, then reload live counts.
  function resize(s, base, requested, width) {
    const capacity = s[key(base + 8)];
    if (requested > capacity) {
      const grown = Math.max(1, capacity << 1, requested), old = s[key(base)];
      s[key(base + 8)] = grown;
      const next = allocate(Math.imul(grown, width) >>> 0), count = s[key(base + 4)];
      s[key(base)] = next;
      zero(next, 0, Math.imul(count, width) >>> 0);
      copyRows(s[key(base)], old, s[key(base + 4)], width);
      void s[key(base + 4)];
      if (!nil(old)) free(old);
    }
    const count = s[key(base + 4)];
    if (requested > count) zero(s[key(base)], Math.imul(count, width) >>> 0, Math.imul((requested - count) | 0, width) >>> 0);
    s[key(base + 4)] = requested;
  }
  function copySprite(destination, source) {
    const d = destination.execution, s = source.execution;
    for (const name of ['flag136', 'flag137', 'field138', 'flag13c', 'flag13d']) d[name] = s[name];
    for (const offset of [0x140, 0x148, 0x144, 0x14c, 0x150, 0x158, 0x154, 0x15c]) d[key(offset)] = s[key(offset)];
    for (const base of [0x160, 0x194]) {
      resize(d, base, s[key(base + 4)], 16);
      copyRows(d[key(base)], s[key(base)], d[key(base + 4)], 16);
      resize(d, base + 12, s[key(base + 16)], 4);
      copyRows(d[key(base + 12)], s[key(base + 12)], d[key(base + 16)], 4);
      for (const delta of [0x18, 0x1c, 0x24, 0x20, 0x28, 0x2c, 0x30]) d[key(base + delta)] = s[key(base + delta)];
    }
    d.flag1c8 = s.flag1c8;
  }
  function assignBallz(ref, resource) {
    const previous = ref.fieldc;
    if (resource === previous) return resource;
    if (ref.field4 !== ref) {
      previous.field174 = (previous.field174 - 1) | 0;
      if (ref.field4 !== ref) links.detach(ref);
    }
    ref.fieldc = resource;
    if (!nil(resource)) {
      if (ref.field0 === T.ballzReference) links.link(ref, resource.field168);
      else call('linkBallStateResource', ref, ref.field0, resource, 0x168);
      resource.field174 = (resource.field174 + 1) | 0;
    }
    if (!nil(previous) && previous.field174 <= 0) call('destroyNativeScriptBallz', previous, 1);
    return resource;
  }
  function copy(destination, source) {
    memory(destination); memory(source);
    copySprite(destination, source);
    // REP MOVSD is a forward DWORD copy, including overlapping backing.
    if (!copyBlock(destination, source)) for (let i = 0; i < 0xba9; i++) write(destination, 0x1cc + i * 4, read(source, 0x1cc + i * 4));
    const d = destination.execution, s = source.execution;
    assignBallz(d.field3074, s.field3080);
    copyNativeBallStateRaw(d, 0x3084, s, 0x3084, scoped);
    copyNativeBallStateRaw(d, 0x31b8, s, 0x31b8, scoped);
    links.assign(d.field32f0, s.field32fc);
    links.assign(d.field3300, s.field330c);
    d.field3310 = s.field3310;
    for (const base of [0x3314, 0x3324, 0x3334, 0x3344, 0x3358, 0x3368, 0x3378]) links.assign(d[key(base)], s[key(base + 12)]);
    d.field3418 = s.field3418;
    for (let i = 0; i < 6; i++) d[key(0x3400 + i * 4)] = s[key(0x3400 + i * 4)];
    for (let i = 0; i < 5; i++) d[key(0x341c + i * 4)] = s[key(0x341c + i * 4)];
    if (d.flag134) {
      if (d.flag135) {
        const stack = nativeStackStorage(s.field3418), depth = (stack.field84 + 1) | 0, cursor = stack.field98;
        stack.field84 = depth; write(stack, (0x5c + Math.imul(depth, 4)) >>> 0, cursor);
      } else {
        for (let i = 0; i < 6; i++) saveNativeStackState(nativeStackStorage(s[key(0x3400 + i * 4)]));
        for (let i = 0; i < 5; i++) saveNativeStackState(nativeStackStorage(s[key(0x341c + i * 4)]));
      }
    } else if (d.field32ec.execution.flag135) {
      const stack = nativeStackStorage(d.field3418), depth = stack.field84;
      const cursor = read(stack, (0x5c + Math.imul(depth, 4)) >>> 0);
      stack.field98 = cursor; stack.field84 = (depth - 1) | 0;
    } else {
      for (let i = 0; i < 6; i++) restoreNativeStackState(nativeStackStorage(d[key(0x3400 + i * 4)]));
      for (let i = 0; i < 5; i++) restoreNativeStackState(nativeStackStorage(d[key(0x341c + i * 4)]));
    }
  }
  function clone(actor, flag) {
    const raw = allocate(0x343c);
    let result = null;
    if (!nil(raw)) {
      result = createNativeActorStorage(memory(raw), raw, 'script');
      try { createNativeScriptSpriteConstruction(result, scoped).construct(1); }
      catch (error) { if (Number.isInteger(error?.nativeCode)) free(raw); throw error; }
    }
    if (result === null) fail('nonnull clone allocation');
    result.execution.flag134 = 1; result.execution.flag135 = flag & 255;
    copy(result, actor); return result;
  }
  function destroyHead(head) {
    head.field0 = T.linkHead;
    try {
      while (head.field4 !== head) {
        const ref = head.field4;
        if ([NATIVE_REFERENCE_LINK_VTABLE, T.scriptReference].includes(ref.field0)) {
          // These verified tables all inherit406470, whose release slot is RET.
          links.detach(ref); ref.fieldc = null;
        } else call('unlinkReferenceLink', ref, ref.field0);
      }
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) { head.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE; links.detach(head); }
      throw error;
    }
    head.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE; links.detach(head);
  }
  function destroy(actor, flags) {
    createNativeAlpoDestruction(scoped).destroyScript(actor);
    destroyHead(actor.execution.field3430);
    if (flags & 1) free(actor);
    return actor;
  }
  return {clone, restore: copy, copy, copySprite, resize, assignBallz, destroy};
}
