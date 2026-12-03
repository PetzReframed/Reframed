import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createNativeRawFrameAlignment} from '../../web/petz/native-raw-frame-alignment.js';
import * as baselineStorage from '../../web/petz/native-raw-frame-storage.js';

// Test experiment. Complete a cold alignment pass then repeat it on the same
// group, retaining the row arrays' own index descriptors and aliases.
const storageUrl = new URL('../../web/petz/native-raw-frame-storage.js', import.meta.url);
const alignmentUrl = new URL('../../web/petz/native-raw-frame-alignment.js', import.meta.url);
const storageText = await readFile(storageUrl, 'utf8');
const alignmentText = await readFile(alignmentUrl, 'utf8');
const moduleUrl = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64');
function replaceOnce(text, old, next) {
  assert.equal(text.split(old).length, 2, old);
  return text.replace(old, () => next);
}
const batch = `
const rowDescriptors = new Map(), tableDescriptors = new Map();
function defineElements(values, length, accessor, cache) {
  if (length > 256) {
    for (let i = 0; i < length; i++) Object.defineProperty(values, i, accessor(i));
  } else {
    let descriptors = cache.get(length);
    if (!descriptors) {
      descriptors = Object.create(null);
      for (let i = 0; i < length; i++) descriptors[i] = accessor(i);
      cache.set(length, descriptors);
    }
    Object.defineProperties(values, descriptors);
  }
}
`;
let code = replaceOnce(storageText, 'export function createNativeRawFrameStorage', batch + 'export function createNativeRawFrameStorage');
for (const [fn, map] of [['tableAccessor','tableDescriptors'], ['elementAccessor','rowDescriptors']]) {
  code = replaceOnce(code, `for (let i = 0; i < length; i++) Object.defineProperty(values, i, ${fn}(i));`,
                     `defineElements(values, length, ${fn}, ${map});`);
}
const storage = moduleUrl(code);
const imports = alignmentText.replace(/(from ")(\.[^"]+)(")/g, (_, a, path, b) =>
  a + (path === './native-raw-frame-storage.js' ? storage : new URL(path, alignmentUrl).href) + b);
const candidate = {storage:await import(storage), align:(await import(moduleUrl(imports))).createNativeRawFrameAlignment};
const baseline = {storage:baselineStorage, align:createNativeRawFrameAlignment};

function group({storage, align}, species) {
  const balls = 67, count = 40, frameLength = 16 + 10 * balls;
  const bytes = Uint8Array.from({length:count * frameLength}, (_,i) => (i * 73 + 17) & 255);
  const node = {field144:new Int32Array(count), field164:'directory'};
  const header = {fieldae:[count], field496:['group'], fieldc66:Array.from({length:count}, (_,i) => i * frameLength)};
  const frames = new Map();
  const api = align({}, {
    getRawFrameNode:()=>node, getRawModificationHeader:()=>header, lockRawFrameMemory:()=>header,
    unlockRawFrameMemory(){}, getRawFramePointer(_actor,_header,offset) {
      let frame = frames.get(offset);
      if (!frame) {
        frame = storage.createNativeRawFrameStorage(bytes.subarray(offset, offset + frameLength), balls);
        frames.set(offset, frame);
      }
      return frame;
    }
  });
  return {
    run(){api.updateAlignment('node',0,species);},
    result() {
      assert.equal(frames.size, count);
      const frame = frames.get(0);
      const shapes = [frame,frame.points,frame.points[5],frame.rotations,frame.trailingBytes].map(obj =>
        Reflect.ownKeys(obj).map(key => {const d = Object.getOwnPropertyDescriptor(obj,key);
          return [key,d.enumerable,d.configurable,d.writable,typeof d.get,typeof d.set];}));
      assert.equal(frame.points[3], frame.points[3]);
      return {shapes,headings:[...node.field144],sample:[...frame.points[3],...frame.rotations[3],frame.trailingBytes[3]]};
    }
  };
}
for (const species of ['cat','dog']) {
  const expected = group(baseline,species), actual = group(candidate,species);
  for (const lane of [expected,actual]) {lane.run();lane.run();}
  assert.deepEqual(actual.result(), expected.result());
  for (let n=0;n<8;n++) {
    const timing = {};
    for (const [label,lane] of n%2 ? [['candidate',candidate],['baseline',baseline]] : [['baseline',baseline],['candidate',candidate]]) {
      const groups = Array.from({length:6},()=>group(lane,species));
      const start = performance.now();for (const g of groups) g.run();
      const warm = performance.now();for (const g of groups) g.run();
      timing[label] = {cold: warm-start, warm:performance.now()-warm};
    }
    console.log(JSON.stringify({species, groupFrames:40, groups:6, round:n, ms:timing}));
  }
}
