import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeAreaConstruction, createNativeAreaStorage, NATIVE_AREA_TABLES as T } from '../../web/petz/native-area-construction.js';
import { createNativeAreaRegistration } from '../../web/petz/native-area-registration.js';
import { createNativeOberonStorage, createNativeOberonConstruction, bindNativeOberonGlobals,
  nativeOberonSceneReferences } from '../../web/petz/native-oberon-construction.js';
import { createNativePetUtilitySprites } from '../../web/petz/native-pet-utility-sprites.js';
import { NATIVE_PET_CONSTRUCTION_VTABLES } from '../../web/petz/native-pet-construction.js';
import { createNativeSceneMembership } from '../../web/petz/native-scene-membership.js';
import { createNativeReferenceLink } from '../../web/petz/native-reference-link.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const live = new Set(), events = [], scratch = [], options = new Map();
  const shell = { field4fc: 3, field278: 0, flag2b: 0, field378: 0 };
  const world = {
    allocateNativePetConstruction(n) {
      const owner = heap.hostServices.allocateNativePetConstruction(n);
      live.add(owner); events.push(['malloc', n, owner]); return owner;
    },
    freeNativePetConstruction(owner) {
      assert.ok(live.delete(owner), 'free exact original live owner once');
      events.push(['free', owner]); heap.hostServices.freeNativePetConstruction(owner);
    },
    getNativeAreaConstructionScratch() {
      const value = new Uint8Array(0x34).fill(0x7d); scratch.push(value); return value;
    },
    getScriptCallbackGlobals: () => shell,
    getPettingScene: () => null,
    readNativeHostOption(owner, key, cell) { if (options.has(key)) cell.field0 = options.get(key); },
    writeNativeHostOption(owner, key, cell) { options.set(key, cell.field0); },
    getReservedAlpoInitializationIds: () => ({ entries: [], count: 0 }),
    resolveReferenceLinkHead(actor, offset) { return actor.execution[`field${offset.toString(16)}`]; },
  };
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  bindNativeOberonGlobals(world, manager); createNativeOberonConstruction(world).construct(manager);
  world.getAlpoInitializationRegistry = () => ({ get actors() { return manager.actors; },
    get count() { return manager.actorCount; }, minimumId: 100 });
  return { heap, world, manager, live, events, scratch, shell, options, api: createNativeAreaConstruction(world) };
}
const dv = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
const text = bytes => String.fromCharCode(...bytes).split('\0')[0];

test('actual Crib owns name bytes, Host,31 nested records and manager reference without ENV or constructor stubs', () => {
  const f = fixture(), before = f.live.size, area = f.api.createCrib();
  assert.equal(area.field0, T.crib); assert.equal(area.field4, T.cribVbtable);
  assert.equal(area.fieldae8.field0, T.cribHead);
  assert.equal(text(area.field32a), 'Crib'); assert.equal(text(area.field9), 'Crib');
  assert.equal(area.flag8, 1); assert.equal(area.flag109, 0); assert.equal(area.field10c, 3);
  assert.equal(f.options.get("Host Crib's OnceOnly"), 0);
  assert.equal(area.field66c, 31); assert.equal(area.field670, 31);
  assert.equal(area.field9c4, 2); assert.equal(area.field6a4, 1); assert.equal(area.field9d0, 0x3e000000);
  assert.equal(area.field32a[5], 0); // LoadInfo initialized this complete string range.
  const raw = f.heap.owner(area);
  assert.equal(raw[0x52e], 0xa5); assert.equal(raw[0x52f], 0xa5, 'LoadInfo padding preserved');
  assert.equal(raw[0x221], 0xa5); assert.equal(raw[0x9da], 0xa5);
  for (let i = 0; i < 31; i++) {
    const record = f.heap.bytes(area.field668, i * 0x34, 0x34), data = dv(record);
    assert.equal(data.getInt32(8, true), 50); assert.equal(data.getInt32(0x14, true), 50);
    assert.equal(data.getInt32(0x18, true), 0, 'copy of constructor stack local overwrites2000');
    for (const offset of [0x1c, 0x20, 0x24, 0x28]) assert.equal(data.getInt32(offset, true), 0x7d7d7d7d);
    assert.equal(data.getInt32(0x30, true), i);
    assert.ok(f.live.has(f.heap.readPointer(record, 0))); assert.ok(f.live.has(f.heap.readPointer(record, 12)));
  }
  assert.equal(f.manager.field38, 1); assert.equal(f.manager.sceneReferences[0].fieldc, area);
  assert.equal(area.fieldae8.field4, f.manager.sceneReferences[0]);
  assert.equal(f.world.global66a820, null, 'Crib construction does not make hidden scene current');
  assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
  assert.throws(() => f.heap.bytes(f.scratch[0]), /freed|released/);
  assert.equal(f.live.size - before, 68, 'Area owner+Host+name+three vectors+62 nested owners; manager replaces emptyvector');
});

