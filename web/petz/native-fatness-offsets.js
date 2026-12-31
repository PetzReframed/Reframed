// The Fatness need drives [Thin/Fat] only outside the pet's metabolism-dependent
// neutral range. Map the high threshold first, as the live trait reads can decay.
export function nativeBodyFatness(value, mapTrait) {
  const high = mapTrait(15, 70, 80), low = mapTrait(15, 10, 30);
  // Port deviation (petz/engine/bugs/original/age-or-fatness-outside-0-to-100-shapes-the-pet.md):
  // bound the signed need before scaling the body.
  const within = Math.max(0, Math.min(200, value));
  return within > high ? 50 - Math.trunc((within - high) / (100 - high) * -50)
    : within < low ? 50 - Math.trunc((low - within) / low * 50) : 50;
}

// XBallz::SetFatness, original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone verified [456f30,456fef), including RET: 191 bytes,
// SHA256 711c85c07fd00ce9c1a875a57bb076866b396cec628ca4991530e62fa52759ae.
// Pins: 456f30=8b8114920000; 456f42=8a442418; 456f48=0f849a000000;
// 456f51=8b8084010000; 456f57=8b500c; 456f5a=8b7008;
// 456f5d=8b8184010000; 456f63=03d6; 456f65=0570d20100;
// 456f6a=899914920000; 456f72=8db118920000; 456f81=892e;
// 456f99=8b9184010000; 456fa4=8b343a; 456fa9=0fafd3;
// 456fae=8bb43a00080000; 456fba=2bd3; 456fbc=0fafd6;
// 456fbf=b81f85eb51; 456fc7=f7ea; 456fc9=c1fa04;
// 456fce=c1e81f; 456fd3=8b84391079ffff; 456fdf=8984391079ffff;
// 456fec=c20800.
//
// getRawFrameNode(actor,key), synchronous with world as receiver, returns LIVE
// XBallz: field9214 previous signed fatness; field9218 signed-i32 offsets.
// OWN field184: field1d270 original offsets, field11904 thin, field12104 fat.
// Separate receiver.fieldc.field184 supplies signed count fields c THEN 8.
// Count sum, products, subtraction and addition wrap i32; /50 truncates to zero.
// No 0..100 clamp: every signed-i32 fatness is supported. Force accepts bool or
// an i32/u32 whose LOW BYTE is tested, only when the previous value is equal.
// Embedded arrays are represented by Array or Int32Array. Source is captured
// before field9214's store; copy destination after it. Adjustment reloads OWN
// params each ball and destination separately for each read/store. Array slots
// are validated only when reached. Nonpositive counts still capture pointers
// and store field9214 but do not dereference those arrays (null is then valid).
// Aliases and partial writes are intentional; no snapshots, cleanup or locks.
export function createNativeFatnessOffsets(actor, world) {
  const fail = message => { throw new Error(`Native fatness offsets ${message}.`); };
  const integer = (value, name, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > high) fail(`requires signed ${name}`);
    return value | 0;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const indexed = (array, index, name) => {
    if ((!Array.isArray(array) && !(array instanceof Int32Array)) || index >= array.length) {
      fail(`requires signed-i32 ${name}[${index}]`);
    }
    return array;
  };
  const read = (array, index, name) => integer(indexed(array, index, name)[index], `${name}[${index}]`);

  function setFatness(nodeKey, value, force = false) {
    if (typeof world?.getRawFrameNode !== "function") fail("requires getRawFrameNode");
    const result = world.getRawFrameNode(actor, nodeKey);
    if (result && typeof result.then === "function") fail("requires synchronous getRawFrameNode");
    const node = object(result, "receiver");
    const previous = integer(node.field9214, "field9214");
    value = integer(value, "fatness");
    if (value === previous) {
      const byte = typeof force === "boolean" ? Number(force) : integer(force, "force byte", 0xffffffff) & 0xff;
      if (byte === 0) return;
    }
    const counts = object(object(node.fieldc, "receiver.fieldc").field184, "owner.field184");
    const extra = integer(counts.fieldc, "count fieldc");
    const base = integer(counts.field8, "count field8");
    const originals = node.field184?.field1d270;
    const count = (extra + base) | 0;
    node.field9214 = value;
    const offsets = node.field9218;
    for (let index = 0; index < count; index++) {
      const original = read(originals, index, "field1d270");
      indexed(offsets, index, "field9218")[index] = original;
    }
    if (value === 50) return;
    for (let index = 0; index < count; index++) {
      const params = object(node.field184, "receiver.field184");
      const name = value < 50 ? "field11904" : "field12104";
      const amount = read(params[name], index, name);
      const product = Math.imul(amount, value < 50 ? value : (100 - value) | 0);
      const quotient = Math.trunc(product / 50);
      const offset = read(node.field9218, index, "field9218");
      indexed(node.field9218, index, "field9218")[index] = (offset + ((amount - quotient) | 0)) | 0;
    }
  }
  return { setFatness };
}
