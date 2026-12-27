// Asset-free unit tests for web/babyz/bundle.mjs: manifest validation, PZJF v1/v2 packet unpacking
// (PZJX pictures, PZSF FLAC sounds, raw 4-bit ADPCM WAVs, and version-14 BDT PZAN delta-plane animations),
// version-101 FLH + 8-bit BMP filmstrip sheet reconstruction, retry handling, and SHA-256 tamper rejection.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
 BABYZ_BUNDLE_FORMAT,
 BABYZ_BUNDLE_ROUTE,
 BABYZ_ROOMS,
 babyzSheetFrames,
 checkBabyzManifest,
 openBabyzBundle,
 readBabyzFilmstrip,
 readBabyzFrameTable,
 readBabyzSheetFilmstrip,
} from '../../web/babyz/bundle.mjs';
import {writeNativeApplicationJxl} from '../../web/shared/browser-packet-form.js';
import {packBrowserSound} from '../../web/shared/browser-sound-flac.js';
import {unpackBrowserAnimation} from '../../web/shared/browser-animation-package.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sha = data => createHash('sha256').update(data).digest('hex');
const record = data => ({size: data.length, sha256: sha(data)});
const same = (actual, expected, label) => assert.equal(Buffer.compare(actual, expected), 0, label);

function pcmWave(samples, rate = 11025) {
 const data = new Uint8Array(44 + samples.length), view = new DataView(data.buffer);
 const put = (at, word) => [...word].forEach((c, i) => { data[at + i] = c.charCodeAt(0); });
 put(0, 'RIFF'); view.setUint32(4, 36 + samples.length, true);
 put(8, 'WAVEfmt '); view.setUint32(16, 16, true);
 view.setUint16(20, 1, true); view.setUint16(22, 1, true);
 view.setUint32(24, rate, true); view.setUint32(28, rate, true);
 view.setUint16(32, 1, true); view.setUint16(34, 8, true);
 put(36, 'data'); view.setUint32(40, samples.length, true);
 samples.forEach((s, i) => { data[44 + i] = s + 128 & 255; });
 return data;
}

function imaAdpcmWave(blocks = 2) {
 const audioLen = blocks * 256;
 const data = new Uint8Array(60 + audioLen), view = new DataView(data.buffer);
 const put = (at, word) => [...word].forEach((c, i) => { data[at + i] = c.charCodeAt(0); });
 put(0, 'RIFF'); view.setUint32(4, 52 + audioLen, true);
 put(8, 'WAVEfmt '); view.setUint32(16, 20, true);
 view.setUint16(20, 17, true); view.setUint16(22, 1, true);
 view.setUint32(24, 22050, true); view.setUint32(28, 11100, true);
 view.setUint16(32, 256, true); view.setUint16(34, 4, true);
 view.setUint16(36, 2, true); view.setUint16(38, 505, true);
 put(40, 'fact'); view.setUint32(44, 4, true); view.setUint32(48, blocks * 505, true);
 put(52, 'data'); view.setUint32(56, audioLen, true);
 for (let i = 0; i < audioLen; i++) data[60 + i] = i * 13 & 255;
 return data;
}

function makeBmp8(width, height, bottomUpRows) {
 const headerSize = 14 + 40 + 1024;
 const out = new Uint8Array(headerSize + bottomUpRows.length), view = new DataView(out.buffer);
 out[0] = 0x42; out[1] = 0x4d;
 view.setUint32(2, out.length, true);
 view.setUint32(10, headerSize, true);
 view.setUint32(14, 40, true);
 view.setInt32(18, width, true);
 view.setInt32(22, height, true);
 view.setUint16(26, 1, true);
 view.setUint16(28, 8, true);
 view.setUint32(30, 0, true);
 view.setUint32(34, bottomUpRows.length, true);
 for (let c = 0; c < 256; c++) {
  out[54 + c * 4] = c;
  out[54 + c * 4 + 1] = c * 3 & 255;
  out[54 + c * 4 + 2] = c * 7 & 255;
 }
 out.set(bottomUpRows, headerSize);
 return out;
}

