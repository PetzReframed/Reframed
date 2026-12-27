import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import {
  openNativeApplicationBundle,
  loadNativeApplicationPayload,
  uniqueNativeApplicationBytes,
  takeNativeApplicationBytes,
  nativeApplicationBytesProof,
} from '../../web/petz/native-application-loader.js';
import {
  createBrowserRuntimeFilesystem,
  isRuntimeFilesystemSnapshot,
} from '../../web/petz/browser-runtime-filesystem.js';
import {
  allocateNativeAutomaticBytes,
  createNativeRuntimeMemory,
} from '../../web/shared/native-runtime-memory.js';
import {
  nativeStackWords,
  nativePlaybackWords,
  exposePlaybackWords,
  readPlaybackWord,
  appendNativeFilmstripWord,
  readNativeFilmstripWord,
  nativeStackWordsSpan,
  nativeStackStorage,
} from '../../web/petz/native-stack-storage.js';
import { nativeBallzDwords } from '../../web/petz/native-ballz-storage.js';
import {
  createNativeActorStorage,
  nativeGlobalPetStateStorage,
  nativePlainHeapRecord,
} from '../../web/petz/native-actor-storage.js';

const BUNDLE_KEYS = [
  'breeds', 'case', 'family', 'adoption', 'nursery', 'enchantedBox', 'commands',
  'familyToys', 'adoptionToys', 'sounds', 'application', 'media', 'files',
  'gotoIcons', 'intro', 'editor', 'suitcase', 'mouse', 'icon', 'ui', 'splash',
  'palette', 'fonts', 'cursor', 'clothes',
];

const sha256Hex = bytes => createHash('sha256').update(bytes).digest('hex');

function createBundleFixture(v2Files = null) {
  const bodies = new Map();
  const requests = [];
  const putJson = value => {
    const body = Buffer.from(JSON.stringify(value));
    const sha256 = sha256Hex(body);
    const file = `${sha256}.json`;
    bodies.set(`/bundle/${file}`, body);
    return { file, sha256, size: body.length };
  };
  const entries = BUNDLE_KEYS.map(key => ({ key, ...putJson({ key }) }));
  const strings = putJson({});
  const manifest = {
    format: v2Files ? 'petz-native-application-v2' : 'petz-native-application-v1',
    strings,
    entries,
  };
  if (v2Files) {
    const files = [];
    let total = 0;
    for (const [name, raw] of Object.entries(v2Files)) {
      const body = Buffer.from(raw);
      const sha256 = sha256Hex(body);
      const file = `${sha256}.bin`;
      bodies.set(`/bundle/${file}`, body);
      files.push({ name, file, sha256, size: body.length });
      total += body.length;
    }
    if (files.length) manifest.bytes = { size: total, files };
  }
  function replace(target, value) {
    Object.assign(target, putJson(value));
  }
  const options = {
    manifestUrl: '/bundle/manifest.json',
    cryptoImpl: webcrypto,
    cacheStorage: null,
    fetchImpl: async url => {
      requests.push(url);
      if (url.endsWith('/manifest.json')) return { ok: true, json: async () => manifest };
      const body = bodies.get(url.replace(/\?nostore$/, ''));
      if (!body) return { ok: false, status: 404 };
      return {
        ok: true,
        arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength),
      };
    },
  };
  return { bodies, entries, manifest, requests, replace, options };
}

