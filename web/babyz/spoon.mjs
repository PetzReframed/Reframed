import {showGrabTip} from "./closet.mjs";
import {nativeAngleTrig} from "../shared/texture-orientation.js";
import {alignToyDepth, drawBallModel, projectBallModel} from "./ball-model-drawing.mjs";
import {dropInCrib, finishCribLift, liftFromCrib, restoreFeedingPhysics, restoreFeedingToy} from "./crib-toys.mjs";
import {pictureMarkup, turnedPlace} from "./live-models.mjs";

// The Kitchen's Spoon (babyz/feeding.md#the-spoon-in-the-browser). The hand holds it at ball 2 (Sprite_Spoon::GetHoldPoint,
// Babyz.exe VA 0x63d727). While the hand holds it, Sprite_Spoon::RunUpdate (VA 0x63c774) dips ball 18 into the food
// container under it once at least 28 updates have passed since its last dip. An empty spoon takes a portion while the
// container has one left, and a full spoon loses its food. Each Spoon from the food closet (kitchen-closet.mjs)
// keeps its own portion until another dip, a fling or the baby's bite (entry-playback.mjs). data-food names the food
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

// RunUpdate dips when the shell counter is at least 28 past the last dip (VA 0x63c857-0x63c873).
export const DIP_UPDATES = 28;

// PtToPtAngle (VA 0x649222) followed by ProjectPoint (0x4f8da1 at 0x63d3b2). Round the heading
// to a 256th of a turn, then project 100 pixels with the integer sine and cosine tables.
function flingVelocity([x, y], [toX, toY]) {
  const angle = Math.atan2(y - toY, x - toX) * 128 / Math.PI;
  const [cos, sin] = nativeAngleTrig(64 + (angle < 0 ? -Math.round(-angle) : Math.round(angle)));
  return [0 - Math.trunc(sin * 100 / 256), Math.trunc(cos * 100 / 256)];
}

