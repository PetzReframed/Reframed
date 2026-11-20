import { loadNativePaletteResources } from "/petz/native-palette-resources.js";
import { createNativePaletteState, installNativePaletteServices, NATIVE_PALETTE_SOURCE } from "/petz/native-palette-state.js";
import { createNativeBitmapPaletteTables } from "/petz/native-texture-codec.js";

export default async function runNativePaletteBrowserTests(test, equal, assert) {
  await test("original executable palette sources initialize shared native palette state with explicit test platform", async () => {
    const resources = await loadNativePaletteResources();
    const source = NATIVE_PALETTE_SOURCE;
    const original = resources.hostServices.getNativeApplicationPaletteSource(source.bitmap, "rb");
    const fallback = resources.hostServices.getNativeApplicationPaletteSource(source.fallback, "rt");
    const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
      .map(value => value.toString(16).padStart(2, "0")).join("");
    equal(await hash(original), source.bitmapSha256);
    equal(await hash(fallback), source.fallbackSha256);
    equal(await hash(original.subarray(54, 1078)), source.paletteSha256);

    // These objects are observable TEST handles, never claimed to be Win32.
    const contexts = new Set(), palettes = new Set(), allocations = new Set(), memories = new Set();
    const events = [], shl = { field298: 0 };
    const world = {
      getNativeApplicationPaletteSource(path, mode) {
        events.push(["source", path, mode]);
        return resources.hostServices.getNativeApplicationPaletteSource(path, mode);
      },
      getShlGlobals: () => shl,
      createIC(driver, device, output, init) {
        equal([driver, device, output, init], ["DISPLAY", null, null, null]);
        const context = { testOnly: "information context" };
        contexts.add(context); events.push(["createIC"]); return context;
      },
      getDeviceCaps(context, index) {
        assert(contexts.has(context), "live test information context"); equal(index, 12); return 32;
      },
      getSystemPaletteEntries(context, first, count, output) {
        assert(contexts.has(context), "live test information context"); equal([first, count], [0, 256]);
        for (let i = 0; i < 256; i++) output.set([i, i ^ 85, i ^ 170, 0], i * 4);
        events.push(["systemEntries"]); return 256;
      },
      getSysColor(index) { events.push(["sysColor", index]); return 0x110000 + index * 0x101; },
      deleteDC(context) { assert(contexts.delete(context), "release test information context"); events.push(["deleteDC"]); },
      getDC(window) {
        equal(window, null);
        const context = { testOnly: "screen context" };
        contexts.add(context); events.push(["getDC"]); return context;
      },
      getSystemPaletteUse(context) { assert(contexts.has(context), "live test screen context"); return 2; },
      releaseDC(window, context) {
        equal(window, null); assert(contexts.delete(context), "release test screen context"); events.push(["releaseDC"]);
      },
      createPalette(log) {
        equal([...log.subarray(0, 4)], [0, 3, 0, 1]);
        const handle = { testOnly: "palette", log: log.slice() };
        palettes.add(handle); events.push(["createPalette"]); return handle;
      },
      deleteObject(handle) { assert(palettes.delete(handle), "release test palette handle"); events.push(["deleteObject"]); },
      getPaletteEntries(handle, first, count, output) {
        assert(palettes.has(handle), "live test palette handle");
        output.set(handle.log.subarray(4 + first * 4, 4 + (first + count) * 4));
        events.push(["getPaletteEntries", first, count]); return count;
      },
      allocateNativePetConstruction(size) {
        equal(size, 32); const owner = {}; allocations.add(owner); events.push(["allocateOwner"]); return owner;
      },
      updateInitGasGuage(globals) { assert(globals === shl, "shared ShlGlobals"); events.push(["gauge"]); },
      globalAlloc(flags, size) {
        equal([flags, size], [0x2002, 4096]);
        const handle = { testOnly: "global memory", bytes: new Uint8Array(size), locked: false };
        memories.add(handle); events.push(["globalAlloc"]); return handle;
      },
      globalLock(handle) {
        assert(memories.has(handle) && !handle.locked, "lock live test memory");
        handle.locked = true; events.push(["globalLock"]); return handle.bytes;
      },
      globalUnlock(handle) {
        assert(memories.has(handle) && handle.locked, "unlock live test memory");
        handle.locked = false; events.push(["globalUnlock"]);
      },
      globalFree(handle) {
        assert(!handle.locked && memories.delete(handle), "free unlocked test memory"); events.push(["globalFree"]);
      },
      freeRawMemoryObject(owner) { assert(allocations.delete(owner), "free live memory owner"); events.push(["freeOwner"]); },
    };
    const state = createNativePaletteState(world);
    assert(installNativePaletteServices(world, state) === state, "installer returns same state");
    const handle = state.ensurePalette(), palette = world.getNativeBitmapDibPalette();
    equal(shl.field298, 32); assert(world.nativeTextureSpritePalette === handle, "live handle service");
    const overwritten = new Set([0, 8, 9, ...Array.from({ length: 15 }, (_, i) => i + 229), 246, 247, 255]);
    for (let i = 0; i < 256; i++) {
      equal(palette[i * 4 + 3], original[54 + i * 4 + 3]);
      if (!overwritten.has(i)) equal([...palette.subarray(i * 4, i * 4 + 3)], [...original.subarray(54 + i * 4, 57 + i * 4)]);
    }
    equal([...palette.subarray(243 * 4, 243 * 4 + 3)], [17, 13, 13]);
    equal([...palette.subarray(231 * 4, 231 * 4 + 3)], [17, 4, 4]);
    state.initializeTables();
    const expected = createNativeBitmapPaletteTables(palette), lookup = world.getNativeBitmapPaletteLookup();
    equal([...lookup], [...expected.lookup]); equal([...world.getNativeBitmapColorMap()], [...expected.colorMap]);
    const owner = state.globals.global665618;
    equal(owner.fieldc, 1); state.initializeTables(); assert(state.globals.global665618 === owner, "once-only lookup owner");
    assert(state.ensurePalette() === handle, "once-only palette handle");
    const entry = new Uint8Array(4);
    equal(world.getNativeTextureSpritePaletteEntries(handle, 40, 1, entry), 1);
    equal([...entry], [palette[162], palette[161], palette[160], 1]);
    equal(events.filter(event => event[0] === "source"), [["source", source.bitmap, "rb"]]);
    equal(events.filter(event => event[0] === "sysColor").map(event => event[1]), [...Array(20).keys(), 13, 4]);
    assert(events.findIndex(event => event[0] === "releaseDC") < events.findIndex(event => event[0] === "createPalette"),
      "native releases screen DC before creating palette");
    state.releaseTables(); state.releasePalette();
    equal([contexts.size, palettes.size, allocations.size, memories.size], [0, 0, 0, 0]);
    equal([state.globals.global665618, world.getNativeBitmapPaletteLookup(), world.nativeTextureSpritePalette], [null, null, null]);
    equal(events.slice(-4).map(event => event[0]), ["globalUnlock", "globalFree", "freeOwner", "deleteObject"]);
    assert(world.getNativeBitmapDibPalette() === palette, "static palette survives owner release");
  });
}
