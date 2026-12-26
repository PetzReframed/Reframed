import assert from "node:assert/strict";
import test from "node:test";
import { encodePhotoRgbaPng, validateEncodedPhoto } from "../../web/shared/browser-photo-encoding.js";
import { browserPictureJxlFile, browserPictureJxlPhotoTurns, loadBrowserPictureJxl } from "../../web/shared/browser-picture-jxl.js";
import {
  CURATED_CLIPS,
  IMAGE_LIMITS,
  VIEW_PRESETS,
  buildFrameSchedule,
  degreesToTurn,
  parseHeadShot,
  turnToDegrees,
  wrapTurn,
} from "../../web/petz/image/presets.js";
import { GifPixels, compositeGifFrames, opaqueBounds, parseHexColor } from "../../web/petz/image/render.js";
import {
  compositeSceneFrame,
  computeAutoSceneBounds,
  computeSceneFrameCount,
  fitBackgroundSize,
  hitTestPet,
  suggestPetScale,
} from "../../web/petz/image/scene.js";

test("curated presets cover both species engines and view presets cover all angles", () => {
  assert.ok(CURATED_CLIPS.cat.length >= 8);
  assert.ok(CURATED_CLIPS.dog.length >= 8);
  assert.equal(CURATED_CLIPS.cat[0].clip, 91);
  assert.equal(CURATED_CLIPS.dog[0].clip, 427);
  assert.equal(VIEW_PRESETS.portrait, null);
  assert.deepEqual(VIEW_PRESETS.front, { yaw: 0, pitch: 0, roll: 0 });
  assert.equal(degreesToTurn(90), 64);
  assert.equal(degreesToTurn(-180), -128);
  assert.equal(turnToDegrees(64), 90);
  assert.equal(wrapTurn(129), -127);
  assert.equal(wrapTurn(-129), 127);
});

test("parseHeadShot reads custom [Head Shot] rows and falls back to species defaults on missing or invalid data", () => {
  const custom = "[Head Shot]\n5\n30\n-4\n2\n-20\n1\n0\n15 25\n10 -5\n3 -2\n";
  const parsed = parseHeadShot(custom, "cat");
  assert.equal(parsed.source, "definition");
  assert.equal(parsed.frame, 5);
  assert.deepEqual(parsed.actorRotation, { yaw: 30, pitch: -4, roll: 2, tilt: 0 });
  assert.deepEqual(parsed.headRotation, [-20, 1, 0]);
  assert.deepEqual(parsed.eyelids, { leftClosure: 25, rightClosure: 15, leftSlant: -5, rightSlant: 10 });
  assert.deepEqual(parsed.gaze, { mode: 1, x: 3, y: -2 });

  const fallbackCat = parseHeadShot("[Ballz Info]\n", "cat");
  assert.equal(fallbackCat.source, "species");
  assert.equal(fallbackCat.actorRotation.yaw, 51);
  assert.equal(fallbackCat.headRotation[0], -51);

  const fallbackDog = parseHeadShot("[Head Shot]\nbad data\n", "dog");
  assert.equal(fallbackDog.source, "species");
  assert.equal(fallbackDog.actorRotation.roll, 3);
});

