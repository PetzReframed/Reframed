import assert from "node:assert/strict";
import test from "node:test";
import { encodePhotoRgbaPng, validateEncodedPhoto } from "../../web/shared/browser-photo-encoding.js";
import { browserPictureJxlFile, browserPictureJxlPhotoTurns, loadBrowserPictureJxl } from "../../web/shared/browser-picture-jxl.js";
import { restoredRoomInventory } from "../../web/petz/native-restored-room-inventory.js";
import {
  BABYZ_PLAYSCENES,
  CHAIN_END_MODES,
  CURATED_CLIPS,
  DEFAULT_ENGINE_VERSION,
  IMAGE_LIMITS,
  ODDBALLZ_PLAYSCENES,
  PAIRED_PETZ_INTERACTIONS,
  PETZ4_ENGINE_DELAY_CS,
  PETZ4_PLAYSCENES,
  PETZ5_ENGINE_DELAY_CS,
  PETZ5_PLAYSCENES,
  STEP_ORDER_MODES,
  STEP_SPEED_VALUES,
  TIMING_STORAGE_KEY,
  VIEW_PRESETS,
  assembleChainTimeline,
  buildFrameSchedule,
  degreesToTurn,
  detectEngineVersionFromDelayCs,
  effectiveMaxGifFrames,
  engineDelayCsForVersion,
  expandStepFrameIndices,
  filterShotsByCutFrames,
  formatCutFrameList,
  formatDelaySummary,
  pairedInteractionsForSoloSpecies,
  pairedInteractionsForSpecies,
  parseCutFrameList,
  parseHeadShot,
  readStoredTiming,
  resolvePairedInteractionRoles,
  resolveSoloPairedInteraction,
  turnToDegrees,
  wrapTurn,
  writeStoredTiming,
} from "../../web/petz/image/presets.js";
import {
  applyClothingToBody,
  blendAdjustClothing,
  extractClothingPaletteRouting,
  inspectUploadedCloth,
  parseAdjustClothing,
  parseClzClothing,
  toggleWornGarment,
} from "../../web/petz/image/clothes.js";
import {
  applyPartPalettesToShadedModel,
  applyPetzPaintToAppearance,
  inspectPetzPaintConfig,
  isolatePartPaletteTextures,
  parsePaletteBmpFile,
} from "../../web/petz/image/paint-palettes.js";
import { prepareNativeShading } from "../../web/petz/texture-body.js";
import { nativeBallMaterial, validateClippedMaterial } from "../../web/shared/ball-surface.js";
import {
  CIRCUS_FIXTURES,
  composeRoomProps,
  decodeSpriteFrame,
  roomPropSpecs,
} from "../../web/petz/image/room-props.js";
import {
  GifPixels,
  compositeGifFrames,
  createImageWorkspace,
  decodeBmpRgba,
  opaqueBounds,
  parseHexColor,
  renderPreparedClip,
} from "../../web/petz/image/render.js";
import {
  classifyClipItemHint,
  matchRecommendedToys,
  normalizeConnectedToySpec,
  petz3dToyGrabSpec,
  petzAnchorBallForSocket,
  resolveAutoToySocket,
  toySocketsForGame,
  transformConnectedToySprite,
} from "../../web/petz/image/toy-attachments.js";
import {
  PAIR_SPACING_LIMIT,
  clampPairMoveDelta,
  clampPairSpacing,
  clampPetScale,
  compositeSceneFrame,
  computeAutoSceneBounds,
  computePairedAlignment,
  computeResizedPlacement,
  computeRotatedAngle,
  computeSceneFrameCount,
  computeTimelineSceneFrameCount,
  fitBackgroundSize,
  hitTestPet,
  resolveLayerShotState,
  hitTestSelectionHandle,
  normalizeRotation,
  selectionBoxHandles,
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

  // Full 360° (-180°..180° -> -128..128 turns) 3D pitch and roll pass through unclamped at ±90°.
  assert.equal(degreesToTurn(-180), -128);
  assert.equal(degreesToTurn(180), 128);
  const fullTilt = buildFrameSchedule({
    clipFrames: 4,
    motion: "still",
    baseYaw: degreesToTurn(-135),
    pitch: degreesToTurn(150),
    roll: degreesToTurn(-180),
  });
  assert.ok(fullTilt.steps.every(s => s.pitch === degreesToTurn(150) && s.roll === -128));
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

test("playscene catalogs, max pet limit, BMP decoding, tiled wallpapers, and playscene backdrops work accurately", () => {
  assert.equal(IMAGE_LIMITS.maxPets, 200);
  assert.equal(PETZ5_PLAYSCENES.length, 15);
  for (const room of PETZ5_PLAYSCENES) {
    assert.ok(room.id && room.label && room.variants.day);
  }
  assert.equal(PETZ5_PLAYSCENES.find(r => r.id === "snowScene").label, "Snow");
  assert.equal(PETZ5_PLAYSCENES.find(r => r.id === "circus").fixtures, true);
  assert.deepEqual(Object.keys(PETZ5_PLAYSCENES.find(r => r.id === "fantasyCastle").variants), ["day"]);

  assert.equal(PETZ4_PLAYSCENES.length, Object.keys(restoredRoomInventory).length);
  for (const room of PETZ4_PLAYSCENES) {
    assert.ok(Object.hasOwn(restoredRoomInventory, room.id), "Unknown Petz 4 room: " + room.id);
    assert.doesNotMatch(room.label, /Training/i);
  }
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "Snow Scene").label, "Snow");
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "Snow SceneTrn").label, "Snow Intro");
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "South Seas Island").label, "South Seas");
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "South Seas IslandTrn").label, "South Seas Intro");
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "Gypsy Circus").label, "Circus");
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "Gypsy Circus").fixtures, true);
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "Gypsy CircusTrn").label, "Circus Intro");
  assert.equal(PETZ4_PLAYSCENES.find(r => r.id === "Wild WestTrn").label, "Wild West Intro");

  assert.equal(ODDBALLZ_PLAYSCENES.length, 34);
  assert.equal(ODDBALLZ_PLAYSCENES[0].id, "Logo");
  assert.equal(new Set(ODDBALLZ_PLAYSCENES.map(room => room.id)).size, 34);
  for (const room of ODDBALLZ_PLAYSCENES) {
    assert.ok(room.id && room.label);
  }
  assert.deepEqual(
    BABYZ_PLAYSCENES.map(room => room.id),
    ["playroom", "nursery", "kitchen", "family-room", "clothes-closet", "attic", "back-yard"],
  );
  for (const room of BABYZ_PLAYSCENES) {
    assert.ok(room.id && room.label);
  }

  // 2×2 24-bit bottom-up BMP (8-byte row stride with 2 padding bytes per row).
  const bmp24 = new Uint8Array(54 + 16);
  const v24 = new DataView(bmp24.buffer);
  bmp24[0] = 0x42; bmp24[1] = 0x4d;
  v24.setUint32(2, bmp24.length, true);
  v24.setUint32(10, 54, true);
  v24.setUint32(14, 40, true);
  v24.setInt32(18, 2, true);
  v24.setInt32(22, 2, true);
  v24.setUint16(26, 1, true);
  v24.setUint16(28, 24, true);
  bmp24.set([255, 0, 0, 0, 255, 0], 54);
  bmp24.set([0, 0, 255, 255, 255, 255], 62);
  const decoded24 = decodeBmpRgba(bmp24);
  assert.deepEqual([...decoded24.rgba], [
    255, 0, 0, 255,    255, 255, 255, 255,
    0, 0, 255, 255,    0, 255, 0, 255,
  ]);

  // 2×2 8-bit top-down BMP with 2-entry palette.
  const bmp8 = new Uint8Array(54 + 8 + 8);
  const v8 = new DataView(bmp8.buffer);
  bmp8[0] = 0x42; bmp8[1] = 0x4d;
  v8.setUint32(2, bmp8.length, true);
  v8.setUint32(10, 62, true);
  v8.setUint32(14, 40, true);
  v8.setInt32(18, 2, true);
  v8.setInt32(22, -2, true);
  v8.setUint16(26, 1, true);
  v8.setUint16(28, 8, true);
  v8.setUint32(46, 2, true);
  bmp8.set([10, 20, 30, 0, 40, 50, 60, 0], 54);
  bmp8[62] = 0; bmp8[63] = 1;
  bmp8[66] = 1; bmp8[67] = 0;
  const decoded8 = decodeBmpRgba(bmp8);
  assert.deepEqual([...decoded8.rgba], [
    30, 20, 10, 255,   60, 50, 40, 255,
    60, 50, 40, 255,   30, 20, 10, 255,
  ]);
  assert.throws(() => decodeBmpRgba(new Uint8Array(10)), /truncated/i);

  // Tiled wallpaper mode repeats cleanly at both 1× and 2× outputScale.
  const tile = { width: 2, height: 2, rgba: decoded8.rgba };
  const tiled = compositeSceneFrame({
    width: 4,
    height: 4,
    background: "tile",
    wallpaper: tile,
    layers: [],
    outputScale: 2,
  });
  assert.equal(tiled.width, 8);
  assert.equal(tiled.height, 8);
  assert.deepEqual([...tiled.rgba.slice(0, 4)], [30, 20, 10, 255]);
  assert.deepEqual([...tiled.rgba.slice(4, 8)], [30, 20, 10, 255]);
  assert.deepEqual([...tiled.rgba.slice(8, 12)], [60, 50, 40, 255]);

  // Playscene mode composites cleanly into a reusable output buffer.
  const roomRgba = new Uint8ClampedArray(16 * 12 * 4);
  for (let i = 0; i < roomRgba.length; i += 4) roomRgba.set([200, 200, 200, 255], i);
  const roomBg = { width: 16, height: 12, rgba: roomRgba };
  const reused = new Uint8ClampedArray(16 * 12 * 4);
  const comp = compositeSceneFrame({
    width: 16,
    height: 12,
    background: "playscene",
    bgImage: roomBg,
    layers: [],
    out: reused,
  });
  assert.equal(comp.rgba, reused);
  assert.deepEqual([...reused.slice(0, 4)], [200, 200, 200, 255]);

  // Mixed-canvas scene with heterogeneous 3D actors and a shadowless 2D sprite toy aligns bounds and hit-testing.
  const makeSprite = (w, h, rgb, withShadow) => {
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) rgba.set([...rgb, 255], i * 4);
    return {
      width: w,
      height: h,
      rgba,
      origin: { x: 0, y: 0 },
      shadow: withShadow ? { cx: w / 2, cy: h, rx: Math.max(2, w / 2), ry: 2 } : null,
    };
  };
  const mixedLayers = [
    { id: 10, shots: [makeSprite(6, 8, [210, 80, 40], true)], bounds: { left: 0, top: 0, right: 6, bottom: 8 }, x: 0, y: 0, scale: 1 },
    { id: 11, shots: [makeSprite(8, 12, [40, 150, 220], true)], bounds: { left: 0, top: 0, right: 8, bottom: 12 }, x: 18, y: 0, scale: 1 },
    { id: 12, shots: [makeSprite(4, 4, [240, 200, 30], false)], bounds: { left: 0, top: 0, right: 4, bottom: 4 }, x: 32, y: 0, scale: 1 },
  ];
  const mixedBounds = computeAutoSceneBounds(mixedLayers, { shadow: true, padding: 2 });
  assert.ok(mixedBounds.width >= 38 && mixedBounds.height >= 16);
  const mixedFrame = compositeSceneFrame({
    width: mixedBounds.width,
    height: mixedBounds.height,
    originX: mixedBounds.left,
    originY: mixedBounds.top,
    background: "transparent",
    layers: mixedLayers,
    frameIndex: 0,
    shadow: true,
    outputScale: 1,
  });
  for (const box of mixedFrame.hitBoxes) {
    assert.equal(hitTestPet(mixedFrame.hitBoxes, box.shotLeft + 1, box.shotTop + 1), box.id);
  }
});