test('bundle restoration avoids Object.keys allocations and ignores inherited enumerable fields', async () => {
  const bytesA = Uint8Array.of(10, 20, 30, 40, 50, 60);
  const bytesB = Uint8Array.of(70, 80, 90, 100);
  const f = createBundleFixture({ 'A.bin': bytesA, 'B.bin': bytesB });
  const strTable = {};
  const strKeys = [];
  for (let i = 0; i < 16; i++) {
    const text = `resource-label-${i}`;
    const digest = sha256Hex(text);
    strTable[digest] = text;
    strKeys.push(digest);
  }
  f.replace(f.manifest.strings, strTable);
  const filesEntry = f.entries.find(entry => entry.key === 'files');
  const familyEntry = f.entries.find(entry => entry.key === 'family');
  const rows = strKeys.map((digest, index) => ({
    label: { $nativeString: digest },
    sha256: sha256Hex(bytesA),
    encoded: { $nativeBytes: ['A.bin', 0, bytesA.length, 1] },
    index,
  }));
  f.replace(filesEntry, { rows });
  f.replace(familyEntry, {
    title: { $nativeString: strKeys[0] },
    part: { encoded: { $nativeBytes: ['B.bin', 1, 2] } },
  });

  const originalKeys = Object.keys;
  let keyArrayCalls = 0;
  Object.prototype.inheritedProbe = 'ignored';
  Object.keys = value => {
    keyArrayCalls++;
    return originalKeys(value);
  };
  try {
    const bundle = await openNativeApplicationBundle(f.options);
    const partial = bundle.payload({ partial: true });
    assert.equal(partial.files.rows[0].label, 'resource-label-0');
    assert.equal(partial.files.rows[0].inheritedProbe, 'ignored');
    assert.equal(Object.hasOwn(partial.files.rows[0], 'inheritedProbe'), false);
    await bundle.loadModules(['A.bin']);
    bundle.attach(partial.files);
    bundle.discard(partial.family);
    assert.equal(keyArrayCalls, 0);
    assert.deepEqual(partial.files.rows[0].encoded, bytesA);
    assert.equal(partial.files.rows[0].encoded, partial.files.rows[1].encoded);
    assert.equal(nativeApplicationBytesProof(partial.files.rows[0].encoded), sha256Hex(bytesA));
    assert.equal(partial.family.part.encoded, null);
  } finally {
    Object.keys = originalKeys;
    delete Object.prototype.inheritedProbe;
  }

  f.replace(familyEntry, { bad: { $nativeString: strKeys[0], extra: 1 } });
  await assert.rejects(loadNativeApplicationPayload(f.options), /Missing native application resource string/);

  const bundle2 = await openNativeApplicationBundle((() => {
    const g = createBundleFixture({});
    g.replace(g.manifest.strings, strTable);
    return g.options;
  })());
  const holder = {};
  Object.defineProperty(holder, '$nativeString', { value: strKeys[0], enumerable: false });
  assert.throws(() => bundle2.attach({ holder }), /Missing native application resource string/);
});

test('attaching one reference before discarding the remaining reference enables zero-copy handoff', async () => {
  const raw = Uint8Array.of(1, 3, 5, 7, 9, 11, 13, 15);
  const digest = sha256Hex(raw);
  const f = createBundleFixture({ 'A.bin': raw, 'B.bin': raw });
  const kitchenPacket = {
    row: { sha256: digest, encoded: { $nativeBytes: ['B.bin', 0, raw.length, 1] } },
  };
  const body = Buffer.from(JSON.stringify(kitchenPacket));
  const packetHash = sha256Hex(body);
  f.entries.push({ key: 'kitchen', file: `${packetHash}.json`, sha256: packetHash, size: body.length });
  f.bodies.set(`/bundle/${packetHash}.json`, body);
  f.replace(f.entries.find(e => e.key === 'files'), {
    row: { sha256: digest, encoded: { $nativeBytes: ['A.bin', 0, raw.length, 1] } },
  });

  const bundle = await openNativeApplicationBundle(f.options);
  const partial = bundle.payload({ partial: true });
  await bundle.loadModules(['A.bin']);
  bundle.attach(partial.files);
  const restoredBytes = partial.files.row.encoded;
  assert.ok(restoredBytes instanceof Uint8Array);
  assert.equal(restoredBytes.byteOffset, 0);
  assert.equal(restoredBytes.buffer.byteLength, raw.length);
  // While the second reference is still pending, taking exclusive ownership must be refused.
  assert.equal(uniqueNativeApplicationBytes(partial.files.row, 'encoded'), null);
  assert.equal(takeNativeApplicationBytes(partial.files.row, 'encoded'), null);

  // Once the unattached duplicate reference is discarded, the sole attached holder owns the buffer.
  bundle.discard(partial.kitchen);
  assert.equal(partial.kitchen.row.encoded, null);
  assert.equal(uniqueNativeApplicationBytes(partial.files.row, 'encoded'), restoredBytes);
  const taken = takeNativeApplicationBytes(partial.files.row, 'encoded');
  assert.equal(taken, restoredBytes);
  assert.equal(partial.files.row.encoded, null);
  assert.equal(takeNativeApplicationBytes(partial.files.row, 'encoded'), null);

  // When both references are attached, neither holder can take shared ownership.
  const bundleShared = await openNativeApplicationBundle(f.options);
  await bundleShared.loadModules(['A.bin']);
  const sharedPayload = bundleShared.payload({ partial: true });
  assert.equal(sharedPayload.files.row.encoded, sharedPayload.kitchen.row.encoded);
  assert.equal(takeNativeApplicationBytes(sharedPayload.files.row, 'encoded'), null);
  assert.equal(takeNativeApplicationBytes(sharedPayload.kitchen.row, 'encoded'), null);
});

