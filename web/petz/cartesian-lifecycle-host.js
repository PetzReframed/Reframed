import { createNativeRetainedVector, nativeBallStateCapacity } from "./native-retained-vector.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE, NATIVE_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";
import { createNativeCartesianBuffers, createNativeCartesianRecordStorage } from "./native-cartesian-buffers.js";
import { createNativeBallFrameConstruction, createNativeBallFrameStorage } from "./native-ball-frame-construction.js";
import { createNativeBallzFrameAllocation } from "./native-ballz-frame-allocation.js";
import { createNativeRawFrameStorage } from "./native-raw-frame-storage.js";
import { createNativeRawMemory } from "./native-raw-memory.js";
import { createNativeBallStateConstruction } from "./native-ball-state-construction.js";
import { createNativeRetainedDestruction } from "./native-retained-destruction.js";
import { createNativeBallFrameDestruction } from "./native-ball-frame-destruction.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";

// Bounded browser storage and resource-address resolution around the native helpers.
export function createCartesianLifecycleHost(config) {
  const fail = detail => { throw new Error(`Cartesian lifecycle requires ${detail}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  object(config, "lifecycle inputs");
  const resources = new Map(), lists = new Map(), vectors = new Set(), geometry = new Set(), constructedFrames = new Map();
  const cacheFrames = [], rawMemories = [];
  const retainedOwners = new Map(), ballStates = new Map(), cacheOwners = new Map();
  const executionOwners = new WeakMap();
  const vectorOwners = new Map(), geometryOwners = new Map();
  const destroyedStates = new WeakSet(), destroyedCaches = new WeakSet(), scratchHandles = new Set();
  let cacheEverAllocated = false;
  let freedRetainedObjects = 0, freedFrames = 0, freedMemories = 0, freedScratch = 0, teardownStarted = false;
  let cacheRetainedCount = 0;
  let freedVectors = 0, freedGeometry = 0;
  const events = [];
  for (const [name, values] of Object.entries(object(config.resources, "resources"))) {
    const displacement = object(values, "resource fields").displacement;
    if (!Number.isInteger(displacement) || displacement < -0x80000000 || displacement > 0x7fffffff) {
      fail("signed resource displacement");
    }
    const head = { field0: NATIVE_REFERENCE_LINK_BASE_VTABLE, fieldc: null };
    head.field4 = head; head.field8 = head;
    resources.set(name, { name, field130: { field4: displacement }, head });
  }
  const resource = name => {
    if (name === null) return null;
    if (typeof name !== "string" || !resources.has(name)) fail("a registered resource or null");
    return resources.get(name);
  };
  const nameOf = value => {
    if (value === null) return null;
    if (resources.get(value?.name) !== value) fail("a live resource identity");
    return value.name;
  };
  const links = createNativeReferenceLink({
    resolveReferenceLinkHead(value, adjustedOffset) {
      nameOf(value);
      if (adjustedOffset !== ((0x130 + value.field130.field4) | 0)) fail("the resource virtual-base offset");
      return value.head;
    },
  });
  const allocateRetainedReferences = bytes => {
    if (!Number.isInteger(bytes) || bytes < 0 || bytes % 16 || bytes > 16384) fail("bounded retained allocation");
    const storage = Array.from({ length: bytes / 16 }, () => ({}));
    vectors.add(storage); events.push({ name: "allocateRetained", bytes });
    return storage;
  };
  const freeRetainedReferences = storage => {
    if (!vectors.delete(storage)) fail("a live retained allocation");
    vectorOwners.delete(storage);
    freedVectors++; events.push({ name: "freeRetained" });
  };
  const retainedWorld = {
    allocateRetainedReferences, freeRetainedReferences,
    assignBallStateReference: (record, value) => links.assign(record, value),
    destroyRetainedReference: (record, flags) => links.destroy(record, flags),
  };
  const retained = createNativeRetainedVector(retainedWorld);
  const retainedDestruction = createNativeRetainedDestruction(retainedWorld);
  for (const [key, values] of Object.entries(object(config.retained, "retained lists"))) {
    const token = Number(key);
    if (!/^[1-9]\d*$/.test(key) || !Number.isInteger(token) || token > 0xffffffff) fail("uint32 retained tokens");
    const entry = object(values, "retained list");
    if (!Array.isArray(entry.records) || !Number.isInteger(entry.capacity) ||
        entry.capacity < entry.records.length || entry.capacity > 512) fail("retained capacity covering its records");
    const list = { field0: null, field4: 0, field8: 0, fieldc: {} };
    retained.construct([list.fieldc], 0, 1);
    Object.defineProperty(list, "field18", { get: () => list.fieldc.fieldc });
    if (entry.capacity !== 0) retained.resize(list, entry.capacity);
    if (entry.records.length !== 0) retained.construct(list.field0, 0, entry.records.length);
    list.field4 = entry.records.length;
    entry.records.forEach((name, index) => links.assign(list.field0[index], resource(name)));
    links.assign(list.fieldc, resource(entry.resource));
    lists.set(token, list);
    if (list.field0 !== null) vectorOwners.set(list.field0, list);
  }
  const getRetainedState = token => {
    if (!Number.isInteger(token) || !lists.has(token)) fail("a registered retained token");
    return lists.get(token);
  };
  const executionOwner = (memory, base) => {
    const owner = executionOwners.get(memory)?.get(base);
    if (!owner) fail("a registered execution BallState owner");
    return owner;
  };
  const executionRetained = (memory, base, token) => {
    const list = getRetainedState(token), owner = executionOwner(memory, base);
    if (owner.token !== token || retainedOwners.get(token) !== owner) fail("the execution BallState retained owner");
    return list;
  };
  const unusedRetained = pointer => {
    const list = getRetainedState(pointer);
    if (retainedOwners.has(pointer) || list.field0 !== null || list.field4 !== 0 || list.field8 !== 0 || list.field18 !== null) {
      fail("an unused retained token for frame construction");
    }
    return list;
  };
  const allocateBallFrameRetained = (pointer, bytes, owner) => {
    if (bytes !== 28) fail("28-byte retained allocation");
    unusedRetained(pointer);
    const list = { pointerToken: pointer, fieldc: {} };
    Object.defineProperty(list, "field18", { get: () => list.fieldc.fieldc });
    lists.set(pointer, list);
    retainedOwners.set(pointer, owner);
    return list;
  };
  const allocateCartesianRecords = (bytes, frame) => {
    if (!Number.isInteger(bytes) || bytes < 0 || bytes % 10 || bytes > 10240) fail("bounded Cartesian allocation");
    const storage = createNativeCartesianRecordStorage(new Uint8Array(bytes));
    geometry.add(storage); geometryOwners.set(storage, frame);
    events.push({ name: "allocateGeometry", bytes });
    return storage;
  };
  const validateRetainedAllocation = list => {
    if (list.field0 !== null && (!vectors.has(list.field0) || vectorOwners.get(list.field0) !== list)) {
      fail("a registered retained allocation owned by its list");
    }
    if (!Number.isInteger(list.field4) || !Number.isInteger(list.field8) ||
        list.field4 < 0 || list.field8 < list.field4 ||
        (list.field0 === null ? list.field8 !== 0 : list.field0.length !== list.field8)) {
      fail("a valid owned retained allocation extent");
    }
    return list;
  };
  const validateRetainedOwner = (pointer, owner) => {
    if (!retainedOwners.has(pointer) || retainedOwners.get(pointer) !== owner) fail("the owned retained token");
    return validateRetainedAllocation(getRetainedState(pointer));
  };
  const destroyBallStateRetained = pointer => retainedDestruction.destroy(getRetainedState(pointer));
  const freeBallStateRetained = pointer => {
    const list = getRetainedState(pointer);
    if (!retainedOwners.has(pointer) || list.field0 !== null) fail("a destroyed owned retained object");
    retainedOwners.delete(pointer); lists.delete(pointer);
    freedRetainedObjects++; events.push({ name: "freeRetainedObject", pointer, bytes: 28 });
  };
  const stateDestruction = createNativeBallStateConstruction({ destroyBallStateRetained, freeBallStateRetained });
  const freeCartesianRecords = storage => {
    if (!geometry.delete(storage)) fail("a live Cartesian allocation");
    geometryOwners.delete(storage);
    freedGeometry++; events.push({ name: "freeGeometry" });
  };
  const buffers = createNativeCartesianBuffers({
    allocateCartesianRecords,
    freeCartesianRecords,
  });
  const frameDestruction = createNativeBallFrameDestruction({
    freeCartesianRecords, destroyBallStateRetained, freeBallStateRetained,
    freeBallFrame(frame, node) {
      const owner = cacheOwners.get(node), index = cacheFrames.findIndex(entry => entry.frame === frame);
      if (!owner?.slots.includes(frame) || index === -1 || frame.field544 !== null || frame.fieldf4 !== 0) {
        fail("a destroyed owned cache frame");
      }
      const [{ pointer }] = cacheFrames.splice(index, 1);
      cacheRetainedCount--;
      freedFrames++; events.push({ name: "freeCacheFrame", pointer, bytes: 0x550 });
    },
  });
  return {
    getRetainedState,
    // Explicit host binding is initialization, never a numeric raw pointer cast.
    // A preexisting non-null raw identity must already be this registered list.
    bindExecutionBallState(memory, base, token) {
      object(memory, "execution memory");
      if (base !== 0x3084 && base !== 0x31b8) fail("current 3084 or next 31b8 state base");
      const list = getRetainedState(token), key = `field${(base + 0xe4).toString(16)}`;
      if (memory[key] !== null && memory[key] !== list) fail("a null or matching registered raw retained identity");
      let owners = executionOwners.get(memory);
      const existing = owners?.get(base);
      if (existing) {
        executionRetained(memory, base, token);
      } else {
        if (retainedOwners.has(token)) fail("an unowned execution retained token");
        if (!owners) executionOwners.set(memory, owners = new Map());
        const owner = { token };
        owners.set(base, owner); retainedOwners.set(token, owner);
      }
      memory[key] = list;
      return list;
    },
    getExecutionRetainedToken(memory, base, list) {
      const owner = executionOwner(memory, base);
      if (executionRetained(memory, base, owner.token) !== list) fail("the registered execution retained identity");
      return owner.token;
    },
    getExecutionRetainedState: executionRetained,
    executionReferenceWorld: {
      ballStateCapacity: nativeBallStateCapacity,
      resizeBallStateReferences(list, capacity) {
        validateRetainedAllocation(list);
        return createNativeRetainedVector({
          ...retainedWorld,
          allocateRetainedReferences(bytes) {
            const storage = allocateRetainedReferences(bytes);
            // Register even if a later native assignment/destruction fails.
            vectorOwners.set(storage, list);
            return storage;
          },
        }).resize(list, capacity);
      },
      constructBallStateReferences: (_list, storage, offset, count) =>
        retained.construct(storage, offset >>> 0, count),
      destroyBallStateReferences(_list, storage, offset, count) {
        for (let index = 0; index < count; index++) links.destroy(storage[offset / 16 + index], 0);
      },
      assignBallStateReference: (record, value) => links.assign(record, value),
      destroyRetainedReference: (record, flags) => links.destroy(record, flags),
      linkBallStateResource(record, vtable, value, adjusted) {
        nameOf(value);
        if (vtable !== NATIVE_REFERENCE_LINK_VTABLE && vtable !== NATIVE_REFERENCE_LINK_BASE_VTABLE) {
          fail("a known execution reference vtable");
        }
        if (adjusted !== ((0x130 + value.field130.field4) | 0)) fail("the resource virtual-base offset");
        links.link(record, value.head);
      },
    },
    copyRetainedState(destination, source) {
      const list = validateRetainedAllocation(getRetainedState(destination));
      const result = retained.copy(list, validateRetainedAllocation(getRetainedState(source)));
      if (list.field0 !== null) vectorOwners.set(list.field0, list);
      return result;
    },
    linkRetainedState: (destination, value) => links.assign(getRetainedState(destination).fieldc, value),
    constructBallState(state, pointer) {
      unusedRetained(pointer);
      if (ballStates.has(state)) fail("an unconstructed BallState identity");
      const construction = createNativeBallStateConstruction({
        allocateBallStateRetained: bytes => allocateBallFrameRetained(pointer, bytes, state),
        allocateRetainedReferences,
        destroyRetainedReference: (record, flags) => links.destroy(record, flags),
      });
      construction.construct(state);
      vectorOwners.set(getRetainedState(pointer).field0, getRetainedState(pointer));
      ballStates.set(state, pointer);
      events.push({ name: "constructBallState", pointer });
      return state;
    },
    destroyBallState(state) {
      if (destroyedStates.has(state)) return;
      if (!ballStates.has(state)) fail("a constructed BallState identity");
      const pointer = ballStates.get(state);
      if (state.fielde4 !== pointer) fail("the BallState retained token");
      validateRetainedOwner(pointer, state);
      teardownStarted = true;
      stateDestruction.destroy(state);
      ballStates.delete(state);
      destroyedStates.add(state);
    },
    constructFrame(pointer, count, fill) {
      unusedRetained(pointer);
      if (!Number.isInteger(fill) || fill < 0 || fill > 255) fail("a frame allocation fill byte");
      const frame = createNativeBallFrameStorage(new Uint8Array(0x550).fill(fill));
      const construction = createNativeBallFrameConstruction({
        allocateBallFrameRetained: bytes => allocateBallFrameRetained(pointer, bytes, frame),
        allocateRetainedReferences,
        allocateCartesianRecords,
        destroyRetainedReference: (record, flags) => links.destroy(record, flags),
      });
      construction.construct(frame, count);
      vectorOwners.set(getRetainedState(pointer).field0, getRetainedState(pointer));
      constructedFrames.set(pointer, frame);
      events.push({ name: "constructFrame", pointer, count, frameNumber: frame.field10,
        fieldb0: frame.fieldb0, radius: frame.field144[0] });
      return frame;
    },
    setupFrameCache(node, slotRetained, frameFill, scratchFill) {
      object(node, "a frame-cache receiver");
      if (cacheOwners.has(node) || destroyedCaches.has(node)) {
        fail("an unallocated frame-cache receiver with unused retained tokens");
      }
      if (!Array.isArray(node.field10cc) || node.field10cc.length !== 4) fail("four existing frame-cache slots");
      if (node.field10cc.some(frame => frame !== null) ||
          (node.field7b30 != null && node.field7b30 !== 0) || node.field7b34 != null) {
        fail("empty frame-cache slots and scratch pointers");
      }
      if (!Number.isInteger(node.field150) || node.field150 < 1 || node.field150 > 67) {
        fail("a bounded base count from 1 through 67");
      }
      if (!Array.isArray(slotRetained) || slotRetained.length !== 4 ||
          new Set(slotRetained).size !== 4) fail("four distinct unused retained tokens");
      const pointers = [...slotRetained], unused = pointers.map(unusedRetained);
      for (const fill of [frameFill, scratchFill]) {
        if (!Number.isInteger(fill) || fill < 0 || fill > 255) fail("explicit frame and scratch fill bytes");
      }
      let slot = 0, memory, handle;
      const rawMemory = createNativeRawMemory({
        // The bounded browser host has no native shell globals/progress gauge.
        getShlGlobals: () => null,
        globalAlloc(flags, bytes) {
          if (flags !== 0x2002 || bytes !== 954 || node.field7b30 !== memory || handle !== undefined) {
            fail("one bounded raw scratch host allocation with native flags");
          }
          if (!Number.isInteger(node.field150) || node.field150 < 1 || node.field150 > 67) {
            fail("a bounded base count from 1 through 67");
          }
          // Fill bytes are test initialization, not inferred native scratch zeroing.
          memory.scratch = createNativeRawFrameStorage(new Uint8Array(bytes).fill(scratchFill), node.field150);
          handle = { flags, bytes: memory.scratch.bytes, scratch: memory.scratch };
          scratchHandles.add(handle);
          events.push({ name: "allocateRawScratchHost", bytes });
          return handle;
        },
        globalLock(value) {
          if (value !== handle || memory.field18 !== handle || memory.fieldc !== 1) {
            fail("the native raw handle identity and incremented lock count");
          }
          return handle.scratch;
        },
      });
      const memoryDestruction = createNativeMemoryDestruction({
        globalUnlock(value) {
          if (value !== handle || !scratchHandles.has(value) || memory.fieldc !== 0 ||
              memory.field4 !== null || memory.lockedScratch !== memory.scratch) {
            fail("the owned scratch handle at its final native unlock");
          }
          memory.lockedScratch = null;
          events.push({ name: "unlockRawScratchHost" });
        },
        globalFree(value) {
          if (value !== handle || memory.lockedScratch !== null || !scratchHandles.delete(value)) {
            fail("an unlocked live scratch handle");
          }
          memory.scratch = null;
          freedScratch++; events.push({ name: "freeRawScratchHost", bytes: value.bytes.length });
        },
        freeRawMemoryObject(value) {
          const index = rawMemories.indexOf(value);
          if (value !== memory || index === -1 || value.field18 !== null ||
              value.scratch !== null || value.field1c !== null) fail("a destroyed raw memory allocation");
          rawMemories.splice(index, 1);
          freedMemories++; events.push({ name: "freeRawMemoryHost", bytes: 0x20 });
        },
      });
      const allocation = createNativeBallzFrameAllocation({
        allocateBallFrame(bytes, owner) {
          if (bytes !== 0x550 || owner !== node || slot >= 4) fail("bounded frame-cache allocation");
          if (!Number.isInteger(node.field150) || node.field150 < 1 || node.field150 > 67) {
            fail("a bounded base count from 1 through 67");
          }
          const pointer = pointers[slot];
          if (unusedRetained(pointer) !== unused[slot]) fail("the unused retained token identity");
          const frame = createNativeBallFrameStorage(new Uint8Array(bytes).fill(frameFill));
          cacheFrames.push({ pointer, frame });
          events.push({ name: "allocateCacheFrame", pointer, bytes });
          return frame;
        },
        allocateBallFrameRetained(bytes, frame) {
          const pointer = pointers[slot];
          if (cacheFrames.at(-1)?.frame !== frame || unusedRetained(pointer) !== unused[slot]) {
            fail("the allocated cache frame and unused retained identity");
          }
          const list = allocateBallFrameRetained(pointer, bytes, frame);
          cacheRetainedCount++;
          slot++;
          events.push({ name: "allocateCacheRetained", pointer, bytes });
          return list;
        },
        allocateRetainedReferences,
        allocateCartesianRecords(bytes, frame) {
          if (bytes > 5120 || frame.field54c < 446 || frame.field54c > 512 ||
              bytes !== frame.field54c * 10) fail("bounded frame-cache Cartesian allocation");
          const pointer = pointers[slot - 1], list = getRetainedState(pointer);
          vectorOwners.set(list.field0, list);
          return allocateCartesianRecords(bytes, frame);
        },
        destroyRetainedReference: (record, flags) => links.destroy(record, flags),
        // Native XMemory fields execute on the record; OS storage/handles remain host-owned.
        allocateRawFrameMemory(bytes, owner) {
          if (bytes !== 0x20 || owner !== node) fail("32-byte raw memory host allocation");
          memory = { bytes: new Uint8Array(bytes), scratch: null, lockedScratch: null };
          rawMemories.push(memory);
          events.push({ name: "allocateRawMemoryHost", bytes });
          return memory;
        },
        constructRawFrameMemory(receiver, libraries) {
          if (receiver !== memory || libraries !== null) fail("the raw memory host identity");
          return rawMemory.construct(receiver, libraries);
        },
        allocateRawFrameScratch(receiver, bytes, flags) {
          if (receiver !== memory || node.field7b30 !== memory || bytes !== 954 || flags !== 0) {
            fail("published raw memory host and 954-byte scratch allocation");
          }
          return rawMemory.allocate(receiver, bytes, flags);
        },
        lockRawFrameScratch(receiver, first, second) {
          if (receiver !== memory || first !== 0 || second !== 1) fail("the raw memory host lock identity");
          memory.lockedScratch = rawMemory.lock(receiver, first, second);
          return memory.lockedScratch;
        },
      });
      const result = allocation.setup(node);
      cacheOwners.set(node, { table: node.field10cc, slots: [...node.field10cc], pointers, memory, memoryDestruction, handle });
      cacheEverAllocated = true;
      return result;
    },
    destroyFrameCache(node) {
      if (destroyedCaches.has(node)) return;
      const owner = cacheOwners.get(node);
      if (!owner) fail("an allocated frame-cache receiver");
      if (node.field10cc !== owner.table || node.field10cc.length !== 4 ||
          owner.slots.some((frame, index) => node.field10cc[index] !== frame)) {
        fail("the owned four-slot frame-cache table");
      }
      for (const [index, frame] of owner.slots.entries()) {
        if (frame.fieldf4 !== owner.pointers[index]) fail("the cache frame retained token");
        validateRetainedOwner(frame.fieldf4, frame);
        if (!geometry.has(frame.field544) || geometryOwners.get(frame.field544) !== frame) {
          fail("the owned cache frame Cartesian allocation");
        }
      }
      const memory = owner.memory;
      if (node.field7b30 !== memory || node.field7b34 !== memory.scratch ||
          !rawMemories.includes(memory) || memory.field18 !== owner.handle ||
          !scratchHandles.has(owner.handle) || memory.field4 !== memory.scratch ||
          memory.lockedScratch !== memory.scratch || memory.fieldc !== 1 ||
          memory.field1c !== null) fail("the owned locked scratch memory");
      teardownStarted = true;
      frameDestruction.destroyCacheFrames(node);
      // XBallz's disjoint scratch tail [453c85,453cb8), excluding source ownership.
      owner.memoryDestruction.unlock(node.field7b30);
      owner.memoryDestruction.deleteMemory(node.field7b30, 1);
      node.field7b30 = null;
      node.field7b34 = null;
      cacheOwners.delete(node);
      destroyedCaches.add(node);
    },
    initializeFrame(frame, count) {
      if (frame.field544 != null) fail("an unallocated Cartesian frame");
      frame.field544 = null; frame.field548 = 0; frame.field54c = 0;
      buffers.resize(frame, count);
    },
    prepareFrame(frame, count, baseCount) {
      buffers.clearRadii(frame, count);
      buffers.resize(frame, Math.max(baseCount, frame.field548));
    },
    snapshot() {
      const ownership = {};
      for (const [name, value] of resources) {
        const visited = new Set();
        let current = value.head.field4;
        while (current !== value.head) {
          if (!current || visited.has(current) || current.field4?.field8 !== current ||
              current.field8?.field4 !== current || current.fieldc !== value) fail("consistent resource reference rings");
          visited.add(current); current = current.field4;
        }
        ownership[name] = { references: visited.size };
      }
      return {
        retained: Object.fromEntries([...lists].map(([token, list]) => [token, {
          size: list.field4, capacity: list.field8,
          records: list.field0 === null ? [] : list.field0.slice(0, list.field4).map(record => nameOf(record.fieldc)),
          resource: nameOf(list.fieldc.fieldc),
        }])),
        resources: ownership,
        allocations: { liveVectors: vectors.size, liveGeometry: geometry.size, freedVectors, freedGeometry },
        events: [...events],
        ...(teardownStarted ? { teardown: {
          liveRetainedObjects: retainedOwners.size, liveFrames: constructedFrames.size + cacheFrames.length,
          liveMemory: rawMemories.length, liveScratch: scratchHandles.size, liveHandles: scratchHandles.size,
          freedRetainedObjects, freedFrames, freedMemories, freedScratch,
        } } : {}),
        ...(constructedFrames.size ? { constructedFrames: [...constructedFrames].map(([pointer, frame]) => ({
          pointer, count: frame.field548, capacity: frame.field54c,
          radiusTail: frame.field144[frame.field548], padding: Array.from(frame.bytes.slice(12, 16)),
        })) } : {}),
        ...(cacheEverAllocated ? { nativeFrameCache: {
          storage: "bounded-host",
          allocations: {
            frameCount: cacheFrames.length, frameBytes: cacheFrames.length * 0x550,
            retainedCount: cacheRetainedCount, retainedBytes: cacheRetainedCount * 28,
            memoryCount: rawMemories.length, memoryBytes: rawMemories.length * 0x20,
            scratchCount: rawMemories.filter(memory => memory.scratch !== null).length,
            scratchBytes: rawMemories.reduce((sum, memory) => sum + (memory.scratch?.bytes.length ?? 0), 0),
          },
          frames: cacheFrames.map(({ pointer, frame }) => ({
            pointer, count: frame.field548, capacity: frame.field54c,
            geometryBytes: frame.field544?.bytes.length ?? 0,
            geometryAllZero: frame.field544?.bytes.every(byte => byte === 0) ?? false,
            radiusFirst: frame.field144[0], radiusLast: frame.field144[511],
            bounds: Array.from(frame.bounds), padding: Array.from(frame.bytes.slice(12, 16)),
          })),
          memory: rawMemories.map(memory => ({
            field0: memory.field0, field8: memory.field8, fieldc: memory.fieldc,
            field10: memory.field10, field14: memory.field14, field1c: memory.field1c,
            hasHandle: memory.field18 != null,
            allocationFlags: memory.field18?.flags,
            handleBytes: memory.field18?.bytes?.length ?? 0,
            handleMatchesScratch: memory.field18?.scratch === memory.scratch,
            lockedPointerMatchesScratch: memory.field4 === memory.scratch,
          })),
          scratch: rawMemories.filter(memory => memory.scratch !== null).map(({ scratch, lockedScratch }) => ({
            byteLength: scratch.bytes.length, ballCount: scratch.points.length,
            hostLocked: lockedScratch === scratch,
            prefix: Array.from(scratch.bytes.slice(0, 16)),
            prefixFields: Object.fromEntries(["field0", "field2", "field4", "field6", "field8", "fielda", "fieldc"]
              .map(field => [field, scratch[field]])),
            sizeChangeCount: scratch.sizeChangeCount,
            sizeChangeCapacity: scratch.sizeChanges.length,
            nonzeroBytes: scratch.bytes.reduce((sum, byte) => sum + (byte !== 0 ? 1 : 0), 0),
          })),
        } } : {}),
      };
    },
  };
}
