const headerSize = 0x435;
const bodyMarker = new TextEncoder().encode("pfmagic1\0");
const portraitMarker = new TextEncoder().encode("pfmagic2\0");
const cp1252 = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";

function nameCharacter(byte) {
  if (byte < 128 || byte >= 160) return String.fromCharCode(byte);
  const ch = cp1252[byte - 128];
  return ch.charCodeAt(0) === byte ? "�" : ch;
}

// The header checksum at 0x31c: the unsigned byte sum of the header with that word left out (Babyz.exe VA
// 0x5fd07e-0x5fd178).
export function babySaveHeaderSum(bytes) {
  let total = 0;
  for (let i = 0; i < headerSize; i++) {
    if (i !== 0x31c && i !== 0x31d) total += bytes[i];
  }
  return total & 0xffff;
}

function matches(bytes, at, marker) {
  return marker.every((byte, i) => bytes[at + i] === byte);
}

// A checked save's name, its child type (LoadInfo's last field at 0x431: 2 SH, 3 CR, otherwise CU) and the end of its
// body, where the pfmagic2 marker of its portraits begins.
export function readBabySaveParts(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < headerSize || view.getUint32(0x318, true) !== 0x0acb0002 ||
      view.getUint16(0x31c, true) !== babySaveHeaderSum(bytes)) throw new Error("Invalid Babyz save header.");
  const end = bytes.indexOf(0, 2);
  if (end < 3 || end >= 0x102) throw new Error("Invalid saved baby name.");
  if (!matches(bytes, headerSize, bodyMarker)) throw new Error("Invalid Babyz save body.");
  const sum = view.getUint16(0x31e, true);
  let running = 0;
  for (let pos = headerSize; pos + portraitMarker.length + 4 <= bytes.length; pos++) {
    if (running === sum && matches(bytes, pos, portraitMarker)) {
      const start = pos + portraitMarker.length;
      const size = view.getUint32(start, true);
      const next = start + 4 + size;
      if (size && (next === bytes.length || (next + 4 < bytes.length &&
          next + 4 + view.getUint32(next, true) === bytes.length))) {
        return {name: Array.from(bytes.subarray(2, end), nameCharacter).join(""),
          loadType: view.getInt32(0x431, true), bodyEnd: pos};
      }
    }
    running = (running + bytes[pos]) & 0xffff;
  }
  throw new Error("Invalid Babyz body checksum or portrait framing.");
}

// The checked save has one portrait for each baby in the file.
export function hasDependentPortrait(bytes, bodyEnd) {
  const at = bodyEnd + portraitMarker.length;
  const size = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(at, true);
  return at + 4 + size < bytes.length;
}

// MakePictureFromBuffer writes a 40-byte header, 256 palette entries and padded
// bottom-up rows (0x47cb4f–0x47cbe7). Only fresh headshots require the exact
// 200 by 150 rectangle. XDib::Write can include spare GlobalSize bytes (0x499d1e).
// Return only the header, palette and complete rows when reading a saved picture.
function stockDib(bytes, generated = false) {
  if (!bytes || bytes.length < 1064) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getInt32(4, true), height = view.getInt32(8, true);
  const size = view.getUint32(20, true), colors = view.getUint32(32, true);
  if (view.getUint32(0, true) !== 40 || width <= 0 || height <= 0 ||
      view.getUint16(12, true) !== 1 || view.getUint16(14, true) !== 8 ||
      view.getUint32(16, true) !== 0 || view.getUint32(36, true) > 256) return null;
  const pixels = Math.ceil(width / 4) * 4 * height;
  if (generated && (width !== 200 || height !== 150 || size !== pixels || colors !== 0 ||
      bytes.length !== 1064 + pixels)) return null;
  if ((size !== 0 && size !== pixels) || (colors !== 0 && colors !== 256) || bytes.length < 1064 + pixels) return null;
  return bytes.subarray(0, 1064 + pixels);
}