test('v1 multi-part byte table reuses whole-part buffers while isolating subranges and spanning ranges', async () => {
  const f = createBundleFixture(null);
  const part0 = Buffer.from([11, 12, 13, 14, 15, 16]);
  const part1 = Buffer.from([21, 22, 23, 24, 25, 26, 27, 28]);
  const parts = [part0, part1].map(part => {
    const sha256 = sha256Hex(part);
    const file = `${sha256}.bin`;
    f.bodies.set(`/bundle/${file}`, part);
    return { file, sha256, size: part.length };
  });
  f.manifest.bytes = { size: part0.length + part1.length, parts };
  f.replace(f.entries[0], {
    whole0: { encoded: { $nativeBytes: [0, 6] } },
    whole1: { encoded: { $nativeBytes: [6, 8] } },
    sub1: { encoded: { $nativeBytes: [8, 4] } },
    span: { encoded: { $nativeBytes: [4, 4] } },
  });

  const payload = await loadNativeApplicationPayload(f.options);
  const { whole0, whole1, sub1, span } = payload.breeds;
  for (const item of [whole0, whole1, sub1, span]) {
    assert.equal(item.encoded.byteOffset, 0);
    assert.equal(item.encoded.buffer.byteLength, item.encoded.length);
  }
  assert.notEqual(whole1.encoded.buffer, sub1.encoded.buffer);
  assert.notEqual(whole0.encoded.buffer, span.encoded.buffer);
  assert.deepEqual(whole0.encoded, Uint8Array.from(part0));
  assert.deepEqual(whole1.encoded, Uint8Array.from(part1));
  assert.deepEqual(sub1.encoded, Uint8Array.of(23, 24, 25, 26));
  assert.deepEqual(span.encoded, Uint8Array.of(15, 16, 21, 22));

  // Transferring whole-part buffers must never detach sibling subranges or spanning resources.
  structuredClone(whole0.encoded.buffer, { transfer: [whole0.encoded.buffer] });
  structuredClone(whole1.encoded.buffer, { transfer: [whole1.encoded.buffer] });
  assert.deepEqual(sub1.encoded, Uint8Array.of(23, 24, 25, 26));
  assert.deepEqual(span.encoded, Uint8Array.of(15, 16, 21, 22));
});

function referenceNormalize(input) {
  const fail = n => { throw Error(`Browser runtime filesystem requires ${n}.`); };
  const text = x => {
    if (typeof x === 'string') return x.split('\0')[0];
    if (!(x instanceof Uint8Array) || x.indexOf(0) < 0) fail('terminated ANSI path');
    return String.fromCharCode(...x.subarray(0, x.indexOf(0)));
  };
  const original = text(input).replaceAll('/', '\\').split('\\').filter((p, i) => i === 0 || p !== '.').join('\\');
  const s = /^[a-z]:\\?$/i.test(original) ? `${original.slice(0, 2)}\\` : original.replace(/\\+$/, '');
  if (!/^[a-z]:\\/i.test(s) || s.split('\\').some(p => p === '.' || p === '..') || [...s].some(c => c.charCodeAt(0) > 255)) {
    fail('absolute bounded ANSI namespace path');
  }
  return s;
}

test('runtime filesystem path normalization matches reference rules and mounts root and nested folders', () => {
  const fs = createBrowserRuntimeFilesystem({
    files: [
      { path: 'C:\\root.bin', bytes: Uint8Array.of(1, 2) },
      { path: 'C:/Game/Resource/Area/Family.env', bytes: Uint8Array.of(3, 4) },
      { path: 'C:\\Game\\\\Double.bin', bytes: Uint8Array.of(5) },
    ],
    directories: ['C:/Game/PetzPix/.', 'C:\\Game\\Adopted Petz'],
    currentDirectory: 'C:/Game',
  });

  assert.equal(fs.directoryExists('C:\\'), true);
  assert.equal(fs.directoryExists('C:/Game/PetzPix'), true);
  assert.deepEqual(fs.listFileNames('C:\\'), ['root.bin']);
  assert.deepEqual(fs.listFileNames('C:\\Game'), ['Double.bin']);

  const ansi = c => Uint8Array.from([...Buffer.from(c, 'latin1'), 0, 99, 100]);
  const samples = [
    'C:', 'c:', 'C:\\', 'c:/', 'C:\\.', 'C:/.', 'Z:\\',
    'C:\\Petz\\PetzPix\\.', 'C:/Petz/./Resource/./Area/Family.env',
    'C:\\Petz\\.hidden', 'C:\\Petz\\name.ext.', 'C:\\Petz\\Area\\\\\\',
    'C:\\Petz\\\\Sub\\\\File.bin', 'C:\\Petz\\ trailing\0ignored\\tail',
    `C:\\Petz\\Extended_${String.fromCharCode(0x80, 0x9f, 0xe9, 0xff)}.pet`,
    ansi('C:/Petz/Area/Family.env'),
    '', '.', '..', 'C:\\..', 'C:\\Petz\\..\\Area', 'C:/Petz/./../Area',
    'C:\\\\', '1:\\Petz', '[:\\Petz', '@:\\Petz', '`:\\Petz', '{:\\Petz', 'Petz\\Area\\Family.env',
    '/Petz/Area/Family.env', '\\\\server\\share\\file.bin',
    'C:\\Petz\\\u0100.pet', 'C:\\Petz\\\u2028.pet', 'C:\\Petz\\\u{1F436}.pet',
    Uint8Array.of(67, 58, 92, 65), null, 42,
  ];
  for (const sample of samples) {
    let expected;
    let expectedError = null;
    try { expected = referenceNormalize(sample); } catch (error) { expectedError = error.message; }
    if (expectedError !== null) {
      assert.throws(() => fs.normalizePath(sample), error => error.message === expectedError);
    } else {
      assert.equal(fs.normalizePath(sample), expected);
    }
  }
});

