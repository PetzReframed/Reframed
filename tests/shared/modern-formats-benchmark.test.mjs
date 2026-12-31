// End-to-end verification and speed benchmarks for the modernized human- and
// machine-editable Reframed game file formats across Petz, Oddballz and Babyz.
// Runs entirely on generated in-memory fixtures without retail game files.

import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";

import {
  isZipBytes,
  readReframedZip,
  writeReframedZip,
} from "../../web/shared/reframed-package-zip.js";
import {
  REFRAMED_PALETTE_FORMAT,
  isReframedPaletteJsonBytes,
  readActPalette,
  readPaletteFile,
  writeActPalette,
  writePaletteBmp,
  writeReframedPaletteJson,
} from "../../web/shared/browser-palette-file.js";
import {
  BALLZ_HEADER_LAYOUTS,
  isOwnedBallzPositions,
  readBallzAnimationFrames,
  readBallzDirectory,
} from "../../web/shared/ballz-animations.js";
import {
  packBrowserAnimation,
  unpackBrowserAnimation,
  unpackBrowserAnimationFrames,
} from "../../web/shared/browser-animation-package.js";

import { NATIVE_ITEM_CODE_EVIDENCE } from "../../web/petz/native-item-code-evidence.js";
import { inspectItemFile, itemResources } from "../../web/petz/browser-item-file.js";
import { encodeSprite } from "../../web/petz/browser-item-sprites.js";
import { customBreedSha256, readItemModule } from "../../web/petz/custom-breed-file.js";
import {
  REFRAMED_ITEM_FORMAT,
  compileReframedItemToPe,
  inspectReframedItem,
  prepareReframedItemResources,
  serializeReframedItem,
  spriteToFilmstrip,
} from "../../web/petz/reframed-item-format.js";
import {
  REFRAMED_BREED_FORMAT,
  inspectReframedBreed,
} from "../../web/petz/reframed-breed-format.js";
import {
  REFRAMED_VOICE_FORMAT,
  compileReframedVoiceToPzsound,
  compileVoiceClipsToRetailEntries,
  compileVoiceClipsToRetailZip,
  readReframedVoiceFolder,
  serializeReframedVoice,
} from "../../web/petz/reframed-voice-format.js";
import {
  EDITOR_PLAYSCENE_MOUNT_HEAD,
  REFRAMED_PLAYSCENE_FORMAT,
  compileReframedPlaysceneToEnv,
  decompilePlaysceneToReframed,
  isReframedPlaysceneZipBytes,
  parseBinaryPlayscene,
} from "../../web/petz/reframed-playscene-format.js";
import { readEditorPlayscene } from "../../web/petz/browser-playscene-file.js";
import {
  REFRAMED_PET_SAVE_FORMAT,
  compileReframedPetToBinary,
  decompilePetSaveToReframedBytes,
  decompilePetSaveToReframedObject,
  isReframedPetSaveBytes,
} from "../../web/petz/reframed-pet-save.js";
import {
  ExportTargetError,
  exportBrowserFilesForPetz5,
  exportPetAsReframedJson,
  exportTargetFile,
  exportTargetNeededModule,
  readSavedPetSections,
  savedPetForPetz4,
} from "../../web/petz/browser-export-target.js";
import { browserLocalFileRefusal } from "../../web/petz/browser-local-files-panel.js";
import {
  identifyLocalFile,
  loadLocalBreedTools,
  localFileName,
  localFileNeedsBreedTools,
  preparePetFolders,
} from "../../web/petz/browser-local-files-types.js";
import { identifyLocalPetFile } from "../../web/petz/browser-local-pet-files.js";
import { createBrowserRuntimeFilesystem } from "../../web/petz/browser-runtime-filesystem.js";
import { createBrowserNativePlayscenePersistence } from "../../web/petz/browser-native-playscene-storage.js";
import { createNativePlaysceneFiles } from "../../web/petz/native-playscene-files.js";
import { loadNativeStockModuleBytes } from "../../web/petz/native-application-loader.js";
import { inspectCustomBreedFile } from "../../web/petz/custom-breed-file.js";
import { decompilePeBreedToReframed } from "../../web/petz/reframed-breed-format.js";
import { createBrowserI18n } from "../../web/shared/browser-i18n.js";
import { identifyOddballzLocalFile, oddballzPaletteFileName } from "../../web/oddballz/local-files-types.js";
import { babyzTextureStore } from "../../web/babyz/textures.mjs";
import { sharedIndexedDB } from "../shared/shared-tab-idb-model.mjs";
import { gameFiles, gameFilesAvailable } from "../petz/game-files.mjs";
import { makeHexedBreed } from "../petz/custom-breed-fixture.mjs";
import { playerAppearance } from "../../web/petz/player/render.js";
import { ADOPTION_NAMES, TEST_PETS } from "../petz/test-pets.js";
import { fullEditorPlayscene } from "../petz/playscene-fixture.mjs";

import {
  REFRAMED_BABY_SAVE_FORMAT,
  compileReframedBabyToBinary,
  decompileBabySaveToReframedBytes,
  decompileBabySaveToReframedObject,
  isReframedBabySaveBytes,
} from "../../web/babyz/reframed-baby-save.mjs";
import { readBabySaveParts } from "../../web/babyz/save-copy.mjs";
import { babyRecord, babyzBabyKey, encodeBabySave, keepBaby, readKeptBaby } from "../../web/babyz/storage.mjs";
import { readBabyzFrameTable } from "../../web/babyz/bundle.mjs";
import { fullBaby, memoryStorage } from "../babyz/kept-baby-fixture.mjs";

import {
  REFRAMED_ODDBALLZ_EGG_FORMAT,
  isReframedOddballzEggBytes,
  readAnyOddballzEggProfile,
  readOddballzEggProfile,
  writeOddballzEggProfile,
  writeReframedOddballzEggProfile,
} from "../../web/oddballz/egg-profile-import.js";
import { encodeOddballzFrameTable, readOddballzFrameTable } from "../../web/oddballz/art.js";
import {
  ODDBALLZ_SCRIPT_TEXT,
  decodeOddballzScript,
  encodeOddballzScripts,
  oddballzScriptAt,
  readOddballzScripts,
} from "../../web/oddballz/script.js";

const enc = text => Uint8Array.from(text, c => c.charCodeAt(0));
const dec = bytes => new TextDecoder().decode(bytes);
const i32 = value => {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setInt32(0, value, true);
  return out;
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};
const sum16 = bytes => {
  let total = 0;
  for (let i = 0; i < bytes.length; i++) total += bytes[i];
  return total & 0xffff;
};

