import { nativeFudgerAtTarget } from "./native-actor-storage.js";
import { normalizePetzAngle, stepNativeFudger } from "./motion.js";

// Original Petz 5.exe SHA256: 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Contiguous instruction bodies, excluding padding and the separate dispatch table:
// 469e40 Aim: 887 bytes, 1811e524de255ef52e249fd22c14212bd7fef9acc3e5fae96e1824d256183f43
// 46a1c0 Drift: 40 bytes, c3dc1aebd273173da70fbe26f91e6a9415f3ad311a487580082a91f27e6ecf09
// 46a1f0 Align: 111 bytes, 82e553674e0abb3579dc435f330d012163895954356463b27c4f66135dc1ce3c
// 46a260 Decay: 271 bytes, 6cf8ae74183db2bd9504fb5bad1abfa2086b61d120de81a3ec727b6078f277b8
// 46a370 Swing: 291 bytes, d32b63fcc52d25c4e15f8ba9e7331ac88dc46162600ae7ceeac9062743c47ea1
// 46a4a0 InternalUpdate: 546 bytes, a570a60d5b980ea3413c72da27b563d6076fc63228e7fbc77ac77b46df2fadc0
// 46a6c4 dispatch table: 32 bytes, 87c2543c5b2633148a66fecda470730fdd173e7d33f09bdb6063854fae13e658
// Pins: 46a4a7=89461c; 46a4b4=c6460400; 46a52f=dd9688000000;
// 46a566=89be84000000; 46a645=dd5628; 46a3ed=dd9ea0000000;
// 469eff=81f910270000; 46a192=897e28; 46a195=894620; 46a198=897e2c.
//
// Mutable actor.fudgers["0x..."] records, using native-fudger-setup.js's schema.
// i32: field0/8/10/14/18/1c/20/6c/74/80/84/98/9c/a8; u8: field4/34.
// f64 low/high u32 pairs: 28/2c velocity, 38/3c acceleration, 48/4c rate,
// 58/5c damping, 88/8c alignment sum, 90/94 increment, a0/a4 swing velocity,
// b0/b4 swing damping. No missing-field defaults; only reached fields are read.
// Input and return are signed i32. InternalUpdate is NOT the outer Update gate:
// it always saves the old field20 to field1c, and modes 0/1 copy input and clamp.
// field34 suspends Aim only; field4 consumes a forced target before dispatch.
// No world callbacks. Every native qword store writes low then high halves.
// Speed pass: every helper is module-level and the factory returns one bound
// closure; the qword scratch is shared (each use is synchronous and complete
// before any record access can run other code).
const bits = new DataView(new ArrayBuffer(8));
const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
  if (!Number.isInteger(value) || value < low || value > high) {
    throw new Error(`Native Fudger step requires ${name} in ${low}..${high}.`);
  }
  return value === 0 ? 0 : value;
};
// Each record field is read and written by its literal name at its own site
// (record accessors behind one shared keyed load were megamorphic); the
// helpers check a value already read, in the same order as before.
const signed = (value, key) => integer(value, key);
const byte = (value, key) => integer(value, key, 0, 255);
const word = (value, key) => integer(value, key, 0, 0xffffffff);
const floating = (lo, hi) => {
  bits.setUint32(0, lo, true);
  bits.setUint32(4, hi, true);
  return bits.getFloat64(0, true);
};
// Both halves are taken before either store, as before.
const lowHalf = value => { bits.setFloat64(0, value, true); return bits.getUint32(0, true); };
const highHalf = () => bits.getUint32(4, true);
const storeVelocity = (s, value) => { const lo = lowHalf(value), hi = highHalf(); s.field28 = lo; s.field2c = hi; };
const storeAlignment = (s, value) => { const lo = lowHalf(value), hi = highHalf(); s.field88 = lo; s.field8c = hi; };
const storeSwing = (s, value) => { const lo = lowHalf(value), hi = highHalf(); s.fielda0 = lo; s.fielda4 = hi; };
const angular = kind => kind === 1 || kind === 2;
const normalize = (s, value) => angular(signed(s.field0, "field0")) ? normalizePetzAngle(value) : value;

