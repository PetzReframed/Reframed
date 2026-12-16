import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory, nativeRuntimeMemoryFor, nativeRuntimeByteDataView, nativeByteDataView } from '../../web/shared/native-runtime-memory.js';
import { createNativeRawMemory } from '../../web/petz/native-raw-memory.js';

const setup = () => createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
test('automatic frame storage preserves bytes and releases transient pointers without heap frees', () => {
  const memory = setup(), raw = memory.registerStackStorage(new Uint8Array(0x34).fill(0x6b));
  assert.ok(raw.every(byte => byte === 0x6b));
  const reference = memory.bindView({ backing: raw.subarray(0x10, 0x20) }, raw);
  const token = memory.token(reference);
  assert.equal(memory.resolvePointer(token), reference);
  assert.deepEqual(memory.stackDiagnostics(), { frames: 1, bytes: 0x34 });
  assert.equal(memory.diagnostics().heapAllocations, 0);
  assert.throws(() => memory.hostServices.freeNativePetConstruction(raw), /heap allocation/);
  assert.throws(() => memory.releaseStackStorage(reference), /base allocation/);
  memory.releaseStackStorage(raw);
  assert.deepEqual(memory.stackDiagnostics(), { frames: 0, bytes: 0 });
  assert.throws(() => memory.bytes(reference), /freed/);
  assert.throws(() => memory.resolvePointer(token), /freed/);
  assert.throws(() => memory.releaseStackStorage(raw), /freed/);
  const next = memory.registerStackStorage(new Uint8Array(raw.buffer));
  assert.notEqual(memory.token(next), token);
  assert.throws(() => memory.bytes(reference), /freed/);
  memory.releaseStackStorage(next);
});

test('frame release cannot consume heap or static storage', () => {
  const memory = setup(), heap = memory.hostServices.allocateNativePetConstruction(4);
  const staticBytes = memory.registerStaticStorage(new Uint8Array(4));
  assert.throws(() => memory.releaseStackStorage(heap), /stack frame/);
  assert.throws(() => memory.releaseStackStorage(staticBytes), /stack frame/);
  assert.equal(memory.diagnostics().heapAllocations, 1);
});

