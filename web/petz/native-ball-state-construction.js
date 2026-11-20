import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";
import { createNativeRetainedVector } from "./native-retained-vector.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Export table + read-only PE/Capstone verified [entry,exclusive end):
// 451110..451188 ?Clear@BallState@@QAEAAV1@XZ:
// 885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6
// 451190..451277 ??0BallState@@QAE@XZ (NOT BallFrameEx):
// 352e391c6d30a0475de5a9e4011f891250fb57bc250de63029063accf1fbd5b2
// 451280..4512ab ??1BallState@@QAE@XZ:
// 23eb1fb6aed2ef586d354e9cea3a356833f0fc224254f0653daa253feb47115a
// 4513b0..45150a ??0BallState@@QAE@ABV0@@Z (copy constructor):
// 73da1c254fb299c46cae8b7ab2c961a11aa1c4042a230877dca583c397497a87
// 45b0e0..45b1ea reserve (same grow/resize order as retained-vector.copy):
// fed767c05ba06a708738ac7e63ca710610fefd0f4e2c1e4344125e276eed0d0e
// Pins: 451125=f3ab; 451127=899de4000000; 451142=ff5208;
// 451178=c785a0000000feffffff; 4511af=899de4000000;
// 4511b5=e8362e0100; 4511d4=e8172e0100; 4511e1=894008;
// 4511fe=f3ab; 451200=89b5e4000000; 45125d=c785a0000000feffffff;
// 451290=e8bba10000; 451296=e8452d0100; 45129e=c787e400000000000000.
//
// All methods take the LIVE createNativeCartesianPoseState(Uint32Array(77))
// view, not a snapshot. construct/Clear zero ALL 77 DWORDs, preserve the newly
// allocated/existing uint32 retained token at e4, destroy retained elements,
// detach its embedded link, then set a0=-2. They return the same state.
// In particular frame0=0, point scale14=0, radius scale3c=0 and all rotations,
// packed flags, rectangles/depth, valid120 and padding are zero. There is no
// default identity pose, no frame=-1 store and no 256 scale initialization.
// Native GetCartesianCoordinates reads state+0 at 4565b8 (8b13), passes it
// to GetRawFramePtr at 4565bb (e8c0b9ffff), and rereads it for release at 456e54.
// Live callers must supply the actual frame, scale/size/rotation/blend/flag
// inputs and matching live model state before invoking full geometry.
// An immutable PRECOMPUTED model may keep all other constructor key words
// unchanged and vary only frame0 in its own isolated cache. This is a bounded
// memoization adapter, not proof that native live poses have a frame-only key.
//
// Required synchronous world hooks, checked only when reached (this=world):
// allocateBallStateRetained(0x1c, state) -> null or retained object with a
//   stable nonzero uint32 pointerToken, fieldc embedded link object; host owns
//   registration. field0/4/8 are allocation/count/capacity, NOT link fields.
// allocateRetainedReferences(0) -> Array|null [463ff0, even for zero bytes].
// getBallStateRetained(token) -> retained object [Clear's token dereference].
// destroyRetainedReference(record, 0) -> ignored [virtual +8 per live element].
// destroyBallStateRetained(token) -> ignored [45b450, ENTIRE retained dtor].
// freeBallStateRetained(token) -> ignored [463fe0, release host registration].
// clear never frees list capacity/allocation or its owner. destroy captures
// the token once, calls BOTH lifetime hooks, then zeroes e4; all other words
// remain unchanged. No implicit finalizer or repeat-construction cleanup.
// Null allocation clears the whole state before failing at the retained read.
// Errors preserve completed writes; no SEH unwinding, rollback or finally-free.
//
// copyConstruct(destination, source) allocates a NEW retained owner, publishes
// its token, copies 77 DWORDs forward (including padding), then restores that
// token. It neither clears nor destroys an old destination. It copies retained
// records via the shared vector and assigns the embedded source resource LAST.
// Uses getBallStateRetained, allocateRetainedReferences, freeRetainedReferences,
// assignBallStateReference and destroyRetainedReference from the same world.
// Hosts must provide real allocation/record identities and reference callbacks;
// no generated tokens, deep-cloned resources, implicit cleanup or pose defaults.
const fail = name => { throw new Error(`Native BallState construction requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const stateWords = state => {
  if (!(state?.words instanceof Uint32Array) || state.words.length !== 77) {
    fail("a live 77 DWORD Cartesian pose state");
  }
  return state.words;
};
const call = (world, name, ...args) => {
  if (typeof world?.[name] !== "function") fail(name);
  const result = world[name].call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  return result;
};

export function createNativeBallStateConstruction(world) {
  const links = createNativeReferenceLink(world);
  const vectors = createNativeRetainedVector(world);

  function reset(state, token, resolve) {
    const words = stateWords(state);
    for (let index = 0; index < 77; index++) words[index] = 0;
    state.fielde4 = token;
    const retained = object(resolve(), "a nonnull retained receiver");
    const count = retained.field4;
    const storage = retained.field0;
    if (!Number.isInteger(count) || count < -0x80000000 || count > 0x7fffffff) {
      fail("signed retained count");
    }
    for (let index = 0; index < (count >>> 0); index++) {
      call(world, "destroyRetainedReference", object(storage?.[index], `retained record ${index}`), 0);
    }
    retained.field4 = 0;
    links.assign(object(retained.fieldc, "embedded retained+c link"), null);
    state.fielda0 = -2;
    return state;
  }

  function allocate(state) {
    stateWords(state);
    state.fielde4 = 0;
    const retained = call(world, "allocateBallStateRetained", 0x1c, state);
    let token = 0;
    if (retained !== null) {
      object(retained, "retained allocation or null");
      token = retained.pointerToken;
      if (!Number.isInteger(token) || token <= 0 || token > 0xffffffff) {
        fail("a nonzero uint32 retained pointerToken");
      }
      retained.field0 = null;
      retained.field4 = 0;
      retained.field8 = 0;
      retained.field0 = call(world, "allocateRetainedReferences", 0);
      const link = object(retained.fieldc, "embedded retained+c link");
      link.field8 = link;
      link.field4 = link;
      link.fieldc = null;
      link.field0 = NATIVE_REFERENCE_LINK_VTABLE;
    }
    return { retained, token };
  }

  function construct(state) {
    const { retained, token } = allocate(state);
    return reset(state, token, () => retained);
  }

  function copyConstruct(destination, source) {
    const { retained, token } = allocate(destination);
    destination.fielde4 = token;
    const from = stateWords(source), to = stateWords(destination);
    for (let index = 0; index < 77; index++) to[index] = from[index];
    destination.fielde4 = token;
    const sourceToken = source.fielde4;
    if (sourceToken === 0) fail("a nonnull source retained receiver");
    const sourceRetained = object(call(world, "getBallStateRetained", sourceToken),
      "a nonnull source retained receiver");
    vectors.copy(object(retained, "a nonnull retained receiver"), sourceRetained);
    const resource = object(sourceRetained.fieldc, "embedded source retained+c link").fieldc;
    links.assign(object(retained.fieldc, "embedded retained+c link"), resource);
    return destination;
  }

  function clear(state) {
    stateWords(state);
    const token = state.fielde4;
    return reset(state, token, () => {
      if (token === 0) fail("a nonnull retained receiver");
      return call(world, "getBallStateRetained", token);
    });
  }

  function destroy(state) {
    stateWords(state);
    const token = state.fielde4;
    if (token !== 0) {
      call(world, "destroyBallStateRetained", token);
      call(world, "freeBallStateRetained", token);
      state.fielde4 = 0;
    }
  }

  return { construct, copyConstruct, clear, destroy };
}
