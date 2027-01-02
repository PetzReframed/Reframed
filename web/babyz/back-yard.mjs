// The Back Yard's outdoor recordings (babyz/rooms.md#the-outdoor-recordings): birds, a dog barking far away, a
// sprinkler, a lawnmower, a chainsaw and hammering, and now and then wind, insects, frogs or a plane.
// Area_BackYard::RealInitArea draws which of them start on and the side each of the steady ones comes from, and
// Area_BackYard::RunUpdate plays them and turns them on and off. The preparer gives the recordings, slots 259 to 294 of
// the room's sound list, by kind (tools/babyz/back_yard.py). Addresses from 0x10000000 on are the Back Yard module's,
// the others Babyz.exe's VAs.
import {bindBunny} from "./bunny.mjs";

// The shell requests a frame every 30 ms (VA 0x50a9a9, babyz/autonomous-play.md#update-timing).
const UPDATE = 30;

// RunUpdate looks on every 14th update of the game, the shell's count at g_ShlGlobals + 0x67c (0x1000142f-0x10001448).
export const LOOK = 14;
// A machine that is on plays its recording once the update kept for it has passed, and keeps the update this many
// updates on: the sprinkler, slot 294, the lawnmower, slot 292, and the chainsaw, slot 288 (0x1000158c, 0x10001626,
// 0x100016c2).
export const MACHINES = {sprinkler: 112, lawnmower: 154, chainsaw: 112};
// The hammering comes from the left (0x10001767).
export const HAMMERING_PAN = -90;
// Nothing places the room's DistantDog: Sprite_Util::InitUtil adds it to the game's sprites in Limbo (VA 0x677f48,
// Oberon::AddAlpo, VA 0x5f371d), and RealInitArea only sets its adjective 0 (0x100020bf-0x100020c7). XSprite's
// constructor sets its draw rectangle to 0 (VA 0x4f37c6-0x4f37f1), so its draw point, which a baby that turns toward it
// aims at, is the room's point (0, 0) (XSprite::GetDrawPoint, VA 0x42c6e0).
export const DISTANT_DOG = [0, 0];
// The DistantDog as the sprite of its event, for the baby's goals: adjective 0, its kind, of 5, as a fixture's, and
// every other adjective -1, as AlpoSprite's constructor leaves them (VA 0x63f1b2-0x63f1cc,
// babyz/autonomous-play.md#other-events).
export const DISTANT_DOG_SPRITE = {kind: 5};

// XSound::XSoundPlay turns the pan, -100 to 100, into DirectSound's, pan * pan * pan / 100 hundredths of a decibel,
// which idiv truncates toward zero (VA 0x4f2c87-0x4f2ca3). It turns the volume 100 that RunUpdate gives every
// recording into no attenuation (VA 0x4f2ca9-0x4f2cb5).
export function directSoundPan(pan) {
  const cube = pan ** 3;
  return (cube - cube % 100) / 100;
}

// The level of the left and the right channel at a DirectSound pan: a pan to the right lowers the left channel by the
// pan, and a pan to the left the right channel.
export function panGains(level) {
  return [level > 0 ? 10 ** (-level / 2000) : 1, level < 0 ? 10 ** (level / 2000) : 1];
}

// RealInitArea's draws, in its order (0x10001e3a-0x10001f7d): the birds sing at a chance of 25, the chainsaw, the
// lawnmower, the sprinkler, the hammering and the dog are each on at a chance of 5, and each machine and the dog take
// a side that a draw of 50 picks, rand2(-90, -50) on the left and rand2(50, 90) on the right. A machine's update
// starts at 0, so one that is on plays at its first look. rand2(low, high) is low + (rand() >> 2) % (high - low + 1)
// (VA 0x4f9165).
export function backYard(draw) {
  const side = () => draw(100) < 50 ? -90 + draw(41) : 50 + draw(41);
  const birds = draw(100) < 25;
  const chainsaw = {on: draw(100) < 5, next: 0, pan: side()};
  const lawnmower = {on: draw(100) < 5, next: 0, pan: side()};
  const sprinkler = {on: draw(100) < 5, next: 0, pan: side()};
  const hammering = {on: draw(100) < 5};
  const barks = {on: draw(100) < 5, pan: side()};
  return {birds, sprinkler, lawnmower, chainsaw, hammering, barks};
}

