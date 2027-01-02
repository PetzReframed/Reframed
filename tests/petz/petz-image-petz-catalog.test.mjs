import assert from "node:assert/strict";
import test from "node:test";
import { createPreviewModels } from "../../web/petz/editor/preview-model.js";
import { decodeRawFrameDirectory } from "../../web/petz/raw-frame-directory.js";
import { NATIVE_RAW_FRAME_SIGNATURE } from "../../web/petz/native-raw-frame-cache.js";
import { prepareBodyModel } from "../../web/petz/texture-body.js";
import { CURATED_CLIPS } from "../../web/petz/image/presets.js";
import { createImageWorkspace, renderPreparedClip } from "../../web/petz/image/render.js";
import { createPetzCatalogAdapter, isPetzToyBytes } from "../../web/petz/image/petz-catalog.js";

globalThis.ImageData ??= class ImageData {
  constructor(data, width, height) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
};

const asciiBytes = text => Uint8Array.from(text, ch => ch.charCodeAt(0));

function makeTestPalette() {
  const palette = Array.from({ length: 256 }, (_, index) => {
    const r = ((index * 17) & 255).toString(16).padStart(2, "0");
    const g = ((index * 37) & 255).toString(16).padStart(2, "0");
    const b = ((index * 73) & 255).toString(16).padStart(2, "0");
    return `#${r}${g}${b}`;
  });
  palette[0] = "#000000";
  palette[10] = "#cc2222";
  palette[15] = "#ee4444";
  palette[20] = "#22aa44";
  palette[35] = "#3366dd";
  palette[45] = "#dd8822";
  palette[85] = "#8844cc";
  palette[244] = "#181818";
  palette[245] = "#fafafa";
  palette[248] = "#707070";
  palette[253] = "#03fe01";
  palette[255] = "#ffffff";
  return palette;
}

// Build an uncompressed 8-bit Windows BMP file with a 256-entry BGR0 palette.
function buildBmp8(width, height, paletteHex, pixelFn = (x, y) => ((x + y) % 10) + 10) {
  const stride = (width + 3) & ~3;
  const headerSize = 14 + 40 + 256 * 4;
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
  view.setUint32(46, 256, true);

  for (let i = 0; i < 256; i++) {
    const hex = paletteHex[i] ?? "#000000";
    const value = Number.parseInt(hex.slice(1), 16);
    const at = 54 + i * 4;
    out[at] = value & 255;
    out[at + 1] = (value >> 8) & 255;
    out[at + 2] = (value >> 16) & 255;
    out[at + 3] = 0;
  }

  for (let y = 0; y < height; y++) {
    const dstRow = headerSize + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      out[dstRow + x] = pixelFn(x, y) & 255;
    }
  }
  return out;
}

// Build a Win32 RT_STRING block 63 (string IDs 992..1007).
function buildWin32StringBlock63(entries = {}) {
  const parts = [];
  let total = 0;
  for (let slot = 0; slot < 16; slot++) {
    const text = entries[992 + slot] ?? "";
    const buf = new Uint8Array(2 + text.length * 2);
    const view = new DataView(buf.buffer);
    view.setUint16(0, text.length, true);
    for (let i = 0; i < text.length; i++) {
      view.setUint16(2 + i * 2, text.charCodeAt(i), true);
    }
    parts.push(buf);
    total += buf.length;
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

// Build a Win16 NE RT_STRING block 63 (1-byte length-prefixed ANSI strings 992..1007).
function buildWin16StringBlock63(entries = {}) {
  const bytes = [];
  for (let slot = 0; slot < 16; slot++) {
    const text = entries[992 + slot] ?? "";
    bytes.push(text.length & 255);
    for (let i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i) & 255);
  }
  return Uint8Array.from(bytes);
}

// Build a 76-byte 10:1003 native load-info record with itemId at +68.
function buildItemRecord1003(itemId, flags = 0) {
  const out = new Uint8Array(76);
  const view = new DataView(out.buffer);
  view.setInt32(0, 1, true);
  view.setInt32(68, itemId, true);
  view.setInt32(72, flags, true);
  return out;
}

// Build a valid PE32 resource module accepted by both custom-breed-file.js and petz-catalog.js.
function buildSyntheticPe32(resources) {
  const byType = new Map();
  for (const item of resources) {
    const type = String(item.type);
    const name = String(item.name);
    const language = String(item.language ?? "1033");
    if (!byType.has(type)) byType.set(type, new Map());
    const byName = byType.get(type);
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push({ language, bytes: item.bytes });
  }

  const orderKeys = keys => {
    const named = keys.filter(k => !/^\d+$/.test(k)).sort();
    const numeric = keys.filter(k => /^\d+$/.test(k)).sort((a, b) => Number(a) - Number(b));
    return { named, numeric, all: [...named, ...numeric] };
  };

  const chunks = [];
  let cursor = 0;
  const reserve = size => {
    const aligned = (size + 3) & ~3;
    const buf = new Uint8Array(aligned);
    const start = cursor;
    chunks.push(buf);
    cursor += aligned;
    return { buf, view: new DataView(buf.buffer), start };
  };

  const stringOffsets = new Map();
  const internString = text => {
    if (stringOffsets.has(text)) return stringOffsets.get(text);
    stringOffsets.set(text, -1);
    return -1;
  };

  const typeOrder = orderKeys([...byType.keys()]);
  for (const t of typeOrder.named) internString(t);
  for (const byName of byType.values()) {
    const nOrder = orderKeys([...byName.keys()]);
    for (const n of nOrder.named) internString(n);
    for (const langs of byName.values()) {
      const lOrder = orderKeys(langs.map(l => l.language));
      for (const l of lOrder.named) internString(l);
    }
  }

  const rootDir = reserve(16 + typeOrder.all.length * 8);
  const typeDirs = new Map();
  for (const t of typeOrder.all) {
    const nOrder = orderKeys([...byType.get(t).keys()]);
    typeDirs.set(t, { order: nOrder, node: reserve(16 + nOrder.all.length * 8) });
  }

  const langDirs = new Map();
  const leaves = [];
  for (const t of typeOrder.all) {
    const byName = byType.get(t);
    const { order: nOrder } = typeDirs.get(t);
    for (const n of nOrder.all) {
      const entries = byName.get(n);
      const lOrder = orderKeys(entries.map(e => e.language));
      const lNode = reserve(16 + lOrder.all.length * 8);
      langDirs.set(`${t}\0${n}`, { order: lOrder, node: lNode, entries });
      for (const lang of lOrder.all) {
        const match = entries.find(e => e.language === lang);
        leaves.push({ key: `${t}\0${n}\0${lang}`, leaf: reserve(16), bytes: match.bytes });
      }
    }
  }

  for (const text of stringOffsets.keys()) {
    const slot = reserve(2 + text.length * 2);
    slot.view.setUint16(0, text.length, true);
    for (let i = 0; i < text.length; i++) {
      slot.view.setUint16(2 + i * 2, text.charCodeAt(i), true);
    }
    stringOffsets.set(text, slot.start);
  }

  const rsrcSectionRva = 0x1000;
  for (const item of leaves) {
    const payload = reserve(item.bytes.length);
    payload.buf.set(item.bytes);
    item.leaf.view.setUint32(0, rsrcSectionRva + payload.start, true);
    item.leaf.view.setUint32(4, item.bytes.length, true);
  }

  const idValue = key => (/^\d+$/.test(key) ? (Number(key) >>> 0) : ((0x80000000 | stringOffsets.get(key)) >>> 0));

  rootDir.view.setUint16(12, typeOrder.named.length, true);
  rootDir.view.setUint16(14, typeOrder.numeric.length, true);
  typeOrder.all.forEach((t, idx) => {
    const child = typeDirs.get(t).node;
    rootDir.view.setUint32(16 + idx * 8, idValue(t), true);
    rootDir.view.setUint32(20 + idx * 8, (0x80000000 | child.start) >>> 0, true);
  });

  for (const t of typeOrder.all) {
    const { order: nOrder, node } = typeDirs.get(t);
    node.view.setUint16(12, nOrder.named.length, true);
    node.view.setUint16(14, nOrder.numeric.length, true);
    nOrder.all.forEach((n, idx) => {
      const child = langDirs.get(`${t}\0${n}`).node;
      node.view.setUint32(16 + idx * 8, idValue(n), true);
      node.view.setUint32(20 + idx * 8, (0x80000000 | child.start) >>> 0, true);
    });
  }

  let leafCursor = 0;
  for (const t of typeOrder.all) {
    const { order: nOrder } = typeDirs.get(t);
    for (const n of nOrder.all) {
      const { order: lOrder, node } = langDirs.get(`${t}\0${n}`);
      node.view.setUint16(12, lOrder.named.length, true);
      node.view.setUint16(14, lOrder.numeric.length, true);
      lOrder.all.forEach((lang, idx) => {
        const leafItem = leaves[leafCursor++];
        node.view.setUint32(16 + idx * 8, idValue(lang), true);
        node.view.setUint32(20 + idx * 8, leafItem.leaf.start >>> 0, true);
      });
    }
  }

  const rsrcVirtualSize = Math.max(16, cursor);
  const rsrcRawSize = Math.max(512, (rsrcVirtualSize + 511) & ~511);
  const headerSize = 512;
  const file = new Uint8Array(headerSize + rsrcRawSize);
  const fv = new DataView(file.buffer);

  fv.setUint16(0, 0x5a4d, true);
  const pe = 0x80;
  fv.setUint32(0x3c, pe, true);
  fv.setUint32(pe, 0x00004550, true);
  fv.setUint16(pe + 4, 0x014c, true);
  fv.setUint16(pe + 6, 1, true);
  fv.setUint16(pe + 20, 224, true);

  const opt = pe + 24;
  fv.setUint16(opt, 0x010b, true);
  fv.setUint32(opt + 92, 16, true);
  fv.setUint32(opt + 96 + 2 * 8, rsrcSectionRva, true);
  fv.setUint32(opt + 100 + 2 * 8, rsrcVirtualSize, true);

  const sec = opt + 224;
  file.set(asciiBytes(".rsrc"), sec);
  fv.setUint32(sec + 8, rsrcVirtualSize, true);
  fv.setUint32(sec + 12, rsrcSectionRva, true);
  fv.setUint32(sec + 16, rsrcRawSize, true);
  fv.setUint32(sec + 20, headerSize, true);
  fv.setUint32(sec + 36, 0x40000040, true);

  let pos = headerSize;
  for (const chunk of chunks) {
    file.set(chunk, pos);
    pos += chunk.length;
  }
  return file;
}

// Build a synthetic 16-bit NE executable with RT_NAMETABLE (type 15) custom resource names.
function buildSyntheticNe16(entries) {
  const nameTableParts = [];
  for (const item of entries) {
    if (!item.typeName && !item.itemName) continue;
    const tBytes = asciiBytes(`${item.typeName ?? ""}\0`);
    const nBytes = asciiBytes(`${item.itemName ?? ""}\0`);
    const recLen = 7 + tBytes.length + nBytes.length;
    const rec = new Uint8Array(recLen);
    const rv = new DataView(rec.buffer);
    rv.setUint16(0, recLen, true);
    rv.setUint16(2, 0x8000 | item.typeNum, true);
    rv.setUint16(4, 0x8000 | item.itemNum, true);
    rec.set(tBytes, 7);
    rec.set(nBytes, 7 + tBytes.length);
    nameTableParts.push(rec);
  }
  nameTableParts.push(new Uint8Array(2));
  const nameTableBytes = new Uint8Array(nameTableParts.reduce((sum, p) => sum + p.length, 0));
  let ntPos = 0;
  for (const part of nameTableParts) {
    nameTableBytes.set(part, ntPos);
    ntPos += part.length;
  }

  const allItems = [
    ...entries,
    { typeNum: 15, itemNum: 1, bytes: nameTableBytes },
  ];
  const byType = new Map();
  for (const item of allItems) {
    if (!byType.has(item.typeNum)) byType.set(item.typeNum, []);
    byType.get(item.typeNum).push(item);
  }

  const shift = 4;
  const align16 = n => (n + 15) & ~15;
  const ne = 0x40;
  const rsrcRel = 0x40;
  const tableStart = ne + rsrcRel;

  let tableBytes = 2;
  for (const list of byType.values()) {
    tableBytes += 8 + list.length * 12;
  }
  tableBytes += 2;
  const residentStart = tableStart + tableBytes;
  let dataCursor = align16(residentStart + 16);

  const placements = new Map();
  for (const item of allItems) {
    const padded = Math.max(16, align16(item.bytes.length));
    placements.set(item, { offset: dataCursor, padded });
    dataCursor += padded;
  }

  const out = new Uint8Array(dataCursor);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0x5a4d, true);
  view.setUint32(0x3c, ne, true);
  view.setUint16(ne, 0x454e, true);
  view.setUint16(ne + 0x24, rsrcRel, true);
  view.setUint16(ne + 0x26, residentStart - ne, true);

  let pos = tableStart;
  view.setUint16(pos, shift, true);
  pos += 2;
  for (const [typeNum, list] of byType) {
    view.setUint16(pos, 0x8000 | typeNum, true);
    view.setUint16(pos + 2, list.length, true);
    pos += 8;
    for (const item of list) {
      const place = placements.get(item);
      view.setUint16(pos, place.offset >>> shift, true);
      view.setUint16(pos + 2, place.padded >>> shift, true);
      view.setUint16(pos + 6, 0x8000 | item.itemNum, true);
      pos += 12;
      out.set(item.bytes, place.offset);
    }
  }
  view.setUint16(pos, 0, true);
  return out;
}

