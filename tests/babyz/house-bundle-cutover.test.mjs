// End-to-end runtime cutover tests for the hosted stock Babyz house: start-page hydration of live baby poses,
// expression layers, textures and multi-seed appearances from /api/babyz/bundle/ (PZJF v1/v2 + PZAN v1 delta-plane
// BDTs) via openBabyzBundle and buildBabyLiveFormFromRaw onto <foreignObject><canvas>, SHA-256 tamper rejection,
// standalone/404 fallbacks, and acyclic static module graph validation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";

import {drawPictureSurfaces} from "../../web/babyz/ball-model-drawing.mjs";
import {BABYZ_BUNDLE_FORMAT, BABYZ_BUNDLE_ROUTE, openBabyzBundle} from "../../web/babyz/bundle.mjs";
import {dressedForm} from "../../web/babyz/clothing.mjs";
import {createEyes} from "../../web/babyz/eyes.mjs";
import {
  adoptionPortrait,
  bindLiveModels,
  drawBabyFrame,
  houseAppearance,
  liveFrameAttributes,
  variationDraw,
} from "../../web/babyz/live-models.mjs";
import {buildBabyLiveFormFromRaw, hydrateBabyLiveFormFromBundle} from "../../web/babyz/raw-poses.mjs";
import {mountBabyzStartPage} from "../../web/babyz/start-page.mjs";
import {unpackBrowserAnimation} from "../../web/shared/browser-animation-package.js";
import {writeNativeApplicationJxl} from "../../web/shared/browser-packet-form.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const WEB_ROOT = path.join(REPO_ROOT, "web");

const PALETTE = Array.from({length: 256}, (_, i) => {
  const r = (i * 17) & 255;
  const g = (i * 37 + 40) & 255;
  const b = (i * 61 + 90) & 255;
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
});

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const record = bytes => ({size: bytes.length, sha256: sha(bytes)});

function makeBmp8(width, height, fillIndex) {
  const stride = (width + 3) & ~3;
  const headerSize = 14 + 40 + 1024;
  const pixelBytes = stride * height;
  const out = new Uint8Array(headerSize + pixelBytes);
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
  view.setUint32(34, pixelBytes, true);
  for (let i = 0; i < 256; i++) {
    const hex = PALETTE[i];
    out[54 + i * 4] = parseInt(hex.slice(5, 7), 16);
    out[54 + i * 4 + 1] = parseInt(hex.slice(3, 5), 16);
    out[54 + i * 4 + 2] = parseInt(hex.slice(1, 3), 16);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      out[headerSize + y * stride + x] = typeof fillIndex === "function" ? fillIndex(x, y) : fillIndex;
    }
  }
  return out;
}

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
      const bounds = frame.bounds ?? [-30, -30, -30, 30, 30, 30];
      for (let i = 0; i < 6; i++) view.setInt16(i * 2, bounds[i], true);
      view.setUint16(12, frame.flags ?? 7, true);
      for (let i = 0; i < ballCount; i++) {
        const rec = frame.balls?.[i] ?? [0, 0, 20, 0, 0, 0];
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

function encodePzanV1(bdt, balls, firstOffset) {
  const view = new DataView(bdt.buffer, bdt.byteOffset, bdt.byteLength);
  let scan = firstOffset;
  let frames = 0;
  while (scan < bdt.length) {
    const trailer = scan + 14 + balls * 10;
    const rows = view.getInt16(trailer, true);
    scan = trailer + 2 + rows * 4;
    frames++;
  }
  assert.equal(scan, bdt.length);
  const head = 56;
  const n = frames * balls;
  const rest = bdt.length - 10 * n;
  const pzan = new Uint8Array(head + bdt.length);
  const header = new DataView(pzan.buffer);
  [0x50, 0x5a, 0x41, 0x4e, 1, 0, 0, 0].forEach((byte, index) => { pzan[index] = byte; });
  [bdt.length, firstOffset, balls, frames].forEach((val, index) => header.setUint32(8 + 4 * index, val, true));
  const digest = sha(bdt);
  for (let i = 0; i < 32; i++) pzan[24 + i] = parseInt(digest.slice(i * 2, i * 2 + 2), 16);
  pzan.set(bdt.subarray(0, firstOffset), head);
  const planes = head + rest;
  let r = head + firstOffset;
  let pos = firstOffset;
  let prev = -1;
  let k = 0;
  while (pos < bdt.length) {
    const vals = pos + 14;
    const tr = vals + balls * 10;
    const end = tr + 2 + view.getInt16(tr, true) * 4;
    pzan.set(bdt.subarray(pos, vals), r);
    r += 14;
    pzan.set(bdt.subarray(tr, end), r);
    r += end - tr;
    for (let b = 0; b < balls; b++, k++) {
      for (let field = 0; field < 5; field++) {
        const p = vals + b * 10 + field * 2;
        const delta = (view.getUint16(p, true) - (prev < 0 ? 0 : view.getUint16(prev + p - vals, true))) & 65535;
        pzan[planes + field * 2 * n + k] = delta & 255;
        pzan[planes + (field * 2 + 1) * n + k] = delta >> 8;
      }
    }
    prev = vals;
    pos = end;
  }
  return pzan;
}

function buildPacket(packetName, entries, files, packets, blobs) {
  const parts = [];
  const places = [];
  const laid = new Map();
  let at = 0;
  for (const [key, bytes, pkg = null, kind = 0, more = {}] of entries) {
    const id = sha(bytes);
    if (!laid.has(id)) {
      laid.set(id, at);
      parts.push(bytes);
      if (pkg) places.push({offset: at, length: bytes.length, package: pkg, kind});
      at += bytes.length;
    }
    files[key] = {
      packet: packetName,
      offset: laid.get(id),
      ...record(bytes),
      ...(pkg && kind === 0 ? {picture: record(bytes)} : {}),
      ...more,
    };
  }
  const raw = new Uint8Array(Buffer.concat(parts));
  const built = places.length ? writeNativeApplicationJxl(raw, places) : raw;
  const file = sha(built) + ".bin";
  blobs.set(file, built);
  packets[packetName] = {file, ...record(built), ...(places.length ? {bytes: raw.length} : {})};
}

function makeMasterLnz() {
  const keyBalls = Array.from({length: 13}, (_, i) =>
    (i === 0 ? 1 : i === 1 ? 4 : i === 2 ? 81 : i === 9 ? 4 : i === 12 ? 0 : -1));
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
    "35",
    "36",
    "63",
    "",
    "[Head Rotation Limits]",
    "-35, 35",
    "",
    "[Head Tilt Limits]",
    "-20, 25",
    "",
    "[Move]",
    "63, 0, -4, 0",
    "",
    "[Project Ball]",
    "#3",
    "0, 63, 120",
    "#2",
    "0, 63, 80",
    "#1",
    "0, 63, 60",
    "##",
    "",
  ].join("\n");
}