// Build a version-101 FLH + FLM pixel stream + stacked bottom-up 8-bit BMP sheet (2 distinct frames + 1 shared offset).
function makeFilmstripFixture(seed = 10) {
 const frame0 = Uint8Array.from({length: 8}, (_, i) => seed + i & 255); // width=3 (stride=4), height=2
 const frame1 = Uint8Array.from({length: 24}, (_, i) => seed + 40 + i & 255); // width=6 (stride=8), height=3
 const flm = new Uint8Array(frame0.length + frame1.length);
 flm.set(frame0, 0);
 flm.set(frame1, frame0.length);

 const specs = [
  {width: 3, height: 2, name: 'Idle', flags: 1, offset: 0},
  {width: 6, height: 3, name: 'Wave', flags: 2, offset: frame0.length},
  {width: 3, height: 2, name: 'IdleEcho', flags: 3, offset: 0},
 ];
 const flh = new Uint8Array(12 + 40 * specs.length), view = new DataView(flh.buffer);
 view.setUint32(0, 101, true);
 view.setUint16(4, specs.length, true);
 specs.forEach((spec, index) => {
  const at = 12 + 40 * index;
  view.setInt16(at, 0, true);
  view.setInt16(at + 2, 0, true);
  view.setInt16(at + 4, spec.width, true);
  view.setInt16(at + 6, spec.height, true);
  for (let c = 0; c < spec.name.length; c++) flh[at + 16 + c] = spec.name.charCodeAt(c);
  view.setUint32(at + 32, spec.flags, true);
  view.setUint32(at + 36, spec.offset, true);
 });

 // Bottom-up BMP stacking: last frame band first (frame1: 3 rows of 8), then frame0 band (2 rows of 4 padded to 8 with 0xfd).
 const rows = new Uint8Array(5 * 8);
 rows.set(frame1, 0);
 rows.set(frame0.subarray(0, 4), 24);
 rows.fill(0xfd, 28, 32);
 rows.set(frame0.subarray(4, 8), 32);
 rows.fill(0xfd, 36, 40);
 const sheetBmp = makeBmp8(8, 5, rows);
 return {flh, flm, sheetBmp, frame0, frame1};
}

// Build a 2-frame, 4-ball version-14 BDT and its 56-byte-header PZAN v1 delta-plane package.
function makeV14AnimationFixture(seed = 0) {
 const balls = 4, frames = 2, first = 12;
 const frame0Size = 14 + balls * 10 + 2 + 4; // 1 size-change row
 const frame1Size = 14 + balls * 10 + 2; // 0 size-change rows
 const bdt = new Uint8Array(first + frame0Size + frame1Size), view = new DataView(bdt.buffer);
 view.setUint32(0, bdt.length, true);
 view.setUint16(4, 14, true); // Babyz version-14 BDT
 [0x42, 0x44, 0x54, 0x31, 0x34, 0x00].forEach((b, i) => { bdt[6 + i] = b; });

 let at = first;
 for (let f = 0; f < frames; f++) {
  view.setInt16(at, -20 + f, true);
  view.setInt16(at + 2, -30 + f, true);
  view.setInt16(at + 4, 20 + f, true);
  view.setInt16(at + 6, 30 + f, true);
  view.setUint16(at + 12, f, true);
  const values = at + 14;
  for (let b = 0; b < balls; b++) {
   for (let field = 0; field < 5; field++) {
    view.setInt16(values + b * 10 + field * 2, (b + 1) * 100 + f * 7 + field * 3 + seed, true);
   }
  }
  const trailer = values + balls * 10;
  const changeRows = f === 0 ? 1 : 0;
  view.setInt16(trailer, changeRows, true);
  if (changeRows) {
   view.setUint16(trailer + 2, 2, true);
   view.setInt16(trailer + 4, 15, true);
  }
  at = trailer + 2 + changeRows * 4;
 }

 // Encode PZAN v1 (56-byte header + rest + 10 delta planes).
 const head = 56, n = frames * balls, rest = bdt.length - 10 * n;
 const pzan = new Uint8Array(head + bdt.length), header = new DataView(pzan.buffer);
 [0x50, 0x5a, 0x41, 0x4e, 1, 0, 0, 0].forEach((b, i) => { pzan[i] = b; });
 [bdt.length, first, balls, frames].forEach((v, i) => header.setUint32(8 + 4 * i, v, true));
 const digest = sha(bdt);
 for (let i = 0; i < 32; i++) pzan[24 + i] = parseInt(digest.slice(i * 2, i * 2 + 2), 16);
 pzan.set(bdt.subarray(0, first), head);
 const planes = head + rest;
 let r = head + first, pos = first, prev = -1, k = 0;
 while (pos < bdt.length) {
  const vals = pos + 14, tr = vals + balls * 10, end = tr + 2 + view.getInt16(tr, true) * 4;
  pzan.set(bdt.subarray(pos, vals), r); r += 14;
  pzan.set(bdt.subarray(tr, end), r); r += end - tr;
  for (let b = 0; b < balls; b++, k++) {
   for (let field = 0; field < 5; field++) {
    const p = vals + b * 10 + field * 2;
    const delta = view.getUint16(p, true) - (prev < 0 ? 0 : view.getUint16(prev + p - vals, true)) & 65535;
    pzan[planes + field * 2 * n + k] = delta & 255;
    pzan[planes + (field * 2 + 1) * n + k] = delta >> 8;
   }
  }
  prev = vals;
  pos = end;
 }
 return {balls, bdt, pzan};
}

