import { zipSync, Inflate } from "./vendor/fflate.js";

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
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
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
  const allowed = new Set(['archiveBytes','fileBytes','manifestBytes','files','nameBytes','memberBytes','methods','caseFoldPaths','includeManifestBytes','expectedSha256']);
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
  for (const key of ['caseFoldPaths','includeManifestBytes']) if (Object.hasOwn(options,key)&&typeof options[key]!=='boolean') invalid('boolean decoder policy required.');
  const suppliedMethods=Object.hasOwn(options,"methods")?options.methods:[0,8];
  const methods=Array.isArray(suppliedMethods)?[...suppliedMethods]:suppliedMethods;
  if (!Array.isArray(methods)||!methods.length||methods.some(m=>m!==0&&m!==8)) invalid('unsupported decoder method policy.');
  const caseFoldPaths=options.caseFoldPaths===true, includeManifestBytes=options.includeManifestBytes===true, nameBound=Object.hasOwn(options,"nameBytes");
  const folded=new Set();
  if (!(file instanceof File)) invalid("restore requires a File.");
  if (file.size < 22 || file.size > limits.archiveBytes) invalid("archive size limit exceeded or truncated ZIP.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length !== file.size) invalid("archive byte length does not match the File.");
  if (expectedSha256!==undefined) {
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(digest!==expectedSha256) invalid('archive SHA-256 mismatch.');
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
    let output;
    if (entry.method === 0) output = input;
    else {
      output = new Uint8Array(entry.size);
      let written = 0, stalled = 0;
      const inflater = new Inflate(chunk => {
        if (written + chunk.length > entry.size) invalid("decompressed size exceeds declared size.");
        output.set(chunk, written);
        written += chunk.length;
      });
      // Never hand the inflater an entire potential bomb. Each input chunk
      // bounds transient expansion, while the cumulative output is exact.
      for (let offset = 0; offset < input.length; offset += 1024) {
        const chunk = input.subarray(offset, offset + 1024), before = written;
        inflater.push(chunk, offset + 1024 >= input.length);
        stalled = written === before ? stalled + chunk.length : 0;
        // fflate retains unread input. Bound nonproductive streams (including
        // large padding after an end marker), not just their expanded output.
        if (stalled > FILE_BACKUP_LIMITS.inflateStallBytes) invalid("DEFLATE no-progress resource limit exceeded.");
      }
      if (!input.length || written !== entry.size) invalid("decompressed size mismatch.");
    }
    if (crc32(output) !== entry.crc) invalid("ZIP CRC mismatch.");
    return output;
  }
  let manifest, manifestBytes;
  try { manifestBytes = extract(entries.get(manifestName)); manifest = JSON.parse(decoder.decode(manifestBytes)); }
  catch (cause) { invalid(`manifest could not be read (${cause.message}).`); }
  const members = new Map();
  for (const [path, entry] of entries) if (path !== manifestName) members.set(path, extract(entry));
  return { manifest, manifestBytes, members };
}
