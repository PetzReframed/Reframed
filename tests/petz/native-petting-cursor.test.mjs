import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import test from "node:test";
import assert from "node:assert/strict";
import { createNativePettingCursor, NATIVE_PETTING_CURSOR_COMMANDS as commands }
  from "../../web/petz/native-petting-cursor.js";

function fixture() {
  const actor = {}, cursor = { execution: { flag18: 0 } }, events = [];
  const stack = { words: Array(4096).fill(-999), field90: 0, field98: 0 };
  const manager = { field4: 0, field120: -1, field124: stack, commandLengths: commands.map(row => row.length),
    commandTransitions: commands.map(row => [row[0], row.at(-1)]),
    field128: 0, field130: -1, field12c: 0, field134: 2, field138: 0, field11c: -100 };
  const world = {
    getCursorSprite(a) { assert.equal(a, actor); events.push("cursor"); return cursor; },
    getPettingHeldSprite(a) { assert.equal(a, actor); events.push("held"); return null; },
    getPettingCursorManager(a) { assert.equal(a, actor); events.push("manager"); return manager; },
    nextRandom() { assert.equal(this, world); events.push("rand"); return 12; },
    applyPettingCursorFrame(a, m, frame) {
      assert.equal(a, actor); assert.equal(m, manager);
      events.push(["frame", frame, stack.field98, manager.field11c, manager.field138]);
    },
  };
  const api = createNativePettingCursor(actor, world);
  return { actor, cursor, events, stack, manager, world, api };
}
const words = f => f.stack.words.slice(0, f.stack.field90);
const frames = (...indices) => indices.flatMap(index => commands[index].slice(1));

test("suppression uses the held object, two singleton reads, and exact adjective 6", () => {
  const f = fixture(), held = {};
  assert.equal(f.api.isPettingCursorFeedbackSuppressed(), false);
  assert.deepEqual(f.events, ["cursor", "cursor", "held"]);
  f.world.getPettingHeldSprite = () => held;
  for (const kind of [0, 5, 6, 7]) {
    f.world.getPettingHeldType = (a, target, index) => {
      assert.equal(a, f.actor); assert.equal(target, held); assert.equal(index, 2); return kind;
    };
    assert.equal(f.api.isPettingCursorFeedbackSuppressed(), kind === 6);
  }
  delete f.world.getPettingHeldType;
  assert.throws(() => f.api.isPettingCursorFeedbackSuppressed(), /getPettingHeldType/);
});

test("changed singleton reaches original attachment virtual branches with byte booleans", () => {
  const f = fixture(), other = {}, held = {};
  let calls = 0;
  f.world.getCursorSprite = () => calls++ % 2 === 0 ? f.cursor : other;
  f.world.isPettingAttachmentCarrier = (a, target) => {
    assert.equal(target, f.cursor); f.events.push("carrier"); return 256;
  };
  f.world.isPettingAttachmentContainer = () => { f.events.push("container"); return 1; };
  f.world.getPettingSpriteAttachment = (a, target) => {
    assert.equal(target, f.cursor); f.events.push("attachment"); return held;
  };
  f.world.getPettingHeldType = () => 6;
  assert.equal(f.api.isPettingCursorFeedbackSuppressed(), true);
  assert.deepEqual(f.events, ["carrier", "container", "attachment"]);
  f.events.length = 0;
  f.world.isPettingAttachmentCarrier = () => 1;
  assert.equal(f.api.isPettingCursorFeedbackSuppressed(), true);
  assert.deepEqual(f.events, ["attachment"]);
  f.world.isPettingAttachmentCarrier = () => 0;
  f.world.isPettingAttachmentContainer = () => 0;
  delete f.world.getPettingSpriteAttachment;
  assert.equal(f.api.isPettingCursorFeedbackSuppressed(), false);
});

test("native first matching direct, two-edge and three-edge transitions", () => {
  for (const [source, target, expected] of [
    [0, 2, [8]], [5, 2, [1, 8]], [5, 3, [1, 8, 12]], [3, 7, [13, 9, 21]],
  ]) {
    const f = fixture();
    f.manager.field128 = source;
    f.api.setPettingCursorState(f.manager, target);
    assert.deepEqual(words(f), frames(...expected));
    assert.equal(f.manager.field128, target);
    assert.equal(f.manager.field12c, 0);
    assert.equal(f.manager.field138, 2);
    assert.deepEqual(f.events, []);
  }
});