// One update of RunUpdate at the game's update `now`. `play(action, index, pan)` plays recording `index` of the kind
// that the preparer names `action`, and `push(event, at)` sends `event` about a sprite whose draw point is `at` to the
// characters. The pan's draw follows the recording's, as JavaScript evaluates the arguments in order. RunUpdate sends
// for the bunny first, on every 140th update (0x1000144e-0x10001482, bindBunny, babyz/toys.md#the-bunny).
export function lookAround(yard, now, draw, play, push = () => {}) {
  if (now % LOOK) return;
  const rand2 = (low, high) => low + draw(high - low + 1);
  // Birds that sing chirp at a chance of 30, one of the 13 recordings from slot 259, or else at a chance of 10, one of
  // the five from slot 272, each at a pan of -100 to 100. They sing on at a chance of 90, and quiet birds start at a
  // chance of 3 (0x10001488-0x1000156d).
  if (yard.birds) {
    if (draw(100) < 30) play("birds", draw(13), rand2(-100, 100));
    else if (draw(100) < 10) play("other-birds", draw(5), rand2(-100, 100));
    yard.birds = draw(100) < 90;
  } else yard.birds = draw(100) < 3;
  // A machine that is on plays its recording at its pan once its update has passed, keeps the next one and stays on
  // at a chance of 90. One that is off starts at a chance of 2 and then 2 again (0x10001562-0x10001734).
  for (const [name, wait] of Object.entries(MACHINES)) {
    const machine = yard[name];
    if (!machine.on) machine.on = draw(100) < 2 && draw(100) < 2;
    else if (machine.next < now) {
      machine.next = now + wait;
      machine.on = draw(100) < 90;
      play(name, 0, machine.pan);
    }
  }
  // The hammering sounds at a chance of 20 while it is on, goes on at a chance of 95 and plays one of three recordings
  // from slot 289. It starts as a machine does (0x1000173a-0x100017c8).
  const {hammering, barks} = yard;
  if (!hammering.on) hammering.on = draw(100) < 2 && draw(100) < 2;
  else if (draw(100) < 20) {
    hammering.on = draw(100) < 95;
    play("hammering", draw(3), HAMMERING_PAN);
  }
  // The dog barks the same way, one of six recordings from slot 277 at its pan (0x100017ce-0x10001835). Half the times
  // it then sends event 13 with the room's DistantDog to every character (0x1000183b-0x10001867). A baby free to look
  // turns its head toward the DistantDog (BabySprite::HandleEvents, VA 0x5308c6-0x53094a), and the room's own goal
  // for the barks never runs (babyz/bugs/original/the-goal-for-the-distant-dogs-barks-never-runs.md).
  if (!barks.on) barks.on = draw(100) < 2 && draw(100) < 2;
  else if (draw(100) < 20) {
    barks.on = draw(100) < 95;
    play("barks", draw(6), barks.pan);
    if (draw(100) < 50) push(13, DISTANT_DOG);
  }
  // Now and then, at a chance of 25 and then of 1 each in turn, the wind blows, slot 286 or 287, in the middle,
  // insects buzz, slot 284 or 285, or frogs croak, slot 283, and at a chance of 2 and 2 again a plane flies over, slot
  // 293, each of these three at a pan of -100 to 100 (0x1000189f-0x100019ce).
  if (draw(100) >= 25) return;
  if (draw(100) < 1) play("wind", draw(2), 0);
  else if (draw(100) < 1) play("insects", draw(2), rand2(-100, 100));
  else if (draw(100) < 1) play("frogs", 0, rand2(-100, 100));
  else if (draw(100) < 2 && draw(100) < 2) play("plane", 0, rand2(-100, 100));
}