test('runtime filesystem owned supplyFile, replacePetFile, subclass guards, truncation and wildcards keep isolation', () => {
  const buildRolePet = (role, species, sex, fillByte) => {
    const fileName = `${role}-${species}-${sex}.pet`;
    return {
      fileName,
      path: `C:/Game/Adopted Petz/${fileName}`,
      bytes: new Uint8Array(2048).fill(fillByte),
      stat: { mtime: 1000 + fillByte, ctime: 900 + fillByte },
    };
  };
  const primaryPet = buildRolePet('alpha', 'dog', 'male', 0x31);
  const renamedOwnedPet = buildRolePet('bravo', 'dog', 'male', 0x32);
  const renamedCopiedPet = buildRolePet('charlie', 'dog', 'male', 0x33);
  const secondaryPet = buildRolePet('aardvark', 'cat', 'female', 0x34);

  const ownedSceneBytes = new Uint8Array(2048).fill(0x41);
  const copiedSceneBytes = new Uint8Array(2048).fill(0x42);

  class SubclassBytes extends Uint8Array {
    slice() { return new Uint8Array(this.length).fill(0xee); }
  }
  const subclassOwned = new SubclassBytes(2048).fill(0x55);

  const fs = createBrowserRuntimeFilesystem({
    files: [
      { path: primaryPet.path, bytes: primaryPet.bytes, stat: primaryPet.stat, owned: true },
      { path: secondaryPet.path, bytes: secondaryPet.bytes, stat: secondaryPet.stat, owned: true },
      { path: 'C:/Game/Resource/Area/DeferredOwned.env', size: 2048, bytes: null },
      { path: 'C:/Game/Resource/Area/DeferredCopied.env', size: 2048, bytes: null },
      { path: 'C:/Game/Resource/Area/Subclass.env', bytes: subclassOwned, owned: true },
      { path: 'C:/Game/Notes/line\nbreak.txt', bytes: Uint8Array.of(9) },
      { path: 'C:/Game/Notes/plain.txt', bytes: Uint8Array.of(8) },
    ],
    directories: ['C:/Game/PetzPix'],
    currentDirectory: 'C:/Game',
  });

  // Subclass views are always copied into genuine Uint8Array snapshots even when marked owned:true.
  assert.equal(isRuntimeFilesystemSnapshot(subclassOwned), false);
  subclassOwned.fill(0);
  assert.ok(fs.fileBytes('C:/Game/Resource/Area/Subclass.env').every(v => v === 0x55));

  const NativeUint8 = Uint8Array;
  let trackedCopies = 0;
  let emptyCopies = 0;
  globalThis.Uint8Array = new Proxy(NativeUint8, {
    construct(target, args) {
      if (args[0] instanceof NativeUint8 && args[0].length === 2048) trackedCopies++;
      if (args[0] === 0 || (args[0] instanceof NativeUint8 && args[0].length === 0)) emptyCopies++;
      return Reflect.construct(target, args);
    },
  });
  try {
    fs.supplyFile({ path: 'C:/Game/Resource/Area/DeferredOwned.env', bytes: ownedSceneBytes, owned: true });
    assert.equal(trackedCopies, 0);
    assert.equal(isRuntimeFilesystemSnapshot(ownedSceneBytes), true);

    fs.supplyFile({ path: 'C:/Game/Resource/Area/DeferredCopied.env', bytes: copiedSceneBytes });
    assert.equal(trackedCopies, 1);
    assert.equal(isRuntimeFilesystemSnapshot(copiedSceneBytes), false);
    copiedSceneBytes.fill(0x99);

    fs.replacePetFile(primaryPet.path, {
      path: renamedOwnedPet.path,
      bytes: renamedOwnedPet.bytes,
      stat: renamedOwnedPet.stat,
      owned: true,
    });
    assert.equal(trackedCopies, 1);
    assert.equal(isRuntimeFilesystemSnapshot(renamedOwnedPet.bytes), true);

    fs.replacePetFile(renamedOwnedPet.path, {
      path: renamedCopiedPet.path,
      bytes: renamedCopiedPet.bytes,
      stat: renamedCopiedPet.stat,
    });
    assert.equal(trackedCopies, 2);
    assert.equal(isRuntimeFilesystemSnapshot(renamedCopiedPet.bytes), false);
    renamedCopiedPet.bytes.fill(0xaa);

    const h = fs.hostServices;
    const wb = h.fopen('C:\\Game\\PetzPix\\shot.bmp\0', 'wb\0');
    assert.ok(wb);
    assert.equal(emptyCopies, 0);
    h.fwrite(NativeUint8.of(1, 2, 3, 4), 1, 4, wb);
    assert.equal(h.fclose(wb), 0);

    const editorOut = h.constructNativeEditorFileOutput('C:\\Game\\PetzPix\\shot.bmp', 0x82, h.getNativePetSaveFileOpenProtection(), 1);
    assert.notEqual(editorOut.fileDescriptor, -1);
    assert.equal(emptyCopies, 0);
    h.writeNativeEditorFileOutput(editorOut, NativeUint8.of(7, 8), 2);
    h.destroyNativeEditorFileOutput(editorOut);
  } finally {
    globalThis.Uint8Array = NativeUint8;
  }

  assert.ok(fs.fileBytes('C:/Game/Resource/Area/DeferredOwned.env').every(v => v === 0x41));
  assert.ok(fs.fileBytes('C:/Game/Resource/Area/DeferredCopied.env').every(v => v === 0x42));
  assert.ok(fs.fileBytes(renamedCopiedPet.path).every(v => v === 0x33));
  assert.deepEqual(fs.fileBytes('C:/Game/PetzPix/shot.bmp'), Uint8Array.of(7, 8));

  const returnedCopy = fs.fileBytes('C:/Game/Resource/Area/DeferredOwned.env');
  returnedCopy.fill(0);
  assert.ok(fs.fileBytes('C:/Game/Resource/Area/DeferredOwned.env').every(v => v === 0x41));

  // Wildcard searches (*.*, *, and pattern) preserve Adopted Petz NTFS order and exclude line terminators like /^.*$/i.
  const h = fs.hostServices;
  const readSearch = pattern => {
    const out = new Uint8Array(320);
    const handle = h.findFirstFileA(pattern, out);
    if (handle === -1) return [];
    const names = [];
    do {
      const end = out.indexOf(0, 44);
      names.push(String.fromCharCode(...out.subarray(44, end)));
    } while (h.findNextFileA(handle, out));
    assert.equal(h.findClose(handle), 1);
    return names;
  };
  assert.deepEqual(readSearch('C:\\Game\\Adopted Petz\\*.*'), [secondaryPet.fileName, renamedCopiedPet.fileName]);
  assert.deepEqual(readSearch('C:\\Game\\Adopted Petz\\*'), [secondaryPet.fileName, renamedCopiedPet.fileName]);
  assert.deepEqual(readSearch('C:\\Game\\Adopted Petz\\*.pet'), [secondaryPet.fileName, renamedCopiedPet.fileName]);
  assert.deepEqual(readSearch('C:\\Game\\Notes\\*.*'), ['plain.txt']);
  assert.deepEqual(readSearch('C:\\Game\\Notes\\*'), ['plain.txt']);
});

