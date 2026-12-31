// Bounded flat ZIP package reader and writer shared across Reframed formats
// (breeds, toys, clothes, voices, playscenes, and multi-part saves).
// Already-compressed media (.jxl, .flac, .png, .pzjx, .pzsf, .pzan) are stored
// with method 0 so reading them slices zero-copy subviews without decompression,
// while text and uncompressed binary files use bounded DEFLATE.
import { zipSync, Inflate } from "../vendor/fflate.js";
import { crc32 } from "./browser-file-backup.js";

export const REFRAMED_PACKAGE_ZIP_LIMITS = Object.freeze({
  archiveBytes: 64 * 1024 * 1024,
  totalExpandedBytes: 64 * 1024 * 1024,
  memberBytes: 32 * 1024 * 1024,
  members: 1024,
  pathBytes: 255,
  inflateStallBytes: 128 * 1024,
});

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const STORE_SUFFIX = /\.(?:jxl|flac|png|pzjx|pzsf|pzan|webp)$/i;

export class ReframedPackageZipError extends Error {
  constructor(code, detail = "") {
    super(`Invalid Reframed ZIP package (${code})${detail ? ": " + detail : ""}.`);
    this.name = "ReframedPackageZipError";
    this.code = code;
    this.detail = String(detail);
  }
}

const fail = (code, detail = "") => {
  throw new ReframedPackageZipError(code, detail);
};

export function isZipBytes(bytes) {
  return (
    bytes instanceof Uint8Array &&
    bytes.length >= 22 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

export function validReframedZipPath(path) {
  if (typeof path !== "string" || !path || path.length > REFRAMED_PACKAGE_ZIP_LIMITS.pathBytes) {
    return false;
  }
  if (path.startsWith("/") || path.endsWith("/") || path.includes("\\")) return false;
  for (let i = 0; i < path.length; i++) {
    const c = path.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return false;
  }
  const segments = path.split("/");
  if (segments.length > 4) return false;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || /[<>:"|?*]/.test(seg) || seg.endsWith(" ") || seg.endsWith(".")) {
      return false;
    }
  }
  return true;
}

function inflateBounded(input, expectedSize, limits) {
  if (expectedSize === 0) {
    if (input.length > limits.inflateStallBytes) fail("inflate-stall");
    const out = new Uint8Array(0);
    let extra = 0;
    const inflater = new Inflate(chunk => {
      extra += chunk.length;
    });
    inflater.push(input, true);
    if (extra !== 0) fail("size-mismatch");
    return out;
  }
  const output = new Uint8Array(expectedSize);
  let written = 0;
  let stalled = 0;
  const inflater = new Inflate(chunk => {
    if (written + chunk.length > expectedSize) fail("size-mismatch");
    output.set(chunk, written);
    written += chunk.length;
  });
  for (let offset = 0; offset < input.length; offset += 4096) {
    const piece = input.subarray(offset, offset + 4096);
    const before = written;
    inflater.push(piece, offset + 4096 >= input.length);
    stalled = written === before ? stalled + piece.length : 0;
    if (stalled > limits.inflateStallBytes) fail("inflate-stall");
  }
  if (!input.length || written !== expectedSize) fail("size-mismatch");
  return output;
}

function findEndOfCentralDirectory(bytes, view) {
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let at = bytes.length - 22; at >= minOffset; at--) {
    if (view.getUint32(at, true) !== 0x06054b50) continue;
    const commentLength = view.getUint16(at + 20, true);
    if (at + 22 + commentLength === bytes.length) return at;
  }
  return -1;
}

function resolveZipLimits(options = {}) {
  return {
    ...REFRAMED_PACKAGE_ZIP_LIMITS,
    ...options,
    archiveBytes: options.archiveBytes ?? options.maxArchiveBytes ?? REFRAMED_PACKAGE_ZIP_LIMITS.archiveBytes,
    totalExpandedBytes:
      options.totalExpandedBytes ?? options.maxTotalBytes ?? REFRAMED_PACKAGE_ZIP_LIMITS.totalExpandedBytes,
    memberBytes: options.memberBytes ?? options.maxEntryBytes ?? REFRAMED_PACKAGE_ZIP_LIMITS.memberBytes,
    members: options.members ?? options.maxEntries ?? REFRAMED_PACKAGE_ZIP_LIMITS.members,
  };
}

