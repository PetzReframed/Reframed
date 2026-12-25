import {createNativeAreaLookup} from './native-area-lookup.js';
import { createNativeSceneMembership } from "./native-scene-membership.js";
import { randomSample } from "./goal-selection.js";
import { nativeBallScreenPoint } from "./eyelids.js";
import { createNativePetState } from "./native-pet-state.js";
import { createNativePettingContact } from "./native-petting-contact.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { castNativePetUpdateAttachment } from './native-pet-startup-world-references.js';
import { nativeRuntimeMemoryFor, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { setNativeAlpoHolder } from './native-toy-update-virtuals.js';
import { createNativeGarmentSprite, isNativeGarmentTable, NATIVE_GARMENT_ACCESSORY_SERVICES } from './native-garment-sprite.js';

// Pet +3430 interface slots 0/4, NOT additional RunUpdate calls:
// 4d2860..4d2d89 input; 4a7500..4a7669 history. Original-body hashes and
// receiver/table/instruction evidence: tests/petz/test_native_pet_update_phases.py.
// Call runInputPhase()/runHistoryPhase() with the SAME owning actor as slot8.
// updateScenePhase(actor.execution.field3430, 0/4) is the genuine base call.
//
// All offsets are owner-relative. Rect = raw field140/144/148/14c (signed
// edges); history = field3ba0 (flat DWORD array|null), field3ba4 (count),
// field3ba8 (capacity). These alias native storage, never a second snapshot.
// State is ONLY actor.stateMachine.field4; flag3666/3690/3b9c are bytes.
// Other reached fields: field3c38 holder, flag3e0c, field3ed8 reference, field3b6c,
// field3080 Ballz, field31cc size, field4b64.{field462c,field12d10}.
// Native +3ee4 is ONLY field3ed8.fieldc (object|null), never a scalar alias.
// Constructor 4cf832/4cf85d/4cf869 places 4b9310 at pet+3e04+d4;
// its +c target is the pointer tested at 4d2b0e/4d2d54. These phases
// only observe that reference; they never detach, replace, or clear it.
// world.global66a088/66a098 are live reference records, global66a810.field4
// the current scene reference. getPettingScene supplies global66ab54.
//
// Synchronous, this=world, actor-first services, reached only when needed:
// Existing contracts: getScriptCallbackGlobals, getPettingSpriteRect(target)
// [optional +28 override], getFrameUpdateHoldPoint(target) [optional +34],
// getPettingCartesianPose(resources,0x31b8), getModelBall(2) [optional +e8],
// getAdjValue(1), isPettingSceneConstrained [optional +350], getPettingScene,
// getPetUpdateHolder [optional +21c], canGrabPetUpdateSprite [optional +96c],
// resolveReferenceLinkHead(resource,offset) [NOT actor-first], getCursorSprite,
// percentChance(threshold) [optional +2b8], newState(9) [optional 4d32f0].
// Defaults reuse contact, reference, state and shared random/geometry helpers.
//
// New boundaries (not successful stubs):
// findPetUpdateScene("Salon") [4ced30]; castPetUpdateAttachment(attachment)
// [RTTI 63bf30 ->643c98]; petUpdateSceneAllowsGrab(scene) [scene+1c0];
// grabPetUpdateSprite(target,cursor,0) [target+220, including 4a86e0];
// allocatePetUpdateRectHistory(bytes) [463ff0] -> flat DWORD storage;
// freePetUpdateRectHistory(oldStorage) [463fe0]. Reallocation 47bac0 itself
// is implemented here, including capacity-before-allocation failure effects.
//
// Large remaining Salon consumers, called separately in native order:
// queryPetUpdateAccessory(manager,ball,descriptor) [42a650] -> low-byte bool;
// performPetUpdateAction(243) [+474/4d3620, NOT PushUAction];
// loadPetUpdateAccessory(2,descriptor.field4,0) [463600] -> resource|null;
// castPetUpdateAccessory(resource) [RTTI63bf48 ->6450a8] -> sprite|null;
// notifyPetUpdateAccessory(16,sprite,cursor) [+790/4ffd90];
// setPetUpdateAccessoryFlags(sprite,1,0) [+2d8];
// placePetUpdateAccessory(sprite,0,-1) [+2a8];
// addPetUpdateAccessory(manager,sprite,-1) [4cdec0].
// Descriptor is the native 46d910 layout: field0 plus 64 and 128 byte buffers
// field4/field44, initially zero, passed by identity. No simulated successes,
// initialization of actor/global state, invented RNG, or exception swallowing.
// The sprite rectangle +140..+14c, each edge read (and checked) when it is
// read; this module only reads the four edges by name.
class LiveSpriteRect {
  constructor(raw, integer) { this.raw = raw; this.integer = integer; }
  get left() { return this.integer(this.raw.field140, "left"); }
  get top() { return this.integer(this.raw.field144, "top"); }
  get right() { return this.integer(this.raw.field148, "right"); }
  get bottom() { return this.integer(this.raw.field14c, "bottom"); }
}
const phaseFail = name => { throw new Error(`Native pet update phases require ${name}.`); };
const phaseObject = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) phaseFail(name);
  return value;
};
const phaseInteger = (value, name, low = -0x80000000, high = 0x7fffffff) => {
  if (!Number.isInteger(value) || value < low || value > high) phaseFail(name);
  return value;
};
const phaseItem = (array, index, name) => {
  if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
      !Number.isInteger(array.length) || index < 0 || index >= array.length) phaseFail(`${name}[${index}]`);
  return array[index];
};
const historyView = (storage, index) => {
  const memory = nativeRuntimeMemoryFor(storage);
  if (!memory) return null;
  const bytes = memory.bytes(storage, index * 4, 4);
  return new DataView(bytes.buffer, bytes.byteOffset, 4);
};
// memory.bytes(storage, index * 4, 4) on a live base allocation of a heap
// whose methods are its own is its freed check and these four bytes; other
// storage, indexes and heaps take historyView.
const historySpan = (storage, index, prior) => {
  const span = prior && prior.bytes === storage && !prior.life.freed ? prior : nativeRuntimeSpan(storage);
  return span !== null && span.bytes === storage && span.direct() && Number.isInteger(index) && index >= 0 && index * 4 + 4 <= storage.length ? span : null;
};
const historyItem = (storage, index) => {
  const span = historySpan(storage, index);
  if (span) { span.access(); return span.data.getInt32(index * 4, true); }
  const view = historyView(storage, index);
  return view ? view.getInt32(0, true) : phaseInteger(phaseItem(storage, index, "rectangle history"), "history DWORD");
};
function historyWrite(storage, index, value, prior) {
  const span = historySpan(storage, index, prior);
  if (span) { span.access(); span.data.setInt32(index * 4, value, true); return span; }
  const view = historyView(storage, index);
  if (view) { view.setInt32(0, value, true); return; }
  phaseItem(storage, index, "rectangle history");
  storage[index] = value;
}
function historyInvoke(world, name, ...args) {
  if (typeof world?.[name] !== "function") phaseFail(name);
  const result = world[name](...args);
  if (result && typeof result.then === "function") phaseFail(`synchronous ${name}`);
  return result;
}
const historyCall = (world, actor, name, ...args) => historyInvoke(world, name, actor, ...args);
function growActorHistory(actor, world, capacity) {
  const s = phaseObject(actor?.execution, "actor.execution");
  const old = s.field3ba0;
  s.field3ba8 = capacity;
  const storage = historyCall(world, actor, "allocatePetUpdateRectHistory", (capacity << 4) >>> 0);
  const count = phaseInteger(phaseObject(actor?.execution, "actor.execution").field3ba4, "field3ba4");
  phaseObject(actor?.execution, "actor.execution").field3ba0 = storage;
  for (let i = 0; i < count * 4; i++) historyWrite(storage, i, 0);
  for (let i = 0; i < count; i++) {
    for (const j of [0, 2, 1, 3]) historyWrite(storage, i * 4 + j, historyItem(old, i * 4 + j));
  }
  if (old !== null) historyCall(world, actor, "freePetUpdateRectHistory", old);
}
// Stateless Alpo history phase 4a7500 without per-actor factory closures.
export function runNativeAlpoHistoryPhase(actor, world, updateScenePhase) {
  if (typeof updateScenePhase !== "function") phaseFail("native child updateScenePhase");
  const baseResult = updateScenePhase(phaseObject(phaseObject(actor?.execution, "actor.execution").field3430, "update interface"), 4);
  if (baseResult && typeof baseResult.then === "function") phaseFail("synchronous child updateScenePhase");
  const s = phaseObject(actor?.execution, "actor.execution");
  s.flag3666 = 1;
  s.flag3690 = 1;
  s.flag3b9c = 0;
  if (phaseInteger(s.field3ba4, "field3ba4") >= 8) s.field3ba4 = (phaseInteger(s.field3ba4, "field3ba4") - 1) | 0;
  const bounds = phaseObject(
    world?.getPettingSpriteRect === undefined
      ? new LiveSpriteRect(phaseObject(actor.execution, "rectangle execution"), phaseInteger)
      : historyCall(world, actor, "getPettingSpriteRect", actor),
    "rectangle");
  const needed = (phaseInteger(phaseObject(actor?.execution, "actor.execution").field3ba4, "field3ba4") + 1) | 0;
  const cap = phaseInteger(phaseObject(actor?.execution, "actor.execution").field3ba8, "field3ba8");
  if (needed > cap) {
    growActorHistory(actor, world, Math.max(needed, 1, (phaseInteger(phaseObject(actor?.execution, "actor.execution").field3ba8, "field3ba8") * 2) | 0));
  }
  const liveState = phaseObject(actor?.execution, "actor.execution");
  const count = (phaseInteger(liveState.field3ba4, "field3ba4") + 1) | 0;
  liveState.field3ba4 = count;
  const storage = liveState.field3ba0;
  if (((count - 1) | 0) > 0) {
    const bytes = ((count + 0xfffffff) << 4) >>> 0;
    // memmove must snapshot the overlapping source before ANY destination write.
    const memory = nativeRuntimeMemoryFor(storage);
    const raw = memory && storage instanceof Uint8Array && memory.owner(storage) === storage ? memory.bytes(storage) : null;
    if (raw && raw.length >= bytes + 16) {
      //The native memmove has no callbacks. Copying the checked shared bytes
      //preserves overlap without thousands of temporary DWORD views.
      Uint8Array.prototype.copyWithin.call(raw, 16, 0, bytes);
    } else {
      //Keep observable nonshared access and diagnostic partial-write order.
      const source = Array.from({ length: bytes / 4 }, (_, i) => historyItem(storage, i));
      source.forEach((value, i) => historyWrite(storage, i + 4, value));
    }
  }
  // The fixed base can serve all eight stores in this insertion. Each
  // edge getter can replace the heap methods or release the storage.
  const head = historyWrite(storage, 0, 0);
  const prior = head && !head.data.buffer.resizable && !head.data.buffer.growable ? head : null;
  for (let i = 1; i < 4; i++) historyWrite(storage, i, 0, prior);
  const destination = phaseObject(actor?.execution, "actor.execution").field3ba0;
  historyWrite(destination, 0, phaseInteger(bounds.left, "rectangle.left"), prior);
  historyWrite(destination, 2, phaseInteger(bounds.right, "rectangle.right"), prior);
  historyWrite(destination, 1, phaseInteger(bounds.top, "rectangle.top"), prior);
  historyWrite(destination, 3, phaseInteger(bounds.bottom, "rectangle.bottom"), prior);
}
export function createNativePetUpdatePhases(actor, world, updateScenePhase) {
  const fail = name => { throw new Error(`Native pet update phases require ${name}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const pointer = (value, name) => value === null ? null : object(value, name);
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(name);
    return value;
  };
  const bool = (value, name) => typeof value === "boolean" ? value
    : (integer(value, name, -0x80000000, 0xffffffff) & 255) !== 0;
  const byte = (value, name) => integer(value, name, 0, 255) !== 0;
  const state = () => object(actor?.execution, "actor.execution");
  const read = name => integer(state()[name], name);
  const machineState = () => integer(object(actor.stateMachine, "stateMachine").field4, "stateMachine.field4");
  const invoke = (name, ...args) => {
    if(name==='findPetUpdateScene'&&world[name]===undefined&&world.global66a810!==undefined)return createNativeAreaLookup(world).find(world.global66a810,args[1]);
    // Case +1c0 is the shared Alpo 4a7c60: its +3b64 host, cast Host->Area, is the current Area (66a820).
    if(name==='petUpdateSceneAllowsGrab'&&world[name]===undefined&&args[1]?.execution?.field0?.address===0x5ba5c8){const host=args[1].execution.field3b64;if(host===null||host===0)return false;const area=castNativePetUpdateAttachment(args[1],host,world);return area!==null&&area!==0&&area===world.global66a820;}
    // Every Pet breed table inherits the Alpo SetHolder 4a86e0 at +220.
    if(name==='grabPetUpdateSprite'&&world[name]===undefined&&isNativeBreedVtable(args[1]?.execution?.field0))return setNativeAlpoHolder(args[1],world,args[2],args[3]);
    // The Salon's undress branch: the garment classes answer these unless the world does.
    if(world[name]===undefined&&(NATIVE_GARMENT_ACCESSORY_SERVICES.includes(name)||(name==='grabPetUpdateSprite'&&isNativeGarmentTable(args[1]?.execution?.field0))))return createNativeGarmentSprite(world).accessory(name,...args);
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const call = (name, ...args) => invoke(name, actor, ...args);
  const virtual = (name, fallback, ...args) => world?.[name] === undefined
    ? fallback(...args) : call(name, ...args);
  const castAttachment = attachment => pointer(virtual('castPetUpdateAttachment',
    host => castNativePetUpdateAttachment(actor, host, world), attachment), 'attachment cast');
  const shell = () => object(call("getScriptCallbackGlobals"), "shell");
  const resource = (owner, name) => pointer(object(owner[name], name).fieldc, `${name}.fieldc`);
  const currentScene = () => resource(object(world.global66a810, "global66a810"), "field4");
  const links = createNativeReferenceLink(world);
  // Built on first use; building it reads and changes nothing.
  let contactModule;
  const contact = () => contactModule ??= createNativePettingContact(actor, world);
  const midpoint = (a, b) => Math.trunc(((a + b) | 0) / 2);
  function rect(target) {
    return object(virtual("getPettingSpriteRect", owner => new LiveSpriteRect(object(owner.execution, "rectangle execution"), integer), target), "rectangle");
  }
  const edge = (value, name) => integer(value[name], `rectangle.${name}`);
  function inside(point, bounds) {
    const x = integer(point.x, "point.x");
    if (x < edge(bounds, "left") || x >= edge(bounds, "right")) return false;
    const y = integer(point.y, "point.y");
    return y >= edge(bounds, "top") && y < edge(bounds, "bottom");
  }
  function base(slot) {
    if (typeof updateScenePhase !== "function") fail("native child updateScenePhase");
    const result = updateScenePhase(object(state().field3430, "update interface"), slot);
    if (result && typeof result.then === "function") fail("synchronous child updateScenePhase");
  }
  function newState() {
    virtual("newState", () => createNativePetState(actor, world).newState(9), 9);
  }
  function withScene(work) {
    const reference = { field0: { address: 0x5b1524 }, fieldc: null };
    reference.field4 = reference; reference.field8 = reference;
    try {
      const scene = pointer(call("getPettingScene"), "scene");
      if (scene !== null) {
        reference.fieldc = scene;
        const offset = (integer(object(scene.field130, "scene.field130").field4, "scene displacement") + 0x130) | 0;
        links.link(reference, invoke("resolveReferenceLinkHead", scene, offset));
      }
      return work(reference.fieldc);
    } finally {
      links.destroy(reference, 0);
    }
  }
  function sceneConstrained() {
    return withScene(first => first !== null && withScene(second => {
      const attachment = pointer(object(object(second, "scene").execution, "scene.execution").field3b64, "attachment");
      const cast = attachment === null ? null : castAttachment(attachment);
      return cast === currentScene();
    }));
  }
  function allowsGrab() {
    const value = machineState();
    if (value !== 12 && value !== 65) return true;
    const threshold = value === 12 ? 10 : 20;
    return bool(virtual("percentChance", () =>
      Number((randomSample(() => invoke("nextRandom")) >> 2) % 100 < threshold), threshold), "grab chance");
  }
  const item = (array, index, name) => {
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index < 0 || index >= array.length) fail(`${name}[${index}]`);
    return array[index];
  };
  const short = (value, name) => integer(value, name, -32768, 32767);
  function expandedBall(resources, origin, target, expansion) {
    // 457e30: keep the first ordinary hit, but prefer any qualifying expanded
    // clothing hit even when it occurs later in the reverse draw-order walk.
    const frame = object(call("getPettingCartesianPose", resources, 0x31b8), "Cartesian frame");
    const x = (origin.x - short(frame.field0, "frame.left")) | 0;
    const y = (origin.y - short(frame.field2, "frame.top")) | 0;
    const parameters = object(object(resources.fieldc, "Ballz.fieldc").field184, "parameters");
    let index = (integer(parameters.fieldc, "added count") + integer(parameters.field8, "base count") - 1) | 0;
    if (index < 0) return -1;
    const count = integer(resources.field150, "activity base");
    let first = -1;
    for (; index >= 0; index--) {
      const ball = integer(item(resources.field9a20, index, "draw order"), "ball");
      if (ball >= count && integer(item(resources.field9cc, ball - count, "activity"), "activity") <= 0) continue;
      const own = object(resources.field184, "own parameters");
      if (byte(item(own.field35cc, ball, "omissions"), "omission")) continue;
      const points = object(frame.field544, "Cartesian storage").points;
      let radius = short(item(frame.field144, ball, "radii"), "radius");
      const position = item(points, ball, "points");
      const cx = (short(item(position, 0, "point"), "point.x") + x) | 0;
      const cy = (short(item(position, 1, "point"), "point.y") + y) | 0;
      const hit = () => target.x > ((cx - radius) | 0) && target.x < ((cx + radius) | 0) &&
        target.y > ((cy - radius) | 0) && target.y < ((cy + radius) | 0);
      if (first < 0 && hit()) first = ball;
      const color = integer(item(own.field74, ball, "ball colors"), "ball color");
      if (color !== 19 && color !== 20) {
        const clothing = pointer(own.field3218, "clothing");
        if (clothing === null || !byte(item(clothing.field18, ball, "clothing flags"), "clothing flag")) continue;
      }
      radius = (radius + expansion) | 0;
      if (hit()) return ball;
    }
    return first;
  }
  function ballPoint(resources, bounds, ball) {
    const frame = object(call("getPettingCartesianPose", resources, 0x31b8), "Cartesian frame");
    const points = object(frame.field544, "Cartesian storage").points;
    const frameOrigin = { x: frame.field0, y: frame.field2 };
    const point = item(points, ball, "points");
    const position = { x: item(point, 0, "point"), y: item(point, 1, "point") };
    const y = edge(bounds, "top"), x = edge(bounds, "left");
    return nativeBallScreenPoint(position, frameOrigin, { x, y });
  }
  function inputBody(mouseX, mouseY, originX, originY) {
    if (pointer(virtual("getPetUpdateHolder", () => state().field3c38), "holder") !== null) return;
    if (resource(world, "global66a088") !== null || resource(world, "global66a098") !== null) return;
    let salon = byte(shell().flag2da, "shell.flag2da") && !byte(shell().flag2db, "shell.flag2db");
    const secondary = byte(shell().flag2d0, "shell.flag2d0") && !byte(shell().flag2d1, "shell.flag2d1");
    salon = salon && !secondary &&
      (pointer(call("findPetUpdateScene", "Salon"), "Salon") === currentScene() ||
       world.restoredRoomSet && pointer(call("findPetUpdateScene", "Clothes Closet"), "Clothes Closet") === currentScene()) &&
      !byte(state().flag3e0c, "flag3e0c");
    const liveShell = shell();
    const bounds = rect(actor);
    const x = integer(liveShell.field2f8, "point.x");
    if (x < edge(bounds, "left") || x >= edge(bounds, "right")) return;
    const y = integer(liveShell.field2fc, "point.y");
    if (y < edge(bounds, "top") || y >= edge(bounds, "bottom")) return;
    const resources = object(state().field3080, "Ballz");
    const origin = { x: originX, y: originY };
    const mouse = { x: mouseX, y: mouseY };
    const ball = salon ? expandedBall(resources, origin, mouse, 10) : contact().pickCartesianBall(resources, origin, mouse);
    if (ball < 0) return;
    const attachment = pointer(state().field3b64, "attachment");
    if (attachment !== null && castAttachment(attachment) !== null) {
      links.assign(object(world.global66a098, "global66a098"), actor);
    }
    if (salon) {
      const descriptor = { field0: 0, field4: new Uint8Array(64), field44: new Uint8Array(128) };
      const data = object(state().field4b64, "pet data");
      if (bool(call("queryPetUpdateAccessory", object(data.field462c, "accessory manager"), ball, descriptor), "accessory query")) {
        call("performPetUpdateAction", 243);
        const loaded = pointer(call("loadPetUpdateAccessory", 2, descriptor.field4, 0), "loaded accessory");
        const accessory = pointer(call("castPetUpdateAccessory", loaded), "accessory cast");
        if (accessory !== null) {
          call("notifyPetUpdateAccessory", 16, accessory, pointer(call("getCursorSprite"), "cursor"));
          call("setPetUpdateAccessoryFlags", accessory, 1, 0);
          call("grabPetUpdateSprite", accessory, pointer(call("getCursorSprite"), "cursor"), 0);
          call("placePetUpdateAccessory", accessory, 0, -1);
          const manager = object(world.global66a810, "scene manager");
          if (world?.addPetUpdateAccessory === undefined) createNativeSceneMembership(world).addToCurrent(manager, accessory, -1);
          else call("addPetUpdateAccessory", manager, accessory, -1);
        }
      }
    }
    if (!secondary || byte(state().flag3e0c, "flag3e0c")) return;
    if (resource(state(), "field3ed8") !== null) return true; // 4d2b16 skips the second load.
    if (integer(shell().field30, "shell.field30") === 0 && machineState() === 13) return;
    const special = read("field3b6c") === -30000;
    let constrained = false;
    if (bool(virtual("isPettingSceneConstrained", sceneConstrained), "scene constraint") &&
        withScene(scene => bool(call("petUpdateSceneAllowsGrab", object(scene, "scene")), "scene grab"))) {
      constrained = withScene(scene => {
        const point = virtual("getFrameUpdateHoldPoint", target => {
          const value = object(target.execution, "target.execution");
          const x = midpoint(integer(value.field148, "field148"), integer(value.field140, "field140"));
          const top = integer(value.field144, "field144");
          return { x, y: midpoint(integer(value.field14c, "field14c"), top) };
        }, actor);
        return inside(point, rect(object(scene, "scene")));
      });
    }
    const size = read("field31cc");
    const data = object(state().field4b64, "pet data");
    const capturedResources = object(state().field3080, "Ballz");
    const numerator = Math.imul(size, 150), denominator = integer(data.field12d10, "pet scale");
    if (denominator === 0 || (numerator === -0x80000000 && denominator === -1)) fail("nonfaulting signed size division");
    const extent = Math.trunc(numerator / denominator);
    const mapped = integer(virtual("getModelBall", contact().getModelBall, 2), "model ball");
    const center = ballPoint(capturedResources, rect(actor), mapped);
    const half = midpoint(0, extent);
    const focus = { left: (center.x - half) | 0, top: (center.y - half) | 0 };
    focus.right = (extent + focus.left) | 0; focus.bottom = (extent + focus.top) | 0;
    if (inside(mouse, focus) && !(special && constrained) &&
        bool(virtual("canGrabPetUpdateSprite", allowsGrab), "grab permission")) {
      call("grabPetUpdateSprite", actor, pointer(call("getCursorSprite"), "cursor"), 0);
      newState();
    }
  }
  // Port addition (browser-touch-long-press.js): would a fresh right press at the cursor's point make the cursor this
  // pet's holder, as inputBody grabs it? Read-only: it claims, loads and draws nothing. A pet hiding behind the Case
  // (+3b6c -30000) answers no, and the chance +96c gives in States 12 and 65, which draws rand, is not asked.
  function liftsAt() {
    if (pointer(virtual("getPetUpdateHolder", () => state().field3c38), "holder") !== null) return false;
    if (resource(world, "global66a088") !== null) return false;
    const value = shell(), mouse = { x: integer(value.field2f8, "mouse.x"), y: integer(value.field2fc, "mouse.y") };
    const bounds = rect(actor);
    if (!inside(mouse, bounds)) return false;
    const resources = object(state().field3080, "Ballz");
    if (contact().pickCartesianBall(resources, { x: edge(bounds, "left"), y: edge(bounds, "top") }, mouse) < 0) return false;
    if (byte(state().flag3e0c, "flag3e0c") || resource(state(), "field3ed8") !== null) return false;
    if (integer(shell().field30, "shell.field30") === 0 && machineState() === 13) return false;
    if (read("field3b6c") === -30000) return false;
    const numerator = Math.imul(read("field31cc"), 150), denominator = integer(object(state().field4b64, "pet data").field12d10, "pet scale");
    if (denominator === 0 || (numerator === -0x80000000 && denominator === -1)) return false;
    const extent = Math.trunc(numerator / denominator), half = midpoint(0, extent);
    const center = ballPoint(resources, rect(actor), integer(virtual("getModelBall", contact().getModelBall, 2), "model ball"));
    const left = (center.x - half) | 0, top = (center.y - half) | 0;
    return inside(mouse, { left, top, right: (extent + left) | 0, bottom: (extent + top) | 0 });
  }
  function runInputPhase() {
    const value = shell();
    const mouseX = integer(value.field2f8, "mouse.x");
    const mouseY = integer(value.field2fc, "mouse.y");
    const bounds = rect(actor);
    const originX = edge(bounds, "left");
    const originY = edge(bounds, "top");
    // The native RECT copy also reads the far edges before scene traversal.
    edge(bounds, "right");
    edge(bounds, "bottom");
    base(0);
    const directTail = inputBody(mouseX, mouseY, originX, originY);
    // Common native tail, including early hover/input rejection. NOT a finally:
    // a missing reached service propagates without running subsequent writes.
    if ((directTail || resource(state(), "field3ed8") !== null) && machineState() !== 9) newState();
  }
  function runHistoryPhase() {
    return runNativeAlpoHistoryPhase(actor, world, updateScenePhase);
  }
  return { runInputPhase, runHistoryPhase, liftsAt };
}