test('pointerWords, stack storage, word arrays and actor storage share descriptors without per-instance closures', () => {
  const heapA = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
  const heapB = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
  const hostA = heapA.hostServices;
  const hostB = heapB.hostServices;

  const ptrRawA = hostA.allocateNativePetConstruction(32);
  const ptrRawB = hostB.allocateNativePetConstruction(32);
  const targetA = { address: 0x501000 };
  const targetB = hostB.allocateNativePetConstruction(16);
  const ptrsA = heapA.pointerWords(ptrRawA, 0, 8);
  const ptrsB = heapB.pointerWords(ptrRawB, 4, 4);
  for (let i = 0; i < 4; i++) {
    const descA = Object.getOwnPropertyDescriptor(ptrsA, i);
    const descB = Object.getOwnPropertyDescriptor(ptrsB, i);
    assert.equal(descA.get, descB.get);
    assert.equal(descA.set, descB.set);
    assert.equal(descA.enumerable, true);
    assert.equal(descA.configurable, false);
  }
  ptrsA[2] = targetA;
  ptrsB[2] = targetB;
  assert.equal(heapA.readPointer(ptrRawA, 8), targetA);
  assert.equal(heapB.readPointer(ptrRawB, 12), targetB);
  assert.equal(Object.create(ptrsA)[2], targetA);
  const proxyPtrs = new Proxy(ptrsA, {});
  assert.equal(proxyPtrs[2], targetA);

  const stackRawA = hostA.allocateNativePetConstruction(0xa4);
  const stackRawB = hostB.allocateNativePetConstruction(0xa4);
  const wordsRawA = hostA.allocateNativePetConstruction(24);
  const wordsRawB = hostB.allocateNativePetConstruction(24);
  const stackA = nativeStackStorage(stackRawA);
  const stackB = nativeStackStorage(stackRawB);
  for (const field of ['field4', 'field58', 'field84', 'field88', 'field8c', 'field90', 'field94', 'field98', 'fielda0', 'field0', 'words']) {
    const descA = Object.getOwnPropertyDescriptor(stackA, field);
    const descB = Object.getOwnPropertyDescriptor(stackB, field);
    assert.equal(descA.get, descB.get, field);
    assert.equal(descA.set, descB.set, field);
    assert.equal(descA.enumerable, true, field);
    assert.equal(descA.configurable, false, field);
  }
  for (const dataField of ['savedStates', 'savedWords', 'savedPositions']) {
    const desc = Object.getOwnPropertyDescriptor(stackA, dataField);
    assert.equal('value' in desc, true, dataField);
    assert.equal(desc.enumerable, false, dataField);
    assert.equal(desc.configurable, false, dataField);
  }
  stackA.words = wordsRawA;
  stackB.words = wordsRawB;
  stackA.field84 = -17;
  stackB.field84 = 42;
  assert.equal(stackA.field84, -17);
  assert.equal(stackB.field84, 42);
  assert.equal(Object.create(stackA).field84, -17);

  // Playback deferral and shared word descriptors across Stack48d4d0 and Ballz word arrays.
  assert.equal(appendNativeFilmstripWord(stackA, 2, 0x12345678), true);
  assert.equal(readNativeFilmstripWord(stackA, 2), 0x12345678);
  const deferredWords = nativePlaybackWords(wordsRawA);
  assert.equal(Object.hasOwn(deferredWords, 2), false);
  assert.equal(readPlaybackWord(deferredWords, 2), 0x12345678);
  exposePlaybackWords(deferredWords);
  assert.equal(Object.hasOwn(deferredWords, 2), true);
  const ballzWords = nativeBallzDwords(hostA.allocateNativePetConstruction(32));
  ballzWords[2] = -99;
  assert.equal(Object.getOwnPropertyDescriptor(deferredWords, 2).get, Object.getOwnPropertyDescriptor(ballzWords, 2).get);
  assert.equal(Object.getOwnPropertyDescriptor(deferredWords, 2).set, Object.getOwnPropertyDescriptor(ballzWords, 2).set);
  assert.deepEqual(structuredClone(ballzWords), ballzWords.slice());

  // Actor storage shared descriptors, definition order, target pinning, and raw Uint8Array descriptor copying.
  const petRawA = hostA.allocateNativePetConstruction(0x4be4);
  const petRawB = hostB.allocateNativePetConstruction(0x4be4);
  const petA = createNativeActorStorage(heapA, petRawA, 'pet');
  const petB = createNativeActorStorage(heapB, petRawB, 'pet');
  for (const key of ['execution', 'fudgers', 'stackReset', 'field130']) {
    Object.defineProperty(petRawA, key, Object.getOwnPropertyDescriptor(petA, key));
  }
  const propVbtable = { address: 0x5a6934 };
  petRawA.field130 = propVbtable;
  assert.equal(petRawA.field130, propVbtable);
  assert.equal(petA.execution.field130, propVbtable);
  for (const name of ['normalActions', 'specialActions', 'baseActions', 'transitions', 'downloadActionIndices', 'downloadOffsets', 'activeStack', 'selectorValues']) {
    assert.equal(
      Object.getOwnPropertyDescriptor(petA.stackReset, name).get,
      Object.getOwnPropertyDescriptor(petB.stackReset, name).get,
      name,
    );
  }
  for (let i = 0; i < 100; i++) {
    assert.equal(
      Object.getOwnPropertyDescriptor(petA.stackReset.capturedValues, i).get,
      Object.getOwnPropertyDescriptor(petB.stackReset.capturedValues, i).get,
    );
  }
  for (let i = 0; i < 40; i++) {
    assert.equal(
      Object.getOwnPropertyDescriptor(petA.pettingModes, i).get,
      Object.getOwnPropertyDescriptor(petB.pettingModes, i).get,
    );
  }
  for (const aliasName of ['field33a0', 'field3400', 'field341c', 'field3439', 'field354c']) {
    assert.equal(
      Object.getOwnPropertyDescriptor(petA.execution, aliasName).get,
      Object.getOwnPropertyDescriptor(petB.execution, aliasName).get,
      aliasName,
    );
  }

  petA.stackReset.capturedValues[99] = -0x345678;
  assert.equal(petA.execution.field2f84, -0x345678);
  petA.pettingModes[39] = 0x778899;
  assert.equal(petA.execution.field4a48, 0x778899);
  petA.stackReset.stackSlots[5] = stackRawA;
  assert.equal(petA.execution.field3414, stackRawA);
  petA.execution.field3439[0] = 0x5a;
  assert.equal(petA.execution.field3430.field9[0], 0x5a);

  // Embedded pet stateMachine (+0x3d00) keeps relative +0x38/+0x3c unsigned for >= 0x80000000 XMemory tokens.
  petA.stateMachine.field38 = 0x80001234;
  petA.stateMachine.field3c = 0xfffffffe;
  assert.equal(petA.stateMachine.field38, 0x80001234);
  assert.equal(petA.stateMachine.field3c, 0xfffffffe);
  assert.equal(petA.execution.field3d38, 0x80001234);
  assert.equal(petA.execution.field3d3c, 0xfffffffe);
  petA.execution.field3d38 = 0x9abcdef0;
  assert.equal(petA.stateMachine.field38, 0x9abcdef0);

  // Replacing actor.execution or actor.stackReset properties must not redirect pinned aliases.
  const originalExec = petA.execution;
  const originalReset = petA.stackReset;
  const vbtable = { address: 0x5a1234 };
  petA.field130 = vbtable;
  originalReset.normalActions = wordsRawA;
  petA.execution = {};
  petA.stackReset = {};
  assert.equal(petA.field130, vbtable);
  assert.equal(originalExec.field130, vbtable);
  assert.equal(originalExec.field33a0, wordsRawA);

  // Global pet state storage shared descriptors.
  const globalA = nativeGlobalPetStateStorage(hostA.allocateNativePetConstruction(0x54));
  const globalB = nativeGlobalPetStateStorage(hostB.allocateNativePetConstruction(0x54));
  for (const field of ['field0', 'field38', 'flag40', 'flag41', 'field44']) {
    assert.equal(
      Object.getOwnPropertyDescriptor(globalA, field).get,
      Object.getOwnPropertyDescriptor(globalB, field).get,
      field,
    );
  }
  globalA.field38 = 0x80000005;
  globalA.flag41 = 7;
  assert.equal(globalA.field38, 0x80000005);
  assert.equal(globalA.flag41, 7);
});

