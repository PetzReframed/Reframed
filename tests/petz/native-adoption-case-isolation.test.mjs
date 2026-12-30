import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeDownloadAreaConstruction} from '../../web/petz/native-download-area-construction.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAdoptionAreaLifecycle} from '../../web/petz/native-adoption-area-lifecycle.js';
import {createNativeAreaSavedPets} from '../../web/petz/native-area-saved-pets.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {NATIVE_CASE_TABLES,createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeWorldAdmissionPrelude,NATIVE_ADMISSION_PRELUDE_PREDICATE} from '../../web/petz/native-world-admission-prelude.js';
import {createNativePetState9} from '../../web/petz/native-pet-state9.js';
import {createNativePetState13} from '../../web/petz/native-pet-state13.js';
import {createNativeDoorUpdate} from '../../web/petz/native-door-update.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {createNativeCaseDropTarget} from '../../web/petz/native-case-drop-target.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

const ADOPTION_MODULE = {
  container: 'Area/Adoption Center.env',
  sha256: '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',
};

function makeAdoptionArea(heap, world) {
  world.getShlGlobals().field4fc ??= 0;
  world.getScriptCallbackGlobals ??= () => world.getShlGlobals();
  if (!world.global66aac0) {
    constructNativeAdoptionReference(heap, heap.registerStaticStorage(new Uint8Array(16)), world);
  }
  return createNativeDownloadAreaConstruction(world).constructAdoption(
    world.allocateNativePetConstruction(0xc84),
    ADOPTION_MODULE,
  );
}

function linkable(extra = {}) {
  const head = {field0: NATIVE_REFERENCE_LINK_BASE_VTABLE};
  head.field4 = head;
  head.field8 = head;
  return {
    head,
    field130: {field4: 0},
    execution: {
      field0: {address: 0x5b7e28},
      flag1c8: 0,
      field39a8: 0,
      field3430: {flag8: 0},
      ...extra,
    },
  };
}

test('Adoption Center entry moves a constructed Toy Case into the scene while keeping home pets out', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const shell = {field4fc: 0, flag1d: 1, field368: 0, field370: 0, flag2c: 0, field274: 2, field29c: 0, field2a0: 0, field2a4: 1024, field2a8: 768};
  const moved = [];
  const world = {
    ...heap.hostServices,
    getScriptCallbackGlobals: () => shell,
    getShlGlobals: () => shell,
    getNativeApplicationGlobals: () => ({field24: null, flag28: 0, flag30: 0}),
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeAreaWindowStackBytes: n => new Uint8Array(n),
    getNativeBackgroundLoadInfoStackBytes: (_a, n) => new Uint8Array(n),
    getNativeFilmstripFrameStackBytes: n => new Uint8Array(n),
    getNativeFilmstripPlaybackStackBytes: n => new Uint8Array(n),
    mapNativeLoadInfoId: id => id,
    invokeNativeAdoptionBackgroundVirtual: () => {},
    constructNativeBackgroundFilmstrip: r => {
      const views = createNativeHeapRecordViews(heap, r);
      views.pointers.add(0);
      views.pointers.add(8);
      views.pointers.add(0x114);
      const strip = views.record(0, 0x150);
      const stack = heap.registerStaticStorage(new Uint8Array(0xa4));
      const d = new DataView(stack.buffer, stack.byteOffset);
      d.setInt32(0x1c, 1, true);
      const frames = heap.registerStaticStorage(new Uint8Array(40));
      heap.writePointer(stack, 0x98, frames);
      strip.field114 = stack;
      return strip;
    },
    loadNativeBackgroundFilmstrip: () => {},
    registerNativeBackground: () => {},
    moveNativeBackgroundToCurrent: () => {},
    nativeAreaGetWindowPlacement: () => 0,
    nativeAreaSetWindowPlacement: () => 1,
    nativeAreaGetWindowRect: () => 1,
    nativeAreaSetWindowPosition: () => 1,
    getNativeAreaSystemMetric: () => 0,
    loadNativeAdoptionPetBitmaps4de4b0: () => {},
    enterNativeAdoptionSprite4ddd70: () => {},
    moveNativeActorToArea: () => {},
    finalizeNativeAreaScene4ce3a0: () => {},
    updateWorldSceneCollisions: () => {},
    moveNativeAreaCase4cdf40: manager => moved.push(['case', manager]),
    invokeNativeAreaActivationVirtual: (_receiver, _table, slot) => {
      if (slot === 0x84) assert.fail('Adoption Center must not move home-room pets into the shelter');
    },
    global66a810: {manager: true},
    global66a338: {},
    global66ab54: {caseActor: true},
    global66a0c8: heap.registerStaticStorage(new Uint8Array(20)),
  };
  constructNativeAdoptionReference(heap, heap.registerStaticStorage(new Uint8Array(16)), world);
  world.global66aac0.fieldc = {adoptionSprite: true};
  const area = makeAdoptionArea(heap, world);
  heap.bytes(area, 0x694, 1)[0] = 0;
  heap.bytes(area, 0x6a9, 1)[0] = 0;
  heap.bytes(area, 0x9bc, 1)[0] = 0;
  heap.bytes(area, 0x9bd, 1)[0] = 0;
  heap.bytes(area, 0x9d8, 1)[0] = 0;
  world.loadNativeAreaBitmap4361b0 = () => {};
  world.setNativeAreaMediaBackdrop48df40 = () => {};
  const lifecycle = createNativeAdoptionAreaLifecycle(world);
  lifecycle.invoke(area, area.field0, 0x70);
  assert.equal(shell.field274, 0);
  assert.deepEqual(moved, [['case', world.global66a810]]);

  // Without a constructed Toy Case yet, GetMoveCase (+3c) answers 0 and does not call MoveCase.
  moved.length = 0;
  world.global66ab54 = null;
  lifecycle.invoke(area, area.field0, 0x70);
  assert.deepEqual(moved, []);
});

