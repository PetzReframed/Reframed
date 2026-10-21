import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeActorStorage } from '../web/native-actor-storage.js';
import { createNativePetConstruction } from '../web/native-pet-construction.js';
import { createNativePetLnzLoading } from '../web/native-pet-lnz-loading.js';
import { createNativePetLnzCleanup } from '../web/native-pet-lnz-cleanup.js';
import { createNativePetStartup } from '../web/native-pet-startup.js';
import { loadNativeStateNameResources } from '../web/native-state-name-resources.js';
import { createNativeLnzResourcesFromPayload } from '../web/native-texture-resources.js';
import { NativeRandom } from '../web/goal-selection.js';
import { createNativeBitmapPaletteTables } from '../web/native-texture-codec.js';
import { nativeLnzResourceVector, nativeLnzSectionVector, nativeLnzIntegerVector } from '../web/native-lnz-storage.js';
import { sortNativeLnzSections } from '../web/native-lnz-section-ordering.js';
import { createNativeSoundMixer, createNativeSoundBufferPool } from '../web/native-sound-mixer.js';
import { createNativeSoundNames } from '../web/native-sound-names.js';
import { createNativeMemoryDestruction } from '../web/native-memory-destruction.js';
import { createNativeTextureOwnership } from '../web/native-texture-ownership.js';
import { createNativeGenomeStartup, nativeGenomeValues } from '../web/native-genome-startup.js';
import { createNativePersonalityStartup } from '../web/native-personality-startup.js';
import { createNativePetBiorhythms } from '../web/native-pet-biorhythms.js';
import { createNativePetDramaStartup } from '../web/native-pet-drama-startup.js';
import { createNativePetMatchmaker } from '../web/native-pet-matchmaker.js';
import { nativePetzInfoTraits } from '../web/native-petz-info-storage.js';
import { createNativeReferenceLink } from '../web/native-reference-link.js';
import { createNativeBreedStartupDispatch } from '../web/native-breed-dispatch.js';
import { createNativePetNewInfo } from '../web/native-pet-new-info.js';

test('typed LnZ resource and section views preserve uninitialized bytes and sort whole native rows', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const raw = allocate(40), rows = nativeLnzSectionVector(raw), marker = {};
  assert.ok(raw.every(value => value === 0xa5));
  rows[0].field0 = marker; rows[0].field8 = 2; rows[0].field10 = 1;
  rows[1].field0 = null; rows[1].field8 = 1; rows[1].field10 = 0;
  raw.set([1, 2, 3], 17); raw.set([4, 5, 6], 37);
  assert.equal(heap.readPointer(raw, 0), marker);
  sortNativeLnzSections(rows, 2, 20, (a, b) => a.field8 - b.field8);
  assert.equal(heap.readPointer(raw, 20), marker);
  assert.deepEqual([...raw.subarray(17, 20)], [4, 5, 6]);
  assert.deepEqual([...raw.subarray(37, 40)], [1, 2, 3]);
  const resourcesRaw = allocate(64), resources = nativeLnzResourceVector(resourcesRaw);
  assert.ok(resourcesRaw.every(value => value === 0xa5));
  resources[1].field18 = marker; resources[1].field10 = 1;
  assert.equal(heap.readPointer(resourcesRaw, 56), marker);
  assert.deepEqual([...resourcesRaw.subarray(49, 52)], [0xa5, 0xa5, 0xa5]);
  const numericRaw = allocate(4), numeric = nativeLnzIntegerVector(numericRaw);
  numeric[0] = heap.token(marker) | 0;
  assert.equal(typeof numeric[0], 'number'); assert.equal(numeric[0], heap.token(marker) | 0);
  for (const allocation of [rows, resources, numeric]) heap.hostServices.freeNativePetConstruction(allocation);
  assert.throws(() => rows[0].field8, /freed/);
  assert.equal(heap.diagnostics().allocatedBytes, 0);
});