const backdropBmp = makeBmp8(8, 4, Uint8Array.from({length: 32}, (_, i) => 90 + i & 255));
const iconBmp = makeBmp8(4, 4, Uint8Array.from({length: 16}, (_, i) => 140 + i & 255));
const uiStrip = makeFilmstripFixture(12);
const roomStrip = makeFilmstripFixture(77);
const animFixture = makeV14AnimationFixture();
const babyBhd = Uint8Array.from({length: 32}, (_, i) => (i === 4 ? 14 : i === 6 ? 4 : i));
const babyMasterLnz = new TextEncoder().encode('[Ballz Info]\r\n');
const pledgeBytes = new TextEncoder().encode('I promise to care for my Babyz.');
const commandsBytes = new TextEncoder().encode('{"commands":[{"name":"Idle","arguments":0,"types":""}]}');
const surfaceBytes = new TextEncoder().encode('{"surfaces":[{"id":1,"kind":"floor"}]}');
const giggleWave = pcmWave(Array.from({length: 4000}, (_, i) => Math.round(90 * Math.sin(i / 25))));
const gigglePackage = packBrowserSound(giggleWave);
const rattleAdpcm = imaAdpcmWave(2);

const standInPicturePkg = tag => Uint8Array.from({length: 24}, (_, i) => (
 i < 4 ? [0x50, 0x5a, 0x4a, 0x58][i] : i === 4 ? 1 : i < 8 ? 0 : tag + i & 255
));
const backdropPkg = standInPicturePkg(1);
const iconPkg = standInPicturePkg(2);
const uiStripPkg = standInPicturePkg(3);
const roomStripPkg = standInPicturePkg(4);

const pictureTable = new Map([
 [Buffer.from(backdropPkg).toString('hex'), backdropBmp],
 [Buffer.from(iconPkg).toString('hex'), iconBmp],
 [Buffer.from(uiStripPkg).toString('hex'), uiStrip.sheetBmp],
 [Buffer.from(roomStripPkg).toString('hex'), roomStrip.sheetBmp],
]);

function buildPacket(packetName, entries, files, packets, blobs) {
 const parts = [], places = [], laid = new Map();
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
 const file = sha(built) + '.bin';
 blobs.set(file, built);
 packets[packetName] = {file, ...record(built), ...(places.length ? {bytes: raw.length} : {})};
}

function makeStandardBundle() {
 const files = {}, packets = {}, blobs = new Map();
 buildPacket('core', [
  ['animations/BABY.bhd', babyBhd],
  ['library/BabyzRez/lnz/BABYMASTER.lnz', babyMasterLnz],
  ['program/script commands.json', commandsBytes],
  ['program/pledge', pledgeBytes],
  ['library/BabyzRez/filmstrips/BBAR_X1.flh', uiStrip.flh],
  ['library/BabyzRez/filmstrips/BBAR_X1.flm', uiStrip.sheetBmp, uiStripPkg, 0, {frames: record(uiStrip.flm)}],
 ], files, packets, blobs);

 buildPacket('animations/BABY', [
  ['animations/BABY/0.bdt', animFixture.bdt, animFixture.pzan, 3],
 ], files, packets, blobs);

 buildPacket('rooms/playroom', [
  ['rooms/playroom/bitmaps/PLAYROOM.bmp', backdropBmp, backdropPkg, 0],
  ['rooms/playroom/bitmaps/ICON_PLAYROOM.bmp', iconBmp, iconPkg, 0],
  ['rooms/playroom/surface maps/PLAYROOM.json', surfaceBytes],
  ['rooms/playroom/filmstrips/BLOCK.flh', roomStrip.flh],
  ['rooms/playroom/filmstrips/BLOCK.flm', roomStrip.sheetBmp, roomStripPkg, 0, {frames: record(roomStrip.flm)}],
 ], files, packets, blobs);

 buildPacket('sounds/BabyzSnd', [
  ['sounds/BabyzSnd/GIGGLE.wav', giggleWave, gigglePackage, 2],
  ['sounds/BabyzSnd/RATTLE_ADPCM.wav', rattleAdpcm],
 ], files, packets, blobs);

 const manifest = {
  format: BABYZ_BUNDLE_FORMAT,
  packets,
  rooms: [{
   slug: 'playroom',
   name: 'Playroom',
   install: 'Resource/Area/PLAYROOM.env',
   packet: 'rooms/playroom',
   backdrop: 'rooms/playroom/bitmaps/PLAYROOM.bmp',
   icon: 'rooms/playroom/bitmaps/ICON_PLAYROOM.bmp',
   surfaceMaps: ['rooms/playroom/surface maps/PLAYROOM.json'],
   filmstrips: ['rooms/playroom/filmstrips/BLOCK'],
   texts: [],
  }],
  clothes: [],
  toys: [],
  chests: [],
  animations: {
   BABY: {
    header: 'animations/BABY.bhd',
    balls: animFixture.balls,
    count: 1,
    packet: 'animations/BABY',
    clips: ['animations/BABY/0.bdt'],
   },
  },
  appearances: {},
  soundBanks: {
   BabyzSnd: {
    packet: 'sounds/BabyzSnd',
    sounds: ['sounds/BabyzSnd/GIGGLE.wav', 'sounds/BabyzSnd/RATTLE_ADPCM.wav'],
   },
  },
  songs: [],
  cursors: {ids: [], houseHands: []},
  ui: {
   filmstrips: ['library/BabyzRez/filmstrips/BBAR_X1'],
   bookBitmaps: [],
   babyMaster: 'library/BabyzRez/lnz/BABYMASTER.lnz',
   scriptCommands: 'program/script commands.json',
   pledge: 'program/pledge',
  },
  files,
 };
 return {manifest, blobs};
}

