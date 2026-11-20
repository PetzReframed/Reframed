import { createNativeFrameBounds } from "/petz/native-frame-bounds.js";

export default async function runNativeFrameBoundsTests(test, equal, assert) {
  const fixture = () => {
    const node = { field150: 2, field9cc: [1, 0], field184: { field35cc: [0, 0, 0, 0] } };
    const state = {}, frame = { field544: { points: [[10, 20, 30], [-20, -30, -40], [40, 50, 60], [300, 300, 300]] },
      field144: [2, 4, 0, 64] };
    const api = createNativeFrameBounds({}, { getRawFrameNode: () => node });
    return { node, state, frame, api };
  };
  await test("native bounds includes zero radii, excludes inactive additions and publishes padded XY only", () => {
    const f = fixture(); f.api.apply("base", f.state, f.frame, 4);
    equal(f.state, { field108: -39, field10c: 45, field104: -29, field110: 55,
      field118: 60, field114: -44, field11c: 104 });
    equal([f.frame.field0, f.frame.field2, f.frame.field4, f.frame.field6, f.frame.field8, f.frame.fielda],
      [-29, -39, -44, 45, 55, 60]);
  });
  await test("native empty bounds preserves inverted sentinels rather than inventing a zero rectangle", () => {
    const f = fixture(); f.node.field184.field35cc.fill(1);
    f.api.apply("base", f.state, f.frame, 4);
    equal([f.frame.field0, f.frame.field2, f.frame.field4, f.frame.field6, f.frame.field8, f.frame.fielda],
      [9994, 9994, 9999, -9994, -9994, -9999]);
    equal(f.state.field11c, -19998);
    delete f.node.field150; delete f.node.field184;
    f.api.apply("base", f.state, {}, 0);
    equal(f.state.field104, 9994);
  });
  await test("native bounds keeps full cold values and wraps only cached short coordinates", () => {
    const f = fixture(); f.frame.field544.points[0] = [-32768, -32768, -32768]; f.frame.field144[0] = 32767;
    f.api.apply("base", f.state, f.frame, 1);
    equal(f.state.field104, -65540); equal(f.frame.field114, -65540);
    equal(f.frame.field0, -4); equal(f.frame.field4, 1);
    equal(f.state.field114, -65535);
  });
  await test("native bounds reads X/Y twice and captures Z once", () => {
    const f = fixture(), reads = [];
    f.frame.field544.points[0] = new Proxy([10, 20, 30], { get(target, key) {
      if (["0", "1", "2"].includes(key)) reads.push(key);
      return target[key];
    } });
    f.api.apply("base", f.state, f.frame, 1);
    equal(reads, ["0", "0", "1", "1", "2"]);
  });
  await test("native bounds captures activity indexing separately from the live base gate", () => {
    const f = fixture(); let reads = 0;
    Object.defineProperty(f.node, "field150", { get() { return ++reads === 1 ? 1 : 0; } });
    let message = "";
    try { f.api.apply("base", f.state, f.frame, 1); } catch (cause) { message = cause.message; }
    assert(message.includes("added activity[-1]"), message);
    equal(f.state, {});
  });
  await test("native bounds captures the point header before loading radius", () => {
    const f = fixture();
    Object.defineProperty(f.frame.field144, 0, { get() {
      f.frame.field544 = { points: [[300, 300, 300]] }; return 2;
    } });
    f.api.apply("base", f.state, f.frame, 1);
    equal(f.state.field104, 3); equal(f.state.field10c, 17);
  });
  await test("native bounds preserves duplicate depth publications and native state write order", () => {
    const f = fixture(), writes = [];
    const state = new Proxy(f.state, { set(target, key, value) { writes.push(`state.${key}`); target[key] = value; return true; } });
    const frame = new Proxy(f.frame, { set(target, key, value) { writes.push(`frame.${key}`); target[key] = value; return true; } });
    f.api.apply("base", state, frame, 1);
    equal(writes, ["frame.field114", "frame.field118", "frame.field11c", "frame.field120",
      "state.field108", "state.field10c", "state.field104", "state.field110",
      "frame.field0", "frame.field2", "frame.field4", "frame.field6", "frame.field8", "frame.fielda",
      "frame.field128", "state.field118", "frame.field128", "frame.field124", "state.field114",
      "frame.field124", "frame.field12c", "state.field11c", "frame.field12c"]);
  });
  await test("native omitted balls do not require point or radius observations", () => {
    const f = fixture(); f.node.field184.field35cc.fill(255);
    delete f.frame.field544; delete f.frame.field144;
    f.api.apply("base", f.state, f.frame, 4);
    equal(f.state.field104, 9994);
  });
}