// Build a native Petz 5 SPR resource (with per-frame 4-byte total length prefix).
function buildSprResource(sequences) {
  const encodedSeqs = sequences.map(seq => {
    const nameBytes = asciiBytes(seq.name ?? "");
    const nameHeader = nameBytes.length === 0
      ? Uint8Array.of(0)
      : Uint8Array.from([nameBytes.length, ...nameBytes, 0]);

    const records = new Uint8Array(seq.frames.length * 24);
    const recView = new DataView(records.buffer);
    const payloadParts = [];
    let payloadLength = 0;
    let rawArea = 0;

    seq.frames.forEach((frame, idx) => {
      const at = idx * 24;
      recView.setInt16(at, frame.x ?? 0, true);
      recView.setInt16(at + 2, frame.y ?? 0, true);
      recView.setUint16(at + 8, frame.height, true);
      recView.setUint16(at + 10, frame.width, true);
      recView.setUint32(at + 12, payloadLength, true);
      recView.setUint32(at + 16, rawArea, true);
      recView.setUint32(at + 20, frame.encoding, true);

      if (frame.encoding !== 5 && frame.width > 0 && frame.height > 0) {
        const stream = new Uint8Array(4 + frame.runs.length);
        new DataView(stream.buffer).setUint32(0, stream.length, true);
        stream.set(frame.runs, 4);
        payloadParts.push(stream);
        payloadLength += stream.length;
        rawArea += frame.width * frame.height;
      }
    });

    const seqBuf = new Uint8Array(nameHeader.length + 8 + records.length + 4 + payloadLength);
    const sv = new DataView(seqBuf.buffer);
    let pos = 0;
    seqBuf.set(nameHeader, pos);
    pos += nameHeader.length;
    sv.setUint32(pos, seq.bits ?? 8, true);
    sv.setUint32(pos + 4, seq.frames.length, true);
    pos += 8;
    seqBuf.set(records, pos);
    pos += records.length;
    sv.setUint32(pos, payloadLength, true);
    pos += 4;
    for (const part of payloadParts) {
      seqBuf.set(part, pos);
      pos += part.length;
    }
    return seqBuf;
  });

  const dirSize = 4 + encodedSeqs.length * 4;
  const totalBody = encodedSeqs.reduce((sum, s) => sum + s.length, 0);
  const out = new Uint8Array(dirSize + totalBody);
  const view = new DataView(out.buffer);
  view.setUint32(0, encodedSeqs.length, true);
  let rel = 0;
  encodedSeqs.forEach((seq, idx) => {
    view.setUint32(4 + idx * 4, rel, true);
    out.set(seq, dirSize + rel);
    rel += seq.length;
  });
  return out;
}

// Build a legacy Petz FLH + bottom-up FLM filmstrip pair.
function buildFlhFlmPair(frames) {
  const flh = new Uint8Array(12 + frames.length * 40);
  const hv = new DataView(flh.buffer);
  hv.setUint32(0, 101, true);
  hv.setUint16(4, frames.length, true);

  let maxW = 0, maxH = 0, flmSize = 0;
  const meta = frames.map(frame => {
    const stride = (frame.width + 3) & ~3;
    const offset = flmSize;
    flmSize += stride * frame.height;
    maxW = Math.max(maxW, frame.width);
    maxH = Math.max(maxH, frame.height);
    return { stride, offset };
  });
  hv.setUint16(6, maxW, true);
  hv.setUint16(8, maxH, true);

  const flm = new Uint8Array(flmSize).fill(253);
  frames.forEach((frame, idx) => {
    const rec = 12 + idx * 40;
    const left = frame.x ?? 0;
    const top = frame.y ?? 0;
    hv.setInt16(rec, left, true);
    hv.setInt16(rec + 2, top, true);
    hv.setInt16(rec + 4, left + frame.width, true);
    hv.setInt16(rec + 6, top + frame.height, true);
    const nameBytes = asciiBytes((frame.name ?? "").slice(0, 15));
    flh.set(nameBytes, rec + 16);
    hv.setUint32(rec + 32, frame.endGroup ? 4 : 0, true);
    hv.setUint32(rec + 36, meta[idx].offset, true);

    // FLM stores rows bottom-up: y = 0 in frame.rows (top visual row) goes to height - 1.
    for (let y = 0; y < frame.height; y++) {
      const dst = meta[idx].offset + (frame.height - 1 - y) * meta[idx].stride;
      for (let x = 0; x < frame.width; x++) {
        flm[dst + x] = frame.rows[y][x];
      }
    }
  });

  return { flh, flm };
}

// Build a v14 or v15 0xc66 BHD directory and per-clip BDT resources.
function buildBallzBhdAndBdts({
  version = 15,
  ballCount,
  sizes,
  groups,
  signature = NATIVE_RAW_FRAME_SIGNATURE,
}) {
  const sigBytes = asciiBytes(`${signature}\0`);
  const bdtByClip = new Map();
  const groupEnds = [];
  const allOffsets = [];
  let cumulativeFrames = 0;

  groups.forEach((frames, clipIndex) => {
    if (!frames || frames.length === 0) {
      groupEnds.push(cumulativeFrames);
      return;
    }
    const frameChunks = [];
    let cursor = 6 + sigBytes.length;
    for (const frame of frames) {
      allOffsets.push(cursor);
      const changes = frame.changes ?? [];
      const buf = new Uint8Array(14 + ballCount * 10 + 2 + changes.length * 4);
      const fv = new DataView(buf.buffer);
      for (let b = 0; b < 6; b++) fv.setInt16(b * 2, frame.bounds?.[b] ?? (b < 3 ? -40 : 40), true);
      fv.setUint16(12, 0, true);
      for (let i = 0; i < ballCount; i++) {
        const pt = frame.points[i] ?? [0, 0, 0];
        const rot = frame.rotations?.[i] ?? [0, 0, 0];
        const base = 14 + i * 10;
        fv.setInt16(base, pt[0], true);
        fv.setInt16(base + 2, pt[1], true);
        fv.setInt16(base + 4, pt[2], true);
        fv.setInt8(base + 6, rot[0]);
        fv.setInt8(base + 7, rot[1]);
        fv.setInt8(base + 8, rot[2]);
        fv.setUint8(base + 9, 0);
      }
      const trailer = 14 + ballCount * 10;
      fv.setInt16(trailer, changes.length, true);
      changes.forEach(([ball, delta], cIdx) => {
        fv.setInt16(trailer + 2 + cIdx * 4, ball, true);
        fv.setInt16(trailer + 4 + cIdx * 4, delta, true);
      });
      frameChunks.push(buf);
      cursor += buf.length;
      cumulativeFrames++;
    }
    groupEnds.push(cumulativeFrames);

    const bdt = new Uint8Array(cursor);
    const bv = new DataView(bdt.buffer);
    bv.setUint32(0, cursor, true);
    bv.setUint16(4, version, true);
    bdt.set(sigBytes, 6);
    let pos = 6 + sigBytes.length;
    for (const chunk of frameChunks) {
      bdt.set(chunk, pos);
      pos += chunk.length;
    }
    bdtByClip.set(clipIndex, bdt);
  });

  const frameTableOffset = 0xc66;
  const bhd = new Uint8Array(frameTableOffset + allOffsets.length * 4);
  const hv = new DataView(bhd.buffer);
  hv.setUint16(0, frameTableOffset, true);
  hv.setUint16(2, 14, true);
  hv.setUint16(4, version, true);
  hv.setUint16(6, ballCount, true);
  hv.setUint32(12, cumulativeFrames, true);
  for (let b = 0; b < 6; b++) hv.setInt16(20 + b * 2, b < 3 ? -50 : 50, true);
  for (let i = 0; i < ballCount; i++) hv.setInt16(38 + i * 2, sizes[i] ?? 20, true);
  hv.setUint16(0xac, groupEnds.length, true);
  groupEnds.forEach((end, idx) => hv.setUint16(0xae + idx * 2, end, true));
  allOffsets.forEach((off, idx) => hv.setUint32(frameTableOffset + idx * 4, off, true));

  return { bhd, bdtByClip };
}

