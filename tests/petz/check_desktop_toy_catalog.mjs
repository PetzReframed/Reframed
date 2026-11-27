import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {clearDesktopPixels} from '../../web/petz/browser-desktop-pixels.js';
import {createNativeTextureSpritePixels} from '../../web/petz/native-texture-sprite-pixels.js';

// Opt-in stock asset check. Pass toy module names to limit it to those modules.
const root = fileURLToPath(new URL('../../resources/petz/', import.meta.url));
const json = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
const master = json('program/module.json').entries.find(item => item.type === 'BMP' && item.name === 'PALETTE');
const palette = Buffer.from(json('index.json').pictures.palettes[master.picture.palette], 'hex');
assert.equal(palette.length, 1024);
const key = 0x01fe03;
const totals = {modules: 0, sprites: 0, frames: 0, partialFrames: 0, transparent: 0, opaqueGreen: 0,
                partialShown: 0, partialCleared: 0, sourceKey: 0};

function checkFrame(sprite, frame, label) {
  const descriptor = sprite.field18.subarray(frame * 24);
  const height = descriptor.readUInt16LE(8), width = descriptor.readUInt16LE(10);
  const mode = descriptor.readUInt32LE(20);
  if (!width || !height || mode === 5) return;
  assert.ok(width * height <= 2048 * 2048 && mode >= 1 && mode <= 4, label);
  const stride = (width + 1) * 3;
  const pixels = Buffer.alloc(stride * (height + 1), Buffer.from([3, 254, 1]));
  const rect = {field0: 0, field4: 0, field8: width + 1, fieldc: height + 1};
  const views = {lock: () => pixels, stride: () => stride, bitDepth: () => 24, origin: () => rect,
                 rectangle: () => rect, unlock() {}, palette: () => palette};
  const renderer = createNativeTextureSpritePixels({desktopSpriteCoverage: true}, views);
  assert.equal(renderer.blit(sprite, frame, {}, rect, null), true, label);
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    let at = (height - y) * stride;
    for (let x = 0, dest = y * width * 4; x < width; x++, dest += 4, at += 3) {
      rgba[dest] = pixels[at + 2]; rgba[dest + 1] = pixels[at + 1]; rgba[dest + 2] = pixels[at]; rgba[dest + 3] = 255;
    }
  }
  clearDesktopPixels(rgba);

  // Check the presented RGBA against each run's own literal colour and coverage,
  // including opaque green artwork. A green-biased blend is neither a cleared
  // pixel nor the original toy colour and fails regardless of hue or brightness.
  const data = sprite.field8;
  let source = descriptor.readUInt32LE(12), position = 0, partial = false;
  const end = source + data.readUInt32LE(source);
  source += 4;
  while (source < end) {
    const control = data[source++];
    const count = (control & (mode === 3 ? 63 : 127)) || (mode === 3 ? 64 : 128);
    const repeat = mode === 4 && (control & 128) !== 0;
    const opacity = mode === 3 ? control >>> 6 : (mode !== 4 && (control & 128) ? 0 : 3);
    const repeatedIndex = repeat ? data[source++] : 0;
    for (let i = 0; i < count; i++, position++) {
      let color = key;
      if (opacity && (mode === 1 || mode === 4)) {
        const index = repeat ? repeatedIndex : data[source++];
        if (mode !== 4 || index !== 253) color = palette.readUIntLE(index * 4, 3);
      } else if (opacity) {
        color = data.readUIntLE(source, 3);
        source += 3;
        if (color === key) totals.sourceKey++;
      }
      const x = position % width, y = Math.floor(position / width);
      if (opacity === 1 || opacity === 2) {
        partial = true;
        if ((x + y) % 3 >= opacity) {
          color = key;
          totals.partialCleared++;
        } else totals.partialShown++;
      }
      const at = position * 4;
      if (color === key) {
        totals.transparent++;
        if (rgba[at] || rgba[at + 1] || rgba[at + 2] || rgba[at + 3]) throw Error(label + ': uncovered pixel at ' + position);
      } else {
        const red = color >>> 16, green = (color >>> 8) & 255, blue = color & 255;
        if (opacity === 3 && green > red + 16 && green > blue + 16) totals.opaqueGreen++;
        if (rgba[at] !== red || rgba[at + 1] !== green || rgba[at + 2] !== blue || rgba[at + 3] !== 255)
          throw Error(label + ': wrong sprite colour or opacity at ' + position);
      }
    }
  }
  assert.equal(position, width * height, label);
  assert.equal(source, end, label);
  totals.frames++;
  if (partial) totals.partialFrames++;
}

const catalog = join(root, 'toys');
const selection = process.argv.slice(2);
for (const module of selection.length ? selection : readdirSync(catalog, {withFileTypes: true}).filter(e => e.isDirectory()).map(e => e.name)) {
  const entries = json(join('toys', module, 'module.json')).entries.filter(e => e.type === 'SPR');
  totals.modules++;
  for (const entry of entries) {
    const data = readFileSync(join(catalog, module, entry.file)), count = data.readUInt32LE(0);
    for (let seq = 0; seq < count; seq++) {
      let at = 4 + count * 4 + data.readUInt32LE(4 + seq * 4);
      const nameLength = data[at];
      at += 1 + (nameLength ? nameLength + 1 : 0);
      const frames = data.readUInt32LE(at + 4);
      const start = at + 8, tableEnd = start + frames * 24;
      const sprite = {field1c: frames, field18: data.subarray(start, tableEnd),
                      field8: data.subarray(tableEnd + 4, tableEnd + 4 + data.readUInt32LE(tableEnd))};
      for (let frame = 0; frame < frames; frame++) checkFrame(sprite, frame, module + '/' + entry.name + ' ' + seq + ':' + frame);
    }
    totals.sprites++;
  }
}
assert.ok(totals.frames && totals.transparent, 'Expected renderable toy artwork and transparent pixels');
if (!selection.length) assert.ok(totals.opaqueGreen && totals.partialShown && totals.partialCleared, 'Expected opaque green art and partial edge coverage');
console.log(JSON.stringify(totals));