// Parse a ZIP central directory without eagerly decompressing every member.
// Calling get(path) or iterating [path, bytes] slices stored members directly (O(1) zero-copy)
// or inflates and caches DEFLATE members on first read with CRC-32 verification.
export function readReframedZip(bytes, options = {}) {
  const limits = resolveZipLimits(options);
  if (!(bytes instanceof Uint8Array)) fail("bytes");
  if (bytes.length < 22 || bytes.length > limits.archiveBytes) fail("archive-size", String(bytes.length));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEndOfCentralDirectory(bytes, view);
  if (eocd < 0) fail("eocd");
  const disk = view.getUint16(eocd + 4, true);
  const cdDisk = view.getUint16(eocd + 6, true);
  const diskEntries = view.getUint16(eocd + 8, true);
  const totalEntries = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (disk !== 0 || cdDisk !== 0 || diskEntries !== totalEntries) fail("multi-disk");
  if (totalEntries > limits.members) fail("member-count", String(totalEntries));
  if (cdOffset > eocd || cdSize > eocd - cdOffset) fail("central-directory");

  const entries = new Map();
  const lowerNames = new Set();
  let cursor = cdOffset;
  const cdEnd = cdOffset + cdSize;
  let totalExpanded = 0;

  for (let index = 0; index < totalEntries; index++) {
    if (cursor + 46 > cdEnd || view.getUint32(cursor, true) !== 0x02014b50) fail("central-entry");
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const expectedCrc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const externalAttrs = view.getUint32(cursor + 38, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nextCursor = cursor + 46 + nameLen + extraLen + commentLen;
    if (nextCursor > cdEnd) fail("central-entry");
    if (flags & 0x0001) fail("encrypted");
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      fail("zip64");
    }
    // Reject symlinks (Unix mode 0120000 in upper 16 bits of external attributes).
    const unixType = (externalAttrs >>> 16) & 0xf000;
    if (unixType === 0xa000) fail("symlink");

    let rawName;
    try {
      rawName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
    } catch {
      fail("encoding");
    }
    cursor = nextCursor;
    // Skip pure directory markers if safe, but require normal files to have valid paths.
    if (rawName.endsWith("/") && uncompressedSize === 0 && compressedSize === 0) {
      const trimmed = rawName.slice(0, -1);
      if (!validReframedZipPath(trimmed)) fail("path", rawName);
      continue;
    }
    if (!validReframedZipPath(rawName)) fail("path", rawName);
    const lower = rawName.toLowerCase();
    if (lowerNames.has(lower)) fail("duplicate", rawName);
    lowerNames.add(lower);

    if (method !== 0 && method !== 8) fail("method", String(method));
    if (uncompressedSize > limits.memberBytes || compressedSize > limits.archiveBytes) {
      fail("member-size", rawName);
    }
    totalExpanded += uncompressedSize;
    if (totalExpanded > limits.totalExpandedBytes) fail("expanded-budget");

    if (localOffset + 30 > cdOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      fail("local-header", rawName);
    }
    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    if ((localFlags & 0x0001) || localMethod !== method) fail("local-header", rawName);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataStart > cdOffset || dataEnd > cdOffset) fail("local-data", rawName);
    if (method === 0 && compressedSize !== uncompressedSize) fail("size-mismatch", rawName);

    let cached = null;
    const readBytes = ({ verifyCrc = true } = {}) => {
      if (cached) return cached;
      const slice = bytes.subarray(dataStart, dataEnd);
      const out = method === 0 ? slice : inflateBounded(slice, uncompressedSize, limits);
      if (out.length !== uncompressedSize) fail("size-mismatch", rawName);
      if (verifyCrc && crc32(out) !== expectedCrc) fail("crc", rawName);
      cached = out;
      return out;
    };

    entries.set(rawName, Object.freeze({
      path: rawName,
      size: uncompressedSize,
      compressedSize,
      method,
      crc: expectedCrc,
      bytes: readBytes,
      text: () => {
        try {
          return decoder.decode(readBytes());
        } catch (error) {
          if (error instanceof ReframedPackageZipError) throw error;
          fail("utf8", rawName);
        }
      },
      json: () => {
        try {
          return JSON.parse(decoder.decode(readBytes()));
        } catch (error) {
          if (error instanceof ReframedPackageZipError) throw error;
          fail("json", rawName);
        }
      },
    }));
  }

  const byLower = new Map();
  for (const [name, entry] of entries) byLower.set(name.toLowerCase(), entry);

  return Object.freeze({
    entries,
    size: entries.size,
    totalExpandedBytes: totalExpanded,
    has: path => typeof path === "string" && byLower.has(path.toLowerCase()),
    entry: path => (typeof path === "string" ? byLower.get(path.toLowerCase()) ?? null : null),
    get: path => {
      const entry = typeof path === "string" ? byLower.get(path.toLowerCase()) : null;
      return entry ? entry.bytes() : undefined;
    },
    *[Symbol.iterator]() {
      for (const [name, entry] of entries) {
        yield [name, entry.bytes()];
      }
    },
    readBytes: (path, opts) => {
      const entry = typeof path === "string" ? byLower.get(path.toLowerCase()) : null;
      if (!entry) fail("missing", String(path));
      return entry.bytes(opts);
    },
    readText: path => {
      const entry = typeof path === "string" ? byLower.get(path.toLowerCase()) : null;
      if (!entry) fail("missing", String(path));
      return entry.text();
    },
    readJson: path => {
      const entry = typeof path === "string" ? byLower.get(path.toLowerCase()) : null;
      if (!entry) fail("missing", String(path));
      return entry.json();
    },
  });
}