// MSVCRT _ftol returns an i64 in EDX:EAX. These callers consume only EAX;
// masked invalid conversion returns 80000000:00000000, NOT INT_MIN.
const ftol = value => !Number.isFinite(value) || value < -(2 ** 63) || value >= 2 ** 63 ? 0 : Math.trunc(value) | 0;
const round = value => {
  const truncated = ftol(value);
  if (value > 0) return value - truncated >= .5 ? (truncated + 1) | 0 : truncated;
  if (value >= 0) return 0;
  return truncated - value >= .5 ? (truncated - 1) | 0 : truncated;
};
// FCOM's C0/C3 tests also take this branch for unordered operands.
const lessEqualUnordered = (a, b) => !(a > b);

// Align and Decay keep the x87 sum live across FST qword. Its 64-bit
// significand can cross an integer/half-integer boundary that the stored
// binary64 value did not. Do not reload that rounded store for conversion.
const sum = (a, b) => {
  const ordinary = a + b;
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return { value: ordinary, integer: ftol(ordinary), rounded: round(ordinary) };
  }
  const parts = value => {
    bits.setFloat64(0, value, true);
    const raw = bits.getBigUint64(0, true), exponent = Number((raw >> 52n) & 2047n);
    let n = raw & ((1n << 52n) - 1n);
    if (exponent) n |= 1n << 52n;
    return { n: raw >> 63n ? -n : n, e: exponent ? exponent - 1075 : -1074 };
  };
  const x = parts(a), y = parts(b), e0 = Math.min(x.e, y.e);
  let n = (x.n << BigInt(x.e - e0)) + (y.n << BigInt(y.e - e0)), e = e0;
  if (n === 0n) return { value: ordinary, integer: 0, rounded: 0 };
  const negative = n < 0n;
  if (negative) n = -n;
  const roundedShift = (value, count) => {
    if (count <= 0) return value;
    const shift = BigInt(count), high = value >> shift, remainder = value - (high << shift);
    const half = 1n << (shift - 1n);
    return high + (remainder > half || (remainder === half && (high & 1n)) ? 1n : 0n);
  };
  const shift = Math.max(0, n.toString(2).length - 64);
  n = roundedShift(n, shift);
  e += shift;
  const magnitude = e >= 0 ? n << BigInt(e) : n >> BigInt(-e);
  const whole = negative ? -magnitude : magnitude;
  const integer = whole < -(1n << 63n) || whole >= 1n << 63n ? 0 : Number(BigInt.asIntN(32, whole));
  const signedN = negative ? -n : n;
  const residual = e >= 0 ? (signedN << BigInt(e)) - BigInt(integer) :
    signedN - (BigInt(integer) << BigInt(-e));
  const half = e >= 0 ? 1n : 1n << BigInt(-e - 1);
  const rounded = negative ? (integer - (residual <= -half ? 1 : 0)) | 0 :
    (integer + (residual >= half ? 1 : 0)) | 0;
  const storageShift = Math.max(0, n.toString(2).length - 53, -1074 - e);
  const stored = roundedShift(n, storageShift);
  const power = e + storageShift;
  const value = Number(stored) * 2 ** Math.max(-1074, Math.min(1023, power)) *
    2 ** Math.max(0, power - 1023);
  return { value: negative ? -value : value, integer, rounded };
};

// Native MinDiffAngle, exactly motion.js minimumYawDifference: subtracts at most
// one turn after folding descending targets.
const minimumYawDifference = (from, to) => {
  let value = to;
  if (to < from) value = ((((from - to + 255) >>> 8) << 8) + to) | 0;
  const difference = (value - from) | 0;
  return difference > 128 ? (difference - 256) | 0 : difference;
};

