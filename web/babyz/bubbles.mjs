// The Bubble Machine's own update, which blows bubbles, and the update of each bubble: Sprite_BMachine_X1 of Bubble
// Machine.toy and Sprite_Bubble of Babyz.exe (babyz/toys.md#the-bubble-machine). The movable toy module binds the
// machine as it binds every carried toy and gives this module a body: the machine's frames and place and the room's
// bubble layer (web/babyz/intercom.mjs). The page writes both modules into itself as they are, so neither imports
// anything. The bubble suit, Sprite_BubbleSuit of Babyz.exe, blows bubbles too, on a body that entry playback gives
// (wearBubbleSuit, babyz/clothing.md#the-bath-and-the-bubble-suit), and so does the Clothes Closet's tub, whose update
// entry playback runs while occupied (tubBubble, babyz/clothing.md#the-bath-on-the-pages). Addresses below
// 0x10000000 are Babyz.exe's VAs, and the others the module's.

// Sprite_Bubble::AnyLeft (0x65ab55) checks General Options before the bubble count. The house keeps the upper
// limit of 40 without the shell's update-rate test for lowering it to 10 (babyz/toys.md#the-bubble-machine).
export const BUBBLE_LIMIT = 40;
function anyLeft(body) {
  const sceneOff = body.scene?.dataset?.bubblesOff;
  if (sceneOff !== undefined) return sceneOff !== "true" && count < BUBBLE_LIMIT;
  return body.scene.ownerDocument?.documentElement?.dataset?.bubblesOff !== "true" && count < BUBBLE_LIMIT;
}
// The size class of a new bubble, 0 to 3, by a draw of ten (table at VA 0x6dc0b0, Sprite_Bubble::InitBubble,
// VA 0x659f2d). The class names the bubble's groups, UsedA to UsedD and PopA to PopD (tables at VA 0x7a5990 and
// 0x7a59a0).
const SIZE_CLASSES = [0, 0, 1, 1, 2, 2, 2, 3, 3, 3];
// A bubble's own speed stays between 0 and 5 and the wind's between 0 and 3 (Sprite_Bubble::RunUpdate, VA 0x65a31c,
// 0x65a777-0x65a815).
const TOP_SPEED = 5, TOP_WIND = 3;
// The machine makes a bubble 10 pixels left of its draw point and 18 above it (0x10001592-0x10001597).
const NOZZLE = [-10, -18];
// The ranges of the draws that InitBubble makes for adjectives 8, 9, 10, 19, 23, 25, 26 and 27 after the bubble's size
// class (VA 0x65a0ba-0x65a226).
const ADJECTIVE_DRAWS = [11, 11, 5, 11, 11, 11, 11, 11];
// The bubbles that exist, in every room, which the limit counts (s_BublCount, VA 0x7c8780), and the wind that all of
// them share, which the first bubble of each update changes (s_WindSpeed and s_WindAngle, VA 0x7c8770, 0x7c8778).
// What the wind starts at is not established: the page starts it still.
let count = 0;
export const bubbleWind = {speed: 0, angle: 0};
const fields = new WeakMap();
// A bubble as the sprite of its events, for the baby's goals: InitBubble gives it toy type 10, adjective 2
// (0x65a072-0x65a084), Mouselike, adjective 37, of 20 and Flies, adjective 35, of 10 (0x65a22c-0x65a246). Its
// constructor clears the byte that GetGrabable answers (0x659e34), so IsSpriteInStrongContainer1 answers yes for it,
// and leaves its adjective 0, its kind, at -1 (babyz/autonomous-play.md#other-events).
export const BUBBLE_SPRITE = {type: 10, flies: 10, mouselike: 20, grabable: false};

export function bubbleClass(draw) {
  return SIZE_CLASSES[draw(10)];
}

// An angle brought back between -pi and pi by whole turns (Sprite_Bubble::RunUpdate, VA 0x65a31c).
export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= 2 * Math.PI;
  while (angle < -Math.PI) angle += 2 * Math.PI;
  return angle;
}

// One step of a random walk: a draw of two adds `step` for 1 and takes it away for 0
// (Sprite_Bubble::RunUpdate, VA 0x65a31c).
export function wander(value, step, draw) {
  return value + (draw(2) ? step : -step);
}

// AlpoSprite::SmoothPolarOffset (VA 0x648fd4): the draw point moves by a speed along an angle, whole pixels toward
// zero, and the parts of a pixel add up in the sprite's remainders until they make a whole one. `bubble` keeps its
// draw point in `at` and the remainders in `rest`.
export function smoothPolarOffset(bubble, speed, angle) {
  [Math.cos(angle) * speed, Math.sin(angle) * speed].forEach((move, axis) => {
    const target = bubble.at[axis] + move, whole = Math.trunc(target);
    const rest = bubble.rest[axis] + target - whole, carried = Math.trunc(rest);
    bubble.at[axis] = whole + carried;
    bubble.rest[axis] = rest - carried;
  });
}

