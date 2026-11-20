import test from "node:test";
import assert from "node:assert/strict";
import { createNativeBallzAppearance, createNativeBallzAppearanceOverride } from "../../web/petz/native-ballz-appearance.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_LINK_VTABLE, NATIVE_TEXTURE_VTABLE } from "../../web/petz/native-texture-ownership.js";
import { nativeLnzClothingPointerView } from "../../web/petz/native-lnz-clothing-construction.js";

function fixture() {
  const events = [], actor = {};
  const lnz = { field8: 0, fieldc: 0, field3218: null, field35c0: 9, field35c4: 27,
    fieldd7d4: new Int32Array(512).fill(8), fielddfd4: new Int32Array(512).fill(42),
    field8cc: { field0: [], field4: 0, field8: 0 } };
  const node = { field184: lnz, field78e9: new Uint8Array(512).fill(7), field7aec: new Int32Array(15).fill(4), field10dc: [] };
  node.fieldc = node;
  const override = createNativeBallzAppearanceOverride(new Uint8Array(0xa44));
  override.field4 = -1;
  const world = { loadAppearanceTextures(a, n, flag) { assert.equal(a, actor); assert.equal(n, node); assert.equal(flag, false); events.push("textures"); } };
  return { actor, node, lnz, override, world, events, api: createNativeBallzAppearance(actor, world) };
}
function texture(flag, color) {
  const t = createNativeTextureStorage(new Uint8Array(0x144));
  t.field0 = NATIVE_TEXTURE_VTABLE; t.field11c = flag; t.field120 = color; t.field124 = null;
  Object.assign(t.field128, { field0: NATIVE_TEXTURE_LINK_VTABLE, fieldc: null });
  t.field128.field4 = t.field128; t.field128.field8 = t.field128;
  return t;
}

test("inactive override restores own colors, descending category defaults and textures", () => {
  const f = fixture();
  f.api.adjust(f.node, f.override);
  assert.ok(f.node.field78e9.every(x => x === 0));
  assert.ok(f.node.field7aec.every(x => x === -1));
  assert.ok(f.lnz.fieldd7d4.every(x => x === 42)); assert.equal(f.lnz.field35c0, 27);
  assert.deepEqual(f.events, ["textures"]);
});

test("active override uses root colors but reset uses own LnZ and preserves inactive cells", () => {
  const f = fixture(), root = { ...f.lnz, fieldd7d4: new Int32Array(512).fill(73), field35c4: 88 };
  f.node.fieldc = { field184: root };
  f.override.field0 = 1; f.override.field8[4] = 255; f.override.field244[4] = -7;
  f.override.field208[14] = 101;
  f.api.adjust(f.node, f.override);
  assert.equal(f.lnz.fieldd7d4[4], 42); assert.equal(root.fieldd7d4[4], -7);
  assert.equal(root.fieldd7d4[3], 73); assert.equal(root.field35c0, 88);
  assert.equal(f.node.field7aec[14], 101); assert.equal(f.node.field78e9[4], 255);
});

test("mode byte suppresses active override without suppressing reset", () => {
  const f = fixture(); f.override.field0 = 1; f.override.field1 = 2; f.override.field4 = 90;
  f.api.adjust(f.node, f.override); assert.equal(f.lnz.field35c0, 27);
});

test("actual unaligned override backing aliases all fields and leaves padding unchanged", () => {
  const bytes = new Uint8Array(0xa45).fill(0x7d), value = createNativeBallzAppearanceOverride(bytes.subarray(1));
  value.field0 = 1; value.field1 = 2; value.field4 = -5; value.field208[14] = -99; value.field244[511] = 123;
  const view = new DataView(bytes.buffer, 1);
  assert.equal(view.getInt32(0x240, true), -99); assert.equal(view.getInt32(0xa40, true), 123);
  view.setInt32(4, 313, true); assert.equal(value.field4, 313);
  assert.deepEqual([...bytes.subarray(3, 5)], [0x7d, 0x7d]);
});

