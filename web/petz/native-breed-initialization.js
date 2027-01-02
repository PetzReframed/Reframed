import { createNativeBreedStartupValues } from './native-breed-startup-values.js';
import { NATIVE_BREED_INITIALIZATION_EVIDENCE } from './native-breed-initialization-evidence.js';
import { createNativePetBootstrap } from './native-pet-bootstrap.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeSpecialBreedInitialization } from './native-special-breed-initialization.js';
import { createNativeBreedFrameLoading } from './native-breed-frame-loading.js';

// Concrete DLL virtual468 and InitBreedSprite virtual464 argument selection.
// All32 prefixes and static string bytes are independently verified. There is
// NO RNG draw or resource enumeration here: Poodle468 selects PD.LNZ explicitly.
// The thirteen inherited464 entries are the actual4cfdc0 RET16, not a fallback.
// Bunny/Pig464 ignore caller LNZ/mix and retain their fixed normal arguments.
//
// After InitPetSprite, normal468 loads banner data through embedded364c virtual8
// (BannerAble::GetBannerDataFromFile4b3af0). Its loader remains
// loadNativeBreedBanner(actor, receiver,
// capturedTable, path, outputPointer). Bunny/Pig's subsequent tails retain the
// captured module while their filmstrip/resource operations require real hosts.
// Neither missing service is replaced with successful no-op behavior.
const fail = name => { throw new Error(`Native breed initialization requires ${name}.`); };
const byte = value => {
  if (typeof value === 'boolean') return Number(value);
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail('boolean argument DWORD');
  return value & 255;
};

export async function createNativeBreedInitialization(moduleOwner, moduleBytes, world) {
  const verified = await createNativeBreedStartupValues(moduleOwner, moduleBytes, world);
  const evidence = NATIVE_BREED_INITIALIZATION_EVIDENCE.find(row => row.name === verified.evidence.name);
  if (!evidence) fail('verified module initialization evidence');
  const specialInitialization = evidence.name === 'Bunny.cat' || evidence.name === 'Pig.dog'
    ? await createNativeSpecialBreedInitialization(moduleOwner, moduleBytes, world) : null;
  const horseModule = /^horsez\/|\.horse$/i.test(moduleOwner?.container ?? '');
  const receiver = actor => {
    if (actor?.execution?.field0 !== verified.vtable) fail('canonical module-owned actor root');
    return actor.execution;
  };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  function normalArguments(loadInfo, load) {
    if (horseModule) return [loadInfo, evidence.species, evidence.lnz, '\\PtzFiles\\cat\\horse.scp', null, byte(load), evidence.ratio];
    return [loadInfo, evidence.species, evidence.lnz, evidence.primaryScript, evidence.breedScript, byte(load), evidence.ratio];
  }
  function breedArguments(loadInfo, lnz, load, mix) {
    if (evidence.alternateKind === 'noop') return null;
    if (evidence.alternateKind === 'fixed') return normalArguments(loadInfo, load);
    if (horseModule) return [loadInfo, evidence.species, lnz, '\\PtzFiles\\cat\\horse.scp', null, byte(load), byte(mix) ? 100 : 0];
    return [loadInfo, evidence.species, lnz, evidence.alternatePrimaryScript, evidence.alternateBreedScript, byte(load), byte(mix) ? 100 : 0];
  }
  function bootstrap(actor, args) {
    if (world.initializeNativePetSprite !== undefined) call('initializeNativePetSprite', actor, ...args);
    else createNativePetBootstrap(actor, world).initPetSprite(...args);
  }
  function sheepdog(state, actor) {
    if (evidence.name !== 'Sheepdog.dog') return;
    const memory = nativeRuntimeMemoryFor(actor);
    if (!memory) fail('shared heap Sheepdog byte backing');
    memory.bytes(actor, 0x4bd8, 1)[0] = 0;
  }
  function events(actor, state) {
    let path = evidence.events[0];
    if (evidence.events.length === 2) {
      const genome = state.field4b64.field5bbb4, memory = nativeRuntimeMemoryFor(genome);
      if (!memory) fail('live genome flag30 byte backing');
      if (memory.bytes(genome, 0x30, 1)[0] === 0) path = evidence.events[1];
    }
    const member = state.field364c, table = member.field0;
    const memory = nativeRuntimeMemoryFor(actor);
    if (!memory) fail('shared heap embedded output pointer');
    const output = memory.bytes(actor, 0x3650, 12);
    call('loadNativeBreedBanner', actor, member, table, path, output);
  }
  function special(actor, slot) {
    if (horseModule) {
      const state = actor.execution;
      if (world.loadNativeBreedFrames === undefined) createNativeBreedFrameLoading(world).load(state.field3080, '\\PtzFiles\\cat\\horse\\HORSE.bhd');
      else call('loadNativeBreedFrames', state.field3080, '\\PtzFiles\\cat\\horse\\HORSE.bhd');
      return;
    }
    if (evidence.name === 'Bunny.cat' || evidence.name === 'Pig.dog') {
      if (world.finishNativeSpecialBreedInitialization !== undefined) call('finishNativeSpecialBreedInitialization', actor, moduleOwner, slot);
      else specialInitialization.finishNativeSpecialBreedInitialization(actor, moduleOwner, slot);
    }
  }
  function initNormal(actor, loadInfo, load) {
    const state = receiver(actor);
    bootstrap(actor, normalArguments(loadInfo, load));
    sheepdog(state, actor); events(actor, state); special(actor, 0x468);
  }
  function initBreed(actor, loadInfo, lnz, load, mix) {
    const state = receiver(actor), args = breedArguments(loadInfo, lnz, load, mix);
    if (args === null) return;
    bootstrap(actor, args); sheepdog(state, actor);
    if (evidence.alternateKind === 'fixed') { events(actor, state); special(actor, 0x464); }
  }
  return Object.freeze({ evidence, vtable: verified.vtable, normalArguments, breedArguments, initNormal, initBreed,
    invokeSpecialDescriptor: specialInitialization?.invokeDescriptor });
}
