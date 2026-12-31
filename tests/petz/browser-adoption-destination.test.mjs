import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {
  DEFAULT_ADOPTION_DESTINATION,
  ADOPTION_CENTER_DESTINATION,
  listNativeAdoptionDestinations,
  resolveNativeAdoptionDestination,
} from '../../web/petz/native-adoption-destination.js';
import {
  BROWSER_ADOPTION_ROOM_KEY,
  createBrowserAdoptionDestinationSettings,
  createBrowserAdoptionDestinationExtension,
} from '../../web/petz/browser-adoption-destination.js';
import {createNativeAdoptionAdoptNow} from '../../web/petz/native-adoption-adopt-now.js';
import {initializeNativeAdoptionDialogGlobals} from '../../web/petz/native-adoption-dialogs.js';
import {constructNativeAdoptionSprite} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {ADOPTION_NAMES} from './test-pets.js';

const ansi = text => {
  const out = new Uint8Array(256);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
};

function makeRoomWorld({restored = false, custom = [], hiddenAreas = new Set(), uiConfig = {}} = {}) {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const areas = new Map();
  const addArea = (name, table = {area: name}) => {
    const area = {field0: table, field32a: ansi(name), hidden: hiddenAreas.has(name)};
    areas.set(name, area);
    return area;
  };
  for (const name of [
    'Adoption Center', 'Editor', 'Nursery', 'Family Room', 'Kitchen', 'Back Yard',
    'Beach', 'Salon', 'Fantasy Castle', 'Haunted Mansion',
    'Arabia', 'Circus', 'Snow Scene', 'South Seas', 'Wild West',
    'Playpen', 'Fullscreen', 'Screen Saver',
    ...(restored ? ['Clothes Closet', 'Toy Closet'] : []),
    ...custom,
  ]) addArea(name);

  const stockRows = [
    ['Adoption Center', 0x20],
    ['Editor', 0x20],
    ['Nursery', 0],
    ['Back Yard', 0],
    ['Beach', 0],
    ['Family Room', 0],
    ['Fantasy Castle', 0],
    ['Haunted Mansion', 0],
    ['Kitchen', 0],
    ['Salon', 0],
    ['Arabia', 0x40],
    ['Circus', 0x40],
    ['Snow Scene', 0x40],
    ['South Seas', 0x40],
    ['Wild West', 0x40],
  ].map(([name, flags]) => ({field102: ansi(name), field314: flags}));

  let files = null;
  if (custom.length) {
    files = heap.hostServices.allocateNativePetConstruction(12);
    const entries = heap.hostServices.allocateNativePetConstruction(custom.length * 0x208);
    custom.forEach((name, index) => {
      const target = heap.bytes(entries, index * 0x208, 260);
      const file = `${name}.env`;
      for (let i = 0; i < file.length; i++) target[i] = file.charCodeAt(i);
    });
    heap.writePointer(files, 4, entries);
  }

  const policy = createUiAvailability(uiConfig);
  const shell = {shell: true};
  const world = {
    ...heap.hostServices,
    restoredRoomSet: restored ? 'petz4' : null,
    nativeUiAvailability: policy,
    global66a810: {manager: true},
    global66a578: stockRows,
    global66a57c: stockRows.length,
    global66a360: files,
    global66a368: custom.length,
    getShlGlobals: () => shell,
    findNativeArea4ced30: (_m, input) => {
      const key = typeof input === 'string'
        ? input
        : String.fromCharCode(...input.subarray(0, input.indexOf(0)));
      return areas.get(key) ?? null;
    },
    getNativeGotoAreaHidden: area => (area.hidden ? 1 : 0),
    translateNativeOberonAreaName: () => 0,
    translateNativeGotoShellLabel: (_s, buf) => {
      const end = buf.indexOf(0);
      const current = String.fromCharCode(...buf.subarray(0, end));
      if (current === 'Snow Scene') {
        buf.set([...'Snow'].map(c => c.charCodeAt(0)));
        buf[4] = 0;
      }
      return 1;
    },
  };
  return {heap, world, policy, areas};
}

