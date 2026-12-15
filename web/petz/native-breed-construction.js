import {nativeKitchenPropKind,nativeKitchenPropHostTable} from './native-kitchen-prop-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeKitchenCabinetTable,NATIVE_KITCHEN_CABINET_TABLES} from './native-kitchen-cabinet.js';
import {nativeSurpriseKind,nativeSurpriseHostTable} from './native-surprise.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeEnchantedBoxTable,isNativeEnchantedBoxHostTable,nativeEnchantedBoxTables} from './native-enchanted-box-construction.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind,nativeFamilyRoomToyTables} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable,isNativePictureFrameHostTable,nativePictureFrameTables} from './native-family-room-picture-frame.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind,nativeFamilyRoomBackgroundTables,isNativeFamilyRoomBackgroundHostTable} from './native-family-room-background.js';
import {createNativeFamilyRoomInitialization} from './native-family-room-initialization.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {createNativeWeatherUpdate,nativeWeatherUpdateHostKind} from './native-weather-update.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {createNativeCursorUpdate} from './native-cursor-update.js';
import {createNativeDoorUpdate} from './native-door-update.js';
import {createNativeAdoptionSpriteUpdate} from './native-adoption-sprite-update.js';
import {createNativeMilkUpdate} from './native-milk-update.js';
import {createNativeAutoRollingBall} from './native-auto-rolling-ball.js';
import {createNativeSpriteDirt} from './native-sprite-dirt.js';
import {nativeStarterToyHostKind} from './native-adoption-starter-toy-construction.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {nativeAdoptionBackgroundKind,getNativeAdoptionBackgroundTables,isNativeAdoptionBackgroundHostTable,nativeAdoptionBackgroundHostKind} from './native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundUpdate} from './native-adoption-background-update.js';
import {nativeAdoptionBallHostKind} from './native-adoption-ball-construction.js';
import {createNativeAdoptionBallUpdate} from './native-adoption-ball-update.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {isNativeAdoptionSpriteTable,NATIVE_ADOPTION_SPRITE_TABLES} from './native-adoption-sprite-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import { createNativeBreedStartupDispatch } from './native-breed-dispatch.js';
import { NATIVE_BREED_CONSTRUCTION_EVIDENCE } from './native-breed-construction-evidence.js';
import { createNativePetConstruction, NATIVE_PET_CONSTRUCTION_VTABLES } from './native-pet-construction.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeHostInitialization } from './native-host-initialization.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { createNativeBreedInitialization } from './native-breed-initialization.js';
import { createNativePetUpdatePhases } from './native-pet-update-phases.js';
import { createNativePetUpdate } from './native-pet-update.js';
import { createNativeWorldUpdate } from './native-world-update.js';

// GetSprite mode0 is the live actor; modes1..4 construct the module XDownload
// descriptor. Neither path runs InitPetSprite. InitDownload4635d0 dispatches +4:
// AlpoSprite4a6e30 copies LoadInfo, while descriptor4635f0 only stores libraries.
// PetzNew463f60 clears max(size,1) bytes in the shared heap. On allocation
// failure reportNativeBreedAllocationFailure(size) owns the original diagnostic,
// global6696c0 and assertion path. An explicit allocator may override this whole
// operation; its successful allocation must belong to the supplied memory.
const fail = detail => { throw new Error(`Native breed construction requires ${detail}.`); };
const identities = new WeakMap();
export const getNativeBreedConstructionTables = root => {const tables=identities.get(root?.module);return tables?.root===root?tables:null;};
export const isNativeBreedHostVtable = value => Boolean(value && identities.get(value.module)?.update === value);
export const isNativeBreedStateVtable = value => Boolean(value && identities.get(value.module)?.state === value);
export const isNativeBreedBannerVtable = value => Boolean(value && identities.get(value.module)?.member364c === value);
const key = offset => `field${offset.toString(16)}`;
const catTables = Object.freeze([0x5b88c0, 0x5b888c, 0x5b887c, 0x5b8858, 0x5b8848].map(address => Object.freeze({ address })));
const dogTables = Object.freeze([0x5b92d8, 0x5b92a4, 0x5b9294, 0x5b9270, 0x5b9260].map(address => Object.freeze({ address })));

