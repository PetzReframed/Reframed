import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { createNativeHeapRecordViews } from "./native-actor-storage.js";

// Byte projections of GoalManager 51b170, EmotionManager 4ff2c0,
// StochasticsManager 5779f0, InteractionToken 519270, PlanToken 519a30,
// and GoalToken 51a2f0. These install no constructor values.
const managers = new WeakSet(), arrays = new WeakMap();
function token(views, offset, kind) {
  const { record, embed, pointers } = views;
  const size = kind === "goal" ? 0x140 : kind === "plan" ? 0xf4 : 0x30;
  const result = record(offset, size);
  pointers.add(offset);
  for (const relative of kind === "plan" ? [8, 0x18, 0xc0, 0xd0, 0xe4] : [8, 0x18]) {
    const ref = record(offset + relative, 16);
    for (const field of [0, 4, 8, 12]) pointers.add(offset + relative + field);
    embed(result, `field${relative.toString(16)}`, ref);
  }
  if (kind === "goal") embed(result, "field40", token(views, offset + 0x40, "plan"));
  return result;
}
export function nativePetTokenArray(allocation, kind) {
  if (kind !== "goal" && kind !== "emotion") throw new Error("Native pet token storage requires goal or emotion kind.");
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation;
  if (arrays.has(allocation)) return arrays.get(allocation);
  const views = createNativeHeapRecordViews(memory, allocation);
  const stride = kind === "goal" ? 0x140 : 0x30;
  if (views.backing.length % stride) throw new Error("Native pet token storage requires whole records.");
  const result = Array.from({ length: views.backing.length / stride }, (_, i) => token(views, i * stride, kind));
  Object.defineProperty(result, "backing", { value: views.backing });
  memory.bindView(result, allocation); arrays.set(allocation, result);
  return result;
}
export function bindNativePetManagerStorage(allocation, kind) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory || managers.has(allocation)) return allocation;
  const views = createNativeHeapRecordViews(memory, allocation);
  const size = { goal: 0x174, emotion: 0x18, stochastic: 0x10, debug: 8 }[kind];
  const record = views.record(0, size);
  const fields = kind === "goal" ? [0,4,8,12,16,20,24,28,0x164,0x168,0x16c,0x170]
    : Array.from({ length: size / 4 }, (_, i) => i * 4);
  for (const offset of fields) {
    const name = `field${offset.toString(16)}`;
    Object.defineProperty(allocation, name, { configurable: true, enumerable: true,
      get: () => record[name], set: value => { record[name] = value; } });
  }
  if (kind === "goal") {
    Object.defineProperty(allocation, "flag20", { configurable: true, enumerable: true,
      get: () => record.flag20, set: value => { record.flag20 = value; } });
    views.embed(allocation, "field24", token(views, 0x24, "goal"));
  }
  managers.add(allocation);
  return allocation;
}
