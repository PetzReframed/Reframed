import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeEmotionManager, createNativeEmotionToken, createNativePetEmotions,
  NATIVE_EMOTION_MANAGER_VTABLE, NATIVE_EMOTION_TOKEN_VTABLE,
} from "../../web/petz/native-pet-emotions.js";
import { NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";

function fixture() {
  const events = [];
  const actor = { execution: { field3ce8: 0, field3ecc: 100 }, stateMachine: { field4: 0 } };
  const world = {
    resolveReferenceLinkHead(resource, offset) {
      assert.equal(this, world); assert.equal(offset, 0x130);
      events.push(["link", resource]); return resource.head;
    },
    castPetEmotionOwner(owner) { assert.equal(this, world); return owner; },
    getPetEmotionTime(owner) { assert.equal(this, world); events.push(["time", owner]); return 105; },
  };
  const api = createNativePetEmotions(actor, world), manager = createNativeEmotionManager();
  actor.execution.field3d54 = manager;
  api.initEmotions(manager);
  return { actor, world, events, api, manager };
}
function resource(name) {
  const head = {};
  head.field4 = head; head.field8 = head;
  return { field130: { field4: 0 }, head, execution: { field3696: name } };
}
function active(f, index, id = 1, lifetime = 20) {
  const token = f.manager.field4[index];
  token.field4 = id; token.field2c = lifetime;
  return token;
}
function source(id, lifetime, of = resource("of"), from = resource("from")) {
  const token = createNativeEmotionToken();
  token.field4 = id; token.field2c = lifetime;
  token.field8.fieldc = of; token.field18.fieldc = from;
  return token;
}

test("constructor leaves owner/timer uninitialized; init preserves every slot and reference address", () => {
  const manager = createNativeEmotionManager();
  assert.equal(manager.field0, NATIVE_EMOTION_MANAGER_VTABLE);
  assert.equal(manager.field8, 30); assert.equal(manager.fieldc, 30);
  assert.equal(Object.hasOwn(manager, "field10"), false);
  assert.equal(Object.hasOwn(manager, "field14"), false);
  const tokens = [...manager.field4], refs = tokens.map(t => [t.field8, t.field18]);
  const actor = { execution: { field3ce8: 0 } }, api = createNativePetEmotions(actor, {});
  api.initEmotions(manager);
  assert.equal(manager.field14, actor); assert.equal(manager.field10, 40);
  for (let i = 0; i < 30; i++) {
    const token = manager.field4[i];
    assert.equal(token, tokens[i]); assert.equal(token.field0, NATIVE_EMOTION_TOKEN_VTABLE);
    assert.equal(token.field4, -1); assert.equal(token.field28, 0); assert.equal(token.field2c, 0);
    for (const [j, key] of ["field8", "field18"].entries()) {
      const ref = token[key];
      assert.equal(ref, refs[i][j]); assert.equal(ref.field0, NATIVE_SPRITE_REFERENCE_LINK_VTABLE);
      assert.equal(ref.field4, ref); assert.equal(ref.field8, ref); assert.equal(ref.fieldc, null);
    }
  }
});

test("quiet countdown does not read storage, owner or diagnostics; signed decrement wraps", () => {
  const api = createNativePetEmotions({}, {});
  for (const [before, after] of [[40, 39], [2, 1], [-2147483648, 2147483647]]) {
    const manager = { field10: before };
    api.updateEmotions(manager); assert.equal(manager.field10, after);
  }
  for (const before of [1, 0, -1]) {
    const f = fixture(); f.manager.field10 = before; f.api.updateEmotions(f.manager);
    assert.equal(f.manager.field10, 20);
  }
});

test("initial 40 frames and subsequent 20 frames; empty storage reaches diagnostic gate", () => {
  const f = fixture();
  for (let i = 0; i < 39; i++) f.api.updateEmotions(f.manager);
  assert.equal(f.manager.field10, 1);
  f.api.updateEmotions(f.manager); assert.equal(f.manager.field10, 20);
  for (let i = 0; i < 20; i++) f.api.updateEmotions(f.manager);
  assert.equal(f.manager.field10, 20); assert.deepEqual(f.events, []);
  delete f.actor.execution.field3ce8; f.manager.field10 = 1;
  assert.throws(() => f.api.updateEmotions(f.manager), /field3ce8/);
  assert.equal(f.manager.field10, 20);
});

test("sentinel stops updating; stale slots after sentinel are not visited", () => {
  const f = fixture();
  active(f, 0); active(f, 2, 4);
  f.manager.field10 = 1; f.api.updateEmotions(f.manager);
  assert.equal(f.manager.field4[0].field2c, 19);
  assert.equal(f.manager.field4[2].field2c, 20);
  assert.deepEqual(f.events, [["time", f.actor]]);
});

test("expiry shifts all 29 slots in-place then skips the shifted-in token", () => {
  const f = fixture(), tokens = [...f.manager.field4], refs = tokens.map(t => t.field8);
  active(f, 0, 1, 0); active(f, 1, 2, 10); active(f, 2, 1, 20);
  f.manager.field10 = 1; f.api.updateEmotions(f.manager);
  assert.equal(tokens[0].field4, 2); assert.equal(tokens[0].field2c, 10);
  assert.equal(tokens[1].field2c, 19); assert.equal(tokens[1].field28, 1);
  for (let i = 0; i < 30; i++) {
    assert.equal(f.manager.field4[i], tokens[i]); assert.equal(tokens[i].field8, refs[i]);
  }
  assert.equal(tokens[29].field4, -1); assert.equal(tokens[29].field2c, 0);
});

test("full live traversal visits exactly 30 slots and does not require manager count/capacity", () => {
  const f = fixture(), seen = [];
  delete f.manager.field8; delete f.manager.fieldc;
  for (let i = 0; i < 30; i++) active(f, i, i + 1);
  f.world.dispatchPetEmotions = (owner, token) => seen.push(token);
  f.manager.field10 = 1; f.api.updateEmotions(f.manager);
  assert.deepEqual(seen, f.manager.field4);
});

test("update reloads storage and owner after a dispatch but keeps the original index", () => {
  const f = fixture(), other = { execution: { field3ce8: 0 } }, next = createNativeEmotionManager();
  const first = active(f, 0); next.field4[1].field4 = 2; next.field4[1].field2c = 10;
  f.world.dispatchPetEmotions = (owner, token) => {
    f.events.push([owner, token]);
    f.manager.field4 = next.field4; f.manager.field14 = other;
  };
  f.manager.field10 = 1; f.api.updateEmotions(f.manager);
  assert.deepEqual(f.events, [[f.actor, first], [other, next.field4[1]]]);
});

test("copy, clear and reinit maintain intrusive ownership without deleting resources", () => {
  const f = fixture(), input = source(1, 10), storage = f.manager.field4;
  f.api.addEmotion(f.manager, input);
  f.api.copyEmotion(f.manager, 0, 1);
  const a = storage[0].field8, b = storage[1].field8, head = input.field8.fieldc.head;
  assert.equal(head.field4, b); assert.equal(b.field4, a); assert.equal(a.field8, b);
  const vtable = storage[0].field0;
  f.api.clearEmotion(f.manager, 0);
  assert.equal(storage[0].field0, vtable); assert.equal(head.field4, b);
  assert.equal(a.field4, a); assert.equal(a.field8, a); assert.equal(a.fieldc, null);
  f.api.initEmotions(f.manager);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(b, storage[1].field8); assert.equal(b.fieldc, null);
});

test("self-copy neither relinks nor changes vtable; duplicate add keeps max signed lifetime", () => {
  const f = fixture(), input = source(2, 10);
  f.api.addEmotion(f.manager, input); f.events.length = 0;
  f.manager.field4[0].field28 = 9;
  f.api.copyEmotion(f.manager, 0, 0); assert.deepEqual(f.events, []);
  for (const lifetime of [-1, 5, 10, 15]) {
    input.field2c = lifetime; f.api.addEmotion(f.manager, input);
    assert.equal(f.manager.field4[0].field2c, Math.max(10, lifetime));
    assert.equal(f.manager.field4[0].field28, 9);
  }
  assert.deepEqual(f.events, []);
});

test("copy reloads second source resource and extension words after reference-link callbacks", () => {
  const f = fixture(), source = active(f, 1), replacement = resource("replacement");
  source.field8.fieldc = resource("first"); source.field18.fieldc = resource("old");
  const normal = f.world.resolveReferenceLinkHead;
  f.world.resolveReferenceLinkHead = function (resource, offset) {
    if (resource === source.field8.fieldc) {
      source.field18.fieldc = replacement; source.field28 = 27; source.field2c = 81;
      f.manager.field4 = createNativeEmotionManager().field4;
    }
    return normal.call(this, resource, offset);
  };
  const destination = f.manager.field4[0];
  f.api.copyEmotion(f.manager, 1, 0);
  assert.equal(destination.field18.fieldc, replacement);
  assert.equal(destination.field28, 27); assert.equal(destination.field2c, 81);
  assert.notEqual(f.manager.field4[0], destination);
});

test("failed copy leaves ID and first reference assignment visible, not an atomic rollback", () => {
  const f = fixture(), source = active(f, 1, 6);
  const target = resource("new"); source.field8.fieldc = target;
  delete f.world.resolveReferenceLinkHead;
  assert.throws(() => f.api.copyEmotion(f.manager, 1, 0), /resolveReferenceLinkHead/);
  assert.equal(f.manager.field4[0].field4, 6);
  assert.equal(f.manager.field4[0].field8.fieldc, target);
  assert.equal(f.manager.field4[0].field18.fieldc, null);
});

test("add requires both reference targets, casts only new entries, and rejects state 48", () => {
  const f = fixture(), input = createNativeEmotionToken();
  delete f.world.castPetEmotionOwner;
  f.api.addEmotion(f.manager, input);
  input.field8.fieldc = resource("one"); f.api.addEmotion(f.manager, input);
  input.field18.fieldc = resource("two"); input.field4 = 1; input.field2c = 9;
  assert.throws(() => f.api.addEmotion(f.manager, input), /castPetEmotionOwner/);
  f.world.castPetEmotionOwner = () => f.actor; f.actor.stateMachine.field4 = 48;
  f.api.addEmotion(f.manager, input); assert.equal(f.manager.field4[0].field4, -1);
});

test("full add performs the native name virtual even though its subsequent logger is RET", () => {
  const f = fixture();
  for (let i = 0; i < 30; i++) active(f, i);
  const input = source(90, 1);
  assert.throws(() => f.api.addEmotion(f.manager, input), /getPetEmotionName/);
  f.world.getPetEmotionName = (owner, id) => f.events.push([owner, id]);
  f.api.addEmotion(f.manager, input); assert.deepEqual(f.events, [[f.actor, 90]]);
});

test("getEmotion rejects missing managers at the first reached dereference", () => {
  const f = fixture();
  for (const manager of [null, undefined]) {
    assert.throws(() => f.api.getEmotion(manager, 2, null),
      { name: "Error", message: "Native pet emotions requires emotion manager." });
  }
  const reads = [];
  const token = {
    get field4() { reads.push("id"); return -1; },
    get field8() { throw new Error("unreached target"); },
  };
  const manager = {
    get field4() { reads.push("storage"); return [token]; },
    get field14() { throw new Error("unreached owner"); },
  };
  assert.equal(f.api.getEmotion(manager, 2, null), 0);
  assert.deepEqual(reads, ["storage", "id"]);
});

test("getEmotion stops on -1; removeEmotionsFor restarts to remove shifted consecutive matches", () => {
  const f = fixture(), of = resource("same"), input = source(1, 22, of);
  f.api.addEmotion(f.manager, input);
  input.field4 = 2; f.api.addEmotion(f.manager, input);
  assert.equal(f.api.getEmotion(f.manager, 1, of), 22);
  assert.equal(f.api.getEmotion(f.manager, 3, of), 0);
  f.api.removeEmotionsFor(f.manager, of);
  assert.equal(f.manager.field4[0].field4, -1);
  assert.equal(of.head.field4, of.head);
});

test("aggregate getter uses odd/even pairs, signed wrapping, and zero rather than -1 sentinel", () => {
  const f = fixture();
  assert.equal(f.api.getEmotionLevel(f.actor, 0), 0);
  assert.equal(f.api.getEmotionLevel(f.actor, 11), 0);
  assert.equal(f.api.getEmotionLevel(f.actor, 1), 50);
  active(f, 1, 1, 40); active(f, 2, 2, 10);
  assert.equal(f.api.getEmotionLevel(f.actor, 1), 80);
  assert.equal(f.api.getEmotionLevel(f.actor, 2), 20);
  active(f, 0, 0, 0); assert.equal(f.api.getEmotionLevel(f.actor, 1), 50);
  active(f, 0, 10, 120);
  assert.equal(f.api.getEmotionLevel(f.actor, 9), 0);
  assert.equal(f.api.getEmotionLevel(f.actor, 10), 100);
  active(f, 0, 1, 2147483647);
  assert.equal(f.api.getEmotionLevel(f.actor, 1), 0);
});

test("diagnostics write header plus every row including entries beyond an empty sentinel", () => {
  const f = fixture(), oldWindow = {}, nextWindow = {};
  Object.assign(f.actor.execution, { field3ce8: oldWindow, field4b64: { flag5bbb0: 1 },
    field3694: -2, field3696: "Pet" });
  const token = active(f, 2, 7, 31);
  token.field8.fieldc = resource("of"); token.field18.fieldc = resource("from");
  f.world.getPetEmotionName = (owner, id) => {
    assert.equal(owner, f.actor); assert.equal(id, 7);
    token.field8.fieldc.execution.field3696 = "renamed";
    f.actor.execution.field3ce8 = nextWindow; token.field2c = 999; return "7";
  };
  f.world.writePetEmotionDiagnostic = function (...args) {
    assert.equal(this, f.world); f.events.push(args);
  };
  f.api.printOutEmotions(f.manager);
  assert.equal(f.events.length, 31);
  assert.deepEqual(f.events[0], [oldWindow, 0, "%s: %s %d", "Pet", "female", -2]);
  assert.deepEqual(f.events[1], [oldWindow, 1, " ".repeat(41)]);
  assert.deepEqual(f.events[3], [nextWindow, 3, "%d: %s of %d of %s from %s", 2, "7", 31, "renamed", "from"]);
  assert.equal(f.events[30][0], nextWindow);
});

test("delete prints once itself and update prints again; diagnostic failure is not swallowed", () => {
  const f = fixture();
  Object.assign(f.actor.execution, { field3ce8: {}, field4b64: { flag5bbb0: 0 },
    field3694: 1, field3696: "Pet" });
  active(f, 0, 1, 0); f.manager.field10 = 1;
  assert.throws(() => f.api.updateEmotions(f.manager), /writePetEmotionDiagnostic/);
  assert.equal(f.manager.field4[0].field4, -1); assert.equal(f.manager.field10, 20);
  let calls = 0; f.world.writePetEmotionDiagnostic = () => calls++;
  active(f, 0, 1, 0); f.manager.field10 = 1; f.api.updateEmotions(f.manager);
  assert.equal(calls, 62);
});

test("dispatch checks state before clock, reads timestamp after clock, and preserves unhandled IDs", () => {
  const f = fixture(), token = active(f, 0, 4);
  f.actor.stateMachine.field4 = 48; delete f.world.getPetEmotionTime;
  f.api.dispatchEmotions(f.actor, token);
  f.actor.stateMachine.field4 = 0;
  assert.throws(() => f.api.dispatchEmotions(f.actor, token), /getPetEmotionTime/);
  f.world.getPetEmotionTime = () => { f.actor.execution.field3ecc = 102; return 106; };
  f.api.dispatchEmotions(f.actor, token); assert.equal(token.field2c, 20);
  f.world.getPetEmotionTime = () => 107;
  for (const id of [-1, 0, 3, 7, 9, 11, 2147483647, -2147483648]) {
    token.field4 = id; f.api.dispatchEmotions(f.actor, token); assert.equal(token.field2c, 20);
  }
  token.field4 = 4; f.actor.execution.field3ecc = -2147483648;
  f.world.getPetEmotionTime = () => 2147483647;
  f.api.dispatchEmotions(f.actor, token); assert.equal(token.field2c, 20);
});

test("actual simple emotion sets started then removes both goals with live manager/target reloads", () => {
  const f = fixture(), token = active(f, 0, 2, 76), first = {}, second = {}, target = {};
  f.actor.execution.field3d50 = first;
  token.field8.fieldc = resource("first"); token.field18.fieldc = resource("second");
  const initial = token.field8.fieldc;
  f.world.removePetEmotionGoals = (owner, manager, resource, flag) => {
    f.events.push([manager, resource, flag]);
    assert.equal(owner, f.actor); assert.equal(token.field28, 1);
    f.actor.execution.field3d50 = second; token.field18.fieldc = target;
  };
  f.api.dispatchEmotions(f.actor, token);
  assert.deepEqual(f.events.slice(1), [[first, initial, false], [second, target, false]]);
  assert.equal(token.field2c, 75);
  f.api.dispatchEmotions(f.actor, token); assert.equal(token.field2c, 74);
  assert.equal(f.events.filter(e => e[2] === false).length, 2);
});

test("unavailable simple-emotion goal removal leaves started=1 but lifetime unmodified", () => {
  const f = fixture(), token = active(f, 0, 1, 76);
  assert.throws(() => f.api.dispatchEmotions(f.actor, token), /removePetEmotionGoals/);
  assert.equal(token.field28, 1); assert.equal(token.field2c, 76);
});

test("large behaviors route to exact native virtuals and require the reached real service", () => {
  const f = fixture(), token = active(f, 0, 4);
  assert.throws(() => f.api.dispatchEmotions(f.actor, token), /dispatchPetEmotionBehavior/);
  const routes = [[4, 0x77c, 0x535640], [5, 0x784, 0x535860], [6, 0x780, 0x535900],
    [8, 0x788, 0x535f60], [10, 0x78c, 0x536170]];
  for (const [id, offset, address] of routes) {
    token.field4 = id;
    f.world.dispatchPetEmotionBehavior = (owner, live, slot, fn) => {
      assert.equal(owner, f.actor); assert.equal(live, token);
      assert.equal(slot, offset); assert.equal(fn, address);
    };
    f.api.dispatchEmotions(f.actor, token); assert.equal(token.field2c, 20);
  }
});

test("init destruction traverses captured storage/count, reconstruction reloads both", () => {
  const f = fixture(), old = f.manager.field4, replacement = createNativeEmotionManager().field4;
  old[0].field0 = { address: 1 }; old[1].field0 = { address: 2 };
  f.manager.field8 = 2; replacement[0].field4 = 7;
  f.world.destroyPetEmotionToken = (actor, token, flags) => {
    assert.equal(actor, f.actor); assert.equal(flags, 0);
    f.events.push(token); f.manager.field4 = replacement; f.manager.field8 = 1;
  };
  f.api.initEmotions(f.manager);
  assert.deepEqual(f.events, [old[0], old[1]]);
  assert.equal(replacement[0].field4, -1); assert.equal(old[0].field0.address, 1);
});

test("unknown virtuals and asynchronous services fail only after preceding native stores", () => {
  const f = fixture(); f.manager.field0 = { address: 1 }; f.manager.field10 = 1;
  assert.throws(() => f.api.updateEmotions(f.manager), /callPetEmotionManagerVirtual/);
  assert.equal(f.manager.field10, 20);
  const token = f.manager.field4[0]; token.field0 = { address: 2 };
  assert.throws(() => f.api.clearEmotion(f.manager, 0), /initializePetEmotionToken/);
  f.world.initializePetEmotionToken = () => { token.field4 = 99; return Promise.resolve(); };
  assert.throws(() => f.api.clearEmotion(f.manager, 0), /synchronous/);
  assert.equal(token.field4, 99);
});

test('emotion dispatch uses shared signed time source when explicit clock is absent',()=>{const f=fixture(),token=active(f,0,3);delete f.world.getPetEmotionTime;let reads=0;f.world.nextUnixTime=function(){assert.equal(this,f.world);reads++;return 104;};f.api.dispatchEmotions(f.actor,token);assert.equal(reads,1);assert.equal(token.field2c,20);f.actor.stateMachine.field4=48;f.api.dispatchEmotions(f.actor,token);assert.equal(reads,1);});

test('emotion update keeps loop position across task override and observes live subsequent storage',()=>{for(const fail of[false,true]){const f=fixture();f.manager.field10=1;active(f,0,5,90);active(f,1,5,91);const seen=[];f.world.dispatchPetEmotions=()=>assert.fail('task override must win');f.world.dispatchPetEmotionsTask=function*(owner,token){assert.equal(owner,f.actor);seen.push(token.field2c);if(seen.length===1){yield 'durable-save';if(fail)throw {nativeCode:19};f.manager.field4[1].field2c=55;}};const task=f.api.updateEmotionsTask(f.manager);assert.equal(task.next().value,'durable-save');assert.equal(f.manager.field10,20);assert.deepEqual(seen,[90]);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);assert.deepEqual(seen,fail?[90]:[90,55]);assert.equal(f.manager.field10,20);}});