function makeStorage(initial = []) {
  const values = new Map(initial);
  return {
    values,
    storage: {
      getItem: k => values.get(k) ?? null,
      setItem: (k, v) => values.set(k, String(v)),
      removeItem: k => values.delete(k),
    },
  };
}

function makeMockDocument({withStyleSheets = false} = {}) {
  const sheets = [];
  const doc = {
    ...(withStyleSheets
      ? {
        adoptedStyleSheets: sheets,
        defaultView: {
          CSSStyleSheet: class {
            replaceSync(css) { this.css = css; }
          },
        },
      }
      : {}),
    createElement(tag) {
      return {
        tag,
        style: {},
        dataset: {},
        attributes: {},
        children: [],
        listeners: {},
        value: '',
        textContent: '',
        disabled: false,
        selected: false,
        setAttribute(k, v) { this.attributes[k] = v; },
        appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
        addEventListener(type, fn) { this.listeners[type] = fn; },
      };
    },
  };
  return doc;
}

test('eligible adoption destinations keep Family Room first, include Adoption Center and optional rooms, and exclude Nursery and Editor', () => {
  const {world} = makeRoomWorld({
    custom: ['Garden Patio'],
    hiddenAreas: new Set(['Salon']),
    uiConfig: {disabled: ['goto.wild_west']},
  });
  const list = listNativeAdoptionDestinations(world);
  assert.equal(list[0].name, DEFAULT_ADOPTION_DESTINATION);
  assert.equal(list[1].name, ADOPTION_CENTER_DESTINATION);
  assert.deepEqual(
    list.map(r => r.name),
    [
      'Family Room',
      'Adoption Center',
      'Back Yard',
      'Beach',
      'Kitchen',
      'Arabia',
      'Circus',
      'Fantasy Castle',
      'Haunted Mansion',
      'Snow Scene',
      'South Seas',
      'Playpen',
      'Garden Patio',
    ],
  );
  assert.equal(list.find(r => r.name === 'Snow Scene')?.label, 'Snow');
  assert.equal(resolveNativeAdoptionDestination(world, 'Adoption Center'), 'Adoption Center');
  assert.equal(resolveNativeAdoptionDestination(world, 'Playpen'), 'Playpen');
  assert.equal(resolveNativeAdoptionDestination(world, 'Garden Patio'), 'Garden Patio');
  assert.equal(resolveNativeAdoptionDestination(world, 'Nursery'), 'Family Room');
  assert.equal(resolveNativeAdoptionDestination(world, 'Editor'), 'Family Room');
  assert.equal(resolveNativeAdoptionDestination(world, 'Salon'), 'Family Room');
  assert.equal(resolveNativeAdoptionDestination(world, 'Wild West'), 'Family Room');

  // Disabling or hiding goto.adoption_center removes Adoption Center and falls back to Family Room.
  const restricted = makeRoomWorld({uiConfig: {disabled: ['goto.adoption_center']}}).world;
  assert.ok(!listNativeAdoptionDestinations(restricted).some(r => r.name === 'Adoption Center'));
  assert.equal(resolveNativeAdoptionDestination(restricted, 'Adoption Center'), 'Family Room');
});

test('restored Petz 4 room set includes Adoption Center, Clothes Closet, and Toy Closet and falls back from Petz 5 rooms to Family Room', () => {
  const {world} = makeRoomWorld({restored: true});
  const names = listNativeAdoptionDestinations(world).map(r => r.name);
  assert.equal(names[0], 'Family Room');
  assert.equal(names[1], 'Adoption Center');
  assert.ok(names.includes('Clothes Closet'));
  assert.ok(names.includes('Toy Closet'));
  assert.ok(names.includes('Beach'));
  assert.ok(names.includes('Playpen'));
  assert.ok(!names.includes('Salon'));
  assert.ok(!names.includes('Fantasy Castle'));
  assert.ok(!names.includes('Haunted Mansion'));
  assert.equal(resolveNativeAdoptionDestination(world, 'Adoption Center'), 'Adoption Center');
  assert.equal(resolveNativeAdoptionDestination(world, 'Salon'), 'Family Room');
  assert.equal(resolveNativeAdoptionDestination(world, 'Toy Closet'), 'Toy Closet');
});