function aim(s, input) {
  if (byte(s.field34, "field34") !== 0) {
    s.field20 = input;
    return;
  }
  const kind = signed(s.field0, "field0");
  // With zero speed and nonnegative acceleration the target is captured
  // immediately. The bounds and output are private scalar fields here,
  // so apply InternalUpdate's final clamps in order before the store.
  if (nativeFudgerAtTarget(s, input)) {
    let output = angular(kind) ? normalizePetzAngle(input) : input;
    const min = s.field14, max = s.field18;
    if (output < min) output = min;
    if (output > max) output = max;
    s.field20 = output;
    return output;
  }
  let difference = 0;
  if (kind === 1) {
    // initializeNativeFudgerAlignment's one-step increment for mode 1, without
    // its three channel copies: MinDiffAngle(input, target) / 1, both already
    // checked signed DWORDs.
    difference = minimumYawDifference(input, signed(s.field10, "field10"));
  } else if (kind === 0 || kind === 2) difference = (signed(s.field10, "field10") - input) | 0;

  // advanceAim's aggregate output cannot expose these chronological stores,
  // unordered comparisons, signed braking overflow, or masked _ftol results.
  let speed = floating(word(s.field28, "field28"), word(s.field2c, "field2c")), stopping = 0;
  const positive = floating(word(s.field28, "field28"), word(s.field2c, "field2c")) > 0;
  const initial = floating(word(s.field28, "field28"), word(s.field2c, "field2c"));
  if (initial !== 0 && !Number.isNaN(initial)) {
    for (let i = 0; i < 10000; i++) {
      stopping += speed;
      const acceleration = floating(word(s.field38, "field38"), word(s.field3c, "field3c"));
      speed += positive ? -acceleration : acceleration;
      if ((speed > 0) !== positive) break;
    }
  }
  stopping /= (signed(s.field6c, "field6c") + 1) | 0;
  const velocity = floating(word(s.field28, "field28"), word(s.field2c, "field2c"));
  const acceleration = floating(word(s.field38, "field38"), word(s.field3c, "field3c"));
  let captured = false;
  if (lessEqualUnordered(velocity, acceleration) && lessEqualUnordered(-acceleration, velocity)) {
    const target = signed(s.field10, "field10");
    const low = input + velocity - acceleration, high = input + acceleration + velocity;
    if ((lessEqualUnordered(low, target) && lessEqualUnordered(target, high)) ||
        (target <= high && low <= target)) {
      s.field20 = target;
      s.field28 = 0;
      s.field2c = 0;
      captured = true;
    }
  }
  if (!captured) {
    const target = signed(s.field10, "field10"), predicted = input + stopping;
    const accelerate = target < input ? !lessEqualUnordered(predicted, target) :
      (predicted < target && target > input);
    const amount = floating(word(s.field38, "field38"), word(s.field3c, "field3c"));
    const old = floating(word(s.field28, "field28"), word(s.field2c, "field2c"));
    const next = accelerate ? (difference > 0 ? amount : -amount) + old :
      old - (old > 0 ? amount : -amount);
    storeVelocity(s, next);
    if (floating(word(s.field48, "field48"), word(s.field4c, "field4c")) < next) {
      const lo = word(s.field48, "field48"), hi = word(s.field4c, "field4c");
      s.field28 = lo;
      s.field2c = hi;
    }
    const rate = floating(word(s.field48, "field48"), word(s.field4c, "field4c"));
    if (floating(word(s.field28, "field28"), word(s.field2c, "field2c")) < -rate) storeVelocity(s, -rate);
    s.field20 = round(input + floating(word(s.field28, "field28"), word(s.field2c, "field2c")));
  }
  const damped = floating(word(s.field58, "field58"), word(s.field5c, "field5c")) * floating(word(s.field28, "field28"), word(s.field2c, "field2c"));
  const outputKind = signed(s.field0, "field0");
  storeVelocity(s, damped);
  if (angular(outputKind)) s.field20 = normalizePetzAngle(signed(s.field20, "field20"));
  const min = signed(s.field14, "field14");
  if (signed(s.field20, "field20") <= min) {
    s.field28 = 0;
    s.field20 = min;
    s.field2c = 0;
  }
  const max = signed(s.field18, "field18");
  if (signed(s.field20, "field20") >= max) {
    s.field28 = 0;
    s.field20 = max;
    s.field2c = 0;
  }
}

function align(s, input) {
  const previous = ftol(floating(word(s.field88, "field88"), word(s.field8c, "field8c")));
  const increment = floating(word(s.field90, "field90"), word(s.field94, "field94")), old = floating(word(s.field88, "field88"), word(s.field8c, "field8c"));
  const accumulated = sum(increment, old);
  storeAlignment(s, accumulated.value);
  const value = normalize(s, (input + ((accumulated.integer - previous) | 0)) | 0);
  const elapsed = (signed(s.field84, "field84") + 1) | 0, steps = signed(s.field80, "field80");
  s.field84 = elapsed;
  if (elapsed >= steps) s.field8 = 0;
  s.field20 = value;
}

