import {createBrowserAdoptionDialogGdi} from '/petz/browser-adoption-dialog-gdi.js';
import {createBrowserIntroDialogPlatform} from '/petz/browser-intro-dialog-platform.js';
import {createBrowserMessagePlatform} from '/petz/browser-message-platform.js';
import {createBrowserSurfacePlatform} from '/petz/browser-surface-platform.js';
import {createBrowserWindowPlatform} from '/petz/browser-window-platform.js';
import {createNativePetzProfile, initializeNativePetzProfileGlobals, NATIVE_PETZ_PROFILE_DIALOG} from '/petz/native-petz-profile.js';
import {createNativeRuntimeMemory} from '/shared/native-runtime-memory.js';

function profileTemplate() {
  const words = [];
  const dword = value => words.push(value & 0xffff, value >>> 16);
  const string = value => words.push(...Array.from(value, c => c.charCodeAt(0)), 0);
  const controls = [
    [1182, 130, 7, 16, 10, 54, 48, ''],
    [1183, 130, 0, 16, 65, 170, 12, ''],
    [1184, 129, 4, 16, 106, 170, 32, ''],
    [1185, 129, 4, 16, 80, 170, 24, ''],
    [1, 128, 1, 94, 149, 42, 15, 'OK'],
    [2, 128, 0, 144, 149, 42, 15, 'Cancel'],
  ];
  dword(0x90c80800);
  dword(0);
  words.push(controls.length, 0, 0, 202, 174, 0, 0);
  string('Petz Profile');
  for (const [id, kind, style, x, y, width, height, title] of controls) {
    if (words.length % 2) words.push(0);
    dword(0x50000000 | style);
    dword(0);
    words.push(x, y, width, height, id, 0xffff, kind);
    string(title);
    words.push(0);
  }
  const raw = new Uint8Array(words.length * 2), view = new DataView(raw.buffer);
  words.forEach((word, index) => view.setUint16(index * 2, word, true));
  return raw;
}

function portraitBitmap(heap, surface) {
  const size = 7, stride = 24;
  const header = heap.registerStackStorage(new Uint8Array(40));
  const pixels = heap.registerStackStorage(new Uint8Array(stride * size));
  const view = new DataView(header.buffer, header.byteOffset, 40);
  view.setUint32(0, 40, true);
  view.setInt32(4, size, true);
  view.setInt32(8, size, true);
  view.setUint16(12, 1, true);
  view.setUint16(14, 24, true);
  // The navy background surrounds eight bright pixels and an enclosed navy detail.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const bright = x >= 2 && x <= 4 && y >= 2 && y <= 4 && (x !== 3 || y !== 3);
      pixels.set(bright ? [32, 96, 224] : [128, 0, 0], y * stride + x * 3);
    }
  }
  const dc = surface.createDisplayContext();
  try {
    return surface.hostServices.createDIBitmap(dc, header, 4, pixels, header, 0);
  } finally {
    surface.hostServices.deleteDC(dc);
    heap.releaseStackStorage(pixels);
    heap.releaseStackStorage(header);
  }
}

export function createPortraitRuntime({container, viewport}) {
  const document = container.ownerDocument;
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const surface = createBrowserSurfacePlatform(heap);
  const messages = createBrowserMessagePlatform(heap, {getCursorPosition: () => ({x: 0, y: 0})});
  const windows = createBrowserWindowPlatform(heap);
  const bitmap = portraitBitmap(heap, surface);
  const picture = heap.registerStaticStorage(new Uint8Array(4));
  const info = heap.registerStaticStorage(new Uint8Array(0x1408));
  const roster = heap.registerStaticStorage(new Uint8Array(16));
  heap.writePointer(picture, 0, bitmap);
  heap.writePointer(info, 0x1404, picture);
  heap.writePointer(roster, 12, info);
  const world = {
    ...heap.hostServices, ...surface.hostServices, ...windows.hostServices,
    global66aa10: roster,
    getNativeRuntimeMemory: () => heap,
    getNativePetzProfileDialogStackBytes: size => new Uint8Array(size),
  };
  initializeNativePetzProfileGlobals(world);
  world.nativeAdoptionDialogGdi = createBrowserAdoptionDialogGdi(world, {surface, document});
  const profile = createNativePetzProfile(world), resource = profileTemplate();
  const dialogs = createBrowserIntroDialogPlatform(heap, {
    container, viewport, surface, messagePlatform: messages, windowPlatform: windows,
    resourceServices: {findResource: (_module, id, type) => id === 183 && type === 5 ? resource : null,
      loadResource: (_module, found) => found, lockResource: found => found, freeResource() {}},
    resolveProcedure: () => (hwnd, message, command) => {
      // Populate only the picture record. All paint work comes from the native Profile procedure.
      if (message === 0xf) return profile.procedure(hwnd, message, command, 0);
      if (message === 0x111) return dialogs.hostServices.endDialog(hwnd, command);
      return 0;
    },
  });
  Object.assign(world, dialogs.hostServices);
  let result;
  return {
    async close() {
      if (await result !== 2) throw Error('Expected the Profile caption to send Cancel');
      const {windows, leases} = surface.displayDiagnostics();
      if (windows || leases || heap.stackDiagnostics().frames) throw Error('Profile paint or window still owned');
      surface.hostServices.deleteObject(bitmap);
      messages.dispose();
      return true;
    },
    initialize() {
      result = dialogs.hostServices.dialogBoxParamA({}, 183, null, NATIVE_PETZ_PROFILE_DIALOG, 0);
      return true;
    },
    gameSpeed: {subscribe() {}},
    snapshot: () => ({state: 'initialized'}),
  };
}