test('adoption destination dropdown remembers confirmed selection, ignores cancelled dialogs, and falls back when a room disappears', () => {
  let env = makeRoomWorld({custom: ['Sunny Meadow']});
  const {values, storage} = makeStorage();
  let settings = createBrowserAdoptionDestinationSettings(env.world, {storage});
  assert.equal(settings.resolve(), 'Family Room');
  assert.equal(values.has(BROWSER_ADOPTION_ROOM_KEY), false);

  const doc = makeMockDocument({withStyleSheets: true});
  const adoptButton = {style: {left: '179px', top: '401px', height: '23px'}};
  const i18n = createBrowserI18n();

  // Confirming Adopt with Sunny Meadow remembers the choice in storage.
  let panel = createBrowserAdoptionDestinationExtension(doc, {destination: settings, policy: env.policy, i18n});
  panel.mount({control: id => (id === 1 ? adoptButton : null)});
  let select = panel.focusable()[0];
  assert.equal(select.value, 'Family Room');
  assert.equal(select.disabled, false);
  assert.equal(doc.adoptedStyleSheets.length, 1);
  assert.equal(panel.children[0].style.left, '27px');
  assert.equal(panel.children[0].style.width, '146px');
  assert.equal(panel.children[0].style.top, '402px');

  select.value = 'Sunny Meadow';
  select.listeners.change();
  panel.finish(1, null);
  assert.deepEqual(panel.focusable(), []);
  assert.equal(values.get(BROWSER_ADOPTION_ROOM_KEY), 'Sunny Meadow');
  assert.equal(settings.resolve(), 'Sunny Meadow');

  // Reopening pre-selects Sunny Meadow; cancelling (Don't Adopt, result 0) preserves Sunny Meadow.
  panel = createBrowserAdoptionDestinationExtension(doc, {destination: settings, policy: env.policy, i18n});
  panel.mount({control: () => adoptButton});
  select = panel.focusable()[0];
  assert.equal(select.value, 'Sunny Meadow');
  select.value = 'Kitchen';
  select.listeners.change();
  panel.finish(0, null);
  assert.equal(values.get(BROWSER_ADOPTION_ROOM_KEY), 'Sunny Meadow');
  assert.equal(settings.resolve(), 'Sunny Meadow');

  // If Sunny Meadow is no longer available in a later session, selection falls back to Family Room.
  env = makeRoomWorld({custom: []});
  settings = createBrowserAdoptionDestinationSettings(env.world, {storage});
  assert.equal(settings.resolve(), 'Family Room');
  panel = createBrowserAdoptionDestinationExtension(doc, {destination: settings, policy: env.policy, i18n});
  panel.mount({control: () => adoptButton});
  assert.equal(panel.focusable()[0].value, 'Family Room');

  // Confirming Family Room removes the stored key so the default keeps no extra entry.
  panel.finish(1, null);
  assert.equal(values.has(BROWSER_ADOPTION_ROOM_KEY), false);

  // Hiding adoption.destination or goto omits the extension; disabling keeps it visible and disabled.
  assert.equal(
    createBrowserAdoptionDestinationExtension(doc, {
      destination: settings,
      policy: createUiAvailability({hidden: ['adoption.destination']}),
      i18n,
    }),
    null,
  );
  const disabledPanel = createBrowserAdoptionDestinationExtension(doc, {
    destination: settings,
    policy: createUiAvailability({disabled: ['adoption.destination']}),
    i18n,
  });
  disabledPanel.mount({control: () => adoptButton});
  assert.deepEqual(disabledPanel.focusable(), []);
});

