// The Red Toy Car's own update, which drives it by itself or by the arrow keys: Sprite_Auto_R1 of Red Toy Car.toy
// (babyz/toys.md#the-red-toy-car). The movable toy module binds the car as it binds every carried toy and gives this
// module a body: the car's frames and place, the room's floor and the car's sounds (web/babyz/intercom.mjs). The page
// writes both modules into itself as they are, so neither imports anything. The addresses are the module's VAs.

// The headings, 0 to 3, whose names end the car's group names (0x1000a11c-0x1000a16c).
export const HEADINGS = ["SE", "SW", "NW", "NE"];
// The move of the drawn rectangle in each heading, by the speed truncated toward zero (table 0x1000287c).
const STEPS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
// The angle in each heading at which the car pushes a toy it runs into (0x1000301e-0x10003064).
const PUSH_ANGLES = [0.25, 0.75, -0.75, -0.25].map(turn => turn * Math.PI);
// The speed of each goal: 0 rests, 1 drives at SlowSpeed 10, 2 backs at -10, 3 drives at FastSpeed 20, 4 turns at
// TurnSpeed 10 and 5 beeps (0x10005568-0x10005578).
const GOAL_SPEEDS = [0, 10, -10, 20, 10, 0];
// The arrow keys in the order SetNewGoalList asks for them, with the goal each gives (0x10002a80-0x10002b30).
const ARROW_GOALS = [["ArrowUp", 1], ["ArrowDown", 2], ["ArrowLeft", 4], ["ArrowRight", 4]];

// Each update moves the speed toward a goal's by half a unit at most (0x10005a20).
export function stepToward(speed, goal) {
  return speed < goal ? speed + Math.min(goal - speed, 0.5) : speed - Math.min(speed - goal, 0.5);
}

// The group of a turn from a heading to the next one clockwise or anticlockwise (0x10001da7-0x10001e95).
export function turningGroup(heading, target) {
  return "Turning" + HEADINGS[heading] + HEADINGS[target === (heading + 1) % 4 ? target : (heading + 3) % 4];
}

// SetNewGoalList (0x10002a80): an arrow key held gives its goal and the player 20 goals of control, which then pass
// as rests. Otherwise one of five lists, the last five goals drawn from all six, each but a turn now and then twice.
export function goalList(car, keys, draw) {
  for (const [key, goal] of ARROW_GOALS) {
    if (!keys.has(key)) continue;
    car.user = 20;
    if (goal === 4) car.left = key === "ArrowLeft";
    return [goal];
  }
  if (car.user) {
    car.user--;
    return [0];
  }
  const list = draw(5);
  if (list < 4) return [[1, 4, 1, 4, 1, 4], [2, 4, 2, 4, 2, 4], [1, 1, 4], [3, 3, 4]][list];
  const goals = [];
  for (let count = 0; count < 5; count++) {
    const goal = draw(6);
    goals.push(...(draw(2) && goal !== 4 ? [goal, goal] : [goal]));
  }
  return goals;
}

const overlaps = ([l, t, r, b], [left, top, right, bottom]) => l < right && t < bottom && r > left && b > top;

