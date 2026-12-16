import {alignToyDepth, drawBallModel, projectBallModel} from "./ball-model-drawing.mjs";
import {pictureMarkup} from "./live-models.mjs";

// The Kitchen's Spoon (babyz/feeding.md#the-spoon-in-the-browser). The hand holds it at ball 2 (Sprite_Spoon::GetHoldPoint,
// Babyz.exe VA 0x63d727). While the hand holds it, Sprite_Spoon::RunUpdate (VA 0x63c774) dips ball 18 into the food
// container under it once at least 28 updates have passed since the last dip: an empty spoon takes a portion while the
// container has one left, and a full spoon loses its food. The page has one Spoon, which the hand takes from the food
// closet (kitchen-closet.mjs) and which the baby's bite empties (entry-playback.mjs). data-food names the kind of food
// it carries, data-hand gives the hand while it is held.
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

export function spoonFrame(model, {yaw, rotationYZ, distance}, food, bitten, previousTransform, room) {
  // Sprite_Spoon::SetFood colors the added balls 19 to 22. RestoreSpoon shows the bowl, balls 5 to 18,
  // again after a bite. Both the drawing and the three points use this turn.
  const balls = model.balls.map((ball, index) => {
    if (index >= 19) return food ? {...ball, fill: model.foods[food]} : {...ball, shown: false};
    return bitten && !food && index >= 5 ? {...ball, shown: false} : ball;
  });
  const frame = {...model, balls, yaw, rotationYZ};
  // Coincident targets keep the last offset.
  if (distance) alignToyDepth(frame, 4, 2, distance, bitten);
  else frame.pointTransform = previousTransform;
  let projection = projectBallModel(frame);
  if (frame.pointTransform?.scaleOffsets[2] > 0) {
    // A grip and mouth ball one pixel apart can expand the depth twice by 200. A wrapped rectangle
    // or one larger than the room cannot be drawn safely. Keep the turn and use resting depth for it.
    const [left, top, right, bottom] = projection.bounds;
    if (!room || right <= left || bottom <= top || right - left > room.width || bottom - top > room.height) {
      frame.pointTransform = undefined;
      projection = projectBallModel(frame);
    }
  }
  const {points, bounds} = projection;
  const point = index => points[index].slice(0, 2).join(",");
  return {markup: pictureMarkup(drawBallModel(frame)), pointTransform: frame.pointTransform,
          data: {holdBall: point(2), mouthBall: point(4), dipBall: point(18), drawRect: bounds.join(",")}};
}

