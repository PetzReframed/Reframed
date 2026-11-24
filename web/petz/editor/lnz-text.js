// Tools > Editor (port addition): LNZ text as exact bytes. A definition is Windows-1252 text; the editor shows it as
// characters and writes the same bytes back. Unlike native-ansi-text.js, which turns a typed character into Windows'
// best-fit byte as the original program receives it, this codec refuses a character the code page cannot hold (and
// NUL), so an edit never changes a byte the player did not change.
const decoder = new TextDecoder("windows-1252");
const alphabet = decoder.decode(Uint8Array.from({ length: 256 }, (_, index) => index));
const encodedCharacters = new Map(Array.from(alphabet, (character, index) => [character, index]));
export const LNZ_TEXT_MAX_BYTES = 64 * 1024 * 1024;

export function decodeLnzText(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length > LNZ_TEXT_MAX_BYTES) {
    throw new Error("LNZ text requires a byte array within the 64 MiB limit.");
  }
  if (bytes.includes(0)) throw new Error("LNZ text cannot contain NUL bytes.");
  return decoder.decode(bytes);
}

export function encodeLnzText(text) {
  if (typeof text !== "string" || text.length > LNZ_TEXT_MAX_BYTES) {
    throw new Error("LNZ text requires a string within the 64 MiB limit.");
  }
  const result = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index++) {
    const value = encodedCharacters.get(text[index]);
    if (value === undefined) {
      throw new Error(`Character U+${text.codePointAt(index).toString(16).toUpperCase()} at position ${index} cannot be encoded as Windows-1252.`);
    }
    if (value === 0) throw new Error("LNZ text cannot contain NUL characters.");
    result[index] = value;
  }
  return result;
}

export function findBytes(bytes, needle, start = 0) {
  if (!(bytes instanceof Uint8Array) || !(needle instanceof Uint8Array) || !needle.length ||
      needle.length > 64 || !Number.isSafeInteger(start) || start < 0 || start > bytes.length) {
    throw new Error("Hex search requires 1 to 64 bytes and a valid starting offset.");
  }
  const prefix = new Uint8Array(needle.length);
  for (let index = 1, match = 0; index < needle.length; index++) {
    while (match && needle[index] !== needle[match]) match = prefix[match - 1];
    if (needle[index] === needle[match]) match++;
    prefix[index] = match;
  }
  for (let index = start, match = 0; index < bytes.length; index++) {
    while (match && bytes[index] !== needle[match]) match = prefix[match - 1];
    if (bytes[index] === needle[match]) match++;
    if (match === needle.length) return index - match + 1;
  }
  return -1;
}
