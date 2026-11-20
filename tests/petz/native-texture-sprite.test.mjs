import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureSprite } from "../../web/petz/native-texture-sprite.js";
import { createNativeTextureDrawing } from "../../web/petz/native-texture-drawing.js";
import {createBrowserPalettePlatform, installBrowserPalettePlatform, WINDOWS_SYSTEM_COLORS} from "../../web/shared/browser-palette-platform.js";

const rect = (field0, field4, field8, fieldc) => ({ field0, field4, field8, fieldc });
function sprite(start, frames) {
  const bytes = new Uint8Array(frames.length * 24), view = new DataView(bytes.buffer);
  frames.forEach(([x, y, width, height], index) => {
    const offset = index * 24;
    view.setInt16(offset, x, true); view.setInt16(offset + 2, y, true);
    view.setUint16(offset + 8, height, true); view.setUint16(offset + 10, width, true);
  });
  return { field14: start, field1c: frames.length, field18: bytes };
}
const shared = (...entries) => ({ field0: 7, field84: entries, field88: entries.length });
function fixture() {
  const events = [], surface = { field0: {} }, castSurface = {};
  const first = sprite(0, [[-7, 12, 4, 3], [10, -20, 2, 1]]);
  const bitmap = { fieldc: 1, field148: shared(first) };
  const world = {
    nativeTextureSpritePalette: { handle: 1 },
    getNativeTextureOrigin(value, out) {
      assert.equal(value, surface); events.push("origin");
      return Object.assign(out, { field0: 0, field4: 0 });
    },
    getNativeTextureRectangle(value, out) {
      assert.equal(value, surface); events.push("rectangle");
      return Object.assign(out, rect(0, 0, 8, 6));
    },
    castNativeTextureSpriteSurface(...args) {
      assert.equal(this, world);
      assert.deepEqual(args, [surface, 0, 0x63e178, 0x63e198, 0]);
      events.push("cast"); return castSurface;
    },
    getNativeTextureSpritePaletteEntries(handle, start, count, output) {
      assert.equal(this, world); assert.equal(handle, world.nativeTextureSpritePalette);
      assert.equal(start, 0); assert.equal(count, 256);
      assert.ok(output instanceof Uint8Array); assert.equal(output.length, 1024);
      events.push("palette"); return 0;
    },
    blitNativeBitmapSpriteFrame(...args) {
      assert.equal(this, world); events.push(["blit", ...args]); return 93;
    },
  };
  return { world, events, surface, castSurface, first, bitmap,
    api: createNativeTextureDrawing(world), sprites: createNativeTextureSprite(world) };
}

test("43a8f0 reads signed origins, unsigned dimensions and packed 24-byte frame stride", () => {
  const api = createNativeTextureSprite({});
  const source = sprite(0, [[3,4,5,6], [-32768,32767,65535,65535]]);
  const out = {};
  assert.equal(api.frameRectangle(source, out, 1), out);
  assert.deepEqual(out, rect(-32768,32767,32767,98302));
});

test("sprite bounds retain delegated descriptor offsets and live RECT setter effects", () => {
  const api=createNativeTextureSprite({}),source=sprite(0,[[1,2,3,4],[10,20,30,40]]);
  const bytes=source.field18,data=new DataView(bytes.buffer);
  let offset=0,reads=0;
  Object.defineProperty(bytes,'byteOffset',{get(){reads++;return offset;}});
  Object.defineProperty(bytes,'length',{value:24});
  const output={set field0(value){this.x=value;data.setUint16(offset+10,12,true);}};
  for(offset of [0,24]){
    api.frameRectangle(source,output,0);
    assert.deepEqual([output.x,output.field4,output.field8,output.fieldc],offset===0?[1,2,13,6]:[10,20,22,60]);
  }
  assert.equal(reads,2);
});

