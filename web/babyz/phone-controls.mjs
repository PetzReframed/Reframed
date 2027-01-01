// Shared Petz-level phone and touch controls for Babyz Reframed:
// - Outside-room touch bar (createBrowserMobileControls) below the room in portrait or in a 148px side column in landscape
// - One-shot Lift / right-click gesture + 500ms still-finger hold-to-lift / right-tap
// - Scale to Screen / Native Room toggle (babyz:phone-room-view)
// - 100%..400% zoom buttons + two-finger pinch-to-zoom & pan + edge auto-pan while carrying a baby or toy
// - Contextual cross D-pad for the Red Toy Car
// - 44px Backup & Full screen icons ([data-mobile-files]) and Debug Options touch-bar visibility override
import {BROWSER_BACK_UP_NOW} from "../shared/browser-back-up-now.js";
import {createBrowserMobileControls} from "../shared/browser-mobile-controls.js";
import {BROWSER_TOUCH_COLUMN, browserMobilePlacement, browserMobileViewport} from "../shared/browser-mobile-layout.js";
import {createBrowserPhoneView} from "../shared/browser-phone-view.js";

export const BABYZ_PHONE_VIEW_KEY = "babyz:phone-room-view";
export const BABYZ_TOUCH_HOLD_MS = 500;
const TAP_SLOP = 10;
const PINCH_THRESHOLD = 12;
const PAN_THRESHOLD = 10;
const EDGE = 28;
const EDGE_STEP = 8;

function roomLogicalSize(house) {
  const style = house?.getAttribute?.("style") ?? "";
  const w = Number(/--room-w:\s*(\d+)/.exec(style)?.[1]) || 1024;
  const h = Number(/--room-h:\s*(\d+)/.exec(style)?.[1]) || 768;
  return {width: w, height: h};
}

function activeRoomViewport(house) {
  return house?.querySelector?.("section.house-room:not([hidden]) .room-viewport") ?? null;
}

function activeScene(house) {
  return activeRoomViewport(house)?.querySelector?.(".scene") ?? null;
}