test('malloc is size agnostic, preserves provider bytes and owns distinct zero allocations', () => {
  const memory = setup(), heap = memory.hostServices;
  for (const size of [0, 0, 4, 28, 0x144]) {
    const allocation = heap.allocateNativePetConstruction(size);
    assert.ok(allocation instanceof Uint8Array);
    assert.equal(allocation.length, size);
    assert.ok(allocation.every(value => value === 0xa5));
    assert.equal(nativeRuntimeMemoryFor(allocation), memory);
  }
  assert.equal(memory.diagnostics().heapAllocations, 5);
});
test('explicit typed aliases free their owner, reject interior/foreign/double free and stale access', () => {
  const memory = setup(), heap = memory.hostServices, raw = heap.allocateNativePetConstruction(16);
  const view = memory.bindView({ backing: raw }, raw);
  assert.equal(memory.owner(view), raw);
  memory.bytes(view)[3] = 7;
  assert.equal(raw[3], 7);
  assert.throws(() => heap.freeNativePetConstruction(raw.subarray(4)), /base/);
  assert.throws(() => heap.freeNativePetConstruction(new Uint8Array(16)), /owned/);
  heap.freeNativePetConstruction(view);
  assert.throws(() => memory.bytes(raw), /freed/);
  assert.throws(() => heap.freeNativePetConstruction(raw), /freed/);
  assert.equal(memory.diagnostics().heapAllocations, 0);
});
test('pointer word aliases survive raw copies, overlap, scalar overwrites and exact native vtable addresses', () => {
  const memory = setup(), raw = memory.hostServices.allocateNativePetConstruction(20), words = memory.pointerWords(raw);
  const value = {}, table = { address: 0x5a8bac };
  words[0] = value; words[1] = table; words[2] = null;
  assert.equal(words[0], value); assert.equal(words[1], table); assert.equal(words[2], null);
  assert.equal(new DataView(raw.buffer).getUint32(4, true), table.address);
  raw.copyWithin(12, 0, 8);
  assert.equal(words[3], value); assert.equal(words[4], table);
  new DataView(raw.buffer).setUint32(0, 17, true);
  assert.equal(words[0], 17);
  assert.equal(memory.pointerWords(raw), words);
  assert.throws(() => memory.writePointer(raw, 2, value), /aligned/);
  assert.throws(() => memory.writePointer(raw, 20, value), /bounds/);
  memory.writePointer(raw, 0, { address: table.address });
  assert.equal(words[0], table);
  memory.hostServices.freeNativePetConstruction(words);
  assert.throws(() => words[1], /freed/);
});
test('global allocations have separate handles, exact zero flag, retained locks and stale ownership', () => {
  const memory = setup(), host = memory.hostServices;
  const dirty = host.globalAlloc(0x2002, 5), zero = host.globalAlloc(0x2042, 5);
  const bytes = host.globalLock(dirty);
  assert.deepEqual([...bytes], [0xa5, 0xa5, 0xa5, 0xa5, 0xa5]);
  assert.equal(host.globalLock(dirty), bytes);
  assert.equal(host.globalUnlock(dirty), true);
  assert.equal(host.globalUnlock(dirty), false);
  assert.equal(host.getLastError(), 0);
  assert.deepEqual([...host.globalLock(zero)], [0, 0, 0, 0, 0]);
  assert.throws(() => host.freeNativePetConstruction(bytes), /heap/);
  assert.equal(host.globalFree(dirty), null);
  assert.throws(() => memory.bytes(bytes), /freed/);
  assert.equal(host.globalLock(dirty), null);
  assert.equal(host.getLastError(), 6);
  assert.equal(host.globalFree(dirty), dirty);
  host.globalFree(zero);
  assert.equal(memory.diagnostics().globalAllocations, 0);
});
test('zero-sized movable handles are owned discarded blocks and null allocation failures stay null', () => {
  const memory = setup(), host = memory.hostServices, handle = host.globalAlloc(2, 0);
  assert.ok(handle); assert.equal(host.globalLock(handle), null);
  assert.equal(host.globalFree(handle), null);
  const failed = createNativeRuntimeMemory({ allocateBytes: () => null });
  assert.equal(failed.hostServices.allocateNativePetConstruction(8), null);
  assert.equal(failed.hostServices.globalAlloc(2, 8), null);
  assert.equal(failed.hostServices.getLastError(), 8);
});
test('real XMemory allocation lock nesting and free compose with shared global ownership', () => {
  const memory = setup(), world = { ...memory.hostServices, getShlGlobals: () => null };
  const ops = createNativeRawMemory(world), record = {};
  ops.construct(record); ops.allocate(record, 9, 1);
  const raw = ops.lock(record, 0, 0);
  assert.ok(raw.every(value => value === 0));
  assert.equal(ops.lock(record, 0, 0), raw);
  assert.equal(memory.diagnostics().globalLocks, 1);
  ops.free(record);
  assert.equal(record.field18, null);
  assert.equal(memory.diagnostics().globalAllocations, 0);
});
test('provider failures are not converted to successful allocations and overlapping live backing is rejected', () => {
  assert.throws(() => createNativeRuntimeMemory({}), /allocateBytes/);
  const raw = new Uint8Array(16), memory = createNativeRuntimeMemory({ allocateBytes: () => raw });
  memory.hostServices.allocateNativePetConstruction(16);
  assert.throws(() => memory.hostServices.allocateNativePetConstruction(16), /overlapping/);
  const asyncMemory = createNativeRuntimeMemory({ allocateBytes: async () => raw });
  assert.throws(() => asyncMemory.hostServices.allocateNativePetConstruction(16), /synchronous/);
});
test('same-address allocation aliases share tokens while embedded records retain distinct addresses', () => {
  const memory = setup(), raw = memory.hostServices.allocateNativePetConstruction(32);
  const actor = memory.bindView({}, raw), execution = memory.bindView({ backing: raw }, raw);
  const embedded = memory.bindView({ backing: raw.subarray(16, 24) }, raw);
  const rootToken = memory.token(actor), embeddedToken = memory.token(embedded);
  assert.equal(memory.token(raw), rootToken);
  assert.equal(memory.token(execution), rootToken);
  assert.notEqual(embeddedToken, rootToken);
  assert.equal(memory.resolvePointer(rootToken), actor);
  assert.equal(memory.hostServices.resolveRawMemoryPointer(embeddedToken), embedded);
  assert.equal(memory.token(raw.subarray(16, 24)), embeddedToken);
  assert.equal(memory.owner(embedded), raw);
  assert.throws(() => memory.hostServices.freeNativePetConstruction(embedded), /base/);
  memory.hostServices.freeNativePetConstruction(actor);
  assert.throws(() => memory.token(embedded), /freed/);
  assert.throws(() => memory.resolvePointer(rootToken), /freed/);
  assert.throws(() => memory.hostServices.resolveRawMemoryPointer(embeddedToken), /freed/);
});
test('pointer tokens follow a live backing from its offset base to an interior view', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size + 12).subarray(12) });
  const raw = memory.hostServices.allocateNativePetConstruction(16), inside = raw.subarray(4);
  const rootToken = memory.token(raw), innerToken = memory.token(inside);
  let backing = raw, reads = 0;
  const view = memory.bindView({ get backing() { reads++; return backing; } }, raw);
  assert.equal(memory.token(view), rootToken);
  backing = inside;
  assert.equal(memory.token(view), innerToken);
  assert.notEqual(rootToken, innerToken);
  assert.equal(reads, 2);
  memory.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => memory.token(view), /freed/);
  assert.equal(reads, 2);
});
test('fixed globals are byte pointers with no lock count; heaps remain isolated', () => {
  const memory = setup(), foreign = setup(), host = memory.hostServices;
  const handle = host.globalAlloc(0, 3);
  assert.ok(handle instanceof Uint8Array);
  assert.equal(host.globalLock(handle), handle);
  assert.equal(host.globalUnlock(handle), true);
  assert.equal(memory.diagnostics().globalLocks, 0);
  assert.throws(() => foreign.bytes(handle), /owned/);
  assert.equal(foreign.hostServices.globalLock(handle), null);
  assert.equal(foreign.hostServices.getLastError(), 6);
  host.globalFree(handle);
});
test('malformed pointers and allocation provider errors retain the reached prefix', () => {
  let calls = 0;
  const failure = new Error('storage provider failed');
  const memory = createNativeRuntimeMemory({ allocateBytes(size) {
    calls++;
    if (calls === 2) throw failure;
    return new Uint8Array(size).fill(0x7b);
  } });
  const raw = memory.hostServices.allocateNativePetConstruction(8);
  assert.throws(() => memory.hostServices.globalAlloc(2, 12), error => error === failure);
  assert.equal(memory.diagnostics().heapAllocations, 1);
  assert.equal(memory.diagnostics().globalAllocations, 0);
  assert.equal(memory.hostServices.getLastError(), 0);
  for (const malformed of [undefined, true, false, -1, 0x100000000, NaN, 'pointer']) {
    assert.throws(() => memory.writePointer(raw, 0, malformed));
    assert.deepEqual([...raw], new Array(8).fill(0x7b));
  }
  assert.throws(() => memory.pointerWords(raw, 0, 3), /bounds/);
  assert.throws(() => memory.hostServices.allocateNativePetConstruction(-1), /DWORD/);
  assert.equal(calls, 2);
  const opaque = {}, token = memory.token(opaque);
  assert.throws(() => memory.token({ address: token }), /collision/);
  assert.equal(memory.resolvePointer(token), opaque);
});
test('pointer numbering skips explicit addresses even after release and scratch rollback', () => {
  const first = 0xc0000000;
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n), firstToken: first });
  const host = memory.hostServices;
  const live = { address: first + 2 }, retired = host.allocateNativePetConstruction(4);
  retired.address = first + 3;
  assert.equal(memory.token(live), first + 2);
  assert.equal(memory.token(retired), first + 3);
  host.freeNativePetConstruction(retired);
  memory.scratchTokens(() => {
    const temporary = host.allocateNativePetConstruction(4);
    assert.equal(memory.token(temporary), first);
    host.freeNativePetConstruction(temporary);
  });
  assert.equal(memory.token({}), first);
  assert.equal(memory.token({}), first + 1);
  assert.equal(memory.token({}), first + 4);
  assert.equal(memory.resolvePointer(first + 2), live);
  assert.throws(() => memory.resolvePointer(first + 3), /freed/);
  const later = { address: first + 5 };
  assert.equal(memory.token(later), first + 5);
  assert.equal(memory.token({ address: first + 5 }), first + 5);
  assert.equal(memory.resolvePointer(first + 5), later);
  assert.equal(memory.token({}), first + 6);
});

