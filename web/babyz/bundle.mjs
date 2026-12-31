// The Babyz asset bundle loader (port addition; tools/babyz/assets/bundle.py writes it, and the server answers it at
// /api/babyz/bundle/ only when both the game chooser and Babyz are enabled).
//
// manifest.json names every item and packet by its content-addressed <SHA-256>.bin file. Every transfer is verified
// against its size and SHA-256 with WebCrypto before any decoder or caller sees it:
// - PZJF v1/v2 packets (../shared/browser-packet-form.js) rebuild pictures (PZJX kind 0), PCM sounds (PZSF kind 2) and
//   version-14 BDT skeletal animations (PZAN kind 3) in memory, and each item cut from a packet is checked against its
//   own size and SHA-256;
// - filmstrips cut FLM frame bytes from their rebuilt 8-bit BMP sheet using the version-101 FLH frame table and verify
//   the reconstructed FLM stream against its recorded size and SHA-256 ("frames");
// - tall asset-tree filmstrip sheets (such as ADPTDOOR and the picture books, up to 13,851 pixels tall while within
//   the 4,194,304-pixel total budget) unpack with the asset tree's trusted side bound after SHA-256 verification.
import {
 BROWSER_PICTURE_JXL_LIMITS,
 browserPictureJxlUnpackTurns,
 loadBrowserPictureJxl,
 readBrowserPictureJxlPackage,
} from '../shared/browser-picture-jxl.js';
import {
 browserPictureKeeper,
 browserPictureKeepSlots,
 browserPictureKeptInfo,
} from '../shared/browser-picture-keep.js';
import {readNativeApplicationJxl, rebuildNativeApplicationJxl} from '../shared/browser-packet-form.js';
import {unpackBrowserSprite} from '../shared/browser-sprite-package.js';
import {unpackBrowserSound} from '../shared/browser-sound-flac.js';
import {unpackBrowserAnimation} from '../shared/browser-animation-package.js';
import {createSha256} from '../shared/browser-file-backup.js';

export const BABYZ_BUNDLE_FORMAT = 'babyz-bundle-v1';
export const BABYZ_BUNDLE_ROUTE = '/api/babyz/bundle/';
export const BABYZ_ROOMS = Object.freeze([
 'playroom',
 'nursery',
 'kitchen',
 'family-room',
 'clothes-closet',
 'attic',
 'back-yard',
]);

const HASH = /^[a-f0-9]{64}$/;
const MOST = 64 * 1024 * 1024;
const PACKET_NAME = /^[A-Za-z0-9_]+(?:[/.-][A-Za-z0-9_]+)*$/;
const ITEM_NAME = /^[A-Za-z0-9_]+(?:[ .-][A-Za-z0-9_]+)*(?:\/[A-Za-z0-9_]+(?:[ .-][A-Za-z0-9_]+)*)*$/;

const plainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const sized = value => plainObject(value)
 && Number.isInteger(value.size) && value.size > 0 && value.size <= MOST
 && typeof value.sha256 === 'string' && HASH.test(value.sha256);

const sum = async bytes => [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))]
 .map(byte => byte.toString(16).padStart(2, '0')).join('');

const HEX_BYTE = Array.from({length: 256}, (_, i) => i.toString(16).padStart(2, '0'));
const hexBytes = bytes => {
 let out = '';
 for (let i = 0; i < bytes.length; i++) out += HEX_BYTE[bytes[i]];
 return out;
};
const sumSync = bytes => {
 const hash = createSha256();
 hash.update(bytes);
 return hash.hex();
};

const latin1 = bytes => {
 let out = '';
 for (const byte of bytes) out += String.fromCharCode(byte);
 return out;
};

let hostedPictureCodec = null;

function loadHostedPictureCodec() {
 hostedPictureCodec ??= Promise.all([
  import('/shared/browser-picture-jxl.js'),
  import('/shared/browser-picture-keep.js'),
 ]).then(([jxl, keep]) => ({jxl, keep}), error => {
  hostedPictureCodec = null;
  throw error;
 });
 return hostedPictureCodec;
}

