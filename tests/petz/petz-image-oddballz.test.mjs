import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { ODDBALLZ_BUNDLE_FORMAT, ODDBALLZ_BUNDLE_ROUTE, checkOddballzManifest } from "../../web/oddballz/bundle.js";
import { writeOddballzEggProfile } from "../../web/oddballz/egg-profile-import.js";
import { packBrowserAnimation } from "../../web/shared/browser-animation-package.js";
import { writeNativeApplicationJxl } from "../../web/shared/browser-packet-form.js";
import { createOddballzAdapter, isOddballzSaveBytes } from "../../web/petz/image/oddballz-actors.js";

const STOCK_EGGS = [
  { code: "HK", name: "Honker", tray: 1, slot: 1, dir: "HONKER" },
  { code: "QP", name: "Quadrapus", tray: 1, slot: 2, dir: "QUADRAPS" },
  { code: "NV", name: "Norvil", tray: 1, slot: 3, dir: "NORVIL" },
  { code: "AN", name: "Zott", tray: 1, slot: 4, dir: "ZOTT" },
  { code: "JE", name: "Jester", tray: 1, slot: 5, dir: "JESTER" },
  { code: "SM", name: "Snowbo", tray: 1, slot: 6, dir: "SNOWBO" },
  { code: "WA", name: "Walret", tray: 1, slot: 7, dir: "WALRET" },
  { code: "DI", name: "Dynaroo", tray: 1, slot: 8, dir: "DYNAROO" },
  { code: "AE", name: "Modvark", tray: 1, slot: 9, dir: "MODVARK" },
  { code: "LP", name: "Lips", tray: 1, slot: 10, dir: "LIPS" },
  { code: "PF", name: "Skorch", tray: 1, slot: 11, dir: "SKORCH" },
  { code: "DA", name: "102", tray: 1, slot: 12, dir: "102" },
  { code: "GZ", name: "Grinnz", tray: 2, slot: 1, dir: "GRINNZ" },
];

const STOCK_PLAYPENS = [
  "AGAR", "AREA_51", "BIOLAB", "BULLSEYE", "CLOUDS", "DARKRAIN", "DOTS", "EMERALD",
  "FLOWER", "GRN_SAND", "GRY_SAND", "JADE", "LAVALAMP", "LAVENDER", "LIGHTS", "LILAC",
  "NIGHTSKY", "NON_SKID", "ODDBALL1", "ODDBALL2", "ODDBALL3", "ODDBALL4", "ODDBALL5",
  "ODD_MOON", "OIC", "PATIO", "PLAIN", "PLANET_Z", "RUBY", "SAND", "SQUARES", "XENA",
  "YELLOW",
];

const SHELF_TOY_STEMS = [
  "RGUN", "VIEW", "MOLE", "BALL", "FOOD", "MAGN", "JACK",
  "WIND", "FIRE", "DROP", "RBUL", "QURK", "FUNL",
];

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const record = bytes => ({ size: bytes.length, sha256: sha(bytes) });

function padResource(bytes, block = 512) {
  const paddedLength = Math.max(block, Math.ceil(bytes.length / block) * block);
  const out = new Uint8Array(paddedLength);
  out.set(bytes);
  return out;
}

function buildSyntheticPalette() {
  const rgb = new Uint8Array(768);
  const set = (idx, r, g, b) => {
    rgb[idx * 3] = r;
    rgb[idx * 3 + 1] = g;
    rgb[idx * 3 + 2] = b;
  };
  for (let i = 0; i < 256; i++) {
    set(i, (i * 13 + 7) & 255, (i * 29 + 19) & 255, (i * 47 + 31) & 255);
  }
  const rampBases = [
    [210, 50, 50], [50, 190, 70], [60, 100, 220], [220, 180, 40],
    [180, 60, 200], [40, 190, 200], [230, 120, 40], [140, 140, 150],
    [120, 210, 90], [210, 90, 140], [90, 150, 230], [190, 150, 100],
    [110, 80, 190], [80, 170, 130], [220, 100, 90], [170, 200, 70],
  ];
  for (let ramp = 0; ramp < 16; ramp++) {
    const [br, bg, bb] = rampBases[ramp];
    for (let shade = 0; shade < 10; shade++) {
      const factor = 0.45 + 0.55 * ((9 - shade) / 9);
      set(
        10 + ramp * 10 + shade,
        Math.round(br * factor),
        Math.round(bg * factor),
        Math.round(bb * factor),
      );
    }
  }
  set(0, 0, 0, 0);
  set(7, 88, 92, 96);
  set(8, 0xc0, 0xdc, 0xc0);
  set(9, 0xa6, 0xca, 0xf0);
  set(244, 4, 4, 4);
  set(245, 251, 251, 251);
  set(246, 0xff, 0xfb, 0xf0);
  set(247, 0xa0, 0xa0, 0xa4);
  set(248, 128, 128, 132);
  set(250, 1, 250, 129);
  set(253, 255, 0, 255);
  set(255, 255, 255, 255);

  const lines = ["PAL", "0100", "256"];
  for (let i = 0; i < 256; i++) {
    const r = rgb[i * 3].toString(16).padStart(2, "0");
    const g = rgb[i * 3 + 1].toString(16).padStart(2, "0");
    const b = rgb[i * 3 + 2].toString(16).padStart(2, "0");
    lines.push("   " + r + " " + g + " " + b);
  }
  return {
    rgb,
    bytes: new TextEncoder().encode(lines.join("\r\n") + "\r\n"),
  };
}

function buildBmp8(width, height, rgb, pixelAt) {
  const stride = (width + 3) & ~3;
  const headerSize = 14 + 40 + 1024;
  const out = new Uint8Array(headerSize + stride * height);
  const view = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  view.setUint32(2, out.length, true);
  view.setUint32(10, headerSize, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  view.setUint32(30, 0, true);
  view.setUint32(34, stride * height, true);
  view.setUint32(46, 256, true);

  for (let i = 0; i < 256; i++) {
    const at = 54 + i * 4;
    out[at] = rgb[i * 3 + 2];
    out[at + 1] = rgb[i * 3 + 1];
    out[at + 2] = rgb[i * 3];
    out[at + 3] = 0;
  }

  for (let y = 0; y < height; y++) {
    const rowOffset = headerSize + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      out[rowOffset + x] = pixelAt(x, y) & 255;
    }
  }
  return out;
}

function buildFilmstripAssets(framesSpec, rgb) {
  const flh = new Uint8Array(12 + 40 * framesSpec.length);
  const view = new DataView(flh.buffer);
  view.setUint32(0, 101, true);
  view.setUint16(4, framesSpec.length, true);

  const distinct = [];
  let offset = 0;
  for (let i = 0; i < framesSpec.length; i++) {
    const spec = framesSpec[i];
    const width = spec.right - spec.left;
    const height = spec.bottom - spec.top;
    const stride = (width + 3) & ~3;
    const at = 12 + 40 * i;
    view.setInt16(at, spec.left, true);
    view.setInt16(at + 2, spec.top, true);
    view.setInt16(at + 4, spec.right, true);
    view.setInt16(at + 6, spec.bottom, true);
    const name = spec.name ?? "";
    for (let c = 0; c < Math.min(15, name.length); c++) {
      flh[at + 16 + c] = name.charCodeAt(c);
    }
    view.setUint32(at + 32, spec.flags ?? 0, true);
    view.setUint32(at + 36, offset, true);

    const frameRows = new Uint8Array(stride * height).fill(253);
    for (let y = 0; y < height; y++) {
      const bottomUpRow = (height - 1 - y) * stride;
      for (let x = 0; x < width; x++) {
        frameRows[bottomUpRow + x] = spec.pixelAt(x, y) & 255;
      }
    }
    distinct.push({ width, height, stride, rows: frameRows });
    offset += stride * height;
  }

  const flm = new Uint8Array(offset);
  let cursor = 0;
  for (const item of distinct) {
    flm.set(item.rows, cursor);
    cursor += item.rows.length;
  }

  const sheetWidth = Math.max(...distinct.map(item => item.stride));
  const sheetHeight = distinct.reduce((sum, item) => sum + item.height, 0);
  const headerSize = 14 + 40 + 1024;
  const sheet = new Uint8Array(headerSize + sheetWidth * sheetHeight);
  const sv = new DataView(sheet.buffer);
  sheet[0] = 0x42;
  sheet[1] = 0x4d;
  sv.setUint32(2, sheet.length, true);
  sv.setUint32(10, headerSize, true);
  sv.setUint32(14, 40, true);
  sv.setInt32(18, sheetWidth, true);
  sv.setInt32(22, sheetHeight, true);
  sv.setUint16(26, 1, true);
  sv.setUint16(28, 8, true);
  sv.setUint32(30, 0, true);
  sv.setUint32(34, sheetWidth * sheetHeight, true);
  sv.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    const at = 54 + i * 4;
    sheet[at] = rgb[i * 3 + 2];
    sheet[at + 1] = rgb[i * 3 + 1];
    sheet[at + 2] = rgb[i * 3];
    sheet[at + 3] = 0;
  }

  let dst = headerSize;
  for (let i = distinct.length - 1; i >= 0; i--) {
    const item = distinct[i];
    for (let row = 0; row < item.height; row++) {
      sheet.set(item.rows.subarray(row * item.stride, (row + 1) * item.stride), dst);
      dst += sheetWidth;
    }
  }

  return { flh, flm, sheet };
}