export function bindSpoon(doc, clock = globalThis) {
  const spoon = doc.getElementById("spoon");
  if (!spoon) return;
  const svg = spoon.ownerSVGElement;
  const scene = spoon.closest(".scene");
  const hit = spoon.querySelector("rect");
  const pair = key => spoon.dataset[key].split(",").map(Number);
  const rect = pair("drawRect");
  const live = doc.getElementById("spoon-live");
  const model = live && JSON.parse(live.dataset.model);
  const resting = live && Object.fromEntries(["holdBall", "mouthBall", "dipBall", "drawRect"]
    .map(key => [key, spoon.dataset[key]]));
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  const floors = surface?.roomFloors?.split(",").map(Number);
  const cell = Number(surface?.floorCell);
  let pointer = null, previous = null, timer = null, dipWait = 0, bitten = false;
  let hand = null, handTick = -1, previousHand = null;
  let aim = null, drawn = null, mouth = null, pointTransform;
  const translationOf = node => /^translate\((\S+) (\S+)\)$/.exec(node.getAttribute("transform")).slice(1).map(Number);
  const place = ([x, y]) => spoon.setAttribute("transform", `translate(${x} ${y})`);
  function pose() {
    // SetFood shows the four food balls in the food's color (VA 0x63e221), the bite hides balls 5 to 18 until
    // RestoreSpoon (VA 0x5a1722). A dip while the spoon is in the mouth shows the whole spoon with its food.
    const name = spoon.dataset.food ? `full-${spoon.dataset.food}` : bitten ? "bitten" : "empty";
    if (aim) {
      // A refill can leave the same full drawing on both sides of RestoreSpoon. The anchor changes anyway.
      const key = `${name},${aim.yaw},${aim.rotationYZ},${bitten},${aim.distance}`;
      if (drawn === key) return;
      const frame = spoonFrame(model, aim, spoon.dataset.food, bitten, pointTransform, svg.viewBox.baseVal);
      pointTransform = frame.pointTransform;
      live.innerHTML = frame.markup;
      live.removeAttribute("display");
      Object.assign(spoon.dataset, frame.data);
      drawn = key;
    } else if (drawn) {
      live.setAttribute("display", "none");
      Object.assign(spoon.dataset, resting);
      pointTransform = undefined;
      drawn = null;
    }
    for (const node of spoon.querySelectorAll("[data-spoon-pose]")) {
      if (!aim && node.dataset.spoonPose === name) node.removeAttribute("display");
      else node.setAttribute("display", "none");
    }
    if (mouth) place(holdTranslation(mouth, pair("mouthBall")));
    else if (pointer !== null) place(holdTranslation(hand, pair("holdBall")));
  }
  if (live) doc.addEventListener("babyz-spoon-turn", event => {
    if (pointer === null) return;
    aim = event.detail;
    pose();
  });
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
    // The shell counter advances on the floor and tray too. Only a Spoon in the hand can dip (0x63c833).
    if (dipWait) dipWait--;
    if (!dipWait && pointer !== null) {
      const [x, y] = translationOf(spoon);
      const dipBall = pair("dipBall");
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
          spoon.dataset.food = food.dataset.foodKind;
          food.dataset.taken = String(taken + 1);
        } else spoon.dataset.food = "";
        pose();
        dipWait = DIP_UPDATES;
        // The container plays its foley type 5 (VA 0x63cb69-0x63cb75).
        food.dispatchEvent(new CustomEvent("babyz-food-dip", {bubbles: true,
                                                              detail: {food: food.dataset.foodKind,
                                                                       portion: result === "portion"}}));
        if (result === "portion") break;
      }
    }
    if (pointer !== null || dipWait) timer = clock.setTimeout(update, 30);
  }
  function sample(event, point) {
    // The hand's position at the previous update: the last pointer position of an earlier 30 ms tick.
    const tick = Math.floor(event.timeStamp / 30);
    if (tick !== handTick) previousHand = hand ?? point;
    handTick = tick;
    hand = point;
    return previousHand;
  }
  function move(event) {
    if (event.pointerId !== pointer) return;
    const at = roomPoint(event);
    if (!at) return;
    sample(event, at);
    spoon.dataset.hand = at.join(",");
    // While the mouth holds the Spoon, the hand still controls the distance that ends the bite.
    if (!bitten) place(holdTranslation(at, pair("holdBall")));
  }
  // The Spoon forwards to AlpoSprite's foley. SetFood gives it the food's flavor and ClearFood restores
  // flavor 13 (VA 0x63e20b-0x63e239). Every food the Kitchen offers takes the same default sound.
  function sound(action) {
    spoon.dispatchEvent(new CustomEvent("babyz-spoon-sound", {bubbles: true, detail: spoon.dataset.food ? "food" : action}));
  }
  spoon.addEventListener("babyz-chair-tap", () => sound("drop"));
  function grab(event, point) {
    pointer = event.pointerId;
    scene.dataset.heldToy = spoon.id;
    spoon.dataset.held = "true";
    hit.setPointerCapture(event.pointerId);
    spoon.dataset.hand = point.join(",");
    hand = null;
    handTick = -1;
    sample(event, point);
    place(holdTranslation(point, pair("holdBall")));
    sound("pickup");
    if (timer === null) timer = clock.setTimeout(update, 30);
  }
  function floorUnder([x]) {
    // The highest horizon from the left through the right column of the rectangle, as for the Milk Bottle.
    const column = value => Math.max(0, Math.min(floors.length - 1, Math.floor(value / cell)));
    return Math.max(...floors.slice(column(x + rect[0]), column(x + rect[2]) + 1));
  }
  function release(event, cancel) {
    if (event.pointerId !== pointer) return;
    // GetDropTest sees the held rectangle before RunClicksDropped aims the Spoon at rest (0x640a78, 0x640c83).
    // GetDrawPoint halves the sums of the edges toward zero (0x42c6f7-0x42c718).
    const [x, y] = translationOf(spoon), [left, top, right, bottom] = pair("drawRect");
    const point = [Math.trunc((2 * x + left + right) / 2), Math.trunc((2 * y + top + bottom) / 2)];
    if (aim) {
      aim = null;
      pose();
    }
    pointer = null;
    if (!dipWait) {
      clock.clearTimeout(timer);
      timer = null;
    }
    delete scene.dataset.heldToy;
    delete spoon.dataset.held;
    delete spoon.dataset.hand;
    if (bitten) {
      bitten = false;
      mouth = null;
      pose();
    }
    if (cancel) {
      // A cancelled hold puts the spoon back where it was taken: on the floor, or into the closet.
      if (previous) place(previous);
      else spoon.setAttribute("display", "none");
      return;
    }
    delete spoon.dataset.chairSlot;
    // A gentle release over the open food closet puts the spoon back (closet.mjs): AlpoSprite::RunClicks takes the
    // hand's move since the previous update below 30 (VA 0x640903-0x640914).
    const at = roomPoint(event), prior = at && sample(event, at);
    const detail = {kind: "spoon", point, scene};
    const ask = new CustomEvent("babyz-closet-drop", {bubbles: true, cancelable: true, detail});
    const slow = prior && Math.hypot(at[0] - prior[0], at[1] - prior[1]) < 30;
    if (slow) sound("drop");
    if (slow && scene.querySelector(".closet-contents[data-keeps]")) spoon.dispatchEvent(ask);
    if (ask.defaultPrevented) {
      spoon.setAttribute("display", "none");
      return;
    }
    if (slow && scene.dataset.chairTray) {
      const drop = new CustomEvent("babyz-chair-drop", {cancelable: true, detail: {toy: spoon, point, rect}});
      scene.dispatchEvent(drop);
      if (drop.defaultPrevented) return;
    }
    // ClipToPlaypen keeps the rectangle inside the room (0x6428a6-0x642996).
    const {width, height} = svg.viewBox.baseVal;
    const [rx, ry] = translationOf(spoon);
    const clipped = [Math.max(-rect[0], Math.min(width - rect[2], rx)), Math.max(-rect[1], Math.min(height - rect[3], ry))];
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
    delete spoon.dataset.chairSlot;
    // Sprite_Spoon starts with a dip time of zero (0x63c729). A replacement inherits no earlier dip.
    dipWait = 0;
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
  doc.addEventListener("babyz-spoon-mouth", event => {
    // The bite sets the holder at 0x4564 (0x5a00ae). With byte 0x4534 set, RunUpdateTugging calls AlignToPoints
    // (0x67b1d0), which anchors the Spoon's ball 4 to the baby's snap ball (0x67cd9a-0x67cfc5, 0x67cfcb).
    if (bitten && pointer !== null) {
      mouth = event.detail;
      place(holdTranslation(mouth, pair("mouthBall")));
    }
  });
  doc.addEventListener("babyz-spoon-restore", () => {
    mouth = null;
    bitten = false;
    pose();
  });
}

if (typeof document !== "undefined") bindSpoon(document);
