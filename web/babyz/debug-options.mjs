// Debug Options for Babyz Reframed: simulation Pause / Resume / Step One Tick, runtime
// diagnostics readout and copy, room boundaries & hitboxes overlay, backup reminder trigger,
// and Reset Game (rooms/settings vs full household reset).
import {activeBabyzRoom} from "./scene-options.mjs";
import {houseBabies, resetBabyzRoomsAndSettings, resetBabyzStorage} from "./storage.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const AUTO_START_KEY = "babyz:auto-start";

function parseRect(text) {
  if (typeof text !== "string" || !text) return null;
  const parts = text.split(",").map(Number);
  if (parts.length !== 4 || parts.some(value => !Number.isFinite(value))) return null;
  const [left, top, right, bottom] = parts;
  if (right <= left || bottom <= top) return null;
  return [left, top, right, bottom];
}

function sceneDimensions(scene) {
  const firstSvg = scene?.querySelector?.("svg[viewBox]");
  const vb = firstSvg?.viewBox?.baseVal;
  if (vb?.width > 0 && vb?.height > 0) return [vb.width, vb.height];
  const img = scene?.querySelector?.("img[width][height]");
  const w = Number(img?.getAttribute("width")) || 1024;
  const h = Number(img?.getAttribute("height")) || 768;
  return [w, h];
}

function parseLeadingRect(text) {
  if (typeof text !== "string" || !text) return null;
  const parts = text.split(",").slice(0, 4).map(Number);
  if (parts.length !== 4 || parts.some(value => !Number.isFinite(value))) return null;
  const [left, top, right, bottom] = parts;
  if (right <= left || bottom <= top) return null;
  return [left, top, right, bottom];
}

export function collectGeometryBoxes(scene) {
  const boxes = [];
  const [width, height] = sceneDimensions(scene);
  boxes.push({rect: [1, 1, width - 1, height - 1], color: "#00e5ff", dashed: true, label: "Room"});

  // Room shelves, window sills, stone-wall ledges and tree limbs (ROOM_LEDGES).
  const floorNode = scene?.querySelector?.("[data-room-floors]");
  for (const part of (floorNode?.dataset?.roomLedges ?? "").split(";")) {
    const rect = parseRect(part);
    if (rect) boxes.push({rect, color: "#ff9100", label: "ledge"});
  }

  // Interactive fixtures, furniture, crib, chairs, bathtub, slide, switches and doors.
  for (const attr of ["chairRect", "secondChairRect", "bathtubRect", "cribRect", "tableRect", "couchRect"]) {
    const rect = parseRect(scene?.dataset?.[attr]);
    if (rect) boxes.push({rect, color: "#ffd54f", label: attr.replace(/Rect$/, "")});
  }
  for (const part of (scene?.dataset?.slide ?? "").split(";")) {
    const rect = parseLeadingRect(part);
    if (rect) boxes.push({rect, color: "#ffd54f", label: "slide"});
  }
  const fire = scene?.querySelector?.("#family-room-fire[data-switch]");
  if (fire) {
    for (const part of (fire.dataset.switch ?? "").split(";")) {
      const rect = parseRect(part);
      if (rect) boxes.push({rect, color: "#ffd54f", label: "switch"});
    }
  }

  // Closets and ToyChest drop regions.
  for (const closet of scene?.querySelectorAll?.(".closet-contents") ?? []) {
    const rect = parseRect(closet.dataset?.rect ?? closet.dataset?.opening);
    if (rect) boxes.push({rect, color: "#69f0ae", label: "closet"});
  }
  const chest = scene?.querySelector?.("#babyz-chest");
  if (chest && chest.getAttribute("display") !== "none") {
    const rect = parseRect(chest.dataset?.drawRect);
    if (rect) boxes.push({rect, color: "#69f0ae", label: "chest"});
  }

  // Movable toys currently visible in the room.
  for (const view of scene?.querySelectorAll?.(":scope > svg.movable-toy, :scope > svg.nursery-prop") ?? []) {
    if (view.getAttribute("display") === "none") continue;
    const toy = view.firstElementChild;
    if (!toy || toy.getAttribute("display") === "none") continue;
    let rect = parseRect(toy.dataset?.hitRect);
    if (!rect) {
      const match = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform") ?? "");
      if (match) {
        const tx = Number(match[1]);
        const ty = Number(match[2]);
        const draw = parseRect(toy.dataset?.drawRect);
        if (draw) rect = [draw[0] + tx, draw[1] + ty, draw[2] + tx, draw[3] + ty];
        else {
          const frame = toy.querySelector?.(":is([data-toy-frame], [data-food-frame]):not([display=none])") ??
            toy.querySelector?.(":scope > rect");
          if (frame) {
            const fx = Number(frame.getAttribute("x")) || 0;
            const fy = Number(frame.getAttribute("y")) || 0;
            const fw = Number(frame.getAttribute("width")) || 0;
            const fh = Number(frame.getAttribute("height")) || 0;
            if (fw > 0 && fh > 0) rect = [tx + fx, ty + fy, tx + fx + fw, ty + fy + fh];
          }
        }
      }
    }
    if (rect) boxes.push({rect, color: "#ff4081", label: toy.dataset?.toyKind ?? "toy"});
  }

  // Visiting Back Yard rabbit and any active Petz overlays.
  for (const petLayer of scene?.querySelectorAll?.("canvas#yard-rabbit, canvas[data-yard-rabbit], [data-petz-actor]") ?? []) {
    if (petLayer.hidden || petLayer.getAttribute?.("display") === "none") continue;
    const rect = parseRect(petLayer.dataset?.hitRect);
    if (rect) boxes.push({rect, color: "#ff4081", label: "pet"});
  }

  // Active babies and playmates in the room.
  const detail = {toyTargets: true};
  const EventCtor = scene?.ownerDocument?.defaultView?.CustomEvent ?? CustomEvent;
  scene?.dispatchEvent?.(new EventCtor("babyz-draw-order", {detail}));
  if (detail.babies instanceof Map && detail.babies.size) {
    for (const entry of detail.babies.values()) {
      if (Array.isArray(entry?.rect) && entry.rect.length === 4) {
        boxes.push({rect: entry.rect, color: "#ff4081", label: "baby"});
      }
    }
  } else if (Array.isArray(detail.rect) && detail.rect.length === 4) {
    boxes.push({rect: detail.rect, color: "#ff4081", label: "baby"});
  }

  return {width, height, boxes};
}

