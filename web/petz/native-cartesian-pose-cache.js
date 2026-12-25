// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// GetCartesianCoordinates 4564b0, read-only PeFile + Capstone verified.
// Entry [4564b0,4565b8): 812de352f6cb3a837dae37726350cdfd8ad1eb648a09332c58ccae65c288d20f.
// Pins: 456519=f3a7 (57 DWORD compare); 45657b=f3a5 (77 DWORD copy);
// 45657d=8990e4000000 (retained pointer restore); 456590=e84b490000;
// 4565a0=e8dbb80200; 4565ae=c7802001000001000000 (valid BEFORE acquisition).
// Warm hit [456733,456778):
// 7f53c0a7cbe0df304dec1ad1fc6661dda5d16a124437d8da3a032553605117c4.
// Release [456e54,456f2e):
// 1375bae8e484c6536d7d97031e25f5918b742f794b8dc4a79fe973e4b39c5c7f.
// Pins: 456742=0fbf11; 456d99=898f14010000; 456dfb=66890f;
// 456e54=8b1b (LIVE frame number); 456eda=e8a1b6ffff;
// 456f12=e8e9b7feff; 456f1d=e8deb7feff; 456f2b=c20400.
//
// State is EXACTLY 77 little-endian DWORDs (0x134 bytes). words/bytes and
// field0..field130 alias; fields are signed i32 except fielde4, a uint32
// retained-object pointer token, resolved by the host (not a JS reference).
// The first 57 words [0,e4) are the cache key, including packed flag bytes.
// Everything [e4,134) is copy-only: pointer, rect/depth, valid and padding.
// Frames require explicit byte backing. state starts at +10; bounds is the
// six signed shorts at +0 (also field0/2/4/6/8/a); fieldf4 aliases state.fielde4, field130 aliases
// state.field120. field144 radii and field544 {points,rotations,trailingBytes}
// are host-owned geometry storage; the cache never allocates their contents.
//
// getRawFrameNode(actor,key) returns the live receiver with four field10cc
// frame objects, field7b28/current, field7b2c/next, field150 and field10c0.
// Required synchronous callbacks, checked ONLY when reached:
// copyCartesianPoseRetainedState(actor,dst,src): native 45aee0, dst receiver.
// getCartesianPoseRetainedState(actor,src): live record whose field18 is read
// AFTER copy; linkCartesianPoseRetainedState(actor,dst,field18): native481e80
// on dst+0xc, not on dst. These callbacks own retained-object contents/links.
// computeCartesianPoseGeometry(actor,key,state,frame,capturedCount): entire
// inner acquisition/composition/species/added/head/sizing sequence, in place.
// computeCartesianPoseBounds(same args): native accumulation AND publication
// of frame prefix/copied state and input rect/depth. Return value is ignored.
// It owns exclusion/activity tests, empty-set seeds, padding and every store.
// No geometry/bounds defaults or substitute publication are invented here.
// releaseCartesianPoseRawFrame(actor,key,frameNumber): native outer release
// ring selection, root lock/group-unlock/header-unlock or remote release.
// It can adapt createNativeRawFrameRelease(...).release(key,frameNumber).
// Release is AFTER all rect/depth/prefix writes, BEFORE returning the frame.
// Errors preserve the completed prefix, including valid=1 on geometry
// failure: no rollback, finally-release, late publication or warm refresh.
const fail = name => { throw new Error(`Native Cartesian pose cache requires ${name}.`); };
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
  return value;
};
const object = (value, name) => {
  if (!value || typeof value !== "object") fail(name);
  return value;
};
const pointer = value => {
  if (!Number.isInteger(value) || value <= 0 || value > 0xffffffff) fail("a nonzero uint32 retained pointer");
  return value;
};
const executionStates = new WeakSet();
const heapFrames = new WeakMap();
const typedPrototype = Object.getPrototypeOf(Uint32Array.prototype);
const arrayBufferOf = Object.getOwnPropertyDescriptor(typedPrototype, 'buffer').get;
const arrayLength = Object.getOwnPropertyDescriptor(typedPrototype, 'length').get;
const lookupGetter = typeof Object.prototype.__lookupGetter__ === 'function'
  ? Object.prototype.__lookupGetter__
  : function (name) { return Object.getOwnPropertyDescriptor(this, name)?.get; };

