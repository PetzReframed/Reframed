// One toy chest travels with the house. Each toy keeps its own identity, sounds and storage record.
// The chest displays only its picture while the toy's original view stays hidden.
export function chestSlot(slots, occupied, [x, y]) {
  // Sprite_Case uses dx * dx + dy + dy (0x682e7b). Clamp a negative radicand to zero
  // so a point above a slot can still select it. Strict comparison keeps the first tie.
  let best = -1, nearest = Infinity;
  slots.forEach(([left, top], slot) => {
    if (occupied.has(slot)) return;
    const distance = Math.trunc(Math.sqrt(Math.max(0, (x - left) ** 2 + 2 * (y - top))));
    if (distance < nearest) [best, nearest] = [slot, distance];
  });
  return best;
}

const inside = ([x, y], [left, top, right, bottom]) => left <= x && x < right && top <= y && y < bottom;
const numbers = value => value.split(",").map(Number);
const KEY = "babyz:toy-chest";

function createHandSampler(windowMs = 30) {
  let pointerId = null, samples = [];
  return {
    reset() {
      pointerId = null;
      samples = [];
    },
    sample(event, point) {
      if (!Number.isFinite(event.timeStamp)) {
        const baseline = pointerId === event.pointerId && samples.length ? samples.at(-1).point : point;
        pointerId = event.pointerId;
        samples = [{time: NaN, point}];
        return baseline;
      }
      const time = event.timeStamp;
      if (pointerId !== event.pointerId ||
          (samples.length && (!Number.isFinite(samples.at(-1).time) || time < samples.at(-1).time))) {
        samples = [];
      }
      pointerId = event.pointerId;
      const cutoff = time - windowMs;
      let baseline = point;
      if (samples.length) {
        baseline = samples[0].point;
        for (const entry of samples) {
          if (entry.time <= cutoff) baseline = entry.point;
          else break;
        }
      }
      samples.push({time, point});
      while (samples.length >= 2 && samples[1].time <= cutoff) samples.shift();
      return baseline;
    },
  };
}