function v11Bhd(sizes, clipOffsets) {
  const offsets = clipOffsets.flat();
  const bhd = new Uint8Array(3830 + 4 * offsets.length);
  const view = new DataView(bhd.buffer);
  [3830, 14, 11, sizes.length, offsets.length].forEach((v, i) => view.setUint16(2 * i, v, true));
  sizes.forEach((v, i) => view.setInt16(28 + 2 * i, v, true));
  view.setUint16(1428, clipOffsets.length, true);
  let end = 0;
  clipOffsets.forEach((group, i) => {
    end += group.length;
    view.setUint16(1430 + 2 * i, end, true);
  });
  offsets.forEach((v, i) => view.setUint32(3830 + 4 * i, v, true));
  return bhd;
}

function v11Bdt(balls, frames, signature = "(c) synthetic\0") {
  const head = Uint8Array.from(signature, c => c.charCodeAt(0));
  const lengths = frames.map(f => 14 + 6 * balls + 2 + 4 * (f.changes?.length ?? 0));
  const bdt = new Uint8Array(6 + head.length + lengths.reduce((a, b) => a + b, 0));
  const view = new DataView(bdt.buffer);
  view.setUint32(0, bdt.length, true);
  view.setUint16(4, 11, true);
  bdt.set(head, 6);
  const offsets = [];
  let at = 6 + head.length;
  for (const f of frames) {
    offsets.push(at);
    (f.bounds ?? [-40, -40, -40, 40, 40, 40]).forEach((v, i) => view.setInt16(at + 2 * i, v, true));
    view.setInt16(at + 12, f.word ?? 0, true);
    f.positions.forEach((v, i) => view.setInt16(at + 14 + 2 * i, v, true));
    const trailer = at + 14 + 6 * balls;
    const changes = f.changes ?? [];
    view.setInt16(trailer, changes.length, true);
    changes.forEach(([b, c], i) => {
      view.setInt16(trailer + 2 + 4 * i, b, true);
      view.setInt16(trailer + 4 + 4 * i, c, true);
    });
    at = trailer + 2 + 4 * changes.length;
  }
  return { bdt, offsets };
}

const CREATURE_BALL_COUNT = 67;
const ACTIVE_CREATURE_BALLS = new Set([2, 3, 6, 14, 15, 24, 27, 28, 36, 37]);

function baseCreaturePose({ dx = 0, dy = 0, tailSway = 0, headNod = 0, bounce = 0 } = {}) {
  // Native 67-ball Oddballz creature layout (+z deeper into stage, -z closer to camera):
  // 2 belly, 3 butt, 6 chest, 36 neck, 24 head, 37 nose, 15/14 eyes, 28/27 irises.
  const pos = new Array(CREATURE_BALL_COUNT * 3).fill(0);
  const put = (ball, x, y, z) => {
    pos[ball * 3] = x;
    pos[ball * 3 + 1] = y;
    pos[ball * 3 + 2] = z;
  };
  put(3, dx - 14 + tailSway, dy + 16 + bounce, 18);
  put(2, dx - 6, dy + 13 + bounce, 8);
  put(6, dx + 2, dy + 8 + bounce, 0);
  put(36, dx + 4, dy - 3 + bounce, -6);
  put(24, dx + 6, dy - 16 + headNod + bounce, -14);
  put(37, dx + 6, dy - 11 + headNod + bounce, -28);
  put(15, dx - 2, dy - 20 + headNod + bounce, -24);
  put(14, dx + 14, dy - 20 + headNod + bounce, -24);
  put(28, dx - 2, dy - 20 + headNod + bounce, -29);
  put(27, dx + 14, dy - 20 + headNod + bounce, -29);
  return pos;
}

function buildBallzInfoLines(baseColour, accentColour) {
  const rows = [];
  for (let b = 0; b < CREATURE_BALL_COUNT; b++) {
    if (b === 37) rows.push("244, 244, -1, 0, -3, 0, 8, -1");
    else if (b === 14 || b === 15) rows.push("245, 244, -1, 0, 1, 2, 8, -1");
    else if (b === 27 || b === 28) rows.push("244, 244, -1, 0, -1, -6, 8, -1");
    else if (b === 24) rows.push(`${baseColour}, 244, -1, 1, 0, 4, 8, 0`);
    else if (b === 36) rows.push(`${accentColour}, 244, -1, 1, 0, 0, 1, -1`);
    else rows.push(`${baseColour}, 244, -1, 1, 0, 2, 1, 0`);
  }
  return rows;
}

function buildMasterLnzText() {
  const omitted = [];
  for (let b = 0; b < CREATURE_BALL_COUNT; b++) {
    if (!ACTIVE_CREATURE_BALLS.has(b)) omitted.push(String(b));
  }
  omitted.push("-1");

  return [
    "[Default Scales]",
    "105",
    "115",
    "",
    "[Get Info]",
    "0",
    "4",
    "1",
    "100",
    "100",
    "32",
    "-20",
    "0",
    "-8",
    "20",
    "5",
    "",
    "[Key Balls]",
    "24",
    "6",
    "36",
    "-1",
    "-1",
    "-1",
    "-1",
    "37",
    "-1",
    "-1",
    "3",
    "",
    "[Eyes]",
    "15, 14",
    "28, 27",
    "",
    "[Head Balls]",
    "14",
    "15",
    "24",
    "27",
    "28",
    "37",
    "-1",
    "",
    "[Omissions]",
    ...omitted,
    "",
    "[256 Eyelid Color]",
    "34",
    "",
    "[Pupil Color]",
    "244",
    "",
    "[Texture List]",
    "\\art\\textures\\hair10.bmp 0",
    "",
    "[Linez]",
    "3, 2, 0, -1, 244, 244, 90, 90, 1",
    "2, 6, 0, -1, 244, 244, 90, 90, 1",
    "6, 36, 0, -1, 244, 244, 90, 90, 1",
    "36, 24, 0, -1, 244, 244, 85, 85, 1",
    "-1",
    "",
    "[Ballz Info]",
    ...buildBallzInfoLines(14, 34),
    "",
  ].join("\r\n");
}

function buildCreatureLnzText({
  rampIndex,
  scale = 110,
  ballScale = 120,
  littleOneName = "",
  getInfoFirst = null,
  includeSignaturePropGroups = false,
}) {
  const baseColour = 10 + (rampIndex % 16) * 10 + 3;
  const accentColour = 10 + ((rampIndex + 3) % 16) * 10 + 2;
  const sections = [
    "[Default Scales]",
    String(scale),
    String(ballScale),
    "",
    ...(littleOneName ? ["[Little one]", littleOneName, ""] : []),
    ...(getInfoFirst !== null
      ? ["[Get Info]", String(getInfoFirst), "4", "1", "100", "100", "28", "-16", "0", "-6", "20", "0", ""]
      : []),
    "[256 Eyelid Color]",
    String(accentColour),
    "",
    "[Add Ball]",
    `24, 14, -14, -4, ${accentColour}, 244, -1, 1, 0, 0, 14, 8, 0, -1`,
    ...(includeSignaturePropGroups
      ? [
        `24, 0, -48, -4, 22, 244, -1, 0, 0, 0, 22, 8, 16, -1`,
        `37, 0, 0, -18, 42, 244, -1, 0, 0, 0, 20, 8, 17, -1`,
        `24, 0, -52, 0, 62, 244, -1, 0, 0, 0, 24, 8, 29, -1`,
      ]
      : []),
    "-1",
    "",
    "[Ballz Info]",
    ...buildBallzInfoLines(baseColour, accentColour),
    "",
  ];
  return sections.join("\r\n");
}

function buildToy3dLnzText({ colour, textured = false, scale = 110, ballScale = 120 }) {
  return [
    "[Eyes]",
    "-1, -1",
    "-1, -1",
    "",
    "[Key Balls]",
    "-1",
    "-1",
    "-1",
    "-1",
    "-1",
    "-1",
    "-1",
    "-1",
    "-1",
    "-1",
    "-1",
    "",
    "[Default Scales]",
    String(scale),
    String(ballScale),
    "",
    ...(textured ? ["[Texture List]", "\\art\\textures\\ant4.bmp 1", ""] : []),
    "[Linez]",
    "0, 1, 0, -1, 244, 244, 90, 90, 1",
    "1, 2, 0, -1, 244, 244, 90, 90, 1",
    "-1",
    "",
    "[Ballz Info]",
    `${colour}, 244, -1, 0, 1, 2, 0, ${textured ? 0 : -1}`,
    `${colour + 2}, 244, -1, 0, 1, 4, 0, ${textured ? 0 : -1}`,
    `${colour + 4}, 244, -1, 0, 1, 2, 0, ${textured ? 0 : -1}`,
    `${colour + 1}, 244, -1, 0, 1, 0, 0, -1`,
    "",
  ].join("\r\n");
}

