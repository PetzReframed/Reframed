import { createNativeRawEarsFeet } from "./native-raw-ears-feet.js";
import { createNativeLiveFrameHost } from "./native-live-frame-host.js";

// Point-only owned frame group; size memberships and attachment radii belong to the caller.
export function prepareNativeLiveFeetFrames(species, source, percent, balance) {
  const int32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  if (!int32(percent) || !int32(balance)) {
    throw new Error("Live native feet require signed 32-bit percentage and balance.");
  }
  const host = createNativeLiveFrameHost(species, source, { field118f8: balance }, "feet");
  // The native caller guards the original percentage, not percentage minus balance.
  if (percent !== 100) {
    createNativeRawEarsFeet(host.actor, host.world).enlargeFeet(host.key, 0, species, percent);
  }
  return host.result();
}
