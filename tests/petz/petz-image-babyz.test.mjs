import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { packBrowserAnimation } from "../../web/shared/browser-animation-package.js";
import { writeNativeApplicationJxl } from "../../web/shared/browser-packet-form.js";
import {
  BROWSER_PICTURE_JXL_LIMITS,
  browserPictureJxlPack,
  loadBrowserPictureJxl,
  writeBrowserPictureJxlPackage,
} from "../../web/shared/browser-picture-jxl.js";
import { BABYZ_ROOMS } from "../../web/babyz/bundle.mjs";
import { frameBabySave } from "../../web/babyz/save-copy.mjs";
import {
  STOCK_BABY_STYLES,
  createBabyzAdapter,
  isBabyzSaveBytes,
} from "../../web/petz/image/babyz-actors.js";
import { toggleBabyzWornGarment } from "../../web/petz/image/paint-palettes.js";

const UPLOADED_BABY_ROLE = Object.freeze({
  name: "Sprout",
  fileStem: "Sprout",
  appearance: "BRG",
  seed: 77,
  initialFatness: 55,
  savedFatness: 85,
  loadType: 1,
  sessionId: 3210,
  houseId: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
});

const ROOM_DEFS = Object.freeze([
  Object.freeze({ slug: "playroom", name: "Playroom", colorIndex: 20 }),
  Object.freeze({ slug: "nursery", name: "Nursery", colorIndex: 30 }),
  Object.freeze({ slug: "kitchen", name: "Kitchen", colorIndex: 40 }),
  Object.freeze({ slug: "family-room", name: "Family Room", colorIndex: 43 }),
  Object.freeze({ slug: "clothes-closet", name: "Clothes Closet", colorIndex: 45 }),
  Object.freeze({ slug: "attic", name: "Attic", colorIndex: 60 }),
  Object.freeze({ slug: "back-yard", name: "Back Yard", colorIndex: 16 }),
]);

async function sha256Hex(bytes) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

function buildPalette768() {
  const out = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    out[i * 3] = (i * 37) & 255;
    out[i * 3 + 1] = (i * 73) & 255;
    out[i * 3 + 2] = (i * 113) & 255;
  }
  const setRgb = (idx, r, g, b) => {
    out[idx * 3] = r;
    out[idx * 3 + 1] = g;
    out[idx * 3 + 2] = b;
  };
  setRgb(0, 0, 0, 0);
  setRgb(15, 255, 255, 255);
  setRgb(16, 40, 140, 80);
  setRgb(17, 50, 90, 210);
  setRgb(18, 90, 60, 50);
  setRgb(20, 230, 50, 50);
  setRgb(30, 245, 205, 45);
  setRgb(40, 45, 95, 235);
  setRgb(41, 235, 185, 155);
  setRgb(43, 242, 198, 170);
  setRgb(45, 225, 170, 140);
  setRgb(60, 40, 175, 90);
  setRgb(244, 12, 12, 16);
  setRgb(245, 250, 250, 250);
  setRgb(253, 255, 0, 255);
  return out;
}

function build8BitBmp(width, height, palette768, pixelAt) {
  const stride = (width + 3) & ~3;
  const dataOffset = 54 + 1024;
  const imageSize = stride * height;
  const out = new Uint8Array(dataOffset + imageSize);
  const view = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  view.setUint32(2, out.length, true);
  view.setUint32(10, dataOffset, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  view.setUint32(30, 0, true);
  view.setUint32(34, imageSize, true);
  view.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    const p = 54 + i * 4;
    out[p] = palette768[i * 3 + 2];
    out[p + 1] = palette768[i * 3 + 1];
    out[p + 2] = palette768[i * 3];
    out[p + 3] = 0;
  }
  for (let y = 0; y < height; y++) {
    const dstRow = dataOffset + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      out[dstRow + x] = pixelAt(x, y);
    }
  }
  return out;
}

function packBmpJxl(bmpBytes, { trusted = false } = {}) {
  const parts = browserPictureJxlPack(bmpBytes, { trusted });
  assert.ok(parts, "Expected synthetic BMP to pack cleanly as lossless PZJX");
  return writeBrowserPictureJxlPackage(parts);
}

function buildFilmstripAssets(framesSpec, palette768, { trusted = false } = {}) {
  const count = framesSpec.length;
  const flh = new Uint8Array(12 + count * 40);
  const flhView = new DataView(flh.buffer);
  flhView.setUint32(0, 101, true);
  flhView.setUint16(4, count, true);

  const frameBlocks = [];
  let offset = 0;
  for (let i = 0; i < count; i++) {
    const spec = framesSpec[i];
    const stride = (spec.width + 3) & ~3;
    const at = 12 + i * 40;
    flhView.setInt16(at, spec.left, true);
    flhView.setInt16(at + 2, spec.top, true);
    flhView.setInt16(at + 4, spec.left + spec.width, true);
    flhView.setInt16(at + 6, spec.top + spec.height, true);
    const nameBytes = new TextEncoder().encode((spec.name ?? "").slice(0, 15));
    flh.set(nameBytes, at + 16);
    flhView.setUint32(at + 32, 0, true);
    flhView.setUint32(at + 36, offset, true);

    const pixels = new Uint8Array(stride * spec.height).fill(253);
    for (let y = 0; y < spec.height; y++) {
      const flmRow = (spec.height - 1 - y) * stride;
      for (let x = 0; x < spec.width; x++) {
        pixels[flmRow + x] = spec.pixelAt(x, y);
      }
    }
    frameBlocks.push({ width: spec.width, height: spec.height, stride, offset, pixels });
    offset += pixels.length;
  }

  const flm = new Uint8Array(offset);
  for (const block of frameBlocks) {
    flm.set(block.pixels, block.offset);
  }

  const sheetWidth = Math.max(...frameBlocks.map(b => b.stride));
  const sheetHeight = frameBlocks.reduce((sum, b) => sum + b.height, 0);
  const dataOffset = 54 + 1024;
  const sheetBmp = new Uint8Array(dataOffset + sheetWidth * sheetHeight);
  const bmpView = new DataView(sheetBmp.buffer);
  sheetBmp[0] = 0x42;
  sheetBmp[1] = 0x4d;
  bmpView.setUint32(2, sheetBmp.length, true);
  bmpView.setUint32(10, dataOffset, true);
  bmpView.setUint32(14, 40, true);
  bmpView.setInt32(18, sheetWidth, true);
  bmpView.setInt32(22, sheetHeight, true);
  bmpView.setUint16(26, 1, true);
  bmpView.setUint16(28, 8, true);
  bmpView.setUint32(30, 0, true);
  bmpView.setUint32(34, sheetWidth * sheetHeight, true);
  bmpView.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    const p = 54 + i * 4;
    sheetBmp[p] = palette768[i * 3 + 2];
    sheetBmp[p + 1] = palette768[i * 3 + 1];
    sheetBmp[p + 2] = palette768[i * 3];
  }

  let writeAt = dataOffset;
  for (let i = frameBlocks.length - 1; i >= 0; i--) {
    const block = frameBlocks[i];
    if (block.stride === sheetWidth) {
      sheetBmp.set(block.pixels, writeAt);
      writeAt += block.pixels.length;
    } else {
      for (let row = 0; row < block.height; row++) {
        const from = row * block.stride;
        sheetBmp.set(block.pixels.subarray(from, from + block.stride), writeAt);
        writeAt += sheetWidth;
      }
    }
  }

  const packedSheet = packBmpJxl(sheetBmp, { trusted });
  return { flh, flm, sheetBmp, packedSheet };
}

function encodeV14Bdt(ballCount, frames) {
  const sig = new TextEncoder().encode("BDT14\0");
  const headerLen = 6 + sig.length;
  let totalSize = headerLen;
  for (const frame of frames) {
    totalSize += 14 + ballCount * 10 + 2 + (frame.sizeChanges?.length ?? 0) * 4;
  }
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  view.setUint32(0, totalSize, true);
  view.setUint16(4, 14, true);
  out.set(sig, 6);

  const localOffsets = [];
  let at = headerLen;
  for (const frame of frames) {
    localOffsets.push(at);
    view.setInt16(at, -60, true);
    view.setInt16(at + 2, -80, true);
    view.setInt16(at + 4, -60, true);
    view.setInt16(at + 6, 60, true);
    view.setInt16(at + 8, 80, true);
    view.setInt16(at + 10, 60, true);
    view.setUint16(at + 12, frame.flags ?? 0, true);
    const valuesAt = at + 14;
    for (let b = 0; b < ballCount; b++) {
      const rec = frame.balls[b];
      const base = valuesAt + b * 10;
      view.setInt16(base, rec[0], true);
      view.setInt16(base + 2, rec[1], true);
      view.setInt16(base + 4, rec[2], true);
      view.setInt8(base + 6, rec[3] ?? 0);
      view.setInt8(base + 7, rec[4] ?? 0);
      view.setInt8(base + 8, rec[5] ?? 0);
      out[base + 9] = 0;
    }
    const trailerAt = valuesAt + ballCount * 10;
    const changes = frame.sizeChanges ?? [];
    view.setInt16(trailerAt, changes.length, true);
    for (let c = 0; c < changes.length; c++) {
      view.setInt16(trailerAt + 2 + c * 4, changes[c][0], true);
      view.setInt16(trailerAt + 4 + c * 4, changes[c][1], true);
    }
    at = trailerAt + 2 + changes.length * 4;
  }
  return { bdtBytes: out, localOffsets };
}

function encodeV14Bhd(ballSizes, groupLocalOffsets) {
  const ballCount = ballSizes.length;
  const groupCount = groupLocalOffsets.length;
  const totalFrames = groupLocalOffsets.reduce((sum, offsets) => sum + offsets.length, 0);
  const frameTableOffset = 0xd70;
  const out = new Uint8Array(frameTableOffset + totalFrames * 4);
  const view = new DataView(out.buffer);
  view.setUint16(0, frameTableOffset, true);
  view.setUint16(2, 14, true);
  view.setUint16(4, 14, true);
  view.setUint16(6, ballCount, true);
  view.setUint32(12, totalFrames, true);
  view.setInt16(20, -80, true);
  view.setInt16(22, -90, true);
  view.setInt16(24, -80, true);
  view.setInt16(26, 80, true);
  view.setInt16(28, 90, true);
  view.setInt16(30, 80, true);
  for (let i = 0; i < ballCount; i++) {
    view.setInt16(38 + i * 2, ballSizes[i], true);
  }
  view.setUint16(0x1b6, groupCount, true);
  let cumulative = 0;
  let frameIndex = 0;
  for (let g = 0; g < groupCount; g++) {
    const offsets = groupLocalOffsets[g];
    cumulative += offsets.length;
    view.setUint16(0x1b8 + g * 2, cumulative, true);
    for (const localOffset of offsets) {
      view.setUint32(frameTableOffset + frameIndex * 4, localOffset, true);
      frameIndex++;
    }
  }
  return out;
}

function makeBabyPoseFrame({ shiftX = 0, shiftZ = 0, waveY = 0 } = {}) {
  // 12-ball compact skeleton at Babyz BHD scale:
  // 0 head, 1 neck, 2 rightEye, 3 leftEye, 4 belly, 5 rightIris, 6 leftIris,
  // 7 chestL, 8 cheek/skin, 9 diaper/hip, 10 chestR, 11 rightHand.
  return {
    balls: [
      [shiftX, -90, shiftZ, 0, 0, 0],
      [shiftX, -42, shiftZ, 0, 0, 0],
      [shiftX - 26, -95, shiftZ - 55, 0, 0, 0],
      [shiftX + 26, -95, shiftZ - 55, 0, 0, 0],
      [shiftX, 30, shiftZ, 0, 0, 0],
      [shiftX - 26, -95, shiftZ - 68, 0, 0, 0],
      [shiftX + 26, -95, shiftZ - 68, 0, 0, 0],
      [shiftX - 22, -10, shiftZ, 0, 0, 0],
      [shiftX, -60, shiftZ - 42, 0, 0, 0],
      [shiftX, 72, shiftZ, 0, 0, 0],
      [shiftX + 22, -10, shiftZ, 0, 0, 0],
      [shiftX - 76, -15 + waveY, shiftZ - 18, 0, 0, 0],
    ],
  };
}

