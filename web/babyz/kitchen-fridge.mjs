import {createHandSampler, onSceneLedge, showGrabTip} from "./closet.mjs";
import {cribPlace, dropInCrib, feedingPhysics, finishCribLift, liftFromCrib, restoreFeedingPhysics,
        restoreFeedingToy} from "./crib-toys.mjs";

// The Kitchen's four cabinets (babyz/kitchen.md#food-closet-and-cabinets). A press on the shut door's opening
// region opens it and a press on one of the open door's strips shuts it (RunClicks, Kitchen RVAs 0x2190, 0x1c10,
// 0x2b20 and 0x26f0). A filled slot of an open cabinet puts its toy
// in the hand at its hold magic (SpriteCabinet::check_run_clicks_on_rect, Babyz.exe VA 0x65c7ca). A gentle release
// over an empty slot puts it back (AlpoSprite::RunClicks, SpriteContainer::GetDropTest, SpriteCabinet::MoveAlpoInside), and
// a gentle release over the high chair can set it on the tray. The food closet's slots give the hand a new food, and a
// gentle release over the open food closet puts a food away (kitchen-closet.mjs). A food let go anywhere else falls,
// rebounds and rolls by the default physics of the movable toys, which it asks for with babyz-toy-motion
// (web/babyz/intercom.mjs bindToyMotion, babyz/kitchen.md#the-fall-of-the-kitchens-toys). A reload puts each food
// back in its slot, on the tray or where it came to rest (restoreFoods). The preparer gives the door's regions, the
// slots, each food's frame and offset in every slot and a model of each food the refrigerator does not hold
// (tools/babyz/kitchen_fridge.py).
export function inside([left, top, right, bottom], [x, y]) {
  // The original's rectangle tests take the left and top edges and leave out the right and bottom ones.
  return x >= left && x < right && y >= top && y < bottom;
}

export function gentle(hand, previous) {
  // RunClicks measures the hand's move since the previous update and tries the drop tests only below 30
  // (0x640903-0x640914).
  return Math.hypot(hand[0] - previous[0], hand[1] - previous[1]) < 30;
}

export function foodLevel(taken) {
  // get_food_level_comment_string: level 0 with nothing taken, 1 up to five portions, 2 up to eight and 3 beyond
  // (VA 0x69dd4f-0x69de20).
  return taken <= 0 ? 0 : taken < 6 ? 1 : taken < 9 ? 2 : 3;
}

function rects(text) {
  return text ? text.split(";").map(rect => rect.split(",").map(Number)) : [];
}

function shown(node, visible) {
  if (node.tagName?.toLowerCase() === "img") node.hidden = !visible;
  else if (visible) node.removeAttribute("display");
  else node.setAttribute("display", "none");
}

function bindTrayMotion(doc, scene, clock, chair) {
  const frames = Array.from(scene.querySelectorAll(chair ? "[data-second-chair-frame]" : "[data-chair-frame]"));
  if (frames.length !== 12) return;
  const timers = scene.babyzTimers ?? clock;
  // PositionToysOnTray (0x62c59f) keeps one offset per place. Each occupied place moves half the time,
  // by a pixel in each axis with the signs chosen independently. The inactive tray clears both offsets.
  const half = () => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % 100 < 50;
  const offsets = [[0, 0], [0, 0], [0, 0]];
  const here = toy => Math.floor(Number(toy.dataset.chairSlot) / 3) === chair;
  let visible = frames.at(-1), shifted = [], timer = null;
  function advance(index) {
    // A separate translation leaves the saved position and the toy's own changing frames alone.
    for (const toy of shifted) if (here(toy)) toy.style.translate = "";
    shifted = [];
    if (index === frames.length) {
      for (const pair of offsets) pair.fill(0);
      timer = null;
      return;
    }
    shown(visible, false);
    visible = frames[index];
    shown(visible, true);
    shifted = Array.from(scene.querySelectorAll("[data-chair-slot]")).filter(toy => here(toy) && !toy.dataset.held)
      .sort((a, b) => Number(a.dataset.chairSlot) - Number(b.dataset.chairSlot));
    for (const toy of shifted) {
      const pair = offsets[Number(toy.dataset.chairSlot) % 3];
      if (half()) {
        for (let axis = 0; axis < 2; axis++) pair[axis] = Math.max(-3, Math.min(3, pair[axis] + (half() ? 1 : -1)));
      }
      toy.style.translate = `${pair[0]}px ${pair[1]}px`;
    }
    timer = timers.setTimeout(() => advance(index + 1), 30);
  }
  if (!chair) scene.addEventListener("pointerdown", event => {
    const toy = event.target.closest?.("[data-chair-slot]");
    if (toy) toy.style.translate = "";
  }, {capture: true});
  doc.addEventListener("babyz-chair-tray", ({detail}) => {
    if ((detail?.chair ?? 0) !== chair) return;
    // SetUsed resets the frame counter, even during an earlier tap (0x62c297, 0x62e794-0x62e865).
    if (timer !== null) timers.clearTimeout(timer);
    advance(0);
  });
}