function makeFakePetSaveBytes(version = 0x0acb0003) {
  const bytes = new Uint8Array(0x340);
  new DataView(bytes.buffer).setUint32(0x318, version, true);
  return bytes;
}

test("isPetzToyBytes recognizes .toy filenames and PE32 or NE toy modules while rejecting .pet saves and non-toy modules", () => {
  const spr = buildSprResource([{
    name: "IDLE",
    frames: [{ x: 0, y: 0, width: 2, height: 2, encoding: 1, runs: Uint8Array.of(4, 10, 10, 10, 10) }],
  }]);
  const pe2dToy = buildSyntheticPe32([
    { type: "SPR", name: "BALL_Y1", bytes: spr },
    { type: "10", name: "1003", bytes: buildItemRecord1003(10025) },
  ]);

  const { flh, flm } = buildFlhFlmPair([
    { name: "SPIN", width: 2, height: 2, rows: [[10, 253], [253, 20]], endGroup: true },
  ]);
  const neToy = buildSyntheticNe16([
    { typeNum: 300, typeName: "FLH", itemNum: 1, itemName: "TOY1", bytes: flh },
    { typeNum: 301, typeName: "FLM", itemNum: 1, itemName: "TOY1", bytes: flm },
  ]);

  const { bhd, bdtByClip } = buildBallzBhdAndBdts({
    version: 14,
    ballCount: 2,
    sizes: [24, 18],
    groups: [[{ points: [[-10, 0, 0], [10, 0, 0]] }]],
  });
  const pe3dToy = buildSyntheticPe32([
    { type: "LNZ", name: "BALL_A1", bytes: asciiBytes("[Ballz Info]\r\n35 244 0 0 2 0 -1 -1\r\n45 244 0 0 2 0 -1 -1\r\n") },
    { type: "BHD", name: "BALL_A1", bytes: bhd },
    { type: "BDT", name: "BALL_A10", bytes: bdtByClip.get(0) },
  ]);

  assert.equal(isPetzToyBytes(pe2dToy, "Yarn Ball.TOY"), true);
  assert.equal(isPetzToyBytes(pe2dToy, ""), true);
  assert.equal(isPetzToyBytes(pe2dToy, "mystery.bin"), true);
  assert.equal(isPetzToyBytes(neToy, ""), true);
  assert.equal(isPetzToyBytes(pe3dToy, ""), true);
  assert.equal(isPetzToyBytes(Uint8Array.of(1, 2, 3, 4), "custom.toy"), true);

  // Saved pets must never be classified as .toy files, even with a .toy extension.
  assert.equal(isPetzToyBytes(makeFakePetSaveBytes(0x0acb0003), "saved.pet"), false);
  assert.equal(isPetzToyBytes(makeFakePetSaveBytes(0x0acb0003), "renamed.toy"), false);
  assert.equal(isPetzToyBytes(makeFakePetSaveBytes(0x0acb0002), "petz4.toy"), false);

  // Breed and clothing PE32 modules are rejected.
  const breedLnzRows = Array.from({ length: 67 }, () => "35 244 0 0 2 0 -1 -1").join("\r\n");
  const breedPe = buildSyntheticPe32([
    { type: "LNZ", name: "CA", bytes: asciiBytes(`[Species]\r\n1\r\n[Ballz Info]\r\n${breedLnzRows}\r\n`) },
    { type: "10", name: "1003", bytes: buildItemRecord1003(101) },
  ]);
  const clothesPe = buildSyntheticPe32([
    { type: "CLZ", name: "HAT", bytes: asciiBytes("[Clothes]\r\n") },
    { type: "SPR", name: "HAT_AWAY", bytes: spr },
    { type: "10", name: "1003", bytes: buildItemRecord1003(15010) },
  ]);
  assert.equal(isPetzToyBytes(breedPe, ""), false);
  assert.equal(isPetzToyBytes(breedPe, "Calico.cat"), false);
  assert.equal(isPetzToyBytes(clothesPe, ""), false);
  assert.equal(isPetzToyBytes(clothesPe, "Hat.clo"), false);
  assert.equal(isPetzToyBytes(asciiBytes("[General]\r\nName=Test\r\n"), "config.ini"), false);
  assert.equal(isPetzToyBytes(new Uint8Array(0), "empty.toy"), false);
  assert.equal(isPetzToyBytes(null, "missing.toy"), false);
});

test("listCatalog lists sorted stock breeds and deduplicated 2D and 3D bundled toys across all packets", async () => {
  const spr = buildSprResource([{
    name: "IDLE",
    frames: [{ x: 0, y: 0, width: 2, height: 2, encoding: 1, runs: Uint8Array.of(4, 10, 10, 10, 10) }],
  }]);
  const { bhd, bdtByClip } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 2,
    sizes: [20, 20],
    groups: [[{ points: [[-8, 0, 0], [8, 0, 0]] }]],
  });
  const toyLnz = asciiBytes("[Ballz Info]\r\n10 244 0 0 2 0 -1 -1\r\n20 244 0 0 2 0 -1 -1\r\n");

  const payload = {
    breeds: [
      { breedId: "dog-scottie", species: "dog", modules: [{ container: "Dogz/Scottie.dog", resources: [] }] },
      { breedId: "cat-calico", species: "cat", modules: [{ container: "Catz/Calico.cat", resources: [] }] },
      { breedId: "dog-pig", species: "dog", modules: [{ container: "Dogz/Pig.dog", resources: [] }] },
      { breedId: "cat-bunny", species: "cat", modules: [{ container: "Catz/Bunny.cat", resources: [] }] },
    ],
    adoptionToys: {
      modules: [
        {
          container: "Petz 5 Rez.dll",
          resources: [
            { type: "LNZ", name: "BONE", encoded: toyLnz },
            { type: "BHD", name: "BONE", encoded: bhd },
            { type: "BDT", name: "BONE0", encoded: bdtByClip.get(0) },
          ],
        },
        {
          container: "Toyz/Bone.toy",
          resources: [{ type: "SPR", name: "BONE_AWAY", encoded: spr }],
        },
        {
          container: "Toyz/Auto-Rolling Ball.toy",
          resources: [
            { type: "LNZ", name: "BALL_A1", encoded: toyLnz },
            { type: "BHD", name: "BALL_A1", encoded: bhd },
            { type: "BDT", name: "BALL_A10", encoded: bdtByClip.get(0) },
          ],
        },
        {
          container: "Toyz/Cheese.toy",
          resources: [{ type: "SPR", name: "CHES", encoded: spr }],
        },
      ],
    },
    familyToys: {
      modules: [
        // Music Box carries dog dance BHD/BDT without a toy LNZ, so it must stay a 2D sprite toy.
        {
          container: "Toyz/Music Box.toy",
          resources: [
            { type: "SPR", name: "MBOX_H1", encoded: spr },
            { type: "BHD", name: "_DOG_MBOX_H1", encoded: bhd },
            { type: "BDT", name: "_DOG_MBOX_H10", encoded: bdtByClip.get(0) },
          ],
        },
      ],
    },
    case: {
      modules: [
        {
          container: "Toyz/Cheese.toy",
          resources: [{ type: "SPR", name: "CHES_AWAY", encoded: spr }],
        },
        {
          container: "Toyz/Grooming Brush.toy",
          resources: [{ type: "SPR", name: "BRSH_AWAY", encoded: spr }],
        },
      ],
    },
    enchantedBox: {
      modules: [
        {
          container: "Toyz/Enchanted Box.toy",
          resources: [{ type: "SPR", name: "JACK_X1", encoded: spr }],
        },
      ],
    },
  };

  const adapter = createPetzCatalogAdapter({
    ensureBundle: async () => ({ bundle: {}, payload }),
    attachRows: async () => {},
    ensurePalette: async () => makeTestPalette(),
    ensureSpeciesLibrary: async () => ({}),
    addPetSession: async () => ({}),
  });

  const catalog = await adapter.listCatalog();
  assert.deepEqual(catalog.breeds, [
    { id: "cat-bunny", label: "Bunny", species: "cat" },
    { id: "cat-calico", label: "Calico", species: "cat" },
    { id: "dog-pig", label: "Pig", species: "dog" },
    { id: "dog-scottie", label: "Scottie", species: "dog" },
  ]);

  assert.deepEqual(catalog.toys, [
    { id: "Toyz/Auto-Rolling Ball.toy", label: "Auto-Rolling Ball", category: "adoption", is3d: true },
    { id: "Toyz/Bone.toy", label: "Bone", category: "adoption", is3d: true },
    { id: "Toyz/Cheese.toy", label: "Cheese", category: "adoption", is3d: false },
    { id: "Toyz/Enchanted Box.toy", label: "Enchanted Box", category: "nursery", is3d: false },
    { id: "Toyz/Grooming Brush.toy", label: "Grooming Brush", category: "case", is3d: false },
    { id: "Toyz/Music Box.toy", label: "Music Box", category: "family", is3d: false },
  ]);
});