async function defaultUnpackPicture(packed, options = {}) {
 const protocol = new URL(import.meta.url).protocol;
 const {jxl, keep} = protocol === 'http:' || protocol === 'https:'
  ? await loadHostedPictureCodec()
  : {
   jxl: {
    BROWSER_PICTURE_JXL_LIMITS,
    browserPictureJxlUnpackTurns,
    loadBrowserPictureJxl,
    readBrowserPictureJxlPackage,
   },
   keep: {
    browserPictureKeeper,
    browserPictureKeptInfo,
   },
  };
 const info = keep.browserPictureKeptInfo(packed);
 if (info.width > jxl.BROWSER_PICTURE_JXL_LIMITS.side || info.height > jxl.BROWSER_PICTURE_JXL_LIMITS.side) {
  if (options.signal?.aborted) throw options.signal.reason;
  await jxl.loadBrowserPictureJxl();
  if (options.signal?.aborted) throw options.signal.reason;
  return jxl.browserPictureJxlUnpackTurns(jxl.readBrowserPictureJxlPackage(packed), {trusted: true});
 }
 return keep.browserPictureKeeper().unpack(packed, options);
}

export function checkBabyzManifest(manifest) {
 const fail = detail => { throw Error(`The Babyz bundle manifest is not valid${detail ? ` (${detail})` : ''}.`); };
 if (!plainObject(manifest) || manifest.format !== BABYZ_BUNDLE_FORMAT || !plainObject(manifest.files)) fail('format');
 const fileEntries = Object.entries(manifest.files);
 if (!fileEntries.length) fail('empty files');
 const packets = manifest.packets ?? {};
 if (!plainObject(packets)) fail('packets');
 for (const [name, row] of Object.entries(packets)) {
  if (!PACKET_NAME.test(name) || !sized(row) || row.file !== row.sha256 + '.bin') fail(`packet ${name}`);
  if (row.bytes !== undefined && (!Number.isInteger(row.bytes) || row.bytes < 1 || row.bytes > MOST)) fail(`packet bytes ${name}`);
 }
 for (const [name, row] of fileEntries) {
  if (!ITEM_NAME.test(name) || !sized(row)) fail(`item ${name}`);
  if (row.packet === undefined) {
   if (row.file !== row.sha256 + '.bin') fail(`file ${name}`);
  } else {
   const packet = typeof row.packet === 'string' && Object.hasOwn(packets, row.packet) ? packets[row.packet] : fail(`missing packet ${row.packet}`);
   const limit = packet.bytes ?? packet.size;
   if (row.file !== undefined || row.sound !== undefined || row.animation !== undefined
    || !Number.isInteger(row.offset) || row.offset < 0 || row.offset + row.size > limit) fail(`packed item ${name}`);
  }
  if (row.picture !== undefined && !sized(row.picture)) fail(`picture ${name}`);
  if (row.frames !== undefined && !(sized(row.frames) && row.picture)) fail(`frames ${name}`);
  if (row.sound !== undefined && !(sized(row.sound) && !row.picture && !row.animation)) fail(`sound ${name}`);
  if (row.animation !== undefined && !(sized(row.animation) && !row.picture && !row.sound)) fail(`animation ${name}`);
  if (row.source !== undefined && !plainObject(row.source)) fail(`source ${name}`);
 }
 const hasFile = key => typeof key === 'string' && Object.hasOwn(manifest.files, key);
 const hasStrip = stem => typeof stem === 'string' && hasFile(stem + '.flh') && hasFile(stem + '.flm');
 if (!Array.isArray(manifest.rooms) || !Array.isArray(manifest.clothes)
  || !Array.isArray(manifest.toys) || !Array.isArray(manifest.chests)
  || !plainObject(manifest.animations)) fail('catalogs');
 for (const room of manifest.rooms) {
  if (!plainObject(room) || typeof room.slug !== 'string' || !PACKET_NAME.test(room.slug)
   || typeof room.name !== 'string' || !room.name
   || (room.backdrop !== null && room.backdrop !== undefined && !hasFile(room.backdrop))
   || (room.icon !== null && room.icon !== undefined && !hasFile(room.icon))
   || !Array.isArray(room.surfaceMaps) || !room.surfaceMaps.every(hasFile)
   || !Array.isArray(room.filmstrips) || !room.filmstrips.every(hasStrip)) fail('room');
 }
 for (const group of [manifest.clothes, manifest.toys, manifest.chests]) {
  for (const item of group) {
   if (!plainObject(item) || typeof item.slug !== 'string' || !PACKET_NAME.test(item.slug)
    || typeof item.name !== 'string' || !item.name
    || !Array.isArray(item.filmstrips) || !item.filmstrips.every(hasStrip)) fail('catalog item');
  }
 }
 for (const [model, row] of Object.entries(manifest.animations)) {
  if (!/^[A-Z0-9_]+$/.test(model) || !plainObject(row) || !hasFile(row.header)
   || !Number.isInteger(row.balls) || row.balls < 1 || row.balls > 256
   || !Number.isInteger(row.count) || row.count < 1 || row.count > 2000
   || !Array.isArray(row.clips) || row.clips.length !== row.count || !row.clips.every(hasFile)) fail(`animation ${model}`);
 }
 if (manifest.soundBanks !== undefined) {
  if (!plainObject(manifest.soundBanks)) fail('soundBanks');
  for (const [bank, row] of Object.entries(manifest.soundBanks)) {
   if (!PACKET_NAME.test(bank) || !plainObject(row)
    || (row.packet !== undefined && !Object.hasOwn(packets, row.packet))
    || !Array.isArray(row.sounds) || !row.sounds.every(hasFile)) fail(`soundBank ${bank}`);
  }
 }
 return manifest;
}

