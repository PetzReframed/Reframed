import {createNativePetNotices,createNativePetNoticeFrame} from '../../web/petz/native-pet-notices.js';
import {createNativePetSocialObjects} from '../../web/petz/native-pet-social-objects.js';
import {createNativeAlpoPhysics} from '../../web/petz/native-alpo-physics.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {createNativePetCarryBaby} from '../../web/petz/native-pet-carry-baby.js';
import { createNativePetting } from "../../web/petz/native-petting.js";
import { createNativePettingCleanup } from "../../web/petz/native-petting-cleanup.js";
import { createNativePetState } from "../../web/petz/native-pet-state.js";
import { createNativeReferenceLink } from "../../web/petz/native-reference-link.js";
import { createNativePetLifecycle } from "../../web/petz/native-pet-lifecycle.js";
import { createNativePetEmotions } from "../../web/petz/native-pet-emotions.js";
import { nativePetzInfoTraits } from '../../web/petz/native-petz-info-storage.js';
import { nativeRuntimeMemoryFor } from '../../web/shared/native-runtime-memory.js';
import { createNativePetUpdateEnvironment } from '../../web/petz/native-pet-update-environment.js';
import { createNativePetUserTugging } from '../../web/petz/native-pet-user-tugging.js';
import { createNativePetSocialAwareness } from '../../web/petz/native-pet-social-awareness.js';
import { createNativeShiftSpriteUpdate } from '../../web/petz/native-shift-sprite-update.js';
import { createNativePetCaseZSort } from '../../web/petz/native-pet-case-z-sort.js';
import { createNativePetBiorhythmUpdate } from '../../web/petz/native-pet-biorhythm-update.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativePetHandleCatnipped} from '../../web/petz/native-pet-handle-catnipped.js';

export function getNativePetUpdateSceneName(world) {
  const scene = world.global66a820, memory = nativeRuntimeMemoryFor(scene);
  const bytes = memory ? memory.bytes(scene, 0x32a, 256) : scene?.field32a;
  if (!(bytes instanceof Uint8Array)) throw new Error('Native pet update requires current Area name bytes.');
  let text = '';
  for (const byte of bytes) { if (!byte) return text; text += String.fromCharCode(byte); }
  throw new Error('Native pet update requires terminated current Area name.');
}
export function getNativePetUpdateBrainValue(actor, brain, offset, world) {
  if (!Number.isInteger(offset) || offset < 0 || offset % 0x2c !== 0)
    throw new Error('Native pet update requires Biorhythm byte offset.');
  const receiver = nativePetzInfoTraits(brain.field0)?.[offset / 0x2c], table = receiver?.field0;
  if (table?.address === 0x5a95bc) return receiver.field4; //45b580
  if (typeof world.invokePetStartupBiorhythm !== 'function')
    throw new Error('Native pet update requires invokePetStartupBiorhythm for unknown getter.');
  const result = world.invokePetStartupBiorhythm(actor, receiver, table, 0xc);
  if (result?.then) throw new Error('Native pet update requires synchronous Biorhythm getter.');
  return result;
}
import { castNativePetUpdateAttachment } from '../../web/petz/native-pet-startup-world-references.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks} from '../../web/petz/native-edible-toy-clicks.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';

