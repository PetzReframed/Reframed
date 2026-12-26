// Direct browser construction of Babyz live forms and 3D toy models from binary v14 BHD/BDT animation resources and
// LNZ appearance texts (web/babyz/raw-poses.mjs): BabyModifyRawBallzData [Move] and [Project Ball], base + enlarged +
// [Ballz Info] + sizeChanges diameters, raw balls 4 & 81 alignment angle, lazy on-demand frame and GenerateDiffFrame
// layer lookup across BDT groups, and 3D toy/doll/bunny/clothes model building.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel} from "../../web/babyz/ball-model-drawing.mjs";
import {drawBabyFrame, houseAppearance, liveFrameAttributes} from "../../web/babyz/live-models.mjs";
import {
  babyFrameAlignment,
  buildBabyLiveFormFromRaw,
  buildToyLiveModelFromRaw,
  generateLayerDiff,
  modifyRawPosePositions,
  parseLnzSections,
} from "../../web/babyz/raw-poses.mjs";
import {readBallzAnimationFrames, readBallzDirectory} from "../../web/shared/ballz-animations.js";

const PALETTE = Array.from({length: 256}, (_, i) => `#${i.toString(16).padStart(2, "0").repeat(3)}`);

// Encodes an in-memory version-14 Babyz BHD (0xd70 frame table) and one BDT resource per group.
function encodeV14Animations({ballSizes, groups, signature = "v14.0"}) {
  const ballCount = ballSizes.length;
  const sigBytes = Uint8Array.from([...signature].map(ch => ch.charCodeAt(0)).concat(0));
  const bdtFiles = [];
  const groupEnds = [];
  const frameOffsets = [];
  let totalFrames = 0;

  for (const frames of groups) {
    const chunks = [];
    let cursor = 6 + sigBytes.length;
    for (const frame of frames) {
      frameOffsets.push(cursor);
      const changes = frame.sizeChanges ?? [];
      const byteLength = 14 + ballCount * 10 + 2 + changes.length * 4;
      const buf = new Uint8Array(byteLength);
      const view = new DataView(buf.buffer);
      const bounds = frame.bounds ?? [-20, -20, -20, 20, 20, 20];
      for (let i = 0; i < 6; i++) view.setInt16(i * 2, bounds[i], true);
      view.setUint16(12, frame.flags ?? 7, true);
      for (let i = 0; i < ballCount; i++) {
        const rec = frame.balls?.[i] ?? [0, 0, 0, 0, 0, 0];
        const base = 14 + i * 10;
        view.setInt16(base, rec[0], true);
        view.setInt16(base + 2, rec[1], true);
        view.setInt16(base + 4, rec[2], true);
        view.setInt8(base + 6, rec[3] ?? 0);
        view.setInt8(base + 7, rec[4] ?? 0);
        view.setInt8(base + 8, rec[5] ?? 0);
        view.setUint8(base + 9, rec[6] ?? 0);
      }
      const changeAt = 14 + ballCount * 10;
      view.setInt16(changeAt, changes.length, true);
      changes.forEach(([ball, delta], row) => {
        view.setInt16(changeAt + 2 + row * 4, ball, true);
        view.setInt16(changeAt + 4 + row * 4, delta, true);
      });
      chunks.push(buf);
      cursor += byteLength;
      totalFrames++;
    }
    groupEnds.push(totalFrames);
    const bdt = new Uint8Array(cursor);
    const headerView = new DataView(bdt.buffer);
    headerView.setUint32(0, cursor, true);
    headerView.setUint16(4, 14, true);
    bdt.set(sigBytes, 6);
    let at = 6 + sigBytes.length;
    for (const chunk of chunks) {
      bdt.set(chunk, at);
      at += chunk.length;
    }
    bdtFiles.push(bdt);
  }

  const tableOffset = 0xd70;
  const bhd = new Uint8Array(tableOffset + totalFrames * 4);
  const bhdView = new DataView(bhd.buffer);
  bhdView.setUint16(0, tableOffset, true);
  bhdView.setUint16(2, 14, true);
  bhdView.setUint16(4, 14, true);
  bhdView.setUint16(6, ballCount, true);
  bhdView.setUint32(12, totalFrames, true);
  for (let i = 0; i < 6; i++) bhdView.setInt16(20 + i * 2, i < 3 ? -50 : 50, true);
  for (let i = 0; i < ballCount; i++) bhdView.setInt16(38 + i * 2, ballSizes[i], true);
  bhdView.setUint16(0x1b6, groups.length, true);
  groupEnds.forEach((end, i) => bhdView.setUint16(0x1b8 + i * 2, end, true));
  frameOffsets.forEach((offset, i) => bhdView.setUint32(tableOffset + i * 4, offset, true));

  return {bhd, bdtFiles};
}