function medianMs(samples) {
  const sorted = samples.slice().sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length & 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function measurePaired(rounds, iterations, fnLegacy, fnModern) {
  for (let warm = 0; warm < 3; warm++) {
    fnLegacy();
    fnModern();
  }
  const legacyTimes = [];
  const modernTimes = [];
  for (let r = 0; r < rounds; r++) {
    if (r % 2 === 0) {
      const t0 = performance.now();
      for (let i = 0; i < iterations; i++) fnLegacy();
      legacyTimes.push((performance.now() - t0) / iterations);
      const t1 = performance.now();
      for (let i = 0; i < iterations; i++) fnModern();
      modernTimes.push((performance.now() - t1) / iterations);
    } else {
      const t1 = performance.now();
      for (let i = 0; i < iterations; i++) fnModern();
      modernTimes.push((performance.now() - t1) / iterations);
      const t0 = performance.now();
      for (let i = 0; i < iterations; i++) fnLegacy();
      legacyTimes.push((performance.now() - t0) / iterations);
    }
  }
  const legacyMedian = medianMs(legacyTimes);
  const modernMedian = medianMs(modernTimes);
  return {
    legacyMs: legacyMedian,
    modernMs: modernMedian,
    speedup: modernMedian > 0 ? legacyMedian / modernMedian : Infinity,
  };
}

function buildRolePet({
  version = 0x0acb0003,
  role = ADOPTION_NAMES.adopted,
  sireRole = TEST_PETS.maleCat.name,
  breed = "Calico",
  folder = "Catz",
  ending = "cat",
  species = 0,
} = {}) {
  const STATE = enc("p.f.magicpetzIII\0");
  const FAMILY = enc("PfMaGiCpEtZIII\0");
  const PICTURE = enc("PFMAGICPETZIII\0");
  const LNZ_END = Uint8Array.of(0xaa, 0xcc, 0xbb, 3);
  const zeros = count => new Uint8Array(count);
  const fill = (count, byte) => new Uint8Array(count).fill(byte);
  const textField = value => concat(i32(value.length), enc(value));
  const ancestry = (petRole, breedName) => concat(
    fill(16, 7),
    textField(petRole),
    textField(breedName),
    textField("Household"),
    fill(12, 3),
    zeros(1),
    Uint8Array.of(0, 0),
  );
  const genome = () => {
    const half = concat(...[41, 22, 25].map(count => concat(i32(count), fill(15 * count, 5))));
    return concat(half, half);
  };
  const portrait = () => {
    const dib = new Uint8Array(40 + 25920 + 5024);
    const view = new DataView(dib.buffer);
    view.setUint32(0, 40, true);
    view.setInt32(4, 108, true);
    view.setInt32(8, 80, true);
    view.setUint16(12, 1, true);
    view.setUint16(14, 24, true);
    view.setUint32(20, 25920, true);
    dib.fill(0x44, 40, 40 + 25920);
    return dib;
  };
  const old = version === 0x0acb0002;
  const header = new Uint8Array(0x330);
  const view = new DataView(header.buffer);
  view.setInt16(0, 3000, true);
  header.set(enc(role), 2);
  header.set(enc(breed), 0x102);
  header.set(enc(`\\Resource\\${folder}\\${breed}.${ending}`), 0x202);
  view.setInt32(0x310, species, true);
  view.setUint32(0x314, 1, true);
  view.setUint32(0x318, version, true);
  header.fill(9, 0x320, 0x330);

  const slots = zeros(old ? 0xd04 : 0xdc8);
  const garment = zeros(196);
  new DataView(garment.buffer).setInt32(0, 2, true);
  garment.set(enc("\\Resource\\Clothes\\Jester Hat.clo"), 4);
  garment.set(enc("\\Art\\Sprites\\Toyz\\JesterHat\\JesterHat.clz"), 0x44);
  slots.set(garment, 2 * 196);

  const adultLnz = "[Ballz Info]\r\n35, 25, 1, 1, 1, 0, 0, -1\r\n[256 Eyelid Color]\r\n45, 3\r\n";
  const aggregate = concat(
    enc(adultLnz),
    zeros(1),
    LNZ_END,
    enc(adultLnz),
    zeros(1),
    LNZ_END,
    fill(4, 6),
    slots,
    i32(1),
    Uint8Array.of(4, 0),
    textField("record"),
  );
  const traits = fill(22 * 23, 3);
  traits.set(concat(i32(50), zeros(15), i32(60)), 15 * 23);
  const payload = concat(
    STATE,
    fill(1 + 32 + 1 + 32 + 0x960, 1),
    ...Array.from({ length: 9 }, () => i32(50)),
    fill(10, 2),
    i32(512),
    fill(512, 0),
    i32(15),
    fill(60, 0),
    i32(512),
    fill(2048, 0),
    fill(4, 6),
    STATE,
    aggregate,
    STATE,
    Uint8Array.of(1, 0, 0, 0),
    i32(1),
    fill(8, 7),
    i32(1),
    i32(11),
    i32(0),
    i32(1),
    fill(40, 8),
    genome(),
    ...(old ? [] : [i32(0)]),
    STATE,
    i32(41),
    fill(41 * 23, 2),
    i32(22),
    traits,
    i32(1),
    i32(1),
    i32(9),
    fill(18, 4),
    i32(0),
    i32(1),
    i32(12),
    i32(0),
    i32(1),
    fill(33, 5),
    FAMILY,
    fill(4, 6),
    ancestry(role, breed),
    textField("Household"),
    textField("Calm companion"),
    fill(4, 7),
    i32(1),
    textField(sireRole),
    fill(4, 8),
    Uint8Array.of(0),
    ...(old ? [] : [fill(64, 0)]),
    fill(13, 9),
    i32(1),
    fill(24, 1),
    i32(0),
    i32(0),
  );
  view.setUint16(0x31e, sum16(payload), true);
  view.setUint16(0x31c, sum16(header), true);
  const pic = portrait();
  return concat(header, payload, PICTURE, i32(pic.length), pic);
}

function syntheticGarmentModule(t, name, definition) {
  const legacy = NATIVE_ITEM_CODE_EVIDENCE.find(row => row.petz4 && row.templateId === "Clothes/" + name);
  const bytes = Buffer.alloc(2048);
  const u16 = (at, n) => bytes.writeUInt16LE(n, at);
  const u32 = (at, n) => bytes.writeUInt32LE(n, at);
  const wide = (at, str) => {
    u16(at, str.length);
    return at + 2 + bytes.write(str, at + 2, "utf16le");
  };
  u16(0, 0x5a4d);
  u32(60, 128);
  u32(128, 0x4550);
  u16(132, 0x14c);
  u16(134, 2);
  u16(148, 224);
  u16(150, 0x2102);
  u16(152, 0x10b);
  u32(152 + 32, 4096);
  u32(152 + 36, 512);
  u32(152 + 56, 12288);
  u32(152 + 60, 512);
  u32(244, 16);
  u32(264, 8192);
  u32(268, bytes.length - 1024);
  for (const [entry, sectionName, rva, offset, len] of [
    [376, ".text", 4096, 512, 512],
    [416, ".rsrc", 8192, 1024, bytes.length - 1024],
  ]) {
    bytes.write(sectionName, entry);
    u32(entry + 8, len);
    u32(entry + 12, rva);
    u32(entry + 16, len);
    u32(entry + 20, offset);
  }
  const stem = name.slice(0, -4);
  const key = legacy.key.toUpperCase();
  wide(1424, "CLZ");
  wide(1440, key);
  wide(wide(1554, stem), legacy.key);
  u32(1664, 1);
  u32(1664 + 68, legacy.id);
  u32(1664 + 72, legacy.flags);
  bytes.write(definition, 1792);
  u16(1036, 1);
  u16(1038, 2);
  const resources = [
    [0x80000190, 0x800001a0, 768, definition.length],
    [6, 63, 512, 32 + 2 * (stem.length + key.length)],
    [10, 1003, 640, 76],
  ];
  resources.forEach(([type, resName, offset, len], idx) => {
    const child = 64 + 64 * idx;
    const leaf = 256 + 16 * idx;
    u32(1040 + 8 * idx, type);
    u32(1044 + 8 * idx, 0x80000000 + child);
    u16(1024 + child + (resName & 0x80000000 ? 12 : 14), 1);
    u32(1024 + child + 16, resName);
    u32(1024 + child + 20, 0x80000000 + child + 32);
    u16(1024 + child + 46, 1);
    u32(1024 + child + 48, 1033);
    u32(1024 + child + 52, leaf);
    u32(1024 + leaf, 8192 + offset);
    u32(1028 + leaf, len);
  });
  const synthetic = {
    ...legacy,
    sha256: customBreedSha256(bytes.subarray(512, 1024)),
    visualHashes: { ["CLZ:" + key]: customBreedSha256(Buffer.from(definition)) },
  };
  NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
  t.after(() => {
    const index = NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic);
    if (index >= 0) NATIVE_ITEM_CODE_EVIDENCE.splice(index, 1);
  });
  return new Uint8Array(bytes);
}