// The bubbles of one room. The tub or the first bubble's maker supplies the clock, draws and bubble layer.
// The room keeps tracking the hand even after the machine goes elsewhere.
const BUBBLE_STEP = 30;
function bubbleField(body) {
  const {draw} = body;
  const clock = body.scene.babyzTimers ?? body.clock;
  const make = body.bubbles ?? layerBubbles(body.layer, body.models);
  const cursor = body.cursor ?? bubbleCursor(body.layer);
  const bubbles = [];
  // The updates of the room's bubbles, hidden or not, which the page counts in place of the shell's count of the
  // game's updates (g_ShlGlobals + 0x67c), whose value as a room's first bubble appears is not established.
  let timer = null, updates = 0;
  // Sprite_Bubble::RunUpdate (VA 0x65a31c). A bubble is no physical sprite (its constructor clears the byte that
  // GetPhysical answers, VA 0x659d48, 0x40e760), so nothing but this update moves it.
  function update(bubble, first, looks) {
    // In every 42nd update of the shell, before its walks, a bubble sends event 19 about itself at a draw of 10 in 100
    // while its draw rectangle overlaps the shell's rectangle (0x65a330-0x65a40b), whatever the baby does.
    if (looks && draw(100) < 10) {
      const [left, top, right, bottom] = bubble.view.rect(bubble.at), shell = make.shell();
      if (left < shell[2] && top < shell[3] && right > shell[0] && bottom > shell[1]) make.event(19, bubble.sprite);
    }
    bubble.speed = Math.max(0, Math.min(TOP_SPEED, wander(bubble.speed, 0.2, draw)));
    bubble.angle = wrapAngle(wander(bubble.angle, 0.2, draw));
    if (first) {
      bubbleWind.speed = Math.max(0, Math.min(TOP_WIND, wander(bubbleWind.speed, 0.1, draw)));
      bubbleWind.angle = wrapAngle(wander(bubbleWind.angle, 0.1, draw));
    }
    smoothPolarOffset(bubble, bubble.speed, bubble.angle);
    smoothPolarOffset(bubble, bubbleWind.speed, bubbleWind.angle);
    bubble.view.place(bubble.at);
    if (!bubble.popped) {
      // A bubble whose updates are spent pops, and so does one under the hand's point, three times in four.
      const spent = bubble.life-- === 0, at = cursor();
      const [left, top, right, bottom] = bubble.view.rect(bubble.at);
      const under = !spent && at && at[0] >= left && at[0] < right && at[1] >= top && at[1] < bottom;
      if (spent || (under && draw(100) < 75)) pop(bubble);
    }
    if (!bubble.queue.length) {
      // A popped bubble goes once its Pop group has shown, and another takes its Used group again.
      if (bubble.popped) return false;
      bubble.queue.push(...bubble.view.used);
    }
    bubble.view.show(bubble.queue.shift());
    return true;
  }
  // Sprite_Bubble::Pop (VA 0x65abd0): the bubble drops the frames it has left, shows its Pop group and plays one of
  // the four small pops of its list, or one of all six for the two larger classes.
  function pop(bubble) {
    bubble.popped = true;
    bubble.queue = [...bubble.view.pop];
    make.sound(bubble.size > 1 ? "pop" : "small-pop");
  }
  function remove(bubble) {
    bubble.view.remove();
    bubble.view = null;
    count--;
  }
  // RealExitArea marks the fifth and later bubbles for deletion (0x687f73–0x687fb9).
  // FixZOrder uses the draw bottom for their shared depth offset. Both travel events
  // run after the old room is hidden, including when the baby stayed in the crib.
  function leave() {
    if (bubbles.length <= 4 || !body.hidden()) return;
    bubbles.sort((a, b) => a.sprite.rect[3] - b.sprite.rect[3]);
    for (const bubble of bubbles.splice(4)) remove(bubble);
  }
  body.scene.ownerDocument?.addEventListener?.("babyz-room-enter", leave);
  body.scene.ownerDocument?.addEventListener?.("babyz-house-visit", leave);
  function tick() {
    const looks = ++updates % 42 === 0;
    if (!body.hidden()) {
      for (const [index, bubble] of [...bubbles].entries()) {
        if (update(bubble, index === 0, looks)) continue;
        remove(bubble);
        bubbles.splice(bubbles.indexOf(bubble), 1);
      }
      // A bubble keeps physics mode 1 even in the air. Blocks check the bottom row against its drawn frame
      // (Block.toy RVA 0x1877–0x1923). Share one list per update and only build it for a room with a tower.
      if (bubbles.length && body.scene.babyzHasBlockStructure) {
        const hits = bubbles.map(({sprite, heading}) => ({rect: sprite.rect, heading}));
        body.scene.dispatchEvent(new CustomEvent("babyz-block-bump", {detail: {rolling: true, bubbles: hits}}));
      }
      body.emptyTub?.();
    }
    timer = bubbles.length || body.emptyTub ? clock.setTimeout(tick, BUBBLE_STEP) : null;
  }
  if (body.emptyTub) timer = clock.setTimeout(tick, BUBBLE_STEP);
  return {
    // InitBubble draws the adjectives before the source chooses the position and launch angle.
    // GetAngle reads that heading (+0x4468) even as the bubble drifts on its own angle (+0x4520).
    add(at, launch) {
      const life = 100 + draw(300), size = bubbleClass(draw);
      for (const range of ADJECTIVE_DRAWS) draw(range);
      const [dx, dy, heading] = launch();
      const bubble = {at: [at[0] + dx, at[1] + dy], rest: [0, 0], speed: 0, angle: 0, heading, life, size, popped: false,
                      queue: [], view: make.bubble(size)};
      // PushEventToAllChrz (VA 0x5f4c66) sends the same sprite each time. A chase keeps following this
      // bubble until its last pop frame goes away (babyz/autonomous-play.md#chasing-a-flying-sprite).
      bubble.sprite = {...BUBBLE_SPRITE, get rect() { return bubble.view?.rect(bubble.at) ?? null; }};
      if (bubble.view.drawing) bubble.view.drawing.babyzBubble = bubble.sprite;
      bubble.view.place(bubble.at);
      bubble.view.show(bubble.view.used[0]);
      bubbles.push(bubble);
      count++;
      if (timer === null) timer = clock.setTimeout(tick, BUBBLE_STEP);
      return bubble.sprite;
    },
    send: make.event,
    bubbles,
  };
}