function make120BallMasterLnz() {
  const keyBalls = Array.from({length: 13}, (_, i) => (i === 0 ? 1 : i === 1 ? 10 : i === 2 ? 81 : i === 9 ? 4 : i === 12 ? 0 : -1));
  return [
    "[Default Scales]",
    "256",
    "256",
    "",
    "[Draw Small Balls]",
    "1",
    "",
    "[Draw Linez Before Ballz]",
    "0",
    "",
    "[Key Balls]",
    ...keyBalls.map(String),
    "",
    "[Head Balls]",
    "1",
    "2",
    "3",
    "63",
    "",
    "[Head Rotation Limits]",
    "-35, 35",
    "",
    "[Head Tilt Limits]",
    "-20, 25",
    "",
  ].join("\n");
}

function make120BallAppearanceLnz(extraSections = "") {
  const ballzInfo = Array.from({length: 120}, (_, i) => {
    const fill = 20 + (i % 40);
    const diff = i === 1 ? 4 : i === 48 ? -2 : 0;
    const tex = i === 1 ? 0 : -1;
    return `${fill}, -1, 0, 0, -1, ${diff}, -1, ${tex}`;
  });
  // 18 added balls:
  // 120: measure ball on 119 (group 0)
  // 121: grip ball on 119 (group 0)
  // 122: TOY_LANDING_BALL in group 1 (omitted, keeps rotated offset!)
  // 123: mouth suckle ball with CLEAR texture slot 1 (hidden because CLEAR has only transparent 253 pixels, keeps attached!)
  // 124..131: filler added balls (124 has sizeReference 1)
  // 132..137: 6 tear balls in groups 4 and 5
  const added = [
    "119, 0, 0, -12, 45, 244, 0, 0, 0, -1, 6, 4, 0, -1",
    "119, 2, 0, 0, 45, 244, 0, 0, 0, -1, 6, 4, 0, -1",
    "4, 0, 30, -60, 45, 244, 0, 0, 0, -1, 8, 1, 1, -1",
    "1, 0, 10, -18, 150, 244, 0, 0, 0, -1, 10, 8, 0, 1",
    "1, 8, -14, 0, 85, 244, 0, 0, 0, -1, -2, 8, 0, -1, 1",
    ...Array.from({length: 7}, () => "1, 0, 0, 0, 90, 244, 0, 0, 0, -1, 4, 8, 2, -1"),
    "2, 1, 6, -14, 108, 244, 0, 0, 0, -1, 40, 8, 4, -1",
    "2, 2, 10, -14, 108, 244, 0, 0, 0, -1, 40, 8, 4, -1",
    "2, 3, 14, -14, 108, 244, 0, 0, 0, -1, 40, 8, 4, -1",
    "4, -1, 6, -14, 108, 244, 0, 0, 0, -1, 40, 8, 5, -1",
    "4, -2, 10, -14, 108, 244, 0, 0, 0, -1, 40, 8, 5, -1",
    "4, -3, 14, -14, 108, 244, 0, 0, 0, -1, 40, 8, 5, -1",
  ];
  return [
    "[Texture List]",
    "\\art\\textures\\skin.bmp 1",
    "\\art\\textures\\clear.bmp 0",
    "",
    "[Ballz Info]",
    ...ballzInfo,
    "",
    "[Add Ball]",
    ...added,
    "",
    "[Omissions]",
    "122",
    "",
    "[Eyes]",
    "2, 3",
    "4, 5",
    "",
    "[256 Eyelid Color]",
    "70",
    "",
    "[Linez]",
    "0, 1, 0, -1, -1, -1, 100, 100, -1, 0",
    "",
    "[Polygons]",
    "6, 7, 8, 9, 95, -1, -1, 0, -1",
    "",
    "[Paint Ballz]",
    "1, 30, 0, 0, -1, 110, -1, 0, -1, 0, 0, 1",
    "1, -40, 0, 1, 0, 200, -1, 0, -1, 0, -1, 1",
    "1, 0, 0, 1, 0, 200, -1, 0, -1, 0, -1, 1",
    "1, -50, 1, 0, 0, 200, -1, 0, -1, 0, -1, 1",
    "",
    "[Thin/Fat]",
    "1, -6, 12",
    "",
    "[Eyelash Info]",
    "4, 6, 5, -1",
    "16",
    "50",
    "220",
    "4, -1",
    "2, -1",
    "",
    extraSections,
  ].join("\n");
}