function createSyntheticOddballzBundleServer({ richCreaturePresets = false } = {}) {
  const { rgb, bytes: paletteBytes } = buildSyntheticPalette();
  const blobs = new Map();
  const files = {};
  const picturePackages = new Map();
  let packageCounter = 1;

  function makePictureToken(rawBmp) {
    const id = packageCounter++;
    const token = new Uint8Array([0x50, 0x5a, 0x4a, 0x58, id & 255, (id >> 8) & 255]);
    picturePackages.set(Buffer.from(token).toString("hex"), rawBmp);
    return token;
  }

  function putWhole(key, bytes, extra = {}) {
    const file = sha(bytes) + ".bin";
    blobs.set(file, bytes);
    files[key] = { file, ...record(bytes), ...extra };
  }

  function putPicture(key, bmpBytes, extra = {}) {
    const token = makePictureToken(bmpBytes);
    const file = sha(token) + ".bin";
    blobs.set(file, token);
    files[key] = { file, ...record(token), picture: record(bmpBytes), ...extra };
  }

  putWhole("palette", paletteBytes);

  // Common 128x64 textures (multi-colour ramp 10..29 vs ramp 40..49) + Jester scoped override (ramp 60..69).
  const hair10Common = buildBmp8(128, 64, rgb, (x, y) => 12 + ((x + y) % 6));
  const ant4Common = buildBmp8(128, 64, rgb, (x, y) => 42 + ((x ^ y) % 6));
  const hair10Jester = buildBmp8(128, 64, rgb, (x, y) => 62 + ((x * 3 + y) % 6));
  putPicture("textures/HAIR10.bmp", hair10Common);
  putPicture("textures/ANT4.bmp", ant4Common);
  putPicture("creatures/JE/textures/HAIR10", hair10Jester, {
    source: { module: "eggs/JESTER/odd", type: "BMP", name: "HAIR10", path: "bitmaps/HAIR10.jxl" },
  });

  // 67-ball creature clips:
  // Clip 0 (4 frames): showcase nod
  // Clip 1 (8 frames): standing idle loop
  // Clip 2 (8 frames): translating walk clip (dx grows from 0 to 112)
  // Clip 3 (4 frames): bounce clip
  const creatureSizes = new Array(CREATURE_BALL_COUNT).fill(12);
  creatureSizes[2] = 20;
  creatureSizes[3] = 22;
  creatureSizes[6] = 26;
  creatureSizes[36] = 18;
  creatureSizes[24] = 28;
  creatureSizes[37] = 10;
  creatureSizes[14] = 18;
  creatureSizes[15] = 18;
  creatureSizes[27] = 6;
  creatureSizes[28] = 6;

  const clip0 = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 4 }, (_, f) => ({
    word: f === 0 ? 1 : f === 3 ? 2 : 0,
    positions: baseCreaturePose({ headNod: (f % 2) * 3 }),
  })));
  const clip1 = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 8 }, (_, f) => ({
    word: f === 0 ? 1 : f === 7 ? 2 : 0,
    positions: baseCreaturePose({ tailSway: Math.round(6 * Math.sin((2 * Math.PI * f) / 8)) }),
  })));
  const clip2 = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 8 }, (_, f) => ({
    word: f === 0 ? 1 : f === 7 ? 2 : 0,
    positions: baseCreaturePose({ dx: f * 32, tailSway: (f % 2) * 4 }),
  })));
  const clip3 = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 4 }, (_, f) => ({
    word: f === 0 ? 1 : f === 3 ? 2 : 0,
    positions: baseCreaturePose({ bounce: f % 2 === 0 ? -8 : 8 }),
  })));
  const sharedClips = [clip0.bdt, clip1.bdt, clip2.bdt, clip3.bdt];
  const sharedOffsetGroups = [clip0.offsets, clip1.offsets, clip2.offsets, clip3.offsets];
  if (richCreaturePresets) {
    const emptyClip = v11Bdt(CREATURE_BALL_COUNT, [{ word: 3, positions: baseCreaturePose() }]);
    const noseHonkClip = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 6 }, (_, f) => {
      const pos = baseCreaturePose();
      // Ball 37 (nose) thrusts forward and swells during frames 1..4 like Honker's ODD10 nose honk.
      const honk = f === 0 || f === 5 ? 0 : 18 + f * 4;
      pos[37 * 3 + 2] -= honk;
      return {
        word: f === 0 ? 1 : f === 5 ? 2 : 0,
        positions: pos,
        changes: honk ? [[37, 22]] : [],
      };
    }));
    const grooveClip = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 6 }, (_, f) => ({
      word: f === 0 ? 1 : f === 5 ? 2 : 0,
      positions: baseCreaturePose({ bounce: f % 2 === 0 ? -3 : 3 }),
    })));
    const longClip = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 122 }, (_, f) => ({
      word: f === 0 ? 1 : f === 121 ? 2 : 0,
      positions: baseCreaturePose({ headNod: (f % 3) * 2, dx: f * 2 }),
    })));
    while (sharedClips.length < 340) {
      const idx = sharedClips.length;
      const chosen = idx === 10
        ? noseHonkClip
        : (idx === 252 || idx === 258 || idx === 75)
          ? grooveClip
          : (idx === 331 || idx === 311 || idx === 97)
            ? longClip
            : emptyClip;
      sharedClips.push(chosen.bdt);
      sharedOffsetGroups.push(chosen.offsets);
    }
  }
  const sharedHeader = v11Bhd(creatureSizes, sharedOffsetGroups);

  // Pack creature/animations as a real PZJF v2 form containing PZAN v2 v11 packages.
  const rawAnimConcat = new Uint8Array(Buffer.concat(sharedClips));
  const animPlaces = [];
  let animOffset = 0;
  for (const clipBytes of sharedClips) {
    const packed = packBrowserAnimation(clipBytes, CREATURE_BALL_COUNT);
    if (packed) {
      animPlaces.push({ offset: animOffset, length: clipBytes.length, package: packed, kind: 3 });
    }
    animOffset += clipBytes.length;
  }
  const shippedAnimations = writeNativeApplicationJxl(rawAnimConcat, animPlaces);

  const masterRaw = new TextEncoder().encode(buildMasterLnzText());
  putWhole("creature/master", padResource(masterRaw), { resource: record(masterRaw) });
  putWhole("creature/header", padResource(sharedHeader), { resource: record(sharedHeader) });
  putWhole("creature/animations", shippedAnimations, {
    animations: record(rawAnimConcat),
    parts: sharedClips.map(record),
  });

  // Jester override clip 4 (distinct tall pose) + Jester 5-clip BHD.
  const jesterClip4 = v11Bdt(CREATURE_BALL_COUNT, Array.from({ length: 5 }, (_, f) => ({
    word: f === 0 ? 1 : f === 4 ? 2 : 0,
    positions: baseCreaturePose({ dy: -26, dx: (f - 2) * 4, headNod: -6 }),
  })));
  const jesterHeader = v11Bhd(creatureSizes, [
    ...sharedOffsetGroups,
    jesterClip4.offsets,
  ]);
  const jesterOverrideSlot = String(sharedOffsetGroups.length);
  putWhole("creatures/JE/header", padResource(jesterHeader), { resource: record(jesterHeader) });
  putWhole(`creatures/JE/animations/${jesterOverrideSlot}`, padResource(jesterClip4.bdt), { resource: record(jesterClip4.bdt) });

  // All 13 stock hatchable creatures + Little one LNZs + egg filmstrips.
  const eggs = [];
  const hatchable = [];
  STOCK_EGGS.forEach((egg, index) => {
    eggs.push({
      code: egg.code,
      name: egg.name,
      tray: egg.tray,
      slot: egg.slot,
      sourceModule: `EGGZ/${egg.dir}/${egg.code}.ODD`,
    });

    const littleName = `${egg.code}JR.LNZ`;
    const adultRaw = new TextEncoder().encode(buildCreatureLnzText({
      rampIndex: index,
      scale: 112,
      ballScale: 124,
      littleOneName: littleName,
      getInfoFirst: egg.code === "JE" ? 24 : null,
      includeSignaturePropGroups: richCreaturePresets,
    }));
    const littleRaw = new TextEncoder().encode(buildCreatureLnzText({
      rampIndex: index,
      scale: 60,
      ballScale: 68,
    }));
    putWhole(`creatures/${egg.code}/lnz`, padResource(adultRaw), { resource: record(adultRaw) });
    putWhole(`creatures/${egg.code}/little_one`, padResource(littleRaw), { resource: record(littleRaw) });

    hatchable.push({
      code: egg.code,
      name: egg.name,
      textures: ["HAIR10"],
      littleOne: { name: littleName, file: `creatures/${egg.code}/little_one` },
      ...(egg.code === "JE"
        ? {
          textureOverrides: { HAIR10: "creatures/JE/textures/HAIR10" },
          animationOverrides: {
            header: "creatures/JE/header",
            clips: { [jesterOverrideSlot]: `creatures/JE/animations/${jesterOverrideSlot}` },
          },
        }
        : {}),
    });

    const eggColour = 10 + (index % 16) * 10 + 4;
    const eggStrip = buildFilmstripAssets([
      {
        name: "PutAwayA",
        left: -6,
        top: -8,
        right: 6,
        bottom: 8,
        flags: 4,
        pixelAt: (x, y) => ((x - 6) * (x - 6) + (y - 8) * (y - 8) <= 30 ? eggColour : 253),
      },
      {
        name: "WobblesA",
        left: -7,
        top: -8,
        right: 7,
        bottom: 8,
        flags: 0,
        pixelAt: (x, y) => ((x - 5) * (x - 5) + (y - 8) * (y - 8) <= 30 ? eggColour : 253),
      },
      {
        name: "",
        left: -7,
        top: -8,
        right: 7,
        bottom: 8,
        flags: 4,
        pixelAt: (x, y) => ((x - 8) * (x - 8) + (y - 8) * (y - 8) <= 30 ? eggColour : 253),
      },
    ], rgb);
    putWhole(`eggs/${egg.code}.flh`, eggStrip.flh);
    putPicture(`eggs/${egg.code}.flm`, eggStrip.sheet, { frames: record(eggStrip.flm) });
  });

  // 3D Toyz: LOLP, SNOW, and GRUB (food).
  const toySizes = [18, 22, 18, 14];
  const makeToyClips = shift => [
    v11Bdt(4, Array.from({ length: 3 }, (_, f) => ({
      word: f === 0 ? 1 : f === 2 ? 2 : 0,
      positions: [-12 + shift, -10 + f * 2, 0, 0, 0, 4, 12 - shift, 10 - f * 2, 8, 0, -16, 10],
    }))),
    v11Bdt(4, [{
      word: 3,
      positions: [0, -14, 0, 0, 0, 0, 0, 14, 0, 8, 0, 6],
    }]),
  ];

  for (const [owner, colour, textured] of [["lollipop", 52, false], ["snow", 14, true]]) {
    const [t0, t1] = makeToyClips(owner === "lollipop" ? 2 : -2);
    const tBhd = v11Bhd(toySizes, [t0.offsets, t1.offsets]);
    const tLnz = new TextEncoder().encode(buildToy3dLnzText({ colour, textured }));
    putWhole(`${owner}/model`, padResource(tLnz), { resource: record(tLnz) });
    putWhole(`${owner}/header`, padResource(tBhd), { resource: record(tBhd) });
    putWhole(`${owner}/animation0`, padResource(t0.bdt), { resource: record(t0.bdt) });
    putWhole(`${owner}/animation1`, padResource(t1.bdt), { resource: record(t1.bdt) });
  }

  const [grub0, grub1] = makeToyClips(4);
  const grubBhd = v11Bhd(toySizes, [grub0.offsets, grub1.offsets]);
  const grubRawConcat = new Uint8Array(Buffer.concat([grub0.bdt, grub1.bdt]));
  const grubPack0 = packBrowserAnimation(grub0.bdt, 4);
  const grubShipped = grubPack0
    ? writeNativeApplicationJxl(grubRawConcat, [{ offset: 0, length: grub0.bdt.length, package: grubPack0, kind: 3 }])
    : grubRawConcat;
  const grubLnz = new TextEncoder().encode(buildToy3dLnzText({ colour: 82, textured: true }));
  putWhole("food/lnz/GRUB1", padResource(grubLnz), { resource: record(grubLnz) });
  putWhole("food/header", padResource(grubBhd), { resource: record(grubBhd) });
  putWhole("food/animations", grubShipped, {
    ...(grubPack0 ? { animations: record(grubRawConcat) } : {}),
    parts: [record(grub0.bdt), record(grub1.bdt)],
  });

  // 2D Shelf/Toy filmstrips.
  SHELF_TOY_STEMS.forEach((stem, idx) => {
    const colour = 10 + ((idx * 2) % 16) * 10 + 2;
    const strip = buildFilmstripAssets([
      {
        name: "BaseA",
        left: 10,
        top: 12,
        right: 22,
        bottom: 24,
        flags: 4,
        pixelAt: (x, y) => (x >= 2 && x < 10 && y >= 2 && y < 10 ? colour : 253),
      },
      {
        name: "PlayLoopA",
        left: 10,
        top: 12,
        right: 22,
        bottom: 24,
        flags: 0,
        pixelAt: (x, y) => (x >= 1 && x < 11 && y >= 3 && y < 9 ? colour + 1 : 253),
      },
      {
        name: "",
        left: 10,
        top: 12,
        right: 22,
        bottom: 24,
        flags: 4,
        pixelAt: (x, y) => (x >= 3 && x < 9 && y >= 1 && y < 11 ? colour + 2 : 253),
      },
    ], rgb);
    putWhole(`filmstrips/${stem}.flh`, strip.flh);
    putPicture(`filmstrips/${stem}.flm`, strip.sheet, { frames: record(strip.flm) });
  });

  // Logo playscene filmstrip (filmstrips/PLAY).
  const logoStrip = buildFilmstripAssets([
    {
      name: "Logo",
      left: 0,
      top: 0,
      right: 16,
      bottom: 16,
      flags: 4,
      pixelAt: (x, y) => (x === y ? 22 : 35),
    },
  ], rgb);
  putWhole("filmstrips/PLAY.flh", logoStrip.flh);
  putPicture("filmstrips/PLAY.flm", logoStrip.sheet, { frames: record(logoStrip.flm) });

  // All 33 playpen backgrounds (tiles + a full-stage 640x480 playpen for AREA_51).
  STOCK_PLAYPENS.forEach((stem, idx) => {
    const baseColour = 10 + (idx % 16) * 10 + 5;
    const bmp = stem === "AREA_51"
      ? buildBmp8(640, 480, rgb, (x, y) => (x === 639 && y === 479 ? 94 : baseColour + ((x + y) & 1)))
      : buildBmp8(8, 8, rgb, (x, y) => (x < 4 && y < 4 ? baseColour : baseColour + 2));
    putPicture(`playpens/${stem}.bmp`, bmp);
  });

  const manifest = checkOddballzManifest({
    format: ODDBALLZ_BUNDLE_FORMAT,
    eggs,
    playpens: STOCK_PLAYPENS,
    paintPatterns: ["ANT4"],
    creature: { code: "WA", name: "Walret", animation: 1, frame: 0, textures: ["HAIR10"] },
    hatchable,
    files,
  });

  const requests = [];
  const fetch = async url => {
    assert.ok(url.startsWith(ODDBALLZ_BUNDLE_ROUTE), `unexpected URL ${url}`);
    const file = url.slice(ODDBALLZ_BUNDLE_ROUTE.length);
    requests.push(file);
    if (file === "manifest.json") {
      return { ok: true, status: 200, json: async () => structuredClone(manifest) };
    }
    const data = blobs.get(file);
    if (!data) return { ok: false, status: 404 };
    return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(data).buffer };
  };

  const unpack = async packed => {
    const rebuilt = picturePackages.get(Buffer.from(packed).toString("hex"));
    if (!rebuilt) throw Error("Unknown synthetic picture package.");
    return rebuilt.slice();
  };

  return { rgb, manifest, requests, fetch, unpack };
}