test("transition same-state is inert, unreachable state still changes metadata", () => {
  const f = fixture();
  f.manager.field12c = 9; f.manager.field138 = 7;
  f.api.setPettingCursorState(f.manager, 0);
  assert.equal(f.manager.field12c, 9); assert.equal(f.manager.field138, 7);
  f.api.setPettingCursorState(f.manager, 777);
  assert.deepEqual(words(f), []);
  assert.equal(f.manager.field128, 777);
  assert.equal(f.manager.field12c, 0); assert.equal(f.manager.field138, 2);
});

test("uninitialized state clears only original queue fields and requires actual frame service", () => {
  const f = fixture(), allocation = f.stack.words;
  f.manager.field128 = -1; f.stack.field90 = 3; f.stack.field98 = 2;
  f.stack.field94 = 77; f.manager.field138 = 91;
  delete f.world.applyPettingCursorFrame;
  assert.throws(() => f.api.setPettingCursorState(f.manager, 2), /getCursorFrameMainWindow/);
  assert.equal(f.stack.words, allocation); assert.equal(allocation[0], -999);
  assert.equal(f.stack.field90, 0); assert.equal(f.stack.field98, 0);
  assert.equal(f.stack.field94, 77);
  assert.equal(f.manager.field128, 2); assert.equal(f.manager.field11c, 2);
  assert.equal(f.manager.field130, -1); assert.equal(f.manager.field138, 91);
});

test("command compacts existing unread words, owns repeat start, and never replaces storage", () => {
  const f = fixture(), allocation = f.stack.words;
  allocation.splice(0, 4, 111, 222, 333, 444);
  f.stack.field90 = 4; f.stack.field98 = 2; f.stack.field94 = 888;
  f.api.queuePettingCursorCommand(f.manager, 10, 3);
  assert.equal(f.stack.words, allocation); assert.equal(f.stack.field98, 0);
  assert.deepEqual(words(f), [333, 444, ...frames(8, 10)]);
  assert.equal(f.manager.field130, 2 + frames(8).length);
  assert.equal(f.manager.field128, 2); assert.equal(f.manager.field12c, 3);
  assert.equal(f.manager.field138, 2); assert.equal(f.stack.field94, 888);
  assert.equal(f.manager.field11c, -100);
});

test("release commands 4 then 5 append both animations and retain only last repeat ownership", () => {
  const f = fixture();
  f.manager.field128 = 3;
  f.api.queuePettingCursorCommand(f.manager, 4, 1);
  assert.deepEqual(words(f), frames(13, 9, 4));
  f.api.queuePettingCursorCommand(f.manager, 5, 1);
  assert.deepEqual(words(f), frames(13, 9, 4, 5));
  assert.equal(f.manager.field130, frames(13, 9, 4).length);
  assert.equal(f.manager.field128, 0); assert.equal(f.manager.field12c, 1);
});

test("repeated petting actions draw and append again, sound belongs to cursor not pet", () => {
  const f = fixture(), ids = [], fxValues = [], order = [];
  Object.assign(f.cursor.execution, { flag18: 1, field24: {}, field28: {} });
  Object.assign(f.world, {
    nextRandom() { order.push("rand"); return 12; },
    getSoundShlGlobals(a) { assert.equal(a, f.cursor); return { flag2b: 0, flag2e: 1 }; },
    getSoundName(a, id) { assert.equal(a, f.cursor); ids.push(id); order.push("sound"); return { value: "real" }; },
    playCachedSound(a, mixer, name, fx, owner) {
      assert.equal(a, f.cursor); assert.equal(mixer, f.cursor.execution.field28);
      assert.equal(owner, 0); fxValues.push({ ...fx }); return [0, 0, 1, 0, 0];
    },
    isSoundHandleValid(a) { assert.equal(a, f.cursor); return 1; },
    getPettingCursorManager() { order.push("manager"); return f.manager; },
  });
  for (const action of [10, 10, 11, 14]) f.api.setPettingCursorAction(f.cursor, action);
  assert.deepEqual(ids, [13, 13, 17, 17]);
  assert.deepEqual(order, Array(4).fill(["rand", "sound", "manager"]).flat());
  assert.deepEqual(fxValues, Array(4).fill({ field0: 0, field4: 0, field8: 0, flagc: 0 }));
  assert.deepEqual(words(f), frames(8, 10, 10, 11, 12, 14));
});