test("addStockBreed resolves LNZ inheritance, variation seeds, [Head Shot], Bunny extra looks, and renders cropped RGBA shots", async () => {
  const palette = makeTestPalette();
  const furBmp = buildBmp8(16, 16, palette, (x, y) => 10 + ((x + y) % 8));
  const breedModuleBytes = buildSyntheticPe32([{ type: "BMP", name: "FUR1", bytes: furBmp }]);

  const sizes = new Array(67).fill(18);
  sizes[3] = 32;
  sizes[6] = 34;
  sizes[24] = 30;
  const makePose = shiftY => Array.from({ length: 67 }, (_, idx) => {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    return [col * 6 - 21, row * 5 - 18 + shiftY, (idx % 3) * 4];
  });

  const groups = Array.from({ length: 92 }, () => []);
  groups[0] = [{ points: makePose(0) }];
  groups[91] = [{ points: makePose(0) }, { points: makePose(-4) }];
  const { bhd: catBhd, bdtByClip: catBdts } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 67,
    sizes,
    groups,
  });

  const masterBalls = Array.from({ length: 67 }, () => "35 244 0 1 2 0 -1 0").join("\r\n");
  const catMasterLnz = asciiBytes([
    "[Species]",
    "1",
    "[Default Scales]",
    "180",
    "180",
    "[Eyes]",
    "15 16",
    "32 33",
    "[256 Eyelid Color]",
    "244",
    "[Key Balls]",
    "24",
    "6",
    "24",
    "25",
    "26",
    "27",
    "28",
    "0",
    "3",
    "[Ballz Info]",
    masterBalls,
    "[Linez]",
    "3 6 0 -1 244 244 100 100",
    "6 24 0 -1 244 244 100 100",
    "",
  ].join("\r\n"));

  const calicoAdultLnz = asciiBytes([
    "[Default Linez File]",
    "\\ptzfiles\\cat\\catmaster.lnz",
    "[Little one]",
    "\\ptzfiles\\cat\\cakit.lnz",
    "[Texture List]",
    "\\art\\textures\\fur1.bmp 1",
    "[Head Shot]",
    "0",
    "42",
    "-3",
    "1",
    "-24",
    "0",
    "0",
    "22 22",
    "14 14",
    "0 0",
    "[Color Info Override]",
    "#2",
    "6 45",
    "#1",
    "6 85",
    "##",
    "[Adjust Clothing]",
    "Hat 5 -12 3 1.25",
    "",
  ].join("\r\n"));

  const calicoKitLnz = asciiBytes([
    "[Default Linez File]",
    "\\ptzfiles\\cat\\ca.lnz",
    "[Default Scales]",
    "110",
    "120",
    "[Adjust Clothing]",
    "Hat 2 -6 1 0.85",
    "",
  ].join("\r\n"));

  const makeBunnyProfile = ballColor => asciiBytes([
    "[Species]",
    "1",
    "[Little one]",
    "X",
    "[Eyes]",
    "15 16",
    "32 33",
    "[256 Eyelid Color]",
    "244 0",
    "[Texture List]",
    "\\art\\textures\\fur1.bmp 1",
    "[Ballz Info]",
    Array.from({ length: 67 }, () => `${ballColor} 244 0 1 2 0 -1 0`).join("\r\n"),
    "[Paint Ballz]",
    "6 30 0 0 1 45 -1 0 -1 -1 -1 1",
    "[Add Ball]",
    "24 0 -12 0 45 244 0 1 -1 2 14 11 0 0 -1",
    "",
  ].join("\r\n"));

  const bunnyBmp = buildBmp8(16, 16, palette);
  // Set colorsUsed at offset 46 to 255 as authoredPalette in native-bunny-looks.js expects.
  new DataView(bunnyBmp.buffer).setUint32(46, 255, true);
  const paletteBmp = buildBmp8(1, 1, palette);

  const defaultCatLabel = "Stock Cat";
  const customCatLabel = "Custom Stock Cat";
  const defaultBunnyLabel = "Stock Bunny";
  const sharedRezModule = {
    container: "Catz 5 Rez.dll",
    resources: [
      { type: "BHD", name: "CAT", encoded: catBhd },
      { type: "BDT", name: "CAT0", encoded: catBdts.get(0) },
      { type: "BDT", name: "CAT91", encoded: catBdts.get(91) },
      { type: "LNZ", name: "CATMASTER", encoded: catMasterLnz },
    ],
  };

  const payload = {
    palette: {
      resources: [{ type: "BMP", name: "PALETTE", encoded: paletteBmp }],
    },
    bunnyLooks: {
      resources: [
        { type: "BMP", name: "TERRYPINK", encoded: bunnyBmp },
        { type: "BMP", name: "BUNNYBROWN2", encoded: bunnyBmp },
        { type: "BMP", name: "BUNNYTAN", encoded: bunnyBmp },
        { type: "BMP", name: "BUNNYGREY", encoded: bunnyBmp },
      ],
    },
    breeds: [
      {
        breedId: "cat-calico",
        species: "cat",
        textures: [{ index: 0, name: "FUR1", type: "BMP", mode: 1 }],
        lnz: { entry: "CA.lnz", entries: ["CA.lnz"] },
        breedModule: { encoded: breedModuleBytes },
        modules: [
          {
            container: "Catz/Calico.cat",
            resources: [
              { type: "LNZ", name: "CA", encoded: calicoAdultLnz },
              { type: "LNZ", name: "CAKIT", encoded: calicoKitLnz },
              { type: "BMP", name: "FUR1", encoded: furBmp },
              { type: "6", name: "63", encoded: buildWin32StringBlock63({ 1000: defaultCatLabel, 1001: "Calico", 1004: "Calico" }) },
            ],
          },
          sharedRezModule,
          { container: "Petz 5 Rez.dll", resources: [] },
        ],
      },
      {
        breedId: "cat-bunny",
        species: "cat",
        textures: [{ index: 0, name: "FUR1", type: "BMP", mode: 1 }],
        lnz: { entry: "BN.lnz", entries: ["BN.lnz"] },
        breedModule: { encoded: breedModuleBytes },
        modules: [
          {
            container: "Catz/Bunny.cat",
            resources: [
              { type: "LNZ", name: "BN", encoded: makeBunnyProfile(245) },
              { type: "LNZ", name: "BUNNYALBINO", encoded: makeBunnyProfile(15) },
              { type: "LNZ", name: "BUNNYBROWN", encoded: makeBunnyProfile(45) },
              { type: "LNZ", name: "BUNNYPINK", encoded: makeBunnyProfile(85) },
              { type: "BMP", name: "FUR1", encoded: furBmp },
              { type: "6", name: "63", encoded: buildWin32StringBlock63({ 1000: defaultBunnyLabel, 1001: "Bunny", 1004: "Bunny" }) },
            ],
          },
          sharedRezModule,
          { container: "Petz 5 Rez.dll", resources: [] },
        ],
      },
    ],
  };

  const capturedAppearances = [];
  const libraryMap = new Map([
    ["BHD:CAT", catBhd],
    ["BDT:CAT0", catBdts.get(0)],
    ["BDT:CAT91", catBdts.get(91)],
    ["LNZ:CATMASTER", catMasterLnz],
  ]);
  const directory = decodeRawFrameDirectory(catBhd);

  async function realAddPetSession(petId, appearance, _hexOptions, onLoading) {
    capturedAppearances.push(appearance);
    onLoading();
    const models = createPreviewModels(request => ({
      ready: true,
      module: breedModuleBytes,
      resources: request.resources.map(({ type, name }) => ({
        type,
        name,
        bytes: type === "BMP"
          ? [furBmp]
          : [null, libraryMap.get(`${type.toUpperCase()}:${name.toUpperCase()}`)],
      })),
    }), {
      missingTextures: "undrawn",
      looseTextures: true,
      loose: true,
      defaultPalette: palette,
    });

    const breed = { id: "cat-calico", species: appearance.species, container: "Catz/Calico.cat" };
    const defaultClip = CURATED_CLIPS.cat[0].clip;
    const loaded = await models.load({ ...appearance, breed, animation: defaultClip });
    const preparedClip = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
      attachments: true,
      projections: true,
      moves: true,
      head: true,
      extensions: true,
      legs: true,
      ears: true,
      feet: true,
      sizes: true,
      scales: true,
      ageAnatomy: true,
      age: appearance.age,
      fatness: appearance.fatness,
      retainUnscaledFrames: true,
      allowInactiveProjections: true,
    });
    const textureSources = new Map();
    for (const [idx, tile] of loaded.textureSources) {
      textureSources.set(idx, {
        width: tile.width,
        height: tile.height,
        indices: tile.indices,
        remaps: tile.remaps,
        transparentIndex: null,
      });
    }
    const session = {
      petId,
      name: appearance.name,
      species: appearance.species,
      breedName: appearance.breedName,
      headShot: appearance.headShot,
      presets: CURATED_CLIPS.cat,
      clips: [{ clip: 0, frames: 1 }, { clip: 91, frames: 2 }],
      notices: [],
      lastRender: null,
      standingLoops: () => new Set([0, 91]),
      async render(options = {}) {
        const rendered = renderPreparedClip({
          preparedClip,
          textureSources,
          species: appearance.species,
          headShot: appearance.headShot,
          furSeed: appearance.furSeed,
          options: { ...options, raw: true },
        });
        session.lastRender = rendered;
        return rendered;
      },
    };
    assert.equal(directory.ballCount, 67);
    return session;
  }

  let loadingCount = 0;
  const adapter = createPetzCatalogAdapter({
    ensureBundle: async () => ({ bundle: {}, payload }),
    attachRows: async () => {},
    ensurePalette: async () => palette,
    ensureSpeciesLibrary: async () => ({}),
    addPetSession: realAddPetSession,
  });

  const sessionA = await adapter.addStockBreed(1, { breedId: "cat-calico", seed: 1 }, {}, () => { loadingCount++; });
  const sessionB = await adapter.addStockBreed(2, { breedId: "Calico", seed: 2, name: customCatLabel });
  const bunnySession = await adapter.addStockBreed(3, { breedId: "cat-bunny", seed: 7 });

  assert.equal(loadingCount, 1);
  assert.equal(sessionA.game, "petz");
  assert.equal(sessionA.kind, "breed");
  assert.equal(sessionA.is3d, true);
  assert.equal(sessionA.supportsHex, true);
  assert.equal(sessionA.supportsClothes, false);
  assert.equal(sessionA.name, defaultCatLabel);
  assert.equal(sessionB.name, customCatLabel);
  assert.equal(sessionA.headShot.source, "definition");
  assert.equal(sessionA.headShot.actorRotation.yaw, 42);
  assert.ok(!/\[Default Linez File\]/i.test(capturedAppearances[0].adult));
  assert.ok(!/\[Default Linez File\]/i.test(capturedAppearances[0].juvenile));
  assert.match(capturedAppearances[0].juvenile, /110/);
  assert.notEqual(capturedAppearances[0].adult, capturedAppearances[1].adult);
  assert.deepEqual(capturedAppearances[0].adjustClothing.adult[8], {
    active: true,
    x: 5,
    y: -12,
    z: 3,
    scale: 1.25,
  });
  assert.deepEqual(capturedAppearances[0].adjustClothing.juvenile[8], {
    active: true,
    x: 2,
    y: -6,
    z: 1,
    scale: 0.85,
  });

  assert.equal(bunnySession.name, defaultBunnyLabel);
  assert.equal(bunnySession.kind, "breed");
  assert.equal(bunnySession.is3d, true);

  const rendered = await sessionA.render({ clip: 91, motion: "still" });
  assert.equal(rendered.frameCount, 2);
  assert.equal(rendered.shots.length, 2);
  assert.ok(rendered.shots[0].width > 10 && rendered.shots[0].height > 10);
  assert.ok(rendered.shots[0].rgba instanceof Uint8ClampedArray);
  assert.ok(rendered.shots[0].shadow.rx >= 24);
});