// The checksums exclude both pictures. LoadAPet asks XDib::Load for each
// (0x5fd5f6, 0x5fd778). Keep unfamiliar portraits available for backup.
export function savedPortraitDibs(bytes) {
  const {bodyEnd} = readBabySaveParts(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const portraits = [];
  let at = bodyEnd + portraitMarker.length;
  while (at < bytes.length) {
    const end = at + 4 + view.getUint32(at, true);
    portraits.push(stockDib(bytes.subarray(at + 4, end)));
    at = end;
  }
  return portraits;
}

export function hasStockPortraits(bytes) {
  return savedPortraitDibs(bytes).every(Boolean);
}

// CreateHeadShot replaces just the first picture. The dependent's length and DIB
// follow it, outside the two checksums, even when the new DIB is a different size.
function firstPortrait(bytes) {
  const at = readBabySaveParts(bytes).bodyEnd + portraitMarker.length;
  const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(at, true);
  return {at, dib: bytes.subarray(at + 4, at + 4 + length)};
}

function withPortrait(bytes, {at, dib}, portrait, limit) {
  const size = bytes.length - dib.length + portrait.length;
  if (size > limit) throw new Error("This copy would be too large. Choose Download .baby to keep the original picture.");
  const copy = new Uint8Array(size);
  copy.set(bytes.subarray(0, at));
  new DataView(copy.buffer).setUint32(at, portrait.length, true);
  copy.set(portrait, at + 4);
  copy.set(bytes.subarray(at + 4 + dib.length), at + 4 + portrait.length);
  return copy;
}

export function replaceBabyPortrait(bytes, portrait, limit) {
  if (!stockDib(portrait, true)) throw new Error("The house could not draw the baby's portrait.");
  return withPortrait(bytes, firstPortrait(bytes), portrait, limit);
}

// Restore checks added records by length, so first put back the original picture.
// The caller must reproduce the entire retake from the checked care and clothes.
export function separateBabyRetake(original, copy, limit) {
  const {dib} = firstPortrait(original), first = firstPortrait(copy);
  if (first.dib.length === dib.length && matches(first.dib, 0, dib)) return {copy};
  if (!stockDib(first.dib, true)) throw new Error("This picture does not match a retake from this house.");
  return {copy: withPortrait(copy, first, dib, limit), portrait: first.dib};
}

export function readBabySave(bytes) {
  return readBabySaveParts(bytes).name;
}

// InitBabySprite selects the form in baby.dat order (0x4fa400).
const adoptionForms = ["AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX",
  "BRB", "BRBX", "BRG", "BRGX", "WB", "WBX", "WG", "WGX"];
const adoptionAlphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789";

export function savedBabyCode(bytes) {
  readBabySaveParts(bytes);
  const slot = bytes.subarray(0x330, 0x430);
  const end = slot.indexOf(0);
  if (end < 0) return null;
  const code = String.fromCharCode(...slot.subarray(0, end)).trim();
  return parseAdoptionCode(code);
}

export function savedBabyAppearance(bytes, layout) {
  const form = layout?.materials?.form;
  return savedBabyCode(bytes)?.appearance ?? (adoptionForms.includes(form) ? form : null);
}

export function parseAdoptionCode(code) {
  const match = /^(\d{1,10})-([a-zA-Z0-9]{4})-([a-zA-Z0-9]{4})-([a-zA-Z0-9]{3})$/.exec(code.trim());
  if (!match) return null;
  const seed = Number(match[1]);
  const values = Array.from(match[2] + match[3] + match[4], letter => adoptionAlphabet.indexOf(letter) - 1);
  if (values.includes(-2)) return null;
  const [style, mode] = values, [check, tens, units, version] = values.slice(7);
  // The checksum includes all five garment slots, even when empty (-1).
  const garments = values.slice(2, 7).reduce((sum, slot) => sum + Math.abs(slot), 0);
  const fatness = 10 * tens + units;
  const total = seed + style + mode + garments + fatness + (version & 1);
  if (seed > 0x7fffffff || style < 0 || style >= adoptionForms.length || mode < 0 || mode > 2 ||
      fatness < 0 || fatness > 100 || (version >> 1) !== 1 || total % 41 !== check) return null;
  return {appearance: adoptionForms[style], seed, outfit: values.slice(2, 2 + [0, 1, 5][mode]),
    fatness, twins: Boolean(version & 1)};
}

function encodeName(name) {
  const encoded = Array.from(name, ch => {
    const code = ch.codePointAt(0);
    if (code > 0 && (code < 128 || (code >= 160 && code <= 255))) return code;
    const index = cp1252.indexOf(ch);
    if (index < 0 || (code >= 128 && code < 160)) throw new Error("Use Windows-1252 characters in the name.");
    return 128 + index;
  });
  if (encoded.length < 1 || encoded.length > 255) throw new Error("Enter a name of 1 to 255 characters.");
  return encoded;
}

// The body holds the current outfit. A solo transfer only needs the original form,
// resolved seed and starting weight to describe that appearance on another machine.
export function soloCode({appearance, seed, initialFatness, twins = false}) {
  const style = adoptionForms.indexOf(appearance);
  if (style < 0 || !Number.isInteger(seed) || seed < 1 || seed > 0x7fffffff ||
      !Number.isInteger(initialFatness) || initialFatness < 0 || initialFatness > 100) {
    throw new Error("The adoption needs a known form, appearance seed and starting weight.");
  }
  const version = twins ? 3 : 2;
  const check = (seed + style + 5 + initialFatness + (version & 1)) % 41;
  const letters = [style, 0, -1, -1, -1, -1, -1, check, Math.trunc(initialFatness / 10), initialFatness % 10, version]
    .map(value => adoptionAlphabet[value + 1]).join("");
  return [seed, letters.slice(0, 4), letters.slice(4, 8), letters.slice(8)].join("-");
}

export function adoptionUuid(id) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Invalid Babyz adoption identity.");
  const uuid = new Uint8Array(16);
  // Use 16 bytes from the random house identity, independent of its first four
  // trait bytes. Windows UUID fields Data1, Data2 and Data3 are little-endian.
  for (let i = 0; i < 16; i++) uuid[i] = parseInt(id.slice(32 + i * 2, 34 + i * 2), 16);
  uuid[7] = (uuid[7] & 15) | 0x40;
  uuid[8] = (uuid[8] & 63) | 0x80;
  return uuid;
}