function makeAppearanceLnz({skinFill = 42, lidColor = 74, headDiff = 4} = {}) {
  const ballzInfo = Array.from({length: 120}, (_, i) => {
    const shownIndices = new Set([0, 1, 4, 35, 36, 37, 38, 63, 70, 81, 90, 91, 59, 60, 119]);
    const fill = i === 35 || i === 36 ? 245 : i === 37 || i === 38 ? 18 : shownIndices.has(i) ? skinFill : 25;
    const diff = i === 1 || i === 63 ? headDiff : 0;
    const tex = i === 1 ? 0 : -1;
    return `${fill}, 244, 0, 0, 0, ${diff}, -1, ${tex}`;
  });
  const omissions = Array.from({length: 120}, (_, i) => i)
    .filter(i => ![0, 1, 4, 35, 36, 37, 38, 63, 70, 81, 91].includes(i))
    .concat(122);
  const added = [
    "119, 0, 0, -12, 45, 244, 0, 0, 0, -1, 6, 4, 0, -1",
    "119, 2, 0, 0, 45, 244, 0, 0, 0, -1, 6, 4, 0, -1",
    "4, 0, 30, -60, 45, 244, 0, 0, 0, -1, 8, 1, 1, -1",
    "1, 0, 10, -18, 150, 244, 0, 0, 0, -1, 10, 8, 0, 1",
    ...Array.from({length: 8}, () => "1, 0, 0, 0, 90, 244, 0, 0, 0, -1, 4, 8, 2, -1"),
    "35, 1, 6, -14, 108, 244, 0, 0, 0, -1, 40, 8, 4, -1",
    "35, 2, 10, -14, 108, 244, 0, 0, 0, -1, 40, 8, 4, -1",
    "35, 3, 14, -14, 108, 244, 0, 0, 0, -1, 40, 8, 4, -1",
    "36, -1, 6, -14, 108, 244, 0, 0, 0, -1, 40, 8, 5, -1",
    "36, -2, 10, -14, 108, 244, 0, 0, 0, -1, 40, 8, 5, -1",
    "36, -3, 14, -14, 108, 244, 0, 0, 0, -1, 40, 8, 5, -1",
  ];
  return [
    "[Texture List]",
    "\\art\\autobuild\\skin.bmp 1",
    "\\art\\autobuild\\clear.bmp 0",
    "",
    "[Ballz Info]",
    ...ballzInfo,
    "",
    "[Add Ball]",
    ...added,
    "",
    "[Omissions]",
    ...omissions.map(String),
    "",
    "[Eyes]",
    "35, 37",
    "36, 38",
    "",
    "[256 Eyelid Color]",
    String(lidColor),
    "",
  ].join("\n");
}

function makePoseBalls({shiftX = 0, noseY = -20, handZ = -18} = {}) {
  return {
    0: [shiftX, 0, 12, 0, 0, 0],
    1: [shiftX, -18, 4, 0, 0, 0],
    4: [shiftX, 8, 8, 0, 0, 0],
    35: [shiftX - 7, -20, -10, 0, 0, 0],
    36: [shiftX + 7, -20, -10, 0, 0, 0],
    37: [shiftX - 7, -20, -15, 0, 0, 0],
    38: [shiftX + 7, -20, -15, 0, 0, 0],
    63: [shiftX, noseY, -12, 0, 0, 0],
    70: [shiftX, 24, 6, 0, 0, 0],
    81: [shiftX, -8, 6, 0, 0, 0],
    91: [shiftX + 14, 4, handZ, 0, 0, 0],
  };
}

function makeBundleFixture() {
  const ballSizes = Array.from({length: 120}, (_, i) => {
    if (i === 1) return 26;
    if (i === 4) return 24;
    if (i === 35 || i === 36) return 10;
    if (i === 37 || i === 38) return 5;
    if (i === 63) return 12;
    if (i === 91) return 12;
    return 14;
  });

  // 3 BDT clips, 7 total frames (0..6):
  // Clip 0 (BABY0.bdt): frame 0 (entry), frame 1 (walk step)
  // Clip 1 (BABY1.bdt): frame 2 (high chair with hand in front of tray ball 4), frame 3 (smile layer), frame 4 (blink pose)
  // Clip 2 (BABY2.bdt): frame 5 (sitting portrait), frame 6 (extra clip frame not listed in initial DOM groups)
  const groups = [
    [
      {balls: makePoseBalls({shiftX: 0, noseY: -20})},
      {balls: makePoseBalls({shiftX: 6, noseY: -20}), sizeChanges: [[63, 2]]},
    ],
    [
      {balls: makePoseBalls({shiftX: 0, noseY: -20, handZ: -26})},
      {balls: makePoseBalls({shiftX: 0, noseY: -12})},
      {balls: makePoseBalls({shiftX: -4, noseY: -18})},
    ],
    [
      {balls: makePoseBalls({shiftX: 2, noseY: -22})},
      {balls: makePoseBalls({shiftX: 10, noseY: -26})},
    ],
  ];

  const {bhd, bdtFiles} = encodeV14Animations({ballSizes, groups});
  const firstOffset = 6 + "v14.0".length + 1;
  const pzanClips = bdtFiles.map(bdt => {
    const packed = encodePzanV1(bdt, 120, firstOffset);
    assert.equal(Buffer.compare(unpackBrowserAnimation(packed), bdt), 0);
    return packed;
  });

  const masterLnz = makeMasterLnz();
  const cuLnz = makeAppearanceLnz({skinFill: 42, lidColor: 74, headDiff: 4});
  const abLnz = makeAppearanceLnz({skinFill: 86, lidColor: 92, headDiff: 6});

  const skinBmp = makeBmp8(8, 8, (x, y) => 40 + ((x + y) % 6));
  const clearBmp = makeBmp8(8, 8, 253);
  const unusedBookBmp = makeBmp8(16, 16, 120);

  const standInPkg = tag => Uint8Array.from({length: 24}, (_, i) =>
    (i < 4 ? [0x50, 0x5a, 0x4a, 0x58][i] : i === 4 ? 1 : i < 8 ? 0 : (tag + i) & 255));
  const skinPkg = standInPkg(11);
  const clearPkg = standInPkg(22);
  const unusedBookPkg = standInPkg(33);

  const pictureMap = new Map([
    [Buffer.from(skinPkg).toString("hex"), {name: "SKIN", bytes: skinBmp}],
    [Buffer.from(clearPkg).toString("hex"), {name: "CLEAR", bytes: clearBmp}],
    [Buffer.from(unusedBookPkg).toString("hex"), {name: "UNUSED_BOOK", bytes: unusedBookBmp}],
  ]);

  const files = {};
  const packets = {};
  const blobs = new Map();
  const enc = text => new TextEncoder().encode(text);

  buildPacket("core", [
    ["animations/BABY.bhd", bhd],
    ["library/BabyzRez/lnz/BABYMASTER.lnz", enc(masterLnz)],
    ["library/BabyzRez/lnz/CU.lnz", enc(cuLnz)],
    ["library/BabyzRez/lnz/AB.lnz", enc(abLnz)],
    ["library/BabyzRez/bitmaps/SKIN.bmp", skinBmp, skinPkg, 0],
    ["library/BabyzRez/bitmaps/CLEAR.bmp", clearBmp, clearPkg, 0],
    ["program/bitmaps/243", unusedBookBmp, unusedBookPkg, 0],
  ], files, packets, blobs);

  buildPacket("animations/BABY", bdtFiles.map((bdt, index) => [
    `animations/BABY/${index}.bdt`,
    bdt,
    pzanClips[index],
    3,
  ]), files, packets, blobs);

  const manifest = {
    format: BABYZ_BUNDLE_FORMAT,
    packets,
    rooms: [],
    clothes: [],
    toys: [],
    chests: [],
    animations: {
      BABY: {
        header: "animations/BABY.bhd",
        balls: 120,
        count: bdtFiles.length,
        packet: "animations/BABY",
        clips: bdtFiles.map((_, index) => `animations/BABY/${index}.bdt`),
      },
    },
    appearances: {
      CU: "library/BabyzRez/lnz/CU.lnz",
      AB: "library/BabyzRez/lnz/AB.lnz",
    },
    soundBanks: {},
    songs: [],
    cursors: {ids: [], houseHands: []},
    ui: {
      filmstrips: [],
      bookBitmaps: [243],
      babyMaster: "library/BabyzRez/lnz/BABYMASTER.lnz",
    },
    files,
  };

  // Build the slimmed #baby-live metadata matching tools/babyz/pose_preview.py hosted_stock_pose_view:
  // NO frames, NO layers, NO appearances.positions, NO appearances.layers, NO geometry.frames.
  const abSample = buildBabyLiveFormFromRaw({
    directory: bhd,
    getGroupFrames: index => bdtFiles[index],
    masterLnzText: masterLnz,
    appearanceLnzText: abLnz,
    variationSeed: 1,
    palette: PALETTE,
    textures: new Map([["SKIN", skinBmp], ["CLEAR", clearBmp]]),
    name: "AB",
  });
  const abFormMeta = {...abSample};
  delete abFormMeta.palette;
  delete abFormMeta.frames;
  delete abFormMeta.layers;
  delete abFormMeta.frameCount;
  delete abFormMeta.groupCount;
  delete abFormMeta.lidColors;

  const cuSample = buildBabyLiveFormFromRaw({
    directory: bhd,
    getGroupFrames: index => bdtFiles[index],
    masterLnzText: masterLnz,
    appearanceLnzText: cuLnz,
    palette: PALETTE,
    textures: new Map([["SKIN", skinBmp], ["CLEAR", clearBmp]]),
    name: "CU",
  });
  const [originX, originY] = liveFrameAttributes({...cuSample, origin: [0, 0]}, 0)["data-hold-center"]
    .split(",").map(Number);

  const slimBabyLiveMeta = {
    name: "CU",
    palette: PALETTE,
    origin: [originX, originY],
    groups: [
      ["walk-0", 1, {}],
      ["chair-0", 2, {"data-tray-ball": "4"}],
      ["planner-0", 5, {}],
    ],
    ballPoints: {
      "data-landing-ball": 70,
      "data-grab-center": 81,
      "data-head-ball": 63,
      "data-hand-ball": 91,
    },
    layerScripts: {
      smile: ["0:3"],
    },
    face: {
      mouth: "mouth",
      brows: "brows",
      scripts: {happy: "0:3"},
    },
    clothing: {
      worn: ["White Diaper"],
      textures: [],
      garments: {
        "White Diaper": {
          kind: 1,
          balls: [[70, 245, 244, 0, 0, 2, -1]],
          paintBalls: [],
        },
      },
    },
    appearances: {
      forms: {
        AB: {
          form: abFormMeta,
          lids: abSample.lidColors,
          headBall: 1,
          sizeDifferences: Array.from({length: 120}, (_, i) => (i === 1 || i === 63 ? 6 : 0)),
          garmentSizes: {},
          variants: [[0, "fill", [1], [86, 112, 134]]],
        },
      },
      baseSizes: ballSizes,
      feet: [47, 48, 49, 50],
      landingBall: 122,
      projection: {
        ball: 63,
        choices: [{}, null, {}],
        geometry: {
          indices: [0, 63],
          moves: [[63, 0, -4, 0]],
          percentages: [60, 80, 120],
          pairs: [[0, 3]],
        },
      },
    },
  };

  return {
    bhd,
    bdtFiles,
    masterLnz,
    cuLnz,
    abLnz,
    skinBmp,
    clearBmp,
    pictureMap,
    manifest,
    blobs,
    cuSample,
    slimBabyLiveMeta,
  };
}