// PetSprite::RunUpdate [4d2d90,4d3294). Native receiver is pet+3430;
// this API accepts the owning actor and keeps all offsets relative to that actor.
// runAlpoUpdate is the direct base call 4a7670; its default uses the supplied
// native updateScenePhase for child traversal, then grabbed/physical ownership.
// updatePetLifecycle is 4d1270. Neither is skipped for a petting actor.
//
// Reached synchronous readers/effects are actor-first, receiver=world:
// getPetUpdateSceneName -> SSv+32a ANSI string; getPetUpdateBrainValue(brain,offset)
// invokes the embedded +c getter; getPetUpdateNamePointer(textInfo) is 4b9f70.
// isPetUpdateNoticeQueued -> global6587d0; queuePetUpdateNotice(record) ->406280
// on global6587e0; postPetUpdateMessage(hwnd,msg,wparam,lparam) -> PostMessageA.
// getMyAdoptedPetIndex(1) is +8fc. getScriptCallbackGlobals returns live shell.
// queuePetUpdateCarryGoal(dependentID) owns [4d3060,4d315b): roster lookup,
// by-value references, GoalToken(10,99,...,1,-1,-1), AddGoal and destruction.
// It is a real subsystem boundary, not an invented successful goal insertion.
//
// field4930 and linked actor.execution.field3b7c are live reference records;
// field3d00 is represented only by actor.stateMachine, not a duplicate snapshot.
// updatePetEmotions(field3d54), updatePetGlobalState(field3d48) and updatePetSliders
// retain their distinct native receivers. No actor initialization is inferred.
export function createNativePetUpdate(actor, world, updateScenePhase) {
  const fail = name => { throw new Error(`Native pet update requires ${name}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`signed ${name}`);
    return value;
  };
  const word = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 4294967295) fail(`DWORD ${name}`);
    return value;
  };
  const byte = (value, name) => {
    if (typeof value === "boolean") return Number(value);
    if (!Number.isInteger(value) || value < 0 || value > 255) fail(`byte ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if(world[name]===undefined&&['isPetUpdateNoticeQueued','queuePetUpdateNotice','postPetUpdateMessage'].includes(name))return createNativePetNotices(world).hostServices[name](actor,...args);
    if (typeof world?.[name] !== "function") {
      // Held-sprite +18c is AlpoSprite::GetAdjValue (4206c0) for pets, toys, props and the
      // brush alike; social objects reads the live adjective DWORD and keeps unknown classes explicit.
      if(name==='getPetUpdateTargetAdjective'&&args[0]?.execution)return createNativePetSocialObjects(world).actorVirtual(args[0],args[0].execution.field0,0x18c,args[1]);
      // A carried Milk Bottle, Bone, Stick, Tug Toy or Auto-Rolling Ball is ToySprite3D: its +2f0 is AlignToPet 4ecc30 (call 4d326e).
      if(name==='updatePetCarriedSprite'&&['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(args[0]?.execution?.field0)))return createNativeEdibleToyClicks(world,createNativeToyUpdateVirtuals(world)).alignToPet(args[0],actor,...args.slice(1));
      fail(name);
    }
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const boolean = (value, name) => typeof value === "boolean" ? value : (word(value, name) & 255) !== 0;
  const state = () => record(actor?.execution, "actor.execution");
  const data = () => record(state().field4b64, "pet data");
  const shell = () => record(call("getScriptCallbackGlobals"), "shell");
  const links = createNativeReferenceLink(world);
  const petting = createNativePetting(actor, world);
  const goals = createNativePettingCleanup(actor, world);
  const sceneIs = expected => {
    const value = world.getPetUpdateSceneName === undefined ? getNativePetUpdateSceneName(world) : call("getPetUpdateSceneName");
    if (typeof value !== "string") fail("ANSI scene name");
    const name = value.split("\0", 1)[0];
    if ([...name].some(character => character.charCodeAt(0) > 255)) fail("ANSI scene name");
    return name.replace(/[A-Z]/g, character => character.toLowerCase()) === expected;
  };
  const brainValue = offset => {
    const brain = record(data().field9b0, 'pet brain');
    return signed(world.getPetUpdateBrainValue === undefined ? getNativePetUpdateBrainValue(actor, brain, offset, world)
      : call('getPetUpdateBrainValue', brain, offset), 'brain value');
  };
  const virtual = (name, implementation, ...args) => world?.[name] === undefined
    ? implementation(...args) : call(name, ...args);
  function* virtualTask(name,implementation,...args){
    const taskName=`${name}Task`,result=world[taskName]!==undefined?call(taskName,...args):virtual(name,implementation,...args);
    return yield* resolveNativeTaskResultTask(result);
  }

  function* runAlpoUpdateTask() {
    if (typeof updateScenePhase !== "function") fail("native child updateScenePhase");
    const result = updateScenePhase(record(state().field3430, "update interface"), 8);
    if (result && typeof result.then === "function") fail("synchronous child updateScenePhase");
    yield* resolveNativeTaskResultTask(result);
    const cursor = call("getCursorSprite");
    if (cursor !== null) record(cursor, "cursor singleton");
    const holder = state().field3c38;
    if (holder !== null) record(holder, "holder");
    if (holder === cursor) virtual("runUpdateGrabbed", () => createNativeAlpoGrabbed(world).invoke(actor,state().field0,0x1a0));
    if (state().field3c38 === null && byte(state().flag3669, "physical flag") !== 0) {
      const attachment = state().field3b64;
      if (attachment !== null) {
        const cast = virtual("castPetUpdateAttachment", host => castNativePetUpdateAttachment(actor, host, world), record(attachment, "attachment"));
        if (cast !== null) {
          record(cast, "attachment cast");
          if (world?.emptyPetSoundQueue !== undefined) call("emptyPetSoundQueue");
          else createNativeAlpoPhysics(world).invoke(actor,state().field0,0x2bc);
        }
      }
    }
  }

  function* runUpdateBodyTask(frame) {
    yield* virtualTask("runAlpoUpdate", runAlpoUpdateTask);
    virtual("updatePetLifecycle", () => createNativePetLifecycle(actor, world).updatePetLifecycle());
    if (sceneIs("nursery")) state().field4bd4 = (signed(state().field4bd4, "nursery ticks") + 1) | 0;
    else state().field4bd4 = 0;
    if (sceneIs("nursery") && signed(state().field4bd4, "nursery ticks") > 20) shell().flag19 = 1;

    if (byte(data().flag5bc80, "pet data.flag5bc80") === 0 &&
        brainValue(0x134) <= 10 && !sceneIs("adoption center") && brainValue(0x160) >= 50 &&
        (word(virtual('getPetUpdateNamePointer', text => createNativePetUpdateEnvironment(world).getPetUpdateNamePointer(actor, text),
          record(data().field5bbb8, 'pet name')), 'name pointer') >>> 0) !== 0x5b6428) {
      data().flag5bc80 = 1;
      const queued = boolean(call("isPetUpdateNoticeQueued"), "notice queue flag");
      const index = signed(call("getMyAdoptedPetIndex", 1), "adopted pet index");
      if (queued) {const notice=frame?frame.views.record(8,20):{};notice.field0=12;notice.field8=index;call("queuePetUpdateNotice",notice);}
      else call("postPetUpdateMessage", shell().field540, 0x865, 0x84a50000, index);
    }

    state().field3e1c = (signed(state().field3e1c, "update count") + 1) | 0;
    state().flag4912 = 0;
    state().flag4913 = 0;
    state().field3ed0 = (signed(state().field3ed0, "catnip countdown") - 1) | 0;
    if (state().field3ed0 < 0) state().field3ed0 = 0;
    if (byte(state().flag3ed4, "catnip pending") !== 0) {
      state().flag3ed4 = 0;
      yield* virtualTask("handleCatnipped", quiet => createNativePetHandleCatnipped(world).handleTask(actor, quiet), 0);
    }
    if (byte(state().flag4916, "input latch") !== 0 && byte(shell().flag2da, "shell.flag2da") === 0) {
      state().flag4916 = 0;
    }
    const reference = record(state().field4930, "pet linked reference");
    const linked = reference.fieldc;
    if (linked !== null) {
      const other = record(record(linked, "linked actor").execution, "linked actor.execution");
      links.assign(record(other.field3b7c, "linked actor reference"), null);
      other.field3b8c = -1;
      links.assign(record(state().field4930, "pet linked reference"), null);
    }
    yield* virtualTask("handleEvents", () => createNativePetUpdateEnvironment(world).handleEventsTask(actor));
    // Port addition (voice option only): Petz 4 handled events 0x34/0x35 here.
    const voice = world.nativeVoiceRecognition;
    if (voice) voice.deliver(actor);
    if (signed(state().field4928, "dependent countdown") > 0) {
      state().field4928 = (state().field4928 - 1) | 0;
      if (state().field4928 === 0 && boolean(virtual("carryBaby", () => createNativePetCarryBaby(world).carry(actor)), "carry baby")) {
        const id = signed(state().field4900, "dependent id");
        call("queuePetUpdateCarryGoal", (id << 16) >> 16);
      }
      return;
    }
    // Petz 4 RunUpdate 4ce636 called HandleVoiceRecognition (+610) here.
    if (voice) yield* voice.handleTask(actor);
    virtual("handleMiscEnvironment", () => createNativePetUpdateEnvironment(world).handleMiscEnvironment(actor));
    virtual("handleMiscLayering", () => createNativePetUpdateEnvironment(world).handleMiscLayering(actor));
    virtual('handleSocialAwareness', () => createNativePetSocialAwareness(world).handleSocialAwareness(actor));
    yield* virtualTask('handleUserTugging', () => createNativePetUserTugging(world).handleUserTuggingTask(actor));
    yield* virtualTask("handlePetting", petting.handlePettingTask);
    yield* virtualTask('handleBiorhythms', () => createNativePetBiorhythmUpdate(world).handleBiorhythmsTask(actor));
    yield* virtualTask("handleEvents", () => createNativePetUpdateEnvironment(world).handleEventsTask(actor));
    yield* virtualTask("updatePetEmotions", manager => createNativePetEmotions(actor, world).updateEmotionsTask(manager),
      record(state().field3d54, "emotion manager"));
    yield* virtualTask("updatePetGoals", goals.updateGoalsTask, record(state().field3d50, "goal manager"));
    yield* virtualTask("updatePetGlobalState", machine => createNativePetState(actor, world).updateGlobalStateTask(machine),
      record(state().field3d48, "global state machine"));
    yield* virtualTask("updatePetState", () => createNativePetState(actor, world).updateStateTask());
    virtual('handleCaseZSort', () => createNativePetCaseZSort(world).handleCaseZSort(actor));
    const sliders = state().field3d4c;
    if (sliders !== null) call("updatePetSliders", record(sliders, "slider window"));
    virtual('updateShiftSprite', () => createNativeShiftSpriteUpdate(world).updateShiftSprite(actor));
    const target = state().field330c;
    if (target !== null) {
      record(target, "carried sprite");
      if (signed(call("getPetUpdateTargetAdjective", target, 0), "target type") === 6 &&
          signed(call("getPetUpdateTargetAdjective", target, 5), "target subtype") === 100) {
        const current = signed(record(actor?.stateMachine, "state machine").field4, "current state");
        const enabled = current !== 0x18 && current !== 0x1b;
        const ball = signed(state().field3310, "attachment ball");
        const mapped = petting.getModelBall(3);
        call("updatePetCarriedSprite", target, enabled, ball === mapped, byte(state().flag496c, "flag496c"));
      }
    }
    state().flag490c = 0;
  }
  function* runUpdateTask(){const frame=createNativePetNoticeFrame(actor,world,'getNativePetUpdateStackBytes',348);try{yield* runUpdateBodyTask(frame);}catch(error){if(Number.isInteger(error?.nativeCode))frame?.release();throw error;}frame?.release();}
  const runUpdate=(...args)=>runNativeSynchronousTask(runUpdateTask(...args)),runAlpoUpdate=(...args)=>runNativeSynchronousTask(runAlpoUpdateTask(...args));
  return { runUpdate, runAlpoUpdate, runUpdateTask, runAlpoUpdateTask };
}
