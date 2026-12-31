import {isNativeEditorDrawPortTable} from './native-editor-area-tables.js';
import {readDiscardedSpritePalette} from '../shared/browser-palette-platform.js';
import {nativeRuntimeMemoryFor, nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import { createNativeTextureDrawing } from "./native-texture-drawing.js";
import { blitNativeTextureSpritePixels, fixedSpriteDataView } from "./native-texture-sprite-pixels.js";

// Sprite bounds434800/43a8f0, reached4358f5 and forwarding wrapper43a8d0.
// field148 holds {field84: sprite[], field88: DWORD count}; each sprite has
// field14 (first frame), field1c (frame count), field18 (24-byte descriptors).
// Native RTTI59430c and GetPaletteEntries remain synchronous world services:
// castNativeTextureSpriteSurface(surface,0,0x63e178,0x63e198,0),
// getNativeTextureSpritePaletteEntries(nativeTextureSpritePalette,0,256,out).
// The palette global6626a8 is read AFTER the cast; its 1024-byte output is
// intentionally unused. blitNativeBitmapSpriteFrame overrides native43a970.
const fail = name => { throw new Error(`Native texture sprite requires ${name}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const unsigned = value => {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail("unsigned DWORD");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const short = value => (signed(value) << 16) >> 16;
function entryOf(entries, index) {
  if (!Array.isArray(entries) || index < 0 || index >= entries.length || index >= 1048576) {
    fail("allocated bitmap sprite entry");
  }
  return record(entries[index]);
}
const entry = (shared, index) => entryOf(record(shared).field84, index);
// The entry array (+84) is read once per selection: nothing runs between the
// reads of the walk, so each reload would return the same array (rain pass).
function select(shared, frame, out = null) {
  const count = unsigned(record(shared).field88);
  let index = 1, entries;
  while (index < count) {
    if (entries === undefined) entries = shared.field84;
    if ((frame >>> 0) < unsigned(entryOf(entries, index).field14)) break;
    index++;
  }
  const sprite = entryOf(entries === undefined ? shared.field84 : entries, index - 1);
  if (index === count &&
      (frame >>> 0) >= ((unsigned(sprite.field14) + unsigned(sprite.field1c)) >>> 0)) return null;
  const relFrame = (frame - unsigned(sprite.field14)) | 0;
  if (out !== null) { out.index = index - 1; out.frame = relFrame; return out; }
  return { index: index - 1, frame: relFrame };
}

export function createNativeTextureSprite(world, views) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function frameRectangle(sprite, output, frame) {
    const bytes = record(sprite).field18, offset = Math.imul(signed(frame), 24) >>> 0;
    if (!(bytes instanceof Uint8Array) || offset + 12 > bytes.length) fail("in-bounds sprite frame descriptor");
    const table = fixedSpriteDataView(bytes);
    const view = table ?? new DataView(bytes.buffer, bytes.byteOffset + offset, bytes.length - offset);
    const at = table ? offset : 0;
    const x = view.getInt16(at, true), y = view.getInt16(at + 2, true);
    record(output).field0 = x; output.field4 = y;
    output.field8 = (x + view.getUint16(at + 10, true)) | 0;
    output.fieldc = (y + view.getUint16(at + 8, true)) | 0;
    return output;
  }
  // rectangle's body, returning its selection for draw (435540, below).
  function bounds(shared, output, frame, selectionOut = null) {
    const selected = select(shared, Math.max(short(frame), 0), selectionOut);
    if (selected) frameRectangle(entry(shared, selected.index), output, selected.frame);
    else { record(output).field0 = 0; output.field4 = 0; output.field8 = 0; output.fieldc = 0; }
    return selected;
  }
  function rectangle(shared, output, frame) { bounds(shared, output, frame); return output; }
  // The pixel views: a drawing's held() views for each blit, else views. With
  // no views one drawing serves every blit: building one reads nothing and its
  // services keep no state, so each new drawing would act the same.
  let drawing = null;
  function blit(sprite, frame, surface, area, sourcePoint, clipPixels=false) {
    // 43a8d0 forwards all four stack arguments without inspecting them.
    if (world?.blitNativeBitmapSpriteFrame !== undefined) {
      return call("blitNativeBitmapSpriteFrame", sprite, frame, surface, area, sourcePoint);
    }
    const source = views ?? (drawing ??= createNativeTextureDrawing(world));
    const handle = typeof source.held === "function" ? source.held() : source;
    try {
      return blitNativeTextureSpritePixels(handle,
        sprite, frame, surface, area, sourcePoint, world?.desktopSpriteCoverage,clipPixels,world?.nativePetPalettes?.spriteTable?world:null);
    } finally {
      if (handle !== source && typeof source.releaseHeld === "function") source.releaseHeld(handle);
    }
  }
  // chosen: the selection draw's bounds made for owner shared, passed only
  // when only reads ran since; for the same owner and a frame that is not
  // negative select reads the same values again and returns the same.
  let cachedClipSurface = null, cachedClipSpan = null;
  function drawClipped(bitmap, frame, surface, area, sourcePoint, shared, chosen, clipPixels=false) {
    const owner = record(bitmap).field148, at = short(frame);
    const selected = chosen !== undefined && owner === shared && at >= 0 ? chosen : select(owner, at);
    if (!selected) return;
    const selectedIndex = selected.index, selectedFrame = selected.frame;
    let span;
    if (surface === cachedClipSurface && cachedClipSpan !== null && !cachedClipSpan.life.freed && cachedClipSpan.direct() && (!cachedClipSpan.backed || surface.backing === cachedClipSpan.held)) {
      span = cachedClipSpan;
    } else {
      span = nativeRuntimeSpan(surface);
      if (span !== null && !span.life.freed && span.direct() && span.offset === 0 && span.length >= 4 && !(span.bytes.byteOffset & 3)) {
        cachedClipSurface = surface; cachedClipSpan = span;
      } else span = null;
    }
    let owned, table;
    if (span !== null) {
      owned = true;
      table = (span.resolveWord ?? span.resolvePointer)(span.data.getUint32(0, true));
    } else {
      const memory = nativeRuntimeMemoryFor(surface);
      owned = Boolean(memory);
      table = memory ? memory.readPointer(surface, 0) : surface?.field0;
    }
    const castSurface = world?.castNativeTextureSpriteSurface===undefined&&owned&&(table?.address===0x5aa34c||isNativeEditorDrawPortTable(table))
      ? surface : pointer(call("castNativeTextureSpriteSurface", surface, 0, 0x63e178, 0x63e198, 0));
    const alias=world.nativeTextureSpritePalette,palette=alias===undefined?world.global6626a8:alias;
    const paletteRead=world.getNativeTextureSpritePaletteEntries===undefined?"getPaletteEntries":"getNativeTextureSpritePaletteEntries";
    const handle=pointer(palette);
    if(typeof world[paletteRead]!=="function")fail(paletteRead);
    if(readDiscardedSpritePalette(world[paletteRead],world,handle)?.then)fail(`synchronous ${paletteRead}`);
    // The native tail reloads the owner and entry after BOTH reentrant calls,
    // but retains the previously selected index and relative frame.
    blit(entry(bitmap.field148, selectedIndex), selectedFrame, castSurface, area, sourcePoint, clipPixels);
  }
  return { rectangle, bounds, frameRectangle, drawClipped, blit };
}