test('Adoption Center exit with a newly adopted pet keeps Sprite_Adpt saved slots instead of overwriting from the Case', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const world = {
    ...heap.hostServices,
    global66a0e8: null,
    global66a0ec: 0,
    global66a0f0: 0,
    resolveReferenceLinkHead: a => a.head,
  };
  world.global66a0e8 = world.allocateNativePetConstruction(1);
  const adoptedPet = linkable();
  const homePet = linkable();
  const area = {field0: NATIVE_AREA_TABLES.root, field110: [adoptedPet], field114: 1, flag109: 0};
  const adoptionSprite = linkable({field0: {address: 0x5b9e98}, field3b64: area});
  const caseActor = linkable({field0: NATIVE_CASE_TABLES.root, field3b64: area, field3da4: homePet, field3db4: null});
  const savedObjects = {field0: world.allocateNativePetConstruction(128), field4: 0, field8: 8};
  const calls = [];
  world.global66aacc = adoptionSprite;
  world.global66ab54 = caseActor;
  world.global66a820 = area;
  world.getNativeAreaSavedObjectsVector = () => savedObjects;
  world.invokeNativeAreaSavedPetVirtual = (actor, _table, slot, vec) => {
    calls.push([actor, slot]);
    if (actor === adoptionSprite && slot === 0x2d8) {
      const rows = createNativeSocialCandidateQuery(world);
      rows.constructRows(vec.field0, 0, 2);
      vec.field4 = 2;
      rows.refAt(vec.field0, 0).fieldc = adoptedPet;
    }
  };
  createNativeAreaSavedPets(world).save(area);
  assert.deepEqual(calls, [[adoptionSprite, 0x2d8]]);
  assert.equal(createNativeSocialCandidateQuery(world).refAt(savedObjects.field0, 0).fieldc, adoptedPet);
  assert.equal(heap.stackDiagnostics().frames, 0);
});

