import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {updateNativeAreaMediaState} from '../../web/petz/native-area-media-state.js';

function fixture() {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const area = heap.hostServices.allocateNativePetConstruction(0xaf4), first = heap.hostServices.allocateNativePetConstruction(16), second = heap.hostServices.allocateNativePetConstruction(24);
  heap.writePointer(area, 0x9b8, first); heap.writePointer(area, 0x690, second);
  return {heap, area, first, second, data: new DataView(area.buffer)};
}
test('all original media combinations produce the native pending state without consuming current state', () => {
  for (let bits = 0; bits < 8; bits++) {
    const f = fixture(); f.area[0x6a9] = f.area[0x694] = 1;
    f.first[12] = bits & 1; f.first[13] = bits & 2; f.second[20] = bits & 4;
    f.data.setInt32(0x6a4, -1, true);
    updateNativeAreaMediaState(f.area);
    const expected = (bits & 3 ? 2 : 0) + (bits & 4 ? 1 : 0);
    assert.equal(f.data.getInt32(0x9c4, true), expected + 1); assert.equal(f.area[0x9c8], 1);
    assert.equal(f.data.getInt32(0x6a4, true), -1); assert.equal(f.data.getInt32(0x9c0, true), 0);
  }
});
test('pending transition returns before any media pointer access; disabled owners are not sampled', () => {
  const f = fixture(); f.data.setInt32(0x9c4, 3, true); f.heap.hostServices.freeNativePetConstruction(f.first);
  f.area[0x6a9] = 1; const before = f.area.slice(); updateNativeAreaMediaState(f.area); assert.deepEqual(f.area, before);
  f.data.setInt32(0x9c4, 0, true); f.area[0x6a9] = 0; f.data.setInt32(0x6a4, 0, true);
  updateNativeAreaMediaState(f.area); assert.equal(f.data.getInt32(0x9c4, true), 0);
});
test('special0-to2 and2-to0 preserve exact intermediate flags and pending values', () => {
  const f = fixture(); f.area[0x9bf] = f.area[0x6a9] = f.first[12] = 1;
  updateNativeAreaMediaState(f.area);
  assert.deepEqual([f.data.getInt32(0x9c0,true),f.data.getInt32(0x9c4,true),f.area[0x9c8]], [1,3,0]);
  f.data.setInt32(0x9c4,0,true); f.data.setInt32(0x6a4,2,true); f.first[12] = 0;
  updateNativeAreaMediaState(f.area);
  assert.deepEqual([f.data.getInt32(0x9c0,true),f.data.getInt32(0x9c4,true),f.area[0x9c8]], [2,1,0]);
});
