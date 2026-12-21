// The game's palette as MakePictureFromBuffer copies it into a photo, 1,024 bytes from VA 0x7be940 (the palette that
// XAbstractDraw::CreatePetzPalette reads, which every room's backdrop holds): blue, green, red and a zero for each of
// the 256 colours. colors: the 256 colours, "#rrggbb" each, as the page carries them.
export function gamePalette(colors) {
  const list = String(colors).split(",");
  if (list.length !== 256 || !list.every(color => /^#[0-9a-f]{6}$/i.test(color))) {
    throw new Error("The page's palette is not 256 colours.");
  }
  const palette = new Uint8Array(1024);
  list.forEach((color, index) => {
    const value = Number.parseInt(color.slice(1), 16);
    palette.set([value & 255, value >> 8 & 255, value >> 16], index * 4);
  });
  return palette;
}

// XStage::DrawPicture fills a photo without its background with index 245 (camera-plan.mjs PHOTO_FILL).
const FILL = 245;
// The palette index of a colour: the fill for white, the first index of the colour where the palette has it (the
// palette repeats white and black), otherwise the nearest colour, the first of equals.
function paletteIndex(palette) {
  const found = new Map();
  return (red, green, blue) => {
    const value = red << 16 | green << 8 | blue;
    let best = found.get(value);
    if (best !== undefined) return best;
    let distance = Infinity;
    for (let index = 0; index < 256 && distance; index++) {
      const at = index * 4;
      const d = (palette[at + 2] - red) ** 2 + (palette[at + 1] - green) ** 2 + (palette[at] - blue) ** 2;
      if (d < distance) [best, distance] = [index, d];
    }
    if (distance === 0 && value === 0xffffff && palette[FILL * 4] === 255 && palette[FILL * 4 + 1] === 255 &&
        palette[FILL * 4 + 2] === 255) best = FILL;
    found.set(value, best);
    return best;
  };
}

// The camera and the saved baby's portrait share a 40-byte info header, the game palette and
// bottom-up rows padded to four bytes. A transparent pixel takes the background of its own picture.
export function writeGameDib(bytes, width, height, rgba, palette, {background = FILL, outlineMask} = {}) {
  const stride = width + 3 & ~3, start = 40 + 1024;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint32(0, 40, true);
  view.setInt32(4, width, true);
  view.setInt32(8, height, true);
  view.setUint16(12, 1, true);
  view.setUint16(14, 8, true);
  view.setUint32(20, stride * height, true);
  bytes.set(palette, 40);
  const index = paletteIndex(palette);
  for (let y = 0; y < height; y++) {
    const row = start + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      // XCopyBitsWithOutline writes index 244 even when a lower index has the same RGB value.
      bytes[row + x] = outlineMask?.[y * width + x] ? 244 :
        rgba[at + 3] ? index(rgba[at], rgba[at + 1], rgba[at + 2]) : background;
    }
  }
}
