import { normalizePetzAngle, initializeNativeFudgerAlignment } from "./motion.js";

// Original Petz 5.exe SHA256: 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Bounded bodies (including out-of-line blocks, excluding alignment):
// 469b80: 95 bytes, 468fe7f2bc4224805878ec4794aac1fb7b69f8a15dfae5d23ac703ffc689d3d8
// 469cf0: 14 bytes, 437b75ad0766ec2c154f5f83c637cdf2188520a89586755bba95c0cbb4d2ad4d
// 469d00: 114 bytes, 44b7f1fbe53dc748309a5849fcebbad49e8b5f66b231fffd6d5f115c0bfca92b
// 490730 MinDiffAngle: 46 bytes, fe8c13b4bffc2f1e33bdca8e68153e41aaf21f96945d5885815f91e1578b0323
// 490760 NormalizeAngleFunc: 45 bytes, af648e07eaf612c33d1138c7b1c481ca810979348bcde808fe07389262e28d96
// Pins: 469bd2=e8896b0200; 469cf4=c6417c01; 469d46=c7460804000000;
// 469d4d=da74240c; 469d51=dd9e90000000; 469d64=e8c7690200.
//
// actor.fudgers["0x1828" | "0x350" | "0x298" | other hexadecimal offset]:
// signed i32: field0 (kind), field8 (mode), field10 (target), field20 (value),
// field30 (reset target), field78 (alignment target), field80 (steps), field84 (elapsed).
// u8: field7c (pending; every nonzero byte is true).
// Raw u32 halves, low word first: field38/field3c, field40/field44,
// field48/field4c, field50/field54, field58/field5c, field60/field64,
// field88/field8c (accumulator), field90/field94 (increment).
// These represent native f64 storage, NOT numeric floating values: arbitrary bit
// patterns, signed zero, infinities and NaNs survive JSON round trips unchanged.
// Setup has no world callbacks. Playback and frame advancement remain external.
export function createNativeFudgerSetup(actor, world) {
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new Error(`Native Fudger setup requires ${name} in ${low}..${high}.`);
    }
    return value === 0 ? 0 : value;
  };
  const fudger = offset => {
    integer(offset, "offset", 0, 0xffffffff);
    const key = `0x${offset.toString(16)}`, value = actor?.fudgers?.[key];
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`Native Fudger setup requires actor.fudgers["${key}"].`);
    }
    return value;
  };
  const signed = (state, name) => integer(state[name], name);
  const word = (state, name) => integer(state[name], name, 0, 0xffffffff);

  function resetStackFudger(offset) {
    const state = fudger(offset);
    const low50 = word(state, "field50"), high54 = word(state, "field54");
    const low40 = word(state, "field40");
    state.field48 = low50;
    const high44 = word(state, "field44");
    state.field4c = high54;
    const low60 = word(state, "field60");
    state.field38 = low40;
    const high64 = word(state, "field64");
    state.field58 = low60;
    const target = signed(state, "field30");
    state.field3c = high44;
    state.field5c = high64;
    if (target === 0x7fffffff) {
      state.field8 = 0;
      return;
    }
    const kind = signed(state, "field0");
    state.field10 = target;
    state.field8 = 2;
    if (kind === 1 || kind === 2) state.field10 = normalizePetzAngle(target);
  }

  function setupStateAlignment(offset, target) {
    const state = fudger(offset);
    target = integer(target, "target");
    state.field7c = 1;
    state.field78 = target;
  }

  function startStateAlignment(offset, steps) {
    const state = fudger(offset);
    if (integer(state.field7c, "field7c", 0, 255) === 0) return;
    steps = integer(steps, "steps");
    state.field88 = 0;
    state.field80 = steps;
    const kind = signed(state, "field0");
    state.field7c = 0;
    state.field84 = 0;
    state.field8c = 0;
    let value, target;
    if (kind === 1) {
      target = signed(state, "field78");
      value = signed(state, "field20");
    } else if (kind === 0 || kind === 2) {
      value = signed(state, "field20");
      target = signed(state, "field78");
    }
    // Use a one-step projection only for the verified angular/wrapped numerator.
    // Do the actual division after the mode store, including masked zero division.
    const aligned = initializeNativeFudgerAlignment({
      fudgeMode: kind, value, alignment: { pending: true, target },
    }, 1);
    state.field8 = 4;
    const increment = aligned.alignment.increment / steps;
    const bits = new DataView(new ArrayBuffer(8));
    bits.setFloat64(0, increment, true);
    // x87 masked 0/0 yields the negative indefinite quiet NaN.
    if (Number.isNaN(increment)) bits.setUint32(4, 0xfff80000, true);
    state.field90 = bits.getUint32(0, true);
    state.field94 = bits.getUint32(4, true);
  }

  return { resetStackFudger, setupStateAlignment, startStateAlignment };
}
