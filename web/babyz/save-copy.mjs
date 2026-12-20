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

export function savedBabyAppearance(bytes) {
  return savedBabyCode(bytes)?.appearance ?? null;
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

export function renameBabySave(bytes, name) {
  readBabySave(bytes);
  const encoded = Array.from(name, ch => {
    const code = ch.codePointAt(0);
    if (code > 0 && (code < 128 || (code >= 160 && code <= 255))) return code;
    const index = cp1252.indexOf(ch);
    if (index < 0 || (code >= 128 && code < 160)) throw new Error("Use Windows-1252 characters in the name.");
    return 128 + index;
  });
  if (encoded.length < 1 || encoded.length > 255) throw new Error("Enter a name of 1 to 255 characters.");
  const copy = new Uint8Array(bytes);
  copy.set([...encoded, 0], 2);
  new DataView(copy.buffer).setUint16(0x31c, babySaveHeaderSum(copy), true);
  return copy;
}

function downloadCopy(doc, bytes, filename) {
  const url = URL.createObjectURL(new Blob([bytes], {type: "application/octet-stream"}));
  const anchor = doc.createElement("a");
  anchor.href = url;
  anchor.download = "renamed-" + filename;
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
      download(doc, renameBabySave(source, babyName.value), file.files[0].name);
      status.textContent = "Prepared the renamed copy for download.";
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

if (typeof document !== "undefined") bindSaveCopy(document);
