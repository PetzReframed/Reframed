// A contact sheet of a pet's clips (port tool, tools/petz/pet_picture): one row a clip, its label at the left (the
// clip's number, its frame count and the motion of its tail and of its head, tools/petz/pet_picture/render.mjs
// rankClips) and its frames beside it, on a mid-grey background on which a white coat and a black one both show. A row
// that could not be drawn is tinted.
import { enlargeRgba } from './canvas.mjs';

const BACKGROUND = [150, 150, 150], GRID = [118, 118, 118], INK = [20, 20, 20], REFUSED = [196, 140, 140];
const MAX_SHEET = 16 * 1024 * 1024;
// A 3 x 5 pixel font for the labels: digits, '.', '-' and ' ', each row of three pixels from the top.
const GLYPHS = {
 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
 '.': '000000000000010', '-': '000000111000000', ' ': '000000000000000',
};
const FONT = 2, ADVANCE = 4 * FONT, LINE = 6 * FONT, PAD = 4;

function fill(data, width, left, top, w, h, [r, g, b]) {
 for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) { const at = (y * width + x) * 4; data[at] = r; data[at + 1] = g; data[at + 2] = b; data[at + 3] = 255; }
}
function text(data, width, left, top, value) {
 [...String(value)].forEach((c, index) => {
  const glyph = GLYPHS[c] ?? GLYPHS[' '];
  for (let row = 0; row < 5; row++) for (let column = 0; column < 3; column++) {
   if (glyph[row * 3 + column] === '1') fill(data, width, left + index * ADVANCE + column * FONT, top + row * FONT, FONT, FONT, INK);
  }
 });
}

// rows: [{label: [values], width, height, cells: [RGBA of width x height], error?}]. scale: a whole enlargement.
export function composeSheet(rows, { scale = 1 } = {}) {
 if (!rows.length) throw Error('A contact sheet needs at least one clip.');
 const chars = Math.max(1, ...rows.flatMap(row => row.label.map(value => String(value).length)));
 const labelWidth = chars * ADVANCE + 2 * PAD, columns = Math.max(1, ...rows.map(row => row.cells.length));
 const cellWidth = Math.max(1, ...rows.map(row => row.width)), heights = rows.map(row => Math.max(row.height, row.label.length * LINE) + PAD);
 const width = labelWidth + columns * (cellWidth + PAD) + PAD, height = heights.reduce((sum, h) => sum + h, 0) + PAD;
 if (width * height * scale * scale > MAX_SHEET) throw Error('The contact sheet is too large: take fewer clips or a smaller scale.');
 const data = new Uint8ClampedArray(width * height * 4);
 fill(data, width, 0, 0, width, height, BACKGROUND);
 let top = PAD;
 rows.forEach((row, index) => {
  const h = heights[index] - PAD;
  if (row.error) fill(data, width, labelWidth, top, width - labelWidth - PAD, h, REFUSED);
  row.label.forEach((value, line) => text(data, width, PAD, top + line * LINE, value));
  row.cells.forEach((cell, column) => {
   const left = labelWidth + column * (cellWidth + PAD);
   for (let y = 0; y < row.height; y++) for (let x = 0; x < row.width; x++) {
    const from = (y * row.width + x) * 4;
    if (!cell[from + 3]) continue;
    const at = ((top + y) * width + left + x) * 4;
    data[at] = cell[from]; data[at + 1] = cell[from + 1]; data[at + 2] = cell[from + 2]; data[at + 3] = 255;
   }
  });
  top += heights[index];
  fill(data, width, 0, top - PAD / 2, width, 1, GRID);
 });
 return scale === 1 ? { width, height, data } : { width: width * scale, height: height * scale, data: enlargeRgba(data, width, height, scale) };
}
