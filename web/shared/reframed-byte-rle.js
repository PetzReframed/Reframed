// Fast lossless byte-stream RLE + Base64 and bijective CP1252/LNZ line helpers
// shared by Reframed's human- and machine-editable save formats (.pet.json and
// .baby.json). Designed so unedited binary saves round-trip byte for byte while
// zero-heavy state blocks, clothing tables and 8-bit/24-bit DIB portraits pack
// into small strings and unpack in V8 via native TypedArray.prototype.fill.

const BASE64_TABLE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const BASE64_DECODE = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64_TABLE.length; i++) {
  BASE64_DECODE[BASE64_TABLE.charCodeAt(i)] = i;
}

// Bijective Windows-1252 mapping: defined printable characters map to their
// Unicode code points and the five unassigned bytes (0x81, 0x8d, 0x8f, 0x90,
// 0x9d) map to U+0081..U+009D so every byte 0x00..0xff round-trips 1-to-1.
const CP1252_HIGH = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";
const CP1252_TO_CHAR = Array.from({ length: 256 }, (_, byte) =>
  byte >= 0x80 && byte < 0xa0 ? CP1252_HIGH[byte - 0x80] : String.fromCharCode(byte),
);
const CHAR_TO_CP1252 = new Map(CP1252_TO_CHAR.map((ch, byte) => [ch, byte]));

export function fastEncodeBase64(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Expected a Uint8Array for Base64 encoding.");
  let binary = "";
  for (let at = 0; at < bytes.length; at += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(binary);
}

export function isValidBase64String(text) {
  if (typeof text !== "string" || (text.length & 3) !== 0) return false;
  const len = text.length;
  if (len === 0) return true;
  let end = len;
  if (text.charCodeAt(end - 1) === 61) {
    end--;
    if (text.charCodeAt(end - 1) === 61) end--;
  }
  for (let i = 0; i < end; i++) {
    const code = text.charCodeAt(i);
    if (code >= 128 || BASE64_DECODE[code] < 0) return false;
  }
  return true;
}

export function fastDecodeBase64(text) {
  if (!isValidBase64String(text)) throw new Error("Invalid Base64 data.");
  const raw = atob(text);
  const len = raw.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// Extended PackBits RLE format:
//   0x00..0x7f (0..127) : copy next (ctrl + 1) literal bytes (1..128 bytes)
//   0x81..0xff (129..255): repeat next 1 byte (257 - ctrl) times (2..128 bytes)
//   0x80 (128)           : repeat next byte (u16le + 1) times (1..65536 bytes; 4 bytes total)
export function encodeRleBytes(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Expected a Uint8Array for RLE encoding.");
  const len = bytes.length;
  if (len === 0) return new Uint8Array(0);
  // Worst-case growth is 1 control byte per 128 literal bytes.
  const out = new Uint8Array(len + Math.ceil(len / 128) + 8);
  let src = 0;
  let dst = 0;

  while (src < len) {
    const value = bytes[src];
    let run = 1;
    const maxRun = Math.min(len - src, 65536);
    while (run < maxRun && bytes[src + run] === value) run++;
    if (run >= 3) {
      if (run <= 128) {
        out[dst++] = 257 - run;
        out[dst++] = value;
      } else {
        const count = run - 1;
        out[dst++] = 0x80;
        out[dst++] = count & 0xff;
        out[dst++] = (count >> 8) & 0xff;
        out[dst++] = value;
      }
      src += run;
      continue;
    }

    const litStart = src;
    const maxLit = Math.min(len, litStart + 128);
    while (src < maxLit) {
      if (src + 2 < len && bytes[src] === bytes[src + 1] && bytes[src] === bytes[src + 2]) {
        break;
      }
      src++;
    }
    const litLen = src - litStart;
    out[dst++] = litLen - 1;
    out.set(bytes.subarray(litStart, src), dst);
    dst += litLen;
  }

  return out.subarray(0, dst);
}

export function encodeRleBase64(bytes) {
  return fastEncodeBase64(encodeRleBytes(bytes));
}

export function decodeRleBase64(text, expectedBytes, maxBytes = 16 * 1024 * 1024) {
  if (!isValidBase64String(text)) throw new Error("Invalid RLE Base64 payload.");
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes < 0 || expectedBytes > maxBytes) {
    throw new Error("Invalid RLE output byte length.");
  }
  const raw = atob(text);
  const rawLen = raw.length;
  const out = new Uint8Array(expectedBytes);
  let src = 0;
  let dst = 0;

  while (src < rawLen) {
    const ctrl = raw.charCodeAt(src++);
    if (ctrl <= 0x7f) {
      const count = ctrl + 1;
      if (src + count > rawLen || dst + count > expectedBytes) {
        throw new Error("Corrupt RLE literal run.");
      }
      for (let i = 0; i < count; i++) {
        out[dst + i] = raw.charCodeAt(src + i);
      }
      src += count;
      dst += count;
    } else if (ctrl === 0x80) {
      if (src + 3 > rawLen) throw new Error("Truncated extended RLE run.");
      const count = (raw.charCodeAt(src) | (raw.charCodeAt(src + 1) << 8)) + 1;
      const value = raw.charCodeAt(src + 2);
      src += 3;
      if (dst + count > expectedBytes) throw new Error("Extended RLE run overflows output.");
      out.fill(value, dst, dst + count);
      dst += count;
    } else {
      if (src >= rawLen) throw new Error("Truncated RLE run.");
      const count = 257 - ctrl;
      const value = raw.charCodeAt(src++);
      if (dst + count > expectedBytes) throw new Error("RLE run overflows output.");
      out.fill(value, dst, dst + count);
      dst += count;
    }
  }

  if (dst !== expectedBytes) {
    throw new Error(`RLE decoded length mismatch: expected ${expectedBytes}, got ${dst}.`);
  }
  return out;
}

export function decodeBijectiveCp1252(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += CP1252_TO_CHAR[bytes[i]];
  }
  return out;
}

