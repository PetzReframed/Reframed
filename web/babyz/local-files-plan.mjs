// Local Files on the house page apart from the page (babyz/photos-and-baby-book.md#local-files): the forms a photo and
// a Baby Book take outside the browser, checked on the way in and written on the way out. A refusal is a
// BabyzFileError whose message is the sentence the window shows; nothing is kept before a file passes.
//
// - A photo comes in as a Windows bitmap and is kept in the Picture Gallery as it came (its JPEG XL package gives the
//   same bytes back). checkBitmap holds the bounds of the photo store's packer (../shared/browser-picture-keep.js).
// - A photo the camera took goes out as the original's camera writes a photo: an 8-bit bitmap in the game's palette
//   (gameBitmap), as MakePictureFromBuffer (VA 0x47c946) makes the DIB and WriteDIB (VA 0x4768dc) writes it.
// - A book comes in and goes out as the original's Baby Book\<name>\<name>.babybook (readBabyBook, writeBabyBook): a
//   text file the game reads and writes in the C runtime's text mode, in Windows-1252.
import {BOOK_PAGES, CAPTION_LIMIT} from "./book-plan.mjs";
import {writeGameDib} from "./game-dib.mjs";
export {gamePalette} from "./game-dib.mjs";

export class BabyzFileError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "BabyzFileError";
    this.code = code;
  }
}
const refuse = (code, message) => {
  throw new BabyzFileError(code, message);
};