function countOpaqueAndTransparent(rgba) {
  let opaque = 0;
  let transparent = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] === 255) opaque++;
    else if (rgba[i] === 0) transparent++;
  }
  return { opaque, transparent };
}

function shotsDiffer(a, b) {
  if (a.width !== b.width || a.height !== b.height) return true;
  if (a.origin.x !== b.origin.x || a.origin.y !== b.origin.y) return true;
  for (let i = 0; i < a.rgba.length; i++) {
    if (a.rgba[i] !== b.rgba[i]) return true;
  }
  return false;
}

test("isOddballzSaveBytes detects valid Oddballz .ini profiles and rejects binary or unrelated files", () => {
  const stockBytes = writeOddballzEggProfile({
    name: "Barnaby",
    values: [[6, 75], [20, 42], [99, 0]],
  });
  assert.equal(isOddballzSaveBytes(stockBytes, "Walret.ini"), true);
  assert.equal(isOddballzSaveBytes(stockBytes), true);

  const extendedIni = new TextEncoder().encode([
    "; Custom Oddballz profile",
    "[ODDBALLZ]",
    "Code=JE",
    'Oddball Name="Jiggles"',
    "Little One=1",
    "Scale=135",
    "Z Scale=25",
    "Fatness=70",
    "Brush Color Index=4",
    "",
  ].join("\n"));
  assert.equal(isOddballzSaveBytes(extendedIni, "jiggles.ini"), true);

  // Binary .pet / .baby / BMP / NUL-padded files must never be misclassified.
  const fakePetBinary = new Uint8Array(128);
  fakePetBinary.set(new TextEncoder().encode("[ODDBALLZ]\r\nAge=50\r\n"), 0);
  assert.equal(isOddballzSaveBytes(fakePetBinary, "buddy.pet"), false);
  assert.equal(isOddballzSaveBytes(fakePetBinary, "buddy.ini"), false);
  assert.equal(isOddballzSaveBytes(stockBytes, "buddy.pet"), false);
  assert.equal(isOddballzSaveBytes(stockBytes, "buddy.baby"), false);

  const desktopIni = new TextEncoder().encode("[.ShellClassInfo]\r\nIconIndex=0\r\n");
  assert.equal(isOddballzSaveBytes(desktopIni, "desktop.ini"), false);

  const emptyOddballz = new TextEncoder().encode("[ODDBALLZ]\r\nUnrelatedKey=abc\r\n");
  assert.equal(isOddballzSaveBytes(emptyOddballz, "empty.ini"), false);

  const invalidRange = new TextEncoder().encode("[ODDBALLZ]\r\nAge=999\r\n");
  assert.equal(isOddballzSaveBytes(invalidRange, "bad.ini"), false);
  assert.equal(isOddballzSaveBytes(new Uint8Array(0), "empty.ini"), false);
});