test("babyFrameAlignment computes raw balls 4 & 81 heading and ignores separations below 500", () => {
  const shortPositions = new Int16Array(80 * 3);
  assert.equal(babyFrameAlignment(shortPositions, 80), null);

  const pos = new Int16Array(120 * 3);
  // dx = 22, dz = 3 -> dx^2 + dz^2 = 484 + 9 = 493 < 500 -> null.
  pos[81 * 3] = 10;
  pos[81 * 3 + 2] = -5;
  pos[4 * 3] = 32;
  pos[4 * 3 + 2] = -2;
  assert.equal(babyFrameAlignment(pos, 120), null);

  // dx = 20, dz = 10 -> 400 + 100 = 500 -> atan2(10, 20) * 256 / 2pi = 18.89 -> 19.
  pos[4 * 3] = 30;
  pos[4 * 3 + 2] = 5;
  assert.equal(babyFrameAlignment(pos, 120), 19);

  // Straight along -Z: dx = 0, dz = -25 -> -64.
  pos[4 * 3] = 10;
  pos[4 * 3 + 2] = -30;
  assert.equal(babyFrameAlignment(pos, 120), -64);
});

test("modifyRawPosePositions applies [Move] with reference rotations before [Project Ball] truncation", () => {
  // 4 balls:
  // Ball 0 (anchor): at (10, -20, 30), rotated 64 around Y (ry = 64 -> XZ quarter turn: (x, z) -> (z, -x)).
  // Ball 1 (target): at (10, 0, 30).
  //   Move 1: [1, 12, 0, 0, 0] (offset (12, 0, 0) rotated by ball 0's ry=64 -> (0, 0, -12)) -> (10, 0, 18).
  //   Move 2: [1, 0, -7, 0] (own angles 0 -> (0, -7, 0)) -> (10, -7, 18).
  //   Project: [0, 1, 135] from ball 0 (10, -20, 30) to ball 1 (10, -7, 18):
  //     dy = -7 - (-20) = 13 -> trunc(13 * 135 / 100) = trunc(17.55) = 17 -> -20 + 17 = -3.
  //     dz = 18 - 30 = -12 -> trunc(-12 * 135 / 100) = trunc(-16.2) = -16 -> 30 - 16 = 14.
  //   Project targeting added ball 5 (>= baseCount 4) must be skipped.
  const positions = Int16Array.of(
    10, -20, 30,
    10, 0, 30,
    0, 0, 0,
    -5, 5, -5,
  );
  const rotations = Int8Array.of(
    0, 64, 0,
    0, 0, 0,
    0, 0, 0,
    0, 0, 0,
  );
  const moves = [
    {target: 1, reference: 0, offset: [12, 0, 0]},
    {target: 1, reference: 1, offset: [0, -7, 0]},
  ];
  const projections = [
    {anchor: 0, target: 1, percent: 135},
    {anchor: 0, target: 5, percent: 200},
  ];
  const modified = modifyRawPosePositions(positions, rotations, 4, moves, projections);
  assert.deepEqual([...modified.subarray(0, 6)], [10, -20, 30, 10, -3, 14]);

  const later = Int16Array.from(modified);
  later[3] = 15;
  later[5] = 8;
  assert.deepEqual(generateLayerDiff(modified, later, 4), [[1, 5, 0, -6]]);
});