// The bubbles of a room's bubble layer: a group that holds, hidden, one group of frames for each size class, each a
// copy's model (tools/babyz/nursery_browser.py). A bubble's frames share one middle, which its draw point follows
// (AlpoSprite::SetDrawPoint, VA 0x641f9e).
function layerBubbles(layer, models = layer) {
  const number = (frame, key) => Number(frame.getAttribute(key));
  return {
    bubble(size) {
      const node = models.querySelector(`[data-bubble-class="${size}"]`).cloneNode(true);
      node.removeAttribute("data-bubble-class");
      node.removeAttribute("display");
      node.setAttribute("data-bubble", "");
      // A bubble sorts independently of its neighbors. Keep the models and pointer events
      // on the shared layer, and leave any mirror ID on the drawing it names.
      const drawing = layer.ownerSVGElement.cloneNode(false);
      drawing.removeAttribute("id");
      drawing.setAttribute("aria-hidden", "true");
      drawing.append(node);
      layer.ownerSVGElement.parentNode.append(drawing);
      const frames = group => Array.from(node.querySelectorAll(`[data-bubble-frame="${group}"]`));
      const used = frames("Used"), [first] = used;
      const middle = [Math.trunc((2 * number(first, "x") + number(first, "width")) / 2),
                      Math.trunc((2 * number(first, "y") + number(first, "height")) / 2)];
      let current = first;
      return {
        drawing, used, pop: frames("Pop"),
        place: ([x, y]) => node.setAttribute("transform", `translate(${x - middle[0]} ${y - middle[1]})`),
        rect([x, y]) {
          const left = x - middle[0] + number(current, "x"), top = y - middle[1] + number(current, "y");
          return [left, top, left + number(current, "width"), top + number(current, "height")];
        },
        show(frame) {
          current.setAttribute("display", "none");
          frame.removeAttribute("display");
          current = frame;
        },
        remove: () => drawing.remove(),
      };
    },
    sound: name => models.dispatchEvent(new Event("babyz-bubble-" + name, {bubbles: true})),
    // The shell's rectangle at g_ShlGlobals + 0x5c0, the room's view box as entry playback takes it, and the events,
    // which go to the baby as babyz-event-to-all, detail {event, sprite} (web/babyz/entry-playback.mjs pushed).
    shell() {
      const box = layer.ownerSVGElement.viewBox.baseVal;
      return [box.x, box.y, box.x + box.width, box.y + box.height];
    },
    event: (event, sprite) => layer.dispatchEvent(new CustomEvent("babyz-event-to-all", {
      bubbles: true, detail: {event, sprite}})),
  };
}