function makeWaveClip(name, sampleCount = 4096, seed = 7) {
  const out = new Uint8Array(44 + sampleCount);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46464952, true);
  view.setUint32(4, 36 + sampleCount, true);
  view.setUint32(8, 0x45564157, true);
  view.setUint32(12, 0x20746d66, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 22050, true);
  view.setUint32(28, 22050, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  view.setUint32(36, 0x61746164, true);
  view.setUint32(40, sampleCount, true);
  for (let i = 0; i < sampleCount; i++) {
    out[44 + i] = (128 + Math.round(48 * Math.sin((i + seed) * 0.15))) & 0xff;
  }
  return { name, bytes: out };
}

test("reframed-package-zip: zero-copy stored media slices, deflated text and zip-bomb bounds", () => {
  const jxlBytes = Uint8Array.from({ length: 1024 }, (_, i) => (i * 17) & 0xff);
  const lnzBytes = enc("[Ballz Info]\r\n" + "35, 25, 1, 1, 1, 0, 0, -1\r\n".repeat(40));
  const archive = writeReframedZip([
    { path: "manifest.json", bytes: enc('{"format":"demo"}\n') },
    { path: "bitmaps/coat.jxl", bytes: jxlBytes },
    { path: "lnz/pet.lnz", bytes: lnzBytes },
  ]);
  assert.equal(isZipBytes(archive), true);
  assert.ok(archive.length < jxlBytes.length + lnzBytes.length);

  const unpacked = readReframedZip(archive);
  assert.deepEqual(unpacked.readBytes("bitmaps/coat.jxl"), jxlBytes);
  assert.equal(
    unpacked.readBytes("bitmaps/coat.jxl").buffer,
    archive.buffer,
    "level-0 stored media must return a zero-copy subarray view into the archive buffer",
  );
  assert.deepEqual(unpacked.readBytes("lnz/pet.lnz"), lnzBytes);

  assert.throws(() => writeReframedZip([{ path: "../escape.txt", bytes: enc("x") }]), /path/i);
  assert.throws(
    () => readReframedZip(archive, { totalExpandedBytes: 64 }),
    /limit|large|size|exceed|budget/i,
  );
});

test("reframed-palette-v1: lossless .palette.json <-> .bmp <-> 768/772-byte .act round-trip and parse speed", () => {
  const colors = Array.from({ length: 256 }, (_, i) => {
    const r = (i * 3) & 0xff;
    const g = (255 - i) & 0xff;
    const b = (i * 7 + 19) & 0xff;
    return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  });
  const jsonBytes = writeReframedPaletteJson(colors, { name: "Sunset" });
  assert.equal(isReframedPaletteJsonBytes(jsonBytes), true);
  const parsedDoc = JSON.parse(dec(jsonBytes));
  assert.equal(parsedDoc.format, REFRAMED_PALETTE_FORMAT);

  const fromJsonTable = readPaletteFile(jsonBytes);
  const bmpBytes = writePaletteBmp(fromJsonTable);
  const fromBmpTable = readPaletteFile(bmpBytes);
  assert.deepEqual(fromJsonTable, fromBmpTable);

  const act768 = writeActPalette(fromJsonTable);
  assert.equal(act768.length, 768);
  assert.deepEqual(readActPalette(act768), fromJsonTable);

  const act772 = new Uint8Array(772);
  act772.set(act768);
  new DataView(act772.buffer).setUint16(768, 256, false);
  new DataView(act772.buffer).setInt16(770, 253, false);
  assert.deepEqual(readActPalette(act772), fromJsonTable);

  const bench = measurePaired(
    7,
    200,
    () => writePaletteBmp(readPaletteFile(bmpBytes)),
    () => readPaletteFile(jsonBytes),
  );
  assert.ok(bench.legacyMs > 0 && bench.modernMs > 0);
});

test("reframed-item-v1 & reframed-breed-v1: human-editable JSON/ZIP, Petz 4/5 PE32 round-trip and zero-PE inspection speed", t => {
  const clz = "[Flat Clothing]\r\n; slot\r\nPant\r\nend\r\n49 29 19 0 -1 1 0 -1\r\nend\r\nend\r\nend\r\n";
  const peGarment = syntheticGarmentModule(t, "Elephant Pants.clo", clz);
  const peInfo = inspectItemFile("Elephant Pants.clo", peGarment);
  const originals = [{ type: "CLZ", name: peInfo.key.toUpperCase(), language: "1033", bytes: enc(clz.replace("29", "19")) }];
  const extracted = itemResources(peInfo, peGarment, originals);

  const reframedCloBytes = serializeReframedItem({
    info: peInfo,
    resources: extracted,
    adjectives: { color: 3, material: 2 },
    palettes: { ballz: "Sunset" },
    zip: false,
  });
  const doc = JSON.parse(dec(reframedCloBytes));
  assert.equal(doc.format, REFRAMED_ITEM_FORMAT);
  doc.clz[peInfo.key.toUpperCase()][4] = "49 39 19 0 -1 1 0 -1";
  const editedCloBytes = enc(JSON.stringify(doc, null, 2) + "\n");

  const inspectedModern = inspectReframedItem("Custom Elephant Pants.clo.json", editedCloBytes, false);
  assert.equal(inspectedModern.info.kind, "clothes");
  assert.equal(inspectedModern.info.palettes.ballz, "Sunset");
  const preparedModern = prepareReframedItemResources("Custom Elephant Pants.clo", editedCloBytes, () => originals);
  assert.ok(dec(preparedModern.resources[0].bytes).includes("49 39 19"));

  const compiledPetz4Pe = compileReframedItemToPe(editedCloBytes, peGarment, {
    target: "petz4",
    filename: "Custom Elephant Pants.clo.json",
  });
  const reparsedPe = readItemModule(compiledPetz4Pe);
  const clzEntry = reparsedPe.resources.find(r => r.type === "CLZ");
  assert.ok(dec(compiledPetz4Pe.subarray(clzEntry.offset, clzEntry.offset + clzEntry.size)).includes("49 39 19"));

  // SPR -> Petz 4 FLH + FLM conversion check for legacy toy compilation.
  const rawPixels = Uint8Array.from([
    253, 10, 10, 253,
    10, 20, 20, 10,
    10, 20, 20, 10,
    253, 10, 10, 253,
  ]);
  const sprGroups = [{
    name: "Rest",
    frames: [
      { x: 0, y: 0, width: 4, height: 4, block: { at: 0, stride: 4 } },
      { x: 0, y: 0, width: 0, height: 0, block: null },
    ],
  }];
  const sprBytes = new Uint8Array(encodeSprite(rawPixels, sprGroups));
  encodeSprite(rawPixels, sprGroups, sprBytes);
  const filmstrip = spriteToFilmstrip(sprBytes);
  assert.equal(new DataView(filmstrip.flh.buffer).getUint32(0, true), 101);
  assert.equal(filmstrip.flm.length, 16);

  const itemBench = measurePaired(
    7,
    250,
    () => inspectItemFile("Elephant Pants.clo", peGarment),
    () => inspectReframedItem("Custom Elephant Pants.clo.json", editedCloBytes, true),
  );
  assert.ok(itemBench.legacyMs > 0 && itemBench.modernMs > 0);

  // Zero-PE custom breed inspection check.
  const breedJson = enc(JSON.stringify({
    format: REFRAMED_BREED_FORMAT,
    species: "cat",
    animal: "cat",
    parent: "Calico.cat",
    id: 24101,
    breedName: "StarCalico",
    petName: "StarCalico",
    listedName: "Star Calico",
    palette: "Sunset",
    lnz: {
      CA: ["[Ballz Info]", "35, 25, 1, 1, 1, 0, 0, -1", "[Palette]", "Sunset"],
    },
  }, null, 2) + "\n");
  const breedInfo = inspectReframedBreed("StarCalico.breed.json", breedJson);
  assert.equal(breedInfo.species, "cat");
  assert.equal(breedInfo.id, 24101);
  assert.equal(breedInfo.palette, "Sunset");
});

