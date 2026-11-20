import test from "node:test";
import assert from "node:assert/strict";
import { createNativeGoalTokens } from "../../web/petz/native-petting-cleanup.js";
import { createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";

function fixture() {
  const make = name => {
    const head = {}; head.field4 = head; head.field8 = head;
    return { name, head, field130: { field4: 0x90 } };
  };
  const a = make("A"), b = make("B"), events = [];
  const world = {
    resolveReferenceLinkHead(target, offset) {
      assert.equal(offset, 0x1c0); events.push(target.name); return target.head;
    },
  };
  const links = createNativeReferenceLink(world);
  const ref = target => {
    const value = { field0: NATIVE_SPRITE_REFERENCE_LINK_VTABLE, fieldc: null };
    value.field4 = value; value.field8 = value; links.assign(value, target); return value;
  };
  return { a, b, events, world, ref, api: createNativeGoalTokens({}, world) };
}
function ring(head) {
  const result = [];
  for (let value = head.field4; value !== head; value = value.field4) {
    assert.ok(result.length < 20, "circular ring returns to its head");
    assert.equal(value.field4.field8, value);
    assert.equal(value.field8.field4, value);
    result.push(value);
  }
  return result;
}
test("parameterized GoalToken preserves both nested by-value reference lifetimes and priority", () => {
  const f = fixture(), first = f.ref(f.a), second = f.ref(f.b);
  const token = { field8: {}, field18: {}, field40: {}, flag139: 71 };
  const reference = token.field8, plan = token.field40;
  f.events.length = 0;
  assert.equal(f.api.constructParameterizedGoal(token, 95, 99, first, second, -1, 12, 13), token);
  assert.deepEqual(f.events, ["B", "A", "B", "A", "A", "B"]);
  assert.equal(token.field8, reference); assert.equal(token.field40, plan);
  assert.equal(token.field4, 95); assert.equal(token.field38, 99);
  assert.deepEqual([token.field28, token.field2c, token.field30], [-1, 12, 13]);
  assert.equal(token.field0.address, 0x5b8830); assert.equal(plan.field0.address, 0x5b8824);
  assert.equal(plan.field4, -1); assert.equal(plan.field38, -1);
  assert.equal(token.flag138, 0); assert.equal(token.flag139, 71);
  assert.deepEqual(ring(f.a.head), [token.field8]); assert.deepEqual(ring(f.b.head), [token.field18]);
  assert.equal(first.fieldc, f.a); assert.equal(second.fieldc, f.b);
  assert.notEqual(first.field4, first, "inlined retirement does not rewrite dying argument storage");
  assert.equal(first.field0, NATIVE_SPRITE_REFERENCE_LINK_VTABLE);
});
test("both arguments may refer to the same sprite without losing either goal reference", () => {
  const f = fixture(), first = f.ref(f.a), second = f.ref(f.a), token = {};
  f.api.constructParameterizedGoal(token, 7, -20, first, second, 1, 2, 3);
  assert.deepEqual(ring(f.a.head), [token.field18, token.field8]);
  assert.equal(token.field38, -20);
});
test("null arguments need no reference resolver and retain original PlanToken defaults", () => {
  const f = fixture(), first = f.ref(null), second = f.ref(null), token = {};
  delete f.world.resolveReferenceLinkHead;
  f.api.constructParameterizedGoal(token, 95, 99, first, second, -1, -1, -1);
  for (const ref of [token.field8, token.field18, token.field40.field8,
    token.field40.field18, token.field40.fieldc0, token.field40.fieldd0, token.field40.fielde4]) {
    assert.equal(ref.fieldc, null); assert.equal(ref.field4, ref); assert.equal(ref.field8, ref);
  }
  assert.equal(token.field40.fielde0, -1);
});
test("parameterized construction captures Plan vtable before Goal field side effects", () => {
  const f = fixture(), token = {}, first = f.ref(null), second = f.ref(null);
  Object.defineProperty(token, "field134", { set() { token.field40.field0 = { address: 1 }; } });
  f.api.constructParameterizedGoal(token, 95, 99, first, second, -1, -1, -1);
  assert.equal(token.field40.field0.address, 1);
  assert.equal(token.field40.field4, -1);
  assert.equal(token.field38, 99);
});
test("failed reached linking does not fake successful construction or retire caller arguments", () => {
  const f = fixture(), first = f.ref(f.a), second = f.ref(f.b), token = {};
  delete f.world.resolveReferenceLinkHead;
  assert.throws(() => f.api.constructParameterizedGoal(token, 95, 99, first, second, -1, -1, -1),
    /resolveReferenceLinkHead/);
  assert.deepEqual(ring(f.a.head), [first]); assert.deepEqual(ring(f.b.head), [second]);
  assert.equal(token.field4, undefined);
});
test("invalid signed parameters fail at their first reached store", () => {
  const f = fixture(), token = {}, first = f.ref(null), second = f.ref(null);
  assert.throws(() => f.api.constructParameterizedGoal(token, 95, 99, first, second, 7, 0.5, -1),
    /signed field2c/);
  assert.equal(token.field4, 95); assert.equal(token.field28, 7);
  assert.equal(token.field40, undefined);
});