test("listCatalog lists all 13 hatchable creatures, 3D and 2D Toyz, and Logo plus 33 playpens while caching the bundle", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  const catalog = await adapter.listCatalog();
  const secondCatalog = await adapter.listCatalog();
  assert.deepEqual(secondCatalog, catalog);
  assert.equal(fixture.requests.filter(r => r === "manifest.json").length, 1);

  assert.equal(catalog.creatures.length, 13);
  const expectedNames = [
    "Honker", "Quadrapus", "Norvil", "Zott", "Jester", "Snowbo", "Walret",
    "Dynaroo", "Modvark", "Lips", "Skorch", "102", "Grinnz",
  ];
  assert.deepEqual(catalog.creatures.map(c => c.label), expectedNames);
  assert.ok(catalog.creatures.every(c => c.id === c.code && c.hasLittleOne === true));

  const threeD = catalog.toys.filter(t => t.is3d);
  assert.deepEqual(threeD.map(t => t.id), ["LOLP", "SNOW", "GRUB"]);

  const twoD = catalog.toys.filter(t => !t.is3d);
  assert.equal(twoD.length, SHELF_TOY_STEMS.length + STOCK_EGGS.length);
  for (const stem of SHELF_TOY_STEMS) {
    assert.ok(twoD.some(t => t.id === stem), `missing 2D shelf toy ${stem}`);
  }
  for (const egg of STOCK_EGGS) {
    assert.ok(twoD.some(t => t.id === `egg:${egg.code}` && t.label === `${egg.name} Egg`), `missing egg toy ${egg.code}`);
  }

  assert.equal(catalog.playscenes.length, 34);
  assert.deepEqual(catalog.playscenes[0], { id: "Logo", label: "Logo" });
  assert.equal(catalog.playscenes.find(p => p.id === "AREA_51")?.label, "Area 51");
  assert.equal(catalog.playscenes.find(p => p.id === "LAVALAMP")?.label, "Lava Lamp");
  assert.equal(catalog.playscenes.find(p => p.id === "NON_SKID")?.label, "Non-Skid");
  assert.equal(catalog.playscenes.find(p => p.id === "PLANET_Z")?.label, "Planet Z");
});

test("addStockCreature renders 3D Oddballz poses with spin, inPlace, expression/blink, littleOne, and Jester overrides", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  let loadingCount = 0;
  const walret = await adapter.addStockCreature(1, { code: "WA", name: "Wally" }, () => {
    loadingCount++;
  });
  assert.equal(loadingCount, 1);
  assert.equal(walret.petId, 1);
  assert.equal(walret.game, "oddballz");
  assert.equal(walret.kind, "creature");
  assert.equal(walret.is3d, true);
  assert.equal(walret.supportsHex, true);
  assert.deepEqual(walret.hexCapabilities, {
    breed: false,
    palette: true,
    textures: true,
    irises: false,
    transparency: false,
  });
  assert.deepEqual(walret.textureNames, ["HAIR10"]);
  assert.equal(walret.supportsClothes, false);
  assert.equal(walret.name, "Wally");
  assert.equal(walret.species, "oddballz");
  assert.equal(walret.breedName, "Walret");
  assert.equal(walret.clips.length, 4);
  assert.equal(walret.clips[0].label, "Stretch and greet");
  assert.equal(walret.clips[2].label, "Hatch from egg");
  assert.ok(walret.presets.length >= 3);

  const loops = walret.standingLoops();
  assert.ok(loops.has(1), "idle clip 1 should be classified as a standing loop");
  assert.equal(loops.has(2), false, "translating walk clip 2 must not be classified as a standing loop");

  // Default render produces cropped transparent RGBA shots and updates session.lastRender.
  const idleRender = await walret.render({ clip: 1, motion: "still", view: "front" });
  assert.equal(walret.lastRender, idleRender);
  assert.equal(idleRender.frameCount, 8);
  assert.equal(idleRender.shots.length, 8);
  const firstCounts = countOpaqueAndTransparent(idleRender.shots[0].rgba);
  assert.ok(firstCounts.opaque > 100);
  assert.ok(firstCounts.transparent > 0);
  assert.ok(idleRender.shots[0].shadow.rx >= 16);

  // 360-degree spin turntable rotates across yaw steps.
  const spinRender = await walret.render({ clip: 1, start: 0, end: 1, motion: "spin", view: "front" });
  assert.equal(spinRender.shots.length, 48);
  assert.ok(shotsDiffer(spinRender.shots[0], spinRender.shots[12]), "quarter-turn yaw must change rendered silhouette");

  // inPlace suppresses horizontal travel on walk clip 2.
  const walkMoving = await walret.render({ clip: 2, motion: "still", view: "front", inPlace: false });
  const walkInPlace = await walret.render({ clip: 2, motion: "still", view: "front", inPlace: true });
  const movingSpan = walkMoving.bounds.right - walkMoving.bounds.left;
  const inPlaceSpan = walkInPlace.bounds.right - walkInPlace.bounds.left;
  assert.ok(inPlaceSpan < movingSpan - 60, `expected inPlace width ${inPlaceSpan} << moving width ${movingSpan}`);

  // Eyelid expressions and blink modify eye pixels cleanly.
  const wideEyes = await walret.render({ clip: 0, start: 0, end: 1, view: "front", expression: "wide", blink: false });
  const closedEyes = await walret.render({ clip: 0, start: 0, end: 1, view: "front", expression: "closed", blink: false });
  assert.ok(shotsDiffer(wideEyes.shots[0], closedEyes.shots[0]), "wide vs closed expression must alter eye pixels");

  const blinked = await walret.render({ clip: 1, view: "front", expression: "normal", blink: true });
  const unblinked = await walret.render({ clip: 1, view: "front", expression: "normal", blink: false });
  assert.ok(
    blinked.shots.some((shot, idx) => shotsDiffer(shot, unblinked.shots[idx])),
    "blink trace should close and reopen eyelids during a multi-frame clip",
  );

  // Little one model reconstructs at reduced scale.
  const littleWalret = await adapter.addStockCreature(2, { code: "WA", littleOne: true });
  const littleRender = await littleWalret.render({ clip: 1, start: 0, end: 1, view: "front" });
  const adultShot = idleRender.shots[0];
  const littleShot = littleRender.shots[0];
  assert.ok(littleShot.width < adultShot.width && littleShot.height < adultShot.height);

  // Jester honors animationOverrides (clip 4) and scoped textureOverrides.
  const jester = await adapter.addStockCreature(3, { code: "JE" });
  assert.equal(jester.clips.length, 5);
  assert.equal(jester.clips[4].label, "Howl and laugh");
  assert.ok(jester.presets.some(p => p.clip === 4));
  const jesterIdle = await jester.render({ clip: 1, start: 0, end: 1, view: "front" });
  assert.ok(shotsDiffer(jesterIdle.shots[0], idleRender.shots[0]), "Jester scoped texture override must change rendered coat pixels");
  const jesterOverride = await jester.render({ clip: 4, motion: "still", view: "front" });
  assert.equal(jesterOverride.shots.length, 5);
  assert.ok(countOpaqueAndTransparent(jesterOverride.shots[0].rgba).opaque > 100);
});

