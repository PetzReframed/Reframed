import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeHauntedMansionConstruction, NATIVE_HAUNTED_MANSION_MODULE_SHA256} from '../../web/petz/native-haunted-mansion-construction.js';
import {createNativeHauntedMansionProps} from '../../web/petz/native-haunted-mansion-props.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const module = {container: 'Area/Haunted Mansion.env', sha256: NATIVE_HAUNTED_MANSION_MODULE_SHA256};
const frame = (left, top, width, height) => ({left, top, width, height});
const bounds = ({field140, field144, field148, field14c}) => [field140, field144, field148, field14c];
const midpoint = ([l, t, r, b]) => [Math.trunc((l + r) / 2), Math.trunc((t + b) / 2)];
const handCases = [
  {
    kind: 'hmminute', name: 'minute', resource: 'HauntedClock_MinuteHand',
    groups: [['minutehandanim', [frame(-2, -3, 8, 16), frame(1, -5, 12, 20), frame(4, -2, 10, 26)]]],
    before: [823, 80, 835, 100], heldAt: [794, 185], after: [826, 83, 836, 109],
  },
  {
    kind: 'hmhour', name: 'hour', resource: 'HauntedClock_HourHand',
    groups: [['1still', [frame(-4, -6, 8, 12)]], ['2still', [frame(-8, -2, 16, 4)]]],
    before: [811, 79, 819, 91], heldAt: [792, 180], after: [807, 83, 823, 87],
  },
];

for (const {kind, name, resource, groups, before, heldAt, after} of handCases) {
  test(`authored Haunted Mansion ${name} hand follows the held update and repins to the clock after release`, () => {
    const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
    const manager = {field4: {fieldc: null}, field4c: null, field50: 0};
    const shell = {flag18: 0, flag2d: 1, flag2d0: 0, flag2d1: 0, flag2da: 0, flag2db: 0, field38: '',
      field378: 0, field4fc: 3, field518: module, field288: 0, field28c: 0, field290: 1024, field294: 700,
      field2ac: {left: 0, top: 0, right: 1024, bottom: 700}};
    const time = {hour: 13, minute: 1}, sounds = [], cursors = [], events = [], drags = [];
    const packet = {bytes: authoredNativeFilmstripGroups(groups)};
    const world = {
      ...heap.hostServices,
      global66a810: manager,
      global66ab54: null,
      global663238: {field120: -1},
      getScriptCallbackGlobals: () => shell,
      getShell: () => shell,
      getShlGlobals: () => shell,
      getLocalTime(bytes) {
        const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        data.setUint16(8, time.hour, true);
        data.setUint16(10, time.minute, true);
      },
      getNativeAreaConstructionScratch: () => new Uint8Array(52),
      getNativeHauntedMansionPropsStackBytes: (_actor, size) => new Uint8Array(size),
      getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
      getNativeFilmstripStackBytes: size => new Uint8Array(size),
      getNativeAlpoEventSoundStackBytes: (_actor, size) => new Uint8Array(size),
      getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
      resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
      findResource(owner, name, type) {
        assert.equal(owner, module);
        assert.equal(name.toUpperCase(), resource.toUpperCase());
        assert.equal(type.toLowerCase(), 'spr');
        return packet;
      },
      sizeofResource: (_owner, record) => record.bytes.length,
      loadResource: (_owner, record) => record,
      lockResource: record => record.bytes,
      freeResource() {},
      updateInitGasGuage() {},
      registerNativeExitHandler() {},
      loadNativeAlpoGlobalSound(_actor, path) { sounds.push(path); return 0; },
      resetNativeAlpoInputCursor(_manager, a, b) { cursors.push(['reset', a, b]); },
      setNativeAlpoInputCursor(_manager, type) { cursors.push(['set', type]); },
      notifyNativeToyPickup(event, actor, cursor) { events.push([event, actor, cursor]); },
      nextRandom() { assert.fail('clock hand input should not draw RNG'); },
      runNativeKitchenPropBaseUpdate(actor) {
        if (actor.execution.field3c38 !== world.global66a338) return;
        // The generic held phase runs before the room prop pins itself to the face.
        createNativeAlpoGrabbed(world).run(actor);
        drags.push(bounds(actor.execution));
      },
      removeNativeSceneActorGraphics() {},
    };
    bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
    createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
    initializeNativeFilmstripCache(world, heap);
    const allocate = world.allocateNativePetConstruction;
    const area = createNativeHauntedMansionConstruction(world).construct(allocate(0xc8c), module);
    area.field10c = 3;
    manager.field4.fieldc = world.global66a820 = area;
    const props = createNativeHauntedMansionProps(world);
    const hand = props.make(module, kind), state = hand.execution;
    const cursor = world.global66a338 = props.make(module, 'hmpendulum');
    const films = createNativeFilmstripLoading(world);
    const film = films.construct(allocate(0x150), null);
    assert.equal(films.load(film, `\\Art\\Sprites\\MiniGames\\${resource}.spr`), true);
    state.field3c24 = film;
    state.field3b6c = -40000;
    const membership = createNativeSceneMembership(world);
    membership.addToCurrent(manager, hand, -1);
    const phases = createNativeKitchenPropPhases(world, () => {});
    const phase = slot => phases.invokeHost(hand, state.field3430.field0, slot);
    const update = () => { phase(4); phase(8); };

    update();
    assert.deepEqual(bounds(state), before);
    const [x, y] = midpoint(before);
    Object.assign(shell, {field2f8: x, field2fc: y, field300: x, field304: y, flag2da: 1});
    phase(0);
    assert.equal(state.field3c38, cursor);
    assert.equal(world.global66a088.fieldc, hand);
    assert.equal(state.field3b6c, 10000);
    assert.deepEqual(cursors, [['reset', 0, 0], ['set', 4]]);
    assert.equal(shell.field514, 10);

    Object.assign(shell, {field2f8: 920, field2fc: 270, flag2db: 1});
    phase(0);
    update();
    assert.equal(state.field3c38, cursor);
    assert.equal(drags.length, 1);
    assert.deepEqual(midpoint(drags[0]), heldAt);
    assert.deepEqual(bounds(state), before);
    assert.deepEqual(events, [[2, hand, cursor]]);

    Object.assign(shell, {field2f8: 923, field2fc: 274, field300: 920, field304: 270, flag2da: 0});
    phase(0);
    assert.equal(state.field3c38, null);
    assert.equal(world.global66a088.fieldc, null);
    assert.equal(state.field3b64, area);
    assert.equal(state.field3b6c, -40000);
    assert.deepEqual(cursors.at(-1), ['set', 0]);
    assert.deepEqual(events, [[2, hand, cursor], [3, hand, cursor]]);
    assert.equal(sounds.length, 2);
    const bytes = heap.bytes(hand);
    assert.equal(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getFloat64(0x3bd0, true), 5);
    Object.assign(time, {hour: 14, minute: 2});
    update();
    assert.deepEqual(bounds(state), after);
    assert.equal(drags.length, 1, 'release stops the held phase and the new time determines the bounds');
    props.deleteActor(hand);
    props.deleteActor(cursor);
    assert.ok(!world.global66a098.fieldc);
    assert.throws(() => heap.bytes(film), /has not been freed/);
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
  });
}