test("reframed-voice-v1: FLAC-backed .voice.zip lazy clip decoding speedup and .pzsound + retail ZIP round-trip", () => {
  const rawClips = Array.from({ length: 12 }, (_, idx) => makeWaveClip(`bark${idx + 1}.wav`, 6000, idx));
  const list = {
    folder: "HuskyPack",
    name: "huskysnd.txt",
    path: "\\ptzfiles\\dog\\huskypack\\huskysnd.txt",
    rows: rawClips.map(clip => `huskypack\\${clip.name}`),
    body: enc("Sounds root path=ptzfiles\\dog\r\n" + rawClips.map(c => `huskypack\\${c.name}\r\n`).join("")),
  };
  const voiceZip = serializeReframedVoice({
    clips: rawClips,
    list,
    name: "HuskyPack",
    zip: true,
    packFlac: true,
  });
  const zipMembers = readReframedZip(voiceZip);
  const voiceManifest = zipMembers.readJson("voice.json");
  assert.equal(voiceManifest.format, REFRAMED_VOICE_FORMAT);
  assert.ok(Object.values(voiceManifest.clips).some(row => row.file.endsWith(".flac")));

  const pzsoundBytes = compileReframedVoiceToPzsound(voiceZip);
  assert.equal(voiceZip.length < pzsoundBytes.length, true, ".voice.zip with PZSF FLAC must be smaller than raw PZS2");

  // Lazy open of .voice.zip defers FLAC->WAV decoding until clip.bytes is accessed.
  const lazyClips = readReframedVoiceFolder(voiceZip);
  assert.equal(lazyClips.length, 12);
  const bench = measurePaired(
    7,
    25,
    () => readReframedVoiceFolder(voiceZip).map(clip => clip.bytes.length),
    () => readReframedVoiceFolder(voiceZip).length,
  );
  assert.ok(
    bench.modernMs < bench.legacyMs,
    `expected lazy .voice.zip open (${bench.modernMs.toFixed(4)} ms) to beat eager FLAC unpack (${bench.legacyMs.toFixed(4)} ms)`,
  );
  // First playback reconstructs exact WAV bytes on demand.
  for (const raw of rawClips) {
    const matched = lazyClips.find(c => c.name === raw.name);
    assert.ok(matched, raw.name);
    assert.deepEqual(matched.bytes, raw.bytes);
  }

  const retailEntries = compileVoiceClipsToRetailEntries(lazyClips, "HuskyPack.voice.zip");
  assert.equal(retailEntries.length, 13);
  const retailZip = compileVoiceClipsToRetailZip(lazyClips, "HuskyPack.voice.zip");
  assert.equal(retailZip.name, "HuskyPack.zip");
  assert.equal(isZipBytes(retailZip.bytes), true);
});

test("reframed-playscene-v1: .playscene.zip editing, lossless .env round-trip and 48-byte lazy mount head", () => {
  const originalEnv = fullEditorPlayscene();
  const reframedZip = decompilePlaysceneToReframed(originalEnv);
  assert.equal(isReframedPlaysceneZipBytes(reframedZip), true);

  const members = readReframedZip(reframedZip);
  const manifest = members.readJson("scene.json");
  assert.equal(manifest.format, REFRAMED_PLAYSCENE_FORMAT);
  assert.equal(manifest.header.name, "Garden");

  const rebuiltEnv = compileReframedPlaysceneToEnv(reframedZip);
  assert.deepEqual(rebuiltEnv.bytes, originalEnv);

  // Edit scene metadata cleanly as JSON and recompile to valid Editor .env.
  manifest.header.author = "Modern Editor";
  manifest.header.description = "Edited in plain JSON.\r\nStill opens in Petz 5.";
  const editedEntries = [...members.entries.entries()].map(([path, entry]) => ({
    path,
    bytes: path === "scene.json" ? enc(JSON.stringify(manifest, null, 2) + "\n") : entry.bytes(),
  }));
  const editedEnv = compileReframedPlaysceneToEnv(writeReframedZip(editedEntries));
  const parsedEdited = readEditorPlayscene(editedEnv.bytes);
  assert.equal(parsedEdited.author, "Modern Editor");
  assert.equal(parsedEdited.description, "Edited in plain JSON.\r\nStill opens in Petz 5.");

  // Runtime filesystem mounts custom scenes with the 47-byte header until travel reads the scene.
  assert.equal(EDITOR_PLAYSCENE_MOUNT_HEAD.length, 47);
  const mountBench = measurePaired(
    7,
    200,
    () => parseBinaryPlayscene(originalEnv),
    () => EDITOR_PLAYSCENE_MOUNT_HEAD.subarray(0, 47),
  );
  assert.ok(mountBench.speedup > 5);
});

test("reframed-pet-save-v1: Petz 5 and Petz 4 .pet <-> .pet.json lossless round-trip and field editing", () => {
  for (const version of [0x0acb0003, 0x0acb0002]) {
    const petBinary = buildRolePet({ version });
    const reframedBytes = decompilePetSaveToReframedBytes(petBinary);
    assert.equal(isReframedPetSaveBytes(reframedBytes), true);
    assert.deepEqual(compileReframedPetToBinary(reframedBytes, { target: "source" }), petBinary);

    const doc = decompilePetSaveToReframedObject(petBinary);
    assert.equal(doc.format, REFRAMED_PET_SAVE_FORMAT);
    assert.equal(doc.header.name, ADOPTION_NAMES.adopted);
    assert.equal(doc.appearance.juvenileSameAsAdult, true);
    assert.equal(doc.appearance.clothes.length, 1);

    // Human / script edit of brains, LNZ, painted colors and profile comment.
    doc.brains.energy = 88;
    doc.brains.fullness = 77;
    doc.profile.comment = "Edited cleanly in JSON";
    doc.appearance.adultLnz = [
      "[Ballz Info]",
      "55, 25, 1, 1, 1, 0, 0, -1",
      "[256 Eyelid Color]",
      "65, 3",
    ];
    doc.savedColors.enabled = true;
    doc.savedColors.eyelidOverride = 65;
    doc.savedColors.paintedBalls["0"] = 55;
    doc.savedColors.groupColors[0] = 1;

    const editedPetz5 = compileReframedPetToBinary(doc, { target: "petz5" });
    const editedPetz4 = compileReframedPetToBinary(doc, { target: "petz4", force: true });
    assert.equal(new DataView(editedPetz5.buffer).getUint32(0x318, true), 0x0acb0003);
    assert.equal(new DataView(editedPetz4.buffer).getUint32(0x318, true), 0x0acb0002);
    assert.equal(playerAppearance(editedPetz5).adult.includes("55, 25"), true);
    assert.equal(playerAppearance(editedPetz4).adult.includes("55, 25"), true);
    assert.ok(readSavedPetSections(editedPetz5));
    assert.ok(savedPetForPetz4(editedPetz5, { force: true }).bytes.length > 0);
  }
});

