import {createNativeAdoptionResourcesFromPayload} from '../../web/petz/native-adoption-resources.js';
import {constructNativeAdoptionReference,isNativeAdoptionSpriteTable} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAdoptionSpriteInitialization} from '../../web/petz/native-adoption-sprite-initialization.js';
import {initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativeShellConstruction,bindNativeShellGlobals} from '../../web/petz/native-shell-construction.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import { createNativeRawMemory } from '../../web/petz/native-raw-memory.js';
import { nativeRawFrameDirectoryHeader, createNativeRawFrameGroups, NATIVE_RAW_FRAME_GROUP_VTABLE } from '../../web/petz/native-raw-frame-groups.js';
import { createNativeBallGroupMaster } from '../../web/petz/native-ball-group-master.js';
import { initializeNativeBehaviorRegistries } from "../../web/petz/native-behavior-registry.js";
import { resolveNativeStack } from "../../web/petz/native-stack-storage.js";
import { createNativeAreaConstruction } from "../../web/petz/native-area-construction.js";
import { createNativeAreaRegistration } from "../../web/petz/native-area-registration.js";
import { constructNativeCursor } from "../../web/petz/native-cursor-construction.js";
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { constructNativeSpriteReference, bindNativeSpriteReferenceGlobals } from '../../web/petz/native-reference-link.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeBreedConstruction } from '../../web/petz/native-breed-construction.js';
import { createNativeBreedLoadInfo, nativeLoadInfoRows } from '../../web/petz/native-breed-load-info.js';
import { createNativeResourceLibrary } from '../../web/petz/native-resource-library.js';
import { createNativePetLnzLoading } from '../../web/petz/native-pet-lnz-loading.js';
import { createNativePetLnzCleanup } from '../../web/petz/native-pet-lnz-cleanup.js';
import { createNativePetStartup } from '../../web/petz/native-pet-startup.js';
import { loadNativeStateNameResources } from '../../web/petz/native-state-name-resources.js';
import { createNativeStartupResourcesFromPayload } from '../../web/petz/native-texture-resources.js';
import { NativeRandom } from '../../web/petz/goal-selection.js';
import { createNativeBitmapPaletteTables } from '../../web/petz/native-texture-codec.js';
import { nativeLnzResourceVector, nativeLnzSectionVector, nativeLnzIntegerVector } from '../../web/petz/native-lnz-storage.js';
import { sortNativeLnzSections } from '../../web/petz/native-lnz-section-ordering.js';
import { createNativeSoundMixer, createNativeSoundBufferPool } from '../../web/petz/native-sound-mixer.js';
import { createNativeSoundNames } from '../../web/petz/native-sound-names.js';
import { createNativeMemoryDestruction } from '../../web/petz/native-memory-destruction.js';
import { createNativeTextureOwnership } from '../../web/petz/native-texture-ownership.js';
import { createNativeGenomeStartup, nativeGenomeValues } from '../../web/petz/native-genome-startup.js';
import { createNativePersonalityStartup } from '../../web/petz/native-personality-startup.js';
import { createNativePetBiorhythms } from '../../web/petz/native-pet-biorhythms.js';
import { createNativePetDramaStartup } from '../../web/petz/native-pet-drama-startup.js';
import { createNativePetMatchmaker } from '../../web/petz/native-pet-matchmaker.js';
import { nativePetzInfoTraits } from '../../web/petz/native-petz-info-storage.js';
import { createNativeRelationshipManager } from '../../web/petz/native-relationship-manager.js';
import { createNativePetNewInfo } from '../../web/petz/native-pet-new-info.js';
import { createNativeBannerCrt } from '../../web/petz/native-banner-crt.js';
import { createNativeOberonStorage, createNativeOberonConstruction, bindNativeOberonGlobals } from '../../web/petz/native-oberon-construction.js';
import { createNativePetScriptLoading } from '../../web/petz/native-pet-script-loading.js';
import { createNativeStateMachineDestruction } from '../../web/petz/native-state-machine-destruction.js';
import { createNativePetManagerDestruction } from '../../web/petz/native-pet-manager-destruction.js';
import { createNativePetInternalsDestruction } from '../../web/petz/native-pet-internals-destruction.js';