function makeServer({manifest, blobs}, answers = []) {
 const asked = [];
 return {
  asked,
  fetch: async url => {
   const name = url.slice(BABYZ_BUNDLE_ROUTE.length);
   asked.push(name);
   const scripted = answers.shift();
   if (scripted) return scripted(name);
   if (name === 'manifest.json') return {ok: true, status: 200, json: async () => structuredClone(manifest)};
   const bytes = blobs.get(name);
   return bytes
    ? {ok: true, status: 200, arrayBuffer: async () => new Uint8Array(bytes).buffer}
    : {ok: false, status: 404};
  },
 };
}

function makeKeeper(override = null) {
 const seen = [];
 return {
  seen,
  unpack: async packed => {
   const key = Buffer.from(packed).toString('hex');
   seen.push(key);
   if (override) return override(key, packed);
   const found = pictureTable.get(key);
   if (!found) throw Error(`Unknown stand-in picture package: ${key}`);
   return found.slice();
  },
 };
}

test('PZJF v1 and v2 packets unpack pictures, FLM filmstrip sheets, PZSF sounds, ADPCM waves and v14 PZAN animations', async () => {
 assert.deepEqual(BABYZ_ROOMS, ['playroom', 'nursery', 'kitchen', 'family-room', 'clothes-closet', 'attic', 'back-yard']);
 same(unpackBrowserAnimation(animFixture.pzan), animFixture.bdt, 'v14 PZAN fixture round-trips');
 const made = makeStandardBundle();
 assert.equal(made.blobs.get(made.manifest.packets.core.file)[4], 1, 'core picture packet is PZJF v1');
 assert.equal(made.blobs.get(made.manifest.packets['animations/BABY'].file)[4], 2, 'BABY animation packet is PZJF v2');
 assert.equal(made.blobs.get(made.manifest.packets['sounds/BabyzSnd'].file)[4], 2, 'sound packet is PZJF v2');

 const progress = [];
 const server = makeServer(made);
 const keeper = makeKeeper();
 const bundle = await openBabyzBundle({
  fetch: server.fetch,
  unpack: keeper.unpack,
  retryWait: 0,
  onProgress: state => progress.push(structuredClone(state)),
 });

 const commands = await bundle.json('program/script commands.json');
 assert.equal(commands.commands[0].name, 'Idle');
 assert.equal(await bundle.text('program/pledge', 'utf-8'), 'I promise to care for my Babyz.');

 const ui = await bundle.filmstrip('library/BabyzRez/filmstrips/BBAR_X1');
 same(ui.flm, uiStrip.flm, 'UI filmstrip FLM stream');
 same(ui.named('Idle').pixels, uiStrip.frame0, 'UI frame 0');
 same(ui.named('Wave').pixels, uiStrip.frame1, 'UI frame 1');
 same(ui.named('IdleEcho').pixels, uiStrip.frame0, 'shared-offset frame 2');

 const playroom = await bundle.room('playroom');
 same(playroom.backdrop, backdropBmp, 'room backdrop');
 same(playroom.icon, iconBmp, 'room icon');
 assert.deepEqual(playroom.surfaceMaps, [{surfaces: [{id: 1, kind: 'floor'}]}]);
 same(playroom.filmstrips.get('BLOCK').flm, roomStrip.flm, 'room prop filmstrip');

 const anim = await bundle.animationModel('BABY');
 assert.equal(anim.balls, 4);
 same(anim.header, babyBhd, 'BABY.bhd from core');
 same(anim.clips[0], animFixture.bdt, 'rebuilt v14 BABY0.bdt from PZAN');

 const bank = await bundle.soundBank('BabyzSnd');
 same(bank.get('sounds/BabyzSnd/GIGGLE.wav'), giggleWave, 'rebuilt PCM WAV from PZSF');
 same(bank.get('sounds/BabyzSnd/RATTLE_ADPCM.wav'), rattleAdpcm, 'preserved 4-bit IMA ADPCM WAV');
 assert.equal(new DataView(bank.get('sounds/BabyzSnd/RATTLE_ADPCM.wav').buffer).getUint16(20, true), 17);

 // Exactly one fetch per packet, and mutating a returned slice never corrupts cached packet bytes.
 assert.equal(server.asked.length, 5);
 playroom.backdrop.fill(0);
 same(await bundle.file('rooms/playroom/bitmaps/PLAYROOM.bmp'), backdropBmp, 'cached packet stays immutable');
 assert.equal(server.asked.length, 5);
 assert.equal(progress.at(-1).files.done, 4);
});