test("CLZ clothing parser, [Adjust Clothing] blending, and 17-slot conflicts follow native rules", () => {
  const clz = [
    "[Flat Clothing]",
    "Sock_FrontL",
    "stripe.bmp 0 64 64",
    "end",
    "#2.A",
    "14, 35, 39, 0, -1, 4, 0, 0",
    "#1",
    "24, 45, 49, 1, 2, 3, 0, 0",
    "##",
    "end",
    "#2.A",
    "14, 40, 0, 1, 0, 25, 29, 2, 1, 0, -1, 1",
    "#1",
    "24, 40, 0, 1, 0, 25, 29, 3, -1, 0, -1, 0",
    "##",
    "end",
    "end",
    "Sock_FrontR",
    "end",
    "15, 35, 39, 0, -1, 4, 0, -1",
    "end",
    "end",
    "end",
    "",
    "99, 99, 99 ; stray line after blank terminator must be ignored",
    "",
    "[Add Clothing]",
    "Hat",
    "end",
    "256, 256, 40, 2, 1",
    "#2.A",
    "26, 0, -20, 0, 15, -1, 0, -1, -1, 30, -1",
    "#1",
    "12, 0, -15, 0, 15, -1, 0, -1, -1, 28, -1",
    "##",
    "0, 0, -10, 0, 25, -1, 0, -1, -1, 20, -1",
    "0, 0, -30, 0, 35, -1, 0, -1, -1, 10, -1",
    "end",
    "0, 1, 0, -1, 244, 244, 100, 100",
    "1, 2, 0, -1, 244, 244, 100, 100",
    "end",
    "1, 26",
    "end",
    "",
    "0, 99 ; stray remap after blank terminator must be ignored",
  ].join("\r\n");

  const dog = parseClzClothing(clz, "dog");
  assert.equal(dog.flat.length, 2);
  assert.equal(dog.flat[0].parts[0].ball, 14);
  assert.equal(dog.flat[0].parts[0].paintballs[0].fuzz, 2);
  assert.equal(dog.flat[0].parts[0].paintballs[0].outline, 1);
  assert.equal(dog.flat[0].parts[0].paintballs[0].project, true);
  assert.equal(dog.added.length, 1);
  assert.equal(dog.added[0].balls[0].parent, 26);
  assert.equal(dog.added[0].numPetBalls, 2);
  assert.equal(dog.added[0].numPetLines, 1);
  assert.deepEqual(dog.added[0].remaps, [{ ball: 1, petBall: 26 }]);

  const cat = parseClzClothing(clz, "cat");
  assert.equal(cat.flat[0].parts[0].ball, 24);
  assert.equal(cat.flat[0].parts[0].paintballs[0].fuzz, 3);
  assert.equal(cat.flat[0].parts[0].paintballs[0].outline, -1);
  assert.equal(cat.flat[0].parts[0].paintballs[0].project, false);
  assert.equal(cat.added[0].balls[0].parent, 12);

  const adultAdj = parseAdjustClothing(new Map([["adjust clothing", ["Hat, 10, -20, 0, 1.2"]]]));
  const juvAdj = parseAdjustClothing(new Map([["adjust clothing", ["Hat, 0, 0, 0, 0.8"]]]));
  assert.equal(adultAdj[8].active, true);
  const mid = blendAdjustClothing(adultAdj, juvAdj, 57);
  assert.ok(mid[8].x > 0 && mid[8].x < 10);
  assert.ok(mid[8].scale > 0.8 && mid[8].scale < 1.2);

  const slots = new Map([
    ["hatA", [8]],
    ["hatB", [8]],
    ["pants", [2]],
    ["hindSocks", [5, 6]],
    ["longPants", [17]],
  ]);
  const slotsOf = id => slots.get(id) ?? [];
  let worn = [];
  worn = toggleWornGarment(worn, "hatA", slotsOf);
  worn = toggleWornGarment(worn, "pants", slotsOf);
  worn = toggleWornGarment(worn, "hindSocks", slotsOf);
  assert.deepEqual(worn, ["hatA", "pants", "hindSocks"]);
  // Equipping a second hat replaces only the hat; Pant_Long replaces both pants and hind socks.
  worn = toggleWornGarment(worn, "hatB", slotsOf);
  assert.deepEqual(worn, ["pants", "hindSocks", "hatB"]);
  worn = toggleWornGarment(worn, "longPants", slotsOf);
  assert.deepEqual(worn, ["hatB", "longPants"]);
  // Equipping pants takes off Pant_Long; toggling off removes the item.
  worn = toggleWornGarment(worn, "pants", slotsOf);
  assert.deepEqual(worn, ["hatB", "pants"]);
  worn = toggleWornGarment(worn, "pants", slotsOf);
  assert.deepEqual(worn, ["hatB"]);
});

test("applyClothingToBody resolves negative and out-of-range ball, paint, and line colors and outline modes", () => {
  const palette = Array.from({ length: 256 }, (_, idx) => {
    const c = idx.toString(16).padStart(2, "0");
    return `#${c}${c}${c}`;
  });
  palette[0] = "#ffffff";
  palette[32] = "#224466";
  palette[109] = "#885522";
  palette[139] = "#cc2233";
  palette[244] = "#111111";
  palette[245] = "#fefefe";

  const baseBalls = Array.from({ length: 67 }, () => ({
    colorIndex: 35,
    color: palette[35],
    outlineColorIndex: -1,
    outlineColor: null,
    fuzz: 0,
    outline: -1,
    texture: -1,
    radius: 10,
    visible: true,
    omitted: false,
    noTextureRotate: false,
  }));
  const baseModel = {
    baseBallCount: 67,
    palette,
    balls: baseBalls,
    lines: [
      {
        start: 0,
        end: 1,
        fuzz: 0,
        textureBall: 0,
        colorIndex: -1,
        color: palette[35],
        leftColor: null,
        rightColor: null,
        startWidth: 1,
        endWidth: 1,
        drawAfter: false,
        extra: [],
      },
      {
        start: 1,
        end: 3,
        fuzz: 0,
        textureBall: 1,
        colorIndex: -1,
        color: palette[35],
        leftColor: null,
        rightColor: null,
        startWidth: 1,
        endWidth: 1,
        drawAfter: false,
        extra: [],
      },
    ],
    paintballs: [],
    scales: { points: 180, balls: 180 },
    head: { percent: 100, balance: 0, sizeOffsets: new Array(67).fill(0) },
    feet: { percent: 100, balance: 0, sizeOffsets: new Array(67).fill(0) },
    sizing: { baseSizes: new Array(67).fill(20), sizeOffsets: new Array(67).fill(0) },
    headRotation: { pivot: 24, balls: [24] },
    attachments: { balls: [], lines: [], paintballs: [] },
  };

  // Exercises drawn outlines with outCol=-1 (outline 1 and -2), out-of-range ball fill/outline modes,
  // zero-vector and out-of-range paintballs, and line color/outline edge cases.
  const clzBytes = new TextEncoder().encode([
    "[Flat Clothing]",
    "Pant",
    "end",
    "#1",
    "41, 109, -1, 0, 1, 0, 0, -1",
    "0, 139, -1, 4, -2, 17, 0, -1",
    "1, -1, 300, 0, -4, 0, 0, 0",
    "3, 300, -3, 0, -9, 0, 0, 0",
    "##",
    "end",
    "41, 40, 0, 0, 0, 25, -1, 0, -1, 0, -1, 1",
    "41, 45, 0, 1, 0, -1, -1, 1, -9, 99, 0, 1",
    "end",
    "0, 1, 0, 300, 0, -1, 80, 80",
    "1, 3, 0, 25, 244, 244, 90, 90, 9",
    "end",
    "",
    "[Add Clothing]",
    "Hat",
    "end",
    "180, 180, 20",
    "#1",
    "24, 0, -10, 0, -1, -1, 0, -1, 1, 16, 0",
    "0, 0, -8, 0, 35, -1, 0, -1, -4, 12, -1",
    "##",
    "end",
    "0, 1, 0, 300, 0, -2, 100, 100, 7",
    "end",
    "end",
  ].join("\r\n"));

  const dressed = applyClothingToBody(baseModel, {
    species: "cat",
    age: 100,
    garments: [{ clzBytes, bitmaps: new Map() }],
    textureSources: new Map(),
    resolveBitmap: () => null,
    originalPalette: palette,
  });

  // Ball 41 (outline 1, outCol -1) and ball 0 (outline -2, outCol -1) map edge color -1 to palette[0].
  assert.equal(dressed.balls[41].outline, 1);
  assert.equal(dressed.balls[41].outlineColor, palette[0]);
  assert.doesNotThrow(() => nativeBallMaterial(dressed.balls[41].outline, dressed.balls[41].outlineColor, palette));

  assert.equal(dressed.balls[0].outline, -2);
  assert.equal(dressed.balls[0].outlineColor, palette[0]);
  assert.doesNotThrow(() => nativeBallMaterial(dressed.balls[0].outline, dressed.balls[0].outlineColor, palette));

  // Out-of-range ball colors clamp into 0..255 with texture cleared, and outline -4/-9 normalize to -1/1.
  assert.equal(dressed.balls[1].colorIndex, 0);
  assert.equal(dressed.balls[1].texture, -1);
  assert.equal(dressed.balls[1].outline, -1);
  assert.equal(dressed.balls[1].outlineColor, null);
  assert.equal(dressed.balls[3].colorIndex, 0);
  assert.equal(dressed.balls[3].outline, 1);
  assert.equal(dressed.balls[3].outlineColor, palette[32]);

  // Projected zero-direction paintball is skipped; remaining paintball clamps outline to -4, colorGroup to -1, and fill -1 to 245.
  assert.equal(dressed.paintballs.length, 1);
  const mark = dressed.paintballs[0];
  assert.equal(mark.colorIndex, 245);
  assert.equal(mark.outline, -4);
  assert.equal(mark.outlineColor, null);
  assert.equal(mark.colorGroup, -1);
  assert.equal(mark.texture, -1);
  assert.doesNotThrow(() => validateClippedMaterial(mark, true));

  // Unprojected zero-direction paintballs (column 12 = 0) are preserved centered on the clothed ball.
  const unprojectedZeroClz = new TextEncoder().encode(
    new TextDecoder().decode(clzBytes).replace(
      "41, 40, 0, 0, 0, 25, -1, 0, -1, 0, -1, 1",
      "41, 20, 0, 0, 0, 245, -1, 0, -1, -1, -1, 0",
    ),
  );
  const dressedCentered = applyClothingToBody(baseModel, {
    species: "cat",
    age: 100,
    garments: [{ clzBytes: unprojectedZeroClz, bitmaps: new Map() }],
    textureSources: new Map(),
    resolveBitmap: () => null,
    originalPalette: palette,
  });
  assert.equal(dressedCentered.paintballs.length, 2);
  assert.deepEqual(dressedCentered.paintballs[0].direction, [0, 0, 0]);
  assert.equal(dressedCentered.paintballs[0].project, false);

  // Line leftColor=0 aliases to 244, fill=300 clamps to 0, and non-standard outline mode hides line width.
  assert.equal(dressed.lines[0].colorIndex, 0);
  assert.equal(dressed.lines[0].leftColor, palette[244]);
  assert.equal(dressed.lines[0].rightColor, null);
  assert.equal(dressed.lines[1].startWidth, 0);
  assert.equal(dressed.lines[1].endWidth, 0);
  assert.deepEqual(dressed.lines[1].extra, [-1]);

  // Added balls and lines follow the same normalization.
  assert.equal(dressed.attachments.balls.length, 2);
  const [added0, added1] = dressed.attachments.balls;
  assert.equal(added0.colorIndex, 0);
  assert.equal(added0.texture, -1);
  assert.equal(added0.outline, 1);
  assert.equal(added0.outlineColor, palette[0]);
  assert.doesNotThrow(() => nativeBallMaterial(added0.outline, added0.outlineColor, palette));
  assert.equal(added1.outline, -1);
  assert.equal(added1.outlineColor, null);
  assert.equal(dressed.attachments.lines.length, 1);
  assert.equal(dressed.attachments.lines[0].colorIndex, 0);
  assert.equal(dressed.attachments.lines[0].leftColor, palette[244]);
  assert.equal(dressed.attachments.lines[0].rightColor, null);
  assert.equal(dressed.attachments.lines[0].startWidth, 0);
  assert.deepEqual(dressed.attachments.lines[0].extra, [-1]);
});

test("SPR frame decoder, room prop composition, Circus fixtures, and foreground layers work accurately", () => {
  function buildSingleFrameSpr(groupName, { x, y, width, height, mode, bits, runBytes }) {
    const nameBytes = [...groupName].map(c => c.charCodeAt(0));
    const headerSize = nameBytes.length + 2 + 8 + 24 + 4;
    const frameChunk = mode === 5 ? 0 : 4 + runBytes.length;
    const total = 8 + headerSize + frameChunk;
    const out = new Uint8Array(total);
    const v = new DataView(out.buffer);
    v.setUint32(0, 1, true);
    v.setUint32(4, 0, true);
    let at = 8;
    out[at++] = nameBytes.length;
    out.set(nameBytes, at);
    at += nameBytes.length + 1;
    v.setUint32(at, bits, true);
    v.setUint32(at + 4, 1, true);
    const rec = at + 8;
    v.setInt16(rec, x, true);
    v.setInt16(rec + 2, y, true);
    v.setUint16(rec + 8, height, true);
    v.setUint16(rec + 10, width, true);
    v.setUint32(rec + 12, 0, true);
    v.setUint32(rec + 20, mode, true);
    const pay = rec + 24 + 4;
    v.setUint32(pay - 4, frameChunk, true);
    if (mode !== 5) {
      v.setUint32(pay, frameChunk, true);
      out.set(runBytes, pay + 4);
    }
    return out;
  }

  // Mode 1 (8-bit indexed): 1 transparent pixel, 1 index-1 pixel (RGB 10, 20, 30).
  const pal = new Uint8Array(1024);
  pal.set([30, 20, 10, 0], 4);
  const spr1 = buildSingleFrameSpr("TestA", { x: 2, y: 3, width: 2, height: 1, mode: 1, bits: 8, runBytes: [0x81, 0x01, 1] });
  const f1 = decodeSpriteFrame(spr1, "TestA", 0, pal);
  assert.deepEqual([f1.x, f1.y, f1.width, f1.height], [2, 3, 2, 1]);
  assert.deepEqual([...f1.rgba], [0, 0, 0, 0, 10, 20, 30, 255]);

  // Mode 3 (24-bit BGR + 2-bit alpha): 1 pixel at alpha=85 (op=1) BGR=(90, 60, 30), 1 pixel at alpha=255 (op=3) BGR=(15, 25, 35).
  const spr3 = buildSingleFrameSpr("TubFrontStill", {
    x: 1, y: 1, width: 2, height: 1, mode: 3, bits: 32,
    runBytes: [(1 << 6) | 1, 90, 60, 30, (3 << 6) | 1, 15, 25, 35],
  });
  const f3 = decodeSpriteFrame(spr3, "TubFrontStill", 0);
  assert.deepEqual([...f3.rgba], [30, 60, 90, 85, 35, 25, 15, 255]);

  // Mode 5 empty frame decodes cleanly as 0x0.
  const spr5 = buildSingleFrameSpr("Empty", { x: 0, y: 0, width: 0, height: 0, mode: 5, bits: 32, runBytes: [] });
  const f5 = decodeSpriteFrame(spr5, "Empty", 0);
  assert.equal(f5.width, 0);

  // Salon places BATHTUBFRONT into foregroundRgba so compositeSceneFrame draws it over pets.
  const baseRgba = new Uint8ClampedArray(6 * 4 * 4);
  for (let i = 0; i < baseRgba.length; i += 4) baseRgba.set([100, 100, 100, 255], i);
  const composed = composeRoomProps({
    set: "petz5",
    id: "salon",
    variant: "day",
    baseRgba,
    width: 6,
    height: 4,
    getSpriteBytes: name => (name === "BATHTUBFRONT" ? spr3 : null),
  });
  assert.ok(composed.foregroundRgba instanceof Uint8ClampedArray);
  const petShot = {
    width: 4,
    height: 3,
    rgba: (() => {
      const a = new Uint8ClampedArray(4 * 3 * 4);
      for (let i = 0; i < a.length; i += 4) a.set([240, 240, 240, 255], i);
      return a;
    })(),
    origin: { x: 0, y: 0 },
  };
  const scene = compositeSceneFrame({
    width: 6,
    height: 4,
    background: "playscene",
    bgImage: { width: 6, height: 4, rgba: composed.rgba },
    bgForeground: { width: 6, height: 4, rgba: composed.foregroundRgba },
    layers: [{ id: 1, shots: [petShot], bounds: { left: 0, top: 0, right: 4, bottom: 3 }, x: 2, y: 3, scale: 1 }],
  });
  // Pixel (2, 1) is opaque foreground (35, 25, 15) drawn IN FRONT OF the white pet (240, 240, 240).
  assert.deepEqual([...scene.rgba.slice((1 * 6 + 2) * 4, (1 * 6 + 2) * 4 + 4)], [35, 25, 15, 255]);
  // Pixel (1, 1) blends 1/3 foreground (30, 60, 90) over 2/3 white pet (240, 240, 240).
  assert.deepEqual([...scene.rgba.slice((1 * 6 + 1) * 4, (1 * 6 + 1) * 4 + 4)], [170, 180, 190, 255]);

  // Circus fixtures switch cleanly across One-Man Band & Cannon (9), Balloon Machine & Cannon (5),
  // One-Man Band only (8), Balloon Machine only (4), Cannon only (1), and None (0).
  assert.deepEqual(CIRCUS_FIXTURES.map(f => f.id), [
    "band",
    "machine",
    "band-only",
    "machine-only",
    "cannon",
    "none",
  ]);
  assert.equal(roomPropSpecs("petz5", "circus", "day", "band").length, 9);
  assert.equal(roomPropSpecs("petz5", "circus", "day", "machine").length, 5);
  assert.equal(roomPropSpecs("petz5", "circus", "day", "band-only").length, 8);
  assert.equal(roomPropSpecs("petz5", "circus", "day", "machine-only").length, 4);
  assert.deepEqual(
    roomPropSpecs("petz5", "circus", "day", "cannon").map(s => s.spr),
    ["CNON_C1"],
  );
  assert.equal(roomPropSpecs("petz5", "circus", "day", "none").length, 0);
  assert.equal(roomPropSpecs("petz4", "Gypsy Circus", "day", "band").length, 9);
  assert.equal(roomPropSpecs("petz4", "Gypsy Circus", "day", "machine").length, 5);
  assert.equal(roomPropSpecs("petz4", "Gypsy Circus", "day", "cannon").length, 1);
  assert.equal(roomPropSpecs("petz4", "Gypsy Circus", "day", "none").length, 0);
});