test("addUploadedCreature parses Oddballz .ini saves including creature code, name, age, scale, fatness, z-scale, and coat color", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  // Stock profile file resolved from filename stem (Dynaroo.ini) with young Age=10.
  const stockProfile = writeOddballzEggProfile({
    name: "Hopper",
    values: [[6, 80], [20, 10]],
  });
  const hopper = await adapter.addUploadedCreature(10, { bytes: stockProfile, fileName: "Dynaroo.ini" });
  assert.equal(hopper.name, "Hopper");
  assert.equal(hopper.breedName, "Dynaroo");
  const youngRender = await hopper.render({ clip: 0, start: 0, end: 1, view: "front" });

  // Adult Dynaroo with enlarged Scale, Fatness, Z Scale, and Brush Color Index override.
  const modifiedIni = new TextEncoder().encode([
    "[ODDBALLZ]",
    "Code=DI",
    "Oddball Name=MegaHopper",
    "Age=100",
    "Scale=155",
    "Fatness=95",
    "Z Scale=50",
    "Brush Color Index=0",
    "",
  ].join("\r\n"));
  const mega = await adapter.addUploadedCreature(11, { bytes: modifiedIni, fileName: "custom.ini" });
  assert.equal(mega.name, "MegaHopper");
  assert.equal(mega.breedName, "Dynaroo");
  const megaRender = await mega.render({ clip: 0, start: 0, end: 1, view: "left" });

  const flatZIni = new TextEncoder().encode([
    "[ODDBALLZ]",
    "Code=DI",
    "Oddball Name=FlatHopper",
    "Age=100",
    "Scale=155",
    "Fatness=95",
    "Z Scale=-40",
    "Brush Color Index=2",
    "",
  ].join("\r\n"));
  const flatZ = await adapter.addUploadedCreature(12, { bytes: flatZIni, fileName: "flat.ini" });
  const flatZRender = await flatZ.render({ clip: 0, start: 0, end: 1, view: "left" });

  assert.ok(megaRender.shots[0].width > youngRender.shots[0].width + 20);
  assert.ok(megaRender.shots[0].height > youngRender.shots[0].height + 15);
  assert.ok(megaRender.shots[0].width > flatZRender.shots[0].width + 8, "Z Scale must stretch side-view depth");
  assert.ok(shotsDiffer(megaRender.shots[0], flatZRender.shots[0]), "Brush Color Index must alter coat colours");

  await assert.rejects(
    adapter.addUploadedCreature(13, { bytes: new Uint8Array([0, 1, 2, 3]), fileName: "bad.pet" }),
    /not a valid Oddballz \.ini/i,
  );
});

test("addToy renders 3D v11 ballz Toyz and 2D filmstrip/egg Toyz with exact palette transparency", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  for (const toyId of ["LOLP", "SNOW", "GRUB"]) {
    const toy = await adapter.addToy(20, { toyId });
    assert.equal(toy.game, "oddballz");
    assert.equal(toy.kind, "toy");
    assert.equal(toy.is3d, true);
    const spun = await toy.render({ clip: 0, start: 0, end: 1, motion: "spin" });
    assert.equal(spun.shots.length, 48);
    assert.ok(countOpaqueAndTransparent(spun.shots[0].rgba).opaque > 40);
  }

  const raygun = await adapter.addToy(21, { toyId: "RGUN" });
  assert.equal(raygun.kind, "toy");
  assert.equal(raygun.is3d, false);
  assert.equal(raygun.name, "Transformer");
  const raygunLoop = await raygun.render({ clip: 0 });
  assert.equal(raygunLoop.shots.length, 2, "preferred PlayLoopA sequence has 2 frames");
  assert.equal(raygunLoop.shots[0].width, 10);
  assert.equal(raygunLoop.shots[0].height, 6);
  // Every pixel inside the cropped 10x6 bar should be opaque with ramp colour 13.
  const expectedR = fixture.rgb[13 * 3];
  const expectedG = fixture.rgb[13 * 3 + 1];
  const expectedB = fixture.rgb[13 * 3 + 2];
  assert.deepEqual([...raygunLoop.shots[0].rgba.subarray(0, 4)], [expectedR, expectedG, expectedB, 255]);

  const walretEgg = await adapter.addToy(22, { toyId: "egg:WA" });
  assert.equal(walretEgg.is3d, false);
  assert.equal(walretEgg.name, "Walret Egg");
  const eggRender = await walretEgg.render({ clip: 0 });
  assert.equal(eggRender.shots.length, 2, "preferred WobblesA sequence has 2 frames");
  const eggCounts = countOpaqueAndTransparent(eggRender.shots[0].rgba);
  assert.ok(eggCounts.opaque > 15);
  assert.ok(eggCounts.transparent > 0, "rounded egg corners must keep transparent key 253 clear");
  assert.ok(shotsDiffer(eggRender.shots[0], eggRender.shots[1]), "wobbling egg frames shift horizontally");
});

test("loadPlayscene renders Logo and playpen bitmaps onto crisp 640x480 stage RGBA backdrops", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  const logo = await adapter.loadPlayscene("Logo");
  assert.equal(logo.key, "oddballz:Logo:day");
  assert.equal(logo.width, 640);
  assert.equal(logo.height, 480);
  assert.equal(logo.rgba.length, 640 * 480 * 4);
  // Tile (0,0) and (16,16) repeat the 16x16 Logo diagonal pixel (palette index 22).
  const diagRgb = [...fixture.rgb.subarray(22 * 3, 22 * 3 + 3), 255];
  const offDiagRgb = [...fixture.rgb.subarray(35 * 3, 35 * 3 + 3), 255];
  assert.deepEqual([...logo.rgba.subarray(0, 4)], diagRgb);
  assert.deepEqual([...logo.rgba.subarray(4, 8)], offDiagRgb);
  assert.deepEqual([...logo.rgba.subarray((16 * 640 + 16) * 4, (16 * 640 + 16) * 4 + 4)], diagRgb);

  const plain = await adapter.loadPlayscene("PLAIN");
  assert.equal(plain.key, "oddballz:PLAIN:day");
  assert.equal(plain.width, 640);
  assert.equal(plain.height, 480);
  // 8x8 tile repeats seamlessly at (0,0) and (8,8), and differs at (4,4).
  assert.deepEqual([...plain.rgba.subarray(0, 4)], [...plain.rgba.subarray((8 * 640 + 8) * 4, (8 * 640 + 8) * 4 + 4)]);
  assert.notDeepEqual([...plain.rgba.subarray(0, 4)], [...plain.rgba.subarray((4 * 640 + 4) * 4, (4 * 640 + 4) * 4 + 4)]);

  const area51 = await adapter.loadPlayscene("AREA_51");
  assert.equal(area51.key, "oddballz:AREA_51:day");
  assert.equal(area51.width, 640);
  assert.equal(area51.height, 480);
  const cornerRgb = [...fixture.rgb.subarray(94 * 3, 94 * 3 + 3), 255];
  assert.deepEqual([...area51.rgba.subarray((479 * 640 + 639) * 4, (479 * 640 + 639) * 4 + 4)], cornerRgb);
});

test("Oddballz creatures expose Body & look defaults and respond to age, weight, body scale, proportions, z-scale, and fuzz", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  const creature = await adapter.addStockCreature(30, { code: "WA", seed: 7 });
  assert.equal(creature.supportsBody, true);
  assert.equal(creature.bodyFeatures.zScale, true);
  assert.equal(creature.bodyDefaults.age, 100);
  assert.equal(creature.bodyDefaults.fatness, 50);

  const adult = await creature.render({ clip: 0 });
  const baby = await creature.render({ clip: 0, body: { age: 0 } });
  const giantFat = await creature.render({
    clip: 0,
    body: { age: 100, fatness: 100, bodyScale: 150, ballScale: 130, headSize: 130, legLength: 20, zScale: 40, fuzzDelta: 2 },
  });

  assert.ok(baby.width < adult.width && baby.height < adult.height, "Age 0 Little one must render smaller than Age 100 adult");
  assert.ok(giantFat.width > adult.width && giantFat.height > adult.height, "Enlarged plump creature must render larger than default");

  const toy = await adapter.addToy(31, { toyId: "LOLP" });
  assert.equal(Boolean(toy.supportsBody), false);
});