export function createBabyzDebugController({
  doc,
  storage = null,
  session = null,
  indexedDB = null,
  houseFirst = undefined,
  simControl = doc?.babyzSimControl ?? null,
  soundController = () => doc?.babyzSoundController ?? null,
  onBackupReminder = null,
  closePanels = () => {},
  confirm = message => doc?.defaultView?.confirm?.(message) ?? true,
  reload = () => doc?.defaultView?.location?.reload?.(),
  i18n,
} = {}) {
  let geometryShown = false;
  let overlaySvg = null;
  let legendNode = null;
  let collectingGeometry = false;
  let refreshQueued = false;

  function removeGeometryOverlay() {
    overlaySvg?.remove();
    overlaySvg = null;
    legendNode?.remove();
    legendNode = null;
  }

  function renderGeometryOverlay() {
    removeGeometryOverlay();
    if (!geometryShown || collectingGeometry) return;
    const shownSection = doc?.querySelector?.("section.house-room:not([hidden])") ?? doc;
    const scene = shownSection?.querySelector?.(".scene");
    if (!scene || typeof doc?.createElementNS !== "function") return;
    collectingGeometry = true;
    let width, height, boxes;
    try {
      ({width, height, boxes} = collectGeometryBoxes(scene));
    } finally {
      collectingGeometry = false;
    }
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("aria-hidden", "true");
    svg.dataset.babyzDebugGeometry = "true";
    Object.assign(svg.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: "9990",
    });

    for (const box of boxes) {
      const [left, top, right, bottom] = box.rect;
      const rect = doc.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", String(left));
      rect.setAttribute("y", String(top));
      rect.setAttribute("width", String(Math.max(1, right - left)));
      rect.setAttribute("height", String(Math.max(1, bottom - top)));
      rect.setAttribute("fill", "none");
      rect.setAttribute("stroke", box.color);
      rect.setAttribute("stroke-width", "1.5");
      if (box.dashed) rect.setAttribute("stroke-dasharray", "6 4");
      svg.appendChild(rect);
    }
    scene.appendChild(svg);
    overlaySvg = svg;

    const legend = doc.createElement("div");
    legend.dataset.babyzDebugLegend = "true";
    legend.setAttribute("aria-hidden", "true");
    legend.textContent = "Cyan: room · Orange: ledges · Yellow: fixtures · Green: closets/chest · Pink: babies/petz/toyz";
    Object.assign(legend.style, {
      position: "absolute",
      left: "6px",
      top: "6px",
      zIndex: "9991",
      pointerEvents: "none",
      padding: "2px 6px",
      background: "rgba(0, 0, 0, 0.72)",
      color: "#fff",
      font: "11px Tahoma, sans-serif",
      borderRadius: "2px",
    });
    scene.appendChild(legend);
    legendNode = legend;
  }

  for (const type of ["babyz-room-enter", "babyz-house-visit", "babyz-draw-order-changed"]) {
    doc?.addEventListener?.(type, () => {
      if (geometryShown) renderGeometryOverlay();
    }, true);
  }
  doc?.addEventListener?.("babyz-draw-order", event => {
    if (!geometryShown || collectingGeometry || refreshQueued || event?.detail?.toyTargets) return;
    refreshQueued = true;
    queueMicrotask(() => {
      refreshQueued = false;
      if (geometryShown) renderGeometryOverlay();
    });
  }, true);

  function status() {
    const snap = simControl?.snapshot?.() ?? {rate: 1, paused: false, tick: 0, pendingTimers: 0};
    return {
      ready: true,
      running: !snap.paused,
      geometry: geometryShown,
      canPause: !snap.paused,
      canResume: snap.paused,
      canStep: snap.paused,
      canSetGeometry: true,
      runtime: {tick: snap.tick, rate: snap.rate, pendingTimers: snap.pendingTimers},
    };
  }

  function diagnosticsText() {
    const snap = simControl?.snapshot?.() ?? {rate: 1, paused: false, tick: 0, pendingTimers: 0};
    const room = activeBabyzRoom(doc);
    const view = doc?.defaultView;
    const viewport = view ? `${view.innerWidth ?? 0}x${view.innerHeight ?? 0}` : "unavailable";
    let atHomeCount = 0;
    let grandmaCount = 0;
    try {
      const visiting = new Map();
      atHomeCount = houseBabies(storage, houseFirst, visiting).size;
      grandmaCount = visiting.size;
    } catch {
      // Diagnostics never fail when storage is unreadable.
    }
    const sound = soundController();
    const soundSnap = sound?.sound?.snapshot?.() ?? null;
    const lines = [
      `Game: Babyz Reframed`,
      `Room: ${room}`,
      `State: ${snap.paused ? "Paused" : "Running"} (${snap.rate}x)`,
      `Tick: ${snap.tick}`,
      `Pending simulation timers: ${snap.pendingTimers}`,
      `Viewport: ${viewport}`,
      `Household count: ${atHomeCount} at home, ${grandmaCount} at Grandma's`,
      `Geometry overlay: ${geometryShown ? "on" : "off"}`,
    ];
    if (soundSnap) {
      lines.push(
        `Audio: master ${soundSnap.volume}%, muted=${soundSnap.muted}, activeClips=${sound?.activeCount ?? 0}`,
      );
    }
    return lines.join("\n");
  }

  async function reset(scope) {
    const {t} = i18n;
    if (scope !== "rooms" && scope !== "all") throw new Error(t("reset.choose"));
    const impact = t(scope === "all" ? "babyz.reset.all" : "babyz.reset.rooms");
    if (!confirm(t("reset.confirm", {impact}))) return false;
    if (scope === "rooms") {
      resetBabyzRoomsAndSettings(storage, {session});
      try {
        session?.setItem?.(AUTO_START_KEY, "1");
      } catch {
        // Reload still opens the start screen if sessionStorage is unavailable.
      }
    } else {
      await resetBabyzStorage(storage, {indexedDB, session});
    }
    closePanels();
    reload();
    return true;
  }

  return Object.freeze({
    status: async () => status(),
    diagnosticsText: async () => diagnosticsText(),
    pause: async () => { simControl?.pause?.(); },
    resume: async () => { simControl?.resume?.(); },
    step: async () => { simControl?.stepOneTick?.(); },
    setGeometry: async value => {
      geometryShown = Boolean(value);
      renderGeometryOverlay();
    },
    backupReminder: onBackupReminder
      ? () => {
          closePanels();
          onBackupReminder();
        }
      : undefined,
    touchControls: doc?.babyzTouchControls
      ? {
          shown: () => Boolean(doc.babyzTouchControls?.shown?.()),
          set: value => doc.babyzTouchControls?.set?.(value),
        }
      : undefined,
    reset,
    dispose: removeGeometryOverlay,
  });
}

