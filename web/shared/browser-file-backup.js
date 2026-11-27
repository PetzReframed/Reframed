import { zipSync, Inflate } from "../vendor/fflate.js";

// Bounded, in-memory v1 container; exceeding any limit rejects the whole backup.
export const FILE_BACKUP_LIMITS = Object.freeze({
  archiveBytes: 256 * 1024 * 1024,
  fileBytes: 256 * 1024 * 1024,
  manifestBytes: 4 * 1024 * 1024,
  files: 4096,
  nameBytes: 1024,
  inflateStallBytes: 128 * 1024,
});
export const FILE_BACKUP_FORMAT = "petz-file-library";
export const FILE_BACKUP_VERSION = 1;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const pathPattern = /^(?:manifest\.json|files\/[0-9a-f]{64})$/;
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n >>> 0;
});
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
// CRC-32 continued over another piece: crc32Update(crc32Update(0, a), b) is crc32 of a then b.
export function crc32Update(crc, bytes) {
  crc = ~crc >>> 0;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
// SHA-256 taken piece by piece (WebCrypto hashes only a whole array), for files read a piece at a time.
const SHA256_K = Uint32Array.from([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d,
  0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export function createSha256() {
  const state = Uint32Array.from([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), w = new Uint32Array(64), block = new Uint8Array(64);
  let used = 0, length = 0;
  function compress(bytes, at) {
    for (let i = 0; i < 16; i++, at += 4) w[i] = bytes[at] << 24 | bytes[at + 1] << 16 | bytes[at + 2] << 8 | bytes[at + 3];
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      w[i] = (((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + w[i - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10)) + w[i - 16]) | 0;
    }
    let a = state[0], b = state[1], c = state[2], d = state[3], e = state[4], f = state[5], g = state[6], h = state[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + SHA256_K[i] + w[i]) | 0;
      const t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    state[0] += a; state[1] += b; state[2] += c; state[3] += d; state[4] += e; state[5] += f; state[6] += g; state[7] += h;
  }
  return {
    update(bytes) {
      let at = 0;
      length += bytes.length;
      if (used) { at = Math.min(64 - used, bytes.length); block.set(bytes.subarray(0, at), used); used += at; if (used < 64) return; compress(block, 0); used = 0; }
      for (; at + 64 <= bytes.length; at += 64) compress(bytes, at);
      if (at < bytes.length) { block.set(bytes.subarray(at), 0); used = bytes.length - at; }
    },
    hex() {
      const tail = new Uint8Array(used + 9 > 64 ? 128 : 64), view = new DataView(tail.buffer);
      tail.set(block.subarray(0, used)); tail[used] = 0x80;
      view.setUint32(tail.length - 8, Math.floor(length / 0x20000000)); view.setUint32(tail.length - 4, (length * 8) >>> 0);
      for (let at = 0; at < tail.length; at += 64) compress(tail, at);
      return Array.from(state, x => x.toString(16).padStart(8, "0")).join("");
    },
  };
}
// Reads a Blob a piece at a time into one buffer of its own (a BYOB reader where the browser has one), handing each
// piece to each(bytes) before the next read reuses the memory: a file of any size costs about one buffer.
export async function readBlobInPieces(blob, each, size = 1024 * 1024) {
  let reader = null;
  try { reader = blob.stream().getReader({ mode: "byob" }); } catch { reader = null; }
  if (!reader) {
    for (let at = 0; at < blob.size; at += size) each(new Uint8Array(await blob.slice(at, Math.min(blob.size, at + size)).arrayBuffer()));
    return;
  }
  let buffer = new ArrayBuffer(size);
  try {
    for (;;) {
      const { done, value } = await reader.read(new Uint8Array(buffer));
      if (done) break;
      each(value); buffer = value.buffer;
    }
  } finally { reader.releaseLock(); }
}
// A DEFLATE member inflated to exactly its declared size. Never hand the inflater an entire potential bomb: each input
// chunk bounds transient expansion, while the cumulative output is exact.
function inflateExact(input, size) {
  const output = new Uint8Array(size);
  let written = 0, stalled = 0;
  const inflater = new Inflate(chunk => {
    if (written + chunk.length > size) invalid("decompressed size exceeds declared size.");
    output.set(chunk, written);
    written += chunk.length;
  });
  for (let offset = 0; offset < input.length; offset += 1024) {
    const chunk = input.subarray(offset, offset + 1024), before = written;
    inflater.push(chunk, offset + 1024 >= input.length);
    stalled = written === before ? stalled + chunk.length : 0;
    // fflate retains unread input. Bound nonproductive streams (including
    // large padding after an end marker), not just their expanded output.
    if (stalled > FILE_BACKUP_LIMITS.inflateStallBytes) invalid("DEFLATE no-progress resource limit exceeded.");
  }
  if (!input.length || written !== size) invalid("decompressed size mismatch.");
  return output;
}
function invalid(message) { throw new Error(`Invalid file library backup: ${message}`); }

// ISO 8601 basic UTC form keeps timestamps valid in Windows filenames.
export function backupArchiveFilename(prefix) {
  return `${prefix}-${new Date().toISOString().replace(/[-:]/g, "")}.zip`;
}

export function encodeFileBackup(manifest, files) {
  const members = {};
  for (const { id, bytes } of files) {
    if (!/^[0-9a-f]{64}$/.test(id) || members[`files/${id}`]) invalid("duplicate or invalid file identity.");
    members[`files/${id}`] = bytes;
  }
  const bytes = encodeBackupArchive("manifest.json", manifest, members);
  return new File([bytes], backupArchiveFilename("petz-file-library"), { type: "application/zip", lastModified: 0 });
}

// The same bounded container with named members ({path: bytes}) and a named
// manifest; the player backup (browser-player-backup.js) uses it.
export function encodeBackupArchive(manifestName, manifest, members, {maxBytes=null}={}) {
  const archiveLimit=maxBytes===null?FILE_BACKUP_LIMITS.archiveBytes:Math.min(FILE_BACKUP_LIMITS.archiveBytes,maxBytes);
  if(!Number.isSafeInteger(archiveLimit)||archiveLimit<=0)invalid("archive size limit.");
  const metadata = encoder.encode(JSON.stringify(manifest));
  if (metadata.length > FILE_BACKUP_LIMITS.manifestBytes) invalid("manifest size limit exceeded.");
  const paths = Object.keys(members);
  if (paths.length > FILE_BACKUP_LIMITS.files) invalid("file count limit exceeded.");
  const entries = { [manifestName]: metadata };
  let total = 0;
  for (const path of paths) {
    total += members[path].length;
    if (total > FILE_BACKUP_LIMITS.fileBytes) invalid("expanded size limit exceeded.");
    entries[path] = members[path];
  }
  // STORE avoids costly recompression of original packages. Fixed ZIP metadata
  // makes repeated exports of the same snapshot byte-for-byte deterministic.
  const overhead = Object.keys(entries).reduce((sum, path) => sum + 76 + encoder.encode(path).length * 2, 22);
  if (total + metadata.length + overhead > archiveLimit) invalid("archive size limit exceeded.");
  const bytes = zipSync(entries, { level: 0, mtime: new Date(1980, 0, 1) });
  if (bytes.length > archiveLimit) invalid("archive size limit exceeded.");
  return bytes;
}

export async function decodeFileBackup(file) {
  const { manifest, members } = await decodeBackupArchive(file, "manifest.json", pathPattern), files = new Map();
  for (const [path, bytes] of members) files.set(path.slice(6), bytes);
  return { manifest, files };
}

// Reads a container whose member paths all match `pattern` (which must accept
// `manifestName`); returns the parsed manifest and every other member's bytes.
export async function decodeBackupArchive(file, manifestName, pattern, options = {}) {
  if (options===null || typeof options!=="object" || Array.isArray(options)) invalid("decoder options object required.");
  const maxima = {...FILE_BACKUP_LIMITS, memberBytes:64 * 1024 * 1024};
  const allowed = new Set(['archiveBytes','fileBytes','manifestBytes','files','nameBytes','memberBytes','methods','caseFoldPaths','includeManifestBytes','expectedSha256','includeArchiveSha256']);
  for (const key of Object.keys(options)) if (!allowed.has(key)) invalid('unknown decoder option.');
  const expectedSha256=options.expectedSha256;
  if (Object.hasOwn(options,'expectedSha256') && (typeof expectedSha256!=='string'||!/^[a-f0-9]{64}$/.test(expectedSha256))) invalid('expected archive SHA-256 required.');
  const limits = {...maxima};
  for (const key of ['archiveBytes','fileBytes','manifestBytes','files','nameBytes','memberBytes']) {
    if (!Object.hasOwn(options,key)) continue;
    const value=options[key];
    if (!Number.isSafeInteger(value)||value<=0||value>maxima[key]) invalid('decoder limits may only tighten defaults.');
    limits[key]=value;
  }
  for (const key of ['caseFoldPaths','includeManifestBytes','includeArchiveSha256']) if (Object.hasOwn(options,key)&&typeof options[key]!=='boolean') invalid('boolean decoder policy required.');
  const includeArchiveSha256=options.includeArchiveSha256===true;
  const suppliedMethods=Object.hasOwn(options,"methods")?options.methods:[0,8];
  const methods=Array.isArray(suppliedMethods)?[...suppliedMethods]:suppliedMethods;
  if (!Array.isArray(methods)||!methods.length||methods.some(m=>m!==0&&m!==8)) invalid('unsupported decoder method policy.');
  const caseFoldPaths=options.caseFoldPaths===true, includeManifestBytes=options.includeManifestBytes===true, nameBound=Object.hasOwn(options,"nameBytes");
  const folded=new Set();
  if (!(file instanceof File)) invalid("restore requires a File.");
  if (file.size < 22 || file.size > limits.archiveBytes) invalid("archive size limit exceeded or truncated ZIP.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length !== file.size) invalid("archive byte length does not match the File.");
  let digest;
  if (expectedSha256!==undefined||includeArchiveSha256) {
    digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(expectedSha256!==undefined&&digest!==expectedSha256) invalid('archive SHA-256 mismatch.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = offset => view.getUint16(offset, true);
  const u32 = offset => view.getUint32(offset, true);
  const range = (offset, size, end = bytes.length) => {
    if (offset < 0 || size < 0 || offset + size > end) invalid("truncated ZIP structure.");
  };
  // Locate the actual EOCD, including a bounded standard ZIP comment.
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557) &&
    (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
  if (end < Math.max(0, bytes.length - 65557)) invalid("missing ZIP end record.");
  const count = u16(end + 10), directorySize = u32(end + 12), directory = u32(end + 16);
  if (u16(end + 4) || u16(end + 6) || u16(end + 8) !== count ||
      count === 65535 || directory === 0xffffffff || directorySize === 0xffffffff) invalid("multidisk or ZIP64 is unsupported.");
  if (!count || count > limits.files + 1) invalid("entry count limit exceeded.");
  if (directory + directorySize !== end) invalid("invalid ZIP directory bounds.");
  const entries = new Map(), spans = [];
  let cursor = directory, expanded = 0;
  function extras(offset, size, boundary) {
    range(offset, size, boundary);
    const finish = offset + size;
    while (offset < finish) {
      range(offset, 4, finish);
      const tag = u16(offset), length = u16(offset + 2);
      if (tag === 1 || tag === 0x9901) invalid("ZIP64 or encryption is unsupported.");
      range(offset + 4, length, finish);
      offset += 4 + length;
    }
  }
  for (let index = 0; index < count; index++) {
    range(cursor, 46, end);
    if (u32(cursor) !== 0x02014b50) invalid("invalid central directory.");
    const flags = u16(cursor + 8), method = u16(cursor + 10), crc = u32(cursor + 16);
    const compressed = u32(cursor + 20), size = u32(cursor + 24);
    const nameLength = u16(cursor + 28), extraLength = u16(cursor + 30), commentLength = u16(cursor + 32);
    const local = u32(cursor + 42), mode = u32(cursor + 38) >>> 16;
    if (u16(cursor + 6) > 20 || u16(cursor + 34) || (flags & ~0x080e) ||
        !methods.includes(method) || (method === 0 && (flags & 6)) ||
        (mode & 0xf000) && (mode & 0xf000) !== 0x8000 ||
        (u32(cursor + 38) & 0x10)) invalid("encrypted, non-file, or unsupported ZIP entry.");
    if (nameBound && nameLength > limits.nameBytes) invalid("entry name size limit exceeded.");
    range(cursor + 46, nameLength + extraLength + commentLength, end);
    const path = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    if (!pattern.test(path) || entries.has(path)) invalid("unsafe, unexpected, or duplicate ZIP path.");
    if (caseFoldPaths) {
      const name=path.toLowerCase();
      if (folded.has(name)||(name===manifestName.toLowerCase()&&path!==manifestName)) invalid('case-fold ZIP path collision.');
      folded.add(name);
    }
    const limit = path === manifestName ? limits.manifestBytes : limits.memberBytes;
    if (size > limit || (method === 0 && compressed !== size)) invalid("entry size limit or stored size mismatch.");
    if (path !== manifestName || includeManifestBytes) expanded += size;
    if (expanded > limits.fileBytes) invalid("expanded size limit exceeded.");
    extras(cursor + 46 + nameLength, extraLength, end);
    range(local, 30, directory);
    if (u32(local) !== 0x04034b50 || u16(local + 4) > 20 ||
        u16(local + 6) !== flags || u16(local + 8) !== method ||
        u16(local + 26) !== nameLength) invalid("local/central ZIP header mismatch.");
    const localExtra = u16(local + 28), data = local + 30 + nameLength + localExtra;
    range(local + 30, nameLength + localExtra, directory);
    if (decoder.decode(bytes.subarray(local + 30, local + 30 + nameLength)) !== path) invalid("local ZIP path mismatch.");
    extras(local + 30 + nameLength, localExtra, directory);
    for (const [offset, expected] of [[14, crc], [18, compressed], [22, size]]) {
      if (u32(local + offset) !== expected && (!(flags & 8) || u32(local + offset) !== 0)) invalid("local ZIP sizes or CRC mismatch.");
    }
    range(data, compressed, directory);
    let finish = data + compressed;
    if (flags & 8) {
      range(finish, 12, directory);
      const unsigned = u32(finish) === crc && u32(finish + 4) === compressed && u32(finish + 8) === size;
      if (!unsigned && u32(finish) === 0x08074b50) { finish += 4; range(finish, 12, directory); }
      if (u32(finish) !== crc || u32(finish + 4) !== compressed || u32(finish + 8) !== size) invalid("ZIP data descriptor mismatch.");
      finish += 12;
    }
    spans.push([local, finish]);
    entries.set(path, { data, compressed, size, method, crc });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (cursor !== end || !entries.has(manifestName)) invalid("directory size or manifest mismatch.");
  spans.sort((a, b) => a[0] - b[0]);
  let next = 0;
  for (const [start, finish] of spans) {
    if (start !== next) invalid("overlapping ZIP entries, gaps, or prefixed data.");
    next = finish;
  }
  if (next !== directory) invalid("unreferenced ZIP data.");
  function extract(entry) {
    const input = bytes.subarray(entry.data, entry.data + entry.compressed);
    const output = entry.method === 0 ? input : inflateExact(input, entry.size);
    if (crc32(output) !== entry.crc) invalid("ZIP CRC mismatch.");
    return output;
  }
  let manifest, manifestBytes;
  try { manifestBytes = extract(entries.get(manifestName)); manifest = JSON.parse(decoder.decode(manifestBytes)); }
  catch (cause) { invalid(`manifest could not be read (${cause.message}).`); }
  const members = new Map();
  for (const [path, entry] of entries) if (path !== manifestName) members.set(path, extract(entry));
  return { manifest, manifestBytes, members, ...(includeArchiveSha256?{archiveSha256:digest}:{}) };
}

// Player backups (browser-player-backup.js) may hold more than one array should: a gigabyte of a player's own files.
// They are written and read one member at a time, in the same container: STORE members with the fixed time above, as
// a classic ZIP (so at most 65,534 members and 4 GiB in all), each member at most 64 MiB.
export const STREAMED_BACKUP_LIMITS = Object.freeze({ files: 65534, archiveBytes: 0xffffffff, memberBytes: 64 * 1024 * 1024, manifestBytes: 16 * 1024 * 1024 });
const DOS_DATE = 0x21; // 1980-01-01, 00:00 local time, as encodeBackupArchive writes it

// add(path, {bytes} or {blob, size, crc}) appends a member: its bytes, or a Blob the File takes as it is (a stored
// local file) with its size and CRC-32 known. finish() answers the File's parts, the directory and end record last.
export function createBackupArchiveWriter() {
  const parts = [], central = [];
  let offset = 0;
  function add(path, { bytes = null, blob = null, size = bytes?.length, crc = null }) {
    const name = encoder.encode(path), utf8 = /[^\x00-\x7f]/.test(path) ? 0x800 : 0;
    if (!name.length || name.length > 0xffff) invalid("entry name size limit exceeded.");
    if (central.length >= STREAMED_BACKUP_LIMITS.files) invalid("file count limit exceeded.");
    if (!Number.isSafeInteger(size) || size < 0 || size > STREAMED_BACKUP_LIMITS.memberBytes || (bytes ? bytes.length !== size : blob?.size !== size)) invalid("entry size limit or stored size mismatch.");
    const sum = crc ?? crc32(bytes), header = new Uint8Array(30 + name.length), view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true); view.setUint16(6, utf8, true); view.setUint16(12, DOS_DATE, true);
    view.setUint32(14, sum, true); view.setUint32(18, size, true); view.setUint32(22, size, true); view.setUint16(26, name.length, true); header.set(name, 30);
    if (offset + header.length + size > STREAMED_BACKUP_LIMITS.archiveBytes) invalid("archive size limit exceeded.");
    parts.push(header, blob ?? bytes); central.push({ name, utf8, crc: sum, size, offset }); offset += header.length + size;
  }
  function finish() {
    const rows = central.map(entry => {
      const row = new Uint8Array(46 + entry.name.length), view = new DataView(row.buffer);
      view.setUint32(0, 0x02014b50, true); view.setUint16(4, 20, true); view.setUint16(6, 20, true); view.setUint16(8, entry.utf8, true); view.setUint16(14, DOS_DATE, true);
      view.setUint32(16, entry.crc, true); view.setUint32(20, entry.size, true); view.setUint32(24, entry.size, true); view.setUint16(28, entry.name.length, true); view.setUint32(42, entry.offset, true); row.set(entry.name, 46);
      return row;
    }), size = rows.reduce((sum, row) => sum + row.length, 0), end = new Uint8Array(22), view = new DataView(end.buffer);
    if (!central.length || offset + size + 22 > STREAMED_BACKUP_LIMITS.archiveBytes) invalid("archive size limit exceeded.");
    view.setUint32(0, 0x06054b50, true); view.setUint16(8, central.length, true); view.setUint16(10, central.length, true); view.setUint32(12, size, true); view.setUint32(16, offset, true);
    return [...parts, ...rows, end];
  }
  return { add, finish };
}

// Reads a container from a File without holding it whole: the end record and the central directory are read and every
// member's local header is checked as decodeBackupArchive checks it; a member's bytes are read only when asked (read(),
// CRC-checked), and a STORE member can be handed over as a slice of the File (blob()) for a store to copy without this
// page reading it. Archives written by encodeBackupArchive (the manifest first) read the same way.
export async function openBackupArchive(file, manifestName, pattern) {
  const limits = STREAMED_BACKUP_LIMITS;
  if (!(file instanceof Blob)) invalid("restore requires a File.");
  if (file.size < 22 || file.size > limits.archiveBytes) invalid("archive size limit exceeded or truncated ZIP.");
  const bytesAt = async (start, length) => {
    if (start < 0 || length < 0 || start + length > file.size) invalid("truncated ZIP structure.");
    const bytes = new Uint8Array(await file.slice(start, start + length).arrayBuffer());
    if (bytes.length !== length) invalid("archive byte length does not match the File.");
    return bytes;
  };
  const tailStart = Math.max(0, file.size - 65557), tail = await bytesAt(tailStart, file.size - tailStart), tailView = new DataView(tail.buffer);
  let end = tail.length - 22;
  while (end >= 0 && (tailView.getUint32(end, true) !== 0x06054b50 || end + 22 + tailView.getUint16(end + 20, true) !== tail.length)) end--;
  if (end < 0) invalid("missing ZIP end record.");
  const count = tailView.getUint16(end + 10, true), directorySize = tailView.getUint32(end + 12, true), directory = tailView.getUint32(end + 16, true);
  if (tailView.getUint16(end + 4, true) || tailView.getUint16(end + 6, true) || tailView.getUint16(end + 8, true) !== count ||
      count === 65535 || directory === 0xffffffff || directorySize === 0xffffffff) invalid("multidisk or ZIP64 is unsupported.");
  if (!count || count > limits.files + 1) invalid("entry count limit exceeded.");
  if (directory + directorySize !== tailStart + end) invalid("invalid ZIP directory bounds.");
  const metadataAt = (start, length) => {
    if (start >= tailStart && length >= 0 && start + length <= file.size) {
      return tail.subarray(start - tailStart, start - tailStart + length);
    }
    return bytesAt(start, length);
  };
  const dataView = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const table = await metadataAt(directory, directorySize), view = dataView(table);
  const range = (offset, size, boundary) => { if (offset < 0 || size < 0 || offset + size > boundary) invalid("truncated ZIP structure."); };
  const extras = (bytes, offset, size) => {
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), finish = offset + size;
    range(offset, size, bytes.length);
    while (offset < finish) {
      range(offset, 4, finish);
      const tag = data.getUint16(offset, true), length = data.getUint16(offset + 2, true);
      if (tag === 1 || tag === 0x9901) invalid("ZIP64 or encryption is unsupported.");
      range(offset + 4, length, finish); offset += 4 + length;
    }
  };
  const members = new Map(), spans = [];
  let readManifest;
  let cursor = 0;
  for (let index = 0; index < count; index++) {
    range(cursor, 46, table.length);
    if (view.getUint32(cursor, true) !== 0x02014b50) invalid("invalid central directory.");
    const flags = view.getUint16(cursor + 8, true), method = view.getUint16(cursor + 10, true), crc = view.getUint32(cursor + 16, true);
    const compressed = view.getUint32(cursor + 20, true), size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true);
    const local = view.getUint32(cursor + 42, true), mode = view.getUint32(cursor + 38, true) >>> 16;
    if (view.getUint16(cursor + 6, true) > 20 || view.getUint16(cursor + 34, true) || (flags & ~0x080e) || (method !== 0 && method !== 8) ||
        (method === 0 && (flags & 6)) || (mode & 0xf000) && (mode & 0xf000) !== 0x8000 || (view.getUint32(cursor + 38, true) & 0x10)) invalid("encrypted, non-file, or unsupported ZIP entry.");
    range(cursor + 46, nameLength + extraLength + commentLength, table.length);
    const path = decoder.decode(table.subarray(cursor + 46, cursor + 46 + nameLength));
    if (!pattern.test(path) || members.has(path)) invalid("unsafe, unexpected, or duplicate ZIP path.");
    if (size > (path === manifestName ? limits.manifestBytes : limits.memberBytes) || (method === 0 && compressed !== size)) invalid("entry size limit or stored size mismatch.");
    extras(table, cursor + 46 + nameLength, extraLength);
    // The local header, read with room for a short extra field; a longer one is read again whole.
    let head = await metadataAt(local, Math.min(30 + nameLength + 64, directory - local));
    if (head.length < 30) invalid("truncated ZIP structure.");
    let headView = dataView(head);
    if (headView.getUint32(0, true) !== 0x04034b50 || headView.getUint16(4, true) > 20 || headView.getUint16(6, true) !== flags ||
        headView.getUint16(8, true) !== method || headView.getUint16(26, true) !== nameLength) invalid("local/central ZIP header mismatch.");
    const localExtra = headView.getUint16(28, true), data = local + 30 + nameLength + localExtra;
    range(local + 30, nameLength + localExtra, directory);
    if (head.length < 30 + nameLength + localExtra) { head = await metadataAt(local, 30 + nameLength + localExtra); headView = dataView(head); }
    if (decoder.decode(head.subarray(30, 30 + nameLength)) !== path) invalid("local ZIP path mismatch.");
    extras(head, 30 + nameLength, localExtra);
    for (const [offset, expected] of [[14, crc], [18, compressed], [22, size]]) {
      if (headView.getUint32(offset, true) !== expected && (!(flags & 8) || headView.getUint32(offset, true) !== 0)) invalid("local ZIP sizes or CRC mismatch.");
    }
    range(data, compressed, directory);
    let finish = data + compressed;
    if (flags & 8) {
      const tailBytes = await metadataAt(finish, Math.min(16, directory - finish)), d = dataView(tailBytes);
      if (tailBytes.length < 12) invalid("truncated ZIP structure.");
      let at = 0;
      const unsigned = d.getUint32(0, true) === crc && d.getUint32(4, true) === compressed && d.getUint32(8, true) === size;
      if (!unsigned && d.getUint32(0, true) === 0x08074b50) { at = 4; if (tailBytes.length < 16) invalid("truncated ZIP structure."); }
      if (d.getUint32(at, true) !== crc || d.getUint32(at + 4, true) !== compressed || d.getUint32(at + 8, true) !== size) invalid("ZIP data descriptor mismatch.");
      finish += at + 12;
    }
    spans.push([local, finish]);
    if (path === manifestName && data >= tailStart) {
      const input = tail.subarray(data - tailStart, data - tailStart + compressed);
      // Keep the public manifest bytes independent of the directory buffer.
      readManifest = () => unpackMember(method === 0 ? input.slice() : input, method, size, crc);
    }
    members.set(path, {
      size, method, crc,
      async read() { return unpackMember(await bytesAt(data, compressed), method, size, crc); },
      blob: () => method === 0 ? file.slice(data, data + size) : null,
    });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (cursor !== table.length || !members.has(manifestName)) invalid("directory size or manifest mismatch.");
  spans.sort((a, b) => a[0] - b[0]);
  let next = 0;
  for (const [start, finish] of spans) {
    if (start !== next) invalid("overlapping ZIP entries, gaps, or prefixed data.");
    next = finish;
  }
  if (next !== directory) invalid("unreferenced ZIP data.");
  let manifest, manifestBytes;
  try {
    manifestBytes = readManifest ? readManifest() : await members.get(manifestName).read();
    manifest = JSON.parse(decoder.decode(manifestBytes));
  }
  catch (cause) { invalid(`manifest could not be read (${cause.message}).`); }
  members.delete(manifestName);
  return { manifest, manifestBytes, members };
}

function unpackMember(input, method, size, crc) {
  const output = method === 0 ? input : inflateExact(input, size);
  if (crc32(output) !== crc) invalid("ZIP CRC mismatch.");
  return output;
}