test("2D bundled SPR and uploaded PE32 and NE FLH/FLM toys decode cropped RGBA shots, transparent indices, clips, and frame schedules", async () => {
  const palette = makeTestPalette();
  // Frame 0: 4x3 with a 1-pixel transparent margin on left/top (x=10, y=20 -> cropped 3x2 at origin 11, 21).
  const frame0Runs = Uint8Array.of(
    0x80 | 4,
    0x80 | 1, 3, 10, 20, 35,
    0x80 | 1, 3, 20, 35, 253,
  );
  // Frame 1: mode 4 PackBits repeat run of index 45 (3x2 at x=14, y=22).
  const frame1Runs = Uint8Array.of(0x80 | 6, 45);

  const mainSpr = buildSprResource([
    {
      name: "BOUNCE",
      frames: [
        { x: 10, y: 20, width: 4, height: 3, encoding: 1, runs: frame0Runs },
        { x: 14, y: 22, width: 3, height: 2, encoding: 4, runs: frame1Runs },
      ],
    },
    {
      name: "GLOW",
      frames: [
        // Mode 3 translucent 24-bit BGR (op = 2 -> alpha 170, run = 2, BGR = [30, 120, 240]).
        { x: 5, y: 8, width: 2, height: 1, encoding: 3, runs: Uint8Array.of((2 << 6) | 2, 30, 120, 240, 30, 120, 240) },
      ],
    },
  ]);
  const awaySpr = buildSprResource([{
    name: "IDLE",
    frames: [{ x: 0, y: 0, width: 2, height: 2, encoding: 4, runs: Uint8Array.of(0x80 | 4, 10) }],
  }]);

  const payload = {
    adoptionToys: {
      modules: [{
        container: "Toyz/Yarn Ball.toy",
        resources: [
          { type: "SPR", name: "BALL_Y1_AWAY", encoded: awaySpr },
          { type: "SPR", name: "BALL_Y1", encoded: mainSpr },
        ],
      }],
    },
  };

  const adapter = createPetzCatalogAdapter({
    ensureBundle: async () => ({ bundle: {}, payload }),
    attachRows: async () => {},
    ensurePalette: async () => palette,
    ensureSpeciesLibrary: async () => ({}),
    addPetSession: async () => ({}),
  });

  const bundled = await adapter.addBundledToy(10, { toyId: "Toyz/Yarn Ball.toy" });
  assert.equal(bundled.petId, 10);
  assert.equal(bundled.game, "petz");
  assert.equal(bundled.kind, "toy");
  assert.equal(bundled.is3d, false);
  assert.equal(bundled.supportsHex, false);
  assert.equal(bundled.supportsClothes, false);
  assert.equal(bundled.species, "petz toy");
  assert.equal(bundled.name, "Yarn Ball");
  assert.equal(bundled.clips.length, 3);
  // Main non-_AWAY sprite sequences appear ahead of the _AWAY shelf sequence.
  assert.equal(bundled.clips[0].label, "Bounce");
  assert.equal(bundled.clips[1].label, "Glow");
  assert.match(bundled.clips[2].label, /Shelf/);
  assert.equal(bundled.standingLoops().size, 0);

  const bounceRender = await bundled.render({ clip: 0 });
  assert.equal(bundled.lastRender, bounceRender);
  assert.equal(bounceRender.frameCount, 2);
  assert.equal(bounceRender.shots[0].width, 3);
  assert.equal(bounceRender.shots[0].height, 2);
  assert.deepEqual(bounceRender.shots[0].origin, { x: 11, y: 21 });
  // Top-left pixel of cropped shot 0 is palette[10] (#cc2222), bottom-right is transparent (index 253).
  assert.deepEqual([...bounceRender.shots[0].rgba.slice(0, 4)], [0xcc, 0x22, 0x22, 255]);
  assert.equal(bounceRender.shots[0].rgba[bounceRender.shots[0].rgba.length - 1], 0);
  assert.ok(bounceRender.shots[0].shadow && bounceRender.shots[0].shadow.rx >= 12);
  assert.deepEqual(bounceRender.bounds, { left: 11, top: 21, right: 17, bottom: 24 });
  assert.equal(bounceRender.width, 6);
  assert.equal(bounceRender.height, 3);

  // Sub-range and frame cycling via buildFrameSchedule.
  const cycled = await bundled.render({ clip: 0, start: 0, end: 2, motion: "sway", maxFrames: 6 });
  assert.equal(cycled.frameCount, 6);
  assert.equal(cycled.cycles, 3);

  // Mode 3 translucent sequence preserves partial alpha.
  const glowRender = await bundled.render({ clip: 1 });
  assert.deepEqual([...glowRender.shots[0].rgba.slice(0, 4)], [240, 120, 30, 170]);

  // Uploaded 16-bit NE FLH + bottom-up FLM toy verifies bottom-up scanline inversion and transparent index 253.
  const { flh, flm } = buildFlhFlmPair([{
    name: "WIGGLE",
    x: 4,
    y: 6,
    width: 3,
    height: 2,
    rows: [
      [253, 10, 10],
      [253, 20, 253],
    ],
    endGroup: true,
  }]);
  const uploadedNe = buildSyntheticNe16([
    { typeNum: 300, typeName: "FLH", itemNum: 1, itemName: "MOUSE_T", bytes: flh },
    { typeNum: 301, typeName: "FLM", itemNum: 1, itemName: "MOUSE_T", bytes: flm },
    { typeNum: 6, typeName: "", itemNum: 63, itemName: "", bytes: buildWin16StringBlock63({ 1001: "Catnip Mouse" }) },
  ]);

  const neSession = await adapter.addUploadedToy(11, { bytes: uploadedNe, fileName: "mouse.toy" });
  assert.equal(neSession.name, "Catnip Mouse");
  assert.equal(neSession.is3d, false);
  const neRendered = await neSession.render({ clip: 0 });
  assert.equal(neRendered.shots[0].width, 2);
  assert.equal(neRendered.shots[0].height, 2);
  assert.deepEqual(neRendered.shots[0].origin, { x: 5, y: 6 });
  // Top cropped row has palette[10] (#cc2222), bottom cropped row starts with palette[20] (#22aa44).
  assert.deepEqual([...neRendered.shots[0].rgba.slice(0, 4)], [0xcc, 0x22, 0x22, 255]);
  assert.deepEqual([...neRendered.shots[0].rgba.slice(8, 12)], [0x22, 0xaa, 0x44, 255]);
  assert.equal(neRendered.shots[0].rgba[15], 0);
});

