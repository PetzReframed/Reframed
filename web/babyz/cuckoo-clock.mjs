// The Cuckoo Clock's own update and drawing: Sprite_Cloc_C1 of Cuckoo Clock.toy on Sprite_Cloc of Babyz.exe
// (babyz/toys.md#the-cuckoo-clock). The movable toy module binds the clock as it binds every carried toy and gives
// this module a body: the clock's frames, its pendulum's frames and the path of its hands (web/babyz/intercom.mjs).
// The page writes both modules into itself as they are, so neither imports anything. Addresses below 0x10000000 are
// Babyz.exe's VAs, and the others the module's.

// The cuckoo calls once in every 13 updates while the clock counts its calls down (0x1000137b-0x100013a5).
export const CALL_UPDATES = 13;

// A value rounded as Sprite_Cloc::DrawFace rounds a hand's reach: truncated, then a remainder of one half or more
// away from zero (VA 0x698494-0x6984f5).
export function roundAway(value) {
  const whole = Math.trunc(value);
  if (value > 0) return value - whole >= 0.5 ? whole + 1 : whole;
  if (value < 0) return whole - value >= 0.5 ? whole - 1 : whole || 0;
  return 0;
}

// Sprite_Cloc::DrawFace (VA 0x6983ae): the hands start at the middle of the face's rectangle, each sum of two edges
// halved toward zero. The unit is an eighth of the face's width, toward zero, plus 1. The minute hand reaches 3 units
// at the angle pi / 2 - 2 pi minute / 60, and the hour hand 2 units at pi / 2 - 2 pi (hour + minute / 60) / 12, each
// measured from the right, turning upward. `face` is (left, top, right, bottom).
export function clockHands([left, top, right, bottom], hour, minute) {
  const unit = Math.trunc((right - left) / 8) + 1;
  const center = [Math.trunc((right + left) / 2), Math.trunc((bottom + top) / 2)];
  const end = (angle, reach) => [center[0] + roundAway(Math.cos(angle) * reach),
                                 center[1] - roundAway(Math.sin(angle) * reach)];
  return {
    center,
    minute: end(Math.PI / 2 - 2 * Math.PI * minute / 60, unit * 3),
    hour: end(Math.PI / 2 - (minute / 60 + hour) * 2 * Math.PI / 12, unit + unit),
  };
}

// XDrawPort::XDrawLine (VA 0x4a5f7e): the pixels of a line one pixel wide, from its start to its end, both included.
// It steps along the longer side, and along the rows when both are equal, and moves one pixel across whenever the
// error, which starts at minus the longer side and grows by twice the shorter one, is 0 or more.
export function linePixels([x, y], [endX, endY]) {
  const dx = Math.abs(endX - x), dy = Math.abs(endY - y);
  const stepX = endX < x ? -1 : 1, stepY = endY < y ? -1 : 1;
  const pixels = [];
  if (dy < dx) {
    for (let error = -dx; ; x += stepX) {
      error += 2 * dy;
      pixels.push([x, y]);
      if (x === endX) break;
      if (error >= 0) {
        y += stepY;
        error -= 2 * dx;
      }
    }
  } else {
    for (let error = -dy; ; y += stepY) {
      error += 2 * dx;
      pixels.push([x, y]);
      if (y === endY) break;
      if (error >= 0) {
        x += stepX;
        error -= 2 * dy;
      }
    }
  }
  return pixels;
}

// The times the cuckoo comes out at a quarter of an hour: once, and on the hour once for each hour of a twelve-hour
// face, twelve at noon and at midnight (0x1000150e-0x1000157a). Another minute gives none.
export function cuckooCalls(hour, minute) {
  if (minute % 15) return 0;
  return minute % 60 ? 1 : hour % 12 || 12;
}

// The hands as the path of their pixels, the minute hand's and then the hour hand's.
export function handsPath(face, hour, minute) {
  const {center, minute: long, hour: short} = clockHands(face, hour, minute);
  return [...linePixels(center, long), ...linePixels(center, short)]
    .map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("");
}