test('Door predicate and pet Door states exclude the Toy Case Door in the Adoption Center', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const adoptionDoor = {execution: {field0: NATIVE_DOOR_TABLES.root, flag1c8: 0, field3430: {flag8: 0}, field3ac4: 2, field3c68: 400, field3c6c: 150, field3c70: 460, field3c74: 250}};
  const caseDoor = {execution: {field0: NATIVE_DOOR_TABLES.root, flag1c8: 0, field3430: {flag8: 0}, field3ac4: 2, field3c68: 40, field3c6c: 400, field3c70: 90, field3c74: 460}};
  const shell = {field274: 0};
  const world = {
    ...heap.hostServices,
    getShell: () => shell,
    getShlGlobals: () => shell,
    global66ab54: {execution: {field3dc4: caseDoor, field3c60: 1}},
    global66a820: {field32a: 'Adoption Center\0'},
  };
  const prelude = createNativeWorldAdmissionPrelude(world);
  const filter = {field0: NATIVE_ADMISSION_PRELUDE_PREDICATE, fieldc: 0};
  assert.equal(prelude.predicate(filter, NATIVE_ADMISSION_PRELUDE_PREDICATE, 0xc, adoptionDoor), adoptionDoor);
  assert.equal(prelude.predicate(filter, NATIVE_ADMISSION_PRELUDE_PREDICATE, 0xc, caseDoor), null);

  // Outside the Adoption Center, the Case Door remains selectable.
  world.global66a820 = {field32a: 'Family Room\0'};
  shell.field274 = 2;
  assert.equal(prelude.predicate(filter, NATIVE_ADMISSION_PRELUDE_PREDICATE, 0xc, caseDoor), caseDoor);

  // Even if a Door selector returns the Case Door, nearDoor (+3e4, shared by State 9 and State 10) rejects it for shelter and Rehome pets.
  let selectedDoor = caseDoor;
  world.selectNativeDoor4b79f0 = () => selectedDoor;
  const state9 = createNativePetState9(world);
  const visitor = {};
  world.nativeAdoptionRehome = {isVisitor: pet => pet === visitor};
  const pointNearCaseDoor = (_a, _t, slot, out) => {
    assert.equal(slot, 0x318);
    out.field0 = 65;
    out.field4 = 430;
    return out;
  };
  world.invokeNativeState9Virtual = (a, t, slot, ...args) => (slot === 0x318 ? pointNearCaseDoor(a, t, slot, ...args) : assert.fail(`unexpected +${slot.toString(16)}`));
  const previewPet = {execution: {field0: {address: 0x5b7e28}, field39a8: 0x200}};
  Object.assign(visitor, {execution: {field0: {address: 0x5b7e28}, field39a8: 0}});
  assert.equal(state9.nearDoor(previewPet), 0);
  assert.equal(state9.nearDoor(visitor), 0);

  // Moving the same preview or visitor pet near the Adoption Center's building Door succeeds.
  selectedDoor = adoptionDoor;
  world.invokeNativeState9Virtual = (_a, _t, _slot, out) => Object.assign(out, {field0: 430, field4: 200});
  assert.equal(state9.nearDoor(previewPet), 1);
  assert.equal(state9.nearDoor(visitor), 1);

  // State 13 refuses to move a shelter or Rehome pet into the Case Door even if no shelter Door is present.
  const petRaw = world.allocateNativePetConstruction(0x4c00);
  const state13Actor = {
    backing: petRaw,
    execution: {
      field0: {address: 0x5b7e28},
      field39a8: 0x200,
      field4900: -1,
      field3d50: {},
    },
  };
  const caseLink = linkable({field3dc4: caseDoor, field3c60: 1});
  world.resolveReferenceLinkHead = a => a.head;
  world.global66ab54 = caseLink;
  world.global66a820 = {
    field32a: Uint8Array.from([...'Adoption Center'].map(c => c.charCodeAt(0)).concat(0)),
    field110: [caseDoor],
    field114: 1,
    flag109: 0,
  };
  world.stricmp = () => 0;
  world.getNativeState13StackBytes = (_a, n) => new Uint8Array(n);
  world.nextRandom = () => 0;
  world.moveNativeState13PetToDoor = () => assert.fail('shelter pet must never move into the Case Door');
  createNativePetState13(world).execute(state13Actor, 1, 0);
  assert.equal(heap.stackDiagnostics().frames, 0);
});

test('Toy Case Door ignores pointer clicks and lock toggles in the Adoption Center while the shelter Door still responds', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const shell = {flag2da: 1, flag2db: 0, field2f8: 15, field2fc: 15, flag3f2: 0, field514: 0};
  const opened = [];
  const world = {
    ...heap.hostServices,
    getShlGlobals: () => shell,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    global66a088: {fieldc: null},
    global66a098: {fieldc: null},
    global663238: {},
    setNativeDoorCursor: () => {},
    openNativeDoor4e7ce0: actor => opened.push(actor),
    resolveReferenceLinkHead: a => a.head,
  };
  const area = makeAdoptionArea(heap, world);
  world.global66a820 = area;
  const makeDoor = () => {
    const door = createNativeAdoptionDoor(world).construct(world.allocateNativePetConstruction(0x3ca4));
    const views = createNativeHeapRecordViews(heap, door);
    Object.assign(views.record(0x140, 16), {field0: 10, field4: 10, field8: 30, fieldc: 30});
    Object.assign(views.record(0x3c78, 16), {field0: 12, field4: 12, field8: 18, fieldc: 18});
    door.execution.flag3c94 = 1;
    const strip = heap.registerStaticStorage(new Uint8Array(0x150));
    const stack = heap.registerStaticStorage(new Uint8Array(0xa4));
    door.execution.field3c24 = {field114: stack, backing: strip};
    return door;
  };
  const caseDoor = makeDoor();
  const shelterDoor = makeDoor();
  world.global66ab54 = {execution: {field3dc4: caseDoor}};
  const api = createNativeDoorUpdate(world, () => {});
  api.input(caseDoor);
  assert.equal(shell.flag3f2, 0);
  assert.deepEqual(opened, []);
  api.input(shelterDoor);
  assert.equal(shell.flag3f2, 1);
  assert.equal(shelterDoor.execution.flag3c66, 1);
});

