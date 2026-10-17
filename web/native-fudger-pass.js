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
  const field = (state, offset) => integer(state[`field${offset.toString(16)}`], `field${offset.toString(16)}`);
  const execution = () => object(actor?.execution, "actor.execution");
  const read = offset => field(execution(), offset);
  const write = (offset, value) => { execution()[`field${offset.toString(16)}`] = value; };
  const fudger = offset => object(actor?.fudgers?.[`0x${offset.toString(16)}`], `fudger 0x${offset.toString(16)}`);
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
  const channel = (offset, destination, modeFirst = false) => {
    const state = fudger(offset);
    let mode, input;
    if (modeFirst) { mode = field(state, 8); input = read(destination); }
    else { input = read(destination); mode = field(state, 8); }
    write(destination, advance(offset, state, mode, input));
  };
  const scale = (offset, destination, scaleOffset) => {
    const source = object(ballz().fieldc, "Ballz.fieldc breed reference");
    const value = read(destination);
    const scales = object(source.field184, "breed.field184 scales reference");
    const state = fudger(offset), mode = field(state, 8);
    const input = (value - field(scales, scaleOffset)) | 0;
    const output = advance(offset, state, mode, input);
    // The same captured breed pointer is reread AFTER InternalUpdate.
    return (output + field(scales, scaleOffset)) | 0;
  };

  function updateFudgers() {
    channel(0x1e0, 0x31f8, true);
    channel(0x298, 0x3200);
    channel(0x350, 0x31fc);
    write(0x31f4, scale(0xe18, 0x31f4, 0x11900));
    const points = scale(0xed0, 0x31cc, 0x118fc);
    // The machine loads this branch discriminator before the points store.
    const firstMode = read(0x2d5c);
    write(0x31cc, points);
    if (firstMode === 2) {
      channel(0x1de8, 0x325c, true);
      channel(0x1ea0, 0x3264);
      channel(0x1f58, 0x3260);
    }
    const sharedMode = read(0x2d5c);
    if (sharedMode === 0 || sharedMode === 2) {
      channel(0xbf0, 0x31c0, true);
      channel(0xca8, 0x31c4);
      channel(0xd60, 0x31c8);
    }
    if (read(0x2d5c) !== 0) return;
    channel(0x408, 0x320c, true);
    for (const [offset, destination] of [
      [0x4c0, 0x3210], [0x578, 0x3214], [0x858, 0x3218],
      [0x7a0, 0x321c], [0x6e8, 0x322c], [0x630, 0x3228],
      [0x910, 0x3238], [0x9c8, 0x323c], [0x1828, 0x31d4],
    ]) channel(offset, destination);
    const self = fudger(0x2b90), input = field(self, 0x20), mode = field(self, 8);
    advance(0x2b90, self, mode, input); // Native discards EAX; only callback writes survive.
    channel(0xf88, 0x3224, true);
    channel(0x1040, 0x3220);
    for (let group = 1, offset = 0x20c8; group <= 15; group++, offset += 0xb8) {
      const currentBallz = ballz(), state = fudger(offset);
      const target = field(state, 0x10);
      const activity = field(currentBallz, 0x988 + group * 4);
      if (activity === target || activity === -1) continue;
      const output = advance(offset, state, field(state, 8), activity);
      call("morphAddedBallz", actor, ballz(), group, output, false);
    }
  }
  return { updateFudgers };
}