// The yard of a page, whose `scene` is the Back Yard's scene. The page's script plays the recordings
// (tools/babyz/back_yard.py): babyz-back-yard-sound, detail {action, index, gains, recording}, plays recording `index`
// of `action` at the channels' gains and puts the playing recording in `recording`, and babyz-back-yard-quiet stops
// every recording of the yard. The yard sends its events to the baby as babyz-event-to-all, detail {event, at, sprite},
// which entry playback answers (PushEventToAllChrz, VA 0x5f4c66, web/babyz/entry-playback.mjs).
export function bindBackYard(scene, clock = globalThis) {
  if (!scene) return null;
  // (rand() >> 2) % range, the original's draws.
  const rand15 = () => Math.floor((clock.Math ?? Math).random() * 32768);
  const draw = range => (rand15() >> 2) % range;
  const visits = bindBunny(scene, rand15);
  // The game loads the room's module, and with it runs RealInitArea, once as it starts (babyz/travel.md), and the room
  // keeps its draws for the rest of the game, so the page draws them as it opens.
  const yard = backYard(draw);
  // The recordings that play, by kind, recording and DirectSound pan. The original plays a recording again through
  // the buffer that holds it at the same volume, pan and frequency, and DirectSound lets a buffer that still plays
  // play on (CDxSound::FindCachedSound, VA 0x4587eb, CDxSound::PlayCachedSound, VA 0x455305-0x45542b).
  const sounding = new Map();
  function play(action, index, pan) {
    const level = directSoundPan(pan), key = `${action} ${index} ${level}`;
    for (const [playing, recording] of sounding) if (recording.ended || recording.paused) sounding.delete(playing);
    if (sounding.has(key)) return;
    const detail = {action, index, gains: panGains(level), recording: null};
    scene.dispatchEvent(new CustomEvent("babyz-back-yard-sound", {bubbles: true, detail}));
    if (detail.recording) sounding.set(key, detail.recording);
  }
  const push = (event, at) => scene.dispatchEvent(new CustomEvent("babyz-event-to-all", {
    bubbles: true, detail: {event, at, sprite: DISTANT_DOG_SPRITE}}));
  // The game's count runs in every room, and only the room the player is in runs its update (Oberon::Run,
  // VA 0x5f3287). Leaving the yard stops its recordings at once (DownloadArea::RealExitArea, VA 0x689bb1,
  // CDxSound::StopAll, VA 0x457a71), and the yard keeps its birds, machines and dog as they are for the next entry.
  function quiet() {
    sounding.clear();
    scene.dispatchEvent(new Event("babyz-back-yard-quiet", {bubbles: true}));
  }
  let away = Boolean(scene.closest("[hidden]"));
  function travel() {
    const hidden = Boolean(scene.closest("[hidden]"));
    if (hidden && !away) {
      visits?.leave();
      quiet();
    }
    away = hidden;
  }
  function step(frame) {
    if (away) return;
    const dataset = scene.ownerDocument?.documentElement?.dataset;
    if (dataset?.babyzDisableBunny === "true") visits?.leave();
    else visits?.update(frame);
    if (dataset?.babyzDisableYardNoises !== "true") lookAround(yard, frame, draw, play, push);
  }

  // The house supplies its shell count, including the phase carried from a previous group. Its first baby
  // can start after the yard binds. A standalone room has storage controls too, but runs its own timer.
  const doc = scene.ownerDocument;
  doc?.addEventListener?.("babyz-scene-options-change", () => {
    const dataset = doc.documentElement?.dataset;
    if (dataset?.babyzDisableBunny === "true") visits?.leave();
    if (dataset?.babyzDisableYardNoises === "true") quiet();
  });
  const storage = doc?.getElementById("babyz-house") && doc.getElementById("babyz-storage");
  let timer;
  if (storage) {
    storage.updateBackYard = step;
    doc.addEventListener("babyz-room-enter", travel);
    doc.addEventListener("babyz-house-visit", travel);
  } else {
    let now = 0;
    function tick() {
      timer = clock.setTimeout(tick, UPDATE);
      travel();
      step(++now);
    }
    timer = clock.setTimeout(tick, UPDATE);
  }
  function hide({persisted}) {
    if (sounding.size) quiet();
    if (persisted) return;
    visits?.leave();
    if (storage) {
      delete storage.updateBackYard;
      doc.removeEventListener("babyz-room-enter", travel);
      doc.removeEventListener("babyz-house-visit", travel);
    } else clock.clearTimeout(timer);
    clock.removeEventListener("pagehide", hide);
  }
  clock.addEventListener?.("pagehide", hide);
  return yard;
}

if (typeof document !== "undefined") bindBackYard(document.querySelector('.scene[data-room="Back Yard"]'), document.babyzSimClock ?? globalThis);
