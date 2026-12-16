// Strict decoding of canonical padded base64 resource payloads.
// Accepts exactly what btoa produces: the standard alphabet, length a multiple
// of four, one or two trailing '=' only as padding, and zero unused bits.
const VALUES = new Uint8Array(65536).fill(64);
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
for (let i = 0; i < 64; i++) VALUES[ALPHABET.charCodeAt(i)] = i;

// Prepared bundles may transport resource bytes directly (a Uint8Array in place
// of the canonical text). Such bytes stand for their canonical encoding.
export function nativeEncodedLength(value) {
  return value instanceof Uint8Array ? 4 * Math.ceil(value.length / 3) : typeof value === 'string' ? value.length : -1;
}

// Returns fresh decoded bytes, or the first failing check:
// 'shape' (length, alphabet or '=' placement), 'size' (well-formed, but not
// `size` bytes; omit size to accept any length) or 'noncanonical' (nonzero
// unused bits).
export function decodeNativeBase64(text, size) {
  if (text instanceof Uint8Array) return size !== undefined && text.length !== size ? 'size' : new Uint8Array(text);
  const length = text.length;
  if (length % 4) return 'shape';
  const padding = length && text.charCodeAt(length - 1) === 61 ? (text.charCodeAt(length - 2) === 61 ? 2 : 1) : 0;
  const bytes = new Uint8Array(length / 4 * 3 - padding), full = padding ? length - 4 : length;
  let out = 0;
  for (let i = 0; i < full; i += 4) {
    const a = VALUES[text.charCodeAt(i)], b = VALUES[text.charCodeAt(i + 1)],
      c = VALUES[text.charCodeAt(i + 2)], d = VALUES[text.charCodeAt(i + 3)];
    if ((a | b | c | d) & 64) return 'shape';
    bytes[out++] = a << 2 | b >> 4;
    bytes[out++] = (b << 4 | c >> 2) & 255;
    bytes[out++] = (c << 6 | d) & 255;
  }
  let unused = 0;
  if (padding) {
    const a = VALUES[text.charCodeAt(full)], b = VALUES[text.charCodeAt(full + 1)],
      c = padding === 1 ? VALUES[text.charCodeAt(full + 2)] : 0;
    if ((a | b | c) & 64) return 'shape';
    bytes[out++] = a << 2 | b >> 4;
    if (padding === 1) { bytes[out] = (b << 4 | c >> 2) & 255; unused = c & 3; }
    else unused = b & 15;
  }
  if (size !== undefined && bytes.length !== size) return 'size';
  return unused ? 'noncanonical' : bytes;
}