export function bindBabyzPhoneControls(doc, {
  view = doc?.defaultView ?? globalThis,
  storage = null,
} = {}) {
  const house = doc?.getElementById?.("babyz-house");
  if (!house || doc.babyzPhoneControls) return doc?.babyzPhoneControls ?? null;

  const logical = roomLogicalSize(house);
  const phoneView = createBrowserPhoneView({storage, key: BABYZ_PHONE_VIEW_KEY});
  const touchBar = doc.createElement("div");
  touchBar.id = "babyz-touch-bar";
  touchBar.dataset.touchBar = "true";
  Object.assign(touchBar.style, {
    boxSizing: "border-box",
    flex: "none",
    maxWidth: "100%",
    padding: "8px",
  });
  house.after?.(touchBar);

  let zoom = 1;
  let phoneActive = false;
  let sideColumn = false;
  let forcedVisible = null;
  let lastView = null;
  const toolbar = doc.getElementById("house-toolbar");

  let mobile = null;
  mobile = createBrowserMobileControls({
    container: house,
    controls: touchBar,
    onRoomMode: mode => phoneView.set(mode),
    onZoomLevel: level => {
      zoom = Math.max(1, Math.min(4, Number(level) || 1));
      refreshLayout();
    },
    onBackUp: () => {
      const btn = doc.getElementById("house-backup-now") ?? doc.getElementById("babyz-back-up");
      if (btn && !btn.disabled) btn.click();
    },
    onArrow: (code, held) => {
      doc.babyzSetTouchCarArrow?.(code, held);
    },
    onChange: () => {
      if (!mobile) return;
      syncFileIcons();
      refreshLayout();
    },
  });

  mobile.setArrows(Boolean(doc.babyzToyCarShown));
  doc.addEventListener("babyz-toy-car-visibility", event => {
    mobile?.setArrows(Boolean(event.detail?.shown));
  });

  function syncFileIcons() {
    if (!mobile?.backUp) return;
    const source = doc.getElementById("house-backup-now") ?? doc.getElementById("babyz-back-up");
    const showBackUp = Boolean(phoneActive && source && !source.hidden);
    mobile.backUp.dataset.portCommand = BROWSER_BACK_UP_NOW.kind;
    mobile.backUp.hidden = !showBackUp;
    mobile.backUp.style.display = showBackUp ? "" : "none";
    if (source) {
      mobile.backUp.disabled = Boolean(source.disabled);
      const label = source.getAttribute?.("aria-label") || source.title || "Download a backup of your Babyz";
      mobile.backUp.title = label;
      mobile.backUp.setAttribute?.("aria-label", label);
      mobile.backUp.setAttribute?.("aria-busy", source.getAttribute?.("aria-busy") ?? "false");
    }
    mobile.showFiles();
    for (const icon of toolbar?.querySelectorAll?.(":scope > button[data-port-command]") ?? []) {
      icon.style.display = phoneActive ? "none" : "";
    }
  }

  function clearAllRoomStyles() {
    for (const vp of house.querySelectorAll?.(".room-viewport") ?? []) {
      Object.assign(vp.style, {
        width: "",
        height: "",
        maxWidth: "",
        overflow: "",
      });
      vp.scrollLeft = 0;
      vp.scrollTop = 0;
      const sc = vp.querySelector?.(".scene");
      if (sc) {
        Object.assign(sc.style, {
          width: "",
          height: "",
          marginLeft: "",
          marginTop: "",
        });
      }
    }
  }

  function refreshLayout() {
    const vp = browserMobileViewport(view);
    const width = Math.max(240, Number(vp.width) || 1024);
    const height = Math.max(200, Number(vp.height) || 768);
    const nextPhone = Boolean(mobile.visible && (forcedVisible === true || width < 1056));
    if (!nextPhone) {
      if (phoneActive) {
        phoneActive = false;
        sideColumn = false;
        zoom = 1;
        lastView = null;
        doc.body?.removeAttribute?.("data-babyz-phone");
        doc.body?.removeAttribute?.("data-babyz-phone-side");
        Object.assign(house.style, {flex: "", minWidth: "", width: "", margin: ""});
        clearAllRoomStyles();
      }
      touchBar.hidden = !mobile.visible;
      touchBar.style.display = mobile.visible ? "flex" : "none";
      mobile.setPhoneView(null);
      syncFileIcons();
      return;
    }

    phoneActive = true;
    touchBar.hidden = false;
    touchBar.style.display = "flex";
    doc.body?.setAttribute?.("data-babyz-phone", "true");

    const barHidden = house.hasAttribute("data-toolbar-hidden");
    const measuredToolbarH = toolbar?.offsetHeight || 0;
    const toolbarH = barHidden
      ? 0
      : (measuredToolbarH > 0 ? Math.ceil(toolbar?.getBoundingClientRect?.().height || measuredToolbarH) : 22);
    const placement = browserMobilePlacement(width, Math.max(120, height - toolbarH), {
      bar: true,
      shownHeight: logical.height,
      stageWidth: logical.width,
    });
    sideColumn = Boolean(placement.side);
    if (sideColumn) {
      doc.body?.setAttribute?.("data-babyz-phone-side", "true");
      Object.assign(touchBar.style, {
        width: `${BROWSER_TOUCH_COLUMN}px`,
        maxHeight: "100dvh",
        padding: "6px 3px",
        overflowX: "hidden",
        overflowY: "auto",
      });
    } else {
      doc.body?.removeAttribute?.("data-babyz-phone-side");
      Object.assign(touchBar.style, {
        width: "100%",
        maxHeight: "34dvh",
        padding: "8px",
        overflowX: "hidden",
        overflowY: "auto",
      });
    }

    const measuredBarH = touchBar.offsetHeight || 0;
    const rawBarH = measuredBarH > 0
      ? Math.ceil(touchBar.getBoundingClientRect?.().height || measuredBarH)
      : 64;
    const touchBarH = sideColumn ? 0 : Math.min(Math.round(height * 0.34), rawBarH);
    const availW = Math.max(120, sideColumn ? width - BROWSER_TOUCH_COLUMN : width);
    const availH = Math.max(120, height - toolbarH - touchBarH);

    const mode = phoneView.mode;
    const fitScale = Math.min(availW / logical.width, availH / logical.height);
    const baseW = mode === "native" ? logical.width : logical.width * fitScale;
    const baseH = mode === "native" ? logical.height : logical.height * fitScale;
    const sceneW = Math.max(1, Math.round(baseW * zoom));
    const sceneH = Math.max(1, Math.round(baseH * zoom));
    const boxW = Math.min(availW, sceneW);
    const boxH = Math.min(availH, sceneH);

    Object.assign(house.style, {
      flex: sideColumn ? "1 1 auto" : "0 0 auto",
      minWidth: "0",
      width: `${availW}px`,
      margin: "0",
    });

    const roomVp = activeRoomViewport(house);
    const sc = roomVp?.querySelector?.(".scene");
    if (roomVp && sc) {
      const prevRatioX = lastView && lastView.sceneW > 0
        ? (roomVp.scrollLeft + lastView.boxW / 2) / lastView.sceneW
        : 0.5;
      const prevRatioY = lastView && lastView.sceneH > 0
        ? (roomVp.scrollTop + lastView.boxH / 2) / lastView.sceneH
        : 0.5;
      Object.assign(roomVp.style, {
        width: `${boxW}px`,
        height: `${boxH}px`,
        maxWidth: "none",
        overflow: "hidden",
        marginInline: "auto",
      });
      Object.assign(sc.style, {
        width: `${sceneW}px`,
        height: `${sceneH}px`,
      });
      roomVp.scrollLeft = Math.max(0, Math.min(sceneW - boxW, Math.round(prevRatioX * sceneW - boxW / 2)));
      roomVp.scrollTop = Math.max(0, Math.min(sceneH - boxH, Math.round(prevRatioY * sceneH - boxH / 2)));
      lastView = {sceneW, sceneH, boxW, boxH};
    }

    mobile.setPhoneView({mode, room: true, zoom});
    syncFileIcons();
  }

  // Capture-phase Lift / right-click & 500ms still-finger hold-to-lift / right-tap
  let holdTimer = null;
  let holdState = null;
  const clearHold = () => {
    if (holdTimer !== null) {
      view?.clearTimeout?.(holdTimer);
      holdTimer = null;
    }
    holdState = null;
  };

  // Multi-touch pinch-to-zoom, two-finger pan, and carry edge-panning
  const fingers = new Map();
  let pinchGesture = null;
  let edgeTimer = null;
  const stopEdge = () => {
    if (edgeTimer !== null) {
      view?.clearInterval?.(edgeTimer);
      edgeTimer = null;
    }
  };

  const span = () => {
    const [a, b] = [...fingers.values()];
    return {
      distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  };

  const isScrollableView = () => {
    const roomVp = activeRoomViewport(house);
    if (!roomVp || !phoneActive) return false;
    return roomVp.scrollWidth > roomVp.clientWidth + 1 || roomVp.scrollHeight > roomVp.clientHeight + 1;
  };

  const handCarrying = () => {
    const sc = activeScene(house);
    return Boolean(sc?.dataset?.heldToy || sc?.querySelector?.('[data-held="true"]'));
  };

  function updateEdgePan() {
    if (!phoneActive || fingers.size !== 1 || pinchGesture || !isScrollableView() || !handCarrying()) {
      stopEdge();
      return;
    }
    const finger = fingers.values().next().value;
    const roomVp = activeRoomViewport(house);
    const r = roomVp?.getBoundingClientRect?.();
    if (!r?.width || !r?.height) {
      stopEdge();
      return;
    }
    const dx = finger.x < r.left + EDGE ? -EDGE_STEP : finger.x > r.right - EDGE ? EDGE_STEP : 0;
    const dy = finger.y < r.top + EDGE ? -EDGE_STEP : finger.y > r.bottom - EDGE ? EDGE_STEP : 0;
    if (!dx && !dy) {
      stopEdge();
      return;
    }
    if (edgeTimer === null && typeof view?.setInterval === "function") {
      edgeTimer = view.setInterval(() => {
        if (!phoneActive || fingers.size !== 1 || pinchGesture || !handCarrying()) {
          stopEdge();
          return;
        }
        const f = fingers.values().next().value;
        const vpEl = activeRoomViewport(house);
        const rect = vpEl?.getBoundingClientRect?.();
        if (!f || !vpEl || !rect) return;
        const sx = f.x < rect.left + EDGE ? -EDGE_STEP : f.x > rect.right - EDGE ? EDGE_STEP : 0;
        const sy = f.y < rect.top + EDGE ? -EDGE_STEP : f.y > rect.bottom - EDGE ? EDGE_STEP : 0;
        if (!sx && !sy) {
          stopEdge();
          return;
        }
        vpEl.scrollLeft = Math.max(0, vpEl.scrollLeft + sx);
        vpEl.scrollTop = Math.max(0, vpEl.scrollTop + sy);
      }, 30);
    }
  }

  function triggerStillHoldLift(info) {
    const sc = activeScene(house);
    if (!sc || sc.inert || doc.querySelector?.("dialog:modal")) return;
    // Never interrupt an already held toy or already lifted baby!
    if (sc.dataset?.heldToy || sc.querySelector?.('[data-held="true"]')) return;
    const PointerCtor = view?.PointerEvent ?? view?.MouseEvent ?? Event;
    // Release any standing-support trackHand first, then deliver a right-tap press at the held finger!
    const up = new PointerCtor("pointerup", {
      bubbles: true,
      cancelable: true,
      pointerId: info.pointerId,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      buttons: 0,
      clientX: info.x,
      clientY: info.y,
    });
    info.target.dispatchEvent?.(up);
    const down = new PointerCtor("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: info.pointerId,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      buttons: 1,
      clientX: info.x,
      clientY: info.y,
    });
    down.babyzRightTap = true;
    down.babyzSyntheticHold = true;
    info.target.dispatchEvent?.(down);
    if (down.target?.matches?.("button[data-picture-frame]")) {
      const click = new PointerCtor("click", {
        bubbles: true,
        cancelable: true,
        clientX: info.x,
        clientY: info.y,
      });
      click.babyzRightTap = true;
      info.target.dispatchEvent?.(click);
    }
  }

  const onCaptureDown = event => {
    if (event.babyzSyntheticHold) return;
    const sc = activeScene(house);
    const inActiveScene = Boolean(sc && sc.contains?.(event.target) && !event.target.closest?.("#house-controls"));
    if (event.isPrimary && event.button === 0 && inActiveScene && house.getAttribute("data-touch-mode") === "lift") {
      event.babyzRightTap = true;
    }
    if (event.pointerType !== "touch") return;

    // Allow second-finger camera shutter tap while holding a baby or toy!
    const isCameraTap = event.target?.id === "house-camera-button" && handCarrying();
    if (inActiveScene && !isCameraTap) {
      fingers.set(event.pointerId, {x: event.clientX, y: event.clientY});
      if (fingers.size >= 2 && phoneActive) {
        clearHold();
        stopEdge();
        const s = span();
        pinchGesture = {
          active: false,
          startDist: s.distance,
          startX: s.x,
          startY: s.y,
          lastX: s.x,
          lastY: s.y,
          startZoom: zoom,
        };
      } else if (fingers.size === 1 && event.isPrimary && !event.babyzRightTap &&
                 !event.target.closest?.("input,select,textarea,.closet-controls,[data-closet-search-panel]")) {
        clearHold();
        const info = {
          pointerId: event.pointerId,
          target: event.target,
          x: event.clientX,
          y: event.clientY,
        };
        holdState = info;
        if (typeof view?.setTimeout === "function") {
          holdTimer = view.setTimeout(() => {
            holdTimer = null;
            if (holdState !== info || fingers.size !== 1 || pinchGesture) return;
            holdState = null;
            triggerStillHoldLift(info);
          }, BABYZ_TOUCH_HOLD_MS);
        }
      }
    }
  };

  const onCaptureMove = event => {
    if (event.pointerType !== "touch") return;
    if (holdState && holdState.pointerId === event.pointerId) {
      if (Math.hypot(event.clientX - holdState.x, event.clientY - holdState.y) > TAP_SLOP) {
        clearHold();
      }
    }
    if (!fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    if (fingers.size === 1 && !pinchGesture) {
      updateEdgePan();
      return;
    }
    if (!phoneActive || fingers.size < 2 || !pinchGesture) return;
    const s = span();
    const pinchDelta = Math.abs(s.distance - pinchGesture.startDist);
    const panDelta = Math.hypot(s.x - pinchGesture.startX, s.y - pinchGesture.startY);
    if (!pinchGesture.active && (pinchDelta > PINCH_THRESHOLD || (isScrollableView() && panDelta > PAN_THRESHOLD))) {
      pinchGesture.active = true;
      clearHold();
      const sc = activeScene(house);
      for (const id of fingers.keys()) {
        const cancelEv = new Event("pointercancel", {bubbles: true});
        cancelEv.pointerId = id;
        cancelEv.pointerType = "touch";
        cancelEv.isPrimary = true;
        cancelEv.viewGesture = true;
        sc?.dispatchEvent?.(cancelEv);
        doc.dispatchEvent?.(cancelEv);
      }
    }
    if (!pinchGesture.active) return;
    event.preventDefault?.();
    event.stopImmediatePropagation?.();
    const nextZoom = Math.max(1, Math.min(4, Number((pinchGesture.startZoom * s.distance / pinchGesture.startDist).toFixed(3))));
    const dx = s.x - pinchGesture.lastX;
    const dy = s.y - pinchGesture.lastY;
    pinchGesture.lastX = s.x;
    pinchGesture.lastY = s.y;
    if (Math.abs(nextZoom - zoom) >= 0.01) {
      zoom = nextZoom;
      refreshLayout();
    }
    const roomVp = activeRoomViewport(house);
    if (roomVp) {
      roomVp.scrollLeft = Math.max(0, roomVp.scrollLeft - dx);
      roomVp.scrollTop = Math.max(0, roomVp.scrollTop - dy);
    }
  };

  const onCaptureEnd = event => {
    if (event.pointerType !== "touch") return;
    if (holdState?.pointerId === event.pointerId) clearHold();
    if (!fingers.has(event.pointerId)) return;
    const wasPinch = Boolean(pinchGesture?.active && !event.viewGesture);
    fingers.delete(event.pointerId);
    if (fingers.size < 2) pinchGesture = null;
    if (fingers.size === 0) stopEdge();
    if (wasPinch) {
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
    }
  };

  doc.addEventListener("pointerdown", onCaptureDown, true);
  doc.addEventListener("pointermove", onCaptureMove, true);
  for (const type of ["pointerup", "pointercancel"]) {
    doc.addEventListener(type, onCaptureEnd, true);
  }

  const unsubscribeView = phoneView.subscribe(() => {
    zoom = 1;
    lastView = null;
    refreshLayout();
  });

  const onRoomSwitch = () => {
    clearHold();
    stopEdge();
    refreshLayout();
  };
  for (const type of ["babyz-room-enter", "babyz-house-visit", "babyz-house-reselect"]) {
    doc.addEventListener(type, onRoomSwitch);
  }
  view?.addEventListener?.("resize", refreshLayout);
  view?.visualViewport?.addEventListener?.("resize", refreshLayout);

  let toolbarObserver = null;
  if (typeof view?.MutationObserver === "function") {
    toolbarObserver = new view.MutationObserver(() => {
      syncFileIcons();
    });
    if (toolbar) {
      toolbarObserver.observe(toolbar, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled", "hidden", "aria-busy", "title"],
      });
    }
    const houseAttrObserver = new view.MutationObserver(() => refreshLayout());
    houseAttrObserver.observe(house, {attributes: true, attributeFilter: ["data-toolbar-hidden"]});
  }

  const touchControlsHook = {
    shown: () => mobile.visible,
    set: value => {
      forcedVisible = value === null ? null : Boolean(value);
      mobile.setVisible(value);
      refreshLayout();
    },
  };
  doc.babyzTouchControls = touchControlsHook;
  refreshLayout();

  const api = {
    mobile,
    phoneView,
    touchBar,
    touchControls: touchControlsHook,
    refresh: refreshLayout,
    get zoom() { return zoom; },
    get active() { return phoneActive; },
    get sideColumn() { return sideColumn; },
    dispose() {
      clearHold();
      stopEdge();
      unsubscribeView();
      toolbarObserver?.disconnect();
      doc.removeEventListener("pointerdown", onCaptureDown, true);
      doc.removeEventListener("pointermove", onCaptureMove, true);
      for (const type of ["pointerup", "pointercancel"]) doc.removeEventListener(type, onCaptureEnd, true);
      for (const type of ["babyz-room-enter", "babyz-house-visit", "babyz-house-reselect"]) {
        doc.removeEventListener(type, onRoomSwitch);
      }
      view?.removeEventListener?.("resize", refreshLayout);
      view?.visualViewport?.removeEventListener?.("resize", refreshLayout);
      for (const icon of toolbar?.querySelectorAll?.(":scope > button[data-port-command]") ?? []) {
        icon.style.display = "";
      }
      doc.body?.removeAttribute?.("data-babyz-phone");
      doc.body?.removeAttribute?.("data-babyz-phone-side");
      Object.assign(house.style, {flex: "", minWidth: "", width: "", margin: ""});
      clearAllRoomStyles();
      mobile.dispose();
      touchBar.remove();
      delete doc.babyzTouchControls;
      delete doc.babyzPhoneControls;
    },
  };
  doc.babyzPhoneControls = api;
  return api;
}
