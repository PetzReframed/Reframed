// Surprise Box and separate Surprise Lid interactions (Surprise.toy: Sprite_Pres_W1 and Sprite_PLid_W1).
// A closed box shows its A frames; pressing its top lid band opens it to its B frames plus a C front-rim
// overlay and spawns a separate Surprise Lid into the player's hand. An open box accepts movable toys
// sandwiched between the B back and C front-rim layers, moves them with the box, hides them when closed
// by dropping a Surprise Lid onto the top opening, and reveals them again when reopened.
// Both this module and web/babyz/intercom.mjs are written inline into prepared pages with no imports.

export const SURPRISE_LID_BAND = 45;

export function inLidBand([left, top, right, bottom], [x, y]) {
  return x >= left && x < right && y >= top && y < Math.min(bottom, top + SURPRISE_LID_BAND);
}

export function inBoxOpening([left, top, right, bottom], [x, y], forLid = false) {
  if (forLid) return x >= left - 10 && x < right + 10 && y >= top - 20 && y < Math.min(bottom, top + SURPRISE_LID_BAND);
  return x >= left + 4 && x < right - 4 && y >= top - 20 && y < bottom - 6;
}

// Compute the translation `[tx, ty]` that tucks a toy with current bounds `guestRect` and transform
// `[gx, gy]` neatly inside an open Surprise Box with bounds `boxRect`, peeking above the C front rim
// (RestingC rises 61 pixels from the box bottom, while RestingB rises 76 pixels).
export function containedPlace(boxRect, guestRect, [gx, gy], [px]) {
  const [bl, , br, bb] = boxRect;
  const [gl, gt, gr, gb] = guestRect;
  const gw = gr - gl;
  const gh = gb - gt;
  const innerLeft = bl + 16;
  const innerRight = br - 16;
  const minCenter = innerLeft + Math.trunc(Math.min(gw, innerRight - innerLeft) / 2);
  const maxCenter = innerRight - Math.trunc(Math.min(gw, innerRight - innerLeft) / 2);
  const targetCenterX = minCenter <= maxCenter
    ? Math.max(minCenter, Math.min(maxCenter, px))
    : Math.trunc((bl + br) / 2);
  const frontRimTop = bb - 61;
  const targetBottom = Math.min(bb - 10, frontRimTop + Math.round(gh * 0.55));
  const curCenterX = Math.trunc((gl + gr) / 2);
  return [gx + (targetCenterX - curCenterX), gy + (targetBottom - gb)];
}

const rooms = new WeakMap();

function roomBoxes(scene) {
  return rooms.get(scene) ?? [];
}

function boxesIn(scene) {
  if (!rooms.has(scene)) {
    rooms.set(scene, []);
    scene.addEventListener?.("babyz-draw-order", ({detail}) => {
      for (const box of roomBoxes(scene)) {
        if (!box.open || box.hidden || box.body.away() || box.body.hidden()) continue;
        detail.surprise ??= new Map();
        const layers = [box.body.svg];
        for (const item of box.contained) {
          if (item.svg.getAttribute("display") !== "none") layers.push(item.svg);
        }
        layers.push(box.frontSvg);
        detail.surprise.set(box.body.toy, layers);
      }
    });
    scene.addEventListener?.("babyz-surprise-close-lid", ({detail}) => {
      let best = null;
      for (const box of roomBoxes(scene)) {
        if (!box.open || box.hidden || box.body.away() || box.body.hidden() || box.body.held()) continue;
        if (!inBoxOpening(box.body.drawRect(), detail.point, true)) continue;
        if (!best || box.body.level >= best.body.level) best = box;
      }
      if (!best) return;
      best.closeWithLid();
      detail.accepted = true;
    });
    scene.addEventListener?.("babyz-surprise-toy-drop", ({detail}) => {
      let best = null;
      for (const box of roomBoxes(scene)) {
        if (!box.open || box.hidden || box.body.away() || box.body.hidden() || box.body.held()) continue;
        if (box.body.toy === detail.toy) continue;
        if (!inBoxOpening(box.body.drawRect(), detail.point, false)) continue;
        if (!best || box.body.level >= best.body.level) best = box;
      }
      if (!best) return;
      best.insertToy(detail.guest, detail.point, false);
      detail.accepted = true;
    });
  }
  return rooms.get(scene);
}

function buildFrontOverlay(doc, body) {
  const {svg, toy} = body;
  const frontSvg = svg.cloneNode(false);
  frontSvg.removeAttribute("id");
  frontSvg.dataset.surpriseFront = toy.id;
  frontSvg.setAttribute("pointer-events", "none");
  const group = doc.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute("transform", toy.getAttribute("transform") ?? "translate(0 0)");
  group.setAttribute("pointer-events", "none");
  const cGroups = new Map();
  for (const name of ["RestingC", "GrabbedC", "DroppedC", "UsedC"]) {
    const list = [];
    for (const src of body.frames(name)) {
      const img = src.cloneNode(false);
      img.removeAttribute("data-toy-frame");
      img.removeAttribute("data-toy-rest");
      img.setAttribute("display", "none");
      img.setAttribute("pointer-events", "none");
      if (img.style) img.style.pointerEvents = "none";
      group.append(img);
      list.push(img);
    }
    if (list.length) cGroups.set(name, list);
  }
  frontSvg.append(group);
  return {frontSvg, frontGroup: group, cGroups};
}

