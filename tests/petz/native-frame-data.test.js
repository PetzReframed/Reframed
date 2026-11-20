import { createNativeFrameData } from "/petz/native-frame-data.js";

export default async function(test, equal, assert) {
  function fixture() {
    const actor = {}, nodes = {
      root: { field158: 0, field154: 8, field4: "extra" },
      extra: { field158: 8, field154: 4, field4: "root" },
    }, errors = {}, reads = [];
    const world = {
      getFrameDataNode(receiver, key) { assert(receiver === actor); reads.push(key); return nodes[key]; },
      getFrameDataErrorState(receiver) { assert(receiver === actor); return errors; },
    };
    return { nodes, errors, reads, world, api: createNativeFrameData(actor, world) };
  }
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error?.message.includes(text), `Expected ${text}, got ${error?.message}`);
    return error;
  };
  await test("frame data: exact half-open frame ranges and first matching node", () => {
    for (const [frame, expected] of [[0, "root"], [7, "root"], [8, "extra"], [11, "extra"], [12, null], [-1, null]]) {
      const f = fixture();
      equal(f.api.getRealData("root", frame, false), expected);
      equal(f.reads, expected === "root" ? ["root"] : ["root", "extra"]);
      equal(f.errors, {});
    }
  });
  await test("frame data: signed endpoint addition wraps instead of widening", () => {
    const f = fixture();
    f.nodes.root = { field158: 2147483640, field154: 20, field4: "root" };
    equal(f.api.getRealData("root", 2147483641, false), null);
  });
  await test("frame data: start comparison skips count and a match skips next/policy", () => {
    const f = fixture();
    Object.defineProperty(f.nodes.root, "field154", { get() { throw new Error("Count read"); } });
    equal(f.api.getRealData("root", -1, false), null);
    throws(() => f.api.getRealData("root", 0, false), "Count read");
    const g = fixture();
    Object.defineProperty(g.nodes.root, "field4", { get() { throw new Error("Next read"); } });
    equal(g.api.getRealData("root", 0, "not reached"), "root");
  });
  await test("frame data: captures start before count and reads live next links", () => {
    const f = fixture();
    Object.defineProperty(f.nodes.root, "field154", {
      get() { f.nodes.root.field158 = 99; return 8; },
    });
    equal(f.api.getRealData("root", 7, false), "root");
    const g = fixture();
    Object.defineProperty(g.nodes.root, "field154", {
      get() { g.nodes.root.field4 = "root"; return 0; },
    });
    equal(g.api.getRealData("root", 8, false), null);
    equal(g.reads, ["root"]);
  });
  await test("frame data: required miss stores parameter before code then throws native error", () => {
    const f = fixture(), events = [];
    Object.defineProperty(f.errors, "parameter", { set(value) { events.push(["parameter", value]); } });
    let code = 0;
    Object.defineProperty(f.errors, "code", { set(value) { events.push(["code", value]); code = value; }, get() { return code; } });
    const error = throws(() => f.api.getRealData("root", -17, 255), "XApex error 0x24");
    equal(error.nativeCode, 0x24);
    equal(events, [["parameter", "-17"], ["code", 0x24]]);
  });
  await test("frame data: missing observations and malformed non-root cycles fail explicitly", () => {
    const f = fixture(); f.nodes.extra.field4 = "extra";
    throws(() => f.api.getRealData("root", 100, false), "bounded ring");
    f.nodes.extra.field4 = "missing";
    throws(() => f.api.getRealData("root", 100, false), "live frame-data node");
    throws(() => f.api.getRealData("root", 0.5, false), "signed frame");
    const g = fixture();
    throws(() => g.api.getRealData("root", 100, "yes"), "policy byte");
    g.world.getFrameDataNode = async () => g.nodes.root;
    throws(() => g.api.getRealData("root", 0, false), "synchronous");
  });
}
