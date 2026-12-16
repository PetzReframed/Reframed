// An animated GIF of a pet's frames (port tool, tools/petz/pet_picture). A drawn pet's pixels are colours of its
// breed's palette and are either drawn or not (the preview composes opaque rasters), so a GIF holds them exactly: one
// global colour table with every colour the frames draw after entry 0, which is the transparent one; each frame whole,
// cleared before the next (disposal 2, restore to background); a delay of 5/100 s, the game's one update at 20 updates a
// second; a loop forever (NETSCAPE2.0). The image data is LZW with variable code sizes and a clear code when the
// table is full. A pixel whose alpha is 0 is transparent; any other alpha draws its colour.
const GIF_LIMIT = 65535;
// More than 255 colours do not fit beside the transparent entry; the error carries code 'colours'.
export const GIF_COLOURS = 255;

class Bytes {
 #data = new Uint8Array(1 << 16); length = 0;
 #room(count) {
  if (this.length + count <= this.#data.length) return;
  let size = this.#data.length * 2;
  while (size < this.length + count) size *= 2;
  const grown = new Uint8Array(size);grown.set(this.#data.subarray(0, this.length));this.#data = grown;
 }
 byte(value) { this.#room(1); this.#data[this.length++] = value; }
 word(value) { this.byte(value & 255); this.byte(value >> 8 & 255); }
 bytes(values) { this.#room(values.length); this.#data.set(values, this.length); this.length += values.length; }
 ascii(text) { for (const c of text) this.byte(c.charCodeAt(0)); }
 take() { return this.#data.slice(0, this.length); }
}

// GIF's LZW: codes written from the lowest bit, the code size growing when the next free code no longer fits it.
function lzw(indices, minimum, out) {
 const clear = 1 << minimum, end = clear + 1, table = new Map();
 let size = minimum + 1, next = end + 1, word = 0, bits = 0;
 const write = code => {
  word |= code << bits; bits += size;
  while (bits >= 8) { out.byte(word & 255); word >>>= 8; bits -= 8; }
 };
 const emit = code => { write(code); if (next >= 1 << size && size < 12) size++; };
 const reset = () => { write(clear); table.clear(); size = minimum + 1; next = end + 1; };
 write(clear);
 let prefix = indices[0];
 for (let i = 1; i < indices.length; i++) {
  const index = indices[i], key = prefix << 8 | index, known = table.get(key);
  if (known !== undefined) { prefix = known; continue; }
  emit(prefix);
  if (next < 4096) table.set(key, next++);
  else reset();
  prefix = index;
 }
 emit(prefix);
 write(end);
 if (bits) out.byte(word & 255);
}

function subBlocks(data, out) {
 for (let at = 0; at < data.length; at += 255) { const part = data.subarray(at, at + 255); out.byte(part.length); out.bytes(part); }
 out.byte(0);
}

// frames: RGBA arrays (Uint8ClampedArray or Uint8Array) of width x height. delay in 1/100 s; loop 0 is forever.
export function encodeAnimatedGif({ width, height, frames, delay = 5, loop = 0, scale = 1 }) {
 const inputWidth = width, inputHeight = height;
 if (!Number.isInteger(scale) || scale < 1 || !Number.isInteger(width) || !Number.isInteger(height) ||
     width < 1 || height < 1 || width * scale > GIF_LIMIT || height * scale > GIF_LIMIT) {
  throw RangeError('A GIF is 1 to 65535 pixels a side.');
 }
 if (!Array.isArray(frames) || !frames.length || frames.some(data => !ArrayBuffer.isView(data) || data.length !== width * height * 4)) {
  throw TypeError('A GIF takes one or more RGBA frames of its size.');
 }
 if (!Number.isInteger(delay) || delay < 0 || delay > GIF_LIMIT || !Number.isInteger(loop) || loop < 0 || loop > GIF_LIMIT) {
  throw RangeError('A GIF delay and loop count are 0 to 65535.');
 }
 const colours = new Map(), indexed = frames.map(data => {
  const indices = new Uint8Array(width * height);
  for (let pixel = 0, at = 0; pixel < indices.length; pixel++, at += 4) {
   if (!data[at + 3]) continue;
   const key = data[at] << 16 | data[at + 1] << 8 | data[at + 2];
   let index = colours.get(key);
   if (index === undefined) {
    if (colours.size === GIF_COLOURS) throw Object.assign(Error(`The frames draw more than ${GIF_COLOURS} colours, which a GIF with a transparent colour cannot hold.`), { code: 'colours' });
    colours.set(key, index = colours.size + 1);
   }
   indices[pixel] = index;
  }
  return indices;
 });
 // Index at native size, then reuse one enlarged frame instead of holding every enlarged RGBA copy.
 width *= scale;
 height *= scale;
 const enlarged = scale > 1 ? new Uint8Array(width * height) : null;
 const bits = Math.max(1, Math.ceil(Math.log2(colours.size + 1))), minimum = Math.max(2, bits), out = new Bytes();
 out.ascii('GIF89a'); out.word(width); out.word(height); out.byte(0x80 | bits - 1 << 4 | bits - 1); out.byte(0); out.byte(0);
 const table = new Uint8Array(3 << bits);
 for (const [key, index] of colours) table.set([key >> 16 & 255, key >> 8 & 255, key & 255], index * 3);
 out.bytes(table);
 out.bytes([0x21, 0xff, 11]); out.ascii('NETSCAPE2.0'); out.bytes([3, 1]); out.word(loop); out.byte(0);
 for (const indices of indexed) {
  out.bytes([0x21, 0xf9, 4, 2 << 2 | 1]); out.word(delay); out.bytes([0, 0]);
  out.byte(0x2c); out.word(0); out.word(0); out.word(width); out.word(height); out.byte(0);
  out.byte(minimum);
  const data = new Bytes();
  if (enlarged) {
   for (let y = 0; y < inputHeight; y++) {
    const row = y * scale * width;
    for (let x = 0; x < inputWidth; x++) {
     const start = row + x * scale;
     enlarged.fill(indices[y * inputWidth + x], start, start + scale);
    }
    for (let k = 1; k < scale; k++) enlarged.copyWithin(row + k * width, row, row + width);
   }
  }
  lzw(enlarged ?? indices, minimum, data);
  subBlocks(data.take(), out);
 }
 out.byte(0x3b);
 return out.take();
}
