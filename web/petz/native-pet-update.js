import {createNativePetNotices,createNativePetNoticeFrame} from './native-pet-notices.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeAlpoPhysics} from './native-alpo-physics.js';
import {createNativeAlpoGrabbed} from './native-alpo-grabbed.js';
import {createNativePetCarryBaby} from './native-pet-carry-baby.js';
import { createNativePetting } from "./native-petting.js";
import { createNativePettingCleanup } from "./native-petting-cleanup.js";
import { createNativePetState } from "./native-pet-state.js";
import { createNativeReferenceLink, constructNativeSpriteReference } from "./native-reference-link.js";
import { createNativePetLifecycle } from "./native-pet-lifecycle.js";
import { createNativePetLifecycleServices } from './native-pet-lifecycle-services.js';
import { createNativePetEmotions } from "./native-pet-emotions.js";
import { nativePetzInfoTraits } from './native-petz-info-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativePetUpdateEnvironment } from './native-pet-update-environment.js';
import { createNativePetUserTugging } from './native-pet-user-tugging.js';
import { createNativePetSocialAwareness } from './native-pet-social-awareness.js';
import { createNativeShiftSpriteUpdate } from './native-shift-sprite-update.js';
import { createNativePetCaseZSort } from './native-pet-case-z-sort.js';
import { createNativePetBiorhythmUpdate } from './native-pet-biorhythm-update.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation,runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetHandleCatnipped} from './native-pet-handle-catnipped.js';
import {createNativePetDiscipline} from './native-pet-discipline.js';

// The native defaults receive the actor on each call and read live world
// services. A world can reuse them across ticks, including nested updates.
const environments = new WeakMap();
function environmentFor(world) {
  let environment = environments.get(world);
  if (environment === undefined) {
    environment = createNativePetUpdateEnvironment(world);
    environments.set(world, environment);
  }
  return environment;
}

const tuggingByWorld=new WeakMap();
function tuggingFor(world){
 let service=tuggingByWorld.get(world);
 if(service===undefined){
  service=createNativePetUserTugging(world);
  tuggingByWorld.set(world,service);
 }
 return service;
}

const petUpdateServicesByWorld=new WeakMap();
function petServicesFor(world){
 if(!world||(typeof world!=='object'&&typeof world!=='function'))return{links:createNativeReferenceLink(world),socialAwareness:null,biorhythm:null,caseZSort:null,shiftSprite:null,alpoGrabbed:null,alpoPhysics:null,notices:null,lifecycleServices:null,socialObjects:null,carryBaby:null,catnipped:null,discipline:null};
 let s=petUpdateServicesByWorld.get(world);
 if(!s){
  s={
   links:createNativeReferenceLink(world),
   socialAwareness:null,
   biorhythm:null,
   caseZSort:null,
   shiftSprite:null,
   alpoGrabbed:null,
   alpoPhysics:null,
   notices:null,
   lifecycleServices:null,
   socialObjects:null,
   carryBaby:null,
   catnipped:null,
   discipline:null,
  };
  petUpdateServicesByWorld.set(world,s);
 }
 return s;
}

// Petting and goal handlers keep only the actor and world. Each invocation reads the
// current execution record, hooks and goals and owns its generator's local state.
const interactionsByWorld = new WeakMap();
function interactionsFor(actor, world) {
  let actors = interactionsByWorld.get(world);
  if (!actors) interactionsByWorld.set(world, actors = new WeakMap());
  let handlers = actors.get(actor);
  if (!handlers) {
    const goals = createNativePettingCleanup(actor, world);
    handlers = { goals, petting: createNativePetting(actor, world, goals) };
    actors.set(actor, handlers);
  }
  return handlers;
}

const actorServicesByWorld = new WeakMap();
function actorServicesFor(actor, world) {
  let actors = actorServicesByWorld.get(world);
  if (!actors) actorServicesByWorld.set(world, actors = new WeakMap());
  let services = actors.get(actor);
  if (!services) {
    services = { lifecycle: null, emotions: null, state: null };
    actors.set(actor, services);
  }
  return services;
}