test('base Area constructor reads shell twice and requires supplied initial stack bytes', () => {
  const f = fixture(), owner = f.world.allocateNativePetConstruction(0xaf4);
  let reads = 0;
  f.world.getScriptCallbackGlobals = () => ({ field4fc: ++reads === 1 ? 3 : 0 });
  const area = f.api.construct(owner, 1);
  assert.equal(reads, 2); assert.equal(area.field9c4, 2); assert.equal(area.field6a4, 0);
  assert.equal(area.field0, T.root); assert.equal(area.fieldae8.field4, area.fieldae8);
  assert.equal(text(area.field32a), ''); assert.equal(area.flag8, 0);
  delete f.world.getNativeAreaConstructionScratch;
  assert.throws(() => f.api.construct(f.world.allocateNativePetConstruction(0xaf4), 1), /getNativeAreaConstructionScratch/);
});

test('each native constructor allocation failure unwinds completed ownership and releases its stack frame', () => {
  // Every reached malloc within constructor, including all31 nested records.
  const successful = fixture(); const start = successful.events.length; successful.api.createCrib();
  const allocations = successful.events.slice(start).filter(e => e[0] === 'malloc').length - 1; // exclude registration growth
  for (let failAt = 1; failAt <= allocations; failAt++) {
    const f = fixture(), baseline = f.live.size, allocate = f.world.allocateNativePetConstruction;
    let index = 0; const error = Object.assign(new Error(`malloc${failAt}`), { nativeCode: 8 });
    f.world.allocateNativePetConstruction = function(n) { if (++index === failAt) throw error; return allocate.call(this, n); };
    assert.throws(() => f.api.createCrib(), e => e === error, `failure${failAt}`);
    assert.equal(f.live.size, baseline, `failure${failAt} ownership`);
    assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 }, `failure${failAt} frame`);
    assert.equal(f.manager.field38, 0);
  }
});

