import { createNativeTextureBitmap, createNativeTextureBitmapStorage, NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE } from "/petz/native-texture-bitmap.js";
import { createNativeTextureDataStorage } from "/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "/petz/native-texture-sources.js";
import { createNativeTextureOwnership, createNativeTextureStorage } from "/petz/native-texture-ownership.js";
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "/petz/native-raw-memory.js";
import { createNativeMemoryLoading } from "/petz/native-memory-loading.js";
import { createNativeTextureCodec, createNativeBitmapPaletteTables } from "/petz/native-texture-codec.js";
import { createNativeTextureDrawing } from "/petz/native-texture-drawing.js";
import { createNativeLnzTextures } from "/petz/native-lnz-textures.js";
import { createNativeLnzSections } from "/petz/native-lnz-sections.js";
import { createNativeLnzResource, createNativeLnzResourceStorage } from "/petz/native-lnz-resource.js";
import { loadNativeTextureResources } from "/petz/native-texture-resources.js";
import { createNativeResourceLibraryStorage, createNativeResourceLibraryPointerStorage } from "/petz/native-resource-library.js";

function indexedBitmap(indices) {
  const input = new Uint8Array(1086), header = new DataView(input.buffer);
  header.setUint16(0, 0x4d42, true); header.setUint32(2, input.length, true);
  header.setUint32(10, 1078, true); header.setUint32(14, 40, true);
  header.setInt32(18, 4, true); header.setInt32(22, 2, true);
  header.setUint16(26, 1, true); header.setUint16(28, 8, true);
  header.setUint32(34, 8, true);
  for (let i = 0; i < 256; i++) input.set([i, i ^ 0x55, i ^ 0xaa, 0], 54 + i * 4);
  input.set(indices, 1078);
  return input;
}