export function spoonFrame(model, {yaw, rotationYZ, roll = model.roll, distance}, food, bitten, previousTransform,
                           room) {
  // Sprite_Spoon::SetFood colors the added balls 19 to 22. RestoreSpoon shows the bowl, balls 5 to 18,
  // again after a bite. Both the drawing and the three points use this turn.
  const balls = model.balls.map((ball, index) => {
    if (index >= 19) return food ? {...ball, fill: model.foods[food]} : {...ball, shown: false};
    return bitten && !food && index >= 5 ? {...ball, shown: false} : ball;
  });
  const frame = {...model, balls, yaw, rotationYZ, roll};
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

// A Food Blob keeps its draw point as the balls move apart and shrink. Recompute its rectangle
// for ball 18 of the Spoon, which can scoop it up while the splat is still visible.
function splat(model, {portion, step, width, height}) {
  // UpdateFudgers adds 27 to the default point scale and 26 to the ball scale (0x4e5d20–0x4e5e6e).
  const scales = {points: model.scales.points + 150 * step, balls: model.scales.balls - 9 * step};
  const fill = Number(portion.dataset.foodColor);
  const picture = drawBallModel({...model, scales, balls: model.balls.map(ball => ({...ball, fill}))});
  const shown = portion.dataset.drawRect.split(",").map(Number);
  const at = /^translate\((\S+) (\S+)\)$/.exec(portion.getAttribute("transform")).slice(1).map(Number);
  const {shift: [dx, dy], rect} = turnedPlace(shown, picture.bounds, true, at);
  // PopScriptOnHoldPoint keeps the middle on both axes. Clip the new rectangle inside the room.
  const {place: [x, y]} = turnedPlace(rect, rect, false, at, [width, height]);
  portion.innerHTML = pictureMarkup(picture, {dx, dy});
  portion.dataset.drawRect = rect.join(",");
  portion.setAttribute("transform", `translate(${x} ${y})`);
}

const translationOf = node => /^translate\((\S+) (\S+)\)$/.exec(node.getAttribute("transform")).slice(1).map(Number);
function foodRect(food) {
  // Sprite_Food_Container::RunUpdate copies the draw rectangle into the food rectangle each update (SetFoodRect,
  // VA 0x69dc47): the frame the food shows.
  const frame = Array.from(food.querySelectorAll("[data-food-frame]")).find(node => node.getAttribute("display") === null);
  if (!frame) return null;
  const [x, y] = translationOf(food);
  const [fx, fy, fw, fh] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
  return [x + fx, y + fy, x + fx + fw, y + fy + fh];
}

function dropServing(scene, portion, point) {
  // RunClicksDropped tests every jar and bowl first. Returning a serving
  // consumes it without changing the food level (0x6276a0–0x62787b).
  for (const food of scene.querySelectorAll("[data-capacity]")) {
    if (food.getAttribute("display") === "none") continue;
    const area = foodRect(food);
    if (area && inside(area, point)) return true;
  }
  for (const other of scene.querySelectorAll("[data-mouth-ball]")) {
    if (other.getAttribute("display") === "none" || other.dataset.food) continue;
    const [x, y] = translationOf(other);
    if (!inside(other.dataset.drawRect.split(",").map(Number), [point[0] - x, point[1] - y])) continue;
    const fill = new CustomEvent("babyz-spoon-fill", {detail: portion.dataset, cancelable: true});
    other.dispatchEvent(fill);
    if (fill.defaultPrevented) return true;
  }
  return false;
}
// A serving taken from a Spoon or from a baby has the same grip, mouth and drop targets.
function holdServing(doc, {portion, hit, event, point, roomPoint, restore}) {
  const scene = portion.closest(".scene");
  let hand = point, previousHand = point, handTick = -1;
  const [left, top, right, bottom] = portion.dataset.drawRect.split(",").map(Number);
  const center = [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
  const {pointerId} = event;
  function follow(e) {
    if (e.pointerId !== pointerId) return;
    const at = roomPoint(e) ?? hand;
    const tick = Math.floor(e.timeStamp / 30);
    if (tick !== handTick) previousHand = hand;
    handTick = tick;
    hand = at;
    const [x, y] = holdTranslation(at, center);
    portion.setAttribute("transform", `translate(${x} ${y})`);
  }
  function eaten({detail}) {
    if (detail.toy === portion.id) end();
  }
  function end(e) {
    if (e && e.pointerId !== pointerId) return;
    hit.removeEventListener("pointermove", follow);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) hit.removeEventListener(type, end);
    doc.removeEventListener("babyz-treat-eaten", eaten);
    delete scene.dataset.heldToy;
    delete portion.dataset.held;
    if (e && (e.type === "pointerup" || !restore)) {
      // A cancelled tug after transfer leaves the serving here. The baby may already hold another.
      if (e.type === "pointerup") follow(e);
      else previousHand = hand;
      if (e.type !== "pointerup" || !dropServing(scene, portion, hand)) {
        doc.dispatchEvent(new CustomEvent("babyz-food-fling", {cancelable: true,
          detail: {scene, portion, point: hand, dx: hand[0] - previousHand[0], dy: hand[1] - previousHand[1]}}));
        return;
      }
      doc.dispatchEvent(new Event("babyz-food-grab"));
    } else if (e) restore();
    portion.ownerSVGElement.remove();
  }
  scene.dataset.heldToy = portion.id;
  showGrabTip(doc, portion);
  portion.dataset.held = "true";
  portion.dataset.foodConcept = portion.dataset.serving;
  hit.setPointerCapture(pointerId);
  hit.addEventListener("pointermove", follow);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) hit.addEventListener(type, end);
  doc.addEventListener("babyz-treat-eaten", eaten);
  doc.dispatchEvent(new Event("babyz-food-grab"));
  follow(event);
}