// Read the hand in this bubble layer, whether a button is down or not. A touch that ends leaves no point.
export function bubbleCursor(layer) {
  const view = layer.ownerSVGElement;
  let at = null;
  const layerPoint = event => {
    const matrix = view.getScreenCTM();
    if (!matrix) return null;
    const point = view.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  };
  for (const type of ["pointermove", "pointerdown"]) {
    layer.ownerDocument.addEventListener(type, event => {
      if (event.isPrimary) at = layerPoint(event);
    }, {capture: true, passive: true});
  }
  for (const type of ["pointerup", "pointercancel"]) {
    layer.ownerDocument.addEventListener(type, event => {
      if (event.isPrimary && event.pointerType !== "mouse") at = null;
    }, {capture: true, passive: true});
  }
  return () => at;
}

// Sprite_BMachine_X1::RunUpdate (0x10001460). Whenever the machine has no frame to come it takes its UsedA group
// again, makes a bubble when it lies in a room, in the hand or out of it but not in the baby's, and fewer than the
// limit exist, and plays one of its two pumps. The hand's grab and release drop the frames the machine has left
// (ToySprite::RunClicksGrabbed and RunClicksDropped, VA 0x679cce, 0x679dc1), and the machine waits while their groups
// show.
export function blowBubbles(body) {
  let queue = [], timer = null, clock;
  function schedule() {
    if (timer !== null || body.away() || body.stored?.()) return;
    clock = body.scene.babyzTimers ?? body.clock;
    timer = clock.setTimeout(tick, BUBBLE_STEP);
  }
  function tick() {
    timer = null;
    if (body.away() || body.stored?.()) return;
    schedule();
    if (body.hidden() || body.busy()) return;
    if (!queue.length) {
      queue = [...body.frames("UsedA")];
      // A page prepared without the bubbles' filmstrip has no layer to draw them in. A machine that the baby holds
      // has a sprite as its host, and makes no bubble (0x100014fc).
      if (anyLeft(body) && !body.held?.() && (body.bubbles || body.layer)) {
        // XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero (VA 0x42c6f7-0x42c718).
        const [left, top, right, bottom] = body.drawRect();
        if (!fields.has(body.scene)) fields.set(body.scene, bubbleField(body.field?.() ?? body));
        const field = fields.get(body.scene);
        // SetVelocity(7, pi + 0.1 * draw(3)), RVA 0x15ae–0x15e9.
        const at = [Math.trunc((left + right) / 2) + NOZZLE[0], Math.trunc((top + bottom) / 2) + NOZZLE[1]];
        const sprite = field.add(at, () => [0, 0, Math.PI + 0.1 * body.draw(3)]);
        // The machine then sends event 5 about the new bubble at a draw of 20 in 100 (0x100015fb-0x1000160f).
        if (body.draw(100) < 20) field.send(5, sprite);
      }
      body.dispatch("pump");
    }
    if (queue.length) body.show(queue.shift());
  }
  body.attach({
    reset() {
      queue = [];
      schedule();
    },
    stop() {
      if (timer !== null) clock.clearTimeout(timer);
      timer = null;
    },
  });
  schedule();
}

// Sprite_BubbleSuit's own update (babyz/clothing.md#the-bath-and-the-bubble-suit). The suit draws nothing (Draw,
// VA 0x65b683), and the baby's update makes ball 70's point its draw point (HandleBubbleSuit and Animate, VA 0x5cb7ed,
// 0x65b199), which `body.point` gives. RunUpdate makes a bubble at percentChance(5) (VA 0x65b142-0x65b177) and counts
// no time, so the suit stays until GoAway sends it away, which makes rand2(4, 8) bubbles when it is told to burst
// (VA 0x65b61f-0x65b675).
export function wearBubbleSuit(body) {
  const {clock, draw} = body;
  const rand2 = (low, high) => low + draw(high - low + 1);
  let worn = true;
  // CreateBubble (VA 0x65b3a3) makes a bubble while fewer than the limit exist and puts it rand2(-20, 20) pixels to
  // the right of the suit's draw point and rand2(-20, 20) below it, drawn after the bubble's own draws
  // (0x65b456-0x65b4a0).
  function blow() {
    addBathBubble(body, body.point(), () => [rand2(-20, 20), rand2(-20, 20)]);
  }
  function tick() {
    if (!worn) return;
    clock.setTimeout(tick, 30);
    if (draw(100) < 5) blow();
  }
  body.attach({
    goAway(burst) {
      worn = false;
      if (burst) for (let left = rand2(4, 8); left > 0; left--) blow();
    },
  });
  clock.setTimeout(tick, 30);
}

