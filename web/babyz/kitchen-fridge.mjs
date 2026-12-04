// The Kitchen's refrigerator (babyz/kitchen.md#the-refrigerator). A press on the shut door's opening region opens it
// and a press on one of the open door's strips shuts it (Kitchen_Fridge::RunClicks, Kitchen RVA 0x2190). A press on
// a filled slot of the open refrigerator puts that food in the hand (SpriteCabinet::check_run_clicks_on_rect,
// Babyz.exe VA 0x65c7ca), which holds it at its hold magic. A gentle release over an empty slot of the open
// refrigerator puts it back (AlpoSprite::RunClicks, SpriteContainer::GetDropTest, SpriteCabinet::MoveAlpoInside), and
// any other release sets it down on the floor below. The preparer gives the door's regions, the slots and each food's
// frame and offset in every slot (tools/babyz/kitchen_fridge.py).
export function inside([left, top, right, bottom], [x, y]) {
  // The original's rectangle tests take the left and top edges and leave out the right and bottom ones.
  return x >= left && x < right && y >= top && y < bottom;
}

export function gentle(hand, previous) {
  // RunClicks measures the hand's move since the previous update and tries the drop tests only below 30
  // (0x640903-0x640914).
  return Math.hypot(hand[0] - previous[0], hand[1] - previous[1]) < 30;
}

