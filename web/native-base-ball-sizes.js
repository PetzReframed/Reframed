// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only project PeFile + Capstone verification, [entry,end), including RET:
// XBallzDataBase::FirstTimeBallMods 450bb0..450cb9 (265 bytes):
// 42400b3a0cfc1625ee350294e4bcbcc76f19e5cbf15a89e2906385195d9cdffa.
// Pins: 450bb0=8b8184010000; 450bc2=8b410c; 450bc5=8b8084010000;
// 450bcb=8bb8f0180100; 450bd1=8b90ec180100; 450bd7=03fa;
// 450bef=8db188010000; 450c02=8b1430; 450c05=8a04d59caa5a00;
// 450c17=0fafd7; 450c1a=f7ea; 450c1c=c1fa05; 450c26=8916;
// 450c28=8b8150010000; 450c3f=8bb8f8180100; 450c45=8b90f4180100;
// 450c7a=83f806; 450c7f=83f807; 450c84=83f804; 450c89=83f805;
// 450c95=0fafd7; 450ca4=8916; 450ca6=8b8150010000; 450cb8=c3.
//
// getRawFrameNode(actor,key) is synchronous and retains world as receiver.
// Its live XBallzDataBase receiver's own field184 is only an opaque null/0 gate.
// Effective params instead come from receiver.fieldc.field184: balance then
// percent, captured together per pass; owner/params/field74 reread per ball.
// field150 is a live signed i32 count. field188 models the embedded signed i32
// BHD size array, captured per active pass, with slots validated only if used.
// Both sums and products wrap i32; signed /100 truncates toward zero.
// No species gate, immutable preview sizing, once guard, locks, or cleanup.
// Repeated direct calls compound; callers own lifetime scheduling. Unsupported
// head-table indices fail at access, preserving preceding writes.
//
// DAT_005aaa98: 21 eight-byte records, flags at +4 (005aaa9c), 168 bytes:
// 5f7e15a0fa9097a974fb7aa29577af3503a50b2bf8c6af86e014f1e1aed64aa6.
// Same verified categories as native-raw-face-head.js.
export const NATIVE_HEAD_FLAGS = Object.freeze([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1]);

export function createNativeBaseBallSizes(actor, world) {
  const fail = message => { throw new Error(`Native base ball sizes ${message}.`); };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`requires signed ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const item = (array, index, name) => {
    if (index < 0) fail(`does not support negative ${name} index ${index}`);
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index >= array.length) fail(`requires ${name}[${index}]`);
    return array[index];
  };
  const params = node => object(object(node.fieldc, "receiver.fieldc").field184, "owner.field184 params");

  function initialize(nodeKey) {
    if (typeof world?.getRawFrameNode !== "function") fail("requires getRawFrameNode");
    const result = world.getRawFrameNode(actor, nodeKey);
    if (result && typeof result.then === "function") fail("requires synchronous getRawFrameNode");
    const node = object(result, "receiver");
    const gate = node.field184;
    if (gate === undefined) fail("requires receiver.field184 gate");
    if (gate === null || gate === 0) return;

    function scalePass(head) {
      const p = params(node);
      const balance = integer(p[head ? "field118f0" : "field118f8"], "balance");
      const percent = integer(p[head ? "field118ec" : "field118f4"], "percent");
      const factor = (balance + percent) | 0;
      if (factor === 100 || integer(node.field150, "field150") <= 0) return;
      const sizes = node.field188;
      let ball = 0;
      do {
        const area = integer(item(params(node).field74, ball, "field74"), "body area");
        const selected = head ? item(NATIVE_HEAD_FLAGS, area, "head flags") !== 0 :
          area === 6 || area === 7 || area === 4 || area === 5;
        if (selected) {
          const size = integer(item(sizes, ball, "field188"), "base ball size");
          sizes[ball] = Math.trunc(Math.imul(size, factor) / 100) | 0;
        }
        const count = integer(node.field150, "field150");
        ball++;
        if (ball >= count) break;
      } while (true);
    }
    scalePass(true);
    scalePass(false);
  }
  return { initialize };
}
