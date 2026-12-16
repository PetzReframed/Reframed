import test from "node:test";
import assert from "node:assert/strict";
import { createNativeCartesianRecordStorage } from "../../web/petz/native-cartesian-buffers.js";
import { createNativeCatLegExtensions } from "../../web/petz/native-cat-leg-extensions.js";
import { createNativeDogLegExtensions } from "../../web/petz/native-dog-leg-extensions.js";

// A copy of the outer array keeps the same live coordinate accessors but
// takes the ordinary row path. The last translation reaches ball 65 twice.
function extend(create, count, packed, switching) {
  const records = [0, 1].map(seed => {
    const bytes = new Uint8Array(count * 10 + 1).subarray(1);
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.imul(0x41c64e6d, i + seed) >>> 19;
    const { points } = createNativeCartesianRecordStorage(bytes);
    return { bytes, points: packed ? points : points.slice() };
  });
  const trace = [];
  let headers = 0, reads = 0;
  const header = { get points() {
    trace.push("points");
    return records[switching ? (++reads >> 3) & 1 : 0].points;
  } };
  const frame = { get field544() {
    trace.push("header");
    return switching && ++headers % 2 === 0 ? records[1] : header;
  } };
  const legs = create({}, { getRawFrameNode: () => ({}) });
  const run = () => legs.apply("node", frame, 0x7fffffff, -0x80000000);
  if (count === 65) assert.throws(run, /points\[65\]/);
  else run();
  return { trace, bytes: records.map(record => record.bytes) };
}

for (const [species, create] of [["cat", createNativeCatLegExtensions], ["dog", createNativeDogLegExtensions]]) {
  test(`${species} leg extensions preserve live Cartesian reads and the written prefix of a short frame`, () => {
    for (const count of [66, 65]) for (const switching of [false, true]) {
      assert.deepEqual(extend(create, count, true, switching), extend(create, count, false, switching));
    }
  });
}
