import { createNativeBreedStartupValues } from './native-breed-startup-values.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeBehaviorRegistration } from './native-behavior-registration.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeFilmstripLoading } from './native-filmstrip-loading.js';
import { createNativeBreedFrameLoading } from './native-breed-frame-loading.js';

// Bunny normal tail1784..19b2, variant1394..15c2; Pig normal1a2e..1e57.
// Module RVAs are meaningful only with the verified module owner. Descriptor
// constructors/copies follow EXE51ae60/51aec0,51b000/51b030,524a40/524a70.
// Filmstrip434980/434c40 defaults to the real shared SPR loader. Bunny
// LoadBreedFrames4534e0 uses the actual supplementary XBallzData loader.
const identities = new WeakMap();
const BASE = Object.freeze({ address: 0x5b9cc0 });
const bases = { goal: Object.freeze({ address: 0x5bf1c0 }), plan: Object.freeze({ address: 0x5bf1d4 }), state: Object.freeze({ address: 0x5bf354 }) };
const layouts = {
  'Bunny.cat': [[0x5554, 'goal', 0x30, true], [0x5544, 'plan', 0x18, false]],
  'Pig.dog': [[0x8e08, 'goal', 0x30, true], [0x8df4, 'goal', 0x30, false],
    [0x8de0, 'goal', 0x30, true], [0x8dcc, 'goal', 0x2c, false],
    [0x8dbc, 'plan', 0x18, false], [0x8dac, 'plan', 0x18, false], [0x8d9c, 'state', 0x14, false]],
};
const fail = name => { throw new Error(`Native special breed initialization requires ${name}.`); };
// Every registered Bunny/Pig descriptor table: { kind, breed, rva } (their executors
// are in native-special-breed-behavior.js).
const kinds = new WeakMap();
export const nativeSpecialBreedBehavior = table => kinds.get(table) ?? null;
// Slot 0 of every Bunny/Pig descriptor table (Bunny 1640/16d0/... and Pig
// 1850/1610/16a0/17c0/18e0/1730/1990): Goal/Plan/State base teardown (51af50,
// 4f6850) into the descriptor base, its condition library released, then
// freed when the flag asks. Matches invokeDescriptor's slot 0.
export function destroyNativeSpecialBreedDescriptor(world, source, flags) {
  if (!kinds.has(source?.field0)) fail('Bunny or Pig descriptor table');
  source.field0 = BASE;
  const library = source.field4;
  if (library !== null && library !== 0) { world.deleteRawMemoryLibrary(library, 1); source.field4 = null; }
  if (flags & 1) world.freeNativePetConstruction(source);
  return source;
}