test("inspectUploadedCloth reads a PE32 .clo module with CLZ and string table resources", () => {
  function buildMinimalPe32Clo(clzText, displayName) {
    const clzBytes = new TextEncoder().encode(clzText);
    // RT_STRING block 63 covers IDs 992..1007; put displayName at slot 9 (ID 1001).
    const strChunks = [];
    for (let slot = 0; slot < 16; slot++) {
      const s = slot === 9 ? displayName : "";
      const buf = new Uint8Array(2 + s.length * 2);
      new DataView(buf.buffer).setUint16(0, s.length, true);
      for (let i = 0; i < s.length; i++) new DataView(buf.buffer).setUint16(2 + i * 2, s.charCodeAt(i), true);
      strChunks.push(buf);
    }
    const strBytes = new Uint8Array(strChunks.reduce((n, b) => n + b.length, 0));
    let sp = 0;
    for (const chunk of strChunks) { strBytes.set(chunk, sp); sp += chunk.length; }

    // Build .rsrc section starting at RVA 0x1000, file offset 0x200.
    const rsrcRva = 0x1000;
    const rsrcOff = 0x200;
    const encUtf16 = text => {
      const b = new Uint8Array(2 + text.length * 2);
      const v = new DataView(b.buffer);
      v.setUint16(0, text.length, true);
      for (let i = 0; i < text.length; i++) v.setUint16(2 + i * 2, text.charCodeAt(i), true);
      return b;
    };
    const typeName = encUtf16("CLZ");
    const itemName = encUtf16("TESTHAT");

    // Layout inside .rsrc:
    // 0x000: root dir (16 + 2*8 = 32 bytes: 1 named "CLZ", 1 id 6)
    // 0x020: type "CLZ" dir (16 + 8 = 24 bytes: 1 named "TESTHAT")
    // 0x038: name "TESTHAT" dir (16 + 8 = 24 bytes: 1 id 1033)
    // 0x050: type 6 dir (16 + 8 = 24 bytes: 1 id 63)
    // 0x068: name 63 dir (16 + 8 = 24 bytes: 1 id 1033)
    // 0x080: leaf CLZ (16 bytes)
    // 0x090: leaf STR (16 bytes)
    // 0x0A0: typeName ("CLZ"), then itemName ("TESTHAT"), then data payloads
    const typeNameOff = 0xa0;
    const itemNameOff = typeNameOff + ((typeName.length + 3) & ~3);
    const clzDataOff = itemNameOff + ((itemName.length + 3) & ~3);
    const strDataOff = clzDataOff + ((clzBytes.length + 3) & ~3);
    const rsrcSize = (strDataOff + strBytes.length + 0x1ff) & ~0x1ff;

    const pe = new Uint8Array(rsrcOff + rsrcSize);
    const v = new DataView(pe.buffer);
    // DOS + PE header at 0x80
    v.setUint16(0, 0x5a4d, true);
    v.setUint32(60, 0x80, true);
    v.setUint32(0x80, 0x4550, true);
    v.setUint16(0x84, 0x14c, true);
    v.setUint16(0x86, 1, true); // 1 section
    v.setUint16(0x94, 0xe0, true); // optional header size
    const opt = 0x98;
    v.setUint16(opt, 0x10b, true);
    v.setUint32(opt + 92, 16, true); // NumberOfRvaAndSizes
    v.setUint32(opt + 96 + 2 * 8, rsrcRva, true); // Resource directory RVA
    v.setUint32(opt + 100 + 2 * 8, rsrcSize, true);
    // Section header for ".rsrc" at opt + 0xe0 = 0x178
    const sec = opt + 0xe0;
    pe.set([0x2e, 0x72, 0x73, 0x72, 0x63], sec); // ".rsrc"
    v.setUint32(sec + 8, rsrcSize, true);
    v.setUint32(sec + 12, rsrcRva, true);
    v.setUint32(sec + 16, rsrcSize, true);
    v.setUint32(sec + 20, rsrcOff, true);

    const writeDir = (rel, named, ids) => {
      const a = rsrcOff + rel;
      v.setUint16(a + 12, named.length, true);
      v.setUint16(a + 14, ids.length, true);
      let p = a + 16;
      for (const [k, val] of [...named, ...ids]) {
        v.setUint32(p, k >>> 0, true);
        v.setUint32(p + 4, val >>> 0, true);
        p += 8;
      }
    };
    writeDir(0x00, [[0x80000000 | typeNameOff, 0x80000020]], [[6, 0x80000050]]);
    writeDir(0x20, [[0x80000000 | itemNameOff, 0x80000038]], []);
    writeDir(0x38, [], [[1033, 0x80]]);
    writeDir(0x50, [], [[63, 0x80000068]]);
    writeDir(0x68, [], [[1033, 0x90]]);

    v.setUint32(rsrcOff + 0x80, rsrcRva + clzDataOff, true);
    v.setUint32(rsrcOff + 0x84, clzBytes.length, true);
    v.setUint32(rsrcOff + 0x90, rsrcRva + strDataOff, true);
    v.setUint32(rsrcOff + 0x94, strBytes.length, true);

    pe.set(typeName, rsrcOff + typeNameOff);
    pe.set(itemName, rsrcOff + itemNameOff);
    pe.set(clzBytes, rsrcOff + clzDataOff);
    pe.set(strBytes, rsrcOff + strDataOff);
    return pe;
  }

  const clz = "[Add Clothing]\r\nHat\r\nend\r\n256, 256, 40\r\n#2.A\r\n52, 0, -25, 0, 15, -1, 0, -1, -1, 28, -1\r\n#1\r\n24, 0, -20, 0, 15, -1, 0, -1, -1, 26, -1\r\n##\r\nend\r\nend\r\nend\r\n";
  const pe = buildMinimalPe32Clo(clz, "Party Hat");
  const item = inspectUploadedCloth(pe, "party.clo");
  assert.equal(item.name, "Party Hat");
  assert.equal(item.category, "hats");
  assert.deepEqual(item.slots, [8]);
  assert.equal(item.clzName, "TESTHAT");
  assert.throws(() => inspectUploadedCloth(new Uint8Array(64), "bad.clo"));
});

test("compositeSceneFrame supports independent per-pet frame offsets and paused holds", () => {
  const solidShot = (r, g, b) => {
    const rgba = new Uint8ClampedArray(2 * 2 * 4);
    for (let i = 0; i < 4; i++) rgba.set([r, g, b, 255], i * 4);
    return { width: 2, height: 2, rgba, origin: { x: 0, y: 0 } };
  };
  const pet1 = {
    id: 1,
    shots: [solidShot(200, 10, 10), solidShot(10, 200, 10), solidShot(10, 10, 200)],
    bounds: { left: 0, top: 0, right: 2, bottom: 2 },
    x: 2,
    y: 4,
    scale: 1,
    frameOffset: 1,
    paused: true,
  };
  const pet2 = {
    id: 2,
    shots: [solidShot(240, 200, 0), solidShot(0, 200, 240)],
    bounds: { left: 0, top: 0, right: 2, bottom: 2 },
    x: 6,
    y: 4,
    scale: 1,
    frameOffset: 1,
    paused: false,
  };

  // On scene frame 0: pet1 is paused at frame 1 (green), pet2 starts at offset 1 (cyan).
  const f0 = compositeSceneFrame({ width: 8, height: 6, background: "transparent", layers: [pet1, pet2], frameIndex: 0 });
  const px = (frame, x, y) => [...frame.rgba.slice((y * 8 + x) * 4, (y * 8 + x) * 4 + 4)];
  assert.deepEqual(px(f0, 1, 2), [10, 200, 10, 255]);
  assert.deepEqual(px(f0, 5, 2), [0, 200, 240, 255]);

  // On scene frame 1: pet1 stays paused on frame 1 (green), while pet2 advances to frame (1+1)%2 = 0 (yellow).
  const f1 = compositeSceneFrame({ width: 8, height: 6, background: "transparent", layers: [pet1, pet2], frameIndex: 1 });
  assert.deepEqual(px(f1, 1, 2), [10, 200, 10, 255]);
  assert.deepEqual(px(f1, 5, 2), [240, 200, 0, 255]);
});