test("buildBabyLiveFormFromRaw decodes v14 BDT groups lazily on demand with moves, projections, sizeChanges and layers", () => {
  const ballSizes = Array.from({length: 120}, (_, i) => (i === 1 ? 30 : i === 48 ? 20 : 12));
  const makeFrameBalls = (shiftX = 0, headY = -20) =>
    Array.from({length: 120}, (_, i) => {
      if (i === 0) return [0, 0, 20, 0, 0, 0];
      if (i === 1) return [shiftX, headY, 10, 0, 0, 0];
      if (i === 2) return [shiftX - 8, headY, 2, 0, 0, 0];
      if (i === 3) return [shiftX - 7, headY, 0, 0, 0, 0];
      if (i === 4) return [shiftX + 30, 10, 20, 0, 0, 0];
      if (i === 5) return [shiftX + 8, headY, 0, 0, 0, 0];
      if (i === 81) return [shiftX, 0, 20, 0, 0, 0];
      return [shiftX + (i % 5), i % 7, 25, 0, 0, 0];
    });

  // 4 groups across 6 global frames:
  // Group 0: frame 0
  // Group 1: frames 1, 2
  // Group 2: frame 3 (with sizeChanges on ball 1 and ball 48)
  // Group 3: frames 4, 5 (expression layer reference 4 and target 5)
  const {bhd, bdtFiles} = encodeV14Animations({
    ballSizes,
    groups: [
      [{balls: makeFrameBalls(0, -20), flags: 7}],
      [{balls: makeFrameBalls(10, -20), flags: 0x18}, {balls: makeFrameBalls(20, -20), flags: 0x20}],
      [{balls: makeFrameBalls(5, -24), flags: 0, sizeChanges: [[1, 8], [48, -4]]}],
      [{balls: makeFrameBalls(0, -20)}, {balls: makeFrameBalls(0, -14)}],
    ],
  });

  const directory = readBallzDirectory(bhd);
  assert.equal(directory.version, 14);
  assert.equal(directory.ballCount, 120);
  assert.equal(directory.frameCount, 6);
  assert.equal(directory.groupCount, 4);

  const extraLnz = [
    "[Head Enlargement]",
    "110",
    "0",
    "",
    "[Feet Enlargement]",
    "90",
    "0",
    "",
    "[Move]",
    "1, 0, -4, 0",
    "",
    "[Project Ball]",
    "81, 1, 125",
    "81, 124, 150",
  ].join("\n");

  const textures = {
    SKIN: {width: 8, height: 8, pixels: new Uint8Array(64).fill(14)},
    CLEAR: {width: 8, height: 8, pixels: new Uint8Array(64).fill(253)},
  };

  const loadedGroups = [];
  const form = buildBabyLiveFormFromRaw({
    directory,
    getGroupFrames(groupIndex) {
      loadedGroups.push(groupIndex);
      return readBallzAnimationFrames(bdtFiles[groupIndex], directory, groupIndex);
    },
    masterLnzText: make120BallMasterLnz(),
    appearanceLnzText: make120BallAppearanceLnz(extraLnz),
    palette: PALETTE,
    textures,
  });

  // Zero BDT groups decoded before frames are accessed!
  assert.deepEqual(loadedGroups, []);
  assert.equal(form.frameCount, 6);
  assert.equal(form.groupCount, 4);
  assert.equal(0 in form.frames, true);
  assert.equal(5 in form.frames, true);
  assert.equal(6 in form.frames, false);
  assert.deepEqual(loadedGroups, []);

  // Enlargement + [Ballz Info] size difference:
  // Ball 1 (in [Head Balls]): BHD 30 * 110 / 100 = 33, + diff 4 = 37.
  // Ball 48 (in FOOT_BALLS): BHD 20 * 90 / 100 = 18, + diff -2 = 16.
  assert.equal(form.balls[1].diameter, 37);
  assert.equal(form.balls[48].diameter, 16);

  // Clear mouth ball 123 is hidden (shown: false) while keeping its attached offset. Landing ball 122 keeps its
  // attached offset, ball 124 keeps sizeReference 1, six tear balls 132..137 have diameters [1, 1, 0, 0, 1, 1], and
  // one chicken pox spot precedes the 0-size terminator.
  assert.equal(form.balls[123].shown, false);
  assert.deepEqual(form.attached["123"], [1, 0, 10, -18]);
  assert.deepEqual(form.attached["122"], [4, 0, 30, -60]);
  assert.equal(form.balls[124].sizeReference, 1);
  assert.deepEqual(form.tears, [132, 133, 134, 135, 136, 137]);
  assert.deepEqual(form.tears.map(i => form.balls[i].diameter), [1, 1, 0, 0, 1, 1]);
  assert.equal(form.spots.length, 1);
  assert.equal(form.spots[0].size, 40);
  assert.equal(form.spots[0].at, 1);

  // Accessing frame 2 loads ONLY group 1.
  const entry2 = form.frames[2];
  assert.deepEqual(loadedGroups, [1]);
  assert.equal(entry2.diameters, undefined);
  // Raw ball 4 is at (50, 10, 20), ball 81 at (20, 0, 20) -> dx = 30, dz = 0 -> alignment = 0.
  assert.equal(entry2.alignment, 0);
  assert.equal(entry2.flags, 0x20);
  // Ball 1 raw (20, -20, 10) -> Move (0, -4, 0) -> (20, -24, 10) -> Project 125% from ball 81 (20, 0, 20):
  //   y: 0 + trunc(-24 * 125 / 100) = -30, z: 20 + trunc(-10 * 125 / 100) = 20 - 12 = 8.
  assert.deepEqual(entry2.frame[1].slice(0, 3), [20, -30, 8]);

  // Accessing frame 1 in the same group 1 decodes no additional BDT group.
  assert.equal(form.frames["1"].frame[1][0], 10);
  assert.deepEqual(loadedGroups, [1]);

  // Frame 3 (group 2) applies per-frame sizeChanges on top of resting diameters.
  const entry3 = form.frames[3];
  assert.deepEqual(loadedGroups, [1, 2]);
  assert.equal(entry3.diameters[1], 37 + 8);
  assert.equal(entry3.diameters[48], 16 - 4);

  // Layer diff "4:5" loads group 3 on demand and computes GenerateDiffFrame after [Move] and [Project Ball]:
  // Frame 4 ball 1 y is (-20 - 4) * 1.25 = -30 and Frame 5 ball 1 y is trunc((-14 - 4) * 1.25) = -22 (dy = +8),
  // while unprojected head balls 2, 3 and 5 move from -20 to -14 (dy = +6).
  const layerMoves = form.layers["4:5"];
  assert.deepEqual(loadedGroups, [1, 2, 3]);
  assert.deepEqual(layerMoves, [[1, 0, 8, 0], [2, 0, 6, 0], [3, 0, 6, 0], [5, 0, 6, 0]]);

  // Compatible with drawBabyFrame, liveFrameAttributes and houseAppearance without decoding group 0!
  const picture = drawBabyFrame(form, 3, null, 16, null, "4:5 tears");
  assert.ok(picture.width > 0 && picture.height > 0);
  const attrs = liveFrameAttributes(form, 2, {"data-suckle-ball": 123, "data-landing-ball": 122});
  assert.match(attrs["data-suckle-ball"], /^-?\d+,-?\d+$/);
  assert.deepEqual(loadedGroups, [1, 2, 3]);

  const withAppearances = {
    ...form,
    appearances: {
      positions: {},
      layers: form.layers,
      forms: {ALT: {form: {...form, balls: form.balls.map((b, i) => (i === 1 ? {...b, diameter: 41} : b))}, lids: form.lidColors}},
    },
  };
  const switched = houseAppearance(withAppearances, "ALT", null, 0);
  // Still has not decoded group 0!
  assert.deepEqual(loadedGroups, [1, 2, 3]);
  assert.equal(switched.frames[3].diameters[1], 41 + 8);
});