test("buildFrameSchedule handles still, sway, spin, cycle repetition, and frame caps", () => {
  const still = buildFrameSchedule({ clipFrames: 24, start: 4, end: 16, motion: "still", baseYaw: 32, pitch: 5, roll: -3 });
  assert.equal(still.steps.length, 12);
  assert.equal(still.cycles, 1);
  assert.equal(still.truncated, false);
  assert.equal(still.steps[0].frame, 4);
  assert.equal(still.steps.at(-1).frame, 15);
  assert.ok(still.steps.every(s => s.yaw === 32 && s.pitch === 5 && s.roll === -3));

  // Short 18-frame walk under sway repeats whole cycles and starts/returns smoothly around baseYaw.
  const sway = buildFrameSchedule({ clipFrames: 18, motion: "sway", baseYaw: 20 });
  assert.equal(sway.cycles, 3);
  assert.equal(sway.steps.length, 54);
  assert.equal(sway.steps[0].yaw, 20);
  const yaws = sway.steps.map(s => s.yaw);
  assert.ok(Math.max(...yaws) > 40 && Math.min(...yaws) < 0);

  // Single-frame pose under 360° spin produces a smooth turntable loop.
  const spin = buildFrameSchedule({ clipFrames: 1, motion: "spin", baseYaw: 0 });
  assert.equal(spin.steps.length, 48);
  assert.equal(spin.steps[0].yaw, 0);
  assert.equal(spin.steps[12].yaw, 64);
  assert.equal(spin.steps[24].yaw, -128);
  assert.equal(spin.steps[36].yaw, -64);

  // Very long clip is bounded by maxFrames.
  const capped = buildFrameSchedule({ clipFrames: 300, motion: "still", maxFrames: IMAGE_LIMITS.maxFrames });
  assert.equal(capped.steps.length, IMAGE_LIMITS.maxFrames);
  assert.equal(capped.truncated, true);
});

test("GifPixels enforces unit scale and per-frame pixel budget", () => {
  const pixels = new GifPixels(10, 10, 20);
  const sprite = { width: 4, height: 4, data: new Uint8ClampedArray(4 * 4 * 4).fill(255) };
  pixels.translate(2, 3);
  pixels.drawImage(sprite, 0, 0, 4, 4);
  assert.deepEqual(opaqueBounds(pixels.data, 10, 10), { left: 2, top: 3, right: 6, bottom: 7 });
  assert.throws(() => pixels.drawImage(sprite, 0, 0, 4, 4), error => error.code === "limits");
});

test("compositeGifFrames frames shots consistently and draws stippled vs blended shadows", () => {
  const red = new Uint8ClampedArray(2 * 2 * 4);
  for (let i = 0; i < 4; i++) red.set([220, 40, 40, 255], i * 4);
  const shots = [
    { width: 2, height: 2, rgba: red, origin: { x: 10, y: 10 }, shadow: { cx: 11, cy: 14, rx: 4, ry: 2 } },
    { width: 2, height: 2, rgba: red, origin: { x: 14, y: 10 }, shadow: { cx: 15, cy: 14, rx: 4, ry: 2 } },
  ];

  // Transparent background + shadow: 1-bit stippled shadow pixels alternate opaque and transparent.
  const clear = compositeGifFrames(shots, { background: "transparent", shadow: true, padding: 2 });
  assert.equal(clear.frames.length, 2);
  let stippledOpaque = 0, stippledClear = 0;
  for (let y = 0; y < clear.height; y++) {
    for (let x = 0; x < clear.width; x++) {
      const at = (y * clear.width + x) * 4;
      if (clear.frames[0][at] === 0x24 && clear.frames[0][at + 3] === 255) {
        assert.equal((x + y) & 1, 0);
        stippledOpaque++;
      } else if (clear.frames[0][at + 3] === 0) {
        stippledClear++;
      }
    }
  }
  assert.ok(stippledOpaque > 0 && stippledClear > 0);

  // Solid background + shadow: no transparent pixels, smooth blended shadow over chosen background color.
  const solid = compositeGifFrames(shots, { background: "solid", color: "#ffffff", shadow: true, padding: 2 });
  let blendedPixels = 0;
  for (let at = 0; at < solid.frames[0].length; at += 4) {
    assert.equal(solid.frames[0][at + 3], 255);
    if (solid.frames[0][at] < 255 && solid.frames[0][at] > 180) blendedPixels++;
  }
  assert.ok(blendedPixels > 0);

  assert.deepEqual(parseHexColor("#d3e7ff"), [0xd3, 0xe7, 0xff]);
  assert.throws(() => parseHexColor("blue"), RangeError);
});