test("434800 clamps signed-short frame to zero and selects the preceding sprite", () => {
  const api = createNativeTextureSprite({});
  const a = sprite(0, [[1,2,3,4], [5,6,7,8]]), b = sprite(2, [[-1,-2,9,10]]);
  const group = shared(a, b);
  for (const frame of [-1, -32768, 65535, 65536]) {
    assert.deepEqual(api.rectangle(group, {}, frame), rect(1,2,4,6));
  }
  assert.deepEqual(api.rectangle(group, {}, 1), rect(5,6,12,14));
  assert.deepEqual(api.rectangle(group, {}, 2), rect(-1,-2,8,8));
  assert.deepEqual(api.rectangle(group, {}, 3), rect(0,0,0,0));
});

test("434800 preserves unsigned wrapping of the final frame endpoint", () => {
  const api = createNativeTextureSprite({});
  const item = sprite(0xffffffff, [[0,0,3,4]]);
  assert.deepEqual(api.rectangle(shared(item), {}, 0), rect(0,0,0,0));
});

test("frame bounds are not silently repaired for empty arrays or truncated descriptors", () => {
  const api = createNativeTextureSprite({});
  assert.throws(() => api.rectangle(shared(), {}, 0), /allocated bitmap sprite entry/);
  const item = sprite(0, [[0,0,3,4]]);
  item.field18 = item.field18.subarray(0, 11);
  assert.throws(() => api.rectangle(shared(item), {}, 0), /in-bounds sprite frame descriptor/);
  assert.throws(() => api.frameRectangle(item, {}, -1), /in-bounds sprite frame descriptor/);
});

test("initial435540 sprite path clips dimensions, not descriptor origins, then invokes native tail", () => {
  const f = fixture(), requested = rect(-1,-1,9,9), clip = rect(0,0,2,1);
  assert.equal(f.api.draw(f.bitmap, 0, f.surface, requested, clip, 123), undefined);
  assert.deepEqual(f.events.slice(-3), ["cast", "palette",
    ["blit", f.first, 0, f.castSurface, rect(0,0,2,1), { field0: 1, field4: 1 }]]);
  assert.deepEqual(requested, rect(-1,-1,9,9));
  assert.equal(f.bitmap.field148.field0, 7);
});

test("435540 draws browser filmstrip sprites without copying discarded logical palette entries", () => {
  const f=fixture(),lastError={value:87};
  const palette=createBrowserPalettePlatform({surface:{hostServices:{getDeviceCaps:()=>32}},systemColors:WINDOWS_SYSTEM_COLORS,lastError});
  delete f.world.getNativeTextureSpritePaletteEntries;
  installBrowserPalettePlatform(f.world,palette);
  const log=new Uint8Array(4+1024);
  log.set([0,3,0,1]);log.fill(77,4);
  const handle=f.world.nativeTextureSpritePalette=palette.createPalette(log);
  const draw=()=>f.api.draw(f.bitmap,0,f.surface,rect(-1,-1,9,9),rect(0,0,2,1),123);
  const original=Uint8Array.prototype.set;
  let copied=0;
  try {
    Uint8Array.prototype.set=function(src,...rest){if(this.length===1024&&src.length===1024)copied+=src.length;return original.call(this,src,...rest);};
    draw();draw();
    assert.equal(lastError.value,87);
    palette.deletePalette(handle);draw();
    assert.equal(lastError.value,6);
  } finally { Uint8Array.prototype.set=original; }
  assert.deepEqual(f.events.filter(Array.isArray),Array(3).fill(["blit",f.first,0,f.castSurface,rect(0,0,2,1),{field0:1,field4:1}]));
  assert.equal(copied,0);
  const retained=[];
  f.world.getPaletteEntries=(...args)=>{retained.push(args[3]);return 0;};
  draw();draw();
  assert.equal(retained.length,2);assert.notEqual(retained[0],retained[1]);
  assert.ok(retained.every(out=>out.length===1024));
});

