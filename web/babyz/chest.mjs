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

export function bindToyChest(doc, clock = globalThis) {
  const view = doc.getElementById("babyz-chest");
  if (!view) return;
  const choice = doc.getElementById("babyz-chest-choice");
  const chests = new Map(Array.from(view.querySelectorAll("[data-chest]"), node => [node.dataset.chest, node]));
  const occupied = new Map();
  const [, , width, height] = view.getAttribute("viewBox").split(" ").map(Number);
  let chest, items, frames, slots, sounds, opened, closed;
  let x, y, open = false, drag = null, timer = null;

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
    const [left, top, right, bottom] = open ? opened : closed;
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
  function busy() {
    const scene = view.closest(".scene");
    return drag || timer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]');
  }
  function toggle() {
    open = !open;
    bounds();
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

  doc.addEventListener("babyz-chest-drop", ({detail}) => {
    if (!open && chest.dataset.acceptClosed !== "1") return;
    const rect = open ? opened : closed;
    if (drag || timer !== null || !inside([detail.point[0] - x, detail.point[1] - y], rect)) return;
    const positions = slots.map(([a, b]) => [x + rect[0] + a, y + rect[1] + b]);
    const slot = chestSlot(positions, occupied, detail.hand);
    if (slot < 0) {
      doc.dispatchEvent(new Event("babyz-chest-full"));
      return sound("drop");
    }
    add(detail, slot);
    detail.slot = slot;
    if (!open) {
      sound("chomp");
      play("Chomp", "Belch");
    }
  });
  doc.addEventListener("babyz-chest-restore", ({detail}) => {
    const {slot} = detail;
    if (!Number.isInteger(slot) || slot < 0 || slot >= slots.length || occupied.has(slot)) return;
    add(detail, slot);
    detail.accepted = true;
  });

  function point(event) {
    const bounds = view.getBoundingClientRect();
    return [Math.round((event.clientX - bounds.left) * width / bounds.width),
            Math.round((event.clientY - bounds.top) * height / bounds.height)];
  }
  function keydown(event) {
    if (event.target !== chest || event.repeat || !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    if (!busy()) toggle();
  }
  function press(event) {
    if (!event.isPrimary || event.button !== 0 || busy()) return;
    const [a, b] = point(event);
    const button = inside([a - x, b - y], numbers(open ? chest.dataset.openToggle : chest.dataset.toggle));
    if (open && !button) return;
    event.preventDefault();
    event.stopPropagation();
    drag = {id: event.pointerId, x, y, a, b, button, moved: false};
    chest.setPointerCapture(event.pointerId);
    view.closest(".scene").dataset.heldToy = view.id;
  }
  function slide(event) {
    if (event.pointerId !== drag?.id || open) return;
    const [a, b] = point(event), dx = a - drag.a, dy = b - drag.b;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 3) return;
      drag.moved = true;
      sound("pickup");
      draw();
    }
    move(drag.x + dx, drag.y + dy);
  }
  function release(event) {
    if (event.pointerId !== drag?.id) return;
    const before = drag;
    drag = null;
    delete view.closest(".scene").dataset.heldToy;
    if (event.type !== "pointerup") {
      move(before.x, before.y);
      draw();
    } else if (before.moved) {
      sound("drop");
      play("DroppedA");
      save();
    } else if (before.button) toggle();
  }
  for (const node of chests.values()) {
    node.addEventListener("keydown", keydown);
    node.addEventListener("pointerdown", press);
    node.addEventListener("pointermove", slide);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) node.addEventListener(type, release);
  }

  view.addEventListener("babyz-chest-bump", ({detail: {dx, dy}}) => {
    if (drag) return;
    move(x + dx, y + dy);
    save();
  });

  function centre() {
    const [a, b, c, d] = open ? opened : closed;
    return [Math.trunc((a + c) / 2), Math.trunc((b + d) / 2)];
  }
  function switchChest() {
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
      const slot = index < slots.length ? index : null;
      const detail = {scene, slot};
      if (slot !== null) add(item, slot);
      else if (open) detail.point = [oldX + item.cx, oldY + item.cy];
      item.toy.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail}));
    });
    draw();
    save();
  }
  const form = doc.getElementById("house-options-form");
  if (choice && form) {
    doc.getElementById("house-options-chest").append(choice.closest("p"));
    form.addEventListener("babyz-options-open", () => {
      choice.value = chest.dataset.chest;
      choice.disabled = busy();
      preview();
    });
    choice.addEventListener("change", preview);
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
  view.dataset.ready = "";
  for (const toy of doc.querySelectorAll("[data-chest-slot]")) toy.dispatchEvent(new Event("babyz-chest-sync"));
}

if (typeof document !== "undefined") bindToyChest(document);