test('reference collisions preserve older tokens through release and cache eviction', () => {
  const memory = setup(), host = memory.hostServices, make = () => host.allocateNativePetConstruction(4);
  const first = make(), id = memory.token(first);
  const other = { address: id + 0x4000 };
  assert.equal(memory.resolvePointer(id), first);
  assert.equal(memory.token(other), other.address);
  assert.equal(memory.resolvePointer(other.address), other);
  assert.equal(memory.resolvePointer(id), first);
  const slots = make(), link = { field4: null, field8: null, fieldc: null };
  memory.writePointer(slots, 0, link);
  const token = new DataView(slots.buffer, slots.byteOffset).getUint32(0, true);
  const newer = make();
  newer.address = token + 64;
  assert.equal(memory.token(newer), newer.address);
  assert.equal(memory.readPointer(slots, 0), link);
  memory.writePointer(slots, 0, null);
  assert.throws(() => memory.resolvePointer(token), /temporary reference/);
  assert.equal(memory.resolvePointer(newer.address), newer);
  host.freeNativePetConstruction(first);
  assert.throws(() => memory.resolvePointer(id), /freed/);
  assert.equal(memory.resolvePointer(other.address), other);
  host.freeNativePetConstruction(newer);
  assert.throws(() => memory.resolvePointer(newer.address), /freed/);
});