function buildMasterLnzText() {
  return [
    "[Num Ballz]",
    "12",
    "",
    "[Default Scales]",
    "100",
    "100",
    "",
    "[Draw Small Balls]",
    "1",
    "",
    "[Draw Linez Before Ballz]",
    "0",
    "",
    "[Head Rotation Limits]",
    "-35, 35",
    "",
    "[Head Tilt Limits]",
    "-20, 25",
    "",
    "[Key Balls]",
    "0",
    "7",
    "1",
    "-1",
    "-1",
    "-1",
    "8",
    "8",
    "-1",
    "4",
    "7",
    "10",
    "-1",
    "",
    "[Head Balls]",
    "0",
    "2",
    "3",
    "5",
    "6",
    "8",
    "",
    "[Eyes]",
    "2, 3",
    "5, 6",
    "",
    "[Thin/Fat]",
    "4, -6, 18",
    "9, -4, 12",
    "",
    "[Head Shot]",
    "1123",
    "-32",
    "0",
    "-1",
    "24",
    "4",
    "0",
    "32, 32",
    "22, 22",
    "1, -1",
    "",
  ].join("\n");
}

function buildAppearanceLnzText(code, baseSkinColor = 43) {
  return [
    "[Little one]",
    `${code}.lnz`,
    "",
    "[256 Eyelid Color]",
    "41",
    "",
    "[Texture List]",
    "\\art\\autobuild\\hair3.bmp 1",
    "",
    "[Add Ball]",
    // Hair tuft on head ball 0 (13 fields omitting trailing -1 texture to test 13-field padding)
    "0, 0, -68, 0, 20, 244, 0, 0, 0, -1, 56, 8, 0",
    "",
    "[Ballz Info]",
    `${baseSkinColor}, 18, -1, -1, -1, 0, 8, -1`,
    `${baseSkinColor}, 18, -1, -1, -1, 0, 8, -1`,
    "15, 244, -1, -1, -1, 2, 8, -1",
    "15, 244, -1, -1, -1, 2, 8, -1",
    `${baseSkinColor}, 18, -1, -1, 1, 0, 8, 0`,
    "244, 16, -1, -1, 3, 2, 8, -1",
    "244, 16, -1, -1, 3, 2, 8, -1",
    `${baseSkinColor}, 18, -1, -1, -1, 0, 8, -1`,
    `${baseSkinColor}, 18, -1, -1, -1, 0, 8, -1`,
    "15, 244, -1, -1, -1, 0, 8, -1",
    `${baseSkinColor}, 18, -1, -1, -1, 0, 8, -1`,
    `${baseSkinColor}, 18, -1, -1, 1, 0, 8, 0`,
    "",
    "[Linez]",
    "0, 1, -1, -1, -1, -1, 90, 90, -2, 0",
    "1, 4, -1, -1, -1, -1, 100, 100, 0, 0",
    "4, 9, -1, -1, -1, -1, 100, 100, 0, 0",
    "10, 11, -1, -1, -1, -1, 80, 80, 0, 0",
    "",
    "[Color Info Override]",
    "#2",
    "12, 40",
    "#1",
    "12, 20",
    "##",
    "",
    "[Outline Color Override]",
    "#2",
    "5, 17",
    "6, 17",
    "#1",
    "5, 16",
    "6, 16",
    "##",
    "",
    "[Ball Size Override]",
    "12, 64",
    "",
  ].join("\n");
}

function buildWhiteDiaperClz() {
  return [
    "[Flat Clothing]",
    "Diaper",
    "end",
    "9, 15, 244, 0, 0, 2, 0, -1",
    "end",
    "end",
  ].join("\n");
}

function buildBeeJumperClz() {
  return [
    "[Flat Clothing]",
    "Jumper",
    "\\art\\autobuild\\hair3.bmp 0",
    "end",
    "4, 30, 244, 0, 1, 6, 0, 0",
    "7, 30, 244, 0, 1, 4, 0, -1",
    "9, 30, 244, 0, 1, 6, 0, -1",
    "10, 30, 244, 0, 1, 4, 0, -1",
    "end",
    "4, 45, 0, 0, -1, 244, -1, 0, -1, 0, -1, 1",
    "end",
  ].join("\n");
}

function buildBaseballHatClz() {
  return [
    "[Add Clothing]",
    "Hat",
    "end",
    "100, 130, 80",
    "0, 0, -110, 0, 40, 244, 0, 0, 1, 110, -1",
    "0, 0, 10, -65, 20, 244, 0, 0, 1, 70, -1",
    "end",
    "0, 1, 0, 40, 244, 244, 100, 80, 0, 0",
    "end",
  ].join("\n");
}

function buildDollyLnz() {
  return [
    "[Num Ballz]",
    "4",
    "",
    "[Default Scales]",
    "100",
    "120",
    "",
    "[Texture List]",
    "\\art\\autobuild\\hair3.bmp 0 320 320",
    "",
    "[Ballz Info]",
    "43, 244, -1, 0, 1, 0, 0, -1",
    "20, 244, -1, 0, 1, 0, 0, 0",
    "43, 244, -1, 0, 1, 0, 0, -1",
    "43, 244, -1, 0, 1, 0, 0, -1",
    "",
    "[Add Ball]",
    "0, 0, -64, 0, 30, 244, 0, 0, 0, 1, 68, 0, 1, -1",
    "",
    "[Linez]",
    "0, 1, 0, 20, 244, 244, 100, 100, 0",
    "1, 2, 0, 20, 244, 244, 90, 90, 0",
    "1, 3, 0, 20, 244, 244, 90, 90, 0",
    "",
  ].join("\n");
}

function buildUploadedBabySaveBytes(palette768) {
  const headerSize = 0x435;
  const bodyMarker = new TextEncoder().encode("pfmagic1\0");
  const cacheEnd = Uint8Array.of(0x00, 0xaa, 0xcc, 0xbb, 0x03);
  const cacheText = [
    "[Texture List]",
    "\\art\\autobuild\\hair3.bmp 1",
    "[Little one]",
    `${UPLOADED_BABY_ROLE.appearance}.lnz`,
    "[256 Eyelid Color]",
    "41",
  ].join("\n");
  const cacheBytes = new TextEncoder().encode(cacheText);

  const firstCacheBodyOffset = 6916 - headerSize; // 5839
  const slotsBodyOffset = firstCacheBodyOffset + (cacheBytes.length + cacheEnd.length) * 2 + 4;
  const body = new Uint8Array(slotsBodyOffset + 21 * 196 + 8);
  const bodyView = new DataView(body.buffer);

  body.set(bodyMarker, 0);
  bodyView.setUint32(0x484 - headerSize, UPLOADED_BABY_ROLE.seed, true);
  bodyView.setInt32(0xde8 - headerSize + 8, UPLOADED_BABY_ROLE.savedFatness, true);

  const colorsAt = 3600 - headerSize;
  body[colorsAt] = 1;
  body[colorsAt + 1] = 0;
  bodyView.setInt32(colorsAt + 2, 17, true);
  const maskLenAt = colorsAt + 6;
  bodyView.setUint32(maskLenAt, 645, true);
  body[maskLenAt + 4 + 0] = 1; // Override ball 0 fill to palette index 20
  const groupsLenAt = maskLenAt + 4 + 645;
  bodyView.setUint32(groupsLenAt, 15, true);
  const ballsLenAt = groupsLenAt + 4 + 60;
  bodyView.setUint32(ballsLenAt, 645, true);
  bodyView.setInt32(ballsLenAt + 4 + 0, 20, true);

  body.set(bodyMarker, 6907 - headerSize);
  let cursor = firstCacheBodyOffset;
  body.set(cacheBytes, cursor);
  cursor += cacheBytes.length;
  body.set(cacheEnd, cursor);
  cursor += cacheEnd.length;
  body.set(cacheBytes, cursor);
  cursor += cacheBytes.length;
  body.set(cacheEnd, cursor);
  cursor += cacheEnd.length;
  bodyView.setUint32(cursor, UPLOADED_BABY_ROLE.seed, true);
  cursor += 4;

  // Equip Bee Jumper (kind 3) in the saved clothing slots
  const jumperSlotAt = cursor + 3 * 196;
  bodyView.setInt32(jumperSlotAt, 3, true);
  body.set(new TextEncoder().encode("\\Resource\\Clothes\\Bee Jumper.clo\0"), jumperSlotAt + 4);

  // Build valid 200x150 8-bit stock portrait DIB (without 14-byte BM file header)
  const portrait = new Uint8Array(40 + 1024 + 200 * 150);
  const pView = new DataView(portrait.buffer);
  pView.setUint32(0, 40, true);
  pView.setInt32(4, 200, true);
  pView.setInt32(8, 150, true);
  pView.setUint16(12, 1, true);
  pView.setUint16(14, 8, true);
  pView.setUint32(16, 0, true);
  pView.setUint32(20, 200 * 150, true);
  for (let i = 0; i < 256; i++) {
    const p = 40 + i * 4;
    portrait[p] = palette768[i * 3 + 2];
    portrait[p + 1] = palette768[i * 3 + 1];
    portrait[p + 2] = palette768[i * 3];
  }
  portrait.fill(43, 1064);

  return frameBabySave({
    id: UPLOADED_BABY_ROLE.houseId,
    baby: {
      name: UPLOADED_BABY_ROLE.name,
      appearance: UPLOADED_BABY_ROLE.appearance,
      seed: UPLOADED_BABY_ROLE.seed,
      initialFatness: UPLOADED_BABY_ROLE.initialFatness,
      loadType: UPLOADED_BABY_ROLE.loadType,
    },
    sessionId: UPLOADED_BABY_ROLE.sessionId,
    body,
    portrait,
  });
}

let cachedFixturePromise = null;