test("sound failure consumes random but cannot queue fake successful feedback", () => {
  const f = fixture();
  f.cursor.execution.flag18 = 1;
  assert.throws(() => f.api.setPettingCursorAction(f.cursor, 10), /getSoundShlGlobals/);
  assert.deepEqual(f.events, ["rand"]); assert.deepEqual(words(f), []);
  f.api.setPettingCursorAction({}, 4);
  assert.deepEqual(f.events, ["rand", "manager"]);
  assert.deepEqual(words(f), frames(4));
});

test("native timer consumes immediately after queue, respects interval, and rewinds on a separate tick", () => {
  const f = fixture();
  f.api.queuePettingCursorCommand(f.manager, 4, 2);
  f.api.tickPettingCursor(f.manager);
  assert.equal(f.manager.field11c, 200); assert.equal(f.stack.field98, 1);
  assert.deepEqual(f.events, [["frame", 200, 1, 200, 3]]);
  f.api.tickPettingCursor(f.manager);
  assert.equal(f.stack.field98, 1); assert.equal(f.manager.field138, 1);
  while (f.stack.field98 < f.stack.field90) f.api.tickPettingCursor(f.manager);
  const before = f.events.length;
  f.api.tickPettingCursor(f.manager);
  assert.equal(f.stack.field98, f.manager.field130);
  assert.equal(f.manager.field12c, 1); assert.equal(f.events.length, before);
  while (f.stack.field98 < f.stack.field90) f.api.tickPettingCursor(f.manager);
  f.api.tickPettingCursor(f.manager);
  assert.equal(f.manager.field12c, 0); assert.equal(f.stack.field98, f.stack.field90);
  f.api.tickPettingCursor(f.manager); assert.equal(f.manager.field12c, 0);
});

test("timer rand operand uses shared stack decoder; missing platform service preserves preceding writes", () => {
  const f = fixture();
  f.stack.words.splice(0, 3, 0x4000002f, 20, 23); f.stack.field90 = 3;
  f.manager.field138 = 2;
  delete f.world.applyPettingCursorFrame;
  assert.throws(() => f.api.tickPettingCursor(f.manager), /getCursorFrameMainWindow/);
  assert.equal(f.stack.field98, 3); assert.equal(f.manager.field11c, 23);
  assert.equal(f.manager.field138, 3); assert.deepEqual(f.events, ["rand"]);
});

test("physical capacity is never grown; native diagnostic tests read cursor, not logical end", () => {
  const f = fixture();
  f.manager.field128 = 6; f.stack.field90 = 4096;
  assert.throws(() => f.api.queuePettingCursorCommand(f.manager, 5, 1), /queue.words/);
  assert.equal(f.stack.words.length, 4096);
  assert.equal(f.stack.field90, 4096);
  assert.equal(f.manager.field130, 4096);
});

test("all reached callbacks are synchronous, and construction is lazy", () => {
  createNativePettingCursor(null, null);
  const f = fixture();
  f.world.getPettingHeldSprite = () => Promise.resolve(null);
  assert.throws(() => f.api.isPettingCursorFeedbackSuppressed(), /synchronous/);
  f.world.applyPettingCursorFrame = () => Promise.resolve();
  f.manager.field128 = -1;
  assert.throws(() => f.api.setPettingCursorState(f.manager, 0), /synchronous/);
});

test('suppression defaults read live grabbed reference and native Brush adjective without cached ownership',()=>{const f=fixture();delete f.world.getPettingHeldSprite;const table=nativeFamilyRoomToyTables(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Blue Dog Brush.toy')).root,brush={execution:{field0:table,field3acc:6}};f.world.global66a088={fieldc:brush};assert.equal(f.api.isPettingCursorFeedbackSuppressed(),true);f.world.global66a088.fieldc=null;assert.equal(f.api.isPettingCursorFeedbackSuppressed(),false);f.world.global66a094=brush;assert.equal(f.api.isPettingCursorFeedbackSuppressed(),true);});
