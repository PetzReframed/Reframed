// Where the baby looks (babyz/live-drawing.md#the-turn-of-the-head): how its head is turned and how far its irises lie
// from where the frame puts them. ScriptSprite keeps each as a fudger that moves toward an aim once in every update.
// The playback asks for the looks (web/babyz/entry-playback.mjs look), and web/babyz/live-models.mjs steps them and
// draws the frame with them. The point-to-angle arithmetic is the one Petz 5 has too (web/shared/look-targets.js).
import {advanceAim} from "../shared/fudger-aim.js";
import {headTargetFromScreen, irisTargetFromScreen} from "../shared/look-targets.js";
import {normalizePetzAngle} from "../shared/native-arithmetic.js";

// Pixels from the neck for each six units of a look at a point (field 0x36d8, InitScriptSprite, VA 0x4d0cea).
const DIVISOR = 24;
// The speeds of a fudger: the one it has by itself, which Fudger::Reset brings back (VA 0x4ae49d), and the one that
// SetAimRate(700) gives the head while the baby follows a sprite (VA 0x4ae5f2, field 0x33c8).
const PLAIN = {rate: 10, acceleration: 10 / 3}, FOLLOWING = {rate: 7, acceleration: 7 / 3};
// InitBabySprite uses a divisor of two for torso channels 12 and 13. States 40 and 46 set their rate to 400.
const UPRIGHT = {rate: 7, acceleration: 3.5}, TRACKING = {rate: 4, acceleration: 2};
const REACHING = {rate: 5, acceleration: 5 / 3};
const point = ([x, y]) => ({x, y});

// SetTorsoTarget (0x4d9b8f) and the right arm's aim in state 40 (0x55e3ba).
// A target right at the pivot yields zero even when the baby is turned.
function trackingAngles(pivot, at, turn) {
  const dx = pivot[0] - at[0], dy = pivot[1] - at[1];
  const angle = Math.atan2(dy, dx), distance = Math.min(64, Math.trunc(Math.sqrt(dx * dx + dy * dy)));
  return [distance ? normalizePetzAngle(Math.trunc(Math.cos(angle) * distance) - turn) : 0,
          Math.trunc(Math.sin(angle) * distance) || 0];
}

