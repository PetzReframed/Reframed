import { nativeBallScreenPoint } from "./eyelids.js";
import { normalizePetzAngle } from "./motion.js";
import { nativeAngleTrig } from "../shared/texture-orientation.js";
import { tryEqualNativeHeapRecordDwords } from "./native-actor-storage.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Whole bodies [entry,end), through final RET (not following alignment bytes):
// 454b50..454c76 (294): 946655679a6e8dee9dd7eb397c382e6ea132ed4749b9b57ba61dc9a9b1ac44eb
// 454c80..454deb (363): fa909573e90e1e6ff1bc021bb62bc0f0fa9b824264e8c112e57f7cfbac94d5ff
// 4528d0..452aef (543): c95b11e2f0f1fe2e516f173ef8e4aa25ea2cae589f0a881bd6b720710efe18db
// 47e790..47e7c8 (56): 251849bc8d9da7cbfd8e2b411abfe1f9cbf21669c021dfeaa98f8d44cdf57dd9
// Pins: 454b61=b939000000; 454b70=f3a7; 454be0=c6455001;
// 454c68=c6455000; 454ca0=f3a7; 454d9f=8a88e8000000;
// 454ddb=898300010000; 4529c8=813c900e270000;
// 452ac5=3d0f270000; 452adf=2bc3; 47e7a8=8b7208;
// 47e7b0=8b8180300000; 47e7bf=8b822c320000.
//
// The four playback functions are synchronous, actor-first world callbacks for
// native-stack-playback. They mutate context.rect in place; return undefined
// except checkStackPlaybackAlignment (signed delta) and getStackPlaybackGlueBall
// (signed index). They neither advance actors nor draw anything.
//
// Live BallState projection: actor.execution.field<hex absolute offset>, signed
// raw DWORDs, at current=31b8 and reference=3084. Equality compares ONLY 57 words
// (+0..+e0), in order, stopping on the first mismatch. +40..+4c are temporarily
// copied rotations; +50 and +e8 use the LOW BYTE of their packed DWORD, preserving
// other bytes. +a0 is the explicit glue ball; +100 is z; +104/108/10c/110 are
// signed rect bounds. Do not also maintain flag aliases or copied BallStates.
//
// Resources: actor.stackReset.resources is the legacy resource identity;
// field8 is the signed model-ball count, field322c its signed default glue ball.
// Optional getFrameGeometryResources(actor) -> native XBallz receiver overrides
// ONLY MoveFrameRect's receiver (e.g. execution.field3080). It is captured once
// at method entry, before the BallState comparison, and retained across all pose
// calls / the glue branch. Without it, the legacy lookup remains lazy.
// Optional getFrameGeometryBallCount(actor) -> signed count and
// getFrameGeometryDefaultGlueBall(actor) -> signed default independently override
// GetGlueBall's legacy field8/field322c observations. Negative selectors read ONLY
// the default; nonnegative selectors capture count once, then read the default
// only if selector >= count. The default lookup is fresh, not captured with count.
// Native source is actor+3080 -> XBallz+0c -> data+184 -> model+08 (count);
// fallback repeats that chain and reads model+322c. 47e7bf addresses EDX+322c,
// NOT ScriptSprite+322c. Adapters may explicitly project that value elsewhere.
// MoveFrameRectBall uses its explicit resources argument, never a fresh lookup.
// Context: {rect:{left,top,right,bottom}} with signed i32 edges; extra keys ignored.
//
// Raw readers (all synchronous, called with their world receiver):
// getFrameGeometryPose(actor, resources, stateBase) -> {points:[[x,y,z],...],
//   bounds:{left,top}}. Observes GetCartesianCoordinates 4564b0: final Cartesian
//   signed-short points/origin, not model-space input. Owns that call's cache and
//   execution.field(base+104..110) updates. May return a reused/live pose object.
// getFrameGeometryData(actor) -> XBallzData ring head with field4=next node,
//   signed field158=first frame, field154=count, field144=indexed raw headings.
//   Nodes are runtime identities only: callers may hydrate flat records into a
//   ring and expose flat snapshots. This module never serializes those nodes.
// loadFrameGeometryRawFrame(actor, node, frame) -> opaque lease, materializes
//   node.field144 when it is 9998 (GetRawFramePtr/_GetRealData).
// releaseFrameGeometryRawFrame(actor, node, frame, lease) -> void, releases that
//   acquisition (ReleaseRawFramePtr or native XMemory unlocks). Required only
//   when 9998 is reached; both loads/releases precede final heading reads.
// These supply raw asset/pose observations, NOT final rects or alignment deltas.
// 9999 yields zero alignment; subtraction is i32, NOT angle-normalized here.
// Missing frame throws with nativeCode=0x24. Unsupported/missing observations
// throw where reached, without rollback of earlier native mutations.
// GetBallOffset 455140..455190 (80):
// acd51d89b5e452637c8f1637f509a6ca48a5f05931afad6d4e65b1eab36313d0.
// MakeFocusRect 47f630..47f6ec (188):
// b17fd607857ea36da7088baa2a9facd229adb7eb7a75491a4742ba43af5880bb.
// MakeFocusRectBall 47f6f0..47f761 (113):
// 6258d31def9f9675d0c522d2566ab6c84c8d2b9f331186e22290f29c3faad671.
// getGazeBallOffset(a, capturedBallz, base, drawRect, ball) reuses the same
// Cartesian cache reader. makeFocusRectBall additionally reads the live RECT
// through getFrameGeometryDrawRect(a), before capturing execution.field3080.
// Speed pass: execution names by absolute offset are formatted once (and kept
// as property keys), and the BallState comparison walks two fixed name rows;
// every read, write, its order and its failure are unchanged.
const CURRENT = 0x31b8, REFERENCE = 0x3084;
const internal = name => Object.keys({ [name]: 0 })[0];
const fieldNames = new Map();
const key = offset => {
  let name = fieldNames.get(offset);
  if (name === undefined) fieldNames.set(offset, name = internal(`field${offset.toString(16)}`));
  return name;
};
const CURRENT_ROW = [], REFERENCE_ROW = [];
for (let offset = 0; offset < 0xe4; offset += 4) { CURRENT_ROW.push(key(CURRENT + offset)); REFERENCE_ROW.push(key(REFERENCE + offset)); }
export function createNativeFrameGeometry(actor, world) {
  const fail = message => { throw new Error(`Native frame geometry ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires signed ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const execution = () => object(actor?.execution, "actor.execution");
  const word = name => integer(execution()[name], name);
  const checked = (value, name) => integer(value, name);
  const read = offset => word(key(offset));
  const write = (offset, value) => { execution()[key(offset)] = value; };
  const byte = offset => read(offset) & 255;
  const writeByte = (offset, value) => write(offset, (read(offset) & ~255) | value);
  const resources = () => object(actor?.stackReset?.resources, "stackReset.resources");
  const target = value => { if (value !== actor) fail("requires the bound actor"); };
  const call = (name, ...args) => {
    const callback = world?.[name];
    if (typeof callback !== "function") fail(`requires ${name}`);
    const result = callback.call(world, actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const same = () => {
    // Plain heap records compare the 57 DWORDs directly (null: not eligible).
    const state = execution(), equal = tryEqualNativeHeapRecordDwords(state, CURRENT, state, REFERENCE, 57);
    if (equal !== null) return equal;
    for (let index = 0; index < CURRENT_ROW.length; index++) {
      if (word(CURRENT_ROW[index]) !== word(REFERENCE_ROW[index])) return false;
    }
    return true;
  };
  const rect = context => {
    const value = object(context?.rect, "context.rect");
    integer(value.left, "rect.left"); integer(value.top, "rect.top");
    integer(value.right, "rect.right"); integer(value.bottom, "rect.bottom");
    return value;
  };
  const pose = (resource, base) => object(call("getFrameGeometryPose", resource, base), "Cartesian pose");
  const point = (value, ball, origin) => {
    const coordinates = value.points?.[ball];
    if (!coordinates || coordinates.length < 2) fail(`requires Cartesian ball ${ball}`);
    return nativeBallScreenPoint({ x: coordinates[0], y: coordinates[1] },
      { x: value.bounds?.left, y: value.bounds?.top }, origin);
  };
  const z = (value, ball) => integer(value.points?.[ball]?.[2], "Cartesian ball z", -32768, 32767);

  function moveBall(resource, context, ball) {
    if (same()) return;
    integer(ball, "ball", 0);
    const destination = rect(context), origin = { x: destination.left, y: destination.top };
    const previous = pose(resource, REFERENCE), oldPoint = point(previous, ball, origin);
    pose(resource, CURRENT);
    const left = read(CURRENT + 0x104), right = read(CURRENT + 0x10c);
    const top = read(CURRENT + 0x108), bottom = read(CURRENT + 0x110);
    const current = pose(resource, CURRENT), newPoint = point(current, ball, { x: 0, y: 0 });
    destination.left = (oldPoint.x - newPoint.x) | 0;
    destination.top = (oldPoint.y - newPoint.y) | 0;
    destination.right = (destination.left - left + right) | 0;
    destination.bottom = (destination.top - top + bottom) | 0;
    if (byte(REFERENCE + 0xe8) !== 0 || byte(CURRENT + 0xe8) !== 0) {
      // Native rereads z from the retained pose pointers AFTER all three calls.
      write(CURRENT + 0x100, (read(CURRENT + 0x100) + z(previous, ball) - z(current, ball)) | 0);
    }
  }

  function moveStackPlaybackRect(value, context) {
    target(value);
    let resource;
    if (world?.getFrameGeometryResources !== undefined) {
      resource = object(call("getFrameGeometryResources"), "getFrameGeometryResources result");
    }
    if (same()) return;
    resource ??= resources();
    // Literal names: CURRENT+a0 = 3258; +40..4c = 31f8..3204; +104..110 =
    // 32bc..32c8; REFERENCE+40..4c = 30c4..30d0; +50 = 30d4; +104/108 = 3188/318c.
    const ball = checked(execution().field3258, "field3258");
    if (ball >= 0) return moveBall(resource, context, ball);
    const destination = rect(context);
    pose(resource, CURRENT);
    const saved0 = checked(execution().field30c4, "field30c4"), saved1 = checked(execution().field30c8, "field30c8");
    const saved2 = checked(execution().field30cc, "field30cc"), saved3 = checked(execution().field30d0, "field30d0");
    execution().field30c4 = checked(execution().field31f8, "field31f8"); execution().field30c8 = checked(execution().field31fc, "field31fc");
    execution().field30cc = checked(execution().field3200, "field3200"); execution().field30d0 = checked(execution().field3204, "field3204");
    execution().field30d4 = (checked(execution().field30d4, "field30d4") & ~255) | 1;
    pose(resource, REFERENCE);
    destination.left = (destination.left + checked(execution().field32bc, "field32bc") - checked(execution().field3188, "field3188")) | 0;
    destination.top = (destination.top + checked(execution().field32c0, "field32c0") - checked(execution().field318c, "field318c")) | 0;
    destination.right = (destination.left + checked(execution().field32c4, "field32c4") - checked(execution().field32bc, "field32bc")) | 0;
    destination.bottom = (destination.top + checked(execution().field32c8, "field32c8") - checked(execution().field32c0, "field32c0")) | 0;
    execution().field30c4 = saved0; execution().field30c8 = saved1;
    execution().field30cc = saved2; execution().field30d0 = saved3;
    execution().field30d4 = (checked(execution().field30d4, "field30d4") & ~255) | 0;
  }

  function findFrame(head, frame) {
    const visited = new Set();
    let node = head;
    do {
      object(node, "XBallzData node");
      if (visited.has(node)) fail("requires a ring returning to its head");
      visited.add(node);
      const first = integer(node.field158, "XBallzData.field158");
      const count = integer(node.field154, "XBallzData.field154");
      if (frame >= first && frame < ((first + count) | 0)) return node;
      node = node.field4;
    } while (node !== head);
    const error = new Error(`Native frame geometry frame ${frame} is absent (XApex error 0x24).`);
    error.nativeCode = 0x24;
    throw error;
  }
  const heading = (node, frame) => integer(node.field144?.[(frame - node.field158) | 0], "raw frame heading");
  function checkStackPlaybackAlignment(value, frame, referenceFrame) {
    target(value);
    integer(frame, "frame");
    integer(referenceFrame, "referenceFrame");
    const head = object(call("getFrameGeometryData"), "XBallzData head");
    const current = findFrame(head, frame), reference = findFrame(head, referenceFrame);
    for (const [node, id] of [[current, frame], [reference, referenceFrame]]) {
      if (heading(node, id) === 9998) {
        const lease = call("loadFrameGeometryRawFrame", node, id);
        call("releaseFrameGeometryRawFrame", node, id, lease);
      }
    }
    const angle = heading(current, frame);
    if (angle === 9999) return 0;
    const previous = heading(reference, referenceFrame);
    return previous === 9999 ? 0 : (angle - previous) | 0;
  }
  function getStackPlaybackGlueBall(value, selector) {
    target(value);
    integer(selector, "selector");
    if (selector >= 0) {
      const count = world?.getFrameGeometryBallCount === undefined
        ? integer(resources().field8, "resources.field8")
        : integer(call("getFrameGeometryBallCount"), "getFrameGeometryBallCount result");
      if (selector < count) return selector;
    }
    return world?.getFrameGeometryDefaultGlueBall === undefined
      ? integer(resources().field322c, "resources.field322c")
      : integer(call("getFrameGeometryDefaultGlueBall"), "getFrameGeometryDefaultGlueBall result");
  }
  function moveStackPlaybackRectBall(value, resource, context, ball) {
    target(value);
    return moveBall(resource, context, ball);
  }
  function getGazeBallOffset(value, resource, base, drawRect, ball) {
    target(value);
    const cartesian = pose(resource, base);
    integer(ball, "ball", 0);
    return point(cartesian, ball, { x: drawRect?.left, y: drawRect?.top });
  }
  function makeFocusRect(value, origin, width, height, divisor) {
    target(value);
    const pitch = normalizePetzAngle(read(0x31fc)), yaw = normalizePetzAngle(read(0x31f8));
    integer(width, "focus width"); integer(height, "focus height");
    integer(divisor, "focus divisor");
    const diagonal = Math.trunc(Math.sqrt(width * width + height * height)) | 0;
    if (divisor === 0 || (diagonal === -2147483648 && divisor === -1)) fail("native focus IDIV fault");
    const distance = Math.trunc(diagonal / divisor) | 0;
    const [cosPitch, sinPitch] = nativeAngleTrig(pitch), [, sinYaw] = nativeAngleTrig(yaw);
    const dx = Math.imul(Math.imul(sinYaw, cosPitch), distance), dy = Math.imul(sinPitch, distance);
    const x = (integer(origin?.x, "focus x") - (((dx + ((dx >> 31) & 65535)) | 0) >> 16)) | 0;
    const y = (integer(origin?.y, "focus y") - (((dy + ((dy >> 31) & 255)) | 0) >> 8)) | 0;
    const halfWidth = Math.trunc(width / 2), halfHeight = Math.trunc(height / 2);
    return { left: (x - halfWidth) | 0, top: (y - halfHeight) | 0,
      right: (x + halfWidth) | 0, bottom: (y + halfHeight) | 0 };
  }
  function makeFocusRectBall(value, ball, width, height, divisor) {
    target(value);
    const drawRect = { ...rect({ rect: call("getFrameGeometryDrawRect") }) };
    const resource = object(execution().field3080, "field3080 Ballz");
    return makeFocusRect(actor, getGazeBallOffset(actor, resource, CURRENT, drawRect, ball), width, height, divisor);
  }
  return { moveStackPlaybackRect, checkStackPlaybackAlignment, getStackPlaybackGlueBall, moveStackPlaybackRectBall,
    getGazeBallOffset, makeFocusRect, makeFocusRectBall };
}
