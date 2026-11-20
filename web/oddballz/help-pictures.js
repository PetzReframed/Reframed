// Retail WinHelp stores each illustration as a paletted, bottom-up DIB in a
// |bm stream. Decode its pixels only when the reader opens the relevant topic.
export function readOddballzHelpPicture(bytes, targets) {
 const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
 const u16 = offset => view.getUint16(offset, true);
 const u32 = offset => view.getUint32(offset, true);
 const picture = u32(4);
 if (u16(0) !== 0x706c || u16(2) !== 1 || view.getUint8(picture) !== 6 || view.getUint8(picture + 1) !== 1)
  throw Error('Unsupported Oddballz Help illustration.');
 let at = picture + 2;
 function property(short) {
  const wide = bytes[at] & 1;
  const size = (short ? 1 : 2) * (wide ? 2 : 1);
  const value = size === 1 ? bytes[at] : size === 2 ? u16(at) : u32(at);
  at += size;
  return value >>> 1;
 }
 property(false); property(false); // horizontal and vertical resolution
 const planes = property(true), depth = property(true), width = property(false), height = property(false);
 const colors = property(false) || 256;
 property(false); // number of important colours
 const packedSize = property(false), hotspotSize = property(false);
 const pixels = picture + u32(at), region = picture + u32(at + 4), palette = at + 8;
 if (planes !== 1 || depth !== 8 || colors !== 256 || !width || !height || width * height > 1000000 ||
     palette + colors * 4 > pixels || pixels + packedSize > bytes.length)
  throw Error('Invalid Oddballz Help illustration dimensions or palette.');
 const hotspots = [];
 if (hotspotSize) {
  const count = u16(region + 1);
  if (region < pixels + packedSize || region + hotspotSize > bytes.length || bytes[region] !== 1 || 7 + count * 15 > hotspotSize)
   throw Error('Invalid Oddballz Help illustration hotspot table.');
  for (let index = 0; index < count; index++) {
   const record = region + 7 + index * 15, command = bytes[record];
   const x = u16(record + 3), y = u16(record + 5), w = u16(record + 7), h = u16(record + 9);
   if ((command !== 0xe6 && command !== 0xe7) || x + w > width || y + h > height)
    throw Error('Invalid Oddballz Help illustration hotspot.');
   const target = targets.get(u32(record + 11));
   if (target) hotspots.push({x, y, width:w, height:h, kind:command === 0xe7 ? 'jump' : 'popup', target});
  }
 }
 function rgba() {
  const stride = Math.ceil(width / 4) * 4, rows = new Uint8Array(stride * height);
  const end = pixels + packedSize;
  let input = pixels, output = 0;
  while (input < end) {
   const run = bytes[input++], literal = Boolean(run & 0x80), length = run & 0x7f;
   if (input + (literal ? length : 1) > end || output + length > rows.length)
    throw Error('Invalid Oddballz Help illustration run.');
   if (literal) {
    rows.set(bytes.subarray(input, input + length), output);
    input += length;
   } else rows.fill(bytes[input++], output, output + length);
   output += length;
  }
  if (output !== rows.length) throw Error('Incomplete Oddballz Help illustration.');
  const result = new Uint8ClampedArray(width * height * 4);
  let dest = 0;
  for (let y = height - 1; y >= 0; y--) {
   for (let x = 0; x < width; x++) {
    const color = palette + rows[y * stride + x] * 4;
    result[dest++] = bytes[color + 2];
    result[dest++] = bytes[color + 1];
    result[dest++] = bytes[color];
    result[dest++] = 255;
   }
  }
  return result;
 }
 return {width, height, hotspots, rgba};
}