test('scratch rollback clears released references on both sides of a slot collision', () => {
  const memory = setup(), host = memory.hostServices;
  const ids = memory.scratchTokens(() => {
    const rows = Array.from({ length: 130 }, () => host.allocateNativePetConstruction(4));
    const tokens = rows.map(value => memory.token(value));
    for (const row of rows) host.freeNativePetConstruction(row);
    return tokens;
  });
  for (const id of ids) {
    const replacement = {};
    assert.equal(memory.token(replacement), id);
    assert.equal(memory.resolvePointer(id), replacement);
  }
});

test('borrowed static storage joins pointer aliases without allocation, clearing or free ownership', () => {
  const memory = setup(), raw = new Uint8Array(16).fill(0x67);
  assert.equal(memory.registerStaticStorage(raw), raw);
  assert.deepEqual([...raw], new Array(16).fill(0x67));
  const marker = {};
  memory.writePointer(raw, 4, marker);
  assert.equal(memory.pointerWords(raw)[1], marker);
  assert.equal(memory.diagnostics().allocatedBytes, 0);
  assert.equal(nativeRuntimeMemoryFor(raw), memory);
  assert.throws(() => memory.hostServices.freeNativePetConstruction(raw), /heap/);
  assert.equal(memory.hostServices.globalFree(raw), raw);
  assert.throws(() => memory.registerStaticStorage(raw.subarray(4)), /overlapping/);
  assert.equal(memory.readPointer(raw, 4), marker);
});