// The suit (0x65b4a3–0x65b4d7) and tub (RVA 0x2c14–0x2c84) give each bubble a launch velocity after placing it.
// SetVelocity stores the angle as a float (0x643285). The blocks read this angle for the direction of a push.
function addBathBubble(body, at, offset) {
  if (!anyLeft(body)) return;
  if (!fields.has(body.scene)) fields.set(body.scene, bubbleField(body));
  fields.get(body.scene).add(at, () => {
    const [dx, dy] = offset(), vx = body.draw(41) - 20, vy = -10 - body.draw(21);
    return [dx, dy, Math.fround(Math.atan2(vy, vx))];
  });
}

// Sprite_BathTub_X1::CreateBubble (BathTub RVA 0x2b70), which the tub's update asks for with `body.rect`, the tub's
// draw rectangle (web/babyz/entry-playback.mjs tubUpdate). It makes a bubble while AnyLeft allows one (RVA 0x2b8c).
// The tub then puts the bubble's draw point at rand2(left + 10, right - 10) across and rand2(10, 40) above its own
// draw point, the middle of the rectangle halved toward zero (XSprite::GetDrawPoint, VA 0x42c6e0).
export function tubBubble(body) {
  const {draw, rect: [left, top, right, bottom]} = body;
  const rand2 = (low, high) => low + draw(high - low + 1);
  addBathBubble(body, [0, Math.trunc((top + bottom) / 2)], () => [rand2(left + 10, right - 10), -rand2(10, 40)]);
}

// Sprite_BathTub_X1::RunUpdate checks for a bubble before it tests for a sprite inside (RVA 0x1d88–0x1dd6).
// While a baby is inside, entry playback makes the draw in order with the baby's own. Otherwise
// the room's 30 ms timer makes it once per update, including while the hand holds the baby.
function bindEmptyTub(doc) {
  const scene = doc.querySelector?.(".scene[data-bathtub-rect]");
  const layer = scene?.querySelector(".toy-bubbles [data-bubble-layer]");
  // The Playroom and Clothes Closet both include this module. Only the first starts the room's timer.
  if (!layer || layer.dataset.tubBound !== undefined) return;
  layer.dataset.tubBound = "";
  const clock = doc.defaultView;
  const draw = range => (Math.floor(clock.Math.random() * 32768) >> 2) % range;
  let afterLift = null;
  scene.addEventListener("babyz-tub-lift", event => {
    // Keep advancing the tub's front and the falling drip on this clock until the next bath or the last frame.
    event.preventDefault();
    afterLift = event.detail.step;
  });
  const body = {
    clock, scene, layer, draw,
    get rect() { return scene.dataset.bathtubRect.split(",").map(Number); },
    hidden: () => Boolean(scene.closest("[hidden]")),
    emptyTub() {
      if (scene.querySelector('[data-container="bathtub"]')) {
        afterLift = null;
        return;
      }
      const count = afterLift?.() ?? null;
      if (count === null) afterLift = null;
      const chance = count > 0 ? (count < 10 ? 50 : 20) : 3;
      if (draw(100) < chance) doc.dispatchEvent(new CustomEvent("babyz-bubble-tub", {detail: {...body}}));
    },
  };
  fields.set(scene, bubbleField(body));
}

// The bubbles of a room, for the checks.
export function roomBubbles(scene) {
  return fields.get(scene)?.bubbles ?? [];
}

// Each machine asks for its update when the movable toy module binds it, and this module asks once for the machines
// bound before it. A bubble suit asks as entry playback puts it on, long after the page's modules ran, and the tub asks
// for each bubble its update makes. On the house page each room's copy of this module answers, and the first one blows.
export function bindBubbleMachines(doc) {
  doc.addEventListener("babyz-bubble-machine-bind", event => {
    const body = event.detail;
    if (body.blowing) return;
    body.blowing = true;
    blowBubbles(body);
  });
  doc.addEventListener("babyz-bubble-suit-bind", event => {
    const body = event.detail;
    if (body.blowing) return;
    body.blowing = true;
    wearBubbleSuit(body);
  });
  doc.addEventListener("babyz-bubble-tub", event => {
    const body = event.detail;
    if (body.blowing) return;
    body.blowing = true;
    tubBubble(body);
  });
  bindEmptyTub(doc);
  doc.dispatchEvent(new Event("babyz-bubble-machine-ready"));
}

if (typeof document !== "undefined") bindBubbleMachines(document);
