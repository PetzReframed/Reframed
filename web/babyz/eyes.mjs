// The baby's eyelids (babyz/live-drawing.md#the-eyelids): where each expression aims them, the blink, their step
// toward the aim, and the lids and the iris XBallz::DrawEyeball draws on an eye (Babyz.exe VA 0x48e3ba). What Babyz
// shares with Petz 5 lies in web/shared/eyelids.js. The playback asks for the expressions
// (web/babyz/entry-playback.mjs askEyes), and web/babyz/live-models.mjs steps the eyes and draws them on the frame the
// page shows.
import {advanceEyelidChannels, eyelidDirection, eyelidHeightRows, pushedIris, slantedEyelid, stepBlink}
  from "../shared/eyelids.js";
import {nativeSignedRound, normalizePetzAngle} from "../shared/native-arithmetic.js";

const share = (tired, part) => Math.trunc(tired * part / 100);
// How far each expression closes both lids, in percent, and how far it slants them, in 256ths of a turn, by the baby's
// tired level from 0 through 100: ScriptSprite's EyesNormal, EyesClosed, which leaves the slant, EyesWideOpen, EyesSad,
// EyesMean, EyesPleased and ResetEyelids (VA 0x4dbc50, 0x4dbd2a, 0x4dbd6f, 0x4dbdec, 0x4dbe92, 0x4dbf38 and 0x4dad43).
const EXPRESSIONS = {
  normal: tired => [32 + share(tired, 28), 15],
  closed: () => [100],
  wide: () => [20, 26],
  sad: tired => [44 + share(tired, 16), 46],
  mean: tired => [30 + share(tired, 30), -40],
  pleased: tired => [50 + share(tired, 10), 20],
  reset: () => [20, 0],
};
// The fudger types by which a script aims the lids itself (ScriptSprite::UpdateRequestedFudgerList, VA 0x4da20f).
const FUDGERS = {15: "rightClosure", 16: "leftClosure", 17: "rightSlant", 18: "leftSlant"};
// The blink without the sounds that Petz 5 plays with it. Babyz plays the yawn, the burp and the hiccups instead, which
// CharacterSprite::HandleBlinkingHiccupingBurping asks for with a blink (VA 0x5d87ae), as layered actions.
const AWAKE = {shellField30: 0, asleep: false, fullness: 0, fatness: 0};

// The eyes of one baby. The lids start 30 percent closed and level (InitScriptSprite, VA 0x4d0cea), and aim at the eyes
// of a rested baby until another expression is asked for. `rand15` draws as the C library's rand() does. `onBlink`
// hears each blink, "closed" as it shuts the lids and "opened" as it opens them, with the count of updates it drew to
// its next step, and gives back the count to keep, which a yawn or the hiccups change (entry-playback.mjs blinked).
export function createEyes(rand15, onBlink = (blink, countdown) => countdown) {
  const lids = {leftClosure: 30, rightClosure: 30, leftSlant: 0, rightSlant: 0}, target = {...lids};
  const velocities = {leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0};
  let blink = {countdown: 0, closed: false, savedClosure: 0, special: false};
  const eyes = {
    lids,
    // CharacterSprite::EyesBlink (0x5d8767) makes the next update step the blink.
    blink() { blink.countdown = 0; },
    // Aims the lids at an expression. `now` puts them there at once, as SetFudgerNow does.
    ask(expression, tired = 0, now = false) {
      const [closure, slant = target.leftSlant] = EXPRESSIONS[expression](tired);
      Object.assign(target, {leftClosure: closure, rightClosure: closure, leftSlant: slant, rightSlant: slant});
      if (!now) return;
      Object.assign(lids, target);
      for (const channel of Object.keys(velocities)) velocities[channel] = 0;
    },
    // Aims the fudger of a type, as a script's setFudgerTarget2 does. Other fudgers than the lids' are not drawn.
    aim(fudger, value) {
      if (FUDGERS[fudger]) target[FUDGERS[fudger]] = value;
    },
    // One update: the blink, which puts both lids at 100 and, after a count of two or three updates, where they were,
    // and then the step of each lid toward its aim from where the blink left it (ScriptSprite::UpdateFudgers,
    // VA 0x4e5b6b, which the state's PopScript calls).
    step() {
      const {state: {leftClosure, rightClosure, ...next}, transition} =
        stepBlink({...blink, ...lids}, AWAKE, rand15, () => {});
      blink = transition ? {...next, countdown: onBlink(transition, next.countdown)} : next;
      Object.assign(lids, {leftClosure, rightClosure});
      advanceEyelidChannels(lids, target, velocities);
    },
  };
  eyes.ask("normal");
  return eyes;
}

// The upper lid DrawEyeball draws on an eye, as drawnEyes takes the eye: the angle of its edge in 256ths of a turn and
// its height in pixels. DrawEyeball keeps both with the eye's square for XBallz::DrawEyelashes (VA 0x48f5ef-0x48f77c).
export function upperLid({half, left, up, across}, lids) {
  const closure = left ? lids.leftClosure : lids.rightClosure;
  const lid = slantedEyelid(eyelidDirection(up, across), Math.max(0, Math.min(100, closure)) || 1,
    left ? lids.leftSlant : -lids.rightSlant,
    (closed, amount) => nativeSignedRound(Math.fround(closed * (1 + Math.fround(amount / 128 / 5000)))));
  return {edge: normalizePetzAngle(lid.angle) || 0,
          height: Math.trunc(2 * half * Math.max(1, Math.min(100, lid.closure)) / 100)};
}

// What DrawEyeball draws on an eye after its ball and its paint balls, about the eye's center: where the iris goes, and
// the pixels of each lid as runs [x, y, width], in the order the lids are drawn. `half` is the eye's half-width, `left`
// whether it is the second ball of [Eyes], `up` and `across` the rows of the two eyes' average basis, `turn` the baby's
// turn and `iris` where the iris lies without lids. The upper lid takes the [256 Eyelid Color]. The lower lid, about
// half as high and turned against the upper one, and the lid at the side of an eye that turns away from the player take
// the color of the head's ball.
export function drawnEyes({half, left, up, across, turn, iris}, lids) {
  const {edge, height} = upperLid({half, left, up, across}, lids);
  const halfEdge = Math.trunc(edge / 2);
  const lowerEdge = edge > 0 ? Math.max(110, 128 - halfEdge) : Math.min(-110, -128 - halfEdge);
  const runs = (rows, angle) => eyelidHeightRows(2 * half, rows, angle).flatMap(
    ({start, end}, row) => end > start ? [[start - half, row - half, end - start]] : []);
  // The turn of the baby and of its head together decides the side lid.
  const away = normalizePetzAngle(turn), aside = Math.abs(away);
  const side = (left ? away > 40 : away < -40) && aside < 120
    ? Math.trunc((aside - 40) / 3) + (away > 50 ? Math.trunc((away - 50) * 4 / 7) : 0) : 0;
  return {iris: pushedIris(iris, half, height, edge), lids: {
    lower: runs(Math.max(2, Math.trunc(height / 2)), lowerEdge),
    upper: runs(height, edge),
    side: runs(side, left ? 64 : -64)}};
}