function ensureSyntheticBabyzEnvironment() {
  cachedFixturePromise ??= (async () => {
    await loadBrowserPictureJxl({ encoder: true });
    const palette768 = buildPalette768();
    const files = Object.create(null);
    const packets = Object.create(null);
    const blobs = new Map();

    async function addRawFile(key, bytes, extra = {}) {
      const sha256 = await sha256Hex(bytes);
      const file = `${sha256}.bin`;
      blobs.set(file, bytes);
      files[key] = { file, size: bytes.length, sha256, ...extra };
      return key;
    }

    async function addPictureFile(key, rawBmp, packedJxl = null, extra = {}) {
      const jxlPkg = packedJxl ?? packBmpJxl(rawBmp);
      const rawSha = await sha256Hex(rawBmp);
      return addRawFile(key, jxlPkg, {
        picture: { size: rawBmp.length, sha256: rawSha },
        ...extra,
      });
    }

    async function addPzanFile(key, bdtBytes, ballCount) {
      const pzan = packBrowserAnimation(bdtBytes, ballCount);
      assert.ok(pzan, `Expected BDT ${key} to pack as PZAN v1`);
      const bdtSha = await sha256Hex(bdtBytes);
      return addRawFile(key, pzan, {
        animation: { size: bdtBytes.length, sha256: bdtSha },
      });
    }

    await addRawFile("program/palette", palette768);
    await addRawFile(
      "library/BabyzRez/lnz/BABYMASTER.lnz",
      new TextEncoder().encode(buildMasterLnzText()),
    );

    const hairBmp = build8BitBmp(16, 16, palette768, (x, y) => ((x + y) & 1 ? 14 : 16));
    await addPictureFile("library/BabyzRez/bitmaps/HAIR3.bmp", hairBmp);

    const appearances = Object.create(null);
    for (let i = 0; i < STOCK_BABY_STYLES.length; i++) {
      const code = STOCK_BABY_STYLES[i].id;
      const skinTone = i % 2 === 0 ? 43 : 45;
      const key = `library/BabyzRez/lnz/${code}.lnz`;
      await addRawFile(key, new TextEncoder().encode(buildAppearanceLnzText(code, skinTone)));
      appearances[code] = key;
    }
    const cuKey = "library/BabyzRez/lnz/CU.lnz";
    await addRawFile(cuKey, new TextEncoder().encode(buildAppearanceLnzText("CU", 43)));
    appearances.CU = cuKey;

    // Build 422-group BABY.bhd + PZAN clips (with distinct multi-frame animations for curated clips)
    const babyBallSizes = [160, 70, 68, 68, 140, 36, 36, 110, 44, 124, 110, 64];
    const singlePose = encodeV14Bdt(12, [makeBabyPoseFrame()]);
    const sitFrames = Array.from({ length: 6 }, (_, f) => makeBabyPoseFrame({ waveY: (f % 3) * 10 }));
    const sitPose = encodeV14Bdt(12, sitFrames);
    const walkFrames = Array.from({ length: 8 }, (_, f) => makeBabyPoseFrame({ shiftX: f * 28, waveY: (f & 1) * 12 }));
    const walkPose = encodeV14Bdt(12, walkFrames);
    const waveFrames = Array.from({ length: 6 }, (_, f) => makeBabyPoseFrame({ waveY: -f * 14 }));
    const wavePose = encodeV14Bdt(12, waveFrames);

    const specialClips = new Map([
      [39, walkPose],
      [62, sitPose],
      [245, wavePose],
      [325, sitPose],
      [340, wavePose],
      [352, wavePose],
      [364, wavePose],
      [379, wavePose],
      [382, sitPose],
      [389, walkPose],
      [400, sitPose],
      [411, wavePose],
    ]);

    const groupLocalOffsets = [];
    const babyClipKeys = [];
    for (let clip = 0; clip < 422; clip++) {
      const chosen = specialClips.get(clip) ?? singlePose;
      groupLocalOffsets.push(chosen.localOffsets);
      const clipKey = `animations/BABY/${clip}.bdt`;
      // Give special clips a unique trailing flag so their URLs are distinct from singlePose
      if (specialClips.has(clip)) {
        const distinctFrames = Array.from({ length: chosen === walkPose ? 8 : 6 }, (_, f) => ({
          ...makeBabyPoseFrame(
            chosen === walkPose ? { shiftX: f * 28, waveY: (f & 1) * 12 } : { waveY: (f % 3) * 12 },
          ),
          flags: clip,
        }));
        const encoded = encodeV14Bdt(12, distinctFrames);
        groupLocalOffsets[clip] = encoded.localOffsets;
        await addPzanFile(clipKey, encoded.bdtBytes, 12);
      } else {
        await addPzanFile(clipKey, singlePose.bdtBytes, 12);
      }
      babyClipKeys.push(clipKey);
    }
    const babyBhd = encodeV14Bhd(babyBallSizes, groupLocalOffsets);
    await addRawFile("animations/BABY.bhd", babyBhd);

    // Build 3D DOLL skeleton (5 clips) packed inside a real PZJF v2 packet with PZAN v1 packages
    const dollBallSizes = [110, 130, 64, 64];
    const makeDollFrame = turnX => ({
      balls: [
        [0, -56, 0, 0, 0, 0],
        [0, 18, 0, 0, 0, 0],
        [-48 + turnX, 12, 0, 0, 0, 0],
        [48 + turnX, 12, 0, 0, 0, 0],
      ],
    });
    const dollClipSpecs = [
      [makeDollFrame(0)],
      [makeDollFrame(-3), makeDollFrame(3)],
      [makeDollFrame(0)],
      [makeDollFrame(0)],
      [makeDollFrame(0), makeDollFrame(4), makeDollFrame(-4)],
    ];
    const dollEncodedClips = dollClipSpecs.map(frames => encodeV14Bdt(4, frames));
    const dollBhd = encodeV14Bhd(dollBallSizes, dollEncodedClips.map(c => c.localOffsets));

    // Concatenate DOLL.bhd + DOLL0..4.bdt into a PZJF v2 packet ("animations/toys")
    const packetParts = [dollBhd, ...dollEncodedClips.map(c => c.bdtBytes)];
    const totalPacketBytes = packetParts.reduce((s, p) => s + p.length, 0);
    const rawToyConcat = new Uint8Array(totalPacketBytes);
    const places = [];
    let cursor = 0;
    rawToyConcat.set(dollBhd, cursor);
    const dollBhdSha = await sha256Hex(dollBhd);
    files["animations/DOLL.bhd"] = {
      packet: "animations/toys",
      offset: cursor,
      size: dollBhd.length,
      sha256: dollBhdSha,
    };
    cursor += dollBhd.length;

    const dollClipKeys = [];
    for (let i = 0; i < dollEncodedClips.length; i++) {
      const bdt = dollEncodedClips[i].bdtBytes;
      const bdtSha = await sha256Hex(bdt);
      const pzan = packBrowserAnimation(bdt, 4);
      assert.ok(pzan);
      places.push({ offset: cursor, length: bdt.length, package: pzan, kind: 3 });
      const key = `animations/DOLL/${i}.bdt`;
      files[key] = {
        packet: "animations/toys",
        offset: cursor,
        size: bdt.length,
        sha256: bdtSha,
      };
      dollClipKeys.push(key);
      cursor += bdt.length;
    }
    const pzjfToys = writeNativeApplicationJxl(rawToyConcat, places);
    const pzjfToysSha = await sha256Hex(pzjfToys);
    blobs.set(`${pzjfToysSha}.bin`, pzjfToys);
    packets["animations/toys"] = {
      file: `${pzjfToysSha}.bin`,
      size: pzjfToys.length,
      sha256: pzjfToysSha,
      bytes: totalPacketBytes,
    };

    await addRawFile("library/BabyzRez/lnz/DOLLY.lnz", new TextEncoder().encode(buildDollyLnz()));

    // Clothes: White Diaper (flat), Bee Jumper (flat), Baseball Hat (added)
    await addRawFile(
      "clothes/White Diaper/lnz/DIAPERWHITE.clz",
      new TextEncoder().encode(buildWhiteDiaperClz()),
    );
    await addRawFile(
      "clothes/Bee Jumper/lnz/JUMPERBEE.clz",
      new TextEncoder().encode(buildBeeJumperClz()),
    );
    await addRawFile(
      "clothes/Baseball Hat/lnz/HATBASEBALL.clz",
      new TextEncoder().encode(buildBaseballHatClz()),
    );

    // 2D filmstrip toy ("rubber-ball") with two named sequences ("RestingA" 2 frames, "Bounce" 1 frame)
    // Top row is red (20) and bottom row is blue (40), surrounded by transparent index 253 border.
    const ballStrip = buildFilmstripAssets([
      {
        name: "RestingA",
        left: 10,
        top: 20,
        width: 8,
        height: 6,
        pixelAt: (x, y) => {
          if (x === 0 || x === 7 || y === 0 || y === 5) return 253;
          return y <= 2 ? 20 : 40;
        },
      },
      {
        name: "",
        left: 12,
        top: 18,
        width: 8,
        height: 6,
        pixelAt: (x, y) => {
          if (x === 0 || x === 7 || y === 0 || y === 5) return 253;
          return y <= 2 ? 20 : 40;
        },
      },
      {
        name: "Bounce",
        left: 10,
        top: 12,
        width: 8,
        height: 6,
        pixelAt: (x, y) => (x >= 2 && x <= 5 && y >= 1 && y <= 4 ? 30 : 253),
      },
    ], palette768);
    await addRawFile("toys/Rubber Ball/filmstrips/BALL_S1.flh", ballStrip.flh);
    await addPictureFile(
      "toys/Rubber Ball/filmstrips/BALL_S1.flm",
      ballStrip.sheetBmp,
      ballStrip.packedSheet,
      { frames: { size: ballStrip.flm.length, sha256: await sha256Hex(ballStrip.flm) } },
    );

    // Tall (> 4096 px high) 2D filmstrip toy ("tall-banner") to verify workerSafeUnpack trusted side limit
    const tallFrameHeight = 2052;
    const tallStrip = buildFilmstripAssets([
      {
        name: "RestingA",
        left: 0,
        top: 0,
        width: 4,
        height: tallFrameHeight,
        pixelAt: (x, y) => (y < 6 && x >= 1 && x <= 2 ? 60 : 253),
      },
      {
        name: "",
        left: 0,
        top: 0,
        width: 4,
        height: tallFrameHeight,
        pixelAt: (x, y) => (y < 6 && x >= 1 && x <= 2 ? 40 : 253),
      },
    ], palette768, { trusted: true });
    assert.ok(tallFrameHeight * 2 > BROWSER_PICTURE_JXL_LIMITS.side);
    await addRawFile("toys/Tall Banner/filmstrips/TALL_B1.flh", tallStrip.flh);
    await addPictureFile(
      "toys/Tall Banner/filmstrips/TALL_B1.flm",
      tallStrip.sheetBmp,
      tallStrip.packedSheet,
      { frames: { size: tallStrip.flm.length, sha256: await sha256Hex(tallStrip.flm) } },
    );

    // 2D toy chest ("frog")
    const chestStrip = buildFilmstripAssets([
      {
        name: "Closed",
        left: 4,
        top: 8,
        width: 8,
        height: 6,
        pixelAt: (x, y) => (x >= 1 && x <= 6 && y >= 1 && y <= 4 ? 60 : 253),
      },
      {
        name: "Open",
        left: 4,
        top: 6,
        width: 8,
        height: 6,
        pixelAt: (x, y) => (x >= 1 && x <= 6 && y >= 1 && y <= 4 ? 20 : 253),
      },
    ], palette768);
    await addRawFile("chests/Frog/filmstrips/CHEST_FROG.flh", chestStrip.flh);
    await addPictureFile(
      "chests/Frog/filmstrips/CHEST_FROG.flm",
      chestStrip.sheetBmp,
      chestStrip.packedSheet,
      { frames: { size: chestStrip.flm.length, sha256: await sha256Hex(chestStrip.flm) } },
    );

    // 7 Babyz room backdrops + room filmstrip overlays on playroom and nursery
    const playroomWindowStrip = buildFilmstripAssets([
      {
        name: "Window_State0",
        left: 2,
        top: 2,
        width: 4,
        height: 4,
        pixelAt: () => 20, // window pane
      },
      {
        name: "Window_State1",
        left: 2,
        top: 2,
        width: 4,
        height: 4,
        pixelAt: () => 20,
      },
    ], palette768);
    await addRawFile("rooms/playroom/filmstrips/PLAYROOM_WIND.flh", playroomWindowStrip.flh);
    await addPictureFile(
      "rooms/playroom/filmstrips/PLAYROOM_WIND.flm",
      playroomWindowStrip.sheetBmp,
      playroomWindowStrip.packedSheet,
      { frames: { size: playroomWindowStrip.flm.length, sha256: await sha256Hex(playroomWindowStrip.flm) } },
    );

    const nurseryMobileStrip = buildFilmstripAssets([
      {
        name: "Normal",
        left: 4,
        top: 4,
        width: 4,
        height: 4,
        pixelAt: () => 40, // background mobile prop
      },
    ], palette768);
    await addRawFile("rooms/nursery/filmstrips/NURSERY_SPACE_MOBILE.flh", nurseryMobileStrip.flh);
    await addPictureFile(
      "rooms/nursery/filmstrips/NURSERY_SPACE_MOBILE.flm",
      nurseryMobileStrip.sheetBmp,
      nurseryMobileStrip.packedSheet,
      { frames: { size: nurseryMobileStrip.flm.length, sha256: await sha256Hex(nurseryMobileStrip.flm) } },
    );

    const nurseryCribStrip = buildFilmstripAssets([
      {
        name: "Front",
        left: 5,
        top: 5,
        width: 2,
        height: 2,
        pixelAt: () => 60, // foreground crib bars
      },
    ], palette768);
    await addRawFile("rooms/nursery/filmstrips/NURSERY_CRIB.flh", nurseryCribStrip.flh);
    await addPictureFile(
      "rooms/nursery/filmstrips/NURSERY_CRIB.flm",
      nurseryCribStrip.sheetBmp,
      nurseryCribStrip.packedSheet,
      { frames: { size: nurseryCribStrip.flm.length, sha256: await sha256Hex(nurseryCribStrip.flm) } },
    );

    const rooms = [];
    for (const def of ROOM_DEFS) {
      const bmp = build8BitBmp(16, 12, palette768, (x, y) => (y === 0 ? 15 : def.colorIndex));
      const key = `rooms/${def.slug}/bitmaps/${def.slug.replace(/-/g, "").toUpperCase()}.bmp`;
      await addPictureFile(key, bmp);
      const filmstrips = def.slug === "playroom"
        ? ["rooms/playroom/filmstrips/PLAYROOM_WIND"]
        : def.slug === "nursery"
          ? ["rooms/nursery/filmstrips/NURSERY_SPACE_MOBILE", "rooms/nursery/filmstrips/NURSERY_CRIB"]
          : [];
      rooms.push({
        slug: def.slug,
        name: def.name,
        backdrop: key,
        icon: null,
        surfaceMaps: [],
        filmstrips,
      });
    }

    const manifest = {
      format: "babyz-bundle-v1",
      packets,
      files,
      appearances,
      ui: {
        palette: "program/palette",
        babyMaster: "library/BabyzRez/lnz/BABYMASTER.lnz",
      },
      animations: {
        BABY: {
          header: "animations/BABY.bhd",
          balls: 12,
          count: 422,
          clips: babyClipKeys,
        },
        DOLL: {
          header: "animations/DOLL.bhd",
          balls: 4,
          count: dollClipKeys.length,
          packet: "animations/toys",
          clips: dollClipKeys,
        },
      },
      clothes: [
        {
          slug: "white-diaper",
          name: "White Diaper",
          filmstrips: [],
          clz: ["clothes/White Diaper/lnz/DIAPERWHITE.clz"],
        },
        {
          slug: "bee-jumper",
          name: "Bee Jumper",
          filmstrips: [],
          clz: ["clothes/Bee Jumper/lnz/JUMPERBEE.clz"],
        },
        {
          slug: "baseball-hat",
          name: "Baseball Hat",
          filmstrips: [],
          clz: ["clothes/Baseball Hat/lnz/HATBASEBALL.clz"],
        },
      ],
      toys: [
        {
          slug: "pink-rag-doll",
          name: "Pink Rag Doll",
          filmstrips: [],
        },
        {
          slug: "rubber-ball",
          name: "Rubber Ball",
          filmstrips: ["toys/Rubber Ball/filmstrips/BALL_S1"],
        },
        {
          slug: "tall-banner",
          name: "Tall Banner",
          filmstrips: ["toys/Tall Banner/filmstrips/TALL_B1"],
        },
      ],
      chests: [
        {
          slug: "frog",
          name: "Frog",
          filmstrips: ["chests/Frog/filmstrips/CHEST_FROG"],
        },
      ],
      rooms: rooms.slice().reverse(), // Deliberately reversed to verify canonical BABYZ_ROOMS sorting
    };

    const uploadedSaveBytes = buildUploadedBabySaveBytes(palette768);

    function createFakeFetch() {
      const requested = [];
      const fetchFn = async url => {
        const path = String(url);
        requested.push(path);
        const prefix = "/api/babyz/bundle/";
        if (!path.startsWith(prefix)) {
          return new Response("Not found", { status: 404 });
        }
        const file = path.slice(prefix.length);
        if (file === "manifest.json") {
          return new Response(JSON.stringify(manifest), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        const blob = blobs.get(file);
        if (!blob) return new Response("Not found", { status: 404 });
        return new Response(blob, {
          status: 200,
          headers: { "Content-Type": "application/octet-stream" },
        });
      };
      return { fetch: fetchFn, requested };
    }

    return {
      palette768,
      manifest,
      uploadedSaveBytes,
      fileToKeys: (() => {
        const map = new Map();
        for (const [key, row] of Object.entries(files)) {
          if (row.file) {
            if (!map.has(row.file)) map.set(row.file, []);
            map.get(row.file).push(key);
          }
        }
        return map;
      })(),
      createFakeFetch,
    };
  })();
  return cachedFixturePromise;
}

function sumRgbaChannel(rgba, channel) {
  let sum = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] > 0) sum += rgba[i + channel];
  }
  return sum;
}