test("parseLnzSections resolves seeded #N, #N.index and #N.letter variation branches", () => {
  const text = [
    "[Ballz Info]",
    "#2",
    "10, -1, 0, 0, -1, 0, -1, -1",
    "#1",
    "20, -1, 0, 0, -1, 0, -1, -1",
    "##",
    "#2.0",
    "30, -1, 0, 0, -1, 0, -1, -1",
    "#1",
    "40, -1, 0, 0, -1, 0, -1, -1",
    "##",
    "#3.A",
    "50, -1, 0, 0, -1, 0, -1, -1",
    "#2",
    "60, -1, 0, 0, -1, 0, -1, -1",
    "#1",
    "70, -1, 0, 0, -1, 0, -1, -1",
    "##",
  ].join("\n");
  const s1 = parseLnzSections(text, {variationSeed: 1});
  assert.equal(s1["ballz info"].length, 3);
  // #2 and #2.0 share cache slot 0, so both pick the same branch (10 & 30, or 20 & 40).
  const firstVal = Number(s1["ballz info"][0].split(",")[0]);
  const secondVal = Number(s1["ballz info"][1].split(",")[0]);
  assert.equal(secondVal - firstVal, 20);
});

test("buildToyLiveModelFromRaw builds chained-attachment dolls, 8-field bunny lines and outlined toys", () => {
  const {bhd, bdtFiles} = encodeV14Animations({
    ballSizes: [16, 12, 10],
    groups: [[
      {balls: [[0, 0, 10, 0, 0, 0], [0, -12, 6, 0, 64, 0], [10, 8, 4, 0, 0, 0]]},
      {balls: [[2, 0, 10, 0, 0, 0], [2, -14, 6, 0, 64, 0], [12, 8, 4, 0, 0, 0]], sizeChanges: [[0, 6]]},
    ]],
  });
  const lnzText = [
    "[Num Ballz]",
    "3",
    "[Default Scales]",
    "256",
    "256",
    "[Ballz Info]",
    "40, -1, 0, 0, -1, 2, -1, -1",
    "55, -1, 0, 0, -1, 0, -1, -1",
    "70, -1, 0, 0, -1, 0, -1, -1",
    "[Add Ball]",
    // Added ball 3 attaches to ball 1 (which has ry=64 -> offset (8, 0, 0) turns to (0, 0, -8)) in group 0.
    "1, 8, 0, 0, 80, -1, 0, 0, 0, -1, 8, 0, 0, -1",
    // Added ball 4 chains onto added ball 3 in group 1!
    "3, 4, -2, 0, 95, -1, 0, 0, 0, -1, 6, 0, 1, -1",
    // Added ball 5 is in inactive group 2 -> parked (null record, shown: false).
    "0, 20, 20, 0, 110, -1, 0, 0, 0, -1, 10, 0, 2, -1",
    "[Linez]",
    // 8-field BUNNY-style line rows (no explicit outline column, no [Draw Linez Before Ballz] section).
    "0, 1, 0, 40, -1, -1, 100, 100",
    "1, 3, 0, 80, 244, 244, 80, 80",
  ].join("\n");

  const model = buildToyLiveModelFromRaw({
    directory: bhd,
    bdtBytes: bdtFiles[0],
    groupIndex: 0,
    frameIndex: 1,
    lnzText,
    palette: PALETTE,
    outlined: true,
    roll: -64,
    activeGroups: [0, 1],
    name: "Clown Doll",
  });

  assert.equal(model.outline, true);
  assert.equal(model.roll, -64);
  assert.equal(model.drawLinesBeforeBalls, true);
  assert.equal(model.balls[0].diameter, 16 + 2 + 6);
  // Ball 1 at (2, -14, 6) with ry=64 turns added ball 3 offset (8, 0, 0) to (0, 0, -8) at (2, -14, -2), and
  // chained added ball 4 offset (4, -2, 0) with inherited ry=64 turns to (0, -2, -4) at (2, -16, -6).
  assert.deepEqual(model.frame[3], [2, -14, -2, 0, 64, 0]);
  assert.deepEqual(model.frame[4], [2, -16, -6, 0, 64, 0]);
  assert.equal(model.frame[5], null);
  assert.equal(model.balls[5].shown, false);
  // 8-field lines infer outline -1 without edge colors and 0 with edge colors.
  assert.deepEqual(model.lines.map(l => l.outline), [-1, 0]);

  const picture = drawBallModel(model);
  assert.ok(picture.width > 0 && picture.height > 0);
  // Palette 244 outline pixels present on the rendered 3D toy.
  let hasOutline = false;
  for (let i = 0; i < picture.data.length; i += 4) {
    if (picture.data[i + 3] && picture.data[i] === 0xf4) {
      hasOutline = true;
      break;
    }
  }
  assert.equal(hasOutline, true);
});
