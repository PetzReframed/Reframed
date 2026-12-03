import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeBreedLoadInfo } from './native-breed-load-info.js';
import { createNativeAlpoInitialization } from './native-alpo-initialization.js';
import { createNativeAlpoDrawPoint } from './native-alpo-draw-point.js';
import { createNativeFilmstripLoading } from './native-filmstrip-loading.js';
import { createNativeFilmstripFrames } from './native-filmstrip-frames.js';
import { createNativeSoundStartup } from './native-sound-startup.js';
import { createNativePetUtilitySprites } from './native-pet-utility-sprites.js';
import { createNativeHostInitialization } from './native-host-initialization.js';
import { createNativeAlpoIdAllocation } from './native-alpo-id-allocation.js';
import { createNativeAdoptionDoor } from './native-adoption-door.js';
import { isNativeAdoptionSpriteTable, constructNativeAdoptionEnvironmentSprite,
  assignNativeAdoptionReference } from './native-adoption-sprite-construction.js';
import { createNativeAdoptionGeometry } from './native-adoption-geometry.js';
import { createNativeSceneMembership } from './native-scene-membership.js';

// Complete InitAdpt4dd400..4dd763. Native constructors own their member unwind;
// the enclosing new-expression frees its allocation only for native exceptions.
// Caller supplies real registered automatic bytes; no invented LoadInfo padding.
export function createNativeAdoptionSpriteInitialization(world) {
  const fail = name => { throw new Error(`Native adoption initialization requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  const use = (name, fallback, ...args) => world[name] === undefined ? fallback(...args) : call(name, ...args);
  const nil = x => x === null || x === 0;
  const films = createNativeFilmstripLoading(world), frames = createNativeFilmstripFrames(world);
  const doors = createNativeAdoptionDoor(world);
  function allocate(size) {
    const raw = call('allocateNativePetConstruction', Math.max(size >>> 0, 1));
    if (!nil(raw)) { nativeRuntimeMemoryFor(raw).bytes(raw).fill(0); return raw; }
    const state = call('getRawMemoryErrorState'); state.parameter = String(size | 0); state.code = 1;
    call('reportRawMemoryDiagnostic', 0x63ac58, 0x640a98, 0x16f, 1);
    throw Object.assign(new Error('Native adoption allocation failure.'), { nativeCode: state.code, parameter: state.parameter });
  }
  function invoke(actor, table, slot, ...args) {
    if (world.invokeNativeAdoptionSpriteVirtual !== undefined) return call('invokeNativeAdoptionSpriteVirtual', actor, table, slot, ...args);
    if (!isNativeAdoptionSpriteTable(table)) fail('captured Sprite_Adpt virtual table');
    if (slot === 0x1f4) return createNativeAlpoInitialization(actor, world).initAlpoSprite(...args);
    if (slot === 0x190) { actor.execution[`field${(0x3ac4 + Math.imul(args[0], 4)).toString(16)}`] = args[1]; return; }
    if (slot === 0x2c) return createNativeAlpoDrawPoint(actor, world).setDrawRect(...args);
    if (slot === 0x1ac) return use('updateNativeAdoptionGeometry', (a, force) => createNativeAdoptionGeometry(world).update(a, force), actor, ...args);
    fail(`virtual ${slot.toString(16)}`);
  }
  function filmstrip(actor, field, path, library) {
    const raw = allocate(0x150); let strip;
    try { strip = use('constructNativePetz5Filmstrip', (r, library) => films.construct(r, library), raw, library ?? actor.execution.field4); }
    catch (error) { if (Number.isInteger(error?.nativeCode)) call('freeNativePetConstruction', raw); throw error; }
    actor.execution[field] = strip;
    use('loadNativePetz5Filmstrip', (s, p) => films.load(s, p), strip, path);
    return strip;
  }
  function initialize(actor, id, library) {
    const heap=nativeRuntimeMemoryFor(actor),supplied=call('getNativeAdoptionInitializationScratch',actor,0x464),owner=nativeRuntimeMemoryFor(supplied),owned=!owner;
    if(!heap||(owned&&(!(supplied instanceof Uint8Array)||supplied.length<0x464))||(!owned&&(owner!==heap||heap.bytes(supplied).length<0x464)))fail('actual0x464 automatic bytes');
    const raw=owned?heap.registerStackStorage(supplied):supplied;
    try{const result=initializeBody(actor,id,raw,library);if(owned)heap.releaseStackStorage(raw);return result;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  }
  function initializeBody(actor,id,raw,library){
    const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=heap.bytes(raw);
    const views = createNativeHeapRecordViews(heap, raw), captured = s.field0;
    const info = createNativeBreedLoadInfo(world).construct(bytes.subarray(0x34, 0x464), id, 'Adpt');
    invoke(actor, captured, 0x1f4, info, 4);
    const firstTable = s.field0; s.field3b6c = -40000; s.flag3b78 = 1;
    invoke(actor, firstTable, 0x190, 6, 9);
    for (const [index, value] of [[7, 12], [8, 100], [9, 100], [10, 100]]) invoke(actor, s.field0, 0x190, index, value);
    filmstrip(actor, 'field3c24', '\\Art\\Sprites\\Adpt\\Adpt.spr', library);
    const size = frames.find(s.field3c24, 'SizeA');
    const mode = call('getShell').field278;
    if (mode === 0 || mode === 1 || mode === 2) {
      const strip = s.field3c24, index = (size + mode) | 0;
      strip.field112 = (index << 16) >> 16;
      const table = s.field0, output = views.record([0x14, 4, 0x24][mode], 16);
      invoke(actor, table, 0x2c, frames.rectangle(strip, output, index));
    }
    for (const [field, name] of [['field3d08', 'CatF'], ['field3d0c', 'CatM'], ['field3d10', 'DogF'], ['field3d14', 'DogM']]) {
      filmstrip(actor, field, `\\Art\\Sprites\\Adpt\\AdptIcon_${name}.spr`, library);
    }
    use('loadNativeAdoptionSounds', (a, path) => createNativeSoundStartup(a, world).load(path), actor, '\\Art\\Sprites\\Adpt\\Sounds_Adpt.txt');
    use('registerNativeAdoptionSprite', a => createNativePetUtilitySprites(a, world).register(a), actor);
    const update = s.field3430;
    use('initializeNativeAdoptionHost', (a, host) => createNativeHostInitialization(a, world).init(host, 2, 1, 1), actor, update);
    const doorRaw = allocate(0x3ca4); let door;
    try { door = use('constructNativeAdoptionDoor', (r, flag) => doors.construct(r, flag), doorRaw, 1); }
    catch (error) { if (Number.isInteger(error?.nativeCode)) call('freeNativePetConstruction', doorRaw); throw error; }
    s.field3d1c = door;
    const doorId = use('getNativeAdoptionSessionId', value => createNativeAlpoIdAllocation(actor, world).getUniqueId(value), id);
    use('initializeNativeAdoptionDoor', (a, value, name, lib) => doors.initialize(a, value, name, lib), s.field3d1c, doorId, 'Adpt', library);
    use('moveNativeActorToArea', (manager, child, host, index) => createNativeSceneMembership(world).moveToArea(manager, child, host, index),
      world.global66a810, s.field3d1c, update, 0);
    invoke(actor, s.field0, 0x1ac, 0);
  }
  // Exact ENV10002843..100028f8 new-expression/publication/InitAdpt sequence.
  // The enclosing ENV Area RealInitArea calls its base before this sequence
  // and its virtual14 afterwards; neither is silently claimed complete here.
  function createEnvironmentSprite(module, library) {
    const raw = allocate(0x3d2c); let actor;
    try { actor = constructNativeAdoptionEnvironmentSprite(nativeRuntimeMemoryFor(raw), raw, world, module); }
    catch (error) { if (Number.isInteger(error?.nativeCode)) call('freeNativePetConstruction', raw); throw error; }
    if (!world.global66aac0) fail('constructed global66aac0 reference');
    assignNativeAdoptionReference(world.global66aac0, actor, world);
    const captured = world.global66aacc;
    const id = use('getNativeAdoptionSessionId', value => createNativeAlpoIdAllocation(captured, world).getUniqueId(value), 1000);
    use('initializeNativeAdoptionSprite', (a, value, lib) => initialize(a, value, lib), captured, id, library);
    return actor;
  }
  return { initialize, createEnvironmentSprite };
}