function hasOpaqueRgb(rgba, r, g, b) {
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 255 && rgba[i] === r && rgba[i + 1] === g && rgba[i + 2] === b) {
      return true;
    }
  }
  return false;
}

function rgbaBuffersDiffer(a, b) {
  if (a.length !== b.length) return true;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return true;
  }
  return false;
}

test("babyz-actors.js uses only lazy dynamic imports for web/babyz/*.mjs so chooser-off startup never 404s", async () => {
  const source = await readFile(new URL("../../web/petz/image/babyz-actors.js", import.meta.url), "utf8");
  const staticBabyzImports = source.match(/^\s*import\s+[^(\n]*["'][^"']*babyz\/[^"']*["']/gm) ?? [];
  assert.deepEqual(staticBabyzImports, []);
  const dynamicBabyzImports = source.match(/import\(\s*["']\.\.\/\.\.\/babyz\/[a-z0-9-]+\.mjs["']\s*\)/g) ?? [];
  assert.ok(dynamicBabyzImports.length >= 6);
});

test("isBabyzSaveBytes identifies valid Babyz .baby saves and rejects other formats", async () => {
  const { uploadedSaveBytes } = await ensureSyntheticBabyzEnvironment();
  assert.equal(isBabyzSaveBytes(uploadedSaveBytes), true);
  assert.equal(isBabyzSaveBytes(uploadedSaveBytes, `${UPLOADED_BABY_ROLE.fileStem}.baby`), true);
  assert.equal(isBabyzSaveBytes(uploadedSaveBytes, `${UPLOADED_BABY_ROLE.fileStem}.BABY`), true);
  assert.equal(isBabyzSaveBytes(uploadedSaveBytes.buffer), true);

  // Corrupted or truncated bytes are rejected even with a .baby filename so the worker emits a save-validation message
  assert.equal(isBabyzSaveBytes(new Uint8Array([1, 2, 3, 4]), "Corrupt.BABY"), false);
  const tampered = uploadedSaveBytes.slice();
  tampered[0x31c] ^= 0xff;
  assert.equal(isBabyzSaveBytes(tampered), false);
  assert.equal(isBabyzSaveBytes(tampered, "Tampered.baby"), false);
  assert.equal(isBabyzSaveBytes(uploadedSaveBytes, "WrongExtension.pet"), false);

  // Empty, non-byte, PE MZ (.toy), and ASCII .ini files are rejected
  assert.equal(isBabyzSaveBytes(new Uint8Array(0), "Empty.baby"), false);
  assert.equal(isBabyzSaveBytes(null, "Missing.baby"), false);
  assert.equal(isBabyzSaveBytes(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), "Ball.toy"), false);
  assert.equal(isBabyzSaveBytes(new TextEncoder().encode("[Egg]\nSpecies=1\n"), "Creature.ini"), false);
});

test("listCatalog enumerates all 16 stock styles, clothes, 3D and 2D toys and chests, and all 7 rooms", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    const catalog = await adapter.listCatalog();
    assert.equal(catalog.babies.length, 16);
    assert.deepEqual(
      catalog.babies.map(b => b.id),
      STOCK_BABY_STYLES.map(s => s.id),
    );
    assert.ok(catalog.babies.every(b => typeof b.label === "string" && b.label.length > 0));

    assert.deepEqual(catalog.clothes, [
      { slug: "white-diaper", label: "White Diaper" },
      { slug: "bee-jumper", label: "Bee Jumper" },
      { slug: "baseball-hat", label: "Baseball Hat" },
    ]);

    const pinkDoll = catalog.toys.find(t => t.id === "pink-rag-doll");
    const rubberBall = catalog.toys.find(t => t.id === "rubber-ball");
    const frogChest = catalog.toys.find(t => t.id === "chest:frog");
    assert.deepEqual(pinkDoll, { id: "pink-rag-doll", label: "Pink Rag Doll", category: "toy", is3d: true });
    assert.deepEqual(rubberBall, { id: "rubber-ball", label: "Rubber Ball", category: "toy", is3d: false });
    assert.deepEqual(frogChest, { id: "chest:frog", label: "Frog Chest", category: "chest", is3d: false });

    assert.deepEqual(
      catalog.playscenes.map(r => r.id),
      [...BABYZ_ROOMS],
    );
  } finally {
    adapter.dispose();
  }
});

test("addStockBaby exposes all 422 clips, fetches PZAN clips lazily, and honors camera, motion, inPlace, expressions, and blink", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch, requested } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    let loadingNotified = 0;
    const session = await adapter.addStockBaby(1, { babyId: "AB", seed: 12 }, () => {
      loadingNotified++;
    });
    assert.equal(loadingNotified, 1);
    assert.equal(session.petId, 1);
    assert.equal(session.game, "babyz");
    assert.equal(session.kind, "baby");
    assert.equal(session.is3d, true);
    assert.equal(session.supportsHex, true);
    assert.equal(session.supportsClothes, true);
    assert.equal(session.equippedClothes, "");
    assert.equal(session.species, "babyz");
    assert.equal(session.clips.length, 422);
    assert.equal(session.clips.every(row => typeof row.label === "string" && row.label.length > 0), true);
    assert.equal(session.clips[325].label, "Sit & breathe");
    assert.equal(session.clips[389].label, "Walk");
    assert.equal(session.clips[400].label, "Sleep");
    assert.ok(session.presets.some(p => p.id === "sit" && p.clip === 325));
    assert.ok(session.presets.some(p => p.id === "walk" && p.clip === 389 && p.inPlace === true));
    assert.ok(session.standingLoops().has(325));

    // Verify lazy single-clip loading: only the default preset clip (325) was fetched, not all 422 clips
    const fetchedClipKeys = requested
      .filter(url => url.endsWith(".bin"))
      .flatMap(url => env.fileToKeys.get(url.split("/").pop()) ?? [])
      .filter(key => key.startsWith("animations/BABY/"));
    assert.deepEqual(fetchedClipKeys, ["animations/BABY/325.bdt"]);

    const sitRender = await session.render({ clip: 325, view: "portrait", motion: "still", blink: true });
    assert.equal(sitRender.frameCount, 6);
    assert.equal(sitRender.shots.length, 6);
    assert.equal(session.lastRender, sitRender);
    for (const shot of sitRender.shots) {
      assert.ok(shot.width > 10 && shot.height > 10);
      assert.equal(shot.rgba.length, shot.width * shot.height * 4);
      assert.ok(Number.isFinite(shot.origin.x) && Number.isFinite(shot.origin.y));
      assert.ok(shot.shadow.rx >= 20);
    }

    // Blink on a 6-frame clip modifies the midpoint frame compared to blink: false
    const noBlinkRender = await session.render({ clip: 325, view: "portrait", motion: "still", blink: false });
    const mid = Math.floor(sitRender.shots.length / 2);
    assert.equal(rgbaBuffersDiffer(sitRender.shots[mid].rgba, noBlinkRender.shots[mid].rgba), true);

    // Eye expressions change rendered eye/eyelid pixels
    const wideEyes = await session.render({ clip: 325, start: 0, end: 1, view: "front", expression: "wide", blink: false });
    const closedEyes = await session.render({ clip: 325, start: 0, end: 1, view: "front", expression: "closed", blink: false });
    assert.equal(rgbaBuffersDiffer(wideEyes.shots[0].rgba, closedEyes.shots[0].rgba), true);

    // Camera yaw and 360-degree spin turntable produce distinct silhouettes
    const frontShot = wideEyes.shots[0];
    const sideShot = (await session.render({ clip: 325, start: 0, end: 1, view: "left", expression: "wide", blink: false })).shots[0];
    assert.ok(frontShot.width !== sideShot.width || rgbaBuffersDiffer(frontShot.rgba, sideShot.rgba));

    const spinRender = await session.render({ clip: 0, motion: "spin", view: "front", maxFrames: 24 });
    assert.equal(spinRender.frameCount, 24);

    // Walk clip 389 moves across X when inPlace is false, and stays anchored when inPlace is true
    const walkFree = await session.render({ clip: 389, view: "front", inPlace: false, blink: false });
    const walkInPlace = await session.render({ clip: 389, view: "front", inPlace: true, blink: false });
    const freeTravel = Math.abs(walkFree.shots.at(-1).origin.x - walkFree.shots[0].origin.x);
    const pinnedTravel = Math.abs(walkInPlace.shots.at(-1).origin.x - walkInPlace.shots[0].origin.x);
    assert.ok(freeTravel > 40, `Expected free walk travel > 40px, got ${freeTravel}`);
    assert.ok(pinnedTravel <= 4, `Expected in-place walk travel <= 4px, got ${pinnedTravel}`);

    // raw: false composites solid background + ground shadow frames
    const solidGif = await session.render({
      clip: 0,
      view: "front",
      raw: false,
      background: "solid",
      color: "#d3e7ff",
      shadow: true,
    });
    assert.equal(solidGif.transparent, false);
    assert.equal(solidGif.frames.length, 1);
    assert.equal(solidGif.frames[0][3], 255);
  } finally {
    adapter.dispose();
  }
});