function createUnifiedDom({
  slimBabyLiveMeta,
  inlineFramesMeta = null,
  bundleRoute = BABYZ_BUNDLE_ROUTE,
  withStartBundleAttr = true,
} = {}) {
  const activeObservers = [];
  class MockMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.targets = [];
      activeObservers.push(this);
    }
    observe(target, options = {}) {
      this.targets.push({target, options});
    }
    disconnect() {
      this.targets.length = 0;
    }
  }

  function notify(target, type, attributeName = null) {
    for (const obs of activeObservers) {
      for (const entry of obs.targets) {
        const matches = entry.target === target || (entry.options.subtree && entry.target.contains?.(target));
        if (!matches) continue;
        if (type === "attributes") {
          if (entry.options.attributes === false) continue;
          if (entry.options.attributeFilter && !entry.options.attributeFilter.includes(attributeName)) continue;
        } else if (type === "childList" && !entry.options.childList) {
          continue;
        }
        obs.callback([{type, target, attributeName}]);
        break;
      }
    }
  }

  function descendantsOf(root) {
    const out = [];
    const walk = parent => {
      for (const child of parent.children ?? []) {
        out.push(child);
        walk(child);
      }
    };
    walk(root);
    return out;
  }

  function propagateSvg(node, svgRoot) {
    node.ownerSVGElement = node.localName === "svg" ? node : svgRoot;
    for (const child of node.children) propagateSvg(child, node.ownerSVGElement);
  }

  class DomNode {
    constructor(localName, doc, ns = "http://www.w3.org/1999/xhtml") {
      this.localName = localName;
      this.tagName = localName.toUpperCase();
      this.namespaceURI = ns;
      this.ownerDocument = doc;
      this.ownerSVGElement = localName === "svg" ? this : null;
      this.id = "";
      this.className = "";
      this.type = "";
      this.title = "";
      this.hidden = false;
      this.disabled = false;
      this.open = false;
      this.dataset = {};
      this.attrMap = new Map();
      this.listeners = new Map();
      this.children = [];
      this.parentNode = null;
      this.style = {
        setProperty(k, v) { this[k] = v; },
        removeProperty(k) { delete this[k]; },
      };
      this._text = "";
      this._html = "";
      this.files = [];
      this.value = "";
      this.href = "";
      this.src = "";
      this.rel = "";
      this.offsetWidth = 180;

      if (localName === "canvas") {
        this.width = 0;
        this.height = 0;
        this.putCount = 0;
        this.pixels = new Uint8ClampedArray(0);
        const self = this;
        this._ctx = {
          createImageData: (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}),
          putImageData(img, ox = 0, oy = 0) {
            if (self.pixels.length !== self.width * self.height * 4) {
              self.pixels = new Uint8ClampedArray(self.width * self.height * 4);
            }
            for (let row = 0; row < img.height; row++) {
              const ty = oy + row;
              if (ty < 0 || ty >= self.height) continue;
              for (let col = 0; col < img.width; col++) {
                const tx = ox + col;
                if (tx < 0 || tx >= self.width) continue;
                const src = (row * img.width + col) * 4;
                const dst = (ty * self.width + tx) * 4;
                self.pixels.set(img.data.subarray(src, src + 4), dst);
              }
            }
            self.putCount++;
          },
        };
      }
    }

    get parentElement() { return this.parentNode; }
    set parentElement(val) { this.parentNode = val; }
    get firstElementChild() { return this.children[0] ?? null; }
    get previousSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx > 0 ? this.parentNode.children[idx - 1] : null;
    }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx >= 0 && idx + 1 < this.parentNode.children.length ? this.parentNode.children[idx + 1] : null;
    }
    get previousElementSibling() { return this.previousSibling; }

    getContext(kind) { return kind === "2d" ? this._ctx ?? null : null; }

    get textContent() {
      if (this.children.length) return this._text + this.children.map(c => c.textContent).join("");
      return this._text;
    }
    set textContent(value) {
      this._text = String(value);
      this.children = [];
    }

    get innerHTML() { return this._html; }
    set innerHTML(value) {
      this._html = String(value);
      if (this.localName === "template") {
        this.content = this.ownerDocument._buildHouseFragment();
      }
    }

    hasAttribute(name) { return this.attrMap.has(name); }

    setAttribute(name, value) {
      const text = String(value);
      this.attrMap.set(name, text);
      if (name === "id") this.id = text;
      if (name === "class") this.className = text;
      if (name === "href") this.href = text;
      if (name === "src") this.src = text;
      if (name === "rel") this.rel = text;
      if (name === "hidden") this.hidden = true;
      if (name.startsWith("data-")) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = text;
      }
      notify(this, "attributes", name);
    }

    getAttribute(name) {
      if (name === "id" && this.id) return this.id;
      if (name === "href" && this.href && !this.attrMap.has("href")) return this.href;
      if (name === "src" && this.src && !this.attrMap.has("src")) return this.src;
      if (name === "rel" && this.rel && !this.attrMap.has("rel")) return this.rel;
      return this.attrMap.has(name) ? this.attrMap.get(name) : null;
    }

    removeAttribute(name) {
      this.attrMap.delete(name);
      if (name === "id") this.id = "";
      if (name === "hidden") this.hidden = false;
      if (name.startsWith("data-")) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        delete this.dataset[camel];
      }
      notify(this, "attributes", name);
    }

    appendChild(child) {
      if (child.parentNode) child.remove();
      child.parentNode = this;
      propagateSvg(child, this.localName === "svg" ? this : this.ownerSVGElement);
      this.children.push(child);
      this.ownerDocument._onInsert?.(this, child);
      notify(this, "childList");
      return child;
    }

    append(...nodes) {
      for (const node of nodes) {
        if (node == null) continue;
        if (node._isFragment) {
          this.append(...node.children);
          continue;
        }
        if (typeof node === "string") {
          this._text += node;
          continue;
        }
        this.appendChild(node);
      }
    }

    insertBefore(node, ref) {
      if (!ref) return this.appendChild(node);
      if (node.parentNode) node.remove();
      node.parentNode = this;
      propagateSvg(node, this.localName === "svg" ? this : this.ownerSVGElement);
      const at = this.children.indexOf(ref);
      if (at >= 0) this.children.splice(at, 0, node);
      else this.children.push(node);
      this.ownerDocument._onInsert?.(this, node);
      notify(this, "childList");
      return node;
    }

    before(...items) {
      if (!this.parentNode) return;
      for (const item of items) this.parentNode.insertBefore(item, this);
    }

    after(...items) {
      if (!this.parentNode) return;
      const ref = this.nextSibling;
      for (const item of items) this.parentNode.insertBefore(item, ref);
    }

    replaceChildren(...nodes) {
      for (const child of this.children) child.parentNode = null;
      this.children = [];
      this._text = "";
      this.append(...nodes);
      notify(this, "childList");
    }

    remove() {
      if (!this.parentNode) return;
      const parent = this.parentNode;
      const at = parent.children.indexOf(this);
      if (at >= 0) parent.children.splice(at, 1);
      this.parentNode = null;
      notify(parent, "childList");
    }

    contains(target) {
      return target === this || this.children.some(child => child.contains?.(target));
    }

    cloneNode(deep = false) {
      const copy = new DomNode(this.localName, this.ownerDocument, this.namespaceURI);
      for (const [k, v] of this.attrMap) copy.setAttribute(k, v);
      Object.assign(copy.dataset, this.dataset);
      copy._text = this._text;
      if (deep) {
        for (const child of this.children) copy.appendChild(child.cloneNode(true));
      }
      return copy;
    }

    addEventListener(type, fn, opts) {
      const list = this.listeners.get(type) ?? [];
      list.push({fn, once: Boolean(opts?.once)});
      this.listeners.set(type, list);
    }

    removeEventListener(type, fn) {
      const list = this.listeners.get(type);
      if (!list) return;
      this.listeners.set(type, list.filter(item => item.fn !== fn));
    }

    dispatchEvent(event) {
      event.target ??= this;
      const list = [...(this.listeners.get(event.type) ?? [])];
      for (const item of list) {
        if (item.once) this.removeEventListener(event.type, item.fn);
        item.fn(event);
      }
      return !event.defaultPrevented;
    }

    click() {
      if (this.disabled) return;
      this.dispatchEvent({type: "click", target: this, preventDefault() {}});
    }

    focus() { this.ownerDocument.activeElement = this; }

    matches(selector) {
      if (selector === "*") return true;
      if (selector === ":popover-open") return this.dataset.menuOpen === "true";
      if (selector === "button" || selector === "p" || selector === "path" || selector === "canvas" ||
          selector === "foreignObject") {
        return this.localName === selector;
      }
      if (selector === "path[d]") return this.localName === "path" && this.hasAttribute("d");
      if (selector === "[data-eye]") return this.hasAttribute("data-eye");
      if (selector === "[data-live-model]") return this.hasAttribute("data-live-model");
      if (selector === '[role="alert"]') return this.getAttribute("role") === "alert";
      if (selector === "#room-entry-pose, use[data-house-baby]") {
        return this.id === "room-entry-pose" || (this.localName === "use" && this.hasAttribute("data-house-baby"));
      }
      if (selector === "button[popovertarget]") return this.localName === "button" && this.hasAttribute("popovertarget");
      if (selector === 'link[rel="stylesheet"]') return this.localName === "link" && this.rel === "stylesheet";
      if (selector === 'link[rel="apple-touch-icon"]') return this.localName === "link" && this.rel === "apple-touch-icon";
      const useAttr = /^use\[([^\]]+)\]$/.exec(selector);
      if (useAttr) return this.localName === "use" && this.hasAttribute(useAttr[1]);
      const layerMatch = /^\[data-live-layer="([^"]+)"\]$/.exec(selector);
      if (layerMatch) return this.getAttribute("data-live-layer") === layerMatch[1];
      return false;
    }

    querySelectorAll(selector) {
      const parts = selector.includes(",") ? [selector] : selector.trim().split(/\s+/);
      return descendantsOf(this).filter(node => {
        if (!node.matches(parts[parts.length - 1])) return false;
        let current = node.parentNode;
        for (let i = parts.length - 2; i >= 0; i--) {
          while (current && current !== this && !current.matches(parts[i])) {
            current = current.parentNode;
          }
          if (!current || (current === this && !this.matches(parts[i]))) return false;
          current = current.parentNode;
        }
        return true;
      });
    }

    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    }

    getBoundingClientRect() { return {left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768}; }
  }

  const timers = [];
  const consoleErrors = [];
  const storageMap = new Map();
  const storage = {
    get length() { return storageMap.size; },
    key: i => [...storageMap.keys()][i] ?? null,
    getItem: k => storageMap.has(k) ? storageMap.get(k) : null,
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: k => storageMap.delete(k),
  };

  const view = {
    __REFRAMED_DESKTOP__: false,
    innerWidth: 1280,
    innerHeight: 1080,
    localStorage: storage,
    sessionStorage: storage,
    Event,
    CustomEvent,
    MutationObserver: MockMutationObserver,
    location: {
      href: "https://example.test/babyz/",
      origin: "https://example.test",
      pathname: "/babyz/",
      protocol: "https:",
      assign() {},
      reload() {},
    },
    open() {},
    addEventListener() {},
    removeEventListener() {},
    setTimeout: fn => { timers.push(fn); return timers.length; },
    clearTimeout() {},
    confirm: () => true,
    console: {error: err => { consoleErrors.push(err); }},
  };

  const doc = {
    defaultView: view,
    baseURI: "https://example.test/babyz/",
    location: view.location,
    adoptedStyleSheets: [],
    listeners: new Map(),
    createElement: tag => new DomNode(tag, doc, "http://www.w3.org/1999/xhtml"),
    createElementNS: (ns, tag) => new DomNode(tag, doc, ns),
    getElementById(id) {
      for (const root of [doc.body, doc.head]) {
        if (root.id === id) return root;
        const found = descendantsOf(root).find(n => n.id === id);
        if (found) return found;
      }
      return null;
    },
    querySelectorAll(sel) {
      return [...doc.head.querySelectorAll(sel), ...doc.body.querySelectorAll(sel)];
    },
    querySelector(sel) { return doc.querySelectorAll(sel)[0] ?? null; },
    addEventListener(type, fn, opts) {
      const list = doc.listeners.get(type) ?? [];
      list.push({fn, once: Boolean(opts?.once)});
      doc.listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = doc.listeners.get(type);
      if (!list) return;
      doc.listeners.set(type, list.filter(item => item.fn !== fn));
    },
    dispatchEvent(event) {
      const list = [...(doc.listeners.get(event.type) ?? [])];
      for (const item of list) {
        if (item.once) doc.removeEventListener(event.type, item.fn);
        item.fn(event);
      }
      return true;
    },
    _onInsert(parent, node) {
      if (parent === doc.head && node.localName === "link" && node.rel === "stylesheet") {
        queueMicrotask(() => node.dispatchEvent({type: "load"}));
      } else if (parent === doc.body && node.localName === "script" && node.src) {
        queueMicrotask(() => node.dispatchEvent({type: "load"}));
      }
    },
    _buildHouseFragment() {
      const house = doc.createElement("main");
      house.id = "babyz-house";
      const toolbar = doc.createElement("header");
      toolbar.id = "house-toolbar";
      const room = doc.createElement("h1");
      room.id = "house-room";
      room.textContent = "Playroom";
      toolbar.append(room);
      const files = doc.createElement("div");
      files.id = "house-files";
      const settings = doc.createElement("div");
      settings.id = "house-settings";
      const adoptionPortraits = doc.createElement("div");
      adoptionPortraits.id = "adoption-portraits";

      // Hidden <defs> holding prepared entry-reference-0, layered-smile, and #baby-eyes.
      const hiddenSvg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
      hiddenSvg.setAttribute("width", "0");
      hiddenSvg.setAttribute("height", "0");
      const defs = doc.createElementNS("http://www.w3.org/2000/svg", "defs");
      const entry0 = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      entry0.setAttribute("id", "entry-reference-0");
      entry0.setAttribute("data-live-frame", "0");
      const preparedPath = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      preparedPath.setAttribute("fill", PALETTE[42]);
      preparedPath.setAttribute("d", "M-10 -20h20v40h-20z");
      entry0.appendChild(preparedPath);
      const layeredSmile = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      layeredSmile.setAttribute("id", "layered-smile");
      layeredSmile.setAttribute("data-frames", "1");
      const babyEyes = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      babyEyes.setAttribute("id", "baby-eyes");
      babyEyes.setAttribute("data-upper", PALETTE[74]);
      babyEyes.setAttribute("data-skin", PALETTE[42]);
      babyEyes.setAttribute("data-left", "36");
      defs.append(entry0, layeredSmile, babyEyes);
      hiddenSvg.appendChild(defs);

      // Playroom SVG scene with #room-entry-pose and high-chair tray overlay <use data-baby-over-tray>.
      const sceneWrap = doc.createElement("div");
      sceneWrap.setAttribute("class", "scene");
      const sceneSvg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
      sceneSvg.setAttribute("id", "playroom-svg");
      sceneSvg.setAttribute("viewBox", "0 0 640 480");
      const place = doc.createElementNS("http://www.w3.org/2000/svg", "use");
      place.setAttribute("id", "room-entry-pose");
      place.setAttribute("data-house-baby", "");
      place.setAttribute("href", "#entry-reference-0");
      place.setAttribute("transform", "translate(220 260)");
      const trayOverlay = doc.createElementNS("http://www.w3.org/2000/svg", "use");
      trayOverlay.setAttribute("data-baby-over-tray", "");
      trayOverlay.setAttribute("href", "#chair-0-over-tray");
      trayOverlay.setAttribute("transform", "translate(220 260)");
      trayOverlay.setAttribute("display", "none");
      sceneSvg.append(place, trayOverlay);
      sceneWrap.appendChild(sceneSvg);

      // #baby-live JSON metadata script (slimmed when testing bundle hydration, or inline when testing fallback).
      const liveScript = doc.createElement("script");
      liveScript.setAttribute("type", "application/json");
      liveScript.setAttribute("id", "baby-live");
      if (bundleRoute) liveScript.setAttribute("data-babyz-bundle", bundleRoute);
      liveScript.textContent = JSON.stringify(inlineFramesMeta ?? slimBabyLiveMeta);

      house.append(toolbar, files, settings, adoptionPortraits, hiddenSvg, sceneWrap, liveScript);
      return {_isFragment: true, children: [house]};
    },
  };
  doc.head = doc.createElement("head");
  doc.body = doc.createElement("body");
  doc.documentElement = doc.createElement("html");

  const startMarker = doc.createElement("div");
  startMarker.id = "babyz-start";
  startMarker.dataset.payload = "./assets/house-payload.json";
  startMarker.dataset.payloadBytes = "512";
  startMarker.dataset.icon = "./assets/icon.png";
  startMarker.dataset.roomSize = "640,480";
  startMarker.dataset.babyzStockHouse = "true";
  if (withStartBundleAttr && bundleRoute) startMarker.dataset.babyzBundle = bundleRoute;
  doc.body.append(startMarker);

  return {doc, view, timers, consoleErrors, MockMutationObserver};
}