// The adoption dialog allows twelve Windows-1252 bytes (0x519409). On load
// the original game takes the name from the file stem (0x5fe591–0x5fe5a7).
export const BABY_STEM_LIMIT = 12;
// Callers already have a single-byte name. Reject any undecodable byte.
export function validBabyStem(name) {
  return name.length > 0 && name.length <= BABY_STEM_LIMIT && !/[\\/:*?"<>|\x00-\x1f\ufffd]|[. ]$/.test(name) &&
    !/^(?:CON|PRN|AUX|NUL|(?:COM|LPT)[1-9¹²³]) *(?:\.|$)/i.test(name);
}

// CreateBaby (0x60ffdd) fills a LoadInfo, then SaveAPet appends the body and
// a length-prefixed DIB. The portrait and its marker lie outside both checksums.
export function frameBabySave({id, baby, sessionId, body, portrait, allowLongName = false}) {
  if (!Number.isInteger(sessionId) || sessionId < 3000 || sessionId >= 4000 ||
      ![1, 2, 3].includes(baby.loadType)) throw new Error("Invalid Babyz transfer identity.");
  if (!matches(body, 0, bodyMarker) || !stockDib(portrait, true)) {
    throw new Error("Missing or invalid Babyz body or portrait.");
  }
  const end = headerSize + body.length, sizeAt = end + portraitMarker.length;
  const bytes = new Uint8Array(sizeAt + 4 + portrait.length), view = new DataView(bytes.buffer);
  view.setUint16(0, sessionId, true);
  const name = encodeName(baby.name);
  if (!allowLongName && !validBabyStem(baby.name)) {
    throw new Error("Rename the baby first. Use a valid Windows file name of up to 12 characters.");
  }
  bytes.set(name, 2);
  bytes.set(new TextEncoder().encode("Baby"), 0x102);
  view.setInt32(0x308, -1, true);
  view.setInt32(0x30c, -1, true);
  view.setInt32(0x310, 5, true);
  view.setUint32(0x318, 0x0acb0002, true);
  bytes.set(adoptionUuid(id), 0x320);
  bytes.set(new TextEncoder().encode(soloCode(baby)), 0x330);
  // CreateBaby stores the adopted flag at LoadInfo+0x530 (0x610088).
  // CheckForAdoptedBabyz starts adoption again if it is zero (0x60f0ee).
  bytes[0x430] = 1;
  view.setInt32(0x431, baby.loadType, true);
  bytes.set(body, headerSize);
  bytes.set(portraitMarker, end);
  view.setUint32(sizeAt, portrait.length, true);
  bytes.set(portrait, sizeAt + 4);
  view.setUint16(0x31e, body.reduce((sum, byte) => sum + byte, 0), true);
  view.setUint16(0x31c, babySaveHeaderSum(bytes), true);
  return bytes;
}

export function renameBabySave(bytes, name, {restoring} = {}) {
  const previous = readBabySave(bytes);
  const copy = new Uint8Array(bytes);
  const encoded = encodeName(name);
  copy.set([...encoded, 0], 2);
  // A later short name must not leave letters from an intermediate long one.
  // Only replay the earlier, uncleared form when it exactly matches the current name field.
  if (encoded.length < previous.length &&
      !restoring?.subarray(2, 0x102).every((byte, i) => byte === copy[2 + i])) {
    copy.fill(0, 3 + encoded.length, 2 + previous.length);
  }
  new DataView(copy.buffer).setUint16(0x31c, babySaveHeaderSum(copy), true);
  return copy;
}

export function babyDownloadName(name) {
  // A saved name can include path separators and up to 255 Windows-1252 bytes.
  const exact = validBabyStem(name);
  const filename = exact ? name + ".baby" : "Babyz-" + name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 80) + ".baby";
  const nameWarning = exact ? "" :
    " The original game uses the filename as the name. Rename the baby before using this backup there.";
  return {filename, nameWarning};
}

function downloadCopy(doc, bytes, filename) {
  const url = URL.createObjectURL(new Blob([bytes], {type: "application/octet-stream"}));
  const anchor = doc.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function bindSaveCopy(doc, download = downloadCopy) {
  const form = doc.getElementById("baby-save-copy");
  if (!form) return;
  const {file, babyName, save} = form.elements;
  const status = form.querySelector("output");
  let source;
  file.addEventListener("change", async () => {
    source = null;
    babyName.value = "";
    babyName.disabled = save.disabled = true;
    status.textContent = "";
    const selected = file.files[0];
    if (!selected) return;
    try {
      const bytes = new Uint8Array(await selected.arrayBuffer());
      if (file.files[0] !== selected) return;
      babyName.value = readBabySave(bytes);
      source = bytes;
      babyName.disabled = save.disabled = false;
    } catch (error) {
      if (file.files[0] === selected) status.textContent = error.message;
    }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!source) return;
    try {
      const bytes = renameBabySave(source, babyName.value);
      const {filename, nameWarning} = babyDownloadName(babyName.value);
      download(doc, bytes, filename);
      status.textContent = "Prepared " + filename + " for download." + nameWarning;
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

if (typeof document !== "undefined") bindSaveCopy(document);