// The car's update on the body the movable toy module gives, one in each update of the page while the car is in a
// shown room. `keys` are the arrow keys the player holds.
export function driveCar(body, keys, {visibilityChanged, grabbed} = {}) {
  const {clock} = body;
  const car = {state: -1, target: -1, goals: [], needGoal: true, speed: 0, user: 0, left: false};
  // The bump's wait, a turn's realignment, the engine and its wait, the frames still to show, and whether the next
  // one is centred on the drawn rectangle.
  let bumpWait = 0, realign = false, engineOn = false, engineWait = 0, queue = [], centre = false;
  const group = name => body.frames(name + HEADINGS[body.heading()]);
  // InitToyExtraCode keeps the second frame of each Beeping group, at which the car beeps (0x10001490).
  const beepFrames = HEADINGS.map(heading => body.frames("Beeping" + heading)[1]);
  // The car's Mouselike of 60 lets a baby chase it (Red Toy Car.toy 0x10001585).
  // Keep the same sprite for the next event so it cannot restart a chase of this car.
  const sprite = {
    toy: body.toy, type: 1, kind: 6, concept: 105, mouselike: 60,
    get rect() {
      // Picking up a car stops the driver but leaves it in the room for the baby to follow.
      if (body.away() || body.hidden()) return null;
      const [x, y] = body.translation(), {left, top, right, bottom} = body.bounds(body.current());
      return [x + left, y + top, x + right, y + bottom];
    },
  };
  body.toy.addEventListener("babyz-toy-sprite", event => { event.detail.sprite = sprite; });
  const announce = event => body.toy.dispatchEvent(new CustomEvent("babyz-event-to-all", {
    bubbles: true, detail: {event, toy: body.toy, sprite},
  }));
  const userGoal = () => ARROW_GOALS.some(([key]) => keys.has(key));
  const push = (frames, times = 1) => {
    for (let count = 0; count < times; count++) queue.push(...frames);
  };
  // FixAlignment (0x100012c0): after a turn, the next frame is centred on the drawn rectangle's middle.
  function fixAlignment() {
    if (!realign) return;
    realign = false;
    queue = [];
    centre = true;
  }
  // A car that drives by itself backs off from what it ran into: it drops its frames, then beeps, drives the other
  // way and turns (0x10002552-0x100027fb, 0x100030f2-0x10003202).
  function backOff() {
    queue = [];
    car.goals = [5, car.speed > 0 ? 2 : 1, 4];
    car.state = -1;
    car.speed = 0;
    car.needGoal = true;
    engineWait = 0;
    engineOn = false;
  }
  // GetHostList(8) walks the room in drawing order (0x5e3f88). MoveCase puts the chest in that list,
  // so BumpLove's extra copy at the end cannot change the first hit. Its size of 100 prevents a push.
  function hit(rect) {
    const scene = body.scene, hits = [];
    // GetHostList adds a chair before it visits the tray. Use the current pose's rectangle,
    // including while the chair moves. Older pages paint the first chair into the room.
    function furniture(view, bounds) {
      if (bounds && view?.getAttribute("display") !== "none" && overlaps(rect, bounds.split(",").map(Number))) {
        hits.push({view});
      }
    }
    if (scene.dataset?.chairRect) {
      furniture(scene.babyzChairs?.[0]?.view ?? null, scene.dataset.chairRect);
      const second = scene.babyzChairs?.[1]?.view ?? scene.querySelector("#second-chair");
      if (second) furniture(second, scene.dataset.secondChairRect);
    }
    scene.dispatchEvent(new CustomEvent("babyz-toy-bump", {detail: {toy: body.toy, rect, hits}}));
    for (const [view, baby] of body.roomBabies()) {
      if (overlaps(rect, baby.rect)) hits.push({view: view ?? scene.querySelector(":scope > svg.entry-centers")});
    }
    const chest = scene.querySelector("#babyz-chest");
    if (chest) furniture(chest, chest.dataset.drawRect);
    // The painted chair is at level zero. The player's needle and mounted record share the player's level.
    const level = ({toy, view = toy?.ownerSVGElement}) =>
      view === null ? 0 : Number(view?.style.zIndex ?? Number.MAX_SAFE_INTEGER);
    return hits.sort((a, b) => level(a) - level(b))[0];
  }
  // BumpLove (0x10002ea0), while the car drives: its drawn rectangle less 20 pixels at the sides and the bottom and
  // 40 at the top meets a sprite. A free toy smaller than 100 takes twice the car's speed in its heading, give or take
  // half a radian by rand2(-50, 50) hundredths, and is used. A car that drives by itself backs off and waits 20
  // updates before it bumps again. Either way it crashes.
  function bump() {
    if (bumpWait) {
      bumpWait--;
      return;
    }
    const [x, y] = body.translation(), {left, top, right, bottom} = body.bounds(body.current());
    const found = hit([x + left + 20, y + top + 40, x + right - 20, y + bottom - 20]);
    if (!found) return;
    if (found.push && found.size < 100 && found.free) {
      const angle = PUSH_ANGLES[body.heading()] + (body.draw(101) - 50) * 0.01;
      found.push(2 * car.speed * Math.cos(angle), 2 * car.speed * Math.sin(angle));
    }
    if (!car.user) {
      backOff();
      bumpWait = 20;
    }
    body.dispatch("crash");
  }
  // While frames are to come, the speed moves toward the goal's, and a car that drives bumps (0x100017a0-0x10001af4).
  function running() {
    const goal = GOAL_SPEEDS[car.state];
    if (goal === undefined) return;
    if (car.state >= 1 && car.state <= 3) bump();
    car.speed = stepToward(car.speed, goal);
  }
  // With no frame to come, a rest, a turn or a beep first drives on until the speed is the goal's, then shows its
  // resting frame 1 to 5 times, its turn or its Beeping group 1 to 3 times. A drive takes the next goal
  // (0x10001b36-0x10001ff8).
  function finished() {
    const {state} = car;
    if (state >= 1 && state <= 3) car.needGoal = true;
    if (state !== 0 && state !== 4 && state !== 5) return;
    fixAlignment();
    if (car.speed !== GOAL_SPEEDS[state]) {
      car.speed = stepToward(car.speed, GOAL_SPEEDS[state]);
      push(group("Driving"));
    } else if (state === 0) {
      push(group("Resting"), car.user ? 1 : 1 + body.draw(5));
      car.needGoal = true;
      body.savePosition();
    } else if (state === 4) {
      push(body.frames(turningGroup(body.heading(), car.target)));
      body.face(car.target);
      car.needGoal = true;
      realign = true;
    } else {
      push(group("Beeping"), 1 + body.draw(3));
      car.needGoal = true;
    }
  }
  // The next goal (0x10001fff-0x100021a2). A drive shows its Driving group 1 to 5 times, once under the player's
  // control, and a turn takes the heading to its right or left, the arrow's way or by a draw.
  function nextGoal() {
    car.needGoal = false;
    if (userGoal()) car.goals = [];
    if (!car.goals.length) car.goals = goalList(car, keys, body.draw);
    car.state = car.goals.shift();
    if (car.state >= 1 && car.state <= 3) {
      fixAlignment();
      push(group("Driving"), car.user ? 1 : 1 + body.draw(5));
    } else if (car.state === 4) {
      const turn = car.user ? car.left ? -1 : 1 : body.draw(2) ? 1 : -1;
      car.target = (body.heading() + turn + 4) % 4;
      announce(19);  // Choosing the turn, before the car reaches turning speed (0x10002123).
    }
  }
  // The beep of the car's constructor plays at the second frame of a Beeping group (0x100021a4-0x100021e2).
  function beep() {
    if (!beepFrames.includes(body.current())) return;
    body.dispatch("beep" + body.beep);
    // The loud beep sends event 9 when the shell's byte 0x2b is clear (0x100021e8-0x1000221c).
    announce(body.beep === 11 ? 9 : 19);
  }
  // The engine starts, runs and stops with the speed, each sound followed by a wait of 16 or 18 updates
  // (0x10002225-0x10002311).
  function engine() {
    if (engineWait) engineWait--;
    else if (car.speed === 0) {
      if (!engineOn) return;
      body.dispatch("stop");
      engineOn = false;
      engineWait = 16;
    } else if (engineOn) {
      body.dispatch("run");
      engineWait = 18;
    } else {
      body.dispatch("start");
      engineWait = 16;
      engineOn = true;
    }
  }
  // The move of an update (0x10002318-0x10002821). Unless the car is falling (GetFalling, slot +0x2b0), the drawn
  // rectangle may not rise above the floor's horizon at its new draw point less half its height
  // (DownloadArea::GetHorizonAt, VA 0x416420). While a throw or push still moves the car, Area::GetWorldBoundary
  // (VA 0x68722e) bounds it. Once on the floor, the page keeps it in the room's picture, where the hand can reach it.
  // A car that drives by itself and meets an edge backs off and crashes. Under the player's control it stays against
  // the edge.
  function drive() {
    const d = Math.trunc(car.speed), [sx, sy] = STEPS[body.heading()];
    const [x, y] = body.translation(), {left, top, right, bottom} = body.bounds(body.current());
    const [minX, minY, maxX, maxY] = body.boundsLimit?.() ?? [0, 0, ...body.room];
    let [l, t, r, b] = [x + left + d * sx, y + top + d * sy, x + right + d * sx, y + bottom + d * sy];
    const ceiling = body.falling?.() ? minY
      : body.horizonAt(Math.trunc((2 * x + left + right) / 2) + d * sx) - Math.trunc((bottom - top) / 2);
    let bumped = false;
    if (r > maxX) [l, r, bumped] = [l + maxX - r, maxX, true];
    if (b > maxY) [t, b, bumped] = [t + maxY - b, maxY, true];
    if (l < minX) [l, r, bumped] = [minX, r - l + minX, true];
    if (t < ceiling) [t, b, bumped] = [ceiling, b + ceiling - t, true];
    body.place([l - left, t - top]);
    if (!bumped || car.user) return;
    backOff();
    body.dispatch("crash");
  }
  // UpdateFilmstripAndRect shows the next frame (VA 0x641db8). Filmstrip::Update centres it on the drawn rectangle's
  // middle after FixAlignment and otherwise keeps the frame's offset, and an update without a frame ends the
  // centring (VA 0x4ab497).
  function advance() {
    const next = queue.shift();
    if (next && centre) {
      const [x, y] = body.translation(), old = body.bounds(body.current()), bounds = body.bounds(next);
      body.place([Math.trunc((2 * x + old.left + old.right) / 2) - Math.trunc((bounds.left + bounds.right) / 2),
                  Math.trunc((2 * y + old.top + old.bottom) / 2) - Math.trunc((bounds.top + bounds.bottom) / 2)]);
    }
    if (next) body.show(next);
    centre = false;
  }
  let wasHidden = true;
  // RunUpdate (0x100016f0). A car in the hand only beeps and lets its engine run down. Pressing an arrow key ends the
  // car's own goal once its frames have shown.
  function tick() {
    const away = body.away(), hidden = away || body.hidden(), held = !hidden && body.held();
    // Wait for a new car to be dropped before making space for the controls under the room.
    if (!held && wasHidden !== hidden) {
      wasHidden = hidden;
      visibilityChanged?.();
    }
    if (away) return;
    clock.setTimeout(tick, 30);
    if (hidden) return;
    if (!held) {
      // AlpoSprite::RunUpdate handles a fall or throw before the car advances its own goals (0x100016ff).
      body.physics?.();
      if (userGoal() && !car.user && !car.needGoal) car.needGoal = true;
      if (queue.length) running();
      else if (!car.needGoal) finished();
      if (!queue.length && car.needGoal) nextGoal();
    }
    beep();
    engine();
    if (held) return;
    if (car.speed !== 0 && !(car.state === 4 && car.needGoal)) drive();
    advance();
  }
  const driver = {
    // RunClicksGrabbed (0x10002890): the hand shows the grabbed frame, and the car forgets its goals and stops.
    grab() {
      grabbed?.();
      queue = [];
      Object.assign(car, {goals: [], speed: 0, state: -1, needGoal: true});
    },
    // RunClicksDropped (0x100028e0): the dropped and the resting frame, a beep next, and the engine off.
    drop() {
      queue = [...group("Dropped"), ...group("Resting")];
      Object.assign(car, {goals: [5], speed: 0, state: -1, needGoal: true});
      engineWait = 0;
      engineOn = false;
    },
    shown: () => !body.away() && !body.hidden(),
  };
  body.attach(driver);
  clock.setTimeout(tick, 30);
  return driver;
}

