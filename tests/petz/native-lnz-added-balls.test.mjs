import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzAddedBalls } from "../../web/petz/native-lnz-added-balls.js";

const fields = ["fieldd7d4", "fielddfd4", "fielde7d4", "field1ca70", "fieldf7d4", "fieldefd4", "field74"];
function fixture(base = 2, added = 2) {
  const lnz = {
    field8: base, fieldc: added, field1510c: 77,
    field15110: new Int32Array(14 * Math.max(added, 1)).fill(-1),
    field8cc: { field0: [null, {}, 0, {}], field4: 4, field8: 4 },
    field8dc: Array.from({ length: 512 }, () => ({ field0: -1, field4: 9, field8: { field0: null, field4: 0, field8: 0 } })),
  };
  for (const field of fields) lnz[field] = new Int32Array(512).fill(99);
  return { lnz, api: createNativeLnzAddedBalls({}) };
}
test("copies the exact eight stores and scans every morph group, including uncopied rows", () => {
  const { lnz, api } = fixture();
  lnz.field15110.set([100, 101, 102, 103, 44, 55, 66, 7, 88, 109, 10, 3, 1, 113]);
  lnz.field15110[14 + 11] = 8;
  assert.equal(api.copy(lnz, 0, 1), undefined);
  assert.deepEqual(fields.map(field => lnz[field][2]), [44, 44, 55, 66, 7, 88, 10]);
  assert.equal(lnz.field8dc[2].field0, 1);
  assert.equal(lnz.field1510c, 9);
  assert.ok(fields.every(field => lnz[field][3] === 99));
  assert.equal(lnz.field8dc[3].field4, 9);
  assert.equal(lnz.field8dc[4].field4, 1);
});
test("zero and negative copy counts skip all backing and helper requirements but still reset morph max", () => {
  for (const count of [0, -1, -2147483648]) {
    const lnz = { fieldc: 0, field1510c: 77 };
    createNativeLnzAddedBalls({}).copy(lnz, undefined, count);
    assert.equal(lnz.field1510c, 0);
  }
});
test("nonpositive copies still scan signed group values with native increment overflow", () => {
  const { lnz, api } = fixture(0, 4);
  [-1, 2147483647, -2147483648, 4].forEach((group, i) => { lnz.field15110[i * 14 + 11] = group; });
  delete lnz.field8dc; delete lnz.field8cc;
  api.copy(lnz, -99, 0);
  assert.equal(lnz.field1510c, 5);
});
test("negative start fails at its first reached read without clamping or changing output", () => {
  const { lnz, api } = fixture();
  assert.throws(() => api.copy(lnz, -1, 1), /field15110\[-10\]/);
  assert.equal(lnz.fieldd7d4[1], 99);
  assert.equal(lnz.field1510c, 77);
});
test("signed start+count overflow skips copy but still runs texture cleanup", () => {
  const { lnz, api } = fixture(0, 0);
  delete lnz.field15110;
  api.copy(lnz, 2147483647, 1);
  assert.equal(lnz.field1510c, 0);
  assert.ok(lnz.field8dc.every(row => row.field4 === 1));
});
test("overlapping destination writes affect later source reads rather than copying a snapshot", () => {
  const { lnz, api } = fixture(0, 1);
  const backing = new Int32Array(32).fill(-1);
  backing[4] = 41; backing[5] = 52; backing[12] = -1;
  lnz.field15110 = backing.subarray(0, 14);
  lnz.fieldd7d4 = backing.subarray(5);
  api.copy(lnz, 0, 1);
  assert.equal(lnz.fielddfd4[0], 41);
  assert.equal(lnz.fielde7d4[0], 41);
});
test("failed later destination preserves all earlier stores and skips texture cleanup/morph publication", () => {
  const { lnz, api } = fixture();
  lnz.field15110[4] = 23; lnz.field15110[5] = 24;
  delete lnz.field1ca70;
  assert.throws(() => api.copy(lnz, 0, 1), /field1ca70/);
  assert.deepEqual([lnz.fieldd7d4[2], lnz.fielddfd4[2], lnz.fielde7d4[2]], [23, 23, 24]);
  assert.equal(lnz.fieldf7d4[2], 99);
  assert.equal(lnz.field8dc[511].field4, 9);
  assert.equal(lnz.field1510c, 77);
});
test("texture cleanup clears null slots for live balls and paints while preserving pointers/capacity", () => {
  const { lnz, api } = fixture(2, 1);
  lnz.field15110[12] = 2;
  lnz.field8dc[0].field0 = 0;
  lnz.field8dc[1].field0 = 1;
  const paints = [{ field34: 0 }, { field34: 1 }, { field34: -7 }, { field34: 2 }];
  lnz.field8dc[0].field8 = { field0: paints, field4: 4, field8: 8 };
  const inactive = lnz.field8dc[3];
  inactive.field4 = Uint8Array.of(9, 8);
  inactive.field8 = { field0: paints, field4: 4, field8: 8 };
  api.copy(lnz, 0, 1);
  assert.deepEqual(lnz.field8dc.slice(0, 3).map(row => row.field0), [-1, 1, -1]);
  assert.deepEqual(paints.map(paint => paint.field34), [-1, 1, -7, -1]);
  assert.deepEqual([...inactive.field4], [1, 8]);
  assert.equal(inactive.field8.field0, paints);
  assert.equal(inactive.field8.field8, 8);
  assert.equal(inactive.field8.field4, 0);
});
test("missing texture backing is checked only for a nonnegative texture and preserves copied stores", () => {
  const f = fixture(0, 1);
  delete f.lnz.field8cc;
  f.api.copy(f.lnz, 0, 1);
  const g = fixture(0, 1);
  delete g.lnz.field8cc;
  g.lnz.field15110[12] = 0;
  assert.throws(() => g.api.copy(g.lnz, 0, 1), /texture vector/);
  assert.equal(g.lnz.field8dc[0].field0, 0);
  assert.equal(g.lnz.field1510c, 77);
});
test("texture lookup clears indices at or above logical count or with null vector backing", () => {
  const { lnz, api } = fixture(0, 2);
  lnz.field8cc = { field0: [{}, {}, {}, undefined], field4: 3, field8: 4 };
  lnz.field15110[12] = 2;
  lnz.field15110[14 + 12] = 3;
  api.copy(lnz, 0, 2);
  assert.deepEqual([lnz.field8dc[0].field0, lnz.field8dc[1].field0], [2, -1]);
  lnz.field8cc = { field0: null, field4: 0, field8: 0 };
  lnz.field15110[12] = 4;
  api.copy(lnz, 0, 1);
  assert.equal(lnz.field8dc[0].field0, -1);
});
test("base count is reloaded per source row but destination index is captured for all stores in a row", () => {
  const { lnz, api } = fixture(0, 2);
  lnz.field15110[4] = 12; lnz.field15110[18] = 34;
  const outlines = lnz.fieldd7d4;
  Object.defineProperty(lnz, "fieldd7d4", { get() { lnz.field8 = 1; return outlines; } });
  api.copy(lnz, 0, 2);
  assert.deepEqual([outlines[0], outlines[1], outlines[2]], [12, 99, 34]);
  assert.deepEqual([lnz.fielddfd4[0], lnz.fielddfd4[1], lnz.fielddfd4[2]], [12, 99, 34]);
});
test("texture pointer vector is read anew for each nonnegative index", () => {
  const { lnz, api } = fixture(2, 1);
  lnz.field8dc[0].field0 = 0; lnz.field8dc[1].field0 = 1;
  let lookups = 0;
  Object.defineProperty(lnz, "field8cc", { get() { return { field0: ++lookups === 1 ? [null, null] : [{}, {}] }; } });
  api.copy(lnz, 0, 1);
  assert.equal(lookups, 2);
  assert.deepEqual(lnz.field8dc.slice(0, 2).map(row => row.field0), [-1, 1]);
});
test("active paint count and entry pointer remain live on each ascending iteration", () => {
  const { lnz, api } = fixture(1, 1);
  const paints = { field0: [], field4: 1, field8: 2 };
  const later = { field34: 0 };
  paints.field0.push({ get field34() { paints.field0 = [null, later]; paints.field4 = 2; return -1; } });
  lnz.field8dc[0].field8 = paints;
  api.copy(lnz, 0, 1);
  assert.equal(later.field34, -1);
  assert.equal(paints.field4, 2);
});
test("morph scan captures added count before resetting the destination maximum", () => {
  const { lnz, api } = fixture(0, 2);
  lnz.field15110[11] = 2; lnz.field15110[25] = 8;
  let maximum = 77;
  Object.defineProperty(lnz, "field1510c", {
    get: () => maximum,
    set(value) { maximum = value; if (value === 0) lnz.fieldc = 0; },
  });
  api.copy(lnz, 99, 0);
  assert.equal(maximum, 9);
});
test("unused-row failure retains flag/texture writes and does not clear that paint count", () => {
  const { lnz, api } = fixture(0, 0);
  const unused = lnz.field8dc[1];
  unused.field8 = { field4: 3, field8: 9 };
  assert.throws(() => api.copy(lnz, 2147483647, 1), /explicit pointer/);
  assert.equal(lnz.field8dc[0].field4, 1);
  assert.equal(unused.field0, -1);
  assert.equal(unused.field4, 1);
  assert.equal(unused.field8.field4, 3);
  assert.equal(lnz.field8dc[2].field4, 9);
  assert.equal(lnz.field1510c, 77);
});

