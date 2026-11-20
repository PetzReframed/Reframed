import test from "node:test";
import assert from "node:assert/strict";
import { createNativeHostInitialization } from "../../web/petz/native-host-initialization.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const text = backing => String.fromCharCode(...backing.subarray(0, backing.indexOf(0)));
function fixture() {
  const host = { field0: { address: 0x5b7df4 }, field9: new Uint8Array(256).fill(77),
    field110: [], field114: 0, field118: 0 };
  const actor = { execution: { field3430: host, field3694: -1, field3696: bytes("B\xe9a") } };
  const events = [], shell = { field278: 1 };
  const world = {
    allocateNativePetConstruction(size) { events.push(["allocate", size]); return new Array(size / 4); },
    freeNativePetConstruction(old) { events.push(["free", old]); },
    getScriptCallbackGlobals() { events.push(["shell"]); return shell; },
    readNativeHostOption(owner, key, cell, ...args) {
      assert.equal(owner, actor); events.push(["read", key, cell.field0, ...args]);
    },
    writeNativeHostOption(owner, key, cell, ...args) { events.push(["write", key, cell.field0, ...args]); },
  };
  const api = createNativeHostInitialization(actor, world);
  return { host, actor, world, shell, events, api };
}
test("known pet RTTI formats signed ID, grows real Host vector and persists OnceOnly option", () => {
  const f = fixture(), backing = f.host.field9, old = f.host.field110;
  f.api.init(f.host, 3, 255, 1);
  assert.equal(f.host.field9, backing);
  assert.equal(text(backing), "B\xe9a -1"); assert.equal(backing[7], 77);
  assert.equal(f.host.flag109, 255); assert.equal(f.host.flag8, 1);
  assert.equal(f.host.field10c, 3); assert.equal(f.host.field114, 1); assert.equal(f.host.field118, 1);
  assert.deepEqual(f.host.field110, [0]);
  assert.deepEqual(f.events, [["allocate", 4], ["free", old],
    ["read", "Host B\xe9a -1's OnceOnly", -1, 4, 3, 0], ["shell"], ["shell"],
    ["write", "Host B\xe9a -1's OnceOnly", 1, 4, 3]]);
});
test("disabled Host never reads count/capacity; known base RTTI preserves its name", () => {
  const f = fixture();
  f.host.field0 = { address: 0x5b6930 }; f.host.field9 = bytes("Area? No.");
  delete f.host.field118; delete f.host.field114;
  f.api.init(f.host, -3, 0, undefined);
  assert.equal(text(f.host.field9), "Area? No.");
  assert.equal(f.host.flag109, 0); assert.equal(f.host.field114, undefined);
  assert.equal(f.events.some(([name]) => name === "allocate"), false);
});
test("both RTTI casts precede formatting, and Alpo name wins if both casts succeed", () => {
  const f = fixture();
  f.world.castNativeHost = (owner, host, kind) => {
    f.events.push(["cast", kind, host.field9[0]]);
    return kind === "Area" ? { field32a: bytes("Room") } : owner;
  };
  f.api.init(f.host, 3, 0);
  assert.deepEqual(f.events.slice(0, 2), [["cast", "Area", 77], ["cast", "AlpoSprite", 77]]);
  assert.equal(text(f.host.field9), "B\xe9a -1");
});
test("growth preserves pointer identity and shrink leaves abandoned backing intact", () => {
  const f = fixture(), child = {};
  const old = f.host.field110 = [child, 15];
  f.host.field114 = 2; f.host.field118 = 2;
  f.api.init(f.host, 3, 1, 3);
  assert.equal(f.host.field118, 4);
  assert.equal(f.host.field110[0], child);
  assert.deepEqual(f.host.field110.slice(0, 3), [child, 15, 0]);
  assert.equal(f.events.find(([name]) => name === "free")[1], old);
  const allocated = f.host.field110;
  f.api.init(f.host, 3, 1, 1);
  assert.equal(f.host.field110, allocated); assert.equal(allocated[1], 15);
  assert.equal(f.host.field114, 1); assert.equal(f.host.field118, 4);
});
for (const [stored, current, expected] of [
  [-1, 7, [7, 0]], [0, 0, null], [0, 2, [1, 1]],
  [1, 1, null], [1, 0, [0, 1]], [2, 1, null],
]) {
  test(`OnceOnly stored ${stored}/shell ${current} preserves original branch`, () => {
    const f = fixture(); f.shell.field278 = current;
    f.host.field9 = bytes("P");
    f.world.readNativeHostOption = (owner, key, cell) => { cell.field0 = stored; };
    f.world.setNativeHostOnceOnly = (owner, host, value, explicit, vtable) => {
      assert.equal(host, f.host); assert.equal(vtable, host.field0);
      f.events.push(["set", value, explicit]); f.shell.field278 = 9;
    };
    f.api.initOptions(f.host);
    assert.deepEqual(f.events.filter(([name]) => name === "set"), expected ? [["set", ...expected]] : []);
    assert.equal(f.events.at(-1)[2], expected ? 9 : current, "final fresh shell value is persisted");
    assert.equal(f.events.filter(([name]) => name === "shell").length, stored === 2 ? 1 : 2);
  });
}
test("unset OnceOnly captures its virtual table before the shell getter", () => {
  const f = fixture(); f.host.field9 = bytes("P");
  f.world.getScriptCallbackGlobals = () => { f.host.field0 = { address: 1 }; return f.shell; };
  f.api.initOptions(f.host);
  assert.equal(f.events.at(-1)[0], "write", "captured known RET8 body runs despite changed table");
  const captured = f.host.field0;
  let observed;
  f.world.setNativeHostOnceOnly = (owner, host, value, explicit, vtable) => { observed = vtable; };
  f.api.initOptions(f.host);
  assert.equal(observed, captured);
});
test("Host enabled branch uses the original byte rather than reloading a changed field", () => {
  const f = fixture();
  Object.defineProperty(f.host, "field10c", { set() { f.host.flag109 = 0; } });
  f.api.init(f.host, 3, 1, 1);
  assert.deepEqual(f.host.field110, [0]);
  assert.equal(f.host.flag109, 0);
});
test("allocator mutation uses live length/pointer and capacity is committed before failure", () => {
  const f = fixture(), old = f.host.field110 = [19];
  f.host.field114 = 1; f.host.field118 = 1;
  f.world.allocateNativePetConstruction = size => {
    assert.equal(size, 8); assert.equal(f.host.field118, 2);
    f.host.field114 = 0; return null;
  };
  assert.throws(() => f.api.init(f.host, 3, 1, 2), /allocated Host pointer backing/);
  assert.equal(f.host.field110, null); assert.equal(f.host.field114, 0);
  assert.ok(f.events.some(([name, value]) => name === "free" && value === old));
});
test("missing and asynchronous option consumers fail without successful fallback", () => {
  const f = fixture(); delete f.world.readNativeHostOption;
  assert.throws(() => f.api.init(f.host, 3, 1, 1), /requires readNativeHostOption/);
  assert.deepEqual(f.host.field110, [0]); assert.equal(f.host.flag8, 1);
  f.world.readNativeHostOption = () => Promise.resolve();
  assert.throws(() => f.api.initOptions(f.host), /synchronous readNativeHostOption/);
  assert.equal(f.events.some(([name]) => name === "write"), false);
});
test("unknown RTTI and virtuals require explicit dispatch, not an inherited no-op guess", () => {
  const f = fixture(); f.host.field0 = { address: 1 };
  assert.throws(() => f.api.init(f.host, 3, 0), /unknown RTTI/);
  f.host.field9 = bytes("Unknown");
  f.world.castNativeHost = () => null;
  assert.throws(() => f.api.init(f.host, 3, 0), /initNativeHostOptions/);
  f.world.initNativeHostOptions = () => f.events.push(["custom"]);
  f.api.init(f.host, 3, 0);
  assert.deepEqual(f.events.at(-1), ["custom"]);
  assert.throws(() => f.api.initOptions(f.host), /setNativeHostOnceOnly/);
});
