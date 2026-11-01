// ScriptSprite::UpdateFudgers, original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// 485960..485e14: 1204 bytes, SHA256
// 641dbef3bf6bdce9b5ec8b1d5472de9531037c11a92d88d6f04188dedb2b524e.
// Pins: 485987=e8144bfeff; 485a1c=8baf00190100; 485a6a=8b865c2d0000;
// 485d4f=e84c47feff; 485dc2=8b8413e0080000; 485df8=e8e3e7fcff.
//
// Live raw projection (no copied snapshots or inferred scale/activity defaults):
// actor.execution.field<hex offset>: signed i32, except field3080, a Ballz reference.
// Ballz.fieldc.field184 is the breed-scale reference with signed field11900/field118fc.
// Ballz.field98c..field9c4 (stride 4) are signed activity words for groups 1..15.
// actor.fudgers["0x<hex offset>"]: field8 signed mode, field4 u8 active flag,
// field20 signed value; group controllers also require signed field10 target.
// world.internalUpdateFudger(actor, numericOffset, signedInput) -> signed output.
// world.morphAddedBallz(actor, currentBallz, group, signedOutput, false) -> void.
// Both callbacks are synchronous and retain their world receiver. The pass never
// steps controllers itself or assigns callback results to field20.
// Speed pass: every field, Fudger key and table name below is a literal, read
// in the same order as before (no per-read hex formatting or keyed lookups).
const TYPE_ZERO = [
  [0x4c0, "0x4c0", "field3210"], [0x578, "0x578", "field3214"], [0x858, "0x858", "field3218"],
  [0x7a0, "0x7a0", "field321c"], [0x6e8, "0x6e8", "field322c"], [0x630, "0x630", "field3228"],
  [0x910, "0x910", "field3238"], [0x9c8, "0x9c8", "field323c"], [0x1828, "0x1828", "field31d4"],
];
// Groups 1..15: Fudger 0x20c8 + (group-1)*0xb8, Ballz activity 0x988 + group*4.
const GROUP_KEYS = [null, "0x20c8", "0x2180", "0x2238", "0x22f0", "0x23a8", "0x2460", "0x2518",
  "0x25d0", "0x2688", "0x2740", "0x27f8", "0x28b0", "0x2968", "0x2a20", "0x2ad8"];
const GROUP_ACTIVITY = [null, "field98c", "field990", "field994", "field998", "field99c", "field9a0",
  "field9a4", "field9a8", "field9ac", "field9b0", "field9b4", "field9b8", "field9bc", "field9c0", "field9c4"];