test('original Alley Cat composes state, BHD, geometry, sound, concrete genome and identity startup on one heap', async context => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  if (!process.env.PETZ_GAME_DIR || !existsSync(`${root}/.venv/Scripts/python.exe`) || !existsSync(`${root}/assets/source/manifest.json`)) {
    context.skip('Imported original resources or project Python unavailable'); return;
  }
  const packet = spawnSync(`${root}/.venv/Scripts/python.exe`, ['-c',
    "import json; from petz.import_assets import load_project_assets; from petz.native_texture_resources import native_lnz_resource_packet; print(json.dumps(native_lnz_resource_packet(load_project_assets(),'cat-767cdc04a0d124a6')))"],
  { cwd: root, encoding: 'utf8', maxBuffer: 24 * 1024 * 1024 });
  assert.equal(packet.status, 0, packet.stderr);
  const payload = JSON.parse(packet.stdout), provider = await createNativeLnzResourcesFromPayload({ payload, breedId: payload.breedId });
  assert.equal(payload.modules[0].resources.find(resource => resource.type === 'LNZ' && resource.name === 'AC').sha256,
    '119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b');
  const hair = payload.modules.flatMap(module => module.resources).find(resource => resource.type === 'BMP' && resource.name === 'HAIR6');
  const palette = Uint8Array.from(Buffer.from(hair.encoded, 'base64').subarray(54, 1078));
  const tables = createNativeBitmapPaletteTables(palette), diagnostics = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const random = new NativeRandom(1), error = { code: 0, previousCode: 0, parameter: '' };
  const cache = { field0: null, field4: 0, field8: 0 };
  const shell = { field274: null, flag2b: 1, flag18: 0, field518: provider.modules[2], field520: 0, field51c: [] };
  const world = { ...heap.hostServices, ...provider.hostServices,
    nextUnixTime: () => 123, nextRandom: () => random.next(), getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getScriptCallbackGlobals: () => shell, getShlGlobals: () => shell,
    updateInitGasGuage() {}, getRawMemoryErrorState: () => error,
    reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
    getNativeBitmapDibPalette: () => palette,
    getNativeBitmapPaletteLookup: () => tables.lookup, getNativeBitmapColorMap: () => tables.colorMap,
    getNativeLnzParserLocale: () => 'C', getNativeLnzSectionTickCount: () => 170,
    getNativeLnzTextureLocale: () => 'C', getNativeTextureCache: () => cache,
    getNativeLnzPaintColorScratch: () => new Uint8Array(28).fill(0xa5),
    getNativeLnzFurMarkingScratch: () => new Uint8Array(4).fill(0xa5),
    compareNativeTexturePaths(a, b) {
      const text = value => String.fromCharCode(...value.subarray(0, value.indexOf(0))).toLowerCase();
      return text(a).localeCompare(text(b));
    },
    seedNativeLnzSectionRandom: seed => random.reseed(seed), nextNativeLnzSectionRandom: () => random.next(),
  };
  const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x4be4), 'pet');
  createNativePetConstruction(actor, world).construct(1);
  const digest = value => createHash('sha256').update(value).digest('hex');
  const exe = readFileSync(join(process.env.PETZ_GAME_DIR, 'Petz 5.exe'));
  const sourceSha256 = '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';
  assert.equal(digest(exe), sourceSha256);
  const names = await loadNativeStateNameResources({ fetchImpl: async () => ({ ok: true, json: async () => ({
    format: 'petz-native-state-names-v1', source: 'Petz 5.exe', sourceSha256,
    resources: [
      { kind: 'STBL', name: '1000', language: '1033', offset: 2487392, size: 2249,
        sha256: 'e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511' },
      { kind: 'STBL', name: '3000', language: '1033', offset: 2490096, size: 1125,
        sha256: '482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91' },
    ].map(row => ({ ...row, encoded: exe.subarray(row.offset, row.offset + row.size).toString('base64') })),
  }) }) });
  const catDll = readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', 'Catz 5 Rez.dll'));
  assert.equal(digest(catDll), '8a130c7d8ee5c0ec530d7a27d89312dbec31adbc1803f39a4d9f846648871869');
  const bhd = catDll.subarray(11241920, 11241920 + 67334), resource = {}, leases = new Set();
  assert.equal(digest(bhd), '59425249ccc52aec792bfd83725dff541cc9f5279250b8f9262e45b39bcc4a67');
  const soundPacket = spawnSync(`${root}/.venv/Scripts/python.exe`, ['-c',
    'from petz.assets import PeFile;from pathlib import Path;import os,sys;sys.stdout.buffer.write(PeFile(Path(os.environ["PETZ_GAME_DIR"])/"Resource"/"Catz"/"Alley Cat.cat").get("TXT","ACSND"))'], { cwd: root });
  assert.equal(soundPacket.status, 0, soundPacket.stderr.toString());
  const sounds = soundPacket.stdout, soundResource = {};
  assert.equal(digest(sounds), 'c1a4ff8b5388d9a496b750309a0e457f415ac066a4eaa2f63c3ebc8b9e323ea5');
  shell.field518 = names.module; shell.field51c = [provider.modules[1]]; shell.field520 = 1; shell.field52c = 0;
  Object.assign(world, {
    getGlobalBallGroupMaster: () => provider.modules[1],
    findResource(module, name, type) {
      if (module === names.module) return type.toUpperCase() === 'STBL' ? names.hostServices.findResource(module, name, type) : null;
      if (module === provider.modules[1] && String(name).toUpperCase() === 'CAT' && type.toUpperCase() === 'BHD') return resource;
      if (module === provider.modules[0] && String(name).toUpperCase() === 'ACSND' && type.toUpperCase() === 'TXT') return soundResource;
      return provider.hostServices.findResource(module, name, type);
    },
    sizeofResource: (module, item) => item === soundResource ? sounds.length : item === resource ? bhd.length : module === names.module
      ? names.hostServices.sizeofResource(module, item) : provider.hostServices.sizeofResource(module, item),
    loadResource(module, item) {
      if (item === resource) { const lease = bhd.slice(); leases.add(lease); return lease; }
      if (item === soundResource) { const lease = Uint8Array.from(sounds); leases.add(lease); return lease; }
      return module === names.module ? names.hostServices.loadResource(module, item) : provider.hostServices.loadResource(module, item);
    },
  });
  const stateLeases = new Set(), loadResource = world.loadResource;
  world.loadResource = (module, item) => { const handle = loadResource(module, item); if (module === names.module) stateLeases.add(handle); return handle; };
  world.lockResource = handle => leases.has(handle) ? handle : stateLeases.has(handle)
    ? names.hostServices.lockResource(handle) : provider.hostServices.lockResource(handle);
  world.freeResource = handle => leases.has(handle) ? leases.delete(handle) : stateLeases.has(handle)
    ? names.hostServices.freeResource(handle) : provider.hostServices.freeResource(handle);
  createNativePetStartup(actor, world).setStateMachine(0);
  const baseline = heap.diagnostics();
  actor.execution.field4 = provider.library;
  const mixerGlobals = { field662060: 0, field65b390: 0, field6620b0: null, field662058: null, field662070: {},
    field65b4c0: createNativeSoundBufferPool(heap.registerStaticStorage(new Uint8Array(80 * 0x15c))) };
  const soundFlags = { flag668d78: 0, flag668d79: 0 }, soundNames = { value: '' };
  const events = new Set(), device = { field0: {} }, primary = { field0: {} }, comCalls = [];
  shell.field544 = {};
  Object.assign(world, {
    getNativeSoundMixerGlobals: () => mixerGlobals, getNativeSoundStartupGlobals: () => soundFlags,
    getSoundNameBuffer: () => soundNames,
    initializeCriticalSection() {}, enterCriticalSection() {}, leaveCriticalSection() {}, deleteCriticalSection() {},
    createEvent: () => { const handle = {}; events.add(handle); return handle; },
    closeHandle: handle => { assert.ok(events.delete(handle)); return true; },
    setEvent: handle => { assert.ok(events.has(handle)); return true; },
    waitForMultipleObjects: (count, values, all, timeout) => {
      assert.deepEqual([count, all, timeout], [64, true, 2000]);
      assert.ok(values.every(value => events.has(value))); return 0;
    },
    coInitialize: () => 0, coUninitialize() {},
    coCreateInstance: (_class, _outer, _context, _interface, out) => { out.value = device; return 0; },
    getNativeSoundMixerCapsScratch: () => new Uint8Array(96).fill(0xa5),
    invokeNativeSoundBuffer(receiver, table, offset, ...args) {
      assert.equal(receiver.field0, table); comCalls.push(offset);
      if (offset === 0x10) new DataView(args[0].buffer, args[0].byteOffset).setUint32(4, 8, true);
      if (offset === 0xc) args[1].value = primary;
      return 0;
    },
  });
  createNativePetLnzLoading(actor, world).load(provider.lnz.entry);
  assert.equal(actor.execution.field1c, 623); assert.equal(actor.execution.flag18, 1);
  assert.deepEqual(comCalls, [0x28, 0x10, 0x10, 0x18, 0xc, 0x38, 0x30]);
  const lookup = createNativeSoundNames(actor, world), sourceNames = sounds.toString('latin1').split(/\r?\n/).slice(1).filter(Boolean);
  for (let index = 0; index < sourceNames.length; index++) assert.equal(lookup.getSoundName(index).value, '\\ptzfiles\\cat\\' + sourceNames[index]);
  const aggregate = actor.execution.field4b64.field1414;
  for (const lnz of [aggregate, aggregate.field1e274, aggregate.field3c4e8]) {
    assert.equal(lnz.field4, 1);
    assert.equal(lnz.field8, 67);
    assert.ok(lnz.field8cc.field4 > 0);
    assert.ok(lnz.field3214);
  }
  for (const [lnz, count] of [[aggregate.field1e274, 2], [aggregate.field3c4e8, 3]]) {
    const section = lnz.field8b0;
    assert.ok(section.field17c.field4 > 8); // Actual parser grows past constructor capacity.
    assert.equal(section.field170.field4, count);
    assert.equal(heap.readPointer(section.backing, 0x170), section.field170.field0);
    assert.equal(heap.readPointer(section.backing, 0x17c), section.field17c.field0);
  }
  assert.equal(provider.diagnostics().outstandingLoads, 0);
  // CreateGenome takes its concrete Alley Cat body after the original juvenile
  // is loaded. Missing raw_ file/resources use4c7640's native juvenile fallback.
  Object.assign(world, {
    getNativeGenomeStackBytes: size => new Uint8Array(size).fill(0xa5),
    fopen: () => null,
  });
  shell.field38 = ''; shell.field274 = 0; actor.execution.field3ac8 = 0;
  const breedDispatch = await createNativeBreedStartupDispatch({},
    readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', 'Catz', 'Alley Cat.cat')), world);
  Object.assign(world, breedDispatch.hostServices); actor.execution.field0 = breedDispatch.vtable;
  createNativePetNewInfo(actor, world).initialize(50);
  const genomeOps = createNativeGenomeStartup(actor, world);
  const genome = genomeOps.construct(world.allocateNativePetConstruction(24));
  const genomeBefore = heap.diagnostics(), librariesBefore = provider.diagnostics().outstandingLibraries;
  genomeOps.create(genome);
  assert.equal(heap.stackDiagnostics().frames, 0);
  assert.deepEqual(heap.diagnostics(), genomeBefore);
  assert.equal(provider.diagnostics().outstandingLibraries, librariesBefore);
  const body = nativeGenomeValues(heap.pointerWords(genome.field0)[2].field4);
  assert.equal(body[1].field8, aggregate.field1e274.field8b0.field104);
  assert.equal(body[2].field4, aggregate.field1e274.field118fc);
  assert.equal(body[24].field4, aggregate.field1e274.field118d8);
  const spriteAttitudes = genomeOps.createSpriteAttitudes(genome), behaviorAttitudes = genomeOps.createBehaviorAttitudes(genome);
  assert.equal(spriteAttitudes.field8, 41); assert.equal(behaviorAttitudes.field8, 22);
  assert.equal(nativeGenomeValues(behaviorAttitudes.field4, 32)[17].field4, 1);
  const info = actor.execution.field4b64;
  info.field5bb88 = genome; info.field5bb80 = spriteAttitudes; info.field5bb84 = behaviorAttitudes;
  assert.equal(heap.readPointer(info, 0x5bb88), genome);
  Object.assign(world, {
    getPersonalityLearningScratch: () => new Uint8Array(0x170).fill(0xa5),
    uuidEqual: (a, b) => Number(a.every((value, index) => value === b[index])),
  });
  const personalityOps = createNativePersonalityStartup(world);
  const personality = personalityOps.construct(world.allocateNativePetConstruction(24), { fieldc: actor });
  actor.execution.field3d44 = personality;
  assert.equal(personality.field14, actor);
  createNativePetBiorhythms(actor, world).load();
  assert.equal(nativePetzInfoTraits(info.field9b0.field0)[8].field4, actor.execution.flag3e14 ? 30 : 12);
  personalityOps.learn(personality, { fieldc: actor });
  assert.equal(personalityOps.knows(personality, { fieldc: actor }), true);
  assert.equal(heap.stackDiagnostics().frames, 0);
  createNativePetDramaStartup(actor, world).initialize();
  assert.equal(actor.execution.field4bc0.field4, 3);
  info.field5bc00 = createNativePetMatchmaker(actor, world).compute();
  assert.ok(Number.isInteger(info.field5bc00));
  // Relationship and Drama vectors remain live actor-owned state. The final
  // assertions below concern OS resources; they do not claim actor destruction.
  // Explicit allocation release for this integration fixture, not a claimed
  // Genome/PetzInfo deleting destructor.
  for (const descriptor of [spriteAttitudes, behaviorAttitudes]) { world.freeNativePetConstruction(descriptor.field4); world.freeNativePetConstruction(descriptor); }
  for (const vector of [genome.field0, genome.fieldc]) {
    for (let i = 0; i < 3; i++) { const chromosome = heap.pointerWords(vector)[i]; world.freeNativePetConstruction(chromosome.field4); world.freeNativePetConstruction(chromosome); }
    world.freeNativePetConstruction(vector);
  }
  world.freeNativePetConstruction(genome);
  info.field5bb88 = null; info.field5bb80 = null; info.field5bb84 = null;
  createNativeReferenceLink(world).destroy(personality.field8, 0);
  world.freeNativePetConstruction(personality); actor.execution.field3d44 = null;
  createNativePetLnzCleanup(actor, world).clear(aggregate);
  // Ballz keeps independent texture copies after LnZ cleanup. Release those
  // owning slots explicitly; this test does not claim a full actor destructor.
  const ballz = actor.execution.field3080, textureOwners = createNativeTextureOwnership(world);
  const ballTextures = heap.pointerWords(ballz.field10dc);
  for (let index = 0; index < ballz.field10e0; index++) textureOwners.clearSlot(ballTextures, index);
  for (const field of ['field20', 'field24']) createNativeMemoryDestruction(world).deleteMemory(actor.execution[field], 1);
  createNativeSoundMixer(world).deleteMixer(actor.execution.field28, 1);
  assert.equal(events.size, 0); assert.equal(mixerGlobals.field662060, 0);
  assert.equal(provider.diagnostics().outstandingLibraries, 0);
  assert.equal(heap.diagnostics().globalLocks, baseline.globalLocks);
  assert.equal(heap.diagnostics().globalAllocations, baseline.globalAllocations);
  assert.equal(leases.size, 0); assert.equal(names.diagnostics().outstandingLoads, 0);
});