test("3D ballz toys render bundled v15 and uploaded PE32 v14 models across clips, camera angles, and spin motion", async () => {
  const palette = makeTestPalette();
  const purpBmp = buildBmp8(16, 16, palette, (x, y) => 10 + ((x ^ y) % 6));

  // Asymmetric 3-ball v15 model in shared Petz 5 Rez.dll for bundled Toyz/Tug Toy.toy.
  const { bhd: v15Bhd, bdtByClip: v15Bdts } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 3,
    sizes: [26, 20, 16],
    groups: [
      [{ points: [[-22, 0, 0], [0, 0, 0], [26, -8, 6]] }],
      [
        { points: [[-22, -6, 0], [0, 0, 0], [26, 6, 0]] },
        { points: [[-22, 6, 0], [0, 0, 0], [26, -6, 0]] },
      ],
    ],
  });
  const tugsLnz = asciiBytes([
    "[Default Scales]",
    "200",
    "200",
    "[Texture List]",
    "\\art\\textures\\purp.bmp 1",
    "[Ballz Info]",
    "35 244 0 1 2 0 -1 0",
    "45 244 0 0 2 0 -1 0",
    "20 244 0 0 2 0 -1 -1",
    "[Linez]",
    "0 1 1 -1 244 244 90 90",
    "1 2 1 -2 244 244 80 80",
    "",
  ].join("\r\n"));

  const awaySpr = buildSprResource([{
    name: "IDLE",
    frames: [{ x: 0, y: 0, width: 2, height: 2, encoding: 4, runs: Uint8Array.of(0x80 | 4, 10) }],
  }]);

  const payload = {
    adoptionToys: {
      modules: [
        {
          container: "Petz 5 Rez.dll",
          resources: [
            { type: "LNZ", name: "TUGS", encoded: tugsLnz },
            { type: "BHD", name: "TUGS", encoded: v15Bhd },
            { type: "BDT", name: "TUGS0", encoded: v15Bdts.get(0) },
            { type: "BDT", name: "TUGS1", encoded: v15Bdts.get(1) },
            { type: "BMP", name: "PURP", encoded: purpBmp },
          ],
        },
        {
          container: "Toyz/Tug Toy.toy",
          resources: [{ type: "SPR", name: "TUGS_AWAY", encoded: awaySpr }],
        },
      ],
    },
  };

  const adapter = createPetzCatalogAdapter({
    ensureBundle: async () => ({ bundle: {}, payload }),
    attachRows: async () => {},
    ensurePalette: async () => palette,
    ensureSpeciesLibrary: async () => ({}),
    addPetSession: async () => ({}),
  });

  const bundled3d = await adapter.addBundledToy(20, { toyId: "Toyz/Tug Toy.toy" });
  assert.equal(bundled3d.is3d, true);
  assert.equal(bundled3d.kind, "toy");
  assert.equal(bundled3d.game, "petz");
  assert.equal(bundled3d.supportsHex, true);
  assert.equal(bundled3d.hexCapabilities?.textures, true);
  assert.deepEqual(bundled3d.textureNames, ["PURP"]);
  assert.equal(bundled3d.supportsClothes, false);
  assert.deepEqual(bundled3d.clips.map(c => ({ clip: c.clip, frames: c.frames })), [
    { clip: 0, frames: 1 },
    { clip: 1, frames: 2 },
  ]);

  const frontRender = await bundled3d.render({ clip: 0, view: "front", motion: "still" });
  const sideRender = await bundled3d.render({ clip: 0, view: "right", motion: "still" });
  assert.equal(bundled3d.lastRender, sideRender);
  assert.equal(frontRender.frameCount, 1);
  assert.ok(frontRender.shots[0].width > sideRender.shots[0].width);
  assert.ok(frontRender.shots[0].shadow && frontRender.shots[0].shadow.rx >= 16);

  const spinRender = await bundled3d.render({ clip: 0, view: "front", motion: "spin" });
  assert.equal(spinRender.frameCount, 48);
  assert.notEqual(spinRender.shots[0].width, spinRender.shots[12].width);

  const clip1Render = await bundled3d.render({ clip: 1, motion: "still" });
  assert.equal(clip1Render.frameCount, 2);

  // Uploaded PE32 legacy v14 0xc66 3D .toy with [Add Ball], [Paint Ballz], and embedded BMP texture.
  const { bhd: v14Bhd, bdtByClip: v14Bdts } = buildBallzBhdAndBdts({
    version: 14,
    ballCount: 2,
    sizes: [28, 22],
    groups: [[
      { points: [[-16, 0, 0], [16, 0, 0]] },
      { points: [[-16, -4, 4], [16, 4, -4]] },
    ]],
    signature: "PETZ4_TOY_BDT",
  });
  const v14Lnz = asciiBytes([
    "[Default Scales]",
    "190",
    "190",
    "[Texture List]",
    "\\art\\textures\\spot.bmp 1",
    "[Ballz Info]",
    "15 244 0 1 2 0 -1 0",
    "35 244 0 0 2 0 -1 0",
    "[Add Ball]",
    "0 0 -14 0 45 244 0 0 -1 2 14 0 0 -1 -1",
    "[Linez]",
    "0 1 0 -1 244 244 100 100",
    "0 2 0 45 244 244 80 80",
    "[Paint Ballz]",
    "0 35 0 0 1 85 -1 0 -1 -1 -1 1",
    "",
  ].join("\r\n"));

  const uploadedPe3d = buildSyntheticPe32([
    { type: "LNZ", name: "RATTLE", bytes: v14Lnz },
    { type: "BHD", name: "RATTLE", bytes: v14Bhd },
    { type: "BDT", name: "RATTLE0", bytes: v14Bdts.get(0) },
    { type: "BMP", name: "SPOT", bytes: purpBmp },
    { type: "6", name: "63", bytes: buildWin32StringBlock63({ 1001: "Legacy Rattle" }) },
  ]);

  const uploaded3d = await adapter.addUploadedToy(21, { bytes: uploadedPe3d, fileName: "rattle.toy" });
  assert.equal(uploaded3d.is3d, true);
  assert.equal(uploaded3d.name, "Legacy Rattle");
  const swayRender = await uploaded3d.render({ clip: 0, yaw: 16, pitch: -8, roll: 4, motion: "sway", maxFrames: 10 });
  assert.equal(swayRender.frameCount, 10);
  assert.equal(swayRender.cycles, 5);
  assert.ok(swayRender.shots.every(shot => shot.width > 8 && shot.height > 8 && shot.rgba.some(v => v > 0)));
  assert.equal(uploaded3d.lastRender, swayRender);

  // Per-item palettes recolor 3D toy Ballz and Addballz independently, and recolor 2D sprite toys.
  assert.equal(uploaded3d.supportsItemPalette, true);
  assert.equal(uploaded3d.supportsAddballzPalette, true);
  const neonPalette = palette.map((_, idx) => (idx >= 10 && idx < 190 ? "#00eecc" : palette[idx]));
  const goldPalette = palette.map((_, idx) => (idx >= 10 && idx < 190 ? "#ffbb11" : palette[idx]));
  const base3dShot = (await uploaded3d.render({ clip: 0, start: 0, end: 1, view: "front" })).shots[0];
  const neon3dShot = (await uploaded3d.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    itemPaletteId: "pal:neon",
    itemPaletteHex: neonPalette,
  })).shots[0];
  const split3dShot = (await uploaded3d.render({
    clip: 0,
    start: 0,
    end: 1,
    view: "front",
    itemPaletteId: "pal:neon",
    itemPaletteHex: neonPalette,
    addballzPaletteKey: "pal:gold",
    addballzPaletteHex: goldPalette,
  })).shots[0];
  const sameRgba = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  assert.equal(sameRgba(base3dShot.rgba, neon3dShot.rgba), false, "3D toy item palette must recolor base and added balls");
  assert.equal(sameRgba(neon3dShot.rgba, split3dShot.rgba), false, "3D toy Addballz palette must recolor [Add Ball] separately from base Ballz");
});

test("renderPreparedClip supports fine 1/256-turn actorRotation (including tilt), 3-axis headRotation in non-Portrait views, gaze modes, and fine eyelids", async () => {
  const palette = makeTestPalette();
  const furBmp = buildBmp8(16, 16, palette, (x, y) => 10 + ((x + y) % 8));
  const breedModuleBytes = buildSyntheticPe32([{ type: "BMP", name: "FUR1", bytes: furBmp }]);

  const sizes = new Array(67).fill(14);
  sizes[3] = 34;
  sizes[6] = 36;
  sizes[24] = 38;
  sizes[15] = 22;
  sizes[16] = 22;
  sizes[32] = 10;
  sizes[33] = 10;

  // Coherent 3D cat pose with head pivot 24, eyeballs 15/16 on the front of the head, and irises 32/33 directly in front of them.
  const pose = Array.from({ length: 67 }, (_, idx) => {
    if (idx === 3) return [0, 12, 26];
    if (idx === 6) return [0, 8, 0];
    if (idx === 24) return [0, -14, -22];
    if (idx === 25) return [-14, -30, -20];
    if (idx === 26) return [14, -30, -20];
    if (idx === 15) return [-9, -14, -36];
    if (idx === 16) return [9, -14, -36];
    if (idx === 32) return [-9, -14, -42];
    if (idx === 33) return [9, -14, -42];
    return [(idx % 5) * 4 - 8, 22 + (idx % 3) * 4, ((idx % 4) - 1) * 6];
  });

  const { bhd: catBhd, bdtByClip: catBdts } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 67,
    sizes,
    groups: [[{ points: pose }]],
  });

  const ballRows = Array.from({ length: 67 }, (_, idx) => {
    if (idx === 15 || idx === 16) return "245 244 0 0 2 0 -1 -1";
    if (idx === 32 || idx === 33) return "10 244 0 0 -1 0 -1 -1";
    if (idx === 24 || idx === 25 || idx === 26) return "45 244 0 0 2 0 -1 0";
    return "35 244 0 0 2 0 -1 0";
  }).join("\r\n");

  const lnzBytes = asciiBytes([
    "[Species]",
    "1",
    "[Default Scales]",
    "220",
    "220",
    "[Eyes]",
    "15 16",
    "32 33",
    "[256 Eyelid Color]",
    "85 0",
    "[Key Balls]",
    "24",
    "6",
    "24",
    "25",
    "26",
    "15",
    "16",
    "32",
    "33",
    "[Ballz Info]",
    ballRows,
    "[Linez]",
    "3 6 0 -1 244 244 100 100",
    "6 24 0 -1 244 244 100 100",
    "",
  ].join("\r\n"));

  const libraryMap = new Map([
    ["BHD:CAT", catBhd],
    ["BDT:CAT0", catBdts.get(0)],
    ["LNZ:CATMASTER", lnzBytes],
  ]);
  const models = createPreviewModels(request => ({
    ready: true,
    module: breedModuleBytes,
    resources: request.resources.map(({ type, name }) => ({
      type,
      name,
      bytes: type === "BMP"
        ? [furBmp]
        : [null, libraryMap.get(`${type.toUpperCase()}:${name.toUpperCase()}`)],
    })),
  }), {
    missingTextures: "undrawn",
    looseTextures: true,
    loose: true,
    defaultPalette: palette,
  });

  const appearance = {
    species: "cat",
    adult: new TextDecoder().decode(lnzBytes),
    juvenile: new TextDecoder().decode(lnzBytes),
    age: 100,
    fatness: 50,
    furSeed: 1,
    headShot: {
      source: "species",
      frame: 0,
      actorRotation: { yaw: 51, pitch: 0, roll: 0, tilt: 0 },
      headRotation: [-51, 0, 0],
      eyelids: { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 },
      gaze: { mode: 2 },
    },
  };
  const loaded = await models.load({
    ...appearance,
    breed: { id: "cat-calico", species: "cat", container: "Catz/Calico.cat" },
    animation: 0,
  });
  const preparedClip = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
    attachments: true,
    projections: true,
    moves: true,
    head: true,
    extensions: true,
    legs: true,
    ears: true,
    feet: true,
    sizes: true,
    scales: true,
    ageAnatomy: true,
    age: 100,
    fatness: 50,
    retainUnscaledFrames: true,
    allowInactiveProjections: true,
  });

  const renderShot = opts => renderPreparedClip({
    preparedClip,
    textureSources: new Map(),
    species: "cat",
    headShot: appearance.headShot,
    furSeed: 1,
    options: { raw: true, view: "front", motion: "still", blink: false, ...opts },
  }).shots[0];

  const samePixels = (a, b) => a.width === b.width && a.height === b.height && a.rgba.every((v, i) => v === b.rgba[i]);

  // Exact 1/256-turn pose record: yaw=-58, pitch=0, roll=-7, tilt=0, headRotation=[50,0,0], gaze={mode:2}, eyelids={45,45,40,40}.
  const exactPoseShot = renderShot({
    yaw: -58,
    pitch: 0,
    roll: -7,
    tilt: 0,
    headRotation: [50, 0, 0],
    gaze: { mode: 2 },
    expression: "custom",
    eyelids: { leftClosure: 45, rightClosure: 45, leftSlant: 40, rightSlant: 40 },
  });
  assert.ok(exactPoseShot.width > 20 && exactPoseShot.height > 20);

  // 1. Head rotation [50, 0, 0] turns the head in non-Portrait ("front") view relative to [0, 0, 0].
  const noHeadTurnShot = renderShot({
    yaw: -58,
    pitch: 0,
    roll: -7,
    tilt: 0,
    headRotation: [0, 0, 0],
    gaze: { mode: 2 },
    expression: "custom",
    eyelids: { leftClosure: 45, rightClosure: 45, leftSlant: 40, rightSlant: 40 },
  });
  assert.equal(samePixels(exactPoseShot, noHeadTurnShot), false, "headRotation must apply in non-Portrait views");

  // 2. Actor tilt (4th rotation axis) alters projection relative to tilt: 0.
  const tiltedShot = renderShot({
    yaw: -58,
    pitch: 0,
    roll: -7,
    tilt: 36,
    headRotation: [50, 0, 0],
    gaze: { mode: 2 },
    expression: "custom",
    eyelids: { leftClosure: 45, rightClosure: 45, leftSlant: 40, rightSlant: 40 },
  });
  assert.equal(samePixels(exactPoseShot, tiltedShot), false, "actorRotation.tilt must alter 3D projection");

  // 3. Gaze mode 1 custom offset shifts iris placement relative to mode 2 look-at-camera.
  const customGazeShot = renderShot({
    yaw: -58,
    pitch: 0,
    roll: -7,
    tilt: 0,
    headRotation: [50, 0, 0],
    gaze: { mode: 1, x: 24, y: -16 },
    expression: "custom",
    eyelids: { leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0 },
  });
  const cameraGazeShot = renderShot({
    yaw: -58,
    pitch: 0,
    roll: -7,
    tilt: 0,
    headRotation: [50, 0, 0],
    gaze: { mode: 2 },
    expression: "custom",
    eyelids: { leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0 },
  });
  assert.equal(samePixels(customGazeShot, cameraGazeShot), false, "gaze mode 1 X/Y offset must shift iris pixels");

  // 4. Fine eyelids (closure 45 + slant 40) draw eyelid pixels distinct from open unslanted eyelids.
  assert.equal(samePixels(exactPoseShot, cameraGazeShot), false, "custom fine eyelids closure and slant must draw onto eyeballs");
});