test('ordinary constructor contract failure retains reached owners and stack bytes; startup init failure retains constructed Area', () => {
  const f = fixture(), baseline = f.live.size, error = new Error('missing shell');
  f.world.getScriptCallbackGlobals = () => { throw error; };
  assert.throws(() => f.api.createCrib(), e => e === error);
  assert.equal(f.live.size, baseline + 6); assert.deepEqual(f.heap.stackDiagnostics(), { frames: 1, bytes: 0x34 });
  const g = fixture(); g.world.readNativeHostOption = () => { throw Object.assign(new Error('option'), { nativeCode: 2 }); };
  assert.throws(() => g.api.createCrib(), /option/);
  const area = g.manager.sceneReferences[0].fieldc;
  assert.equal(area.flag8, 1); assert.ok(g.live.has(g.heap.owner(area)));
  assert.deepEqual(g.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});

test('real Crib admits actual utility constructors through byte name lookup and inactive-scene detach/reinsert', () => {
  const f = fixture(), crib = f.api.createCrib(), pet = { execution: {} };
  for (const offset of [0x4ad0, 0x4ae0, 0x4af0]) {
    const ref = { field0: NATIVE_PET_CONSTRUCTION_VTABLES.reference4ad0, fieldc: null };
    ref.field4 = ref; ref.field8 = ref; pet.execution[`field${offset.toString(16)}`] = ref;
  }
  createNativePetUtilitySprites(pet, f.world).setup();
  const actors = f.manager.actors.slice(0, 3), slots = () => f.heap.pointerWords(crib.field110);
  assert.deepEqual(actors.map(a => a.execution.field3694), [4000, 4001, 4002]);
  assert.deepEqual(slots().slice(0, 3), actors);
  for (const a of actors) assert.equal(a.execution.field3b58.fieldc, crib);
  const membership = createNativeSceneMembership(f.world);
  membership.remove(crib, actors[0]); membership.add(crib, actors[0], -1);
  assert.deepEqual(slots().slice(0, 4), [null, actors[1], actors[2], actors[0]]);
  // Explicit current-scene selection tests actual manager alias and ordinal
  // traversal; normal startup keeps Crib hidden and does not select it.
  f.manager.field4.fieldc = crib; createNativeReferenceLink(f.world).link(f.manager.field4, crib.fieldae8);
  const before = f.live.size; membership.collectOrdinals(f.manager);
  assert.deepEqual(actors.map(a => a.execution.field3b94), [2, 0, 1]); assert.equal(f.live.size, before);
  assert.throws(() => membership.remove(crib, actors[0]), /Native scene graphics removal requires live shared storage/);
  assert.equal(actors[0].execution.field3b58.fieldc, crib, 'current-scene renderer boundary follows vector hole');
});

test('manager registration grows actual intrusive references, suppresses duplicates and preserves native allocation failure prefix', () => {
  const f = fixture(), api = createNativeAreaRegistration(f.world), a = f.api.createCrib(), old = f.manager.field34;
  const b = f.api.construct(f.world.allocateNativePetConstruction(0xaf4), 1);
  api.add(f.manager, b);
  assert.equal(f.manager.field38, 2); assert.equal(f.manager.field3c, 2);
  assert.ok(!f.live.has(old)); assert.deepEqual(f.manager.sceneReferences.map(ref => ref.fieldc), [a, b]);
  assert.equal(a.fieldae8.field4, f.manager.sceneReferences[0]);
  const n = f.events.length; api.add(f.manager, b); assert.equal(f.events.length, n);
  const c = f.api.construct(f.world.allocateNativePetConstruction(0xaf4), 1), previous = f.manager.field34;
  const error = Object.assign(new Error('registration growth'), { nativeCode: 3 });
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => api.add(f.manager, c), e => e === error);
  assert.equal(f.manager.field3c, 4); assert.equal(f.manager.field34, previous); assert.equal(f.manager.field38, 2);
  assert.equal(c.fieldae8.field4, c.fieldae8);
});

test('scene append uses captured storage when count publication changes the live manager pointer', () => {
  const f = fixture(), a = f.api.createCrib(), b = f.api.construct(f.world.allocateNativePetConstruction(0xaf4), 1);
  const api = createNativeAreaRegistration(f.world);
  api.add(f.manager, b); // two initialized references, capacity2
  const replacement = f.world.allocateNativePetConstruction(64);
  const c = f.api.construct(f.world.allocateNativePetConstruction(0xaf4), 1);
  let captured;
  const manager = new Proxy(f.manager, { set(target, property, value) {
    if (property === 'field38' && value === 3) {
      captured = target.field34; target.field34 = replacement;
    }
    target[property] = value; return true;
  } });
  api.add(manager, c);
  assert.equal(manager.field34, replacement);
  assert.deepEqual(nativeOberonSceneReferences(captured).slice(0, 3).map(r => r.fieldc), [a, b, c]);
  assert.equal(dv(replacement).getUint32(0, true), 0xa5a5a5a5, 'replacement was not invented or initialized');
});

test('registration native failure after completed Area construction retains that owner and retires its temporary', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  let areaOwner;
  f.world.allocateNativePetConstruction = function(size) {
    if (size === 16) throw Object.assign(new Error('scene registry'), { nativeCode: 2 });
    const owner = allocate.call(this, size); if (size === 0xaf4) areaOwner = owner; return owner;
  };
  assert.throws(() => f.api.createCrib(), /scene registry/);
  const area = createNativeAreaStorage(f.heap, areaOwner);
  assert.equal(text(area.field32a), 'Crib'); assert.equal(area.flag8, 0);
  assert.ok(f.live.has(areaOwner)); assert.equal(f.manager.field38, 0); assert.equal(f.manager.field3c, 1);
  assert.equal(area.fieldae8.field4, area.fieldae8);
  assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});