// The look of one baby. `head` gives how far its head turns and nods, as a form does (tools/babyz/baby_model.py), or is
// null for a baby whose head the pages leave as the frames have it, whose eyes look all the same. A look at a point
// takes the baby's `sight`: where its neck lies in the scene, null for a baby without one, and its turn in the last
// update. Turns are in 256ths of a turn, and a head turned by less than 0 looks toward the right of the scene.
export function createLook(head = null) {
  const fudger = (speed, limits = null) => ({value: 0, velocity: 0, target: null, ...speed, limits});
  const yaw = fudger(PLAIN, head?.yaw), pitch = fudger(PLAIN, head?.pitch), roll = fudger(PLAIN);
  const twist = fudger(UPRIGHT, [-30, 30]), nod = fudger(UPRIGHT, [-5, 5]);
  const arm = [[-20, 64], [-35, 35], [-10, 10]].map(limits => fudger(REACHING, limits));
  const eyes = [0, 1].map(() => fudger({rate: 10, acceleration: 10}));
  const channels = [yaw, pitch, roll, twist, nod, ...eyes, ...arm];
  // Whether the irises lie on their eyes' centers, toward the player (field 0x3928 at 2), and the sprite the baby
  // follows with its look, as a function that answers the middle of its draw rectangle or null.
  let centered = false, followed = null;

  function aimEyes({x, y}) {
    eyes[0].target = x;
    eyes[1].target = y;
    centered = false;
  }
  // ResetHeadEyes (VA 0x4d4921).
  function resetEyes() {
    aimEyes({x: 0, y: 0});
    followed = null;
  }
  // SetHeadTracking without a sprite (VA 0x4dae26): the aims of the irises and of the tilt go back to 0, and the turn
  // and the nod stop where they are, with their own speeds again, until the routine that called it aims them.
  function stop() {
    resetEyes();
    Object.assign(yaw, PLAIN, {target: null});
    Object.assign(pitch, PLAIN, {target: null});
    roll.target = 0;
  }
  function aimHead(turn, nod) {
    yaw.target = normalizePetzAngle(turn);
    pitch.target = nod;
  }
  // SetHeadTarget (VA 0x4d9237), which does nothing for a baby without a neck.
  function aimAt(at, {neck, turn}) {
    if (!neck) return;
    const [min, max] = head?.yaw ?? [0, 0];
    const targets = headTargetFromScreen(point(at), {neck: point(neck), reverse: false, distanceDivisor: DIVISOR,
      bodyAlignment: turn, trackingMode: 0, facing: 0, yawLimits: {min, max}});
    aimHead(targets.head.yaw, targets.head.pitch);
    aimEyes(targets.iris);
  }
  // SetTorsoTracking, SetTorsoTarget and TorsoForward (0x4db4fc, 0x4d9b8f, 0x4dbbd5).
  // The full distance from the belly contributes up to 64 units. At the belly itself
  // the two aims are zero, whatever direction the baby faces.
  function aimTorso(at, {belly, turn}) {
    if (!at || !belly) {
      Object.assign(twist, UPRIGHT);
      Object.assign(nod, UPRIGHT);
      twist.target = nod.target = 0;
      return;
    }
    Object.assign(twist, TRACKING);
    Object.assign(nod, TRACKING);
    [twist.target, nod.target] = trackingAngles(belly, at, turn);
  }
  // BabyStateReachOutForCursorHeldSprite subtracts the torso's previous angles, before
  // UpdateFudgers. The grab resets only yaw and pitch. Leaving state 40 also clears roll.
  function aimArm(target, {shoulder, turn}) {
    if (target?.at && shoulder) {
      const [side, up] = trackingAngles(shoulder, target.at, turn);
      arm[0].target = normalizePetzAngle(side + target.yaw - twist.value);
      arm[1].target = normalizePetzAngle(up + target.pitch - nod.value + 30);
    } else {
      arm[0].target = arm[1].target = 0;
    }
    arm[2].target = target?.roll ?? 0;
  }

  return {
    // A fresh baby's look: the head straight, the irises where the frames put them and no aim.
    fresh() {
      for (const each of channels) Object.assign(each, {value: 0, velocity: 0, target: null});
      Object.assign(yaw, PLAIN);
      Object.assign(pitch, PLAIN);
      centered = false;
      followed = null;
    },
    // LookForward (VA 0x4db72f).
    forward() {
      stop();
      aimHead(0, 0);
    },
    // LookAtUser (VA 0x4db7c6): the head turns back by the baby's turn, `turn`.
    user({turn}) {
      stop();
      aimHead(-turn, 0);
      centered = true;
    },
    // LookAtUserEarCock (VA 0x4db896) with the turn, the nod and the tilt it drew.
    earCock({turn, aims: [aside, nod, tilt]}) {
      stop();
      aimHead(aside - turn, nod);
      roll.target = tilt;
      centered = true;
    },
    // LookAtRandomPoint (VA 0x4db9f2) with the point it drew.
    point({at}, sight) {
      stop();
      aimAt(at, sight);
    },
    // SetHeadTracking with a sprite (VA 0x4dae26), as LookAtSprite1 calls it (VA 0x52c47d). Each update aims the head
    // and the eyes at the sprite again.
    follow({at, rate}) {
      resetEyes();
      const speed = rate === undefined ? FOLLOWING : {rate: rate / 100, acceleration: rate / 300};
      Object.assign(yaw, speed);
      Object.assign(pitch, speed);
      roll.target = 0;
      followed = at;
    },
    // The looks of a script, which PopScript runs itself (VA 0x4e1acf-0x4e23cd). They leave the speeds and the tilt as
    // they are: lookAtUser0, lookForward0, lookAtRandomPt0, and lookAtRandomPtEyes0, which turns only the eyes.
    scriptUser({turn}) {
      resetEyes();
      aimHead(-turn, 0);
      centered = true;
    },
    scriptForward() {
      resetEyes();
      aimHead(0, 0);
    },
    scriptPoint({at}, sight) {
      resetEyes();
      aimAt(at, sight);
    },
    scriptEyes({at}, {neck}) {
      followed = null;
      if (neck) aimEyes(irisTargetFromScreen(point(at), {neck: point(neck), reverse: false}));
    },
    // setFudgerTarget2 of a script aims the turn, the nod or the tilt by itself: fudger types 3, 4 and 5
    // (UpdateRequestedFudgerList, VA 0x4da20f).
    rate(type, rate) {
      Object.assign(({3: yaw, 4: pitch, 5: roll})[type], {rate: rate / 100, acceleration: rate / 300});
    },
    aim({fudger: type, target}) {
      ({3: yaw, 4: pitch, 5: roll})[type].target = target;
    },
    // One update (PopScript, VA 0x4e3dee-0x4e3f26, and UpdateFudgers, VA 0x4e5b6b): the aim at the sprite the baby
    // follows, then a step of each fudger. The turn and the nod stop at their limits.
    step(sight, torsoTarget = null, armTarget = null) {
      const at = followed?.();
      if (at) aimAt(at, sight);
      if (torsoTarget || twist.target !== null) aimTorso(torsoTarget, sight);
      if (armTarget || arm[0].target !== null) aimArm(armTarget, sight);
      for (const each of channels) {
        if (each.target === null) continue;
        Object.assign(each, advanceAim({...each, damping: .9, braking: 0}));
        if (!each.limits) continue;
        const [low, high] = each.limits, kept = Math.max(low, Math.min(high, each.value));
        if (each.value <= low || each.value >= high) Object.assign(each, {value: kept, velocity: 0});
      }
      if (!torsoTarget && !twist.value && !nod.value && !twist.velocity && !nod.velocity) twist.target = nod.target = null;
      if (!armTarget && arm[0].target !== null && arm.every(each => !each.value && !each.velocity)) {
        for (const each of arm) each.target = null;
      }
    },
    torso: () => twist.value || nod.value ? [twist.value, nod.value, 0] : null,
    arm: () => arm.some(each => each.value) ? arm.map(each => each.value) : null,
    // The head's turn as web/babyz/live-models.mjs draws it, its yaw, its nod and its tilt, or null.
    head: () => head && [yaw.value, pitch.value, roll.value],
    // Where an iris lies from its eye's center, given where the frame puts it.
    iris: ([x, y]) => centered ? [0, 0] : [x + eyes[0].value, y + eyes[1].value],
  };
}
