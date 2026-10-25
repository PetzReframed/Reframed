import { createNativeActorStorage, createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeAlpoConstruction } from './native-alpo-construction.js';
import { NATIVE_ADOPTION_REFERENCE_TABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE, createNativeReferenceLink } from './native-reference-link.js';

// Sprite_Adpt4dd0f0..4dd27d and static reference4df120..4df136.
// Construction does not run InitAdpt4dd400 or ENV RealInitArea10002820.
const table = address => Object.freeze({ address });
const environmentTables = new WeakMap(), knownEnvironmentRoots = new WeakSet();
const ENV_SHA256 = '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6';
export const NATIVE_ADOPTION_SPRITE_TABLES = Object.freeze({
  root: table(0x5b9e98), update: table(0x5b9e64), member: table(0x5b9e54),
  head: table(0x5b9e44), reference: NATIVE_ADOPTION_REFERENCE_TABLE,
  vb: Object.freeze({ address: 0x5ba17c, field0: -0x130, field4: 0x3bf0 }),
  updateVb: Object.freeze({ address: 0x5ba174, field0: -4, field4: 0x8ec }),
});
export function isNativeAdoptionSpriteTable(value) {
  return value === NATIVE_ADOPTION_SPRITE_TABLES.root || knownEnvironmentRoots.has(value);
}

// ENV10002865..10002889: derived constructor, no foreign code execution.
// Module ownership prevents another DLL's identical preferred VA from matching.
export function constructNativeAdoptionEnvironmentSprite(memory, allocation, world, module) {
  if (module?.sha256 !== ENV_SHA256 || module?.container !== 'Area/Adoption Center.env') {
    throw new Error('Native adoption sprite requires verified Adoption Center.env module.');
  }
  let tables = environmentTables.get(module);
  if (!tables) {
    const make = address => Object.freeze({ rva: address - 0x10000000, module });
    tables = Object.freeze({ root: make(0x10005e34), member: make(0x10005e24), head: make(0x10005e14) });
    environmentTables.set(module, tables); knownEnvironmentRoots.add(tables.root);
  }
  const actor = constructNativeAdoptionSprite(memory, allocation, world), s = actor.execution;
  s.field0 = tables.root; s.field364c.field0 = tables.member; s.field3d20.field0 = tables.head;
  return actor;
}

export function constructNativeAdoptionSprite(memory, allocation, world) {
  if (memory.bytes(allocation).length !== 0x3d2c) throw new Error('Native Sprite_Adpt requires 0x3d2c-byte allocation.');
  const actor = createNativeActorStorage(memory, allocation, 'alpo'), s = actor.execution;
  const views = createNativeHeapRecordViews(memory, allocation), tail = views.record(0x3c60, 0xcc);
  // The Alpo virtual head is displaced. Its old location is now ordinary data.
  for (let offset = 0x3c60; offset < 0x3d20; offset += 4) {
    const name = `field${offset.toString(16)}`, relative = `field${(offset - 0x3c60).toString(16)}`;
    Object.defineProperty(s, name, { configurable: true, enumerable: true,
      get: () => tail[relative], set: value => { tail[relative] = value; } });
  }
  for (const offset of [0x3ce4, 0x3cf4]) {
    for (let i = 0; i < 16; i += 4) views.pointers.add(offset + i);
    Object.defineProperty(s, `field${offset.toString(16)}`, { configurable: true, value: views.record(offset, 16) });
  }
  for (const offset of [0x3d08, 0x3d0c, 0x3d10, 0x3d14, 0x3d18, 0x3d1c,
    0x3d20, 0x3d24, 0x3d28]) views.pointers.add(offset);
  const head = views.record(0x3d20, 12);
  Object.defineProperty(s, 'field3d20', { configurable: true, value: head });
  s.field130 = NATIVE_ADOPTION_SPRITE_TABLES.vb;
  s.field3434 = NATIVE_ADOPTION_SPRITE_TABLES.updateVb;
  head.field8 = head; head.field4 = head; head.field0 = table(0x5a76d0);
  createNativeAlpoConstruction(actor, world).construct(0);
  for (const ref of [s.field3ce4, s.field3cf4]) {
    ref.field8 = ref; ref.field4 = ref; ref.fieldc = null;
    ref.field0 = NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE; //4b9310, typed PetSprite reference
  }
  s.field0 = NATIVE_ADOPTION_SPRITE_TABLES.root;
  s.field3430.field0 = NATIVE_ADOPTION_SPRITE_TABLES.update;
  s.field364c.field0 = NATIVE_ADOPTION_SPRITE_TABLES.member;
  head.field0 = NATIVE_ADOPTION_SPRITE_TABLES.head;
  for (const offset of [0x3665, 0x3667, 0x3668, 0x3669, 0x366a]) s[`flag${offset.toString(16)}`] = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 16; j += 4) tail[`field${(i * 16 + j).toString(16)}`] = 0;
    s[`field${(0x3cb0 + i * 4).toString(16)}`] = 0;
    s[`field${(0x3ca0 + i * 4).toString(16)}`] = 0;
    tail[`flag${(0x60 + i).toString(16)}`] = 0;
  }
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 16; j += 4) s[`field${(0x3cc4 + i * 16 + j).toString(16)}`] = 0;
    const ref = i ? s.field3cf4 : s.field3ce4;
    if (ref.fieldc !== null) { createNativeReferenceLink(world).detach(ref); ref.fieldc = null; }
  }
  for (const offset of [0x3d08, 0x3d0c, 0x3d10, 0x3d14]) s[`field${offset.toString(16)}`] = null;
  s.field3d04 = -1; s.field3d1c = null; s.field3d18 = null;
  return actor;
}