// nativeBallzFrameStorage installs a lifetime-checked getter over the private
// frame projection. Its ordinary heap and that exact getter permit a single
// destination lookup during a callback-free MOVSD.
export function registerNativeCartesianFrameStorage(frame, span) {
  if (span?.bytes === frame) {
    const getter = Object.getOwnPropertyDescriptor(frame, 'state')?.get;
    const initialState = getter ? frame.state : null;
    const initialWords = initialState && plainStates.has(initialState) ? initialState[WORDS] : null;
    const dstBuffer = initialWords && ArrayBuffer.isView(initialWords) &&
      Object.getPrototypeOf(initialWords) === Uint32Array.prototype ? arrayBufferOf.call(initialWords) : null;
    heapFrames.set(frame, {
      getter, memory: span.memory, bytes: span.memory.bytes, life: span.life,
      state: initialState, words: initialWords, dst: dstBuffer instanceof ArrayBuffer ? dstBuffer : null,
    });
  }
}

// Every state and frame field is an own enumerable accessor over the DWORDs
// the object was made with (kept under WORDS). The accessor pairs are shared
// (one set for states, one for frames), so each object is defined in one step
// along one map transition chain; a fresh closure pair per field made every
// object a dictionary after the first.
// Only DWORD 57 (state e4, frame f4) is the unsigned retained pointer word.
const WORDS = Symbol("Cartesian pose DWORDs");
function wordFields(first) {
  const descriptors = {};
  for (let index = 0; index < 77; index++) {
    descriptors[`field${(first + index * 4).toString(16)}`] = { enumerable: true,
      get: index === 57 ? function () { return this[WORDS][index]; } : function () { return this[WORDS][index] | 0; },
      set(value) { this[WORDS][index] = value; } };
  }
  return descriptors;
}
const STATE_FIELDS = wordFields(0), FRAME_FIELDS = wordFields(0x10), BOUNDS_FIELDS = {};
for (let index = 0; index < 6; index++) {
  BOUNDS_FIELDS[`field${(index * 2).toString(16)}`] = { enumerable: true,
    get() { return this.bounds[index]; }, set(value) { this.bounds[index] = value; } };
}
function fields(target, words, descriptors) {
  Object.defineProperty(target, WORDS, { value: words });
  Object.defineProperties(target, descriptors);
}

const plainStates = new WeakSet();
function poseStorage(words) {
  if (!(words instanceof Uint32Array) || words.length !== 77) fail("77 explicit state DWORDs");
  return { words, bytes: new Uint8Array(words.buffer, words.byteOffset, words.byteLength) };
}
function exposePoseFields(state) {
  fields(state, state.words, STATE_FIELDS);
  plainStates.add(state);
  return state;
}
export function createNativeCartesianPoseState(words) {
  return exposePoseFields(poseStorage(words));
}
// The DWORDs behind a state made by createNativeCartesianPoseState. Its field
// accessors are own and non-configurable, so reading a field from it, or from
// an object that inherits it without shadowing that field, is a pure load of
// words[index] | 0 (>>> 0 for fielde4). Anything else (execution states,
// frames, proxies, other objects) gives null.
export function nativeCartesianPoseStateWords(state) {
  return plainStates.has(state) ? state[WORDS] : null;
}