test("Paint box handles support downscaling, edge stretching, and full 360-degree rotation across bounds, compositing, and hit-testing", () => {
  assert.equal(IMAGE_LIMITS.minPetScale, 0.1);
  assert.equal(IMAGE_LIMITS.maxPetScale, 6);
  assert.equal(clampPetScale(0.02), 0.1);
  assert.equal(clampPetScale(9), 6);
  assert.equal(normalizeRotation(270), -90);
  assert.equal(normalizeRotation(-270), 90);
  assert.equal(normalizeRotation(180), 180);
  assert.equal(normalizeRotation(360), 0);

  // Build an asymmetric 10x4 bar (red on left half, blue on right half) to verify orientation after rotation.
  const barRgba = new Uint8ClampedArray(10 * 4 * 4);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 10; x++) {
      const rgb = x < 5 ? [220, 20, 20, 255] : [20, 60, 220, 255];
      barRgba.set(rgb, (y * 10 + x) * 4);
    }
  }
  const barShot = { width: 10, height: 4, rgba: barRgba, origin: { x: 0, y: 0 }, shadow: { cx: 5, cy: 4, rx: 4, ry: 1 } };
  const barBounds = { left: 0, top: 0, right: 10, bottom: 4 };

  // 1. Uniform downscale to 0.2x shrinks 10x4 -> 2x1.
  const tinyLayer = { id: 1, shots: [barShot], bounds: barBounds, x: 10, y: 10, scaleX: 0.2, scaleY: 0.2, rotation: 0 };
  const tinyComp = compositeSceneFrame({ width: 20, height: 20, layers: [tinyLayer] });
  assert.equal(tinyComp.hitBoxes[0].width, 2);
  assert.equal(tinyComp.hitBoxes[0].height, 1);

  // 2. Non-uniform Paint stretch (scaleX = 2, scaleY = 0.5) turns 10x4 -> 20x2.
  const stretchedLayer = { id: 2, shots: [barShot], bounds: barBounds, x: 20, y: 12, scaleX: 2, scaleY: 0.5, rotation: 0 };
  const stretchedBounds = computeAutoSceneBounds([stretchedLayer], { padding: 0 });
  assert.equal(stretchedBounds.width, 20);
  assert.equal(stretchedBounds.height, 2);

  // 3. 90-degree clockwise rotation turns horizontal 10x4 bar (left=red, right=blue) into vertical ~4x10 bar (top=red, bottom=blue).
  const rot90Layer = { id: 3, shots: [barShot], bounds: barBounds, x: 20, y: 17, scaleX: 1, scaleY: 1, rotation: 90 };
  const rot90Bounds = computeAutoSceneBounds([rot90Layer], { shadow: true, padding: 2 });
  assert.ok(rot90Bounds.height > rot90Bounds.width, `Expected vertical bounds after 90° rotation: ${JSON.stringify(rot90Bounds)}`);
  const rot90Comp = compositeSceneFrame({
    width: 40,
    height: 40,
    layers: [rot90Layer],
    shadow: true,
    shadowMode: "alpha",
  });
  const px40 = (x, y) => [...rot90Comp.rgba.slice((y * 40 + x) * 4, (y * 40 + x) * 4 + 4)];
  // Center is cx=20, cy=17 - 4/2 = 15; top end (20, 12) is red, bottom end (20, 18) is blue.
  assert.deepEqual(px40(20, 12), [220, 20, 20, 255]);
  assert.deepEqual(px40(20, 18), [20, 60, 220, 255]);
  assert.equal(hitTestPet(rot90Comp.hitBoxes, 20, 12), 3);
  assert.equal(hitTestPet(rot90Comp.hitBoxes, 20, 18), 3);
  assert.equal(hitTestPet(rot90Comp.hitBoxes, 13, 15), null);

  // 4. 180-degree rotation flips left/right (left=blue, right=red) and diagonal 45/-135 expand auto-bounds cleanly without clipping.
  const rot180Layer = { id: 4, shots: [barShot], bounds: barBounds, x: 20, y: 17, scaleX: 1, scaleY: 1, rotation: 180 };
  const rot180Comp = compositeSceneFrame({ width: 40, height: 40, layers: [rot180Layer] });
  assert.deepEqual([...rot180Comp.rgba.slice((15 * 40 + 17) * 4, (15 * 40 + 17) * 4 + 4)], [20, 60, 220, 255]);
  assert.deepEqual([...rot180Comp.rgba.slice((15 * 40 + 22) * 4, (15 * 40 + 22) * 4 + 4)], [220, 20, 20, 255]);

  // 4b. Horizontal flip (flipX) mirrors asymmetric pixels, shot origin within bounds, hit-testing, and rotated composition.
  const asymBounds = { left: 0, top: 0, right: 16, bottom: 4 };
  const asymShot = { width: 10, height: 4, rgba: barRgba, origin: { x: 0, y: 0 }, shadow: { cx: 3, cy: 4, rx: 3, ry: 1 } };
  // Unflipped: shot sits at [12..22) around x=20 (boxLeft = 20 - 8 = 12), left half [12..17) is red, right half [17..22) is blue.
  // Flipped (flipX=true): shot mirrors to [18..28), left half [18..23) is blue, right half [23..28) is red!
  const bgUnderLayer = { id: 9, shots: [barShot], bounds: barBounds, x: 15, y: 17, scaleX: 1, scaleY: 1, rotation: 0 };
  const flippedLayer = { id: 6, shots: [asymShot], bounds: asymBounds, x: 20, y: 17, scaleX: 1, scaleY: 1, rotation: 0, flipX: true };
  const flippedComp = compositeSceneFrame({ width: 40, height: 40, layers: [bgUnderLayer, flippedLayer], shadow: true });
  assert.deepEqual([...flippedComp.rgba.slice((15 * 40 + 19) * 4, (15 * 40 + 19) * 4 + 4)], [20, 60, 220, 255]);
  assert.deepEqual([...flippedComp.rgba.slice((15 * 40 + 26) * 4, (15 * 40 + 26) * 4 + 4)], [220, 20, 20, 255]);
  assert.equal(hitTestPet(flippedComp.hitBoxes, 26, 15), 6);
  // At x=14 (inside flippedLayer's outer bounds [12..28) where flipped shot [18..28) is empty), opaque bgUnderLayer wins!
  assert.equal(hitTestPet(flippedComp.hitBoxes, 14, 15), 9);
  assert.equal(hitTestPet(flippedComp.hitBoxes, 5, 15), null);

  // Flipped + 90-degree clockwise rotation mirrors local X before rotating (top becomes blue, bottom becomes red).
  const flipRot90 = compositeSceneFrame({
    width: 40,
    height: 40,
    layers: [{ id: 7, shots: [barShot], bounds: barBounds, x: 20, y: 17, scaleX: 1, scaleY: 1, rotation: 90, flipX: true }],
  });
  assert.deepEqual([...flipRot90.rgba.slice((12 * 40 + 20) * 4, (12 * 40 + 20) * 4 + 4)], [20, 60, 220, 255]);
  assert.deepEqual([...flipRot90.rgba.slice((18 * 40 + 20) * 4, (18 * 40 + 20) * 4 + 4)], [220, 20, 20, 255]);

  for (const angle of [45, -45, 135, -135]) {
    const diagLayer = { id: 5, shots: [barShot], bounds: barBounds, x: 0, y: 0, scaleX: 1.5, scaleY: 1, rotation: angle };
    const diagBounds = computeAutoSceneBounds([diagLayer], { padding: 2 });
    const diagComp = compositeSceneFrame({
      width: diagBounds.width,
      height: diagBounds.height,
      originX: diagBounds.left,
      originY: diagBounds.top,
      layers: [diagLayer],
    });
    let opaqueCount = 0;
    for (let i = 3; i < diagComp.rgba.length; i += 4) {
      if (diagComp.rgba[i] === 255) opaqueCount++;
    }
    assert.ok(opaqueCount >= 40, `Expected unclipped rotated pixels at ${angle}° (got ${opaqueCount})`);
  }

  // 5. Handle geometry, hit-testing, opposite-pinned corner/edge resizing, and 360-degree angle snapping.
  const box = rot90Comp.hitBoxes[0];
  const geom = selectionBoxHandles(box, { stemLength: 16 });
  assert.equal(geom.handles.length, 9);
  const rotHandle = geom.handles.find(h => h.id === "rotate");
  assert.equal(hitTestSelectionHandle(box, rotHandle.x, rotHandle.y, { stemLength: 16 })?.id, "rotate");
  const seHandle = geom.handles.find(h => h.id === "se");
  assert.equal(hitTestSelectionHandle(box, seHandle.x, seHandle.y, { stemLength: 16 })?.id, "se");

  // Auto-cropped tight canvas flips rotation knob inward so it stays visible and clickable.
  const tightGeom = selectionBoxHandles(
    { cx: 34, cy: 34, width: 60, height: 60, rotation: 0 },
    { stemLength: 18, canvasWidth: 68, canvasHeight: 68, margin: 6 },
  );
  const tightRot = tightGeom.handles.find(h => h.id === "rotate");
  assert.ok(tightRot.y >= 6 && tightRot.y <= 62, `Expected rotation handle inside canvas bounds: ${tightRot.y}`);

  // Dragging 'e' handle doubles scaleX while keeping west edge pinned and scaleY unchanged.
  const start = { x: 50, y: 80, scaleX: 1, scaleY: 1, rotation: 0, boundsWidth: 20, boundsHeight: 40 };
  // Initial west edge = 50 - 10 = 40; dragging east edge to x = 80 -> width = 40 -> scaleX = 2, center x = 60.
  const eastStretched = computeResizedPlacement(start, "e", 80, 60);
  assert.equal(eastStretched.scaleX, 2);
  assert.equal(eastStretched.scaleY, 1);
  assert.equal(eastStretched.x, 60);
  assert.equal(eastStretched.y, 80);

  // Dragging 'se' corner downscales uniformly to 0.25x while keeping 'nw' corner (40, 40) pinned.
  const downscaled = computeResizedPlacement(start, "se", 45, 50);
  assert.equal(downscaled.scaleX, 0.25);
  assert.equal(downscaled.scaleY, 0.25);
  assert.equal(downscaled.x - (20 * downscaled.scaleX) / 2, 40);
  assert.equal(downscaled.y - 40 * downscaled.scaleY, 40);

  // Rotating handle 90 degrees clockwise and snapping to 15-degree increments.
  const rotStart = { centerX: 50, centerY: 60, startPointerAngle: -90, startRotation: 0 };
  assert.equal(computeRotatedAngle(rotStart, 90, 60), 90);
  assert.equal(computeRotatedAngle(rotStart, 50, 100), 180);
  assert.equal(computeRotatedAngle(rotStart, 10, 60), -90);
  assert.equal(computeRotatedAngle(rotStart, 75, 20, { snap: true }) % 15, 0);
});

test("Petz Paint Can body-part coloring, Custom RGB 10-shade ramps, 256-color BMP palettes, and per-garment palettes work independently", () => {
  // Build a valid 256-color 8-bit Windows BMP palette file and parse it through parsePaletteBmpFile.
  const bmp = new Uint8Array(54 + 1024 + 4);
  const view = new DataView(bmp.buffer);
  bmp[0] = 0x42;
  bmp[1] = 0x4d;
  view.setUint32(2, bmp.length, true);
  view.setUint32(10, 54 + 1024, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, 1, true);
  view.setInt32(22, 1, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  view.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    const at = 54 + i * 4;
    bmp[at] = (i * 5) & 255;       // B
    bmp[at + 1] = (i * 3) & 255;   // G
    bmp[at + 2] = (255 - i) & 255; // R
  }
  const parsedPal = parsePaletteBmpFile(bmp, "NeonCoat.bmp");
  assert.equal(parsedPal.name, "NeonCoat");
  assert.equal(parsedPal.hex.length, 256);
  assert.equal(parsedPal.rgb768.length, 768);
  assert.equal(parsedPal.petzBands.length, 18);

  // Build a 67-ball cat LNZ with distinct color groups: 0 = Head & eyelids, 1 = Body, 2 = Tail, 3 = Markings.
  const basePalette = Array.from({ length: 256 }, (_, idx) => {
    const r = ((idx * 17) + 20) & 255;
    const g = ((idx * 31) + 40) & 255;
    const b = ((idx * 47) + 60) & 255;
    return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  });
  const ballRows = Array.from({ length: 67 }, (_, b) => {
    if (b === 15 || b === 16 || b === 32 || b === 33) return "244, 244, 0, 0, -1, 0, 0, -1";
    if (b === 24 || b === 14) return "35, 244, 0, 1, -1, 0, 0, 0";
    if (b >= 43 && b <= 48) return "44, 244, 0, 1, -1, 0, 2, -1";
    return "22, 244, 0, 1, -1, 0, 1, 0";
  });
  const adultLnz = [
    "[Species]",
    "1",
    "[Eyes]",
    "15 16",
    "32 33",
    "[256 Eyelid Color]",
    "35 0",
    "[Texture List]",
    "\\art\\textures\\fur.bmp 1",
    "[Ballz Info]",
    ...ballRows,
    "[Paint Ballz]",
    "6, 35, 0, 0, 1, 25, 244, 0, -1, 3, -1, 1",
    "[Linez]",
    "3, 6, 0, 22, 244, 244, 100, 100",
    "",
  ].join("\r\n");

  const config = inspectPetzPaintConfig(adultLnz, "cat", 1, basePalette);
  assert.equal(config.mode, "petz");
  assert.equal(config.bands.length, 18);
  assert.deepEqual(config.parts.map(p => p.id), [0, 1, 2, 3]);
  assert.equal(config.parts.find(p => p.id === 3)?.label, "Spots & markings");

  // Apply classic Paint Can band 7 (Red, ref 82) to group 2 (Tail) & group 3 (Markings),
  // and Custom RGB #12abef to group 0 (Head + eyelids).
  const painted = applyPetzPaintToAppearance(
    { adult: adultLnz, juvenile: adultLnz, species: "cat", furSeed: 1 },
    { groups: { 0: "#12abef", 2: 7, 3: 12 } },
    basePalette,
  );
  assert.ok(painted.customPaint, "Expected customPaint routing for Custom RGB group 0");
  assert.match(painted.appearance.adult, /\[256 Eyelid Color\]\r?\n\d+ 0/, "Head group 0 paint must update [256 Eyelid Color]");
  // Tail ball 43 had original shade (44 - 10) % 10 = 4 -> band 7 (start 80, ref 82) + (4 - 2) = 84!
  const rewrittenBallRows = painted.appearance.adult.split(/\[Ballz Info\]\r?\n/i)[1].split(/\r?\n/);
  assert.match(rewrittenBallRows[43], /^84,/, "Tail ball 43 must preserve its original shade offset (+2) inside Red band 80..89");
  // Unpainted body ball 6 must keep its original color 22.
  assert.match(rewrittenBallRows[6], /^22,/, "Unpainted body group 1 must keep original color 22");

  // Verify two worn garments on the same pet can use two different per-item palettes while uncovered fur keeps pet palette.
  const neonHex = Array.from({ length: 256 }, () => "#11ff88");
  const goldHex = Array.from({ length: 256 }, () => "#ffcc22");
  const rubyHex = Array.from({ length: 256 }, () => "#ee2255");

  const hatClz = new TextEncoder().encode([
    "[Add Clothing]",
    "Hat",
    "end",
    "180, 180, 20",
    "24, 0, -12, 0, 52, -1, 0, -1, -1, 18, -1",
    "end",
    "end",
    "end",
  ].join("\r\n"));
  const shirtClz = new TextEncoder().encode([
    "[Flat Clothing]",
    "Shirt",
    "end",
    "6, 62, -1, 0, -1, 2, 0, -1",
    "end",
    "end",
    "end",
  ].join("\r\n"));

  const headCustomPal = painted.customPaint.ballPalettes.get(24);
  const headAssignedIdx = Number(rewrittenBallRows[24].split(",")[0]);
  const baseBalls = Array.from({ length: 67 }, (_, idx) => ({
    colorIndex: idx === 24 && headCustomPal ? headAssignedIdx : 22,
    color: basePalette[22],
    outlineColorIndex: -1,
    outlineColor: null,
    fuzz: 0,
    outline: -1,
    texture: -1,
    radius: 10,
    visible: true,
    omitted: false,
    noTextureRotate: false,
  }));
  const testModel = {
    baseBallCount: 67,
    palette: basePalette,
    balls: baseBalls,
    lines: [],
    paintballs: [],
    scales: { points: 180, balls: 180 },
    head: { percent: 100, balance: 0, sizeOffsets: new Array(67).fill(0) },
    feet: { percent: 100, balance: 0, sizeOffsets: new Array(67).fill(0) },
    sizing: { baseSizes: new Array(67).fill(20), sizeOffsets: new Array(67).fill(0) },
    headRotation: { pivot: 24, balls: [24] },
    eyes: {
      left: { ball: 15, iris: 32, color: basePalette[244], irisColor: basePalette[244] },
      right: { ball: 16, iris: 33, color: basePalette[244], irisColor: basePalette[244] },
      colorIndex: headAssignedIdx - ((headAssignedIdx - 10) % 10) + 2,
      defaultColorIndex: 35,
      lidColor: basePalette[52],
    },
    shading: { referenceBalls: [6, 3], contrast: 0 },
    attachments: { balls: [], lines: [], paintballs: [] },
  };

  const garmentPalettes = new Map([
    ["shirt", { paletteHex: neonHex, addballzHex: undefined }],
    ["hat", { paletteHex: goldHex, addballzHex: rubyHex }],
  ]);
  const clothingTexPalettes = new Map();
  const textureSources = new Map();
  const dressed = applyClothingToBody(testModel, {
    species: "cat",
    age: 100,
    garments: [
      { id: "shirt", clzBytes: shirtClz, bitmaps: new Map() },
      { id: "hat", clzBytes: hatClz, bitmaps: new Map() },
    ],
    garmentPalettes,
    clothingTexturePalettes: clothingTexPalettes,
    textureSources,
    resolveBitmap: () => null,
    originalPalette: basePalette,
  });

  // Merge added ball into flat prepared structure to run isolatePartPaletteTextures + prepareNativeShading.
  const mergedBalls = [...dressed.balls, ...dressed.attachments.balls];
  const preparedGeometry = {
    ...dressed,
    balls: mergedBalls,
    attachmentMode: "raw-parent-offsets",
    frames: [Array.from({ length: mergedBalls.length }, (_, i) => [i * 2, 0, 0])],
    frameRotations: [Array.from({ length: mergedBalls.length }, () => [0, 0, 0])],
    frameRadii: [Array.from({ length: mergedBalls.length }, () => 8)],
  };
  const routing = extractClothingPaletteRouting(preparedGeometry, clothingTexPalettes);
  const { bodyModel: isolated, partPalettes } = isolatePartPaletteTextures(preparedGeometry, textureSources, {
    customPaint: painted.customPaint,
    clothingPalettes: routing,
  });
  const shaded = applyPartPalettesToShadedModel(prepareNativeShading(isolated, 0), partPalettes);
  const frameBalls = shaded.nativeShading.frames[0].balls;

  // Flat Shirt on ball 6 uses neonHex; Added Hat on ball 67 uses rubyHex (addballz override);
  // Head ball 24 uses Custom RGB #12abef ramp; unpainted ball 3 keeps pet basePalette!
  assert.equal(frameBalls[6].color, "#11ff88");
  assert.equal(frameBalls[67].color, "#ee2255");
  assert.notEqual(frameBalls[24].color, basePalette[headAssignedIdx]);
  assert.equal(frameBalls[3].color, basePalette[22]);
  assert.equal(shaded.eyes.lidColor, "#12abef");
});