// Shared original-resource integration fixture. Platform/test inputs remain explicit;
// this is not a production world owner. Sound COM/events below are test doubles.
const base64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const encode = value => Uint8Array.from(value, c => c.charCodeAt(0) & 255);
const decode = value => Array.from(value, c => String.fromCharCode(c)).join('');
export async function runNativeStartupFixture({source,assert,digest,installAudioPlatform=null,observeAllocation=null,pigsBunnies=false}, fullBootstrap=false, withAdoption=false, afterStartup=null, shellMode=0, beforeStartup=null) {
  const fixtureRoot=pigsBunnies?'C:\\Petz':'C:\\Petz5';
  const payload=source.startup;
  const provider = await createNativeStartupResourcesFromPayload({ payload, breedId: payload.breedId });
  const adoption = withAdoption ? await createNativeAdoptionResourcesFromPayload({payload:source.adoption,moduleRegistry:provider.moduleRegistry}) : null;
  if(adoption)assert.equal(adoption.modules[1],provider.modules[2]);
  assert.equal(payload.modules[0].resources.find(resource => resource.type === 'LNZ' && resource.name === 'AC').sha256,
    '119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b');
  const hair = payload.modules.flatMap(module => module.resources).find(resource => resource.type === 'BMP' && resource.name === 'HAIR6');
  const palette = Uint8Array.from(base64(hair.encoded).subarray(54, 1078));
  const tables = createNativeBitmapPaletteTables(palette), diagnostics = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: size => {const raw=new Uint8Array(size).fill(0xa5);observeAllocation?.(raw);return raw;} });
  const randomCounts = { general: 0, lnz: 0 }, randomSeeds = [];
  const random = new NativeRandom(1), error = { code: 0, previousCode: 0, parameter: '' };
  const cache = { field0: null, field4: 0, field8: 0 };
  let shell = null;
  const world = { nativePigsBunnies:pigsBunnies, ...heap.hostServices, ...provider.hostServices, stackCommands: source.commands,
    getNativePetUpdateStackBytes: (_actor,n) => new Uint8Array(n).fill(0xa5),
    enablePrimaryActions: true,
    nextUnixTime: () => 123, nextRandom: () => { randomCounts.general++; return random.next(); }, getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getScriptCallbackGlobals: () => shell, getShlGlobals: () => shell,
    updateInitGasGuage() {}, getRawMemoryErrorState: () => error,
    reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
    getNativeBitmapDibPalette: () => palette,
    getNativeBitmapPaletteLookup: () => tables.lookup, getNativeBitmapColorMap: () => tables.colorMap,
    getNativeLnzParserLocale: () => 'C', getNativeLnzSectionTickCount: () => 170,
    getNativeLnzTextureLocale: () => 'C', getNativeTextureCache: () => cache,
    getNativeLnzPaintColorScratch: () => new Uint8Array(28).fill(0xa5),
    getNativeLoadInfoStackBytes: size => new Uint8Array(size).fill(0xa5),
    getNativeHostLoadStackBytes: size => new Uint8Array(size).fill(0xa5),
    getNativeLnzFurMarkingScratch: () => new Uint8Array(4).fill(0xa5),
    compareNativeTexturePaths(a, b) {
      const text = value => String.fromCharCode(...value.subarray(0, value.indexOf(0))).toLowerCase();
      return text(a).localeCompare(text(b));
    },
    seedNativeLnzSectionRandom: seed => { randomSeeds.push(seed); random.reseed(seed); },
    nextNativeLnzSectionRandom: () => { randomCounts.lnz++; return random.next(); },
  };
  const names = await loadNativeStateNameResources({ fetchImpl: async () => ({ ok: true, json: async () => source.names }) });
  const display = {width:1024,height:768,bits:8};
  let currentDirectory = fixtureRoot;
  const putAnsi=(output,text)=>{output.set(encode(text+'\0'));return text.length;};
  Object.assign(world, {global668a80:null,global668a84:null,global668a88:null,
    getPettingGoalTime:()=>123,
    createICA(driver){assert.equal(driver,'DISPLAY');return display;},
    getDeviceCaps(dc,index){assert.equal(dc,display);return ({8:display.width,10:display.height,12:display.bits})[index];},
    getNativeShellWorkAreaScratch:()=>new Uint8Array(16).fill(0xa5),
    systemParametersInfoA(action,_parameter,output){assert.equal(action,48);new Int32Array(output.buffer,output.byteOffset,4).set([0,0,display.width,display.height]);return true;},
    getModuleFileNameA(module,output){assert.equal(module,names.module);return putAnsi(output,fixtureRoot+'\\Petz 5.exe');},
    getCurrentDirectoryA(_capacity,output){return putAnsi(output,currentDirectory);},
    setCurrentDirectoryA(path){currentDirectory=decode(path.subarray(0,path.indexOf(0)));return true;},
  });
  bindNativeShellGlobals(world,world);
  createNativeShellConstruction(world).initialize(names.module);shell=world.global668a80;
  shell.field278=shellMode; // Platform-selected game mode, before any actor construction.
  assert.equal(shell.field370,210,'native shell constructor consumes the first shared MSVCRT draw');
  shell.flag2b=1;shell.field274=0;
  world.global663150 = createNativeBallGroupMaster(world).construct(heap.registerStaticStorage(new Uint8Array(0x3c)));
  if (fullBootstrap) initializeNativeBehaviorRegistries(world);
  const factory = await createNativeBreedConstruction(provider.modules[0], provider.breedModuleBytes, heap, world);
  Object.assign(world, factory.hostServices);
  if (beforeStartup) await beforeStartup({world,heap,provider,shell});
  const queuedActionObservations = [];
  if (fullBootstrap) {
    const actualQueue = world.queueStackWords;
    world.queueStackWords = function(owner, words) {
      const result = actualQueue.call(this, owner, words);
      if (words[0] === 0x40000002) {
        const stack = resolveNativeStack(owner.stackReset, owner.stackReset.activeStack);
        queuedActionObservations.push({ action: words[1], words: stack.words.slice(0, stack.field90) });
      }
      return result;
    };
  }
  const descriptors = {field0:null,field4:0,field8:0}, libraries = createNativeResourceLibrary(world);
  // DLL GetLoadInfo consumes its argument. This actual native clone is outside
  // the provider's public acquisition ledger; its parser-owned clone is tracked.
  const descriptorLibrary = libraries.clone(provider.library), descriptorHeap = heap.diagnostics();
  const beforeDescriptorLibraries = provider.diagnostics().outstandingLibraries;
  const descriptorPath = `\\Resource\\${provider.modules[0].container.replaceAll('/', '\\')}`;
  createNativeBreedLoadInfo(world,heap).getLoadInfo(descriptors,0,descriptorPath,descriptorLibrary);
  assert.throws(()=>heap.bytes(descriptorLibrary),/freed/);
  assert.equal(descriptors.field4,1);assert.equal(descriptors.field8,1);
  assert.equal(provider.diagnostics().outstandingLibraries,beforeDescriptorLibraries);
  assert.equal(provider.diagnostics().outstandingLoads,0);
  assert.equal(heap.diagnostics().globalLocks,descriptorHeap.globalLocks);
  const loadInfo = nativeLoadInfoRows(descriptors.field0)[0];
  const descriptorSource = payload.modules[0].resources.find(row=>row.type==='10'&&row.name==='1003');
  const descriptorBytes = base64(descriptorSource.encoded);
  assert.equal(loadInfo.field0,new DataView(descriptorBytes.buffer).getInt16(0x44,true));
  assert.equal(loadInfo.field314,new DataView(descriptorBytes.buffer).getInt32(0x48,true));
  assert.equal(loadInfo.field308,0);assert.equal(loadInfo.field310,0);
  assert.deepEqual([...loadInfo.backing.subarray(0x306,0x308)],[0xa5,0xa5]);
  // Download loading passes an owned native library to GetSprite. The provider
  // acquisition token alone has no native destructor or allocated storage.
  const actorLibrary = fullBootstrap ? libraries.clone(provider.library) : provider.library;
  const actor = factory.getSprite(loadInfo, actorLibrary);
  assert.equal(actor.execution.field3692,loadInfo.field0);
  assert.equal(actor.execution.field3694,-1);
  assert.deepEqual(heap.bytes(actor,0x3696,0x42e),loadInfo.backing.subarray(2));
  if(!fullBootstrap)world.freeNativePetConstruction(descriptors.field0);
  assert.equal(actor.execution.field0, factory.tables.root);

  const resourceBytes = (module, name, type) => {
    const resource = provider.hostServices.findResource(module, name, type);
    const lease = provider.hostServices.loadResource(module, resource);
    const result = Uint8Array.from(provider.hostServices.lockResource(lease));
    provider.hostServices.freeResource(lease); return result;
  };
  assert.equal(await digest(resourceBytes(provider.modules[1], 'CAT', 'BHD')),
    '59425249ccc52aec792bfd83725dff541cc9f5279250b8f9262e45b39bcc4a67');
  const sounds = resourceBytes(provider.modules[0], 'ACSND', 'TXT');
  assert.equal(await digest(sounds), 'c1a4ff8b5388d9a496b750309a0e457f415ac066a4eaa2f63c3ebc8b9e323ea5');
  world.freeNativePetConstruction(shell.field51c);
  shell.field51c = heap.pointerWords(world.allocateNativePetConstruction(withAdoption?8:4));shell.field51c[0]=provider.modules[1];
  if(withAdoption)shell.field51c[1]=provider.modules[2];shell.field520=withAdoption?2:1;shell.field524=shell.field520;
  const rawLnzResolutions = [];
  Object.assign(world, {
    getGlobalBallGroupMaster: () => world.global663150,
    findResource(module, name, type) {
      if (module === names.module) return String(type).toUpperCase() === 'STBL' ? names.hostServices.findResource(module, name, type) : null;
      const found = provider.hostServices.findResource(module, name, type);
      if (found && String(name).toUpperCase() === 'RAW_AC' && String(type).toUpperCase() === 'LNZ') rawLnzResolutions.push(found);
      return found;
    },
    sizeofResource: (module, item) => module === names.module
      ? names.hostServices.sizeofResource(module, item) : provider.hostServices.sizeofResource(module, item),
    loadResource(module, item) {
      return module === names.module ? names.hostServices.loadResource(module, item) : provider.hostServices.loadResource(module, item);
    },
  });
  const stateLeases = new Set(), loadResource = world.loadResource;
  world.loadResource = (module, item) => { const handle = loadResource(module, item); if (module === names.module) stateLeases.add(handle); return handle; };
  world.lockResource = handle => stateLeases.has(handle)
    ? names.hostServices.lockResource(handle) : provider.hostServices.lockResource(handle);
  world.freeResource = handle => stateLeases.has(handle)
    ? names.hostServices.freeResource(handle) : provider.hostServices.freeResource(handle);
  if (!fullBootstrap) createNativePetStartup(actor, world).setStateMachine(0);
  const baseline = heap.diagnostics(), libraryBaseline = provider.diagnostics().outstandingLibraries;
  actor.execution.field4 = actorLibrary;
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
  // Install real audio after the baseline COM inputs and before native Mixer construction.
  if (installAudioPlatform) await installAudioPlatform({world,heap,shell,provider,comCalls});
  if (fullBootstrap) {
    const petRegistry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
    petRegistry.bind();petRegistry.constructDescriptors();petRegistry.constructInfos();
    shell.flag2b = fullBootstrap === "inactive" ? 0 : 1;
    const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
    world.getPettingScene = () => null;
    createNativeOberonConstruction(world).construct(manager);
    bindNativeOberonGlobals(world, manager);
    world.global66a338 = constructNativeCursor(heap, heap.hostServices.allocateNativePetConstruction(0x3cdc), world);
    world.global66ab54 = null;
    world.global66aacc = null; // Native BSS; adoption construction replaces this owner.
    world.global66a240 = null; world.global66a678 = 0;
    for (const name of ['global66a088', 'global66a098']) {
      const allocation = heap.registerStaticStorage(new Uint8Array(16));
      const view = createNativeHeapRecordViews(heap, allocation);
      world[name] = constructNativeSpriteReference(view.record(0, 16));
    }
    bindNativeSpriteReferenceGlobals(world, world.global66a088, world.global66a098);
    const options = new Map();
    Object.assign(shell, { field368: 0, field4fc: 0, field378: 0, field274: 0, flagd: 0, flage: 0, flagc: 0 });
    Object.assign(shell.field2ac,{left:0,top:0,right:640,bottom:480});
    Object.assign(world, {
      getAlpoInitializationRegistry: () => ({ actors: manager.actors, count: manager.actorCount, minimumId: 100 }),
      readNativeHostOption(_actor, key, cell) { if (options.has(key)) cell.field0 = options.get(key); },
      writeNativeHostOption(_actor, key, cell) { options.set(key, cell.field0); },
      getNativeAreaConstructionScratch: () => new Uint8Array(0x34).fill(0xa5),
      nextMilliseconds: () => 123456,
      getPettingGoalTime: () => 123,
      getNativeGenomeStackBytes: size => new Uint8Array(size).fill(0xa5),
      fopen: () => null,
      getPersonalityLearningScratch: () => new Uint8Array(0x170).fill(0xa5),
      uuidEqual: (a, b) => Number(a.every((value, index) => value === b[index])),
    });
    const areas = createNativeAreaConstruction(world), crib = areas.createCrib();
    const scene = areas.construct(heap.hostServices.allocateNativePetConstruction(0xaf4), 1);
    world.global66a820 = scene;
    areas.initialize(scene);
    assert.equal(scene.field10c, 3, 'original Area initializer enables all three world phases');
    assert.equal(scene.flag8, 1);
    createNativeAreaRegistration(world).assign(manager.field4, scene);
    Object.assign(world, createNativeBannerCrt({ locale: 'C' }).hostServices, {
      getNativeBannerLoadScratch: size => new Uint8Array(size).fill(0xa5),
      getNativeBannerParseScratch: size => new Uint8Array(size).fill(0xa5),
      loadStringA: (...args) => names.hostServices.loadStringA(...args),
      nativeBannerDiagnostic: (...args) => diagnostics.push(args),
    });
    world.initializeNativeBreedNormal(actor, loadInfo, 0);
    world.freeNativePetConstruction(descriptors.field0);
    assert.ok(rawLnzResolutions.length > 0, 'full native filename reaches original raw_AC genome resource');
    const actorBytes = heap.bytes(actor);
    const bannerCount = new DataView(actorBytes.buffer, actorBytes.byteOffset).getInt32(0x3654, true);
    const bannerBytes = heap.bytes(heap.readPointer(actor, 0x3650));
    assert.ok(bannerCount > 0, 'normal breed wrapper appends original Banner records');
    assert.ok(bannerBytes.length >= bannerCount * 0x240);
    const bannerFirst = bannerBytes.subarray(0, 260);
    assert.equal(bannerCount, 1);
    assert.equal(decode(bannerFirst.subarray(0, bannerFirst.indexOf(0))), 'Alley Catz move in like they own the place...');
    const bannerSource = resourceBytes(provider.modules[0], 'BEVENT_CAT_AC', 'TXT');
    assert.equal(await digest(bannerSource), '6734eecdec4347527423b9896f0cab61da77d79f51dc0dc3dcf2fd2b8cc7b0d0');
    assert.equal(decode(bannerSource).split('\t')[0], '449');
    assert.equal(decode(bannerBytes.subarray(0x104, 0x106)), 'X\0');
    const bannerData = new DataView(bannerBytes.buffer, bannerBytes.byteOffset, bannerBytes.length);
    assert.deepEqual(Array.from({ length: 14 }, (_, index) => bannerData.getInt32(0x208 + index * 4, true)),
      [0, 0, 0, 0, -1, -1, -1, -1, -1, -1, 0, 1, 100, 0]);
    assert.equal(actor.execution.field0, factory.tables.root);
    assert.ok(actor.execution.field339c > 1000);
    assert.ok(actor.execution.field3d44);
    assert.equal(manager.actorCount, 4);
    const goals = actor.execution.field3d50, active = goals.field14[0];
    if (fullBootstrap !== "inactive") {
    const ballz = actor.execution.field3080, rawOps = createNativeRawMemory(world);
    assert.equal(ballz.field164.fieldc, 0, 'BHD lease released after native frame generation');
    const locksBefore = heap.diagnostics().globalLocks;
    const bhd = nativeRawFrameDirectoryHeader(rawOps.lock(ballz.field164, 0, 0));
    const loadedGroups = bhd.field496.slice(0, ballz.field15c)
      .map((group, index) => ({ group, index })).filter(row => row.group !== null);
    rawOps.unlock(ballz.field164);
    assert.equal(heap.diagnostics().globalLocks, locksBefore);
    assert.deepEqual(loadedGroups.map(row => row.index), [0]);
    const cached = loadedGroups[0].group, master = world.global663150;
    const originalGroup = payload.modules[1].resources.find(row => row.type === 'BDT' && row.name === 'CAT0');
    assert.equal(cached.field0, NATIVE_RAW_FRAME_GROUP_VTABLE);
    assert.equal(cached.field8, originalGroup.size);
    assert.equal(cached.field8, 14594);
    for (const { group } of loadedGroups) assert.equal(group.fieldc, 0, 'raw frame leases released');
    assert.equal(master.field34, loadedGroups.reduce((sum, row) => sum + row.group.field8, 0));
    const groups = createNativeRawFrameGroups(world), head = groups.link(master), entry = groups.link(cached);
    assert.equal(entry.fieldc, master); assert.equal(head.field4, entry); assert.equal(head.field8, entry);
    assert.equal(entry.field4, head); assert.equal(entry.field8, head);
    const frame = ballz.field10cc[ballz.field7b28];
    assert.equal(frame.field130, 1);
    assert.equal(new DataView(heap.bytes(frame).buffer, heap.bytes(frame).byteOffset).getInt32(0x130, true), 1);
    assert.equal(frame.field548, 512); assert.equal(frame.field54c, 512);
    assert.equal(heap.bytes(frame.field544).length, 512 * 10);
    const bounds = value => [value.field114, value.field118, value.field11c, value.field120];
    const currentBounds = [0x3188, 0x318c, 0x3190, 0x3194].map(offset => actor.execution[`field${offset.toString(16)}`]);
    const nextBounds = [0x32bc, 0x32c0, 0x32c4, 0x32c8].map(offset => actor.execution[`field${offset.toString(16)}`]);
    assert.deepEqual(bounds(frame), currentBounds);
    // The constructor's current pose still has zero scale; the real next pose
    // already has breed morphology and its independently published bounds.
    // The original normal wrapper supplies the full breed-directory ac.lnz path. Its
    // successful raw_ac.lnz genome load adds39 LnZ draws and changes pose
    // bounds versus the former manual short-name bootstrap's fallback body.
    assert.deepEqual(nextBounds, [-50, -115, 33, 16]);
    assert.ok(ballz.field10cc.some(value => value.field130 === 1 && bounds(value).every((coordinate, index) => coordinate === nextBounds[index])));
    assert.deepEqual(randomCounts, { general: 614, lnz: 118 }); // includes native shell construction
    assert.deepEqual(randomSeeds, [901, 900, 900, 10, 901, 900, 900, 900, 10, 901, 900, 900, 900, 10]);
    assert.equal(random.state, 2491596360);
    assert.equal(actor.stateMachine.field4, 3);
    assert.equal(active.field40.field34, 1); assert.equal(active.field40.field38, 1);
    assert.equal(goals.flag20, 1);
    assert.equal(active.field4, 95); assert.equal(active.field38, 99);
    assert.equal(active.field34, 1); assert.equal(active.field40.field4, 91);
    assert.equal(goals.field16c, 1);
    assert.equal(goals.field168[0].field4, 95); assert.equal(goals.field168[0].field8, 123);
    const stack = resolveNativeStack(actor.stackReset, actor.stackReset.activeStack);
    const queued = stack.words.slice(0, stack.field90);
    const entrance = queuedActionObservations.find(value => value.action === 210);
    assert.ok(entrance);
    assert.ok(entrance.words.some((word, index) => word === 0x40000002 && entrance.words[index + 1] === 210));
    // SSIdle LocomoteToPoint resets the cue stack before entering state3.
    assert.ok(queued.length > 0);
    } else {
      assert.equal(goals.flag20, 0); assert.equal(active.field4, -1);
      assert.equal(goals.field16c, 0);
    }
    assert.equal(actor.execution.field3b64, scene);
    assert.equal(actor.execution.field3b58.fieldc, scene);
    assert.equal(scene.fieldae8.field4, actor.execution.field3b58);
    assert.equal(actor.execution.field3b58.field8, scene.fieldae8);
    assert.equal(manager.field4.fieldc, scene);
    assert.equal(crib.field114, 4); // removal retains the original hole/count
    assert.equal(scene.field114, 1);
    assert.equal(heap.pointerWords(scene.field110)[0], actor);
    assert.equal(provider.diagnostics().outstandingLoads, 0);
    assert.equal(names.diagnostics().outstandingLoads, 0);
    if(withAdoption){
      // Exact recovered ENV new-expression/InitAdpt segment, not full RealInitArea or a world tick.
      const beforeAdoption=heap.diagnostics(), beforeSources=provider.diagnostics(), rngBefore=random.state;
      world.getNativeRegionAddStackBytes=size=>new Uint8Array(size).fill(0xa5);
      world.getShell=()=>world.global668a80;
      world.getNativeFilmstripStackBytes=size=>new Uint8Array(size).fill(0xa5);
      initializeNativeFilmstripCache(world,heap);
      constructNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
      const automatic=[];
      const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
      world.getNativeAdoptionInitializationScratch=scratch;
      world.getNativeDoorInitializationScratch=scratch;
      world.mapNativeLoadInfoId=id=>createNativeAlpoIdAllocation(world.global66aacc,world).getUniqueId(id);
      try { createNativeAdoptionSpriteInitialization(world).createEnvironmentSprite(adoption.modules[0]); }
      finally { automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw)); }
      const adpt=world.global66aacc, a=adpt.execution, door=a.field3d1c, d=door.execution;
      assert.ok(isNativeAdoptionSpriteTable(a.field0));assert.equal(a.field0.module,adoption.modules[0]);
      assert.equal(a.field4,null);assert.equal(d.field4,null);
      assert.equal(a.field3694,1000);assert.equal(d.field3694,1001);
      assert.equal(world.global66aac0.fieldc,adpt);assert.equal(a.field3b64,crib);
      const host=a.field3430;
      assert.equal(host.field114,1);assert.equal(heap.pointerWords(host.field110)[0],door);
      assert.equal(d.field3b64,host);assert.equal(d.field3b58.fieldc,host);
      assert.equal(a.field3d20.field4,d.field3b58);assert.equal(d.field3b58.field8,a.field3d20);
      assert.deepEqual([a.field140,a.field144,a.field148,a.field14c],[87,0,644,360]);
      assert.deepEqual([d.field140,d.field144,d.field148,d.field14c],[315,238,434,351]);
      assert.deepEqual([d.field3c68,d.field3c6c,d.field3c70,d.field3c74],[315,238,434,351]);
      assert.deepEqual([d.field3c78,d.field3c7c,d.field3c80,d.field3c84],[363,321,404,342]);
      const films=getNativeFilmstripCache(world);
      assert.equal(films.field4,6);
      const filmPaths=Array.from({length:films.field4},(_,i)=>{const bytes=films.field0[i].name;return decode(bytes.subarray(0,bytes.indexOf(0)));});
      assert.deepEqual(filmPaths,['Adpt','AdptIcon_CatF','AdptIcon_CatM','AdptIcon_DogF','AdptIcon_DogM','AdptDoor'].map(name=>`\\Art\\Sprites\\Adpt\\${name}.spr`));
      assert.ok(a.field164>0,'Door geometry propagated through native region union');
      for(const strip of [a.field3c24,a.field3d08,a.field3d0c,a.field3d10,a.field3d14,d.field3c24])assert.equal(strip.field110,1);
      assert.deepEqual([a.field3c24.field112,d.field3c24.field112],[shellMode,1]);
      assert.equal(manager.field50,6);assert.equal(crib.field114,6);
      assert.equal(random.state,rngBefore);assert.deepEqual(randomCounts,{general:614,lnz:118});
      assert.equal(provider.diagnostics().loads-beforeSources.loads,8);
      assert.equal(provider.diagnostics().releases-beforeSources.releases,8);
      assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(names.diagnostics().outstandingLoads,0);
      assert.equal(provider.diagnostics().outstandingLibraries,beforeSources.outstandingLibraries);
      // Each live Sprite retains its parsed SoundList XMemory allocation, unlocked.
      for(const state of [a,d]){assert.ok(state.field20.field18);assert.equal(state.field20.fieldc,0);assert.equal(state.field20.field4,null);}
      assert.notEqual(a.field20.field18,d.field20.field18);
      assert.equal(heap.diagnostics().globalAllocations,beforeAdoption.globalAllocations+2);
      assert.equal(heap.diagnostics().globalLocks,beforeAdoption.globalLocks);
    }
    if (afterStartup) await afterStartup({world,heap,provider,shell,libraries,actor,names,adoption,petRegistry});
    if(!afterStartup&&!withAdoption){
      // Exercise recovered children of PetSprite's actual destructor on the
      // fully initialized actor, after admission/entrance assertions above.
      const deletion=createNativePetManagerDestruction(world),stateDeletion=createNativeStateMachineDestruction(world);
      const before=heap.diagnostics(),s=actor.execution;
      deletion.deleteGoal(s.field3d50,1);s.field3d50=null;
      deletion.deleteEmotion(s.field3d54,1);s.field3d54=null;
      deletion.deleteStochastics(s.field3c28,1);s.field3c28=null;
      deletion.deleteDebug(s.field3d58,1);s.field3d58=null;
      stateDeletion.deleteGlobal(s.field3d48,1);s.field3d48=null;
      createNativePetInternalsDestruction(world).destroy(actor);
      stateDeletion.destroy(actor.stateMachine);
      assert.equal(heap.diagnostics().heapAllocations,before.heapAllocations-16);
      assert.equal(heap.diagnostics().globalAllocations,before.globalAllocations-4);
      assert.equal(heap.diagnostics().globalLocks,before.globalLocks);
      assert.equal(names.diagnostics().outstandingLoads,0);
    }
    return;
  }
  createNativePetLnzLoading(actor, world).load(provider.lnz.entry);
  createNativePetScriptLoading(actor, world).load('\\PtzFiles\\Cat\\cat.scp', '\\PtzFiles\\Cat\\ac.scp');
  assert.ok(actor.execution.field339c > 1000);
  assert.equal(provider.diagnostics().outstandingLoads, 0);
  assert.equal(actor.execution.field1c, 623); assert.equal(actor.execution.flag18, 1);
  assert.deepEqual(comCalls, [0x28, 0x10, 0x10, 0x18, 0xc, 0x38, 0x30]);
  const lookup = createNativeSoundNames(actor, world), sourceNames = decode(sounds).split(/\r?\n/).slice(1).filter(Boolean);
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
  shell.field274 = 0; actor.execution.field3ac8 = 0;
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
  // Recovered member destructors release these real owners. The final
  // assertions still do not claim the complete PetzInfo/PetSprite destructor.
  createNativePetDramaStartup(actor, world).destroyVector();
  createNativeRelationshipManager(world).deleteManager(info.field5bb7c, 1);
  info.field5bb7c = null;
  for (const descriptor of [spriteAttitudes, behaviorAttitudes]) genomeOps.deleteAttitudes(descriptor, 1);
  genomeOps.deleteGenome(genome, 1);
  info.field5bb88 = null; info.field5bb80 = null; info.field5bb84 = null;
  personalityOps.destroy(personality);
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
  // State-name/selector owners created before breed loading retain their
  // libraries because this fixture does not destroy the complete actor.
  assert.equal(provider.diagnostics().outstandingLibraries, libraryBaseline);
  assert.equal(heap.diagnostics().globalLocks, baseline.globalLocks);
  assert.equal(heap.diagnostics().globalAllocations, baseline.globalAllocations);
  assert.equal(provider.diagnostics().outstandingLoads, 0); assert.equal(names.diagnostics().outstandingLoads, 0);
  // Retire the real initialized actor's two StateMachine resource owners.
  // PetSprite4d05ac deletes the global machine;4d07d1 destroys the embedded one.
  const stateDeletion=createNativeStateMachineDestruction(world),beforeStateDeletion=heap.diagnostics();
  const globalMachine=actor.execution.field3d48,ownerHead=actor.execution.field4bd8,globalOwnerLink=globalMachine.field44;
  const stateMemories=[globalMachine,actor.stateMachine].flatMap(machine=>
    [heap.resolvePointer(machine.field38),heap.resolvePointer(machine.field3c)]);
  assert.equal(globalMachine.field44.fieldc,actor);
  stateDeletion.deleteGlobal(globalMachine,1);actor.execution.field3d48=null;
  stateDeletion.destroy(actor.stateMachine);
  for(const memory of stateMemories)assert.throws(()=>heap.bytes(memory),/freed/);
  assert.notEqual(ownerHead.field4,globalOwnerLink);
  assert.equal(heap.diagnostics().heapAllocations,beforeStateDeletion.heapAllocations-5);
  assert.equal(heap.diagnostics().globalAllocations,beforeStateDeletion.globalAllocations-4);
  assert.equal(heap.diagnostics().globalLocks,beforeStateDeletion.globalLocks);
  assert.equal(provider.diagnostics().outstandingLibraries,libraryBaseline);
 }