test("two scopes reread roots and restore captured owners in original order", () => {
  const f = fixture(), first = { id: "first" }, second = { id: "second" }, one = {}, two = {};
  const newer = { ...f.lnz, field3218: second };
  f.lnz.field3218 = first;
  f.world.takeOffAllClothing = (a, c) => {
    f.events.push(["detach", c]); if (c === first) { f.node.fieldc = { field184: newer }; return one; } return two;
  };
  f.world.putOnAllClothing = (a, c, n, flag) => { assert.equal(flag, false); f.events.push(["attach", c, n]); };
  f.api.adjust(f.node, f.override);
  assert.deepEqual(f.events, [["detach", first], ["detach", second], "textures", ["attach", second, two], ["attach", first, one]]);
});

test("native failure restores inner then outer while host failure preserves exact prefix", () => {
  for (const native of [true, false]) {
    const f = fixture(), c = {}, n = {}, error = new Error("textures"); if (native) error.nativeCode = 7;
    f.lnz.field3218 = c; let sequence = 0;
    f.world.takeOffAllClothing = () => { f.events.push("detach"); return ++sequence; };
    f.world.putOnAllClothing = (a, c, n) => f.events.push(["restore", n]);
    f.world.loadAppearanceTextures = () => { throw error; };
    assert.throws(() => f.api.adjust(f.node, f.override), e => e === error);
    assert.deepEqual(f.events, native ? ["detach", "detach", ["restore", 2], ["restore", 1]] : ["detach", "detach"]);
    assert.equal(f.lnz.field35c0, 27);
  }
});

test("failed second detach restores only completed outer scope", () => {
  const f = fixture(), error = Object.assign(new Error("detach"), { nativeCode: 8 });
  f.lnz.field3218 = {}; let count = 0;
  f.world.takeOffAllClothing = () => { if (++count === 2) throw error; return f.node; };
  f.world.putOnAllClothing = () => f.events.push("restore");
  assert.throws(() => f.api.adjust(f.node, f.override), e => e === error);
  assert.deepEqual(f.events, ["restore"]); assert.equal(f.lnz.field35c0, 9);
});

test("failed inner restoration is not repeated, but outer restoration runs", () => {
  const f = fixture(), error = Object.assign(new Error("restore"), { nativeCode: 8 });
  f.lnz.field3218 = {}; let count = 0;
  f.world.takeOffAllClothing = () => ++count;
  f.world.putOnAllClothing = (a, c, n) => { f.events.push(n); if (n === 2) throw error; };
  assert.throws(() => f.api.adjust(f.node, f.override), e => e === error);
  assert.deepEqual(f.events, ["textures", 2, 1]);
});

test("masked texture replacement clones first own texture, preserves protected textures and live bounds", () => {
  const f = fixture(), first = texture(1, 9), old = texture(0, 2), protectedTexture = texture(1, -1);
  f.lnz.field8 = 2; f.lnz.field8cc = { field0: [first], field4: 1, field8: 1 };
  f.node.field10dc = [old, protectedTexture]; f.override.field0 = 1; f.override.field8.fill(1);
  f.world.allocateNativePetConstruction = n => { assert.equal(n, 0x144); return createNativeTextureStorage(new Uint8Array(n)); };
  f.world.freeNativePetConstruction = value => f.events.push(["free", value]);
  f.api.adjust(f.node, f.override);
  assert.notEqual(f.node.field10dc[0], first); assert.equal(f.node.field10dc[0].field120, 9);
  assert.equal(f.node.field10dc[1], protectedTexture);
  assert.ok(f.events.some(e => Array.isArray(e) && e[0] === "free" && e[1] === old));
});