test('Adopt Now requests the chosen destination room instead of hardcoding Family Room', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const requested = [];
  const shell = {field518: {module: true}, field540: {hwnd: 'main'}, field550: 0, field240: ansi('Tester')};
  const lifecycle = {field34: 0};
  const registryRows = heap.hostServices.allocateNativePetConstruction(0x430);
  const registryInfos = heap.hostServices.allocateNativePetConstruction(16);
  const world = {
    ...heap.hostServices,
    nativeRuntimeMemory: heap,
    getNativeRuntimeMemory: () => heap,
    getShlGlobals: () => shell,
    getPetLifecycleGlobals: () => lifecycle,
    getNativeShellGlobalStorage: () => ({global668a84: {receiver: true}}),
    getNativeAdoptionAdoptNowStackBytes: n => new Uint8Array(n),
    resolveReferenceLinkHead: (a, offset) => (a.execution ?? a)[`field${offset.toString(16)}`],
    global66a810: {manager: true},
    global66a85c: null,
    global66a860: 1,
    global66a338: {cursor: true},
    global66acf8: {empty: true},
    global66aa00: registryRows,
    global66aa04: 0,
    global66aa10: registryInfos,
    global6597e4: null,
    playNativeAdoptionDialogSound: () => {},
    invokeNativeAdoptNowVirtual: () => 1,
    invokeNativeBiorhythmTraitVirtual: () => {},
    queryPerformanceCounter: out => new DataView(out.buffer, out.byteOffset, 8).setInt32(0, 42, true),
    nextUnixTime: () => 1000,
    getNativePetRegistry: () => ({
      appendDescriptor() {
        world.global66aa04 = 1;
        return {backing: heap.bytes(registryRows, 0, 0x430)};
      },
      appendInfo() {
        const slotInfo = heap.hostServices.allocateNativePetConstruction(0x1408);
        heap.writePointer(registryInfos, 12, slotInfo);
        return slotInfo;
      },
      assignInfo() {},
    }),
    saveNativeAdoptedPet4d9d20: function* () { return 1; },
    setNativeAdoptionArea4ceb10: (_manager, areaBytes) => {
      requested.push(String.fromCharCode(...areaBytes.subarray(0, areaBytes.indexOf(0))));
    },
    countNativeAdoptedPets47a460: () => {},
    getNativeAdoptionDestinationArea: () => 'Back Yard',
    nativeAdoptionDialogGdi: {
      createFonts: () => ({field0: 'f0', field4: 'f4'}),
      destroyFonts: () => {},
    },
  };
  initializeNativeAdoptionDialogGlobals(world, heap);

  const petRaw = world.allocateNativePetConstruction(0x4bf4);
  const pet = createNativeActorStorage(heap, petRaw, 'pet');
  for (let i = 0; i < ADOPTION_NAMES.adopted.length; i++) heap.bytes(petRaw, 0x3696, 0x100)[i] = ADOPTION_NAMES.adopted.charCodeAt(i);
  new DataView(heap.bytes(petRaw).buffer, heap.bytes(petRaw).byteOffset).setUint16(0x3694, 3001, true);
  for (let i = 0; i < 'Alley Cat'.length; i++) heap.bytes(petRaw, 0x3694 + 0x330, 0x100)[i] = 'Alley Cat'.charCodeAt(i);
  pet.execution.field0 = {address: 0x5b7e28};
  pet.execution.field39a8 = 0x200;

  const info = prepareNativePetzInfoStorage(heap, world.allocateNativePetConstruction(0x5bc88));
  const traitsAlloc = world.allocateNativePetConstruction(9 * 0x2c);
  const traits = nativePetzInfoTraits(traitsAlloc);
  traits[8].field0 = {ageTrait: true};
  info.field9b0.field0 = traitsAlloc;
  const identity = createNativePetIdentityInfo(world);
  const ancestryRaw = world.allocateNativePetConstruction(0x28);
  const ancestryViews = createNativeHeapRecordViews(heap, ancestryRaw);
  ancestryViews.pointers.add(8);
  ancestryViews.pointers.add(12);
  const ancestry = ancestryViews.record(0, 0x28);
  ancestry.field8 = identity.constructText(world.allocateNativePetConstruction(12));
  ancestry.fieldc = identity.constructText(world.allocateNativePetConstruction(12));
  info.field5bbb4 = ancestry;
  pet.execution.field4b64 = info;

  const actorsArray = world.allocateNativePetConstruction(4);
  heap.writePointer(actorsArray, 0, pet);
  world.global66a85c = actorsArray;

  const sprite = constructNativeAdoptionSprite(heap, world.allocateNativePetConstruction(0x3d2c), world, 1, {container: 'Area/Adoption Center.env', sha256: '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'});
  sprite.execution.field3ce4.fieldc = pet;

  const task = createNativeAdoptionAdoptNow(world).adopt(sprite);
  const naming = task.next();
  assert.equal(naming.value.id, 0xa3);
  const pledge = task.next(1);
  assert.equal(pledge.value.id, 0xa4);
  const done = task.next(1);
  assert.equal(done.done, true);
  assert.deepEqual(requested, ['Back Yard']);
  assert.equal(heap.stackDiagnostics().frames, 0);
});

