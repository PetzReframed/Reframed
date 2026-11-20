import { createNativeRawFrameModification } from "/petz/native-raw-frame-modification.js";

export default async function(test, equal, assert) {
  const stages = ["updateRawFrameAlignment", "extendRawBody", "extendRawLegs", "extendRawFace",
    "enlargeRawHead", "extendRawEars", "enlargeRawFeet", "moveRawBallz", "projectRawBallz"];
  const defaults = type => ({ field18: type, field118d8: 0, field118dc: 0,
    field118e4: 0, field118e8: 0, field118ec: 100, field118e0: 100, field118f4: 100,
    field12904: 0, field1b26c: 0 });
  const fixture = type => {
    const actor = {}, node = { fieldc: { field184: defaults(type) } }, calls = [];
    const world = { getRawFrameNode: (_actor, key) => {
      assert(_actor === actor && key === "node", "Node identity");
      return node;
    } };
    for (const name of stages) world[name] = function(receiver, ...args) {
      assert(this === world && receiver === actor, "Callback receiver");
      calls.push([name, ...args]);
    };
    return { node, calls, world, api: createNativeRawFrameModification(actor, world) };
  };
  const rejects = (work, text) => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error?.message.includes(text), `Expected ${text}, got ${error?.message}`);
  };
  for (const [type, species] of [[1, "cat"], [2, "dog"]]) {
    await test(`raw modification ${species}: native complete stage order and arguments`, () => {
      const f = fixture(type);
      Object.assign(f.node.fieldc.field184, { field118d8: 1, field118e4: 2, field118e8: 3,
        field118dc: 4, field118ec: 105, field118e0: 106, field118f4: 107, field12904: 1, field1b26c: 1 });
      equal(f.api.modify("node", 2), undefined);
      equal(f.calls, [
        ["updateRawFrameAlignment", "node", 2, species], ["extendRawBody", "node", 2, species, 1],
        ["extendRawLegs", "node", 2, species, 2, 3], ["extendRawFace", "node", 2, species, 4],
        ["enlargeRawHead", "node", 2, species, 105], ["extendRawEars", "node", 2, species, 106],
        ["enlargeRawFeet", "node", 2, species, 107], ["moveRawBallz", "node", 2], ["projectRawBallz", "node", 2],
      ]);
    });
    await test(`raw modification ${species}: defaults still update alignment`, () => {
      const f = fixture(type); f.api.modify("node", 0);
      equal(f.calls, [["updateRawFrameAlignment", "node", 0, species]]);
    });
    for (const [field, name, value] of [["field118d8", "extendRawBody", -1],
      ["field118dc", "extendRawFace", -1], ["field118ec", "enlargeRawHead", 0],
      ["field118e0", "extendRawEars", 0], ["field118f4", "enlargeRawFeet", 0]]) {
      await test(`raw modification ${species}: ${field} tests native neutral value, not positivity`, () => {
        const f = fixture(type); f.node.fieldc.field184[field] = value; f.api.modify("node", 0);
        equal(f.calls.map(row => row[0]), ["updateRawFrameAlignment", name]);
      });
    }
    await test(`raw modification ${species}: either leg amount enables the call`, () => {
      for (const [front, back] of [[0, -2], [-3, 0]]) {
        const f = fixture(type);
        Object.assign(f.node.fieldc.field184, { field118e4: front, field118e8: back });
        f.api.modify("node", 0);
        equal(f.calls[1], ["extendRawLegs", "node", 0, species, front, back]);
      }
    });
  }
  await test("raw modification generic: Move precedes fresh Project parameters", () => {
    const f = fixture(0); f.node.fieldc.field184.field12904 = 1;
    f.world.moveRawBallz = () => {
      f.calls.push("move"); f.node.fieldc = { field184: { field1b26c: 1 } };
    };
    f.api.modify("node", 0);
    equal(f.calls, ["move", ["projectRawBallz", "node", 0]]);
  });
  await test("raw modification generic: zero and negative counts skip callbacks", () => {
    for (const count of [0, -1]) {
      const f = fixture(0);
      Object.assign(f.node.fieldc.field184, { field12904: count, field1b26c: count });
      f.api.modify("node", undefined); equal(f.calls, []);
    }
  });
  await test("raw modification: absent definitions and unknown types avoid unused reads", () => {
    for (const value of [null, 0, { field18: 7 }, { field18: -1 }]) {
      const f = fixture(1); f.node.fieldc.field184 = value;
      f.api.modify("node", undefined); equal(f.calls, []);
    }
  });
  await test("raw modification: species alignment can replace the entire parameter base", () => {
    const f = fixture(1);
    f.world.updateRawFrameAlignment = () => {
      f.node.fieldc = { field184: { ...defaults(2), field118d8: 9 } };
    };
    f.api.modify("node", 3);
    equal(f.calls, [["extendRawBody", "node", 3, "cat", 9]]);
  });
  await test("raw modification: native leg call retains front and rereads back after the zero-front test", () => {
    const f = fixture(1), values = f.node.fieldc.field184, reads = [];
    Object.defineProperty(values, "field118e4", { get() { reads.push("front"); return 0; } });
    Object.defineProperty(values, "field118e8", { get() { reads.push("back"); return reads.length; } });
    f.api.modify("node", 0);
    equal(reads, ["front", "back", "back"]);
    equal(f.calls[1], ["extendRawLegs", "node", 0, "cat", 0, 3]);
  });
  await test("raw modification: each anatomy stage sees current parameters", () => {
    const f = fixture(2); f.node.fieldc.field184.field118d8 = 1;
    f.world.extendRawBody = () => { f.node.fieldc.field184.field118dc = 4; };
    f.world.extendRawFace = () => { f.node.fieldc.field184.field12904 = 2; };
    f.api.modify("node", 1);
    equal(f.calls, [["updateRawFrameAlignment", "node", 1, "dog"], ["moveRawBallz", "node", 1]]);
  });
  await test("raw modification: missing reached anatomy fails after alignment without invented fallback", () => {
    const f = fixture(1); f.node.fieldc.field184.field118d8 = 1; delete f.world.extendRawBody;
    rejects(() => f.api.modify("node", 0), "requires extendRawBody");
    equal(f.calls, [["updateRawFrameAlignment", "node", 0, "cat"]]);
  });
  await test("raw modification: observation exceptions preserve mutation and stop later stages", () => {
    const f = fixture(0); f.node.fieldc.field184.field12904 = 1;
    const error = new Error("observation");
    f.world.moveRawBallz = () => { f.node.changed = true; throw error; };
    let caught;
    try { f.api.modify("node", 0); } catch (cause) { caught = cause; }
    assert(caught === error && f.node.changed, "Exact exception and prefix");
    equal(f.calls, []);
  });
  await test("raw modification: promises are rejected at the reached callback", () => {
    const f = fixture(1); f.world.updateRawFrameAlignment = () => Promise.resolve();
    rejects(() => f.api.modify("node", 0), "requires synchronous updateRawFrameAlignment");
  });
}
