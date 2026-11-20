// Original 45f310 (382 bytes); main singleton accessor 4783f0 -> global668a80.
// This function does not ShowCursor/hide: its gates retain the previous cursor.
// The live shell is the main singleton: flag28/flag29/flag2b are bytes,
// field2ac={left,top,right,bottom}, field2f8/field2fc are signed client x/y.
// manager.field4 is the disable byte; field120 is the last *applied* frame,
// distinct from the scheduler's field11c (last emitted frame).
export function createNativeCursorFrame(actor, world) {
  const fail = message => { throw new Error(`Native cursor frame requires ${message}.`); };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(name);
    return value;
  };
  const byte = (value, name) => typeof value === "boolean" ? value
    : (integer(value, name) & 255) !== 0;
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const main = () => {
    const value = call("getCursorFrameMainWindow");
    if (value !== null && (!value || typeof value !== "object")) fail("main-window object or null");
    return value;
  };
  const dereference = value => value ?? fail("main-window singleton");

  function applyPettingCursorFrame(manager, frame) {
    if (!manager || typeof manager !== "object") fail("cursor manager");
    if (byte(manager.field4, "manager.field4")) return;
    if (integer(dereference(main()).field274, "main.field274") !== 5) {
      if (!byte(dereference(main()).flag28, "main.flag28")) return;
      if (byte(dereference(main()).flag29, "main.flag29")) return;
    }
    if (main() === null) return;
    integer(frame, "signed frame");
    if (frame === integer(manager.field120, "manager.field120")) return;
    if (main() !== null && byte(dereference(main()).flag2b, "main.flag2b")) return;
    const systemIds = [32512, 32514, 32644, 32645, 32642, 32643];
    const resource = frame >= -100 && frame <= -95
      ? call("loadSystemCursorResource", systemIds[frame + 100])
      : call("loadOriginalCursorResource", (frame + 1000) & 0xffff);
    if (!resource) fail(`loaded cursor resource for frame ${frame}`);
    call("setCursorWindowClass", dereference(main()), resource);
    const rect = dereference(main()).field2ac;
    const shell = dereference(main());
    if (!rect) fail("main client rectangle");
    const x = integer(shell.field2f8, "main.field2f8");
    if (x < integer(rect.left, "rect.left") || x >= integer(rect.right, "rect.right")) return;
    const y = integer(shell.field2fc, "main.field2fc");
    if (y < integer(rect.top, "rect.top") || y >= integer(rect.bottom, "rect.bottom")) return;
    const window = dereference(main());
    window.field53c = resource;
    call("setCursorWindowHandle", window, resource);
    manager.field120 = frame;
    if (integer(dereference(main()).field274, "main.field274") === 5) {
      call("refreshCursorScreenPosition", dereference(main()));
    }
  }

  return { applyPettingCursorFrame };
}

const ORIGINAL_SHA256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab";

// Load PNGs before the synchronous native tick. DOM load events work on
// WebKit even when Image.decode() rejects a displayable image.
export async function loadOriginalCursorFrames({
  manifestUrl = "/api/ui/cursor",
  imageUrl = frame => `/api/ui/cursor/${frame}`,
  fetchImpl = globalThis.fetch,
  ImageClass = globalThis.Image,
  view = globalThis,
  timeoutMs = 5000,
} = {}) {
  const response = await fetchImpl(manifestUrl);
  if (!response.ok) throw new Error(`Original cursor manifest HTTP ${response.status}`);
  const manifest = await response.json();
  if (manifest.format !== "petz-native-cursor-v1" || manifest.sourceSha256 !== ORIGINAL_SHA256 ||
      !Array.isArray(manifest.frames) || manifest.frames.length !== 98) {
    throw new Error("Invalid original cursor manifest/source");
  }
  const resources = new Map();
  // Validate every record before starting image loads.
  for (const frame of manifest.frames) {
    if (!Number.isInteger(frame.frame) || frame.frame < 0 || frame.groupId !== frame.frame + 1000 ||
        resources.has(frame.groupId) || frame.width !== 32 || frame.height !== 32 ||
        frame.inversionPixels !== 0 || !Number.isInteger(frame.hotspotX) ||
        !Number.isInteger(frame.hotspotY) || frame.hotspotX < 0 || frame.hotspotX >= 32 ||
        frame.hotspotY < 0 || frame.hotspotY >= 32) {
      throw new Error("Invalid or unsupported original cursor frame/hotspot/inversion");
    }
    resources.set(frame.groupId, Object.freeze({ ...frame, image: null, url: null }));
  }
  if (view.matchMedia?.("(any-pointer: coarse)")?.matches && !view.matchMedia("(any-pointer: fine)")?.matches) return resources;
  const pending = new Set();
  let next = 0;
  function stop() {
    next = manifest.frames.length;
    for (const finish of pending) finish(false);
  }
  const deadline = setTimeout(stop, timeoutMs);
  async function loadFrames() {
    while (next < manifest.frames.length) {
      const frame = manifest.frames[next++], url = imageUrl(frame.frame);
      let image;
      try { image = new ImageClass(); } catch { continue; }
      const loaded = await new Promise(resolve => {
        const events = "onload" in image;
        const finish = ok => {
          if (!pending.delete(finish)) return;
          if (events) image.onload = image.onerror = null;
          resolve(ok);
        };
        const ready = () => finish(true), failed = () => finish(false);
        pending.add(finish);
        try {
          if (events) { image.onload = ready; image.onerror = failed; }
          image.src = url;
          if (image.complete && image.naturalWidth > 0) ready();
          else if (!events) Promise.resolve(image.decode()).then(ready, failed);
        } catch { failed(); }
      });
      if (!loaded && !(image.complete && image.naturalWidth === frame.width && image.naturalHeight === frame.height)) continue;
      if (image.naturalWidth !== frame.width || image.naturalHeight !== frame.height) {
        throw new Error(`Original cursor frame ${frame.frame} has incorrect image dimensions`);
      }
      if (image.complete) resources.set(frame.groupId, Object.freeze({ ...frame, image, url: image.src }));
    }
  }
  try { await Promise.all(Array.from({ length: 4 }, loadFrames)); }
  finally { clearTimeout(deadline); stop(); }
  return resources;
}