test('Toy Case drop target and Host add refuse shelter and Rehome pets while accepting toys', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const shell = {field2f8: 50, field2fc: 50};
  const visitor = {};
  const world = {
    ...heap.hostServices,
    getShlGlobals: () => shell,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    nextRandom: () => 0,
    nativeAdoptionRehome: {isVisitor: target => target === visitor},
  };
  const area = makeAdoptionArea(heap, world);
  world.global66a820 = area;
  const caseActor = createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
  caseActor.execution.field3b64 = area;
  Object.assign(createNativeHeapRecordViews(heap, caseActor).record(0x140, 16), {field0: 0, field4: 0, field8: 100, fieldc: 100});
  Object.assign(caseActor.execution, {field3de8: 10, field3dec: 10, field3df0: 90, field3df4: 90});

  const drop = createNativeCaseDropTarget(world, (actor, _table, slot, out) => {
    if (actor === caseActor && slot === 0x28) return {field0: 0, field4: 0, field8: 100, fieldc: 100};
    if (slot === 0x34) return Object.assign(out, {field0: 50, field4: 50});
    if (slot === 0x144) return 1;
    if (slot === 0x210) return 0;
    throw Error(`unexpected slot ${slot}`);
  });
  const hostAdd = createNativeCaseHostAdd(world);
  world.invokeNativeCaseHostChildVirtual = (_actor, _table, slot) => (slot === 0x20 ? 1 : 0);

  const shelterPet = {execution: {field0: {address: 0x5b7e28}, field39a8: 0x202}};
  Object.assign(visitor, {execution: {field0: {address: 0x5b88c0}, field39a8: 2}});
  const previewActor = {execution: {field0: {toy: true}, field39a8: 0x202}};
  for (const forbidden of [shelterPet, visitor, previewActor]) {
    assert.equal(drop.accept(caseActor, forbidden), 1, 'never 2 (into Case)');
    assert.equal(hostAdd.add(caseActor.execution.field3430, forbidden, 1), 0);
    assert.equal(hostAdd.admit(caseActor.execution.field3430, forbidden, 1), 0);
  }
  const regularToy = {execution: {field0: {toy: true}, field39a8: 2}};
  assert.equal(drop.accept(caseActor, regularToy), 2);
});

test('Toy Case pet-slot Pick A Pet buttons are inert in the Adoption Center while Go To still works', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const shell = {flag2da: 1, flag2db: 0, field2f8: 15, field2fc: 15, field514: 0};
  const switched = [];
  const world = {
    ...heap.hostServices,
    getShlGlobals: () => shell,
    getNativeApplicationGlobals: () => ({}),
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeCaseInputStackBytes: n => new Uint8Array(n),
    nextRandom: () => 0,
    runNativeCaseBaseInput: () => {},
    invokeNativeCasePhaseVirtual: (_actor, _table, slot) => {
      if (slot === 0x2d8) assert.fail('Case Pick A Pet must not open in the Adoption Center');
    },
    switchNativeCaseScene4cec20: (_m, x, y) => switched.push([x, y]),
    global66a094: null,
    global66a0a4: null,
    global66a810: {manager: true},
    global66aa04: 2,
  };
  const area = makeAdoptionArea(heap, world);
  world.global66a820 = area;
  const caseActor = createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
  caseActor.execution.field3c60 = 0;
  caseActor.execution.field3dc4 = null;
  const bytes = heap.bytes(caseActor), data = new DataView(bytes.buffer, bytes.byteOffset);
  bytes[0x3e30] = 1; // slot 0 button enabled flag
  bytes[0x3e33] = 1; // Go To button enabled flag
  const views = createNativeHeapRecordViews(heap, caseActor);
  Object.assign(views.record(0x3c74, 16), {field0: 10, field4: 10, field8: 40, fieldc: 30});
  Object.assign(views.record(0x3ca4, 16), {field0: 50, field4: 10, field8: 90, fieldc: 30});

  const phases = createNativeCasePhases(world, () => {});
  // Clicking Case slot 0 in Adoption Center does not press or open Pick A Pet.
  phases.input(caseActor);
  assert.equal(data.getInt32(0x3d14, true), 0);
  shell.flag2da = 0;
  shell.flag2db = 1;
  phases.input(caseActor);

  // Clicking Case Go To (button 3) in Adoption Center opens the Go To popup normally.
  shell.field2f8 = 60;
  shell.flag2da = 1;
  shell.flag2db = 0;
  phases.input(caseActor);
  assert.equal(data.getInt32(0x3d14 + 3 * 4, true), 1);
  shell.flag2da = 0;
  shell.flag2db = 1;
  phases.input(caseActor);
  assert.deepEqual(switched, [[90, 10]]);
  assert.equal(heap.stackDiagnostics().frames, 0);
});