// Version-101 FLH frame table: 12-byte header, then 40 bytes per frame.
export function readBabyzFrameTable(bytes) {
 if (!(bytes instanceof Uint8Array)) throw Error('Filmstrip frame table must be a Uint8Array.');
 if (bytes.length > 0 && bytes[0] === 0x7b) {
  let doc;
  try { doc = JSON.parse(new TextDecoder().decode(bytes)); } catch { doc = null; }
  if (!doc || doc.format !== 'reframed-flh-v1' || doc.version !== 101 || !Array.isArray(doc.frames) || !doc.frames.length) {
   throw Error('Not a version 101 filmstrip frame table.');
  }
  return doc.frames.map((f, i) => {
   const [left, top, right, bottom] = Array.isArray(f.bounds) ? f.bounds : [0, -1, 0, 0];
   if (right < left || bottom < top) throw Error(`Filmstrip frame ${i} has a negative size.`);
   const width = right - left, height = bottom - top;
   return {
    index: i, name: String(f.name ?? ''), left, top, right, bottom, width, height,
    stride: width + 3 & ~3,
    flags: (f.flags ?? 0) >>> 0,
    offset: f.offset >>> 0,
   };
  });
 }
 const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
 if (bytes.length < 12 || view.getUint32(0, true) !== 101) throw Error('Not a version 101 filmstrip frame table.');
 const count = view.getUint16(4, true);
 if (!count || bytes.length !== 12 + 40 * count) throw Error('The filmstrip frame table length does not match its frame count.');
 return Array.from({length: count}, (_, i) => {
  const at = 12 + 40 * i;
  const left = view.getInt16(at, true), top = view.getInt16(at + 2, true);
  const right = view.getInt16(at + 4, true), bottom = view.getInt16(at + 6, true);
  if (right < left || bottom < top) throw Error(`Filmstrip frame ${i} has a negative size.`);
  const name = latin1(bytes.subarray(at + 16, at + 32)).split('\0')[0];
  const width = right - left, height = bottom - top;
  return {
   index: i, name, left, top, right, bottom, width, height,
   stride: width + 3 & ~3,
   flags: view.getUint32(at + 32, true),
   offset: view.getUint32(at + 36, true),
  };
 });
}

// Rebuilds the original FLM stream from its stacked 8-bit bottom-up BMP sheet (inverse of filmstrips.py sheet()).
export function babyzSheetFrames(table, bmp) {
 if (!(bmp instanceof Uint8Array)) throw Error('Filmstrip sheet must be a Uint8Array.');
 const view = new DataView(bmp.buffer, bmp.byteOffset, bmp.byteLength);
 const blocks = new Map();
 for (const frame of table) {
  if (frame.width && frame.height && !blocks.has(frame.offset)) blocks.set(frame.offset, frame);
 }
 const order = [...blocks.keys()].sort((a, b) => a - b).map(offset => blocks.get(offset));
 let size = 0;
 for (const frame of order) {
  if (frame.offset !== size) throw Error('The filmstrip frames have gaps or overlap.');
  size += frame.stride * frame.height;
 }
 if (!order.length) throw Error('The filmstrip has no frame with pixels.');
 const width = Math.max(...order.map(frame => frame.stride));
 const height = order.reduce((total, frame) => total + frame.height, 0);
 if (bmp.length < 54 || bmp[0] !== 0x42 || bmp[1] !== 0x4d
  || view.getUint32(14, true) !== 40 || view.getInt32(18, true) !== width || view.getInt32(22, true) !== height
  || view.getUint16(28, true) !== 8 || view.getUint32(30, true) !== 0) {
  throw Error('The sheet is not the uncompressed 8-bit bitmap its frame table needs.');
 }
 const data = view.getUint32(10, true);
 if (bmp.length < data + width * height) throw Error('The sheet is cut short.');
 const out = new Uint8Array(size);
 let source = data;
 for (let i = order.length - 1; i >= 0; i--) {
  const frame = order[i], end = source + frame.height * width;
  if (frame.stride === width) {
   out.set(bmp.subarray(source, end), frame.offset);
  } else {
   let target = frame.offset;
   for (let line = source; line < end; line += width) {
    out.set(bmp.subarray(line, line + frame.stride), target);
    target += frame.stride;
   }
  }
  source = end;
 }
 return out;
}

