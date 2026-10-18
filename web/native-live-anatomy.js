import { createNativeLiveFrameHost } from "./native-live-frame-host.js";
import { createNativeRawBodyLegs } from "./native-raw-body-legs.js";
import { createNativeRawFaceHead } from "./native-raw-face-head.js";

// Null disables an amount. A disabled leg contributes zero if the other is enabled.
// The local host owns one cloned group shared by all three ordered native stages.
export function prepareNativeLiveAnatomyFrames(species, source, {
  body = null, face = null, front = null, hind = null,
} = {}) {
  for (const amount of [body, face, front, hind]) {
    if (amount !== null && (!Number.isInteger(amount) || amount < -2147483648 || amount > 2147483647)) {
      throw new Error("Live native anatomy requires nullable signed 32-bit integer amounts.");
    }
  }
  const host = createNativeLiveFrameHost(species, source);
  const bodyLegs = createNativeRawBodyLegs(host.actor, host.world);
  if (body !== null && body !== 0) bodyLegs.extendBody(host.key, 0, species, body);
  if ((front ?? 0) !== 0 || (hind ?? 0) !== 0) {
    bodyLegs.extendLegs(host.key, 0, species, front ?? 0, hind ?? 0);
  }
  if (face !== null && face !== 0) {
    createNativeRawFaceHead(host.actor, host.world).extendFace(host.key, 0, species, face);
  }
  return host.result();
}