test("sprite frame outside the final range or disjoint clip never calls destination services", () => {
  const f = fixture();
  f.api.draw(f.bitmap, 2, null, rect(0,0,8,6), null, -1);
  f.api.draw(f.bitmap, 0, null, rect(0,0,4,3), rect(6,5,8,6), -1);
  assert.deepEqual(f.events, []);
});

test("negative frame has clamped initial dimensions but an unsigned out-of-range tail", () => {
  const f = fixture();
  f.api.draw(f.bitmap, -1, f.surface, rect(0,0,4,3), null, -1);
  assert.ok(f.events.includes("origin"));
  assert.ok(!f.events.includes("cast"));
});

test("reentrant surface virtual changes the sprite owner after dimensions were captured", () => {
  const f = fixture(), next = sprite(0, [[0,0,1,1]]);
  f.world.getNativeTextureOrigin = (_surface, out) => {
    f.bitmap.field148 = shared(next);
    return Object.assign(out, { field0: 0, field4: 0 });
  };
  f.api.draw(f.bitmap, 0, f.surface, rect(0,0,8,6), null, -1);
  assert.deepEqual(f.events.at(-1), ["blit", next, 0, f.castSurface, rect(0,0,4,3), { field0: 0, field4: 0 }]);
});

test("reentrant initial type2 dispatch reaches sprite tail with captured DIB dimensions", () => {
  const f = fixture();
  f.bitmap.fieldc = 2; f.bitmap.field11c = { field4: 3, field0: 2 };
  f.world.getNativeTextureOrigin = (_surface, out) => {
    f.bitmap.fieldc = 1;
    return Object.assign(out, { field0: 0, field4: 0 });
  };
  f.api.draw(f.bitmap, 0, f.surface, rect(0,0,8,6), null, -1);
  assert.deepEqual(f.events.at(-1), ["blit", f.first, 0, f.castSurface, rect(0,0,3,2), { field0: 0, field4: 0 }]);
});

test("initial sprite can switch to type2 at a surface virtual without invoking RTTI or palette", () => {
  const f = fixture(), dib = { field8: 24 };
  f.world.getNativeTextureOrigin = (_surface, out) => {
    f.bitmap.fieldc = 2; f.bitmap.field11c = dib;
    return Object.assign(out, { field0: 0, field4: 0 });
  };
  f.world.blitNativeBitmapDib = (...args) => f.events.push(["dib", ...args]);
  f.api.draw(f.bitmap, 0, f.surface, rect(0,0,8,6), null, -1);
  assert.deepEqual(f.events.at(-1), ["dib", dib, f.surface, rect(0,0,4,3), { field0: 0, field4: 0 }]);
  assert.ok(!f.events.includes("cast"));
});

test("4358f5 retains selection but reloads owner/entry after RTTI and palette reentrancy", () => {
  const f = fixture(), second = sprite(2, [[0,0,2,1], [0,0,2,1]]);
  f.bitmap.field148 = shared(f.first, second);
  const castOwner = shared(f.first, sprite(100, [[0,0,1,1]]));
  const paletteOwner = shared(f.first, sprite(200, [[0,0,1,1]]));
  const handle = {};
  f.world.castNativeTextureSpriteSurface = () => {
    f.bitmap.field148 = castOwner; f.world.nativeTextureSpritePalette = handle; return null;
  };
  f.world.getNativeTextureSpritePaletteEntries = palette => {
    assert.equal(palette, handle); f.bitmap.field148 = paletteOwner; return 0;
  };
  const area = rect(0,0,2,1), point = { field0: 0, field4: 0 };
  f.sprites.drawClipped(f.bitmap, 3, f.surface, area, point);
  assert.deepEqual(f.events, [["blit", paletteOwner.field84[1], 1, null, area, point]]);
  assert.equal(castOwner.field0, 7); assert.equal(paletteOwner.field0, 7);
});