test("cut-frame helpers parse range lists, preserve at least one kept frame, and recompute filtered bounds", () => {
  assert.deepEqual(parseCutFrameList("1-4, 9, 20-18", 25), [1, 2, 3, 4, 9, 18, 19, 20]);
  assert.equal(formatCutFrameList([1, 2, 3, 4, 9, 18, 19, 20]), "1-4, 9, 18-20");
  // Attempting to cut every frame preserves at least one kept frame.
  assert.deepEqual(parseCutFrameList("1-5", 5), [1, 2, 3, 4]);

  const fullRender = {
    bounds: { left: -40, top: -50, right: 40, bottom: 10 },
    width: 80,
    height: 60,
    frameCount: 4,
    shots: [
      { width: 20, height: 20, origin: { x: -40, y: -50 }, rgba: new Uint8ClampedArray(1600) },
      { width: 12, height: 14, origin: { x: -6, y: -12 }, rgba: new Uint8ClampedArray(672) },
      { width: 14, height: 16, origin: { x: -4, y: -14 }, rgba: new Uint8ClampedArray(896) },
      { width: 20, height: 20, origin: { x: 20, y: -10 }, rgba: new Uint8ClampedArray(1600) },
    ],
  };
  const filtered = filterShotsByCutFrames(fullRender, [1, 4]);
  assert.deepEqual(filtered.cutFrames, [1, 4]);
  assert.deepEqual(filtered.keptFrameIndices, [1, 2]);
  assert.equal(filtered.render.shots.length, 2);
  assert.equal(filtered.render.frameCount, 2);
  assert.deepEqual(filtered.render.bounds, { left: -6, top: -14, right: 10, bottom: 2 });
  assert.equal(filtered.render.width, 16);
  assert.equal(filtered.render.height, 16);
});

test("2-pet paired interaction catalog resolves species compatibility, turn-taking dialog steps, and combat alignment", () => {
  assert.ok(PAIRED_PETZ_INTERACTIONS.length >= 9);
  const catCat = pairedInteractionsForSpecies("cat", "cat").map(i => i.id);
  const dogDog = pairedInteractionsForSpecies("dog", "dog").map(i => i.id);
  const catDog = pairedInteractionsForSpecies("cat", "dog").map(i => i.id);

  assert.ok(catCat.includes("cat-fight") && catCat.includes("wrestle-tumble"));
  assert.ok(!dogDog.includes("cat-fight") && dogDog.includes("dog-nip") && dogDog.includes("wrestle-tumble"));
  assert.ok(!catDog.includes("cat-fight") && !catDog.includes("dog-nip") && catDog.includes("wrestle-tumble") && catDog.includes("groom"));

  // Attached combat and takedown interactions share a common world yaw and 3D actor origin
  // (CheckAlignment 0x4851cb + AttachSprite 0x4b6c90) with in-place torso cancellation disabled.
  for (const attachedId of ["cat-fight", "wrestle-tumble", "wrestle-grapple", "wrestle-pin", "wrestle-flip", "dog-nip"]) {
    const item = PAIRED_PETZ_INTERACTIONS.find(row => row.id === attachedId);
    assert.ok(item, attachedId);
    assert.equal(item.sharedOrigin, true, `${attachedId} sharedOrigin`);
    assert.equal(item.inPlace, false, `${attachedId} inPlace`);
    assert.equal(item.yawA, item.yawB, `${attachedId} world yaw must match`);
  }

  const fightAB = resolvePairedInteractionRoles("cat-fight", "cat", "cat", "A");
  assert.equal(fightAB.firstRole, "A");
  assert.equal(fightAB.secondRole, "B");
  assert.equal(fightAB.first.clip, 143);
  assert.equal(fightAB.second.clip, 250);
  assert.equal(fightAB.firstSteps.length, 1);
  assert.equal(fightAB.secondSteps.length, 1);
  assert.equal(fightAB.first.end - fightAB.first.start, fightAB.second.end - fightAB.second.start);

  const fightBA = resolvePairedInteractionRoles("cat-fight", "cat", "cat", "B");
  assert.equal(fightBA.firstRole, "B");
  assert.equal(fightBA.first.clip, 250);
  assert.equal(fightBA.second.clip, 143);

  const mixedWrestle = resolvePairedInteractionRoles("wrestle-grapple", "cat", "dog", "A");
  assert.equal(mixedWrestle.first.clip, 154);
  assert.equal(mixedWrestle.second.clip, 351);
  assert.equal(mixedWrestle.first.end - mixedWrestle.first.start, 39);
  assert.equal(mixedWrestle.second.end - mixedWrestle.second.start, 39);

  const dogFlip = resolvePairedInteractionRoles("wrestle-flip", "dog", "dog", "A");
  assert.deepEqual([dogFlip.first.clip, dogFlip.first.start, dogFlip.first.end], [353, 0, 18]);
  assert.deepEqual([dogFlip.second.clip, dogFlip.second.start, dogFlip.second.end], [216, 1, 19]);

  // Helper to build a synthetic fullRender of N frames for timeline verification.
  const makeStepRender = count => ({
    shots: Array.from({ length: count }, (_, idx) => ({
      width: 4,
      height: 4,
      origin: { x: idx, y: 0 },
      rgba: new Uint8ClampedArray(4 * 4 * 4),
    })),
    bounds: { left: 0, top: 0, right: 4 + count, bottom: 4 },
    width: 4 + count,
    height: 4,
    frameCount: count,
  });

  // Every valid species combination resolves to identical per-turn and total timeline lengths,
  // and dialog interactions (lick-noses, sniff-greet) alternate turns instead of firing simultaneously.
  for (const speciesA of ["cat", "dog"]) {
    for (const speciesB of ["cat", "dog"]) {
      for (const item of pairedInteractionsForSpecies(speciesA, speciesB)) {
        for (const pref of ["A", "B"]) {
          const resolved = resolvePairedInteractionRoles(item.id, speciesA, speciesB, pref);
          assert.ok(resolved, `${item.id} ${speciesA}+${speciesB} (${pref})`);
          assert.equal(resolved.firstSteps.length, resolved.secondSteps.length);
          const expectedSteps = item.alternatingTurns ? 2 : 1;
          assert.equal(resolved.firstSteps.length, expectedSteps, `${item.id} step count`);

          const timelineFirst = assembleChainTimeline(
            resolved.firstSteps.map((st, idx) => ({
              stepId: `a${idx}`,
              fullRender: makeStepRender(st.end - (st.start ?? 0)),
              holdEnd: st.holdEnd ?? 0,
            })),
          );
          const timelineSecond = assembleChainTimeline(
            resolved.secondSteps.map((st, idx) => ({
              stepId: `b${idx}`,
              fullRender: makeStepRender(st.end - (st.start ?? 0)),
              holdEnd: st.holdEnd ?? 0,
            })),
          );
          assert.equal(
            timelineFirst.shots.length,
            timelineSecond.shots.length,
            `Equal assembled timeline length required for ${item.id} (${speciesA}+${speciesB}, role ${pref})`,
          );
          assert.equal(timelineFirst.shots.length, resolved.totalFrames);
          for (let t = 0; t < expectedSteps; t++) {
            assert.equal(
              timelineFirst.stepRanges[t].frameCount,
              timelineSecond.stepRanges[t].frameCount,
              `Equal turn ${t + 1} length required for ${item.id} (${speciesA}+${speciesB}, role ${pref})`,
            );
          }

          if (item.alternatingTurns) {
            // Turn 1: Initiator (Role A) talks while Responder (Role B) listens.
            // Turn 2: Responder (Role B) talks while Initiator (Role A) listens.
            const initiatorSteps = resolved.firstRole === "A" ? resolved.firstSteps : resolved.secondSteps;
            const responderSteps = resolved.firstRole === "A" ? resolved.secondSteps : resolved.firstSteps;
            const initiatorSpecies = resolved.firstRole === "A" ? speciesA : speciesB;
            const responderSpecies = resolved.firstRole === "A" ? speciesB : speciesA;

            assert.equal(initiatorSteps[0].turnPhase, "talk");
            assert.equal(responderSteps[0].turnPhase, "listen");
            assert.equal(initiatorSteps[0].clip, item.roleA[initiatorSpecies].clip);
            assert.equal(responderSteps[0].clip, item.roleB[responderSpecies].clip);
            assert.notEqual(
              initiatorSteps[0].clip,
              initiatorSteps[1].clip,
              `${item.id} initiator must switch between active and listening clips across turns`,
            );

            assert.equal(initiatorSteps[1].turnPhase, "listen");
            assert.equal(responderSteps[1].turnPhase, "talk");
            assert.equal(initiatorSteps[1].clip, item.roleB[initiatorSpecies].clip);
            assert.equal(responderSteps[1].clip, item.roleA[responderSpecies].clip);
          }
        }
      }
    }
  }
  const mixedGroom = resolvePairedInteractionRoles("groom", "cat", "dog", "A");
  assert.equal(mixedGroom.first.end - mixedGroom.first.start, 21);
  assert.equal(mixedGroom.second.end - mixedGroom.second.start, 21);
  assert.equal(mixedGroom.first.inPlace, false);

  const catLickNoses = resolvePairedInteractionRoles("lick-noses", "cat", "cat", "A");
  assert.deepEqual(catLickNoses.firstSteps.map(s => s.clip), [41, 184]);
  assert.deepEqual(catLickNoses.secondSteps.map(s => s.clip), [184, 41]);
  assert.equal(catLickNoses.totalFrames, 72);

  const dogLickNoses = resolvePairedInteractionRoles("lick-noses", "dog", "dog", "A");
  assert.deepEqual(dogLickNoses.firstSteps.map(s => s.clip), [50, 420]);
  assert.deepEqual(dogLickNoses.secondSteps.map(s => s.clip), [420, 50]);
  assert.equal(dogLickNoses.totalFrames, 52);

  const mixedLickNoses = resolvePairedInteractionRoles("lick-noses", "cat", "dog", "A");
  assert.equal(mixedLickNoses.firstSteps[0].clip, 41);
  assert.equal(mixedLickNoses.secondSteps[0].clip, 420);
  assert.equal(mixedLickNoses.secondSteps[0].holdEnd, 7);
  assert.equal(mixedLickNoses.firstSteps[1].clip, 184);
  assert.equal(mixedLickNoses.secondSteps[1].clip, 50);
  assert.equal(mixedLickNoses.totalFrames, 62);

  const mixedSniff = resolvePairedInteractionRoles("sniff-greet", "cat", "dog", "A");
  assert.deepEqual(mixedSniff.firstSteps.map(s => s.clip), [273, 184]);
  assert.deepEqual(mixedSniff.secondSteps.map(s => s.clip), [420, 422]);
  assert.equal(mixedSniff.totalFrames, 59);

  // Solo 2-pet interaction mode resolves Role A and Role B without requiring a second pet.
  const soloCat = pairedInteractionsForSoloSpecies("cat").map(i => i.id);
  const soloDog = pairedInteractionsForSoloSpecies("dog").map(i => i.id);
  assert.ok(soloCat.includes("cat-fight") && !soloCat.includes("dog-nip"));
  assert.ok(soloDog.includes("dog-nip") && !soloDog.includes("cat-fight"));
  const soloFightA = resolveSoloPairedInteraction("cat-fight", "cat", "A");
  const soloFightB = resolveSoloPairedInteraction("cat-fight", "cat", "B");
  assert.equal(soloFightA.role, "A");
  assert.equal(soloFightA.spec.clip, 143);
  assert.equal(soloFightA.canSwap, true);
  assert.equal(soloFightB.role, "B");
  assert.equal(soloFightB.spec.clip, 250);
  const soloLickA = resolveSoloPairedInteraction("lick-noses", "dog", "A");
  const soloLickB = resolveSoloPairedInteraction("lick-noses", "dog", "B");
  assert.equal(soloLickA.canSwap, true);
  assert.equal(soloLickA.spec.clip, 50);
  assert.equal(soloLickB.spec.clip, 420);
  assert.equal(resolveSoloPairedInteraction("cat-fight", "dog", "A"), null);
});

