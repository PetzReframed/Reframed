import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { NATIVE_DOWNLOAD_AREA_TABLES, isNativeAdoptionAreaTable } from './native-download-area-construction.js';

// Area maximum4ae6e0, minimum4ae660/4ad490 and saved rectangle4aeb10.
// Registry477e40 and GetSystemMetrics remain explicit platform operations.
export function createNativeAreaInitialization(world) {
  const fail = detail => { throw new Error(`Native Area initialization requires ${detail}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value?.then) fail(`synchronous ${name}`); return value;
  };
  const shell = () => call('getScriptCallbackGlobals');
  const metric = index => call('getNativeAreaSystemMetric', index) | 0;
  const half = value => ((value - (value >> 31)) | 0) >> 1;
  const center = (left, right) => half((left + right) | 0);
  function maximum(area, width, height) {
    let host = shell(); const availableWidth = (host.field2a4 - host.field29c) | 0;
    const maxWidth = (Math.imul(metric(0x20), 2) + 1024) | 0;
    width.field0 = Math.min(width.field0, Math.min(maxWidth, availableWidth));
    host = shell(); const availableHeight = (host.field2a8 - host.field2a0) | 0;
    const border = metric(0x21), menu = metric(0xf), caption = metric(4);
    const maxHeight = (Math.imul(border, 2) + 768 + menu + caption) | 0;
    height.field0 = Math.min(height.field0, Math.min(maxHeight, availableHeight));
  }
  //4ae7a0..4ae8ee: preserve live Shell reads, strict spare-space tests,
  // and the trailing unused getter when a clamped origin crosses the near edge.
  function maximumPosition(area, x, y, width, height) {
    let h = shell(), far = h.field2a4, near = h.field29c;
    if (((far - width - near) | 0) > 1) {
      h = shell(); far = h.field2a4; near = h.field29c; const span = (far - near) | 0;
      h = shell(); x.field0 = (half((span - width) | 0) + h.field29c) | 0;
    }
    h = shell(); let origin = x.field0; far = h.field2a4;
    if (((origin + width) | 0) > far) {
      h = shell(); x.field0 = (h.field2a4 - width) | 0;
      h = shell(); origin = x.field0; near = h.field29c;
      if (origin < near) { h = shell(); x.field0 = h.field29c; shell(); }
    }
    h = shell(); far = h.field2a8; near = h.field2a0;
    if (((far - near - height) | 0) > 1) {
      h = shell(); far = h.field2a8; near = h.field2a0; const span = (far - near) | 0;
      h = shell(); y.field0 = (half((span - height) | 0) + h.field2a0) | 0;
    }
    h = shell(); origin = y.field0; far = h.field2a8;
    if (((origin + height) | 0) > far) {
      h = shell(); y.field0 = (h.field2a8 - height) | 0;
      h = shell(); origin = y.field0; near = h.field2a0;
      if (origin < near) { h = shell(); y.field0 = h.field2a0; shell(); }
    }
  }
  function minimum(area, width, height) {
    invoke(area, area.field0, 0x50, width, height);
    let host = shell(); width.field0 = Math.min(width.field0, (host.field2a4 - host.field29c) | 0);
    host = shell(); height.field0 = Math.min(height.field0, (host.field2a8 - host.field2a0) | 0);
  }
  function invoke(area, table, slot, ...args) {
    if (world.invokeNativeAreaInitializationVirtual !== undefined) return call('invokeNativeAreaInitializationVirtual', area, table, slot, ...args);
    if (![NATIVE_AREA_TABLES.root, NATIVE_AREA_TABLES.crib, NATIVE_DOWNLOAD_AREA_TABLES.root].includes(table) && !isNativeAdoptionAreaTable(table) && !(isNativeEditorAreaTable(table)||isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))) {
      return call('invokeUnknownNativeAreaInitializationVirtual', area, table, slot, ...args);
    }
    if (slot === 0x60) return maximumPosition(area, ...args);
    if (slot === 0x4c) return maximum(area, ...args);
    if (slot === 0x48) return minimum(area, ...args);
    if (slot === 0x50) { args[0].field0 = 560; args[1].field0 = 440; return; }
    return call('invokeUnknownNativeAreaInitializationVirtual', area, table, slot, ...args);
  }
  function rectangle(area, name, rect) {
    const heap = nativeRuntimeMemoryFor(area); if (!heap) fail('shared Area allocation');
    const supplied = call('getNativeAreaInitializationScratch', area, 0x1c), owner = nativeRuntimeMemoryFor(supplied);
    const owned = owner === null || owner === undefined;
    if (owned && (!(supplied instanceof Uint8Array) || supplied.length < 0x1c)) fail('0x1c automatic bytes');
    if (!owned && (owner !== heap || heap.bytes(supplied).length < 0x1c)) fail('automatic bytes in Area heap');
    const scratch = owned ? heap.registerStackStorage(supplied) : supplied;
    try { const result = rectangleBody(area, name, rect, scratch); if (owned) heap.releaseStackStorage(scratch); return result; }
    catch (error) { if (owned && Number.isInteger(error?.nativeCode)) heap.releaseStackStorage(scratch); throw error; }
  }
  function rectangleBody(area, name, rect, scratch) {
    const heap = nativeRuntimeMemoryFor(area);
    const views = createNativeHeapRecordViews(heap, scratch);
    const minWidth = views.record(0, 4), maxWidth = views.record(4, 4), minHeight = views.record(12, 4), maxHeight = views.record(20, 4);
    maxWidth.field0 = 0x7fffffff; maxHeight.field0 = 0x7fffffff;
    invoke(area, area.field0, 0x4c, maxWidth, maxHeight);
    minWidth.field0 = 0x7fffffff; minHeight.field0 = 0x7fffffff;
    invoke(area, area.field0, 0x48, minWidth, minHeight);
    const loaded = call('loadNativeAreaSavedRectangle', world.global6658d0, name, rect, 20, 3, 0);
    if (!(Number(loaded) & 255)) {
      const host = shell(), ownX = center(rect.field0, rect.field8), ownY = center(rect.field4, rect.fieldc);
      const dx = (center(host.field29c, host.field2a4) - ownX) | 0;
      const dy = (center(host.field2a0, host.field2a8) - ownY) | 0;
      rect.field0 = (rect.field0 + dx) | 0; rect.field4 = (rect.field4 + dy) | 0;
      rect.field8 = (rect.field8 + dx) | 0; rect.fieldc = (rect.fieldc + dy) | 0;
      rect.flag11 = 0; rect.flag10 = 0;
      return rect;
    }
    let size = (rect.field8 - rect.field0) | 0;
    if (size < minWidth.field0) rect.field8 = (rect.field0 + minWidth.field0) | 0;
    else if (size > maxWidth.field0) rect.field8 = (rect.field0 + maxWidth.field0) | 0;
    size = (rect.fieldc - rect.field4) | 0;
    if (size < minHeight.field0) rect.fieldc = (rect.field4 + minHeight.field0) | 0;
    else if (size > maxHeight.field0) rect.fieldc = (rect.field4 + maxHeight.field0) | 0;
    let host = shell();
    if (rect.field0 < host.field29c || rect.field0 > host.field2a4 || rect.field4 < host.field2a0 || rect.field4 > host.field2a8 || rect.field8 < host.field29c || rect.field8 > host.field2a4 || rect.fieldc < host.field2a0 || rect.fieldc > host.field2a8) {
      host = shell();
      const dx = (center(host.field29c, host.field2a4) - center(rect.field0, rect.field8)) | 0;
      const dy = (center(host.field2a0, host.field2a8) - center(rect.field4, rect.fieldc)) | 0;
      rect.field0 = (rect.field0 + dx) | 0; rect.field4 = (rect.field4 + dy) | 0;
      rect.field8 = (rect.field8 + dx) | 0; rect.fieldc = (rect.fieldc + dy) | 0;
    }
    return rect;
  }
  return { maximum, maximumPosition, minimum, rectangle, invoke };
}