// Sprite_Cloc_C1::RunUpdate (0x10001350) and Draw (0x10001670) on a clock's body.
//
// Each update first shows the filmstrip's next frame (Sprite_Cloc::RunUpdate, VA 0x697b4c). A clock in the hand does
// nothing more. Otherwise a clock that counts its calls down plays the cuckoo, foley type 7, whenever the count is a
// multiple of 13, and counts one down, wherever it lies. Then only a clock that shows HangingA or a later frame, one
// that hangs, goes on: its pendulum steps through the TimeA group and plays the tick, slot 4 of its list, each time
// the group starts again. It reads the computer's local time (time and localtime). In a minute that is no quarter of
// an hour it arms itself. In one that is, an armed clock disarms, counts 13 for each call and pushes BirdA once for
// each call and then HangingA. The constructor arms a new clock (0x100011e7).
//
// Draw shows the pendulum's frame below a clock that hangs, and Sprite_Cloc::Draw the hands over every frame
// (VA 0x698859).
export function runClock(body) {
  const {clock} = body;
  const time = body.time ?? (() => {
    const now = new (clock.Date ?? Date)();
    return [now.getHours(), now.getMinutes()];
  });
  let counter = 0, armed = true, countdown = 0, queue = [], swung = null, drawn = null;
  function look() {
    const hung = body.hanging();
    const next = hung ? body.swing[counter] ?? null : null;
    if (next !== swung) {
      swung?.setAttribute("display", "none");
      next?.removeAttribute("display");
      swung = next;
    }
    const face = body.face();
    if (!face || !body.hands) return;
    const [hour, minute] = time(), key = [...face, hour, minute].join();
    if (key === drawn) return;
    drawn = key;
    body.hands.setAttribute("d", handsPath(face, hour, minute));
  }
  function update() {
    // The frames of a grab or a release come first.
    if (queue.length && !body.busy()) body.show(queue.shift());
    if (countdown > 0) {
      if (countdown % CALL_UPDATES === 0) body.dispatch("cuckoo");
      countdown--;
    }
    if (!body.hanging()) return;
    if (body.swing.length) {
      counter = (counter + 1) % body.swing.length;
      if (!counter) body.dispatch("tick");
    }
    const [hour, minute] = time(), calls = cuckooCalls(hour, minute);
    if (!calls) {
      armed = true;
      return;
    }
    if (!armed) return;
    armed = false;
    countdown = CALL_UPDATES * calls;
    const bird = body.frames("BirdA");
    for (let call = 0; call < calls; call++) queue.push(...bird);
    queue.push(...body.frames("HangingA"));
  }
  function tick() {
    // A clock that went back in a closet is gone.
    if (body.away()) return;
    clock.setTimeout(tick, 30);
    // The hidden model of the closet's copies and a room that the house page hides keep the clock as it is.
    if (body.hidden()) return;
    if (!body.held()) update();
    look();
  }
  body.attach({
    // The hand's grab drops the frames the clock has left (ToySprite::RunClicksGrabbed, VA 0x679cce).
    reset() {
      queue = [];
    },
    // So does its release, after which the module's own release starts the pendulum again (0x100015c0).
    drop() {
      queue = [];
      counter = 0;
    },
    // The clock shows another frame: the hands follow its face at once.
    shown: look,
  });
  // A copy that a closet gives starts from its model's element, whose pendulum may show a frame.
  for (const frame of body.swing) frame.setAttribute("display", "none");
  look();
  clock.setTimeout(tick, 30);
}

// Each clock asks for its update when the movable toy module binds it, and this module asks once for the clocks bound
// before it. On the house page each room's copy of this module answers, and the first one runs the clock.
export function bindCuckooClocks(doc) {
  doc.addEventListener("babyz-cuckoo-clock-bind", event => {
    const body = event.detail;
    if (body.running) return;
    body.running = true;
    runClock(body);
  });
  doc.dispatchEvent(new Event("babyz-cuckoo-clock-ready"));
}

if (typeof document !== "undefined") bindCuckooClocks(document);
