// The Kitchen's Spoon (babyz/feeding.md#the-spoon-in-the-browser). The hand holds it at ball 2 (Sprite_Spoon::GetHoldPoint,
// Babyz.exe VA 0x63d727). While the hand holds it, Sprite_Spoon::RunUpdate (VA 0x63c774) dips ball 18 into the food
// container under it once at least 28 updates have passed since the last dip: an empty spoon takes a portion while the
// container has one left, and a full spoon loses its food. The page has one Spoon, which the hand takes from the food
// closet (kitchen-closet.mjs) and which the baby's bite empties (entry-playback.mjs). data-food names the food it
// carries, data-hand gives the hand while it is held.
export function holdTranslation(hand, holdBall) {
  return [hand[0] - holdBall[0], hand[1] - holdBall[1]];
}

export function inside([left, top, right, bottom], [x, y]) {
  // The dip's test of the container's food rectangle takes its left and top edges only (VA 0x63c9f4 onward).
  return x >= left && x < right && y >= top && y < bottom;
}

export function dipResult(full, taken, capacity) {
  // An empty spoon takes a portion while taken is below the capacity, and a full spoon is emptied
  // (VA 0x63ca89-0x63cb53). Otherwise the dip does nothing.
  if (full) return "clear";
  return taken < capacity ? "portion" : null;
}

export function restingTranslation(translation, rect, floor) {
  // The page sets a spoon released above the floor down with its bottom on the floor, as for the Milk Bottle.
  const bottom = translation[1] + rect[3];
  return bottom > floor ? translation : [translation[0], floor + 1 - rect[3]];
}

// RunUpdate dips when the shell counter is at least 28 past the last dip (VA 0x63c857-0x63c873).
export const DIP_UPDATES = 28;