// Area_Kitchen::RunUpdate (Kitchen RVAs 0x4540–0x4735) checks the two cold doors once every 14 updates.
// The compressor and its last start belong to the room for the whole game, even between visits.
export function bindCompressor(doc, sounds, clock = globalThis) {
  if (!sounds?.clips?.length) return;
  const fridge = doc.getElementById("kitchen-fridge");
  const section = fridge.closest("section.house-room");
  let context = null, hum = null, running = false, started = 0, due = -1, timer = null;

  // A browser can start room audio after the first gesture. At volume 100 and pan −40 the right channel
  // loses 640 hundredths of a decibel (XSound::XSoundPlay, VA 0x4f2c87, as in back-yard.mjs).
  function unlock() {
    if (clock.AudioContext) (context ??= new clock.AudioContext()).resume();
  }
  doc.addEventListener("pointerup", unlock, {capture: true});
  doc.addEventListener("keydown", unlock, {capture: true});
  function play(action) {
    if (clock.AudioContext && !context) return;
    const audio = clock.playFoley(sounds, action, 0, "area");
    if (!audio || !context) return audio;
    const source = context.createMediaElementSource(audio), right = context.createGain();
    const merger = context.createChannelMerger(2);
    right.gain.value = 10 ** (-640 / 2000);
    source.connect(merger, 0, 0);
    source.connect(right).connect(merger, 0, 1);
    merger.connect(context.destination);
    audio.addEventListener("pause", () => source.disconnect(), {once: true});
    return audio;
  }

  const humDisabled = () => doc?.documentElement?.dataset?.babyzDisableFridgeHum === "true";
  function stopHum() {
    running = false;
    due = -1;
    hum?.pause();
    hum = null;
  }
  doc.addEventListener?.("babyz-scene-options-change", () => {
    if (humDisabled()) stopHum();
  });

  function update(now) {
    if (humDisabled()) {
      stopHum();
      return;
    }
    const draw = (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % 100;
    if (!running) {
      const open = fridge.dataset.open === "true" || fridge.dataset.freezerOpen === "true";
      if (draw >= (open ? 25 : 2) || now <= started + (open ? 350 : 2520)) return;
      running = true;
      started = now;
      due = now + 35;
      play("start");
      return;
    }
    if (due !== -1 && now > due) {
      due = -1;
      hum = play("hum");
      if (hum) hum.loop = true;
    }
    if (draw >= 95 && now >= started + 140) {
      running = false;
      play("stop");
      hum?.pause();
      hum = null;
    }
  }

  // The shell's count advances in other rooms too. Resume checks at the next multiple of 14 frames.
  // RealExitArea stops the room's recordings without rearming an already played hum.
  const interval = 14 * 30;
  const origin = clock.performance.now();
  let last = 0;
  function schedule() {
    const elapsed = Math.floor(clock.performance.now() - origin);
    const check = Math.max(last + 1, Math.floor(elapsed / interval) + 1);
    timer = clock.setTimeout(() => {
      if (section?.hidden) return;
      last = check;
      update(check * 14);
      schedule();
    }, check * interval - elapsed);
  }
  if (!section?.hidden) schedule();
  if (section) {
    new clock.MutationObserver(() => {
      clock.clearTimeout(timer);
      timer = null;
      if (!section.hidden) return schedule();
      hum?.pause();
      hum = null;
    }).observe(section, {attributes: true, attributeFilter: ["hidden"]});
  }
}

// The microwave and its food each get RunAlways on every active room frame (babyz/kitchen.md#microwave).
const MICROWAVE_UPDATE = 30;

// Each hot food owns its own SteamSprite. The page keeps the temperature while switching between
// the shelf drawing in the oven and the food the player carries (babyz/feeding.md#temperature).
function kitchenSteam(lines, clock) {
  if (!lines) return null;
  const frames = name => Array.from(lines.querySelectorAll(`[data-steam-frame="${name}"]`));
  const start = frames("Start"), loop = frames("Loop"), stop = frames("Stop");
  const bottom = Number(start[0].getAttribute("y")) + Number(start[0].getAttribute("height"));
  const active = new Map();
  let timer = null;
  function draw(item, state) {
    state.image?.remove();
    state.image = null;
    const source = state.group?.[state.index];
    if (!source) return;
    // FixRects centres each frame on the top edge and applies the change in bottom from Start.
    // Bottles turn in the hand. Foods and treats can change frame while carried or resting.
    let center, top;
    if (item.dataset.drawRect) {
      const [left, y, right] = item.dataset.drawRect.split(",").map(Number);
      center = Math.trunc((left + right) / 2);
      top = y;
    } else {
      const frame = Array.from(item.querySelectorAll("[data-away-frame],[data-food-frame],[data-toy-frame]"))
        .find(node => node.getAttribute("display") !== "none");
      if (!frame) return;
      center = Math.trunc(Number(frame.getAttribute("x")) + Number(frame.getAttribute("width")) / 2);
      top = Number(frame.getAttribute("y"));
    }
    const image = state.image = source.cloneNode(false);
    image.setAttribute("x", center - Math.trunc(Number(source.getAttribute("width")) / 2));
    image.setAttribute("y", top + Number(source.getAttribute("y")) - bottom);
    item.append(image);
  }
  function remove(item) {
    active.get(item)?.image?.remove();
    active.delete(item);
    if (!active.size) {
      clock.clearTimeout(timer);
      timer = null;
    }
  }
  function update() {
    for (const [item, state] of active) {
      if (!item.closest(".scene")) {
        remove(item);
        continue;
      }
      // ToySprite::alter_temperature adds one each update during heating. Once taken, a draw below
      // 20 subtracts one. Crossing 50 queues Start or Stop (Babyz.exe VAs 0x67983a–0x679963).
      const before = state.temperature;
      if (state.heating) state.temperature = Math.min(100, before + 1);
      else if ((Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % 100 < 20) {
        state.temperature = Math.max(0, before - 1);
      }
      if (before < 50 && state.temperature >= 50) {
        state.group = start;
        state.index = 0;
      } else if (state.group && ++state.index === state.group.length) {
        // Finish the current group before showing Stop. At 50 or warmer refill the queue with Loop.
        state.group = state.group === stop ? null : state.temperature >= 50 ? loop : stop;
        state.index = 0;
      }
      draw(item, state);
      if (!state.heating && !state.temperature && !state.group) remove(item);
    }
    timer = active.size ? clock.setTimeout(update, MICROWAVE_UPDATE) : null;
  }
  return {
    heat(item) {
      // set_temperature_delta (0x6795ce) leaves a hot item's current steam loop intact.
      const state = active.get(item);
      if (state) state.heating = true;
      else active.set(item, {heating: true, temperature: 0});
      if (timer === null) timer = clock.setTimeout(update, MICROWAVE_UPDATE);
    },
    move(from, to, taken = false) {
      const state = active.get(from);
      if (!state) return;
      active.delete(from);
      active.set(to, state);
      if (taken) state.heating = false;
      draw(to, state);
    },
    remove,
    leave() { for (const item of active.keys()) remove(item); },
  };
}

// Kitchen_Microwave holds one edible toy. RunClicks uses the whole appliance as the switch, except
// for a press on the toy behind an open door (Kitchen RVAs 0x3ea7–0x4317, babyz/kitchen.md#microwave).
function bindMicrowave(doc, oven, steam, clock) {
  if (!oven) return null;
  const [box] = rects(oven.dataset.microwave);
  const section = oven.closest("section.house-room");
  const chamber = oven.querySelector("[data-oven-food]");
  let food, takeRect, start = 0, remaining = 0, hum = null, timer = null;

  function play(action, count = 1) {
    // The door draws rand() % 3 to open and rand() % 2 to shut (no right shift).
    const index = count === 1 ? 0 : Math.floor((clock.Math ?? Math).random() * 32768) % count;
    const detail = {action, index};
    doc.dispatchEvent(new CustomEvent("babyz-microwave", {detail}));
    return detail.recording;
  }
  function show(mode) {
    oven.dataset.mode = mode;
    shown(oven.querySelector('[data-oven-frame="On"]'), mode === "on");
    shown(oven.querySelector('[data-oven-frame="Open"]'), mode === "open");
    shown(oven.querySelector('[data-oven-frame="Closed"]'), mode !== "open");
    // Leaving the Kitchen switches the light off without playing the door or switch sounds.
    oven.dispatchEvent(new Event("babyz-microwave-state"));
  }
  function interrupt() {
    clock.clearTimeout(timer);
    timer = null;
    start = remaining = 0;
    hum?.pause();
    hum = null;
  }
  if (section) {
    new clock.MutationObserver(() => {
      if (!section.hidden) return;
      interrupt();
      steam?.leave();
      show("off");
    }).observe(section, {attributes: true, attributeFilter: ["hidden"]});
  }
  // RunAlways tests both counts before decrementing. The hum repeats every 26 updates, without looping
  // a recording. At 1 the room plays both the door's closing sound and the switch-off (0x3058–0x3218).
  function update() {
    if (start === 30) play("beep");
    if (start === 12) {
      steam?.heat(food);
      play("on");
      remaining = start + 104;
    }
    if (remaining > 0 && remaining % 26 === 0) hum = play("hum");
    if (remaining === 1) {
      show("off");
      play("close", 2);
      play("off");
      hum = null;
    }
    start = Math.max(0, start - 1);
    remaining = Math.max(0, remaining - 1);
    timer = start || remaining ? clock.setTimeout(update, MICROWAVE_UPDATE) : null;
  }

  return {
    box,
    accepts: point => oven.dataset.mode === "open" && inside(box, point),
    put(stored) {
      // Draw uses the second AwayA frame when available (0x3674–0x36c4). The click rectangle always
      // uses the first (0x3ef9–0x3f21). Each has its bottom 15 above MWave_Entire's and its middle centred.
      const frames = Array.from(stored.querySelectorAll("[data-away-frame]"));
      const position = frame => {
        const [x, y, w, h] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
        const dx = Math.trunc((box[0] + box[2]) / 2) - Math.trunc((2 * x + w) / 2);
        return {dx, dy: box[3] - 15 - y - h, rect: [x + dx, box[3] - 15 - h, x + dx + w, box[3] - 15]};
      };
      const drawing = frames[1] ?? frames[0];
      takeRect = position(frames[0]).rect;
      const {dx, dy} = position(drawing);
      for (const frame of frames) shown(frame, frame === drawing);
      food = stored;
      chamber.append(stored);
      stored.setAttribute("transform", `translate(${dx} ${dy})`);
      delete stored.dataset.slot;
      shown(stored, true);
    },
    take(point, filled) {
      if (oven.dataset.mode !== "open") {
        interrupt();
        show("open");
        play("open", 3);
      } else if (filled && inside(takeRect, point)) {
        return true;
      } else {
        show(filled ? "on" : "off");
        play("close", 2);
        if (filled) {
          start = 40;
          timer = clock.setTimeout(update, MICROWAVE_UPDATE);
        }
      }
      return false;
    },
  };
}

// SetAdjRegion rows 10 and 11 of the current Area (0x626ea7, 0x627138). A food blob
// must fit in a single row. The Back Yard's ground belongs to a different row.
const STAIN_REGIONS = {
  Kitchen: {
    walls: [[303, 228, 400, 360], [443, 228, 545, 347], [594, 223, 762, 336], [810, 215, 887, 331],
            [924, 210, 1012, 343], [96, 15, 238, 362], [239, 205, 274, 364], [747, 92, 806, 160],
            [296, 0, 497, 127], [545, 0, 674, 124], [856, 0, 1023, 126]],
    floors: [[16, 423, 1011, 753], [297, 395, 991, 423], [679, 370, 921, 395]],
  },
  Nursery: {
    walls: [[548, 0, 992, 138], [134, 0, 533, 240], [0, 0, 102, 311]],
    floors: [[16, 484, 1003, 753], [85, 404, 528, 463]],
  },
  Playroom: {
    walls: [[0, 0, 420, 336], [700, 0, 1023, 322]],
    floors: [[0, 376, 935, 767], [935, 408, 1023, 767]],
  },
  "Family Room": {
    walls: [[417, 0, 1023, 89], [495, 90, 1023, 257], [857, 258, 1023, 366]],
    floors: [[0, 510, 1023, 767], [307, 385, 1023, 509], [200, 417, 306, 509]],
  },
  "Clothes Closet": {
    walls: [[0, 0, 233, 145], [814, 0, 901, 327], [943, 80, 996, 344]],
    // The second rectangle in the original has its top below its bottom and covers no pixels.
    floors: [[22, 445, 996, 746], [291, 867, 341, 444]],
  },
  "Back Yard": {walls: [[355, 176, 533, 273], [534, 227, 834, 298], [927, 181, 1023, 302], [143, 297, 258, 371]], floors: []},
  Attic: {walls: [], floors: [[35, 467, 970, 728]]},
};

function roomStains(doc, scene, layer, pictures, fridge, doors, draw, clock) {
  const {walls, floors} = STAIN_REGIONS[scene.dataset.room];
  // A seated baby aims at the same Area row 10 before testing whether the serving fits.
  scene.babyzFoodWalls = walls;
  const key = "babyz:" + scene.dataset.room + ":stains", marks = new Map();
  const timers = scene.babyzTimers ?? clock;
  function save() {
    if (doc.getElementById("babyz-storage")?.dataset.roomsRestored === "true") return;
    try {
      clock.localStorage?.setItem(key, JSON.stringify([...marks.values()]));
    } catch {
      // A full store or a file origin without storage still allows sponging.
    }
  }
  // Area::point_is_over_transitional_background_sprite excludes open fixtures. Their state change
  // also hides and reveals the marks already on the shut door or pane (0x685550, 0x65930b).
  const covers = [];
  if (scene === fridge.closest(".scene")) {
    for (const {container, state} of doors) covers.push({rect: container, open: () => fridge.dataset[state] === "true"});
    const closet = doc.getElementById("kitchen-closet"), oven = fridge.querySelector("[data-microwave]");
    if (closet) covers.push({rect: rects(closet.dataset.drop)[0], open: () => closet.dataset.open === "true"});
    // Kitchen_Microwave keeps its open byte separate. State 1 is heating (RVAs 0x3c5f, 0x3d9b).
    if (oven) covers.push({rect: rects(oven.dataset.microwave)[0], open: () => oven.dataset.mode === "on"});
    doc.addEventListener("babyz-fridge-door", refresh);
    oven?.addEventListener("babyz-microwave-state", refresh);
    scene.addEventListener("babyz-closet-door-open", refresh);
    scene.addEventListener("babyz-closet-door-close", refresh);
  }
  for (const pane of scene.querySelectorAll("[data-stain-area]")) {
    covers.push({rect: rects(pane.dataset.stainArea)[0], open: () => pane.checked});
    pane.addEventListener("change", refresh);
  }
  const covered = point => covers.some(({rect, open}) => open() && inside(rect, point));
  function refresh() {
    for (const [mark, record] of marks) shown(mark, !covered(record.point));
  }

  // Only the embedded and hosted PNG forms produced by the page writers belong here.
  const png = /^(?:data:image\/png;base64,[A-Za-z0-9+/]+={0,2}|\.\/assets\/[a-f0-9]{64}\.png)$/;
  function place(record, restoring) {
    const {color, floor, variant, point} = record;
    const frames = pictures[color][(floor ? 9 : 0) + variant];
    // InitStain sets the final bounds before SetDrawPoint. The earlier drip frames share that origin.
    const [left, top, width, height] = frames.at(-1);
    const x = point[0] - left - Math.trunc(width / 2), y = point[1] - top - Math.trunc(height / 2);
    const mark = doc.createElementNS("http://www.w3.org/2000/svg", "image");
    let timer;
    function show(index) {
      const [l, t, w, h, src] = frames[index];
      mark.setAttribute("x", x + l);
      mark.setAttribute("y", y + t);
      mark.setAttribute("width", w);
      mark.setAttribute("height", h);
      if (typeof src === "string" && png.test(src)) mark.setAttribute("href", src);
      else mark.removeAttribute("href");
      record.point = [x + l + Math.trunc(w / 2), y + t + Math.trunc(h / 2)];
      mark.dataset.foodStain = record.point.join(",");
      if (index + 1 < frames.length) timer = timers.setTimeout(() => show(index + 1), 30);
      else if (index && !restoring) save();
    }
    mark.addEventListener("babyz-wipe", () => {
      if (timer !== undefined) timers.clearTimeout(timer);
      marks.delete(mark);
      mark.remove();
      save();
    });
    marks.set(mark, record);
    // Host restores the saved draw centre and passes InitStain its existing variant. Only a
    // new mark gets the extra drip script (0x5e5195–0x5e5240, 0x62801c–0x628031).
    show(restoring ? frames.length - 1 : 0);
    layer.append(mark);
  }

  // A stored empty list means the last mark was wiped away after the room was imported.
  let savedMarks;
  try {
    savedMarks = clock.localStorage?.getItem(key);
  } catch {
    // A room can still open with its original marks when storage is unavailable.
  }
  let kept;
  try {
    kept = JSON.parse(savedMarks ?? scene.dataset.savedStains ?? "null");
  } catch {
    // Ignore a broken list without bringing back cleaned marks.
  }
  // Room-file imports and browser saves need the same frames and room bounds.
  scene.acceptsStain = saved => {
    const {width, height} = layer.viewBox.baseVal;
    const {color, floor, variant, point} = saved ?? {};
    return Number.isInteger(color) && Object.hasOwn(pictures, color) && typeof floor === "boolean" &&
      Number.isInteger(variant) && variant >= 0 && variant < (floor ? 2 : 9) &&
      Array.isArray(point) && point.length === 2 && point.every(Number.isInteger) &&
      inside([0, 0, width, height], point);
  };
  if (Array.isArray(kept)) {
    for (const saved of kept.slice(0, 20)) {
      if (!scene.acceptsStain(saved)) continue;
      const {color, floor, variant, point} = saved;
      place({color, floor, variant, point}, true);
    }
    refresh();
    // Window and food closet settings can load after the refrigerator binds.
    doc.addEventListener("DOMContentLoaded", refresh, {once: true});
  }
  return (color, rect, point, coversRow) => {
    const wall = coversRow(rect, walls) && !covered(point);
    if (!wall && !coversRow(rect, floors)) return false;
    if (marks.size >= 20) return false;
    place({color: Number(color), floor: !wall, variant: draw(wall ? 9 : 2), point}, false);
    save();
    return true;
  };
}

export function bindKitchenFridge(doc, clock = doc?.babyzSimClock ?? globalThis) {
  const fridge = doc.getElementById("kitchen-fridge");
  if (!fridge) return;
  const scene = fridge.closest(".scene");
  const chest = doc.getElementById("babyz-chest");
  const rooms = chest ? Array.from(doc.querySelectorAll(".scene")) : [scene];
  // FixRects (0x62df45-0x62e132) gives each chair's three places from left to right, relative to the tray's
  // left and bottom. Keep the first three saved slot numbers and give the reversed chair the next three.
  const tray = scene.dataset.chairTray?.split(",").map(Number);
  const second = scene.dataset.secondChairTray && doc.getElementById("second-chair");
  const trays = tray ? [tray] : [];
  if (second) {
    trays.push(scene.dataset.secondChairTray.split(",").map(Number));
    doc.addEventListener("babyz-bind-playmate", () => shown(second, true));
    if (scene.querySelector("[data-playmate]")) shown(second, true);
  }
  for (const chair of trays.keys()) bindTrayMotion(doc, scene, clock, chair);
  const places = trays.flatMap(([left, , , bottom], chair) => {
    const offsets = chair ? [[20, -10], [60, -15], [100, -20]] : [[60, -20], [100, -15], [135, -10]];
    return offsets.map(([x, y]) => [left + x, bottom + y]);
  });
  function trayFree(slot) {
    return Number.isSafeInteger(slot) && places[slot] && !scene.querySelector(`[data-chair-slot="${slot}"]`);
  }
  function onTray(toy, point, fromBaby = false, chair = 0) {
    // GetDropTest takes the draw point. MoveAlpoInside rounds each distance and chooses the middle on a tie,
    // then the right before the left. An occupied nearest place refuses the toy (VA 0x62cefa, 0x62d004).
    // Action 450 calls MoveAlpoInside directly, without the player's GetDropTest (0x5c630d-0x5c6333).
    if (!fromBaby) chair = trays.findIndex(rect => inside(rect, point));
    if (!trays[chair] || (chair === 1 && second.getAttribute("display") === "none")) return false;
    const first = chair * 3;
    const [left, middle, right] = places.slice(first, first + 3)
      .map(([x, y]) => Math.round(Math.hypot(point[0] - x, point[1] - y)));
    const slot = first + (middle <= Math.min(left, right) ? 1 : left < right ? 0 : 2);
    if (!trayFree(slot)) return false;
    toy.dataset.chairSlot = String(slot);
    return true;
  }
  function positionOnTray(toy, [left, top, right, bottom]) {
    // PositionToysOnTray sets the draw point half the current frame's height above its place (VA 0x62c59f).
    // A saved tray item must remain accessible if the house opens with just one baby.
    if (Number(toy.dataset.chairSlot) >= 3) shown(second, true);
    const [x, y] = places[toy.dataset.chairSlot];
    const dx = x - left - Math.trunc((right - left) / 2);
    const dy = y - top - 2 * Math.trunc((bottom - top) / 2);
    toy.setAttribute("transform", `translate(${dx} ${dy})`);
  }
  if (tray) scene.addEventListener("babyz-chair-drop", event => {
    const {toy, point, rect, fromBaby, chair, slot} = event.detail;
    if (slot !== undefined) {
      if (!trayFree(slot)) return;
      toy.dataset.chairSlot = String(slot);
    } else if (!onTray(toy, point, fromBaby, chair)) return;
    positionOnTray(toy, rect);
    event.preventDefault();
  });
  if (tray) scene.addEventListener("babyz-chair-position", ({detail}) => positionOnTray(detail.toy, detail.rect));
  // Append shelves in saved order. Each door controls only its own clipped drawing and its own slots.
  const doors = [], slots = [];
  for (const name of ["fridge", "freezer", "left", "middle"]) {
    const key = field => name === "fridge" ? field : name + field[0].toUpperCase() + field.slice(1);
    const [container] = rects(fridge.dataset[key("container")]);
    if (!container) continue;
    const door = {name, container, state: key("open"), opening: rects(fridge.dataset[key("opening")])[0],
                  closing: rects(fridge.dataset[key("closing")]), first: fridge.dataset[key("first")],
                  slot: slots.length};
    doors.push(door);
    for (const rect of rects(fridge.dataset[key("slots")])) slots.push({door, rect});
  }
  const steam = kitchenSteam(fridge.querySelector("[data-steam-lines]"), clock);
  const oven = bindMicrowave(doc, fridge.querySelector("[data-microwave]"), steam, clock);
  // The microwave follows the cabinet slots. A loose treat keeps this slot in its own room record.
  const ovenSlot = slots.length;
  const contents = slots.map(() => null);
  if (oven) contents.push(null);
  for (const stored of fridge.querySelectorAll("[data-stored]")) contents[Number(stored.dataset.slot)] = stored;
  const {width, height} = fridge.viewBox.baseVal;
  // Restore before placing the door's stains. The left cabinet cannot be opened or shut
  // in a narrow shell (Kitchen RVA 0x2bfa). Keep the saved choice for the wider layout.
  for (const door of doors) {
    if (door.name === "left" && width <= 950) continue;
    let open = false;
    try {
      open = clock.localStorage?.getItem("babyz:Kitchen:door:" + door.name) === "1";
    } catch {
      // Without storage each cabinet starts shut.
    }
    if (open) drawDoor(true, door);
  }
  // (rand() >> 2) % count, as the food modules draw.
  const draw = count => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % count;
  const timers = scene.babyzTimers ?? clock;
  const stains = new Map(), frames = doc.getElementById("food-stain-frames");
  if (frames) {
    const pictures = JSON.parse(frames.textContent);
    for (const room of rooms) {
      const layer = room.querySelector(".food-stains");
      if (layer && Object.hasOwn(STAIN_REGIONS, room.dataset.room)) {
        stains.set(room, roomStains(doc, room, layer, pictures, fridge, doors, draw, clock));
      }
    }
  }
  function roomPoint(event, view = fridge) {
    const matrix = view.getScreenCTM();
    if (!matrix) return null;
    const point = view.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  for (const chair of trays.keys()) bindChair(chair);
  function bindChair(chair) {
    const prefix = chair ? "second-chair" : "chair";
    const group = doc.getElementById(prefix + "-body");
    if (!group) return;
    const toy = group.firstElementChild, hit = toy.querySelector("[data-chair-grab]");
    const trayFrames = doc.getElementById(prefix + "-tray-frames");
    const poses = name => Array.from(toy.querySelectorAll(`[data-chair-pose="${name}"]`));
    const [rest] = poses("RestingA"), grabbed = poses("GrabbedA"), dropped = poses("DroppedA");
    const rectKey = chair ? "secondChairRect" : "chairRect";
    const sitKey = chair ? "secondChairSit" : "chairSit";
    const trayKey = chair ? "secondChairTray" : "chairTray";
    (scene.babyzChairs ??= [])[chair] = {toy, view: toy.ownerSVGElement, rectKey};
    const [left, top] = scene.dataset[rectKey].split(",").map(Number);
    const translation = item => /^translate\((\S+) (\S+)\)$/.exec(item.getAttribute("transform")).slice(1).map(Number);
    const friction = 70 + draw(5), elasticity = 5 + draw(11); // InitToyExtraCode, 0x62bad5
    const handSampler = createHandSampler();
    let frame = rest, timer = null, grip = null, motion = null, moving = false;
    function bounds() {
      const [x, y, w, h] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
      return {left: x, top: y, right: x + w, bottom: y + h};
    }
    function contents() {
      return Array.from(scene.querySelectorAll("[data-chair-slot]")).filter(item =>
        !item.dataset.held && Math.floor(Number(item.dataset.chairSlot) / 3) === chair);
    }
    function seat(point) {
      const detail = {chair, point};
      scene.dispatchEvent(new CustomEvent("babyz-chair-move", {detail}));
      return detail.occupied;
    }
    // IsChairEmpty includes both the baby and all three tray links (0x62ce92).
    const empty = () => !contents().length && !seat(scene.dataset[sitKey].split(",").map(Number));
    function place([x, y]) {
      const rect = bounds();
      const [minX, minY, maxX, maxY] = moving ? [-200, -300, width + 200, height + 200] : [0, 0, width, height];
      x = Math.max(minX - rect.left, Math.min(maxX - rect.right, x));
      y = Math.max(minY - rect.top, Math.min(maxY - rect.bottom, y));
      toy.setAttribute("transform", `translate(${x} ${y})`);
      const l = x + rect.left, t = y + rect.top, r = x + rect.right, b = y + rect.bottom;
      const point = [Math.trunc((l + r) / 2), Math.trunc((t + b) / 2) - 50];
      // The planner measures the object in the hand by its outer group. The body
      // has the translation and the tray uses its own, so give it the room bounds.
      group.rect = [l, t, r, b];
      scene.dataset[rectKey] = group.rect.join(",");
      scene.dataset[sitKey] = point.join(",");
      // FixRects (0x62dc16) moves the tray with the chair. The shared group draws
      // both below the seated baby and over its belly, including during a tap.
      trayFrames.setAttribute("transform", `translate(${l - left} ${t - top})`);
      const tray = trays[chair], dx = l + (chair ? 30 : -30) - tray[0], dy = t + 20 - tray[1];
      tray.splice(0, 4, tray[0] + dx, t + 20, r, t + 80);
      scene.dataset[trayKey] = tray.join(",");
      for (const at of places.slice(3 * chair, 3 * chair + 3)) {
        at[0] += dx;
        at[1] += dy;
      }
      for (const item of contents()) {
        const [a, b] = translation(item);
        item.setAttribute("transform", `translate(${a + dx} ${b + dy})`);
      }
      seat(point);
    }
    function showPose(next) {
      shown(frame, false);
      frame = next;
      shown(frame, true);
      shown(group.querySelector("use"), frame === rest);
      for (const key of ["x", "y", "width"]) hit.setAttribute(key, frame.getAttribute(key));
    }
    function move(event, point = roomPoint(event)) {
      if (!grip || grip.id !== event.pointerId) return;
      if (!point) return;
      grip.previous = handSampler.sample(event, point);
      grip.at = point;
      // GetHoldMagic is (300, 300) for both filmstrips (slot +0x2e8, 0x598b90).
      place([point[0] - 300, point[1] - 300]);
    }
    // Let a press on a baby in front reach it first, as for the cabinet doors.
    scene.addEventListener("pointerdown", event => {
      if (event.target !== hit || !event.isPrimary || event.button !== 0 || grip ||
          scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
      const point = roomPoint(event);
      if (!point) return;
      motion?.stop();
      moving = false;
      timers.clearTimeout(timer);
      handSampler.reset();
      grip = {id: event.pointerId, origin: translation(toy), at: point, previous: point};
      scene.dataset.heldToy = group.id;
      showGrabTip(doc, group);
      toy.dataset.held = "true";
      hit.setPointerCapture(event.pointerId);
      // RunClicksGrabbed and RunClicksDropped keep RestingA on a loaded chair (0x62c516, 0x62c558).
      showPose(empty() ? grabbed[0] : rest);
      move(event, point);
      doc.dispatchEvent(new Event("babyz-chair-pickup"));
    });
    hit.addEventListener("pointermove", move);
    function release(event) {
      if (!grip || grip.id !== event.pointerId) return;
      const cancel = event.type !== "pointerup";
      if (!cancel) move(event);
      const {origin, at, previous} = grip;
      grip = null;
      delete scene.dataset.heldToy;
      delete toy.dataset.held;
      if (cancel) {
        showPose(rest);
        place(origin);
        if (motion) {
          moving = true;
          motion.resume();
        }
        return;
      }
      if (empty()) {
        let index = 0;
        function step() {
          showPose(dropped[index++] ?? rest);
          place(translation(toy));
          if (frame !== rest) timer = timers.setTimeout(step, 30);
        }
        step();
      }
      if (gentle(at, previous)) doc.dispatchEvent(new Event("babyz-chair-drop-sound"));
      moving = true;
      motion = {
        toy, scene, width, height, highChair: true, bounds, place, friction: () => friction, elasticity,
        dx: at[0] - previous[0], dy: at[1] - previous[1], contact() {},
        rest() {
          motion = null;
          moving = false;
          place(translation(toy));
        },
      };
      doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail: motion}));
      if (!motion?.stop) {
        motion = null;
        moving = false;
      }
    }
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) hit.addEventListener(type, release);
  }
  function drawDoor(open, {name, state}) {
    fridge.dataset[state] = String(open);
    // A refrigerator magnet disappears with the door it sticks to (Sprite_Kitchen_Magnet::Draw, VA 0x633422).
    for (const node of doc.querySelectorAll(`[data-${name}-shown]`)) {
      shown(node, node.dataset[name + "Shown"] === (open ? "open" : "shut"));
    }
  }
  function setOpen(open, door) {
    drawDoor(open, door);
    const {name} = door;
    try {
      clock.localStorage?.setItem("babyz:Kitchen:door:" + name, open ? "1" : "0");
    } catch {
      // A full store still allows the player to use each cabinet.
    }
    // The wall doors share the food closet's list. Both cold doors use Sounds_Area_Kitchen_Fridge.
    if (name === "left" || name === "middle") {
      scene.dispatchEvent(new Event(open ? "babyz-closet-door-open" : "babyz-closet-door-close"));
    } else doc.dispatchEvent(new CustomEvent("babyz-fridge-door", {detail: {open}}));
  }
  function openSlot(hand, point) {
    // The hand selects a slot, but the toy's draw point has to be inside the same open cabinet.
    return slots.findIndex(({door, rect}) => inside(rect, hand) && fridge.dataset[door.state] === "true" &&
      inside(door.container, point));
  }
  function foodSlot(hand, point) {
    return oven?.accepts(point) ? ovenSlot : openSlot(hand, point);
  }
  function putOnShelf(stored, slot, toy) {
    if (slot === ovenSlot) {
      oven.put(stored);
      steam?.move(toy, stored);
      contents[slot] = stored;
      return;
    }
    // Entering a cabinet immediately removes steam (ToySprite::on_add_to_toy_chest, VA 0x679580).
    steam?.remove(toy);
    // MoveAlpoInside keeps the toy in the slot (VA 0x65ccdf-0x65cd2a). Draw uses the row's away frame.
    const [index, dx, dy] = JSON.parse(stored.dataset.places)[slot];
    for (const image of stored.querySelectorAll("[data-away-frame]")) {
      shown(image, Number(image.dataset.awayFrame) === index);
    }
    const shelf = `[data-${slots[slot].door.name}-shown="open"]`;
    if (!stored.closest(shelf)) fridge.querySelector(shelf).append(stored);
    stored.setAttribute("transform", `translate(${dx} ${dy})`);
    stored.dataset.slot = String(slot);
    contents[slot] = stored;
    shown(stored, true);
  }
  // State 34 takes a single serving, never the container. Each baby can hold one portion, including
  // a bite taken back out of its mouth. A thrown portion keeps its drawing until it hits the floor.
  const heldPortions = new Map();
  function makePortion(food, flavor, room = scene) {
    const kind = food === "cookie" || food === "cracker" ? "treat" : food;
    const model = Array.from(scene.querySelectorAll("[data-food-portion]"))
      .find(item => item.dataset.foodPortion === kind);
    if (!model) return;
    const view = model.content.firstElementChild.cloneNode(true);
    const portion = view.firstElementChild;
    let index = 1;
    while (doc.getElementById("food-blob-" + index)) index++;
    portion.id = "food-blob-" + index;
    portion.dataset.flavor = String(flavor);
    portion.dataset.serving = food;
    room.append(view);
    return portion;
  }
  function serve(detail, food, flavor, room = detail.scene) {
    const actor = detail.actor || "main";
    if (heldPortions.has(actor)) return;
    const portion = makePortion(food, flavor, room);
    if (!portion) return;
    portion.dataset.babyHolder = actor;
    heldPortions.set(actor, portion);
    // The tray, food fight and bite taken back out of the mouth all attach a shift sprite
    // (0x55d6c6, 0x533cdb, 0x5c6a5f). Only while attached can the hand tug the serving.
    const hit = portion.querySelector("[data-serving-hit]");
    if (hit) {
      const scene = portion.closest(".scene");
      const point = event => roomPoint(event, portion.ownerSVGElement);
      hit.setAttribute("pointer-events", "all");
      hit.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0 || heldPortions.get(actor) !== portion ||
            scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
        doc.dispatchEvent(new CustomEvent("babyz-utensil-tug", {detail: {toy: portion, hit, event, point, take}}));
      });
      function take(event) {
        const at = point(event);
        if (!at || heldPortions.get(actor) !== portion) return false;
        const transfer = new CustomEvent("babyz-food-transfer", {
          cancelable: true, detail: {portion, hit, event, point: at, roomPoint: point},
        });
        doc.dispatchEvent(transfer);
        if (!transfer.defaultPrevented) return false;
        releasePortion({actor, toy: portion.id});
        scene.dispatchEvent(new CustomEvent("babyz-toy-taken", {detail: {toy: portion, actor}}));
        return true;
      }
    }
    detail.portion = portion;
    return portion;
  }
  function scoop(container, detail) {
    const {foodKind, taken, capacity, flavor} = container.dataset;
    if (!(Number(taken) < Number(capacity)) || !serve(detail, foodKind, flavor, container.closest(".scene"))) return;
    // The tray calls SetUsed before on_grab_food. State 18 on the floor calls on_grab_food
    // directly (0x533d40), without the extra drop sound.
    if (!detail.floor) container.dispatchEvent(new Event("babyz-chair-tap"));
    container.dataset.taken = String(Number(taken) + 1);
    container.dispatchEvent(new CustomEvent("babyz-food-dip", {detail: {portion: true}}));
  }
  function releasePortion({actor = "main", toy}) {
    const portion = heldPortions.get(actor);
    if (!portion || portion.id !== toy) return;
    heldPortions.delete(actor);
    delete portion.dataset.babyHolder;
    portion.querySelector("[data-serving-hit]")?.setAttribute("pointer-events", "none");
    return portion;
  }
  doc.addEventListener("babyz-treat-eaten", ({detail}) => releasePortion(detail)?.ownerSVGElement.remove());
  doc.addEventListener("babyz-toy-baby-drop", ({detail}) => {
    const portion = releasePortion(detail);
    if (portion) throwPortion(portion, detail);
  });
  doc.addEventListener("babyz-food-hand", ({detail}) => serve(detail, detail.food, detail.flavor));
  doc.addEventListener("babyz-food-take", ({detail}) => {
    // MakeFoodBlob reads flavor 13 after clearing the Spoon (0x63d67e–0x63d70a).
    detail.portion = makePortion(detail.food, 13, detail.scene);
  });
  doc.addEventListener("babyz-food-fling", event => {
    const {food, flavor, point} = event.detail;
    const portion = event.detail.portion ?? makePortion(food, flavor, event.detail.scene);
    if (!portion) return;
    event.preventDefault();
    throwPortion(portion, event.detail, point);
  });
  function throwPortion(toy, detail, point) {
    // Once released, a portion is in flight, outside the set of toys available for pickup.
    delete toy.dataset.toyKind;
    // The Kitchen supplies the drawing even when a Spoon has travelled to another room.
    const room = toy.closest(".scene");
    const roomBox = room === scene ? null : room?.querySelector(".food-stains, svg:not(.movable-toy)")?.viewBox?.baseVal;
    const roomWidth = roomBox?.width || width, roomHeight = roomBox?.height || height;
    if (roomBox && toy.ownerSVGElement?.setAttribute) {
      toy.ownerSVGElement.setAttribute("viewBox", `0 0 ${roomWidth} ${roomHeight}`);
    }
    const servingTimers = room === scene ? timers : room.babyzTimers ?? clock;
    const stain = stains.get(room);
    const [left, top, right, bottom] = toy.dataset.drawRect.split(",").map(Number);
    if (point) {
      const x = point[0] - Math.trunc((left + right) / 2), y = point[1] - Math.trunc((top + bottom) / 2);
      toy.setAttribute("transform", `translate(${x} ${y})`);
    }
    toy.dataset.looseServing = "";
    let timer, step = 0;
    // Sprite_FoodBlob::HandleBabyCollisions (0x626857–0x626927). An aimed throw gets the first
    // three checks without a percentage draw. Only such a throw can hit another baby (0x557821).
    let delay = detail.delay ?? 0, guaranteed = detail.aimed ? 3 : 0;
    function collide([x, y], coversRow) {
      if (delay > 0 && --delay > 0) return false;
      if (guaranteed) guaranteed--;
      else if (draw(100) >= 20) return false;
      const center = [x + Math.trunc((left + right) / 2), y + Math.trunc((top + bottom) / 2)];
      if (detail.aimed) {
        const drawing = {toyTargets: true, food: true};
        room.dispatchEvent(new CustomEvent("babyz-draw-order", {detail: drawing}));
        const hit = drawing.babies && [...drawing.babies].find(([view, baby]) =>
          view !== detail.thrower && inside(baby.rect, center));
        if (hit) {
          // A direct hit sets the depth before the countdown starts (0x626b60–0x626b70).
          toy.dataset.foodSplat = "";
          hit[1].foodHit?.(detail.thrower);
          settle();
          return true;
        }
      }
      if (!stain(toy.dataset.foodColor, [x + left, y + top, x + right, y + bottom], center, coversRow)) return false;
      doc.dispatchEvent(new Event("babyz-food-splat"));
      toy.ownerSVGElement.remove();
      return true;
    }
    function settle() {
      // RunUpdate sounds the stationary blob and sets five updates left (0x62670a–0x6267b5).
      // PopScriptOnHoldPoint precedes the two SetFudgerNow calls, so each new scale shows on
      // the next update. The fifth frame draws before the sprite is deleted (0x5f331b, 0x5f34bb).
      if (step === 0) doc.dispatchEvent(new Event("babyz-food-splat"));
      else if (step === 1) toy.dataset.foodSplat = "";
      else if (step === 6) {
        toy.ownerSVGElement.remove();
        return;
      } else {
        doc.dispatchEvent(new CustomEvent("babyz-food-frame", {
          detail: {portion: toy, step, width: roomWidth, height: roomHeight},
        }));
      }
      step++;
      timer = servingTimers.setTimeout(settle, 30);
    }
    const motion = {
      toy, scene: room, width: roomWidth, height: roomHeight, dx: detail.dx ?? 0, dy: detail.dy ?? 0, elasticity: 0,
      bounds: () => ({left, top, right, bottom}),
      collide: stain ? collide : undefined,
      contact() {},
      rest() { timer = servingTimers.setTimeout(() => { if (!motion.checkHit?.()) settle(); }, 30); },
    };
    toy.addEventListener("babyz-food-lift", () => {
      motion.stop?.();
      if (timer !== undefined) servingTimers.clearTimeout(timer);
      doc.dispatchEvent(new Event("babyz-food-grab"));
      toy.ownerSVGElement.remove();
    }, {once: true});
    doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail: motion}));
    // A portion already on the floor may have no movement and no scheduled rest callback.
    if (!motion.stop && timer === undefined) motion.rest();
  }
  function bindFood(toy) {
    const stored = fridge.querySelector(`[data-food="${toy.id}"]`);
    const away = chest && doc.getElementById("chest-picture-" + toy.dataset.foodKind)?.firstElementChild;
    const view = away && toy.closest("svg");
    const toyTimers = away && scene.babyzTimers?.forToy?.();
    const timers = toyTimers ?? scene.babyzTimers ?? clock;
    let room = scene;
    const magic = toy.dataset.holdMagic.split(",").map(Number);
    const hit = toy.querySelector("rect");
    const rest = ["x", "y", "width", "height"].map(key => Number(hit.getAttribute(key)));
    rest[2] += rest[0];
    rest[3] += rest[1];
    // The portions taken with the spoon pick each group's level. A level the filmstrip lacks leaves the frame shown,
    // as PushGroup is skipped for a missing comment (Sprite_Food_Container::on_new_food_level, VA 0x69de46).
    const framesNamed = name => Array.from(toy.querySelectorAll(`[data-food-frame="${name}"]`));
    const group = name => {
      const at = foodLevel(Number(toy.dataset.taken ?? 0));
      return framesNamed(at ? `${name}-${at}` : name);
    };
    const resting = () => group("resting")[0];
    // A new food draws its friction as 28 + (rand() >> 2) % 5 and its bounce as 15 + (rand() >> 2) % 11 (the jars'
    // modules RVA 0x119d-0x11b2, 0x1210-0x1225, the bowls' 0x119c-0x11b1, 0x120f-0x1224).
    const friction = 28 + draw(5), elasticity = 15 + draw(11);
    let pointer = null, frame = null, timer = null, from = null, previous = null, motion = null;
    const handSampler = createHandSampler();
    let hand = null;
    function translation() {
      return /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
    }
    function place([x, y]) {
      toy.setAttribute("transform", `translate(${x} ${y})`);
    }
    function show(next) {
      if (!next) return;
      if (frame) shown(frame, false);
      shown(next, true);
      frame = next;
      if (!toy.dataset.held && (toy.dataset.chairSlot !== undefined || toy.dataset.cribX !== undefined)) {
        const [x, y, w, h] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
        const rect = [x, y, x + w, y + h];
        if (toy.dataset.chairSlot !== undefined) positionOnTray(toy, rect);
        else {
          const {center, at} = cribPlace(toy, rect, Number(toy.dataset.cribX));
          toy.dataset.cribX = String(center);
          place(at);
        }
      } else if (!toy.dataset.held && !motion && toy.getAttribute("display") !== "none") {
        const [x, y] = translation(), [cx, cy] = clip([x, y]);
        if (cx !== x || cy !== y) place([cx, cy]);
      }
    }
    function play(frames, then) {
      // One frame each update, then the next group.
      timers.clearTimeout(timer);
      timer = null;
      let index = 0;
      const step = () => {
        if (index < frames.length) {
          show(frames[index++]);
          timer = timers.setTimeout(step, 30);
        } else {
          timer = null;
          then?.();
        }
      };
      step();
    }
    function sample(event, point) {
      hand = point;
      return handSampler.sample(event, point);
    }
    function event(type) {
      toy.dispatchEvent(new CustomEvent(type, {bubbles: true, detail: {food: toy.dataset.foodKind}}));
    }
    function grab(pointerEvent, point, slot) {
      // The hand stops a food that moves.
      motion?.stop();
      liftFromCrib(toy, previous);
      pointer = pointerEvent.pointerId;
      from = slot;
      handSampler.reset();
      hand = null;
      sample(pointerEvent, point);
      room.dataset.heldToy = toy.id;
      showGrabTip(doc, toy);
      toy.dataset.held = "true";
      shown(toy, true);
      // The rectangle, which takes pointer events itself, holds the capture, as the bottle's does.
      hit.setPointerCapture(pointerEvent.pointerId);
      // The hand holds the food at its hold magic (AlpoSprite::GetHoldPoint, VA 0x642140), showing Grabbed0 once
      // through (ToySprite::RunClicksGrabbed, VA 0x679cce).
      place([point[0] - magic[0], point[1] - magic[1]]);
      play(group("grabbed"));
      event("babyz-fridge-food-pickup");
    }
    function store(slot) {
      putOnShelf(stored, slot, toy);
      timers.clearTimeout(timer);
      timer = null;
      shown(toy, false);
    }
    function putAway() {
      // The page keeps the food hidden for the food closet to give again as a new food.
      timers.clearTimeout(timer);
      timer = null;
      shown(toy, false);
      steam?.remove(toy);
      toy.dataset.putAway = "";
      travel(scene);
    }
    function clip([x, y]) {
      // ClipToPlaypen keeps the rectangle inside the room (0x6428a6-0x642996).
      return [Math.max(-rest[0], Math.min(width - rest[2], x)), Math.max(-rest[1], Math.min(height - rest[3], y))];
    }
    // AlpoSprite::DoDefaultPhysics moves a food that nothing holds (the food modules' slots +0x398 to +0x3a0), with
    // the rectangle of the frame it shows, as Sprite_Food_Container::RunUpdate keeps the food's rectangle on its
    // filmstrip (VA 0x69e51d). A food container has no rotation of its own, so it keeps upright. Each floor contact
    // plays foley type 4, which the module's own foley passes to AlpoSprite::PlayFoleySound (the food modules' RVA
    // 0x1450-0x151e, VA 0x643e18). The Kitchen keeps the place again when the motion ends.
    function fall(dx, dy, fromRest = false) {
      const request = {
        toy, scene: room, width, height, dx, dy, fromRest, elasticity: toy.babyzPhysics?.elasticity ?? elasticity,
        friction: () => toy.babyzPhysics?.friction ?? friction,
        contact: () => event("babyz-fridge-food-contact"),
        bounds() {
          const [x, y, w, h] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
          return {left: x, top: y, right: x + w, bottom: y + h};
        },
        rest() {
          motion = null;
          const [x, y] = translation(), [cx, cy] = clip([x, y]);
          if (cx !== x || cy !== y) place([cx, cy]);
          saveFoods();
        },
      };
      doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail: request}));
      motion = request.stop ? request : null;
    }
    function travel(target) {
      if (!target || room === target) return;
      room = target;
      room.append(view);
      toyTimers?.moveTo(room);
    }
    function storeInChest(slot) {
      toy.dataset.chestSlot = String(slot);
      timers.clearTimeout(timer);
      timer = null;
      shown(toy, false);
      steam?.remove(toy);
    }
    function spill() {
      delete toy.dataset.chestSlot;
      shown(toy, true);
      show(resting());
      const x = Math.trunc((width - rest[0] - rest[2]) / 2);
      place([x, Math.trunc((height - rest[1] - rest[3]) / 2)]);
      fall(0, 0);
      if (!motion) place([x, height - rest[3]]);
    }
    function restoreSlot(slot) {
      const detail = {toy, frame: away, slot, accepted: false};
      toy.dispatchEvent(new CustomEvent("babyz-chest-restore", {bubbles: true, detail}));
      // When the chest binds after the Kitchen it asks again once its slots are ready.
      if (detail.accepted || chest.dataset.ready === undefined) storeInChest(slot);
      else {
        spill();
        saveFoods();
      }
    }
    if (away) {
      toy.addEventListener("babyz-chest-sync", () => restoreSlot(Number(toy.dataset.chestSlot)));
      toy.addEventListener("babyz-chest-transfer", ({detail}) => {
        if (detail.slot !== null) storeInChest(detail.slot);
        else {
          travel(detail.scene);
          spill();
        }
        saveFoods();
      });
      toy.addEventListener("babyz-chest-take", ({detail}) => {
        if (pointer !== null || toy.dataset.chestSlot === undefined) return;
        travel(detail.scene);
        const point = roomPoint(detail.pointer, view);
        if (!point) return;
        // Cancellation can still return this exact container to its original slot.
        grab(detail.pointer, point, null);
        detail.taken = true;
      });
    }
    function release(pointerEvent, cancel) {
      if (pointerEvent.pointerId !== pointer) return;
      pointer = null;
      delete room.dataset.heldToy;
      delete toy.dataset.held;
      finishCribLift(toy, cancel);
      drop(pointerEvent, cancel);
      // The Kitchen keeps where its foods are once the hand lets go (restoreFoods).
      saveFoods();
    }
    function drop(pointerEvent, cancel) {
      if (cancel) {
        // A cancelled hold puts the food back where it was taken.
        if (toy.dataset.chestSlot !== undefined) restoreSlot(Number(toy.dataset.chestSlot));
        else if (from === "closet") putAway();
        else if (from !== null && !contents[from]) store(from);
        else {
          place(previous ?? translation());
          timers.clearTimeout(timer);
          timer = null;
          show(resting());
          // A motion that the grab held goes on.
          motion?.resume();
        }
        return;
      }
      motion = null;
      const point = roomPoint(pointerEvent, view || fridge) ?? hand;
      delete toy.dataset.chestSlot;
      delete toy.dataset.chairSlot;
      // RunClicks takes the hand's move since the previous update as the food's velocity (VA 0x640873).
      const before = sample(pointerEvent, point);
      const slow = gentle(point, before);
      // A gentle release asks the open cabinet's drop test, which takes the food's draw point inside the cabinet's
      // rectangle (SpriteContainer::GetDropTest, VA 0x665809). MoveAlpoInside then takes the first slot under the
      // hand, only an empty one, and plays the food's drop (VA 0x65cc19-0x65ccd9).
      const [x, y] = translation();
      // XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero (VA 0x42c6f7-0x42c718).
      const [fx, fy, fw, fh] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
      const drawPoint = [Math.trunc((2 * (x + fx) + fw) / 2), Math.trunc((2 * (y + fy) + fh) / 2)];
      if (slow && away) {
        const drop = {toy, frame: away, point: drawPoint, hand: point, slot: null};
        toy.dispatchEvent(new CustomEvent("babyz-chest-drop", {bubbles: true, detail: drop}));
        if (drop.slot !== null) return storeInChest(drop.slot);
      }
      const slot = slow && room === scene ? foodSlot(point, drawPoint) : -1;
      if (slot >= 0 && !contents[slot]) {
        store(slot);
        if (slot !== ovenSlot) event("babyz-fridge-food-drop");
        return;
      }
      // Then the food closet's drop test, which the closet module answers (SpriteCloset::GetDropTest, VA 0x6618b3).
      // MoveAlpoInside deletes the food and plays its slow drop (VA 0x6615c1).
      const detail = {kind: toy.dataset.foodKind, point: drawPoint, scene};
      const ask = new CustomEvent("babyz-closet-drop", {bubbles: true, cancelable: true, detail});
      if (slow && room === scene) toy.dispatchEvent(ask);
      if (ask.defaultPrevented) {
        putAway();
        event("babyz-fridge-food-drop");
        return;
      }
      const seated = slow && (room === scene ? onTray(toy, drawPoint) : dropInCrib(toy, drawPoint, rest));
      if (!seated) place(clip([x, y]));
      // The base drop handler plays the drop below 30 (0x641230-0x64124f), then Dropped0 and Resting0 show
      // (ToySprite::RunClicksDropped, VA 0x679dc1).
      if (slow) event("babyz-fridge-food-drop");
      play(group("dropped"), () => show(resting()));
      // A food left outside the tray and crib falls from where the hand let it go.
      if (!seated) fall(point[0] - before[0], point[1] - before[1]);
    }
    toy.babyzCheckRest = (rect, behind) => {
      if (frame && timer === null && !motion && room.babyzNeedsFall?.(toy, rect, behind)) fall(0, 0, true);
    };
    toy.addEventListener("babyz-clean-up-toy", () => {
      motion?.stop();
      motion = null;
      putAway();
    });
    toy.addEventListener("babyz-food-scoop", ({detail}) => scoop(toy, detail));
    toy.addEventListener("babyz-food-swat", ({detail}) => {
      motion?.stop();
      fall(detail.dx, detail.dy);
    });
    toy.addEventListener("babyz-chair-tap", () => {
      // Sprite_Food_Container::SetUsed plays the current level's drop and rest when its filmstrip is free.
      // It always requests the drop sound (VA 0x69dfe9-0x69e12b).
      if (timer === null) play(group("dropped"), () => show(resting()));
      event("babyz-fridge-food-drop");
    });
    toy.addEventListener("babyz-food-dip", dip => {
      // The spoon or hand raises the taken count, then the container plays the previous level's Eating
      // group and the new level's Resting group (on_new_food_level, VA 0x69de46).
      if (!dip.detail?.portion) return;
      const taken = Number(toy.dataset.taken ?? 0), at = foodLevel(taken);
      play(taken > 0 && taken < 10 && at ? framesNamed(`eating-${at - 1}`) : [], () => show(resting()));
    });
    toy.addEventListener("pointerdown", pointerEvent => {
      // One hand: a food on the floor cannot be taken while the baby or another toy is held.
      if (pointer !== null || room.dataset.heldToy || room.querySelector('[data-held="true"]') ||
          !pointerEvent.isPrimary || pointerEvent.button !== 0) return;
      const point = roomPoint(pointerEvent, view || fridge);
      if (!point) return;
      previous = translation();
      grab(pointerEvent, point, null);
    });
    toy.addEventListener("pointermove", pointerEvent => {
      if (pointerEvent.pointerId !== pointer) return;
      const point = roomPoint(pointerEvent, view || fridge);
      if (!point) return;
      sample(pointerEvent, point);
      place([point[0] - magic[0], point[1] - magic[1]]);
    });
    toy.addEventListener("pointerup", pointerEvent => release(pointerEvent, false));
    for (const type of ["pointercancel", "lostpointercapture"]) {
      toy.addEventListener(type, pointerEvent => release(pointerEvent, true));
    }
    return {travel, take(pointerEvent, point, slot) {
      contents[slot] = null;
      shown(stored, false);
      previous = null;
      grab(pointerEvent, point, slot);
    }, fromCloset(pointerEvent, point) {
      // A new food: nothing taken from it and no frame shown yet.
      restoreFeedingPhysics(toy, null, height, true);
      delete toy.dataset.putAway;
      toy.dataset.taken = "0";
      for (const node of toy.querySelectorAll("[data-food-frame]")) shown(node, false);
      frame = null;
      previous = null;
      grab(pointerEvent, point, "closet");
    }, entry() {
      // The Kitchen keeps the shelf or tray place, or the resting rectangle on the floor. A food put away is gone.
      if (toy.dataset.putAway !== undefined) return null;
      const item = {id: toy.id, ...toy.babyzPhysics};
      if (toy.dataset.chestSlot !== undefined) return {...item, chest: Number(toy.dataset.chestSlot)};
      if (oven && contents[ovenSlot] === stored) return {...item, microwave: true};
      if (contents.includes(stored)) return {...item, slot: contents.indexOf(stored)};
      if (toy.getAttribute("display") === "none") return null;
      if (toy.dataset.chairSlot !== undefined) return {...item, tray: Number(toy.dataset.chairSlot)};
      // The resting frame can reach beyond the frame the food showed where its motion clipped it, so the kept
      // rectangle is the resting frame's inside the room, where a reload shows it.
      // A save during a dip or pickup keeps the resting bounds at the crib place.
      const cribX = toy.babyzCribLift?.x ?? toy.dataset.cribX;
      const [x, y] = clip(cribX === undefined ? translation() : cribPlace(toy, rest, Number(cribX)).at);
      const entry = {...item, rect: [x + rest[0], y + rest[1], x + rest[2], y + rest[3]]};
      if (room !== scene) entry.area = room.dataset.room;
      if (cribX !== undefined) entry.crib = true;
      return entry;
    }, restore(entry) {
      // The food leaves its slot for the closet, then takes the kept slot, if empty, or the kept place on the floor,
      // with nothing taken from it.
      if (contents.includes(stored)) contents[contents.indexOf(stored)] = null;
      shown(stored, false);
      putAway();
      restoreFeedingPhysics(toy, entry, height, true);
      const {slot, rect} = entry ?? {};
      if (away && Number.isInteger(entry?.chest) && entry.chest >= 0) {
        delete toy.dataset.putAway;
        restoreSlot(entry.chest);
      } else if (entry?.microwave === true && oven && !contents[ovenSlot]) {
        delete toy.dataset.putAway;
        store(ovenSlot);
      } else if (Number.isSafeInteger(slot) && slot >= 0 && slot < slots.length && !contents[slot]) {
        delete toy.dataset.putAway;
        store(slot);
      } else if (trayFree(entry?.tray)) {
        delete toy.dataset.putAway;
        toy.dataset.chairSlot = String(entry.tray);
        shown(toy, true);
        show(resting());
      } else if (Array.isArray(rect) && rect.length === 4 && rect.every(Number.isSafeInteger) &&
                 rect[2] - rect[0] === rest[2] - rest[0] && rect[3] - rect[1] === rest[3] - rest[1] &&
                 rect[0] >= 0 && rect[1] >= 0 && rect[2] <= width && rect[3] <= height) {
        delete toy.dataset.putAway;
        if (away && entry.area) travel(rooms.find(target => target.dataset.room === entry.area));
        restoreFeedingToy(toy, rest, [rect[0] - rest[0], rect[1] - rest[1]], entry.crib);
        shown(toy, true);
        show(resting());
      }
    }};
  }
  // Keep the originals available to the food closet even after a jar travels to another room.
  const templates = new Map(Array.from(scene.querySelectorAll("[data-food-kind]"), toy => [toy.dataset.foodKind, toy]));
  // A model is never carried itself: the food closet copies it.
  const foods = new Map(Array.from(doc.querySelectorAll("[data-hold-magic]"))
    .filter(toy => toy.dataset.foodModel === undefined).map(toy => [toy.id, bindFood(toy)]));
  const shelves = fridge.querySelector('[data-fridge-shown="open"]');
  const bottle = contents.find(item => item?.dataset.stored === "milk-bottle" && item.dataset.places);
  const bottleModels = new Map(bottle ? [["milk-bottle", bottle]] : []);
  for (const item of fridge.querySelectorAll("[data-bottle-shelf]")) {
    bottleModels.set(item.dataset.bottleShelf, item);
  }
  // Intercom and Spoon already supply the room models and the hand. The cabinet keeps a separate Away drawing.
  const caseable = new Map(Array.from(fridge.querySelectorAll("[data-caseable]"), item => [item.dataset.caseable, item]));
  const visitors = new Map(Array.from(fridge.querySelectorAll("[data-shelf-kind]"), item => [item.dataset.shelfKind, item]));
  const accessible = slot => slots[slot].door.name !== "left" || width > 950;
  function storeToy(kind, slot, roomToy, physics) {
    if (roomToy && (kind === "cracker" || kind === "cookie")) {
      if (!oven || slot !== ovenSlot || contents[slot] || !(Number(roomToy.dataset.edible) > 0)) return false;
      // Without an Away filmstrip, Draw and RunClicks both take the first DroppedA
      // frame of the actual toy (Kitchen RVAs 0x36d7 and 0x3f23).
      const drop = roomToy.querySelector('[data-toy-frame="DroppedA"]');
      if (!drop) return false;
      const stored = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      const picture = drop.cloneNode(false);
      picture.dataset.awayFrame = "0";
      stored.append(picture);
      stored.roomToy = roomToy;
      putOnShelf(stored, slot, roomToy);
      return true;
    }
    const model = caseable.get(kind) ?? (roomToy && visitors.get(kind));
    if (!model || !Number.isSafeInteger(slot) || !slots[slot] || contents[slot]) return false;
    if (roomToy && !accessible(slot)) return false;
    const stored = model.cloneNode(true);
    stored.dataset.stored = kind;
    if (kind === "spoon" || kind.endsWith("-spoon")) stored.babyzPhysics = feedingPhysics(physics, height);
    if (roomToy) {
      // MoveAlpoInside keeps the same sprite in Limbo (0x65ccdf). Its own room record saves the
      // shelf, even when the local closet also supplies this kind of toy.
      stored.roomToy = roomToy;
      delete stored.dataset.caseable;
    }
    putOnShelf(stored, slot);
    return true;
  }
  scene.addEventListener("babyz-closet-drop", event => {
    const {kind, hand, point, roomToy} = event.detail;
    const slot = hand ? (roomToy?.dataset.edible ? foodSlot : openSlot)(hand, point) : -1;
    if (storeToy(kind, slot, roomToy, event.detail.physics)) {
      event.preventDefault();
      if (roomToy) event.detail.shelf = slot;
      else saveFoods();
    }
  });
  scene.addEventListener("babyz-cabinet-cancel", ({detail}) => {
    if (storeToy(detail.kind, detail.slot, null, detail.physics)) saveFoods();
  });
  function storeBottle(slot, toy, physics = toy?.babyzPhysics, kind = toy?.dataset?.bottleKind ?? "milk-bottle") {
    const template = bottleModels.get(kind);
    if (!template) return false;
    const stored = template.cloneNode(true);
    delete stored.dataset.bottleShelf;
    stored.dataset.stored = kind;
    stored.babyzPhysics = feedingPhysics(physics, height);
    putOnShelf(stored, slot, toy);
    return true;
  }
  if (bottleModels.size) scene.addEventListener("babyz-fridge-bottle-drop", event => {
    // As for a jar, test the draw point against the cabinet but use the hand to choose a free slot.
    const {from, cancel, hand, point, kind = "milk-bottle"} = event.detail;
    const slot = cancel ? from : hand ? foodSlot(hand, point) : -1;
    if (slot >= 0 && !contents[slot] && storeBottle(slot, event.detail.toy, event.detail.toy?.babyzPhysics, kind)) {
      if (slot === ovenSlot) event.detail.microwave = true;
      event.preventDefault();
    }
  });
  // Wait until a stored bottle has left the room's drawing to count the bottles still outside.
  if (bottleModels.size) scene.addEventListener("babyz-milk-bottle-placed", ({detail}) => {
    // ToySprite::on_add_to_toy_chest removes the steam immediately (0x679580).
    if (detail?.dataset.chestSlot !== undefined) steam?.remove(detail);
    saveFoods();
  });
  // Foods and utensils keep their records here even when the chest takes them to another room.
  for (const room of rooms) {
    room.addEventListener("babyz-spoon-placed", saveFoods);
    room.addEventListener("babyz-clean-up-room", cleanUp);
  }
  // CleanUpPlaypen asks for the room's own sprites (0x6836a4–0x6836ba). A stored jar or bowl
  // hides its room drawing. Stored utensils have only their cabinet or microwave drawing.
  function cleanUp({detail}) {
    const room = detail.scene ?? scene;
    const keepLedges = detail?.keepLedges === true;
    const before = detail.count;
    for (const toy of room.querySelectorAll("[data-hold-magic], [data-nipple-ball], [data-mouth-ball]")) {
      if (toy.getAttribute("display") === "none" || toy.dataset.chairSlot !== undefined ||
          toy.dataset.cribX !== undefined || toy.dataset.tubSlot !== undefined ||
          toy.dataset.babyHolder || toy.dataset.held) continue;
      if (keepLedges && toy.dataset.fall === undefined && toy.dataset.moving === undefined) {
        const [tx, ty] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform") ?? "")?.slice(1).map(Number) ?? [];
        const frame = toy.querySelector?.(":is([data-toy-frame], [data-food-frame], rect):not([display=none])");
        if (tx !== undefined && frame) {
          const fx = Number(frame.getAttribute("x") ?? 0), fy = Number(frame.getAttribute("y") ?? 0);
          const fw = Number(frame.getAttribute("width") ?? 0), fh = Number(frame.getAttribute("height") ?? 0);
          if (fw > 0 && fh > 0 && onSceneLedge(room, [tx + fx, ty + fy, tx + fx + fw, ty + fy + fh])) continue;
        }
      }
      steam?.remove(toy);
      toy.dispatchEvent(new Event("babyz-clean-up-toy"));
      detail.count++;
    }
    if (detail.count !== before) saveFoods();
  }
  {
    // The Spoon and Milk Bottle live outside the ordinary movable toy list. Pickup can
    // stop a moving copy on the floor or free its tray slot (babyz/autonomous-play.md).
    const utensil = id => {
      const toy = doc.getElementById(id);
      return toy?.dataset.mouthBall || toy?.dataset.nippleBall ? toy : null;
    };
    const available = (toy, offered = false) =>
      (offered ? toy.babyzGrip?.held === true && toy.closest(".scene")?.dataset.heldToy === toy.id : !toy.dataset.held) &&
      !toy.dataset.babyHolder &&
      toy.dataset.chestSlot === undefined && toy.dataset.cribX === undefined && toy.dataset.tubSlot === undefined &&
      toy.getAttribute("display") !== "none";
    doc.addEventListener("babyz-toy-baby-hold", ({detail}) => {
      const toy = utensil(detail.toy);
      if (!toy) return;
      const accepted = available(toy, detail.offered);
      if (detail.actor) detail.accepted = accepted;
      if (!accepted) return;
      toy.dispatchEvent(new Event("babyz-utensil-grip"));
      toy.dataset.babyHolder = detail.actor || "main";
      delete toy.dataset.chairSlot;
      toy.style.translate = "";
      saveFoods();
    });
    doc.addEventListener("babyz-toy-baby-drop", ({detail}) => {
      const toy = utensil(detail.toy);
      if (!toy) return;
      const actor = detail.actor || "main";
      if (toy.dataset.babyHolder === actor && toy.dataset.held) {
        toy.dispatchEvent(new CustomEvent("babyz-toy-tug", {detail: {actor, cancel: true}}));
      }
      const accepted = !toy.dataset.held && toy.dataset.babyHolder === actor;
      if (detail.actor) detail.accepted = accepted;
      if (!accepted) return;
      delete toy.dataset.babyHolder;
      if (detail.tray) {
        const rect = toy.dataset.drawRect.split(",").map(Number);
        const [x, y] = roomPlace(toy).at;
        const point = [Math.trunc((2 * x + rect[0] + rect[2]) / 2), Math.trunc((2 * y + rect[1] + rect[3]) / 2)];
        if (onTray(toy, point, true, detail.chair)) {
          positionOnTray(toy, rect);
          saveFoods();
          return;
        }
      }
      toy.dispatchEvent(new CustomEvent("babyz-chair-fall", {detail}));
    });
    const loose = toy => toy && (toy.dataset.foodKind || toy.dataset.mouthBall || toy.dataset.nippleBall) &&
      available(toy) && toy.dataset.chairSlot === undefined;
    function pushToy({type, detail}) {
      // Both a swat and a collision replace the current velocity. Only a swat
      // can use an offered toy and carries its own SetUsed decision (0x55fc80).
      const swat = type === "babyz-toy-swat";
      const toy = doc.getElementById(detail.toy);
      if (swat && toy?.dataset.held && detail.offered) {
        // The player keeps the grip. A bite or drink reserves a utensil until feeding ends.
        const availableGrip = toy.dataset.foodKind || ((toy.dataset.mouthBall || toy.dataset.nippleBall) && toy.babyzGrip?.held);
        if (detail.use && availableGrip && toy.closest(".scene")?.dataset.heldToy === toy.id) {
          toy.dispatchEvent(new Event("babyz-chair-tap"));
        }
        return;
      }
      if (!loose(toy)) return;
      toy.dispatchEvent(new CustomEvent(toy.dataset.foodKind ? "babyz-food-swat" : "babyz-chair-fall", {detail}));
      if (swat && detail.use) toy.dispatchEvent(new Event("babyz-chair-tap"));
    }
    doc.addEventListener("babyz-toy-swat", pushToy);
    doc.addEventListener("babyz-toy-nudge", pushToy);
    doc.addEventListener("babyz-toy-used", ({detail}) => {
      // HandleCollisions calls SetUsed separately (0x55a175). A jar or bowl reacts
      // as on a tray. A nudge of 5–15 cannot reach a loose utensil's threshold of 30 (0x642f7b).
      if (!detail.room) return;
      const toy = doc.getElementById(detail.toy);
      if (toy?.dataset.foodKind && loose(toy)) toy.dispatchEvent(new Event("babyz-chair-tap"));
    });
  }
  function copy(template, id = null) {
    // A food of the template's kind with an id of its own, drawn after it, and its stored frames on the shelves.
    const kind = template.dataset.foodKind, view = template.closest("svg");
    let number = 1;
    while (doc.getElementById(`${kind}-closet-${number}`)) number++;
    const toy = template.cloneNode(true), copied = view.cloneNode(false);
    toy.id = id ?? `${kind}-closet-${number}`;
    delete toy.dataset.foodModel;
    delete toy.dataset.chestSlot;
    delete toy.dataset.cribX;
    if (toy.dataset.chairSlot !== undefined) toy.style.translate = "";
    delete toy.dataset.chairSlot;
    copied.append(toy);
    if (view.closest(".scene") === scene) view.after(copied);
    else scene.append(copied);
    const stored = scene.querySelector(`[data-food="${template.id}"]`).cloneNode(true);
    // A new copy from the food closet starts cold even if the template is steaming.
    toy.querySelector("[data-steam-frame]")?.remove();
    stored.querySelector("[data-steam-frame]")?.remove();
    stored.dataset.food = toy.id;
    delete stored.dataset.stored;
    delete stored.dataset.slot;
    stored.setAttribute("display", "none");
    shelves.append(stored);
    foods.set(toy.id, bindFood(toy));
    return toy;
  }
  // The room's records keep each food's rectangle and the refrigerator's slot records the foods it holds, and a food
  // put in the closet is deleted (babyz/kitchen.md#saved-records). The page keeps them under one name, written
  // whenever the hand lets a food go: the foods by id, a copy from the closet among them.
  const FOODS_KEY = "babyz:Kitchen:foods";
  function roomPlace(toy) {
    if (toy.dataset.chairSlot !== undefined) return {tray: Number(toy.dataset.chairSlot)};
    if (toy.babyzCribLift) return {at: toy.babyzCribLift.at, crib: true};
    if (toy.babyzTub) return {at: toy.babyzTub.at, tub: toy.babyzTub.slot};
    const at = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
    return toy.dataset.cribX === undefined ? {at} : {at, crib: true};
  }
  function utensilPlaces(selector) {
    const places = [];
    for (const room of rooms) {
      for (const toy of room.querySelectorAll(selector)) {
        // Nursery bottles keep their original placement key until they join a Kitchen shelf or tray.
        if (toy.dataset.nurseryBottle !== undefined || toy.dataset.bottleModel !== undefined) continue;
        const kind = toy.dataset.bottleKind && toy.dataset.bottleKind !== "milk-bottle" ? {kind: toy.dataset.bottleKind}
          : toy.dataset.spoonKind && toy.dataset.spoonKind !== "spoon" ? {kind: toy.dataset.spoonKind} : {};
        if (toy.dataset.chestSlot !== undefined) places.push({chest: Number(toy.dataset.chestSlot), ...kind, ...toy.babyzPhysics});
        else if (toy.getAttribute("display") !== "none") {
          const place = roomPlace(toy);
          // A spinning Spoon can fit closer to an edge than the upright frame restored on reload.
          if (place.at && !place.crib && place.tub === undefined && toy.babyzClipToRest) {
            place.at = toy.babyzClipToRest(place.at);
          }
          if (room !== scene) place.area = room.dataset.room;
          places.push({...place, ...kind, ...toy.babyzPhysics});
        }
      }
    }
    return places;
  }
  function foodInventory() {
    const entries = Array.from(foods.values(), food => food.entry()).filter(Boolean);
    if (bottle) {
      const room = utensilPlaces("[data-nipple-ball]");
      const slots = contents.flatMap((item, slot) =>
        slot !== ovenSlot && item?.dataset.stored === "milk-bottle" ? [slot] : []);
      const milk = {id: "milk-bottle", slots, room};
      if (contents[ovenSlot]?.dataset.stored === "milk-bottle") milk.microwave = true;
      // A bottle on a shelf has no room sprite. Keep the slot numbers readable by earlier saves.
      for (const slot of milk.microwave ? [...slots, ovenSlot] : slots) {
        const motion = contents[slot].babyzPhysics;
        if (motion && Object.keys(motion).length) (milk.shelfPhysics ??= {})[slot] = motion;
      }
      entries.push(milk);
    }
    for (const kind of bottleModels.keys()) {
      if (kind === "milk-bottle") continue;
      const slots = contents.flatMap((item, slot) =>
        slot !== ovenSlot && item?.dataset.stored === kind ? [slot] : []);
      const microwave = contents[ovenSlot]?.dataset.stored === kind;
      if (!slots.length && !microwave) continue;
      const extra = {id: kind, slots};
      if (microwave) extra.microwave = true;
      for (const slot of microwave ? [...slots, ovenSlot] : slots) {
        const motion = contents[slot].babyzPhysics;
        if (motion && Object.keys(motion).length) (extra.shelfPhysics ??= {})[slot] = motion;
      }
      entries.push(extra);
    }
    const spoons = utensilPlaces("[data-mouth-ball]");
    if (spoons.length) entries.push({id: "spoon", room: spoons});
    if (caseable.size) {
      const items = contents.flatMap((item, slot) => item?.dataset.caseable ?
        [{kind: item.dataset.caseable, slot, ...item.babyzPhysics}] : []);
      entries.push({id: "cabinet-toys", items});
    }
    return entries;
  }
  let restoring = true, saveAfterRestore = false;
  function saveFoods() {
    // A rejected chest slot can return a bottle to the floor while the other bottles,
    // Spoons and cabinet items are still being restored. Save their complete inventory.
    if (restoring) {
      saveAfterRestore = true;
      return;
    }
    if (doc.getElementById("babyz-storage")?.dataset.roomsRestored === "true") return;
    try {
      clock.localStorage?.setItem(FOODS_KEY, JSON.stringify(foodInventory()));
    } catch {
      // Storage quotas and file-origin restrictions do not affect the current visit.
    }
  }
  // Original room records give the draw point of the saved pose. A turned bottle or spoon
  // can have a different resting size. Centre the new drawing on that point and clip it
  // to the room just as the first update does, then use the usual browser restore path.
  function roomPosition(entry, toy, prepared) {
    // If this layout lacks the second chair, space its three saved items along the bottom of the floor.
    // Keep the same positions for ordinary tray toys (intercom.mjs).
    const center = !second && [3, 4, 5].includes(entry?.tray)
      ? [Math.trunc(width * (entry.tray - 2) / 4), height] : prepared && entry?.center;
    if (!center || !toy) return entry;
    const hit = toy.querySelector("rect");
    const [dx, dy, w, h] = ["x", "y", "width", "height"].map(key => Number(hit.getAttribute(key)));
    const x = Math.max(0, Math.min(width - w, center[0] - Math.floor(w / 2)));
    const y = Math.max(0, Math.min(height - h, center[1] - Math.floor(h / 2)));
    return {rect: [x, y, x + w, y + h], at: [x - dx, y - dy],
            ...feedingPhysics(entry, height, toy.dataset.foodKind !== undefined)};
  }
  // Host Kitchen's AlpoInfo holds loose objects only. Its inventory must also
  // contain the first shelf fill, or restoring one bottle would empty the fridge.
  fridge.planFoods = (places, shelves, area, inventory, visitor) => {
    if (rooms.some(room => room.dataset.heldToy)) return;
    const travelling = area !== "Kitchen";
    if (travelling && !rooms.some(room => room.dataset.room === area)) return;
    let entries = inventory ?? foodInventory();
    const taken = new Set(entries.map(entry => entry.id));
    let count = 0;
    const nextCopy = new Map();
    function copyId(kind) {
      const prefix = kind + "-closet-";
      let number = nextCopy.get(kind) ?? 1;
      while (taken.has(prefix + number) || doc.getElementById(prefix + number)) number++;
      nextCopy.set(kind, number + 1);
      return prefix + number;
    }
    const replaced = new Map();
    for (const [slot, item] of shelves) {
      if (!slots[slot] || contents[slot]?.roomToy || item === undefined) continue;
      const kind = item?.kind;
      if (item === null || (bottle && kind === "milk-bottle") || templates.has(kind) || caseable.has(kind)) {
        replaced.set(slot, kind);
      } else if (accessible(slot) && visitor(item, slot, visitors)) {
        // The travelling copy claims this slot from its own room record on reload.
        replaced.set(slot, null);
      }
    }
    if (replaced.size) {
      // Unsupplied cabinets, the microwave and floor toys all keep their own places.
      entries = entries.filter(item => !replaced.has(item.slot));
      const milk = entries.find(item => item.id === "milk-bottle");
      const toys = entries.find(item => item.id === "cabinet-toys");
      if (milk) {
        milk.slots = milk.slots.filter(slot => !replaced.has(slot));
        for (const slot of replaced.keys()) delete milk.shelfPhysics?.[slot];
      }
      if (toys) toys.items = toys.items.filter(item => !replaced.has(item.slot));
      for (const [slot, kind] of replaced) {
        if (!kind) continue;
        const values = feedingPhysics(shelves.get(slot).motion, height, templates.has(kind));
        // An empty set of fields must not give the item zero gravity.
        const motion = Object.values(values).some(Boolean) ? values : undefined;
        if (kind === "milk-bottle") {
          milk.slots.push(slot);
          if (motion) (milk.shelfPhysics ??= {})[slot] = motion;
        } else if (caseable.has(kind)) toys.items.push({slot, kind, ...(kind === "spoon" ? motion : {})});
        else entries.push({id: copyId(kind), slot, ...motion});
      }
      milk?.slots.sort((a, b) => a - b);
      toys?.items.sort((a, b) => a.slot - b.slot);
    }
    const busy = item => Boolean(item?.dataset?.babyHolder || item?.dataset?.held || item?.dataset?.moving !== undefined);
    for (const [kind, records] of places) {
      const utensil = kind === "milk-bottle" || kind === "spoon";
      const toy = utensil ? doc.getElementById(kind) : templates.get(kind);
      const selector = kind === "milk-bottle" ? "[data-nipple-ball]"
        : kind === "spoon" ? "[data-mouth-ball]" : `[data-food-kind="${kind}"]`;
      const matches = item => kind === "milk-bottle" ? item?.dataset?.nippleBall !== undefined
        : kind === "spoon" ? item?.dataset?.mouthBall !== undefined : item?.dataset?.foodKind === kind;
      if (!toy || busy(toy) || Array.from(doc.querySelectorAll?.(selector) ?? []).some(item => matches(item) && busy(item))) {
        continue;
      }
      if (travelling && !doc.getElementById("chest-picture-" + kind)?.firstElementChild) continue;
      const destination = travelling ? {area} : {};
      const positions = records.map(record => roomPosition(record, toy, true));
      if (utensil) {
        let item = entries.find(entry => entry.id === kind);
        if (!item && kind === "milk-bottle") continue;
        if (!item) {
          item = {id: kind};
          entries.push(item);
        }
        // A Kitchen file replaces its own floor defaults. A different
        // room adds to them, whichever file the player selected first.
        const keep = (item.room ?? []).filter(place => travelling || place.area);
        item.room = keep.concat(positions.map(({rect, ...place}) => ({...place, ...destination})));
      } else {
        for (const {at, ...place} of positions) entries.push({id: copyId(kind), ...place, ...destination});
      }
      count += positions.length;
    }
    if (count || replaced.size) return {entries, count, slots: replaced.size};
  };
  function restoreFoods() {
    let kept = null;
    try {
      kept = JSON.parse(clock.localStorage?.getItem(FOODS_KEY) ?? "null");
    } catch {
      // A malformed record or blocked local storage leaves the refrigerator's first contents.
    }
    const prepared = !Array.isArray(kept);
    if (prepared) {
      if (!scene.dataset.kitchenFoods) return;
      kept = JSON.parse(scene.dataset.kitchenFoods);
    }
    const entries = new Map(kept.filter(entry => typeof entry?.id === "string").map(entry => [entry.id, entry]));
    for (const id of entries.keys()) {
      const kind = /^(.+)-closet-\d+$/.exec(id)?.[1];
      const template = templates.get(kind);
      if (template && !foods.has(id)) copy(template, id);
      if (foods.has(id) || id === "milk-bottle" || id === "spoon") {
        const toy = doc.getElementById(id), entry = entries.get(id);
        if (Array.isArray(entry.room)) entry.room = entry.room.map(place => roomPosition(place, toy, prepared));
        else entries.set(id, roomPosition(entry, toy, prepared));
      }
    }
    // A reload brings every food back full: the container's constructor zeroes its taken count and no record keeps it
    // (Sprite_Food_Container, VA 0x69d868).
    for (const food of foods.values()) food.restore(null);
    // Older records leave the first bottle in slot 0. After a move a jar may occupy that slot.
    const milk = entries.get("milk-bottle");
    if (bottle && Array.isArray(milk?.slots) && milk.slots.length <= slots.length &&
        milk.slots.every(slot => Number.isSafeInteger(slot) && slot >= 0 && slot < slots.length)) {
      contents[contents.indexOf(bottle)] = null;
      bottle.remove();
      for (const slot of new Set(milk.slots)) storeBottle(slot, null, milk.shelfPhysics?.[slot], "milk-bottle");
      if (oven && milk.microwave === true) storeBottle(ovenSlot, null, milk.shelfPhysics?.[ovenSlot], "milk-bottle");
      if (Array.isArray(milk.room)) scene.dispatchEvent(new CustomEvent("babyz-bottles-restore", {detail: milk.room}));
    }
    for (const kind of bottleModels.keys()) {
      if (kind === "milk-bottle") continue;
      const extra = entries.get(kind);
      if (!extra) continue;
      if (Array.isArray(extra.slots)) {
        for (const slot of new Set(extra.slots)) {
          if (Number.isSafeInteger(slot) && slot >= 0 && slot < slots.length && !contents[slot]) {
            storeBottle(slot, null, extra.shelfPhysics?.[slot], kind);
          }
        }
      }
      if (oven && extra.microwave === true && !contents[ovenSlot]) {
        storeBottle(ovenSlot, null, extra.shelfPhysics?.[ovenSlot], kind);
      }
    }
    for (const [id, entry] of entries) foods.get(id)?.restore(entry);
    const spoons = entries.get("spoon")?.room;
    if (Array.isArray(spoons)) scene.dispatchEvent(new CustomEvent("babyz-spoons-restore", {detail: spoons}));
    return entries.get("cabinet-toys")?.items;
  }
  // Old food saves have no wall records. Only an explicit list, including an empty one, replaces the first fill.
  const items = restoreFoods();
  if (Array.isArray(items)) {
    for (const item of items) storeToy(item?.kind, item?.slot, null, item);
  } else {
    for (const door of doors) if (door.first) storeToy(door.first, door.slot);
  }
  // Restored food and local toys claim their places first, whichever room binds first.
  scene.addEventListener("babyz-shelf-restore", ({detail}) => {
    detail.accepted = storeToy(detail.kind ?? detail.toy.dataset.toyKind, detail.slot, detail.toy);
  });
  scene.addEventListener("babyz-shelf-remove", ({detail: {toy}}) => {
    const slot = Number(toy.dataset.shelfSlot);
    if (contents[slot]?.roomToy !== toy) return;
    contents[slot].remove();
    contents[slot] = null;
  });
  fridge.dataset.ready = "";
  for (const toy of scene.querySelectorAll("[data-shelf-slot]")) toy.dispatchEvent(new Event("babyz-shelf-sync"));
  // The Family Room can bind first. Let its records claim tray places after the Kitchen's own toys.
  if (tray) fridge.dispatchEvent(new Event("babyz-chair-ready"));
  restoring = false;
  if (saveAfterRestore) saveFoods();
  doc.addEventListener("babyz-closet-take", event => {
    // The food closet makes a new toy of the slot's module in the hand (SpriteCloset::check_run_clicks_on_rect,
    // VA 0x660ec8): a food it took back before, or a copy of the room's first food of that kind.
    const template = templates.get(event.detail.toy);
    if (!template) return;
    const kinds = Array.from(scene.querySelectorAll(`[data-food-kind="${event.detail.toy}"]`));
    const toy = kinds.find(node => node.dataset.putAway !== undefined) ?? copy(template);
    const food = foods.get(toy.id);
    if (event.detail.scene) food.travel(event.detail.scene);
    food.fromCloset(event.detail.pointer, event.detail.point);
    event.detail.taken = true;
  });
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.button !== 0 || event.target.closest?.("input,button,.movable-toy") ||
        scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    const point = roomPoint(event);
    if (!point) return;
    // The cabinets share row 85. The refrigerator, drawn last, gets that row.
    const door = doors.find(({container}) => inside(container, point));
    // The left cabinet ignores presses in a shell at most 950 pixels wide (Kitchen RVA 0x2bfa).
    const atOven = oven && inside(oven.box, point);
    if (atOven) {
      if (!oven.take(point, Boolean(contents[ovenSlot]))) return;
    } else if (!door || (door.name === "left" && width <= 950)) return;
    else if (fridge.dataset[door.state] !== "true") {
      if (inside(door.opening, point)) setOpen(true, door);
      return;
    }
    // SpriteContainer::RunClicks asks the slots in turn for a press inside the cabinet's rectangle (VA 0x664d8c), and
    // the door's routine then looks at its strips.
    const slot = atOven ? ovenSlot : openSlot(point, point);
    if (slot >= 0 && contents[slot]) {
      const stored = contents[slot];
      if (stored.roomToy) {
        const detail = {scene, pointer: event, taken: false};
        stored.roomToy.dispatchEvent(new CustomEvent("babyz-shelf-take", {detail}));
        if (detail.taken) {
          contents[slot] = null;
          stored.remove();
        }
      } else if (bottleModels.has(stored.dataset.stored)) {
        const detail = {pointer: event, slot, kind: stored.dataset.stored, physics: stored.babyzPhysics};
        const take = new CustomEvent("babyz-fridge-bottle-take", {cancelable: true, detail});
        scene.dispatchEvent(take);
        if (take.defaultPrevented) {
          contents[slot] = null;
          stored.remove();
        }
      } else if (stored.dataset.caseable) {
        const detail = {toy: stored.dataset.caseable, pointer: event, point};
        if (stored.babyzPhysics) detail.physics = stored.babyzPhysics;
        doc.dispatchEvent(new CustomEvent("babyz-closet-take", {detail}));
        const held = scene.dataset.heldToy && doc.getElementById(scene.dataset.heldToy);
        if (held) {
          held.dataset.cabinetSlot = String(slot);
          contents[slot] = null;
          stored.remove();
          saveFoods();
        }
      } else foods.get(stored.dataset.food)?.take(event, point, slot);
      if (atOven && !contents[slot]) steam?.move(stored, doc.getElementById(scene.dataset.heldToy), true);
      return;
    }
    if (door.closing.some(rect => inside(rect, point))) setOpen(false, door);
  });
}

if (typeof document !== "undefined") bindKitchenFridge(document);