test('interior nativeStackWords reads and writes allocate zero views and fall back on hooks, resize, detach and free', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
  const host = heap.hostServices;
  const stackRaw = host.allocateNativePetConstruction(0xa4);
  const stack = nativeStackStorage(stackRaw);
  const blockRaw = host.allocateNativePetConstruction(64);
  const slice = heap.bytes(blockRaw, 16, 20);
  const interiorWords = nativeStackWords(slice);
  const baseWords = nativeStackWords(blockRaw);

  assert.notEqual(nativeStackWordsSpan(baseWords), null);
  assert.equal(nativeStackWordsSpan(stack.savedPositions), null);
  assert.equal(nativeStackWordsSpan(interiorWords), null);

  const NativeDataView = DataView;
  const NativeUint8 = Uint8Array;
  let dataViewsCreated = 0;
  let uint8ViewsCreated = 0;
  globalThis.DataView = new Proxy(NativeDataView, {
    construct(target, args) {
      dataViewsCreated++;
      return Reflect.construct(target, args);
    },
  });
  globalThis.Uint8Array = new Proxy(NativeUint8, {
    construct(target, args) {
      uint8ViewsCreated++;
      return Reflect.construct(target, args);
    },
  });
  try {
    for (let i = 0; i < 10; i++) stack.savedPositions[i] = -1000 + i * 37;
    for (let i = 0; i < 5; i++) interiorWords[i] = 0x10203040 + i;
    let sum = 0;
    for (let step = 0; step < 20; step++) {
      for (let i = 0; i < 10; i++) sum += stack.savedPositions[i];
      for (let i = 0; i < 5; i++) sum += interiorWords[i];
    }
    assert.notEqual(sum, 0);
    assert.equal(dataViewsCreated, 0);
    assert.equal(uint8ViewsCreated, 0);
  } finally {
    globalThis.DataView = NativeDataView;
    globalThis.Uint8Array = NativeUint8;
  }

  const stackCheck = new DataView(stackRaw.buffer, stackRaw.byteOffset, stackRaw.byteLength);
  for (let i = 0; i < 10; i++) {
    assert.equal(stackCheck.getInt32(0x5c + i * 4, true), -1000 + i * 37);
  }
  const blockCheck = new DataView(blockRaw.buffer, blockRaw.byteOffset, blockRaw.byteLength);
  for (let i = 0; i < 5; i++) {
    assert.equal(blockCheck.getInt32(16 + i * 4, true), 0x10203040 + i);
  }

  // Replacing memory.bytes immediately disables direct span reads/writes and delegates to the hook.
  const originalBytes = heap.bytes;
  const byteCalls = [];
  heap.bytes = function (...args) {
    byteCalls.push(args.length);
    return originalBytes.apply(this, args);
  };
  try {
    assert.equal(interiorWords[3], 0x10203043);
    interiorWords[3] = -77;
    assert.equal(interiorWords[3], -77);
    assert.deepEqual(byteCalls, [3, 3, 3]);
  } finally {
    heap.bytes = originalBytes;
  }
  assert.equal(interiorWords[3], -77);

  // Freed owner faults with exact error text for both base and registered interior views.
  host.freeNativePetConstruction(blockRaw);
  assert.throws(() => baseWords[0], /allocation that has not been freed/);
  assert.throws(() => interiorWords[0], /allocation that has not been freed/);

  // Buffer reuse on unregistered subarray vs freed stack allocation.
  const sharedBuffer = new ArrayBuffer(32);
  const firstFrame = heap.registerStackStorage(new Uint8Array(sharedBuffer, 0, 32));
  const looseSlice = new Uint8Array(sharedBuffer, 8, 16);
  const looseWords = nativeStackWords(looseSlice);
  looseWords[1] = 515;
  heap.releaseStackStorage(firstFrame);
  assert.throws(() => looseWords[1], /allocation that has not been freed/);
  const secondFrame = heap.registerStackStorage(new Uint8Array(sharedBuffer, 0, 32));
  new DataView(sharedBuffer).setInt32(12, 909, true);
  assert.equal(looseWords[1], 909);
  heap.releaseStackStorage(secondFrame);

  // Resizable buffer interior view checks bounds dynamically on shrink.
  const resizable = new ArrayBuffer(32, { maxByteLength: 64 });
  const resizableHeap = createNativeRuntimeMemory({
    allocateBytes: () => new Uint8Array(resizable),
  });
  const resizableRaw = resizableHeap.hostServices.allocateNativePetConstruction(32);
  const resizableWords = nativeStackWords(resizableRaw.subarray(16, 32));
  resizableWords[3] = 444;
  assert.equal(resizableWords[3], 444);
  resizable.resize(20);
  assert.throws(() => resizableWords[3], /view within owned allocation|in-bounds byte view/);

  // Detached buffer fails cleanly through checked byte access instead of reading stale memory.
  const detachRaw = host.allocateNativePetConstruction(32);
  const detachWords = nativeStackWords(heap.bytes(detachRaw, 8, 16));
  detachWords[0] = 1234;
  structuredClone(detachRaw.buffer, { transfer: [detachRaw.buffer] });
  assert.throws(() => detachWords[0], /in-bounds byte view/);
});

