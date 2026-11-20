import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeSoundPlayback} from './native-sound-playback.js';
import { randomSample } from "./goal-selection.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// HandleSoundVerb [00485550,00485841): 753 bytes, through final RET 8:
// faefb34b196b7c52bce6116c4523cfac679b34b3d35faa00ba659b2a2b726347.
// SkipToEndOfLoop [00481d30,00481dcb): 155 bytes, through RET 4:
// 99aa6dcc24751045ba8196f803409307132de43d65e823906ed1eb76a4b65020.
// Read-only PeFile/capstone pins: 48557f=ff248544584800 (17-entry table);
// 4857d7=6a00; 4857d9=50 (FX pointer pushed BEFORE rand);
// 4857e0=c1f802; 4857e4=f7fb; 4857f2=e849680000 (Play);
// 485824=e817710000 (Queue); 481d6e=4f; 481d71=7453 (post-decrement);
// 481da6=8b82e01a6400 (descriptor count); 481dad=e8ceb80000 (Skip).
//
// actor.execution is the existing raw actor allocation projection:
// field8, fieldc, field10 are signed sound-FX DWORDs at +8/+c/+10;
// flag14 is the +14 byte, written as 0/1; field32ec gates sound dispatch.
// world.field668b38 projects the shared native DWORD, not a per-actor flag.
// No default fields/resources or copies of execution/stack allocations.
//
// Reached-only synchronous world contracts:
// resolveStackRand(actor, stack) -> signed DWORD, owns RAND and cursor writes;
// getStackVerbOperandCount(actor, opcode) -> signed DWORD;
// skipStackOperands(actor, stack, count) -> void. Wire the existing helpers;
// skipped RAND payloads are opaque and do NOT draw RNG.
// nextRandom() -> raw MSVCRT sample 0..32767, same stream as ResolveRand.
// playStackSound(actor, result, soundId, fx, 0) -> ignored:
//   XSound::XSoundPlay 0048c040, ECX=actor; result is the unique, uninitialized
//   five-DWORD hidden return buffer (20 bytes); fx is actor.execution identity,
//   representing actor+8, captured BEFORE rand, NOT copied selector values.
// queueStackSound(actor, soundId, fx) -> ignored:
//   0048c940 is XOR AL,AL; RET 8 in THIS executable. The observation callback
//   must not invent queued audio. 00405ce0 (opcode 43) is just RET: also no stop.
// A Play adapter, not this command body, must supply observed XSound +18 enable,
// +1c/+20 sound count/table, +24/+28 active sound records, application sound
// gates, sound-ID/resource resolution, mixer state and XSoundFX data. No audio
// backend, resource IDs, native return-buffer contents, or playback success is
// fabricated here. Play's native result is ignored; global clears after return.
//
// Skip consumes at least one word even when field98 >= field90 on entry.
// Only 11/12 stop at depth zero; 55..59 nest. END 63 is NOT a stop marker.
// Invalid backing memory fails at the reached read, retaining prior mutations.
// A 4096-iteration budget bounds corrupt/cyclic callback streams explicitly.
// Minimal JSON projections (callbacks are supplied separately):
// actor: {"execution":{"field8":0,"fieldc":0,"field10":0,"flag14":0,"field32ec":0}}
// stack: {"words":[7],"field90":1,"field98":0}; world: {"field668b38":0}.
// Skip-only stopping fixture: {"words":[1073741841],"field90":1,"field98":0};
// needs no actor fields or callbacks. Other verbs need reached stackCommands.
export function createNativeStackEffects(actor, world) {
  const fail = message => { throw new Error(`Native stack effects ${message}.`); };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      fail(`requires signed32 ${name}`);
    }
    return value;
  };
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)){
      if(name==="playStackSound")return createNativeSoundPlayback(actor,world).play(...args.slice(1));
      if(name==="queueStackSound")return false; //48c940 XOR AL,AL; RET8.
    }
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const operand = stack => {
    const cursor = integer(stack?.field98, "stack.field98");
    const words = stack.words;
    if (!Array.isArray(words)) fail("requires stack.words");
    if (cursor < 0 || cursor >= words.length) fail("reached stack.words bounds");
    const word = integer(words[cursor], "stack word");
    if (word === 0x4000002f) {
      return integer(call("resolveStackRand", actor, stack), "resolved word");
    }
    stack.field98 = (cursor + 1) | 0;
    return word;
  };
  const execution = () => {
    const state = actor?.execution;
    if (!state || typeof state !== "object" || Array.isArray(state)) fail("requires actor.execution");
    return state;
  };

  function handleSoundVerb(opcode, stack) {
    if (opcode === 0x40000043 || opcode === 0x40000053) return true;
    if (!Number.isInteger(opcode) || opcode < 0x40000043 || opcode > 0x40000053) return false;
    const state = execution();
    switch (opcode) {
      case 0x40000044:
        state.flag14 = operand(stack) !== 0 ? 1 : 0;
        return true;
      case 0x40000045:
        state.fieldc = operand(stack);
        if (!world || typeof world !== "object") fail("requires world.field668b38 storage");
        world.field668b38 = 1;
        return true;
      case 0x40000050:
      case 0x40000051:
        state.field10 = operand(stack);
        return true;
      case 0x40000052:
        state.field8 = operand(stack);
        return true;
    }
    const play = opcode <= 0x4000004a;
    const count = opcode - (play ? 0x40000046 : 0x4000004b) + 1;
    const candidates = [];
    for (let i = 0; i < count; i++) {
      const sound = operand(stack);
      if (sound >= 0) candidates.push(sound);
    }
    if (candidates.length === 0) return true;
    const snapshot = state.field32ec;
    if (snapshot !== null && (typeof snapshot === "object" || integer(snapshot, "field32ec") !== 0)) return true;
    const fx = state;
    const sample = randomSample(() => call("nextRandom"));
    const sound = candidates[(sample >> 2) % candidates.length];
    if (play) {
      call("playStackSound", actor, new Array(5), sound, fx, 0);
      world.field668b38 = 0;
    } else {
      call("queueStackSound", actor, sound, fx);
    }
    return true;
  }

  function skipToEndOfLoop(stack) {
    let depth = 0;
    for (let steps = 0; steps < 4096; steps++) {
      const opcode = operand(stack);
      if (opcode === 0x40000011 || opcode === 0x40000012) {
        const previous = depth;
        depth = (depth - 1) | 0;
        if (previous === 0) return;
      }
      if (opcode >= 0x40000055 && opcode <= 0x40000059) depth = (depth + 1) | 0;
      if (opcode >= 0x40000000) {
        const count = integer(call("getStackVerbOperandCount", actor, opcode), "operand count");
        call("skipStackOperands", actor, stack, count);
      }
      const end = integer(stack.field90, "stack.field90");
      if (end <= integer(stack.field98, "stack.field98")) return;
    }
    fail("exceeded bounded progress (4096)");
  }
  return { handleSoundVerb, skipToEndOfLoop };
}