// A real live indexed Array, not a TypedArray proxy or a copied byte buffer.
// Only the retained word crosses the host's registered object/token boundary.
// Missing raw words fail when read, preserving native partial-store ordering.
export function createNativeExecutionCartesianPoseState(execution, base, lifecycle) {
  object(execution, "execution memory");
  if (base !== 0x3084 && base !== 0x31b8) fail("current 3084 or next 31b8 state base");
  if (typeof lifecycle?.getExecutionRetainedToken !== "function" ||
      typeof lifecycle?.getExecutionRetainedState !== "function") fail("a registered execution retained mapping");
  const words = Array(77), bytes = Array(0x134);
  for (let index = 0; index < words.length; index++) {
    const key = `field${(base + index * 4).toString(16)}`;
    Object.defineProperty(words, index, {
      enumerable: true,
      get: () => index === 57
        ? lifecycle.getExecutionRetainedToken(execution, base, execution[key])
        : signed(execution[key], key) >>> 0,
      set: value => {
        if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail(`${key} numeric DWORD`);
        execution[key] = index === 57
          ? lifecycle.getExecutionRetainedState(execution, base, value >>> 0) : value | 0;
      },
    });
  }
  for (let index = 0; index < bytes.length; index++) {
    const word = index >>> 2, shift = (index & 3) * 8;
    Object.defineProperty(bytes, index, {
      enumerable: true,
      get: () => (words[word] >>> shift) & 255,
      set: value => {
        if (!Number.isInteger(value) || value < 0 || value > 255) fail("a packed byte");
        words[word] = ((words[word] & ~(255 << shift)) | (value << shift)) >>> 0;
      },
    });
  }
  Object.defineProperty(words, "length", { writable: false });
  Object.defineProperty(bytes, "length", { writable: false });
  Object.seal(words); Object.seal(bytes);
  const state = {};
  Object.defineProperties(state, { words: { value: words, enumerable: true }, bytes: { value: bytes, enumerable: true } });
  fields(state, words, STATE_FIELDS);
  executionStates.add(state);
  return state;
}

export function createNativeCartesianPoseFrame(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 0x144 || bytes.byteOffset % 4) {
    fail("aligned explicit frame bytes covering [0,144)");
  }
  const words = new Uint32Array(bytes.buffer, bytes.byteOffset + 0x10, 77);
  const frame = {
    bytes,
    bounds: new Int16Array(bytes.buffer, bytes.byteOffset, 6),
    state: createNativeCartesianPoseState(words),
  };
  Object.defineProperties(frame, BOUNDS_FIELDS);
  fields(frame, words, FRAME_FIELDS);
  return frame;
}