export async function createNativeBreedConstruction(moduleOwner, moduleBytes, memory, world) {
  const dispatch = await createNativeBreedStartupDispatch(moduleOwner, moduleBytes, world);
  const initialization = await createNativeBreedInitialization(moduleOwner, moduleBytes, world);
  const evidence = NATIVE_BREED_CONSTRUCTION_EVIDENCE.find(row => row.name === dispatch.evidence.name);
  // Each invocation owns its generator and automatic storage. Input and
  // history close over one actor in this world and read live state on every call.
  let hostTraversal;
  const petPhases = new WeakMap();
  let tables = identities.get(moduleOwner);
  if (!tables) {
    const table = rva => Object.freeze({ module: moduleOwner, rva });
    const root = dispatch.vtable.rva;
    tables = Object.freeze({ root: dispatch.vtable, update: table(root - 0x34),
      member364c: table(root - 0x44), state: table(root - 0x68), head: table(root - 0x78),
      descriptor: table(evidence.descriptor),
      vb: Object.freeze({ ...table(evidence.vb), field0: -0x130, field4: evidence.head - 0x130 }),
      updateVb: Object.freeze({ ...table(evidence.updateVb), field0: -4, field4: evidence.head - 0x3434 }),
    });
    identities.set(moduleOwner, tables);
  }
  function receiver(actor, host) {
    if (actor?.execution?.field0 !== tables.root || actor.execution.field3430 !== host || host.field0 !== tables.update) {
      fail('owning module actor and embedded Host');
    }
  }
  const genericHostTables = [NATIVE_MOUSE_SPRITE_TABLES.host, NATIVE_CASE_TABLES.host, NATIVE_LAIR_TABLES.host, NATIVE_CURSOR_TABLES.update, NATIVE_HART_TABLES.host, NATIVE_ADOPTION_SPRITE_TABLES.update, NATIVE_DOOR_TABLES.update];
  function embeddedOwner(actor, host) {
    if (actor?.execution?.field3430 !== host || memory.owner(host) !== memory.owner(actor) ||
        memory.bytes(host).byteOffset - memory.bytes(actor).byteOffset !== 0x3430) fail('native Host receiver at owner+3430');
  }
  function genericHost(actor, host) {
    if(host?.field0===NATIVE_HART_TABLES.host||host?.field0===NATIVE_CURSOR_TABLES.update){embeddedOwner(actor,host);return true;}
    const root = actor?.execution?.field0;
    const expected = isNativeEnchantedBoxTable(root) ? nativeEnchantedBoxTables(root.module).host : root===NATIVE_MOUSE_SPRITE_TABLES.root ? NATIVE_MOUSE_SPRITE_TABLES.host : nativeSurpriseKind(root) ? nativeSurpriseHostTable(root) : nativeFamilyRoomToyKind(root) ? nativeFamilyRoomToyTables(root.module).host : isNativePictureFrameTable(root) ? nativePictureFrameTables(root.module).host : isNativeCaseTable(root) ? NATIVE_CASE_TABLES.host : nativeFamilyRoomBackgroundKind(root) ? nativeFamilyRoomBackgroundTables(root.module,nativeFamilyRoomBackgroundKind(root)).host : isNativeLairTable(root) ? NATIVE_LAIR_TABLES.host : isNativeKitchenCabinetTable(root) ? NATIVE_KITCHEN_CABINET_TABLES.host : nativeKitchenPropKind(root) ? nativeKitchenPropHostTable(root) : nativeAdoptionBackgroundKind(root) ? getNativeAdoptionBackgroundTables(root).host : isNativeAdoptionSpriteTable(root) ? NATIVE_ADOPTION_SPRITE_TABLES.update
      : root === NATIVE_DOOR_TABLES.root ? NATIVE_DOOR_TABLES.update : null;
    if (expected === null) return false;
    embeddedOwner(actor, host);
    if (host.field0 !== expected) fail('canonical Adoption/Door Host table');
    return true;
  }
  const areaHost = host => (isNativeNurseryAreaTable(host?.field0)||isNativeSceneAreaTable(host?.field0)) || host?.field0 === NATIVE_AREA_TABLES.root || host?.field0 === NATIVE_AREA_TABLES.crib || isNativePlaypenAreaTable(host?.field0) || isNativeAdoptionAreaTable(host?.field0) || isNativeFamilyRoomAreaTable(host?.field0);
  const hostServices = Object.freeze({ ...dispatch.hostServices,
    dispatchWorldSpriteUpdate(...args) { return runNativeSynchronousTask(hostServices.dispatchWorldSpriteUpdateTask(...args)); },
    *dispatchWorldSpriteUpdateTask(actor, host, slot, capturedTable = host?.field0) {
      if(nativeWeatherUpdateHostKind(capturedTable)){
        embeddedOwner(actor,host);
        return createNativeWeatherUpdate(world,createNativeWorldUpdate(null,world).updateScenePhase).invoke(actor,capturedTable,slot);
      }
      if(capturedTable===NATIVE_CURSOR_TABLES.update){
        embeddedOwner(actor,host);
        return createNativeCursorUpdate(world,createNativeWorldUpdate(null,world).updateScenePhase).invoke(actor,capturedTable,slot);
      }
      if(capturedTable===NATIVE_DOOR_TABLES.update){
        embeddedOwner(actor,host);
        return createNativeDoorUpdate(world,createNativeWorldUpdate(null,world).updateScenePhase).invoke(actor,capturedTable,slot);
      }
      if(capturedTable===NATIVE_ADOPTION_SPRITE_TABLES.update){
        embeddedOwner(actor,host);
        return createNativeAdoptionSpriteUpdate(world,createNativeWorldUpdate(null,world).updateScenePhase).invoke(actor,capturedTable,slot);
      }
      const edibleKind=nativeStarterToyHostKind(capturedTable);
      if(edibleKind){
        embeddedOwner(actor,host);
        const base=createNativeWorldUpdate(null,world).updateScenePhase;
        if(slot===8&&edibleKind==='autoroll')return createNativeAutoRollingBall(world,createNativeToyUpdateVirtuals(world)).runUpdate(actor,base); //module Host +8 100014f0
        if(slot===8&&edibleKind==='dirt')return createNativeSpriteDirt(world).runUpdate(actor);
        if(slot===8){const update=createNativeMilkUpdate(world,base);return edibleKind==='milk'?update.run(actor):update.runEdible(actor);}
        if(slot!==0&&slot!==4)fail('Host phase0/4/8');
        return slot===0?createNativeAlpoUpdatePhases(actor,world,base,createNativeToyUpdateVirtuals(world)).runInputPhase():createNativePetUpdatePhases(actor,world,base).runHistoryPhase();
      }
      if(nativeAdoptionBallHostKind(capturedTable)){
        embeddedOwner(actor,host);
        if(nativeAdoptionBallHostKind(capturedTable)==='snwb'){const base=createNativeWorldUpdate(null,world),phase=(r,s)=>s===8?base.updateScenePhaseTask(r,s):base.updateScenePhase(r,s);return yield* createNativeAdoptionBallUpdate(world,phase).invokeTask(actor,capturedTable,slot);}
        return createNativeAdoptionBallUpdate(world,createNativeWorldUpdate(null,world).updateScenePhase).invoke(actor,capturedTable,slot);
      }
      if(capturedTable===NATIVE_CASE_TABLES.host){
        embeddedOwner(actor,host);
        return createNativeCasePhases(world,createNativeWorldUpdate(null,world).updateScenePhase).invokeHost(actor,capturedTable,slot);
      }
      if(capturedTable===NATIVE_LAIR_TABLES.host){
        embeddedOwner(actor,host);
        return createNativeLairPhases(world,createNativeWorldUpdate(null,world).updateScenePhase).invokeHost(actor,capturedTable,slot);
      }
      if(nativeFamilyRoomToyHostKind(capturedTable)||isNativePictureFrameHostTable(capturedTable)){
        embeddedOwner(actor,host);
        return createNativeFamilyRoomToyPhases(world,createNativeWorldUpdate(null,world).updateScenePhase).invokeHost(actor,capturedTable,slot);
      }
      if(isNativeFamilyRoomBackgroundHostTable(capturedTable)){
        embeddedOwner(actor,host);
        return createNativeFamilyRoomBackgroundPhases(world,createNativeWorldUpdate(null,world).updateScenePhase).invokeHost(actor,capturedTable,slot);
      }
      if(nativeAdoptionBackgroundHostKind(capturedTable)){
        embeddedOwner(actor,host);
        return createNativeAdoptionBackgroundUpdate(world,createNativeWorldUpdate(null,world).updateScenePhase).invoke(actor,capturedTable,slot);
      }
      if (capturedTable !== tables.update) fail('captured module update vtable');
      if (actor?.execution?.field3430 !== host || memory.owner(host) !== memory.owner(actor) ||
          memory.bytes(host).byteOffset - memory.bytes(actor).byteOffset !== 0x3430) fail('native update receiver at owner+3430');
      if (![0,4,8].includes(slot)) fail('update interface slot0/4/8');
      // All32 module thunks jump directly to4d2860/4a7500/4d2d90.
      // Those EXE bodies adjust ECX=owner+3430 themselves. The recovered JS
      // bodies take owner and retain the real base4c0b50/4c0bc0/4c0c20 walk.
      // updateScenePhase is shell-independent; no extra shell getter is called.
      const base = hostTraversal ??= createNativeWorldUpdate(null, world);
      if (slot === 8) return yield* createNativePetUpdate(actor, world, base.updateScenePhaseTask).runUpdateTask();
      let phases = petPhases.get(actor);
      if (!phases) {
        phases = createNativePetUpdatePhases(actor, world, base.updateScenePhase);
        petPhases.set(actor, phases);
      }
      return slot === 0 ? phases.runInputPhase() : phases.runHistoryPhase();
    },
    initializeNativeBreedNormal: initialization.initNormal,
    initializeNativeBreedVariant: initialization.initBreed,
    castNativeHost(actor, host, type) {
      if (areaHost(host)) {
        if (type === 'Area') return host;
        if (type === 'AlpoSprite') return null;
        fail('verified Area/AlpoSprite RTTI target');
      }
      if (!genericHost(actor, host)) receiver(actor, host);
      if (type === 'Area') return null;
      if (type === 'AlpoSprite') return actor;
      fail('verified Area/AlpoSprite RTTI target');
    },
    initNativeHostOptions(actor, host) {
      if (!areaHost(host) && !genericHost(actor, host)) receiver(actor, host);
      return createNativeHostInitialization(actor, world).initOptions(host);
    },
    setNativeHostOnceOnly(actor, host, _value, _explicit, vtable) {
      if (isNativeNurseryAreaTable(vtable)) return createNativeNurseryLifecycle(world).onceOnly(host, _value, _explicit);
      if (isNativeSceneAreaTable(vtable)) return createNativeSceneAreaVirtuals(world).invoke(host, vtable, 0x1c, _value, _explicit);
      if (isNativeFamilyRoomAreaTable(vtable)) return createNativeFamilyRoomInitialization(world).onceOnly(host, _value, _explicit);
      if (isNativeAdoptionAreaTable(vtable)) return createNativeAdoptionAreaInitialization(world).onceOnly(host, _value, _explicit);
      if (vtable === NATIVE_AREA_TABLES.root || vtable === NATIVE_AREA_TABLES.crib || isNativePlaypenAreaTable(vtable)) return;
      if ((genericHostTables.includes(vtable)||isNativeEnchantedBoxHostTable(vtable)||nativeFamilyRoomToyHostKind(vtable)||isNativePictureFrameHostTable(vtable)||isNativeFamilyRoomBackgroundHostTable(vtable)||isNativeAdoptionBackgroundHostTable(vtable))) { embeddedOwner(actor, host); return; }
      if (vtable !== tables.update) fail('captured module Host vtable');
      // Verified Host+1c imports519180: RET8, with no writes or calls.
    },
  });
  function install(actor, values) {
    const state = actor.execution;
    const head = state[key(0x130 + state.field130.field4)];
    state.field0 = values[0]; state.field3430.field0 = values[1];
    state.field364c.field0 = values[2]; actor.stateMachine.field0 = values[3]; head.field0 = values[4];
  }
  function allocate(size) {
    const allocation = world?.allocateNativeBreedConstruction === undefined
      ? memory.hostServices.allocateNativePetConstruction(Math.max(size, 1))
      : world.allocateNativeBreedConstruction(size);
    if (allocation?.then) fail('synchronous PetzNew');
    if (world?.allocateNativeBreedConstruction === undefined) {
      if (allocation !== null) memory.bytes(allocation).fill(0);
      else {
        if (typeof world?.reportNativeBreedAllocationFailure !== 'function') fail('reportNativeBreedAllocationFailure');
        const result = world.reportNativeBreedAllocationFailure(size);
        if (result?.then) fail('synchronous allocation failure diagnostic');
      }
    }
    return allocation;
  }
  function construct() {
    const allocation = allocate(evidence.bytes);
    if (allocation === null) return null;
    const actor = createNativeActorStorage(memory, allocation, 'pet');
    const state = actor.execution;
    if (evidence.head !== 0x4bd8) {
      const views = createNativeHeapRecordViews(memory, allocation);
      Object.defineProperty(state, key(evidence.head), { configurable: true, enumerable: true,
        value: views.record(evidence.head, 12) });
      // Concrete classes relocate the virtual link head. Its former bytes are
      // now scalar indices (or Sheepdog words), with four real filmstrip pointers.
      const filmstrips = evidence.name === 'Bunny.cat' ? 0x4bdc : evidence.name === 'Pig.dog' ? 0x4bf4 : null;
      for (let offset = 0x4bd8; offset < evidence.head; offset += 4) {
        if (filmstrips !== null && offset >= filmstrips && offset < filmstrips + 16) views.pointers.add(offset);
        const value = views.record(offset, 4);
        Object.defineProperty(state, key(offset), { configurable: true, enumerable: true,
          get: () => value.field0, set: next => { value.field0 = next; } });
      }
    }
    state.field130 = tables.vb; state.field3434 = tables.updateVb;
    const head = state[key(evidence.head)];
    head.field0 = Object.freeze({ address: 0x5a76ac }); head.field8 = head; head.field4 = head;
    head.field0 = NATIVE_PET_CONSTRUCTION_VTABLES.linkHead;
    createNativePetConstruction(actor, world).construct(0);
    if (evidence.ctor === 0x4d3d60) install(actor, catTables);
    else if (evidence.ctor === 0x4d3e30) install(actor, dogTables);
    const start = evidence.name === 'Bunny.cat' ? 0x4bdc : evidence.name === 'Pig.dog' ? 0x4bf4 : null;
    if (start !== null) for (let i = 0; i < 16; i += 4) state[key(start + i)] = 0;
    install(actor, [tables.root, tables.update, tables.member364c, tables.state, tables.head]);
    return actor;
  }
  function getSprite(loadInfo, libraries) {
    const backing = loadInfo instanceof Uint8Array ? loadInfo : loadInfo?.backing;
    if (!(backing instanceof Uint8Array) || backing.length < 0x430) fail('LoadInfo 0x430 byte backing');
    const data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
    const mode = data.getUint32(0x308, true);
    if (mode > 4) return null;
    if (mode !== 0) {
      const allocation = allocate(8);
      if (allocation === null) return null;
      const descriptor = createNativeHeapRecordViews(memory, allocation).record(0, 8);
      descriptor.field0 = Object.freeze({ address: 0x5aa31c }); descriptor.field4 = null;
      descriptor.field0 = tables.descriptor; descriptor.field4 = libraries;
      return descriptor;
    }
    const actor = construct();
    if (actor === null) return null;
    actor.execution.field4 = libraries;
    // Native REP MOVSD is forward, including when source aliases destination.
    const target = memory.bytes(actor);
    for (let offset = 0; offset < 0x430; offset += 4) {
      target.set(backing.subarray(offset, offset + 4), 0x3694 + offset);
    }
    actor.execution.field3694 = -1;
    actor.execution.field3692 = data.getInt16(0, true);
    return actor;
  }
  return Object.freeze({ ...dispatch, initialization, constructionEvidence: evidence, tables, hostServices, construct, getSprite });
}
