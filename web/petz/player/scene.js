import { BaseTexturePreview, bodyTextureRequests, nativeFrameBounds, prepareNativeDepthOrder,
  prepareNativeShading } from "../texture-body.js";
import { prepareNativeLiveCoordinateTransform } from "../native-live-coordinate-transform.js";
import { prepareNativeLiveHeadRotationModel } from "../native-live-head-rotation.js";
import { remapIndividualTexture } from "../individual-surface.js";
import { NativeSurfaceLookups } from "../../shared/line-surface.js";
import { NativeRandom } from "../../shared/native-random.js";
import { eyelidAimTrace, eyelidExpressionTargets, irisGazeOffset, stepBlink } from "../eyelids.js";
import { blinkAmount, createPlayerLook, pupilOffset, turnHead } from "./look.js";
import { PosePixels } from "./pixels.js";

// When the head obscures the scruff, bring the fingertips up to the
// visible coat on that same vertical line, clear of the face.
export function gripHeight(points, radii, scruff, skull) {
  const [sx, sy] = points[scruff], top = sy - radii[scruff];
  if (skull === null) return top;
  const [hx, hy] = points[skull], d = radii[skull] ** 2 - (sx - hx) ** 2;
  return d > 0 ? Math.min(top, hy - Math.round(Math.sqrt(d))) : top;
}

// Apply the neck turn on original coordinates, then the age scale and actor turn.
// Ground travel is measured in scaled pixels before the actor turns.
export function playerPoseGeometry(model, clip, index, head, actorRotations) {
  let body = { ...model, frames: [clip.frames[index]], frameRotations: [clip.frameRotations[index]],
    frameRadii: [clip.frameRadii[index]] };
  if (model.headRotation.pivot !== null) body = prepareNativeLiveHeadRotationModel(body, [head]);
  let pointScale = clip.pointScale ?? 256;
  if (clip.travel) {
    body.frames = prepareNativeLiveCoordinateTransform(body, { pointScale });
    for (const point of body.frames[0]) point[2] += Math.round(clip.travel[index]);
    pointScale = 256;
  }
  body.frames = prepareNativeLiveCoordinateTransform(body, { pointScale, actorRotations });
  body.actorRotationFrames = actorRotations;
  return body;
}