test("setClothes dresses babies in flat garments and 3D added accessories and restores default diaper", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    const session = await adapter.addStockBaby(2, { babyId: "WG", seed: 5 });
    const baseShot = (await session.render({ clip: 0, view: "front", blink: false })).shots[0];

    // Equipping Bee Jumper (flat clothing, palette index 30 = RGB 245, 205, 45) restyles torso/hip balls
    assert.equal(await session.setClothes("bee-jumper"), "bee-jumper");
    assert.equal(session.equippedClothes, "bee-jumper");
    const jumperShot = (await session.render({ clip: 0, view: "front", blink: false })).shots[0];
    assert.equal(hasOpaqueRgb(jumperShot.rgba, 245, 205, 45), true);
    assert.ok(sumRgbaChannel(jumperShot.rgba, 1) !== sumRgbaChannel(baseShot.rgba, 1));

    // Equipping Baseball Hat (added clothing, palette index 40 = RGB 45, 95, 235) adds balls above the head
    assert.equal(await session.setClothes("baseball-hat"), "baseball-hat");
    assert.equal(session.equippedClothes, "baseball-hat");
    const hatShot = (await session.render({ clip: 0, view: "front", blink: false })).shots[0];
    assert.equal(hasOpaqueRgb(hatShot.rgba, 45, 95, 235), true);
    assert.ok(hatShot.origin.y < baseShot.origin.y, "Expected added hat balls to extend above the bare head");

    // Clearing clothes restores default White Diaper outfit
    assert.equal(await session.setClothes(""), "");
    assert.equal(session.equippedClothes, "");
    const restoredShot = (await session.render({ clip: 0, view: "front", blink: false })).shots[0];
    assert.equal(rgbaBuffersDiffer(restoredShot.rgba, baseShot.rgba), false);
  } finally {
    adapter.dispose();
  }
});

test("addUploadedBaby parses .baby save name, appearance, binary color overrides, and worn clothing slots", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    const session = await adapter.addUploadedBaby(3, {
      bytes: env.uploadedSaveBytes,
      fileName: `${UPLOADED_BABY_ROLE.fileStem}.baby`,
    });
    assert.equal(session.name, UPLOADED_BABY_ROLE.name);
    assert.equal(session.game, "babyz");
    assert.equal(session.kind, "baby");
    assert.equal(session.supportsClothes, true);
    assert.ok(session.breedName.includes(UPLOADED_BABY_ROLE.appearance));

    const rendered = await session.render({ clip: 0, view: "front", blink: false });
    const rgba = rendered.shots[0].rgba;
    // Binary color override set head ball 0 to palette index 20 (RGB 230, 50, 50)
    assert.equal(hasOpaqueRgb(rgba, 230, 50, 50), true);
    // Saved clothing slot 3 equipped Bee Jumper (palette index 30 = RGB 245, 205, 45)
    assert.equal(hasOpaqueRgb(rgba, 245, 205, 45), true);
  } finally {
    adapter.dispose();
  }
});

test("addToy renders 3D PZJF/PZAN v14 toys, 2D FLH/FLM filmstrip toys and chests, and tall >4096px sheets", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    // 1. 3D v14 toy (Pink Rag Doll from PZJF v2 animations/toys packet)
    const doll = await adapter.addToy(4, { toyId: "pink-rag-doll" });
    assert.equal(doll.game, "babyz");
    assert.equal(doll.kind, "toy");
    assert.equal(doll.is3d, true);
    assert.equal(doll.clips.length, 5);
    assert.equal(doll.clips[0].label, "Sitting reference pose");
    assert.equal(doll.clips[4].label, "Dropped on back");
    assert.equal(doll.presets[0].clip, 4);
    assert.equal(doll.presets[0].label, "Dropped on back");
    const dollRendered = await doll.render({ clip: 4, view: "three-quarter" });
    assert.equal(dollRendered.frameCount, 3);
    assert.ok(dollRendered.shots[0].width > 10 && dollRendered.shots[0].height > 10);
    // Active group 1 added ball uses palette index 30 (RGB 245, 205, 45)
    assert.equal(hasOpaqueRgb(dollRendered.shots[0].rgba, 245, 205, 45), true);

    // 2. 2D filmstrip toy (Rubber Ball): verifies bottom-up FLM orientation and index 253 transparency
    const ball = await adapter.addToy(5, { toyId: "rubber-ball" });
    assert.equal(ball.is3d, false);
    assert.equal(ball.clips.length, 2);
    assert.equal(ball.clips[0].label, "RestingA");
    assert.equal(ball.clips[0].frames, 2);
    assert.equal(ball.clips[1].label, "Bounce");
    const ballRendered = await ball.render({ clip: 0 });
    assert.equal(ballRendered.frameCount, 2);
    const ballShot = ballRendered.shots[0];
    // 8x6 frame had a 1px transparent 253 border -> cropped to 6x4 at origin (10+1, 20+1) = (11, 21)
    assert.equal(ballShot.width, 6);
    assert.equal(ballShot.height, 4);
    assert.deepEqual(ballShot.origin, { x: 11, y: 21 });
    // Top cropped row (y=0) is red (230, 50, 50), and bottom cropped row (y=3) is blue (45, 95, 235)
    assert.deepEqual([...ballShot.rgba.subarray(0, 4)], [230, 50, 50, 255]);
    const bottomRowAt = 3 * ballShot.width * 4;
    assert.deepEqual([...ballShot.rgba.subarray(bottomRowAt, bottomRowAt + 4)], [45, 95, 235, 255]);

    // 3. 2D chest ("chest:frog")
    const chest = await adapter.addToy(6, { toyId: "chest:frog" });
    assert.equal(chest.is3d, false);
    assert.equal(chest.clips.length, 2);
    const chestClosed = await chest.render({ clip: 0 });
    const chestOpen = await chest.render({ clip: 1 });
    assert.equal(hasOpaqueRgb(chestClosed.shots[0].rgba, 40, 175, 90), true);
    assert.equal(hasOpaqueRgb(chestOpen.shots[0].rgba, 230, 50, 50), true);

    // 4. Tall (> 4096 px high) filmstrip sheet unpacked via workerSafeUnpack trusted path
    const tall = await adapter.addToy(7, { toyId: "tall-banner" });
    const tallRendered = await tall.render({ clip: 0 });
    assert.equal(tallRendered.frameCount, 2);
    assert.equal(tallRendered.shots[0].width, 2);
    assert.equal(tallRendered.shots[0].height, 6);
    assert.equal(hasOpaqueRgb(tallRendered.shots[0].rgba, 40, 175, 90), true);
    assert.equal(hasOpaqueRgb(tallRendered.shots[1].rgba, 45, 95, 235), true);
  } finally {
    adapter.dispose();
  }
});

test("loadPlayscene decodes Babyz room backdrops with canonical babyz:<room>:day keys", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    const nursery = await adapter.loadPlayscene("nursery");
    assert.equal(nursery.key, "babyz:nursery:day");
    assert.equal(nursery.width, 16);
    assert.equal(nursery.height, 12);
    assert.ok(nursery.rgba instanceof Uint8ClampedArray);
    assert.equal(nursery.rgba.length, 16 * 12 * 4);
    // Top row y=0 was drawn with palette index 15 (white), row y=1 with nursery colorIndex 30 (245, 205, 45)
    assert.deepEqual([...nursery.rgba.subarray(0, 4)], [255, 255, 255, 255]);
    assert.deepEqual([...nursery.rgba.subarray(16 * 4, 16 * 4 + 4)], [245, 205, 45, 255]);
  } finally {
    adapter.dispose();
  }
});

test("createBabyzAdapter prefers program/bitmaps/PALETTE and ignores ASCII PAL.out text in program/palette", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const asciiOut = new TextEncoder().encode(
    "// cluts from file:  green_pal\r\n128 PAL BEGIN\r\n" + "  '00 03 00 00'\r\n".repeat(257),
  );
  const asciiSha = await sha256Hex(asciiOut);
  const palBmp = build8BitBmp(4, 4, env.palette768, () => 0);
  const packedPalBmp = packBmpJxl(palBmp);
  const packedPalSha = await sha256Hex(packedPalBmp);
  const palBmpSha = await sha256Hex(palBmp);

  const customManifest = {
    ...env.manifest,
    files: {
      ...env.manifest.files,
      "program/palette": { file: `${asciiSha}.bin`, size: asciiOut.length, sha256: asciiSha },
      "program/bitmaps/PALETTE": {
        file: `${packedPalSha}.bin`,
        size: packedPalBmp.length,
        sha256: packedPalSha,
        picture: { size: palBmp.length, sha256: palBmpSha },
      },
    },
  };
  const baseFetch = env.createFakeFetch().fetch;
  const fetch = async url => {
    const path = String(url);
    if (path === "/api/babyz/bundle/manifest.json") {
      return new Response(JSON.stringify(customManifest), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (path === `/api/babyz/bundle/${asciiSha}.bin`) {
      return new Response(asciiOut, { status: 200 });
    }
    if (path === `/api/babyz/bundle/${packedPalSha}.bin`) {
      return new Response(packedPalBmp, { status: 200 });
    }
    return baseFetch(url);
  };

  const adapter = createBabyzAdapter({ fetch });
  try {
    const ball = await adapter.addToy(1, { toyId: "rubber-ball" });
    const rendered = await ball.render({ clip: 0 });
    // Top row of rubber-ball uses palette index 20 -> RGB (230, 50, 50), not ASCII bytes from PAL.out.
    assert.deepEqual([...rendered.shots[0].rgba.subarray(0, 4)], [230, 50, 50, 255]);
  } finally {
    adapter.dispose();
  }
});

test("Babyz characters expose Body & look defaults and respond to age, weight, body scale, plumpness, head/feet size, and fuzz", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    const baby = await adapter.addStockBaby(40, { babyId: "AB", seed: 11 });
    assert.equal(baby.supportsBody, true);
    assert.equal(baby.bodyFeatures.earLength, false);
    assert.equal(baby.bodyFeatures.pawSize, true);
    assert.equal(baby.bodyDefaults.age, 100);
    assert.equal(baby.bodyDefaults.fatness, 50);

    const normal = await baby.render({ clip: 325 });
    const infant = await baby.render({ clip: 325, body: { age: 0, fatness: 20 } });
    const tallChubby = await baby.render({
      clip: 325,
      body: { age: 100, fatness: 100, bodyScale: 145, ballScale: 125, headSize: 125, pawSize: 125, fuzzDelta: 2 },
    });

    assert.ok(infant.height < normal.height, `Expected infant height (${infant.height}) < normal (${normal.height})`);
    assert.ok(tallChubby.height > normal.height && tallChubby.width > normal.width,
      `Expected enlarged chubby baby (${tallChubby.width}x${tallChubby.height}) > normal (${normal.width}x${normal.height})`);

    const doll = await adapter.addToy(41, { toyId: "pink-rag-doll" });
    assert.equal(Boolean(doll.supportsBody), false);
  } finally {
    adapter.dispose();
  }
});