export default async function runNativeTextureLoadingTests(test, equal, assert) {
  for (const mode of ["probe", "indexed", "decoded", "lnz", "parsed", "selected", "loaded", "loose", "loose24"]) await test(mode === "loose24"
    ? "a missing LnZ texture draws a 24-bit bitmap using the game palette"
    : mode === "loose"
    ? "a missing LnZ texture draws the indexed pixels of a File Manager bitmap"
    : mode === "loaded"
    ? "native supplied LnZ text acquires parses sorts and draws source textures without loader overrides under CSP"
    : mode === "selected"
    ? "native section selection reaches literal texture rows and real source pixels under CSP"
    : mode === "parsed"
    ? "native CRT texture rows reach decoded source pixels without parser codec or draw overrides under CSP"
    : mode === "lnz"
    ? "native LnZ texture rows populate real decoded source images and release owned copies under CSP"
    : mode === "decoded"
    ? "native source textures decode BMP pixels and draw tiles without codec or draw overrides under CSP"
    : mode === "indexed"
    ? "native indexed bitmap drawing writes source pixels and releases retained locks under CSP"
    : "native source loader composes bitmap IO, inclusive draw calls, offsets and final release under CSP", async () => {
    const loose = mode.startsWith("loose");
    const parsedMode = mode === "parsed" || mode === "selected" || mode === "loaded" || loose, lnzMode = mode === "lnz" || parsedMode;
    const nativeDrawing = mode !== "probe", nativeCodec = mode === "decoded" || lnzMode;
    const input = nativeCodec ? indexedBitmap([1, 2, 3, 4, 5, 6, 7, 10]) : Uint8Array.of(0x42, 0x4d, 3, 7);
    const module = {};
    const globals = { flag18: 0, field518: module, field52c: 0, field520: 0 };
    const cache = { field0: null, field4: 0, field8: 0 }, handles = new Set(), draws = [], allocations = new Set();
    let decoded = 0;
    const world = {
      getNativeTextureCache: () => cache,
      getShlGlobals: () => globals,
      updateInitGasGuage() {},
      getLastError: () => 0,
      reportRawMemoryDiagnostic() {},
      allocateNativeTextureCache: size => createNativeTextureCacheStorage(new Uint8Array(size)),
      allocateNativePetConstruction(size) {
        const bytes = new Uint8Array(size), value = mode === "loaded" && size === 32
          ? createNativeLnzResourceStorage(bytes) : mode === "loaded" && size === 16
          ? Array(4) : size === 4 ? Array(1) : size === 0x144
          ? createNativeTextureStorage(bytes) : size === 0x150
          ? createNativeTextureBitmapStorage(bytes) : size === 0x184 ? createNativeTextureDataStorage(bytes) : bytes;
        allocations.add(value); return value;
      },
      freeNativePetConstruction(value) { assert(allocations.delete(value), "freeing a live native allocation"); },
      findResource(_module, name, type) {
        equal([name, type], ["Coat", "bmp"]); return input;
      },
      sizeofResource: () => input.length,
      loadResource: () => input,
      lockResource: () => input,
      freeResource() {},
      globalAlloc(_flags, size) {
        const handle = { bytes: new Uint8Array(size), locks: 0 };
        handles.add(handle); return handle;
      },
      globalLock(handle) { handle.locks++; return handle.bytes; },
      globalUnlock(handle) { handle.locks--; },
      globalFree(handle) {
        equal(handle.locks, 0); assert(handles.delete(handle), "freeing a live handle");
      },
      // Codec/draw probes validate orchestration, not unfinished pixel decoding.
      decodeNativeBitmapMemory(bitmap, file, transparent, palette) {
        equal([...memory.lock(file, 0, 0)], [...input]);
        equal([transparent, palette], [250, 1]);
        bitmap.field11c.field0 = 2; bitmap.field11c.field4 = 2;
        bitmap.field11c.field8 = 8; bitmap.field11c.field20 = 1;
        bitmap.field11c.fieldc = Uint8Array.of(1, 2, 3, 4);
        allocations.add(bitmap.field11c.fieldc);
        memory.unlock(file); decoded++;
      },
      drawNativeBitmap(bitmap, frame, texture, area, clip, color) {
        equal([frame, clip, color], [0, null, -1]);
        draws.push([area.field0, area.field4]);
        equal(owners.lockPixels(texture).length, 16);
        owners.unlockPixels(texture);
      },
    };
    if (loose || mode === "parsed") {
      const {createBrowserLocalFilesRuntime} = await import("/petz/browser-local-files-runtime.js");
      const {createBrowserRuntimeFilesystem} = await import("/petz/browser-runtime-filesystem.js");
      const filesystem = createBrowserRuntimeFilesystem({files:[], directories:["C:\\Petz\\Resource"], currentDirectory:"C:\\Petz"});
      const state = {code:0}, file = {folder:"textures", name:"coat.bmp", key:"textures\\coat.bmp", size:input.length};
      let bytes = input.slice();
      if (mode === "loose24") {
        bytes = bytes.slice(0,78);
        const header = new DataView(bytes.buffer);
        header.setUint32(2,78,true); header.setUint32(10,54,true);
        header.setUint16(28,24,true); header.setUint32(34,24,true);
        bytes.fill(0,54,66); bytes.fill(255,66);
        file.size = bytes.length;
        globals.field298 = 24;
      }
      if (mode === "parsed") bytes.fill(12,1078); // The embedded coat takes precedence.
      const open = async () => ({records:async()=>({rows:[file],damaged:[]}),read:async()=>({...file,bytes}),close(){}});
      Object.assign(world,filesystem.hostServices,{getRawMemoryErrorState:()=>state});
      globals.field38 = "C:\\Petz\\";
      if (loose) world.findResource = () => null;
      const report = await createBrowserLocalFilesRuntime({filesystem,world,open,keeper:{later(){}}}).start();
      equal(report.failed,[]);
    }
    if (nativeDrawing) delete world.drawNativeBitmap;
    if (nativeCodec) {
      delete world.decodeNativeBitmapMemory;
      const palette = input.slice(54, 1078), tables = createNativeBitmapPaletteTables(palette);
      world.getNativeBitmapDibPalette = () => palette;
      world.getNativeBitmapPaletteLookup = () => tables.lookup;
      world.getNativeBitmapColorMap = () => tables.colorMap;
    }
    const memory = createNativeRawMemory(world), owners = createNativeTextureOwnership(world);
    const path = new TextEncoder().encode("Coat.bmp\0"), rows = new Set();
    let texture, lnz, textures, loadedSection, sections;
    if (lnzMode) {
      const line = parsedMode ? new TextEncoder().encode(loose ? "\\art\\textures\\Coat.bmp 0 4,4\0" : "Coat.bmp 0 4,4\0") : Uint8Array.of(120, 0);
      if (parsedMode) world.getNativeLnzTextureLocale = () => "C";
      else {
        world.readNativeLnzTextureRow = (input, row) => {
          assert(input === line, "selected fixture row");
          rows.add(row); Object.assign(row, { path, mode: 0, width: 4, height: 4, end: false });
        };
        world.destroyNativeLnzTextureRow = row => assert(rows.delete(row), "owned CRT stream fixture");
      }
      lnz = { field8b8: null, field8cc: { field0: null, field4: 0, field8: 0 }, field8d8: 0 };
      textures = createNativeLnzTextures(world);
      if (mode === "loaded") {
        const seeds = []; let randomIndex = 0;
        world.getNativeLnzParserLocale = () => "C";
        world.seedNativeLnzSectionRandom = seed => { seeds.push(seed); randomIndex = 0; };
        world.nextNativeLnzSectionRandom = () => randomIndex++;
        world.getNativeLnzSectionTickCount = () => 1700;
        loadedSection = {
          field0: new Uint8Array(260), field104: 0, field108: new Int32Array(26),
          field170: { field0: null, field4: 0, field8: 0 },
          field17c: { field0: Array(8), field4: 0, field8: 8, fieldc: 0, field10: null, field14: -1 },
          field18c: null, field194: 0, field198: { field0: null, field4: 0, field8: 0 },
        };
        allocations.add(loadedSection.field17c.field0);
        sections = createNativeLnzSections(world);
        equal(sections.load(lnz, loadedSection, new TextEncoder().encode("fixture.lnz\0"), 7,
          new TextEncoder().encode("[Other]\nignored\n[Texture List]\nCoat.bmp 0 4,4\nend\n\0")), true);
        equal(seeds, [8, 7, 100]);
        equal(loadedSection.field17c.fieldc, 1);
        equal(loadedSection.field17c.field4, 2);
      } else if (mode === "selected") {
        const entry = { field0: new TextEncoder().encode("[Texture List]\0"),
          field4: [line], field8: 1, fieldc: 4, field10: 0 };
        const section = { field17c: { field0: [entry], field4: 1, field8: 1,
          fieldc: 0, field10: null, field14: -1 } };
        const sections = createNativeLnzSections(world);
        equal(sections.populate(lnz, section), true);
        assert(section.field17c.field10 === entry, "selected exact native section");
        equal(entry.field10, 1);
        entry.field0 = new TextEncoder().encode("[texture list]\0");
        const previous = lnz.field8cc.field0[0], cursor = section.field17c.field14;
        equal(sections.populate(lnz, section), false);
        assert(lnz.field8cc.field0[0] === previous, "missing exact-case section preserves ownership");
        equal(section.field17c.field14, cursor);
      } else textures.populate(lnz, { field17c: { field10: { field4: [line], field8: 1 }, field14: 0 } });
      equal([lnz.field8cc.field4, lnz.field8cc.field8, lnz.field8d8, rows.size], [1, 1, 1, 0]);
      texture = lnz.field8cc.field0[0];
    } else {
      texture = owners.constructSource(createNativeTextureStorage(new Uint8Array(0x144)), null, path, 4, 4, 1, -1);
      allocations.add(texture);
    }
    const pixels = owners.lockPixels(texture);
    equal(pixels.length, 16);
    equal(decoded, nativeCodec ? 0 : 1);
    if (mode === "loose24") {
      const lookup = world.getNativeBitmapPaletteLookup();
      equal([...pixels], Array.from({length:16}, (_,i)=>lookup[i%8<4 ? 4095 : 0]));
    } else if (nativeCodec) equal([...pixels], [5,6,7,10,1,2,3,4,5,6,7,10,1,2,3,4]);
    else if (nativeDrawing) equal([...pixels], [3,4,3,4,1,2,1,2,3,4,3,4,1,2,1,2]);
    else equal(draws, [[0,0],[2,0],[4,0],[0,2],[2,2],[4,2],[0,4],[2,4],[4,4]]);
    equal([texture.field134.field17c, texture.field134.field180], [2, 2]);
    equal([handles.size, texture.field134.field134.fieldc], [mode === "loaded" ? 2 : 1, nativeCodec ? 3 : nativeDrawing ? 5 : 1]);
    owners.unlockPixels(texture);
    if (lnzMode) {
      textures.populate(lnz, { field17c: { field10: null, field14: 0 } });
      equal([lnz.field8cc.field4, lnz.field8d8, rows.size], [0, 0, 0]);
      if (mode !== "loaded") equal([...allocations], [lnz.field8cc.field0]);
      world.freeNativePetConstruction(lnz.field8cc.field0);
    } else owners.destroy(texture);
    if (mode === "loaded") {
      sections.reload(loadedSection, new TextEncoder().encode("fixture.lnz\0"), 7, null, Uint8Array.of(0));
      const resources = createNativeLnzResource(world), vector = loadedSection.field170;
      for (let i = 0; i < vector.field4; i++) resources.reset(vector.field0[i]);
      for (let i = 0; i < vector.field4; i++) resources.destroy(vector.field0[i], 0);
      vector.field4 = 0;
      for (const retained of [vector.field0, loadedSection.field17c.field0, loadedSection.field198.field0]) {
        if (retained !== null) world.freeNativePetConstruction(retained);
      }
    }
    equal(handles.size, 0);
    equal(allocations.size, 0);
    equal(cache.field0[0].fieldc, null);
  });
  await test("native direct BMP loading and BGR drawing compose without codec or blitter overrides under CSP", () => {
    const input = indexedBitmap([1, 2, 253, 4, 5, 6, 7, 8]);
    const handles = new Set(), allocations = new Set(), destination = new Uint8Array(32).fill(0x77);
    let locks = 0;
    const world = {
      getShlGlobals: () => ({ flag18: 0, field518: {}, field52c: 0, field520: 0 }),
      updateInitGasGuage() {},
      getLastError: () => 0,
      reportRawMemoryDiagnostic() {},
      findResource: () => input,
      sizeofResource: () => input.length,
      loadResource: () => input,
      lockResource: () => input,
      freeResource() {},
      allocateNativePetConstruction(size) {
        const bytes = new Uint8Array(size); allocations.add(bytes); return bytes;
      },
      freeNativePetConstruction(bytes) { assert(allocations.delete(bytes), "owned DIB allocation"); },
      globalAlloc(_flags, size) {
        const handle = { bytes: new Uint8Array(size), locks: 0 };
        handles.add(handle); return handle;
      },
      globalLock(handle) { handle.locks++; return handle.bytes; },
      globalUnlock(handle) { handle.locks--; },
      globalFree(handle) { equal(handle.locks, 0); assert(handles.delete(handle), "owned input handle"); },
      getNativeTextureRectangle: (_surface, output) =>
        Object.assign(output, { field0: 0, field4: 0, field8: 16, fieldc: 2 }),
      getNativeTextureOrigin: (_surface, output) => Object.assign(output, { field0: 0, field4: 0 }),
      getNativeTextureStride: () => 16,
      getNativeTextureBitDepth: () => 8,
      lockNativeTexturePixels() { locks++; return destination; },
    };
    const api = createNativeTextureBitmap(world);
    const bitmap = api.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
    equal(api.load(bitmap, new TextEncoder().encode("Coat.bmp\0"), 0, 1, 0), true);
    equal([bitmap.field110, bitmap.field11c.field8, handles.size, allocations.size], [1, 24, 0, 1]);
    const colors = indices => indices.flatMap(i => [i, i ^ 0x55, i ^ 0xaa]);
    equal([...bitmap.field11c.fieldc], colors([5, 6, 7, 8, 1, 2, 253, 4]));
    api.draw(bitmap, 0, {}, { field0: 0, field4: 0, field8: 4, fieldc: 2 }, null, -1);
    equal([...destination], [
      ...colors([1, 2, 253, 4]), 0x77, 0x77, 0x77, 0x77,
      ...colors([5, 6, 7, 8]), 0x77, 0x77, 0x77, 0x77,
    ]);
    equal(locks, 1);
    api.destroy(bitmap, 0);
    equal([handles.size, allocations.size], [0, 0]);
  });
  await test("native sprite dispatch selects frames and clips before the explicit pixel decoder under CSP", () => {
    const bytes = new Uint8Array(24);
    bytes[8] = 2; bytes[10] = 2;
    const sprite = { field14: 0, field1c: 1, field18: bytes };
    const bitmap = { fieldc: 1, field148: { field88: 1, field84: [sprite] } };
    const surface = {}, events = [];
    const world = {
      nativeTextureSpritePalette: null,
      getNativeTextureRectangle: (_surface, output) =>
        Object.assign(output, { field0: 0, field4: 0, field8: 2, fieldc: 2 }),
      getNativeTextureOrigin: (_surface, output) => Object.assign(output, { field0: 0, field4: 0 }),
      castNativeTextureSpriteSurface(value, zero, from, to, final) {
        equal([value === surface, zero, from, to, final], [true, 0, 0x63e178, 0x63e198, 0]);
        events.push("cast"); return surface;
      },
      getNativeTextureSpritePaletteEntries(palette, start, count) {
        equal([palette, start, count], [null, 0, 256]); events.push("palette"); return 0;
      },
      blitNativeBitmapSpriteFrame(selected, frame, destination, area, point) {
        assert(selected === sprite && destination === surface, "selected live sprite and surface");
        equal(frame, 0); equal(area, { field0: 0, field4: 0, field8: 1, fieldc: 1 });
        equal(point, { field0: 1, field4: 1 }); events.push("decode");
      },
    };
    const drawing = createNativeTextureDrawing(world);
    const area = { field0: -1, field4: -1, field8: 1, fieldc: 1 };
    drawing.draw(bitmap, 0, surface, area, null, -1);
    equal(events, ["cast", "palette", "decode"]);
    drawing.draw(bitmap, 1, surface, area, null, -1);
    equal(events, ["cast", "palette", "decode"]);
  });
  await test("native encoded sprite pixels draw exact BGR rows and balance locks without a pixel override under CSP", () => {
    const descriptor = new Uint8Array(24);
    descriptor[8] = 2; descriptor[10] = 2; descriptor[20] = 2;
    const sprite = { field14: 0, field1c: 1, field18: descriptor,
      field8: Uint8Array.of(18,0,0,0,2,10,20,30,40,50,60,2,70,80,90,100,110,120) };
    const bitmap = { fieldc: 1, field148: { field88: 1, field84: [sprite] } };
    const destination = new Uint8Array(48).fill(9), expected = destination.slice(), surface = {};
    const events = [];
    const world = {
      nativeTextureSpritePalette: null,
      getNativeTextureRectangle: (_surface, output) =>
        Object.assign(output, { field0: 0, field4: 0, field8: 4, fieldc: 4 }),
      getNativeTextureOrigin: (_surface, output) => Object.assign(output, { field0: 0, field4: 0 }),
      getNativeTextureStride: () => 12,
      getNativeTextureBitDepth: () => 24,
      castNativeTextureSpriteSurface(value) { assert(value === surface, "sprite destination"); return value; },
      getNativeTextureSpritePaletteEntries() { events.push("palette-query"); return 0; },
      lockNativeTexturePixels() { events.push("lock"); return destination; },
      unlockNativeTexturePixels() { events.push("unlock"); },
    };
    equal(createNativeTextureDrawing(world).draw(bitmap, 0, surface,
      { field0: 0, field4: 0, field8: 2, fieldc: 2 }, null, -1), undefined);
    expected.set([10,20,30,40,50,60], 36); expected.set([70,80,90,100,110,120], 24);
    equal([...destination], [...expected]); equal(events, ["palette-query", "lock", "unlock"]);
  });
  await test("native display-depth conversion preserves source allocation stride and scratch padding under CSP", () => {
    const file = new Uint8Array(62), header = new DataView(file.buffer);
    header.setUint32(14, 40, true); header.setInt32(18, 2, true); header.setInt32(22, 1, true);
    header.setUint16(26, 1, true); header.setUint16(28, 32, true);
    file.set([10,20,30,255,40,50,60,254], 54);
    const handles = new Set(), allocations = new Set(), locks = new Map();
    const world = {
      getShlGlobals: () => ({ field298: 24 }),
      updateInitGasGuage() {},
      globalAlloc(_flags, size) {
        const bytes = new Uint8Array(size).fill(0xcc); handles.add(bytes); return bytes;
      },
      globalLock(bytes) { locks.set(bytes, (locks.get(bytes) ?? 0) + 1); return bytes; },
      globalUnlock(bytes) { locks.set(bytes, locks.get(bytes) - 1); },
      globalFree(bytes) { equal(locks.get(bytes), 0); assert(handles.delete(bytes), "owned scratch"); },
      allocateNativePetConstruction(size) {
        const bytes = new Uint8Array(size); allocations.add(bytes); return bytes;
      },
      freeNativePetConstruction(bytes) { assert(allocations.delete(bytes), "owned converted pixels"); },
    };
    const bitmaps = createNativeTextureBitmap(world);
    const bitmap = bitmaps.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
    bitmap.fieldc = 2;
    const input = { field18: file, field4: null, fieldc: 0, field8: file.length };
    createNativeTextureCodec(world).decode(bitmap, input, 250, 1);
    equal([...bitmap.field11c.fieldc], [10,20,30,40,50,60,0xcc,0xcc]);
    equal([bitmap.field11c.field8, input.fieldc, handles.size], [32, 1, 0]);
    createNativeRawMemory(world).unlock(input); equal(locks.get(file), 0);
    bitmaps.destroy(bitmap, 0); equal(allocations.size, 0);
  });
  await test("native bitmap destination virtuals route codec output to a live sprite allocation under CSP", () => {
    const file = new Uint8Array(66), header = new DataView(file.buffer);
    header.setUint32(14, 40, true); header.setInt32(18, 4, true); header.setInt32(22, 1, true);
    header.setUint16(26, 1, true); header.setUint16(28, 24, true);
    file.set([1,2,3,4,5,6,7,8,9,10,11,12], 54);
    const destination = new Uint8Array(4), lookup = new Uint8Array(4096).fill(71), allocations = new Set();
    const bitmap = { field4: null, field8: NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE, fieldc: 1,
      field11c: { fieldc: null }, field148: { field88: 1, field84: [{
        field0: 8, field8: destination, field14: 0, field1c: 1, field18: new Uint8Array(24),
      }] } };
    let locks = 0;
    const world = {
      getShlGlobals: () => ({ field298: 8 }),
      updateInitGasGuage() {},
      getNativeBitmapPaletteLookup: () => lookup,
      globalLock(bytes) { locks++; return bytes; },
      globalUnlock() { locks--; },
      allocateNativePetConstruction(size) {
        const bytes = new Uint8Array(size).fill(0xcc); allocations.add(bytes); return bytes;
      },
      freeNativePetConstruction(bytes) { assert(allocations.delete(bytes), "owned DIB allocation"); },
    };
    const input = { field18: file, field4: null, fieldc: 0, field8: file.length };
    createNativeTextureCodec(world).decode(bitmap, input, 250, 1);
    equal([...destination], [71,71,71,71]);
    equal([...bitmap.field11c.fieldc], Array(12).fill(0));
    equal([input.fieldc, locks, allocations.size], [1, 1, 1]);
    createNativeRawMemory(world).unlock(input); equal(locks, 0);
    world.freeNativePetConstruction(bitmap.field11c.fieldc); equal(allocations.size, 0);
  });
  await test("original imported texture bytes reach native XLoad through the HTTP resource provider under CSP", async () => {
    const provider = await loadNativeTextureResources({ breedId: "cat-767cdc04a0d124a6" });
    const handles = new Set(), diagnostics = [], errorState = { code: 0, parameter: "", previousCode: 0 };
    const allocations = new Set(), libraries = new Set(), libraryPointers = new Set();
    const cache = { field0: null, field4: 0, field8: 0 };
    let progress = 0, sourceBytes;
    const world = {
      ...provider.hostServices,
      getShlGlobals: () => ({ flag18: 0 }),
      updateInitGasGuage() { progress++; },
      getRawMemoryErrorState: () => errorState,
      reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
      getNativeTextureCache: () => cache,
      allocateNativeTextureCache: size => createNativeTextureCacheStorage(new Uint8Array(size)),
      allocateNativeResourceLibraryObject(size) {
        const value = createNativeResourceLibraryStorage(new Uint8Array(size)); libraries.add(value); return value;
      },
      allocateNativeResourceLibraryPointers(size) {
        const value = createNativeResourceLibraryPointerStorage(new Uint8Array(size)); libraryPointers.add(value); return value;
      },
      freeNativeResourceLibraryObject(value) { assert(libraries.delete(value), "owned library clone"); },
      freeNativeResourceLibraryPointers(value) { assert(libraryPointers.delete(value), "owned library pointers"); },
      allocateNativePetConstruction(size) {
        const bytes = new Uint8Array(size), value = size === 0x150 ? createNativeTextureBitmapStorage(bytes)
          : size === 0x184 ? createNativeTextureDataStorage(bytes) : bytes;
        allocations.add(value); return value;
      },
      freeNativePetConstruction(value) { assert(allocations.delete(value), "owned source allocation"); },
      globalAlloc(_flags, size) {
        const handle = { bytes: new Uint8Array(size), locks: 0 };
        handles.add(handle); return handle;
      },
      globalLock(handle) { handle.locks++; return handle.bytes; },
      globalUnlock(handle) { handle.locks--; },
      globalFree(handle) {
        equal(handle.locks, 0); assert(handles.delete(handle), "owned native resource allocation");
      },
    };
    const raw = createNativeRawMemory(world), loading = createNativeMemoryLoading(world);
    const memory = { field0: NATIVE_RAW_MEMORY_VTABLE, field4: null, field8: 0, fieldc: 0,
      field10: 0, field14: 0, field18: null, field1c: provider.library };
    try {
      equal(loading.load(memory, "art\\textures\\HAIR6.bmp", "rb", 0x10, 1), 0);
      const bytes = raw.lock(memory, 0, 0);
      try {
        equal(bytes.length, 17462);
        sourceBytes = bytes.slice();
        const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        equal([...hash].map(value => value.toString(16).padStart(2, "0")).join(""),
          "fbb3ccdb5a564e553cfcc2ab165c5ef5ce56cabb0732a784e4fb9ecb6a6de62c");
      } finally { raw.unlock(memory); }
    } finally { raw.free(memory); }
    equal(diagnostics, []);
    const palette = sourceBytes.slice(54, 1078), tables = createNativeBitmapPaletteTables(palette);
    world.getNativeBitmapDibPalette = () => palette;
    world.getNativeBitmapPaletteLookup = () => tables.lookup;
    world.getNativeBitmapColorMap = () => tables.colorMap;
    const owners = createNativeTextureOwnership(world);
    const texture = owners.constructSource(createNativeTextureStorage(new Uint8Array(0x144)), provider.library,
      new TextEncoder().encode("art\\textures\\HAIR6.bmp\0"), 128, 128, 1, -1);
    allocations.add(texture);
    equal(provider.diagnostics().libraryClones, 2);
    const pixels = owners.lockPixels(texture), expected = new Uint8Array(128 * 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const index = sourceBytes[1078 + (127 - y) * 128 + x], color = index * 4;
        expected[y * 128 + x] = index === 0 || index === 255
          ? tables.lookup[((palette[color] & 0xf0) << 4) | (palette[color + 1] & 0xf0) | (palette[color + 2] >>> 4)]
          : index;
      }
    }
    equal([...pixels], [...expected]);
    equal([provider.diagnostics().libraryClones, provider.diagnostics().libraryDeletes], [5, 3]);
    owners.unlockPixels(texture); owners.destroy(texture);
    const stats = provider.diagnostics();
    equal([stats.outstandingLoads, stats.loads - stats.releases, handles.size, memory.field18], [0, 0, 0, null]);
    equal([stats.libraryClones, stats.libraryDeletes, stats.outstandingLibraries], [5, 5, 0]);
    equal([allocations.size, libraries.size, libraryPointers.size, cache.field0[0].fieldc], [0, 0, 0, null]);
    assert(stats.loads > 0, "loaded original module resource");
    assert(progress > 0, "native construction reported progress");
  });
}