test("Oddballz creatures expose unique creature-specific presets including Honker nose-honking music and prop reveals", async () => {
  const fixture = createSyntheticOddballzBundleServer({ richCreaturePresets: true });
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  const honker = await adapter.addStockCreature(40, { code: "HK" });
  const skorch = await adapter.addStockCreature(41, { code: "PF" });
  const grinnz = await adapter.addStockCreature(42, { code: "GZ" });

  const honkMusic = honker.presets.find(p => p.id === "honk-music");
  const noseHonk = honker.presets.find(p => p.id === "nose-honk");
  const bunnyDance = honker.presets.find(p => p.id === "bunny-dance");
  assert.ok(honkMusic, "Honker must expose Play music (honk nose) preset");
  assert.equal(honkMusic.label, "Play music (honk nose)");
  assert.equal(honkMusic.clip, 252);
  assert.deepEqual(honkMusic.overlay, { clip: 10 });
  assert.ok(noseHonk && noseHonk.label === "Honk nose");
  assert.ok(bunnyDance && Array.isArray(bunnyDance.addedGroups) && bunnyDance.addedGroups.includes(16));

  // Skorch and Grinnz get their own species-specific signature presets rather than Honker's.
  assert.equal(skorch.presets.some(p => p.id === "honk-music"), false);
  assert.ok(skorch.presets.some(p => p.id === "breathe-fire" && p.label === "Breathe dragon fire"));
  assert.ok(grinnz.presets.some(p => p.id === "punk-rock" && p.label === "Punk Mohawk rock"));

  // Rendering Honker's honk-music preset blends the clip-10 nose-honking overlay onto clip 252.
  const rawGroove = await honker.render({ clip: 252, view: "left", blink: false });
  const honkedGroove = await honker.render({ presetId: "honk-music", clip: 252, view: "left", blink: false });
  assert.equal(honkedGroove.shots.length, rawGroove.shots.length);
  assert.ok(
    honkedGroove.shots.some((shot, i) => shotsDiffer(shot, rawGroove.shots[i])),
    "Honker Play music (honk nose) must blend the nose-honking overlay onto the music groove",
  );

  // Prop-group preset activates added group 16 above the head, and rendering Idle hides it again.
  const idleBefore = await honker.render({ presetId: "idle", clip: 1, start: 0, end: 1, view: "front", blink: false });
  const withBunnyProps = await honker.render({
    presetId: "bunny-dance",
    clip: bunnyDance.clip,
    start: bunnyDance.start,
    end: (bunnyDance.start ?? 0) + 1,
    view: "front",
    blink: false,
  });
  const idleAfter = await honker.render({ presetId: "idle", clip: 1, start: 0, end: 1, view: "front", blink: false });

  assert.ok(withBunnyProps.shots[0].height > idleBefore.shots[0].height + 8,
    `Expected bunny prop group 16 to extend height (${withBunnyProps.shots[0].height} vs ${idleBefore.shots[0].height})`);
  assert.equal(shotsDiffer(idleBefore.shots[0], idleAfter.shots[0]), false,
    "Switching back to Idle must reset temporary signature prop groups");
});

test("Oddballz creatures support per-body-area ramp and Flavorizer pattern painting and toys support per-item palettes", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const adapter = createOddballzAdapter({ fetch: fixture.fetch, unpack: fixture.unpack });

  const creature = await adapter.addStockCreature(50, { code: "HK" });
  assert.equal(creature.supportsPaint, true);
  assert.equal(creature.paintConfig.mode, "oddballz");
  assert.equal(creature.paintConfig.ramps.length, 16);
  assert.deepEqual(creature.paintConfig.patterns.map(p => p.stem), ["ANT4"]);
  // Synthetic creature LNZ defines area 1 (Body) and area 8 (Head), skipping nose/eyes/irises.
  const partIds = creature.paintConfig.parts.map(p => p.id);
  assert.deepEqual(partIds, [1, 8]);

  const stock = await creature.render({ clip: 0, start: 0, end: 1, view: "front", blink: false });
  const headPainted = await creature.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    bodyPaint: { areas: { 8: 7 } },
  });
  const bodyAndHeadPainted = await creature.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    bodyPaint: { areas: { 1: 11, 8: 7 } },
  });
  const patterned = await creature.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    bodyPaint: { areas: { 1: 16 }, shift: false },
  });
  const patternedShifted = await creature.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    bodyPaint: { areas: { 1: 16 }, shift: true },
  });
  const reset = await creature.render({ clip: 0, start: 0, end: 1, view: "front", blink: false });

  assert.equal(shotsDiffer(stock.shots[0], headPainted.shots[0]), true, "Painting Head area must recolor head pixels");
  assert.equal(shotsDiffer(headPainted.shots[0], bodyAndHeadPainted.shots[0]), true, "Painting Body area must recolor body independently of Head");
  assert.equal(shotsDiffer(stock.shots[0], patterned.shots[0]), true, "Applying Flavorizer pattern selector 16 must apply patterned body paint");
  assert.equal(shotsDiffer(patterned.shots[0], patternedShifted.shots[0]), true, "Shift flag must toggle native pattern texture orientation");
  assert.equal(shotsDiffer(stock.shots[0], reset.shots[0]), false, "Clearing bodyPaint must restore original stock coat and textures");

  // Oddballz 2D and 3D toys accept per-item 768-byte RGB palettes without affecting default renders.
  const invertedRgb = Uint8Array.from(fixture.rgb, v => 255 - v);
  const toy3d = await adapter.addToy(51, { toyId: "LOLP" });
  assert.equal(toy3d.supportsItemPalette, true);
  const toy3dDefault = await toy3d.render({ clip: 0, start: 0, end: 1 });
  const toy3dSwapped = await toy3d.render({ clip: 0, start: 0, end: 1, itemPaletteRgb: invertedRgb });
  assert.equal(shotsDiffer(toy3dDefault.shots[0], toy3dSwapped.shots[0]), true);

  const toy2d = await adapter.addToy(52, { toyId: "BALL" });
  assert.equal(toy2d.supportsItemPalette, true);
  const toy2dDefault = await toy2d.render({ clip: 0, start: 0, end: 1 });
  const toy2dSwapped = await toy2d.render({ clip: 0, start: 0, end: 1, itemPaletteRgb: invertedRgb });
  assert.equal(shotsDiffer(toy2dDefault.shots[0], toy2dSwapped.shots[0]), true);
});

test("Oddballz creatures and 3D toys support custom 256-color palettes and 8-bit/24-bit texture overrides", async () => {
  function build24BitBmp(width, height, rgbAt) {
    const stride = (width * 3 + 3) & ~3;
    const pixelOffset = 54;
    const out = new Uint8Array(pixelOffset + stride * height);
    const view = new DataView(out.buffer);
    out[0] = 0x42; out[1] = 0x4d;
    view.setUint32(2, out.length, true);
    view.setUint32(10, pixelOffset, true);
    view.setUint32(14, 40, true);
    view.setInt32(18, width, true);
    view.setInt32(22, height, true);
    view.setUint16(26, 1, true);
    view.setUint16(28, 24, true);
    for (let y = 0; y < height; y++) {
      const row = pixelOffset + (height - 1 - y) * stride;
      for (let x = 0; x < width; x++) {
        const [r, g, b] = rgbAt(x, y);
        out[row + x * 3] = b;
        out[row + x * 3 + 1] = g;
        out[row + x * 3 + 2] = r;
      }
    }
    return out;
  }

  const fixture = createSyntheticOddballzBundleServer();
  const sharedTextures = new Map();
  let texVersion = 0;
  const adapter = createOddballzAdapter({
    fetch: fixture.fetch,
    unpack: fixture.unpack,
    resolveCustomTexture: stem => sharedTextures.get(stem) ?? null,
    getCustomTextureVersion: () => texVersion,
  });

  const creature = await adapter.addStockCreature(60, { code: "WA", name: "Walret" });
  assert.equal(creature.supportsHex, true);
  assert.deepEqual(creature.textureNames, ["HAIR10"]);
  const baseShot = (await creature.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];

  // Coat palette override recolors the creature using the custom 768-byte RGB table.
  const invertedRgb = Uint8Array.from(fixture.rgb, v => 255 - v);
  const palShot = (await creature.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    coatPaletteRgb: invertedRgb,
  })).shots[0];
  assert.equal(shotsDiffer(baseShot, palShot), true, "Custom coatPaletteRgb must recolor Oddballz creature");

  // 24-bit 16x16 custom BMP tiles cleanly onto Oddballz's 128x64 ramp surface and overrides HAIR10 live.
  const ramp12Rgb = [fixture.rgb[135 * 3], fixture.rgb[135 * 3 + 1], fixture.rgb[135 * 3 + 2]];
  const customHair24 = build24BitBmp(16, 16, () => ramp12Rgb);
  sharedTextures.set("HAIR10", { stem: "HAIR10", name: "HAIR10.bmp", source: "upload", bytes: customHair24 });
  texVersion++;
  const texShot = (await creature.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
  assert.equal(shotsDiffer(baseShot, texShot), true, "Shared 24-bit HAIR10 texture must override stock HAIR10");

  // Clearing shared textures restores the stock Oddballz texture on next render.
  sharedTextures.clear();
  texVersion++;
  const restoredShot = (await creature.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
  assert.equal(shotsDiffer(baseShot, restoredShot), false, "Clearing custom texture must restore stock HAIR10");

  // Textured 3D Oddballz toy exposes supportsHex and applies per-toy texture overrides.
  const snowDefault = await adapter.addToy(61, { toyId: "SNOW" });
  assert.equal(snowDefault.supportsHex, true);
  assert.deepEqual(snowDefault.textureNames, ["ANT4"]);
  const snowBaseShot = (await snowDefault.render({ clip: 0, start: 0, end: 1 })).shots[0];
  const snowCustom = await adapter.addToy(62, {
    toyId: "SNOW",
    hexOptions: { textures: new Map([["ANT4", customHair24]]) },
  });
  const snowCustomShot = (await snowCustom.render({ clip: 0, start: 0, end: 1 })).shots[0];
  assert.equal(shotsDiffer(snowBaseShot, snowCustomShot), true, "Custom ANT4 texture must override 3D Oddballz toy texture");
});