export function bindSpoon(doc, clock = globalThis) {
  doc.addEventListener("babyz-food-transfer", event => {
    holdServing(doc, event.detail);
    event.preventDefault();
  });
  const food = doc.getElementById("food-blob-live");
  if (food) {
    const model = JSON.parse(food.textContent);
    doc.addEventListener("babyz-food-frame", ({detail}) => splat(model, detail));
  }
  const first = doc.getElementById("spoon");
  if (!first) return;
  const svg = first.ownerSVGElement;
  const scene = first.closest(".scene");
  const live = doc.getElementById("spoon-live");
  const chest = doc.getElementById("babyz-chest");
  function readVariant(node, kind) {
    const liveNode = kind === "spoon" ? live : node.querySelector("[data-spoon-live]");
    const model = liveNode && JSON.parse(liveNode.dataset.model);
    // The hand needs just one live drawing. Each copy has its own resting poses, food and dip time.
    liveNode?.remove();
    const frame = chest && doc.getElementById("chest-picture-" + kind)?.firstElementChild;
    return {kind, first: node, svg: node.ownerSVGElement, empty: node.cloneNode(true), model, frame, count: 0};
  }
  const variants = new Map([["spoon", readVariant(first, "spoon")]]);
  for (const node of Array.from(doc.querySelectorAll("[data-spoon-kind]"))) {
    const kind = node.dataset.spoonKind;
    if (kind && !variants.has(kind)) variants.set(kind, readVariant(node, kind));
  }
  const hasFrame = Array.from(variants.values()).some(variant => variant.frame);
  const rooms = hasFrame ? Array.from(doc.querySelectorAll(".scene")) : [scene];
  const pushes = new WeakMap();
  for (const room of rooms) {
    // GetHostList(8) visits the high chair's tray. The Watering Can's GetHostList(0) sees only
    // loose toys. Both use the current Spoon pose and the food frame that accepts a dip.
    function targets({detail: {rect: [l, t, r, b], under, hits}}) {
      for (const toy of room.querySelectorAll("[data-mouth-ball], [data-capacity]")) {
        if (toy.getAttribute("display") === "none") continue;
        const free = !toy.dataset.held && !toy.dataset.babyHolder;
        if (under && (!free || toy.dataset.chairSlot !== undefined || toy.dataset.chestSlot !== undefined ||
                      toy.dataset.cribX !== undefined)) continue;
        if (toy.dataset.mouthBall) {
          const [x, y] = translationOf(toy), [left, top, right, bottom] = toy.dataset.drawRect.split(",").map(Number);
          if (x + left >= r || y + top >= b || x + right <= l || y + bottom <= t) continue;
          // The car tests size < 100. A new Spoon has size 55 to 65 (Spoon RVA 0x1187).
          if (hits) hits.push({toy, size: 65, free, push: pushes.get(toy)});
        } else {
          const box = foodRect(toy);
          if (!box || box[0] >= r || box[1] >= b || box[2] <= l || box[3] <= t) continue;
          if (hits) hits.push({toy, size: 100});
        }
        if (under) under.push(toy);
      }
    }
    room.addEventListener("babyz-toy-bump", targets);
    room.addEventListener("babyz-toy-pour", targets);
  }
  function makeSpoon(variant, take, target = scene, entry = take?.physics) {
    // InitToyExtraCode clears the food before it checks whether the Spoon is new (Spoon RVA 0x1149).
    // Sprite_Spoon starts the dip time at zero (0x63c729).
    const spoon = variant.count++ ? variant.empty.cloneNode(true) : variant.first;
    const view = spoon === variant.first ? variant.svg : variant.svg.cloneNode(false);
    if (spoon !== variant.first) {
      spoon.id = `${variant.kind}-closet-${variant.count}`;
      // The baby hides one SVG while drawing the toy between the parts of its hand.
      view.removeAttribute("opacity");
      view.append(spoon);
    }
    if (variant.kind !== "spoon") spoon.dataset.spoonKind = variant.kind;
    if (spoon !== variant.first || target !== scene) target.append(view);
    spoon.removeAttribute("display");
    restoreFeedingPhysics(spoon, entry, view.viewBox.baseVal.height);
    pushes.set(spoon, bindSpoonCopy(spoon, {
      doc, clock, svg: view, live: variant.model ? live : null, model: variant.model, chest, frame: variant.frame,
      kind: variant.kind,
    }, take));
    return spoon;
  }
  doc.addEventListener("babyz-closet-take", event => {
    // SpriteCloset makes a new Spoon (0x660ec8).
    const variant = variants.get(event.detail.toy);
    const target = event.detail.scene ?? scene;
    if (variant && !target.dataset.heldToy) {
      makeSpoon(variant, event.detail, target);
      event.detail.taken = true;
    }
  });
  scene.addEventListener("babyz-spoons-restore", ({detail}) => {
    const {width, height} = svg.viewBox.baseVal;
    for (const entry of detail) {
      const variant = variants.get(entry?.kind ?? "spoon");
      if (!variant) continue;
      const rect = variant.empty.dataset.drawRect.split(",").map(Number);
      const {tray, at} = entry ?? {};
      if (variant.frame && Number.isInteger(entry?.chest) && entry.chest >= 0) {
        const toy = makeSpoon(variant, null, scene, entry);
        toy.dataset.chestSlot = String(entry.chest);
        toy.dispatchEvent(new Event("babyz-chest-sync"));
      } else if (scene.dataset.chairTray && Number.isInteger(tray) && tray >= 0 &&
          tray < (scene.dataset.secondChairTray ? 6 : 3) &&
          !scene.querySelector(`[data-chair-slot="${tray}"]`)) {
        const toy = makeSpoon(variant, null, scene, entry);
        toy.dataset.chairSlot = String(tray);
        scene.dispatchEvent(new CustomEvent("babyz-chair-position", {detail: {toy, rect}}));
      } else if (Array.isArray(at) && at.length === 2 && at.every(Number.isSafeInteger) &&
                 at[0] + rect[0] >= 0 && at[0] + rect[2] <= width && at[1] + rect[1] >= 0 && at[1] + rect[3] <= height) {
        const target = rooms.find(room => room.dataset.room === entry.area);
        restoreFeedingToy(makeSpoon(variant, null, target, entry), rect, at, entry.crib);
      }
    }
  });
  // A bite and its restore belong to the Spoon that began the feeding. Another may be in the hand by now.
  for (const type of ["babyz-spoon-turn", "babyz-spoon-bite", "babyz-spoon-mouth", "babyz-spoon-restore"]) {
    doc.addEventListener(type, ({detail}) => {
      const target = doc.getElementById(detail?.toy ?? rooms.find(room => room.dataset.heldToy)?.dataset.heldToy ?? "");
      if (target?.dataset.mouthBall) target.dispatchEvent(new CustomEvent(type, {detail}));
    });
  }
}