export function bindToyChest(doc, clock = globalThis) {
  const view = doc.getElementById("babyz-chest");
  if (!view) return;
  const choice = doc.getElementById("babyz-chest-choice");
  const chests = new Map(Array.from(view.querySelectorAll("[data-chest]"), node => [node.dataset.chest, node]));
  const occupied = new Map();
  const [, , width, height] = view.getAttribute("viewBox").split(" ").map(Number);
  let chest, items, frames, slots, sounds, opened, closed;
  let x, y, open = false, drag = null, timer = null, motion = null, dropFrame = null, suspended = false;
  view.dataset.floorOffset = "20"; // Sprite_Case::InitCase, adjective 22 (0x681386).

  function preview() {
    for (const picture of doc.querySelectorAll("[data-chest-preview]")) {
      picture.hidden = picture.dataset.chestPreview !== choice.value;
    }
  }
  function select(next) {
    chest = next;
    for (const node of chests.values()) {
      if (node === chest) node.removeAttribute("display");
      else node.setAttribute("display", "none");
    }
    if (choice) {
      choice.value = chest.dataset.chest;
      preview();
    }
    items = chest.querySelector("[data-chest-items]");
    items.setAttribute("cursor", "grab");
    frames = Array.from(chest.querySelectorAll("[data-chest-frame]"));
    for (const image of frames) {
      if (image.dataset.chestFrame === "OpenFront") image.setAttribute("pointer-events", "none");
    }
    slots = JSON.parse(chest.dataset.slots);
    sounds = JSON.parse(chest.dataset.sounds);
    const [left, top, right, bottom] = numbers(chest.dataset.rect);
    closed = [0, 0, right - left, bottom - top];
    opened = numbers(chest.dataset.openRect);
    move(left, top);
  }

  function save() {
    try {
      clock.localStorage?.setItem(KEY, JSON.stringify({name: chest.dataset.chest, x, y, open}));
    } catch {
      // The chest still moves when storage is unavailable.
    }
  }
  function bounds() {
    const [left, top, right, bottom] = dropFrame ?? (open ? opened : closed);
    view.dataset.drawRect = [x + left, y + top, x + right, y + bottom].join(",");
  }
  function move(a, b) {
    x = Math.min(width - Math.max(closed[2], opened[2]), Math.max(0, -opened[0], a));
    y = Math.min(height - Math.max(closed[3], opened[3]), Math.max(0, -opened[1], b));
    chest.setAttribute("transform", `translate(${x} ${y})`);
    bounds();
  }
  function sound(sound) {
    if (!sounds[sound]) sound = "noise";
    const index = Math.floor((clock.Math ?? Math).random() * 32768) % sounds[sound];
    doc.dispatchEvent(new CustomEvent("babyz-chest-sound", {detail: {name: chest.dataset.chest, sound, index}}));
  }
  function draw(frame) {
    const grabbed = drag?.moved && frames.some(image => image.dataset.chestFrame === "GrabbedA");
    const groups = open ? ["Open", "OpenFront"] : grabbed ? ["GrabbedA", "GrabEar"] : ["RestingA", "RestingEar"];
    for (const image of frames) {
      const show = frame ? image === frame : groups.includes(image.dataset.chestFrame);
      image.setAttribute("visibility", show ? "visible" : "hidden");
    }
    items.setAttribute("display", open ? "inline" : "none");
    chest.setAttribute("aria-expanded", String(open));
    // The grip is rectangular even where the top row of the picture is transparent.
    chest.setAttribute("pointer-events", open ? "visiblePainted" : "visible");
    // The first DroppedA of the Frog ends 18 pixels above its resting frame.
    dropFrame = null;
    if (frame?.dataset.chestFrame === "DroppedA" && frame.getAttribute("width")) {
      const [l, t, w, h] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
      dropFrame = [l, t, l + w, t + h];
    }
    bounds();
  }
  function play(...groups) {
    const sequence = frames.filter(image => groups.includes(image.dataset.chestFrame));
    // Belch precedes Chomp in the file and follows it in play.
    sequence.sort((a, b) => groups.indexOf(a.dataset.chestFrame) - groups.indexOf(b.dataset.chestFrame));
    function advance() {
      const frame = sequence.shift();
      draw(frame);
      timer = frame ? clock.setTimeout(advance, 30) : null;
    }
    advance();
  }
  function busy(catchDrop = false) {
    const scene = view.closest(".scene");
    return drag || (timer !== null && !(catchDrop && motion && dropFrame)) ||
      scene.dataset.heldToy || scene.querySelector('[data-held="true"]');
  }
  function toggle() {
    open = !open;
    sound(open ? "open" : "close");
    draw();
    save();
  }

  function add({toy, frame}, slot) {
    const [sx, sy] = slots[slot], picture = frame.cloneNode(true);
    const w = Number(frame.getAttribute("width")), h = Number(frame.getAttribute("height"));
    const cx = opened[0] + sx, cy = opened[1] + sy + (h >= 40 ? Math.trunc(h / 2) - 40 : -Math.trunc(h / 2));
    const group = doc.createElementNS("http://www.w3.org/2000/svg", "g");
    group.setAttribute("transform", `translate(${cx - Math.trunc(w / 2) - Number(frame.getAttribute("x"))} ${cy - Math.trunc(h / 2) - Number(frame.getAttribute("y"))})`);
    group.setAttribute("data-slot", String(slot));
    picture.removeAttribute("display");
    picture.removeAttribute("data-toy-frame");
    group.append(picture);
    group.addEventListener("pointerdown", pointer => {
      if (!open || busy() || !pointer.isPrimary || pointer.button !== 0) return;
      pointer.stopPropagation();
      pointer.preventDefault();
      const detail = {scene: view.closest(".scene"), pointer, taken: false};
      toy.dispatchEvent(new CustomEvent("babyz-chest-take", {detail}));
      if (!detail.taken) return;
      occupied.delete(slot);
      group.remove();
    });
    items.append(group);
    occupied.set(slot, {toy, frame, group, cx, cy});
  }

  function nearestSlot([a, b]) {
    const [left, top] = open ? opened : closed;
    return chestSlot(slots, occupied, [a - x - left, b - y - top]);
  }
  doc.addEventListener("babyz-chest-drop", ({detail}) => {
    if (suspended) return;
    if (!open && chest.dataset.acceptClosed !== "1") return;
    const rect = open ? opened : closed;
    if (drag || timer !== null || !inside([detail.point[0] - x, detail.point[1] - y], rect)) return;
    const slot = nearestSlot(detail.hand);
    if (slot < 0) {
      doc.dispatchEvent(new Event("babyz-chest-full"));
      return sound("drop");
    }
    add(detail, slot);
    detail.slot = slot;
    // AddInHostExtraCode sends event 1 with the former holder only on a real drop (0x641cbc).
    doc.dispatchEvent(new CustomEvent("babyz-event-to-all", {detail: {event: 1, toy: detail.toy, fromHand: true}}));
    if (!open) {
      sound("chomp");
      play("Chomp", "Belch");
    }
  });
  doc.addEventListener("babyz-chest-restore", ({detail}) => {
    if (suspended) return;
    const {slot} = detail;
    if (!Number.isInteger(slot) || slot < 0 || slot >= slots.length || occupied.has(slot)) return;
    add(detail, slot);
    detail.accepted = true;
  });
  doc.addEventListener("babyz-chest-remove", ({detail: {toy}}) => {
    if (suspended) return;
    const slot = Number(toy.dataset.chestSlot), item = occupied.get(slot);
    if (item?.toy !== toy) return;
    item.group.remove();
    occupied.delete(slot);
  });

  function point(event) {
    const bounds = view.getBoundingClientRect();
    const sx = width / bounds.width, sy = height / bounds.height;
    return [Math.round((event.clientX - bounds.left) * sx), Math.round((event.clientY - bounds.top) * sy), sx, sy];
  }
  function controls(event) {
    const [a, b, sx, sy] = point(event), u = a - x, v = b - y;
    const [left, top, right] = dropFrame ?? closed;
    const lid = numbers(open ? chest.dataset.openToggle : chest.dataset.toggle);
    const button = inside([u, v], dropFrame ? [left + lid[0], top, right - lid[0], top + lid[3]] : lid);
    // FixRects insets the closed grip 50 pixels on both sides and ends it 30 below the top
    // (0x682b83–0x682bc2). Allow a finger 24 CSS pixels where the lid has room.
    const touch = event.pointerType === "touch";
    const inset = touch ? Math.min(50, (right - left - 24 * sx) / 2) : 50;
    const grip = !open && button && left + inset <= u && u < right - inset && v < top + (touch ? Math.max(30, 24 * sy) : 30);
    return {a, b, button, grip, threshold: touch ? Math.max(3, 5 * sx) : 3};
  }
  const houseHandSheet = () => Boolean(doc.getElementById?.("babyz-house")?.hasAttribute?.("data-house-hand") &&
    Array.isArray(doc.adoptedStyleSheets));
  function hover(event) {
    if (drag || event.pointerType === "touch" || houseHandSheet()) return;
    const {grip, button} = controls(event);
    chest.style.cursor = grip ? "grab" : button ? "pointer" : "default";
  }
  function keydown(event) {
    if (event.target !== chest || event.repeat || !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    if (!busy()) toggle();
  }
  function press(event) {
    if (!event.isPrimary || event.button !== 0 || busy(true)) return;
    const control = controls(event), {a, b, button, grip} = control;
    if (open && !button) return;
    // On the closed body RunClicks sets s_UserStop before testing the grip
    // (0x640535). A press must not reach a cabinet behind the chest.
    event.preventDefault();
    event.stopPropagation();
    if (!button) return;
    motion?.stop();
    if (timer !== null) {
      clock.clearTimeout(timer);
      timer = null;
      draw();
    }
    const sampler = createHandSampler();
    sampler.sample(event, [a, b]);
    drag = {id: event.pointerId, scene: view.closest(".scene"), x, y, ...control, moved: false,
      sampler, at: [a, b], previous: [a, b]};
    chest.setPointerCapture(event.pointerId);
    if (grip) {
      drag.scene.dataset.heldToy = view.id;
      if (!houseHandSheet()) chest.style.cursor = "grabbing";
    }
  }
  function slide(event) {
    if (!drag) return hover(event);
    if (event.pointerId !== drag.id) return;
    const [a, b] = point(event), dx = a - drag.a, dy = b - drag.b;
    drag.previous = drag.sampler.sample(event, [a, b]);
    drag.at = [a, b];
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < drag.threshold) return;
      if (!drag.grip) {
        drag.button = false;
        return;
      }
      drag.moved = true;
      sound("pickup");
      draw();
    }
    move(drag.x + dx, drag.y + dy);
  }
  // AlpoSprite::DoDefaultPhysics caps the active case at 15 (0x645625).
  // InitCase sets friction 70. The constructor disables ledges (0x680a05).
  function fall(dx = 0, dy = 0, fromRest = false) {
    motion?.stop();
    const scale = Math.min(1, 15 / Math.hypot(dx, dy));
    const detail = {
      toy: view, scene: view.closest(".scene"), width, height, dx: dx * scale, dy: dy * scale, fromRest,
      landsOnLedges: false, elasticity: 0, friction: () => 70, position: () => [x, y], place: at => move(...at),
      bounds() {
        const [left, top, right, bottom] = dropFrame ?? (open ? opened : closed);
        return {left, top, right, bottom};
      },
      contact() {},
      rest() { motion = null; save(); },
    };
    doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail}));
    motion = detail.stop ? detail : null;
  }
  function release(event) {
    if (event.pointerId !== drag?.id) return;
    if (event.type === "pointerup") slide(event);
    const before = drag;
    drag = null;
    if (before.grip) delete before.scene.dataset.heldToy;
    if (event.type !== "pointerup") {
      move(before.x, before.y);
      draw();
      motion?.resume();
    } else if (before.moved) {
      sound("drop");
      play("DroppedA");
      fall(before.at[0] - before.previous[0], before.at[1] - before.previous[1]);
      save();
    } else {
      if (before.button) toggle();
      motion?.resume();
    }
    if (!houseHandSheet()) chest.style.cursor = "default";
    if (event.type === "pointerup") hover(event);
  }
  for (const node of chests.values()) {
    node.addEventListener("keydown", keydown);
    node.addEventListener("pointerenter", hover);
    node.addEventListener("pointerdown", press);
    node.addEventListener("pointermove", slide);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) node.addEventListener(type, release);
  }

  view.addEventListener("babyz-chest-bump", ({detail: {dx, dy}}) => {
    if (suspended || drag) return;
    move(x + dx, y + dy);
    save();
  });

  // The house moves the same chest to the next room. Leave no motion queued
  // on the old room's clock that could move it again on a later visit.
  function arrive() {
    if (suspended) return;
    const scene = view.closest(".scene");
    if (drag && drag.scene !== scene) release({type: "pointercancel", pointerId: drag.id});
    if (motion && motion.scene !== scene) fall(0, 0, true);
  }
  for (const type of ["babyz-room-enter", "babyz-house-visit"]) doc.addEventListener(type, arrive);

  function centre() {
    const [a, b, c, d] = open ? opened : closed;
    return [Math.trunc((a + c) / 2), Math.trunc((b + d) / 2)];
  }
  let selectionPoint = null;
  function rememberPoint(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const [a, b] = point(event);
    selectionPoint = Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
  }
  function switchChest() {
    if (suspended) {
      selectionPoint = null;
      return;
    }
    const hand = selectionPoint;
    selectionPoint = null;
    const next = chests.get(choice.value);
    if (!next || busy() || next === chest) {
      choice.value = chest.dataset.chest;
      return;
    }
    // Save the displayed centre and the order of the toys before replacing the case.
    const oldX = x, oldY = y;
    const [cx, cy] = centre(), px = x + cx, py = y + cy;
    const contents = Array.from(occupied).sort(([a], [b]) => a - b);
    occupied.clear();
    select(next);
    const [dx, dy] = centre();
    move(px - dx, py - dy);
    const scene = view.closest(".scene");
    contents.forEach(([, item], index) => {
      item.group.remove();
      // SetRects (0x6821b8) picks a free slot at the cursor for each toy.
      // Keep the old slot order for a keyboard selection without a pointer.
      const slot = index < slots.length ? (hand ? nearestSlot(hand) : index) : null;
      const detail = {scene, slot};
      if (slot !== null) add(item, slot);
      else if (open) detail.point = [oldX + item.cx, oldY + item.cy];
      item.toy.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail}));
    });
    draw();
    if (motion) fall(0, 0, true);
    save();
  }
  const form = doc.getElementById("house-options-form");
  if (choice) {
    const control = form ?? choice;
    control.addEventListener("pointerdown", rememberPoint);
    control.addEventListener("pointerup", rememberPoint);
    control.addEventListener("keydown", () => { selectionPoint = null; });
  }
  if (choice && form) {
    doc.getElementById("house-options-chest").append(choice.closest("p"));
    let openingChest = "";
    form.addEventListener("babyz-options-open", () => {
      selectionPoint = null;
      openingChest = chest?.dataset?.chest ?? choice.value;
      choice.value = openingChest;
      choice.disabled = busy() || suspended;
      preview();
    });
    choice.addEventListener("change", () => {
      preview();
      switchChest();
    });
    form.addEventListener("babyz-options-cancel", () => {
      selectionPoint = null;
      const targetChest = openingChest || chest?.dataset?.chest || "";
      if (!suspended && targetChest && chest?.dataset?.chest !== targetChest) {
        choice.value = targetChest;
        switchChest();
      } else if (chest?.dataset?.chest) {
        choice.value = chest.dataset.chest;
      }
      preview();
    });
    form.addEventListener("submit", switchChest);
  } else {
    choice?.addEventListener("change", switchChest);
  }
  let stored;
  try {
    stored = JSON.parse(clock.localStorage?.getItem(KEY) ?? "null");
  } catch {
    // Start at the prepared position.
  }
  select(chests.get(stored?.name) ?? chests.get("Frog") ?? chests.values().next().value);
  if (Number.isInteger(stored?.x) && Number.isInteger(stored?.y)) {
    open = stored.open === true;
    move(stored.x, stored.y);
  }
  draw();
  view.babyzToyChest = {
    isSuspended: () => suspended,
    isBusy: () => Boolean(busy()),
    centerPoint: () => {
      const [cx, cy] = centre();
      return [x + cx, y + cy];
    },
    suspend() {
      if (suspended) return {center: [x, y], items: []};
      if (drag) release({type: "pointercancel", pointerId: drag.id});
      motion?.stop();
      motion = null;
      if (timer !== null) {
        clock.clearTimeout(timer);
        timer = null;
      }
      const [cx, cy] = centre();
      const contents = Array.from(occupied)
        .sort(([a], [b]) => a - b)
        .map(([, item]) => {
          item.group.remove();
          return {toy: item.toy, frame: item.frame};
        });
      occupied.clear();
      suspended = true;
      for (const node of chests.values()) node.setAttribute("display", "none");
      return {center: [x + cx, y + cy], items: contents};
    },
    resume(incomingItems = [], targetCenter = null, chosenChestName = null) {
      if (!suspended) return;
      suspended = false;
      view.removeAttribute?.("opacity");
      view.removeAttribute?.("pointer-events");
      const target = (chosenChestName && chests.get(chosenChestName)) ??
        (choice && chests.get(choice.value)) ?? chest;
      select(target);
      if (Array.isArray(targetCenter) && targetCenter.length === 2) {
        const [dx, dy] = centre();
        move(targetCenter[0] - dx, targetCenter[1] - dy);
      }
      const scene = view.closest(".scene");
      incomingItems.forEach((item, index) => {
        const slot = index < slots.length ? index : null;
        const detail = {scene, slot};
        if (slot !== null) add(item, slot);
        else if (Array.isArray(targetCenter)) detail.point = targetCenter;
        item.toy.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail}));
      });
      draw();
      fall(0, 0, true);
      save();
    },
  };
  view.dataset.ready = "";
  for (const toy of doc.querySelectorAll("[data-chest-slot]")) toy.dispatchEvent(new Event("babyz-chest-sync"));
}

if (typeof document !== "undefined") bindToyChest(document, document.babyzSimClock ?? globalThis);