export async function createNativeSpecialBreedInitialization(moduleOwner, moduleBytes, world) {
  const verified = await createNativeBreedStartupValues(moduleOwner, moduleBytes, world);
  const name = verified.evidence.name;
  if (!layouts[name]) fail('Bunny or Pig module');
  let cache = identities.get(moduleOwner);
  if (!cache) { cache = new Map(); identities.set(moduleOwner, cache); }
  const identity = rva => {
    if (!cache.has(rva)) cache.set(rva, Object.freeze({ module: moduleOwner, rva }));
    return cache.get(rva);
  };
  const definitions = new Map(layouts[name].map(([rva, kind, size, extra]) => [identity(rva), { kind, size, extra }]));
  for (const [rva, kind] of layouts[name]) kinds.set(identity(rva), Object.freeze({ kind, breed: name, rva }));
  const call = (service, ...args) => {
    if (typeof world[service] !== 'function') fail(service);
    const result = world[service].call(world, ...args);
    if (result?.then) fail(`synchronous ${service}`);
    return result;
  };
  const memoryFor = value => {
    const memory = nativeRuntimeMemoryFor(value); if (!memory) fail('shared heap storage');
    memory.bytes(value); return memory;
  };
  const allocation = size => {
    const value = call('allocateNativePetConstruction', size);
    if (value !== null) memoryFor(value).bytes(value).fill(0);
    return value;
  };
  function record(memory, raw, offset, size, kind) {
    const views = createNativeHeapRecordViews(memory, raw);
    for (const relative of [0, 4, kind === 'goal' ? 0x1c : kind === 'plan' ? 8 : 4]) views.pointers.add(offset + relative);
    return views.record(offset, size, { bytes: kind === 'goal' ? [0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b] : [],
      words: kind === 'goal' ? [0x28] : kind === 'state' ? [0x10] : [] });
  }
  function construct(target, kind, code, label, flag, tag) {
    target.field4 = null;
    if (kind === 'goal') {
      for (const at of [0x14, 0x15, 0x17, 0x18, 0x19, 0x1a, 0x1b]) target[`field${at.toString(16)}`] = 0;
      target.field16 = flag & 255; target.field1c = label;
      for (const at of [8, 12, 16, 32]) target[`field${at.toString(16)}`] = -1;
      target.field24 = tag; target.field28 = code;
    } else if (kind === 'plan') {
      target.field8 = label; target.fieldc = -1; target.field10 = tag; target.field14 = code;
    } else { target.field8 = -1; target.fieldc = tag; target.field10 = code; }
    target.field0 = bases[kind];
    return target;
  }
  function destroy(target) {
    target.field0 = BASE;
    const library = target.field4;
    if (library !== null && library !== 0) { call('deleteRawMemoryLibrary', library, 1); target.field4 = null; }
  }
  function invokeDescriptor(source, slot, ...args) {
    const table = source.field0, definition = definitions.get(table);
    if (!definition) return call('callNativeBehaviorDescriptorVirtual', source, slot, ...args);
    if (slot === 0) {
      destroy(source);
      if (args[0] & 1) call('freeNativePetConstruction', source);
      return source;
    }
    if (slot !== 8) fail('recovered dynamic descriptor slot0/8');
    const raw = allocation(definition.size);
    if (raw === null) return null;
    const target = record(memoryFor(raw), raw, 0, definition.size, definition.kind);
    try {
      const sourceLibrary = source.field4;
      target.field4 = sourceLibrary === null || sourceLibrary === 0 ? null : call('getRawMemoryLibrary', sourceLibrary);
      target.field0 = BASE;
      if (definition.kind === 'goal') {
        for (const at of [8, 12, 16]) target[`field${at.toString(16)}`] = source[`field${at.toString(16)}`];
        for (let at = 0x14; at < 0x1c; at++) target[`field${at.toString(16)}`] = source[`field${at.toString(16)}`];
        for (const at of [0x1c, 0x20, 0x24, 0x28]) target[`field${at.toString(16)}`] = source[`field${at.toString(16)}`];
      } else for (const at of definition.kind === 'plan' ? [8, 12, 16, 20] : [8, 12, 16]) {
        target[`field${at.toString(16)}`] = source[`field${at.toString(16)}`];
      }
      target.field0 = bases[definition.kind]; target.field0 = table;
      if (definition.extra) target.field2c = source.field2c;
      return target;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) call('freeNativePetConstruction', raw);
      throw error;
    }
  }
  const registration = createNativeBehaviorRegistration(world, invokeDescriptor);
  const filmstripLoading = createNativeFilmstripLoading(world);
  function filmstrips(actor, state, pig) {
    const paths = pig ? ['CaseIcon_pgF', 'CaseIcon_pgM', 'AdptIcon_pgF', 'AdptIcon_pgM']
      : ['CaseIcon_NewBreedF', 'CaseIcon_NewBreedM', 'AdptIcon_NewBreedF', 'AdptIcon_NewBreedM'];
    for (let i = 0; i < 4; i++) {
      const raw = allocation(0x150);
      let strip = null;
      if (raw !== null) {
        strip = raw;
        try {
          if (world.constructNativePetz5Filmstrip === undefined) filmstripLoading.construct(strip, state.field4);
          else call('constructNativePetz5Filmstrip', strip, state.field4);
        }
        catch (error) { if (Number.isInteger(error?.nativeCode)) call('freeNativePetConstruction', raw); throw error; }
        const memory = memoryFor(strip);
        memory.writePointer(strip, 0, identity(pig ? 0x8d90 : 0x558c));
        memory.writePointer(strip, 8, identity(pig ? 0x8d6c : 0x5568));
      }
      state[`field${((pig ? 0x4bf4 : 0x4bdc) + i * 4).toString(16)}`] = strip;
      const path = `\\PtzFiles\\${pig ? 'dog\\pg' : 'cat\\bn'}\\${paths[i]}.spr`;
      if (world.loadNativePetz5Filmstrip === undefined) filmstripLoading.load(strip, path);
      else call('loadNativePetz5Filmstrip', strip, path);
    }
  }
  function finish(actor, owner, slot) {
    if (owner !== moduleOwner || (slot !== 0x464 && slot !== 0x468)) fail('captured module and initialization slot');
    const state = actor.execution, memory = memoryFor(actor), pig = name === 'Pig.dog';
    const scratch = call('getNativeBreedInitializationStackBytes', pig ? 0x44 : 0x48);
    const stack = memory.registerStackStorage(scratch);
    const register = (kind, table, code, label, flag, targetField, extraField, byte1b = false, captured = null) => {
      // Libraries and the derived extra word are captured before construction.
      const library = captured ? captured.library : state.field4;
      const extra = captured ? captured.extra : extraField === undefined ? undefined : state[`field${extraField.toString(16)}`];
      const local = record(memory, stack, pig ? (kind === 'state' ? 0 : 0x14) : (kind === 'plan' ? 0 : 0x18),
        kind === 'goal' ? 0x30 : kind === 'plan' ? 0x18 : 0x14, kind);
      construct(local, kind, code, label, flag, kind === 'plan' ? (pig ? 0x50494720 : 0x42554e) : 0x44454620);
      if (extra !== undefined) local.field2c = extra;
      local.field0 = identity(table);
      if (byte1b) local.field1b = 1;
      let result;
      try { result = registration[`register${kind[0].toUpperCase()}${kind.slice(1)}`](local, library); }
      catch (error) { if (Number.isInteger(error?.nativeCode)) destroy(local); throw error; }
      state[`field${targetField.toString(16)}`] = result;
      destroy(local);
    };
    try {
      if (!pig) {
        if (world.loadNativeBreedFrames === undefined) createNativeBreedFrameLoading(world).load(state.field3080, '\\PtzFiles\\cat\\bn\\BN.bhd');
        else call('loadNativeBreedFrames', state.field3080, '\\PtzFiles\\cat\\bn\\BN.bhd');
        state.field48f8 = 0x42554e;
        filmstrips(actor, state, false);
        register('goal', 0x5554, 0x4e94, identity(0x732c), 0x4e, 0x4bec, 0x4bd8);
        register('plan', 0x5544, -1, identity(0x732c), 0, 0x4bd8);
      } else {
        const ticks = call('nextMilliseconds') >>> 0;
        const captured = { library: state.field4, extra: state.field4bdc };
        state.field48f8 = 0x50494720;
        state.field4c04 = Math.floor(ticks / 17);
        register('goal', 0x8e08, 0x4e8e, identity(0xc190), 0x20, 0x4be8, 0x4bdc, false, captured);
        register('goal', 0x8df4, 0x4e98, identity(0xc1b8), 0x20, 0x4be4);
        register('goal', 0x8de0, 0x4e97, identity(0xc1a8), 0x20, 0x4bec, 0x4bd8);
        register('goal', 0x8dcc, 0x4e99, identity(0xc198), 1, 0x4bf0, undefined, true);
        register('plan', 0x8dbc, -1, identity(0xc190), 0, 0x4bdc);
        register('plan', 0x8dac, -1, identity(0xc1a8), 0, 0x4bd8);
        register('state', 0x8d9c, 0x6200, null, 0, 0x4be0);
        filmstrips(actor, state, true);
      }
    } finally { memory.releaseStackStorage(stack); }
  }
  return { finishNativeSpecialBreedInitialization: finish, invokeDescriptor };
}
