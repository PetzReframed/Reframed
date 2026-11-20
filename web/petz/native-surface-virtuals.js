import {isNativeEditorDrawPortTable} from './native-editor-area-construction.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeSurfaceFill } from './native-surface-fill.js';

//Actual5aa34c surface slots: bounds+c=469800, origin+20/+24=469840,
//fill+18=43f230. The base XSurface table is abstract at bounds+c.
export function invokeNativeFramePublicationVirtual(world, receiver, table, slot, ...args) {
  const fail = name => { throw new Error(`Native frame virtual requires ${name}.`); };
  const call = (name, ...parameters) => {
    const service = world[name]; if (typeof service !== 'function') fail(name);
    const value = service.call(world, ...parameters); if (value?.then) fail(`synchronous ${name}`); return value;
  };
  if (world.invokeNativeFramePublicationVirtual !== undefined)
    return call('invokeNativeFramePublicationVirtual', receiver, table, slot, ...args);
  if (table?.address !== 0x5aa34c && !isNativeEditorDrawPortTable(table)) fail(`implementation for table ${table?.address?.toString(16)} slot ${slot.toString(16)}`);
  const memory = nativeRuntimeMemoryFor(receiver); if (!memory) fail('shared surface');
  const s = createNativeHeapRecordViews(memory, receiver).record(0, 0x1c);
  if (slot === 0xc) {
    const width = s.field14, height = s.field18, output = args[0];
    output.field0 = 0; output.field4 = 0; output.field8 = width; output.fieldc = height; return output;
  }
  if (slot === 0x20 || slot === 0x24) { s.fieldc = args[0]; s.field10 = args[1]; return; }
  if (slot === 0x18) return world.fillNativeSurface43f230 === undefined
    ? createNativeSurfaceFill(world).fill(receiver, ...args) : call('fillNativeSurface43f230', receiver, ...args);
  fail(`implementation for surface slot ${slot.toString(16)}`);
}