function petFail(name) { throw new Error(`Native pet update requires ${name}.`); }
function petRecord(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value)) petFail(name);
  return value;
}
function petByte(value, name) {
  if (typeof value === "boolean") return Number(value);
  if (!Number.isInteger(value) || value < 0 || value > 255) petFail(`byte ${name}`);
  return value;
}
function petCallWorld(world, actor, name, ...args) {
  if (typeof world?.[name] !== "function") petFail(name);
  const result = world[name](actor, ...args);
  if (result && typeof result.then === "function") petFail(`synchronous ${name}`);
  return result;
}

// World-cached synchronous Alpo base update 4a7670 without per-actor closures.
export function runNativeAlpoUpdate(actor, world, updateScenePhase) {
  if (typeof updateScenePhase !== "function") petFail("native child updateScenePhase");
  const result = updateScenePhase(petRecord(petRecord(actor?.execution, "actor.execution").field3430, "update interface"), 8);
  if (result && typeof result.then === "function") petFail("synchronous child updateScenePhase");
  if (result !== undefined && (isNativeTaskContinuation(result) || (typeof result?.next === "function" && typeof result?.throw === "function"))) {
    const settled = isNativeTaskContinuation(result) ? result : runNativeTask(result);
    if (isNativeTaskContinuation(settled)) {
      const error = Error("Native synchronous task reached an asynchronous platform intent.");
      error.continuation = settled;
      throw error;
    }
  }
  const cursor = petCallWorld(world, actor, "getCursorSprite");
  if (cursor !== null) petRecord(cursor, "cursor singleton");
  const holder = petRecord(actor?.execution, "actor.execution").field3c38;
  if (holder !== null) petRecord(holder, "holder");
  const svc = petServicesFor(world);
  if (holder === cursor) {
    if (world?.runUpdateGrabbed === undefined) (svc.alpoGrabbed ??= createNativeAlpoGrabbed(world)).invoke(actor, petRecord(actor?.execution, "actor.execution").field0, 0x1a0);
    else petCallWorld(world, actor, "runUpdateGrabbed");
  }
  const s = petRecord(actor?.execution, "actor.execution");
  if (s.field3c38 === null && petByte(s.flag3669, "physical flag") !== 0) {
    const attachment = s.field3b64;
    if (attachment !== null) {
      petRecord(attachment, "attachment");
      const cast = world?.castPetUpdateAttachment === undefined
        ? castNativePetUpdateAttachment(actor, attachment, world)
        : petCallWorld(world, actor, "castPetUpdateAttachment", attachment);
      if (cast !== null) {
        petRecord(cast, "attachment cast");
        if (world?.emptyPetSoundQueue !== undefined) petCallWorld(world, actor, "emptyPetSoundQueue");
        else (svc.alpoPhysics ??= createNativeAlpoPhysics(world)).invoke(actor, petRecord(actor?.execution, "actor.execution").field0, 0x2bc);
      }
    }
  }
}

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
import { castNativePetUpdateAttachment } from './native-pet-startup-world-references.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeSpriteDirt} from './native-sprite-dirt.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';

