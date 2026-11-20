import { normalizePetzAngle } from "./motion.js";

// Read-only Petz 5.exe: 8679424 bytes, SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Bodies through RET, excluding alignment (VA: length, SHA256):
// 469b20: 24, b63cc05f333dcb579c2144ebcfcdaafe90029413040e6a6a113be399cdafb356
// 469b40: 10, 5940df69b60defd9e87bf6c4f1f44706b7d3bc501eab25edf30198be533ee258
// 469b50: 19, 13fada3b0ac3abfeb4289e04cb86e2ae2eb96b36dbf5ef7b58a205668f88704d
// 469b70: 13, af4b33e7f7b0706c2c5b63a5ea21167b0b708192b3803c13b0b4de78b8e20a28
// 469be0: 45, 0c853ac1fb383443400a4432bc4749037d2834f47353ec47befe140366a2dc93
// 469c10: 125, 1db612ea7bdba3d9c562e1542ad700ea88ac4d45a456009b5d707f6ab45c6a45
// 469c90: 49, 80bc0f19b4bd4ba156afe575a251a3b7357d809a9098494ae3014b97cacecc6f
// 469cd0: 17, 2aac7ae21909d56df43880bca83203502012c7e8cef413ab4afa256f6e25c614
// 469d80: 27, 547e15f3bc4a610e2e19d25da31a1b4fc9a26ce1383f2ab61afd03afd0c65113
// 469da0: 148, 29892237f657431723104d4f7dbc857aae48dfc262e37993c5460f2812a49bc1
// 45b730: 10, f707ae2ccd6108f77a22f32dd3a544e8d9c1831da5491cfc20acc261d3e27db4
// Pins: 469be7=8b06 (kind before stores); 469bfe=e85d6b0200 (NormalizeAngle);
// 469cab=f6c401 (unordered aim quotient clamps); 469df1=f6c441 (unordered
// swing damping selects argument); 469e1e=89b99c000000 (new-mode target reset).
// Constants: 5a89e8=7b14ae47e17a843f (.01), 5a9540=000000000000f03f (1),
// 5aa398=05000000 (5), 5aa3a0=fca9f1d24d62503f (.001).
// CRT startup 59451d=e8fa000000 calls 59461c: _controlfp(0x10000,0x30000),
// selecting 53-bit precision, so the rate multiply/divide use binary64 rounding.
// 59461c: 18 bytes, 8ce1ac3594d663d954643c8c85cfb4c9743915e264097ad73aa3cb7ac5339cfc.
// Cached pyghidra-stack-playback.json: 124489 bytes, SHA256
// 55849d8353f52c0d6314cc73f798d14f37c4023e900e54b33bb395947caa516b.
//
// Uses native-fudger-setup.js offset-keyed records, without constructing fields.
// Additional signed i32 fields: fieldc (saved mode), field14/field18 (limits),
// field68/field6c (aim parameters), field74 (drift), field98 (decay),
// field9c (previous swing target), fielda8 (swing length). field4/field70 are u8.
// Additional raw u32 double halves: field28/field2c (decay value),
// fielda0/fielda4 (swing velocity), fieldb0/fieldb4 (swing damping).
// Native long/int arguments are signed i32. Swing's bool accepts a JS boolean
// or signed/unsigned DWORD, of which only the low byte is tested.
// Damping accepts a number or {low, high} unsigned halves (including NaN payloads).
// Negative default-aim parameters preserve their existing fields; decay's first
// argument is genuinely unread. No world callbacks, playback, or frame advancement.
export function createNativeFudgerControls(actor, world) {
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new Error(`Native Fudger controls requires ${name} in ${low}..${high}.`);
    }
    return value === 0 ? 0 : value;
  };
  const fudger = offset => {
    integer(offset, "offset", 0, 0xffffffff);
    const key = `0x${offset.toString(16)}`, state = actor?.fudgers?.[key];
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      throw new Error(`Native Fudger controls requires actor.fudgers["${key}"].`);
    }
    return state;
  };
  const signed = (state, name) => integer(state[name], name);
  const word = (state, name) => integer(state[name], name, 0, 0xffffffff);
  const bits = new DataView(new ArrayBuffer(8));
  const encode = value => {
    bits.setFloat64(0, value, true);
    return [bits.getUint32(0, true), bits.getUint32(4, true)];
  };
  const storeDouble = (state, lowName, highName, value) => {
    const [low, high] = Number.isNaN(value) ? [0, 0xfff80000] : encode(value);
    state[lowName] = low;
    state[highName] = high;
  };

  function setFudgerNow(offset, target) {
    const state = fudger(offset);
    target = integer(target, "target");
    state.field8 = 0;
    state.field4 = 1;
    state.field10 = target;
    state.field20 = target;
  }
  function setLowerLim(offset, limit) {
    fudger(offset).field14 = integer(limit, "limit");
  }
  function setUpperLim(offset, limit) {
    fudger(offset).field18 = integer(limit, "limit");
  }
  function suspend(offset) {
    const state = fudger(offset), mode = signed(state, "field8");
    if (mode === 1) return;
    state.fieldc = mode;
    state.field8 = 1;
  }
  function resume(offset) {
    const state = fudger(offset);
    if (signed(state, "field8") === 1) state.field8 = signed(state, "fieldc");
  }
  function setAimTarget(offset, target) {
    const state = fudger(offset);
    target = integer(target, "target");
    const kind = signed(state, "field0");
    state.field10 = target;
    state.field8 = 2;
    if (kind === 1 || kind === 2) state.field10 = normalizePetzAngle(target);
  }
  const aimRate = (state, rate) => {
    const scaled = integer(rate, "rate") * .01;
    storeDouble(state, "field48", "field4c", scaled);
    const acceleration = scaled / signed(state, "field68");
    storeDouble(state, "field38", "field3c", acceleration);
    // FCOMP's C0 flag is also set for an unordered result, unlike JS "<".
    if (!(acceleration >= 1)) {
      state.field38 = 0;
      state.field3c = 0x3ff00000;
    }
    return scaled;
  };
  function setDefaultAimRate(offset, rate, accelerationSteps, damping, braking) {
    const state = fudger(offset);
    accelerationSteps = integer(accelerationSteps, "accelerationSteps");
    state.field70 = 1;
    if (accelerationSteps >= 0) state.field68 = accelerationSteps;
    damping = integer(damping, "damping");
    if (damping >= 0) storeDouble(state, "field58", "field5c", damping * .01);
    braking = integer(braking, "braking");
    if (braking >= 0) state.field6c = braking;
    const scaled = aimRate(state, rate);
    const low38 = word(state, "field38"), high3c = word(state, "field3c");
    storeDouble(state, "field50", "field54", scaled);
    state.field40 = low38;
    const low58 = word(state, "field58");
    state.field44 = high3c;
    const high5c = word(state, "field5c");
    state.field60 = low58;
    state.field64 = high5c;
  }
  function setAimRate(offset, rate) {
    aimRate(fudger(offset), rate);
  }
  function setDriftTarget(offset, target) {
    const state = fudger(offset);
    target = integer(target, "target");
    state.field8 = 3;
    state.field74 = target;
  }
  function decayToTarget(offset, unusedTarget, value, decay) {
    const state = fudger(offset);
    value = integer(value, "value");
    decay = integer(decay, "decay");
    state.field8 = 5;
    state.field98 = decay;
    storeDouble(state, "field28", "field2c", value);
  }
  function setSwingTarget(offset, target, alternate, length, damping) {
    const state = fudger(offset);
    const mode = (typeof alternate === "boolean" ? alternate :
      (integer(alternate, "alternate", -0x80000000, 0xffffffff) & 255) !== 0) ? 7 : 6;
    const previousTarget = signed(state, "field10");
    length = integer(length, "length");
    const previousMode = signed(state, "field8");
    target = integer(target, "target");
    state.field9c = previousTarget;
    state.field10 = target;
    state.field8 = mode;
    state.fielda8 = Math.max(5, length);
    let low, high;
    if (typeof damping === "number") {
      [low, high] = encode(damping);
    } else if (damping && typeof damping === "object" && !Array.isArray(damping)) {
      low = word(damping, "low");
      high = word(damping, "high");
    } else {
      throw new Error("Native Fudger controls requires numeric damping or raw {low, high}.");
    }
    bits.setUint32(0, low, true);
    bits.setUint32(4, high, true);
    // The native comparison keeps unordered arguments, preserving even sNaN
    // payloads via MOV. motion.js's finite swing projection cannot do this.
    const keepArgument = !(bits.getFloat64(0, true) < .001);
    if (!keepArgument) [low, high] = encode(.001);
    const rawArgument = keepArgument && typeof damping === "object";
    state.fieldb0 = rawArgument ? word(damping, "low") : low;
    state.fieldb4 = rawArgument ? word(damping, "high") : high;
    if (previousMode !== mode) {
      state.fielda0 = 0;
      state.field9c = target;
      state.fielda4 = 0;
    }
  }
  return { setFudgerNow, setLowerLim, suspend, resume, setAimTarget,
    setDefaultAimRate, setAimRate, setDriftTarget, decayToTarget, setSwingTarget, setUpperLim };
}
