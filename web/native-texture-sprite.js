import {isNativeEditorDrawPortTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import { createNativeTextureDrawing } from "./native-texture-drawing.js";
import { createNativeTextureSpritePixels } from "./native-texture-sprite-pixels.js";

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
function select(shared, frame) {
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
  return { index: index - 1, frame: (frame - unsigned(sprite.field14)) | 0 };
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
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, bytes.length - offset);
    const x = view.getInt16(0, true), y = view.getInt16(2, true);
    record(output).field0 = x; output.field4 = y;
    output.field8 = (x + view.getUint16(10, true)) | 0;
    output.fieldc = (y + view.getUint16(8, true)) | 0;
    return output;
  }
  function rectangle(shared, output, frame) {
    const selected = select(shared, Math.max(short(frame), 0));
    if (selected) return frameRectangle(entry(shared, selected.index), output, selected.frame);
    record(output).field0 = 0; output.field4 = 0; output.field8 = 0; output.fieldc = 0;
    return output;
  }
  function blit(sprite, frame, surface, area, sourcePoint) {
    // 43a8d0 forwards all four stack arguments without inspecting them.
    if (world?.blitNativeBitmapSpriteFrame !== undefined) {
      return call("blitNativeBitmapSpriteFrame", sprite, frame, surface, area, sourcePoint);
    }
    return createNativeTextureSpritePixels(world, views ?? createNativeTextureDrawing(world))
      .blit(sprite, frame, surface, area, sourcePoint);
  }
  function drawClipped(bitmap, frame, surface, area, sourcePoint) {
    const selected = select(record(bitmap).field148, short(frame));
    if (!selected) return;
    const memory=nativeRuntimeMemoryFor(surface),table=memory?memory.readPointer(surface,0):surface?.field0;
    const castSurface = world?.castNativeTextureSpriteSurface===undefined&&memory&&(table?.address===0x5aa34c||isNativeEditorDrawPortTable(table))
      ? surface : pointer(call("castNativeTextureSpriteSurface", surface, 0, 0x63e178, 0x63e198, 0));
    const alias=world.nativeTextureSpritePalette,palette=alias===undefined?world.global6626a8:alias;
    call(world.getNativeTextureSpritePaletteEntries===undefined?"getPaletteEntries":"getNativeTextureSpritePaletteEntries", pointer(palette), 0, 256, new Uint8Array(1024));
    // The native tail reloads the owner and entry after BOTH reentrant calls,
    // but retains the previously selected index and relative frame.
    blit(entry(bitmap.field148, selected.index), selected.frame, castSurface, area, sourcePoint);
  }
  return { rectangle, frameRectangle, drawClipped, blit };
}