export function settledTranslation([x, y], [, , , bottom], floor) {
  // A food released above the floor is set down with its bottom on the floor, as AlpoSprite's default physics leaves
  // a toy that reaches the horizon (0x6475ca-0x647653). The fall is not drawn.
  return y + bottom > floor ? [x, y] : [x, floor + 1 - bottom];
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

export function bindKitchenFridge(doc, clock = globalThis) {
  const fridge = doc.getElementById("kitchen-fridge");
  if (!fridge) return;
  const scene = fridge.closest(".scene");
  const [container] = rects(fridge.dataset.container), [opening] = rects(fridge.dataset.opening);
  const closing = rects(fridge.dataset.closing), slots = rects(fridge.dataset.slots);
  const contents = slots.map(() => null);
  for (const stored of fridge.querySelectorAll("[data-stored]")) contents[Number(stored.dataset.slot)] = stored;
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  const floors = surface?.roomFloors?.split(",").map(Number);
  const cell = Number(surface?.floorCell);
  const {width, height} = fridge.viewBox.baseVal;
  let open = false;
  function roomPoint(event) {
    const matrix = fridge.getScreenCTM();
    if (!matrix) return null;
    const point = fridge.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  function setOpen(next) {
    open = next;
    fridge.dataset.open = String(open);
    // Shut, the cabinet shows CabClosed and the magnets on the door draw. Open, it shows EntireArea and its stored
    // toys, and the magnets do not draw (SpriteCabinet::Draw, VA 0x65cd76; Sprite_Kitchen_Magnet::Draw, 0x633422).
    for (const node of doc.querySelectorAll("[data-fridge-shown]")) {
      shown(node, node.dataset.fridgeShown === (open ? "open" : "shut"));
    }
    doc.dispatchEvent(new CustomEvent("babyz-fridge-door", {detail: {open}}));
  }
  function bindFood(toy) {
    const stored = fridge.querySelector(`[data-food="${toy.id}"]`);
    const places = JSON.parse(stored.dataset.places);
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
    let pointer = null, frame = null, timer = null, from = null, previous = null;
    let handTick = -1, hand = null, previousHand = null;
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
    }
    function play(frames, then) {
      // One frame each update, then the next group.
      clock.clearTimeout(timer);
      timer = null;
      let index = 0;
      const step = () => {
        if (index < frames.length) {
          show(frames[index++]);
          timer = clock.setTimeout(step, 30);
        } else {
          timer = null;
          then?.();
        }
      };
      step();
    }
    function sample(event, point) {
      // The hand's position at the previous update: the last pointer position of an earlier 30 ms tick.
      const tick = Math.floor(event.timeStamp / 30);
      if (tick !== handTick) previousHand = hand ?? point;
      handTick = tick;
      hand = point;
      return previousHand;
    }
    function event(type) {
      toy.dispatchEvent(new CustomEvent(type, {bubbles: true, detail: {food: toy.id}}));
    }
    function grab(pointerEvent, point, slot) {
      pointer = pointerEvent.pointerId;
      from = slot;
      handTick = -1;
      hand = previousHand = null;
      sample(pointerEvent, point);
      scene.dataset.heldToy = toy.id;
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
      // MoveAlpoInside keeps the food in the slot (VA 0x65ccdf-0x65cd2a) and the cabinet draws it there.
      const [index, dx, dy] = places[slot];
      for (const image of stored.querySelectorAll("[data-away-frame]")) {
        shown(image, Number(image.dataset.awayFrame) === index);
      }
      stored.setAttribute("transform", `translate(${dx} ${dy})`);
      stored.dataset.slot = String(slot);
      contents[slot] = stored;
      shown(stored, true);
      clock.clearTimeout(timer);
      timer = null;
      shown(toy, false);
    }
    function settle(translationAt) {
      // ClipToPlaypen keeps the rectangle inside the room (0x6428a6-0x642996).
      const [x, y] = translationAt;
      const clipped = [Math.max(-rest[0], Math.min(width - rest[2], x)),
                       Math.max(-rest[1], Math.min(height - rest[3], y))];
      if (!floors?.length || !(cell > 0)) return clipped;
      // The highest horizon from the left through the right column of the rectangle, as for the Milk Bottle.
      const column = value => Math.max(0, Math.min(floors.length - 1, Math.floor(value / cell)));
      const under = floors.slice(column(clipped[0] + rest[0]), column(clipped[0] + rest[2]) + 1);
      return settledTranslation(clipped, rest, Math.max(...under));
    }
    function release(pointerEvent, cancel) {
      if (pointerEvent.pointerId !== pointer) return;
      pointer = null;
      delete scene.dataset.heldToy;
      delete toy.dataset.held;
      if (cancel) {
        // A cancelled hold puts the food back where it was taken.
        if (from !== null && !contents[from]) store(from);
        else {
          place(previous ?? translation());
          clock.clearTimeout(timer);
          show(resting());
        }
        return;
      }
      const point = roomPoint(pointerEvent) ?? hand;
      const slow = gentle(point, sample(pointerEvent, point));
      // A gentle release asks the open cabinet's drop test, which takes the food's draw point inside the cabinet's
      // rectangle (SpriteContainer::GetDropTest, VA 0x665809). MoveAlpoInside then takes the first slot under the
      // hand, only an empty one, and plays the food's drop (VA 0x65cc19-0x65ccd9).
      const [x, y] = translation();
      // XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero (VA 0x42c6f7-0x42c718).
      const [fx, fy, fw, fh] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
      const drawPoint = [Math.trunc((2 * (x + fx) + fw) / 2), Math.trunc((2 * (y + fy) + fh) / 2)];
      const slot = slots.findIndex(rect => inside(rect, point));
      if (slow && open && inside(container, drawPoint) && slot >= 0 && !contents[slot]) {
        store(slot);
        event("babyz-fridge-food-drop");
        return;
      }
      place(settle([x, y]));
      // The base drop handler plays the drop below 30 (0x641230-0x64124f), then Dropped0 and Resting0 show
      // (ToySprite::RunClicksDropped, VA 0x679dc1).
      if (slow) event("babyz-fridge-food-drop");
      play(group("dropped"), () => show(resting()));
    }
    toy.addEventListener("babyz-food-dip", dip => {
      // A portion taken with the spoon pushes the Eating group of the level below, then the new level's Resting group
      // (on_new_food_level, VA 0x69de46). The spoon module raises the taken count.
      if (!dip.detail?.portion) return;
      const taken = Number(toy.dataset.taken ?? 0), at = foodLevel(taken);
      play(taken > 0 && taken < 10 && at ? framesNamed(`eating-${at - 1}`) : [], () => show(resting()));
    });
    toy.addEventListener("pointerdown", pointerEvent => {
      // One hand: a food on the floor cannot be taken while the baby or another toy is held.
      if (pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]') ||
          !pointerEvent.isPrimary || pointerEvent.button !== 0) return;
      const point = roomPoint(pointerEvent);
      if (!point) return;
      previous = translation();
      grab(pointerEvent, point, null);
    });
    toy.addEventListener("pointermove", pointerEvent => {
      if (pointerEvent.pointerId !== pointer) return;
      const point = roomPoint(pointerEvent);
      if (!point) return;
      sample(pointerEvent, point);
      place([point[0] - magic[0], point[1] - magic[1]]);
    });
    toy.addEventListener("pointerup", pointerEvent => release(pointerEvent, false));
    for (const type of ["pointercancel", "lostpointercapture"]) {
      toy.addEventListener(type, pointerEvent => release(pointerEvent, true));
    }
    return {take(pointerEvent, point, slot) {
      contents[slot] = null;
      shown(stored, false);
      previous = null;
      grab(pointerEvent, point, slot);
    }};
  }
  const foods = new Map(Array.from(doc.querySelectorAll("[data-hold-magic]"), toy => [toy.id, bindFood(toy)]));
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.button !== 0 || event.target.closest?.("input,button,.movable-toy") ||
        scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    const point = roomPoint(event);
    if (!point) return;
    if (!open) {
      if (inside(opening, point)) setOpen(true);
      return;
    }
    // SpriteContainer::RunClicks asks the slots in turn for a press inside the cabinet's rectangle (VA 0x664d8c), and
    // the door's routine then looks at its strips.
    const slot = inside(container, point)
      ? slots.findIndex((rect, index) => contents[index] && inside(rect, point)) : -1;
    if (slot >= 0) {
      foods.get(contents[slot].dataset.food)?.take(event, point, slot);
      return;
    }
    if (closing.some(rect => inside(rect, point))) setOpen(false);
  });
}

if (typeof document !== "undefined") bindKitchenFridge(document);