// One literal load/store per execution destination and activity cell: a single
// shared keyed site over the actor record would be megamorphic.
const EXECUTION = {
  field31f8: [e => e.field31f8, (e, value) => { e.field31f8 = value; }],
  field3200: [e => e.field3200, (e, value) => { e.field3200 = value; }],
  field31fc: [e => e.field31fc, (e, value) => { e.field31fc = value; }],
  field31f4: [e => e.field31f4, (e, value) => { e.field31f4 = value; }],
  field31cc: [e => e.field31cc, (e, value) => { e.field31cc = value; }],
  field2d5c: [e => e.field2d5c, (e, value) => { e.field2d5c = value; }],
  field325c: [e => e.field325c, (e, value) => { e.field325c = value; }],
  field3264: [e => e.field3264, (e, value) => { e.field3264 = value; }],
  field3260: [e => e.field3260, (e, value) => { e.field3260 = value; }],
  field31c0: [e => e.field31c0, (e, value) => { e.field31c0 = value; }],
  field31c4: [e => e.field31c4, (e, value) => { e.field31c4 = value; }],
  field31c8: [e => e.field31c8, (e, value) => { e.field31c8 = value; }],
  field320c: [e => e.field320c, (e, value) => { e.field320c = value; }],
  field3210: [e => e.field3210, (e, value) => { e.field3210 = value; }],
  field3214: [e => e.field3214, (e, value) => { e.field3214 = value; }],
  field3218: [e => e.field3218, (e, value) => { e.field3218 = value; }],
  field321c: [e => e.field321c, (e, value) => { e.field321c = value; }],
  field322c: [e => e.field322c, (e, value) => { e.field322c = value; }],
  field3228: [e => e.field3228, (e, value) => { e.field3228 = value; }],
  field3238: [e => e.field3238, (e, value) => { e.field3238 = value; }],
  field323c: [e => e.field323c, (e, value) => { e.field323c = value; }],
  field31d4: [e => e.field31d4, (e, value) => { e.field31d4 = value; }],
  field3224: [e => e.field3224, (e, value) => { e.field3224 = value; }],
  field3220: [e => e.field3220, (e, value) => { e.field3220 = value; }]
};
const ACTIVITY = [null, b => b.field98c, b => b.field990, b => b.field994, b => b.field998, b => b.field99c, b => b.field9a0, b => b.field9a4, b => b.field9a8, b => b.field9ac, b => b.field9b0, b => b.field9b4, b => b.field9b8, b => b.field9bc, b => b.field9c0, b => b.field9c4];
export function createNativeFudgerPass(actor, world) {
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new Error(`Native Fudger pass requires ${name} in ${low}..${high}.`);
    }
    return value === 0 ? 0 : value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`Native Fudger pass requires ${name}.`);
    }
    return value;
  };
  const field = (state, name) => integer(state[name], name);
  const signed = (value, name) => integer(value, name);
  const execution = () => object(actor?.execution, "actor.execution");
  const read = name => integer(EXECUTION[name][0](execution()), name);
  const write = (name, value) => { EXECUTION[name][1](execution(), value); };
  const fudger = key => object(actor?.fudgers?.[key], `fudger ${key}`);
  const ballz = () => object(execution().field3080, "field3080 Ballz reference");
  const call = (name, ...args) => {
    const callback = world?.[name];
    if (typeof callback !== "function") throw new Error(`Native Fudger pass requires ${name}.`);
    const result = callback.call(world, ...args);
    if (result && typeof result.then === "function") {
      throw new Error(`Native Fudger pass requires synchronous ${name}.`);
    }
    return result;
  };
  const advance = (offset, state, mode, input) => {
    state.field20 = input;
    if (mode !== 0 || integer(state.field4, "field4", 0, 255) !== 0) {
      return integer(call("internalUpdateFudger", actor, offset, input), "internalUpdateFudger output");
    }
    return input;
  };
  const channel = (offset, key, destination, modeFirst = false) => {
    const state = fudger(key);
    let mode, input;
    if (modeFirst) { mode = signed(state.field8, "field8"); input = read(destination); }
    else { input = read(destination); mode = signed(state.field8, "field8"); }
    write(destination, advance(offset, state, mode, input));
  };
  const scale = (offset, key, destination, scaleName) => {
    const source = object(ballz().fieldc, "Ballz.fieldc breed reference");
    const value = read(destination);
    const scales = object(source.field184, "breed.field184 scales reference");
    const state = fudger(key), mode = signed(state.field8, "field8");
    const input = (value - field(scales, scaleName)) | 0;
    const output = advance(offset, state, mode, input);
    // The same captured breed pointer is reread AFTER InternalUpdate.
    return (output + field(scales, scaleName)) | 0;
  };

  function updateFudgers() {
    channel(0x1e0, "0x1e0", "field31f8", true);
    channel(0x298, "0x298", "field3200");
    channel(0x350, "0x350", "field31fc");
    write("field31f4", scale(0xe18, "0xe18", "field31f4", "field11900"));
    const points = scale(0xed0, "0xed0", "field31cc", "field118fc");
    // The machine loads this branch discriminator before the points store.
    const firstMode = read("field2d5c");
    write("field31cc", points);
    if (firstMode === 2) {
      channel(0x1de8, "0x1de8", "field325c", true);
      channel(0x1ea0, "0x1ea0", "field3264");
      channel(0x1f58, "0x1f58", "field3260");
    }
    const sharedMode = read("field2d5c");
    if (sharedMode === 0 || sharedMode === 2) {
      channel(0xbf0, "0xbf0", "field31c0", true);
      channel(0xca8, "0xca8", "field31c4");
      channel(0xd60, "0xd60", "field31c8");
    }
    if (read("field2d5c") !== 0) return;
    channel(0x408, "0x408", "field320c", true);
    for (let i = 0; i < TYPE_ZERO.length; i++) {
      const entry = TYPE_ZERO[i];
      channel(entry[0], entry[1], entry[2]);
    }
    const self = fudger("0x2b90"), input = signed(self.field20, "field20"), mode = signed(self.field8, "field8");
    advance(0x2b90, self, mode, input); // Native discards EAX; only callback writes survive.
    channel(0xf88, "0xf88", "field3224", true);
    channel(0x1040, "0x1040", "field3220");
    for (let group = 1, offset = 0x20c8; group <= 15; group++, offset += 0xb8) {
      const currentBallz = ballz(), state = fudger(GROUP_KEYS[group]);
      const target = signed(state.field10, "field10");
      const activity = integer(ACTIVITY[group](currentBallz), GROUP_ACTIVITY[group]);
      if (activity === target || activity === -1) continue;
      const output = advance(offset, state, signed(state.field8, "field8"), activity);
      call("morphAddedBallz", actor, ballz(), group, output, false);
    }
  }
  return { updateFudgers };
}