export function bindSpoon(doc, clock = globalThis) {
  const spoon = doc.getElementById("spoon");
  if (!spoon) return;
  const svg = spoon.ownerSVGElement;
  const scene = spoon.closest(".scene");
  const hit = spoon.querySelector("rect");
  const pair = key => spoon.dataset[key].split(",").map(Number);
  const holdBall = pair("holdBall"), dipBall = pair("dipBall"), rect = pair("drawRect");
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  const floors = surface?.roomFloors?.split(",").map(Number);
  const cell = Number(surface?.floorCell);
  let pointer = null, previous = null, timer = null, ticks = 0, lastDip = -Infinity, bitten = false;
  const translationOf = node => /^translate\((\S+) (\S+)\)$/.exec(node.getAttribute("transform")).slice(1).map(Number);
  const place = ([x, y]) => spoon.setAttribute("transform", `translate(${x} ${y})`);
  function pose() {
    // SetFood shows the four food balls in the food's color (VA 0x63e221), the bite hides balls 5 to 18 until
    // RestoreSpoon (VA 0x5a1722). A dip while the spoon is in the mouth shows the whole spoon with its food.
    const name = spoon.dataset.food ? `full-${spoon.dataset.food}` : bitten ? "bitten" : "empty";
    for (const node of spoon.querySelectorAll("[data-spoon-pose]")) {
      if (node.dataset.spoonPose === name) node.removeAttribute("display");
      else node.setAttribute("display", "none");
    }
  }
  function roomPoint(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  function foodRect(food) {
    // Sprite_Food_Container::RunUpdate copies the draw rectangle into the food rectangle each update (SetFoodRect,
    // VA 0x69dc47): the frame the food shows.
    const frame = Array.from(food.querySelectorAll("[data-food-frame]")).find(node => node.getAttribute("display") === null);
    if (!frame) return null;
    const [x, y] = translationOf(food);
    const [fx, fy, fw, fh] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
    return [x + fx, y + fy, x + fx + fw, y + fy + fh];
  }
  function update() {
    timer = null;
    ticks++;
    if (ticks - lastDip >= DIP_UPDATES) {
      const [x, y] = translationOf(spoon);
      const ball = [x + dipBall[0], y + dipBall[1]];
      // Each food container in the room whose food rectangle holds ball 18, in turn, until one gives a portion.
      for (const food of doc.querySelectorAll("[data-capacity]")) {
        if (food.getAttribute("display") === "none" || food.dataset.held) continue;
        const area = foodRect(food);
        if (!area || !inside(area, ball)) continue;
        const taken = Number(food.dataset.taken ?? 0);
        const result = dipResult(Boolean(spoon.dataset.food), taken, Number(food.dataset.capacity));
        if (!result) continue;
        if (result === "portion") {
          // SetFood with the container's color, flavor and textures, then on_grab_food counts the portion
          // (VA 0x63cad6-0x63cb2f).
          spoon.dataset.food = food.id;
          food.dataset.taken = String(taken + 1);
        } else spoon.dataset.food = "";
        pose();
        lastDip = ticks;
        // The container plays its foley type 5 (VA 0x63cb69-0x63cb75).
        food.dispatchEvent(new CustomEvent("babyz-food-dip", {bubbles: true,
                                                              detail: {food: food.id, portion: result === "portion"}}));
        if (result === "portion") break;
      }
    }
    if (pointer !== null) timer = clock.setTimeout(update, 30);
  }
  function move(event) {
    if (event.pointerId !== pointer) return;
    const at = roomPoint(event);
    if (!at) return;
    spoon.dataset.hand = at.join(",");
    place(holdTranslation(at, holdBall));
  }
  function grab(event, point) {
    pointer = event.pointerId;
    scene.dataset.heldToy = spoon.id;
    spoon.dataset.held = "true";
    hit.setPointerCapture(event.pointerId);
    spoon.dataset.hand = point.join(",");
    place(holdTranslation(point, holdBall));
    clock.clearTimeout(timer);
    timer = clock.setTimeout(update, 30);
  }
  function floorUnder([x]) {
    // The highest horizon from the left through the right column of the rectangle, as for the Milk Bottle.
    const column = value => Math.max(0, Math.min(floors.length - 1, Math.floor(value / cell)));
    return Math.max(...floors.slice(column(x + rect[0]), column(x + rect[2]) + 1));
  }
  function release(event, cancel) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    clock.clearTimeout(timer);
    timer = null;
    delete scene.dataset.heldToy;
    delete spoon.dataset.held;
    delete spoon.dataset.hand;
    if (cancel) {
      // A cancelled hold puts the spoon back where it was taken: on the floor, or into the closet.
      if (previous) place(previous);
      else spoon.setAttribute("display", "none");
      return;
    }
    // ClipToPlaypen keeps the rectangle inside the room (0x6428a6-0x642996).
    const {width, height} = svg.viewBox.baseVal;
    const [x, y] = translationOf(spoon);
    const clipped = [Math.max(-rect[0], Math.min(width - rect[2], x)), Math.max(-rect[1], Math.min(height - rect[3], y))];
    place(floors?.length && cell > 0 ? restingTranslation(clipped, rect, floorUnder(clipped)) : clipped);
  }
  hit.addEventListener("pointerdown", event => {
    // One hand: the spoon cannot be taken while the baby or another toy is held.
    if (pointer !== null || spoon.getAttribute("display") === "none" || scene.dataset.heldToy ||
        scene.querySelector('[data-held="true"]') || !event.isPrimary || event.button !== 0) return;
    const point = roomPoint(event);
    if (!point) return;
    previous = translationOf(spoon);
    grab(event, point);
  });
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerup", event => {
    move(event);
    release(event, false);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) hit.addEventListener(type, event => release(event, true));
  doc.addEventListener("babyz-closet-take", event => {
    // The closet makes a new, empty Spoon in the hand (the module's InitToyExtraCode calls ClearFood, Spoon module
    // RVA 0x1149). The page's one Spoon comes from wherever it lay.
    if (event.detail.toy !== "spoon" || pointer !== null) return;
    spoon.dataset.food = "";
    bitten = false;
    pose();
    spoon.removeAttribute("display");
    previous = null;
    grab(event.detail.pointer, event.detail.point);
  });
  doc.addEventListener("babyz-spoon-bite", () => {
    // The bite hides balls 5 to 18 in the mouth and clears the spoon's food (PossiblyChompDownOnFood, VA 0x59ff67,
    // with ClearFood at 0x5a0130).
    spoon.dataset.food = "";
    bitten = true;
    pose();
  });
  doc.addEventListener("babyz-spoon-restore", () => {
    bitten = false;
    pose();
  });
}

if (typeof document !== "undefined") bindSpoon(document);