// queuePetUpdateCarryGoal's default, RunUpdate 4d3060..4d315b: GetDependentID 4d32a0
// (+4900), the roster lookup 4d32b0 (66a860 rows of 66a85c by word +3694, null when
// absent), the reference 4d3f80 to it built first, then Empty (4eace0, 66acf8);
// GoalToken 51a460(10, 99, Empty, dependent, 1, -1, -1) at RunUpdate frame +1c
// (RET 34 consumes both references), GoalManager +10 (AddGoal 51b7c0) and the
// token's inline destruction. The two references are the outgoing argument area.
function* queueNativePetUpdateCarryGoalTask(actor,world,frame){
 const fail=name=>{throw new Error(`Native pet update carry goal requires ${name}.`);};
 const {heap,views}=frame,word=(owner,offset)=>{const b=heap.bytes(owner,offset,2);return b[0]|b[1]<<8;},id=word(actor,0x4900),count=world.global66a860;
 let dependent=null;
 if(!Number.isInteger(count))fail('roster count 66a860');
 if(count>0){const backing=world.global66a85c;if(backing===undefined)fail('roster 66a85c');for(let i=0;i<count;i++){const candidate=heap.readPointer(backing,i*4);if(word(candidate,0x3694)===id){dependent=candidate;break;}}}
 const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),raw=heap.registerStackStorage(new Uint8Array(0x20)),outgoing=createNativeHeapRecordViews(heap,raw);
 for(let n=0;n<0x20;n+=4)outgoing.pointers.add(n);
 const token=notifications.projectGoal(views,0x1c),second=constructNativeSpriteReference(outgoing.record(0x10,16));
 let first=null,owned=[second],goal=null;
 try{
  links.assign(second,dependent);
  const empty=('global66acf8' in world)?world.global66acf8:(typeof world.getNativeNullSprite==='function'?world.getNativeNullSprite():fail('getNativeNullSprite'));
  first=constructNativeSpriteReference(outgoing.record(0,16));owned=[first,second];links.assign(first,empty);
  owned=[]; //the constructor owns (and on unwind destroys) both arguments
  createNativeGoalTokens(actor,world).constructParameterizedGoal(token,10,99,first,second,1,-1,-1);goal=token;
  const manager=actor.execution.field3d50,table=manager.field0;
  if(table?.address===0x5bf1ec)yield* createNativeGoalInsertion(actor,world).addGoalTask(manager,token);
  else if(typeof world.invokeNativePetUpdateCarryGoalManagerVirtual==='function')yield* resolveNativeTaskResultTask(world.invokeNativePetUpdateCarryGoalManagerVirtual(actor,manager,table,0x10,token));
  else fail('invokeNativePetUpdateCarryGoalManagerVirtual');
  notifications.destroyGoal(token);goal=null;
  heap.releaseStackStorage(raw);
 }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);for(const ref of owned)links.destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
}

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
// queuePetUpdateCarryGoal(dependentID), when supplied, replaces the default
// [4d3060,4d315b) above (queueNativePetUpdateCarryGoalTask, shared actors only).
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
  const svc = petServicesFor(world);
  const call = (name, ...args) => {
    if(world[name]===undefined&&['isPetUpdateNoticeQueued','queuePetUpdateNotice','postPetUpdateMessage'].includes(name))return (svc.notices??=createNativePetNotices(world)).hostServices[name](actor,...args);
    if (typeof world?.[name] !== "function") {
      // 4d2ec0/4d2ee9 call the pet's own v+8fc (GetMyAdoptedPetIndex 57e3b0) with 1, as lifecycle does.
      if(name==='getMyAdoptedPetIndex'&&world[name]===undefined&&nativeRuntimeMemoryFor(actor))return (svc.lifecycleServices??=createNativePetLifecycleServices(world)).hostServices.getMyAdoptedPetIndex(actor,...args);
      // Held-sprite +18c is AlpoSprite::GetAdjValue (4206c0) for pets, toys, props and the
      // brush alike; social objects reads the live adjective DWORD and keeps unknown classes explicit.
      if(name==='getPetUpdateTargetAdjective'&&args[0]?.execution)return (svc.socialObjects??=createNativePetSocialObjects(world)).actorVirtual(args[0],args[0].execution.field0,0x18c,args[1]);
      // A carried Milk Bottle, Bone, Stick, Tug Toy or Auto-Rolling Ball is ToySprite3D: its +2f0 is AlignToPet 4ecc30 (call 4d326e).
      // Sprite_Dirt (5aeec0) is adjective 0 = 6 (Init 499fe4) and 5 = 100 (Init3D 4ec391) with the same +2f0; its own slots use its dispatcher.
      // The sprite's table is read once, as 4d3256 reads [ebp] once for the call.
      if(name==='updatePetCarriedSprite'){const kind=nativeStarterToyKind(args[0]?.execution?.field0);if(['milk','bone','stick','tug','autoroll'].includes(kind))return createNativeEdibleToyClicks(world,createNativeToyUpdateVirtuals(world)).alignToPet(args[0],actor,...args.slice(1));if(kind==='dirt')return createNativeEdibleToyClicks(world,(sprite,_table,slot,...rest)=>createNativeSpriteDirt(world).virtual(sprite,slot,...rest)).alignToPet(args[0],actor,...args.slice(1));}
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
  const links = svc.links;
  const sceneIs = expected => {
    if (world.getPetUpdateSceneName === undefined) {
      const scene = world.global66a820, memory = nativeRuntimeMemoryFor(scene);
      const bytes = memory ? memory.bytes(scene, 0x32a, 256) : scene?.field32a;
      if (!(bytes instanceof Uint8Array)) throw new Error('Native pet update requires current Area name bytes.');
      const len = expected.length;
      let match = true;
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if (b === 0) return match && i === len;
        if (match) {
          if (i >= len) match = false;
          else {
            const lower = b >= 65 && b <= 90 ? b + 32 : b;
            if (lower !== expected.charCodeAt(i)) match = false;
          }
        }
      }
      throw new Error('Native pet update requires terminated current Area name.');
    }
    const value = call("getPetUpdateSceneName");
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
  // The built-in updates below always return generators. Host overrides
  // may instead return a value or a suspended native task.
  function virtualTask(name, implementation, ...args) {
    const taskName = name + "Task";
    if (world[taskName] !== undefined) return resolveNativeTaskResultTask(call(taskName, ...args));
    return world[name] === undefined
      ? implementation(...args) : resolveNativeTaskResultTask(call(name, ...args));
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
    if (holder === cursor) virtual("runUpdateGrabbed", () => (svc.alpoGrabbed??=createNativeAlpoGrabbed(world)).invoke(actor,state().field0,0x1a0));
    if (state().field3c38 === null && byte(state().flag3669, "physical flag") !== 0) {
      const attachment = state().field3b64;
      if (attachment !== null) {
        const cast = virtual("castPetUpdateAttachment", host => castNativePetUpdateAttachment(actor, host, world), record(attachment, "attachment"));
        if (cast !== null) {
          record(cast, "attachment cast");
          if (world?.emptyPetSoundQueue !== undefined) call("emptyPetSoundQueue");
          else (svc.alpoPhysics??=createNativeAlpoPhysics(world)).invoke(actor,state().field0,0x2bc);
        }
      }
    }
  }

  function stepResult(value){
    if(value&&typeof value.next==='function'&&typeof value.throw==='function')return runNativeTask(value);
    return value;
  }
  function stepVirtual(name,implementation,...args){
    const taskName=name+'Task';
    if(world[taskName]!==undefined)return stepResult(call(taskName,...args));
    return world[name]===undefined?stepResult(implementation(...args)):stepResult(call(name,...args));
  }

  function* runUpdateBodyTask(frame) {
    {const r=stepVirtual("runAlpoUpdate", runAlpoUpdateTask);if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    virtual("updatePetLifecycle", () => (actorServicesFor(actor, world).lifecycle??=createNativePetLifecycle(actor, world)).updatePetLifecycle());
    if (sceneIs("nursery")) state().field4bd4 = (signed(state().field4bd4, "nursery ticks") + 1) | 0;
    else state().field4bd4 = 0;
    if (sceneIs("nursery") && signed(state().field4bd4, "nursery ticks") > 20) shell().flag19 = 1;

    if (byte(data().flag5bc80, "pet data.flag5bc80") === 0 &&
        brainValue(0x134) <= 10 && !sceneIs("adoption center") && brainValue(0x160) >= 50 &&
        (word(virtual('getPetUpdateNamePointer', text => environmentFor(world).getPetUpdateNamePointer(actor, text),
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
      yield* virtualTask("handleCatnipped", quiet => (svc.catnipped??=createNativePetHandleCatnipped(world)).handleTask(actor, quiet), 0);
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
    {const r=stepVirtual("handleEvents", () => environmentFor(world).handleEventsTask(actor));if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    // Port addition (voice option only): Petz 4 handled events 0x34/0x35 here.
    const voice = world.nativeVoiceRecognition;
    if (voice) voice.deliver(actor);
    if (signed(state().field4928, "dependent countdown") > 0) {
      state().field4928 = (state().field4928 - 1) | 0;
      if (state().field4928 === 0 && boolean(virtual("carryBaby", () => (svc.carryBaby??=createNativePetCarryBaby(world)).carry(actor)), "carry baby")) {
        const id = signed(state().field4900, "dependent id");
        if (world.queuePetUpdateCarryGoal === undefined && frame) yield* queueNativePetUpdateCarryGoalTask(actor, world, frame);
        else call("queuePetUpdateCarryGoal", (id << 16) >> 16);
      }
      return;
    }
    // Petz 4 RunUpdate 4ce636 called HandleVoiceRecognition (+610) here.
    if (voice) yield* voice.handleTask(actor);
    if (world.nativeRareWeather?.lightningDue()) yield* (svc.discipline??=createNativePetDiscipline(world)).lightningTask(actor);
    virtual("handleMiscEnvironment", () => environmentFor(world).handleMiscEnvironment(actor));
    virtual("handleMiscLayering", () => environmentFor(world).handleMiscLayering(actor));
    virtual('handleSocialAwareness', () => (svc.socialAwareness??=createNativePetSocialAwareness(world)).handleSocialAwareness(actor));
    {const r=stepVirtual('handleUserTugging', () => tuggingFor(world).handleUserTuggingTask(actor));if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    {const r=stepVirtual("handlePetting", () => interactionsFor(actor, world).petting.handlePettingTask());if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    {const r=stepVirtual('handleBiorhythms', () => (svc.biorhythm??=createNativePetBiorhythmUpdate(world)).handleBiorhythmsTask(actor));if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    {const r=stepVirtual("handleEvents", () => environmentFor(world).handleEventsTask(actor));if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    {const r=stepVirtual("updatePetEmotions", manager => (actorServicesFor(actor, world).emotions??=createNativePetEmotions(actor, world)).updateEmotionsTask(manager),
      record(state().field3d54, "emotion manager"));if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    {const r=stepVirtual("updatePetGoals", manager => interactionsFor(actor, world).goals.updateGoalsTask(manager), record(state().field3d50, "goal manager"));if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    {const r=stepVirtual("updatePetGlobalState", machine => (actorServicesFor(actor, world).state??=createNativePetState(actor, world)).updateGlobalStateTask(machine),
      record(state().field3d48, "global state machine"));if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    {const r=stepVirtual("updatePetState", () => (actorServicesFor(actor, world).state??=createNativePetState(actor, world)).updateStateTask());if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);}
    world.nativeBallzDraws?.ahead(actor);
    virtual('handleCaseZSort', () => (svc.caseZSort??=createNativePetCaseZSort(world)).handleCaseZSort(actor));
    const sliders = state().field3d4c;
    if (sliders !== null) call("updatePetSliders", record(sliders, "slider window"));
    virtual('updateShiftSprite', () => (svc.shiftSprite??=createNativeShiftSpriteUpdate(world)).updateShiftSprite(actor));
    const target = state().field330c;
    if (target !== null) {
      record(target, "carried sprite");
      if (signed(call("getPetUpdateTargetAdjective", target, 0), "target type") === 6 &&
          signed(call("getPetUpdateTargetAdjective", target, 5), "target subtype") === 100) {
        const current = signed(record(actor?.stateMachine, "state machine").field4, "current state");
        const enabled = current !== 0x18 && current !== 0x1b;
        const ball = signed(state().field3310, "attachment ball");
        const mapped = interactionsFor(actor, world).petting.getModelBall(3);
        call("updatePetCarriedSprite", target, enabled, ball === mapped, byte(state().flag496c, "flag496c"));
      }
    }
    state().flag490c = 0;
  }
  function* runUpdateTask(){const frame=createNativePetNoticeFrame(actor,world,'getNativePetUpdateStackBytes',348);try{yield* runUpdateBodyTask(frame);}catch(error){if(Number.isInteger(error?.nativeCode))frame?.release();throw error;}frame?.release();world.nativeBallzDraws?.ahead(actor);}
  const runUpdate=(...args)=>runNativeSynchronousTask(runUpdateTask(...args)),runAlpoUpdate=(...args)=>runNativeSynchronousTask(runAlpoUpdateTask(...args));
  return { runUpdate, runAlpoUpdate, runUpdateTask, runAlpoUpdateTask };
}