test("hosted stock house start page hydrates live poses, layers, textures and multi-seed appearances from /api/babyz/bundle/ onto <canvas>", async () => {
  const fixture = makeBundleFixture();
  assert.equal(fixture.slimBabyLiveMeta.frames, undefined);
  assert.equal(fixture.slimBabyLiveMeta.layers, undefined);
  assert.equal(fixture.slimBabyLiveMeta.appearances.positions, undefined);
  assert.equal(fixture.slimBabyLiveMeta.appearances.layers, undefined);
  assert.equal(fixture.slimBabyLiveMeta.appearances.projection.geometry.frames, undefined);

  const dom = createUnifiedDom({slimBabyLiveMeta: fixture.slimBabyLiveMeta});
  const savedObserver = globalThis.MutationObserver;
  globalThis.MutationObserver = dom.MockMutationObserver;

  const fetches = [];
  const unpackedPictures = [];
  const payload = {
    format: "babyz-house-payload-v1",
    styles: ["./assets/house.css"],
    html: '<main id="babyz-house"></main>',
    scripts: [{type: "module", src: "./assets/live-models-page.mjs"}],
  };

  const fetchImpl = async url => {
    fetches.push(url);
    if (url === "./assets/house-payload.json") {
      return {ok: true, status: 200, text: async () => JSON.stringify(payload)};
    }
    if (url.startsWith(BABYZ_BUNDLE_ROUTE)) {
      const name = url.slice(BABYZ_BUNDLE_ROUTE.length);
      if (name === "manifest.json") {
        return {ok: true, status: 200, json: async () => structuredClone(fixture.manifest)};
      }
      const blob = fixture.blobs.get(name);
      if (blob) {
        return {ok: true, status: 200, arrayBuffer: async () => new Uint8Array(blob).buffer};
      }
    }
    return {ok: false, status: 404};
  };

  const unpackBundlePicture = async packed => {
    const key = Buffer.from(packed).toString("hex");
    const found = fixture.pictureMap.get(key);
    assert.ok(found, `Unexpected picture package ${key}`);
    unpackedPictures.push(found.name);
    return found.bytes.slice();
  };

  const clock = {Math: {random: () => 0.5}, setTimeout: fn => dom.view.setTimeout(fn)};

  try {
    const session = mountBabyzStartPage(dom.doc, {
      view: dom.view,
      fetch: fetchImpl,
      unpackBundlePicture,
      importModule: async url => {
        if (url.endsWith("/live-models-page.mjs")) bindLiveModels(dom.doc, clock);
      },
    });
    assert.equal(session.snapshot().phase, "idle");

    const started = await session.start();
    assert.equal(started, true, dom.consoleErrors.map(err => err?.stack ?? String(err)).join("\n"));
    assert.equal(dom.consoleErrors.length, 0);
    assert.equal(session.snapshot().phase, "playing");
    assert.equal(dom.doc.documentElement.dataset.babyzHouseReady, "true");

    // Only CU's [Texture List] bitmaps were decoded from core; unrelated book bitmaps in core stayed untouched.
    assert.deepEqual(unpackedPictures.sort(), ["CLEAR", "SKIN"]);

    const liveNode = dom.doc.getElementById("baby-live");
    assert.ok(liveNode?.liveForm);
    const hydrated = liveNode.liveForm;
    assert.equal(hydrated.frameCount, 7);
    assert.equal(hydrated.groupCount, 3);

    // Every frame across all 3 BDT clips (including clip-2 frame 6 not listed in #baby-live groups) resolves lazily.
    for (let f = 0; f < 7; f++) {
      assert.equal(hydrated.frames[f].frame.length, 120, `frame ${f} decoded from bundle`);
    }
    // Frame 1 carries sizeChanges [[63, +2]] over resting diameter (12 + 4 = 16 -> 18).
    assert.equal(hydrated.frames[1].diameters[63], 18);
    // Expression layer diff "0:3" moves ball 63 along Y from -24 to -16 (+8).
    assert.deepEqual(hydrated.layers["0:3"], [[63, 0, 8, 0]]);
    assert.equal(dom.doc.getElementById("layered-smile").getAttribute("data-poses"), "0:3");
    assert.ok(dom.doc.getElementById("baby-face"));

    // Live <foreignObject><canvas> rendered frame 0 pixel-identically to drawModelSurfaces.
    const sceneSvg = dom.doc.getElementById("playroom-svg");
    const bodyLayer = sceneSvg.querySelector('[data-live-layer="body"]');
    const bodyCanvas = bodyLayer?.querySelector("canvas");
    assert.ok(bodyCanvas);
    assert.ok(bodyCanvas.width > 0 && bodyCanvas.height > 0);
    assert.ok(bodyCanvas.pixels.some(channel => channel !== 0));

    const entryGroup = dom.doc.getElementById("entry-reference-0");
    const defsPaths = entryGroup.querySelectorAll("path");
    assert.equal(defsPaths.length, 1);
    assert.equal(defsPaths[0].getAttribute("fill"), "none");

    const restedEyes = createEyes(() => 16384);
    const dressed0 = dressedForm(hydrated, ["White Diaper"]);
    const picture0 = drawBabyFrame({...dressed0, lids: restedEyes.lids}, 0);
    const basis0 = entryGroup.dataset.eyeBasis.split(" ").map(row => row.split(",").map(Number));
    const expected0 = drawPictureSurfaces(picture0, {
      dx: -hydrated.origin[0],
      dy: -hydrated.origin[1],
      gaze: from => from,
      lids: restedEyes.lids,
      lidColors: {upper: PALETTE[74], skin: PALETTE[42], left: "36"},
      basis: basis0,
      turn: 0,
    }).whole;
    assert.deepEqual([bodyCanvas.width, bodyCanvas.height], [expected0.width, expected0.height]);
    assert.deepEqual(bodyCanvas.pixels, expected0.data);

    // Switching to high-chair frame #chair-0 (clip 1, frame 2) with expression layer "0:3" paints both body & over-tray canvases.
    const place = dom.doc.getElementById("room-entry-pose");
    const trayUse = sceneSvg.querySelector("use[data-baby-over-tray]");
    place.setAttribute("href", "#chair-0");
    place.setAttribute("data-layers", "0:3");
    trayUse.removeAttribute("display");
    dom.doc.dispatchEvent(new CustomEvent("babyz-baby-frame", {detail: {place}}));

    const trayLayer = sceneSvg.querySelector('[data-live-layer="over-tray"]');
    const trayCanvas = trayLayer?.querySelector("canvas");
    assert.ok(trayCanvas && trayLayer.getAttribute("display") !== "none");
    assert.ok(trayCanvas.pixels.some(channel => channel !== 0));

    // Stepping eyelids updates the blitted canvas pixels.
    const putsBeforeBlink = bodyCanvas.putCount;
    dom.doc.dispatchEvent(new CustomEvent("babyz-baby-eyes", {detail: {fudger: 15, target: 100}}));
    for (let i = 0; i < 6; i++) dom.timers.shift()?.();
    assert.ok(bodyCanvas.putCount > putsBeforeBlink);

    // Stock appearance switching works across variation seeds selecting different BABYMASTER [Project Ball] branches
    // and across unlisted clip-2 frame 6, including custom saved-baby face projection via lazy geometry.frames.
    let otherSeed = 2;
    const seed1Branch = variationDraw(1)(0) % 3;
    while (variationDraw(otherSeed)(0) % 3 === seed1Branch) otherSeed++;

    const abSeed1 = houseAppearance(hydrated, "AB", null, 1);
    const abOtherSeed = houseAppearance(hydrated, "AB", null, otherSeed);
    // In clip-2 frame 6: anchor ball 0 is at Y=0, ball 63 raw Y=-26 -> after [Move] (0,-4,0) Y=-30.
    // Unseeded CU has no projection (Y=-30); seeded branches project at 60%, 80%, or 120% (Y=-18, -24, or -36).
    const posSeed1 = abSeed1.frames[6].positions[63][1];
    const posOther = abOtherSeed.frames[6].positions[63][1];
    assert.notEqual(posSeed1, -30);
    assert.notEqual(posSeed1, posOther);

    // Custom saved-baby [Project Ball] 150% uses hydrated lazy geometry.frames on clip-2 frame 6 and adjusts "0:3" layer.
    const abCustomFace = houseAppearance(hydrated, "AB", {
      form: "AB",
      moves: [[63, 0, -4, 0]],
      project: [[0, 63, 150]],
    }, 1);
    assert.ok(abCustomFace.placement);
    // Frame 0 raw Y=-20 -> Move -24 -> 150% = -36; Frame 3 raw Y=-12 -> Move -16 -> 150% = -24; diff = +12!
    assert.deepEqual(abCustomFace.layers["0:3"], [[63, 0, 12, 0]]);
    assert.ok(drawBabyFrame(abCustomFace, 6).width > 0);

    const portrait = adoptionPortrait(
      {...hydrated, lidColors: {upper: PALETTE[74], skin: PALETTE[42], left: 36}},
      5,
      {appearance: "AB", seed: otherSeed, fatness: 50},
    );
    assert.ok(portrait && portrait.width > 0 && portrait.height > 0);
  } finally {
    if (savedObserver === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = savedObserver;
  }
});

test("tampered PZAN animation packet bytes fail start-page launch with an alert", async () => {
  const fixture = makeBundleFixture();
  const animFile = fixture.manifest.packets["animations/BABY"].file;
  const corrupted = fixture.blobs.get(animFile).slice();
  corrupted[corrupted.length - 1] ^= 0xff;
  fixture.blobs.set(animFile, corrupted);

  const dom = createUnifiedDom({slimBabyLiveMeta: fixture.slimBabyLiveMeta});
  const payload = {
    format: "babyz-house-payload-v1",
    styles: [],
    html: '<main id="babyz-house"></main>',
    scripts: [],
  };
  const fetchImpl = async url => {
    if (url === "./assets/house-payload.json") {
      return {ok: true, status: 200, text: async () => JSON.stringify(payload)};
    }
    if (url.startsWith(BABYZ_BUNDLE_ROUTE)) {
      const name = url.slice(BABYZ_BUNDLE_ROUTE.length);
      if (name === "manifest.json") return {ok: true, status: 200, json: async () => structuredClone(fixture.manifest)};
      const blob = fixture.blobs.get(name);
      if (blob) return {ok: true, status: 200, arrayBuffer: async () => new Uint8Array(blob).buffer};
    }
    return {ok: false, status: 404};
  };

  const session = mountBabyzStartPage(dom.doc, {
    view: dom.view,
    fetch: fetchImpl,
    unpackBundlePicture: async packed => fixture.pictureMap.get(Buffer.from(packed).toString("hex")).bytes.slice(),
  });
  const started = await session.start();
  assert.equal(started, false);
  assert.equal(session.snapshot().phase, "failed");
  const alertNode = dom.doc.querySelector('[role="alert"]');
  assert.ok(alertNode);
  assert.match(alertNode.textContent, /Babyz Reframed could not start:.*animations\/BABY is not the file its manifest names/);
});

test("inline #baby-live frames skip bundle requests, 404 on stripped stock house fails fast, and 404 without deferred groups degrades to prepared SVG", async () => {
  const fixture = makeBundleFixture();
  const savedObserver = globalThis.MutationObserver;

  // 1. Standalone / saved-baby payload that already carries inline frames performs 0 bundle requests.
  const inlineMeta = {
    ...fixture.cuSample,
    origin: fixture.slimBabyLiveMeta.origin,
    groups: [["walk-0", 1, {}], ["planner-0", 99, {}]],
    frames: {
      0: {frame: fixture.cuSample.frames[0].frame},
      1: {frame: fixture.cuSample.frames[1].frame},
    },
    layers: {},
  };
  delete inlineMeta.lidColors;

  const inlineDom = createUnifiedDom({
    slimBabyLiveMeta: fixture.slimBabyLiveMeta,
    inlineFramesMeta: inlineMeta,
    bundleRoute: "",
    withStartBundleAttr: false,
  });
  globalThis.MutationObserver = inlineDom.MockMutationObserver;
  try {
    const inlineFetches = [];
    const payload = {
      format: "babyz-house-payload-v1",
      styles: [],
      html: '<main id="babyz-house"></main>',
      scripts: [{type: "module", src: "./assets/live-models-page.mjs"}],
    };
    const session = mountBabyzStartPage(inlineDom.doc, {
      view: inlineDom.view,
      fetch: async url => {
        inlineFetches.push(url);
        return {ok: true, status: 200, text: async () => JSON.stringify(payload)};
      },
      importModule: async () => {
        bindLiveModels(inlineDom.doc, {Math: {random: () => 0.5}, setTimeout: () => 1});
      },
    });
    assert.equal(
      await session.start(),
      true,
      inlineDom.consoleErrors.map(err => err?.stack ?? String(err)).join("\n"),
    );
    assert.deepEqual(inlineFetches, ["./assets/house-payload.json"]);
    const canvas = inlineDom.doc.getElementById("playroom-svg").querySelector('[data-live-layer="body"] canvas');
    assert.ok(canvas && canvas.pixels.some(v => v !== 0));
    inlineDom.doc.dispatchEvent(new CustomEvent("babyz-adoption-preview", {
      detail: [{appearance: "AB", seed: 1, fatness: 50}],
    }));
    assert.equal(inlineDom.doc.getElementById("adoption-portraits").children.length, 0);
  } finally {
    if (savedObserver === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = savedObserver;
  }

  // 2. When /api/babyz/bundle/manifest.json returns 404 on a stripped stock house with deferred live groups,
  // start-page launch fails fast with an alert rather than mounting a room missing deferred frame groups.
  const stripped404Dom = createUnifiedDom({slimBabyLiveMeta: fixture.slimBabyLiveMeta});
  globalThis.MutationObserver = stripped404Dom.MockMutationObserver;
  try {
    const payload = {
      format: "babyz-house-payload-v1",
      styles: [],
      html: '<main id="babyz-house"></main>',
      scripts: [{type: "module", src: "./assets/live-models-page.mjs"}],
    };
    const session = mountBabyzStartPage(stripped404Dom.doc, {
      view: stripped404Dom.view,
      fetch: async url => {
        if (url === "./assets/house-payload.json") {
          return {ok: true, status: 200, text: async () => JSON.stringify(payload)};
        }
        return {ok: false, status: 404};
      },
    });
    assert.equal(await session.start(), false);
    assert.equal(session.snapshot().phase, "failed");
    const alertNode = stripped404Dom.doc.querySelector('[role="alert"]');
    assert.ok(alertNode);
    assert.match(alertNode.textContent, /Babyz Reframed could not start:.*no Babyz bundle/);
  } finally {
    if (savedObserver === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = savedObserver;
  }

  // 3. A prepared-SVG-only pose with no deferred live groups (groups: []) degrades gracefully on 404 and guards null portraits.
  const preparedOnlyMeta = {...fixture.slimBabyLiveMeta, groups: []};
  const offlineDom = createUnifiedDom({slimBabyLiveMeta: preparedOnlyMeta});
  globalThis.MutationObserver = offlineDom.MockMutationObserver;
  try {
    const payload = {
      format: "babyz-house-payload-v1",
      styles: [],
      html: '<main id="babyz-house"></main>',
      scripts: [{type: "module", src: "./assets/live-models-page.mjs"}],
    };
    const session = mountBabyzStartPage(offlineDom.doc, {
      view: offlineDom.view,
      fetch: async url => {
        if (url === "./assets/house-payload.json") {
          return {ok: true, status: 200, text: async () => JSON.stringify(payload)};
        }
        return {ok: false, status: 404};
      },
      importModule: async () => {
        bindLiveModels(offlineDom.doc, {Math: {random: () => 0.5}, setTimeout: () => 1});
      },
    });
    assert.equal(
      await session.start(),
      true,
      offlineDom.consoleErrors.map(err => err?.stack ?? String(err)).join("\n"),
    );
    assert.equal(session.snapshot().phase, "playing");
    assert.equal(offlineDom.doc.documentElement.dataset.babyzHouseReady, "true");
    const entryPaths = offlineDom.doc.getElementById("entry-reference-0").querySelectorAll("path");
    assert.equal(entryPaths.length, 1);
    assert.equal(entryPaths[0].getAttribute("fill"), PALETTE[42]);
    offlineDom.doc.dispatchEvent(new CustomEvent("babyz-adoption-preview", {
      detail: [{appearance: "AB", seed: 1, fatness: 50}],
    }));
  } finally {
    if (savedObserver === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = savedObserver;
  }
});

test("hydrateBabyLiveFormFromBundle uses animationReader lazily and start page pre-warms animations/BABY during payload load", async () => {
  const fixture = makeBundleFixture();
  const animPacketUrl = BABYZ_BUNDLE_ROUTE + fixture.manifest.packets["animations/BABY"].file;
  const corePacketUrl = BABYZ_BUNDLE_ROUTE + fixture.manifest.packets.core.file;

  const makeBundleFetch = () => async url => {
    if (url.startsWith(BABYZ_BUNDLE_ROUTE)) {
      const name = url.slice(BABYZ_BUNDLE_ROUTE.length);
      if (name === "manifest.json") return {ok: true, status: 200, json: async () => structuredClone(fixture.manifest)};
      const blob = fixture.blobs.get(name);
      if (blob) return {ok: true, status: 200, arrayBuffer: async () => new Uint8Array(blob).buffer};
    }
    return {ok: false, status: 404};
  };
  const unpack = async packed => fixture.pictureMap.get(Buffer.from(packed).toString("hex")).bytes.slice();

  // 1. Direct hydration uses animationReader without unpacking any clip upfront, and rendering clip 0 leaves clips 1 and 2 untouched.
  const bundle = await openBabyzBundle({fetch: makeBundleFetch(), unpack, retryWait: 0});
  let animationModelCalls = 0;
  let animationReaderCalls = 0;
  const readClips = [];
  const wrappedBundle = {
    ...bundle,
    animationModel(...args) {
      animationModelCalls++;
      return bundle.animationModel(...args);
    },
    async animationReader(...args) {
      animationReaderCalls++;
      const reader = await bundle.animationReader(...args);
      return {
        ...reader,
        clip(groupIndex) {
          readClips.push(groupIndex);
          return reader.clip(groupIndex);
        },
      };
    },
  };

  const hydrated = await hydrateBabyLiveFormFromBundle(wrappedBundle, fixture.slimBabyLiveMeta);
  assert.equal(animationModelCalls, 0);
  assert.equal(animationReaderCalls, 1);
  assert.deepEqual(readClips, []);

  const dressed = dressedForm(hydrated, ["White Diaper"]);
  assert.ok(drawBabyFrame(dressed, 0).width > 0);
  assert.deepEqual(readClips, [0]);
  assert.ok(drawBabyFrame(dressed, 1).width > 0);
  assert.deepEqual(readClips, [0]);
  assert.ok(drawBabyFrame(dressed, 6).width > 0);
  assert.deepEqual(readClips, [0, 2]);

  // 2. Start page pre-warms animations/BABY in parallel with house-payload.json and reuses the single packet download.
  const dom = createUnifiedDom({slimBabyLiveMeta: fixture.slimBabyLiveMeta});
  const savedObserver = globalThis.MutationObserver;
  globalThis.MutationObserver = dom.MockMutationObserver;
  const fetches = [];
  let releasePayload;
  let payloadResolved = false;
  let markAnimFetched;
  const animFetched = new Promise(resolve => { markAnimFetched = resolve; });
  const payload = {
    format: "babyz-house-payload-v1",
    styles: [],
    html: '<main id="babyz-house"></main>',
    scripts: [{type: "module", src: "./assets/live-models-page.mjs"}],
  };
  const bundleFetch = makeBundleFetch();
  const fetchImpl = async url => {
    fetches.push(url);
    if (url === "./assets/house-payload.json") {
      await new Promise(resolve => { releasePayload = resolve; });
      payloadResolved = true;
      return {ok: true, status: 200, text: async () => JSON.stringify(payload)};
    }
    if (url === animPacketUrl) markAnimFetched();
    return bundleFetch(url);
  };
  try {
    const session = mountBabyzStartPage(dom.doc, {
      view: dom.view,
      fetch: fetchImpl,
      unpackBundlePicture: unpack,
      importModule: async url => {
        if (url.endsWith("/live-models-page.mjs")) {
          bindLiveModels(dom.doc, {Math: {random: () => 0.5}, setTimeout: fn => dom.view.setTimeout(fn)});
        }
      },
    });
    const launching = session.start();
    await animFetched;
    assert.equal(payloadResolved, false, "animations/BABY starts downloading before house-payload.json finishes");
    releasePayload();
    assert.equal(await launching, true, dom.consoleErrors.map(err => err?.stack ?? String(err)).join("\n"));
    assert.equal(fetches.filter(url => url === animPacketUrl).length, 1);
    assert.equal(fetches.filter(url => url === corePacketUrl).length, 1);
  } finally {
    releasePayload?.();
    if (savedObserver === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = savedObserver;
  }
});

test("hosted house module graph resolves all static relative imports under web/ without cycles", () => {
  const specifierPattern = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(['"])(\.\.?\/[^'"\r\n]+)\2/g;
  const houseEntries = [
    "babyz/save-copy.mjs",
    "babyz/storage-page.mjs",
    "babyz/backup.mjs",
    "babyz/closet.mjs",
    "babyz/live-models-page.mjs",
    "babyz/speech.mjs",
    "babyz/crib-toys.mjs",
    "babyz/record-audio.mjs",
    "babyz/house-travel.mjs",
    "babyz/classic-ui.mjs",
    "babyz/start-page.mjs",
    "babyz/bundle.mjs",
    "babyz/raw-poses.mjs",
    "shared/ballz-animations.js",
    "babyz/butterflies.mjs",
    "babyz/bunny.mjs",
  ].map(rel => path.join(WEB_ROOT, rel));

  const allowedExt = new Set([".js", ".mjs", ".json"]);
  const edges = new Map();
  const pending = [...houseEntries];

  while (pending.length) {
    const file = pending.pop();
    if (edges.has(file)) continue;
    assert.ok(fs.existsSync(file), `Missing house page module: ${file}`);
    const rel = path.relative(WEB_ROOT, file);
    assert.ok(!rel.startsWith("..") && !path.isAbsolute(rel), `Module escapes web/: ${file}`);
    const ext = path.extname(file);
    assert.ok(allowedExt.has(ext), `Unsupported page module extension: ${file}`);

    const deps = [];
    if (ext !== ".json") {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(specifierPattern)) {
        if (match[1].includes("(")) continue;
        const target = path.resolve(path.dirname(file), match[3]);
        deps.push(target);
        pending.push(target);
      }
    }
    edges.set(file, deps);
  }

  assert.ok(edges.has(path.join(WEB_ROOT, "babyz/bundle.mjs")));
  assert.ok(edges.has(path.join(WEB_ROOT, "babyz/raw-poses.mjs")));
  assert.ok(edges.has(path.join(WEB_ROOT, "shared/ballz-animations.js")));
  assert.ok(edges.has(path.join(WEB_ROOT, "shared/browser-packet-form.js")));
  assert.ok(edges.has(path.join(WEB_ROOT, "shared/browser-animation-package.js")));

  // Verify topological resolution matches tools/babyz/hosted_nursery.py _page_modules (strictly acyclic).
  const written = new Set();
  while (written.size < edges.size) {
    const ready = [...edges.entries()]
      .filter(([mod, deps]) => !written.has(mod) && deps.every(dep => written.has(dep)))
      .map(([mod]) => mod);
    assert.ok(ready.length > 0, "Cycle detected in HOUSE_MODULES static import graph");
    for (const mod of ready) written.add(mod);
  }
});