const bound = new WeakSet();

// NonTestingKeyIsPressed reads the keyboard while the game's window is in front (XSystem, VA 0x47d940). The page reads
// the arrow keys while it has the focus and a field does not take them, and they do not scroll it while a car is in a
// shown room.
export function bindToyCars(doc) {
  if (bound.has(doc)) return;
  bound.add(doc);
  const keyboard = new Set(), touchPad = new Set(), drivers = [];
  const codeToKey = {37: "ArrowLeft", 38: "ArrowUp", 39: "ArrowRight", 40: "ArrowDown"};
  const shown = () => drivers.some(driver => driver.shown());
  const controls = doc.getElementById?.("house-car-controls");
  const touch = controls && doc.defaultView.matchMedia("(any-pointer: coarse)");
  let pressed = null, pointer;
  const keys = {has: key => keyboard.has(key) || touchPad.has(key) || pressed?.dataset.carKey === key};
  doc.babyzSetTouchCarArrow = (code, held) => {
    const key = codeToKey[code] ?? (typeof code === "string" ? code : null);
    if (!key) return;
    if (held && shown()) touchPad.add(key);
    else touchPad.delete(key);
  };
  function publishVisibility(visible) {
    doc.babyzToyCarShown = Boolean(visible);
    const EventCtor = doc.defaultView?.CustomEvent ?? CustomEvent;
    doc.dispatchEvent?.(new EventCtor("babyz-toy-car-visibility", {detail: {shown: Boolean(visible)}}));
  }
  function release() {
    touchPad.clear();
    if (!pressed) return;
    const button = pressed;
    pressed = null;
    button.setAttribute("aria-pressed", "false");
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  }
  function reset() {
    keyboard.clear();
    release();
  }
  function refresh() {
    if (!drivers.length) {
      publishVisibility(false);
      return;
    }
    const visible = shown();
    if (!visible) reset();
    publishVisibility(visible);
    if (!controls) return;
    controls.hidden = !visible || !touch.matches;
    if (controls.hidden) return;
    // The Nursery can have a picture chooser immediately below its viewport.
    const view = doc.querySelector(".house-room:not([hidden]) .room-viewport");
    if (view && view.nextElementSibling !== controls) view.after(controls);
  }
  for (const button of controls?.querySelectorAll("[data-car-key]") ?? []) {
    button.addEventListener("pointerdown", event => {
      if (pressed || !event.isPrimary || event.button !== 0 || controls.hidden || !shown()) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pressed = button;
      pointer = event.pointerId;
      button.setAttribute("aria-pressed", "true");
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, event => {
        if (pressed === button && pointer === event.pointerId) release();
      });
    }
    button.addEventListener("contextmenu", event => event.preventDefault());
  }
  touch?.addEventListener("change", () => {
    release();
    refresh();
  });
  for (const type of ["babyz-house-visit", "babyz-room-enter"]) {
    doc.addEventListener(type, () => {
      reset();
      refresh();
    });
  }
  doc.addEventListener("visibilitychange", reset);
  doc.defaultView?.addEventListener("blur", reset);
  doc.defaultView?.addEventListener("pagehide", reset);
  doc.defaultView?.addEventListener("resize", release);
  doc.defaultView?.visualViewport?.addEventListener("resize", release);
  const typing = target => Boolean(target?.closest?.("input, textarea, select, [contenteditable]"));
  doc.addEventListener("focusin", event => {
    if (typing(event.target)) reset();
  });
  const carDirection = event => doc.babyzKeybinds
    ? doc.babyzKeybinds.carDirectionForEvent(event)
    : (ARROW_GOALS.some(([key]) => key === event.key) ? event.key : null);
  doc.babyzKeybinds?.subscribe?.(reset);
  doc.addEventListener("keydown", event => {
    const direction = carDirection(event);
    if (!direction || typing(event.target) || !shown()) return;
    keyboard.add(direction);
    event.preventDefault();
  });
  doc.addEventListener("keyup", event => {
    const direction = carDirection(event);
    if (direction) keyboard.delete(direction);
    keyboard.delete(event.key);
  });
  doc.addEventListener("babyz-toy-car-bind", event => {
    const body = event.detail;
    if (body.driven) return;
    body.driven = true;
    drivers.push(driveCar(body, keys, {visibilityChanged: refresh, grabbed: release}));
  });
  // The movable toy module may have bound the cars before this module ran: it binds them again when asked.
  doc.dispatchEvent(new Event("babyz-toy-car-ready"));
}

if (typeof document !== "undefined") bindToyCars(document);
