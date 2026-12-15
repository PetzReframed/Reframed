import { normalizePetzAngle } from "./motion.js";
import { nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { nativeAngleTrig } from "../shared/texture-orientation.js";

// XBallz::GetRawOffset 4552b0..45551e (622 bytes), original Petz 5.exe SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Body SHA256: 73d6766a4c337f658681ca15c8e5f715b1e0bde5988664c73563d868008b3d75.
// Pins: 4552be=e8bdccffff; 4552ce=e8adccffff; 4552d9=e8f2d5ffff;
// 4552df=e87cb40300; 4552f6=8b6c290e; 455316=8b11;
// 455362=c1f808; 455379=0fbfd1; 455381=2bea; 455396=2bc8;
// 45540f=e86cd1ffff; 455448=e8b3d2feff; 4554c0=e8bbd0ffff;
// 4554f9=e802d2feff; 45551b=c21000.
//
// x86, NOT the cached decompiler signature: ECX=resources; entry stack +4 is
// the hidden result pointer, +8=fromFrame, +c=toFrame, +10=ball. Both raw frame
// pointers are captured before CheckAlignment/NormalizeAngle. The SECOND
// 10-byte point at frame+0xe+ball*10 is copied before the first. Its local x/z
// rotate with 256-fixed trig and signed-short stores. Raw points are NOT written.
// The three differences are captured BEFORE release; only result stores follow
// release. The decompiler incorrectly sinks subtraction past the releases.
//
// All callbacks are synchronous, actor-first and called with world as `this`:
// acquireRawOffsetFrame(actor, resources, frame) -> {points:[[signed x,y,z],...]}
//   is the GetRawFramePtr boundary; owns acquisition/ring lookup/cache bookkeeping.
//   Return live pointer identities, not cloned poses. A reused pointer is legal.
// getRawOffsetAlignment(actor, resources, fromFrame, toFrame) -> signed i32
//   binds the existing native CheckAlignment implementation for THIS resource
//   ring (e.g. createNativeFrameGeometry().checkStackPlaybackAlignment).
// getRawOffsetData(actor, resources) -> XBallzData ring head; called once when
//   release is reached. It projects the captured resources receiver, not a fresh
//   actor resource. field4=next, field158=first frame, field154=count (signed i32).
// releaseRawOffsetRootFrame(actor, resources, frame, rawFrame, node) -> void
//   owns the ROOT XMemory lock/indexed frame unlock/root unlock sequence
//   (native +164, +138, locked root+496). `node` is the captured ring head.
// releaseRawOffsetFrame(actor, resources, frame, rawFrame, node) -> void
//   owns ReleaseRawFramePtr on the selected NONROOT node, including its internal
//   resource bookkeeping. `rawFrame` is the original acquisition identity; the
//   live ring's release owner can differ from its owner at acquisition time.
// This module owns BOTH outer release traversals, from before to, restarting
// from the same head but reading live fields after the first release. No
// release callback is optional when its branch is reached, and there is no
// finally cleanup/rollback on a native or unsupported-observation failure.
// Missing frames in the release ring throw nativeCode=0x24. Acquisition and
// alignment adapters retain their own native missing-frame errors. Ball/point
// bounds are observation guards, not invented native XApex errors.
export function createNativeRawFrameOffsets(actor, world) {
  const fail = message => { throw new Error(`Native raw frame offsets ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires signed ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const point = (raw, ball) => {
    const packed = nativeRawFrameStorageData(raw);
    if (packed && ball < packed.ballCount) {
      const offset = 14 + ball * 10;
      return [packed.data.getInt16(offset, true), packed.data.getInt16(offset + 2, true),
        packed.data.getInt16(offset + 4, true)];
    }
    const value = raw.points?.[ball];
    if (!value || value.length < 3) fail(`requires raw ball ${ball}`);
    return [integer(value[0], "raw x", -32768, 32767),
      integer(value[1], "raw y", -32768, 32767),
      integer(value[2], "raw z", -32768, 32767)];
  };
  const short = value => (value << 16) >> 16;
  function owner(head, frame) {
    let node = head;
    const visited = new Set();
    while (true) {
      object(node, "XBallzData node");
      if (visited.has(node)) fail("requires a ring returning to its head");
      visited.add(node);
      const first = integer(node.field158, "field158");
      if (frame >= first && frame < ((first + integer(node.field154, "field154")) | 0)) return node;
      node = node.field4;
      if (node === head) {
        const error = new Error(`Native raw frame offsets missing frame ${frame} (XApex 0x24).`);
        error.nativeCode = 0x24;
        throw error;
      }
    }
  }
  function release(resources, head, frame, raw) {
    const node = owner(head, frame);
    call(node === head ? "releaseRawOffsetRootFrame" : "releaseRawOffsetFrame",
      resources, frame, raw, node);
  }
  function getRawOffset(resources, fromFrame, toFrame, ball) {
    object(resources, "resources");
    integer(fromFrame, "fromFrame");
    integer(toFrame, "toFrame");
    const from = object(call("acquireRawOffsetFrame", resources, fromFrame), "from raw frame");
    const to = object(call("acquireRawOffsetFrame", resources, toFrame), "to raw frame");
    const angle = normalizePetzAngle(call("getRawOffsetAlignment", resources, fromFrame, toFrame));
    integer(ball, "ball", 0);
    let [x, y, z] = point(to, ball);
    const first = point(from, ball);
    if (angle !== 0) {
      const [cos, sin] = nativeAngleTrig(angle);
      [x, z] = [short((Math.imul(cos, x) + Math.imul(sin, z)) >> 8),
        short((Math.imul(cos, z) - Math.imul(sin, x)) >> 8)];
    }
    const dx = first[0] - x, dy = first[1] - y, dz = first[2] - z;
    const head = object(call("getRawOffsetData", resources), "XBallzData head");
    release(resources, head, fromFrame, from);
    release(resources, head, toFrame, to);
    return { x: dx, y: dy, z: dz };
  }
  return { getRawOffset };
}
