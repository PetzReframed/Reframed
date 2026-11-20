import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetAdultSound} from './native-pet-adult-sound.js';
import { randomSample } from "./goal-selection.js";

// ScriptSprite::HandleCallbacks [481bd0,481c19), PetSprite [57e250,57e29d).
// SHA256: 8b2ef84c0dd8a92d3d0fc3fc54b4763038aeac7a0c2e720e82ccfa4da6379575;
// ce4f47fdfdf520f8a99528a6e911e350c20d372405cc91d8f365763b1321cf49.
// The pet override returns AL from virtual +2b8/+8e4, not a normalized boolean.
// Base type 1 draws parity; pet type 1 calls the adult-sound predicate instead.
// World: nextRandom() for the base; percentChance(actor, parameter),
// canSoundAdult(actor), getScriptCallbackGlobals(actor)->{field30} for the pet.
export function createNativeScriptCallbacks(actor, world) {
  const fail = message => { throw new Error(`Native script callbacks ${message}.`); };
  const integer = (value, name, high = 2147483647) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > high) fail(`requires signed ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)&&name==="canSoundAdult")return createNativePetAdultSound(world).test(actor);
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const raw = () => {
    if (typeof world?.nextRandom !== "function") fail("requires nextRandom");
    return randomSample(() => world.nextRandom());
  };
  function handleBaseCallbacks(type, parameter) {
    integer(type, "callback type");
    if (type === 0) {
      const sample = raw();
      return Number((sample >> 2) % 100 < integer(parameter, "callback parameter"));
    }
    if (type === 1) return (raw() >> 2) & 1;
    return 0;
  }
  function handlePetCallbacks(type, parameter) {
    integer(type, "callback type");
    if (type === 0) return integer(call("percentChance", integer(parameter, "callback parameter")), "callback return", 4294967295) & 255;
    if (type === 1) return integer(call("canSoundAdult"), "callback return", 4294967295) & 255;
    if (type === 2) {
      const area = call("getScriptCallbackGlobals")?.field30;
      //57e269..57e270 tests the Area pointer, including shared-heap projections.
      if (area === null) return 1;
      if (typeof area === "object") return 0;
      return Number(integer(area, "globals.field30") === 0);
    }
    return 0;
  }
  return { handleBaseCallbacks, handlePetCallbacks };
}