test("reframed-baby-save-v1: .baby <-> .baby.json editing and version-2 localStorage read/write speedup", () => {
  const babyBinary = fullBaby();
  const reframedBytes = decompileBabySaveToReframedBytes(babyBinary);
  assert.equal(isReframedBabySaveBytes(reframedBytes), true);
  assert.deepEqual(compileReframedBabyToBinary(reframedBytes), babyBinary);

  const doc = decompileBabySaveToReframedObject(babyBinary);
  assert.equal(doc.format, REFRAMED_BABY_SAVE_FORMAT);
  doc.care.brains.energy = 91;
  doc.care.brains.fullness = 84;
  doc.appearance.adultLnz = [...doc.appearance.adultLnz, "; harmless mod comment"];
  const editedBinary = compileReframedBabyToBinary(doc);
  readBabySaveParts(editedBinary);
  assert.equal(new DataView(editedBinary.buffer).getUint32(0x318, true), 0x0acb0002);
  assert.ok(editedBinary.length >= babyBinary.length);

  // Compare legacy version-1 Base64 storage record against version-2 reframed-baby-save-v1 record.
  const legacyJson = JSON.stringify({
    version: 1,
    room: "Nursery",
    save: encodeBabySave(babyBinary),
  });
  const modernJson = babyRecord({ room: "Nursery", save: babyBinary });
  assert.ok(
    modernJson.length * 2 < legacyJson.length,
    `expected version-2 record (${modernJson.length} chars) to be <50% of version-1 Base64 (${legacyJson.length} chars)`,
  );

  const slotId = "a".repeat(64);
  const storeLegacy = memoryStorage([[babyzBabyKey(slotId), legacyJson]]);
  const storeModern = memoryStorage();
  keepBaby(storeModern, slotId, { room: "Nursery", save: babyBinary });
  assert.deepEqual(readKeptBaby(storeLegacy, slotId).save, babyBinary);
  assert.deepEqual(readKeptBaby(storeModern, slotId).save, babyBinary);

  const readBench = measurePaired(
    9,
    40,
    () => readKeptBaby(storeLegacy, slotId),
    () => readKeptBaby(storeModern, slotId),
  );
  assert.ok(
    readBench.modernMs < readBench.legacyMs,
    `expected version-2 Babyz save read (${readBench.modernMs.toFixed(3)} ms) to beat version-1 Base64 (${readBench.legacyMs.toFixed(3)} ms)`,
  );
});

test("reframed-oddballz-egg-v1: human-editable .egg.json <-> retail .INI round-trip", () => {
  const sampleIni = writeOddballzEggProfile({
    name: "Wally",
    values: [
      [0, 42],
      [6, 75],
      [20, 12],
      [55, 18],
      [56, 11],
      [57, 126],
      [99, 0],
    ],
  });
  const parsedIni = readOddballzEggProfile(sampleIni);
  const eggJsonBytes = writeReframedOddballzEggProfile({ ...parsedIni, creature: "WA" });
  assert.equal(isReframedOddballzEggBytes(eggJsonBytes), true);
  const eggDoc = JSON.parse(dec(eggJsonBytes));
  assert.equal(eggDoc.format, REFRAMED_ODDBALLZ_EGG_FORMAT);
  assert.equal(eggDoc.creature, "WA");
  assert.equal(eggDoc.lastVisit.year, 2026);
  const firstSliderKey = Object.keys(eggDoc.sliders)[0];
  assert.ok(firstSliderKey);
  eggDoc.sliders[firstSliderKey] = 64;

  const editedJsonBytes = enc(JSON.stringify(eggDoc, null, 2) + "\n");
  const reparsed = readAnyOddballzEggProfile(editedJsonBytes);
  const byMap = new Map(reparsed.values);
  assert.equal(byMap.get(57), 126);
  assert.equal(reparsed.name, "Wally");

  const exportedIni = writeOddballzEggProfile(reparsed);
  const fromExportedIni = readOddballzEggProfile(exportedIni);
  assert.deepEqual(fromExportedIni.values, reparsed.values);
  assert.equal(fromExportedIni.name, "Wally");
});

test("runtime animation arena & JSON asset tables: single-pass PZAN arena unpack and FLH/SCP JSON round-trip", () => {
  const ballCount = 67;
  const frameCount = 48;
  const sig = enc("PFM_[V4.014] test");
  const firstOffset = 6 + sig.length + 1;
  const frameBytes = 14 + ballCount * 10 + 2;

  const bdt = new Uint8Array(firstOffset + frameCount * frameBytes);
  const bdtView = new DataView(bdt.buffer);
  bdtView.setUint32(0, bdt.length, true);
  bdtView.setUint16(4, 14, true);
  bdt.set(sig, 6);
  const offsets = [];
  for (let f = 0; f < frameCount; f++) {
    const base = firstOffset + f * frameBytes;
    offsets.push(base);
    bdtView.setInt16(base, -40, true);
    bdtView.setInt16(base + 2, -40, true);
    bdtView.setInt16(base + 4, -40, true);
    bdtView.setInt16(base + 6, 40, true);
    bdtView.setInt16(base + 8, 40, true);
    bdtView.setInt16(base + 10, 40, true);
    for (let b = 0; b < ballCount; b++) {
      const at = base + 14 + b * 10;
      bdtView.setInt16(at, b * 2 + f, true);
      bdtView.setInt16(at + 2, -b + f, true);
      bdtView.setInt16(at + 4, b - f, true);
    }
  }

  const layout = BALLZ_HEADER_LAYOUTS.find(entry => entry.version === 14 && entry.frameTableOffset === 0xd70);
  const bhd = new Uint8Array(layout.frameTableOffset + frameCount * 4);
  const bhdView = new DataView(bhd.buffer);
  bhdView.setUint16(0, layout.frameTableOffset, true);
  bhdView.setUint16(2, layout.fixedFrameHeaderSize, true);
  bhdView.setUint16(4, 14, true);
  bhdView.setUint16(6, ballCount, true);
  bhdView.setUint32(12, frameCount, true);
  for (let b = 0; b < ballCount; b++) bhdView.setInt16(layout.sizesOffset + b * 2, 20, true);
  bhdView.setUint16(layout.groupCountOffset, 1, true);
  bhdView.setUint16(layout.groupEndsOffset, frameCount, true);
  for (let f = 0; f < frameCount; f++) bhdView.setUint32(layout.frameTableOffset + f * 4, offsets[f], true);

  const directory = readBallzDirectory(bhd);
  const pzan = packBrowserAnimation(bdt, ballCount);

  const twoStepFrames = readBallzAnimationFrames(unpackBrowserAnimation(pzan), directory, 0).frames;
  const singlePassArenaFrames = unpackBrowserAnimationFrames(pzan, directory, 0).frames;
  assert.equal(singlePassArenaFrames.length, frameCount);
  assert.equal(
    singlePassArenaFrames[0].positions.buffer,
    singlePassArenaFrames[frameCount - 1].positions.buffer,
    "arena mode packs all clip positions into one contiguous ArrayBuffer",
  );
  assert.equal(isOwnedBallzPositions(singlePassArenaFrames[0].positions), true);
  for (let f = 0; f < frameCount; f++) {
    assert.deepEqual(singlePassArenaFrames[f].positions, twoStepFrames[f].positions);
    assert.deepEqual(singlePassArenaFrames[f].bounds, twoStepFrames[f].bounds);
  }

  const animBench = measurePaired(
    9,
    80,
    () => readBallzAnimationFrames(unpackBrowserAnimation(pzan), directory, 0),
    () => unpackBrowserAnimationFrames(pzan, directory, 0),
  );
  assert.ok(
    animBench.modernMs < animBench.legacyMs,
    `expected single-pass PZAN arena unpack (${animBench.modernMs.toFixed(4)} ms) to beat two-step unpack (${animBench.legacyMs.toFixed(4)} ms)`,
  );

  // reframed-flh-v1 & reframed-scp-v1 direct JS round-trips.
  const flhDoc = {
    format: "reframed-flh-v1",
    version: 101,
    headerWords: [32, 32, 0],
    frames: [
      { name: "IdleA", bounds: [2, 4, 18, 20], origin: [0, 0, 32, 32], flags: 2, offset: 0 },
      { name: "", bounds: [2, 4, 18, 20], origin: [0, 0, 32, 32], flags: 4, offset: 256 },
    ],
  };
  const flhJsonBytes = enc(JSON.stringify(flhDoc));
  const flhBinBytes = encodeOddballzFrameTable(flhDoc);
  assert.deepEqual(readOddballzFrameTable(flhJsonBytes), readOddballzFrameTable(flhBinBytes));
  assert.deepEqual(readBabyzFrameTable(flhJsonBytes), readBabyzFrameTable(flhBinBytes));

  const scpDoc = {
    format: "reframed-scp-v1",
    wordBits: 16,
    signature: ODDBALLZ_SCRIPT_TEXT,
    stateCount: 5,
    startState: 1,
    reservedWord: 0,
    actions: [
      { id: 0, startState: 1, endState: 2, metadata: [67, 0, 1], scriptCount: 1, firstScript: 0 },
    ],
    scripts: [
      { index: 0, tokens: ["op:0", "op:31", 10, 20, "op:64"] },
    ],
  };
  const scpJsonBytes = enc(JSON.stringify(scpDoc));
  const scpBinBytes = encodeOddballzScripts(scpDoc);
  const libFromJson = readOddballzScripts(scpJsonBytes);
  const libFromBin = readOddballzScripts(scpBinBytes);
  assert.deepEqual(libFromJson, libFromBin);
  assert.deepEqual(
    decodeOddballzScript(libFromJson, oddballzScriptAt(libFromJson, 0, 0)).map(op => op.name),
    ["startPos", "sequence2", "endPos"],
  );
});