export function encodeBijectiveCp1252(text, label = "text") {
  if (typeof text !== "string") throw new TypeError(`Expected string for ${label}.`);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) {
      out[i] = code;
      continue;
    }
    const mapped = CHAR_TO_CP1252.get(text[i]);
    if (mapped === undefined) {
      throw new Error(`${label} contains characters outside Windows-1252.`);
    }
    out[i] = mapped;
  }
  return out;
}

export function readCStringCp1252(bytes, start, length, label = "field") {
  const slot = bytes.subarray(start, start + length);
  const end = slot.indexOf(0);
  if (end < 0) throw new Error(`Unterminated ${label}.`);
  return decodeBijectiveCp1252(slot.subarray(0, end));
}

export function writeCStringCp1252(target, start, length, text, label = "field") {
  const encoded = encodeBijectiveCp1252(text, label);
  if (encoded.includes(0)) throw new Error(`${label} cannot contain NUL bytes.`);
  if (encoded.length >= length) {
    throw new Error(`${label} exceeds ${length - 1} bytes.`);
  }
  target.fill(0, start, start + length);
  target.set(encoded, start);
}

// Splits non-NUL LNZ bytes into an array of readable lines plus compact exact
// line-ending metadata ("crlf", "lf", "none", or a per-break "c"/"l"/"r" string).
export function splitLnzBytes(bytes) {
  const text = decodeBijectiveCp1252(bytes);
  const lines = [];
  const breaks = [];
  let lineStart = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 13) {
      lines.push(text.slice(lineStart, i));
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 10) {
        breaks.push("c");
        i++;
      } else {
        breaks.push("r");
      }
      lineStart = i + 1;
    } else if (code === 10) {
      lines.push(text.slice(lineStart, i));
      breaks.push("l");
      lineStart = i + 1;
    }
  }
  lines.push(text.slice(lineStart));
  let eol = "none";
  if (breaks.length > 0) {
    if (breaks.every(kind => kind === "c")) eol = "crlf";
    else if (breaks.every(kind => kind === "l")) eol = "lf";
    else eol = breaks.join("");
  }
  return { lines, eol };
}

export function joinLnzLines(lines, eol = "crlf") {
  if (!Array.isArray(lines) || lines.length === 0 || !lines.every(line => typeof line === "string")) {
    throw new Error("LNZ definition must be a non-empty array of strings.");
  }
  let joined;
  if (lines.length === 1) {
    joined = lines[0];
  } else if (eol === "lf") {
    joined = lines.join("\n");
  } else if (eol === "crlf" || eol === "none" || typeof eol !== "string") {
    joined = lines.join("\r\n");
  } else if (eol.length === lines.length - 1 && /^[clr]+$/.test(eol)) {
    let acc = lines[0];
    for (let i = 0; i < eol.length; i++) {
      const code = eol[i];
      acc += (code === "c" ? "\r\n" : code === "l" ? "\n" : "\r") + lines[i + 1];
    }
    joined = acc;
  } else {
    // Edited line count on a mixed-ending source defaults to CRLF.
    joined = lines.join("\r\n");
  }
  const encoded = encodeBijectiveCp1252(joined, "LNZ definition");
  if (encoded.includes(0)) throw new Error("LNZ definition cannot contain NUL bytes.");
  return encoded;
}

export function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export function hexToBytes(hex, expectedBytes = null) {
  if (typeof hex !== "string" || (hex.length & 1) !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new Error("Invalid hexadecimal string.");
  }
  if (expectedBytes !== null && hex.length !== expectedBytes * 2) {
    throw new Error(`Expected ${expectedBytes * 2} hex digits.`);
  }
  const out = new Uint8Array(hex.length >> 1);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
