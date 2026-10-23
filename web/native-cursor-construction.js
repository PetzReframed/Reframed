import { createNativeActorStorage, createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeAlpoConstruction } from './native-alpo-construction.js';

// Cursor4ba5c0..4ba689, virtual-base-owning specialization. Construction does
// not run cursor Init4ba6d0 or publish the global singleton4ba5b0.
const table = address => Object.freeze({ address });
export const NATIVE_CURSOR_TABLES = Object.freeze({ root: table(0x5b64c8),
  update: table(0x5b6494), member: table(0x5b6484), head: table(0x5b6474),
  vb: Object.freeze({ address: 0x5b67b8, field0: -0x130, field4: 0x3ba0 }),
  updateVb: Object.freeze({ address: 0x5b67b0, field0: -4, field4: 0x89c }) });
export function constructNativeCursor(memory, allocation, world) {
  if (memory.bytes(allocation).length !== 0x3cdc) throw new Error('Native cursor requires 0x3cdc-byte allocation.');
  const actor = createNativeActorStorage(memory, allocation, 'alpo'), s = actor.execution;
  const views = createNativeHeapRecordViews(memory, allocation);
  for (const offset of [0x3cd0, 0x3cd4, 0x3cd8]) views.pointers.add(offset);
  const head = views.record(0x3cd0, 12);
  Object.defineProperty(s, 'field3cd0', { value: head, configurable: true });
  s.field130 = NATIVE_CURSOR_TABLES.vb; s.field3434 = NATIVE_CURSOR_TABLES.updateVb;
  head.field8 = head; head.field4 = head; head.field0 = table(0x5a76d0);
  createNativeAlpoConstruction(actor, world).construct(0);
  s.field0 = NATIVE_CURSOR_TABLES.root; s.field3430.field0 = NATIVE_CURSOR_TABLES.update;
  s.field364c.field0 = NATIVE_CURSOR_TABLES.member; head.field0 = NATIVE_CURSOR_TABLES.head;
  for (const offset of [0x3665, 0x3667, 0x3668, 0x3669, 0x366a]) s[`flag${offset.toString(16)}`] = 0;
  return actor;
}