test("scene helpers sync multi-pet frame counts, fit background images, and suggest placement scale", () => {
  assert.equal(computeSceneFrameCount([]), 0);
  assert.equal(computeSceneFrameCount([18]), 18);
  assert.equal(computeSceneFrameCount([12, 18]), 36);
  assert.equal(computeSceneFrameCount([20, 27], 180), 27);
  assert.equal(computeSceneFrameCount([24, 1]), 24);

  assert.deepEqual(fitBackgroundSize(640, 480, 1024), { width: 640, height: 480, scaled: false });
  assert.deepEqual(fitBackgroundSize(2048, 1024, 1024), { width: 1024, height: 512, scaled: true });
  assert.throws(() => fitBackgroundSize(0, 100), RangeError);

  const scale = suggestPetScale(150, 800, 600);
  assert.ok(scale >= IMAGE_LIMITS.minPetScale && scale <= 2);
});

test("compositeSceneFrame positions and scales multiple pets over an uploaded background image with top-most hit testing", async () => {
  const makeShot = (r, g, b) => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < 16; i++) rgba.set([r, g, b, 255], i * 4);
    return {
      width: 4,
      height: 4,
      rgba,
      origin: { x: 0, y: 0 },
      shadow: { cx: 2, cy: 4, rx: 3, ry: 1 },
    };
  };
  const bgRgba = new Uint8ClampedArray(40 * 30 * 4);
  for (let i = 0; i < bgRgba.length; i += 4) bgRgba.set([20, 120, 60, 255], i);
  const bgImage = { width: 40, height: 30, rgba: bgRgba };

  const layer1 = { id: 1, shots: [makeShot(220, 30, 30)], bounds: { left: 0, top: 0, right: 4, bottom: 4 }, x: 10, y: 14, scale: 2 };
  const layer2 = { id: 2, shots: [makeShot(30, 60, 230)], bounds: { left: 0, top: 0, right: 4, bottom: 4 }, x: 14, y: 16, scale: 1 };

  const comp = compositeSceneFrame({
    width: 40,
    height: 30,
    background: "image",
    bgImage,
    layers: [layer1, layer2],
    frameIndex: 0,
    shadow: true,
    shadowMode: "blend",
    outputScale: 1,
  });
  assert.equal(comp.width, 40);
  assert.equal(comp.height, 30);

  // Background corner stays untouched green.
  assert.deepEqual([...comp.rgba.slice(0, 4)], [20, 120, 60, 255]);
  // Pet 1 (red, 8x8 at x=[6..14), y=[6..14)) is drawn behind Pet 2 (blue, 4x4 at x=[12..16), y=[12..16)).
  const at = (x, y) => [...comp.rgba.slice((y * 40 + x) * 4, (y * 40 + x) * 4 + 4)];
  assert.deepEqual(at(8, 8), [220, 30, 30, 255]);
  assert.deepEqual(at(13, 13), [30, 60, 230, 255]);
  assert.equal(hitTestPet(comp.hitBoxes, 8, 8), 1);
  assert.equal(hitTestPet(comp.hitBoxes, 13, 13), 2);
  assert.equal(hitTestPet(comp.hitBoxes, 0, 0), null);

  // Transparent still frame with alpha shadow preserves smooth alpha and encodes cleanly to both PNG and JPEG XL.
  const bounds = computeAutoSceneBounds([layer1, layer2], { shadow: true, padding: 2 });
  const clear = compositeSceneFrame({
    width: bounds.width,
    height: bounds.height,
    originX: bounds.left,
    originY: bounds.top,
    background: "transparent",
    layers: [layer1, layer2],
    frameIndex: 0,
    shadow: true,
    shadowMode: "alpha",
    outputScale: 2,
  });
  let softShadowPixels = 0;
  for (let i = 3; i < clear.rgba.length; i += 4) {
    if (clear.rgba[i] > 0 && clear.rgba[i] < 255) softShadowPixels++;
  }
  assert.ok(softShadowPixels > 0, "Expected translucent alpha shadow pixels for PNG/JXL export");

  const png = encodePhotoRgbaPng(clear.width, clear.height, clear.rgba, { preserveAlpha: true });
  validateEncodedPhoto(png, "png");

  await loadBrowserPictureJxl({ encoder: true });
  const jxl = await browserPictureJxlPhotoTurns(png);
  assert.ok(jxl.jxl instanceof Uint8Array && browserPictureJxlFile(jxl.jxl));
  assert.equal(jxl.alpha, true);
});
