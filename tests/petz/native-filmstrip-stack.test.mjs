import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeFilmstripPlayback } from '../../web/petz/native-filmstrip-playback.js';
import { nativeStackStorage, nativeStackWords } from '../../web/petz/native-stack-storage.js';
import { createNativeTextureBitmapStorage } from '../../web/petz/native-texture-bitmap-storage.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const film = createNativeTextureBitmapStorage(allocate(0x150)), stack = nativeStackStorage(allocate(0xa4));
  const raw = allocate(256 * 4);
  raw.fill(0xa5);
  stack.words = raw;
  stack.field94 = 256;
  film.field114 = stack;
  film.field112 = -1;
  film.fieldc = 1;
  const sprite = { field10: new TextEncoder().encode('FootA\0'), field14: 0, field1c: 3, field18: allocate(3 * 24) };
  film.field148 = { field84: [sprite], field88: 1 };
  const rect = { field0: 0, field4: 0, field8: 20, fieldc: 20 };
  return { heap, allocate, raw, stack, film, rect, api: createNativeFilmstripPlayback(heap.hostServices) };
}

test('a named filmstrip plays the live queue without installing 256 indexed accessors', () => {
  const { raw, stack, film, rect, api } = fixture();
  const define = Object.defineProperty;
  let accessors = 0;
  try {
    Object.defineProperty = (target, key, descriptor) => {
      if (Array.isArray(target) && target.length === 256 && descriptor.get) accessors++;
      return define(target, key, descriptor);
    };
    api.selectNamed(film, 'FootA');
    assert.deepEqual([...raw.slice(0, 13)], [0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0xa5]);
    raw[0] = 2;
    for (const frame of [2, 1, 2]) {
      assert.equal(api.step(film, rect), true);
      assert.equal(film.field112, frame);
    }
    assert.equal(api.step(film, rect), false);
    assert.deepEqual([stack.field90, stack.field98], [3, 3]);
  } finally { Object.defineProperty = define; }
  assert.equal(accessors, 0);
});

test('first external access exposes one complete live filmstrip word Array without binding it again', () => {
  const { heap, raw, stack, film, rect, api } = fixture();
  api.selectNamed(film, 'FootA');
  heap.bindView = () => assert.fail('the selected queue already has a bound view');
  const words = nativeStackWords(raw);
  assert.ok(Array.isArray(words));
  assert.equal(stack.words, words);
  assert.equal(heap.owner(words), raw);
  assert.equal(words.backing, raw);
  assert.equal(words.length, 256);
  assert.equal(Object.keys(words).length, 256);
  const last = Object.getOwnPropertyDescriptor(words, 255);
  assert.equal(last.enumerable, true);
  assert.equal(last.configurable, false);
  assert.equal(typeof last.get, 'function');
  assert.equal(typeof last.set, 'function');
  assert.equal(words[255], 0xa5a5a5a5 | 0);
  words[255] = 0xffffffff;
  assert.equal(raw.at(-1), 255);
  assert.equal(words[255], -1);
  words[0] = 1;
  assert.equal(api.step(film, rect), true);
  assert.equal(film.field112, 1);
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => words[0], /freed/);
});

test('step reloads the backing pointer after selection and before each subsequent frame', () => {
  const { heap, allocate, raw, stack, film, rect, api } = fixture();
  api.selectNamed(film, 'FootA');
  const replacement = allocate(12);
  replacement[0] = 2;
  heap.writePointer(stack, 0x9c, replacement);
  assert.equal(api.step(film, rect), true);
  assert.equal(film.field112, 2);
  stack.words = raw;
  assert.equal(api.step(film, rect), true);
  assert.equal(film.field112, 1);
  assert.equal(stack.field98, 2);
});

test('a replaced heap binder sees the complete word Array before the first frame write', () => {
  const { heap, raw, stack, film, api } = fixture();
  const bind = heap.bindView;
  let observed;
  heap.bindView = function (view, owner) {
    if (owner === raw) {
      assert.equal(this, heap);
      assert.equal(observed, undefined);
      observed = view;
      assert.equal(Object.keys(view).length, 256);
      assert.equal(view[0], 0xa5a5a5a5 | 0);
      view[255] = -7;
    }
    return bind.call(this, view, owner);
  };
  api.selectNamed(film, 'FootA');
  assert.ok(Array.isArray(observed));
  assert.equal(stack.words, observed);
  assert.deepEqual(observed.slice(0, 3), [0, 1, 2]);
  assert.equal(observed[255], -7);
});
