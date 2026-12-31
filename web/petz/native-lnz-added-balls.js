import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// Added-ball copier472880..472949 and texture fixup46e5e0..46e6c6.
// Executable SHA256908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Full-byte/callsite evidence: tests/petz/test_native_lnz_added_balls.py.
//
// Canonical LnZ backing: field15110 is a flattened Int32Array of fourteen
// DWORDs per definition. Scalar destination arrays are Int32Array. field8dc
// contains live 0x14 records {field0:texture,field4:byte,field8:paintVector};
// paintVector={field0:shared backing or Array of0x90 records,field4:count,field8:capacity}.
// Texture pointers are field8cc.field0 with count field8cc.field4. Original
// 46e5e0 indexes field8cc.field0 without checking null or count (see
// petz/engine/bugs/original/texture-fixup-reads-past-the-texture-list.md).
// Indices at or above the loaded texture count or backing clear to -1.
// Paint texture is field34.
//
// copy(lnz,start,count) returns undefined. count<=0 skips copying AND texture
// fixup, but always scans all fieldc definitions for morph maximum+1. The
// signed start+count and morph increment wrap as x86 DWORD operations do.
// Overlapping typed-array backing remains live through every individual store.
// Negative/out-of-backing accesses fail when reached; no clamping or rollback.
// Cleanup519180 is an actual `ret8`: unused paint counts are cleared without
// destroying entries or freeing allocations. No host services are required.
const fail = name => { throw new Error(`Native LnZ added balls require ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail(name);
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const slot = (values, index, name, Type = Int32Array) => {
  if (!(Type === Array ? Array.isArray(values) : values instanceof Type)
    || !Number.isInteger(index) || index < 0 || index >= values.length) fail(`${name}[${index}] backing`);
  return values;
};
const read = (values, index, name) => slot(values, index, name)[index];
const write = (values, index, value, name) => { slot(values, index, name)[index] = value; };
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const nil = value => value === null || value === 0;
const rowAt = (rows, index) => record(slot(rows, index, "field8dc", Array)[index], "ball texture record");

export function createNativeLnzAddedBalls(world) {
  function fixTextures(lnz) {
    const total = (signed(lnz.fieldc) + signed(lnz.field8)) | 0;
    const rows = lnz.field8dc;
    const missingTexture = index => {
      const vector = record(lnz.field8cc, "texture vector");
      const count = vector.field4 === undefined ? undefined : signed(vector.field4);
      let pointers = pointer(vector.field0);
      if (nil(pointers)) return true;
      // A shared-heap vector pointer resolves to its raw allocation; read its DWORD slots.
      const heap = nativeRuntimeMemoryFor(pointers);
      if (heap) pointers = heap.pointerWords(pointers);
      if (!Array.isArray(pointers)) fail("texture pointers backing");
      if ((count !== undefined && index >= count) || index >= pointers.length) return true;
      return nil(pointer(pointers[index]));
    };
    for (let ball = 0; ball < total; ball++) {
      const row = rowAt(rows, ball), texture = signed(row.field0);
      if (texture >= 0 && missingTexture(texture)) row.field0 = -1;
    }
    for (let ball = Math.max(0, total); ball < 512; ball++) {
      const row = rowAt(rows, ball);
      row.field0 = -1;
      if (row.field4 instanceof Uint8Array) {
        slot(row.field4, 0, "texture flag", Uint8Array)[0] = 1;
      } else row.field4 = 1;
      const paints = record(row.field8, "paint vector");
      // Both arguments are read before519180's verified empty body.
      signed(paints.field4);
      pointer(paints.field0);
      paints.field4 = 0;
    }
    for (let ball = 0; ball < total; ball++) {
      const paints = record(rowAt(rows, ball).field8, "paint vector");
      for (let entry = 0; entry < signed(paints.field4); entry++) {
        const storage=paints.field0,heap=nativeRuntimeMemoryFor(storage);
        let paint;if(heap){const owner=heap.owner(storage),offset=heap.bytes(storage).byteOffset-heap.bytes(owner).byteOffset+entry*0x90;paint=createNativeHeapRecordViews(heap,owner).record(offset,0x90);}else paint=record(slot(storage,entry,"paint records",Array)[entry],"paint record");
        const texture = signed(paint.field34);
        if (texture >= 0 && missingTexture(texture)) paint.field34 = -1;
      }
    }
  }
  function copy(lnz, start, count) {
    record(lnz, "LnZ receiver");
    if (signed(count) > 0) {
      signed(start);
      const end = (start + count) | 0;
      if (start < end) {
        const definitions = lnz.field15110;
        for (let added = start; added < end; added++) {
          const base = signed(lnz.field8);
          const ball = (base + added) | 0, offset = added * 14;
          for (const [source, destination] of [[4, "fieldd7d4"], [4, "fielddfd4"],
            [5, "fielde7d4"], [6, "field1ca70"], [7, "fieldf7d4"], [8, "fieldefd4"]]) {
            const value = read(definitions, offset + source, "field15110");
            write(lnz[destination], ball, value, destination);
          }
          const texture = read(definitions, offset + 12, "field15110");
          rowAt(lnz.field8dc, ball).field0 = texture;
          const category = read(definitions, offset + 10, "field15110");
          write(lnz.field74, ball, category, "field74");
        }
      }
      fixTextures(lnz);
    }
    const addedCount = signed(lnz.fieldc);
    lnz.field1510c = 0;
    if (addedCount > 0) {
      const definitions = lnz.field15110;
      for (let added = 0; added < addedCount; added++) {
        const group = (read(definitions, added * 14 + 11, "field15110") + 1) | 0;
        if (group > signed(lnz.field1510c)) lnz.field1510c = group;
      }
    }
  }
  return { copy, fixTextures };
}
