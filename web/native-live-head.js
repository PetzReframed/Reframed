import { createNativeRawFaceHead } from "./native-raw-face-head.js";
import { createNativeLiveFrameHost } from "./native-live-frame-host.js";

const HEAD_AREAS = new Set([8, 11, 12, 14, 15, 16, 17, 18, 20]);

// Point-only bridge: BHD sizes, radii, rotations and added-ball sizing stay with
// the caller. bodyAreas are original parser IDs, never reconstructed from balls.
export function prepareNativeLiveHeadFrames(species, source, headSpec) {
  const fail = () => { throw new Error("Live native head requires valid bodyAreas, head membership, signed percent/balance and the fixed cat/dog pivot."); };
  const signed = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  if ((species !== "cat" && species !== "dog") || !headSpec ||
      typeof headSpec !== "object" || Array.isArray(headSpec) ||
      !signed(headSpec.percent) || !signed(headSpec.balance) ||
      headSpec.pivot !== (species === "cat" ? 24 : 52) ||
      !Array.isArray(headSpec.bodyAreas) || headSpec.bodyAreas.length !== 67 ||
      !Array.from(headSpec.bodyAreas).every(area => Number.isInteger(area) && area >= 0 && area <= 20) ||
      !Array.isArray(headSpec.balls)) fail();
  const members = new Set(headSpec.balls);
  if (members.size !== headSpec.balls.length ||
      !Array.from(headSpec.balls).every(ball => Number.isInteger(ball) && ball >= 0 && ball < 67) ||
      headSpec.bodyAreas.some((area, ball) => HEAD_AREAS.has(area) !== members.has(ball))) fail();
  const host = createNativeLiveFrameHost(species, source, {
    field74: [...headSpec.bodyAreas], field118f0: headSpec.balance,
  });
  // Native callers skip on the original percentage, not percent minus balance.
  if (headSpec.percent !== 100) {
    createNativeRawFaceHead(host.actor, host.world).enlargeHead(host.key, 0, species, headSpec.percent);
  }
  return host.result();
}