// The photo store's bounds for a bitmap it packs: 16 MiB, 4096 pixels a side, 4,194,304 pixels in all.
export const PHOTO_BYTES = 16 * 1024 * 1024, PHOTO_SIDE = 4096, PHOTO_PIXELS = 4096 * 1024;
// The gallery's names: a Windows file name of at most 240 characters (browser-native-photo-storage.js filename).
export const PHOTO_NAME_LIMIT = 240;
// The name of a photo or a book's folder holds none of the characters a Windows file name refuses.
const UNNAMED = /[\\/:*?"<>|\x00-\x1f]/;

// Windows-1252 as the browser maps it, the code page of the original's files and names.
let decoder = null, encoder = null;
const decode = bytes => (decoder ??= new TextDecoder("windows-1252")).decode(bytes);
function encoded(text) {
  encoder ??= new Map(Array.from(decode(Uint8Array.from({length: 256}, (_, i) => i)),
    (character, i) => [character, i]));
  const bytes = [];
  for (const character of text) {
    const byte = encoder.get(character);
    if (byte === undefined) return {character};
    bytes.push(byte);
  }
  return {bytes: Uint8Array.from(bytes)};
}

// A photo's name as the gallery keeps it, or a refusal.
export function photoName(name) {
  if (typeof name !== "string" || !/^.+\.bmp$/i.test(name) || name.length > PHOTO_NAME_LIMIT || UNNAMED.test(name) ||
      encoded(name).character !== undefined) {
    refuse("photo-name", "Its name cannot be kept in the Picture Gallery. Give it a name of up to " +
      `${PHOTO_NAME_LIMIT} characters ending in .bmp, in Windows letters, without \\ / : * ? " < > |.`);
  }
  return name;
}

// The size of a Windows bitmap the gallery can keep, {width, height, bits}, or a refusal: an uncompressed bitmap of 1,
// 4, 8, 16, 24 or 32 bits a pixel (16 and 32 also with colour masks) with the info header of 40, 108 or 124 bytes, its
// rows either way up, within the bounds above, whose file length is the one its header gives.
export function checkBitmap(bytes) {
  if (bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) {
    refuse("bitmap", "It is not a Windows bitmap (BMP).");
  }
  if (bytes.length > PHOTO_BYTES) {
    refuse("bitmap", "It is larger than 16 MB, the largest photo the Picture Gallery keeps.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(2, true) !== bytes.length) {
    refuse("bitmap", "The bitmap is damaged: its header gives another length than the file has.");
  }
  const header = view.getUint32(14, true);
  if (![40, 108, 124].includes(header) || bytes.length < 14 + header) {
    refuse("bitmap", "It is a kind of bitmap the Picture Gallery cannot keep. Save it as an ordinary Windows BMP.");
  }
  const width = view.getInt32(18, true), height = view.getInt32(22, true), bits = view.getUint16(28, true);
  const compression = view.getUint32(30, true), used = view.getUint32(46, true);
  if (view.getUint16(26, true) !== 1 || ![1, 4, 8, 16, 24, 32].includes(bits) || bits <= 8 && used > 2 ** bits) {
    refuse("bitmap", "Its colours are of a kind the Picture Gallery cannot keep. Save it as a 256-colour or " +
      "24-bit BMP.");
  }
  if (compression !== 0 && !(compression === 3 && (bits === 16 || bits === 32))) {
    refuse("bitmap", "It is a compressed bitmap. Save it as an uncompressed Windows BMP.");
  }
  const rows = Math.abs(height);
  if (width < 1 || rows < 1 || width > PHOTO_SIDE || rows > PHOTO_SIDE || width * rows > PHOTO_PIXELS) {
    refuse("bitmap", `It is ${width} × ${rows} pixels. A photo can be up to ${PHOTO_SIDE} pixels a side and ` +
      `${PHOTO_PIXELS.toLocaleString("en")} pixels in all.`);
  }
  const masks = compression === 3 && header === 40 ? 12 : 0, colours = bits <= 8 ? used || 2 ** bits : used;
  const offset = view.getUint32(10, true), stride = Math.ceil(width * bits / 32) * 4;
  if (offset < 14 + header + masks + colours * 4 || offset + stride * rows > bytes.length) {
    refuse("bitmap", "The bitmap is damaged: its colours or pixels go past the end of the file.");
  }
  return {width, height: rows, bits};
}

// A game bitmap and a saved portrait both put the pixels after the 40-byte
// info header and the full 256-colour palette.
function indexedBitmap(dibSize) {
  const bytes = new Uint8Array(14 + dibSize), view = new DataView(bytes.buffer);
  bytes.set([0x42, 0x4d]);
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 14 + 40 + 1024, true);
  return bytes;
}

export function portraitBitmap(dib) {
  const bytes = indexedBitmap(dib.length);
  bytes.set(dib, 14);
  return bytes;
}

// MakePictureFromBuffer's GlobalAlloc adds 0xfa0 bytes past the DIB (VA 0x47cabf), zeroed by GMEM_ZEROINIT, and
// WriteDIB writes the whole block (GlobalSize, VA 0x476929), so the photo file ends with 4,000 zero bytes.
export const PHOTO_TAIL = 0xfa0;
// A photo as the original's camera writes it: the 14-byte file header (bfSize the file's length, bfOffBits 1,078),
// the 40-byte info header (width, height up, 1 plane, 8 bits, no compression, the image's size, the rest 0), the
// palette, the rows from the bottom up, each padded to 4 bytes, and the tail. rgba: the photo's pixels from the top;
// a clear pixel is the fill.
export function gameBitmap(width, height, rgba, palette) {
  const stride = width + 3 & ~3, image = stride * height;
  const bytes = indexedBitmap(40 + 1024 + image + PHOTO_TAIL);
  writeGameDib(bytes.subarray(14), width, height, rgba, palette);
  return bytes;
}

// The book file's marks: § (0xA7) before the name of a photo of the book's own folder (strip_snapshot_filename_flag,
// VA 0x4fd91c), ¤ (0xA4) after a caption and the line of @ after a page (read_in_all_data_from_file, VA 0x4fcec4).
const OWN = String.fromCharCode(0xa7), END = String.fromCharCode(0xa4), PAGE_END = "@@@@@@@@";
// The longest photo name the reader keeps.
export const REFERENCE_LIMIT = 255;
const WHITE = new Set([" ", "\t", "\n", "\v", "\f", "\r"]);
const damaged = (page, what) => refuse("book", `The Baby Book file is damaged: page ${page} ${what}.`);

// The pages of a .babybook file: each {reference, own, file, caption}, reference the photo's name as the file holds
// it, own whether it names a photo of the book's folder (§), file the photo's file name without its folder, caption
// with its line breaks as "\n". The reader opens the file in text mode (the executable's _fmode at VA 0x7cb98c is 0,
// set at VA 0x6b516a), where CR LF is a line end and Ctrl+Z ends the file. It takes the name with "%[^\n]\n", the
// caption with "%[^¤]", then "¤\n" and "@@@@@@@@\n", where each "\n" skips every space and line end; a caption's typed
// line break comes back as CR LF. A file the original would read wrongly is refused: an empty photo line, a page cut
// short, a name or caption past the reader's buffers, more than 100 pages.
export function readBabyBook(bytes) {
  if (bytes.includes(0x1a)) {
    refuse("book", "The Baby Book file is damaged: it holds a Ctrl+Z, where the game stops reading.");
  }
  const text = decode(bytes).replaceAll("\r\n", "\n"), pages = [];
  let at = 0;
  const skip = () => {
    while (at < text.length && WHITE.has(text[at])) at++;
  };
  while (at < text.length) {
    const number = pages.length + 1;
    if (pages.length === BOOK_PAGES) {
      refuse("book", `It holds more than ${BOOK_PAGES} pages. A Baby Book holds at most ${BOOK_PAGES}.`);
    }
    const line = text.indexOf("\n", at), reference = text.slice(at, line < 0 ? text.length : line);
    if (!reference) damaged(number, "has no photo line");
    if (reference.length > REFERENCE_LIMIT) damaged(number, `names a photo of more than ${REFERENCE_LIMIT} characters`);
    at += reference.length;
    skip();
    const close = text.indexOf(END, at);
    if (close < 0) damaged(number, `ends before the ${END} that closes its caption`);
    const caption = text.slice(at, close);
    if (caption.length > CAPTION_LIMIT) damaged(number, `has a caption of more than ${CAPTION_LIMIT} characters`);
    at = close + 1;
    skip();
    if (!text.startsWith(PAGE_END, at)) damaged(number, `has no line of ${PAGE_END} after its caption`);
    at += PAGE_END.length;
    skip();
    const own = reference.startsWith(OWN), path = own ? reference.slice(1) : reference;
    pages.push({reference, own, file: path.slice(Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/")) + 1),
      caption: caption.replace(/\r\n?/g, "\n")});
  }
  return pages;
}

// A .babybook file of pages {reference, caption}, as write_out_all_data_to_file (VA 0x4fcfc7) writes it in text
// mode: the name and "\n", the caption and "¤\n", then "@@@@@@@@\n", each "\n" written as CR LF. A typed line break
// is CR LF in the caption, written as CR CR LF, which the reader takes back as CR LF. A page the original could not
// read back is refused, naming the page.
export function writeBabyBook(pages) {
  if (pages.length > BOOK_PAGES) refuse("book", `A Baby Book holds at most ${BOOK_PAGES} pages.`);
  const parts = pages.map(({reference, caption}, index) => {
    const number = index + 1, typed = caption.replace(/\r\n?/g, "\n").replaceAll("\n", "\r\n");
    if (typed.includes(END)) {
      refuse("book-caption", `Page ${number}'s caption holds ${END}, which ends a caption in the original game's ` +
        "file.");
    }
    if (/[\x00\x1a]/.test(typed)) {
      refuse("book-caption", `Page ${number}'s caption holds a character the original game cannot read.`);
    }
    if (typed.length > CAPTION_LIMIT) {
      refuse("book-caption", `Page ${number}'s caption is longer than the original game reads, ${CAPTION_LIMIT} ` +
        "characters, once each line break is counted as two.");
    }
    if (!reference || reference.length > REFERENCE_LIMIT || /[\n\r\x1a]/.test(reference) || reference.includes(END)) {
      throw new Error(`Page ${number}'s photo name cannot be written.`);
    }
    const page = encoded(reference + "\r\n" + typed.replaceAll("\r\n", "\r\r\n") + END + "\r\n" + PAGE_END + "\r\n");
    if (page.bytes === undefined) {
      refuse("book-caption", `Page ${number}'s caption holds ${page.character}, which the original game cannot show.`);
    }
    return page.bytes;
  });
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

// The book a .babybook file is for: its file name without .babybook, a name the book's folder can have.
export function babyBookName(fileName) {
  const name = String(fileName).replace(/\.babybook$/i, "");
  if (!name || name.length > REFERENCE_LIMIT || name !== name.trim() || UNNAMED.test(name) ||
      encoded(name).character !== undefined) {
    refuse("book-name", "Its name is not a baby's name the game can keep a book under. Name the file after the baby: " +
      "<name>.babybook.");
  }
  return name;
}

// The name a page's photo takes in the book's folder: <name> - <page>.bmp, as get_unique_photo_filename_for_baby
// (VA 0x502d0c) names a book's own photo, numbered by the page.
export const bookPhotoName = (name, page) => `${name} - ${page}.bmp`;

// OpenDIB accepts a 12- or 40-byte header (0x476ea6). Its palette reader
// skips masks and its row calculation assumes a positive height. Convert
// only the copies going into a book. Photos keeps the original file.
function bookBitmap(bytes) {
  const {width, height, bits} = checkBitmap(bytes);
  const source = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const header = source.getUint32(14, true), offset = source.getUint32(10, true);
  const topDown = source.getInt32(22, true) < 0, masked = source.getUint32(30, true) === 3;
  if (header === 40 && !topDown && !masked) return bytes;
  const colours = bits <= 8 ? source.getUint32(46, true) || 2 ** bits : 0;
  const start = 54 + colours * 4, depth = masked ? 24 : bits;
  const stride = Math.ceil(width * bits / 32) * 4, row = Math.ceil(width * depth / 32) * 4;
  const copy = new Uint8Array(start + row * height), target = new DataView(copy.buffer);
  copy.set(bytes.subarray(0, 54));
  target.setUint32(2, copy.length, true);
  target.setUint32(10, start, true);
  target.setUint32(14, 40, true);
  target.setInt32(22, height, true);
  target.setUint16(28, depth, true);
  target.setUint32(30, 0, true);
  target.setUint32(34, row * height, true);
  if (colours) copy.set(bytes.subarray(14 + header, 14 + header + colours * 4), 54);
  else copy.fill(0, 46, 54);
  // The gallery accepts contiguous RGB masks. Write each pixel in BGR order.
  const channels = masked && [62, 58, 54].map(at => {
    const mask = source.getUint32(at, true), shift = 31 - Math.clz32(mask & -mask);
    const max = mask >>> shift;
    return pixel => Math.round(((pixel & mask) >>> shift) * 255 / max);
  });
  for (let y = 0; y < height; y++) {
    const from = offset + (topDown ? height - 1 - y : y) * stride, to = start + y * row;
    if (!masked) copy.set(bytes.subarray(from, from + stride), to);
    else for (let x = 0; x < width; x++) {
      const pixel = bits === 16 ? source.getUint16(from + x * 2, true) : source.getUint32(from + x * 4, true);
      for (let i = 0; i < 3; i++) copy[to + x * 3 + i] = channels[i](pixel);
    }
  }
  return copy;
}

// A book's export: a ZIP of the book's folder as the original keeps it, Baby Book/<name>/ with <name>.babybook and the
// bitmap of each page whose photo the gallery keeps, every page naming its photo of the folder (§). photos: for each
// page, its bitmap or null. writer: a ZIP writer of ../shared/browser-file-backup.js (createBackupArchiveWriter),
// which the page loads only for a download. Answers the ZIP's Blob.
export function babyBookArchive(name, pages, photos, writer) {
  babyBookName(name);
  const folder = `Baby Book/${name}/`;
  writer.add(folder + name + ".babybook", {bytes: writeBabyBook(pages.map((page, index) =>
    ({reference: OWN + bookPhotoName(name, index + 1), caption: page.caption})))});
  photos.forEach((bytes, index) => {
    if (bytes) writer.add(folder + bookPhotoName(name, index + 1), {bytes: bookBitmap(bytes)});
  });
  return new Blob(writer.finish(), {type: "application/zip"});
}