// CSS delivers original images with their hotspots. When a group has no
// displayable image, its native handle displays the system arrow.
// The cursor goes on the main window's client element (clientElement(main), the
// HWND at main +540): SetClassLong(GCL_HCURSOR) makes it the class cursor that
// DefWindowProc's WM_SETCURSOR shows on every move over the client area, so CSS
// on that element shows it whenever the pointer is over the game, pressed or not.
// pull (port addition): the pulled pointer of browser-application-input-platform.js, {container, cursorPull,
// watchPull}. While it reports a pull (SetCursorPos put the game's view of the pointer away from the real one), the
// client shows no cursor and the current original image is drawn instead by an element in the container, whose
// data-dx and data-dy are its corner from the real pointer: the page keeps it there (browser-cursor-pull.js), so the
// hand is where the game sees the pointer and moves with the mouse. A system cursor stays on the client.
export function createBrowserCursorFrameHost({ clientElement, resources, getMainWindow, pull = null }) {
  if (typeof clientElement !== "function" || !(resources instanceof Map) || typeof getMainWindow !== "function") {
    throw new Error("Browser cursor delivery requires a client-element reader, loaded resources and main-window reader");
  }
  const arrow=Object.freeze({systemId:32512,cursor:'default'}),wait=Object.freeze({systemId:32514,cursor:'wait'}); //IDC_ARROW, IDC_WAIT (the closet's LoadClotData shows the hourglass)
  // Once Close has destroyed the main window (its client element is gone),
  // SetClassLong/SetCursor have no window to change, as Win32 calls on a
  // destroyed HWND fail without effect: ~XCursor's arrow (45eaf0) is dropped.
  let shown = null, image = null, imageUrl = null, drawn = false;
  const apply = (main, resource) => {
    const system = resource===arrow||resource===wait;
    if (!system && (!resource || resources.get(resource.groupId) !== resource || (resource.image !== null &&
        (!resource.image?.complete || resource.image.naturalWidth !== 32 || resource.image.naturalHeight !== 32)))) {
      throw new Error("Original cursor resource is missing or not decoded");
    }
    shown = { main, resource: resource.image === null ? arrow : resource }; show();
  };
  function show() {
    const { main, resource } = shown, element = clientElement(main);
    if (!element) return;
    const system = resource===arrow||resource===wait, offset = system ? null : pull?.cursorPull() ?? null;
    if (offset) {
      if (!image) {
        image = pull.container.ownerDocument.createElement("img"); image.alt = ""; image.draggable = false; image.hidden = true;
        image.setAttribute("aria-hidden", "true"); image.dataset.cursorPull = "true";
        Object.assign(image.style, { position: "absolute", left: "0", top: "0", width: "32px", height: "32px", pointerEvents: "none", zIndex: "2147483647" });
        pull.container.append(image);
      }
      if (imageUrl !== resource.url) { image.src = resource.url; imageUrl = resource.url; }
      image.dataset.dx = String(offset.x - resource.hotspotX); image.dataset.dy = String(offset.y - resource.hotspotY);
      if (!drawn) { element.style.cursor = "none"; image.hidden = false; drawn = true; }
      return;
    }
    if (drawn) { image.hidden = true; drawn = false; }
    if(system){element.style.cursor=resource.cursor;if(element.style.cursor!==resource.cursor)throw new Error('Browser rejected system cursor');return;}
    // CSS can silently ignore an unsupported URL declaration, leaving the
    // previous valid cursor in place. Give that case a visible system cursor.
    element.style.cursor = "default";
    try {
      element.style.cursor = `url(${JSON.stringify(resource.url)}) ${resource.hotspotX} ${resource.hotspotY}, auto`;
      if (!element.style.cursor.startsWith("url(")) element.style.cursor = "default";
    } catch { element.style.cursor = "default"; }
  }
  pull?.watchPull(() => { if (shown) show(); });
  return {
    getCursorFrameMainWindow: actor => getMainWindow(actor),
    loadOriginalCursorResource(_actor, groupId) {
      const resource = resources.get(groupId);
      if (!resource) throw new Error(`Missing original cursor group ${groupId}`);
      return resource;
    },
    loadSystemCursorResource(_actor, id) {
      if(id===32512)return arrow;
      if(id===32514)return wait;
      throw new Error(`Unsupported Win32 system cursor resource ${id}`);
    },
    setCursorWindowClass(_actor, main, resource) { apply(main, resource); },
    setCursorWindowHandle(_actor, main, resource) { apply(main, resource); },
    refreshCursorScreenPosition() {
      throw new Error("Unsupported native mode-5 GetCursorPos/SetCursorPos refresh: browsers cannot warp the OS pointer");
    },
  };
}