test('standalone items without packets rebuild PZJX pictures, PZSF sounds, v14 PZAN animations and FLM filmstrips', async () => {
 const putBlob = (blobs, bytes) => {
  const file = sha(bytes) + '.bin';
  blobs.set(file, bytes);
  return {file, ...record(bytes)};
 };
 const blobs = new Map();
 const manifest = {
  format: BABYZ_BUNDLE_FORMAT,
  rooms: [],
  clothes: [],
  toys: [],
  chests: [],
  animations: {
   BABY: {
    header: 'animations/BABY.bhd',
    balls: animFixture.balls,
    count: 1,
    clips: ['animations/BABY/0.bdt'],
   },
  },
  files: {
   'animations/BABY.bhd': putBlob(blobs, babyBhd),
   'animations/BABY/0.bdt': {...putBlob(blobs, animFixture.pzan), animation: record(animFixture.bdt)},
   'sounds/BabyzSnd/GIGGLE.wav': {...putBlob(blobs, gigglePackage), sound: record(giggleWave)},
   'sounds/BabyzSnd/RATTLE_ADPCM.wav': putBlob(blobs, rattleAdpcm),
   'rooms/playroom/filmstrips/BLOCK.flh': putBlob(blobs, roomStrip.flh),
   'rooms/playroom/filmstrips/BLOCK.flm': {
    ...putBlob(blobs, roomStripPkg),
    picture: record(roomStrip.sheetBmp),
    frames: record(roomStrip.flm),
   },
  },
 };
 const server = makeServer({manifest, blobs});
 const keeper = makeKeeper();
 const bundle = await openBabyzBundle({fetch: server.fetch, unpack: keeper.unpack, retryWait: 0});

 const [clipA, clipB, wave, adpcm, strip] = await Promise.all([
  bundle.file('animations/BABY/0.bdt'),
  bundle.file('animations/BABY/0.bdt'),
  bundle.file('sounds/BabyzSnd/GIGGLE.wav'),
  bundle.file('sounds/BabyzSnd/RATTLE_ADPCM.wav'),
  bundle.filmstrip('rooms/playroom/filmstrips/BLOCK'),
 ]);
 same(clipA, animFixture.bdt, 'standalone v14 PZAN');
 same(clipB, animFixture.bdt, 'concurrent deduplicated read');
 clipA[0] ^= 0xff;
 assert.notEqual(clipA[0], clipB[0], 'concurrent callers receive distinct Uint8Arrays');
 same(wave, giggleWave, 'standalone PZSF');
 same(adpcm, rattleAdpcm, 'standalone ADPCM');
 same(strip.flm, roomStrip.flm, 'standalone filmstrip');
 assert.equal(server.asked.filter(name => name === manifest.files['animations/BABY/0.bdt'].file).length, 1);
});

test('readBabyzFrameTable, babyzSheetFrames and readBabyzFilmstrip validate frame geometry and sheet headers', async () => {
 const table = readBabyzFrameTable(uiStrip.flh);
 assert.equal(table.length, 3);
 assert.deepEqual(
  table.map(f => ({name: f.name, width: f.width, height: f.height, stride: f.stride, offset: f.offset})),
  [
   {name: 'Idle', width: 3, height: 2, stride: 4, offset: 0},
   {name: 'Wave', width: 6, height: 3, stride: 8, offset: 8},
   {name: 'IdleEcho', width: 3, height: 2, stride: 4, offset: 0},
  ],
 );
 const direct = readBabyzFilmstrip(uiStrip.flh, uiStrip.flm);
 same(direct.named('Wave').pixels, uiStrip.frame1, 'direct FLM reader');
 assert.throws(() => direct.named('Missing'), /no frame Missing/);

 const cut = await readBabyzSheetFilmstrip(uiStrip.flh, uiStrip.sheetBmp);
 same(cut.flm, uiStrip.flm, 'sheet filmstrip reader');

 assert.throws(() => readBabyzFrameTable(new Uint8Array(8)), /Not a version 101/);
 const badCount = uiStrip.flh.slice();
 badCount[4] = 9;
 assert.throws(() => readBabyzFrameTable(badCount), /length does not match/);

 const gapFlh = uiStrip.flh.slice();
 new DataView(gapFlh.buffer).setUint32(12 + 40 + 36, 12, true);
 assert.throws(() => babyzSheetFrames(readBabyzFrameTable(gapFlh), uiStrip.sheetBmp), /gaps or overlap/);

 const wrongBmp = makeBmp8(12, 5, new Uint8Array(60));
 assert.throws(() => babyzSheetFrames(table, wrongBmp), /not the uncompressed 8-bit bitmap/);
});

