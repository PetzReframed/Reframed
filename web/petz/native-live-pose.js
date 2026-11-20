import { createNativeRawEarsFeet } from "./native-raw-ears-feet.js";
import { createNativeLiveFrameHost } from "./native-live-frame-host.js";

// Live geometry bridge, not a reconstructed actor or native resource cache.
// The prepared frame array is one local group: fieldae is its cumulative end,
// fieldc66 contains array indices (opaque host offsets), and field496/field164
// are private identity handles. Only XYZ is required by extendEars; no absent
// rotation/tail bytes, BallState fields or anatomy tables are synthesized.
// Input is post-body/head, pre-feet/Move/projection/attachment/scale geometry.
// Own the mutable copies here; never mutate decoded assets or compound on draw.
export function prepareNativeLiveEarFrames(species, source, percent) {
  if (!Number.isInteger(percent) || percent < -0x80000000 || percent > 0x7fffffff) {
    throw new Error("Live native ears require cat/dog, signed percentage and complete 67-ball short-coordinate frames.");
  }
  const host = createNativeLiveFrameHost(species, source, null, "ears");
  // Native raw-modification callers, rather than the direct kernel, own this guard.
  if (percent !== 100) {
    createNativeRawEarsFeet(host.actor, host.world).extendEars(host.key, 0, species, percent);
  }
  return host.result();
}