test('Adopt Now with Adoption Center puts adopted pets away, clears both slots, dirties the panel, and stays in the shelter', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const requested = [];
  const released = [];
  let counted = 0;
  const shell = {field518: {module: true}, field540: {hwnd: 'main'}, field550: 0, field240: ansi('Tester')};
  const lifecycle = {field34: 0};
  const registryRows = heap.hostServices.allocateNativePetConstruction(0x430);
  const registryInfos = heap.hostServices.allocateNativePetConstruction(16);
  const world = {
    ...heap.hostServices,
    nativeRuntimeMemory: heap,
    getNativeRuntimeMemory: () => heap,
    getShlGlobals: () => shell,
    getPetLifecycleGlobals: () => lifecycle,
    getNativeShellGlobalStorage: () => ({global668a84: {receiver: true}}),
    getNativeAdoptionAdoptNowStackBytes: n => new Uint8Array(n),
    resolveReferenceLinkHead: (a, offset) => (a.execution ?? a)[`field${offset.toString(16)}`],
    global66a810: {manager: true},
    global66a85c: null,
    global66a860: 2,
    global66a338: {cursor: true},
    global66acf8: {empty: true},
    global66aa00: registryRows,
    global66aa04: 0,
    global66aa10: registryInfos,
    global6597e4: null,
    playNativeAdoptionDialogSound: () => {},
    invokeNativeAdoptNowVirtual: () => 1,
    invokeNativeBiorhythmTraitVirtual: () => {},
    queryPerformanceCounter: out => new DataView(out.buffer, out.byteOffset, 8).setInt32(0, 42, true),
    nextUnixTime: () => 1000,
    getNativePetRegistry: () => ({
      appendDescriptor() {
        world.global66aa04 = 1;
        return {backing: heap.bytes(registryRows, 0, 0x430)};
      },
      appendInfo() {
        const slotInfo = heap.hostServices.allocateNativePetConstruction(0x1408);
        heap.writePointer(registryInfos, 12, slotInfo);
        return slotInfo;
      },
      assignInfo() {},
    }),
    saveNativeAdoptedPet4d9d20: function* () { return 1; },
    releaseNativeAdoptionSlotPet: pet => released.push(pet),
    setNativeAdoptionArea4ceb10: (_manager, areaBytes) => {
      requested.push(String.fromCharCode(...areaBytes.subarray(0, areaBytes.indexOf(0))));
    },
    countNativeAdoptedPets47a460: () => { counted++; },
    getNativeAdoptionDestinationArea: () => 'Adoption Center',
    nativeAdoptionDialogGdi: {
      createFonts: () => ({field0: 'f0', field4: 'f4'}),
      destroyFonts: () => {},
    },
  };
  initializeNativeAdoptionDialogGlobals(world, heap);

  const makeSlotPet = (id, name, breed) => {
    const petRaw = world.allocateNativePetConstruction(0x4bf4);
    const pet = createNativeActorStorage(heap, petRaw, 'pet');
    for (let i = 0; i < name.length; i++) heap.bytes(petRaw, 0x3696, 0x100)[i] = name.charCodeAt(i);
    new DataView(heap.bytes(petRaw).buffer, heap.bytes(petRaw).byteOffset).setUint16(0x3694, id, true);
    for (let i = 0; i < breed.length; i++) heap.bytes(petRaw, 0x3694 + 0x330, 0x100)[i] = breed.charCodeAt(i);
    pet.execution.field0 = {address: 0x5b7e28};
    pet.execution.field39a8 = 0x200;

    const info = prepareNativePetzInfoStorage(heap, world.allocateNativePetConstruction(0x5bc88));
    const traitsAlloc = world.allocateNativePetConstruction(9 * 0x2c);
    const traits = nativePetzInfoTraits(traitsAlloc);
    traits[8].field0 = {ageTrait: true};
    info.field9b0.field0 = traitsAlloc;
    const identity = createNativePetIdentityInfo(world);
    const ancestryRaw = world.allocateNativePetConstruction(0x28);
    const ancestryViews = createNativeHeapRecordViews(heap, ancestryRaw);
    ancestryViews.pointers.add(8);
    ancestryViews.pointers.add(12);
    const ancestry = ancestryViews.record(0, 0x28);
    ancestry.field8 = identity.constructText(world.allocateNativePetConstruction(12));
    ancestry.fieldc = identity.constructText(world.allocateNativePetConstruction(12));
    info.field5bbb4 = ancestry;
    pet.execution.field4b64 = info;
    return pet;
  };

  const adoptedPet = makeSlotPet(3001, ADOPTION_NAMES.adopted, 'Alley Cat');
  const declinedPet = makeSlotPet(3002, 'Stray', 'Bulldog');
  const actorsArray = world.allocateNativePetConstruction(8);
  heap.writePointer(actorsArray, 0, adoptedPet);
  heap.writePointer(actorsArray, 4, declinedPet);
  world.global66a85c = actorsArray;

  const sprite = constructNativeAdoptionSprite(heap, world.allocateNativePetConstruction(0x3d2c), world, 1, {container: 'Area/Adoption Center.env', sha256: '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'});
  sprite.execution.flag137 = 0;
  sprite.execution.flag13c = 0;
  sprite.execution.field3ce4.fieldc = adoptedPet;
  sprite.execution.field3cf4.fieldc = declinedPet;

  const task = createNativeAdoptionAdoptNow(world).adopt(sprite);
  assert.equal(task.next().value.id, 0xa3);
  assert.equal(task.next(1).value.id, 0xa4);
  // Confirm slot 0, then decline slot 1 in its naming dialog.
  assert.equal(task.next(1).value.id, 0xa3);
  const done = task.next(0);
  assert.equal(done.done, true);
  assert.equal(adoptedPet.execution.field39a8 & 0x200, 0);
  assert.equal(declinedPet.execution.field39a8 & 0x200, 0x200);
  assert.deepEqual(released, [adoptedPet, declinedPet]);
  assert.equal(sprite.execution.field3ce4.fieldc, null);
  assert.equal(sprite.execution.field3cf4.fieldc, null);
  assert.equal(sprite.execution.flag137, 1);
  assert.equal(sprite.execution.flag13c, 1);
  assert.deepEqual(requested, []);
  assert.equal(counted, 1);
  assert.equal(heap.stackDiagnostics().frames, 0);
});