test("2-pet alignment aligns shared 3D actor origins, clamps backdrop edges, and drags both pets by a shared delta", () => {
  assert.equal(clampPairSpacing(999), PAIR_SPACING_LIMIT);
  assert.equal(clampPairSpacing(-999), -PAIR_SPACING_LIMIT);
  assert.equal(clampPairSpacing(0), 0);

  // Zero-overlap fight without explicit bounds keeps both pets at the exact same X and Y.
  const fight = computePairedAlignment({
    leaderX: 300,
    leaderY: 500,
    leaderWidth: 120,
    followerWidth: 140,
    overlapFactor: 0,
    spacingOffset: 0,
    backdropWidth: 1024,
  });
  assert.equal(fight.leaderX, 300);
  assert.equal(fight.followerX, 300);
  assert.equal(fight.followerY, 500);
  assert.equal(fight.dx, 0);

  // Attached combat pairs with asymmetric 3D union bounds compensate followerX and followerY so
  // both pets' 3D actor origin (0, 0) maps to the exact same canvas pixel in compositeSceneFrame.
  const boundsA = { left: -100, top: -180, right: 220, bottom: 10 };
  const boundsB = { left: -190, top: -140, right: 90, bottom: 48 };
  const sharedAligned = computePairedAlignment({
    leaderX: 400,
    leaderY: 500,
    leaderWidth: boundsA.right - boundsA.left,
    followerWidth: boundsB.right - boundsB.left,
    leaderBounds: boundsA,
    followerBounds: boundsB,
    sharedOrigin: true,
    overlapFactor: 0,
    spacingOffset: 0,
    backdropWidth: 1024,
  });
  assert.equal(sharedAligned.baseDx, -110);
  assert.equal(sharedAligned.baseDy, 38);
  assert.equal(sharedAligned.followerX, 290);
  assert.equal(sharedAligned.followerY, 538);

  const markerRed = {
    width: 1,
    height: 1,
    origin: { x: 0, y: 0 },
    rgba: new Uint8ClampedArray([255, 0, 0, 255]),
  };
  const markerBlue = {
    width: 1,
    height: 1,
    origin: { x: 0, y: 0 },
    rgba: new Uint8ClampedArray([0, 0, 255, 255]),
  };
  const onlyRed = compositeSceneFrame({
    width: 800,
    height: 700,
    layers: [{ id: 1, shots: [markerRed], bounds: boundsA, x: sharedAligned.leaderX, y: sharedAligned.leaderY, scale: 1 }],
  });
  const redOverwrittenByBlue = compositeSceneFrame({
    width: 800,
    height: 700,
    layers: [
      { id: 1, shots: [markerRed], bounds: boundsA, x: sharedAligned.leaderX, y: sharedAligned.leaderY, scale: 1 },
      { id: 2, shots: [markerBlue], bounds: boundsB, x: sharedAligned.followerX, y: sharedAligned.followerY, scale: 1 },
    ],
  });
  let redIdx = -1;
  for (let i = 0; i < onlyRed.rgba.length; i += 4) {
    if (onlyRed.rgba[i + 3] === 255) { redIdx = i; break; }
  }
  assert.ok(redIdx >= 0, "Expected leader origin pixel on canvas");
  assert.deepEqual([...redOverwrittenByBlue.rgba.slice(redIdx, redIdx + 4)], [0, 0, 255, 255]);

  // Right-edge clamping shifts both leader and follower inward together.
  const groomRight = computePairedAlignment({
    leaderX: 990,
    leaderY: 600,
    leaderWidth: 100,
    followerWidth: 100,
    overlapFactor: 0.63,
    spacingOffset: 20,
    backdropWidth: 1024,
    margin: 24,
  });
  assert.equal(groomRight.dx, 83);
  assert.equal(groomRight.followerX, 1000);
  assert.equal(groomRight.leaderX, 917);

  // Negative spacing near left edge keeps follower inside the left margin too.
  const negLeft = computePairedAlignment({
    leaderX: 40,
    leaderY: 600,
    leaderWidth: 100,
    followerWidth: 100,
    overlapFactor: 0,
    spacingOffset: -100,
    backdropWidth: 1024,
    margin: 24,
  });
  assert.equal(negLeft.dx, -100);
  assert.equal(negLeft.followerX, 24);
  assert.equal(negLeft.leaderX, 124);

  // Dragging either linked pet moves both by the same clamped delta so spacing never drifts.
  const moved = clampPairMoveDelta({
    startLeaderX: 900,
    startLeaderY: 600,
    startFollowerX: 980,
    startFollowerY: 600,
    dx: 100,
    dy: 50,
    backdropWidth: 1024,
    backdropHeight: 768,
    maxBottomOverflow: 60,
  });
  assert.equal(moved.dx, 44);
  assert.equal(900 + moved.dx, 944);
  assert.equal(980 + moved.dx, 1024);
  assert.equal(moved.dy, 50);
});

test("workspace custom texture pool registers multiple BMPs case-insensitively and separates uploads from Local Files", () => {
  function makeValid8BitBmp(width, height, fill = 12) {
    const stride = (width + 3) & ~3;
    const dataOffset = 14 + 40 + 1024;
    const out = new Uint8Array(dataOffset + stride * height);
    const v = new DataView(out.buffer);
    out[0] = 0x42; out[1] = 0x4d;
    v.setUint32(2, out.length, true);
    v.setUint32(10, dataOffset, true);
    v.setUint32(14, 40, true);
    v.setInt32(18, width, true);
    v.setInt32(22, height, true);
    v.setUint16(26, 1, true);
    v.setUint16(28, 8, true);
    v.setUint32(46, 256, true);
    for (let i = 0; i < 256; i++) {
      out[54 + i * 4] = i;
      out[54 + i * 4 + 1] = i;
      out[54 + i * 4 + 2] = i;
    }
    out.fill(fill, dataOffset);
    return out;
  }

  const ws = createImageWorkspace();
  try {
    ws.addCustomTexture(makeValid8BitBmp(16, 16, 5), "Resource\\Textures\\plaid_red.bmp", { source: "localFiles" });
    ws.addCustomTexture(makeValid8BitBmp(16, 16, 9), "Spots_Blue.bmp", { source: "upload" });
    assert.deepEqual(
      ws.listCustomTextures().map(t => `${t.stem}:${t.source}`),
      ["PLAID_RED:localFiles", "SPOTS_BLUE:upload"],
    );
    // An explicit upload overrides a Local Files texture of the same stem; removing the upload reveals Local Files again.
    ws.addCustomTexture(makeValid8BitBmp(16, 16, 22), "plaid_red.bmp", { source: "upload" });
    assert.deepEqual(
      ws.listCustomTextures().map(t => `${t.stem}:${t.source}`),
      ["PLAID_RED:upload", "SPOTS_BLUE:upload"],
    );
    ws.removeCustomTexture("PLAID_RED", { source: "upload" });
    assert.deepEqual(
      ws.listCustomTextures().map(t => `${t.stem}:${t.source}`),
      ["PLAID_RED:localFiles", "SPOTS_BLUE:upload"],
    );
    ws.clearCustomTextures({ source: "upload" });
    assert.deepEqual(
      ws.listCustomTextures().map(t => `${t.stem}:${t.source}`),
      ["PLAID_RED:localFiles"],
    );
  } finally {
    ws.dispose();
  }
});