test('allocator mutation reaches nested record growth, deep copies owned vectors and frees replaced owners', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction, baseline = f.live.size;
  let root, integers = 0, originalRecords;
  f.world.allocateNativePetConstruction = function(size) {
    const owner = allocate.call(this, size);
    if (size === 0xaf4) root = owner;
    if (size === 0x64c) originalRecords = owner;
    if (size === 200 && ++integers === 2) dv(root).setInt32(0x670, 1, true);
    return owner;
  };
  const area = f.api.createCrib();
  assert.equal(area.field66c, 31); assert.equal(area.field670, 32);
  assert.ok(!f.live.has(originalRecords));
  for (let i = 0; i < 31; i++) {
    const raw = f.heap.bytes(area.field668, i * 0x34, 0x34);
    assert.equal(dv(raw).getInt32(0x30, true), i);
    assert.equal(dv(raw).getInt32(0x20, true), 0x7d7d7d7d);
    assert.ok(f.live.has(f.heap.readPointer(raw, 0))); assert.ok(f.live.has(f.heap.readPointer(raw, 12)));
  }
  assert.equal(f.live.size - baseline, 68);
  assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});

test('registration transient reference lifetime ends on normal/native unwind and survives a host contract fault', () => {
  for (const mode of ['return', 'native', 'contract']) {
    const f = fixture(), area = f.api.construct(f.world.allocateNativePetConstruction(0xaf4), 1);
    const allocate = f.world.allocateNativePetConstruction, error = new Error(mode);
    if (mode === 'native') error.nativeCode = 8;
    let captured, token;
    f.world.allocateNativePetConstruction = function(size) {
      captured = area.fieldae8.field4; token = f.heap.token(captured);
      assert.deepEqual(f.heap.stackDiagnostics(), { frames: 1, bytes: 16 });
      if (mode !== 'return') throw error;
      return allocate.call(this, size);
    };
    const register = () => createNativeAreaRegistration(f.world).add(f.manager, area);
    if (mode === 'return') register(); else assert.throws(register, e => e === error);
    if (mode === 'contract') {
      assert.deepEqual(f.heap.stackDiagnostics(), { frames: 1, bytes: 16 });
      assert.equal(captured.fieldc, area); assert.equal(area.fieldae8.field4, captured);
    } else {
      assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
      assert.throws(() => captured.fieldc, /freed|released/);
      assert.throws(() => f.heap.resolvePointer(token), /released|freed/);
      assert.notEqual(area.fieldae8.field4, captured);
    }
  }
});


test('Area destruction uses actual active Host and retires nested vectors before its captured child',()=>{const f=fixture(),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xaf4));f.api.construct(area,1);area.flag8=1;f.shell.flag2d=1;f.world.getShlGlobals=()=>f.shell;const child=f.world.allocateNativePetConstruction(4),actor={execution:{field0:{address:0x123456}}};f.heap.bindView(actor,child);f.world.freeNativePetConstruction(area.field110);area.field110=f.world.allocateNativePetConstruction(4);f.heap.writePointer(area.field110,0,actor);area.field114=1;const steps=[];f.world.saveNativeAlpoHost4c18d0=(host,persist)=>{assert.equal(host,area);assert.equal(persist,1);assert.equal(area.field668,null);assert.equal(area.field658,null);assert.equal(area.field680,null);steps.push('save');};f.world.invokeNativeAlpoDestructionVirtual=(owner,table,slot,flags)=>{assert.equal(owner,actor);assert.equal(table,actor.execution.field0);assert.equal(slot,0);assert.equal(flags,1);steps.push('child');f.world.freeNativePetConstruction(child);};f.api.destroyConstructed(area);assert.deepEqual(steps,['save','child']);assert.equal(area.field110,null);assert.equal(area.fieldae8.field0.address,0x5b6920);assert.equal(f.live.size,5,'Area plus four independent Oberon vectors remain');});

test('Area native owned-object failure runs exact member unwind while retaining body-only owner',()=>{const f=fixture(),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xaf4));f.api.construct(area,1);const child=f.world.allocateNativePetConstruction(4),owner={field0:{address:0x123456}};f.heap.bindView(owner,child);area.field21c=owner;const signal=Object.assign(Error('owned'),{nativeCode:9});f.world.destroyNativeAreaOwnedVirtual=()=>{throw signal;};assert.throws(()=>f.api.destroyConstructed(area),e=>e===signal);assert.equal(area.field21c,owner);for(const key of ['field680','field668','field658','field224','field110'])assert.equal(area[key],null);assert.equal(f.live.size,6,'Area, body-only owner and four Oberon vectors remain');assert.equal(f.heap.stackDiagnostics().frames,0);});