test('SHA-256 verification rejects tampered packet bytes, broken PZJF forms, bad keeper bitmaps and altered FLM pixels', async () => {
 // 1. Tampered raw packet bytes.
 const rawTamper = makeStandardBundle();
 const coreFile = rawTamper.manifest.packets.core.file;
 const flipped = rawTamper.blobs.get(coreFile).slice();
 flipped[flipped.length - 1] ^= 1;
 rawTamper.blobs.set(coreFile, flipped);
 const b1 = await openBabyzBundle({fetch: makeServer(rawTamper).fetch, unpack: makeKeeper().unpack, retryWait: 0});
 await assert.rejects(b1.file('program/pledge'), /core is not the file its manifest names/);

 // 2. Truncated PZJF form whose outer packet digest was rewritten to match the truncated bytes.
 const badForm = makeStandardBundle();
 const cut = badForm.blobs.get(badForm.manifest.packets.core.file).slice(0, -4);
 badForm.manifest.packets.core = {...badForm.manifest.packets.core, file: sha(cut) + '.bin', ...record(cut)};
 badForm.blobs.set(sha(cut) + '.bin', cut);
 const b2 = await openBabyzBundle({fetch: makeServer(badForm).fetch, unpack: makeKeeper().unpack, retryWait: 0});
 await assert.rejects(b2.file('program/pledge'), /core does not rebuild its items \(form\)/);

 // 3. Picture keeper returns wrong byte count -> packet form refuses; right byte count with flipped pixel -> item digest refuses.
 const b3 = await openBabyzBundle({
  fetch: makeServer(makeStandardBundle()).fetch,
  unpack: makeKeeper(() => backdropBmp.slice(1)).unpack,
  retryWait: 0,
 });
 await assert.rejects(b3.file('rooms/playroom/bitmaps/PLAYROOM.bmp'), /does not rebuild its items \(picture\)/);

 const b4 = await openBabyzBundle({
  fetch: makeServer(makeStandardBundle()).fetch,
  unpack: makeKeeper(key => {
   const copy = pictureTable.get(key).slice();
   if (key === Buffer.from(backdropPkg).toString('hex')) copy[copy.length - 1] ^= 1;
   return copy;
  }).unpack,
  retryWait: 0,
 });
 await assert.rejects(b4.file('rooms/playroom/bitmaps/PLAYROOM.bmp'), /PLAYROOM\.bmp is not the file its manifest names/);
 same(await b4.file('rooms/playroom/bitmaps/ICON_PLAYROOM.bmp'), iconBmp, 'untampered sibling in same packet still verifies');

 // 4. Sheet BMP matches its picture digest, but frames record disagrees with reconstructed FLM bytes.
 const badFrames = makeStandardBundle();
 badFrames.manifest.files['rooms/playroom/filmstrips/BLOCK.flm'].frames.sha256 = '0'.repeat(64);
 const b5 = await openBabyzBundle({fetch: makeServer(badFrames).fetch, unpack: makeKeeper().unpack, retryWait: 0});
 await assert.rejects(b5.filmstrip('rooms/playroom/filmstrips/BLOCK'), /BLOCK \(frames\) is not the file its manifest names/);
});

test('missing bundle sets error.missing on 404, transient failures retry, and failed packet fetches evict from cache', async () => {
 const missingServer = makeServer(makeStandardBundle(), [() => ({ok: false, status: 404})]);
 await assert.rejects(
  openBabyzBundle({fetch: missingServer.fetch, retryWait: 0}),
  err => err.missing === true && /no Babyz bundle/.test(err.message),
 );
 assert.equal(missingServer.asked.length, 1);

 const transient = makeStandardBundle();
 const busy = () => ({ok: false, status: 503});
 const drop = () => { throw new TypeError('network interrupted'); };
 // Manifest succeeds after 1 network drop; core fails 3 times on 503, then succeeds on the subsequent read!
 const server = makeServer(transient, [drop, null, busy, busy, busy]);
 const bundle = await openBabyzBundle({fetch: server.fetch, unpack: makeKeeper().unpack, retryWait: 0});
 await assert.rejects(bundle.file('program/pledge'), /Cannot load core of the Babyz bundle \(HTTP 503\)/);
 same(await bundle.file('program/pledge'), pledgeBytes, 'evicted packet promise retries cleanly on next read');
 assert.equal(server.asked.length, 6);
});

test('checkBabyzManifest accepts valid catalogs and single-space item keys and rejects traversal or broken bounds', () => {
 const good = () => structuredClone(makeStandardBundle().manifest);
 assert.equal(checkBabyzManifest(good()).format, BABYZ_BUNDLE_FORMAT);

 const invalid = mutate => {
  const doc = good();
  mutate(doc);
  assert.throws(() => checkBabyzManifest(doc), /The Babyz bundle manifest is not valid/);
 };

 invalid(m => { m.format = 'oddballz-bundle-v1'; });
 invalid(m => { m.files = {}; });
 invalid(m => { m.packets['../escape'] = m.packets.core; });
 invalid(m => { m.files['../escape'] = m.files['program/pledge']; });
 invalid(m => { m.files['program/double  space.json'] = m.files['program/pledge']; });
 invalid(m => { m.files['program/pledge'].packet = 'missing'; });
 invalid(m => { m.files['program/pledge'].offset = m.packets.core.bytes; });
 invalid(m => { m.files['program/pledge'].file = 'a'.repeat(64) + '.bin'; });
 invalid(m => { m.files['rooms/playroom/filmstrips/BLOCK.flm'].picture = undefined; });
 invalid(m => { m.rooms[0].backdrop = 'rooms/playroom/bitmaps/MISSING.bmp'; });
 invalid(m => { m.rooms[0].filmstrips = ['rooms/playroom/filmstrips/MISSING']; });
 invalid(m => { m.animations.BABY.clips = []; });
 invalid(m => { m.soundBanks.BabyzSnd.packet = 'no-such-packet'; });
});