test("Image Maker supports much larger actor, background, BMP, PNG, and JPEG XL pixel limits", async () => {
  assert.equal(IMAGE_LIMITS.maxSide, 8192);
  assert.equal(IMAGE_LIMITS.pixelBudget, 128_000_000);
  assert.equal(IMAGE_LIMITS.maxScaledSide, 16384);
  assert.equal(IMAGE_LIMITS.maxOutputPixels, 67_108_864);
  assert.equal(IMAGE_LIMITS.maxBackgroundSide, 8192);
  assert.equal(IMAGE_LIMITS.maxBackgroundBytes, 64 * 1024 * 1024);
  assert.equal(IMAGE_LIMITS.maxToyBytes, 64 * 1024 * 1024);
  assert.equal(IMAGE_LIMITS.maxJxlSide, 4096);
  assert.equal(IMAGE_LIMITS.maxJxlPixels, 4_194_304);

  // 4K and 8K backgrounds pass fitBackgroundSize without forced downscaling; larger ones scale to 8192.
  assert.deepEqual(fitBackgroundSize(3840, 2160), { width: 3840, height: 2160, scaled: false });
  assert.deepEqual(fitBackgroundSize(7680, 4320), { width: 7680, height: 4320, scaled: false });
  assert.deepEqual(fitBackgroundSize(16384, 8192), { width: 8192, height: 4096, scaled: true });

  // decodeBmpRgba decodes wide BMPs beyond the old 2048 px cap.
  const wideW = 3000;
  const wideH = 2;
  const stride = (wideW + 3) & ~3;
  const dataOffset = 14 + 40 + 1024;
  const bmp = new Uint8Array(dataOffset + stride * wideH);
  const view = new DataView(bmp.buffer);
  bmp[0] = 0x42; bmp[1] = 0x4d;
  view.setUint32(2, bmp.length, true);
  view.setUint32(10, dataOffset, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, wideW, true);
  view.setInt32(22, wideH, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  view.setUint32(46, 256, true);
  bmp[54 + 5 * 4] = 0x10; bmp[54 + 5 * 4 + 1] = 0x80; bmp[54 + 5 * 4 + 2] = 0xe0;
  bmp[dataOffset + stride + 2999] = 5;
  const decoded = decodeBmpRgba(bmp);
  assert.equal(decoded.width, wideW);
  assert.equal(decoded.height, wideH);
  assert.deepEqual([...decoded.rgba.slice(2999 * 4, 2999 * 4 + 4)], [0xe0, 0x80, 0x10, 255]);

  // Large RGBA PNG (> 1 MP) encodes cleanly and converts to lossless JPEG XL when maxPixels allows up to 4 MP.
  const jxlW = 1200;
  const jxlH = 1000;
  const rgba = new Uint8ClampedArray(jxlW * jxlH * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 40; rgba[i + 1] = 120; rgba[i + 2] = 200; rgba[i + 3] = 255;
  }
  const png = encodePhotoRgbaPng(jxlW, jxlH, rgba, { preserveAlpha: true, maxBytes: IMAGE_LIMITS.maxPngBytes });
  validateEncodedPhoto(png, "png");
  await loadBrowserPictureJxl({ encoder: true });
  const jxl = await browserPictureJxlPhotoTurns(png, { maxPixels: IMAGE_LIMITS.maxJxlPixels });
  assert.ok(jxl.jxl instanceof Uint8Array && browserPictureJxlFile(jxl.jxl));
  assert.equal(jxl.alpha, false);
});

test("GIF chain step expansion, timeline assembly, shot deduplication, glide placement, and pet flow modes work accurately", () => {
  assert.equal(IMAGE_LIMITS.maxChainSteps, 64);
  assert.equal(IMAGE_LIMITS.maxChainFrames, 1800);
  assert.deepEqual(STEP_ORDER_MODES, ["forward", "reverse", "pingpong"]);
  assert.deepEqual(STEP_SPEED_VALUES, [0.25, 0.5, 1, 1.5, 2, 3]);
  assert.deepEqual(CHAIN_END_MODES, ["loop", "hold", "pingpong", "hide"]);

  // Stream budget adapts frame limit to output dimensions while capping small canvases at 1,800 frames.
  assert.equal(effectiveMaxGifFrames(200, 200), 1800);
  assert.equal(effectiveMaxGifFrames(1024, 768), Math.floor(IMAGE_LIMITS.maxGifTotalPixels / (1024 * 768)));

  // Reverse, ping-pong, slow-motion, fast pace, holds, repeats, and cap truncation.
  assert.deepEqual(
    expandStepFrameIndices([0, 1, 2], { order: "reverse", repeat: 2 }),
    { indices: [2, 1, 0, 2, 1, 0], truncated: false },
  );
  assert.deepEqual(
    expandStepFrameIndices([0, 1, 2, 3], { order: "pingpong" }),
    { indices: [0, 1, 2, 3, 2, 1], truncated: false },
  );
  assert.deepEqual(
    expandStepFrameIndices([0, 1], { speed: 0.5, holdStart: 2, holdEnd: 1 }),
    { indices: [0, 0, 0, 0, 1, 1, 1], truncated: false },
  );
  assert.deepEqual(
    expandStepFrameIndices([0, 1, 2, 3], { speed: 2 }),
    { indices: [0, 2], truncated: false },
  );
  assert.deepEqual(
    expandStepFrameIndices([0, 1, 2], { repeat: 5, maxFrames: 7 }),
    { indices: [0, 1, 2, 0, 1, 2, 0], truncated: true },
  );

  // Assemble a 2-step chain with cuts, repeats, holds, and smooth glide placement, verifying shot reference reuse.
  const makeShot = (r, ox = 0, oy = 0) => ({
    width: 2,
    height: 2,
    rgba: new Uint8ClampedArray([
      r, 10, 20, 255, r, 10, 20, 255,
      r, 10, 20, 255, r, 10, 20, 255,
    ]),
    origin: { x: ox, y: oy },
    shadow: null,
  });
  const step1Shots = [makeShot(10, -2, -4), makeShot(20, -2, -4), makeShot(30, -2, -4)];
  const step2Shots = [makeShot(110, -1, -3), makeShot(120, 0, -3)];

  const timeline = assembleChainTimeline(
    [
      {
        stepId: "s1",
        fullRender: { shots: step1Shots, bounds: { left: -2, top: -4, right: 0, bottom: -2 }, notices: ["n1"] },
        cutFrames: [2], // keeps raw indices 0 and 2
        order: "forward",
        speed: 1,
        repeat: 2,
        holdStart: 0,
        holdEnd: 1,
        useStepPlacement: false,
      },
      {
        stepId: "s2",
        fullRender: { shots: step2Shots, bounds: { left: -1, top: -3, right: 2, bottom: -1 }, notices: ["n1", "n2"] },
        cutFrames: [],
        order: "reverse",
        speed: 1,
        repeat: 1,
        holdStart: 0,
        holdEnd: 1,
        useStepPlacement: true,
        glidePlacement: true,
        stepPlacement: { x: 40, y: 20, scale: 1, scaleX: 1, scaleY: 1, rotation: 0, flipX: false },
      },
    ],
    { basePlacement: { x: 10, y: 20, scale: 1, scaleX: 1, scaleY: 1, rotation: 0, flipX: false } },
  );

  // Step 1: [0, 2, 0, 2, 2] (5 frames); Step 2: [1, 0, 0] (3 frames) => 8 frames referencing only 4 unique shot objects.
  assert.equal(timeline.frameCount, 8);
  assert.equal(timeline.uniqueShotCount, 4);
  assert.equal(timeline.shots[0], timeline.shots[2]);
  assert.equal(timeline.shots[1], timeline.shots[4]);
  assert.deepEqual(timeline.chainFrames, [
    ["s1", 0], ["s1", 2], ["s1", 0], ["s1", 2], ["s1", 2],
    ["s2", 1], ["s2", 0], ["s2", 0],
  ]);
  assert.deepEqual(timeline.notices, ["n1", "n2"]);
  assert.deepEqual(timeline.bounds, { left: -2, top: -4, right: 2, bottom: -1 });

  // Glide interpolates X smoothly across Step 2's 3 frames (10 -> 25 -> 40).
  assert.equal(timeline.framePlacements[4].x, 10);
  assert.equal(timeline.framePlacements[5].x, 10);
  assert.equal(timeline.framePlacements[6].x, 25);
  assert.equal(timeline.framePlacements[7].x, 40);

  // Timeline flow modes: loop, hold, pingpong, hide, and startDelay.
  const hideLayer = {
    id: 1,
    shots: timeline.shots.slice(0, 3),
    bounds: timeline.bounds,
    x: 10,
    y: 10,
    scale: 1,
    startDelay: 2,
    endMode: "hide",
  };
  assert.deepEqual(resolveLayerShotState(hideLayer, 1), { visible: false, shotIndex: -1 });
  assert.deepEqual(resolveLayerShotState(hideLayer, 2), { visible: true, shotIndex: 0 });
  assert.deepEqual(resolveLayerShotState(hideLayer, 4), { visible: true, shotIndex: 2 });
  assert.deepEqual(resolveLayerShotState(hideLayer, 5), { visible: false, shotIndex: -1 });

  const holdLayer = { ...hideLayer, endMode: "hold" };
  assert.deepEqual(resolveLayerShotState(holdLayer, 0), { visible: true, shotIndex: 0 });
  assert.deepEqual(resolveLayerShotState(holdLayer, 9), { visible: true, shotIndex: 2 });

  const bounceLayer = { ...hideLayer, startDelay: 0, endMode: "pingpong" }; // 3 shots -> period 4: 0,1,2,1
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(f => resolveLayerShotState(bounceLayer, f).shotIndex),
    [0, 1, 2, 1, 0],
  );

  // computeTimelineSceneFrameCount spans delayed one-shot layers while preserving looping LCM cycles.
  assert.equal(
    computeTimelineSceneFrameCount([
      { shots: new Array(4), endMode: "loop", startDelay: 0, paused: false },
      { shots: new Array(5), endMode: "hide", startDelay: 2, paused: false }, // span 7 -> rounds up to 8 (multiple of 4)
    ]),
    8,
  );

  // Auto bounds and compositing honor framePlacements and hide invisible frames.
  const travelLayer = {
    id: 7,
    shots: timeline.shots,
    bounds: timeline.bounds,
    x: 10,
    y: 20,
    scale: 1,
    framePlacements: timeline.framePlacements,
    endMode: "loop",
    startDelay: 0,
  };
  const autoBounds = computeAutoSceneBounds([travelLayer]);
  assert.ok(autoBounds.width >= 34, `Expected travel width >= 34, got ${autoBounds.width}`);
  const hiddenComp = compositeSceneFrame({
    width: 32,
    height: 32,
    background: "transparent",
    layers: [hideLayer],
    frameIndex: 5,
  });
  assert.equal(hiddenComp.hitBoxes.length, 0);
});

test("toy-attachments classifies item-needing clips, resolves cross-game sockets and grab specs, transforms RGBA sprites, and interleaves in renderPreparedClip", () => {
  // Socket catalogs and spec normalization across Petz, Babyz, and Oddballz.
  assert.ok(toySocketsForGame("petz").some(s => s.id === "mouth" && s.label));
  assert.ok(toySocketsForGame("babyz").some(s => s.id === "hand" && s.label));
  assert.ok(toySocketsForGame("oddballz").some(s => s.id === "suckle" && s.label));

  assert.equal(normalizeConnectedToySpec(null, "petz"), null);
  assert.equal(normalizeConnectedToySpec({ toyId: "  " }, "petz"), null);
  assert.deepEqual(
    normalizeConnectedToySpec({
      toyId: "Toyz/Tug Toy.toy",
      socket: "invalid-socket",
      clip: "2",
      palette: "pal:1",
      offsetX: 999,
      offsetY: -999,
      scalePercent: 500,
      angleDeg: -270,
      flipX: 1,
    }, "petz"),
    {
      toyId: "Toyz/Tug Toy.toy",
      socket: "auto",
      clip: 2,
      palette: "pal:1",
      offsetX: 240,
      offsetY: -240,
      scalePercent: 250,
      angleDeg: -180,
      flipX: true,
    },
  );

  // Clip hints & Auto socket resolution across all 3 games.
  const dogTugHint = classifyClipItemHint({ game: "petz", species: "dog", clipId: 371 });
  assert.equal(dogTugHint?.category, "tug");
  assert.equal(dogTugHint?.defaultSocket, "mouth");
  const matchedDogToys = matchRecommendedToys([
    { id: "Toyz/Beach Ball.toy", label: "Beach Ball", is3d: false },
    { id: "Toyz/Tug Toy.toy", label: "Tug Toy", is3d: true },
    { id: "Toyz/Bone.toy", label: "Bone", is3d: true },
  ], dogTugHint);
  assert.deepEqual(matchedDogToys.map(t => t.id), ["Toyz/Tug Toy.toy", "Toyz/Bone.toy"]);

  const catSuckleHint = classifyClipItemHint({ game: "petz", species: "cat", clipId: 313 });
  assert.equal(catSuckleHint?.defaultSocket, "suckle");
  assert.equal(
    resolveAutoToySocket({ game: "petz", species: "cat", clipId: 313, toyId: "Toyz/Milk Bottle.toy", toyLabel: "Milk Bottle" }),
    "suckle",
  );
  assert.equal(
    resolveAutoToySocket({ game: "petz", species: "dog", clipId: 120, toyId: "Toyz/Dogbed.toy", toyLabel: "Dogbed" }),
    "ride",
  );
  assert.equal(
    resolveAutoToySocket({ game: "petz", species: "dog", clipId: 28, toyId: "Toyz/Blue Dog Food Bowl.toy", toyLabel: "Blue Dog Food Bowl" }),
    "floor-front",
  );

  const babyBottleHint = classifyClipItemHint({ game: "babyz", species: "babyz", clipId: 151 });
  assert.equal(babyBottleHint?.defaultSocket, "mouth");
  assert.equal(resolveAutoToySocket({ game: "babyz", clipId: 151, toyId: "milk-bottle" }), "mouth");
  assert.equal(resolveAutoToySocket({ game: "babyz", clipId: 64, toyId: "rattle" }), "hand");
  assert.equal(resolveAutoToySocket({ game: "babyz", clipId: 64, toyId: "drum" }), "belly");
  assert.equal(resolveAutoToySocket({ game: "babyz", clipId: 56, toyId: "floor-piano" }), "floor-behind");

  const oddSuckleHint = classifyClipItemHint({ game: "oddballz", species: "oddballz", clipId: 103 });
  assert.equal(oddSuckleHint?.defaultSocket, "suckle");
  assert.equal(resolveAutoToySocket({ game: "oddballz", clipId: 103, toyId: "LOLP" }), "suckle");
  assert.equal(resolveAutoToySocket({ game: "oddballz", clipId: 50, toyId: "GRUB" }), "paws");
  assert.equal(resolveAutoToySocket({ game: "oddballz", clipId: 302, toyId: "SNOW" }), "hand-right");
  assert.equal(resolveAutoToySocket({ game: "oddballz", clipId: 283, toyId: "BALL" }), "ride");

  // Petz native UBall mapping & 3D grab ball / tug specs.
  assert.equal(petzAnchorBallForSocket("cat", "mouth"), 7);
  assert.equal(petzAnchorBallForSocket("dog", "mouth"), 51);
  assert.equal(petzAnchorBallForSocket("cat", "suckle"), 55);
  assert.equal(petzAnchorBallForSocket("dog", "suckle"), 63);
  assert.equal(petzAnchorBallForSocket("dog", "prop"), 66);
  assert.equal(petz3dToyGrabSpec("BONE", "mouth", 11).grabBall, 3);
  assert.equal(petz3dToyGrabSpec("BONE", "mouth", 371).grabBall, 4);
  assert.equal(petz3dToyGrabSpec("TUGS", "mouth", 371).grabBall, 13);
  assert.equal(petz3dToyGrabSpec("TUGS", "mouth", 371).hideBalls.has(13), true);
  assert.equal(petz3dToyGrabSpec("MILK", "suckle", 313).hideBalls.has(3), true);

  // Nearest-neighbor transformConnectedToySprite: 200% scale, flipX, and 90-degree rotation around grab point.
  const twoPx = {
    width: 4,
    height: 2,
    rgba: new Uint8ClampedArray([
      250, 10, 10, 255, 250, 10, 10, 255, 10, 40, 250, 255, 10, 40, 250, 255,
      250, 10, 10, 255, 250, 10, 10, 255, 10, 40, 250, 255, 10, 40, 250, 255,
    ]),
    grabX: 1,
    grabY: 1,
  };
  const scaled = transformConnectedToySprite(twoPx, { scalePercent: 200, angleDeg: 0, flipX: false });
  assert.equal(scaled.width, 8);
  assert.equal(scaled.height, 4);
  assert.equal(scaled.grabX, 2);
  assert.equal(scaled.grabY, 2);
  const rotated = transformConnectedToySprite(twoPx, { scalePercent: 100, angleDeg: 90, flipX: false });
  assert.ok(rotated.height > rotated.width, `Expected vertical sprite after 90° rotation: ${rotated.width}x${rotated.height}`);

  // Mid-pass ball Z-interleaving in renderPreparedClip:
  // Build a minimal 67-ball dog preparedClip where ball 51 (chin, red #dd2222) is at z=+20 (deeper),
  // connected green toy (#11cc44) attaches to ball 51, and ball 55 (nose, blue #2244ee) is at z=-20 (nearer)
  // overlapping the center! In the rendered shot:
  // - Deeper red ball 51 is covered by the green connected toy at their overlap
  // - Green connected toy is covered by the nearer blue nose ball 55 at (0, 0)!
  const palette = Array.from({ length: 256 }, (_, i) => `#${i.toString(16).padStart(2, "0")}0000`);
  palette[20] = "#dd2222";
  palette[30] = "#2244ee";
  const balls = Array.from({ length: 67 }, (_, idx) => ({
    radius: idx === 51 ? 10 : idx === 55 ? 6 : 4,
    color: idx === 51 ? "#dd2222" : idx === 55 ? "#2244ee" : "#444444",
    colorIndex: idx === 51 ? 20 : idx === 55 ? 30 : 10,
    outlineColor: null,
    fuzz: 0,
    outline: -1,
    texture: -1,
    visible: idx === 51 || idx === 55,
    omitted: !(idx === 51 || idx === 55),
    parent: null,
  }));
  const framePts = Array.from({ length: 67 }, (_, idx) => {
    if (idx === 51) return [0, 0, 20];
    if (idx === 55) return [0, 0, -20];
    return [0, 0, 0];
  });
  const frameRots = Array.from({ length: 67 }, () => [0, 0, 0]);
  const frameRadii = Array.from({ length: 67 }, (_, idx) => balls[idx].radius);
  const minimalClip = {
    baseBallCount: 67,
    species: "dog",
    balls,
    lines: [],
    whiskers: [],
    paintballs: [],
    attachments: { balls: [], lines: [], whiskers: [], paintballs: [] },
    palette,
    eyes: {
      lidColor: "#444444",
      left: { ball: 40, iris: 42, color: "#ffffff", irisColor: "#000000" },
      right: { ball: 41, iris: 43, color: "#ffffff", irisColor: "#000000" },
    },
    depthOrder: { headBall: 52, mouthBalls: [53, 51, 63, 64] },
    scaleStats: { points: 256 },
    shading: { referenceBalls: [-1, -1], contrast: 0 },
    unscaledFrames: [framePts],
    frameRotations: [frameRots],
    frameRadii: [frameRadii],
  };
  const headShot = {
    actorRotation: { yaw: 0, pitch: 0, roll: 0, tilt: 0 },
    headRotation: [0, 0, 0],
    eyelids: { leftClosure: 20, rightClosure: 20, leftSlant: 0, rightSlant: 0 },
    gaze: null,
  };
  const greenBar = new Uint8ClampedArray(28 * 6 * 4);
  for (let i = 0; i < greenBar.length; i += 4) greenBar.set([0x11, 0xcc, 0x44, 255], i);
  const interleaved = renderPreparedClip({
    preparedClip: minimalClip,
    textureSources: new Map(),
    species: "dog",
    headShot,
    options: { view: "front", raw: true, blink: false },
    connectedToyProvider: () => ({
      layer: { width: 28, height: 6, data: greenBar, rgba: greenBar, grabX: 14, grabY: 3 },
      socket: "mouth",
      anchorBall: 51,
      beforeBalls: false,
      drawX: -14,
      drawY: -3,
    }),
  });
  const shot = interleaved.shots[0];
  assert.ok(shot.width >= 26, `Expected connected toy to widen pet shot to >= 26px, got ${shot.width}`);
  const pixelAtModel = (mx, my) => {
    const px = mx - shot.origin.x;
    const py = my - shot.origin.y;
    const at = (py * shot.width + px) * 4;
    return [shot.rgba[at], shot.rgba[at + 1], shot.rgba[at + 2], shot.rgba[at + 3]];
  };
  // At center (0, 0): nearer blue nose ball 55 (z = -20) is drawn OVER the green toy attached to ball 51 (z = +20)!
  assert.deepEqual(pixelAtModel(0, 0), [0x22, 0x44, 0xee, 255]);
  // At (-8, 0): inside red chin ball 51 (radius 10) and outside blue nose ball 55 (radius 6), green toy covers ball 51!
  assert.deepEqual(pixelAtModel(-8, 0), [0x11, 0xcc, 0x44, 255]);
  // At (0, -8): inside red chin ball 51 above the 6px-tall green bar, red chin ball 51 remains visible!
  assert.deepEqual(pixelAtModel(0, -8), [0xdd, 0x22, 0x22, 255]);
});