test('base byte lookup preserves identity without bypassing live alias bounds or released owners',()=>{
 const memory=setup(),raw=memory.hostServices.allocateNativePetConstruction(16);
 assert.equal(memory.bytes(raw),raw);raw[3]=37;assert.equal(memory.bytes(raw)[3],37);
 const alias=memory.bindView({backing:raw.subarray(4,8)},raw);
 assert.deepEqual([...memory.bytes(alias)],[165,165,165,165]);
 assert.throws(()=>memory.bytes(alias,0,5),/in-bounds/);
 alias.backing=new Uint8Array(4);assert.throws(()=>memory.bytes(alias),/within owned/);
 for(const offset of[-1,1.5,'0'])assert.throws(()=>memory.bytes(raw,offset),/DWORD/);
 assert.throws(()=>memory.bytes(raw,0,17),/in-bounds/);
 memory.hostServices.freeNativePetConstruction(raw);
 assert.throws(()=>memory.bytes(raw),/freed/);
 const other=setup();assert.throws(()=>other.bytes(raw),/owned allocation/);
});


test('an interior pointer slot validates its view against both ends of the registered owner', () => {
  const memory = setup(), backing = new Uint8Array(48);
  const owner = memory.registerStackStorage(backing.subarray(8, 32));
  const slot = memory.bytes(owner, 4, 8), value = {};
  memory.writePointer(slot, 4, value);
  assert.equal(memory.readPointer(owner, 8), value);
  assert.throws(() => memory.readPointer(slot, 8), /in-bounds pointer/);

  for (const invalid of [backing.subarray(4, 16), backing.subarray(28, 36), new Uint8Array(8)]) {
    memory.bindView(invalid, owner);
    assert.throws(() => memory.readPointer(invalid, 0), /view within owned/);
    assert.throws(() => memory.writePointer(invalid, 0, null), /view within owned/);
  }
  assert.equal(memory.readPointer(slot, 4), value);
  memory.releaseStackStorage(owner);
  assert.throws(() => memory.readPointer(slot, 4), /freed/);
});

test('pointer view reuse reads raw changes and preserves alias-relative offsets, alignment and lifetimes',()=>{
 const memory=setup(),raw=memory.hostServices.allocateNativePetConstruction(16),a={},b={};
 memory.writePointer(raw,4,a);assert.equal(memory.readPointer(raw,4),a);
 const data=new DataView(raw.buffer);data.setUint32(4,memory.token(b),true);assert.equal(memory.readPointer(raw,4),b);
 const alias=memory.bindView({backing:raw.subarray(4,12)},raw);assert.equal(memory.readPointer(alias,0),b);
 memory.writePointer(alias,4,a);assert.equal(memory.readPointer(raw,8),a);
 alias.backing=raw.subarray(8,16);assert.equal(memory.readPointer(alias,0),a);
 assert.throws(()=>memory.readPointer(raw,2),/aligned/);assert.throws(()=>memory.readPointer(raw,16),/in-bounds/);
 const unaligned=memory.bytes(raw,1,8);assert.throws(()=>memory.readPointer(unaligned,0),/aligned/);
 memory.hostServices.freeNativePetConstruction(raw);assert.throws(()=>memory.readPointer(raw,4),/freed/);assert.throws(()=>memory.writePointer(alias,0,null),/freed/);
});

test('cached base byte access retains lifetime identity across alias free and stack-buffer reuse',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(8),access=heap.createByteAccess(raw),alias={};heap.bindView(alias,raw);raw[3]=77;assert.equal(access()[3],77);heap.hostServices.freeNativePetConstruction(alias);assert.throws(access,/freed/);const buffer=new ArrayBuffer(8),first=heap.registerStackStorage(new Uint8Array(buffer)),read=heap.createByteAccess(first);heap.releaseStackStorage(first);const second=heap.registerStackStorage(new Uint8Array(buffer)),next=heap.createByteAccess(second);assert.throws(read,/freed/);assert.equal(next(),second);heap.releaseStackStorage(second);assert.throws(next,/freed/);});
test('cached custom byte access still checks mutable alias backing bounds and foreign owners',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),other=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(8),alias={backing:raw.subarray(0,4)};heap.bindView(alias,raw);const read=heap.createByteAccess(alias);assert.equal(read().length,4);alias.backing=raw.subarray(4,8);alias.backing[0]=11;assert.equal(read()[0],11);alias.backing=new Uint8Array(4);assert.throws(read,/view within owned/);assert.throws(()=>other.createByteAccess(raw),/owned allocation/);});