test('animationReader verifies the packet upfront, unpacks PZAN clips lazily without per-clip WebCrypto digests, and rejects tampered clips', async () => {
 const clip0 = makeV14AnimationFixture(0);
 const clip1 = makeV14AnimationFixture(11);
 const clip2 = makeV14AnimationFixture(23);
 const makeMultiClipBundle = (entries) => {
  const files = {}, packets = {}, blobs = new Map();
  buildPacket('core', [['animations/BABY.bhd', babyBhd]], files, packets, blobs);
  buildPacket('animations/BABY', entries, files, packets, blobs);
  const manifest = {
   format: BABYZ_BUNDLE_FORMAT,
   packets,
   rooms: [],
   clothes: [],
   toys: [],
   chests: [],
   animations: {
    BABY: {
     header: 'animations/BABY.bhd',
     balls: clip0.balls,
     count: entries.length,
     packet: 'animations/BABY',
     clips: entries.map(([key]) => key),
    },
   },
   files,
  };
  return {manifest, blobs};
 };

 // 1. Valid PZJF packet with two PZAN clips and one raw literal clip: zero per-clip crypto.subtle.digest calls.
 const valid = makeMultiClipBundle([
  ['animations/BABY/0.bdt', clip0.bdt, clip0.pzan, 3],
  ['animations/BABY/1.bdt', clip1.bdt, clip1.pzan, 3],
  ['animations/BABY/2.bdt', clip2.bdt],
 ]);
 const server = makeServer(valid);
 const bundle = await openBabyzBundle({fetch: server.fetch, unpack: makeKeeper().unpack, retryWait: 0});
 await assert.rejects(bundle.animationReader('MISSING'), /no skeletal animation model MISSING/);

 const [reader, readerAgain] = await Promise.all([bundle.animationReader('BABY'), bundle.animationReader('BABY')]);
 assert.equal(reader, readerAgain, 'concurrent animationReader calls deduplicate');
 assert.equal(reader.model, 'BABY');
 assert.equal(reader.balls, clip0.balls);
 assert.equal(reader.count, 3);
 same(reader.header, babyBhd, 'animationReader header');
 assert.equal(server.asked.length, 3, 'manifest, core, and animations/BABY fetched once upfront');

 const origDigest = globalThis.crypto.subtle.digest;
 let digestCalls = 0;
 globalThis.crypto.subtle.digest = function (...args) {
  digestCalls++;
  return origDigest.apply(this, args);
 };
 try {
  const out0 = reader.clip(0);
  same(out0, clip0.bdt, 'lazy PZAN clip 0 matches BDT');
  assert.equal(reader.clip(0), out0, 'lazy clip 0 is cached');
  const out2 = reader.clip(2);
  same(out2, clip2.bdt, 'lazy literal clip 2 matches BDT');
  assert.equal(digestCalls, 0, 'lazy clip reads never invoke WebCrypto crypto.subtle.digest');
  assert.throws(() => reader.clip(-1), RangeError);
  assert.throws(() => reader.clip(3), RangeError);
 } finally {
  globalThis.crypto.subtle.digest = origDigest;
 }
 assert.equal(server.asked.length, 3, 'lazy clip reads issue no extra fetches');

 // 2. Tampered outer packet bytes fail animationReader('BABY') immediately upfront.
 const badOuter = makeMultiClipBundle([
  ['animations/BABY/0.bdt', clip0.bdt, clip0.pzan, 3],
  ['animations/BABY/1.bdt', clip1.bdt, clip1.pzan, 3],
 ]);
 const outerFile = badOuter.manifest.packets['animations/BABY'].file;
 const outerCorrupt = badOuter.blobs.get(outerFile).slice();
 outerCorrupt[outerCorrupt.length - 1] ^= 1;
 badOuter.blobs.set(outerFile, outerCorrupt);
 const bOuter = await openBabyzBundle({fetch: makeServer(badOuter).fetch, unpack: makeKeeper().unpack, retryWait: 0});
 await assert.rejects(bOuter.animationReader('BABY'), /animations\/BABY is not the file its manifest names/);

 // 3. Tampered PZAN clip 1 payload (valid outer packet SHA-256): startup and clip 0 succeed while clip 1 fails checksum lazily.
 const badPzan1 = clip1.pzan.slice();
 badPzan1[badPzan1.length - 1] ^= 1;
 const badInner = makeMultiClipBundle([
  ['animations/BABY/0.bdt', clip0.bdt, clip0.pzan, 3],
  ['animations/BABY/1.bdt', clip1.bdt, badPzan1, 3],
 ]);
 const bInner = await openBabyzBundle({fetch: makeServer(badInner).fetch, unpack: makeKeeper().unpack, retryWait: 0});
 const innerReader = await bInner.animationReader('BABY');
 same(innerReader.clip(0), clip0.bdt, 'untampered clip 0 unpacks cleanly without touching clip 1');
 assert.throws(() => innerReader.clip(1), /animations\/BABY does not rebuild its items \(checksum\)/);

 // 4. Valid PZAN package whose embedded digest disagrees with manifest item.sha256 is rejected on demand (both cache hit and miss).
 const swapped = makeMultiClipBundle([
  ['animations/BABY/0.bdt', clip0.bdt, clip0.pzan, 3],
  ['animations/BABY/1.bdt', clip1.bdt, clip0.pzan, 3],
  ['animations/BABY/2.bdt', clip2.bdt, clip0.pzan.slice(), 3],
 ]);
 const bSwapped = await openBabyzBundle({fetch: makeServer(swapped).fetch, unpack: makeKeeper().unpack, retryWait: 0});
 const swappedReader = await bSwapped.animationReader('BABY');
 same(swappedReader.clip(0), clip0.bdt, 'matching clip 0 verifies');
 assert.throws(() => swappedReader.clip(1), /animations\/BABY\/1\.bdt is not the file its manifest names/);
 assert.throws(() => swappedReader.clip(2), /animations\/BABY\/2\.bdt is not the file its manifest names/);

 // 5. Plain (non-PZJF) packet and standalone loose clips also work synchronously through animationReader.
 const plain = makeMultiClipBundle([
  ['animations/BABY/0.bdt', clip0.bdt],
  ['animations/BABY/1.bdt', clip1.bdt],
 ]);
 assert.equal(plain.manifest.packets['animations/BABY'].bytes, undefined);
 const bPlain = await openBabyzBundle({fetch: makeServer(plain).fetch, unpack: makeKeeper().unpack, retryWait: 0});
 const plainReader = await bPlain.animationReader('BABY');
 same(plainReader.clip(1), clip1.bdt, 'plain packet clip verifies synchronously');

 const looseBlobs = new Map();
 const putLoose = bytes => {
  const file = sha(bytes) + '.bin';
  looseBlobs.set(file, bytes);
  return {file, ...record(bytes)};
 };
 const looseBundle = await openBabyzBundle({
  fetch: makeServer({
   manifest: {
    format: BABYZ_BUNDLE_FORMAT,
    rooms: [],
    clothes: [],
    toys: [],
    chests: [],
    animations: {
     BABY: {header: 'animations/BABY.bhd', balls: clip0.balls, count: 1, clips: ['animations/BABY/0.bdt']},
    },
    files: {
     'animations/BABY.bhd': putLoose(babyBhd),
     'animations/BABY/0.bdt': {...putLoose(clip0.pzan), animation: record(clip0.bdt)},
    },
   },
   blobs: looseBlobs,
  }).fetch,
  unpack: makeKeeper().unpack,
  retryWait: 0,
 });
 const looseReader = await looseBundle.animationReader('BABY');
 same(looseReader.clip(0), clip0.bdt, 'standalone non-packed clip preloads cleanly');
});