export function bindSurpriseBox(body) {
  const doc = body.toy.ownerDocument;
  const {frontSvg, frontGroup, cGroups} = buildFrontOverlay(doc, body);
  let scene = body.scene;
  let shownFront = null;

  const box = {
    body,
    frontSvg,
    open: Boolean(body.initialOpen),
    hidden: false,
    contained: [],
    closeWithLid,
    insertToy,
  };

  function showFront(name, index = 0) {
    if (shownFront) {
      shownFront.setAttribute("display", "none");
      shownFront = null;
    }
    if (!box.open || box.hidden || body.away() || body.hidden()) {
      frontSvg.setAttribute("display", "none");
      return;
    }
    const list = cGroups.get(name);
    const next = list?.[Math.min(index, list.length - 1)] ?? null;
    if (!next) {
      frontSvg.setAttribute("display", "none");
      return;
    }
    frontSvg.removeAttribute("display");
    next.removeAttribute("display");
    shownFront = next;
  }

  function syncFrame(frame) {
    if (!box.open || box.hidden || !frame) {
      showFront(null);
      return;
    }
    const groupName = frame.getAttribute("data-toy-frame") ?? "";
    if (!groupName.endsWith("B")) {
      showFront(null);
      return;
    }
    const cName = groupName.slice(0, -1) + "C";
    const bFrames = body.frames(groupName);
    const index = Math.max(0, bFrames.indexOf(frame));
    showFront(cName, index);
  }

  function syncDomOrder() {
    if (!scene || box.hidden || body.away()) return;
    if (box.open) {
      let anchor = body.svg;
      for (const item of box.contained) {
        if (item.svg.parentNode === scene) {
          anchor.after?.(item.svg);
          anchor = item.svg;
        }
      }
      anchor.after?.(frontSvg);
    }
  }

  function updateVisibility() {
    const visible = box.open && !box.hidden && !body.away() && !body.hidden();
    for (const item of box.contained) item.setHidden(!visible);
    if (visible) {
      syncFrame(body.current());
      syncDomOrder();
    } else {
      frontSvg.setAttribute("display", "none");
    }
  }

  function setOpen(next) {
    box.open = next;
    body.setOpen(next);
    updateVisibility();
  }

  function closeWithLid() {
    setOpen(false);
    body.dispatch("lid-on");
  }

  function insertToy(guest, point, restoring) {
    if (box.contained.some(item => item.toy === guest.toy)) return;
    if (!restoring) {
      const target = containedPlace(body.drawRect(), guest.drawRect(), guest.translation(), point);
      guest.placeAt(target);
    }
    guest.setHost(body.toy);
    box.contained.push(guest);
    updateVisibility();
    if (!restoring) body.dispatch("insert");
  }

  function detachToy(targetToy) {
    const index = box.contained.findIndex(item => item.toy === targetToy);
    if (index < 0) return;
    const [guest] = box.contained.splice(index, 1);
    guest.setHost(null);
    guest.setHidden(false);
  }

  body.toy.addEventListener("babyz-surprise-detach", ({detail}) => detachToy(detail.toy));
  body.toy.addEventListener("babyz-surprise-reattach", ({detail}) => {
    if (!detail?.guest) return;
    if (!box.contained.some(item => item.toy === detail.guest.toy)) {
      detail.guest.setHost(body.toy);
      box.contained.push(detail.guest);
      updateVisibility();
    }
  });
  body.toy.addEventListener("babyz-surprise-restore", ({detail}) => {
    if (!detail?.guest) return;
    insertToy(detail.guest, null, true);
    detail.accepted = true;
  });

  boxesIn(scene).push(box);
  body.svg.after?.(frontSvg);
  if (!frontSvg.parentNode) scene.append(frontSvg);
  updateVisibility();

  body.attach({
    isOpen: () => box.open,
    syncFrame,
    moved(dx, dy, [x, y], hostBusy = false) {
      frontGroup.setAttribute("transform", `translate(${x} ${y})`);
      if (dx || dy) {
        for (const item of box.contained) item.shift(dx, dy, hostBusy);
      }
    },
    rested() {
      for (const item of box.contained) item.save?.();
    },
    press(at, event) {
      if (box.open || !at || !inLidBand(body.drawRect(), at)) return false;
      setOpen(true);
      body.dispatch("lid-off");
      body.spawnLid(event);
      return true;
    },
    moveTo(target) {
      if (scene === target) return;
      const oldList = roomBoxes(scene);
      const idx = oldList.indexOf(box);
      if (idx >= 0) oldList.splice(idx, 1);
      scene = target;
      boxesIn(scene).push(box);
      for (const item of box.contained) item.moveTo(target);
      scene.append(frontSvg);
      updateVisibility();
    },
    hideInSlot(hidden) {
      box.hidden = hidden;
      updateVisibility();
    },
    discard() {
      const list = roomBoxes(scene);
      const idx = list.indexOf(box);
      if (idx >= 0) list.splice(idx, 1);
      frontSvg.remove();
      for (const item of [...box.contained]) item.discard();
      box.contained.length = 0;
    },
    record: () => ({surpriseOpen: box.open}),
  });
}

export function bindSurpriseBoxes(doc) {
  if (doc.documentElement && "surpriseBoxes" in doc.documentElement.dataset) return;
  if (doc.documentElement) doc.documentElement.dataset.surpriseBoxes = "";
  doc.addEventListener("babyz-surprise-bind", ({detail}) => bindSurpriseBox(detail));
  doc.dispatchEvent(new Event("babyz-surprise-ready"));
}

if (typeof document !== "undefined") bindSurpriseBoxes(document);