test('retired reference-link temporaries release their pointer token and target', () => {
  const memory = setup(), heap = memory.hostServices, raw = heap.allocateNativePetConstruction(16).fill(0), target = {};
  const word = (at, offset) => new DataView(at.buffer, at.byteOffset, at.byteLength).getUint32(offset, true);
  const temporary = () => { const ref = { field0: { address: 0x5b5000 }, fieldc: target }; ref.field4 = ref; ref.field8 = ref; return ref; };
  // A ring neighbour holds the temporary twice; the token survives until both slots drop it.
  const first = temporary(); memory.writePointer(raw, 4, first); memory.writePointer(raw, 8, first);
  const token = word(raw, 4); assert.equal(word(raw, 8), token);
  memory.writePointer(raw, 4, raw); assert.equal(memory.readPointer(raw, 8), first);
  memory.writePointer(raw, 8, raw);
  assert.throws(() => memory.resolvePointer(token), /temporary reference that is still held/);
  memory.writePointer(raw, 4, first); assert.notEqual(word(raw, 4), token); assert.equal(memory.readPointer(raw, 4), first);
  // Freeing the holder releases it as well; repeated cycles keep no stale tokens.
  const holder = heap.allocateNativePetConstruction(8).fill(0), second = temporary();
  memory.writePointer(holder, 4, second); const held = word(holder, 4); heap.freeNativePetConstruction(holder);
  assert.throws(() => memory.resolvePointer(held), /temporary reference that is still held/);
  for (let i = 0; i < 1000; i++) { memory.writePointer(raw, 12, temporary()); }
  memory.writePointer(raw, 12, raw); assert.equal(memory.readPointer(raw, 4), first);
});

test('explicitly tokenized or raw-copied temporaries are never released early', () => {
  const memory = setup(), heap = memory.hostServices, raw = heap.allocateNativePetConstruction(16).fill(0);
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const pinned = { fieldc: null }; pinned.field4 = pinned; pinned.field8 = pinned;
  const token = memory.token(pinned); memory.writePointer(raw, 4, pinned); memory.writePointer(raw, 4, null);
  assert.equal(memory.resolvePointer(token), pinned);
  const copied = { fieldc: null }; copied.field4 = copied; copied.field8 = copied;
  memory.writePointer(raw, 4, copied); view.setUint32(8, view.getUint32(4, true), true); view.setUint32(4, 0, true);
  memory.writePointer(raw, 4, null); assert.equal(memory.readPointer(raw, 8), copied);
});

test('owned byte DataViews match checked bytes, keep freed failures and leave unowned storage to callers', () => {
  const memory = setup(), raw = memory.hostServices.allocateNativePetConstruction(16), interior = memory.bytes(raw, 4, 8);
  const base = nativeRuntimeByteDataView(raw);
  assert.deepEqual([base.buffer, base.byteOffset, base.byteLength], [raw.buffer, raw.byteOffset, 16]);
  assert.equal(nativeRuntimeByteDataView(interior), nativeByteDataView(interior));
  assert.equal(nativeRuntimeByteDataView(new Uint8Array(4)), null);
  let calls = 0; const bytes = memory.bytes; memory.bytes = (...args) => { calls++; return bytes(...args); };
  assert.equal(nativeRuntimeByteDataView(raw).byteLength, 16); assert.equal(calls, 1);
  memory.bytes = bytes; memory.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => nativeRuntimeByteDataView(raw), /not been freed/);
  assert.throws(() => nativeRuntimeByteDataView(interior), /not been freed/);
  assert.throws(() => memory.readPointer(raw, 0), /not been freed/);
});