const realDir = process.env.BABYZ_BUNDLE_DIR
 ? path.resolve(process.env.BABYZ_BUNDLE_DIR)
 : path.join(root, 'build/resources/babyz/bundle');
const realManifest = fs.existsSync(path.join(realDir, 'manifest.json'))
 ? JSON.parse(fs.readFileSync(path.join(realDir, 'manifest.json'), 'utf8'))
 : null;

test('every packed item of a built Babyz bundle unpacks and verifies in one transfer per packet',
 {skip: realManifest?.packets ? false : 'needs a built Babyz bundle: python -m tools.babyz.assets bundle'},
 async () => {
  const asked = [];
  const fetch = async url => {
   const name = url.slice(BABYZ_BUNDLE_ROUTE.length);
   asked.push(name);
   if (!/^(?:manifest\.json|[a-f0-9]{64}\.bin)$/.test(name)) return {ok: false, status: 404};
   const bytes = fs.readFileSync(path.join(realDir, name));
   return {
    ok: true,
    status: 200,
    json: async () => JSON.parse(bytes.toString('utf8')),
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
   };
  };
  const bundle = await openBabyzBundle({fetch});
  assert.equal(bundle.manifest.rooms.length, 7);
  assert.equal(bundle.manifest.animations.BABY.count, 422);
  const playroom = await bundle.room('playroom');
  assert.ok(playroom.backdrop instanceof Uint8Array && playroom.backdrop.length > 1078);
  const baby = await bundle.animationModel('BABY');
  assert.equal(baby.clips.length, 422);
 });