test('nativePlainHeapRecord short layout keys preserve record identity across Array.prototype.join hooks', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
  const owner = heap.hostServices.allocateNativePetConstruction(64);
  const onePtr = Object.freeze([0]);
  const twoPtrs = Object.freeze([4, 8]);
  const holey = Object.freeze([, 4]);

  const rec1 = nativePlainHeapRecord(heap, owner, 0, 16, onePtr);
  const rec2 = nativePlainHeapRecord(heap, owner, 0, 16, twoPtrs);
  const recHoley = nativePlainHeapRecord(heap, owner, 0, 16, holey);

  const originalJoin = Array.prototype.join;
  try {
    Array.prototype.join = function (...args) {
      return originalJoin.apply(this, args);
    };
    assert.equal(nativePlainHeapRecord(heap, owner, 0, 16, [0]), rec1);
    assert.equal(nativePlainHeapRecord(heap, owner, 0, 16, [4, 8]), rec2);
    assert.equal(nativePlainHeapRecord(heap, owner, 0, 16, holey), recHoley);

    Array.prototype[0] = 4;
    const recFilled = nativePlainHeapRecord(heap, owner, 0, 16, [4, 4]);
    assert.equal(nativePlainHeapRecord(heap, owner, 0, 16, holey), recFilled);
  } finally {
    Array.prototype.join = originalJoin;
    delete Array.prototype[0];
  }
  assert.equal(nativePlainHeapRecord(heap, owner, 0, 16, onePtr), rec1);
  assert.equal(nativePlainHeapRecord(heap, owner, 0, 16, twoPtrs), rec2);
  assert.equal(nativePlainHeapRecord(heap, owner, 0, 16, holey), recHoley);
});