test("Petz toy loaders render large 2D SPR/FLH-FLM frames beyond 1024 px and large 3D toys beyond 512 px", async () => {
  const palette = makeTestPalette();
  const wideW = 1500;
  const wideH = 4;
  // Mode 4 RLE: repeat palette index 10 for 128-pixel runs across wideW * wideH pixels.
  const runBytes = [];
  let remaining = wideW * wideH;
  while (remaining > 0) {
    const chunk = Math.min(128, remaining);
    runBytes.push(0x80 | (chunk === 128 ? 0 : chunk), 10);
    remaining -= chunk;
  }
  const spr = buildSprResource([{
    name: "GIANT",
    frames: [{ x: 0, y: 0, width: wideW, height: wideH, encoding: 4, runs: Uint8Array.from(runBytes) }],
  }]);
  const bigSprToy = buildSyntheticPe32([
    { type: "SPR", name: "BIG_Y1", bytes: spr },
    { type: "10", name: "1003", bytes: buildItemRecord1003(10088) },
  ]);

  const flmRow = new Array(wideW).fill(253);
  flmRow[0] = 10;
  flmRow[wideW - 1] = 20;
  const { flh, flm } = buildFlhFlmPair([
    { name: "WIDE", width: wideW, height: 2, rows: [flmRow, flmRow], endGroup: true },
  ]);
  const bigFlmToy = buildSyntheticNe16([
    { typeNum: 300, typeName: "FLH", itemNum: 1, itemName: "BIGF", bytes: flh },
    { typeNum: 301, typeName: "FLM", itemNum: 1, itemName: "BIGF", bytes: flm },
  ]);

  const { bhd, bdtByClip } = buildBallzBhdAndBdts({
    version: 14,
    ballCount: 2,
    sizes: [30, 30],
    groups: [[{ points: [[-1600, 0, 0], [1600, 0, 0]] }]],
  });
  const big3dToy = buildSyntheticPe32([
    { type: "LNZ", name: "GIANT_A1", bytes: asciiBytes("[Ballz Info]\r\n35 244 0 0 2 0 -1 -1\r\n45 244 0 0 2 0 -1 -1\r\n") },
    { type: "BHD", name: "GIANT_A1", bytes: bhd },
    { type: "BDT", name: "GIANT_A10", bytes: bdtByClip.get(0) },
  ]);

  const adapter = createPetzCatalogAdapter({
    ensureBundle: async () => ({ payload: { files: [] } }),
    attachRows: async () => {},
    ensurePalette: async () => palette,
    ensureSpeciesLibrary: async () => { throw Error("unused"); },
    addPetSession: async () => { throw Error("unused"); },
  });

  const sprSession = await adapter.addUploadedToy(1, { bytes: bigSprToy, fileName: "GiantSpr.toy" });
  const sprRendered = await sprSession.render({ clip: 0, raw: true });
  assert.equal(sprRendered.shots[0].width, wideW);
  assert.equal(sprRendered.shots[0].height, wideH);

  const flmSession = await adapter.addUploadedToy(2, { bytes: bigFlmToy, fileName: "GiantFlm.toy" });
  const flmRendered = await flmSession.render({ clip: 0, raw: true });
  assert.equal(flmRendered.shots[0].width, wideW);
  assert.equal(flmRendered.shots[0].height, 2);

  const toy3dSession = await adapter.addUploadedToy(3, { bytes: big3dToy, fileName: "Giant3d.toy" });
  const toy3dRendered = await toy3dSession.render({ clip: 0, view: "front", raw: true });
  assert.ok(toy3dRendered.shots[0].width > 800, `Expected > 800px wide 3D toy shot, got ${toy3dRendered.shots[0].width}`);
});

test("Petz catalog exposes shared Rez.dll 3D props and renders connected 2D and 3D toy frames with grab-ball anchors", async () => {
  const palette = makeTestPalette();
  const { bhd: mouseBhd, bdtByClip: mouseBdts } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 2,
    sizes: [22, 16],
    groups: [
      [{ points: [[0, 0, 0], [0, 14, 0]] }],
      [{ points: [[0, -16, 0], [0, 18, 0]] }], // Clip 1: Dangling by tail
    ],
  });
  const mouseLnz = asciiBytes("[Ballz Info]\r\n35 244 0 0 2 0 -1 -1\r\n45 244 0 0 2 0 -1 -1\r\n");

  const spr = buildSprResource([
    {
      name: "RestingA",
      frames: [{ x: 0, y: 0, width: 12, height: 20, encoding: 1, runs: Uint8Array.of(12, ...new Array(12).fill(15)) }],
    },
    {
      name: "GrabbedA",
      frames: [{ x: 0, y: 0, width: 10, height: 24, encoding: 1, runs: Uint8Array.of(10, ...new Array(10).fill(25)) }],
    },
  ]);

  const payload = {
    breeds: [],
    clothes: [{
      modules: [
        { container: "Clothes.dll", resources: [] },
        {
          container: "Petz 5 Rez.dll",
          resources: [
            { type: "LNZ", name: "MOUSE", encoded: mouseLnz },
            { type: "BHD", name: "MOUSE", encoded: mouseBhd },
            { type: "BDT", name: "MOUSE0", encoded: mouseBdts.get(0) },
            { type: "BDT", name: "MOUSE1", encoded: mouseBdts.get(1) },
          ],
        },
      ],
    }],
    adoptionToys: {
      modules: [{
        container: "Toyz/Plush.toy",
        resources: [{ type: "SPR", name: "PLSH", encoded: spr }],
      }],
    },
  };

  const adapter = createPetzCatalogAdapter({
    ensureBundle: async () => ({ bundle: {}, payload }),
    attachRows: async () => {},
    ensurePalette: async () => palette,
    ensureSpeciesLibrary: async () => ({}),
    addPetSession: async () => ({}),
  });

  const catalog = await adapter.listCatalog();
  assert.ok(
    catalog.toys.some(t => t.id === "rez3d:MOUSE" && t.label === "Mouse" && t.is3d === true),
    `Expected shared Rez.dll Mouse prop in catalog: ${JSON.stringify(catalog.toys)}`,
  );

  const mouseSession = await adapter.addBundledToy(10, { toyId: "rez3d:MOUSE" });
  assert.equal(mouseSession.modelStem, "MOUSE");
  const mouthMouse = mouseSession.renderConnectedFrame({ stepIndex: 0, clip: null, socket: "mouth", yaw: 0 });
  assert.ok(mouthMouse && mouthMouse.width > 0 && mouthMouse.height > 0);
  // Clip 1 ("Dangling by tail") anchors near top tail tip (grabY <= 3).
  assert.ok(mouthMouse.grabY <= 3, `Expected dangling Mouse tail anchor near top, got grabY=${mouthMouse.grabY}`);
  const propMouse = mouseSession.renderConnectedFrame({ stepIndex: 0, clip: null, socket: "prop", grabBall: 0 });
  assert.ok(propMouse.grabY > mouthMouse.grabY, "Prop socket uses ball 0 center rather than tail tip");

  const sprSession = await adapter.addBundledToy(11, { toyId: "Toyz/Plush.toy" });
  const mouthSpr = sprSession.renderConnectedFrame({ stepIndex: 0, clip: null, socket: "mouth" });
  // Auto clip on "mouth" selects GrabbedA (width 10) instead of RestingA (width 12).
  assert.equal(mouthSpr.width, 10);
  assert.equal(mouthSpr.grabX, 5);
  const rideSpr = sprSession.renderConnectedFrame({ stepIndex: 0, clip: null, socket: "ride" });
  // Auto clip on "ride" selects RestingA (width 12).
  assert.equal(rideSpr.width, 12);
});