test('a pointer key compares pointers as tokens do, without issuing one',async()=>{
 const {createNativeRuntimeMemory,nativeRuntimePointerKey,nativeRuntimeHeldToken}=await import('../../web/shared/native-runtime-memory.js');
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),allocate=n=>memory.hostServices.allocateNativePetConstruction(n),a=allocate(16),b=allocate(16),first=memory.token(allocate(4));
 const inside=a.subarray(8,12),again=a.subarray(8,12),start=a.subarray(0,4);
 assert.equal(nativeRuntimePointerKey(a),nativeRuntimePointerKey(a));assert.equal(nativeRuntimePointerKey(a),nativeRuntimePointerKey(start));
 assert.notEqual(nativeRuntimePointerKey(a),nativeRuntimePointerKey(b));assert.notEqual(nativeRuntimePointerKey(a),nativeRuntimePointerKey(inside));
 assert.equal(nativeRuntimePointerKey(inside),nativeRuntimePointerKey(again));
 assert.equal(nativeRuntimeHeldToken(a),undefined);assert.equal(nativeRuntimeHeldToken(inside),undefined);
 assert.equal(memory.token(allocate(4)),first+1,'no token was issued by the keys');
 // the same answers as the tokens give
 assert.equal(memory.token(a)===memory.token(start),true);assert.equal(memory.token(inside)===memory.token(again),true);assert.equal(memory.token(a)===memory.token(inside),false);
 const plain={},number=7;assert.equal(nativeRuntimePointerKey(plain),plain);assert.equal(nativeRuntimePointerKey(number),7);assert.equal(nativeRuntimePointerKey(null),null);
});
test('scratchTokens hands back the numbers issued inside it when nothing they name lives on, and none otherwise',async()=>{
 const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heap=memory.hostServices,allocate=n=>heap.allocateNativePetConstruction(n).fill(0),keep=allocate(16),first=memory.token(allocate(4));
 const temporary=()=>{const node={field0:{address:0x5b5000},fieldc:null};node.field4=node;node.field8=node;return node;};
 // Scratch only: two allocations, a pointer between them, an automatic frame, a link temporary written and let go.
 let issued;
 assert.equal(memory.scratchTokens(()=>{
  const a=allocate(8),b=allocate(4),frame=memory.registerStackStorage(new Uint8Array(16));memory.writePointer(a,0,b);memory.writePointer(frame,0,a);memory.writePointer(frame,4,frame.subarray(8,12));
  memory.writePointer(a,4,temporary());memory.writePointer(a,4,null);issued=memory.token(allocate(4));
  assert.equal(issued,first+5,'numbers are issued inside as anywhere');assert.equal(memory.readPointer(frame,0),a);
  memory.releaseStackStorage(frame);heap.freeNativePetConstruction(a);heap.freeNativePetConstruction(b);heap.freeNativePetConstruction(memory.resolvePointer(issued));return 7;
 }),7);
 const next=allocate(4);assert.equal(memory.token(next),first+1,'the numbers went back to the counter');assert.equal(memory.resolvePointer(first+1),next);
 // Something numbered inside lives on: nothing is handed back, and a released number stays released.
 let released;
 memory.scratchTokens(()=>{const lasting=allocate(4),scratch=allocate(4);memory.writePointer(keep,0,lasting);released=memory.token(scratch);heap.freeNativePetConstruction(scratch);});
 assert.equal(released,first+3);assert.throws(()=>memory.resolvePointer(released),/allocation that has not been freed/);
 assert.equal(memory.token(allocate(4)),first+4);assert.equal(memory.token(memory.readPointer(keep,0)),first+2);
 // A failure inside leaves the same rule in force, and scopes nest.
 assert.throws(()=>memory.scratchTokens(()=>{const scratch=allocate(4);memory.token(scratch);heap.freeNativePetConstruction(scratch);throw Error('inside');}),/inside/);
 memory.scratchTokens(()=>{memory.scratchTokens(()=>{const scratch=allocate(4);memory.token(scratch);heap.freeNativePetConstruction(scratch);});const scratch=allocate(4);assert.equal(memory.token(scratch),first+5);heap.freeNativePetConstruction(scratch);});
 assert.equal(memory.token(allocate(4)),first+5);
});
