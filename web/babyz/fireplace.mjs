// The Family Room's fireplace and the switch on the wall beside it (babyz/rooms.md#the-fireplace). The switch is the
// room's Key, a two-state prop of Babyz.exe (Sprite_Bi_State_Alpo) whose callback is
// Area_FamilyRoom::on_switch_changed, and the fire is the room module's Sprite_Family_Room_Fireplace. The preparer
// gives the fire's frames and groups, the switch's frame and rectangle and the fire's sounds
// (tools/babyz/fireplace.py). Addresses from 0x10000000 on are the Family Room module's, the others Babyz.exe's VAs.
import {UPDATE, inside, rects, roomPoint, shown} from "./closet.mjs";

// A burning fire plays a crackle once the update kept for it has passed and keeps the update 14 * rand2(15, 30) on for
// the next one, and the switch that lights the fire starts the hiss 8 updates on (0x10001810-0x1000184e,
// 0x1000147d-0x100014ec).
export const CRACKLE_STEP = 14;
export const CRACKLE_RANGE = [15, 30];
export const HISS_UPDATES = 8;

// The fire's groups as the preparer lists them, "name,first,count" joined by ";": the frames of each group by number.
export function fireGroups(text) {
  return new Map(text.split(";").map(entry => {
    const [name, first, count] = entry.split(",");
    return [name, Array.from({length: Number(count)}, (_, index) => Number(first) + index)];
  }));
}

export function bindFireplace(svg, clock = globalThis) {
  if (!svg) return;
  const scene = svg.closest(".scene");
  const frames = Array.from(svg.querySelectorAll("[data-fire-frame]"));
  const groups = fireGroups(svg.dataset.fireGroups);
  const [area] = rects(svg.dataset.switch);
  const key = svg.querySelector("[data-switch-frame]");
  // (rand() >> 2) % range, the module's draws, and rand2, a draw from low to high, both included (VA 0x4f9165).
  const draw = range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range;
  const rand2 = (low, high) => low + draw(high - low + 1);
  const [rest] = groups.get("FireNormal");
  // The switch's state (field 0x4510), the fire's lit byte (0x45c8), the frames its filmstrip has still to show, the
  // frame it shows, the updates after which the next crackle comes (0x45cc) and the hiss starts (0x45d0, -1 once it
  // has), and the count of updates, the original's frame counter (g_ShlGlobals + 0x67c).
  let state = 0, lit = false, queue = [], current = rest, crackleAt = 0, hissAt = 0, now = 0, timer = null;
  // The page's script plays the fire's sounds (tools/babyz/fireplace.py): babyz-fireplace-sound, detail {action, index,
  // loop}, plays recording `index` of `action`, babyz-fireplace-hush stops the hiss and babyz-fireplace-quiet stops
  // every recording of the fire.
  const play = (action, index = 0, loop = false) =>
    svg.dispatchEvent(new CustomEvent("babyz-fireplace-sound", {bubbles: true, detail: {action, index, loop}}));
  const signal = type => svg.dispatchEvent(new Event(type, {bubbles: true}));

  function show(frame) {
    if (frame === current) return;
    shown(frames[current], false);
    shown(frames[frame], true);
    current = frame;
  }
  // Filmstrip::PushGroup appends the group's frames to those still to show (VA 0x4ab297).
  function push(name) {
    queue.push(...groups.get(name));
  }
  // The callback lights the fire in state 1: it pushes FireOn, plays a click of the switch, slot 6 + a draw of 3, and
  // the fire lighting, slot 0, keeps the update of the first crackle and starts the hiss's count
  // (Area_FamilyRoom::on_switch_changed, 0x10001789-0x1000184e).
  function light() {
    lit = true;
    push("FireOn");
    play("switch", draw(3));
    play("light");
    crackleAt = now + CRACKLE_STEP * rand2(...CRACKLE_RANGE);
    hissAt = now + HISS_UPDATES;
  }
  // In state 0 it puts the fire out: FireOff, a click, the hiss fading out, slot 5, the hiss stopped, and at a chance
  // of 50 a crackle, slot 2 + a draw of 3 (turn_fire_place_off, 0x10001320-0x100013f1, AlpoSprite::percentChance,
  // VA 0x4113d0).
  function putOut() {
    lit = false;
    push("FireOff");
    play("switch", draw(3));
    play("fade");
    signal("babyz-fireplace-hush");
    if (draw(100) < 50) play("crackle", draw(3));
  }
  // Sprite_Bi_State_Alpo::RunClicks turns state 0 to 1 and 1 to 0 (VA 0x658fa1-0x658fd8). Its Draw draws Key_State1 in
  // state 1 and nothing in state 0 (VA 0x659b41). The switch's own foley would come from none.txt, a list that no
  // module holds, so the switch plays only the fire's click (VA 0x65905d-0x659080, XSound::XSoundInit VA 0x4f20e1).
  // Then on_state_changed calls the callback (VA 0x65916c).
  function turn() {
    state = 1 - state;
    shown(key, state === 1);
    if (state) light();
    else putOut();
  }
  // Sprite_Family_Room_Fireplace::RunUpdate (0x10001400): the filmstrip shows its next frame. A lit fire whose
  // filmstrip has no frame left pushes FireA at an odd draw and FireB at an even one, plays a crackle, slot 2 + a draw
  // of 3, once its update has passed and starts the hiss, slot 1, looping, once its count has (0x10001408-0x1000152e).
  function update() {
    if (queue.length) show(queue.shift());
    if (!lit) return;
    if (!queue.length) push(draw(2) ? "FireA" : "FireB");
    if (crackleAt < now) {
      crackleAt = now + CRACKLE_STEP * rand2(...CRACKLE_RANGE);
      play("crackle", draw(3));
    }
    if (hissAt < now && hissAt !== -1) {
      hissAt = -1;
      play("hiss", 0, true);
    }
  }
  // One update: PetModule::DoDrawFrame counts it, then Oberon::Run takes the presses and runs the updates
  // (VA 0x611639). The page runs the updates while the fire burns or has frames to show, and the update of a press at
  // the press.
  function run(press) {
    now++;
    if (press) turn();
    update();
    timer = lit || queue.length ? clock.setTimeout(() => run(false), UPDATE) : null;
  }
  // Sprite_Bi_State_Alpo::RunClicks takes a new press while nothing grabs the switch and the hand holds nothing,
  // inside the switch's rectangle with its left and top edges (VA 0x658eb9-0x658f7b).
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.button !== 0 || event.target.closest?.("input,button,.movable-toy") ||
        scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    const point = roomPoint(svg, event);
    if (!point || !inside(area, point)) return;
    clock.clearTimeout(timer);
    run(true);
  });
  // On the house page the room deletes the fire with its sounds as the player leaves (Area_FamilyRoom::KillTempAlpo,
  // 0x10002f17-0x10002f28) and builds it again on the next entry, out, in FireNormal, with the switch in state 0, which
  // the room does not keep (0x10002912-0x10002a63).
  const section = svg.closest("section.house-room");
  if (section && clock.MutationObserver) {
    new clock.MutationObserver(() => {
      if (!section.hidden) return;
      clock.clearTimeout(timer);
      timer = null;
      state = 0;
      lit = false;
      queue = [];
      crackleAt = hissAt = 0;
      show(rest);
      shown(key, false);
      signal("babyz-fireplace-quiet");
    }).observe(section, {attributes: true, attributeFilter: ["hidden"]});
  }
}

if (typeof document !== "undefined") bindFireplace(document.getElementById("family-room-fire"), document.babyzSimClock ?? globalThis);