function spoonControls(spoon, clock) {
  const scene = spoon.closest(".scene");
  const timers = scene.babyzTimers ?? clock;
  const hit = spoon.querySelector("rect");
  // Only a private timer group can travel. The fallback Window.moveTo moves the browser window.
  return {scene, hit, timers, toyTimers: timers.forToy?.()};
}

function bindSpoonCopy(spoon, {doc, clock, svg, live, model, chest, frame, kind = "spoon"}, take) {
  const {scene: start, timers: roomTimers, toyTimers, hit} = spoonControls(spoon, clock);
  const timers = toyTimers ?? roomTimers;
  let scene = start;
  const pair = key => spoon.dataset[key].split(",").map(Number);
  const rect = pair("drawRect");
  const resting = live && Object.fromEntries(["holdBall", "mouthBall", "dipBall", "drawRect"]
    .map(key => [key, spoon.dataset[key]]));
  // A new Spoon draws its bounce as 75 + (rand() >> 2) % 11 (Spoon RVA 0x122b-0x1242).
  const draw = range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range;
  const elasticity = spoon.babyzPhysics.elasticity ?? 75 + draw(11);
  let motion = null;
  let pointer = null, previous = null, timer = null, dipWait = 0, bitten = false;
  let hand = null, handTick = -1, previousHand = null;
  let updateHand = null, flavor = 13;
  let aim = null, drawn = null, mouth = null, pointTransform;
  const place = ([x, y]) => spoon.setAttribute("transform", `translate(${x} ${y})`);
  spoon.babyzClipToRest = ([x, y]) => {
    const {width, height} = svg.viewBox.baseVal;
    return [Math.max(-rect[0], Math.min(width - rect[2], x)), Math.max(-rect[1], Math.min(height - rect[3], y))];
  };
  function pose() {
    // SetFood shows the four food balls in the food's color (VA 0x63e221), the bite hides balls 5 to 18 until
    // RestoreSpoon (VA 0x5a1722). A dip while the spoon is in the mouth shows the whole spoon with its food.
    const food = spoon.dataset.food;
    const kind = food === "cookie" || food === "cracker" ? "treat" : food;
    const name = kind ? `full-${kind}` : bitten ? "bitten" : "empty";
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
  if (live) spoon.addEventListener("babyz-spoon-turn", event => {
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
  function dipPoint() {
    const [x, y] = translationOf(spoon), [bx, by] = pair("dipBall");
    return [x + bx, y + by];
  }
  function update() {
    timer = null;
    if (pointer !== null && live && !mouth) scene.babyzAimAtContainer?.(spoon);
    // The shell counter advances on the floor and tray too. Only a Spoon in the hand can dip (0x63c833).
    if (dipWait) dipWait--;
    if (!dipWait && pointer !== null) {
      const ball = dipPoint();
      // Each food container in the room whose food rectangle holds ball 18, in turn, until one gives a portion.
      for (const food of scene.querySelectorAll("[data-capacity]")) {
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
          spoon.dataset.foodConcept = food.dataset.foodKind; // ClearFood keeps the concept at +0x3e08.
          flavor = Number(food.dataset.flavor);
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
      // After the containers, an empty Spoon can recover a loose Food Blob at ball 18
      // (0x63cc82–0x63cf58). Even a full Spoon cleared by the last dip can do this.
      if (!spoon.dataset.food) {
        for (const blob of scene.querySelectorAll("[data-loose-serving]")) {
          const [x, y] = translationOf(blob);
          if (!inside(blob.dataset.drawRect.split(",").map(Number), [ball[0] - x, ball[1] - y])) continue;
          spoon.dataset.food = spoon.dataset.foodConcept = blob.dataset.serving;
          flavor = Number(blob.dataset.flavor);
          dipWait = DIP_UPDATES;
          blob.dispatchEvent(new Event("babyz-food-lift"));
          pose();
          break;
        }
      }
    }
    if (pointer !== null) {
      // RunUpdate checks for a fling after the dip, even while the next dip is blocked (0x63d229–0x63d3e3).
      // Use consecutive updates here. Pointer moves between them still count toward the release velocity.
      const food = spoon.dataset.food;
      if (food && Math.round(Math.hypot(hand[0] - updateHand[0], hand[1] - updateHand[1])) > 150) {
        const [dx, dy] = flingVelocity(updateHand, hand);
        const fling = new CustomEvent("babyz-food-fling", {cancelable: true,
          detail: {scene, food, flavor, point: dipPoint(), dx, dy}});
        doc.dispatchEvent(fling);
        if (fling.defaultPrevented) {
          doc.dispatchEvent(new Event("babyz-food-grab"));
          spoon.dataset.food = "";
          pose();
        }
      }
      updateHand = hand;
    }
    if (pointer !== null || dipWait) timer = timers.setTimeout(update, 30);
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
    if (spoon.dataset.babyHolder) {
      const actor = spoon.dataset.babyHolder;
      delete spoon.dataset.babyHolder;
      scene.dispatchEvent(new CustomEvent("babyz-toy-taken", {detail: {toy: spoon, actor}}));
    }
    // The hand stops a Spoon that moves.
    motion?.stop();
    endTurn();
    liftFromCrib(spoon, previous);
    if (live) spoon.append(live);
    pointer = event.pointerId;
    scene.dataset.heldToy = spoon.id;
    showGrabTip(doc, spoon);
    spoon.dataset.held = "true";
    // A collecting baby follows this grip only. A bite reserves the Spoon until RestoreSpoon.
    spoon.babyzGrip = {get held() { return spoon.babyzGrip === this && !bitten; }};
    hit.setPointerCapture(event.pointerId);
    spoon.dataset.hand = point.join(",");
    hand = null;
    handTick = -1;
    sample(event, point);
    updateHand = point;
    place(holdTranslation(point, pair("holdBall")));
    sound("pickup");
    if (timer === null) timer = timers.setTimeout(update, 30);
  }
  // Sprite_Spoon keeps Sprite_Bone's GetRestingX and GetRestingY, which answer 0 for a gentle rest and otherwise draw
  // -8 to 8, or after an even draw 120 to 136, which turns the Spoon over, and its GetRestingZ, which draws -8 to 8
  // (VA 0x58b810, 0x58b890). ToySprite3D::Rest asks for Z, then Y, then X (VA 0x67d3bf).
  function restingTurns(gentle) {
    const roll = draw(17) - 8;
    const side = () => gentle ? 0 : draw(2) ? draw(17) - 8 : draw(17) + 120;
    const yaw = side();
    return {rotationYZ: side(), yaw, roll};
  }
  // The frames of the Spoon that the hand does not hold, by its food and turns, its group and the rectangle it shows.
  const turnedFrames = new Map();
  let turned = null, turnedRect = null, turnedAngles = null;
  function showRect(sides) {
    const [left, top, right, bottom] = sides;
    for (const [key, value] of [["x", left], ["y", top], ["width", right - left], ["height", bottom - top]]) {
      hit.setAttribute(key, String(value));
    }
    spoon.dataset.drawRect = sides.join(",");
  }
  // A Spoon that the hand does not hold turns as ToySprite3D's Toss and Rest turn it, and while it is slower than 20
  // Sprite_Spoon::RunUpdate aims its roll and its YZ rotation at 0 (VA 0x63c7a9-0x63c810, web/babyz/intercom.mjs
  // toyTurns). Its own group shows the frame of its turns, and its rectangle that frame's. Unturned, the Spoon shows
  // its resting pose again, moved where the turns have left it.
  function turnFree(angles, moving) {
    const key = [spoon.dataset.food, angles.yaw, angles.rotationYZ, angles.roll].join(",");
    if (!turnedFrames.has(key)) {
      const frame = spoonFrame(model, {...angles, distance: 0}, spoon.dataset.food, false, undefined,
                               svg.viewBox.baseVal);
      turnedFrames.set(key, {markup: frame.markup, rect: frame.data.drawRect.split(",").map(Number)});
    }
    const frame = turnedFrames.get(key), unturned = !angles.yaw && !angles.rotationYZ && !angles.roll;
    const [x, y] = translationOf(spoon), {width, height} = svg.viewBox.baseVal;
    const {shift: [dx, dy], rect: shown, place: at} = turnedPlace(turnedRect ?? rect, unturned ? rect : frame.rect,
                                                                   moving, [x, y], [width, height]);
    if (unturned && (!moving || (!dx && !dy))) {
      endTurn();
      place([at[0] + dx, at[1] + dy]);
      return;
    }
    if (at[0] !== x || at[1] !== y) place(at);
    if (!turned) {
      turned = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      spoon.append(turned);
    }
    turned.innerHTML = frame.markup;
    turned.setAttribute("transform", `translate(${dx} ${dy})`);
    for (const node of spoon.querySelectorAll("[data-spoon-pose]")) node.setAttribute("display", "none");
    turnedRect = shown;
    turnedAngles = angles;
    showRect(shown);
  }
  // The hand holds the Spoon unturned.
  function endTurn() {
    if (!turned) return;
    turned.remove();
    turned = turnedRect = turnedAngles = null;
    showRect(rect);
    pose();
  }
  // AlpoSprite::DoDefaultPhysics moves a Spoon that nothing holds (Spoon module, slots +0x398 to +0x3a0), which the
  // movable toys' module runs for a babyz-toy-motion event (web/babyz/intercom.mjs bindToyMotion,
  // babyz/kitchen.md#the-fall-of-the-kitchens-toys), with the frame of its turns. Each floor contact plays foley type
  // 4, the recordings of a slow drop (Spoon RVA 0x1270-0x12c6, VA 0x643cca, 0x643e18). The Kitchen keeps the place
  // again when the motion and the turns end.
  function fall(dx, dy, fromRest = false) {
    const {width, height} = svg.viewBox.baseVal;
    const request = {
      toy: spoon, scene, width, height, dx, dy, fromRest, elasticity,
      bounds() {
        const [left, top, right, bottom] = turnedRect ?? rect;
        return {left, top, right, bottom};
      },
      contact: () => sound("drop"),
      rest() {
        motion = null;
        scene.dispatchEvent(new Event("babyz-spoon-placed"));
      },
      // Without its model the page draws the Spoon unturned only.
      ...model && {rotation: turnedAngles ?? {rotationYZ: 0, yaw: 0, roll: 0}, resting: restingTurns,
                   freeAim: ["roll", "rotationYZ"], turn: turnFree},
    };
    doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail: request}));
    motion = request.stop ? request : null;
  }
  spoon.babyzCheckRest = (rect, behind) => {
    if (!motion && scene.babyzNeedsFall?.(spoon, rect, behind)) fall(0, 0, true);
  };
  spoon.addEventListener("babyz-utensil-grip", () => {
    if (pointer !== null) {
      const id = pointer;
      release();
      if (hit.hasPointerCapture?.(id)) hit.releasePointerCapture(id);
    }
    motion?.stop();
    endTurn();
  });
  spoon.addEventListener("babyz-chair-fall", ({detail}) => {
    motion?.stop();
    fall(detail.dx ?? 0, detail.dy ?? 0);
  });
  spoon.addEventListener("babyz-clean-up-toy", () => {
    motion?.stop();
    putAway();
  });
  function putAway() {
    timers.clearTimeout(timer);
    const view = spoon.closest("svg");
    view.remove();
  }
  function travel(room) {
    scene = room;
    scene.append(svg);
    toyTimers?.moveTo(room);
  }
  function store(slot) {
    spoon.dataset.chestSlot = String(slot);
    spoon.setAttribute("display", "none");
  }
  function returnToRoom() {
    delete spoon.dataset.chestSlot;
    spoon.removeAttribute("display");
    const {width, height} = svg.viewBox.baseVal;
    const x = Math.trunc(width / 2);
    place([x, Math.trunc(height / 2)]);
    fall(0, 0);
    // The chest can restore before the room has bound toy motion.
    if (!motion) place([x, height - rect[3]]);
  }
  function restoreSlot() {
    const detail = {toy: spoon, frame, slot: Number(spoon.dataset.chestSlot), accepted: false};
    spoon.dispatchEvent(new CustomEvent("babyz-chest-restore", {bubbles: true, detail}));
    // The chest announces itself after it binds when the Kitchen was prepared first.
    if (detail.accepted || chest.dataset.ready === undefined) store(detail.slot);
    else {
      returnToRoom();
      scene.dispatchEvent(new Event("babyz-spoon-placed"));
    }
  }
  if (frame) {
    spoon.addEventListener("babyz-chest-sync", restoreSlot);
    spoon.addEventListener("babyz-chest-transfer", ({detail}) => {
      if (detail.slot !== null) store(detail.slot);
      else {
        travel(detail.scene);
        returnToRoom();
      }
      scene.dispatchEvent(new Event("babyz-spoon-placed"));
    });
    spoon.addEventListener("babyz-chest-take", ({detail}) => {
      if (spoon.dataset.chestSlot === undefined || pointer !== null) return;
      travel(detail.scene);
      const point = roomPoint(detail.pointer);
      if (!point) return;
      // Keep the slot until release so cancellation and an intervening save both return the Spoon.
      spoon.removeAttribute("display");
      grab(detail.pointer, point);
      detail.taken = true;
    });
  }
  function release(event, cancel = false) {
    if (event && event.pointerId !== pointer) return;
    // GetDropTest sees the held rectangle before RunClicksDropped aims the Spoon at rest (0x640a78, 0x640c83).
    // GetDrawPoint halves the sums of the edges toward zero (0x42c6f7-0x42c718).
    const [x, y] = translationOf(spoon), [left, top, right, bottom] = pair("drawRect");
    const point = [Math.trunc((2 * x + left + right) / 2), Math.trunc((2 * y + top + bottom) / 2)];
    if (aim) {
      aim = null;
      pose();
    }
    live?.remove();
    pointer = null;
    if (!dipWait) {
      timers.clearTimeout(timer);
      timer = null;
    }
    delete scene.dataset.heldToy;
    delete spoon.babyzGrip;
    delete spoon.dataset.held;
    delete spoon.dataset.hand;
    finishCribLift(spoon, cancel);
    if (bitten) {
      bitten = false;
      mouth = null;
      pose();
    }
    const slot = spoon.dataset.cabinetSlot;
    delete spoon.dataset.cabinetSlot;
    if (!event) return; // The baby takes the grip directly, without a drop.
    if (cancel && spoon.dataset.chestSlot !== undefined) {
      restoreSlot();
      return;
    }
    if (cancel && slot !== undefined) {
      putAway();
      const detail = {kind, slot: Number(slot), physics: spoon.babyzPhysics};
      scene.dispatchEvent(new CustomEvent("babyz-cabinet-cancel", {detail}));
      return;
    }
    if (cancel) {
      // A cancelled hold puts the spoon back where it was taken: in the room, where a motion that the grab held goes
      // on, or into the closet.
      if (previous) {
        place(previous);
        motion?.resume();
      } else putAway();
      return;
    }
    motion = null;
    delete spoon.dataset.chestSlot;
    delete spoon.dataset.chairSlot;
    // A gentle release over the open food closet puts the spoon back (closet.mjs): AlpoSprite::RunClicks takes the
    // hand's move since the previous update below 30 (VA 0x640903-0x640914).
    const at = roomPoint(event), prior = at && sample(event, at);
    const detail = {kind, point, hand: at, scene, physics: spoon.babyzPhysics};
    const ask = new CustomEvent("babyz-closet-drop", {bubbles: true, cancelable: true, detail});
    const slow = prior && Math.hypot(at[0] - prior[0], at[1] - prior[1]) < 30;
    if (slow) sound("drop");
    if (slow && frame) {
      const drop = {toy: spoon, frame, point, hand: at, slot: null};
      spoon.dispatchEvent(new CustomEvent("babyz-chest-drop", {bubbles: true, detail: drop}));
      if (drop.slot !== null) return store(drop.slot);
    }
    if (slow && dropInCrib(spoon, point, rect)) return;
    if (slow && scene.querySelector(".closet-contents[data-keeps]")) spoon.dispatchEvent(ask);
    if (ask.defaultPrevented) {
      putAway();
      return;
    }
    if (slow && scene.dataset.chairTray) {
      const drop = new CustomEvent("babyz-chair-drop", {cancelable: true, detail: {toy: spoon, point, rect}});
      scene.dispatchEvent(drop);
      if (drop.defaultPrevented) return;
    }
    // ClipToPlaypen keeps the rectangle inside the room (0x6428a6-0x642996). The Spoon then falls from there with the
    // hand's move since the previous update as its velocity (RunClicks, VA 0x640873).
    place(spoon.babyzClipToRest(translationOf(spoon)));
    fall(prior ? at[0] - prior[0] : 0, prior ? at[1] - prior[1] : 0);
  }
  function showFood(food) {
    spoon.dataset.food = food;
    if (turned) turnFree(turnedAngles, Boolean(motion));
    else pose();
  }
  spoon.addEventListener("babyz-spoon-fill", event => {
    if (spoon.dataset.food || spoon.dataset.babyHolder || pointer !== null) return;
    flavor = Number(event.detail.flavor);
    spoon.dataset.foodConcept = event.detail.serving;
    showFood(event.detail.serving);
    event.preventDefault();
  });
  function onFood([x, y]) {
    if (!model || !spoon.dataset.food || spoon.dataset.babyHolder) return false;
    // RunClicks asks XBallz::HitTest for the frontmost ball. All four edges
    // are strict and only the added balls 19–22 hold the food (0x63d539–0x63d545).
    const [ox, oy] = translationOf(spoon), [dx, dy] = turned ? translationOf(turned) : [0, 0];
    const {balls} = drawBallModel({...model, ...turnedAngles});
    const ball = balls.findLast(([, bx, by, radius]) =>
      Math.abs(x - ox - dx - bx) < radius && Math.abs(y - oy - dy - by) < radius);
    return ball?.[0] >= 19;
  }
  function takeServing(event, point) {
    const detail = {food: spoon.dataset.food, scene};
    doc.dispatchEvent(new CustomEvent("babyz-food-take", {detail}));
    const {portion, food} = detail;
    if (!portion) return false;
    showFood("");
    holdServing(doc, {portion, hit, event, point, roomPoint, restore: () => showFood(food)});
    return true;
  }
  function takeSpoon(event, point = roomPoint(event)) {
    if (!point) return false;
    previous = translationOf(spoon);
    grab(event, point);
    return true;
  }
  hit.addEventListener("pointerdown", event => {
    // One hand: the spoon cannot be taken while the baby or another toy is held.
    if (pointer !== null || spoon.getAttribute("display") === "none" || scene.dataset.heldToy ||
        scene.querySelector('[data-held="true"]') || !event.isPrimary || event.button !== 0) return;
    if (spoon.dataset.babyHolder) {
      doc.dispatchEvent(new CustomEvent("babyz-utensil-tug", {detail: {
        toy: spoon, hit, event, point: roomPoint, take: takeSpoon,
      }}));
      return;
    }
    const point = roomPoint(event);
    if (!point || (onFood(point) && takeServing(event, point))) return;
    takeSpoon(event, point);
  });
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerup", event => {
    if (event.pointerId !== pointer) return;
    move(event);
    release(event, false);
    scene.dispatchEvent(new Event("babyz-spoon-placed"));
  });
  for (const type of ["pointercancel", "lostpointercapture"]) hit.addEventListener(type, event => release(event, true));
  spoon.addEventListener("babyz-spoon-bite", () => {
    // The bite hides balls 5 to 18 in the mouth and clears the spoon's food (PossiblyChompDownOnFood, VA 0x59ff67,
    // with ClearFood at 0x5a0130).
    spoon.dataset.food = "";
    bitten = true;
    pose();
  });
  spoon.addEventListener("babyz-spoon-mouth", event => {
    // The bite sets the holder at 0x4564 (0x5a00ae). With byte 0x4534 set, RunUpdateTugging calls AlignToPoints
    // (0x67b1d0), which anchors the Spoon's ball 4 to the baby's snap ball (0x67cd9a-0x67cfc5, 0x67cfcb).
    if (bitten && pointer !== null) {
      mouth = event.detail;
      place(holdTranslation(mouth, pair("mouthBall")));
    }
  });
  spoon.addEventListener("babyz-spoon-restore", () => {
    mouth = null;
    bitten = false;
    pose();
  });
  if (take) grab(take.pointer, take.point);
  // BumpLove adds to the current velocity before SetUsed tests for speed 30. A Spoon in the crib
  // or on the tray sounds at any speed and stays in place (0x643068–0x6431cf, 0x641190).
  return (dx, dy) => {
    if (spoon.dataset.chairSlot !== undefined || spoon.dataset.cribX !== undefined) return sound("drop");
    if (motion?.addVelocity) {
      if (motion.addVelocity(dx, dy) >= 30) sound("drop");
    } else if (dx || dy) {
      motion?.stop();
      if (Math.hypot(dx, dy) >= 30) sound("drop");
      fall(dx, dy);
    }
  };
}

if (typeof document !== "undefined") bindSpoon(document);