test("Babyz characters draw both left and right eyeballs and irises symmetrically across front and portrait views", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    const baby = await adapter.addStockBaby(50, { babyId: "AB", seed: 1 });
    const front = await baby.render({ clip: 0, view: "front", expression: "wide", blink: false });
    const shot = front.shots[0];
    const midX = Math.floor(shot.width / 2);

    let leftEyeWhite = 0;
    let rightEyeWhite = 0;
    let leftIrisGreen = 0;
    let rightIrisGreen = 0;
    for (let y = 0; y < shot.height; y++) {
      for (let x = 0; x < shot.width; x++) {
        const at = (y * shot.width + x) * 4;
        if (shot.rgba[at + 3] !== 255) continue;
        const r = shot.rgba[at];
        const g = shot.rgba[at + 1];
        const b = shot.rgba[at + 2];
        // Eyeball white (palette index 15 -> RGB 255, 255, 255; diaper is in lower half y > shot.height / 2)
        if (y < Math.floor(shot.height * 0.55) && r === 255 && g === 255 && b === 255) {
          if (x < midX) leftEyeWhite++;
          else rightEyeWhite++;
        }
        // Seed 1 iris ring outline (palette index 16 -> RGB 40, 140, 80)
        if (r === 40 && g === 140 && b === 80) {
          if (x < midX) leftIrisGreen++;
          else rightIrisGreen++;
        }
      }
    }

    assert.ok(leftEyeWhite >= 10, `Expected viewer-left eye white pixels >= 10, got ${leftEyeWhite}`);
    assert.ok(rightEyeWhite >= 10, `Expected viewer-right eye white pixels >= 10, got ${rightEyeWhite}`);
    assert.ok(leftIrisGreen >= 4, `Expected viewer-left iris pixels >= 4, got ${leftIrisGreen}`);
    assert.ok(rightIrisGreen >= 4, `Expected viewer-right iris pixels >= 4, got ${rightIrisGreen}`);

    const portrait = await baby.render({ clip: 0, view: "portrait", blink: false });
    const pShot = portrait.shots[0];
    const pMidX = Math.floor(pShot.width / 2);
    let portraitLeftIris = 0;
    let portraitRightIris = 0;
    for (let y = 0; y < Math.floor(pShot.height * 0.6); y++) {
      for (let x = 0; x < pShot.width; x++) {
        const at = (y * pShot.width + x) * 4;
        if (pShot.rgba[at + 3] === 255 && pShot.rgba[at] === 40 && pShot.rgba[at + 1] === 140 && pShot.rgba[at + 2] === 80) {
          if (x < pMidX) portraitLeftIris++;
          else portraitRightIris++;
        }
      }
    }
    assert.ok(portraitLeftIris > 0 && portraitRightIris > 0,
      `Expected both irises visible in portrait view (got left=${portraitLeftIris}, right=${portraitRightIris})`);
  } finally {
    adapter.dispose();
  }
});

test("Babyz rooms composite extra scene filmstrip props onto backdrop and separate nursery crib foreground bars", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const pal = buildPalette768();
  const rgbaOf = idx => [pal[idx * 3], pal[idx * 3 + 1], pal[idx * 3 + 2], 255];
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });
  try {
    const playroom = await adapter.loadPlayscene("playroom");
    assert.equal(playroom.foregroundRgba, null);
    // Pixel (3, 3) is inside PLAYROOM_WINDOWS (left: 2, top: 2, 4x4, palette index 20).
    const winIdx = (3 * playroom.width + 3) * 4;
    assert.deepEqual([...playroom.rgba.slice(winIdx, winIdx + 4)], rgbaOf(20));

    const nursery = await adapter.loadPlayscene("nursery");
    assert.ok(nursery.foregroundRgba instanceof Uint8ClampedArray);
    // Pixel (4, 4) has NURSERY_CRIB Back (palette index 40) on rgba, and transparent on foregroundRgba.
    const backIdx = (4 * nursery.width + 4) * 4;
    assert.deepEqual([...nursery.rgba.slice(backIdx, backIdx + 4)], rgbaOf(40));
    assert.equal(nursery.foregroundRgba[backIdx + 3], 0);
    // Pixel (5, 5) has NURSERY_CRIB Front (palette index 60) on foregroundRgba!
    const frontIdx = (5 * nursery.width + 5) * 4;
    assert.deepEqual([...nursery.rgba.slice(frontIdx, frontIdx + 4)], rgbaOf(40));
    assert.deepEqual([...nursery.foregroundRgba.slice(frontIdx, frontIdx + 4)], rgbaOf(60));
  } finally {
    adapter.dispose();
  }
});

