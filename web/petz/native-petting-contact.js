import { createNativePetSocialObjects } from './native-pet-social-objects.js';
import { createNativePetStartupWorldReferences } from './native-pet-startup-world-references.js';
import { createNativePetSocialAwareness } from './native-pet-social-awareness.js';
import { createNativePetLocomotionCase } from './native-pet-locomotion-case.js';
import { createNativePetRelativePoint } from './native-pet-relative-point.js';
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeFramePointVirtuals } from './native-frame-point-virtuals.js';

// Original Petz 5.exe SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// WhichBallBeingPet [4d5930,4d5b17), 487 bytes:
// 3d74ce4384d77b62ad35e4f522c20fdcc4bb7b0685fa1a1f5fcb9be643167d1f.
// Cartesian contact picker [457d00,457e22), 290 bytes:
// 5e6b10bc121fbf3e2c1e3873385f29a566dd38c4609f33542d23b509ddd83ba1.
//
// getPettingCartesianPose(actor, resources, 0x31b8) must acquire the real native
// Cartesian frame, not the renderer's unprojected prepared-geometry cache.
// Frame fields/arrays use the existing native-cartesian-pose-cache representation.
// getPettingRelativeRect/Point(actor, target) implement virtual +328/+318.
// getPettingSpriteRect(actor,target), getFrameUpdateHoldPoint(actor,target)
// implement the target's +28/+34. getPettingScene returns global 66ab54.
// getPettingHeldSprite returns global 66a094 (object|null); getPettingHeldType
// implements that target's GetAdjValue(2). isPettingSceneConstrained is +350,
// matchesPettingScene(actor,scene,1) is +1b8. getModelBall may override the
// original MapFromUBall 57d6d0, tables 653fa4/654020. Otherwise species is read
// through getAdjValue(actor,1) on EVERY mapping, exactly as the native body.
// All world callbacks are synchronous. Missing reached state is an error.
const MODEL_BALLS = [
  [-1,24,36,7,49,53,22,23,34,35,37,14,15,27,28,6,2,3,43,55,66,65,67,68,69,70,71,72,73,1000,67],
  [-1,52,54,51,20,45,13,37,12,36,55,8,32,14,38,50,48,49,57,63,66,65,67,68,69,70,71,72,73,1000,67],
];
const fail = name => { throw new Error(`Native petting contact requires ${name}.`); };
const integer = (value, name, low = -2147483648, high = 2147483647) => {
  if (!Number.isInteger(value) || value < low || value > high) fail(name);
  return value;
};
// The factory's call() for getModelBall and getAdjValue: neither has a fallback.
const worldCall = (world, name, ...args) => {
  const callback = world[name];
  if (typeof callback !== "function") fail(name);
  const value = callback.call(world, ...args);
  if (value && typeof value.then === "function") fail(`synchronous ${name}`);
  return value;
};
// The factory's getModelBall without building the factory (Pet +e8 from the
// foot selector); species is still read through getAdjValue on every mapping.
export function nativePettingModelBall(actor, world, ball) {
  if (world?.getModelBall !== undefined) return integer(worldCall(world, "getModelBall", actor, ball), "model ball");
  const species = integer(worldCall(world, "getAdjValue", actor, 1), "species");
  return MODEL_BALLS[species === 0 ? 0 : 1][integer(ball, "universal ball", 0, 30)];
}
export function createNativePettingContact(actor, world) {
  const links = createNativeReferenceLink(world);
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const item = (array, index, name) => {
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index < 0 || index >= array.length) fail(`${name}[${index}]`);
    return array[index];
  };
  const invoke = (name, ...args) => {
    if (name === "getPettingHeldSprite" && world[name] === undefined) {
      const held = world.global66a094 === undefined ? world.global66a088?.fieldc : world.global66a094;
      if (held === undefined) fail("getPettingHeldSprite or global66a094 / global66a088.fieldc");
      return held;
    }
    if (name === "getPettingRelativePoint" && world[name] === undefined) return createNativePetRelativePoint(world).getPettingRelativePoint(...args);
    if (world[name] === undefined) {
      if (name === 'getPettingHeldType') return createNativePetSocialObjects(world).actorVirtual(args[1], args[1].execution.field0, 0x18c, args[2]);
      if (name === 'isPettingSceneConstrained') return createNativePetStartupWorldReferences(world).shelfHere();
      if (name === 'matchesPettingScene') return createNativePetLocomotionCase(world).invoke(actor, actor.execution.field0, 0x1b8, args[1], args[2]);
      if (name === 'getPettingRelativeRect') {
        const r = createNativePetSocialAwareness(world).invoke(actor, actor.execution.field0, 0x328, {}, args[1]);
        return { left: r.field0, top: r.field4, right: r.field8, bottom: r.fieldc };
      }
    }
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const call = (name, ...args) => invoke(name, actor, ...args);
  const spriteRect = target => world.getPettingSpriteRect === undefined
    ? createNativeFramePointVirtuals(world).invoke(target, record(target.execution, 'target execution').field0, 0x28)
    : call('getPettingSpriteRect', target);
  const boolean = (value, name) => typeof value === "boolean" ? value
    : (integer(value, name, -2147483648, 4294967295) & 255) !== 0;
  const shell = () => record(call("getScriptCallbackGlobals"), "shell");
  const pointer = (value, name) => value === null ? null : record(value, name);
  const mapped = ball => nativePettingModelBall(actor, world, ball);
  const point = value => {
    record(value, "point");
    integer(value.x, "point.x"); integer(value.y, "point.y");
    return value;
  };
  const rect = value => {
    record(value, "rectangle");
    for (const field of ["left", "top", "right", "bottom"]) integer(value[field], `rectangle.${field}`);
    return value;
  };

  function withScene(work) {
    const reference = { field0: { address: 0x5b1524 }, fieldc: null };
    reference.field4 = reference;
    reference.field8 = reference;
    try {
      const scene = pointer(call("getPettingScene"), "current scene");
      if (scene !== null) {
        reference.fieldc = scene;
        const offset = (integer(record(scene.field130, "scene reference base").field4,
          "scene reference displacement") + 0x130) | 0;
        links.link(reference, invoke("resolveReferenceLinkHead", scene, offset));
      }
      return work(reference.fieldc);
    } finally {
      links.destroy(reference, 0);
    }
  }

  function pickCartesianBall(resources, origin, target) {
    record(resources, "Ballz");
    const frame = record(call("getPettingCartesianPose", resources, 0x31b8), "Cartesian frame");
    const left = integer(frame.field0, "frame.left", -32768, 32767);
    const originX = integer(origin.x, "origin.x"), originY = integer(origin.y, "origin.y");
    const parent = record(resources.fieldc, "Ballz.fieldc");
    const x = (originX - left) | 0;
    const top = integer(frame.field2, "frame.top", -32768, 32767);
    const parameters = record(parent.field184, "Ballz parameters");
    const y = (originY - top) | 0;
    const last = (integer(parameters.fieldc, "added count") + integer(parameters.field8, "base count") - 1) | 0;
    if (last < 0) return -1;
    const count = integer(resources.field150, "activity base");
    for (let index = last; index >= 0; index--) {
      const ball = integer(item(resources.field9a20, index, "draw order"), "draw-order ball");
      if (ball >= count &&
          integer(item(resources.field9cc, ball - count, "added activity"), "added activity") <= 0) continue;
      const omitted = record(resources.field184, "own parameters").field35cc;
      if (integer(item(omitted, ball, "omissions"), "omission", 0, 255) !== 0) continue;
      const header = record(frame.field544, "Cartesian storage");
      const radius = integer(item(frame.field144, ball, "radii"), "radius", -32768, 32767);
      const position = item(header.points, ball, "positions");
      const centerX = (integer(item(position, 0, "position"), "position.x", -32768, 32767) + x) | 0;
      const centerY = (integer(item(position, 1, "position"), "position.y", -32768, 32767) + y) | 0;
      const px = integer(target.x, "target.x");
      if (px <= ((centerX - radius) | 0) || px >= ((centerX + radius) | 0)) continue;
      const py = integer(target.y, "target.y");
      if (py > ((centerY - radius) | 0) && py < ((centerY + radius) | 0)) return ball;
    }
    return -1;
  }

  function whichBallBeingPet() {
    const held = pointer(call("getPettingHeldSprite"), "held sprite");
    const allowed = held === null || integer(call("getPettingHeldType", held, 2), "held type") === 6;
    if (!boolean(shell().flag2da, "shell.flag2da") || !allowed) return mapped(0);
    if (boolean(call("isPettingSceneConstrained"), "scene constraint") &&
        withScene(scene => boolean(call("matchesPettingScene", scene, 1), "scene match"))) {
      const cursor = record(call("getCursorSprite"), "cursor sprite");
      const inside = withScene(scene => {
        const at = point(call("getFrameUpdateHoldPoint", cursor));
        const bounds = rect(spriteRect(record(scene, "current scene target")));
        return at.x >= bounds.left && at.x < bounds.right && at.y >= bounds.top && at.y < bounds.bottom;
      });
      if (inside) return mapped(0);
    }
    const bounds = rect(call("getPettingRelativeRect", actor));
    const cursor = record(call("getCursorSprite"), "cursor sprite");
    const at = point(call("getPettingRelativePoint", cursor));
    const resources = record(record(actor?.execution, "actor.execution").field3080, "Ballz");
    const ball = pickCartesianBall(resources, { x: bounds.left, y: bounds.top }, at);
    if (ball < 0 || ball >= mapped(30) || ball === mapped(21) || ball === mapped(20)) return mapped(0);
    return ball;
  }

  function getPettingAreaRect() {
    if (integer(shell().field274, "shell.field274") === 0) {
      //51ebf2 loads the default Alpo sprite singleton, not the current Area.
      const target = world.getPettingDefaultArea === undefined ? world.global66aacc : call('getPettingDefaultArea');
      return { ...rect(spriteRect(record(target, 'default area global66aacc'))) };
    }
    return withScene(scene => ({ ...rect(spriteRect(record(scene, "current scene target"))) }));
  }

  return { whichBallBeingPet, pickCartesianBall, getPettingAreaRect, getModelBall: mapped };
}
