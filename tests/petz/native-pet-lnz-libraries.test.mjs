import test from "node:test";
import assert from "node:assert/strict";
import { NATIVE_SPECIAL_AREA_TABLES } from "../../web/petz/native-special-area-construction.js";
import { NATIVE_DOWNLOAD_AREA_TABLES } from "../../web/petz/native-download-area-construction.js";
import { createNativePetLnzLibraries } from "../../web/petz/native-pet-lnz-libraries.js";
import { createNativeResourceLibrary, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE } from "../../web/petz/native-resource-library.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
function fixture(rows = []) {
  const actor = {}, events = [], state = { code: 0, parameter: "" };
  const descriptors = { fielddc8: null, fielddcc: { field0: rows, field4: rows.length, field8: rows.length } };
  const world = {
    allocateNativeResourceLibraryObject(size) { events.push(["object", size]); return {}; },
    allocateNativeResourceLibraryPointers(size) { events.push(["pointers", size]); return Array(size / 4); },
    freeNativeResourceLibraryObject(value) { events.push(["freeObject", value]); },
    freeNativeResourceLibraryPointers(value) { events.push(["freePointers", value]); },
    queueNativeResourceLibraryModule(value) { events.push(["queue", value]); },
    allocateNativePetConstruction(size) { events.push(["bytes", size]); return new Uint8Array(size); },
    freeNativePetConstruction(value) { events.push(["freeBytes", value]); },
    findPetLnzBreedResource(owner, id) { assert.equal(this, world); assert.equal(owner, actor); events.push(["find", id]); return null; },
    loadPetLnzBreedResource(owner, kind, path, flag) { assert.equal(owner, actor); events.push(["load", kind, path, flag]); return { field4: source }; },
    castPetLnzBreedSprite(owner, value) { events.push(["cast", value]); return value; },
    deletePetLnzBreedSprite(owner, value, flags) { events.push(["deleteSprite", value, flags]); },
    getScriptCallbackGlobals(owner) { assert.equal(owner, actor); events.push(["shell"]); return { flag2b: 1 }; },
    getPetLnzFallbackLibrary(owner) { assert.equal(owner, actor); events.push(["fallback"]); return null; },
    getRawMemoryErrorState() { return state; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  const source = createNativeResourceLibrary(world).constructSmall({}, "breed", null);
  return { actor, events, state, descriptors, world, source, api: createNativePetLnzLibraries(actor, world) };
}
test("direct module branch deletes old library, clones into Large and double-queries shell", () => {
  const f = fixture();
  f.descriptors.fielddc8 = createNativeResourceLibrary(f.world).constructSmall({}, "old", null);
  const result = f.api.prepare(f.descriptors, f.source);
  assert.equal(result, f.descriptors.fielddc8);
  assert.equal(result.field0, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE);
  assert.deepEqual(result.field10.slice(0, result.field14), ["breed", null]);
  assert.equal(result.field8, 1);
  assert.notEqual(result.field4[0], f.source);
  assert.deepEqual(f.events.map(e => e[0]), ["queue", "freeObject", "object", "pointers", "pointers", "object", "shell", "shell"]);
});
test("zero rows and null module still allocate/free temporary string and construct empty Large", () => {
  const f = fixture();
  const result = f.api.prepare(f.descriptors, null);
  assert.deepEqual(result.field10.slice(0, result.field14), [null]);
  assert.equal(result.field8, 0);
  assert.deepEqual(f.events.map(e => e[0]), ["bytes", "freeBytes", "object", "pointers", "pointers", "shell", "shell"]);
});
test("multiple rows load each breed, preserve module order and destroy temporary sprites", () => {
  const f = fixture([{ field0: 0x1234, field4: bytes("first") }, { field0: 2, field4: bytes("second") }]);
  f.world.findPetLnzBreedResource = (owner, id) => { f.events.push(["find", id]); return { field202: bytes(String(id)) }; };
  const result = f.api.prepare(f.descriptors, f.source);
  assert.deepEqual(result.field10.slice(0, result.field14), ["breed", "breed", null]);
  assert.equal(result.field8, 2);
  assert.equal(f.events.filter(e => e[0] === "deleteSprite").length, 2);
  assert.deepEqual(f.events.filter(e => e[0] === "find").map(e => e[1]), [0x1234, 2]);
});
test("missing breeds preserve native first-only separator and continue acquisition after failure", () => {
  const f = fixture([1, 2, 3].map(id => ({ field0: id, field4: bytes(String(id)) })));
  f.world.findPetLnzBreedResource = (owner, id) => id === 2 ? { field202: bytes("available") } : null;
  assert.throws(() => f.api.prepare(f.descriptors, null), error => error.nativeCode === 0x46 && error.parameter === ", 13");
  assert.equal(f.descriptors.fielddc8, null);
  assert.equal(f.events.filter(e => e[0] === "deleteSprite").length, 1);
  assert.equal(f.events.some(e => e[0] === "object"), false);
  assert.equal(f.events.at(-1)[0], "freeBytes");
  assert.deepEqual(f.events.find(e => e[0] === "diagnostic"), ["diagnostic", 0x63ac58, 0x649248, 0xd8, 0x46]);
});
test("fallback is appended only when first shell is null or second flag is zero", () => {
  const f = fixture();
  f.world.getScriptCallbackGlobals = () => { f.events.push(["shell"]); return null; };
  f.world.getPetLnzFallbackLibrary = () => f.source;
  const result = f.api.prepare(f.descriptors, null);
  assert.deepEqual(result.field10.slice(0, result.field14), ["breed", null]);
  assert.equal(f.events.filter(e => e[0] === "shell").length, 1);
});
test("reached service errors preserve old destruction and fail without fake success", () => {
  const f = fixture();
  f.descriptors.fielddc8 = f.source;
  delete f.world.allocateNativeResourceLibraryObject;
  assert.throws(() => f.api.prepare(f.descriptors, f.source), /allocateNativeResourceLibraryObject/);
  assert.equal(f.descriptors.fielddc8, null);
  assert.equal(f.events.some(e => e[0] === "shell"), false);
});
test("native construction failure unwinds pointer vectors and allocated object; contract errors do not", () => {
  for (const native of [true, false]) {
    const f = fixture();
    const error = new Error("allocation failed");
    if (native) error.nativeCode = 7;
    let n = 0;
    f.world.allocateNativeResourceLibraryPointers = size => { if (++n === 2) throw error; return Array(size / 4); };
    assert.throws(() => f.api.prepare(f.descriptors, f.source), error);
    assert.equal(f.events.some(e => e[0] === "freePointers"), native);
    assert.equal(f.events.some(e => e[0] === "freeObject"), native);
  }
});
test("Promise service results fail synchronously at the reached boundary", () => {
  const f = fixture();
  f.world.getScriptCallbackGlobals = () => Promise.resolve(null);
  assert.throws(() => f.api.prepare(f.descriptors, f.source), /synchronous getScriptCallbackGlobals/);
  assert.equal(f.descriptors.fielddc8.field0, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE);
});
test("live row count is reread after sprite destruction and signed WORD ids retain their bits", () => {
  const f = fixture([{ field0: -1, field4: bytes("first") }, { field0: 2, field4: bytes("second") }]);
  f.world.findPetLnzBreedResource = (owner, id) => { f.events.push(["find", id]); return { field202: bytes("breed") }; };
  f.world.deletePetLnzBreedSprite = () => { f.descriptors.fielddcc.field4 = 1; };
  const result = f.api.prepare(f.descriptors, null);
  assert.deepEqual(f.events.filter(e => e[0] === "find"), [["find", 65535]]);
  assert.equal(result.field8, 1);
});
test("native add captures target before fallback callback mutates descriptor owner", () => {
  const f = fixture();
  let original;
  const replacement = {};
  f.world.getScriptCallbackGlobals = () => null;
  f.world.getPetLnzFallbackLibrary = () => {
    original = f.descriptors.fielddc8;
    f.descriptors.fielddc8 = replacement;
    return f.source;
  };
  assert.equal(f.api.prepare(f.descriptors, null), replacement);
  assert.equal(original.field8, 1);
  assert.deepEqual(original.field10.slice(0, original.field14), ["breed", null]);
});
test("constructor source is captured before its pointer allocator changes sprite.field4", () => {
  const f = fixture([{ field0: 1, field4: bytes("breed") }]);
  const second = createNativeResourceLibrary(f.world).constructSmall({}, "second", null);
  const sprite = { field4: f.source };
  f.world.findPetLnzBreedResource = () => ({ field202: bytes("breed") });
  f.world.loadPetLnzBreedResource = () => sprite;
  f.world.allocateNativeResourceLibraryPointers = size => { sprite.field4 = second; return Array(size / 4); };
  const result = f.api.prepare(f.descriptors, null);
  assert.deepEqual(result.field10.slice(0, result.field14), ["breed", null]);
});
test("a later missing breed destroys previously accumulated library and frees its two vectors", () => {
  const f = fixture([1, 2].map(id => ({ field0: id, field4: bytes(String(id)) })));
  f.world.findPetLnzBreedResource = (owner, id) => id === 1 ? { field202: bytes("breed") } : null;
  assert.throws(() => f.api.prepare(f.descriptors, null), error => error.nativeCode === 0x46);
  assert.equal(f.descriptors.fielddc8, null);
  assert.equal(f.events.filter(e => e[0] === "freePointers").length, 2);
  assert.equal(f.events.filter(e => e[0] === "freeObject").length, 2);
  assert.equal(f.events.some(e => e[0] === "queue"), false); // source still owns its module
});
test("five breed libraries grow both vectors without losing ordered handles or shared ownership", () => {
  const f = fixture([1, 2, 3, 4, 5].map(id => ({ field0: id, field4: bytes(String(id)) })));
  f.world.findPetLnzBreedResource = () => ({ field202: bytes("breed") });
  const result = f.api.prepare(f.descriptors, null);
  assert.equal(result.field8, 5);
  assert.equal(result.fieldc, 8);
  assert.equal(result.field18, 10);
  assert.deepEqual(result.field10.slice(0, result.field14), ["breed", "breed", "breed", "breed", "breed", null]);
  createNativeResourceLibrary(f.world).deleteLibrary(result, 1);
  assert.equal(f.events.some(e => e[0] === "queue"), false);
  createNativeResourceLibrary(f.world).deleteLibrary(f.source, 1);
  assert.deepEqual(f.events.filter(e => e[0] === "queue"), [["queue", "breed"]]);
});
test("native null object allocation skips source dereference and may return null in restricted shell", () => {
  const f = fixture();
  f.world.allocateNativeResourceLibraryObject = () => null;
  assert.equal(f.api.prepare(f.descriptors, f.source), null);
  assert.equal(f.events.some(e => e[0] === "pointers"), false);
});
test("long missing text stops at the actual native overflow-copy boundary", () => {
  const f = fixture([{ field0: 1, field4: bytes("x".repeat(1023)) }]);
  assert.throws(() => f.api.prepare(f.descriptors, null), /copyPetLnzLibraryErrorParameter/);
  assert.equal(f.state.code, 0);
  assert.equal(f.events.some(e => e[0] === "diagnostic"), false);
});
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
test('canonical Family Room contributes its actual area library in writable mode',()=>{const f=fixture(),areaLibrary=createNativeResourceLibrary(f.world).constructSmall({},'family',null),table=nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root;delete f.world.getPetLnzFallbackLibrary;f.world.getScriptCallbackGlobals=()=>({flag2b:0});f.world.global66a820={field0:table,fieldaec:areaLibrary};const result=f.api.prepare(f.descriptors,f.source);assert.equal(result.field8,2);assert.equal(result.field4[1].field10,'family');assert.notEqual(result.field4[1],areaLibrary);});

import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
test('descriptor preparation reads real shared eight-byte rows including interior backing and live string pointers',()=>{
 for(const offset of [0,12]){const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),base=heap.hostServices.allocateNativePetConstruction(offset+8),rows=heap.bytes(base,offset,8),name=heap.hostServices.allocateNativePetConstruction(6);name.set(bytes('breed'));new DataView(rows.buffer,rows.byteOffset,8).setUint16(0,0x8123,true);heap.writePointer(base,offset+4,name);f.descriptors.fielddcc={field0:rows,field4:1,field8:1};f.world.findPetLnzBreedResource=(_a,id)=>{assert.equal(id,0x8123);return{field202:bytes('breed.cat')};};const result=f.api.prepare(f.descriptors,null);assert.equal(result.field8,1);assert.ok(f.events.some(e=>e[0]==='load'));assert.ok(f.events.some(e=>e[0]==='deleteSprite'));}
});
import {nativeAdoptionAreaTables} from '../../web/petz/native-download-area-construction.js';
test('canonical Adoption Center contributes its DownloadArea library through ENV slot a8',()=>{const f=fixture(),areaLibrary=createNativeResourceLibrary(f.world).constructSmall({},'adoption',null),table=nativeAdoptionAreaTables({container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'}).root;delete f.world.getPetLnzFallbackLibrary;f.world.getScriptCallbackGlobals=()=>({flag2b:0});f.world.global66a820={field0:table,fieldaec:areaLibrary};const result=f.api.prepare(f.descriptors,f.source);assert.equal(result.field8,2);assert.equal(result.field4[1].field10,'adoption');assert.notEqual(result.field4[1],areaLibrary);});
// A pet built while the player is in a custom playscene: the Editor Area's +a8 is the import thunk 1001a840 to
// DownloadArea::GetAreaLibraryList 4afe80 (+aec).
test('a custom playscene contributes its DownloadArea library through the Editor Area slot a8',async()=>{const {nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js');
 const f=fixture(),areaLibrary=createNativeResourceLibrary(f.world).constructSmall({},'playscene',null),table=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;delete f.world.getPetLnzFallbackLibrary;f.world.getScriptCallbackGlobals=()=>({flag2b:0});f.world.global66a820={field0:table,fieldaec:areaLibrary};
 const result=f.api.prepare(f.descriptors,f.source);assert.equal(result.field8,2);assert.equal(result.field4[1].field10,'playscene');});

for (const [name, table] of [
  ["Desktop", NATIVE_SPECIAL_AREA_TABLES.transitory],
  ["Fullscreen", NATIVE_SPECIAL_AREA_TABLES.fullscreen],
  ["Screen Saver", NATIVE_SPECIAL_AREA_TABLES.screenSaver],
]) {
  test(`pet LNZ preparation in ${name} keeps the breed library and reads no area library`, () => {
    const f = fixture();
    delete f.world.getPetLnzFallbackLibrary;
    f.world.getScriptCallbackGlobals = () => ({ flag2b: 0 });
    f.world.global66a820 = {
      field0: table,
      get fieldaec() { assert.fail("This scene returns null from its area-library virtual"); },
    };
    const result = f.api.prepare(f.descriptors, f.source);
    assert.equal(result.field8, 1);
    assert.deepEqual(result.field10.slice(0, result.field14), ["breed", null]);
  });
}

test("pet LNZ preparation in the base DownloadArea appends a clone of its library", () => {
  const f = fixture();
  const areaLibrary = createNativeResourceLibrary(f.world).constructSmall({}, "area", null);
  delete f.world.getPetLnzFallbackLibrary;
  f.world.getScriptCallbackGlobals = () => ({ flag2b: 0 });
  f.world.global66a820 = { field0: NATIVE_DOWNLOAD_AREA_TABLES.root, fieldaec: areaLibrary };
  const result = f.api.prepare(f.descriptors, f.source);
  assert.equal(result.field8, 2);
  assert.deepEqual(result.field10.slice(0, result.field14), ["breed", "area", null]);
  assert.notEqual(result.field4[1], areaLibrary);
});