test("tail frame selection uses signed short and unsigned starts", () => {
  const f = fixture(), area = rect(0,0,2,1), point = { field0: 0, field4: 0 };
  f.sprites.drawClipped(f.bitmap, 65537, f.surface, area, point);
  assert.equal(f.events.at(-1)[2], 1);
  f.events.length = 0;
  f.sprites.drawClipped(f.bitmap, 32768, f.surface, area, point);
  assert.deepEqual(f.events, []);
});

test("43a8d0 forwards arguments and returns the lower decoder result without pixel ownership work", () => {
  const f = fixture(), area = {}, point = {};
  assert.equal(f.sprites.blit(f.first, -99, null, area, point), 93);
  assert.deepEqual(f.events, [["blit", f.first, -99, null, area, point]]);
});

test("initial and reached sprite override hooks remain available", () => {
  const f = fixture();
  f.world.drawNativeBitmap = (...args) => { f.events.push(args); return 42; };
  assert.equal(f.api.draw({ fieldc: 1 }, 0, null, null, null, -1), 42);
  delete f.world.drawNativeBitmap; f.events.length = 0;
  f.world.drawNativeBitmapSpriteClipped = (...args) => f.events.push(["override", ...args]);
  const area = rect(0,0,4,3);
  f.api.draw(f.bitmap, 0, f.surface, area, null, -1);
  assert.deepEqual(f.events.at(-1), ["override", f.bitmap, 0, f.surface, area, { field0: 0, field4: 0 }]);
  assert.ok(!f.events.includes("cast"));
});

for (const name of ["castNativeTextureSpriteSurface", "getNativeTextureSpritePaletteEntries"]) {
  test(`${name} is an explicit synchronous boundary, never a successful no-op`, () => {
    const f = fixture();
    delete f.world[name];
    const invoke = () => f.sprites.drawClipped(f.bitmap, 0, f.surface, rect(0,0,4,3), { field0: 0, field4: 0 });
    assert.throws(invoke, new RegExp(name==="getNativeTextureSpritePaletteEntries"?"getPaletteEntries":name));
    f.world[name] = () => Promise.resolve(null);
    assert.throws(invoke, new RegExp(`synchronous ${name}`));
  });
}
test("asynchronous sprite pixel override is rejected instead of bypassing its side effects", () => {
  const f = fixture();
  f.world.blitNativeBitmapSpriteFrame = () => Promise.resolve(null);
  assert.throws(() => f.sprites.drawClipped(f.bitmap, 0, f.surface, rect(0,0,4,3), { field0: 0, field4: 0 }),
    /synchronous blitNativeBitmapSpriteFrame/);
});

test("explicit palette handle is required, while a null native handle is forwarded", () => {
  const f = fixture(), invoke = () => f.sprites.drawClipped(f.bitmap, 0, f.surface, {}, {});
  delete f.world.nativeTextureSpritePalette;
  assert.throws(invoke, /explicit pointer or null/);
  f.world.nativeTextureSpritePalette = null;
  invoke();
  assert.equal(f.events.at(-1)[0], "blit");
});

test('sprite drawing defaults to original live palette global and GDI backend after RTTI',()=>{const f=fixture(),before={},after={};delete f.world.nativeTextureSpritePalette;delete f.world.getNativeTextureSpritePaletteEntries;f.world.global6626a8=before;f.world.castNativeTextureSpriteSurface=()=>{f.world.global6626a8=after;return f.castSurface;};f.world.getPaletteEntries=(handle,first,count,output)=>{assert.equal(handle,after);assert.equal(first,0);assert.equal(count,256);assert.equal(output.length,1024);f.events.push('original palette');return 256;};f.sprites.drawClipped(f.bitmap,0,f.surface,rect(0,0,1,1),{field0:0,field4:0});assert.equal(f.events[0],'original palette');assert.equal(f.events[1][0],'blit');delete f.world.global6626a8;f.world.castNativeTextureSpriteSurface=()=>f.castSurface;assert.throws(()=>f.sprites.drawClipped(f.bitmap,0,f.surface,rect(0,0,1,1),{field0:0,field4:0}),/explicit pointer or null/);});
