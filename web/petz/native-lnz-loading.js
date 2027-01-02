import {createNativeHeapRecordViews} from './native-actor-storage.js';
import { nativePigsBunniesOn } from "./native-pigs-bunnies.js";
import { createNativeLnzConstruction, NATIVE_LNZ_VTABLES } from "./native-lnz-construction.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeLnzSections } from "./native-lnz-sections.js";
import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { nativeDefinitionColor } from "./color-state.js";
import { updateNativeLnzBallGroups, countNativeLnzBodyAreas } from "./native-lnz-ball-groups.js";
import { createNativeLnzMovement } from "./native-lnz-movement.js";
import { createNativeLnzWhiskers } from "./native-lnz-whiskers.js";
import { createNativeLnzScalarOverrides } from "./native-lnz-scalar-overrides.js";
import { createNativeLnzAddedBalls } from "./native-lnz-added-balls.js";
import { createNativeLnzAddBallSections } from "./native-lnz-add-ball-sections.js";
import { createNativeLnzBallInfo } from "./native-lnz-ball-info.js";
import { createNativeLnzLinesPaint } from "./native-lnz-lines-paint.js";
import { createNativeLnzClothingLoading } from "./native-lnz-clothing-loading.js";
import { createNativeLnzFurFinish } from "./native-lnz-fur-finish.js";
import { createNativeLnzFurParser } from "./native-lnz-fur-parser.js";
import { createNativeLnzFurLifecycle } from "./native-lnz-fur-lifecycle.js";
import { createNativeLnzClothingConstruction, NATIVE_CLOTHING_VTABLES } from "./native-lnz-clothing-construction.js";
import { createNativeLnzClothingResources } from "./native-lnz-clothing-resources.js";
import { createNativeLnzClothingFlat } from "./native-lnz-clothing-flat.js";
import { createNativeLnzClothingAdded } from "./native-lnz-clothing-added.js";
import { parseHorseHairFromLnzCollection } from "./native-horse-hair-physics.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// 470570..4721ec is a thiscall with (name, seed, reference, section), NOT
// just the texture-list slice. load implements470390(name, reference, seed):
// reset46e930 then loadWithSections using the live field8b0. Neither entry
// clones/binds libraries: callers/constructor supply field8b8. field8bc.fieldc
// is the canonical alias of the native field8c8 pointer.
// The JS entries return undefined; field4, not an invented boolean result,
// is the native publication flag. A direct call does not clear an old flag.
//
// All callbacks are synchronous, resolved live, this=world. Existing section,
// texture, construction and reference services retain their established ABI.
// Optional collectNativeLnzLoadingSections(section,name,seed,libraries,text)
// overrides433b80 and returns a signed status; nonzero exits without publishing.
// getNativeLnzLoadingText(stream) -> NUL bytes/null is required only for field8b4
// nonnull (strstreambuf::str, NOT a guessed JS string conversion).
// parseNativeLnzLoadingInteger(line) optionally overrides imported atoi.
// Default requires getNativeLnzParserLocale()=="C", rejects atoi overflow.
// readNativeLnzLoadingPair(section,leftCell,rightCell,flag) optionally overrides
// 433dd0. Default uses the shared pinned-host CRT scanner and C parser locale.
// Cells have a live .value; native433dd0 ignores its third stack argument.
// copyNativeLnzLoadingString(destination,line,limit) optionally overrides490050.
// Its native truncation path writes at 2*limit-1; the default requires enough
// backing for that store, rather than silently substituting safe strncpy.
//
// consumeNativeLnzLoadingSection(lnz,section,descriptor,locals) optionally
// replaces any of the16 recovered geometry consumers. Each default uses the
// same live LnZ storage, selected cursor and shared native helpers.
// Head Shot writes the live field30dc Cartesian pose. If its final pair leaves
// the second destination unwritten, getNativeLnzLoadingAddress(lnz) must supply
// the actual nonzero uint32 receiver address, NOT an opaque identity token.
// An unread first scalar requires the whole consumer override: its native
// scratch DWORD is uninitialized, not the previous pose frame or zero.
// descriptor.begin/end are the exact
// half-open body, AFTER selection; callback owns all its reads, writes,
// allocations and native unwinds. locals.lineThickness is shared with Linez.
// Paint uses owned0x90 records and explicit28-byte XColor scratch backing;
// see native-lnz-lines-paint.js for the platform allocator/storage contract.
// updateNativeLnzLoadingBallGroups(lnz) optionally overrides46e720 and its
// species/inheritance/adjacency/whisker/count defaults.
// loadNativeLnzLoadingBallTypes(lnz,section) optionally overrides48b100:
// species0 or signed version>1 enables named overrides; recount always runs.
// constructNativeLnzLoadingClothing(allocation,section,species) optionally
// overrides429820, including425a30 resource rows and owned typed records.
// Typed clothing parsers426fa0/427ef0 and module loader479470 also have defaults;
// caller scratch backing and platform module/image services remain explicit.
// constructNativeLnzLoadingAdjustment(allocation,section) optionally overrides
// 42aa50; its default uses432 caller-owned bytes. Both return actual constructed
// pointers; null allocations skip their constructors.
// loadNativeLnzLoadingAuxiliary(cell,lnz,section) optionally overrides46a7d0;
// its default parses46ac70, deep-copies owned fur and preserves native unwinds.
// cell aliases field3214. finishNativeLnzLoadingAuxiliary(resource) optionally
// overrides46bab0; its default runs on nonnull fur after field4 publication.
// Added-ball consumer backing, when reached by whisker fixup, is field15110:
// signed DWORDs with a 14-word/0x38 stride, outline at word4 (native15120).
// copyNativeLnzLoadingAddedBalls(lnz,0,count) optionally overrides472880;
// the default copies scalar/texture fields, fixes textures and counts morphs.
// No catch is present in470570's EH
// table. Native failures propagate; final constructor allocations are freed
// only for nativeCode exceptions, and completed stores are never rolled back.
const fail = name => { throw new Error(`Native LnZ loading requires ${name}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (ArrayBuffer.isView(value) && !(nativeRuntimeMemoryFor(value) && value.backing instanceof Uint8Array))) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const nil = value => value === null || value === 0;
const bytes = value => {
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL-terminated bytes");
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const stringBytes = value => Uint8Array.from([...value].map(c => c.charCodeAt(0)).concat(0));
const cell = (owner, property) => ({
  get value() { return owner[property]; },
  set value(value) { owner[property] = value; },
});
const setByte = (owner, property, value) => {
  if (owner[property] instanceof Uint8Array) owner[property][0] = value;
  else owner[property] = value;
};
const array = (value, length) => {
  if (!(value instanceof Int32Array) || value.length < length) fail(`live Int32Array(${length})`);
  return value;
};

// Allocate these backing layouts before the existing constructor. Construction
// preserves the buffers and creates its embedded vectors/retained BallState.
// No allocator, host pointerToken or opaque geometry record is invented.
export const createNativeLnzLoadingStorage = () => ({
  field3240: new Uint8Array(260), field3344: new Uint8Array(100),
  field33a8: new Uint8Array(260), field34ac: new Uint8Array(260),
  // Construction/reset leave these record words uninitialized.
  field12908: Array(512 * 5), field1b270: Array(512 * 3),
});
export const createNativeLnzLoadingSectionStorage = () => ({
  field0: new Uint8Array(260), field108: new Int32Array(26),
});

const scalarDescriptors = [
  ["[Num Ballz]", 8], ["[Lnz Version]", 0x14], ["[Species]", 0x18],
  ["[Draw Linez Before Ballz]", 0x3220], ["[Circle Render Mode]", 0x3224],
  ["[Line Render Mode]", 0x3228], ["[Default Glue Ball]", 0x322c],
  ["[Z Shade Slope]", 0x3230], ["[Force To Female]", 0x3234],
  ["[Force To Male]", 0x3238], ["[Draw Small Balls]", 0x323c],
  ["[Body Extension]", 0x118d8], ["[Face Extension]", 0x118dc],
  ["[Ear Extension]", 0x118e0],
];
const stringDescriptors = [
  ["[Sounds]", 0x3240, 260], ["[Breed Name]", 0x3344, 100],
  ["[Little one]", 0x33a8, 260], ["[Additional Frames]", 0x34ac, 260],
];
const pairDescriptors = [
  ["[Leg Extension]", 0x118e4, 0x118e8],
  ["[Head Enlargement]", 0x118ec, 0x118f0],
  ["[Feet Enlargement]", 0x118f4, 0x118f8],
  ["[Default Scales]", 0x118fc, 0x11900],
];
// DAT_005aaaa0: categories1..20. Category16 has no named override.
const bodyTypeSections = Object.freeze([
  "[Body Balls]", "[Right Leg Balls]", "[Left Leg Balls]", "[Right Hand Balls]",
  "[Left Hand Balls]", "[Right Foot Balls]", "[Left Foot Balls]", "[Head Balls]",
  "[Right Arm Balls]", "[Left Arm Balls]", "[Right Ear Balls]", "[Left Ear Balls]",
  "[Tail Balls]", "[Whisker Balls]", "[Jowlz Balls]", null, "[Right Brow Balls]",
  "[Left Brow Balls]", "[Extra Balls]", "[Extra Head Balls]",
]);
const geometry = (name, begin, end, extra = {}) => Object.freeze({ name, begin, end, ...extra });
export const NATIVE_LNZ_LOADING_CONSUMERS = Object.freeze([
  geometry("[Head Shot]", 0x4708f8, 0x4709ed),
  geometry("[256 Eyelid Color]", 0x470a25, 0x470a45),
  geometry("[Add Ball]", 0x470a5f, 0x470dbc),
  geometry("[Thin/Fat]", 0x470ddd, 0x470ed7),
  geometry("[Omissions]", 0x470ee7, 0x470f22),
  geometry("[Move]", 0x470f3c, 0x47108b),
  geometry("[Project Ball]", 0x4710ac, 0x4711e1),
  geometry("[Linez]", 0x47122c, 0x471395),
  geometry("[Ballz Info]", 0x4713ad, 0x47160e),
  geometry("[Color Info Override]", 0x47162f, 0x4718fe),
  geometry("[Ball Size Override]", 0x472efd, 0x47306a, { destination: 0x1d270, transformVtable: 0x5aa4e4 }),
  geometry("[Fuzz Override]", 0x472efd, 0x47306a, { destination: 0x1ca70, transformVtable: 0x5aa4dc }),
  geometry("[Outline Color Override]", 0x472efd, 0x47306a, { destination: 0xe7d4, transformVtable: 0x5aa4d4 }),
  geometry("[Add Ball Override]", 0x47197c, 0x471b10),
  geometry("[Whiskers]", 0x471b31, 0x471c97),
  geometry("[Paint Ballz]", 0x471d17, 0x4720e2),
]);

export function createNativeLnzLoading(world) {
  const sections = createNativeLnzSections(world), links = createNativeReferenceLink(world);
  const construction = createNativeLnzConstruction(world);
  const { loadMove, loadProjectBall } = createNativeLnzMovement(world, { nextLine });
  const { load: loadWhiskers } = createNativeLnzWhiskers(world, { nextLine });
  const { load: loadScalarOverride } = createNativeLnzScalarOverrides(world, { nextLine });
  const addedBalls = createNativeLnzAddedBalls(world);
  const { loadAddBall, loadAddBallOverride } = createNativeLnzAddBallSections(world, { nextLine });
  const { loadBallInfo, loadColorOverride } = createNativeLnzBallInfo(world,
    { nextLine, availableGroups, fixTextures: addedBalls.fixTextures });
  const { loadLinez, loadPaintBallz } = createNativeLnzLinesPaint(world, { nextLine });
  const { constructAdjustment } = createNativeLnzClothingLoading(world, { nextLine });
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const select = (section, name) => sections.select(record(section.field17c), stringBytes(name));
  const furParser = createNativeLnzFurParser(world, { select, nextLine });
  const furLifecycle = createNativeLnzFurLifecycle(world, { parse: furParser.parse });
  const clothing = createNativeLnzClothingConstruction(world, {
    select, nextLine, loadRow: (...args) => clothingResources.loadRow(...args),
  });
  const flatClothing = createNativeLnzClothingFlat(world, { nextLine, clothing });
  const addedClothing = createNativeLnzClothingAdded(world, { nextLine, clothing });
  const clothingResources = createNativeLnzClothingResources(world, {
    getSectionName: clothing.getSectionName,
    loadSectionRow(row, section, library) {
      if (row.field0 === NATIVE_CLOTHING_VTABLES.flat && world?.loadNativeFlatClothingSection === undefined) {
        return flatClothing.load(row, section, library);
      }
      if (row.field0 === NATIVE_CLOTHING_VTABLES.added && world?.loadNativeAddedClothingSection === undefined) {
        return addedClothing.load(row, section, library);
      }
      return clothing.loadSectionRow(row, section, library);
    },
  });
  function nextLine(section) {
    const cursor = record(section.field17c), item = pointer(cursor.field10);
    if (nil(item)) return null;
    const index = signed(cursor.field14);
    if (index >= signed(record(item).field8)) return null;
    if (!Array.isArray(item.field4) || index < 0 || index >= item.field4.length) fail("allocated line slot");
    const line = pointer(item.field4[index]);
    if (nil(line) || bytes(line)[0] === 0) return null;
    cursor.field14 = (index + 1) | 0;
    return line;
  }
  function atoi(line) {
    if (world?.parseNativeLnzLoadingInteger !== undefined) return signed(call("parseNativeLnzLoadingInteger", line));
    if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale");
    let index = 0;
    while (line[index] === 32 || (line[index] >= 9 && line[index] <= 13)) index++;
    let sign = 1n, value = 0n;
    if (line[index] === 43 || line[index] === 45) {
      if (line[index] === 45) sign = -1n;
      index++;
    }
    while (line[index] >= 48 && line[index] <= 57) value = value * 10n + BigInt(line[index++] - 48);
    value *= sign;
    if (value < -2147483648n || value > 2147483647n) fail("in-range native atoi or parseNativeLnzLoadingInteger");
    return Number(value);
  }
  function readInteger(section, target) {
    const line = nextLine(section);
    if (line === null) return false;
    target.value = atoi(line);
    return true;
  }
  function readPair(section, left, right, flag = 0) {
    if (world?.readNativeLnzLoadingPair !== undefined) {
      return call("readNativeLnzLoadingPair", section, left, right, flag);
    }
    const line = nextLine(section);
    if (line === null) return false;
    if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale");
    const stream = createNativeLnzInputStream(line);
    try {
      stream.integer(left);
      stream.skipComma();
      stream.integer(right);
      return true;
    } finally {
      stream.destroy();
    }
  }
  function loadHeadShot(lnz, section) {
    const pose = record(record(lnz).field30dc);
    if (!(pose.words instanceof Uint32Array) || pose.words.length !== 77) fail("live 77-DWORD Head Shot pose");
    pose.field14 = signed(lnz.field118fc);
    const temporary = {};
    for (const offset of [0, 0x40, 0x48, 0x44]) {
      readInteger(section, temporary);
      if (temporary.value === undefined) fail("initialized Head Shot scratch DWORD or consumeNativeLnzLoadingSection");
      pose[key(offset)] = signed(temporary.value);
    }
    for (const offset of [0x54, 0x58, 0x5c]) readInteger(section, cell(pose, key(offset)));
    readPair(section, cell(pose, "field70"), cell(pose, "field74"), 0);
    readPair(section, cell(pose, "field64"), cell(pose, "field60"), 0);
    // 46f130 leaves its last descriptor in the caller's +28/+2c cells:
    // "[Head Tilt Limits]" and &lnz.field35b8. Resolve the address only if read.
    const left = { value: 0x640e28 };
    let rightValue;
    const right = {
      get value() {
        if (rightValue === undefined) {
          const address = call("getNativeLnzLoadingAddress", lnz);
          if (!Number.isInteger(address) || address <= 0 || address > 0xffffffff) {
            fail("nonzero uint32 LnZ receiver address");
          }
          rightValue = (address + 0x35b8) | 0;
        }
        return rightValue;
      },
      set value(value) { rightValue = signed(value); },
    };
    readPair(section, left, right, 0);
    const x = signed(left.value), y = right.value;
    if (x !== 0 || y !== 0) {
      pose.field80 = x;
      pose.field84 = y;
      pose.field88 = 1;
    }
  }
  function loadThinFat(lnz, section) {
    const thin = array(lnz.field11904, 512);
    thin.fill(0, 0, 512);
    const fat = array(lnz.field12104, 512);
    fat.fill(0, 0, 512);
    const index = {};
    // Failed ipfx must not dereference an unwritten/out-of-range index.
    // Validate the computed destination only when extraction actually writes.
    const target = table => ({
      set value(value) {
        const slot = signed(index.value);
        if (slot < 0 || slot >= 512) fail("in-bounds Thin/Fat index");
        table[slot] = value;
      },
    });
    const thinCell = target(thin), fatCell = target(fat);
    for (let line = nextLine(section); line !== null; line = nextLine(section)) {
      if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale");
      const stream = createNativeLnzInputStream(line);
      try {
        stream.integer(index);
        stream.skipComma();
        stream.integer(thinCell);
        stream.skipComma();
        stream.integer(fatCell);
      } finally {
        stream.destroy();
      }
    }
  }
  function loadBallTypes(lnz, section) {
    if (world?.loadNativeLnzLoadingBallTypes !== undefined) {
      return call("loadNativeLnzLoadingBallTypes", lnz, section);
    }
    record(lnz);
    if (signed(lnz.field18) === 0 || signed(lnz.field14) > 1) {
      record(section);
      const index = {};
      for (let type = 0; type < bodyTypeSections.length; type++) {
        const name = bodyTypeSections[type];
        if (name === null || !select(section, name)) continue;
        while (readInteger(section, index)) {
          if (index.value < 0 || index.value >= 512) fail("in-bounds body-type index");
          array(lnz.field74, index.value + 1)[index.value] = type + 1;
        }
      }
    }
    countNativeLnzBodyAreas(lnz);
  }
  function readString(section, destination, limit) {
    if (!Number.isInteger(limit) || limit <= 0 || limit > 0x7fffffff) fail("positive bounded string length");
    if (!(destination instanceof Uint8Array) || destination.length < limit) fail("live string destination");
    const line = nextLine(section);
    if (line === null) { destination[0] = 0; return false; }
    if (world?.copyNativeLnzLoadingString !== undefined) {
      call("copyNativeLnzLoadingString", destination, line, limit);
      return destination[0] !== 0;
    }
    let index = 0;
    while (index < limit) {
      const value = line[index];
      destination[index++] = value;
      if (value === 0) return destination[0] !== 0;
    }
    if (destination.length < limit * 2) fail("490050 truncation store at 2*limit-1 or copyNativeLnzLoadingString");
    destination[limit * 2 - 1] = 0;
    return destination[0] !== 0;
  }
  function bind(lnz, reference) {
    const link = record(lnz.field8bc), old = pointer(link.fieldc);
    if (reference !== old) {
      if (link.field4 !== link) {
        record(old).field174 = (signed(old.field174) - 1) | 0;
        links.detach(link);
      }
      link.fieldc = reference;
      if (!nil(reference)) {
        if (link.field0 === NATIVE_LNZ_VTABLES.reference) links.link(link, record(reference).field168);
        else call("linkBallStateResource", link, link.field0, reference, 0x168);
        reference.field174 = (signed(reference.field174) + 1) | 0;
      }
      if (!nil(old) && signed(record(old).field174) <= 0) call("destroyNativeLnzReferenceResource", old, 1);
    }
    lnz.field8 = nil(reference) ? -1 : signed(record(reference).field150);
  }
  function keyBalls(lnz, section) {
    if (select(section, "[Key Balls]")) {
      for (let offset = 0x874; offset < 0x89c; offset += 4) lnz[key(offset)] = -1;
      for (const offset of [0x89c, 0x89d, 0x89e]) setByte(lnz, key(offset), 0);
      for (let offset = 0x874; offset < 0x89c; offset += 4) {
        if (!readInteger(section, cell(lnz, key(offset)))) break;
      }
    }
    const eyes = signed(lnz.field884) >= 0 && signed(lnz.field888) >= 0;
    setByte(lnz, "field89c", Number(eyes));
    setByte(lnz, "field89d", Number(eyes && signed(lnz.field88c) >= 0));
    setByte(lnz, "field89e", Number(eyes && signed(lnz.field880) >= 0));
    if (select(section, "[Eyes]")) {
      readPair(section, cell(lnz, "field8a0"), cell(lnz, "field8a4"), 0);
      readPair(section, cell(lnz, "field8a8"), cell(lnz, "field8ac"), 0);
    }
  }
  function availableGroups(lnz) {
    const slots = array(lnz.fieldffd8, 15);
    if (signed(lnz.field8) <= 0) {
      lnz.fieldffd4 = 15;
      for (let i = 0; i < 15; i++) slots[i] = i;
      return;
    }
    const counts = new Int32Array(15);
    const count = group => {
      signed(group);
      if (group < 0) return;
      if (group >= 15) fail("in-bounds group index");
      counts[group]++;
    };
    const total = (lnz.field8 + signed(lnz.field10)) | 0;
    const groups = array(lnz.fieldf7d4, Math.max(0, total));
    for (let i = 0; i < total; i++) {
      count(groups[i]);
      const vector = record(record(lnz.field8dc?.[i]).field8);
      for (let j = signed(vector.field4) - 1; j >= 0; j--) {
        const storage=vector.field0,heap=nativeRuntimeMemoryFor(storage);
        if(heap){const owner=heap.owner(storage),offset=heap.bytes(storage).byteOffset-heap.bytes(owner).byteOffset+j*0x90;count(createNativeHeapRecordViews(heap,owner).record(offset,0x90).field48);}
        else count(record(storage?.[j]).field48);
      }
    }
    lnz.fieldffd4 = 0;
    let group = -1;
    for (let i = 0; i < 15; i++) {
      do { group++; } while (group < 15 && counts[group] > 0);
      slots[i] = group < 15 ? group : -1;
      if (group < 15) lnz.fieldffd4++;
    }
  }
  function construct(bytes, hook, argumentsAfterAllocation, fallback) {
    const allocated = pointer(call("allocateNativePetConstruction", bytes));
    if (nil(allocated)) return null;
    try {
      return pointer(world?.[hook] === undefined && fallback !== undefined
        ? fallback(allocated, ...argumentsAfterAllocation())
        : call(hook, allocated, ...argumentsAfterAllocation()));
    }
    catch (error) {
      if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocated);
      throw error;
    }
  }
  function loadWithSections(lnz, name, seed, reference, section) {
    record(lnz); pointer(reference);
    reference = nil(reference) ? null : record(reference);
    bind(lnz, reference);
    let chosenSeed = signed(seed);
    // JA after TEST is unsigned: negative signed DWORDs do NOT use rand.
    if (chosenSeed === 0) chosenSeed = Math.max(1, signed(call("nextNativeLnzSectionRandom")));
    const textSource = pointer(lnz.field8b4);
    const text = nil(textSource) ? null : pointer(call("getNativeLnzLoadingText", textSource));
    if (!nil(text)) bytes(text);
    // Port switch (native-bunny-looks.js): the seed a new bunny's adoption drew becomes its look (a coat code or a
    // classic look's seed), with no further random value. A seed that was given, and a pet with saved text, keep theirs.
    const libraries = pointer(lnz.field8b8);
    if (signed(seed) === 0 && nil(text) && world?.nativeBunnyLooks?.adoptionSeed) chosenSeed = signed(world.nativeBunnyLooks.adoptionSeed(bytes(name), chosenSeed, world, libraries) | 0);
    const status = world?.collectNativeLnzLoadingSections === undefined
      ? sections.reload(record(section), bytes(name), chosenSeed, libraries, text)
      : call("collectNativeLnzLoadingSections", section, name, chosenSeed, libraries, text);
    if (signed(status) !== 0) return;
    sections.populate(lnz, section);
    for (const [name, offset] of scalarDescriptors) {
      if (select(section, name)) readInteger(section, cell(lnz, key(offset)));
    }
    // Port switch (native-pigs-bunnies.js), the bunny's, for its breeding only: Bunny's BN.lnz has
    // its "[Num Ballz] 67" commented out and no master LnZ, so an offspring
    // appearance load without ball data (4c8260, XBallz null) keeps -1 and the
    // original would index ball -1; it gets the 67 base balls the file names.
    if (nativePigsBunniesOn(world).bunny && nil(reference) && signed(lnz.field8) === -1 && signed(lnz.field18) === 1) lnz.field8 = 67;
    for (const [name, offset, limit] of stringDescriptors) {
      if (select(section, name)) readString(section, lnz[key(offset)], limit);
    }
    const little = lnz.field33a8;
    if (little instanceof Uint8Array ? little[0] === 88 && little[1] === 0 : little === 88 && lnz.field33a9 === 0) {
      setByte(lnz, "field33a8", 0);
    }
    for (const [name, first, second] of pairDescriptors) {
      if (select(section, name)) {
        readInteger(section, cell(lnz, key(first)));
        readInteger(section, cell(lnz, key(second)));
      }
    }
    for (const [name, first, second] of [
      ["[Head Rotation Limits]", 0x35b0, 0x35b4], ["[Head Tilt Limits]", 0x35b8, 0x35bc],
    ]) {
      if (select(section, name)) readPair(section, cell(lnz, key(first)), cell(lnz, key(second)), 0);
    }
    if (select(section, "[No Texture Rotate]")) {
      if (!Array.isArray(lnz.field8dc) || lnz.field8dc.length < 512) fail("512 texture-rotation rows");
      for (let i = 0; i < 512; i++) setByte(record(lnz.field8dc[i]), "field4", 1);
      const target = {};
      if (readInteger(section, cell(target, "value"))) {
        if (target.value === -1) {
          // printf4098f0 is a verified RET; its diagnostic has no side effect.
          for (let i = 0; i < 512; i++) setByte(record(lnz.field8dc[i]), "field4", 0);
        } else {
          do {
            if (target.value < 0 || target.value >= 512) fail("in-bounds texture-rotation index");
            setByte(record(lnz.field8dc[target.value]), "field4", 0);
          } while (readInteger(section, cell(target, "value")));
        }
      }
    }
    const locals = {};
    const consume = index => {
      const descriptor = NATIVE_LNZ_LOADING_CONSUMERS[index];
      if (!select(section, descriptor.name)) return;
      if (world?.consumeNativeLnzLoadingSection === undefined && index === 0) {
        loadHeadShot(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 1) {
        readPair(section, cell(lnz, "field35c0"), cell(lnz, "field35c8"), 1);
        lnz.field35c0 = nativeDefinitionColor(signed(lnz.field35c0));
        lnz.field35c4 = lnz.field35c0;
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 2) {
        loadAddBall(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 3) {
        loadThinFat(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 4) {
        if (!(lnz.field35cc instanceof Uint8Array) || lnz.field35cc.length < 512) fail("512 omission bytes");
        lnz.field35cc.fill(0, 0, 512);
        const target = {};
        while (readInteger(section, target)) {
          if (target.value < 0 || target.value >= 512) fail("in-bounds omission index");
          lnz.field35cc[target.value] = 1;
        }
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 5) {
        loadMove(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 6) {
        loadProjectBall(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 7) {
        loadLinez(lnz, section, locals.lineThickness);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 8) {
        loadBallInfo(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 9) {
        loadColorOverride(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index >= 10 && index <= 12) {
        loadScalarOverride(lnz, section, descriptor);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 13) {
        loadAddBallOverride(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 14) {
        loadWhiskers(lnz, section);
      } else if (world?.consumeNativeLnzLoadingSection === undefined && index === 15) {
        loadPaintBallz(lnz, section, locals.paintParent);
      } else {
        call("consumeNativeLnzLoadingSection", lnz, section, descriptor, locals);
      }
    };
    consume(0);
    keyBalls(lnz, section);
    if (signed(lnz.field322c) < 0) lnz.field322c = Math.max(0, signed(lnz.field878));
    for (let i = 1; i <= 6; i++) consume(i);
    locals.lineThickness = 100;
    if (select(section, "[Default Linez Thickness]")) readInteger(section, cell(locals, "lineThickness"));
    for (let i = 7; i <= 14; i++) consume(i);
    const whiskers = array(lnz.field10014, 48);
    let whiskerIndex = 0;
    for (; whiskerIndex < 16; whiskerIndex++) {
      const i = whiskerIndex;
      const first = whiskers[i * 3], second = whiskers[i * 3 + 1];
      if (first === second) break;
      if (second < signed(lnz.field8)) {
        if (second < 0) fail("in-bounds whisker ball");
        whiskers[i * 3 + 2] = array(lnz.fieldd7d4, second + 1)[second];
      } else {
        const added = (second - lnz.field8) | 0;
        whiskers[i * 3 + 2] = array(lnz.field15110, added * 14 + 5)[added * 14 + 4];
      }
    }
    // 471c97..471d7b reuses the whisker loop's stack index as paint-parent
    // scratch. A failed first extraction retains this actual prior value.
    locals.paintParent = whiskerIndex;
    if (world?.updateNativeLnzLoadingBallGroups === undefined) updateNativeLnzBallGroups(lnz);
    else call("updateNativeLnzLoadingBallGroups", lnz);
    loadBallTypes(lnz, section);
    consume(15);
    lnz.field3218 = construct(0x218, "constructNativeLnzLoadingClothing", () => [section, signed(lnz.field18)], clothing.construct);
    if (select(section, "[Adjust Clothing]")) {
      lnz.field3210 = construct(0x1b0, "constructNativeLnzLoadingAdjustment", () => [section], constructAdjustment);
    }
    if (world?.loadNativeLnzLoadingAuxiliary === undefined) furLifecycle.load(cell(lnz, "field3214"), lnz, section);
    else call("loadNativeLnzLoadingAuxiliary", cell(lnz, "field3214"), lnz, section);
    const addedCount = signed(lnz.fieldc);
    if (addedCount > 0) {
      if (world?.copyNativeLnzLoadingAddedBalls === undefined) addedBalls.copy(lnz, 0, addedCount);
      else call("copyNativeLnzLoadingAddedBalls", lnz, 0, addedCount);
    }
    else lnz.field1510c = 0;
    availableGroups(lnz);
    const outlines = array(lnz.fieldd7d4, 512), alternate = array(lnz.fielddfd4, 512);
    for (let i = 0; i < 512; i++) alternate[i] = outlines[i];
    const auxiliary = pointer(lnz.field3214);
    lnz.horseHairSpec = parseHorseHairFromLnzCollection(section);
    setByte(lnz, "field4", 1);
    if (!nil(auxiliary)) {
      if (world?.finishNativeLnzLoadingAuxiliary === undefined) createNativeLnzFurFinish(world).finish(auxiliary);
      else call("finishNativeLnzLoadingAuxiliary", auxiliary);
    }
  }
  function load(lnz, name, reference, seed) {
    construction.reset(lnz);
    loadWithSections(lnz, name, seed, reference, lnz.field8b0);
  }
  return {
    load, loadWithSections, readInteger, readPair, readString, loadHeadShot, loadThinFat,
    loadMove, loadProjectBall, loadWhiskers, loadScalarOverride, loadBallTypes, availableGroups,
    loadAddBall, loadAddBallOverride, loadBallInfo, loadColorOverride, loadLinez, loadPaintBallz,
  };
}
