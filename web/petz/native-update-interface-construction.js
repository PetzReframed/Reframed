import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from "./native-reference-link.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { createNativeUpdateInterfaceStorage } from "./native-actor-storage.js";

// UpdateInterface4c04d0..4c05da; native exception map599c5d.
// Receiver-relative offsets; derived hosts share the enclosing actor's head.
// resolveHead(receiver,relativeOffset) must return that existing live record.
// Standalone flag1 constructs head+21c, strings only receive their first NUL.
export const NATIVE_UPDATE_INTERFACE_VTABLE = Object.freeze({ address: 0x5b6930 });
export const NATIVE_UPDATE_INTERFACE_HEAD_VTABLE = Object.freeze({ address: 0x5b6920 });
export const NATIVE_UPDATE_INTERFACE_VBTABLE = Object.freeze({ address: 0x5b6960, field0: -4, field4: 0x218 });
const headTable = Object.freeze({ address: 0x5a76d0 });
const fail = text => { throw new Error(`Native UpdateInterface construction requires ${text}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("receiver/head record");
  return value;
};
export function createNativeUpdateInterfaceConstruction(world, { resolveHead } = {}) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const headAt = (receiver, offset) => {
    if (resolveHead !== undefined) return record(resolveHead(receiver, offset));
    const key = `field${offset.toString(16)}`;
    if (receiver[key] === undefined) receiver[key] = {};
    return record(receiver[key]);
  };
  function construct(receiver, flag) {
    if (receiver instanceof Uint8Array && nativeRuntimeMemoryFor(receiver)) {
      receiver = createNativeUpdateInterfaceStorage(nativeRuntimeMemoryFor(receiver), receiver);
    }
    record(receiver);
    if (!Number.isInteger(flag) || flag < -0x80000000 || flag > 0xffffffff) fail("virtual-base flag DWORD");
    let virtualHead = null;
    if (flag !== 0) {
      receiver.field4 = NATIVE_UPDATE_INTERFACE_VBTABLE;
      virtualHead = headAt(receiver, 0x21c);
      virtualHead.field8 = virtualHead; virtualHead.field4 = virtualHead; virtualHead.field0 = headTable;
    }
    try {
      receiver.field110 = null; receiver.field114 = 0; receiver.field118 = 0;
      const allocation = call("allocateNativePetConstruction", 0);
      if (allocation !== null && (!allocation || typeof allocation !== "object")) fail("allocation object or explicit null");
      receiver.field110 = allocation;
      const base = receiver.field4;
      receiver.field0 = NATIVE_UPDATE_INTERFACE_VTABLE;
      if (!base || typeof base !== "object" || Array.isArray(base)) fail("vbtable");
      const displacement = base.field4;
      if (!Number.isInteger(displacement) || displacement < -0x80000000 || displacement > 0x7fffffff) fail("signed virtual-base displacement");
      headAt(receiver, (displacement + 4) | 0).field0 = NATIVE_UPDATE_INTERFACE_HEAD_VTABLE;
      for (const key of ["field9", "field11c"]) {
        if (receiver[key] === undefined) receiver[key] = new Array(256);
        const bytes = receiver[key];
        if ((!Array.isArray(bytes) && !(bytes instanceof Uint8Array)) || bytes.length < 256) fail("256-byte string backing");
        bytes[0] = 0;
      }
      receiver.flag8 = 0; receiver.flag109 = 0; receiver.flag10a = 0;
      receiver.field10c = 0; receiver.field114 = 0;
      return receiver;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode) && virtualHead) {
        virtualHead.field0 = headTable;
        while (virtualHead.field4 !== virtualHead) {
          const reference = record(virtualHead.field4);
          call("unlinkReferenceLink", reference, reference.field0);
        }
        virtualHead.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
        createNativeReferenceLink(world).detach(virtualHead);
      }
      throw error;
    }
  }
  return { construct };
}
