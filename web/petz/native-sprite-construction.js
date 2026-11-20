// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Sprite 48cc20..48cde7 (455 bytes), base 48b9b0..48b9e6 (54 bytes).
// Reached helpers: 463560 (root), 48d270/4cf360 (vectors),
// 519180 (verified RET 8, not an invented destructor), 439310 (zero rectangle).
// Whole bodies, call targets and the virtual-base branch are pinned in tests.
//
// Required synchronous service, this=world:
// allocateNativePetConstruction(unsignedBytes) [463ff0] -> object/Array/null.
// Calls are exactly 800, 200, 800, 200 bytes, including null results. Retain
// allocator backing untouched: construction initializes counts, not elements.
// No free, resource loading, clock, RNG or other external consumers are reached.
//
// execution is canonical; actor.field130 is its live virtual-base table alias.
// Nonzero flag constructs the head at 1cc, with live 1d0/1d4 link aliases.
// Flag zero retains the derived vbtable and only replaces its head's vtable;
// it must not rebuild that head or overwrite derived UpdateInterface storage.
// execution/fudgers/stackReset and all uninitialized fields retain identity.
// Pointer fields are objects/null, bytes use flag<offset>, other stores field.
// Failures retain all completed writes; no fabricated SEH unwind.
const table = address => Object.freeze({ address });
export const NATIVE_SPRITE_CONSTRUCTION_VTABLES = Object.freeze({
  root: table(0x5ab3bc), head: table(0x5ab3ac), linkHead: table(0x5a76d0),
  base: table(0x5ab380), baseRoot: table(0x5aa31c),
});
export const NATIVE_SPRITE_VBTABLE = Object.freeze({
  address: 0x5ab440, field0: -0x130, field4: 0x9c,
});
const fail = name => { throw new Error(`Native Sprite construction requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const flag = offset => `flag${offset.toString(16)}`;
function alias(owner, property, target, targetProperty) {
  if (owner[property] !== undefined && target[targetProperty] === undefined) {
    target[targetProperty] = owner[property];
  }
  if (owner[property] !== undefined && owner[property] !== target[targetProperty]) {
    fail(`one shared ${property}`);
  }
  Object.defineProperty(owner, property, {
    configurable: true, enumerable: true,
    get: () => target[targetProperty], set: value => { target[targetProperty] = value; },
  });
}

export function createNativeSpriteConstruction(actor, world) {
  const tables = NATIVE_SPRITE_CONSTRUCTION_VTABLES;
  const state = () => record(record(actor, "actor").execution, "actor.execution");
  function member(offset) {
    const s = state(), property = key(offset);
    if (s[property] === undefined) s[property] = {};
    return record(s[property], property);
  }
  function allocate(size) {
    if (typeof world?.allocateNativePetConstruction !== "function") {
      fail("allocateNativePetConstruction");
    }
    const allocation = world.allocateNativePetConstruction.call(world, size);
    if (allocation && typeof allocation.then === "function") {
      fail("synchronous allocateNativePetConstruction");
    }
    if (allocation !== null && (!allocation || typeof allocation !== "object")) {
      fail("allocation object or explicit null");
    }
    return allocation;
  }
  function constructBase() {
    const s = state();
    s.field0 = tables.baseRoot;
    s.field4 = 0;
    s.field0 = tables.base;
    s.flag18 = 0;
    for (const offset of [0x1c, 0x20, 0x28, 0x24]) s[key(offset)] = 0;
    s.flag2c = 0;
    s.fieldc = 0;
    s.field10 = 0;
    s.flag14 = 0;
    s.field8 = 100;
  }
  function vector(base, stride) {
    const s = state();
    s[key(base + 8)] = 50;
    s[key(base)] = null;
    s[key(base + 4)] = 0;
    s[key(base)] = allocate(50 * stride);
  }
  function history(base) {
    const s = state();
    vector(base, 16);
    vector(base + 12, 4);
    s[key(base + 0x18)] = 2000;
    s[key(base + 0x2c)] = 0;
    s[key(base + 0x30)] = -1;
  }
  function clearHistory(base) {
    const s = state();
    for (const offset of [base, base + 12]) {
      // 519180 is exactly RET 8. Preserve argument loads (count, pointer)
      // without dereferencing/freeing either, even for a nonempty vector.
      void s[key(offset + 4)];
      void s[key(offset)];
      s[key(offset + 4)] = 0;
    }
    for (const offset of [0x1c, 0x20, 0x24, 0x28]) s[key(base + offset)] = 0;
  }
  function construct(virtualBaseFlag) {
    if (!Number.isInteger(virtualBaseFlag) || virtualBaseFlag < -0x80000000 ||
        virtualBaseFlag > 0xffffffff) fail("virtual-base flag DWORD");
    const s = state();
    alias(actor, "field130", s, "field130");
    if (virtualBaseFlag !== 0) {
      s.field130 = NATIVE_SPRITE_VBTABLE;
      const head = member(0x1cc);
      alias(head, "field4", s, "field1d0");
      alias(head, "field8", s, "field1d4");
      head.field8 = head;
      head.field4 = head;
      head.field0 = tables.linkHead;
    }
    constructBase();
    history(0x160);
    history(0x194);
    const vbtable = s.field130;
    s.field0 = tables.root;
    const displacement = record(vbtable, "virtual-base table").field4;
    if (!Number.isInteger(displacement) || displacement < -0x80000000 ||
        displacement > 0x7fffffff) fail("signed virtual-base displacement");
    member((0x130 + displacement) | 0).field0 = tables.head;
    s.flag136 = 0;
    s.flag137 = 0;
    s.field138 = 0;
    s.flag13c = 0;
    s.flag13d = 1;
    for (const offset of [0x150, 0x154, 0x158, 0x15c, 0x140, 0x144, 0x148, 0x14c]) {
      s[key(offset)] = 0;
    }
    clearHistory(0x194);
    clearHistory(0x160);
    for (const offset of [0x1c8, 0x134, 0x135]) s[flag(offset)] = 0;
    return actor;
  }
  return { construct };
}