// Caller supplies the actual static16-byte storage. global66aacc is a live
// alias of this reference's target; it is not an independently owned actor.
export function constructNativeAdoptionReference(memory, allocation, world) {
  if (memory.bytes(allocation).length !== 16) throw new Error('Native adoption reference requires 16-byte storage.');
  const views = createNativeHeapRecordViews(memory, allocation);
  for (const offset of [0, 4, 8, 12]) views.pointers.add(offset);
  const ref = views.record(0, 16);
  ref.field8 = ref; ref.field4 = ref; ref.fieldc = null;
  ref.field0 = NATIVE_ADOPTION_SPRITE_TABLES.reference;
  Object.defineProperty(world, 'global66aac0', { configurable: true, value: ref });
  Object.defineProperty(world, 'global66aacc', { configurable: true, enumerable: true,
    get: () => ref.fieldc, set: value => { assignNativeAdoptionReference(ref, value, world); } });
  return ref;
}

// ENV10003740 assignment: detach, store target, then captured reference+4.
export function assignNativeAdoptionReference(ref, actor, world) {
  if (ref.fieldc === actor) return actor;
  const links = createNativeReferenceLink(world);
  links.detach(ref); ref.fieldc = actor;
  if (actor !== null) {
    const s = actor.execution ?? actor, offset = (s.field130.field4 + 0x130) | 0;
    if (ref.field0 === NATIVE_ADOPTION_SPRITE_TABLES.reference) links.link(ref, s[`field${offset.toString(16)}`]);
    else {
      if (typeof world.linkBallStateResource !== 'function') throw new Error('Native adoption reference requires linkBallStateResource.');
      const result = world.linkBallStateResource(ref, ref.field0, actor, offset);
      if (result && typeof result.then === 'function') throw new Error('Native adoption reference requires synchronous linkBallStateResource.');
    }
  }
  return actor;
}

// CRT4dd0c0 and exit4dd0e0 preserve the static target while detaching its link.
export function initializeNativeAdoptionReference(memory,allocation,world){
 const ref=constructNativeAdoptionReference(memory,allocation,world);
 if(typeof world.registerNativeExitHandler!=='function')throw Error('Native adoption reference requires exit registration.');
 const result=world.registerNativeExitHandler(()=>createNativeReferenceLink(world).destroy(ref,0));
 if(result?.then)throw Error('Native adoption reference requires synchronous exit registration.');
 return ref;
}