test("2D and 3D Petz toy sessions expose worker-safe texture getters and handle zero-radius mound frames", async () => {
  const palette = makeTestPalette();
  const spr = buildSprResource([{
    name: "RestingA",
    frames: [{ x: 0, y: 0, width: 8, height: 8, encoding: 1, runs: Uint8Array.of(8, ...new Array(8).fill(15)) }],
  }]);
  const uploaded2dBytes = buildSyntheticPe32([
    { type: "SPR", name: "ITEM_A1", bytes: spr },
    { type: "10", name: "1003", bytes: buildItemRecord1003(10123) },
  ]);

  // Digging-mound clip: frame 0 and frame 3 zero out all ball radii, while frames 1..2 draw the mound.
  const { bhd: dirtBhd, bdtByClip: dirtBdts } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 2,
    sizes: [24, 20],
    groups: [[
      { points: [[0, 0, 0], [10, -8, 0]], changes: [[0, -24], [1, -20]] },
      { points: [[0, 0, 0], [10, -8, 0]], changes: [[0, -8], [1, -6]] },
      { points: [[0, 0, 0], [10, -8, 0]], changes: [] },
      { points: [[0, 0, 0], [10, -8, 0]], changes: [[0, -24], [1, -20]] },
    ]],
  });
  const dirtLnz = asciiBytes("[Ballz Info]\r\n35 244 -1 2 -1 0 8 -1\r\n45 244 -1 2 -1 0 8 -1\r\n");

  const { bhd: emptyBhd, bdtByClip: emptyBdts } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 1,
    sizes: [20],
    groups: [[
      { points: [[0, 0, 0]], changes: [[0, -20]] },
    ]],
  });

  const texA = buildBmp8(16, 16, palette, () => 20);
  const texB = buildBmp8(16, 16, palette, () => 35);
  const { bhd: texBhd, bdtByClip: texBdts } = buildBallzBhdAndBdts({
    version: 15,
    ballCount: 1,
    sizes: [32],
    groups: [[{ points: [[0, 0, 0]] }]],
  });
  const textured3dBytes = buildSyntheticPe32([
    {
      type: "LNZ",
      name: "BALL_T1",
      bytes: asciiBytes("[Texture List]\r\n\\Resource\\Toyz\\COAT_A.bmp 1\r\n[Ballz Info]\r\n20 244 0 0 2 0 -1 0\r\n"),
    },
    { type: "BHD", name: "BALL_T1", bytes: texBhd },
    { type: "BDT", name: "BALL_T10", bytes: texBdts.get(0) },
    { type: "BMP", name: "COAT_A", bytes: texA },
  ]);

  const payload = {
    breeds: [],
    palette: {
      resources: [{ name: "PALETTE", encoded: buildBmp8(1, 1, palette) }],
    },
    clothes: [{
      modules: [
        { container: "Clothes.dll", resources: [] },
        {
          container: "Petz 5 Rez.dll",
          resources: [
            { type: "LNZ", name: "DIRT", encoded: dirtLnz },
            { type: "BHD", name: "DIRT", encoded: dirtBhd },
            { type: "BDT", name: "DIRT0", encoded: dirtBdts.get(0) },
          ],
        },
      ],
    }],
    familyToys: {
      modules: [{
        container: "Toyz/Arrowhead.toy",
        resources: [{ type: "SPR", name: "ARRW", encoded: spr }],
      }],
    },
  };

  const adapter = createPetzCatalogAdapter({
    ensureBundle: async () => ({ bundle: {}, payload }),
    attachRows: async () => {},
    ensurePalette: async () => palette,
    ensureSpeciesLibrary: async () => ({}),
    addPetSession: async () => ({}),
  });

  // 1. Both bundled and uploaded 2D toys expose worker-safe textureNames and missingTextures getters.
  const bundled2d = await adapter.addBundledToy(20, { toyId: "Toyz/Arrowhead.toy" });
  assert.deepEqual(bundled2d.textureNames, []);
  assert.deepEqual(bundled2d.missingTextures, []);
  const uploaded2d = await adapter.addUploadedToy(21, { bytes: uploaded2dBytes, fileName: "Custom2d.toy" });
  assert.deepEqual(uploaded2d.textureNames, []);
  assert.deepEqual(uploaded2d.missingTextures, []);

  // 2. 3D mound prop trims leading/trailing zero-radius frames in Preset mode and renders all raw frames in All clips.
  const dirt = await adapter.addBundledToy(22, { toyId: "rez3d:DIRT" });
  assert.equal(dirt.supportsHex, false);
  assert.deepEqual(dirt.textureNames, []);
  assert.deepEqual(dirt.missingTextures, []);
  assert.equal(dirt.presets[0].start, 1);
  assert.equal(dirt.presets[0].end, 3);

  const presetRender = await dirt.render({
    clip: dirt.presets[0].clip,
    start: dirt.presets[0].start,
    end: dirt.presets[0].end,
    raw: true,
  });
  assert.equal(presetRender.shots.length, 2);
  assert.ok(presetRender.shots[0].rgba.some((v, idx) => idx % 4 === 3 && v > 0), "Preset frame 0 must draw opaque pixels");

  const fullRawRender = await dirt.render({ clip: 0, raw: true });
  assert.equal(fullRawRender.shots.length, 4);
  assert.equal(fullRawRender.shots[0].rgba.some((v, idx) => idx % 4 === 3 && v > 0), false, "Raw frame 0 stays transparent");
  assert.ok(fullRawRender.shots[1].rgba.some((v, idx) => idx % 4 === 3 && v > 0), "Raw frame 1 draws mound");
  assert.ok(fullRawRender.shots[2].rgba.some((v, idx) => idx % 4 === 3 && v > 0), "Raw frame 2 draws mound");
  assert.equal(fullRawRender.shots[3].rgba.some((v, idx) => idx % 4 === 3 && v > 0), false, "Raw frame 3 stays transparent");

  const thumbRender = await dirt.render({ clip: 0, maxFrames: 1, raw: true });
  assert.equal(thumbRender.shots.length, 1);
  assert.ok(thumbRender.shots[0].rgba.some((v, idx) => idx % 4 === 3 && v > 0), "Single-frame sample falls back to visible mound frame");

  // Single-step connected render falls back to visible mound; multi-step preserves blank frame 0 sync.
  const connSingle = dirt.renderConnectedFrame({ stepIndex: 0, totalSteps: 1, socket: "floor-front" });
  assert.ok(connSingle && connSingle.width > 1 && connSingle.height > 1);
  const connMulti0 = dirt.renderConnectedFrame({ stepIndex: 0, totalSteps: 4, socket: "floor-front" });
  assert.equal(connMulti0, null);
  const connMulti2 = dirt.renderConnectedFrame({ stepIndex: 2, totalSteps: 4, socket: "floor-front" });
  assert.ok(connMulti2 && connMulti2.width > 1 && connMulti2.height > 1);

  // 3. Completely empty 3D clip still fails explicitly.
  const emptyBytes = buildSyntheticPe32([
    { type: "LNZ", name: "VOID_A1", bytes: asciiBytes("[Ballz Info]\r\n35 244 0 0 2 0 -1 -1\r\n") },
    { type: "BHD", name: "VOID_A1", bytes: emptyBhd },
    { type: "BDT", name: "VOID_A10", bytes: emptyBdts.get(0) },
  ]);
  const emptySession = await adapter.addUploadedToy(23, { bytes: emptyBytes, fileName: "Void.toy" });
  await assert.rejects(() => emptySession.render({ clip: 0, raw: true }), /no visible balls/i);

  // 4. Textured 3D toy exposes Hex texture metadata and honors per-toy texture overrides via createImageWorkspace.
  const ws = createImageWorkspace({
    fetch: async () => ({ ok: false, status: 404, headers: { get: () => null } }),
  });
  try {
    const texToyDefault = await ws.addUploadedPetzToy(30, { bytes: textured3dBytes, fileName: "TexturedBall.toy" });
    assert.equal(texToyDefault.supportsHex, true);
    assert.equal(texToyDefault.hexCapabilities?.textures, true);
    assert.equal(texToyDefault.hexCapabilities?.breed, false);
    assert.deepEqual(texToyDefault.textureNames, ["COAT_A"]);
    assert.deepEqual(texToyDefault.missingTextures, []);
    const defaultShot = (await texToyDefault.render({ clip: 0, view: "front", raw: true })).shots[0];

    const texToyOverridden = await ws.addUploadedPetzToy(31, {
      bytes: textured3dBytes,
      fileName: "TexturedBall.toy",
      hexOptions: { textures: [{ name: "COAT_A.bmp", bytes: texB }] },
    });
    const overriddenShot = (await texToyOverridden.render({ clip: 0, view: "front", raw: true })).shots[0];
    let differs = defaultShot.rgba.length !== overriddenShot.rgba.length;
    for (let i = 0; !differs && i < defaultShot.rgba.length; i++) {
      if (defaultShot.rgba[i] !== overriddenShot.rgba[i]) differs = true;
    }
    assert.equal(differs, true, "Per-toy Hex options texture override must replace embedded 3D toy BMP");

    // 5. Uploaded 3D toy with an external missing texture surfaces path guidance and resolves live on addCustomTexture.
    const externalTex3dBytes = buildSyntheticPe32([
      {
        type: "LNZ",
        name: "BALL_EXT",
        bytes: asciiBytes("[Texture List]\r\n\\Resource\\Textures\\Toys\\missing_coat.bmp 1\r\n[Ballz Info]\r\n20 244 0 0 2 0 -1 0\r\n"),
      },
      { type: "BHD", name: "BALL_EXT", bytes: texBhd },
      { type: "BDT", name: "BALL_EXT0", bytes: texBdts.get(0) },
    ]);
    const missingTexToy = await ws.addUploadedPetzToy(32, {
      bytes: externalTex3dBytes,
      fileName: "ExternalTexBall.toy",
    });
    assert.deepEqual(missingTexToy.textureNames, ["MISSING_COAT"]);
    assert.deepEqual(missingTexToy.missingTextures, ["MISSING_COAT"]);
    assert.equal(missingTexToy.textureDetails.length, 1);
    assert.equal(missingTexToy.textureDetails[0].status, "missing");
    assert.equal(missingTexToy.textureDetails[0].fileName, "missing_coat.bmp");
    assert.equal(missingTexToy.textureDetails[0].hintPath, "Resource\\Textures\\Toys\\missing_coat.bmp");
    assert.ok(
      missingTexToy.notices.some((msg) => msg.includes("Missing texture: missing_coat.bmp") && msg.includes("Resource\\Textures\\Toys")),
      `Expected missing texture notice with authored folder hint, got: ${JSON.stringify(missingTexToy.notices)}`
    );
    const untexturedShot = (await missingTexToy.render({ clip: 0, view: "front", raw: true })).shots[0];
    assert.ok(untexturedShot.rgba.some((v, idx) => idx % 4 === 3 && v > 0), "Missing-texture 3D toy must still render shaded balls");

    await ws.addCustomTexture(texB, "missing_coat.bmp");
    const recoveredShot = (await missingTexToy.render({ clip: 0, view: "front", raw: true })).shots[0];
    assert.deepEqual(missingTexToy.missingTextures, []);
    assert.equal(missingTexToy.textureDetails[0].status, "uploaded");
    assert.equal(
      missingTexToy.notices.some((msg) => /missing texture/i.test(msg)),
      false,
      `Missing texture notice must clear once uploaded, got: ${JSON.stringify(missingTexToy.notices)}`
    );
    let recoveredDiffers = untexturedShot.rgba.length !== recoveredShot.rgba.length;
    for (let i = 0; !recoveredDiffers && i < untexturedShot.rgba.length; i++) {
      if (untexturedShot.rgba[i] !== recoveredShot.rgba[i]) recoveredDiffers = true;
    }
    assert.equal(recoveredDiffers, true, "Live addCustomTexture must re-texture the 3D toy on next render");
  } finally {
    ws.dispose();
  }
});