// Build a deterministic flat ZIP package from { [path]: Uint8Array | string } or iterable [path, value] pairs.
// Places manifest files first so archive inspection tools see metadata immediately.
export function writeReframedZip(members, options = {}) {
  const limits = resolveZipLimits(options);
  const rawList = members instanceof Map || Array.isArray(members)
    ? [...members]
    : members && typeof members === "object"
      ? Object.entries(members)
      : fail("members");
  const pairs = rawList.map(entry => {
    if (Array.isArray(entry) && entry.length >= 2) return [entry[0], entry[1]];
    if (entry && typeof entry === "object" && typeof entry.path === "string") {
      return [entry.path, entry.bytes ?? entry.data];
    }
    return fail("members");
  });
  if (!pairs.length || pairs.length > limits.members) fail("member-count", String(pairs.length));

  const fixedMtime = new Date("2000-01-01T00:00:00Z");
  const seen = new Set();
  const ordered = pairs.slice().sort(([a], [b]) => {
    const aManifest = /(?:^|\/)(?:manifest|breed|item|voice|playscene|scene|pet|baby)\.json$/i.test(a) ? 0 : 1;
    const bManifest = /(?:^|\/)(?:manifest|breed|item|voice|playscene|scene|pet|baby)\.json$/i.test(b) ? 0 : 1;
    return aManifest - bManifest || (a < b ? -1 : a > b ? 1 : 0);
  });

  const zipInput = {};
  let totalExpanded = 0;
  for (const [path, value] of ordered) {
    if (!validReframedZipPath(path)) fail("path", String(path));
    const lower = path.toLowerCase();
    if (seen.has(lower)) fail("duplicate", path);
    seen.add(lower);
    const data = typeof value === "string"
      ? encoder.encode(value)
      : value instanceof Uint8Array
        ? value
        : fail("bytes", path);
    if (data.length > limits.memberBytes) fail("member-size", path);
    totalExpanded += data.length;
    if (totalExpanded > limits.totalExpandedBytes) fail("expanded-budget");
    const level = STORE_SUFFIX.test(path) ? 0 : 6;
    zipInput[path] = [data, { level, mtime: fixedMtime }];
  }
  const out = zipSync(zipInput);
  if (out.length > limits.archiveBytes) fail("archive-size", String(out.length));
  return out;
}
