// XBallz::InvalidateCache, original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone: [4545b0,4545d7), 39 bytes including RET,
// SHA256 e851971d5d5f71dbf9f963eb4b175865de6eb8779089514cf2e8411f9f828b75.
// Pins: 4545b0=81c1cc100000; 4545b6=ba04000000; 4545bb=8b01;
// 4545bd=83c104; 4545c0=83c010; 4545c3=4a;
// 4545c4=c7802001000000000000; 4545ce=c700ffffffff;
// 4545d4=75e5; 4545d6=c3.
//
// Verified inline callers, not direct calls to the exported entry:
// ReloadLinezFile [4544b0,454569):
// 33a4ec3f4ec78b687051ae324cc82292ca72b3840bf991a3b57607eb136f76f6.
// Its clear loop [454523,454549):
// fb0b8583a508fe58ecf4b0a1e51341d068173d744fd2283e77dff0a7e14006a6.
// It follows FirstTimeBallMods, InitAddedBallz and LoadTextures(false).
// ClothesAddBallzChanged [454570,4545a7):
// 827494def489be6373ae50483d841b258d7e6ec8da08b3811d9410ef0e2e1c95.
// Calls InitAddedBallz at 454573, LoadTextures(true) at 45457c, then
// clears at 454597=89b020010000 and 45459d=c700ffffffff.
// SetFatness [456f30,456fef) does NOT clear this cache. No speculative
// geometry-change detection or automatic invalidation is installed here.
//
// getRawFrameNode(actor,key) returns the live receiver, synchronously.
// field10cc represents its embedded four-pointer table: capture the table,
// then read each slot only when reached. Each captured frame receives
// field130=0 BEFORE field10=-1 (state.field120 and state.field0 aliases).
// Do not read old values or reset field7b28/current or field7b2c/cursor.
// No geometry, retained objects, other state, allocations or releases change.
// Host exceptions preserve completed stores; no preflight, rollback or cleanup.
export function createNativeCartesianInvalidation(actor, world) {
  const fail = name => { throw new Error(`Native Cartesian invalidation requires ${name}.`); };

  function invalidate(nodeKey) {
    if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
    const node = world.getRawFrameNode(actor, nodeKey);
    if (node && typeof node.then === "function") fail("synchronous getRawFrameNode");
    if (!node || typeof node !== "object") fail("a live receiver");
    const slots = node.field10cc;
    for (let index = 0; index < 4; index++) {
      const frame = slots?.[index];
      if (!frame || typeof frame !== "object") fail(`field10cc[${index}]`);
      frame.field130 = 0;
      frame.field10 = -1;
    }
  }
  return { invalidate };
}