test("Petz 4 and Petz 5 engine speed helpers match Windows 95/98 and native 50 ms frame timing", () => {
  assert.equal(DEFAULT_ENGINE_VERSION, "4");
  assert.equal(IMAGE_LIMITS.defaultDelay, PETZ4_ENGINE_DELAY_CS);
  assert.equal(PETZ5_ENGINE_DELAY_CS, 5);
  assert.ok(Math.abs(PETZ4_ENGINE_DELAY_CS * 10 - 65536e3 / 1193182) < 1e-12);
  assert.equal(engineDelayCsForVersion("4"), PETZ4_ENGINE_DELAY_CS);
  assert.equal(engineDelayCsForVersion("petz4"), PETZ4_ENGINE_DELAY_CS);
  assert.equal(engineDelayCsForVersion("5"), PETZ5_ENGINE_DELAY_CS);
  assert.equal(engineDelayCsForVersion("petz5"), PETZ5_ENGINE_DELAY_CS);
  assert.equal(engineDelayCsForVersion("custom"), null);
  assert.equal(detectEngineVersionFromDelayCs(PETZ4_ENGINE_DELAY_CS), "4");
  assert.equal(detectEngineVersionFromDelayCs(5.49), "4");
  assert.equal(detectEngineVersionFromDelayCs(5), "5");
  assert.equal(detectEngineVersionFromDelayCs(7), null);
  assert.equal(formatDelaySummary(PETZ5_ENGINE_DELAY_CS), "20 fps (50 ms)");
  assert.equal(formatDelaySummary(PETZ4_ENGINE_DELAY_CS), "18.2 fps (54.9 ms)");
  assert.equal(formatDelaySummary(7), "14.3 fps (70 ms)");
});

test("Image Maker timing storage defaults to Petz 4 and persists last used engine or custom speed", () => {
  const makeStorage = (initial = {}) => {
    const map = new Map(Object.entries(initial));
    return {
      getItem: key => (map.has(key) ? map.get(key) : null),
      setItem: (key, value) => map.set(key, String(value)),
      raw: () => map.get(TIMING_STORAGE_KEY),
    };
  };

  assert.deepEqual(readStoredTiming(null), { engine: "4", delayCs: PETZ4_ENGINE_DELAY_CS });
  assert.deepEqual(readStoredTiming(makeStorage()), { engine: "4", delayCs: PETZ4_ENGINE_DELAY_CS });

  const throwingStorage = {
    getItem() { throw Error("blocked"); },
    setItem() { throw Error("quota"); },
  };
  assert.deepEqual(readStoredTiming(throwingStorage), { engine: "4", delayCs: PETZ4_ENGINE_DELAY_CS });
  assert.equal(writeStoredTiming(throwingStorage, { engine: "5" }), false);

  for (const bad of ["not json", "[]", "null", "{}", '{"engine":"unknown"}', '{"delayCs":0}', '{"delayCs":500}', '{"delayCs":"bad"}']) {
    assert.deepEqual(readStoredTiming(makeStorage({ [TIMING_STORAGE_KEY]: bad })), {
      engine: "4",
      delayCs: PETZ4_ENGINE_DELAY_CS,
    });
  }

  const store = makeStorage();
  assert.equal(writeStoredTiming(store, { engine: "5" }), true);
  assert.deepEqual(readStoredTiming(store), { engine: "5", delayCs: PETZ5_ENGINE_DELAY_CS });

  assert.equal(writeStoredTiming(store, { engine: "4" }), true);
  assert.deepEqual(readStoredTiming(store), { engine: "4", delayCs: PETZ4_ENGINE_DELAY_CS });

  assert.equal(writeStoredTiming(store, { engine: null, delayCs: 10 }), true);
  assert.deepEqual(readStoredTiming(store), { engine: null, delayCs: 10 });

  assert.equal(writeStoredTiming(store, { engine: null, delayCs: 8 }), true);
  assert.deepEqual(readStoredTiming(store), { engine: null, delayCs: 8 });

  // Custom delay matching Petz 5 or Petz 4 normalizes back to the corresponding engine selection.
  assert.equal(writeStoredTiming(store, { engine: null, delayCs: 5 }), true);
  assert.deepEqual(readStoredTiming(store), { engine: "5", delayCs: PETZ5_ENGINE_DELAY_CS });
  assert.equal(writeStoredTiming(store, { engine: null, delayCs: PETZ4_ENGINE_DELAY_CS }), true);
  assert.deepEqual(readStoredTiming(store), { engine: "4", delayCs: PETZ4_ENGINE_DELAY_CS });

  // Delay-only stored records also resolve cleanly.
  assert.deepEqual(readStoredTiming(makeStorage({ [TIMING_STORAGE_KEY]: '{"delayCs":5.49}' })), {
    engine: "4",
    delayCs: PETZ4_ENGINE_DELAY_CS,
  });
  assert.deepEqual(readStoredTiming(makeStorage({ [TIMING_STORAGE_KEY]: '{"delayCs":5}' })), {
    engine: "5",
    delayCs: PETZ5_ENGINE_DELAY_CS,
  });
  assert.deepEqual(readStoredTiming(makeStorage({ [TIMING_STORAGE_KEY]: '{"delayCs":14}' })), {
    engine: null,
    delayCs: 14,
  });

  assert.equal(writeStoredTiming(store, { engine: null, delayCs: 1 }), false);
  assert.equal(writeStoredTiming(store, { engine: null, delayCs: 101 }), false);
  assert.equal(writeStoredTiming(store, { engine: null, delayCs: Number.NaN }), false);
});

test("texture-notices sanitizes authored [Texture List] paths without leaking personal folders and formats game-specific missing-texture guidance", async () => {
  const {
    buildTextureDetailsList,
    extractLnzAuthoredTexturePaths,
    formatMissingPaletteNotice,
    formatMissingTexturesNotice,
    sanitizeAuthoredTexturePath,
  } = await import("../../web/petz/image/texture-notices.js");

  // Game-relative paths under known roots keep their subfolder hints even when prefixed by a drive root.
  const gameSubfolder = sanitizeAuthoredTexturePath(
    ["C:", "Petz 5", "Resource", "Textures", "WildPack", "leopard_spot.BMP"].join("\\"),
  );
  assert.deepEqual(gameSubfolder, {
    stem: "LEOPARD_SPOT",
    fileName: "leopard_spot.bmp",
    hintPath: "Resource\\Textures\\WildPack\\leopard_spot.bmp",
  });

  // Personal or machine folders outside game roots never leak into hintPath.
  const personalPath = sanitizeAuthoredTexturePath(
    ["C:", "Users", "player", "Desktop", "private_coat.bmp"].join("\\"),
  );
  assert.deepEqual(personalPath, {
    stem: "PRIVATE_COAT",
    fileName: "private_coat.bmp",
    hintPath: "",
  });

  const traversalPath = sanitizeAuthoredTexturePath("..\\..\\outside\\fur_patch.bmp");
  assert.deepEqual(traversalPath, {
    stem: "FUR_PATCH",
    fileName: "fur_patch.bmp",
    hintPath: "",
  });

  const extracted = extractLnzAuthoredTexturePaths([
    "; comment line",
    "\\art\\textures\\packs\\stripe1.bmp 1",
    "plain_spot.bmp, 0, 64, 64",
  ]);
  assert.equal(extracted.get("STRIPE1")?.hintPath, "art\\textures\\packs\\stripe1.bmp");
  assert.equal(extracted.get("PLAIN_SPOT")?.fileName, "plain_spot.bmp");
  assert.equal(extracted.get("PLAIN_SPOT")?.hintPath, "");

  const details = buildTextureDetailsList([
    { stem: "BUNDLED_FUR", rawPath: "\\Resource\\Textures\\bundled_fur.bmp", status: "bundled", source: "coat" },
    { stem: "HAT_PLAID", rawPath: "\\Resource\\Textures\\Plaid\\hat_plaid.bmp", status: "missing", source: "clothes: Tartan Cap" },
  ]);
  assert.equal(details[0].stem, "HAT_PLAID", "Missing textures sort ahead of loaded textures");

  const petzBreedNotice = formatMissingTexturesNotice({
    game: "petz",
    kind: "pet",
    breedName: " Lynx ",
    needsCustomBreed: true,
    details,
  });
  assert.match(petzBreedNotice, /hat_plaid\.bmp \(clothes: Tartan Cap; in Resource\\Textures\\Plaid\)/);
  assert.match(petzBreedNotice, /Hex options → Breed…/);

  const oddballzNotice = formatMissingTexturesNotice({
    game: "oddballz",
    kind: "creature",
    details: [{ stem: "COW9", fileName: "cow9.bmp", hintPath: "art\\textures\\cow9.bmp", status: "missing", sources: ["appearance"] }],
  });
  assert.match(oddballzNotice, /Oddballz art\\textures folder/);

  assert.match(
    formatMissingPaletteNotice({ game: "oddballz", paletteName: "neon.palette.json", kind: "creature" }),
    /Add neon\.palette\.json under Hex options to use your creature’s own colors/,
  );
});

test("parsePaletteBmpFile accepts Reframed .palette.json, 256-color .bmp, and Adobe .act palettes identically", async () => {
  const { isPaletteCandidateFileName, parsePaletteBmpFile } = await import("../../web/petz/image/paint-palettes.js");
  const { writeReframedPaletteJson } = await import("../../web/shared/browser-palette-file.js");

  assert.equal(isPaletteCandidateFileName("neon.bmp"), true);
  assert.equal(isPaletteCandidateFileName("neon.palette.json"), true);
  assert.equal(isPaletteCandidateFileName("neon.act"), true);
  assert.equal(isPaletteCandidateFileName("pose.json"), false);

  const bgra = new Uint8Array(1024);
  const act768 = new Uint8Array(768);
  const bmp = new Uint8Array(54 + 1024 + 256);
  const view = new DataView(bmp.buffer);
  bmp.set([0x42, 0x4d]);
  view.setUint32(2, bmp.length, true);
  view.setUint32(10, 54 + 1024, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, 16, true);
  view.setInt32(22, 16, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  view.setUint32(34, 256, true);
  view.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    const r = (i * 9 + 15) & 255;
    const g = (255 - i) & 255;
    const b = (i * 5 + 80) & 255;
    bgra.set([b, g, r, 0], i * 4);
    bmp.set([b, g, r, 0], 54 + i * 4);
    act768.set([r, g, b], i * 3);
  }
  const jsonBytes = writeReframedPaletteJson(bgra, { name: "Aurora.bmp" });

  const fromBmp = parsePaletteBmpFile(bmp, "Aurora.bmp");
  const fromJson = parsePaletteBmpFile(jsonBytes, "Aurora.palette.json");
  const fromAct = parsePaletteBmpFile(act768, "Aurora.act");

  assert.equal(fromBmp.name, "Aurora");
  assert.equal(fromJson.name, "Aurora");
  assert.equal(fromAct.name, "Aurora");
  assert.deepEqual(fromJson.hex, fromBmp.hex);
  assert.deepEqual(fromAct.hex, fromBmp.hex);
  assert.deepEqual([...fromJson.oddballzRgb], [...fromBmp.oddballzRgb]);
  assert.deepEqual([...fromAct.oddballzRgb], [...fromBmp.oddballzRgb]);
});