// Anatomy and the selected age have already been applied locally. Keep
// one live surface for the pet and remap coat tiles only as shades appear.
export function createPlayerActor({ model, clips, textures, texturedIrises, enableTransparency, furSeed = 1 }) {
  const cat = model.species === "cat", scruff = cat ? 36 : 54, tongue = cat ? 55 : 63;
  const { headBall } = model.depthOrder, skull = model.balls[headBall]?.visible ? headBall : null;
  const random = new NativeRandom(furSeed), next = () => random.next();
  const surfaces = new NativeSurfaceLookups(next).forPort(true);
  const tiles = new Map(textures.map(([index, width, height, indices, remaps, surfaceWidth, surfaceHeight]) => [index, {
    width, height, indices: Uint8Array.from(indices), remaps: Uint8Array.from(remaps),
    transparentIndex: enableTransparency ? 253 : null,
    ...(surfaceWidth !== undefined || surfaceHeight !== undefined
      ? { surfaceWidth: surfaceWidth ?? 256, surfaceHeight: surfaceHeight ?? 256 } : {}),
  }]));
  const pixels = new Map(), image = new OffscreenCanvas(1, 1);
  const ctx = image.getContext("2d", { willReadFrequently: true });
  let buffer;
  const { idle, walk, carry, play, drink } = clips;
  for (const clip of Object.values(clips)) clip.count = clip.frames.length;
  // Transfer walk displacement from the species frames to the ground
  // path before turning them. Only the stride between entry and exit loops.
  const scaled = (clip, i) => prepareNativeLiveCoordinateTransform({ ...model, frames: [clip.frames[i]] },
    { pointScale: clip.pointScale })[0];
  const centers = walk.frames.map((_, i) => {
    const p = scaled(walk, i);
    return (p[cat ? 6 : 50][2] + p[cat ? 3 : 49][2]) / 2;
  });
  walk.travel = centers.map(n => centers[0] - n);
  walk.entry = cat ? 10 : 15;
  walk.exit = 30;
  carry.entry = cat ? 13 : 21;
  carry.exit = cat ? 26 : 39;
  play.contact = cat ? 6 : 9;
  const contactFrame = scaled(play, play.contact);
  play.reach = Math.max(1, ...(cat ? [22, 23] : [13, 37]).map(id =>
    -contactFrame[id][2] + play.frameRadii[play.contact][id]));
  drink.reach = Math.max(1, -scaled(drink, 0)[tongue][2]);
  const mouth = cat ? 7 : 51;
  // CAT300 lowers the muzzle to investigate. DOG21 picks up the toy and
  // shakes it from side to side before the walk back.
  if (clips.chew) {
    const clip = clips.chew;
    clip.contact = cat ? 10 : 5;
    clip.reach = Math.max(1, -scaled(clip, clip.contact)[mouth][2]);
  }
  // State 67 hides universal ball 19 while it touches the bottle tip.
  const feeding = model.balls.slice();
  feeding[tongue] = { ...feeding[tongue], visible: false };
  if (!cat) {
    // DOG246 lowers the jaw at cue 2. DOG146 sets the ball down at cue 3.
    for (const [clip, contact] of [[clips.fetch, 6], [clips.give, 8]]) {
      clip.contact = contact;
      clip.reach = Math.max(1, -scaled(clip, contact)[mouth][2]);
    }
  }

  let extent = 1, span = 1;
  for (const clip of [idle, walk, clips.rest, carry]) {
    clip.frames.forEach((_, index) => {
      const frame = scaled(clip, index);
      let top = Infinity, bottom = -Infinity;
      frame.forEach(([x, y, z], i) => {
        if (!model.balls[i].visible) return;
        const r = clip.frameRadii[index][i];
        extent = Math.max(extent, Math.hypot(x, z + Math.round(clip.travel?.[index] ?? 0)) + r);
        top = Math.min(top, y - r);
        bottom = Math.max(bottom, y + r);
      });
      span = Math.max(span, bottom - top);
    });
  }
  const fit = Math.min(1.6, 101 / extent, 150 / span, 140 / play.reach);
  const normal = { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 };
  let blink = { ...normal, countdown: 18 + Math.floor(Math.random() * 48), savedClosure: 20, closed: false, special: false };
  let closure = 0;
  const needs = { shellField30: 1, asleep: false, fullness: 50, fatness: 50 };
  let look, eyes = normal, lastKey, lastPose;
  let shading;
  // Each pose renders one frame. Keep only the last basis and offsets per ball and paint row.
  const textureHistory = { balls: [], paint: [] }, depthHistory = {};
  function pose(action, index, yaw, pitch, watch, lead) {
    const clip = clips[action];
    // Reframed's actor pitch rotates XY. Roll rotates YZ into the screen.
    const actorRotations = [{ yaw, pitch, roll: 0, tilt: 0 }];
    const happy = action === "pet", relaxed = cat && action === "rest";
    const stroke = happy ? Math.sin(Math.PI * index / Math.max(1, clip.count - 1)) : 0;
    look ??= createPlayerLook(yaw);
    const { head: aim, gaze } = look(action, yaw, watch, lead, stroke);
    const head = action.startsWith("turn") && headBall >= 0 ?
      turnHead(aim, clip.frameRotations[index][headBall]) : aim;
    blink = stepBlink(blink, needs, next, () => {}).state;
    const expression = (happy || relaxed) && index < clip.count - 3 ?
      eyelidExpressionTargets(normal, happy ? "pleased" : "closed") : normal;
    eyes = eyelidAimTrace(eyes, expression, 1)[0].eyes;
    closure = blinkAmount(closure, blink);
    const eyelids = { ...eyes };
    for (const key of ["leftClosure", "rightClosure"]) eyelids[key] += Math.round((100 - eyes[key]) * closure);
    const key = [action, index, yaw, pitch, ...head, gaze.mode, gaze.x, gaze.y, ...Object.values(eyelids)].join("/");
    if (key === lastKey) return lastPose;

    const body = playerPoseGeometry(model, clip, index, head, actorRotations);
    if (action === "drink" || action === "pull" || action === "nurse") body.balls = feeding;
    const rawBounds = nativeFrameBounds(body, 0).computed;
    const { left, right, top, bottom } = rawBounds.left <= rawBounds.right ? rawBounds : { left: 0, right: 0, top: 0, bottom: 0 };
    const prepared = prepareNativeShading(prepareNativeDepthOrder(body, depthHistory), model.shading.contrast ?? 0, shading);
    shading = prepared.nativeShading.states[0];
    const requests = bodyTextureRequests(prepared, {
      lineCoats: true, paintballs: true, eyePass: true, texturedIrises,
    });
    for (const [id, request] of requests) {
      if (!pixels.has(id)) pixels.set(id, remapIndividualTexture(tiles.get(request.index), request.color, model.palette));
    }
    // Keep at most one preview's worth of remapped shades during long visits.
    if (pixels.size > Math.max(64, requests.size)) for (const key of pixels.keys()) if (!requests.has(key)) pixels.delete(key);
    const renderer = new BaseTexturePreview(prepared, pixels, { ...surfaces, paintballs: true, nativeWhiskers: true, textureHistory,
      eyelids, gaze, texturedIrises, transparentIndex: enableTransparency ? 253 : null });
    for (const side of ["left", "right"]) {
      const eye = model.eyes[side];
      if (body.headRotationBalls?.includes(eye.ball) && body.headRotationBalls.includes(eye.iris)) {
        const offset = pupilOffset(clip.frames[index], eye, head, actorRotations[0], clip.pointScale);
        renderer.eyelids.offsets[0][side] = irisGazeOffset(offset, gaze);
      }
    }
    const anchor = 8 - left, baseline = 8 - top;
    try {
      const width = right - left + 16, height = bottom - top + 16;
      if (!buffer || image.width < width || image.height < height) {
        image.width = Math.max(image.width, width);
        image.height = Math.max(image.height, height);
        buffer = new PosePixels(new ImageData(image.width, image.height));
      } else buffer.words.fill(0);
      renderer.draw(buffer, 0, true, { angle: 0, viewScale: 1, shadow: false, clear: false, surface: layer => layer,
        x: anchor + (left + right) / 2, y: baseline + bottom - 5 });
      ctx.putImageData(buffer.image, 0, 0);
    } finally {
      renderer.dispose();
    }
    const points = body.frames[0], gripY = gripHeight(points, body.frameRadii[0], scruff, skull);
    lastKey = key;
    lastPose = { image, anchor, baseline, left, right, top, bottom: bottom - 5, points, gripY,
      order: prepared.nativeDepthOrder.frames[0], radii: body.frameRadii[0] };
    return lastPose;
  }
  // WhichBallBeingPet checks visible balls from front to back with strict
  // bounds. The cursor can move to a new region during the same stroke.
  function contact(x, y) {
    const { order, points, radii } = lastPose;
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i];
      if (!model.balls[id].visible) continue;
      const [cx, cy] = points[id];
      if (Math.abs(cx - x) < radii[id] && Math.abs(cy - y) < radii[id]) return id < 65 ? id : -1;
    }
    return -1;
  }
  function hit(x, y) {
    return buffer.hit(x, y);
  }
  function dispose() {
    pixels.clear();
    textureHistory.balls.length = textureHistory.paint.length = 0;
    buffer = null;
    image.width = image.height = 0;
  }
  return { pose, hit, contact, dispose, species: model.species, fit, margin: extent * fit, clips, scruff, tongue, mouth };
}
