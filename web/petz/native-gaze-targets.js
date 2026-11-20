import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { normalizePetzAngle } from "./motion.js";

// Read-only Petz 5.exe: 8679424 bytes; SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Whole native bodies [entry,end), including every RET, excluding alignment:
// 480a70..480b96 (294): ebff6cd37680fa5f3032631ffac3424a3df9517fe95011c9e442eceb01905c33
// 480ba0..480cb0 (272): bb7186e7fa6dfec8eb53fa933cf84fa4a92e7e5fb12c4bc59e69ecdad166f0cb
// 480cb0..480fb0 (768): 3fc706e4363b5a7785002282be0eab7f44d7636ae1a0e1774d94a78a44b2715b
// 47e7d0..47e7fe (46): b79bcf06500b74e6944ff23a0167338f0167f2b2c508f0388ec95e8a6fc324ba
// 47e800..47e815 (21): 04f48936e6e48fa65af32b81cda25924167fad52e96570282c0f5507202418bb
// Pins: 480a90=8b8e80300000 (receiver before rect.bottom);
// 480aa6=8b8298080000 (key ball 9); 480bf2=8b827c080000 (key ball 2);
// 480c38=d95c240c (ONLY eye Y spills to float32); 480d8a=d95c2418
// and 480d92=d95c241c (both head components spill); 480e5e=f7be3c300000
// (signed acuteness division); 480e64=8d0440,480e67=d1e0 (wrapped *6);
// 480f37=3bfb,480f5d=7d26 (both seam tests compare UPPER limit);
// 47e7f7=ff92c8000000 (virtual SetEyesTarget).
// Constants: 5a7678=0000000000007040 (256), 5a9570=000000000000e03f
// (.5), 5a9578=0000000000000000 (0), 5a9590=00000000 (float 0),
// 5aa910=000080bf (float -1). 47e640 copies 5aa770=182d4454fb211940
// (2*pi) to runtime 668ae8. CRT startup uses 53-bit x87 precision.
//
// Canonical state: execution.field3080 is the captured XBallz identity;
// fieldc.field184.field898/field87c are its signed model key-ball indices.
// execution.field303c/3040 are current/default acuteness; field3044 is mode,
// field32dc alignment, field3240 eyes mode, field3230 eyes reset state.
// flag3034/flag3048 are u8, NOT duplicate field DWORDs. Head limits at actor
// +41c/+420 live ONLY in fudgers["0x408"].field14/field18.
// Reached synchronous callbacks (world receiver retained):
// getGazeDrawRect(actor) -> live {left,top,right,bottom}, copied in native order;
// getGazeBallOffset(actor, capturedResources, 0x31b8, rectCopy, ball) -> {x,y}.
// setEyesTarget(actor,null) observes ResetHeadEyes's virtual c8 call.
// Point arguments are live signed-i32 {x,y}, read AFTER geometry callbacks.
// No state construction, pose synthesis, scene effects or fallback observations.
export function createNativeGazeTargets(actor, world) {
  const fail = message => { throw new Error(`Native gaze targets ${message}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires signed ${name}`);
    return value;
  };
  const execution = () => object(actor?.execution, "actor.execution");
  const read = key => integer(execution()[key], key);
  const byte = key => integer(execution()[key], key, 0, 255);
  const write = (key, value) => { execution()[key] = value; };
  const call = (name, ...args) => {
    const callback = world?.[name];
    if (typeof callback !== "function") fail(`requires ${name}`);
    const result = callback.call(world, actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  // Speed pass: the Fudger controls are built on first use (their construction
  // reads and writes nothing), and each callback is looked up once per call.
  let controls = null;
  const setAimTarget = (offset, target) => (controls ??= createNativeFudgerControls(actor, world)).setAimTarget(offset, target);
  const project = selector => {
    const source = object(call("getGazeDrawRect"), "draw rectangle");
    const rect = {
      left: integer(source.left, "rect.left"),
      top: integer(source.top, "rect.top"),
      right: integer(source.right, "rect.right"),
    };
    const resources = object(execution().field3080, "execution.field3080");
    rect.bottom = integer(source.bottom, "rect.bottom");
    const data = object(resources.fieldc, "XBallz.fieldc");
    const model = object(data.field184, "XBallz.fieldc.field184");
    const ball = integer(model[selector], selector);
    return object(call("getGazeBallOffset", resources, 0x31b8, rect, ball), "ball offset");
  };
  const pointValue = (point, key) => integer(object(point, "target point")[key], `point.${key}`);
  const ftol = value => Math.trunc(value) | 0;
  const iris = value => Math.trunc(ftol(value) / -10) | 0;
  const round = value => {
    const whole = Math.trunc(value);
    return value > 0 ? whole + (value - whole >= .5 ? 1 : 0) :
      whole - (whole - value >= .5 ? 1 : 0);
  };

  function setTargetLocation(point) {
    const origin = project("field898");
    const ox = integer(origin.x, "ball.x");
    const px = pointValue(point, "x"), py = pointValue(point, "y");
    const x = (ox - px) | 0, y = (integer(origin.y, "ball.y") - py) | 0;
    if (x === 0 && y === 0) return;
    const angle = round(Math.atan2(y, x) * 256 / (2 * Math.PI));
    setAimTarget(0x1e0, normalizePetzAngle((angle + 64) | 0));
  }
  function setEyesTarget(point) {
    if (point === null) {
      setAimTarget(0x910, 0);
      setAimTarget(0x9c8, 0);
    } else {
      const origin = project("field87c");
      const ox = integer(origin.x, "ball.x");
      const px = pointValue(point, "x"), py = pointValue(point, "y");
      let x = (ox - px) | 0;
      let y = Math.fround((integer(origin.y, "ball.y") - py) | 0);
      if (byte("flag3048") !== 0) { x = -x; y = Math.fround(-y); }
      setAimTarget(0x910, iris(x));
      setAimTarget(0x9c8, iris(y));
    }
    write("field3240", 1);
  }
  function setHeadTarget(point, side) {
    const limits = object(actor?.fudgers?.["0x408"], 'fudgers["0x408"]');
    const lower = integer(limits.field14, "head lower limit");
    const upper = integer(limits.field18, "head upper limit");
    if (point === null) {
      setAimTarget(0x408, 0);
      setAimTarget(0x4c0, 0);
      setAimTarget(0x910, 0);
      setAimTarget(0x9c8, 0);
      write("field3240", 1);
      return;
    }
    const origin = project("field87c");
    const ox = integer(origin.x, "ball.x"), px = pointValue(point, "x");
    const oy = integer(origin.y, "ball.y"), py = pointValue(point, "y");
    let x = Math.fround((ox - px) | 0), y = Math.fround((oy - py) | 0);
    if (byte("flag3048") !== 0) { x = Math.fround(-x); y = Math.fround(-y); }
    setAimTarget(0x910, iris(x));
    setAimTarget(0x9c8, iris(y));
    write("field3240", 1);
    let yaw = 0, pitch = 0;
    if (x !== 0 || y !== 0) {
      const direction = Math.atan2(y, x);
      const distance = ftol(Math.sqrt(y * y + x * x));
      const divisor = read("field303c");
      if (divisor === 0 || (distance === -0x80000000 && divisor === -1)) {
        fail("unsupported native head acuteness division fault");
      }
      const magnitude = Math.max(-64, Math.min(64, Math.imul(Math.trunc(distance / divisor), 6)));
      yaw = ftol(Math.cos(direction) * magnitude);
      pitch = ftol(Math.sin(direction) * magnitude);
      if (read("field3044") === 1) {
        side = integer(side, "side");
        const alignment = read("field32dc");
        // Native signed abs(INT_MIN) remains INT_MIN and takes the <=64 branch.
        const reverse = side < 0 || (side === 0 && (Math.abs(alignment) | 0) > 64);
        yaw = normalizePetzAngle((reverse ? 128 - alignment - yaw : yaw - alignment) | 0);
      } else {
        yaw = (yaw - read("field32dc")) | 0;
      }
    }
    if (read("field3044") === 0) {
      if (yaw > upper && yaw > 130 &&
          normalizePetzAngle((upper - read("field32dc")) | 0) < -64) {
        yaw = upper;
      } else if (yaw < upper && yaw < -130 &&
          normalizePetzAngle((lower - read("field32dc")) | 0) > 64) {
        yaw = lower;
      }
    }
    setAimTarget(0x408, normalizePetzAngle(yaw));
    setAimTarget(0x4c0, pitch);
  }
  function resetHeadEyes() {
    write("field303c", read("field3040"));
    write("field3240", 1);
    write("field3230", 0);
    write("flag3034", 0);
    call("setEyesTarget", null);
  }
  function resetEyes() {
    write("field3240", 1);
    write("field3230", 0);
  }
  return { setTargetLocation, setEyesTarget, setHeadTarget, resetHeadEyes, resetEyes };
}
