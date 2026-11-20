import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
// _GetRealData 451ef0..451f73, 131 bytes:
// 55e9a95589872e420f7695cff380e5c816101e6c5336e1065900b35918eda9b2.
// Native pointers are stable node keys. The registry owns the live records.
export function createNativeFrameData(actor, world) {
  const fail = message => { throw new Error(`Native frame data ${message}.`); };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`requires signed ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const value = world[name](actor, ...args);
    if (value && typeof value.then === "function") fail(`requires synchronous ${name}`);
    return value;
  };
  function getRealData(root, frame, required) {
    integer(frame, "frame");
    const visited = new Set();
    let key = root;
    for (;;) {
      if (!(typeof key === "string" && key.length) && !nativeRuntimeMemoryFor(key)) fail("requires a frame-data node key");
      if (visited.has(key) || visited.size >= 4096) fail("requires a bounded ring returning to its root");
      visited.add(key);
      const node = call("getFrameDataNode", key);
      if (!node || typeof node !== "object" || Array.isArray(node)) fail("requires a live frame-data node");
      const first = integer(node.field158, "field158");
      if (frame >= first && frame < ((integer(node.field154, "field154") + first) | 0)) return key;
      key = node.field4;
      if (key === root) break;
    }
    if (typeof required !== "boolean" &&
        (!Number.isInteger(required) || required < 0 || required > 255)) fail("requires a missing-frame policy byte");
    if (!required) return null;
    const globals = call("getFrameDataErrorState");
    if (!globals || typeof globals !== "object" || Array.isArray(globals)) fail("requires native error globals");
    globals.parameter = String(frame);
    globals.code = 0x24;
    const error = new Error(`Native frame data frame ${frame} is absent (XApex error 0x24).`);
    error.nativeCode = integer(globals.code, "native error code");
    throw error;
  }
  return { getRealData };
}