import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
test('fixTextures visits live shared paint rows at base and interior addresses without copying payload',()=>{
 for(const offset of [0,12]){const{lnz,api}=fixture(1,0),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),base=heap.hostServices.allocateNativePetConstruction(offset+0x120),raw=heap.bytes(base,offset,0x120),data=new DataView(raw.buffer,raw.byteOffset,raw.length);data.setInt32(0x34,0,true);data.setInt32(0xc4,1,true);lnz.field8dc[0].field8={field0:raw,field4:2,field8:2};const before=raw.slice();api.fixTextures(lnz);assert.equal(data.getInt32(0x34,true),-1);assert.equal(data.getInt32(0xc4,true),1);for(let i=0;i<raw.length;i++)if(i<0x34||i>=0x38)assert.equal(raw[i],before[i]);}
});
test('texture lookup reads a shared-heap pointer vector through its DWORD slots',()=>{
 const{lnz,api}=fixture(2,1),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),slots=heap.hostServices.allocateNativePetConstruction(16),texture=heap.hostServices.allocateNativePetConstruction(4);
 // An LnZ field8cc.field0 read through the shared heap resolves to the raw slot allocation.
 heap.writePointer(slots,4,texture);lnz.field8cc.field0=slots;
 lnz.field15110[12]=1;lnz.field8dc[0].field0=0;lnz.field8dc[1].field0=1;
 api.copy(lnz,0,1);
 assert.deepEqual(lnz.field8dc.slice(0,3).map(row=>row.field0),[-1,1,1]);
 lnz.field8dc[0].field0=4;
 const paints=heap.hostServices.allocateNativePetConstruction(0x90),paintView=new DataView(heap.bytes(paints).buffer);
 paintView.setInt32(0x34,4,true);lnz.field8dc[1].field8={field0:paints,field4:1,field8:1};
 api.fixTextures(lnz);
 assert.equal(lnz.field8dc[0].field0,-1);
 assert.equal(paintView.getInt32(0x34,true),-1);
});