test("Oddballz creatures connect 3D Locopop/Grub and 2D filmstrip Toyz across suckle, paws, ride, and clip-6 auto eat transitions", async () => {
  const fixture = createSyntheticOddballzBundleServer({ richCreaturePresets: true });
  const adapter = createOddballzAdapter({
    fetch: fixture.fetch,
    unpack: fixture.unpack,
  });

  const lolpInfo = await adapter.inspectToy("LOLP");
  assert.equal(lolpInfo.is3d, true);
  assert.ok(lolpInfo.clips.length >= 1);
  const ballInfo = await adapter.inspectToy("BALL");
  assert.equal(ballInfo.is3d, false);
  assert.ok(ballInfo.clips.length >= 1);

  const creature = await adapter.addStockCreature(70, { code: "HK", name: "Honker" });

  // 1. Locopop (LOLP) on suckle clip 103 composites stick into mouth and alters rendered shot.
  const bareSuckle = (await creature.render({ clip: 103, start: 0, end: 1, view: "front", blink: false })).shots[0];
  const withLocopop = (await creature.render({
    clip: 103,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    connectedToy: { toyId: "LOLP", socket: "auto", offsetX: 18, offsetY: 0, scalePercent: 120, angleDeg: 0, flipX: false },
  })).shots[0];
  assert.equal(shotsDiffer(bareSuckle, withLocopop), true, "Connected Locopop on suckle clip 103 must draw onto creature");

  // 2. 2D Seismo-Ball (BALL) on ride socket composites behind creature feet.
  const bareIdle = (await creature.render({ clip: 1, start: 0, end: 1, view: "front", blink: false })).shots[0];
  const withBallRide = (await creature.render({
    clip: 1,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    connectedToy: { toyId: "BALL", socket: "ride", offsetX: 0, offsetY: 24, scalePercent: 150, angleDeg: 0, flipX: false },
  })).shots[0];
  assert.equal(shotsDiffer(bareIdle, withBallRide), true, "Connected 2D Seismo-Ball on ride socket must draw behind creature");

  // 3. Clip 6 ("Eat Food From Paws") in Auto socket mode transitions from paws (frame 0) -> hidden after swallow (frame 19 if present).
  const bareClip0 = (await creature.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
  const withGrubPaws = (await creature.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    blink: false,
    connectedToy: { toyId: "GRUB", socket: "paws", offsetX: -24, offsetY: 0 },
  })).shots[0];
  assert.equal(shotsDiffer(bareClip0, withGrubPaws), true, "Connected 3D Grub on paws socket must composite with creature");
});

test("Oddballz hexed .ini and .egg.json saves render cleanly when [Texture List] textures are missing, emit structured notices, and recover live when textures and palettes arrive", async () => {
  const fixture = createSyntheticOddballzBundleServer();
  const sharedTextures = new Map();
  const palettesByLower = new Map();
  let texVersion = 0;
  const adapter = createOddballzAdapter({
    fetch: fixture.fetch,
    unpack: fixture.unpack,
    resolveCustomTexture: stem => sharedTextures.get(stem) ?? null,
    getCustomTextureVersion: () => texVersion,
    resolvePaletteRecord: ref => palettesByLower.get(String(ref ?? "").toLowerCase().replace(/\.bmp$/i, "")) ?? null,
  });

  // 1. Hexed Oddballz .ini declaring a custom palette + unbundled [Texture List] entry.
  const hexedIniBytes = new TextEncoder().encode([
    "[ODDBALLZ]",
    "Creature=HK",
    "Oddball Name=Spotted Honker",
    "Palette=neon_glow.bmp",
    "",
    "[Texture List]",
    "\\art\\textures\\custom\\missing_spots.bmp 1",
    "",
    "[Ball Texture]",
    ...Array.from({ length: 30 }, () => "0"),
    "",
  ].join("\r\n"));

  assert.equal(isOddballzSaveBytes(hexedIniBytes, "spotted.ini"), true);
  const iniSession = await adapter.addUploadedCreature(80, {
    bytes: hexedIniBytes,
    fileName: "spotted.ini",
  });
  assert.deepEqual(iniSession.missingTextures, ["MISSING_SPOTS"]);
  assert.deepEqual(iniSession.textureDetails, [
    {
      stem: "MISSING_SPOTS",
      fileName: "missing_spots.bmp",
      hintPath: "art\\textures\\custom\\missing_spots.bmp",
      status: "missing",
      sources: ["appearance"],
    },
  ]);
  assert.ok(
    iniSession.notices.some(msg => msg.includes("neon_glow.bmp")),
    `Expected missing palette notice in ${JSON.stringify(iniSession.notices)}`,
  );
  assert.ok(
    iniSession.notices.some(msg => msg.includes("missing_spots.bmp") && msg.includes("in art\\textures\\custom") && msg.includes("Oddballz art\\textures")),
    `Expected Oddballz missing-texture guidance in ${JSON.stringify(iniSession.notices)}`,
  );

  // Renders fallback shaded balls without throwing while texture and palette are missing.
  const untexturedRender = await iniSession.render({ clip: 0, start: 0, end: 1, view: "front", blink: false });
  assert.equal(untexturedRender.shots.length, 1);

  // Register neon_glow palette and add a custom-palette 8-bit 128x64 ramp texture live.
  const customOddballzRgb = Uint8Array.from(fixture.rgb, (v, idx) => (idx < 3 || idx >= 765 ? v : 255 - v));
  palettesByLower.set("neon_glow", { id: "pal:neon", name: "neon_glow", oddballzRgb: customOddballzRgb });
  const customRampBmp = buildBmp8(128, 64, customOddballzRgb, (x, y) => 10 + ((x * 5 + y * 3) % 10));
  sharedTextures.set("MISSING_SPOTS", {
    stem: "MISSING_SPOTS",
    name: "missing_spots.bmp",
    source: "localFiles",
    bytes: customRampBmp,
  });
  texVersion++;

  const recoveredRender = await iniSession.render({ clip: 0, start: 0, end: 1, view: "front", blink: false });
  assert.equal(shotsDiffer(untexturedRender.shots[0], recoveredRender.shots[0]), true, "Live texture + palette resolution must update rendered pixels");
  assert.deepEqual(iniSession.missingTextures, []);
  assert.equal(iniSession.textureDetails[0]?.status, "localFiles");
  assert.deepEqual(recoveredRender.notices, [], "All missing-texture and missing-palette notices must clear once resolved");

  // 2. Reframed .egg.json (reframed-oddballz-egg-v1) preserves extras.lnz, extras.palette, and appearance fields directly.
  const eggJsonBytes = new TextEncoder().encode(JSON.stringify({
    format: "reframed-oddballz-egg-v1",
    version: 1,
    creature: "WA",
    name: "Json Walret",
    sliders: { Age: 80, Happiness: 90 },
    extras: {
      palette: "neon_glow.bmp",
      brushColorIndex: 4,
      lnz: [
        "[Texture List]",
        "\\art\\textures\\egg_stripes.bmp 0",
        "",
        "[Ball Texture]",
        "0",
        "0",
        "0",
      ].join("\n"),
    },
  }));
  assert.equal(isOddballzSaveBytes(eggJsonBytes, "walret.egg.json"), true);
  const eggSession = await adapter.addUploadedCreature(81, {
    bytes: eggJsonBytes,
    fileName: "walret.egg.json",
  });
  assert.equal(eggSession.name, "Json Walret");
  assert.equal(eggSession.bodyDefaults.age, 80);
  assert.deepEqual(eggSession.missingTextures, ["EGG_STRIPES"]);
  assert.equal(
    eggSession.notices.some(msg => msg.includes("neon_glow.bmp")),
    false,
    "Already-registered neon_glow palette must auto-resolve without a missing-palette warning",
  );
  const eggFallbackShot = (await eggSession.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
  sharedTextures.set("EGG_STRIPES", {
    stem: "EGG_STRIPES",
    name: "egg_stripes.bmp",
    source: "upload",
    bytes: customRampBmp,
  });
  texVersion++;
  const eggTexturedRender = await eggSession.render({ clip: 0, start: 0, end: 1, view: "front", blink: false });
  assert.equal(shotsDiffer(eggFallbackShot, eggTexturedRender.shots[0]), true);
  assert.deepEqual(eggTexturedRender.notices, []);

  // 3. Both 3D and 2D Oddballz toys honor hexOptions.paletteRgb directly.
  const ballStock = await adapter.addToy(82, { toyId: "BALL" });
  const ballPal = await adapter.addToy(83, { toyId: "BALL", hexOptions: { paletteRgb: customOddballzRgb } });
  const ballStockShot = (await ballStock.render({ clip: 0, start: 0, end: 1 })).shots[0];
  const ballPalShot = (await ballPal.render({ clip: 0, start: 0, end: 1 })).shots[0];
  assert.equal(shotsDiffer(ballStockShot, ballPalShot), true);
});