function filmstripFromTable(table, flm) {
 const frames = table.map(frame => {
  const span = frame.stride * frame.height;
  if (frame.offset + span > flm.length) throw Error(`Filmstrip frame ${frame.index} lies outside its pixels.`);
  return {...frame, pixels: flm.subarray(frame.offset, frame.offset + span)};
 });
 const firstByName = new Map();
 for (const frame of frames) if (!firstByName.has(frame.name)) firstByName.set(frame.name, frame.index);
 return {
  flm,
  frames,
  named(name) {
   const index = firstByName.get(name);
   if (index === undefined) throw Error(`The filmstrip has no frame ${name}.`);
   return frames[index];
  },
 };
}

export function readBabyzFilmstrip(flh, flm) {
 return filmstripFromTable(readBabyzFrameTable(flh), flm);
}

export async function readBabyzSheetFilmstrip(flh, sheet, verifyFrames = null) {
 const table = readBabyzFrameTable(flh);
 const flm = babyzSheetFrames(table, sheet);
 if (verifyFrames) await verifyFrames(flm);
 return filmstripFromTable(table, flm);
}

const BrowserResponse = globalThis.Response;
const responseArrayBuffer = BrowserResponse?.prototype.arrayBuffer;

export async function openBabyzBundle({
 fetch = globalThis.fetch,
 signal,
 route = BABYZ_BUNDLE_ROUTE,
 onProgress = null,
 unpack = defaultUnpackPicture,
 retryWait = 400,
} = {}) {
 const checkLifetime = () => { if (signal?.aborted) throw signal.reason; };
 checkLifetime();
 const baseRoute = route.endsWith('/') ? route : route + '/';
 const request = signal ? {signal} : undefined;

 async function transfer(file, init, what, read) {
  for (let attempt = 0; ; attempt++) {
   let failure;
   try {
    const answer = await fetch(baseRoute + file, init);
    checkLifetime();
    if (answer.ok) return {answer, body: await read(answer)};
    if (answer.status !== 408 && answer.status !== 429 && !(answer.status >= 500)) return {answer};
    failure = Error(`Cannot load ${what} (HTTP ${answer.status}).`);
   } catch (error) {
    checkLifetime();
    if (!(error instanceof TypeError)) throw error;
    failure = Error(`Cannot load ${what}: ${error.message}`, {cause: error});
   }
   if (attempt === 2) throw failure;
   await new Promise(resolve => setTimeout(resolve, retryWait * (attempt + 1)));
   checkLifetime();
  }
 }

 const {answer: response, body: listed} = await transfer(
  'manifest.json',
  {cache: 'no-cache', ...request},
  'the Babyz bundle',
  answer => answer.json(),
 );
 checkLifetime();
 if (response.status === 404) throw Object.assign(Error('This server has no Babyz bundle.'), {missing: true});
 if (!response.ok) throw Error(`Cannot load the Babyz bundle (HTTP ${response.status}).`);
 const manifest = checkBabyzManifest(listed);
 checkLifetime();

 const row = name => Object.hasOwn(manifest.files, name)
  ? manifest.files[name]
  : (() => { throw Error(`The Babyz bundle has no ${name}.`); })();

 async function checked(bytes, record, what, privateBytes = false) {
  const digest = bytes instanceof Uint8Array && bytes.length === record.size ? await sum(bytes) : null;
  checkLifetime();
  if (digest === null || digest !== record.sha256) {
   throw Error(`The Babyz bundle's ${what} is not the file its manifest names.`);
  }
  return {bytes, digest: privateBytes ? digest : undefined};
 }

 const waiting = [];
 let available = 6;
 const asked = {files: 0, bytes: 0}, come = {files: 0, bytes: 0};
 const progressed = () => onProgress?.({
  files: {done: come.files, count: asked.files},
  bytes: {loaded: come.bytes, total: asked.bytes},
 });
 signal?.addEventListener('abort', () => { for (const wake of waiting.splice(0)) wake(); }, {once: true});

 const keeper = {
  unpack: (packed, options) => unpack(packed, options),
  slots: browserPictureKeepSlots(globalThis.navigator),
 };

 async function fetchVerifiedBlob(name, item) {
  checkLifetime();
  if (available > 0) available--;
  else {
   await new Promise(resolve => waiting.push(resolve));
   checkLifetime();
  }
  try {
   asked.files++;
   asked.bytes += item.size;
   progressed();
   const {answer, body} = await transfer(item.file, request, `${name} of the Babyz bundle`, async answer => {
    const readBody = answer.arrayBuffer;
    const privateBytes = typeof BrowserResponse === 'function' && readBody === responseArrayBuffer && answer instanceof BrowserResponse;
    return {privateBytes, bytes: new Uint8Array(await readBody.call(answer))};
   });
   checkLifetime();
   if (!answer.ok) throw Error(`Cannot load ${name} of the Babyz bundle (HTTP ${answer.status}).`);
   const {privateBytes, bytes} = body;
   come.files++;
   come.bytes += item.size;
   progressed();
   checkLifetime();
   return await checked(bytes, item, name, privateBytes);
  } finally {
   if (waiting.length) waiting.shift()();
   else available++;
  }
 }

 async function readFile(name, item) {
  const raw = await fetchVerifiedBlob(name, item);
  if (item.bytes !== undefined) {
   try {
    return {bytes: await rebuildNativeApplicationJxl(raw.bytes, item.bytes, keeper, request)};
   } catch (error) {
    checkLifetime();
    if (!error?.reason) throw error;
    throw Error(`The Babyz bundle's ${name} does not rebuild its items (${error.reason}).`, {cause: error});
   }
  }
  if (item.picture) {
   const rebuilt = await unpack(raw.bytes, request);
   checkLifetime();
   return await checked(rebuilt, item.picture, name + ' (rebuilt)');
  }
  if (item.sound) {
   let rebuilt = null;
   try { rebuilt = unpackBrowserSound(raw.bytes, {verify: false}); }
   catch (error) { if (!error?.reason) throw error; }
   return await checked(rebuilt, item.sound, name + ' (rebuilt)', true);
  }
  if (item.animation) {
   let rebuilt = null;
   try { rebuilt = unpackBrowserAnimation(raw.bytes, {verify: false}); }
   catch (error) { if (!error?.reason) throw error; }
   return await checked(rebuilt, item.animation, name + ' (rebuilt)', true);
  }
  return raw;
 }

 const pendingFiles = new Map();
 const packetReaders = new Map();
 const packets = new Map();

 function ensurePacketReader(name) {
  const packetsTable = manifest.packets ?? {};
  if (!Object.hasOwn(packetsTable, name)) throw Error(`The Babyz bundle has no packet ${name}.`);
  let pending = packetReaders.get(name);
  if (!pending) {
   const meta = packetsTable[name];
   pending = (async () => {
    const raw = await fetchVerifiedBlob(name, meta);
    if (meta.bytes === undefined) {
     return {
      whole: async () => raw.bytes,
      slice: async (offset, size) => raw.bytes.slice(offset, offset + size),
      canSliceSync: (offset, size) =>
       Number.isInteger(offset) && Number.isInteger(size) && offset >= 0 && size >= 0 && offset + size <= raw.bytes.length,
      sliceSync(offset, size, expectedSha256 = null, what = name) {
       if (!Number.isInteger(offset) || !Number.isInteger(size) || offset < 0 || size < 0 || offset + size > raw.bytes.length) {
        return null;
       }
       const part = raw.bytes.subarray(offset, offset + size);
       if (expectedSha256 !== null && sumSync(part) !== expectedSha256) {
        throw Error(`The Babyz bundle's ${what} is not the file its manifest names.`);
       }
       return part;
      },
     };
    }
    let parsed;
    try {
     parsed = readNativeApplicationJxl(raw.bytes, meta.bytes);
    } catch (error) {
     checkLifetime();
     if (!error?.reason) throw error;
     throw Error(`The Babyz bundle's ${name} does not rebuild its items (${error.reason}).`, {cause: error});
    }
    const literals = [];
    const placeByOffset = new Map();
    let from = parsed.rest, at = 0;
    for (const place of parsed.places) {
     if (place.offset > at) {
      const span = place.offset - at;
      literals.push({start: at, end: place.offset, formOffset: from});
      from += span;
     }
     placeByOffset.set(place.offset, place);
     at = place.offset + place.length;
    }
    if (meta.bytes > at) {
     literals.push({start: at, end: meta.bytes, formOffset: from});
    }
    const decodedPackages = new Map();
    const syncDecoded = new Map();
    let rebuiltWhole = null;

    function unpackPackage(pkgIndex, expectedLength) {
     let job = decodedPackages.get(pkgIndex);
     if (!job) {
      const range = parsed.packages[pkgIndex];
      const packed = raw.bytes.subarray(range.start, range.end);
      job = (async () => {
       let out;
       try {
        if (range.kind === 0) out = await keeper.unpack(packed, request);
        else if (range.kind === 1) out = unpackBrowserSprite(packed, {verify: false});
        else if (range.kind === 2) out = unpackBrowserSound(packed, {verify: false});
        else if (range.kind === 3) out = unpackBrowserAnimation(packed, {verify: false});
       } catch (error) {
        checkLifetime();
        if (!error?.reason) throw error;
        throw Error(`The Babyz bundle's ${name} does not rebuild its items (${error.reason}).`, {cause: error});
       }
       checkLifetime();
       if (!(out instanceof Uint8Array) || out.length !== expectedLength) {
        throw Error(`The Babyz bundle's ${name} does not rebuild its items (picture).`);
       }
       return out;
      })();
      decodedPackages.set(pkgIndex, job);
      job.catch(() => { if (decodedPackages.get(pkgIndex) === job) decodedPackages.delete(pkgIndex); });
     }
     return job;
    }

    function findLiteral(offset, end) {
     let low = 0, high = literals.length - 1;
     while (low <= high) {
      const mid = (low + high) >> 1;
      const seg = literals[mid];
      if (offset < seg.start) high = mid - 1;
      else if (offset >= seg.end) low = mid + 1;
      else return end <= seg.end ? seg : null;
     }
     return null;
    }

    function buildWhole() {
     if (rebuiltWhole) return Promise.resolve(rebuiltWhole);
     let job = packets.get(name);
     if (!job) {
      job = (async () => {
       try {
        const bytes = await rebuildNativeApplicationJxl(raw.bytes, meta.bytes, keeper, request);
        rebuiltWhole = bytes;
        return bytes;
       } catch (error) {
        checkLifetime();
        if (!error?.reason) throw error;
        throw Error(`The Babyz bundle's ${name} does not rebuild its items (${error.reason}).`, {cause: error});
       }
      })();
      packets.set(name, job);
      job.catch(() => { if (packets.get(name) === job) packets.delete(name); });
     }
     return job;
    }

    async function slice(offset, size) {
     if (rebuiltWhole) return rebuiltWhole.slice(offset, offset + size);
     const place = placeByOffset.get(offset);
     if (place && place.length === size) {
      const bytes = await unpackPackage(place.package, place.length);
      return bytes.slice();
     }
     const seg = findLiteral(offset, offset + size);
     if (seg) {
      const pos = seg.formOffset + (offset - seg.start);
      return raw.bytes.slice(pos, pos + size);
     }
     const whole = await buildWhole();
     return whole.slice(offset, offset + size);
    }

    function canSliceSync(offset, size) {
     if (!Number.isInteger(offset) || !Number.isInteger(size) || offset < 0 || size < 0 || offset + size > meta.bytes) {
      return false;
     }
     if (rebuiltWhole) return true;
     const place = placeByOffset.get(offset);
     if (place && place.length === size) return parsed.packages[place.package].kind === 3;
     return findLiteral(offset, offset + size) !== null;
    }

    function sliceSync(offset, size, expectedSha256 = null, what = name) {
     if (!Number.isInteger(offset) || !Number.isInteger(size) || offset < 0 || size < 0 || offset + size > meta.bytes) {
      return null;
     }
     if (rebuiltWhole) {
      const part = rebuiltWhole.subarray(offset, offset + size);
      if (expectedSha256 !== null && sumSync(part) !== expectedSha256) {
       throw Error(`The Babyz bundle's ${what} is not the file its manifest names.`);
      }
      return part;
     }
     const place = placeByOffset.get(offset);
     if (place && place.length === size) {
      const range = parsed.packages[place.package];
      if (range.kind !== 3) return null;
      let entry = syncDecoded.get(place.package);
      if (!entry) {
       const packed = raw.bytes.subarray(range.start, range.end);
       if (expectedSha256 !== null && packed.length >= 56
        && packed[0] === 0x50 && packed[1] === 0x5a && packed[2] === 0x41 && packed[3] === 0x4e
        && hexBytes(packed.subarray(24, 56)) !== expectedSha256) {
        throw Error(`The Babyz bundle's ${what} is not the file its manifest names.`);
       }
       let out;
       try {
        out = unpackBrowserAnimation(packed, {verify: true});
       } catch (error) {
        if (!error?.reason) throw error;
        throw Error(`The Babyz bundle's ${name} does not rebuild its items (${error.reason}).`, {cause: error});
       }
       if (!(out instanceof Uint8Array) || out.length !== size) {
        throw Error(`The Babyz bundle's ${name} does not rebuild its items (animation).`);
       }
       entry = {bytes: out, sha256: hexBytes(packed.subarray(24, 56))};
       syncDecoded.set(place.package, entry);
      }
      if (expectedSha256 !== null && entry.sha256 !== expectedSha256) {
       throw Error(`The Babyz bundle's ${what} is not the file its manifest names.`);
      }
      return entry.bytes;
     }
     const seg = findLiteral(offset, offset + size);
     if (seg) {
      const pos = seg.formOffset + (offset - seg.start);
      const part = raw.bytes.subarray(pos, pos + size);
      if (expectedSha256 !== null && sumSync(part) !== expectedSha256) {
       throw Error(`The Babyz bundle's ${what} is not the file its manifest names.`);
      }
      return part;
     }
     return null;
    }

    return {whole: buildWhole, slice, canSliceSync, sliceSync};
   })();
   packetReaders.set(name, pending);
   pending.catch(() => { if (packetReaders.get(name) === pending) packetReaders.delete(name); });
  }
  return pending;
 }

 async function packet(name) {
  const reader = await ensurePacketReader(name);
  return reader.whole();
 }

 async function verifiedFile(name) {
  checkLifetime();
  const item = row(name);
  if (item.packet !== undefined) {
   const reader = await ensurePacketReader(item.packet);
   checkLifetime();
   const part = await reader.slice(item.offset, item.size);
   checkLifetime();
   return checked(part, item, name, true);
  }
  const rebuilt = item.picture ?? item.sound ?? item.animation;
  const key = item.file + ':' + item.size + (rebuilt ? ':' + rebuilt.sha256 + ':' + rebuilt.size : '');
  const existing = pendingFiles.get(key);
  if (existing) {
   const {bytes, digest} = await existing;
   return {bytes: new Uint8Array(bytes), digest};
  }
  const pending = readFile(name, item);
  pendingFiles.set(key, pending);
  try { return await pending; }
  finally { pendingFiles.delete(key); }
 }

 const file = async name => (await verifiedFile(name)).bytes;
 const json = async name => JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(await file(name)));
 const text = async (name, encoding = 'windows-1252') => new TextDecoder(encoding).decode(await file(name));

 async function filmstrip(name) {
  const sheetRow = row(name + '.flm');
  if (!sheetRow.frames) throw Error(`The Babyz bundle's ${name}.flm has no filmstrip frame record.`);
  const [flh, sheet] = await Promise.all([file(name + '.flh'), file(name + '.flm')]);
  return readBabyzSheetFilmstrip(flh, sheet, frames => checked(frames, sheetRow.frames, name + ' (frames)'));
 }

 async function animationModel(modelName) {
  const entry = Object.hasOwn(manifest.animations, modelName) ? manifest.animations[modelName] : null;
  if (!entry) throw Error(`The Babyz bundle has no skeletal animation model ${modelName}.`);
  const [header, ...clips] = await Promise.all([file(entry.header), ...entry.clips.map(file)]);
  return {model: modelName, balls: entry.balls, header, clips};
 }

 const animationReaders = new Map();

 function animationReader(modelName) {
  const entry = Object.hasOwn(manifest.animations, modelName) ? manifest.animations[modelName] : null;
  if (!entry) return Promise.reject(Error(`The Babyz bundle has no skeletal animation model ${modelName}.`));
  let pending = animationReaders.get(modelName);
  if (!pending) {
   pending = (async () => {
    checkLifetime();
    const packetNames = new Set();
    const looseIndices = [];
    for (let i = 0; i < entry.clips.length; i++) {
     const item = row(entry.clips[i]);
     if (item.packet !== undefined) packetNames.add(item.packet);
     else looseIndices.push(i);
    }
    const packetList = [...packetNames];
    const [header, readers, looseBytes] = await Promise.all([
     file(entry.header),
     Promise.all(packetList.map(ensurePacketReader)),
     Promise.all(looseIndices.map(i => file(entry.clips[i]))),
    ]);
    checkLifetime();
    const readerByPacket = new Map(packetList.map((packetName, idx) => [packetName, readers[idx]]));
    const clipCache = new Array(entry.clips.length);
    for (let j = 0; j < looseIndices.length; j++) {
     clipCache[looseIndices[j]] = looseBytes[j];
    }
    const eagerIndices = [];
    for (let i = 0; i < entry.clips.length; i++) {
     if (clipCache[i] !== undefined) continue;
     const item = row(entry.clips[i]);
     const reader = readerByPacket.get(item.packet);
     if (!reader.canSliceSync(item.offset, item.size)) eagerIndices.push(i);
    }
    if (eagerIndices.length) {
     const eagerBytes = await Promise.all(eagerIndices.map(i => file(entry.clips[i])));
     checkLifetime();
     for (let j = 0; j < eagerIndices.length; j++) {
      clipCache[eagerIndices[j]] = eagerBytes[j];
     }
    }
    function clip(groupIndex) {
     if (!Number.isInteger(groupIndex) || groupIndex < 0 || groupIndex >= entry.clips.length) {
      throw new RangeError(`The Babyz bundle animation ${modelName} has no clip ${groupIndex}.`);
     }
     let bytes = clipCache[groupIndex];
     if (!bytes) {
      const clipKey = entry.clips[groupIndex];
      const item = row(clipKey);
      const reader = readerByPacket.get(item.packet);
      bytes = reader.sliceSync(item.offset, item.size, item.sha256, clipKey);
      if (!bytes) {
       throw Error(`The Babyz bundle's ${clipKey} cannot be read synchronously.`);
      }
      clipCache[groupIndex] = bytes;
     }
     return bytes;
    }
    return {model: modelName, balls: entry.balls, header, count: entry.clips.length, clip};
   })();
   animationReaders.set(modelName, pending);
   pending.catch(() => { if (animationReaders.get(modelName) === pending) animationReaders.delete(modelName); });
  }
  return pending;
 }

 async function room(roomSlug) {
  const entry = manifest.rooms.find(candidate => candidate.slug === roomSlug);
  if (!entry) throw Error(`The Babyz bundle has no room ${roomSlug}.`);
  if (entry.packet && manifest.packets?.[entry.packet]) await packet(entry.packet);
  const [backdrop, icon, surfaceMaps, filmstrips] = await Promise.all([
   entry.backdrop ? file(entry.backdrop) : null,
   entry.icon ? file(entry.icon) : null,
   Promise.all(entry.surfaceMaps.map(json)),
   Promise.all(entry.filmstrips.map(async stem => [stem.split('/').pop(), await filmstrip(stem)])),
  ]);
  return {
   ...entry,
   backdrop,
   icon,
   surfaceMaps,
   filmstrips: new Map(filmstrips),
  };
 }

 async function soundBank(bankName) {
  const banks = manifest.soundBanks ?? {};
  const entry = Object.hasOwn(banks, bankName) ? banks[bankName] : null;
  if (!entry) throw Error(`The Babyz bundle has no sound bank ${bankName}.`);
  if (entry.packet && manifest.packets?.[entry.packet]) await packet(entry.packet);
  const pairs = await Promise.all(entry.sounds.map(async key => [key, await file(key)]));
  return new Map(pairs);
 }

 return {manifest, file, json, text, filmstrip, packet, animationModel, animationReader, room, soundBank};
}