export function buildBabyzDebugPanel({debug, i18n}) {
  const {t} = i18n;
  return {
    title: () => t("debug.title"),
    async build(p, {node, button, input, run, enabled, footer, isActive}) {
      const doc = p.dialog.ownerDocument;
      let geometry = null;
      const summary = node("p");
      const actions = node("div");
      const diagnostics = node("textarea");
      Object.assign(actions.style, {display: "flex", flexWrap: "wrap", gap: "6px"});
      diagnostics.readOnly = true;
      diagnostics.dataset.windowGrow = "true";
      diagnostics.className = "nd-edit nd-sunken nd-scroll";
      diagnostics.setAttribute("aria-label", t("debug.diagnostics"));
      Object.assign(diagnostics.style, {
        boxSizing: "border-box",
        width: "100%",
        height: "170px",
        marginTop: "10px",
        font: "12px monospace",
      });
      p.body.appendChild(summary);
      p.body.appendChild(actions);

      const refresh = async () => {
        const state = await debug.status();
        const text = await debug.diagnosticsText();
        if (!isActive()) return;
        p.status = state;
        const label = t(state.ready ? (state.running ? "debug.running" : "debug.paused") : "debug.notReady");
        summary.textContent = state.runtime?.tick === undefined
          ? label
          : t("debug.stateTick", {state: label, tick: state.runtime.tick});
        diagnostics.value = String(text);
        if (geometry) geometry.checked = state.geometry === true;
      };

      for (const [label, method, gate] of [
        ["debug.pause", "pause", "canPause"],
        ["debug.resume", "resume", "canResume"],
        ["debug.step", "step", "canStep"],
      ]) {
        actions.appendChild(
          button(
            p,
            t(label),
            async () => {
              await debug[method]();
              if (isActive()) await refresh();
            },
            () => Boolean(p.status?.[gate]),
          ),
        );
      }

      actions.appendChild(button(p, t("debug.refresh"), refresh));
      actions.appendChild(
        button(p, t("debug.copy"), async () => {
          const text = String(await debug.diagnosticsText());
          if (!isActive()) return;
          diagnostics.value = text;
          try {
            const clipboard = doc.defaultView?.navigator?.clipboard;
            if (!clipboard?.writeText) throw new Error("Clipboard unavailable");
            await clipboard.writeText(text);
            if (isActive()) summary.textContent = t("debug.copied");
          } catch {
            if (!isActive()) return;
            diagnostics.focus();
            diagnostics.select();
            summary.textContent = t("debug.selected");
          }
        }),
      );

      if (typeof debug.backupReminder === "function") {
        actions.appendChild(button(p, t("debug.backupReminder"), () => debug.backupReminder()));
      }

      geometry = input(p, t("debug.geometry"), "checkbox");
      p.controls.find(control => control.element === geometry).allowed = () => Boolean(p.status?.canSetGeometry);
      geometry.addEventListener("change", () => {
        if (!isActive() || geometry.disabled) return;
        const value = geometry.checked;
        void run(p, async () => {
          try {
            await debug.setGeometry(value);
          } finally {
            if (isActive()) await refresh();
          }
        });
      });
      p.body.appendChild(node("p", t("debug.geometryNote")));
      if (debug.touchControls) {
        const touch = input(p, i18n?.t?.("debug.touchControls") ?? "Show Phone Controls", "checkbox");
        touch.checked = debug.touchControls.shown();
        touch.addEventListener("change", () => {
          if (isActive() && !touch.disabled) debug.touchControls.set(touch.checked);
        });
      }
      p.body.appendChild(diagnostics);

      const resetLabel = node("label", t("debug.resetLabel"));
      const scope = node("select");
      scope.setAttribute("aria-label", t("debug.resetScope"));
      scope.className = "nd-combo";
      scope.style.maxWidth = "100%";
      for (const [value, text] of [
        ["", t("debug.resetChoose")],
        ["rooms", t("babyz.debug.resetRooms")],
        ["all", t("babyz.debug.resetAll")],
      ]) {
        const option = node("option", text);
        option.value = value;
        scope.appendChild(option);
      }
      scope.value = "";
      resetLabel.appendChild(scope);
      p.body.appendChild(resetLabel);
      p.controls.push({element: scope, allowed: () => true});
      scope.addEventListener("change", () => enabled(p));

      p.body.appendChild(
        button(
          p,
          t("debug.reset"),
          async () => {
            await debug.reset(scope.value);
            if (isActive()) await refresh();
          },
          () => ["rooms", "all"].includes(scope.value),
        ),
      );
      footer(p);
      await run(p, refresh);
    },
  };
}