test('Area host-contract failure retains native member ownership without fabricated unwind',()=>{const f=fixture(),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xaf4));f.api.construct(area,1);const child=f.world.allocateNativePetConstruction(4),owner={field0:{address:0x123456}};f.heap.bindView(owner,child);area.field21c=owner;const before=f.live.size;f.world.destroyNativeAreaOwnedVirtual=()=>{throw Error('host');};assert.throws(()=>f.api.destroyConstructed(area),/host/);assert.equal(f.live.size,before);assert.ok(area.field680);assert.ok(area.field110);});

// Original RemArea owns only the registry references; callers own Areas.
test('scene removal rebuilds interior references, preserves capacity and returns a live owner',()=>{
 const f=fixture(),api=createNativeAreaRegistration(f.world);f.world.getShlGlobals=()=>f.shell;
 const areas=['First','Middle','Last'].map(name=>{const a=f.api.construct(f.world.allocateNativePetConstruction(0xaf4),1);a.field32a.set(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));api.add(f.manager,a);return a;});
 const old=f.manager.field34,capacity=f.manager.field3c,before=f.live.size;
 assert.equal(api.remove(f.manager,'Middle'),areas[1]);
 assert.equal(f.manager.field38,2);assert.equal(f.manager.field3c,capacity);assert.notEqual(f.manager.field34,old);assert.throws(()=>f.heap.bytes(old),/freed/);assert.equal(f.live.size,before);
 assert.deepEqual(f.manager.sceneReferences.slice(0,2).map(r=>r.fieldc),[areas[0],areas[2]]);
 assert.equal(areas[1].fieldae8.field4,areas[1].fieldae8);assert.equal(f.heap.bytes(areas[1]).length,0xaf4,'returned Area remains allocated');
 for(const [i,a] of [[0,areas[0]],[1,areas[2]]]){const r=f.manager.sceneReferences[i];assert.equal(a.fieldae8.field4,r);assert.equal(r.field4.field8,r);assert.equal(r.field8.field4,r);}
 const backing=f.manager.field34;assert.equal(api.remove(f.manager,'Last'),areas[2]);assert.equal(f.manager.field34,backing);assert.equal(f.manager.field38,1);
 api.add(f.manager,areas[2]);assert.equal(f.manager.field34,backing);assert.equal(f.manager.sceneReferences[1].fieldc,areas[2]);assert.equal(areas[2].fieldae8.field4,f.manager.sceneReferences[1]);
 assert.equal(api.remove(f.manager,'Missing'),null);assert.equal(f.manager.field38,2);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('scene removal translates names and preserves registry on interior allocation failure',()=>{
 const f=fixture(),api=createNativeAreaRegistration(f.world);f.world.getShlGlobals=()=>({...f.shell,field378:1,field380:['Translated'],field374:['Crib']});
 const first=f.api.createCrib(),last=f.api.construct(f.world.allocateNativePetConstruction(0xaf4),1);api.add(f.manager,last);
 const old=f.manager.field34,rows=f.manager.sceneReferences.slice(0,2),error=Object.assign(Error('allocation'),{nativeCode:3});
 f.world.allocateNativePetConstruction=()=>{throw error;};assert.throws(()=>api.remove(f.manager,'translated'),e=>e===error);
 assert.equal(f.manager.field34,old);assert.equal(f.manager.field38,2);assert.equal(first.fieldae8.field4,rows[0]);assert.equal(last.fieldae8.field4,rows[1]);
});

test('original missing-name removal retires the first null hole without deleting another Area',()=>{
 const f=fixture(),api=createNativeAreaRegistration(f.world);f.world.getShlGlobals=()=>f.shell;
 const area=f.api.createCrib();api.add(f.manager,null);const old=f.manager.field34;
 assert.equal(api.remove(f.manager,'Missing'),null);assert.equal(f.manager.field34,old);assert.equal(f.manager.field38,1);assert.equal(f.manager.sceneReferences[0].fieldc,area);
});