// The callback is looked up once per call; the helpers below are shared.
function call(actor, world, name, ...args) {
  const callback = world?.[name];
  if (typeof callback !== "function") fail(name);
  const result = callback.call(world, actor, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  return result;
}
function stateWords(state) {
  const words = state?.words;
  if (!(words instanceof Uint32Array && words.length === 77) && !executionStates.has(state)) {
    fail("77 aliased state DWORDs");
  }
  return state.words;
}
function slot(node, index) {
  if (!Number.isInteger(index) || index < 0 || index >= 4) fail("a slot index in 0..3");
  const frame = object(node.field10cc?.[index], `field10cc[${index}]`);
  stateWords(frame.state);
  return frame;
}

export function createNativeCartesianPoseCache(actor, world) {
  return { get: (nodeKey, state) => getCartesianPose(actor, world, nodeKey, state) };
}

function copyPrivatePose(frame, input) {
  const owner = heapFrames.get(frame);
  if (!owner || owner.life.freed ||
      lookupGetter.call(owner.memory, 'bytes') !== undefined || owner.memory.bytes !== owner.bytes ||
      lookupGetter.call(frame, 'state') !== owner.getter ||
      !ArrayBuffer.isView(input) || Object.getPrototypeOf(input) !== Uint32Array.prototype ||
      arrayLength.call(input) !== 77) return false;
  const src = arrayBufferOf.call(input);
  if (!(src instanceof ArrayBuffer)) return false;
  const state = frame.state;
  let destination, dst;
  if (state === owner.state && owner.dst !== null) {
    if (lookupGetter.call(state, 'words') !== undefined || state.words !== owner.words) return false;
    destination = owner.words;
    if (arrayLength.call(destination) !== 77) return false;
    dst = owner.dst;
  } else {
    if (!plainStates.has(state) || lookupGetter.call(state, 'words') !== undefined) return false;
    destination = state.words;
    if (destination !== state[WORDS] || !ArrayBuffer.isView(destination) ||
        Object.getPrototypeOf(destination) !== Uint32Array.prototype ||
        arrayLength.call(destination) !== 77) return false;
    dst = arrayBufferOf.call(destination);
    if (!(dst instanceof ArrayBuffer)) return false;
  }
  if (src === dst) return false;
  Uint32Array.prototype.set.call(destination, input);
  return true;
}

// 459140 supplies a new adapter over its live BallState. Validate the input
// words before looking up the renderer hook. Only the hook or a cache miss
// builds the adapter, while a hit writes four DWORDs directly into storage.
export function getNativeCartesianDrawingFrame(actor, world, nodeKey, words, callDrawing) {
  if (!(words instanceof Uint32Array) || words.length !== 77) fail("77 explicit state DWORDs");
  if (world.getNativeBallzDrawingCartesian !== undefined)
    return callDrawing('getNativeBallzDrawingCartesian', actor, nodeKey, exposePoseFields(poseStorage(words)));
  return getCartesianPose(actor, world, nodeKey, null, words);
}

function getCartesianPose(actor, world, nodeKey, state, drawingWords = null) {
  const node = object(call(actor, world, "getRawFrameNode", nodeKey), "a live receiver");
  const count = (signed(node.field150, "field150") + signed(node.field10c0, "field10c0")) | 0;
  const input = drawingWords !== null ? drawingWords : stateWords(state);
  for (let index = 0; index < 4; index++) {
    const candidate = slot(node, index);
    if (candidate.field130 === 0) continue;
    const saved = candidate.state.words;
    let word = 0;
    while (word < 57 && saved[word] === input[word]) word++;
    if (word !== 57) continue;
    node.field7b28 = index;
    const hit = slot(node, index);
    if (drawingWords !== null) {
      input[0x104 / 4] = hit.bounds[0];
      input[0x108 / 4] = hit.bounds[1];
      input[0x10c / 4] = hit.bounds[3];
      input[0x110 / 4] = hit.bounds[4];
    } else {
      state.field104 = hit.bounds[0];
      state.field108 = hit.bounds[1];
      state.field10c = hit.bounds[3];
      state.field110 = hit.bounds[4];
    }
    return slot(node, index);
  }

  if (drawingWords !== null) state = exposePoseFields(poseStorage(drawingWords));
  node.field7b2c = (signed(node.field7b2c, "field7b2c") + 1) | 0;
  if (node.field7b2c >= 4) node.field7b2c = 0;
  node.field7b28 = node.field7b2c;
  const frame = slot(node, node.field7b2c);
  const retained = frame.fieldf4;
  // Forward MOVSD for overlapping storage, shared memory and observable
  // projections. A private disjoint pair has the same 308 result bytes.
  if (!copyPrivatePose(frame, input)) {
    for (let word = 0; word < 77; word++) frame.state.words[word] = input[word];
  }
  frame.fieldf4 = retained;
  const source = pointer(state.fielde4);
  call(actor, world, "copyCartesianPoseRetainedState", pointer(retained), source);
  const retainedSource = object(call(actor, world, "getCartesianPoseRetainedState", source), "a live retained state");
  call(actor, world, "linkCartesianPoseRetainedState", retained, retainedSource.field18);
  frame.field130 = 1;
  call(actor, world, "computeCartesianPoseGeometry", nodeKey, state, frame, count);
  call(actor, world, "computeCartesianPoseBounds", nodeKey, state, frame, count);
  call(actor, world, "releaseCartesianPoseRawFrame", nodeKey, state.field0);
  return frame;
}