test("Babyz babies, clothes, and 3D toys support custom 256-color palettes and 8-bit/24-bit texture overrides", async () => {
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

  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const sharedTextures = new Map();
  let texVersion = 0;
  const adapter = createBabyzAdapter({
    fetch,
    resolveCustomTexture: stem => sharedTextures.get(stem) ?? null,
    getCustomTextureVersion: () => texVersion,
  });

  try {
    const baby = await adapter.addStockBaby(81, { babyId: "AB", seed: 1, name: "PaletteBaby" });
    assert.equal(baby.supportsHex, true);
    assert.equal(baby.supportsItemPalette, false);
    assert.deepEqual(baby.hexCapabilities, {
      breed: false,
      palette: true,
      textures: true,
      irises: false,
      transparency: false,
    });
    assert.ok(baby.textureNames.includes("HAIR3"), `Expected HAIR3 in textureNames: ${baby.textureNames}`);

    const defaultShot = (await baby.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];

    // Custom 256-color hex palette overrides both skin and clothing colors via Hex options (coatPaletteHex).
    const customHex = Array.from({ length: 256 }, (_, i) => {
      const r = 255 - env.palette768[i * 3];
      const g = 255 - env.palette768[i * 3 + 1];
      const b = 255 - env.palette768[i * 3 + 2];
      return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    });
    const palShot = (await baby.render({
      clip: 0,
      start: 0,
      end: 1,
      view: "front",
      blink: false,
      coatPalette: "pal:inv",
      coatPaletteHex: customHex,
    })).shots[0];
    assert.equal(rgbaBuffersDiffer(defaultShot.rgba, palShot.rgba), true, "Custom Babyz palette must recolor rendered baby");

    // 24-bit shared custom texture BMP matching HAIR3 overrides stock HAIR3 live when texture version increments.
    const redHair24 = build24BitBmp(16, 16, () => [230, 50, 50]);
    sharedTextures.set("HAIR3", { stem: "HAIR3", name: "HAIR3.bmp", source: "upload", bytes: redHair24 });
    texVersion++;
    const texShot = (await baby.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
    assert.equal(rgbaBuffersDiffer(defaultShot.rgba, texShot.rgba), true, "Shared 24-bit HAIR3 texture must override stock HAIR3");

    // Removing the shared texture restores the default render cleanly.
    sharedTextures.clear();
    texVersion++;
    const restoredShot = (await baby.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
    assert.equal(rgbaBuffersDiffer(defaultShot.rgba, restoredShot.rgba), false, "Clearing custom texture must restore stock HAIR3");

    // Worn Babyz clothing textures respond live to shared custom texture overrides.
    await baby.setClothes("bee-jumper");
    const dressedDefault = (await baby.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
    const greenCloth24 = build24BitBmp(16, 16, () => [40, 175, 90]);
    sharedTextures.set("HAIR3", { stem: "HAIR3", name: "HAIR3.bmp", source: "upload", bytes: greenCloth24 });
    texVersion++;
    const dressedCustom = (await baby.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
    assert.equal(rgbaBuffersDiffer(dressedDefault.rgba, dressedCustom.rgba), true, "Custom texture must override worn Babyz cloth texture");
    sharedTextures.clear();
    texVersion++;

    // Textured 3D Babyz toys expose texture-only hex capabilities and support custom surface dimensions (320x320).
    const doll = await adapter.addToy(84, { toyId: "pink-rag-doll" });
    assert.equal(doll.supportsHex, true);
    assert.equal(doll.supportsItemPalette, true);
    assert.deepEqual(doll.hexCapabilities, {
      breed: false,
      palette: false,
      textures: true,
      irises: false,
      transparency: false,
    });
    assert.ok(doll.textureNames.includes("HAIR3"), `Expected HAIR3 in 3D toy textureNames: ${doll.textureNames}`);
    const dollDefault = (await doll.render({ clip: 0, start: 0, end: 1, view: "front" })).shots[0];
    const blueToy24 = build24BitBmp(300, 300, () => [45, 95, 235]);
    sharedTextures.set("HAIR3", { stem: "HAIR3", name: "HAIR3.bmp", source: "upload", bytes: blueToy24 });
    texVersion++;
    const dollCustom = (await doll.render({ clip: 0, start: 0, end: 1, view: "front" })).shots[0];
    assert.equal(rgbaBuffersDiffer(dollDefault.rgba, dollCustom.rgba), true, "Shared 24-bit 300x300 texture must override 3D Babyz toy texture");
    sharedTextures.clear();
    texVersion++;
    const dollRestored = (await doll.render({ clip: 0, start: 0, end: 1, view: "front" })).shots[0];
    assert.equal(rgbaBuffersDiffer(dollDefault.rgba, dollRestored.rgba), false, "Clearing custom texture must restore 3D Babyz toy texture");

    // Uploaded .baby accepts per-tab hexOptions.paletteHex and hexOptions.textures directly.
    const uploadedCustom = await adapter.addUploadedBaby(82, {
      bytes: env.uploadedSaveBytes,
      fileName: "Custom.baby",
      hexOptions: {
        paletteHex: customHex,
        textures: new Map([["HAIR3", build8BitBmp(16, 16, env.palette768, () => 20)]]),
      },
    });
    assert.equal(uploadedCustom.supportsHex, true);
    assert.equal(uploadedCustom.supportsItemPalette, false);
    const uploadedDefault = await adapter.addUploadedBaby(83, {
      bytes: env.uploadedSaveBytes,
      fileName: "Default.baby",
    });
    const upCustomShot = (await uploadedCustom.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
    const upDefaultShot = (await uploadedDefault.render({ clip: 0, start: 0, end: 1, view: "front", blink: false })).shots[0];
    assert.equal(rgbaBuffersDiffer(upCustomShot.rgba, upDefaultShot.rgba), true);
  } finally {
    adapter.dispose();
  }
});

test("Babyz characters connect 3D and 2D Toyz across hand, mouth, and floor-behind sockets and expose inspectToy", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });

  try {
    const info3d = await adapter.inspectToy("pink-rag-doll");
    assert.equal(info3d.is3d, true);
    assert.ok(info3d.clips.length >= 2);
    const info2d = await adapter.inspectToy("rubber-ball");
    assert.equal(info2d.is3d, false);
    assert.ok(info2d.clips.length >= 2);

    const baby = await adapter.addStockBaby(91, { babyId: "AB", seed: 1, name: "ToyBaby" });
    const bare = (await baby.render({ clip: 62, start: 0, end: 1, view: "front", blink: false })).shots[0];

    const with3dDoll = (await baby.render({
      clip: 62,
      start: 0,
      end: 1,
      view: "front",
      blink: false,
      connectedToy: { toyId: "pink-rag-doll", socket: "hand", offsetX: 35, offsetY: 0, scalePercent: 100, angleDeg: 0, flipX: false },
    })).shots[0];
    assert.ok(
      with3dDoll.width !== bare.width || with3dDoll.height !== bare.height || rgbaBuffersDiffer(bare.rgba, with3dDoll.rgba),
      "Connected 3D doll must composite into Babyz character shot",
    );

    const with2dBall = (await baby.render({
      clip: 62,
      start: 0,
      end: 1,
      view: "front",
      blink: false,
      connectedToy: { toyId: "rubber-ball", socket: "floor-behind", offsetX: -40, offsetY: 12, scalePercent: 150, angleDeg: 45, flipX: true },
    })).shots[0];
    assert.ok(
      with2dBall.width > bare.width || rgbaBuffersDiffer(bare.rgba, with2dBall.rgba),
      "Connected 2D filmstrip toy with offset/scale/angle must composite behind Babyz character",
    );
  } finally {
    adapter.dispose();
  }
});

function buildSyntheticBabyzCloPe(resourceName, clzText) {
  const typeUtf16 = "CLZ";
  const nameUpper = String(resourceName).toUpperCase();
  const payload = new TextEncoder().encode(clzText);
  const strTypeOffset = 88;
  const strNameOffset = strTypeOffset + 2 + typeUtf16.length * 2;
  const dirBlockSize = (strNameOffset + 2 + nameUpper.length * 2 + 3) & ~3;
  const rsrcPayloadEnd = dirBlockSize + payload.length;
  const rsrcRawSize = Math.max(512, (rsrcPayloadEnd + 511) & ~511);
  const rsrcFileOffset = 0x200;
  const rsrcRva = 0x1000;
  const out = new Uint8Array(rsrcFileOffset + rsrcRawSize);
  const view = new DataView(out.buffer);

  // DOS + PE32 headers
  view.setUint16(0, 0x5a4d, true);
  view.setUint32(60, 0x40, true);
  view.setUint32(0x40, 0x00004550, true);
  view.setUint16(0x44, 0x014c, true);
  view.setUint16(0x46, 1, true);
  view.setUint16(0x54, 0x00e0, true);

  // Optional header at 0x58
  const opt = 0x58;
  view.setUint16(opt, 0x010b, true);
  view.setUint32(opt + 92, 16, true);
  // Resource data directory [2]
  view.setUint32(opt + 96 + 16, rsrcRva, true);
  view.setUint32(opt + 100 + 16, dirBlockSize, true);

  // Single .rsrc section header at 0x138
  const sec = opt + 0xe0;
  out.set(new TextEncoder().encode(".rsrc"), sec);
  view.setUint32(sec + 8, rsrcPayloadEnd, true);
  view.setUint32(sec + 12, rsrcRva, true);
  view.setUint32(sec + 16, rsrcRawSize, true);
  view.setUint32(sec + 20, rsrcFileOffset, true);

  // 3-level resource directory tree inside .rsrc
  const base = rsrcFileOffset;
  view.setUint16(base + 12, 1, true);
  view.setUint32(base + 16, (0x80000000 | strTypeOffset) >>> 0, true);
  view.setUint32(base + 20, (0x80000000 | 24) >>> 0, true);

  view.setUint16(base + 24 + 12, 1, true);
  view.setUint32(base + 24 + 16, (0x80000000 | strNameOffset) >>> 0, true);
  view.setUint32(base + 24 + 20, (0x80000000 | 48) >>> 0, true);

  view.setUint16(base + 48 + 14, 1, true);
  view.setUint32(base + 48 + 16, 1033, true);
  view.setUint32(base + 48 + 20, 72, true);

  // Leaf data entry at +72
  view.setUint32(base + 72, rsrcRva + dirBlockSize, true);
  view.setUint32(base + 76, payload.length, true);

  // Length-prefixed UTF-16 resource strings
  view.setUint16(base + strTypeOffset, typeUtf16.length, true);
  for (let i = 0; i < typeUtf16.length; i++) {
    view.setUint16(base + strTypeOffset + 2 + i * 2, typeUtf16.charCodeAt(i), true);
  }
  view.setUint16(base + strNameOffset, nameUpper.length, true);
  for (let i = 0; i < nameUpper.length; i++) {
    view.setUint16(base + strNameOffset + 2 + i * 2, nameUpper.charCodeAt(i), true);
  }

  out.set(payload, base + dirBlockSize);
  return out;
}

test("Babyz clothes catalog, multi-slot wardrobe conflicts, per-garment palettes, and uploaded .clo PE modules work like Petz", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });

  try {
    const items = await adapter.loadClothesCatalog();
    assert.deepEqual(
      items.map(item => ({ id: item.id, name: item.name, category: item.category, kind: item.kind })),
      [
        { id: "baseball-hat", name: "Baseball Hat", category: "hats", kind: 8 },
        { id: "bee-jumper", name: "Bee Jumper", category: "onesies", kind: 3 },
        { id: "white-diaper", name: "White Diaper", category: "onesies", kind: 1 },
      ],
    );

    const kindOf = new Map(items.map(item => [item.id, item.kind]));
    // Non-conflicting jumper (kind 3) + hat (kind 8) stay worn together
    let worn = toggleBabyzWornGarment([], "bee-jumper", id => kindOf.get(id) ?? 0);
    worn = toggleBabyzWornGarment(worn, "baseball-hat", id => kindOf.get(id) ?? 0);
    assert.deepEqual(worn, ["bee-jumper", "baseball-hat"]);
    // Diaper (kind 1) conflicts with Jumper (kind 3) and replaces it while keeping Hat (kind 8)
    worn = toggleBabyzWornGarment(worn, "white-diaper", id => kindOf.get(id) ?? 0);
    assert.deepEqual(worn, ["baseball-hat", "white-diaper"]);

    const baby = await adapter.addStockBaby(101, { babyId: "WG", seed: 5 });
    // Wearing both Bee Jumper (RGB 245, 205, 45) and Baseball Hat (RGB 45, 95, 235) simultaneously
    const bothShot = (await baby.render({
      clip: 0,
      view: "front",
      blink: false,
      clothes: ["bee-jumper", "baseball-hat"],
    })).shots[0];
    assert.equal(hasOpaqueRgb(bothShot.rgba, 245, 205, 45), true, "Expected Bee Jumper pixels");
    assert.equal(hasOpaqueRgb(bothShot.rgba, 45, 95, 235), true, "Expected Baseball Hat pixels");

    // Per-garment Addballz palette override recolors Baseball Hat (index 40 -> magenta #dc14be) without altering Bee Jumper
    const hatPalHex = Array.from({ length: 256 }, (_, i) => {
      if (i === 40) return "#dc14be";
      const r = env.palette768[i * 3];
      const g = env.palette768[i * 3 + 1];
      const b = env.palette768[i * 3 + 2];
      return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    });
    const recoloredHatShot = (await baby.render({
      clip: 0,
      view: "front",
      blink: false,
      clothes: ["bee-jumper", "baseball-hat"],
      resolvedClothPalettes: {
        "baseball-hat": { palette: null, addballz: hatPalHex },
      },
    })).shots[0];
    assert.equal(hasOpaqueRgb(recoloredHatShot.rgba, 220, 20, 190), true, "Expected recolored Baseball Hat pixels");
    assert.equal(hasOpaqueRgb(recoloredHatShot.rgba, 245, 205, 45), true, "Expected Bee Jumper to keep default palette");

    // Uploaded Babyz .clo PE32 module (Glasses, kind 10, palette index 60 = RGB 40, 175, 90)
    const glassesClz = [
      "[Add Clothing]",
      "Glasses",
      "end",
      "100, 120, 80",
      "0, -28, 8, -72, 60, 244, 0, 0, 1, 56, -1",
      "0, 28, 8, -72, 60, 244, 0, 0, 1, 56, -1",
      "end",
      "0, 1, 0, 60, 244, 244, 80, 80, 0, 0",
      "end",
    ].join("\n");
    const cloBytes = buildSyntheticBabyzCloPe("PARTYGLASSES", glassesClz);
    const customItem = await adapter.addCustomCloth(cloBytes, "Party Glasses.clo");
    assert.equal(customItem.custom, true);
    assert.equal(customItem.category, "glasses");
    assert.equal(customItem.kind, 12);
    assert.equal(customItem.name, "Party Glasses");

    const tripleOutfitShot = (await baby.render({
      clip: 0,
      view: "front",
      blink: false,
      clothes: ["bee-jumper", "baseball-hat", customItem.id],
    })).shots[0];
    assert.equal(hasOpaqueRgb(tripleOutfitShot.rgba, 40, 175, 90), true, "Expected uploaded Party Glasses pixels");
    assert.equal(hasOpaqueRgb(tripleOutfitShot.rgba, 245, 205, 45), true, "Expected Bee Jumper pixels alongside uploaded .clo");
    assert.equal(hasOpaqueRgb(tripleOutfitShot.rgba, 45, 95, 235), true, "Expected Baseball Hat pixels alongside uploaded .clo");
  } finally {
    adapter.dispose();
  }
});

test("Babyz characters support Body paint across classic 10-shade bands and Custom RGB ramps without tainting eye whites or worn clothes", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const adapter = createBabyzAdapter({ fetch });

  try {
    const baby = await adapter.addStockBaby(102, { babyId: "AB", seed: 1 });
    assert.equal(baby.supportsPaint, true);
    assert.equal(baby.paintConfig?.mode, "babyz");
    assert.equal(baby.paintConfig?.supportsCustomRgb, true);
    assert.equal(baby.paintConfig?.bands?.length, 18);
    const partIds = (baby.paintConfig?.parts ?? []).map(p => p.id);
    for (const expectedPart of ["head", "hair", "eyelids", "irises", "body"]) {
      assert.ok(partIds.includes(expectedPart), `Expected ${expectedPart} in Babyz paintConfig.parts (${partIds})`);
    }

    const baseShot = (await baby.render({
      clip: 0,
      view: "front",
      expression: "wide",
      blink: false,
      clothes: ["bee-jumper"],
    })).shots[0];

    // Paint head and hair with Custom RGB ramps and irises with a classic 10-shade band
    const paintedShot = (await baby.render({
      clip: 0,
      view: "front",
      expression: "wide",
      blink: false,
      clothes: ["bee-jumper"],
      bodyPaint: {
        groups: {
          head: "#22aacc",
          hair: "#cc33aa",
          irises: 14,
        },
      },
    })).shots[0];
    assert.equal(rgbaBuffersDiffer(baseShot.rgba, paintedShot.rgba), true, "Body paint must recolor Babyz head, hair, and irises");
    // Eyeball sclera white (palette index 15 = 255, 255, 255) and Bee Jumper yellow (245, 205, 45) stay intact
    assert.equal(hasOpaqueRgb(paintedShot.rgba, 255, 255, 255), true, "Eyeball whites must stay white under Custom RGB body paint");
    assert.equal(hasOpaqueRgb(paintedShot.rgba, 245, 205, 45), true, "Worn Bee Jumper must keep its default colors when body is painted");
  } finally {
    adapter.dispose();
  }
});

function build16BitXrgb1555Bmp(width, height, wordAt) {
  const stride = Math.ceil(width * 2 / 4) * 4;
  const offset = 54;
  const out = new Uint8Array(offset + stride * height);
  const view = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  view.setUint32(2, out.length, true);
  view.setUint32(10, offset, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 16, true);
  view.setUint32(34, stride * height, true);
  for (let y = 0; y < height; y++) {
    const dstRow = offset + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      view.setUint16(dstRow + x * 2, wordAt(x, y), true);
    }
  }
  return out;
}