function decay(s, input) {
  const value = normalize(s, sum(input, floating(word(s.field28, "field28"), word(s.field2c, "field2c"))).rounded);
  const old = floating(word(s.field28, "field28"), word(s.field2c, "field2c"));
  const positive = floating(word(s.field28, "field28"), word(s.field2c, "field2c")) > 0;
  const deceleration = signed(s.field98, "field98");
  const next = sum(positive ? -deceleration | 0 : deceleration, floating(word(s.field28, "field28"), word(s.field2c, "field2c")));
  storeVelocity(s, next.value);
  if ((next.value > 0) !== (old > 0)) s.field8 = 0;
  s.field20 = (signed(s.field74, "field74") + value) | 0;
}

function swing(s, input) {
  const length = signed(s.fielda8, "fielda8"), target = signed(s.field10, "field10");
  const previousTarget = signed(s.field9c, "field9c");
  const damping = floating(word(s.fieldb0, "fieldb0"), word(s.fieldb4, "fieldb4")), velocity = floating(word(s.fielda0, "fielda0"), word(s.fielda4, "fielda4"));
  let value, next;
  if (length >= 5 && damping >= .001 && damping <= 10 && Math.abs(velocity) <= 1e6 && Math.abs(input) <= 1e6) {
    // Both native swing modes share the same body; its bool argument is unused.
    const result = stepNativeFudger({
      mode: "swing", forceTarget: false, fudgeMode: 0, value: input, previousValue: input,
      min: -0x80000000, max: 0x7fffffff, target,
      swing: { length, previousTarget, damping, velocity },
    }, input);
    value = result.value;
    next = result.state.swing.velocity;
  } else {
    // The verified helper intentionally rejects raw IEEE/unchecked-setter states.
    const delta = (target - previousTarget) | 0;
    let angle = input * (2 * Math.PI / 256);
    if (delta !== 0) angle = Math.atan2(Math.sin(angle) * length + delta, Math.cos(angle) * length);
    const acceleration = -(Math.sin(angle) * (10 / length)) - damping * velocity;
    next = acceleration + velocity;
    value = round((acceleration * .5 + velocity + angle) * (256 / (2 * Math.PI)));
  }
  storeSwing(s, next);
  s.field20 = value;
}

// actor.fudgers keys "0x<hex>" by offset, built once per offset.
const fudgerKeys = new Map();
const fudgerKey = offset => {
  let key = fudgerKeys.get(offset);
  if (key === undefined) { key = `0x${offset.toString(16)}`; if (fudgerKeys.size < 4096) fudgerKeys.set(offset, key); }
  return key;
};

function internalUpdate(actor, offset, input) {
  integer(offset, "offset", 0, 0xffffffff);
  input = integer(input, "input");
  const key = fudgerKey(offset), s = actor?.fudgers?.[key];
  if (!s || typeof s !== "object" || Array.isArray(s)) {
    throw new Error(`Native Fudger step requires actor.fudgers["${key}"].`);
  }
  s.field1c = signed(s.field20, "field20");
  if (byte(s.field4, "field4") !== 0) {
    const target = signed(s.field10, "field10");
    s.field4 = 0;
    s.field20 = target;
  } else {
    switch (signed(s.field8, "field8")) {
      case 0:
      case 1: s.field20 = input; break;
      case 2: {
        const settled = aim(s, input);
        if (settled !== undefined) return settled;
        break;
      }
      case 3: s.field20 = normalize(s, (signed(s.field74, "field74") + input) | 0); break;
      case 4: align(s, input); break;
      case 5: decay(s, input); break;
      case 6:
      case 7: swing(s, input); break;
      default: break;
    }
  }
  const min = signed(s.field14, "field14");
  if (signed(s.field20, "field20") < min) s.field20 = min;
  const max = signed(s.field18, "field18");
  if (signed(s.field20, "field20") > max) s.field20 = max;
  return signed(s.field20, "field20");
}

export function createNativeFudgerStep(actor, world) {
  return { internalUpdate: (offset, input) => internalUpdate(actor, offset, input) };
}
