// Original Petz 5.exe, read-only PE export + Capstone verification.
export const NATIVE_BALL_FRAME_DESTRUCTION_EVIDENCE = Object.freeze({
  executableSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
  ranges: [
    [0x453bd0, 0x453de3, "a14d253661df7f2b2fb9abd0add36b8d768914a60c1f9ff9ded550d1f24755f6"],
    [0x453c0b, 0x453c85, "4fc81230921a1872bbd964cc5a64ca8deffba5846edd0dbc17049122f7d962a1"],
    [0x453c23, 0x453c68, "69786cfdccdd4d5b4c83a45ae600f38a69c93d47d07b3c553193aa12b7964b3c"],
    [0x406510, 0x40652c, "4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569"],
    [0x45b430, 0x45b44e, "f231b4344b8f75f7ac16c27167afbde8debb79b3754b682c84313d052d2fa453"],
    [0x519180, 0x519183, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a"],
    [0x4545b0, 0x4545d7, "e851971d5d5f71dbf9f963eb4b175865de6eb8779089514cf2e8411f9f828b75"],
  ],
  pins: [
    [0x453c0b, "8d9dcc100000"], [0x453c19, "8b3b"],
    [0x453c23, "8b8748050000"], [0x453c32, "8b06"],
    [0x453c3a, "e841550c00"], [0x453c40, "e8cb28fbff"],
    [0x453c45, "8b8ff4000000"], [0x453c57, "6a01"],
    [0x453c59, "e8d2770000"], [0x453c5e, "c787f400000000000000"],
    [0x453c69, "e872030100"], [0x453c71, "c70300000000"],
    [0x406515, "8b06"], [0x40651c, "e8bfda0500"],
    [0x406524, "c70600000000"], [0x45b433, "e818000000"],
    [0x45b438, "f644240801"], [0x45b440, "e89b8b0000"],
    [0x519180, "c20800"],
  ],
});

// BallFrameEx has NO exported destructor. destroy(frame) projects only the
// inline lifetime body [453c23,453c68) in exported XBallz::~XBallz (453bd0):
// geometry first, retained owner second. 519180 is RET 8, not a destructor
// dispatch. Its count/pointer argument reads occur, but call no host hook.
// 406510 frees a nonnull geometry allocation and THEN nulls field544.
// 45b430(1) runs retained 45b450 then frees that retained owner via 463fe0;
// only after both succeed is frame.fieldf4 zeroed. Count/capacity, state,
// radii, and bounds otherwise remain unchanged. Frame storage is NOT freed.
//
// destroyCacheFrames(node) additionally projects the four-slot cache loop
// [453c0b,453c85): capture field10cc once, read its entries live in ascending
// order, skip null, destroy frame, free its wrapper, then null that slot.
// This is NOT the entire XBallz destructor: vtable changes, scratch XMemory,
// subsequent vectors, base classes and source raw-resource ownership are OUT
// OF SCOPE. InvalidateCache (4545b0) only writes frame130=0/frame10=-1 and
// does not destroy anything. No standalone frame destructor is invented.
//
// Explicit synchronous host services, checked only when reached:
// freeCartesianRecords(allocation, frame) [463fe0 through 406510].
// destroyBallStateRetained(token) [45b450]: resolve the uint32 token and call
//   createNativeRetainedDestruction(world).destroy(retainedObject).
// freeBallStateRetained(token) [463fe0]: separately release retained owner.
// freeBallFrame(frame, node) [463fe0]: separately release 0x550 wrapper.
// These use construction's EXACT allocation identities and live byte aliases;
// no allocations, generated tokens, implicit cleanup, SEH rollback or finally.
const fail = name => { throw new Error(`Native BallFrame destruction requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const call = (world, name, ...args) => {
  if (typeof world?.[name] !== "function") fail(name);
  const result = world[name].call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
};
const nonnull = value => value !== null && value !== 0;

export function createNativeBallFrameDestruction(world) {
  function destroy(frame) {
    object(frame, "a nonnull frame receiver");
    void frame.field548;
    void frame.field544;
    const storage = frame.field544;
    if (nonnull(storage)) {
      call(world, "freeCartesianRecords", object(storage, "Cartesian allocation"), frame);
      frame.field544 = null;
    }
    const token = frame.fieldf4;
    if (!Number.isInteger(token) || token < 0 || token > 0xffffffff) fail("uint32 retained token");
    if (token !== 0) {
      call(world, "destroyBallStateRetained", token);
      call(world, "freeBallStateRetained", token);
      frame.fieldf4 = 0;
    }
  }

  function destroyCacheFrames(node) {
    const slots = object(node, "XBallz receiver").field10cc;
    for (let index = 0; index < 4; index++) {
      if (!Array.isArray(slots) || index >= slots.length) fail(`existing frame slot ${index}`);
      const frame = slots[index];
      if (nonnull(frame)) {
        destroy(frame);
        call(world, "freeBallFrame", frame, node);
        slots[index] = null;
      }
    }
  }

  return { destroy, destroyCacheFrames };
}