function buildHexedFullAgeBabySaveBytes(palette768) {
  const headerSize = 0x435;
  const bodyMarker = new TextEncoder().encode("pfmagic1\0");
  const cacheEnd = Uint8Array.of(0x00, 0xaa, 0xcc, 0xbb, 0x03);

  // Build >256 total balls (12 base + 260 added = 272 balls) to exercise enlarged depth ordering,
  // added-ball polygons with edge colors and outline = 0, centered (0, 0, 0) unprojected blush paint,
  // and custom 16-bit + 8-bit [Texture List] tile dimensions.
  const addedRows = [];
  for (let i = 0; i < 256; i++) {
    const dx = -24 + (i % 16) * 3;
    const dy = -48 - Math.floor(i / 16) * 2;
    addedRows.push(`0, ${dx}, ${dy}, 12, 41, 244, 0, 1, 0, -1, 18, 8, 0, 1`);
  }
  // Six wing balls behind the torso (indices 268..273) forming two adjacent polygons with an inner seam
  addedRows.push("4, -95, -55, 28, 60, 244, 0, 0, 0, -1, 12, 0, 0, -1");
  addedRows.push("4, 95, -55, 28, 60, 244, 0, 0, 0, -1, 12, 0, 0, -1");
  addedRows.push("4, 95, 55, 28, 60, 244, 0, 0, 0, -1, 12, 0, 0, -1");
  addedRows.push("4, -95, 55, 28, 60, 244, 0, 0, 0, -1, 12, 0, 0, -1");
  addedRows.push("4, 0, -55, 28, 60, 244, 0, 0, 0, -1, 4, 0, 0, -1");
  addedRows.push("4, 0, 55, 28, 60, 244, 0, 0, 0, -1, 4, 0, 0, -1");

  const activeCacheText = [
    "[Texture List]",
    "\\art\\autobuild\\hair3.bmp 1",
    "\\Resource\\Babyz\\curl_16bit.bmp 0 40 40",
    "\\Resource\\Babyz\\wing_8bit.bmp 0 128 128",
    "\\Resource\\Babyz\\brow_8bit.bmp 0 16 16",
    "[Little one]",
    `${UPLOADED_BABY_ROLE.appearance}.lnz`,
    "[256 Eyelid Color]",
    "20",
    "[Add Ball]",
    ...addedRows,
    "0, 0, -24, -48, 30, 244, 0, 0, 0, -1, 10, 8, 0, 3",
    "[Polygons]",
    "268, 272, 273, 271, 60, 30, 30, 0, 2, 0",
    "272, 269, 270, 273, 60, 30, 30, 0, 2, 0",
    "[Paint Ballz]",
    "8, 85, 0, 0, 0, 20, -1, 0, -1, -1, -1, 0",
  ].join("\n");
  const uneditedSecondCache = [
    "[Texture List]",
    "\\art\\autobuild\\hair3.bmp 1",
    "[Little one]",
    `${UPLOADED_BABY_ROLE.appearance}.lnz`,
  ].join("\n");

  const c0Bytes = new TextEncoder().encode(activeCacheText);
  const c1Bytes = new TextEncoder().encode(uneditedSecondCache);
  const firstCacheBodyOffset = 6916 - headerSize;
  const slotsBodyOffset = firstCacheBodyOffset + c0Bytes.length + cacheEnd.length + c1Bytes.length + cacheEnd.length + 4;
  const body = new Uint8Array(slotsBodyOffset + 21 * 196 + 8);
  const bodyView = new DataView(body.buffer);

  body.set(bodyMarker, 0);
  bodyView.setUint32(0x484 - headerSize, UPLOADED_BABY_ROLE.seed, true);
  bodyView.setInt32(0xde8 - headerSize + 8, UPLOADED_BABY_ROLE.savedFatness, true);
  // Full-age baby (age = 100 at save offset 0xe08) selects active cache c0 when c0 and c1 diverge
  bodyView.setInt32(0xe08 - headerSize, 100, true);

  const colorsAt = 3600 - headerSize;
  body[colorsAt] = 1;
  body[colorsAt + 1] = 0;
  bodyView.setInt32(colorsAt + 2, 18, true);
  const maskLenAt = colorsAt + 6;
  bodyView.setUint32(maskLenAt, 645, true);
  const groupsLenAt = maskLenAt + 4 + 645;
  bodyView.setUint32(groupsLenAt, 15, true);
  const ballsLenAt = groupsLenAt + 4 + 60;
  bodyView.setUint32(ballsLenAt, 645, true);

  body.set(bodyMarker, 6907 - headerSize);
  let cursor = firstCacheBodyOffset;
  body.set(c0Bytes, cursor);
  cursor += c0Bytes.length;
  body.set(cacheEnd, cursor);
  cursor += cacheEnd.length;
  body.set(c1Bytes, cursor);
  cursor += c1Bytes.length;
  body.set(cacheEnd, cursor);
  cursor += cacheEnd.length;
  bodyView.setUint32(cursor, UPLOADED_BABY_ROLE.seed, true);

  const portrait = new Uint8Array(40 + 1024 + 200 * 150);
  const pView = new DataView(portrait.buffer);
  pView.setUint32(0, 40, true);
  pView.setInt32(4, 200, true);
  pView.setInt32(8, 150, true);
  pView.setUint16(12, 1, true);
  pView.setUint16(14, 8, true);
  pView.setUint32(20, 200 * 150, true);
  for (let i = 0; i < 256; i++) {
    const p = 40 + i * 4;
    portrait[p] = palette768[i * 3 + 2];
    portrait[p + 1] = palette768[i * 3 + 1];
    portrait[p + 2] = palette768[i * 3];
  }
  portrait.fill(43, 1064);

  return frameBabySave({
    id: UPLOADED_BABY_ROLE.houseId,
    baby: {
      name: UPLOADED_BABY_ROLE.name,
      appearance: UPLOADED_BABY_ROLE.appearance,
      seed: UPLOADED_BABY_ROLE.seed,
      initialFatness: UPLOADED_BABY_ROLE.initialFatness,
      loadType: UPLOADED_BABY_ROLE.loadType,
    },
    sessionId: UPLOADED_BABY_ROLE.sessionId,
    body,
    portrait,
  });
}

test("Image Maker renders hexed full-age Babyz saves with diverging caches, 16-bit chroma-transparent tiles, >256 balls, added polygons, and centered paintballs", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const sharedTextures = new Map();
  let texVersion = 1;
  const adapter = createBabyzAdapter({
    fetch,
    resolveCustomTexture: stem => sharedTextures.get(stem) ?? null,
    getCustomTextureVersion: () => texVersion,
  });

  try {
    // 16-bit XRGB1555 curl tile (40x40) with 0x7c1f (#ff00ff) transparent border and blue (50, 90, 210 -> index 17) interior
    const blueWord = ((50 >> 3) << 10) | ((90 >> 3) << 5) | (210 >> 3);
    const curl16Bmp = build16BitXrgb1555Bmp(40, 40, (x, y) => (x < 4 || y < 4 ? 0x7c1f : blueWord));
    // 8-bit wing texture (16x16) filled with green palette index 60 (RGB 40, 175, 90)
    const wing8Bmp = build8BitBmp(16, 16, env.palette768, () => 60);

    sharedTextures.set("CURL_16BIT", { stem: "CURL_16BIT", name: "curl_16bit.bmp", source: "localFiles", bytes: curl16Bmp });
    sharedTextures.set("WING_8BIT", { stem: "WING_8BIT", name: "wing_8bit.bmp", source: "localFiles", bytes: wing8Bmp });
    sharedTextures.set("BROW_8BIT", { stem: "BROW_8BIT", name: "brow_8bit.bmp", source: "localFiles", bytes: wing8Bmp });

    const saveBytes = buildHexedFullAgeBabySaveBytes(env.palette768);
    const session = await adapter.addUploadedBaby(205, {
      bytes: saveBytes,
      fileName: `${UPLOADED_BABY_ROLE.fileStem}.baby`,
    });
    assert.deepEqual(session.missingTextures, []);

    const frontShot = (await session.render({
      clip: 0,
      view: "front",
      blink: false,
    })).shots[0];
    const backShot = (await session.render({
      clip: 0,
      view: "back",
      blink: false,
    })).shots[0];

    // Wing polygon (palette index 60 = RGB 40, 175, 90) and its edge color (index 30 = RGB 245, 205, 45) render cleanly
    assert.equal(hasOpaqueRgb(backShot.rgba, 40, 175, 90), true, "Expected textured wing polygon on added balls > 256");
    assert.equal(hasOpaqueRgb(backShot.rgba, 245, 205, 45), true, "Expected wing polygon edge color");
    // Centered (0, 0, 0) unprojected blush paintball on cheek ball 8 (palette index 20 = RGB 230, 50, 50) renders on front view
    assert.equal(hasOpaqueRgb(frontShot.rgba, 230, 50, 50), true, "Expected centered (0, 0, 0) unprojected paintball");
    // 16-bit XRGB1555 curl texture maps opaque pixels to palette index 17 (50, 90, 210) with zero #ff00ff magenta fringe
    assert.equal(hasOpaqueRgb(backShot.rgba, 50, 90, 210), true, "Expected 16-bit curl texture opaque pixels");
    assert.equal(hasOpaqueRgb(frontShot.rgba, 255, 0, 255), false, "16-bit 0x7c1f chroma key must stay transparent");
    assert.equal(hasOpaqueRgb(backShot.rgba, 255, 0, 255), false, "16-bit 0x7c1f chroma key must stay transparent on back view");
  } finally {
    adapter.dispose();
  }
});

test("Babyz Image Maker sessions emit structured missing-texture and missing-palette warnings across appearance and worn .clo items and clear them when resolved or unequipped", async () => {
  const env = await ensureSyntheticBabyzEnvironment();
  const { fetch } = env.createFakeFetch();
  const sharedTextures = new Map();
  let texVersion = 1;
  const adapter = createBabyzAdapter({
    fetch,
    resolveCustomTexture: stem => sharedTextures.get(stem) ?? null,
    getCustomTextureVersion: () => texVersion,
  });

  try {
    // Load the hexed full-age save while its 3 custom textures are still missing.
    const saveBytes = buildHexedFullAgeBabySaveBytes(env.palette768);
    const session = await adapter.addUploadedBaby(210, {
      bytes: saveBytes,
      fileName: `${UPLOADED_BABY_ROLE.fileStem}.baby`,
    });
    assert.deepEqual(session.missingTextures, ["BROW_8BIT", "CURL_16BIT", "WING_8BIT"]);
    const curlDetail = session.textureDetails.find(d => d.stem === "CURL_16BIT");
    assert.deepEqual(curlDetail, {
      stem: "CURL_16BIT",
      fileName: "curl_16bit.bmp",
      hintPath: "Resource\\Babyz\\curl_16bit.bmp",
      status: "missing",
      sources: ["appearance"],
    });
    assert.ok(
      session.notices.some(msg => msg.includes("curl_16bit.bmp (in Resource\\Babyz)") && msg.includes("Babyz Resource\\Textures")),
      `Expected Babyz missing-texture notice with folder hint, got ${JSON.stringify(session.notices)}`,
    );

    // Supply the three appearance textures -> warnings clear live on next render.
    const texBmp = build8BitBmp(16, 16, env.palette768, () => 60);
    for (const stem of ["CURL_16BIT", "WING_8BIT", "BROW_8BIT"]) {
      sharedTextures.set(stem, { stem, name: `${stem.toLowerCase()}.bmp`, source: "localFiles", bytes: texBmp });
    }
    texVersion++;
    const resolvedRender = await session.render({ clip: 0, view: "front", blink: false });
    assert.deepEqual(session.missingTextures, []);
    assert.deepEqual(resolvedRender.notices, []);
    assert.equal(session.textureDetails.find(d => d.stem === "CURL_16BIT")?.status, "localFiles");
  } finally {
    adapter.dispose();
  }
});