test("real texture reload and empty clothing defaults complete without callback success stubs", () => {
  const f = fixture(); delete f.world.loadAppearanceTextures;
  f.lnz.field3218 = { field0: null, field4: 0, fieldc: null, field10: 0, field18: new Uint8Array(512).fill(9) };
  f.node.field10e0 = 0; f.node.field10e4 = 0;
  f.api.adjust(f.node, f.override);
  assert.ok(f.lnz.field3218.field18.every(x => x === 0)); assert.equal(f.lnz.field35c0, 27);
});

test("raw vector owners remain published while appearance replaces live texture pointer views", () => {
  const f = fixture(), input = new Uint8Array(4), output = new Uint8Array(4), source = texture(1, 77);
  const old = texture(0, 9); nativeLnzClothingPointerView(input)[0] = source; nativeLnzClothingPointerView(output)[0] = old;
  f.lnz.field8 = 1; f.lnz.field8cc = { field0: input, field4: 1, field8: 1 }; f.node.field10dc = output;
  f.override.field0 = 1; f.override.field8[0] = 1;
  f.world.allocateNativePetConstruction = size => createNativeTextureStorage(new Uint8Array(size));
  f.world.freeNativePetConstruction = value => f.events.push(value);
  f.api.adjust(f.node, f.override);
  assert.equal(f.node.field10dc, output); assert.equal(f.lnz.field8cc.field0, input);
  assert.equal(nativeLnzClothingPointerView(output)[0].field120, 77); assert.ok(f.events.includes(old));
});

test("clone native failure frees allocation and restores outer scope after completed inner scope", () => {
  const f = fixture(), source = texture(1, 7), allocation = createNativeTextureStorage(new Uint8Array(0x144));
  const boom = Object.assign(new Error("clone library"), { nativeCode: 9 });
  f.lnz.field3218 = {}; f.lnz.field8 = 1; f.lnz.field8cc = { field0: [source], field4: 1, field8: 1 };
  source.field124 = {}; f.node.field10dc = [texture(0, 1)]; f.override.field0 = 1; f.override.field8[0] = 1;
  let n = 0; f.world.takeOffAllClothing = () => ++n;
  f.world.putOnAllClothing = (a, c, bound) => f.events.push(["restore", bound]);
  f.world.allocateNativePetConstruction = () => allocation;
  f.world.freeNativePetConstruction = value => f.events.push(["free", value]);
  f.world.getRawMemoryLibrary = () => { throw boom; };
  assert.throws(() => f.api.adjust(f.node, f.override), error => error === boom);
  assert.deepEqual(f.events.filter(e => Array.isArray(e) && e[0] === "restore"), [["restore", 2], ["restore", 1]]);
  assert.equal(f.events.filter(e => Array.isArray(e) && e[0] === "free" && e[1] === allocation).length, 1);
  assert.equal(f.node.field10dc[0], null);
});

test('capture saves live root appearance and preserves override padding',()=>{const f=fixture(),bytes=new Uint8Array(0xa44).fill(0x5a),root={...f.lnz,field35c0:314,fieldd7d4:new Int32Array(512).fill(-93)};f.node.fieldc={field184:root};f.api.capture(f.node,bytes);const saved=createNativeBallzAppearanceOverride(bytes);assert.equal(saved.field0,1);assert.equal(saved.field1,0);assert.equal(saved.field4,314);assert.ok(saved.field8.every(x=>x===7));assert.ok(saved.field208.every(x=>x===4));assert.ok(saved.field244.every(x=>x===-93));assert.deepEqual([...bytes.subarray(2,4)],[0x5a,0x5a]);});
test('capture restores captured clothing owner after reading live replacement root',()=>{const f=fixture(),clothing={},bound={},next={...f.lnz,field35c0:73};f.lnz.field3218=clothing;f.world.takeOffAllClothing=()=>{f.node.fieldc={field184:next};return bound;};f.world.putOnAllClothing=(actor,c,node,flag)=>{assert.equal(c,clothing);assert.equal(node,bound);assert.equal(flag,false);f.events.push('restored');};f.api.capture(f.node,f.override);assert.equal(f.override.field4,73);assert.deepEqual(f.events,['restored']);});
