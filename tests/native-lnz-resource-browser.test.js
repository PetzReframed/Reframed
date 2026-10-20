import { loadNativeLnzResources } from "/native-texture-resources.js";
import { createNativeLnzResource, createNativeLnzResourceStorage } from "/native-lnz-resource.js";
import { createNativeLnzParser } from "/native-lnz-parser.js";
import { createNativeLnzSections } from "/native-lnz-sections.js";
import {
  createNativeLnzLoading, createNativeLnzLoadingStorage, NATIVE_LNZ_LOADING_CONSUMERS,
} from "/native-lnz-loading.js";
import { updateNativeLnzBallGroups } from "/native-lnz-ball-groups.js";
import { createNativeCartesianPoseState } from "/native-cartesian-pose-cache.js";
import {
  createNativeResourceLibraryStorage, createNativeResourceLibraryPointerStorage,
  NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE,
} from "/native-resource-library.js";
import { NativeRandom } from "/goal-selection.js";

const originalHash = "119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b";
const cstring = text => new TextEncoder().encode(`${text}\0`);
const text = bytes => new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
const hash = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  byte => byte.toString(16).padStart(2, "0")).join("");

export default async function runNativeLnzResourceBrowserTests(test, equal, assert) {
  await test("original imported AC LnZ follows native XLoad and CATMASTER parsing with owned cleanup under CSP", async () => {
    const provider = await loadNativeLnzResources({ breedId: "cat-767cdc04a0d124a6" });
    equal(provider.lnz.entry, "AC.lnz");
    const source = provider.hostServices.findResource(provider.modules[0], "AC", "LNZ");
    assert(source !== null, "original AC resource is present");
    equal([source.size, source.offset, source.language, source.sha256],
      [16956, 48368, "1033", originalHash]);
    const lease = provider.hostServices.loadResource(provider.modules[0], source);
    let original;
    try {
      original = provider.hostServices.lockResource(lease).slice();
      equal(original.length, 16956);
      equal(await hash(original), originalHash);
    } finally {
      provider.hostServices.freeResource(lease);
    }

    const handles = new Set(), libraryAllocations = new Set(), constructionAllocations = new Set();
    const diagnostics = [], warnings = [], progress = [];
    const state = { code: 0, parameter: "", previousCode: 0 }, random = new NativeRandom(1);
    const globals = {
      flag18: 0, field518: provider.modules[2], field528: [], field52c: 0,
      field51c: [], field520: 0, field38: "",
    };
    const world = {
      ...provider.hostServices,
      getShlGlobals: () => globals,
      updateInitGasGuage(value) {
        assert(value === globals, "progress receives the live globals");
        progress.push(value);
      },
      getRawMemoryErrorState: () => state,
      reportRawMemoryDiagnostic: (...args) => diagnostics.push(["memory", ...args]),
      reportNativeLnzSectionsDiagnostic: (...args) => diagnostics.push(["sections", ...args]),
      getLastError: () => 0,
      globalAlloc(flags, size) {
        const handle = { bytes: new Uint8Array(size), locks: 0, flags };
        handles.add(handle);
        return handle;
      },
      globalLock(handle) {
        assert(handles.has(handle), "locking a live allocation");
        handle.locks++;
        return handle.bytes;
      },
      globalUnlock(handle) {
        assert(handles.has(handle) && handle.locks > 0, "unlocking a retained allocation");
        handle.locks--;
      },
      globalFree(handle) {
        equal(handle.locks, 0);
        assert(handles.delete(handle), "freeing a live allocation once");
      },
      allocateNativeResourceLibraryObject(size) {
        const value = createNativeResourceLibraryStorage(new Uint8Array(size));
        libraryAllocations.add(value);
        return value;
      },
      allocateNativeResourceLibraryPointers(size) {
        const value = createNativeResourceLibraryPointerStorage(new Uint8Array(size));
        libraryAllocations.add(value);
        return value;
      },
      freeNativeResourceLibraryObject(value) {
        assert(libraryAllocations.delete(value), "freeing a live library object");
      },
      freeNativeResourceLibraryPointers(value) {
        assert(libraryAllocations.delete(value), "freeing a live library pointer array");
      },
      allocateNativePetConstruction(size) {
        equal(size % 4, 0);
        const value = new Array(size / 4);
        Object.defineProperty(value, "backing", { value: new Uint8Array(size) });
        constructionAllocations.add(value);
        return value;
      },
      freeNativePetConstruction(value) {
        assert(constructionAllocations.delete(value), "freeing a live construction allocation");
      },
      getNativeLnzParserLocale: () => "C",
      seedNativeLnzSectionRandom: seed => random.reseed(seed),
      nextNativeLnzSectionRandom: () => random.next(),
      reportNativeLnzParserWarning: (...args) => warnings.push(args),
    };
    // AC -> CATMASTER needs two records. Native growth shallow-copies and
    // destroys old owners; reserve both before any owned buffer becomes live.
    const resources = createNativeLnzResourceStorage(new Uint8Array(2 * 0x20));
    constructionAllocations.add(resources);
    const section = {
      field170: { field0: resources, field4: 0, field8: 2 },
      field104: 1, field108: new Int32Array(26), field194: 0,
      field198: { field0: null, field4: 0, field8: 0 },
      field17c: { field0: null, field4: 0, field8: 0, fieldc: 0, field10: null, field14: -1 },
    };
    random.reseed(2);
    for (let i = 25; i >= 0; i--) section.field108[i] = random.next() >> 2;
    const reader = createNativeLnzResource(world), parser = createNativeLnzParser(world);
    const names = [];
    try {
      let next = cstring(provider.lnz.entry);
      do {
        assert(names.length < 2, "original include chain fits the reserved resource vector");
        names.push(text(next));
        const buffer = reader.read(section, next, provider.library, null);
        const record = resources[names.length - 1];
        equal(record.field1c.field0, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE);
        equal(record.fieldc, 1);
        assert(record.field1c !== provider.library, "each resource owns a real native library clone");
        if (names.length === 1) {
          equal([...buffer], [...original].filter(byte => byte !== 13).concat(0));
        }
        next = parser.parse(section, buffer);
      } while (next !== null);
      equal(names, ["AC.lnz", "\\ptzfiles\\cat\\catmaster.lnz"]);
      equal([section.field170.field4, section.field170.field8], [2, 2]);
      assert(section.field170.field0 === resources, "no resource-vector growth after ownership begins");
      assert(resources[0].field1c !== resources[1].field1c, "resource owners have independent clones");
      const headers = new Map(section.field17c.field0.slice(0, section.field17c.field4)
        .map(entry => [text(entry.field0), entry]));
      const rows = name => {
        assert(headers.has(name), `parsed original ${name} section`);
        const entry = headers.get(name);
        return entry.field4.slice(0, entry.field8).map(text).filter(Boolean);
      };
      assert(rows("[Ballz Info]").length >= 67, "original adult ball definitions are parsed");
      assert(rows("[Texture List]").some(row => /\.bmp/i.test(row)), "original texture declarations are parsed");
      equal(rows("[Species]")[0], "1");
      equal(rows("[Whiskers]").length, 6);
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[256 Eyelid Color]")),
        "selecting the original eyelid section");
      const left = { value: -1 }, right = { value: -1 }, loading = createNativeLnzLoading(world);
      equal(loading.readPair(section, left, right, 1), true);
      equal([left.value, right.value], [25, 0]);
      equal(section.field17c.field14, 1);
      equal(loading.readPair(section, left, right, 1), false);
      equal([left.value, right.value], [25, 0]);
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[Thin/Fat]")),
        "selecting the original Thin/Fat section");
      equal(rows("[Thin/Fat]").length, 25);
      const tables = { field11904: new Int32Array(512).fill(77), field12104: new Int32Array(512).fill(88) };
      loading.loadThinFat(tables, section);
      equal(section.field17c.field14, 25);
      equal(await hash(new Uint8Array(tables.field11904.buffer)),
        "adf9bb2910aa3551dd980b8429288480d6af660e578ad248366654ca009436c2");
      equal(await hash(new Uint8Array(tables.field12104.buffer)),
        "0fa5915fb08a6b8548cb9d063c938a6373e0b123114126090c0155181e8b7989");
      const stockGroups = {
        field18: Number(rows("[Species]")[0]), field14: Number(rows("[Lnz Version]")[0]), field8: 67, fieldc: 0,
        field74: new Int32Array(512), field10014: new Int32Array(48),
        field100d4: new Int32Array(1536), fieldd7d4: new Int32Array(512).fill(248),
      };
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[Whiskers]")),
        "selecting original CATMASTER whiskers");
      loading.loadWhiskers(stockGroups, section);
      equal([...stockGroups.field10014.slice(0, 18)],
        [30, 57, 248, 30, 58, 248, 30, 59, 248, 31, 60, 248, 31, 61, 248, 31, 62, 248]);
      assert(stockGroups.field10014.slice(18).every(value => value === 0), "remaining whisker definitions stay cleared");
      const expectedAdjacency = new Int32Array(1536);
      expectedAdjacency.set([3, 0x020100, 0, 3, 0x050403, 0], 90);
      equal([...stockGroups.field100d4], [...expectedAdjacency]);
      equal(section.field17c.field14, 6);
      updateNativeLnzBallGroups(stockGroups);
      equal(stockGroups.field70, 26);
      const stockBytes = new DataView(new ArrayBuffer(67 * 4));
      for (let i = 0; i < 67; i++) stockBytes.setInt32(i * 4, stockGroups.field74[i], true);
      equal(await hash(new Uint8Array(stockBytes.buffer)),
        "31a9d6bb7f8c0734ae00a764b19a1750aba30fee3a7959bd60ea22c544fb414d");
      equal(stockGroups.field14, 2);
      loading.loadBallTypes(stockGroups, section);
      equal(stockGroups.field70, 26);
      // These explicit test overrides are not part of the original AC resource.
      equal(parser.parse(section, cstring("[Extra Head Balls]\n0\n[Body Balls]\n0\n")), null);
      loading.loadBallTypes(stockGroups, section);
      equal(stockGroups.field74[0], 20);
      equal([stockGroups.field6c, stockGroups.field70], [1, 27]);
      equal(section.field17c.field14, 1);
      stockGroups.field14 = 1;
      updateNativeLnzBallGroups(stockGroups);
      loading.loadBallTypes(stockGroups, section);
      equal([stockGroups.field74[0], stockGroups.field70], [3, 26]);
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[Default Scales]")),
        "selecting the original default scales");
      const pointScale = {};
      equal(loading.readInteger(section, pointScale), true);
      equal(pointScale.value, 110);
      equal(rows("[Head Shot]").length, 10);
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[Head Shot]")),
        "selecting the original Head Shot section with its inline-comment header");
      const pose = createNativeCartesianPoseState(new Uint32Array(77));
      [pose.field80, pose.field84, pose.field88] = [12, -13, 7];
      loading.loadHeadShot({ field30dc: pose, field118fc: pointScale.value }, section);
      equal([pose.field0, pose.field14, pose.field40, pose.field48, pose.field44,
        pose.field54, pose.field58, pose.field5c, pose.field70, pose.field74,
        pose.field64, pose.field60, pose.field80, pose.field84, pose.field88],
      [0, 110, 29, 1, -1, -28, 7, 9, 46, 46, -30, -30, 12, -13, 7]);
      equal(pose.words[0x64 / 4], -30 >>> 0);
      equal(pose.fielde4, 0);
      equal(section.field17c.field14, 10);
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[Ball Size Override]")),
        "selecting original size overrides after native variation parsing");
      const sizeRows = rows("[Ball Size Override]").map(row => row.split(",").map(value => Number(value.trim())));
      equal(sizeRows.length, 2);
      const sizes = { field8: 67, field1d270: new Int32Array(512) };
      loading.loadScalarOverride(sizes, section, NATIVE_LNZ_LOADING_CONSUMERS[10]);
      const expectedSizes = new Int32Array(512);
      for (const [ball, value] of sizeRows) expectedSizes[ball] = value;
      equal([...sizes.field1d270], [...expectedSizes]);
      equal(section.field17c.field14, 2);
      const movements = { ...createNativeLnzLoadingStorage(), field8: 67 };
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[Move]")),
        "selecting original movement rows after native variation parsing");
      const moveRows = rows("[Move]").map(row => row.split(",").map(value => Number(value.trim())));
      assert(moveRows.every(row => row.length === 4 && row.every(Number.isInteger)), "original Move rows contain four integer columns");
      loading.loadMove(movements, section);
      equal(movements.field12904, moveRows.length);
      equal(movements.field12908.slice(0, moveRows.length * 5),
        moveRows.flatMap(row => [...row, row[0]]));
      assert(!(moveRows.length * 5 in movements.field12908), "unwritten movement tail remains uninitialized");
      equal(section.field17c.field14, moveRows.length);
      assert(createNativeLnzSections(world).select(section.field17c, cstring("[Project Ball]")),
        "selecting the original projection row");
      loading.loadProjectBall(movements, section);
      equal(movements.field1b270.slice(0, 3), [47, 48, 80]);
      equal([movements.field1b26c, movements.field1b268, section.field17c.field14], [1, 0, 1]);
      assert(!(3 in movements.field1b270), "unwritten projection tail remains uninitialized");
      equal(diagnostics, []);
      equal(progress.length, 2);
      equal([provider.diagnostics().libraryClones, provider.diagnostics().outstandingLibraries], [2, 2]);
      equal(provider.diagnostics().outstandingLoads, 0);
      equal(await hash(original), originalHash);
    } finally {
      for (let i = 0; i < section.field170.field4; i++) {
        reader.reset(resources[i]);
        reader.destroy(resources[i], 0);
      }
      section.field170.field4 = 0;
      for (const entry of (section.field17c.field0 ?? []).slice(0, section.field17c.field4)) {
        world.freeNativePetConstruction(entry.field4);
      }
      for (const vector of [section.field17c, section.field198]) {
        if (vector.field0 !== null) world.freeNativePetConstruction(vector.field0);
      }
      world.freeNativePetConstruction(resources);
      equal([handles.size, libraryAllocations.size, constructionAllocations.size], [0, 0, 0]);
      equal([provider.diagnostics().outstandingLoads, provider.diagnostics().outstandingLibraries], [0, 0]);
      equal(provider.diagnostics().libraryDeletes, provider.diagnostics().libraryClones);
    }
  });
}