test("import and export integration matrix: Reframed, Petz 5, Petz 4, Oddballz and Babyz pipelines", async t => {
  const { t: translate } = createBrowserI18n();

  // 1. Refusal catalog coverage for missing Petz 4/5 export templates.
  const msg5 = browserLocalFileRefusal({ code: "petz5-template", detail: "Calico.cat" }, translate);
  assert.ok(msg5.includes("Calico.cat"), `petz5-template refusal must interpolate detail: ${msg5}`);
  assert.doesNotMatch(msg5, /could not be stored|\{/i);
  const msg4 = browserLocalFileRefusal({ code: "petz4-template", detail: "Calico.cat" }, translate);
  assert.ok(msg4.includes("Petz 4"), `petz4-template refusal must mention Petz 4: ${msg4}`);
  assert.doesNotMatch(msg4, /could not be stored|\{/i);

  // 2. loadNativeStockModuleBytes verified slice extraction and tamper rejection (asset-free v2 manifest).
  const clz = "[Flat Clothing]\r\n; slot\r\nPant\r\nend\r\n49 29 19 0 -1 1 0 -1\r\nend\r\nend\r\nend\r\n";
  const peGarment = syntheticGarmentModule(t, "Elephant Pants.clo", clz);
  const padPrefix = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
  const combinedPart = concat(padPrefix, peGarment);
  const garmentSha = customBreedSha256(peGarment);
  const partSha = customBreedSha256(combinedPart);
  const stringsBytes = enc("{}\n");
  const stringsSha = customBreedSha256(stringsBytes);
  const manifestObj = {
    format: "petz-native-application-v2",
    strings: { file: `${stringsSha}.json`, size: stringsBytes.length, sha256: stringsSha },
    bytes: {
      size: combinedPart.length,
      files: [{ name: "Clothes", file: `${partSha}.bin`, size: combinedPart.length, sha256: partSha }],
    },
    entries: [],
    modules: {
      "Clothes/Elephant Pants.clo": ["Clothes", padPrefix.length, peGarment.length, garmentSha],
    },
  };
  const fakeNet = new Map([
    ["http://reframed.test/api/native-application/manifest.json", enc(JSON.stringify(manifestObj))],
    [`http://reframed.test/api/native-application/${partSha}.bin`, combinedPart],
  ]);
  const fetchImpl = async url => {
    const clean = String(url).split("?")[0];
    const body = fakeNet.get(clean);
    if (!body) return { ok: false, status: 404 };
    return {
      ok: true,
      status: 200,
      json: async () => JSON.parse(dec(body)),
      arrayBuffer: async () => body.slice().buffer,
    };
  };
  const loadedGarment = await loadNativeStockModuleBytes("Clothes/Elephant Pants.clo", {
    manifestUrl: "http://reframed.test/api/native-application/manifest.json",
    fetchImpl,
    cacheStorage: null,
  });
  assert.deepEqual(loadedGarment, peGarment);
  const loadedShortName = await loadNativeStockModuleBytes("Elephant Pants.clo", {
    manifestUrl: "http://reframed.test/api/native-application/manifest.json",
    fetchImpl,
    cacheStorage: null,
  });
  assert.deepEqual(loadedShortName, peGarment);

  const badManifest = {
    ...manifestObj,
    modules: {
      "Clothes/Elephant Pants.clo": ["Clothes", padPrefix.length, peGarment.length, "0".repeat(64)],
    },
  };
  fakeNet.set("http://reframed.test/api/native-application/bad-manifest.json", enc(JSON.stringify(badManifest)));
  const tamperedSlice = await loadNativeStockModuleBytes("Clothes/Elephant Pants.clo", {
    manifestUrl: "http://reframed.test/api/native-application/bad-manifest.json",
    fetchImpl,
    cacheStorage: null,
  });
  assert.equal(tamperedSlice, null, "mismatched module SHA-256 must return null");

  // 3. Petz .pet.json import & export target conversions (Reframed, Petz 5, Petz 4, hosted Pig/Bunny).
  const pigPet = buildRolePet({
    role: TEST_PETS.sow.name,
    breed: "Pig",
    folder: "Pigz",
    ending: "pig",
    species: 1,
  });
  // Wear a Petz 4-compatible garment (Top Hat in slot 8) for Petz 4 conversion verification.
  const pigJsonDoc = decompilePetSaveToReframedObject(pigPet);
  assert.throws(
    () => compileReframedPetToBinary({ ...pigJsonDoc, appearance: { ...pigJsonDoc.appearance, clothes: [{ slot: 8 }] } }),
    /non-empty file and clz/i,
  );
  pigJsonDoc.appearance.clothes = [{
    slot: 8,
    file: "\\Resource\\Clothes\\Top Hat.clo",
    clz: "\\Art\\Sprites\\Toyz\\Clot_HatTopHat\\Clot_HatTopHat.clz",
  }];
  const pigJsonBytes = enc(JSON.stringify(pigJsonDoc, null, 2) + "\n");
  const asReframedPet = exportPetAsReframedJson({ name: `${TEST_PETS.sow.name}.pet`, bytes: pigPet });
  assert.equal(asReframedPet.name, `${TEST_PETS.sow.name}.pet.json`);
  assert.equal(isReframedPetSaveBytes(asReframedPet.bytes), true);

  const dlReframedPet = exportTargetFile("reframed", "petz", { name: `${TEST_PETS.sow.name}.pet`, bytes: pigJsonBytes });
  assert.equal(dlReframedPet.name, `${TEST_PETS.sow.name}.pet.json`);
  const dlPetz5Pet = exportTargetFile("petz5", "petz", { name: `${TEST_PETS.sow.name}.pet.json`, bytes: pigJsonBytes });
  assert.equal(dlPetz5Pet.name, `${TEST_PETS.sow.name}.pet`);
  assert.equal(new DataView(dlPetz5Pet.bytes.buffer).getUint32(0x318, true), 0x0acb0003);
  assert.ok(dec(dlPetz5Pet.bytes.subarray(0x202, 0x230)).startsWith("\\Resource\\Dogz\\Pig.dog"));

  const dlPetz4Pet = exportTargetFile("petz4", "petz", { name: `${TEST_PETS.sow.name}.pet.json`, bytes: pigJsonBytes });
  assert.equal(dlPetz4Pet.name, `${TEST_PETS.sow.name}.pet`);
  assert.equal(new DataView(dlPetz4Pet.bytes.buffer).getUint32(0x318, true), 0x0acb0002);
  assert.ok(dec(dlPetz4Pet.bytes.subarray(0x202, 0x230)).startsWith("\\Resource\\Dogz\\Pig.dog"));

  const identifiedJsonPet = identifyLocalPetFile(`${TEST_PETS.sow.name}.pet.json`, pigJsonBytes);
  assert.equal(identifiedJsonPet.version, "petz5");
  assert.equal(identifiedJsonPet.name, `${TEST_PETS.sow.name}.pet`);
  assert.equal(identifiedJsonPet.compiledBytes instanceof Uint8Array, true);

  const uploadRows = [
    { archive: 0, path: [], file: { name: `${TEST_PETS.sow.name}.pet.json` } },
    { archive: 0, path: [], file: { name: "Sunset.palette.json" } },
  ];
  preparePetFolders(uploadRows);
  assert.equal(uploadRows[0].file.name, "Sunset.palette.json", "dependencies sort ahead of .pet.json uploads");

  // 4. Item (.clo.json) import & export target conversions (Reframed, Petz 5, Petz 4).
  const peInfo = inspectItemFile("Elephant Pants.clo", peGarment);
  const itemOriginals = [{ type: "CLZ", name: peInfo.key.toUpperCase(), language: "1033", bytes: enc(clz) }];
  const replacementItemBytes = serializeReframedItem({
    info: peInfo,
    resources: itemResources(peInfo, peGarment, itemOriginals),
    zip: false,
  });
  assert.equal(localFileNeedsBreedTools("Renamed Copy.clo.json", replacementItemBytes), true);
  await loadLocalBreedTools();
  const identifiedReplacement = identifyLocalFile("Renamed Copy.clo.json", replacementItemBytes);
  assert.equal(identifiedReplacement.folder, "clothes");
  assert.equal(identifiedReplacement.name, "Elephant Pants.clo", "stock item IDs replace the stock item filename");

  const customItemDoc = JSON.parse(dec(replacementItemBytes));
  customItemDoc.id = 29101;
  customItemDoc.name = "Custom Pants";
  const itemJsonBytes = enc(JSON.stringify(customItemDoc, null, 2) + "\n");
  const identifiedItem = identifyLocalFile("Custom Pants.clo.json", itemJsonBytes);
  assert.equal(identifiedItem.folder, "clothes");
  assert.equal(identifiedItem.name, "Custom Pants.clo");

  const storedItem = { name: "Custom Pants.clo", bytes: itemJsonBytes };
  assert.deepEqual(exportTargetNeededModule("petz5", "clothes", storedItem), {
    kind: "item",
    container: "Clothes/Elephant Pants.clo",
  });
  assert.equal(exportTargetFile("reframed", "clothes", storedItem).name, "Custom Pants.clo.json");
  assert.throws(
    () => exportTargetFile("petz5", "clothes", storedItem),
    err => err instanceof ExportTargetError && err.code === "template",
  );
  const exportedItem5 = exportTargetFile("petz5", "clothes", storedItem, {
    resolveItemTemplate: () => loadedGarment,
  });
  assert.equal(exportedItem5.name, "Custom Pants.clo");
  assert.equal(inspectItemFile("Custom Pants.clo", exportedItem5.bytes).kind, "clothes");

  const exportedItem4 = exportTargetFile("petz4", "clothes", storedItem, {
    resolveItemTemplate: () => loadedGarment,
  });
  assert.equal(exportedItem4.name, "Custom Pants.clo");
  assert.equal(inspectItemFile("Custom Pants.clo", exportedItem4.bytes).kind, "clothes");

  // 5. Voice (.voice.zip) export across Reframed, Petz 5 (.pzsound & retail .zip) and Petz 4 (retail .zip).
  const clips = [makeWaveClip("woof1.wav", 2048, 1), makeWaveClip("woof2.wav", 2048, 2)];
  const plainVoiceZip = serializeReframedVoice({ clips, name: "BarkSet", zip: true, packFlac: true });
  const listVoiceZip = serializeReframedVoice({
    clips,
    list: {
      folder: "BarkList",
      name: "barksnd.txt",
      path: "\\ptzfiles\\dog\\barklist\\barksnd.txt",
      rows: clips.map(c => `barklist\\${c.name}`),
      body: enc("Sounds root path=ptzfiles\\dog\r\n" + clips.map(c => `barklist\\${c.name}\r\n`).join("")),
    },
    name: "BarkList",
    zip: true,
    packFlac: true,
  });
  assert.equal(
    exportTargetFile("reframed", "sounds", { name: "BarkSet.pzsound", bytes: plainVoiceZip }).name,
    "BarkSet.voice.zip",
  );
  assert.equal(
    exportTargetFile("petz5", "sounds", { name: "BarkSet.pzsound", bytes: plainVoiceZip }).name,
    "BarkSet.pzsound",
  );
  const retail5 = exportTargetFile("petz5", "sounds", { name: "BarkList.pzsound", bytes: listVoiceZip });
  assert.equal(retail5.name, "BarkList.zip");
  assert.equal(isZipBytes(retail5.bytes), true);
  const retail4 = exportTargetFile("petz4", "sounds", { name: "BarkList.pzsound", bytes: listVoiceZip });
  assert.equal(retail4.name, "BarkList.zip");
  assert.equal(isZipBytes(retail4.bytes), true);
  assert.throws(
    () => exportTargetFile("petz4", "sounds", { name: "BarkSet.pzsound", bytes: plainVoiceZip }),
    err => err instanceof ExportTargetError && err.code === "kind",
  );

  // 6. Playscene (.playscene.zip) add -> rename -> read -> export Reframed (.playscene.zip) & Petz 5 (.env).
  const envBytes = fullEditorPlayscene();
  const reframedSceneZip = decompilePlaysceneToReframed(envBytes);
  const identifiedScene = identifyLocalFile("Garden.playscene.zip", reframedSceneZip);
  assert.equal(identifiedScene.folder, "area");
  assert.equal(identifiedScene.name, "Garden.env");

  const memRows = new Map();
  let nextOrd = 1;
  const shaHex = async bytes =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("");
  const memSceneStore = {
    mountFiles: async () => [],
    async commit({ name, bytes, stat, expectedId }) {
      const key = name.toLowerCase();
      const prev = memRows.get(key) ?? null;
      assert.equal(prev?.id ?? null, expectedId);
      const compiled = compileReframedPlaysceneToEnv(bytes).bytes;
      const row = {
        ordinal: prev?.ordinal ?? nextOrd++,
        key,
        name,
        id: await shaHex(compiled),
        reframed: bytes.slice(),
        size: compiled.length,
        stat,
        path: `C:\\Petz\\Resource\\Area\\${name}`,
      };
      memRows.set(key, row);
      return row;
    },
    async rename({ name, to, expectedId, stat }) {
      const srcKey = name.toLowerCase();
      const dstKey = to.toLowerCase();
      const prev = memRows.get(srcKey);
      assert.ok(prev && prev.id === expectedId);
      memRows.delete(srcKey);
      const nextRow = {
        ...prev,
        key: dstKey,
        name: to,
        stat,
        path: `C:\\Petz\\Resource\\Area\\${to}`,
      };
      memRows.set(dstKey, nextRow);
      return nextRow;
    },
    async remove({ name, expectedId }) {
      const prev = memRows.get(name.toLowerCase());
      assert.ok(prev && prev.id === expectedId);
      memRows.delete(name.toLowerCase());
      return prev;
    },
  };
  const vfs = createBrowserRuntimeFilesystem({
    files: [],
    directories: ["C:\\Petz", "C:\\Petz\\Resource\\Area", "C:\\Uploads"],
    currentDirectory: "C:\\Petz",
  });
  const persistence = await createBrowserNativePlayscenePersistence({ store: memSceneStore, filesystem: vfs });
  const playsceneFiles = createNativePlaysceneFiles({
    world: {},
    filesystem: vfs,
    persistence,
    run: work => work(),
    areas: {
      use: () => null,
      taken: () => false,
      register: () => true,
      retire: () => true,
      refresh: () => {},
    },
  });
  const addedScene = await playsceneFiles.add({ name: "Garden.env", bytes: reframedSceneZip });
  assert.equal(addedScene.ok, true);
  const renamedScene = await playsceneFiles.rename({ name: "Garden.env", to: "Meadow.env" });
  assert.equal(renamedScene.ok, true);
  const readAfterRename = await playsceneFiles.read({ name: "Meadow.env" });
  assert.equal(readAfterRename.ok, true);
  assert.equal(isReframedPlaysceneZipBytes(readAfterRename.bytes), true, "raw reframed playscene must survive rename");

  const sceneOutReframed = exportTargetFile("reframed", "area", readAfterRename);
  assert.equal(sceneOutReframed.name, "Meadow.playscene.zip");
  assert.deepEqual(sceneOutReframed.bytes, reframedSceneZip);

  const sceneOutPetz5 = exportTargetFile("petz5", "area", readAfterRename);
  assert.equal(sceneOutPetz5.name, "Meadow.env");
  assert.deepEqual(sceneOutPetz5.bytes, envBytes);

  // 7. Palette (.palette.json) import, rename stem and export across Petz, Oddballz and Babyz.
  const paletteColors = Array.from({ length: 256 }, (_, i) => [i, 255 - i, (i * 5) & 0xff]);
  const paletteJson = writeReframedPaletteJson(paletteColors, { name: "Sunset" });
  assert.equal(identifyLocalFile("Sunset.palette.json", paletteJson).name, "Sunset.palette.json");
  assert.equal(identifyOddballzLocalFile("Sunset.palette.json", paletteJson, "colours").name, "Sunset.palette.json");
  assert.equal(localFileName("Meadow.palette.json", "palette"), "Meadow.palette.json");
  assert.equal(oddballzPaletteFileName("Meadow.palette.json"), "Meadow.palette.json");
  assert.equal("Sunset.palette.json".replace(/\.(?:palette\.json|[^.]+)$/i, ""), "Sunset");
  assert.equal("Sunset.bmp".replace(/\.(?:palette\.json|[^.]+)$/i, ""), "Sunset");

  const pal5 = exportTargetFile("petz5", "palettes", { name: "Sunset.palette.json", bytes: paletteJson });
  assert.equal(pal5.name, "Sunset.bmp");
  assert.deepEqual(readPaletteFile(pal5.bytes), readPaletteFile(paletteJson));

  const pal4Forced = exportTargetFile("petz4", "palettes", { name: "Sunset.palette.json", bytes: paletteJson }, { force: true });
  assert.equal(pal4Forced.name, "Sunset.bmp");
  assert.deepEqual(pal4Forced.ignored, [{ code: "kind", detail: "palettes" }]);

  // 8. Babyz .baby.json import compilation & Babyz .palette.json store round-trip.
  const sourceBaby = fullBaby();
  const babyJson = decompileBabySaveToReframedBytes(sourceBaby);
  assert.equal(isReframedBabySaveBytes(babyJson), true);
  const compiledBaby = compileReframedBabyToBinary(babyJson);
  assert.equal(readBabySaveParts(compiledBaby).name, readBabySaveParts(sourceBaby).name);
  assert.equal(new DataView(compiledBaby.buffer).getUint32(0x318, true), 0x0acb0002);

  const babyzStore = babyzTextureStore({
    indexedDB: sharedIndexedDB().indexedDB("tab1"),
    load: name => import("../../web/shared/" + name),
  });
  await babyzStore.putPalettes([{ name: "Sunset.palette.json", bytes: paletteJson }]);
  const babyzPalettes = await babyzStore.loadPalettesMap();
  assert.equal(babyzPalettes.has("SUNSET"), true);
  assert.equal(babyzPalettes.get("SUNSET").name, "Sunset.palette.json");
  assert.equal(babyzPalettes.get("SUNSET").colors.length, 256);
});

test(
  "shipped breed PE32 <-> reframed-breed-v1 round-trip and Petz 5 backup compilation",
  { skip: !gameFilesAvailable && "needs the imported game files" },
  async () => {
    const [calicoPe, pigPe] = gameFiles("Resource/Catz/Calico.cat", "Resource/Dogz/Pig.dog");
    const hexedPe = makeHexedBreed(calicoPe, { parentName: "Calico", name: "Starry", id: 24202 });
    const breedJson = decompilePeBreedToReframed("Starry.cat", hexedPe, calicoPe);
    const storedBreed = { name: "Starry.cat.json", bytes: breedJson };

    assert.deepEqual(exportTargetNeededModule("petz5", "catz", storedBreed), {
      kind: "breed",
      container: "Calico.cat",
    });
    const compiledCat = exportTargetFile("petz5", "catz", storedBreed, {
      resolveBreedParent: parent => (parent === "Calico.cat" ? calicoPe : null),
    });
    assert.equal(compiledCat.name, "Starry.cat");
    const inspectedPe = inspectCustomBreedFile("Starry.cat", compiledCat.bytes);
    assert.equal(inspectedPe.id, 24202);
    assert.equal(inspectedPe.breedName, "Starry");

    // Hosted pig breed (.pig.json) exports under original .dog extension for Petz 5.
    const hexedPigPe = makeHexedBreed(pigPe, { parentName: "Pig", name: "Hog", id: 24203, rename: false });
    const pigBreedBytes = decompilePeBreedToReframed("Hog.pig", hexedPigPe, pigPe);
    const compiledPig = exportTargetFile("petz5", "pigz", { name: "Hog.pig.zip", bytes: pigBreedBytes }, {
      resolveBreedParent: parent => (parent === "Pig.dog" ? pigPe : null),
    });
    assert.equal(compiledPig.name, "Hog.dog");
    assert.equal(inspectCustomBreedFile("Hog.dog", compiledPig.bytes).id, 24203);

    // File > Back Up... for Petz 5 compiles stored reframed-breed-v1 files into Resource/Catz/*.cat inside the ZIP.
    const backup = await exportBrowserFilesForPetz5({
      pets: { loadFiles: async () => [] },
      playscenes: { loadFiles: async () => [] },
      photos: { catalog: async () => [], read: async () => null },
      localFiles: {
        list: async () => [{ key: "catz\\starry.cat.json", folder: "catz", name: "Starry.cat.json" }],
        backupEntry: async () => ({
          key: "catz\\starry.cat.json",
          folder: "catz",
          name: "Starry.cat.json",
          id: "x",
          size: breedJson.length,
          stat: {},
          blob: new Blob([breedJson]),
          crc: 0,
        }),
        breedInventory: async () => [{ fileName: "Starry.cat", id: 24202, listedName: "Starry", petz4: false }],
      },
      resolveBreedParent: parent => (parent === "Calico.cat" ? calicoPe : null),
    });
    assert.equal(backup.files, 1);
    const zipBytes = new Uint8Array(await backup.file.arrayBuffer());
    const zipView = new DataView(zipBytes.buffer);
    assert.equal(zipView.getUint32(0, true), 0x04034b50);
    const memberNameLen = zipView.getUint16(26, true);
    const memberExtraLen = zipView.getUint16(28, true);
    const memberSize = zipView.getUint32(18, true);
    const memberName = dec(zipBytes.subarray(30, 30 + memberNameLen));
    assert.equal(memberName, "Resource/Catz/Starry.cat");
    const memberPe = zipBytes.slice(30 + memberNameLen + memberExtraLen, 30 + memberNameLen + memberExtraLen + memberSize);
    assert.equal(inspectCustomBreedFile("Starry.cat", memberPe).id, 24202);
  },
);
