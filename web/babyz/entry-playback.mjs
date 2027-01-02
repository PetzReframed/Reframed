import {aboutSprite, adjustVocalization, babySound, beginTeaching, feedingWord, genericBabySound, knowsWord, practiceWord,
        speechMemory, talkToken, teachWord, topicWord, wantedToken}
  from "./speech.mjs";

// InitScriptSprite fills 150 words once, then LoadScripts picks the starting index.
// ScriptRand advances even for an action with only one script (0x4d0de6, 0x4d2dbb, 0x4d2126).
export function scriptChoices(random) {
  const values = Uint16Array.from({length: 150}, () => random() >> 2);
  let next = (random() >> 2) % values.length;
  return count => {
    if (next === values.length) next = 0;
    return values[next++] % count;
  };
}

export function sampleEntryPoint(firstX, floors, rand15) {
  // Babyz rand2 shifts the CRT result before taking the inclusive range modulus.
  const column = (rand15() >> 2) % floors.length;
  const verticalOffset = 40 + ((rand15() >> 2) % 41);
  return [firstX + column, floors[column] + verticalOffset];
}

export function rand2(low, high, rand15) {
  // rand2 gives low when high is not above it, and otherwise low plus (rand() >> 2) modulo the inclusive range
  // (Babyz.exe VA 0x4f9165-0x4f9193).
  return high - low < 1 ? low : low + ((rand15() >> 2) % (high - low + 1));
}

// ComposeAndStartANewJam (0x607b77). Each baby gets a list of [update, piano range] pairs. The
// hand takes a turn in the score but plays its own notes (babyz/autonomous-play.md#playing-music).
export function composeJam(parts, previous, random) {
  const draw = (low, high) => rand2(low, high, random);
  const count = parts.includes("piano") ? 5 : 2;
  let pattern = draw(0, count - 1);
  if (pattern === previous) pattern = pattern + 1 === count ? 1 : pattern + 1;
  let at = previous === -1 ? draw(30, 80) : 2;
  const scores = parts.map(() => []);
  const range = () => [1, 1, 1, 0, 2][draw(0, 4)];
  if (pattern < 2) {
    // One beat per player, or several at a time (0x608115–0x608349).
    let gap = draw(10, 12);
    const turn = pattern === 1 ? draw(1, 4) : 1;
    const rounds = pattern === 1 ? draw(5, 16) : draw(12, 50);
    if (pattern === 1 && parts.length === 2 && parts[1] === "hand") gap = 25;
    for (let i = 0; i < rounds; ++i) {
      for (const [index, part] of parts.entries()) {
        for (let j = 0; j < turn; ++j, at += gap) {
          if (part !== "hand") scores[index].push([at, part === "piano" ? range() : 0]);
        }
      }
    }
  } else if (pattern < 4) {
    // Piano and percussion take different turns. Pattern 2 makes the piano play three
    // notes even though the length is drawn first (0x60834e–0x60866d).
    const beats = draw(1, 3), keys = draw(2, 3), rounds = draw(5, 16);
    for (let i = 0; i < rounds; ++i) {
      for (const [index, part] of parts.entries()) {
        const notes = part === "piano" ? (pattern === 2 ? 3 : keys) : beats;
        for (let j = 0; j < notes; ++j, at += 10) {
          if (part === "hand") continue;
          const score = scores[index];
          let pitch = 0;
          if (part === "piano" && pattern === 2) {
            // The second test overwrites the first note's range too (0x6085a8–0x60860e).
            const high = score.length % 2 === 0 && draw(0, 99) < 80;
            pitch = j === 1 ? 1 : high ? 2 : 0;
          } else if (part === "piano") pitch = range();
          score.push([at, pitch]);
        }
      }
    }
  } else {
    // The piano runs continuously. The other players join it every two to four beats.
    const gap = draw(8, 10), every = draw(2, 4), rounds = draw(25, 100);
    for (let i = 0; i < rounds; ++i, at += gap) {
      for (const [index, part] of parts.entries()) {
        if (part === "piano") scores[index].push([at, [0, 1, 2, 1][i % 4]]);
        else if (part !== "hand" && i % every === 0) scores[index].push([at, 0]);
      }
    }
  }
  return {pattern, scores};
}

// A drama variable (DramaVariableToken, babyz/autonomous-play.md#drama-variable-1) keeps the shell frames it occurred
// at, newest first. Its period counts seconds of 14 frames. InitDramaManager sets the period and urgency draw
// for the first held action at 0x45390f–0x45393b and for ordinary speech at 0x453954–0x453986.
const DRAMA_ZERO = {period: 30, low: 1, high: 4};
const DRAMA_ONE = {period: 240, low: 5, high: 8};
// Drama variable 3, which the cry's plan marks, has a period of 30 and an urgency draw of rand2(1, 2) (InitDramaManager,
// VA 0x45388f, writes at 0x4539ea-0x453a1c, babyz/autonomous-play.md#crying-on-the-pages).
const DRAMA_THREE = {period: 30, low: 1, high: 2};
// SetWhatICurrentlyWant marks variable 4 (0x52fc04). Its period is ten minutes (0x453a35-0x453a67).
const DRAMA_FOUR = {period: 600, low: 1, high: 2};
// The search for a want and the request for the player (0x453a6f-0x453ab2, 0x453b50-0x453b93).
const DRAMA_FIVE = {period: 120, low: 1, high: 2};
// Standing practice (0x453b05–0x453b4e) allows one occurrence per two minutes.
const DRAMA_SEVEN = {period: 120, low: 1, high: 1};
const DRAMA_EIGHT = {period: 30, low: 1, high: 1};
const EARLY_VISIT_UPDATES = 2520;
// Drama variable 6, which the reaction to clothes marks, has the same period and draw (writes at 0x453acb-0x453afd,
// babyz/clothing.md#the-reaction-on-the-pages).
const DRAMA_SIX = {period: 30, low: 1, high: 2};

export function setJustOccurred(times, now, period) {
  // SetJustOccured (VA 0x45354e) puts the new frame first and moves the others down one place. It grows the list only
  // while its oldest frame is not too old, at most 2 periods ago (TooOldToCareAnymore, VA 0x4537e0). Otherwise it
  // leaves the oldest frame where it is, so the second oldest is lost
  // (babyz/bugs/original/a-drama-variable-forgets-its-second-oldest-occurrence.md).
  const count = times.length;
  const grows = count > 0 && now - times[count - 1] <= period * 28;
  if (grows) times.push(times[count - 1]);
  for (let i = grows ? count - 1 : count - 2; i > 0; i--) times[i] = times[i - 1];
  times[0] = now;
}

export function urgencyOfOccurring(times, now, period, low, high, rand15) {
  // GetUrgencyOfOccuring (VA 0x45377a): 100 for a variable that never occurred, and otherwise a draw of rand2(low,
  // high) less the occurrences of the last period (GetNumTimesOccuredInLastPeriod, VA 0x453711), as a percent of the
  // draw, or 0 when they reach it.
  if (!times.length) return 100;
  const draw = rand2(low, high, rand15);
  const recent = times.filter(time => now - time < period * 14).length;
  return recent < draw ? Math.trunc((draw - recent) * 100 / draw) : 0;
}

export function arrivalUpdates(rand15) {
  // A baby that arrives with the player from another room is not drawn for rand2(3, 6) updates
  // (BabySprite::SwitchToNewEnvironment and BabySprite::Draw, VA 0x58e925-0x58e939, 0x5887a0).
  return rand2(3, 6, rand15);
}

export function arrivalPlacement([left, top, , bottom], floor, [shellLeft, shellTop, , shellBottom], backYard, rand15,
                                 index = 0, count = 1) {
  // For the one adopted baby, BabyPlanEnterPlayscene::Execute puts the baby's draw point at x -1000 and at a height
  // drawn from 50 below the horizon ten pixels inside the room's left edge, 150 more in the Back Yard, to 100 above the
  // room's bottom, or to 50 below the first when that is lower (VA 0x56c216-0x56c32a). SetDrawPoint halves the
  // rectangle's sums toward zero, and ClipToPlaypen then holds the rectangle inside the room's world boundary, 200 left
  // of the room and below it and 300 above it, 1300 in the Back Yard (AlpoSprite::SetDrawPoint and ClipToPlaypen at
  // VA 0x641f9e and 0x64268f, Area::GetWorldBoundary at VA 0x68722e, Area_BackYard::GetWorldBoundary at Back Yard
  // module RVA 0x1d20). The plan then draws rand2(-70, -50), the turn it keeps the baby at while the rectangle's left
  // edge lies left of the room (VA 0x56c3ec-0x56c3fb, 0x56c498-0x56c4ce), and rand2(20, 50): the baby goes toward the
  // point 400 pixels inside the room at the drawn height until its rectangle's left edge lies more than that inset
  // inside the room (VA 0x56c3fe-0x56c43e, 0x56c4d1-0x56c4fb). The rectangle is the frame's, relative to its
  // translation. `end` is the place of a baby whose way in the page does not play.
  const low = floor + 50 + (backYard ? 150 : 0);
  const high = Math.max(shellBottom - 100, low + 50);
  // With company the adopted index determines the height. Only a pair in a deep room
  // leaves a margin at both ends (BabyPlanEnterPlayscene, 0x56c309–0x56c3d5).
  let height;
  if (count === 1) height = rand2(low, high, rand15);
  else if (count === 2) {
    const margin = high - low > 150 ? 50 : 0;
    height = index === 1 ? low + margin : high - margin;
  } else height = index === 1 ? low : index === 2 ? high : low + Math.trunc((high - low) / 2);
  let y = height - Math.trunc((top + bottom) / 2);
  y = Math.max(shellTop - (backYard ? 1300 : 300) - top, Math.min(shellBottom + 200 - bottom, y));
  const turn = rand2(-70, -50, rand15);
  const inset = rand2(20, 50, rand15);
  return {start: [shellLeft - 200 - left, y], end: [shellLeft + inset + 1 - left, y], turn, inset,
          target: [shellLeft + 400, height]};
}

export function hitBabyBall(balls, x, y) {
  // XBallz::HitTest checks strict rectangular extents from the front of the draw order.
  for (let i = balls.length - 1; i >= 0; i--) {
    const [id, cx, cy, radius] = balls[i];
    if (x > cx - radius && x < cx + radius && y > cy - radius && y < cy + radius) return id;
  }
  return -1;
}

export function hitClothesBall(balls, x, y, clothing, margin) {
  // XBallz::HitTestForClothes (VA 0x48a15d) goes from the front of the draw order. It answers at once with a ball of
  // `clothing` whose extents, grown by `margin` on each side, hold the point, and otherwise with the frontmost ball
  // whose own extents hold it, as HitTest does.
  let hit = -1;
  for (let i = balls.length - 1; i >= 0; i--) {
    const [id, cx, cy, radius] = balls[i];
    if (hit < 0 && x > cx - radius && x < cx + radius && y > cy - radius && y < cy + radius) hit = id;
    const reach = radius + margin;
    if (clothing.includes(id) && x > cx - reach && x < cx + reach && y > cy - reach && y < cy + reach) return id;
  }
  return hit;
}

export function highDropPosition(x, y, frameHeight, floor, ballX, ballY) {
  // DoWeNeedToAutoDrop takes this branch before testing ordinary obstacle rectangles.
  if (floor - y <= Math.trunc(frameHeight / 2)) return null;
  return [x - ballX, floor + 25 - ballY];
}

// BabySprite::DoWeNeedToAutoDrop (0x53f53f–0x53f9e5) checks the bottom edge,
// then a strip 100 pixels high at the proposed landing and on either side.
// A low sprite can block a side but cannot force the baby to move.
export function obstacleDropPosition([left, , right, bottom], y, obstacles, [min, , max], random) {
  const hit = obstacles.find(({rect: [l, t, r, b], low}) =>
    !low && l < right && left < r && t < bottom && bottom < b);
  if (!hit) return null;
  const target = hit.rect[3] + 20, base = bottom + target - y;
  const blocked = dx => obstacles.some(({rect: [l, t, r, b], low}) =>
    (dx || !low) && l < right + dx && left + dx < r && t < base && base - 100 < b);
  if (!blocked(0)) return [0, target];
  const west = min < left - 150 && !blocked(-150);
  const east = right + 150 < max && !blocked(150);
  if (west && east) return [rand2(0, 1, random) ? -150 : 150, target];
  return [west ? -150 : east ? 150 : 0, target];
}

export function* descentPositions(start, target, updates) {
  let fraction = 0;
  for (let tick = 1; tick <= updates; tick++) {
    const angle = Math.trunc(128 * tick / updates);
    const sine = Math.round(256 * Math.sin(angle * Math.PI / 128));
    fraction = Math.min(1, fraction + (sine / 256) / (2 * Math.PI) / (updates / 10));
    yield start.map((value, axis) => value + Math.trunc((target[axis] - value) * fraction));
  }
}

// The groups an elevated release plays the rest of before the fall: the pickups, the held loops, the lifts out of the
// high chair, the tub, the crib and the changing table, the lifts from sitting and standing, the shaken
// baby's action and the loops and transitions of a baby held asleep (babyz/sleep.md).
const HELD_GROUP = /^((?:held-(?:reference|repickup|still|moving|shaken|asleep-(?:still|moving|rise)|6-62|62-6)|chair-lift|bath-lift|crib-lift-(?:back|tummy|sit)|table-lift|idle-lift-[24]|stand-502-\d+)-)(\d+)$/;

export function dropFrameIds(currentId, exists, {loop: name = "held-still-", lead = []} = {}) {
  // An awake auto drop appends action 19 to the script queue (Babyz.exe 0x53bf44-0x53bf8a,
  // PushScript writes at the queue end at 0x4d9e77), so the rest of the held action plays
  // first. Each time the queue empties during the descent, 0x53caf3-0x53cb2d pushes 19 again.
  // A baby held asleep falls with action 638 instead, `name`, behind the frames `lead` of the transition from state 6.
  const rest = [];
  const held = HELD_GROUP.exec(currentId);
  if (held) for (let i = Number(held[2]) + 1; exists(held[1] + i); i++) rest.push(held[1] + i);
  rest.push(...lead);
  const loop = [];
  for (let i = 0; exists(name + i); i++) loop.push(name + i);
  return tick => tick < rest.length ? rest[tick] : loop.length ? loop[(tick - rest.length) % loop.length] : null;
}

export function transitionPath(steps, from, to) {
  // BuildTransition takes one table entry, or two, three or four with the states between them in ascending order, the
  // first that fits (Babyz.exe 0x4d6a86, babyz/autonomous-play.md#the-script-queue). Each step is [name, from, to].
  const sorted = [...steps].sort((a, b) => a[2] - b[2]);
  let paths = [[from, []]];
  for (let length = 0; length < 4; length++) {
    const next = [];
    for (const [state, path] of paths) {
      for (const [name, start, end] of sorted) {
        if (start !== state) continue;
        if (end === to) return [...path, name];
        next.push([end, [...path, name]]);
      }
    }
    paths = next;
  }
  return [];
}

export function resolveRand(low, high, rand15) {
  // A script's rand2 argument: Stack::ResolveRand draws even for a range of one value, and for a low above the high it
  // takes the high plus the draw modulo the negative span (Babyz.exe 0x4f449d).
  const span = high - low + 1;
  const draw = rand15() >> 2;
  return span < 0 ? high + draw % -span : low + draw % Math.max(span, 1);
}

function earCockAims(random) {
  // The turn, the nod and the tilt that LookAtUserEarCock draws for the head (0x4db896): rand2(10, 20) to one side,
  // rand2(0, 15) and rand2(5, 10) to one side, each side at an even chance.
  const side = () => (random() >> 2) % 100 < 50 ? 1 : -1;
  const turned = side() * rand2(10, 20, random), nod = rand2(0, 15, random);
  return [turned, nod, side() * rand2(5, 10, random)];
}

function randomPoint([left, top, right, bottom], random) {
  // The point that a look at a random one draws in a rectangle: the baby's draw rectangle in LookAtRandomPoint
  // (0x4db9f2), the shell rectangle for the looks of a script.
  const x = left + (random() >> 2) % Math.max(right - left, 1);
  return [x, top + (random() >> 2) % Math.max(bottom - top, 1)];
}

function aimFudgerOf(eyes, fudger, target) {
  // setFudgerTarget2 (UpdateRequestedFudgerList, 0x4da20f): types 3 to 5 aim the head, and 15 to 18 the eyelids.
  if (fudger >= 15 && fudger <= 18) eyes?.aim(fudger, target);
  else if (fudger >= 3 && fudger <= 5) eyes?.look("aim", {fudger, target});
}

// A caller running one action without a loaded actor supplies the choice words directly.
function scriptDraw(random) {
  return count => count > 1 ? (random() >> 2) % count : 0;
}

export function runMetascript(program, scripts, stored, rand15, voice, eyes, choose = scriptDraw(rand15)) {
  // The commands of a metascript as ScriptSprite::PopScript runs them (babyz/autonomous-play.md#metascripts), from
  // `program.pos` on, until a play command plays an action or the script ends. `program` is {ops, pos, loops}, the
  // script's commands as the preparer writes them, the next one's place and the open blocks. `scripts` holds the
  // metascripts by action and, for an action whose every script the page holds as frames, a list with one entry for
  // each script. `stored` holds the script each action played last with playActionStore2.
  //
  // playAction2, playActionStore2 and playActionRecall2 read the action and the count, and a count above 0 pushes a
  // new list with that many plays of the action, which runs before the rest of the script (0x4df72c-0x4dffaf). Each
  // play takes a script of the action through ScriptRand, or the stored one for a recall. The answer is the plays as
  // [action, script]. The baby supplies its script sequence separately from chance and loop draws.
  // startBlockLoop1 opens a block run as many times as its count, and
  // startBlockChance1 one run once at a percent chance, and a count of 0 skips past the block's end without a draw
  // (0x4ddfc5-0x4de570, SkipToEndOfLoop at 0x4dc26a). Each block start keeps its count for the number of blocks open
  // around it, and startBlockElse0 opens a block run once where the last block start at that depth kept 0 and keeps
  // its own count there (0x4de2aa-0x4de2cd, 0x4de4bc). LoadScripts sets those counts to -1 (0x4d2df9), and the
  // original keeps them across scripts. The page keeps them with the script, as each of its metascripts opens an
  // else block only after a block at the same depth. endBlock0 runs the block again until its count runs out
  // (0x4e049c-0x4e0595).
  //
  // `voice` holds the baby's voice (babyz/autonomous-play.md#the-babys-voice): canTalk() is GetCanIDoVocalScripts
  // (0x4357b2), and layered(action, count) PushLayeredAction. playVocalAction2 plays as playAction2 when canTalk()
  // allows it, and playLayeredVocalAction3 resolves its three arguments and then pushes the action on the baby's layer
  // when canTalk() allows it, without ending the commands (0x4dfa90-0x4dfaa7, 0x4de82e-0x4de86f). playLayeredAction3
  // pushes its action without asking. Without `voice` none of them plays.
  //
  // `eyes` holds the baby's eyelids (babyz/live-drawing.md#the-eyelids): ask(expression) and aim(fudger, value). Cue 23
  // asks for normal eyes (BabySprite::PopScript, 0x588a4d), setFudgerTarget2 with a type from 15 to 18 aims the height
  // or the slant of one lid (UpdateRequestedFudgerList, 0x4da20f), and the look with an ear cocked opens the eyes wide
  // (0x4db896). It also holds the baby's look (babyz/live-drawing.md#the-turn-of-the-head): look(kind, detail), and
  // room(), the rectangle the random looks draw their point in. setFudgerTarget2 with type 3, 4 or 5 aims the head's
  // turn, its nod or its tilt by itself. Any other cue goes to cue(code), for the state that tests it after the pop.
  const value = argument => Array.isArray(argument) ? resolveRand(argument[1], argument[2], rand15) : argument;
  const {ops, loops} = program;
  const kept = program.blocks ??= [];
  while (program.pos < ops.length) {
    const [command, ...args] = ops[program.pos++];
    if (command === "playLayeredVocalAction3" || command === "playLayeredAction3") {
      const [action, count] = args.map(value);
      if (voice && (command === "playLayeredAction3" || voice.canTalk())) voice.layered(action, count);
      continue;
    }
    // A null variant requests just the transition to the action's starting pose (PushTransitionToAction,
    // 0x4d8330). The rest of the script runs when the transition finishes, including 401's layered sound.
    if (command === "playTransitionToAction1") return [[value(args[0]), null]];
    if (command.startsWith("playAction") || command === "playVocalAction2") {
      const action = value(args[0]);
      const count = value(args[1]);
      if (count < 1 || command === "playVocalAction2" && !voice?.canTalk()) continue;
      const recalled = command === "playActionRecall2" ? stored[action] ?? -1 : -1;
      const variants = scripts[action]?.length ?? 1;
      const plays = [];
      for (let n = 0; n < count; n++) {
        plays.push([action, recalled >= 0 ? recalled : choose(variants)]);
      }
      if (command === "playActionStore2") stored[action] = plays.at(-1)[1];
      return plays;
    }
    if (command === "startBlockLoop1" || command === "startBlockChance1" || command === "startBlockElse0") {
      const count = command === "startBlockElse0" ? 0 : value(args[0]);
      const runs = command === "startBlockLoop1" ? count
        : command === "startBlockElse0" ? Number(kept[loops.length] === 0) : Number((rand15() >> 2) % 100 < count);
      kept[loops.length] = runs;
      if (runs) {
        loops.push({count: runs, pos: program.pos});
        continue;
      }
      for (let depth = 0; program.pos < ops.length;) {
        const skipped = ops[program.pos++][0];
        if (skipped === "endBlock0" && depth-- === 0) break;
        if (skipped.startsWith("startBlock")) depth++;
      }
    } else if (command === "endBlock0") {
      const loop = loops.at(-1);
      if (!loop) continue;
      if (loop.count !== 999) loop.count--;
      if (loop.count < 1) loops.pop();
      else program.pos = loop.pos;
    } else if (command === "lookAtRandomPtEyes0" || command === "lookAtRandomPt0") {
      const at = randomPoint(eyes?.room() ?? [0, 0, 1, 1], rand15);
      eyes?.look(command === "lookAtRandomPt0" ? "scriptPoint" : "scriptEyes", {at});
    } else if (command === "lookAtLocationEyes2") {
      // Opcode 0x40000018 aims the irises alone at a point of the shell.
      eyes?.look("scriptEyes", {at: args.map(value)});
    } else if (command === "lookAtUserEarCock0") {
      const aims = earCockAims(rand15);
      eyes?.look("earCock", {aims});
      eyes?.ask("wide");
    } else if (command === "lookAtUser0") eyes?.look("scriptUser");
    else if (command === "lookForward0") eyes?.look("scriptForward");
    else {
      const values = args.map(value);
      if (command === "cueCode1" && values[0] === 23) eyes?.ask("normal");
      else if (command === "cueCode1") eyes?.cue?.(values[0]);
      else if (command === "setFudgerTarget2") aimFudgerOf(eyes, ...values);
      else if (command === "setFudgerRate2") eyes?.rate?.(...values);
    }
  }
  return null;
}

export function sleepyAt(energy, rand15) {
  // At a completed action in its crib a baby is sleepy below energy 25, or below 50 at a chance of (100 - energy) / 4
  // percent (BabyStateInCrib::Execute, VA 0x5c8820-0x5c886a).
  return energy < 25 || (energy < 50 && (rand15() >> 2) % 100 < Math.trunc((100 - energy) / 4));
}

// One CursorSprite walks the Nursery's crib list once per update (0x5dcd0e-0x5dcd5a).
// Each entry keeps the status and last check of the baby that stayed behind.
const cribLists = new WeakMap();
function watchCrib(scene, clock, check) {
  let list = cribLists.get(scene);
  if (!list) {
    function update() {
      for (const look of list.checks) look();
      if (list.checks.size) list.timer = clock.setTimeout(update, 30);
    }
    list = {checks: new Set(), clock, timer: clock.setTimeout(update, 30)};
    cribLists.set(scene, list);
  }
  list.checks.add(check);
  return () => {
    list.checks.delete(check);
    if (list.checks.size) return;
    list.clock.clearTimeout(list.timer);
    cribLists.delete(scene);
  };
}

export function ageCribList(list, ticks, now, rand15, intercom) {
  // While the player is in another room, the cursor looks at the crib list each update (CursorSprite::RunUpdate,
  // VA 0x5dcd0a-0x5dd367): more than 20 updates after its last look, at a 5 percent chance. Asleep, status 1, a baby
  // changes at a second 5 percent chance once more than rand2(10, 20) minutes have passed since its state last set the
  // status, to crying, 3, at a 75 percent chance and otherwise to awake, 2. Awake, after more than rand2(5, 10)
  // minutes, it changes in the same way to crying at a 50 percent chance and otherwise to asleep, and crying it falls
  // asleep at a 1 percent chance. A change puts the next look 50 updates later. `ticks` counts the updates, `now` is
  // time() in seconds.
  if (list.next + 20 >= ticks || (rand15() >> 2) % 100 >= 5) return;
  list.next = ticks;
  // The Intercom plays the current status before the draw that can change it (VA 0x5dcff7, 0x5dd150, 0x5dd2b2).
  intercom?.(list.status);
  const chance = percent => (rand15() >> 2) % 100 < percent;
  if (list.status === 3) {
    if (chance(1)) Object.assign(list, {status: 1, next: ticks + 50});
    return;
  }
  if (!chance(5)) return;
  const minutes = Math.trunc((now - list.time) / 60);
  const [low, high, crying, other] = list.status === 1 ? [10, 20, 75, 2] : [5, 10, 50, 1];
  if (minutes > rand2(low, high, rand15)) Object.assign(list, {status: chance(crying) ? 3 : other, next: ticks + 50});
}

// Brain values 3 to 6 by the names that the page's babyz-care-fields events give them (web/babyz/care-fields.mjs).
const ILLNESS_BRAINS = {sickness: 3, medicine: 4, illness: 5, chickenPox: 6};

export function chickenPoxSpots(level, spots, kinds, rand15) {
  // BabySprite::SetChickenPoxLevel (slot +0xa1c, VA 0x597c16) for a chicken pox `level` (babyz/illness.md#the-spots).
  // `spots` holds a "1" for each of the baby's seventeen spots that shows and a "0" for each that does not, or is null
  // before they are set up, and `kinds` holds the kinds of the garments the baby wears. Returns the spots, or null
  // where the routine returns before it keeps the level. The set-up runs while fewer than 17 sizes are kept and starts
  // with every spot hidden (0x597cee-0x597fab). It returns without one over a garment of any kind from 2 to 20
  // (Clothing::IsBeingWorn, VA 0x440afb, 0x597d4c-0x597dcd). The caller checks the visit count before setup.
  if (!spots) {
    if (kinds.some(kind => kind >= 2 && kind <= 20)) return null;
    spots = "0".repeat(17);
  }
  // A jumper, kind 3, keeps the spots as they are (0x597fb0-0x598023).
  if (kinds.includes(3)) return null;
  // trunc(trunc(2 * 3 * near / 4) * 17 / 100) spots show, `near` being the level's distance from 0 or 100: none up
  // to 3 and 12 at 50 (0x597c40-0x597c68, 0x59809d-0x5980ab).
  const near = level > 50 ? 100 - level : level;
  const target = Math.trunc(Math.trunc(6 * near / 4) * 17 / 100);
  const flags = [...spots], shown = flags.filter(flag => flag === "1").length;
  // PoxToggle (slot +0xa20, VA 0x598431) shows or hides one spot at a time, of those it can change in their order the
  // one at (rand() >> 2) modulo their number (0x5980dc, 0x5981be).
  const to = target > shown ? "1" : "0";
  for (let left = Math.abs(target - shown); left > 0; left--) {
    const free = flags.flatMap((flag, spot) => flag === to ? [] : [spot]);
    flags[free[(rand15() >> 2) % free.length]] = to;
  }
  return flags.join("");
}

// The registered goals (RegisterDefaultGoals, Babyz.exe 0x5a516a) whose filters read only what the page
// has, in registry order: BabyGoalBabble (0), BabyGoalIdle (14) and BabyGoalLookAroundAtToys (17).
// The other filters are left out of the sum (babyz/autonomous-play.md), but for BabyGoalCry (5) and BabyGoalPoop (24)
// where the pose view holds their plans.
const LANDING_GOALS = [["babble", 200, true], ["idle", 50, false], ["lookAroundAtToys", 200, true]];

// DataValue::Overlap compares centres and ranges or intersects two state masks (0x5e21aa).
function overlap(value, range, mask, target, width) {
  if (mask) return value & target ? 100 : 0;
  return Math.max(0, 100 - Math.trunc(100 * Math.abs(value - target) / (range + width + 1)));
}

function spriteAttitude(sprite, traits, associations, milliseconds = 0) {
  // SpriteDescriptor (0x5b9216) makes state masks from adjectives 0..7 and points from 8..38.
  // An unknown adjective or trait contributes neither a score nor a weight (0x5b8fb8-0x5b8ff3).
  const data = (sprite.toy ?? sprite).dataset;
  let total = 0, weights = 0;
  if (traits?.length && data?.toyAdjectives) {
    const values = data.toyAdjectives.split(",").map(Number);
    for (let i = 0; i < values.length; i++) {
      const trait = traits[i];
      if (!trait?.weight || trait.value === -1 || values[i] === -1) continue;
      const target = i < 8 ? 1 << values[i] : values[i];
      if (!trait.mask) updateTrait(trait, milliseconds);
      const centre = trait.mask ? trait.value : trait.value + (trait.drift ?? 0);
      const match = overlap(centre, trait.range ?? 0, trait.mask, target, 0);
      // GetAdjustedWeight (0x5e1e56) truncates before mode 2 takes the complement.
      const scaled = Math.trunc(Math.imul(match, trait.weight) / 100);
      const weight = trait.mode === 2 ? trait.weight - scaled : scaled;
      total = (total + Math.imul(match, weight)) | 0;
      weights = (weights + weight) | 0;
    }
  }
  // Personality adds the association for this class to the weighted similarity (0x5b5051,
  // 0x5b596d). With no data the middle attitude 50 gives a match of 51 and a bonus of 17.
  const similarity = weights > 0 ? Math.trunc(total / weights) : 50;
  const association = associations?.get(Number(data?.toyClass)) ?? 0;
  return Math.min(100, Math.max(0, similarity + association));
}

function spriteBonus(sprite, traits, associations, milliseconds) {
  const attitude = spriteAttitude(sprite, traits, associations, milliseconds);
  return Math.trunc(overlap(attitude, 0, false, 100, 100) / 3);
}

// CursorSprite::GetClassID gives 100 (0x41ae30). InitCursorSprite gives the
// cursor kind 4 (0x5dcbf1, 0x63ff03) and leaves the other adjectives unknown.
const CURSOR_SPRITE = {dataset: {toyClass: "100", toyAdjectives: "4"}};

function toyPlayWeight(traits, bonus) {
  // Personality::MatchAttitude(index) uses the copy constructor, which clears drift (0x5b6440, 0x5e207b).
  function match(index, target, range) {
    const {value = 50, range: width = 0, mask} = traits?.[index] ?? {};
    return value === -1 ? 50 : overlap(value, width, mask, target, range);
  }
  // PlayBlocks and PlayWithSprite (0x548e30, 0x54ac48) divide the terms separately.
  return Math.trunc((match(1, 100, 75) + match(0, 100, 75)) / 2) + Math.trunc(match(2, 0, 50) / 3) + bonus;
}

export function searchGoals(rect, shell, crying = false, poop = false, cry = null, play = null, blocks = null,
                            sleepEnergy = null, {goalTraits, spriteTraits, spriteAssociations} = {}, milliseconds) {
  // The Babble and LookAroundAtToys filters need a baby that does not cry (crying stage -1, 0x542d92, 0x547324) and
  // the draw rectangle at least 100 pixels inside the shell's left, right and bottom edges (0x542db9-0x542e29,
  // 0x54734b-0x5473b8).
  const inset = rect[0] >= shell[0] + 100 && rect[2] <= shell[2] - 100 && rect[3] <= shell[3] - 100;
  const inside = !crying && inset;
  const todo = LANDING_GOALS.filter(([, , inset]) => inside || !inset);
  // BabyGoalCry::Filter (0x543dee) needs a crying baby, awake, as far inside the room (0x543e73-0x543f07). `cry` runs
  // the rest of the filter with its draws and answers whether the goal weighs 500 at priority 99 (0x5442ae, 0x5442b4,
  // babyz/autonomous-play.md#crying-on-the-pages). Babble does not answer a crying baby, so the cry comes first.
  if (crying && inset && cry?.()) todo.unshift(["cry", 500]);
  const found = todo.map(([name, weight]) => ({name, weight}));
  // BabyGoalPlayBlocks (21) runs before the ordinary toy search. Both may answer with the same block.
  const block = blocks?.();
  if (block) found.push({name: "playBlocks", ...block});
  // BabyGoalPlayWithSprite (23) answers a search that offers no sprite with the toy its filter finds (0x549e65,
  // babyz/autonomous-play.md#walking-toward-a-toy). `play` runs the filter with its draws and answers that toy, or
  // nothing. With no saved traits the weight is 52.
  const toy = play?.();
  if (toy) {
    const bonus = spriteBonus(toy, spriteTraits, spriteAssociations, milliseconds);
    // An empty search filled from the cry replaces the trait terms but keeps the toy bonus (0x54ac26–0x54ac43).
    if (crying) {
      const goal = {name: "playWithSprite", weight: 200 + bonus, priority: 98, sprite: toy};
      // As for a request, keep the concept while approaching a playmate's copy.
      if (toy.dataset?.babyHolder) goal.concept = wantConcept(toy);
      if (toy.babyzGrip?.held) goal.grip = toy.babyzGrip;
      found.push(goal);
    } else found.push({name: "playWithSprite", weight: toyPlayWeight(goalTraits, bonus), sprite: toy});
  }
  // BabyGoalPoop (24) weighs 500 where `poop` says that the poop countdown has run out, the active goal's byte 0x15f is
  // clear and the baby wears a diaper, and the baby does not cry and is as far inside the room as for Babble
  // (BabyGoalPoop::Filter, 0x54bafc, babyz/autonomous-play.md#poop-on-the-pages).
  if (poop && inside) found.push({name: "poop", weight: 500});
  // BabyGoalSleep::Filter in the biorhythm search (0x54ce39, 0x54d617-0x54d6f7). Both sprites
  // are empty, so there is no attitude or Soft test. As in toy play the page takes shell +0x30 as set.
  if (inset && sleepEnergy !== null && sleepEnergy < 30) found.push(sleepGoal(sleepEnergy));
  return found;
}

// A room placement carries all 39 adjectives. Fresh toys can leave an undrawn rating at -1.
function toyRating(toy, index) {
  const field = toy.dataset?.toyAdjectives?.split(",", index + 1)[index];
  const value = Number(field);
  return field && Number.isInteger(value) && value >= 0 && value <= 100 ? value : undefined;
}

// IsThisSpriteComforting (0x52fc6e). The hunger draw comes even
// after a successful Comforting draw, except for food below fullness 10 (0x52fcdd-0x52fd70).
function spriteComforts(sprite, fullness, percent, edible = false) {
  // A room event names the sprite type. Offers and pickups use the movable toy itself.
  const toy = sprite.toy ?? sprite;
  const comfort = sprite.comforting ?? toyRating(toy, 29) ??
    (toy.dataset?.doll !== undefined || [5, 10, 24].includes(sprite.type) ? 100 :
      [13, 14, 23].includes(sprite.type) || ["ducky", "stuffed-man", "dogz-plush", "catz-plush"].includes(toy.dataset?.toyKind) ? 50 : 0);
  const comforted = percent() < comfort;
  const hungry = (edible && fullness < 10) || (fullness < 30 && percent() < 10);
  return comforted || hungry;
}

// IFeelFinickyAbout skips its toy draw for Vain or Groom above zero (0x560b69–0x560b93).
// Only the Blue Brush sets either one. Both are 90 to 100 (Blue Brush.toy RVAs 0x1241 and 0x125e).
function exemptFromFinickyDraw(sprite) {
  return sprite.type === 9 || (sprite.toy ?? sprite).dataset?.toyKind === "blue-brush";
}

// IFeelFinickyAbout (0x560b55-0x560ba8) rolls separately for every goal that reaches the toy check.
// A bubble, type 10, is the exception among the room sprites here. GetIsToyz is false for it.
function refusesToy(sprite, traitFive, percent) {
  return traitFive() > 50 && sprite.type !== 10 && !exemptFromFinickyDraw(sprite) && percent() < 50;
}

// Soft, adjective 23, is 90 to 100 for the pillows and five smaller dolls, 80 to 90 for the
// three washing toys (babyz/sleep.md#sleeping-on-the-floor). Big Teddy Bear does not set it.
const SOFT_TOYS = new Set(["white-pillow", "blue-pillow", "teddy-bear", "panda-bear", "clown-doll",
                           "pink-rag-doll", "brown-rag-doll", "piggy", "santa-doll", "witch-doll",
                           "rag", "sponge", "towel"]);
function softToy(toy) {
  const soft = toyRating(toy, 23);
  return soft === undefined ? SOFT_TOYS.has(toy.dataset?.toyKind) : soft >= 75;
}
function sleepGoal(energy, weight = 25) {
  // Below energy 10 the factor of ten applies after adding the attitude match (0x54d644, 0x54d6ee).
  return {name: "sleep", weight: energy < 10 ? 10 * weight : weight, priority: energy < 10 ? 99 : 75};
}

export function searchEventGoals(event, sprite, rect, shell, crying = false, poop = false, cry = null,
                                 ok = () => true, {playing = false, energy = 100, fullness = 50, cryConcept = -1,
                                                   favoriteFood = -1, favoriteFoods = [], favoriteToys = [],
                                                   favoriteSprite = null, traitFive = () => 50,
                                                   eating = false, activeTarget = null, inHand = false,
                                                   building = false, playingWithBlock = false, afterLook = false,
                                                   speechStage = 0, talking = false, recordPlaying = false, hasWord = null,
                                                   noticed = false, chooseInstrument, goalTraits, spriteTraits, spriteAssociations, milliseconds,
                                                   fromHand = false, canSleep = true, percent = () => 0} = {}) {
  // The search of context 0 that BabySprite::HandleEvents makes for each event a sprite sends to the baby
  // (SearchAndAddGoal(0, event, sprite, second sprite), slot +0x3c of the goal manager, VA 0x531036-0x531062,
  // babyz/autonomous-play.md#reacting-to-music). The page sends the events of the Record Player, 17 as its song starts
  // and 13 while it plays, with the player as the sprite (web/babyz/records.mjs): toy type 47, adjective 0 of 6, the
  // kind ToySprite::InitToy gives a toy (0x6790fc-0x67910f), and adjective 34 of -1, as the AlpoSprite constructor
  // leaves every adjective (0x63f1b2-0x63f1cc). The Floor Piano and the Drum send theirs at a key or a beat, with
  // themselves as the sprite and adjective 34 of 100 (web/babyz/intercom.mjs, babyz/autonomous-play.md#playing-music).
  // A plush sends event 13 about itself with its own sound, the Back Yard's dog event 13 about the DistantDog, whose
  // adjective 0 is 5 (web/babyz/back-yard.mjs), and a bubble event 5 as the Bubble Machine makes it and event 19
  // while it lies inside the shell's rectangle (web/babyz/bubbles.mjs, babyz/autonomous-play.md#bubbles-and-the-baby).
  // A butterfly (Flowers.toy 0x10001d67), the Back Yard's bunny (0x6227f7) and the Red Toy Car also
  // send event 19. The car's loud beep sends event 9 (Red Toy Car.toy 0x10002203).
  // Of the filters that answer context 0, in registry order, these make draws or answer, and the others refuse such a
  // sprite without a draw. The filters of goals 4, 20, 22 and 27 first test the shell's byte 0x2b and its field 0x30,
  // which the page takes as clear and set, as executePlay takes the field. `ok` runs AmIOKToDoStuff (slot +0x8c8,
  // VA 0x560933) with its draws and answers whether all its tests pass. `playing` says whether the active goal is goal
  // 22, `energy` and `fullness` are brain values 0 and 1, and `percent` draws (rand() >> 2) % 100.
  // FilterCryingForIt (VA 0x551748) asks IsThisSpriteComforting afresh for each goal.
  // A failed check still passes a cry for this sprite's concept (0x5518eb–0x551907, 0x52fa05).
  // IsThisSpriteAFavorite accepts saved concepts and the exact personality favorite (0x59088c–0x590a1f).
  // A favorite still draws for comfort and hunger. The Record Player shares concept 104 with the records.
  const food = handFood(sprite);
  const edible = positiveEdible(sprite);
  const concept = sprite.type === 47 ? 104 : wantConcept(sprite);
  const block = sprite.type === 6 || sprite.dataset?.toyKind === "block" ? sprite.toy ?? sprite : null;
  const passesComfort = () => !crying || spriteComforts(sprite, fullness, percent, edible) ||
    favoriteSprite === (sprite.toy ?? sprite) || favoriteToys.includes(concept) ||
    (cryConcept >= 0 && cryConcept === concept) ||
    (concept >= BOTTLE_CONCEPT && (favoriteFood === concept || favoriteFoods.includes(concept)));
  const inset = rect[0] >= shell[0] + 100 && rect[2] <= shell[2] - 100 && rect[3] <= shell[3] - 100;
  const found = [];
  // A prop or a fixture, adjective 0 of 4 or 5 (babyz/toys.md#the-cuckoo-clock), such as the DistantDog.
  const prop = sprite.kind === 4 || sprite.kind === 5;
  // BabyGoalChaseSprite (4) refuses a prop or a fixture before AmIOKToDoStuff (0x5438e1-0x543953), and after it a baby
  // whose tests fail or whose energy lies below 25 (GetBabyBiorhythm2(0), slot +0x84c, 0x543977-0x543980). It answers
  // a sprite of toy type 12, of Mouselike, adjective 37, above 50 or of Flies, adjective 35, above 0
  // (0x5439df-0x543a57), so the bunny, car, bubble or butterfly, at priority 98 with 500 (0x543c3b-0x543c41).
  if (!prop && ok() && energy >= 25 && (sprite.type === 12 || sprite.mouselike > 50 || sprite.flies > 0)) {
    found.push({name: "chaseSprite", weight: 500, priority: 98, sprite});
  }
  // BabyGoalCry (5) answers as in the search of context 3 (searchGoals).
  if (crying && inset && cry?.()) found.push({name: "cry", weight: 500});
  // Eat and SuckleSprite add a third of each attitude match separately,
  // then apply any hunger multiplier (0x5451bf–0x5451fd, 0x54e29e–0x54e2dc).
  let bonus;
  const matchToy = () => bonus ??= spriteBonus(sprite, spriteTraits, spriteAssociations, milliseconds);
  const foodWeight = base => base + matchToy() + spriteBonus(CURSOR_SPRITE, spriteTraits, spriteAssociations, milliseconds);
  // BabyGoalEat checks comfort even before ruling out other sprites. A food in the hand passes
  // before the hunger tests with a base weight of 2000 (0x544e2b-0x544fde).
  const strong = sprite.grabable === false && !sprite.nonGrabbableFlyingSprite;
  const treat = Number(sprite.dataset?.edible) === 100;
  // The cursor as second sprite halves both play weights (0x548dfc, 0x54ac14). A hand throw has priority
  // 98. A new bubble's event 5 names the machine second. State 28's event 21 has an empty second sprite.
  const glance = !afterLook && (treat || block) && (event === 19 || event === 21);
  const cursor = event === 20 || glance || noticed || fromHand;
  // IFeelFinickyAbout the cursor (0x560ab3-0x560b50) can reject an offer only above trait 5's midpoint.
  // Fullness above 90 skips the first draw. Each goal asks after its own comfort and sprite checks.
  const refusesHand = () => traitFive() > 50 && (fullness > 90 || percent() < 10) && percent() < 25;
  if (passesComfort() && !prop && !strong && food !== undefined && cursor && !refusesHand()) {
    if (event === 20) found.push({name: "eat", weight: foodWeight(2000), priority: 98, sprite});
    else if (fromHand || event === 19 || event === 21) {
      // At a room glance or while the hand moves a treat, the hungriest babies can make it their first priority.
      // A trainable treat remains eligible even after a full meal (0x544fe3-0x545175).
      const urgent = fullness < 10 && energy > 10;
      // The trainable food table at 0x545218 includes a drop and a throw. A pickup only passes the
      // earlier hunger or cursor checks (0x545011-0x54507b).
      const snack = treat && event !== 2;
      const priority = urgent ? 99 : fullness < 95 && inHand ? 98 : snack && activeTarget === sprite ? 99 : 75;
      if (priority > 75 || snack || (!treat && fullness < 20)) {
        found.push({name: "eat", priority, weight: foodWeight(50) * (priority > 75 ? 10 : 1), sprite});
      }
    }
  }
  const playWeight = () => Math.trunc(toyPlayWeight(goalTraits, matchToy()) / (cursor ? 2 : 1));
  const playPriority = [4, 5, 6, 20, 21].includes(event) ? (cursor ? 98 : 75) : 25;
  // BabyGoalPictureBook (20) and BabyGoalPlayBlocks (21) refuse a prop or a fixture as well (0x547d44-0x547d78,
  // 0x5482ac-0x5482f5) and ask AmIOKToDoStuff (0x547da1, 0x548327). Goal 20 needs energy 25, event 17
  // or 13 and a book of type 39 (0x547dcb-0x547e59). The page number lives on the toy across events.
  if (!prop) {
    if (ok() && energy >= 25 && (event === 17 || event === 13) && sprite.type === 39) {
      found.push({name: "pictureBook", weight: 500, priority: 98, sprite: sprite.toy});
    }
    // Goal 21 passes over a second block goal before checking comfort.
    if (ok() && !building && passesComfort() && energy >= 15 && block && !strong && !inHand &&
        !block.dataset?.blockStructure && !refusesToy(sprite, traitFive, percent) &&
        (fromHand || event === 17 || event === 19 || event === 21)) {
      found.push({name: "playBlocks", weight: playWeight(), priority: playPriority, sprite: block});
    }
  }
  // BabyGoalPlayMusic (22) refuses a sprite whose adjective 34 is not above 0 (0x54930b-0x549327), a baby whose active
  // goal is goal 22 (0x549343) and a crying baby that fails the comfort check (0x549364). It then asks
  // AmIOKToDoStuff (0x5493d3) and requires energy of at least 15 (GetBabyBiorhythm2(0), slot +0x84c,
  // 0x54949f-0x5494a5). The instrument lies on the floor, in no container, and its adjective 0 is 6. The goal answers
  // at priority 98 for event 17 and 25 for event 13 (0x549ca4-0x549d0e), with a weight of 500 for event 17 and 100 for
  // event 13 (0x549d2a-0x549d40) plus a third of the baby's attitude match for the instrument (0x549d8f-0x549dc0).
  if (sprite.noisy > 0 && !playing && passesComfort() && ok() && energy >= 15) {
    // A stage-seven substitution comes before matching the baby's attitude (0x549727, 0x549969).
    const instrument = chooseInstrument?.(sprite) ?? sprite;
    const score = instrument === sprite ? matchToy() : spriteBonus(instrument, spriteTraits, spriteAssociations, milliseconds);
    found.push({name: "playMusic", weight: (event === 17 ? 500 : 100) + score,
                priority: event === 17 ? 98 : playPriority, sprite: instrument});
  }
  // BabyGoalPlayWithSprite (23) refuses a sprite whose adjective 34 is above 0 before any draw (0x549f1c-0x549f38), and
  // a crying baby that it fails to comfort (0x549fb6). It then rules out a picture book (0x549ffa),
  // a failed test of AmIOKToDoStuff (0x54a191),
  // a prop or fixture (0x54a1f7-0x54a22a) and a sprite in a strong container (IsSpriteInStrongContainer1, slot +0x464,
  // 0x54a3b5). That routine answers yes for a sprite that the hand cannot take (GetGrabable, slot +0x294) and whose
  // GetNonGrabbableFlyingSprite, slot +0x338, answers no (0x5d66ce-0x5d66f2, 0x5d6868). Bubbles and bunnies answer no
  // (0x419810) and butterflies yes (Flowers.toy 0x10001350). Otherwise the goal answers at priority 25
  // with the same trait weights as building with blocks. Events 4, 5, 6, 20 and 21 get
  // priority 75 or 98 depending on the second sprite (0x54a640-0x54a690). The cursor halves the final weight
  // (0.5 at VA 0x6cae98 multiplied at 0x54ac14). A wave can target a toy still in the hand.
  // Edible above zero and fullness below 30 keep the sprite eligible even if AmIOKToDoStuff failed (0x54a13d-0x54a1aa).
  // A block already targeted by a goal 23 for a block precludes another such goal (0x549f6b-0x549f9d).
  if (!(sprite.noisy > 0) && !(block && playingWithBlock) && passesComfort() && sprite.type !== 39 && !(eating && edible) &&
      (ok() || (edible && fullness < 30)) && !prop && !strong && !refusesToy(sprite, traitFive, percent)) {
    found.push({name: "playWithSprite", weight: playWeight(), priority: playPriority, sprite: sprite.toy ?? sprite});
  }
  // BabyGoalPoop (24) answers as in the search of context 3.
  if (poop && !crying && inset) found.push({name: "poop", weight: 500});
  // BabyGoalReactToMusic (27) refuses a prop or a fixture (0x54c70f-0x54c743), asks AmIOKToDoStuff (0x54c76c) and
  // answers event 17 or 13 about a sprite of toy type 47 with weight 500 at priority 99 (BabyGoalReactToMusic::Filter,
  // VA 0x54c61d, 0x54c782-0x54c808, 0x54c9e8).
  if (!prop && ok() && (event === 13 || event === 17) && sprite.type === 47) {
    found.push({name: "reactToMusic", weight: 500, sprite});
  }
  // Sleep checks the toy first (0x54d0ee), even for an energetic baby or an event with a second
  // sprite. Only then does it require Soft at least 75 and an empty second sprite (0x54d324-0x54d384).
  if (canSleep && inset && !prop && !strong && !refusesToy(sprite, traitFive, percent) &&
      afterLook && event === 21 && !cursor && !inHand && energy < 30) {
    const toy = sprite.toy ?? sprite;
    if (softToy(toy)) {
      found.push({...sleepGoal(energy, 25 + matchToy()), sprite: toy});
    }
  }
  // BabyGoalSuckleSprite (34) answers only event 20, which the glance sends about the sprite in the hand with the
  // cursor as its second sprite (attend), for a baby that passes FilterCryingForIt (0x54d90c) as far inside the
  // room as for Babble (0x54d93a-0x54d9a2), and a sprite that can suckle (GetIsSuckleable, slot +0x350, 0x54db48), the
  // Medicine Dropper or Milk Bottle, in no strong container (0x54db13). Like goal 7 (0x544ac2) it asks
  // IFeelFinickyAbout the cursor (0x54de22). Its priority is 99 with a base weight of 500.
  if (passesComfort() && event === 20 && inset && !prop && !strong && sprite.dataset?.suckle !== undefined && !refusesHand()) {
    found.push({name: "suckleSprite", weight: foodWeight(500), sprite});
  }
  // BabyGoalTalkAboutSprite (0x54e373) draws for event 19 even before the
  // duplicate, food and speech checks. Only event 20 can get the cursor bonus.
  // The match for the first sprite adds one third of its value to 50 (0x54e8dc, 0x54ed31–0x54edad).
  const feeding = edible || sprite.dataset?.mouthBall || sprite.type === 50 || sprite.type === 35;
  if (!crying && (event === 20 || (event === 19 && percent() >= 90)) && !talking &&
      !(eating && feeding) && speechStage >= 1 && !recordPlaying && inset && ok() && !prop &&
      !refusesToy(sprite, traitFive, percent)) {
    if (concept >= 0 && hasWord?.(concept)) {
      found.push({name: "talkAboutSprite", weight: 50 + matchToy(), priority: event === 20 ? 98 : 75, sprite, concept});
    }
  }
  return found;
}

export function drawGoal(todo, rand15) {
  // NewAddGoalFromToDoList draws the inclusive rand2(0, total) and takes the first nonzero weight
  // that is at least what remains of the draw (0x5adb89-0x5adbfe, rand2 at 0x4f9165).
  const total = todo.reduce((sum, goal) => sum + goal.weight, 0);
  if (total < 1) return null;
  let draw = (rand15() >> 2) % (total + 1);
  for (const goal of todo) {
    if (goal.weight && draw <= goal.weight) return goal;
    draw -= goal.weight;
  }
}

// The goals the page plays by registry index, with the name its babyz-resume-after-held event gives, and the plan each
// goal's Execute selects (babyz/autonomous-play.md#the-goal-manager).
const GOAL_IDS = {babble: 0, bathtub: 1, bringSpriteToSprite: 2, changingTable: 3, chaseSprite: 4, cry: 5, dropSprite: 6, eat: 7,
                  faceToFace: 10, foodFight: 11, highchair: 12, hoardSprites: 13, idle: 14, inCrib: 15, investigateSprite: 16,
                  lookAroundAtToys: 17, onPillow: 18, pause: 19, pictureBook: 20, playBlocks: 21, playMusic: 22,
                  playWithSprite: 23, poop: 24, reactToClothing: 25,
                  reactToMusic: 27, reactToNo: 28, reactToSound: 29, sitOnCouch: 31, sleep: 32, slideDownSlide: 33, suckleSprite: 34,
                  talkAboutSprite: 35, teach: 36, throwSpriteAtSprite: 37, tryToStandAndWalk: 38, wantAndSeekSprite: 39};
const PLAN_OF = {0: 0, 1: 1, 3: 3, 4: 4, 5: 6, 6: 8, 8: 10, 9: 11, 10: 12, 11: 13, 12: 15, 14: 21, 15: 17, 16: 18, 17: 19, 18: 22, 19: 21, 20: 24, 21: 25, 22: 26,
                 24: 28, 25: 30, 26: 29, 27: 7, 28: 31, 29: 32, 31: 34, 32: 35, 33: 36, 34: 37, 35: 39, 36: 40, 38: 42, 39: 43};

function emptyGoal() {
  // GoalToken::InternalInitialize (0x5aa24c) and the plan token's initialization (0x5a89a3, 0x5a9730). Babble keeps its
  // phoneme, its talk wait and the second of its last look in the token (+0xd4, +0x78, +0x58), and the cry its bytes
  // +0x8c to +0x8f (BabyPlanCry, PLANS[6]). The goal that plays with a toy keeps its phase and the count of its failed
  // plans in the goal token (+0x3c, +0x158, executePlay). Plan 27 keeps the point it goes to (+0x94, +0x98), and plans
  // 2 and 41 the sprite they bring the toy or throw it to, "hand" for the cursor (+0x24), and the sprite the baby held
  // (+0x14 in plan 2, +0x64 in plan 41).
  return {id: -1, priority: 0, status: 0, sprite: null, peer: null, concept: -1, action: 0, ends: false,
          phase: 0, tries: 0, playmateToy: false, grip: null, sleepy: false, lesson: null,
          plan: {id: -1, status: 0, step: -1, start: 0, stepStart: 0, seconds: 0, stepSeconds: 0, resume: -1,
                 value: 0, phoneme: 0, talkWait: 0, lookedAt: 0, aimed: false, marked: false, cryDrawn: false, sobbed: false,
                 sobbing: false, paired: false, emotion: null, point: null, target: null, held: null, tower: null, seek: null, listening: null}};
}

// The plans' percent draws, rand() >> 2 modulo 100.
const percent = page => (page.random() >> 2) % 100;
function butterflyGone(sprite) {
  return sprite?.nonGrabbableFlyingSprite && !sprite.rect;
}
// During a walk, chase or swat a baby can say a known word for its target (0x569b40, 0x576fa5).
function nameTarget(page, sprite) {
  if (percent(page) >= 1) return;
  const word = page.spriteWord(sprite);
  if (word) page.reply(word, word.actions[0]);
}
// The original reward for a target draws once. LearnByReinforcement is empty (0x5cfd9e).
function finishWithTarget(goals, page) {
  if (goals.active().sprite) percent(page);
  goals.planSuccess();
}
// On the way to a record player or a book the baby can vocalize once (0x56a76a, 0x56fe11).
function soundOnTheWay(plan, page, about) {
  if (plan.sung || percent(page) >= 5) return;
  page.requestSound([23, 23, 111][(page.random() >> 2) % 3]);
  plan.sung = true;
  plan.emotion = page.feel?.(0, 100, {seconds: 3, about}) ?? null;
}
// Step 0 of the babble, the cry, LookAroundAtToys and the poop goes on to step 4 for a turn below 60 either way
// (GetSpriteRotation1, slot +0x47c, VA 0x568ab9, 0x569f7e-0x569fbd, 0x56f074-0x56f0b3, 0x572915-0x57295d). A larger
// turn resets the locomotion variables, sets locomotion mode 11 with the turns from -30 to 30 as its range and calls
// LocomoteToSprite1 with the cursor (slots +0x858 and +0x7ec, VA 0x52d84a, 0x52c36c), and then looks at the player
// (slot +0xf4, VA 0x568b51, 0x56a016, 0x56f10c, 0x5729b6): the baby spins in place in states 27, 33 and 45 until its
// turn lies in the range, and state 33 then ends step 0 with status 3, so the plan goes on to step 4
// (babyz/autonomous-play.md#turning-in-place). A page that does not hold the spins turns the baby back to 0 at once and
// goes on.
function faceUserFirst(goals, plan, page, cockEar = false) {
  if (Math.abs(page.turn?.() ?? 0) >= 60) {
    const turning = page.locomoteToCursor?.();
    if (!turning) page.faceUser();
    if (cockEar) page.lookAtUserEarCock();
    else page.lookAtUser();
    if (turning) return;
  }
  goals.setupGoToStep(plan, 4);
}
// Plan 43 changes the tone of its stored vocalization even if the baby only
// managed a single sound (0x57a014–0x57a063, 0x57a8e3–0x57a931).
function askForWant(page, seek) {
  const tones = seek.happy ? [1, 4] : [1, 4, seek.upset ? 2 : 3];
  const tone = tones[(page.random() >> 2) % tones.length];
  page.reply({syllables: seek.token.syllables, tone}, seek.token.actions[0]);
}
// Plans 29 and 15 draw once for a cry after seven seconds of reaching (0x573541, 0x56dd11).
// Plan 29 counts from the start of the plan, the chair from the start of step 48.
function waitingForToy(plan, page, sprite, seconds) {
  if (seconds <= 7 || plan.cryDrawn) return;
  plan.cryDrawn = true;
  const concept = toyConcept(sprite);
  const chance = concept >= 0 ? (page.comforting(sprite) ? 50 : 20) : 0;
  if (chance && percent(page) < chance) page.cryFor(concept);
  else {
    const duration = percent(page) < 50 ? rand2(2, 4, page.random) : rand2(3, 10, page.random);
    page.feel?.(2, 25, {seconds: duration, about: sprite});
  }
}
// The walk of the suckle plan's step 0 (PLANS[37]): ResetLocomoteVariables0 leaves a reach of 100 and screen area 1
// (VA 0x52d84a), and the plan sets the angle tolerance, field 0x4614, to 64 and the range of turns, fields 0x460c and
// 0x4610, to -64 to 64 (0x57646a-0x576487).
const INVESTIGATE_WALK = {reach: 100, tolerance: 32, area: 1, sit: true, waitBelow: false};
const LESSON_WALK = {...INVESTIGATE_WALK, low: -128, high: 128};
const SUCKLE_WALK = {reach: 100, tolerance: 64, area: 1, sit: false, low: -64, high: 64};

// The plans' steps that the page plays. A plan counts 4 x step + phase, the phase 0 when a step starts, 1 while it
// runs, 2 when it succeeded and 3 when it failed. `start` is true in the Execute that finds the plan's status 0.
// In the high chair, an offered toy takes plan 15 through steps 48 to 51 when the seated state reports a reach.
// The last step of Babble, LookAroundAtToys and the idle goal calls
// HandleRewarded with the goal's sprite and the empty sprite (0x5cf0e8), which changes nothing when both are the empty
// sprite, and the plan succeeds. The page's drawn goals carry no sprite, and it leaves the reward out.
const PLANS = {
  // BabyGoalFaceToFace (0x546108) runs plan 12 with the other baby second. Its script
  // follows that baby on cue 5. Step 5 remembers a reply and fails if the partner stops
  // greeting this baby after replying (0x56c7be-0x56c895).
  12(goals, plan, page, {sprite, action}, start) {
    const other = page.meeting(sprite);
    if (!other) return goals.planFailure();
    goals.free.talk = false;
    goals.free.look = 1;
    if (start) plan.value = action || (other.value > 0 ? 664 : 665);
    if (plan.step === 0) {
      if (!page.goToSprite(other, {reach: 200, tolerance: 50})) return goals.planFailure();
    } else if (plan.step === 4) {
      page.greet(sprite, plan.value);
    } else if (plan.step === 5) {
      if (other.together) plan.paired = true;
      else if (plan.paired) return goals.planFailure();
    } else if (plan.step === 6) {
      // Repeating the same step preserves its elapsed seconds (0x56c8a2-0x56c8ea).
      if (plan.stepSeconds < 10 || percent(page) < 80) return goals.setupGoToStep(plan, 4);
    } else if (plan.step === 8) return finishWithTarget(goals, page);
    // Refresh the expression at 1 percent in a running step (0x56c96c-0x56ca4d).
    if (plan.id !== 12 || (plan.emotion && (plan.step % 4 !== 1 || percent(page) >= 1))) return;
    page.unfeel(plan.emotion);
    const type = other.value === 0 ? 2 : percent(page) < 90 ? 0 : 4;
    plan.emotion = page.feel(type, other.value === 0 ? 1 : rand2(1, 75, page.random));
  },

  // BabyPlanReactToNo (0x574a81). A large turn looks up twice, once as the turn starts and
  // once on reaching the core pose. The five seconds include time spent turning.
  31(goals, plan, page, goal, start) {
    if (start) plan.emotion = page.feel(1, rand2(1, 40, page.random));
    goals.free.talk = false;
    goals.free.look = 0;
    if (plan.step === 0) return faceUserFirst(goals, plan, page, true);
    if (plan.step === 4) {
      page.playScript(page.corePose());
      page.lookAtUserEarCock();
      page.requestSound(112);
    } else if (plan.step === 1 || plan.step === 5) {
      if (percent(page) < 2) {
        page.lookAtUserEarCock();
        if (percent(page) < 60) {
          if (percent(page) < 75) page.requestSound(112);
          else {
            // The player word has tone 3 even before the speech stage can shorten it (0x575056–0x57507a).
            const token = page.askToken(31, 3);
            page.reply({syllables: token.syllables, tone: 3}, token.actions[0]);
          }
        }
      }
    } else if (plan.step === 6) {
      if (plan.seconds < 5 || percent(page) < 10) goals.setupGoToStep(plan, 4);
    } else if (plan.step === 8) {
      page.unfeel(plan.emotion);
      plan.emotion = null;
      page.feel(1, 1, {seconds: rand2(3, 6, page.random)});
      goals.planSuccess();
    }
  },

  // BabyPlanTalkAboutSprite (0x5771c7) adjusts one remembered word for the whole
  // plan. Each new request still passes through the baby's current speech stage.
  39(goals, plan, page, {sprite, concept}, start) {
    if (start) {
      plan.value = page.corePose();
      plan.listening = page.topicWord(concept);
      if (!plan.listening) return goals.planFailure();
    }
    goals.free.talk = false;
    goals.free.look = 0;
    plan.talkWait--;
    if (plan.step === 0) {
      page.playScript(plan.value);
      page.lookAtSprite(sprite);
    } else if (plan.step === 1) {
      if (plan.talkWait <= 0 && percent(page) < 3) {
        page.reply(plan.listening, plan.listening.action);
        plan.talkWait = 28;
      }
      if (plan.seconds - plan.lookedAt >= 3 && percent(page) < 5) {
        page.lookAtUserEarCock();
        plan.lookedAt = plan.seconds;
      } else if (percent(page) < 1) page.lookAtSprite(sprite);
    } else if (plan.step === 2) {
      if (plan.seconds < 5 || percent(page) < 75) goals.setupGoToStep(plan, 0);
    } else if (plan.step === 4) finishWithTarget(goals, page);
  },

  // A named toy with the microphone on starts a conversation (0x5777b6). Moving
  // it can interrupt a pose, but never starts a second lesson for the same word.
  40(goals, plan, page, {lesson, sprite}, start) {
    // Visiting animals clear their draw rectangle when they leave.
    if (sprite.rect === null) return goals.planFailure();
    if (start) {
      const attempt = page.beginLesson(lesson);
      if (!attempt) return goals.planFailure();
      plan.listening = {attempt, ready: true, until: rand2(10, 20, page.random), gaze: 0, pose: 0};
      plan.value = page.corePose();
      page.listenEyes(true);
      return goals.setupGoToStep(plan, 40);
    }
    goals.free.talk = false;
    goals.free.look = 0;
    const listening = plan.listening;
    const phrase = page.phrase();
    const quiet = phrase ? Math.trunc((page.frames() - phrase.frame) / 14) : plan.seconds + 1;
    plan.talkWait--;
    listening.gaze++;
    listening.pose++;
    if (plan.step === 40) {
      goals.free.look = 1;
      const approaching = sprite.rect ? page.goToSprite(sprite, LESSON_WALK)
                                      : page.toyThere(sprite) && page.locomoteToSprite(sprite, LESSON_WALK);
      if (!approaching) goals.planFailure();
      return;
    }
    if (plan.step === 41 && plan.stepSeconds >= 30) return goals.setupGoToStep(plan, 8);
    if (plan.step === 42) return goals.setupGoToStep(plan, 0);
    if (plan.step === 0) return faceUserFirst(goals, plan, page, true);
    if (plan.step === 4) {
      listening.pose = 0;
      page.playScript(plan.value);
    } else if (plan.step === 6) {
      if (plan.seconds > listening.until || plan.seconds > 10) return goals.setupGoToStep(plan, 8);
      if (listening.pose > 70 && quiet > 4 && percent(page) < 10) plan.value = [2, 3, 1][(page.random() >> 2) % 3];
      goals.setupGoToStep(plan, 4);
    } else if (plan.step === 8) {
      page.listenEyes(false);
      finishWithTarget(goals, page);
    } else if (plan.step % 4 === 1) {
      if (!sprite.rect && !page.toyThere(sprite)) return goals.planFailure();
      if (plan.step === 5 && !page.reached(sprite, LESSON_WALK)) return goals.setupGoToStep(plan, 40);
      const loud = page.loud(), watching = page.looksAt(sprite);
      if (loud || (listening.gaze > (watching ? 28 : 14) && percent(page) < 5)) {
        if (loud || watching) page.lookAtUserEarCock();
        else page.lookAt(sprite);
        listening.gaze = 0;
      }
      const {token, word} = listening.attempt;
      if (listening.ready) {
        if (plan.talkWait > 0) return;
        page.reply(token, token.action);
        if (token.action === 111) page.lookAtUserEarCock();
        listening.ready = false;
        plan.talkWait = 28;
      } else if (quiet < 1 && phrase?.frame > plan.start && plan.talkWait <= 0) {
        const next = page.continueLesson(lesson, word, phrase);
        listening.until = plan.seconds + rand2(5, 8, page.random);
        if (!next) return goals.setupGoToStep(plan, 8);
        listening.feedback = phrase.concept;
        listening.attempt = next;
        listening.ready = true;
      } else if (quiet >= 1 && token.action === 111) {
        listening.attempt.token = {syllables: word.phonemes, tone: 1};
        listening.ready = true;
      } else if (!loud) {
        if (quiet > 4 && percent(page) < 1 && percent(page) < 50) listening.ready = true;
        if (quiet > 5) page.listenEyes(false);
      }
    }
  },
  // BabyPlanReactToSound (0x575278). The same phrase stays available through the
  // turn and each replay of the pose. Practice once, even if the voice layer is busy.
  32(goals, plan, page, goal, start) {
    if (start) {
      plan.listening = {sound: babySound(page.random, page.speechStage?.()), ready: true,
                        until: rand2(5, 12, page.random), frame: 0, concept: -1};
      plan.value = page.corePose();
      page.listenEyes(true);
    }
    const listening = plan.listening, phrase = page.phrase();
    if (phrase && phrase.frame > listening.frame + 2) {
      listening.frame = phrase.frame;
      listening.ready = true;
      if (phrase.concept > 30) {
        listening.word = page.listen(phrase);
        listening.concept = phrase.concept;
        listening.until = plan.seconds + rand2(5, 8, page.random);
      } else {
        listening.sound = babySound(page.random, page.speechStage?.());
        listening.word = null;
      }
    }
    const quiet = phrase ? Math.trunc((page.frames() - phrase.frame) / 14) : plan.seconds + 1;
    goals.free.talk = false;
    goals.free.look = 0;
    plan.talkWait--;
    if (plan.step === 0) return faceUserFirst(goals, plan, page, true);
    if (plan.step === 4) page.playScript(plan.value);
    else if (plan.step === 5) {
      const loud = page.loud();
      if ((loud && page.frames() > plan.start) || (percent(page) < 5 && plan.seconds - plan.lookedAt >= 2)) {
        page.lookAtUserEarCock();
        plan.lookedAt = plan.seconds;
      }
      if (listening.ready) {
        if (plan.talkWait <= 0) {
          page.reply(listening.word, listening.sound);
          listening.ready = false;
          plan.talkWait = 28;
        }
      } else if (!loud) {
        if (quiet > 4 && percent(page) < 1 && percent(page) < 50) listening.ready = true;
        if (quiet > 5) page.listenEyes(false);
      }
    } else if (plan.step === 6) {
      if (plan.seconds >= listening.until) {
        page.listenEyes(false);
        goals.setupGoToStep(plan, 8);
      } else {
        if (quiet > 4 && percent(page) < 10) plan.value = [2, 3, 1, 1, 1][(page.random() >> 2) % 5];
        goals.setupGoToStep(plan, 4);
      }
    } else if (plan.step === 8) {
      // Both sprites are empty. HandleRewarded skips the soothing and reward paths
      // for this call (0x5cf116, 0x5cf149–0x5cf15f).
      goals.planSuccess();
    }
  },
  // Plan 42 retries a stand for 15 seconds, or a walk for 30, then on a coin flip.
  // Both limits count from the start of the plan (0x579887–0x579981).
  42(goals, plan, page) {
    // Every step limits automatic glances and speech. The balance can still call out (0x57983a–0x579854).
    goals.free.talk = false;
    goals.free.look = 1;
    if (plan.step === 0) {
      if (!page.tryToStand(plan)) goals.planSuccess();
    } else if (plan.step === 4) {
      if (!page.tryToWalk(plan)) goals.planSuccess();
    } else if ([3, 6, 7].includes(plan.step)) {
      if (plan.seconds < (plan.step === 3 ? 15 : 30) || percent(page) < 50) goals.setupGoToStep(plan, 0);
      else goals.planSuccess();
    }
  },
  // BabyPlanWantAndSeekSprite (0x579b1e, step table at 0x57ab4a). The first actions
  // address the player. The next ones look for the toy and can lead into a short walk.
  43(goals, plan, page, goal, start) {
    const concept = page.want(), player = concept === 31;
    if (start) {
      if (concept === -1) return goals.planFailure();
      plan.value = (percent(page) < 50 || player) && Math.abs(page.turn()) < 50 ? 294 : page.corePose();
      // GetABabyVocalization uses the wanted concept once on entry (0x579c53–0x579c75).
      const token = page.askToken(concept), upset = percent(page) < 20;
      if (player) page.markPlayerWant();
      const happy = player && !page.crying() && percent(page) < 75;
      plan.emotion = page.feel(happy ? 0 : upset ? 2 : 1, happy ? rand2(25, 100, page.random) : 10);
      plan.seek = {token, upset, happy, left: percent(page) < 50, count: 0};
    }
    const seek = plan.seek;
    goals.free.talk = false;
    goals.free.look = 0;
    plan.talkWait--;
    if (plan.step === 0) return faceUserFirst(goals, plan, page);
    if (plan.step === 4) {
      page.playScript(plan.value);
      if (seek.count++ % 2) askForWant(page, seek);
      page.lookAtUser();
    } else if (plan.step === 6) {
      if (seek.count < 2 || percent(page) < 50) return goals.setupGoToStep(plan, 4);
      seek.count = 0;
    } else if (plan.step === 8) {
      const facing = Math.abs(page.turn()) < 50, offered = page.offered();
      if (facing && plan.value !== 347 && offered && wantConcept(offered) !== concept) plan.value = 347;
      else if (plan.value !== 294 && (percent(page) < 20 || player) && facing) plan.value = 294;
      else if (percent(page) < 30) plan.value = page.corePose();
      page.playScript(plan.value);
      seek.count++;
    } else if (plan.step === 10) {
      if (seek.count <= 6 || percent(page) < 90) return goals.setupGoToStep(plan, 8);
      if (percent(page) < 50 || player) return goals.setupGoToStep(plan, 16);
    } else if (plan.step === 12) {
      if (!page.locomoteToPoint(page.searchPoint())) goals.planFailure();
    } else if (plan.step === 14 || (plan.step === 13 && plan.stepSeconds > 5)) {
      seek.count = 3;
      goals.setupGoToStep(plan, 8);
    } else if (plan.step === 16) {
      page.markSearch();
      goals.planFailure();
    } else if (plan.step % 4 === 1) {
      if (concept === -1) return goals.planFailure();
      if (plan.step < 8) return;
      // At every tenth shell update an unsuccessful search for food can start a cry
      // (0x57a645-0x57a866). Success supplies the toy to the goal's Execute.
      if (!player && page.frames() % 10 === 0) {
        plan.target = page.findWant(concept);
        if (plan.target) {
          goal.grip = plan.target.babyzGrip;
          page.markSearch();
          return goals.planSuccess();
        }
        if (concept >= 108 && concept <= 116 &&
            (page.fullness() < 10 || (page.fullness() < 30 && percent(page) < 10))) page.cryFor(concept);
      }
      if (plan.talkWait < 1 && percent(page) < 5) {
        if (percent(page) < 66 || seek.happy) askForWant(page, seek);
        else page.requestSound(112);
        plan.talkWait = 28;
      }
      if (plan.seconds - plan.lookedAt >= 2 && percent(page) < 5) {
        if (percent(page) < 25 || player) page.lookAtUser();
        else {
          page.lookAside(seek.left);
          seek.left = !seek.left;
        }
        plan.lookedAt = plan.seconds;
      }
    }
  },
  // BabyPlanPlayBlocks (0x570379, jump table at 0x571577). A held block needs a turn first.
  // A landing at a tower supplies the base as the secondary sprite and starts at step 8 (0x570775).
  25(goals, plan, page, goal, start) {
    if (start) {
      const base = goal.peer;
      plan.tower = {base, point: base && page.basePoint(base), anchor: null, fell: false};
      const bucket = goal.sprite?.dataset?.toyKind === "block-bucket" ? goal.sprite : null;
      if (bucket) {
        // The bucket stays on the floor. The base is the first block the baby places (0x5705cf).
        goal.sprite = null;
        Object.assign(plan.tower, {bucket, bucketPoint: page.basePoint(bucket)});
      }
      goals.setupGoToStep(plan, base || bucket ? 8 : 4);
    } else if (plan.step === 0) {
      goals.free.look = 0;
      page.unfeel?.(plan.emotion);
      plan.emotion = page.feel?.(4, 50) ?? null;
      page.letGo();
      page.setWant(96, 50);
      page.reach(null);
      plan.tower.fell = false;
    } else if (plan.step === 1 || plan.step === 9) {
      if (plan.step === 1) {
        if (plan.stepSeconds > 20 && percent(page) < 2) {
          const offered = page.offeredBlock();
          if (plan.stepSeconds >= 30 || !offered || page.toyDistance(offered) >= 400) return goals.planFailure();
        }
        if (page.baseMoved(plan.tower)) return goals.planFailure();
      }
      // Both steps hear a tower fall (0x570c35, 0x57102e). The brief expression replaces the
      // plan's own emotion and stays after the plan ends. PickFrom4(6, 21, 1, 1) asks for a sound.
      if (!plan.tower.fell) return;
      page.requestSound([108, 112, 118, 118][(page.random() >> 2) % 4]);
      page.unfeel?.(plan.emotion);
      plan.emotion = null;
      const seconds = rand2(3, 5, page.random), strength = rand2(1, 75, page.random);
      page.feel?.(2, strength, {seconds});
      goals.planFailure();
    } else if (plan.step === 4) {
      plan.held = page.heldSprite();
      if (!plan.held || !page.locomoteToCursor(...(page.turn() > 0 ? [55, 60] : [-60, -55]))) goals.planFailure();
    } else if (plan.step === 8) {
      goals.free.look = 1;
      if ((plan.held && !page.holding(plan.held)) || page.baseMoved(plan.tower)) return goals.planFailure();
      plan.tower.fell = false;
      page.playBlocks(plan.tower);
    } else if (plan.step === 10) {
      if (plan.tower.base && plan.seconds > 45 && percent(page) < 20) goals.planFailure();
      else goals.setupGoToStep(plan, 0);
    }
  },
  // BabyPlanBabble (0x5688e9). Its first Execute stores GetNearestActionForCorePose(0) at +0xd4 before the turn
  // (0x568944-0x568957), draws one of 22 phonemes for MapPhonemeToScript and clears the talk wait and the look time
  // (0x56896c-0x5689fd). Each Execute counts the talk wait down (0x568a84-0x568a8d). Step 0 tests the turn
  // (faceUserFirst) and goes to step 4, which plays the stored pose through PlayScript3 (0x568b79-0x568b88).
  // While the action plays, a 5 percent draw once the wait has run out vocalizes and waits 28 updates, and more than 2
  // seconds after the last look a 5 percent draw looks at a random point at 10 percent, else at the user at 50 percent,
  // else at the user with an ear cocked (0x568b96-0x568cbe). When the action ends, it plays again until the plan has
  // run 5 seconds and a 10 percent draw lets it go on to step 8 (0x568cc9-0x568d0b).
  0(goals, plan, page, goal, start) {
    if (start) Object.assign(plan, {value: page.babblePose?.() ?? 2, phoneme: (page.random() >> 2) % 22,
                                    talkWait: 0, lookedAt: 0});
    goals.free.talk = false;
    plan.talkWait--;
    if (plan.step === 0) faceUserFirst(goals, plan, page);
    else if (plan.step === 4) page.playScript(plan.value);
    else if (plan.step === 5) {
      if (plan.talkWait < 1 && percent(page) < 5) {
        page.vocalize(plan.phoneme);
        plan.talkWait = 28;
      }
      if (plan.seconds - plan.lookedAt > 2 && percent(page) < 5) {
        if (percent(page) < 10) page.lookAtRandomPoint();
        else if (percent(page) < 50) page.lookAtUser();
        else page.lookAtUserEarCock();
        plan.lookedAt = plan.seconds;
      }
    } else if (plan.step === 6) {
      if (plan.seconds < 5 || percent(page) < 90) goals.setupGoToStep(plan, 4);
    } else if (plan.step === 8) goals.planSuccess();
  },
  // BabyPlanCry (0x569ede, jump table at 0x56a510, babyz/autonomous-play.md#crying-on-the-pages). Its first Execute
  // clears the bytes +0x8c to +0x8f and stores action 358 (0x569f4b). Step 0 goes to step 4 for a turn below 60
  // (faceUserFirst), and a larger turn first moves the baby to the cursor and looks at the user. Step 4 plays the
  // stored action through PlayScript3 (0x56a04d), clears +0x8c, and with action 347 and no layered frame left asks for
  // sound type PickFrom4(6, 21, 1, 8), actions 108, 112, 118 and 109 (0x56a08a, 0x56a09b, RequestBabyVocalization at
  // 0x434d05). Action 390 or 391 sets +0x8e and +0x8f, and any other clears +0x8f. Step 4 then stores 358 again
  // (0x56a0e2).
  //
  // Step 5 runs while the action plays. A baby that no longer cries keeps the rest of the shown action (ResetStack(0,
  // 5), 0x56a109) and goes to step 8 (0x56a129). Through plan second 3 the baby looks at a matching sprite in the hand
  // even before it comes close enough for an offer (0x56a131-0x56a194). While the crying sound is 105 or 107 the plan
  // aims the head pitch at 20 (0x56a1cd), sets +0x8c, and where neither +0x8f nor the
  // stored action says 390 or 391 it keeps the rest of the shown action (0x56a215) and stores 390, or 391 at a
  // percent draw of 50 or more (0x56a21b-0x56a245). Otherwise a set +0x8c is cleared with the aim (0x56a273). Every 28
  // shell frames, while the stored action is not 347 (0x56a28f-0x56a2ab), an offer (field 0x5430) draws for a refusal
  // before comparing its concept with the cry's. A draw below 80, a mismatch and script state 24 or 3 keep the rest
  // of the shown action and store 347 (0x56a2b1-0x56a35a). Otherwise the plan stores 358 (0x56a369).
  //
  // Step 6 comes when the action has played. Its first time marks drama variable 3 (SetJustOccured, 0x56a392). Until
  // the plan has played 390 or 391 it plays again (0x56a3ca), and after that at a percent draw below 90 for action 347
  // or below 20 (0x56a3d2-0x56a42a), and otherwise the step succeeds. Step 8 rewards the baby, which the page leaves
  // out as for the other plans, and succeeds (0x56a471, 0x56a48b).
  6(goals, plan, page, goal, start) {
    if (start) Object.assign(plan, {aimed: false, marked: false, sobbed: false, sobbing: false, value: 358});
    const sob = action => action === 390 || action === 391;
    if (plan.step === 0) faceUserFirst(goals, plan, page);
    else if (plan.step === 4) {
      page.playScript(plan.value);
      plan.aimed = false;
      if (plan.value === 347 && page.layerLeft() < 1) page.requestSound(refusalSound(page.random));
      if (sob(plan.value)) plan.sobbed = true;
      plan.sobbing = sob(plan.value);
      plan.value = 358;
    } else if (plan.step === 5) {
      if (!page.crying()) {
        page.resetStack();
        goals.setupGoToStep(plan, 8);
        return;
      }
      const concept = page.cryConcept();
      if (plan.seconds <= 3 && concept >= 0) {
        const held = page.handToy();
        if (held && wantConcept(held) === concept) page.lookAtSprite(held);
      }
      if (page.cryingSound() === 105 || page.cryingSound() === 107) {
        page.aimCry(20);
        plan.aimed = true;
        if (!plan.sobbing && !sob(plan.value)) {
          page.resetStack();
          plan.value = percent(page) < 50 ? 390 : 391;
        }
      } else if (plan.aimed) {
        page.aimCry(0);
        plan.aimed = false;
      }
      if (page.frames() % 28 || plan.value === 347) return;
      const offered = page.offered();
      if (offered && percent(page) < 80 && (concept < 0 || wantConcept(offered) !== concept) &&
          [24, 3].includes(page.scriptState())) {
        page.resetStack();
        plan.value = 347;
      } else plan.value = 358;
    } else if (plan.step === 6) {
      if (!plan.marked) page.markCry();
      plan.marked = true;
      if (!plan.sobbed || percent(page) < (plan.value === 347 ? 90 : 20)) goals.setupGoToStep(plan, 4);
    } else if (plan.step === 8) goals.planSuccess();
  },
  // BabyPlanEmotional (0x56bed8) plays the entry's follow-up action through PlayScript3 in step 4, after the entry
  // action (0x56c08e), and step 8 succeeds (0x56c0d3-0x56c0ed, babyz/autonomous-play.md#fresh-entry). Each Execute
  // turns automatic talking off (0x56bf68-0x56bf72).
  10(goals, plan) {
    goals.free.talk = false;
    if (plan.step === 8) goals.planSuccess();
  },
  // BabyPlanEnterPlayscene (0x56c1d0) goes into the room in step 0 (babyz/travel.md#arriving). While the baby goes,
  // step 1 keeps its turn at the plan's draw as long as its rectangle's left edge lies left of the room
  // (0x56c498-0x56c4ce) and goes to step 4 once that edge lies more than the drawn inset inside the room
  // (0x56c4d1-0x56c514), and step 4 succeeds (0x56c55b-0x56c575). The arrival starts the way in (arrive), and
  // `arriving` makes step 1's tests. On a page that does not play the way in the baby is there when it is drawn.
  11(goals, plan, page) {
    if (plan.step === 1) {
      if (!page.arriving?.()) goals.setupGoToStep(plan, 4);
    } else if (plan.step === 4) goals.planSuccess();
  },
  // BabyPlanHighchair (0x56d6ae), BabyPlanInCrib (0x56e5d4) and BabyPlanSleep (0x575f73) start their state in step 0.
  // Plan 9 calls EatSprite1 only while the baby holds the same edible sprite.
  9(goals, plan, page, {sprite}) {
    if (plan.step === 0) {
      if (!page.holding(sprite) || !page.eatHeld(sprite)) goals.planFailure();
    } else if (plan.step === 4) goals.planSuccess();
  },
  // BabyPlanFoodFight (0x56cda5) starts state 18 on the food container at the landing.
  13(goals, plan, page, {sprite}) {
    if (plan.step === 0) {
      if (!page.foodFight(sprite)) goals.planFailure();
    } else if (plan.step === 4) finishWithTarget(goals, page);
  },
  // Plan 14 goes straight to the hand within 500 units. A more distant baby must
  // first release any toy and approach the food (0x56cfff-0x56d0ff).
  14(goals, plan, page, {sprite}) {
    if (plan.step === 0) {
      if (!page.inHand(sprite)) goals.planFailure();
      else if (page.toyDistance(sprite) < 500) goals.setupGoToStep(plan, 4);
      else {
        page.letGo();
        if (!page.locomoteToSprite(sprite, SUCKLE_WALK)) goals.planFailure();
      }
    } else if (plan.step === 4) {
      if (!page.inHand(sprite) || !page.feedOnFloor(sprite)) goals.planFailure();
    } else if (plan.step === 6) {
      // State 23 returns 1 for a long refusal, 2 to take the serving in hand.
      goals.setupGoToStep(plan, [12, 8, 36][page.feedingResult()]);
    } else if (plan.step === 8) {
      plan.resume = 12;
      page.feel(2, 25, {seconds: 3});
      if (!page.moveFromFood()) goals.setupGoToStep(plan, 12);
    } else if (plan.step === 9 && plan.stepSeconds > 5) {
      goals.setupGoToStep(plan, 12);
    } else if (plan.step === 36) page.takeFoodOnFloor();
    else if (plan.step === 12 || plan.step === 40) {
      // HandleRewarded with an empty partner (0x5cf0e8) draws for reinforcement
      // when the feeder is still there. The original learning routine is empty.
      if (page.inHand(sprite) || page.toyThere(sprite)) percent(page);
      goals.planSuccess();
    }
  },
  // State 25 handles feeding and the tray directly. An offered toy takes step 2 to 48 (0x56d9ad).
  // Step 49 watches the distance even after the hand lets go. Both the grab and a fumble return to step 0
  // (0x56e049-0x56e0b8). A toy removed from the page also ends the reach.
  15(goals, plan, page) {
    if (plan.step === 0) page.highchair();
    else if (plan.step === 2) {
      plan.toy = page.offered();
      goals.setupGoToStep(plan, 48);
    } else if (plan.step === 48) {
      goals.free.look = 0;
      page.reach(plan.toy);
      plan.cryDrawn = false;
    } else if (plan.step === 49) {
      if (!page.toyThere(plan.toy)) return goals.setupGoToStep(plan, 0);
      waitingForToy(plan, page, plan.toy, plan.stepSeconds);
      if (page.toyDistance(plan.toy) > 400 || plan.stepSeconds > 10) goals.setupGoToStep(plan, 0);
    } else if (plan.step === 50 || plan.step === 51) goals.setupGoToStep(plan, 0);
  },
  17(goals, plan, page) {
    if (plan.step === 0) page.inCrib();
  },
  // BabyPlanChangingTable (0x5696c9) calls ChangingTable0 in step 0, which enters state 3 (0x52bbc4). State 3 does not
  // end the step, so the plan stays there while the baby is on the table (babyz/clothing.md#the-changing-table).
  3(goals, plan, page) {
    if (plan.step === 0) page.changingTable();
  },
  // BabyPlanBathtub (0x568e7d) calls Bathtub1 in step 0, which enters state 2 (0x52bae8). State 2 does not end the step
  // either, so the plan stays there while the baby is in the tub (babyz/clothing.md#the-bath-on-the-pages).
  1(goals, plan, page) {
    if (plan.step === 0) page.bathtub();
  },
  // BabyPlanOnPillow calls OnPillow1 through slot +0x7f8, then succeeds after a quiet sit (VA 0x56f712, 0x56f771).
  22(goals, plan, page, goal) {
    if (plan.step === 0) page.onPillow(goal.sprite);
    else if (plan.step === 4) finishWithTarget(goals, page);
  },
  // BabyPlanSitOnCouch calls SitOnCouch0 to enter state 42 (VA 0x575e31, 0x52d0b8).
  // Like the changing table, the couch stays in step 0 until the hand lifts the baby.
  34(goals, plan, page) {
    if (plan.step === 0) page.sitOnCouch();
  },
  // BabyPlanSlideDownSlide enters state 44 through SlideDownSlide1, then succeeds after the landing
  // (VA 0x576187, 0x576199, 0x52d1b9). The slide goal has no target.
  36(goals, plan, page) {
    if (plan.step === 0) page.slideDownSlide();
    else if (plan.step === 4) goals.planSuccess();
  },
  35(goals, plan, page, goal) {
    // Step 4 rewards a nap on a pillow or a soft toy. Sleeping on the bare floor has no target (0x576031).
    if (plan.step === 0) page.sleep(goal.sleepy);
    else if (plan.step === 4) finishWithTarget(goals, page);
  },
  // BabyPlanInvestigateSprite (0x56e777). A toy can be learned on sight, after the
  // approach or after watching. Only step 20 learns the class and sends event 21.
  18(goals, plan, page, {sprite}, start) {
    if (!page.canInvestigate(sprite)) return goals.planFailure();
    // A suckleable bottle or dropper and a Spoon skip both the approach and the draw (0x56e827–0x56e89d).
    if (start && (sprite.dataset?.suckle !== undefined || sprite.dataset?.mouthBall || percent(page) < 30)) {
      return goals.setupGoToStep(plan, 20);
    }
    if (plan.step < 2 && page.toyAboveHorizon(sprite, 0)) {
      // Approach the floor point below a raised toy (0x5619d0-0x5619f0).
      // A walk cannot close a vertical gap larger than the watch's doubled reach.
      // The original tests 15 whole seconds for a mouse (0x56e968). The house
      // also ends a raised-toy attempt that has kept missing the watch.
      if (plan.seconds > 15) return goals.planFailure();
      if (page.reached(sprite, INVESTIGATE_WALK)) return goals.setupGoToStep(plan, 4);
      if (page.toyAboveHorizon(sprite, -2 * INVESTIGATE_WALK.reach)) return goals.planFailure();
    }
    if (plan.step === 0) {
      goals.free.look = 1;
      const approaching = sprite.rect ? page.goToSprite(sprite, INVESTIGATE_WALK)
                                      : page.locomoteToSprite(sprite, INVESTIGATE_WALK);
      if (!approaching) goals.planFailure();
    } else if (plan.step === 4) {
      // A rooted plant or a toy held by the cursor or another baby still gets
      // the watch. GetSpriteHoldingSprite1 tests any holder (0x56ea74–0x56eaa2).
      // The butterfly has size 10..20 (Flowers.toy, RVA 0x1599).
      if (percent(page) < 25 && (sprite.nonGrabbableFlyingSprite || page.toySize(sprite) < 100) &&
          !page.rootedToy(sprite) && !page.inHand(sprite) && !sprite.dataset?.babyHolder) {
        return goals.setupGoToStep(plan, 20);
      }
      plan.resume = 0;
      goals.free.look = 1;
      page.watch(sprite, percent(page) < 50 ? 49 : 51);
    } else if (plan.step === 5 && !page.reached(sprite, INVESTIGATE_WALK)) {
      goals.setupGoToStep(plan, 0);
    } else if (plan.step === 6) {
      // Both branches at 0x56eb99 go to step 20 (0x56ebf9, 0x56ec1b).
      percent(page);
      goals.setupGoToStep(plan, 20);
    } else if (plan.step === 20) {
      page.learnToy(sprite);
      finishWithTarget(goals, page);
    }
  },
  // BabyPlanLookAroundAtToys (0x56effe): the turn test of step 0 (faceUserFirst), then LookAroundAtToys1(2) in step 4
  // (0x56f114-0x56f11e), and step 8 succeeds (0x56f126-0x56f17d).
  19(goals, plan, page) {
    if (plan.step === 0) faceUserFirst(goals, plan, page);
    else if (plan.step === 4) page.lookAround(2);
    else if (plan.step === 8) goals.planSuccess();
  },
  // BabyPlanMetascript (0x56f43a) plays the action its goal stored through PlayScript3 in step 0, and step 4 succeeds
  // (0x56f519-0x56f570). The idle goal's token leaves clear the flag that would start in step 8 (0x56f47f), and the one
  // at +0x2c, so step 0 sets the look mode to 1 (0x56f4cc-0x56f4df).
  21(goals, plan, page, goal) {
    if (plan.step === 0) {
      // Pause sets +0x2c, leaving the ordinary look mode alone (0x547b5b).
      if (goal.id !== 19) goals.free.look = 1;
      page.playScript(plan.value);
    } else if (plan.step === 4) goals.planSuccess();
  },
  // BabyPlanPickUpSprite (0x56f854, babyz/autonomous-play.md#walking-toward-a-toy). Step 0 fails the plan without a
  // sprite. Otherwise it resets the locomotion variables (slot +0x858, 0x52d84a), sets byte 0x461c at a percent draw
  // below 10, with which state 27 first plays a sitting action, the angle tolerance at field 0x4614 to 32 and the
  // screen area at field 0x4618 to 2, and calls LocomoteToSprite1 with the sprite. The reset leaves the reach at 100.
  // Step 4 fails the plan without a sprite. Otherwise it turns the automatic look off, sets the step a resumed plan
  // starts from to step 0 and calls PickUpSprite3 (slot +0x800, babyz/toys.md#playing-with-the-toy), whose state ends
  // the step with status 3 for a baby that holds the toy and with status 4 otherwise. Step 8 rewards the pickup
  // before the goal draws what to do with the toy (0x56faa9). A page without pickup ends at step 4.
  23(goals, plan, page, goal) {
    // The recipient can leave on the way. A player can take the toy or add a block to a stack.
    if (goal.peer && !page.meeting(goal.peer)) return goals.planFailure();
    if ((goal.id === 21 || goal.peer) && !page.holding(goal.sprite) &&
        (!page.toyThere(goal.sprite) || page.inHand(goal.sprite) || goal.sprite.dataset?.blockStructure === "member")) {
      return goals.planFailure();
    }
    if (plan.step === 0) {
      if (!page.toyThere(goal.sprite, true)) goals.planFailure();
      else if (!page.locomoteToSprite(goal.sprite, {reach: 100, tolerance: 32, area: 2, sit: percent(page) < 10})) {
        goals.planFailure();
      }
    } else if (plan.step === 4) {
      if (!page.toyThere(goal.sprite)) goals.planFailure();
      else {
        goals.free.look = 0;
        plan.resume = 0;
        if (!page.pickUp(goal.sprite)) goals.planSuccess();
      }
    } else if (plan.step === 8) finishWithTarget(goals, page);
  },
  // BabyPlanHoardSprite (0x56e21e). Walk to the same point with each toy.
  // Step 1 checks the hand. Step 4 puts it down with the two-action drop.
  16(goals, plan, page, {sprite}) {
    if (plan.step === 0) {
      goals.free.look = 1;
      if (!page.locomoteToPoint(page.haulTo())) return goals.planFailure();
    } else if (plan.step === 1 && page.heldSprite() !== sprite) return goals.planFailure();
    else if (plan.step === 4) {
      goals.free.look = 1;
      plan.resume = 0;
      if (page.heldSprite() !== sprite || !page.drop(false)) return goals.planFailure();
    } else if (plan.step === 8) return finishWithTarget(goals, page);
    // On a running step the baby may say the toy's name (0x56e3ba-0x56e4d8).
    if (plan.step % 4 === 1) nameTarget(page, sprite);
  },
  // BabyPlanDropSprite (0x56bb12, babyz/toys.md#playing-with-the-toy), the plan of goal 6. Step 0 sets byte 0x760c and
  // calls DropSprite1 with no target (slot +0x7c8, 0x52bda3), whose state 15 ends the step with status 3. Step 4
  // rewards the baby, which the page leaves out as for the other plans, and succeeds. On a page that does not play
  // the drop, and for a baby that holds nothing, the baby lets go and the plan succeeds in step 0.
  8(goals, plan, page) {
    if (plan.step === 0) {
      if (!page.drop()) {
        page.letGo();
        goals.planSuccess();
      }
    } else if (plan.step === 4) goals.planSuccess();
  },
  // BabyPlanPlayWithHeldSprite (0x572390, babyz/toys.md#playing-with-the-toy). Its first Execute draws a percent: from
  // 30 on it goes to step 4 at once. Below 30 it draws a point of the room, x by rand2 from 100 inside the shell's left
  // edge to 100 inside its right one and y by rand2 from 25 below the horizon there to 100 above the shell's bottom,
  // and step 0, which runs in the same call, resets the locomotion variables and goes to it with LocomoteToPoint2
  // (slot +0x7e8) and the turns from -64 to 64 as its range (0x5724dc-0x572520). State 33 fails that step for a baby
  // that holds a sprite and cannot crawl, unless the point is already within its reach (walkOn).
  // Step 4 turns the automatic look on in mode 1 and plays the metascript its goal chose with the toy through
  // PlayScript3 (0x572555-0x572569). While a step runs, a baby that no longer holds the toy fails the plan
  // (AmIAttachedToSprite1, slot +0x474). When the metascript has played, step 6 plays it again at a percent draw
  // below 30 while the plan has run less than 15 seconds. Step 8 rewards the play (0x5725fb) and
  // succeeds. A page that cannot walk goes on to step 4 from step 0.
  27(goals, plan, page, goal, start) {
    if (start) {
      // A gift has value 1 at +0x28, copied to plan +0x2c. The baby still takes
      // the draw but plays where it picked up the toy (0x54b179, 0x5723ff).
      if (percent(page) >= 30 || goal.action) {
        goals.setupGoToStep(plan, 4);
        return;
      }
      plan.point = page.drawPlayPoint();
    }
    if (plan.step === 0) {
      if (!page.locomoteToPoint(plan.point, {low: -64, high: 64})) goals.setupGoToStep(plan, 4);
    } else if (plan.step === 4) {
      goals.free.look = 1;
      page.playScript(plan.value);
    } else if (plan.step === 6) {
      if (plan.seconds < 15 && percent(page) < 30) goals.setupGoToStep(plan, 4);
    } else if (plan.step === 8) finishWithTarget(goals, page);
    else if (plan.step % 4 === 1 && !page.holding(goal.sprite)) goals.planFailure();
  },
  // BabyPlanThrowSpriteAtSprite (0x57885d, babyz/toys.md#throwing-the-toy). Its first Execute goes to step 36 for a
  // plan with a value (+0x28), the baby hit by the throw (0x5788cd-0x5788f0), and to
  // step 4 at once for a plan without a sprite to throw at (0x5788fd-0x57892c), and every Execute that goes to neither
  // turns automatic talking and the automatic look off (slots +0x524 and +0x514, 0x578945, 0x578955). Step 0 goes to
  // step 4 for a baby turned above 0, to the left, with a target whose draw point lies left of its own, or turned below
  // 0 with one right of it (0x5789cb-0x578a27). Otherwise it resets the locomotion variables and turns the baby in
  // place in locomotion mode 11, with the turns from 10 to 30 for a target on the left and from -30 to -10 for one on
  // the right as its range (0x578a37-0x578a9c). The cursor and a playmate share this turn, which state 33
  // fails for a baby that holds a sprite and cannot crawl. A page without the spins fails the plan there at once.
  // Step 4 fails the plan for a baby that holds nothing, and otherwise keeps the held sprite and
  // calls ThrowHeldSpriteAtSprite1 with the target (slot +0x834, 0x578ab3-0x578b82), whose state 48 throws the toy and
  // ends the step with status 3 when its actions have played (throwHeld). Step 6 goes to step 16 at a percent draw
  // below 50 for a plan without a target (0x578e09-0x578e5f). Step 8 watches the thrown toy with WaitAndWatchSprite2
  // and the sitting action (0x578e6c-0x578e98), and step 10 goes to step 16 for a plan without a target
  // (0x579135-0x57916a). Step 12 gives the baby emotion 0 of strength 100 for 42 updates at priority 75, on a page that
  // gives the plans the emotions (feel), and plays metascript 65 through PlayScript3 (0x579177-0x5792bb). The plan does
  // not keep that emotion for its CleanUp. Step 16 rewards the baby for the goal's sprite
  // and succeeds (0x5792c6-0x579329). A throw chosen for a particular peer sets the flag at +0x2c,
  // draws an emotion in step 4 and remembers a hit in step 5. Step 8, for a toy of type 28, clears the plan's
  // sprites and prints the goals (GoalManager::PrintOutGoals, slot +0x28). On a page that does not play the throw the
  // baby lets go and the plan succeeds in step 4.
  41(goals, plan, page, goal, start) {
    if (start && plan.value) return goals.setupGoToStep(plan, 36);
    if (goal.peer && plan.step < 5 && !page.meeting(goal.peer)) return goals.planFailure();
    if (start && !plan.target) {
      goals.setupGoToStep(plan, 4);
      return;
    }
    goals.free.talk = false;
    goals.free.look = 0;
    if (plan.step === 0) {
      const left = page.throwLeft(plan.target), turn = page.turn();
      if (left === null) plan.target = null;
      if (!plan.target || turn > 0 && left || turn < 0 && !left) goals.setupGoToStep(plan, 4);
      else if (!page.locomoteToCursor(left ? 10 : -30, left ? 30 : -10)) goals.planFailure();
    } else if (plan.step === 4) {
      plan.held = page.heldSprite();
      if (!plan.held) goals.planFailure();
      else if (!page.throwHeld(plan.target)) {
        page.letGo();
        goals.planSuccess();
      } else if (goal.peer) {
        // Emotion 5 stays until CleanUp (0x578b8b–0x578c45, 0x579786–0x57979e).
        plan.emotion = page.feel(5, rand2(1, 50, page.random));
      }
    } else if (plan.step === 5 && goal.peer && !plan.marked) {
      plan.marked = page.recordThrowHit(goal.peer);
    } else if (plan.step === 6) {
      if (!plan.target && percent(page) < 50) goals.setupGoToStep(plan, 16);
    } else if (plan.step === 8) page.watch(plan.held);
    else if (plan.step === 10) {
      if (!plan.target) goals.setupGoToStep(plan, 16);
    } else if (plan.step === 12) {
      page.feel?.(0, 100, {seconds: 3});
      page.playScript(65);
    } else if (plan.step === 16) finishWithTarget(goals, page);
    else if (plan.step === 36) page.reactToThrow(goal.sprite, goal.peer);
    else if (plan.step === 40) finishWithTarget(goals, page);
  },
  // BabyPlanBringSpriteToSprite (0x568ff6, babyz/toys.md#bringing-the-toy-to-the-hand). Every Execute turns automatic
  // talking off and sets the look mode to 1 (slots +0x524 and +0x514, 0x569042, 0x569052). Step 0 keeps the held
  // sprite, resets the locomotion variables, sets the angle tolerance to 50 and the reach to 200 and calls
  // LocomoteToSprite1 with the cursor or the other baby (0x569086-0x569223). Step 1 fails the plan when the toy is
  // lost (0x569258). Step 2 can invite the other baby to play before the drop. Step 8 clears byte 0x760c
  // and calls DropSprite1(0) (0x569422-0x569433), whose state 15 then pushes PickFrom2(37, 588): the baby puts the toy
  // down, and the hand does not take it. Step 10 goes to step 36 for a target that is not a baby (0x569455-0x56947b),
  // step 36 watches the toy with WaitAndWatchSprite2 and the sitting action (0x569559-0x56956c), step 38 goes to step
  // 16 (0x569574-0x56958e), and step 16 rewards the baby for the toy and succeeds (0x5694e7-0x56953e).
  // Both recipients can hear the toy's name. IsBaby skips only event 26 (0x569316 branches to the
  // step 4 request at 0x569348). A tug can take the toy away before a repeat or the drop.
  2(goals, plan, page, {peer}) {
    goals.free.talk = false;
    goals.free.look = 1;
    const other = peer && page.meeting(peer);
    if ((peer && !other) || (plan.step < 8 && !page.heldSprite())) return goals.planFailure();
    if (plan.step === 0) {
      plan.held = page.heldSprite();
      plan.listening = page.spriteWord(plan.held);
      const options = {reach: 200, tolerance: 50};
      if (!(peer ? page.goToSprite(other, options) : page.locomoteToHand(options))) goals.planFailure();
    } else if (plan.step === 1) {
      if (plan.listening && percent(page) < 1) page.reply(plan.listening, plan.listening.actions[0]);
    } else if (plan.step === 2) {
      if (!plan.listening || percent(page) >= 80) return goals.setupGoToStep(plan, 8);
      if (peer) page.offerGift(peer, plan.held);
      goals.setupGoToStep(plan, 4);
    } else if (plan.step === 4) {
      page.reply(plan.listening, plan.listening.actions[0]);
      page.watch(plan.target);
    } else if (plan.step === 6) {
      if (percent(page) < 75) return goals.setupGoToStep(plan, 4);
    } else if (plan.step === 8) {
      if (!page.drop(false)) {
        page.letGo();
        goals.planSuccess();
      }
    } else if (plan.step === 10) {
      if (!peer) goals.setupGoToStep(plan, 36);
    } else if (plan.step === 12) page.greet(peer, 667);
    else if (plan.step === 36) page.watch(plan.held);
    else if (plan.step === 38) goals.setupGoToStep(plan, 16);
    else if (plan.step === 16) finishWithTarget(goals, page);  // HandleRewarded, 0x5694e7.
  },
  // BabyPlanChaseSprite (0x56986c, babyz/autonomous-play.md#chasing-a-flying-sprite). Goal 4 selects plan 4
  // for a baby at stage 0 in skill 0 or a target that does not fly (0x543d2a-0x543da8). A chase ends
  // when its target disappears or goes into a container (IsSpriteInContainer1, 0x569a6b).
  4(goals, plan, page, goal) {
    goals.free.talk = false;
    goals.free.look = 1;
    const sprite = goal.sprite;
    if (!sprite.rect) {
      goals.planFailure();
      return;
    }
    if (plan.step === 0) {
      // ResetLocomoteVariables0 leaves reach 100. Angle tolerance 32 and byte 0x461f require a first walk
      // even if the target is already close enough (0x5698f3-0x569925, 0x562bb8-0x562bcc).
      if (!page.goToSprite(sprite, {reach: 100, tolerance: 32, walkFirst: true})) goals.planFailure();
    } else if (plan.step === 4) page.watch(sprite);
    // While watching, go after the sprite again at LESS than 200. At 200 or more finish the action and
    // watch again (0x569976-0x5699c4).
    else if (plan.step === 5 && page.toyDistance(sprite) < 200) goals.setupGoToStep(plan, 0);
    else if (plan.step === 6) goals.setupGoToStep(plan, 4);
    else if (plan.step === 8) finishWithTarget(goals, page);
    else if (plan.step % 4 === 1) {
      // After 15 seconds a draw on every 14th update can end the chase before the word draw.
      if (plan.seconds >= 15 && page.frames() % 14 === 0 && percent(page) < 5) finishWithTarget(goals, page);
      else nameTarget(page, sprite);
    }
  },
  // BabyPlanSwatSprite (0x576c4e, babyz/autonomous-play.md#walking-toward-a-toy). Its first Execute draws rand2(30, 50)
  // for the seconds it may take. Step 0 fails the plan for a toy whose draw point lies less than 100 pixels below the
  // horizon at that point. Otherwise it resets the locomotion variables, sets the angle tolerance to 32 and the reach
  // at field 0x4608 to two thirds of field 0x46b0, 86, and calls LocomoteToSprite1 with the toy. While the baby goes
  // there, step 1 fails the plan for a toy whose location lies above the baby's, succeeds once the plan has run longer
  // than the drawn seconds, and otherwise draws for a word about the toy. Step 4 sets the step a resumed plan
  // starts from to step 0 and calls SwatSprite1
  // (slot +0x830, babyz/toys.md#playing-with-the-toy), whose state swats until the plan ends. While it does, step 5
  // goes back to step 0 once the toy lies more than field 0x46b0, 130 pixels, from the baby, draw point to draw point
  // (GetDistanceToSprite1, slot +0x41c), and the running phase of every step makes step 1's test of the seconds and
  // its draw. Step 6 goes back to step 4, and step 8 rewards the baby and succeeds. On a
  // page that does not play the swat the plan succeeds in step 4.
  38(goals, plan, page, goal, start) {
    if (butterflyGone(goal.sprite)) return goals.planFailure();
    if (start) plan.value = rand2(30, 50, page.random);
    if (plan.step === 0) {
      if (!page.toyThere(goal.sprite, true) || page.toyAboveHorizon(goal.sprite, 100) ||
          !page.locomoteToSprite(goal.sprite, {reach: 86, tolerance: 32, area: 1, sit: false})) goals.planFailure();
      return;
    }
    if (plan.step === 4) {
      if (goal.playmateToy && !page.toyThere(goal.sprite)) return goals.planFailure();
      plan.resume = 0;
      if (!page.swat(goal.sprite)) goals.planSuccess();
      return;
    }
    if (plan.step === 6) goals.setupGoToStep(plan, 4);
    else if (plan.step === 8) finishWithTarget(goals, page);
    else if (plan.step === 1 && page.toyAbove(goal.sprite)) goals.planFailure();
    else if (plan.step === 5 && page.toyThere(goal.sprite) && page.toyDistance(goal.sprite) > 130) {
      goals.setupGoToStep(plan, 0);
    } else if (plan.step === 1 || plan.step === 5) {
      if (plan.seconds > plan.value) finishWithTarget(goals, page);
      else nameTarget(page, goal.sprite);
    }
  },
  // BabyPlanPoop (0x572777, jump table at 0x57322a, babyz/autonomous-play.md#poop-on-the-pages). Each Execute turns
  // automatic talking off and sets the look mode to 1 (slots +0x524 and +0x514). Step 0 tests the turn (faceUserFirst)
  // and goes to step 4. An offered sprite at +0x5430 requests sound type PickFrom4(6, 13, 13, 8) and plays
  // metascript 347 through PlayScript3 (0x5729ce-0x572a3d). Otherwise it plays 360 (0x572a78). Step 5
  // fails the plan for a baby without a diaper (0x572a83-0x572aad). When the metascript has played, step 6 goes to step
  // 16 at percentChance(3), and plays it again while the plan has run less than 3 seconds or at percentChance(50)
  // (0x572ab7-0x572b43). Otherwise SetDiaperStatus(1) dirties the diaper (slot +0x164, 0x572b52), and at
  // percentChance(75) the plan draws rand2(3, 8) for an emotion and goes to step 12 (0x572b58-0x572cf6). Else the
  // step succeeds, and step 8 plays metascript 661 (0x572d33), during which step 9 draws rand2(3, 8) for an emotion 30
  // updates into the step (0x572d3e-0x572d7e). Step 12 plays metascript 362 (0x572f6f), sets the word the baby wants
  // to say to concept 33 (slot +0x614) and the talk wait at +0x78 to 42 (0x572f8a), and step 13 counts the wait down
  // and, once it is below 1, asks for that word (slot +0x5a8) and draws a wait of rand2(5, 7) x 14 (0x5730c8-0x57310c).
  // Step 16 succeeds with an empty target (0x573111-0x573173).
  //
  // The plan's first Execute gives the baby emotion 9 at strength 50 (0x572835), which the two draws replace with
  // emotion 0 at strength 100 for as many seconds (0x572b99-0x572c0f, 0x572d73-0x572dea).
  28(goals, plan, page, goal, start) {
    const relief = () => {
      page.unfeel?.(plan.emotion);
      const seconds = rand2(3, 8, page.random);
      page.feel?.(0, 100, {seconds});
    };
    if (start) plan.emotion = page.feel?.(9, 50) ?? null;
    goals.free.talk = false;
    goals.free.look = 1;
    if (plan.step === 0) faceUserFirst(goals, plan, page);
    else if (plan.step === 4) {
      if (page.offered() && page.hasRefusal()) {
        page.requestSound([108, 361, 361, 109][(page.random() >> 2) % 4]);
        page.playScript(347);
      } else page.playScript(360);
    } else if (plan.step === 5) {
      if (page.diaper() === 2) goals.planFailure();
    } else if (plan.step === 6) {
      if (percent(page) < 3) goals.setupGoToStep(plan, 16);
      else if (plan.seconds < 3 || percent(page) < 50) goals.setupGoToStep(plan, 4);
      else {
        page.soil();
        if (percent(page) < 75) {
          relief();
          goals.setupGoToStep(plan, 12);
        }
      }
    } else if (plan.step === 8) page.playScript(661);
    else if (plan.step === 9) {
      if (page.frames() - plan.stepStart === 30) relief();
    } else if (plan.step === 12) {
      page.playScript(362);
      page.wantWord(33);
      plan.talkWait = 42;
      plan.listening = page.diaperWord();
    } else if (plan.step === 13) {
      if (--plan.talkWait < 1) {
        if (plan.listening) page.reply(plan.listening, -1);
        plan.talkWait = rand2(5, 7, page.random) * 14;
      }
    } else if (plan.step === 16) goals.planSuccess();
  },
  // BabyPlanReachOutForCursorHeldSprite (0x5732d6): step 0 turns the automatic look off (0x5733d1-0x5733db) and calls
  // ReachOutForCursorHeldSprite1 (0x573529), and step 1 fails the plan after more than 10 seconds since it started
  // (0x573796) or for a toy out of reach. Before that test, once the plan has run more than 7 seconds, step 1 draws
  // once for a cry, as byte 0x8c of the plan token, which step 0 clears, records (0x57353e-0x573561): a toy with a word
  // concept starts a cry about it at a percentChance(50) when it comforts the baby, and otherwise at a
  // percentChance(20) (IsThisSpriteComforting, slot +0x9d0, SetCryingStage at 0x57362f). A butterfly has concept
  // 101. A failed draw or no concept takes percentChance(50) for rand2(2, 4), else
  // rand2(3, 10), the seconds of emotion 2 about the toy (0x57363a-0x5736f2). Step 0 gives the baby emotion 4 about it
  // (0x57343d), for as long as the plan runs (babyz/live-drawing.md#the-emotions). A baby that isn't crying can
  // request a sound before the reach (0x5734c6-0x573508).
  29(goals, plan, page, goal) {
    if (goal.id === 4 && !goal.sprite.rect) {
      goals.planFailure();
      return;
    }
    if (plan.step === 0) {
      goals.free.look = 0;
      plan.emotion = page.feel?.(4, 50, {about: goal.sprite}) ?? null;
      if (page.hasVoice?.() && !page.crying() && percent(page) < 50) {
        page.requestSound([23, 111][(page.random() >> 2) % 2]);
      }
      page.reach(goal.sprite);
      plan.cryDrawn = false;
    } else if (plan.step === 1) {
      waitingForToy(plan, page, goal.sprite, plan.seconds);
      if (page.reachFails(goal.sprite, plan.seconds)) goals.planFailure();
    } else if (plan.step === 4) {
      // A completed grab takes step 4, HandleRewarded then PlanSuccess (0x573817-0x57387a).
      finishWithTarget(goals, page);
    }
  },
  // BabyPlanSuckleSprite (0x5762d3, jump table at 0x576ba5, babyz/illness.md#the-medicine-on-the-pages), the plan of
  // goal 34. Its first Execute sends a sprite whose medicine adjective, 16, is above 0 to step 36 for a baby whose
  // value 3 is 0 or whose value 4 is above 50 (0x576342-0x5763c8). Step 0 lets the baby's sprite go (DetachSprites(-1,
  // 666), 0x576447-0x576456), resets the locomotion variables, sets the angle tolerance to 64 and the range of turns
  // to -64 to 64 and calls LocomoteToSprite1 with the sprite (0x57645c-0x5764a6). Step 4 turns the automatic look off
  // and watches the sprite with WaitAndWatchSprite2 and action 2 (0x5764b1-0x5764d8). While it plays, step 5 fails the
  // plan once the cursor no longer holds the sprite (IsSpriteBeingHeldByCursor1, slot +0x438, 0x5764e3-0x57651b),
  // goes back to step 0 once the step has run 5 seconds while the sprite lies out of the walk's reach, which the test
  // doubles (IsLocomotionTargetReached(sprite, 1), 0x576557-0x5765a1), and goes on to step 8 once the sprite's
  // measuring ball lies closer than 20 to the suckle ball (GetToyDistFromChrzMouth, 0x5765dd-0x5765fe) while the
  // script state is 24 and the other baby is not suckling (0x576607-0x57668a). Step 6 watches again
  // (0x5766cb-0x5766e5). Step 8 makes a resumed plan start from step 0 and calls SuckleSprite1
  // (slot +0x82c, 0x576721-0x57675e), whose state 46
  // ends the step (suckleSprite). Step 12 draws for reinforcement and succeeds (0x576769-0x5767c0).
  // Step 36, the refusal, asks for sound PickFrom4(6, 21, 1, 8) and plays action 347
  // with the sprite through PlayScript3 (0x5767fc-0x576844), and step 38 goes on to step 12 (0x57684f-0x576869).
  // Every running step checks for a target put inside a container (0x576943-0x576996).
  37(goals, plan, page, goal, start) {
    const sprite = goal.sprite;
    if (plan.step % 4 === 1 && !page.inHand(sprite) && !sprite.dataset.babyHolder &&
        (sprite.dataset.chairSlot !== undefined || sprite.dataset.chestSlot !== undefined || sprite.dataset.cribX !== undefined ||
         sprite.dataset.shelfSlot !== undefined || sprite.closest?.('[display="none"]') || sprite.isConnected === false)) {
      return goals.planFailure();
    }
    if (start && Number(sprite.dataset.medicine) > 0 && (page.brain(3) === 0 || page.brain(4) > 50)) {
      goals.setupGoToStep(plan, 36);
      return;
    }
    if (plan.step === 0) {
      page.letGo();
      if (!page.locomoteToSprite(sprite, SUCKLE_WALK)) goals.planFailure();
    } else if (plan.step === 4) {
      goals.free.look = 0;
      page.watch(sprite, 2);
    } else if (plan.step === 5) {
      if (!page.inHand(sprite)) goals.planFailure();
      else if (plan.stepSeconds >= 5 && !page.reached(sprite, SUCKLE_WALK)) goals.setupGoToStep(plan, 0);
      else if (page.mouthDistance(sprite) < 20 && page.scriptState() === 24 && !page.peerSuckling?.()) {
        goals.setupGoToStep(plan, 8);
      }
    } else if (plan.step === 6) goals.setupGoToStep(plan, 4);
    else if (plan.step === 8) {
      plan.resume = 0;
      if (!page.suckleSprite(sprite)) goals.planFailure();
    } else if (plan.step === 12) finishWithTarget(goals, page);
    else if (plan.step === 36) {
      page.requestSound(refusalSound(page.random));
      page.playScript(347);
    } else if (plan.step === 38) goals.setupGoToStep(plan, 12);
  },
  // BabyPlanReactToClothing (0x573d0a, jump table at 0x5749b1, babyz/clothing.md#the-reaction-on-the-pages). Its first
  // Execute marks drama variable 6 (0x573d76) and takes one of the area's sprites of toy type 26 at random, the
  // Clothes Closet's mirror. Each Execute turns automatic talking off and sets the look mode to 1 (0x5740bd, 0x5740cd).
  // Step 0 gives the baby emotion 4 at strength rand2(20, 100), asks for a sound and plays metascript 479
  // (0x574101-0x57423d), and while that plays step 1 asks for a sound again at percentChance(3) for a baby that does
  // not cry (0x574248-0x57428f). Step 2 looks forward and goes to step 16 without a mirror, for one more than 900
  // pixels away, draw point to draw point, or at percentChance(50) (0x57429a-0x574331). Otherwise it takes the emotion
  // away. Step 4 goes to a point 400 left of the mirror and step 8 to the mirror (goToMirror). Step 12 gives the
  // emotion again, asks for a sound and plays metascript 480 in front of the mirror (0x574629-0x574865, admire), and
  // step 14 does it again while the steps from 12 on have run less than 5 seconds or at percentChance(75)
  // (0x574870-0x5748b5). Step 16 rewards the baby, which the page leaves out as for the other plans, and succeeds
  // (0x5748bf-0x574922).
  30(goals, plan, page, goal, start) {
    const delight = () => {
      plan.emotion = page.feel?.(4, rand2(20, 100, page.random)) ?? null;
      page.clothesSound();
    };
    if (start) {
      page.markClothed();
      if (page.mirror()) page.random();
    }
    goals.free.talk = false;
    goals.free.look = 1;
    if (plan.step === 0) {
      delight();
      page.playScript(479);
    } else if (plan.step === 1) {
      if (!page.crying() && percent(page) < 3) page.clothesSound();
    } else if (plan.step === 2) {
      page.lookForward();
      if (!page.mirror() || page.mirrorDistance() > 900 || percent(page) < 50) goals.setupGoToStep(plan, 16);
      else page.unfeel?.(plan.emotion);
    } else if (plan.step === 4 || plan.step === 8) {
      if (!page.goToMirror(plan.step === 8)) goals.planFailure();
    } else if (plan.step === 12) {
      delight();
      page.admire();
    } else if (plan.step === 14) {
      if (plan.stepSeconds < 5 || percent(page) < 75) goals.setupGoToStep(plan, 12);
    } else if (plan.step === 16) goals.planSuccess();
  },
  // BabyPlanDanceSingOrListen (0x56a592, jump table at 0x56b99f, babyz/autonomous-play.md#reacting-to-music), the plan
  // of goal 27, whose sprite is the Record Player. Its first Execute clears the emotion it keeps at +0x50 and its bytes
  // +0x8c to +0x90 (0x56a5df-0x56a624): `sung` is byte 0x8e, `lullaby` 0x8d, `along` 0x8f and `dances` 0x90. Each
  // Execute turns automatic talking off and sets the look mode to 1 (slots +0x524 and +0x514, 0x56a635, 0x56a645). Step
  // 0 first answers a cry for the player or a matching want (0x56a685-0x56a719).
  // It resets the locomotion variables, sets the reach at field 0x4608 to 200
  // and sets byte 0x4629 to skip the wait under a raised target. It goes to the Record Player with
  // LocomoteToSprite1 (0x56a727-0x56a75f). While the baby goes, step 1 asks once at
  // a percent draw below 5 for sound PickFrom3(23, 23, 111) and gives the baby emotion 0 about the player at strength
  // 100 for 42 updates (0x56a76a-0x56a89c). Step 2 takes the music style of the record on the player (GetMusicStyle,
  // VA 0x63bfcf): the baby dances to styles 0 and 1 and may sing along to style 1, which field +0x28 (`value`) keeps.
  // A lullaby, style 2, makes the baby sleepy: energy 10 at a percent draw below 50 for energy below 50, and else at
  // one below 10 (0x56a8a1-0x56aa7c). A baby that dances and does not cry goes on to step 8, and any other to step 44
  // (0x56aa8b-0x56aac4). Step 4 is never reached.
  //
  // Step 8 plays dance 382 or 663 with the player as the interactor (PlayScript3, 0x56ac78). Step 10 tries each
  // eligible baby in turn at 30% (0x56ace1-0x56adee). Step 12 watches the first chosen baby for one sitting
  // action. Step 14 repeats that watch at 75% or returns to the solo dance (0x56b0be-0x56b2c9).
  // Step 44 sets the step a resumed plan starts from to step 0 and plays
  // metascript 65 for a crying baby at a percent draw below 20, and 387, the listening, otherwise, and step 46 plays it
  // again (0x56b385-0x56b410). While steps 8 and 44 run the baby sings at a percent draw below 6 while it sings along,
  // 2 while it dances and 1 while it listens: sound 24 at a percent draw below 20, else 25 at one below 7, else 109 at
  // one below 7, and else 379. A percent draw below 2 then replaces the plan's emotion with one that stays, emotion 10
  // after a lullaby and 0 otherwise, at strength rand2(10, 100), and sets byte 0x8f at a percent draw below 50 for a
  // song to sing along to and clears it otherwise (0x56b4a3-0x56b86c). In the running phase of every step but 16, every
  // 14 shell updates, a song that no longer plays sends the plan to step 16 (GetPlaying, slot +0x3f4,
  // 0x56b872-0x56b91c), which plays GetNearestActionForCorePose(0) and watches the player (WaitAndWatchSprite2, slot
  // +0x840, 0x56b2d1-0x56b315). Step 20 rewards the baby and
  // succeeds (0x56b363, 0x56b37d). The running phase first fails the plan for a player in a container
  // (IsSpriteInContainer1, slot +0x460, 0x56b478–0x56b49b), even while watching it after a song.
  7(goals, plan, page, goal, start) {
    if (start) Object.assign(plan, {emotion: null, sung: false, lullaby: false, along: false, dances: false, value: 0});
    goals.free.talk = false;
    goals.free.look = 1;
    const player = goal.sprite;
    if (plan.step === 0) {
      page.gotConcept(player.concept);
      if (!page.goToSprite(player, {reach: 200, tolerance: 128, waitBelow: false})) goals.planFailure();
      return;
    }
    if (plan.step === 1) soundOnTheWay(plan, page, player);
    else if (plan.step === 2) {
      const style = player.style();
      plan.dances = style === 0 || style === 1;
      plan.value = Number(style === 1);
      if (style === 2) {
        plan.lullaby = true;
        if ((page.energy() < 50 && percent(page) < 50) || percent(page) < 10) page.setEnergy(10);
      }
      goals.setupGoToStep(plan, plan.dances && !page.crying() ? 8 : 44);
      return;
    } else if (plan.step === 8) {
      plan.paired = false;
      plan.target = null;
      page.playScript(page.disco?.(player) ? 663 : 382, drawPoint(player.rect));
    } else if (plan.step === 10) {
      plan.target = page.dancePartners?.().find(() => percent(page) < 30) ?? null;
      return goals.setupGoToStep(plan, plan.target ? 12 : 8);
    } else if (plan.step === 12) {
      plan.resume = 8;
      plan.paired = true;
      if (page.watch(plan.target) === false) return goals.setupGoToStep(plan, 8);
      page.unfeel?.(plan.emotion);
      const strength = rand2(10, 100, page.random);
      plan.emotion = page.feel?.(4, strength, {about: plan.target}) ?? null;
    } else if (plan.step === 14) return goals.setupGoToStep(plan, percent(page) < 75 ? 12 : 8);
    else if (plan.step === 46) return goals.setupGoToStep(plan, 44);
    else if (plan.step === 16) page.watch(player);
    else if (plan.step === 20) {
      finishWithTarget(goals, page);
      return;
    } else if (plan.step === 44) {
      plan.resume = 0;
      page.playScript(percent(page) < 20 && page.crying() ? 65 : 387, drawPoint(player.rect));
    }
    if (plan.step % 4 !== 1) return;
    if (player.inContainer?.()) return goals.planFailure();
    if (plan.step === 9 || plan.step === 45) {
      if (percent(page) < (plan.dances ? (plan.along ? 6 : 2) : 1)) {
        page.requestSound(percent(page) < 20 ? 24 : percent(page) < 7 ? 25 : percent(page) < 7 ? 109 : 379);
      }
      if (percent(page) < 2) {
        page.unfeel?.(plan.emotion);
        const strength = rand2(10, 100, page.random);
        plan.emotion = page.feel?.(plan.lullaby ? 10 : 0, strength, {about: player}) ?? null;
        plan.along = percent(page) < (plan.value ? 50 : 0);
      }
    }
    if (plan.step !== 17 && page.frames() % 14 === 0 && !player.playing()) {
      goals.setupGoToStep(plan, 16);
    }
  },
  // BabyPlanPictureBook (0x56fc4a). The filter clears the parameter at 0x548046, so step 0 walks to the
  // book. Step 4 starts state 37. If the baby faces away from the pictures, the book moves out of range
  // or someone picks it up, step 36 watches it once before finishing (0x570066-0x5700e3, 0x570158-0x5701a6).
  24(goals, plan, page, goal, start) {
    const book = goal.sprite;
    goals.free.look = 0;
    goals.free.talk = false;
    if (!page.toyThere(book)) {
      goals.planFailure();
      return;
    }
    if (start) plan.sung = false;
    if (start && page.landedAt?.(book)) goals.setupGoToStep(plan, 4);
    else if (plan.step === 0) {
      // Only the approach answers a cry or an ordinary want for a book (0x56fd46-0x56fdc0).
      page.gotConcept(toyConcept(book));
      if (!page.locomoteToSprite(book, {reach: 200, tolerance: 128, area: 1, sit: false, waitBelow: false})) goals.planFailure();
    } else if (plan.step === 1) soundOnTheWay(plan, page, book);
    else if (plan.step === 4) page.readBook(book);
    else if (plan.step === 5 && (page.inHand(book) || !page.facingBook(book))) goals.setupGoToStep(plan, 36);
    else if (plan.step === 8) finishWithTarget(goals, page);
    else if (plan.step === 36) page.watch(book);
    else if (plan.step === 38) goals.setupGoToStep(plan, 8);
  },
  // BabyPlanPlayMusic (0x57167f, its steps by the byte at 0x5722bb of the counter into the table at 0x57228b,
  // babyz/autonomous-play.md#playing-music), the plan of goal 22, whose sprite is the instrument that sent the event.
  // Step 0 goes to step 12 at once for a baby that holds the instrument or keeps it at field 0x47b8
  // (0x57170b-0x571778), as while finishing a landing at the instrument (toyDrop).
  // Another baby with goal 22 and this instrument as its interactor leads to step 68 (0x57177d-0x571a1c).
  // Otherwise the baby heads beside the instrument while looking at it (goToInstrument, 0x571a86-0x571c27).
  // Step 4 fails the plan for an
  // instrument whose draw point lies less than 100 pixels below the horizon (0x571c8f-0x571d21), and otherwise resets
  // the locomotion variables and goes to the instrument in locomotion mode 4 with an angle tolerance of 32 and a reach
  // of two thirds of field 0x46b0, 86 (0x571d31-0x571d88). While the baby goes, step 5 fails the plan for a baby whose
  // draw point lies below the instrument's (0x571dab-0x571ded). Step 6, at the instrument, goes on to step 8, the
  // dock, for the Drum, toy type 25, and for any other instrument to step 12 for a baby turned at most 32 either way
  // (GetSpriteRotation1, slot +0x47c) whose draw rectangle's bottom lies at most 10 pixels below the instrument's, and
  // to step 16 otherwise (0x571e12-0x571ef4). Step 8 fails the plan for a drum that something holds and otherwise
  // docks to it (DockToDrum1, slot +0x7c4, 0x571f01-0x571f5d).
  // Step 12 plays the instrument (PlayMusic2, slot +0x810, 0x571f68-0x571f8a, playMusic). Step 16 rewards the baby
  // and succeeds (0x571f95-0x571ff8). A step that succeeds goes on
  // to the next and one that fails fails the plan (0x5721ff-0x572277). CleanUp (0x572306) clears field 0x54e8, the
  // jam's.
  26(goals, plan, page, goal) {
    const instrument = goal.sprite, toy = instrument.toy;
    if (plan.step === 0) {
      if (page.landedAt?.(toy)) return goals.setupGoToStep(plan, 12);
      plan.musician = page.musicPartner?.(toy);
      if (plan.musician) goals.setupGoToStep(plan, 68);
      else if (!page.toyThere(toy) || !page.goToInstrument(toy)) goals.planFailure();
    } else if (plan.step === 4) {
      if (!page.toyThere(toy) || page.toyAboveHorizon(toy, 100) ||
          !page.locomoteToSprite(toy, {mode: 4, reach: 86, tolerance: 32, area: 1, sit: false})) goals.planFailure();
    } else if (plan.step === 5) {
      if (page.toyThere(toy) && page.toyAbove(toy)) goals.planFailure();
    } else if (plan.step === 6 && instrument.type !== 25) {
      goals.setupGoToStep(plan, Math.abs(page.turn()) <= 32 && page.bottomBelow(toy) <= 10 ? 12 : 16);
    } else if (plan.step === 8) {
      if (!page.dockToDrum(toy)) goals.planFailure();
    } else if (plan.step === 12) {
      if (!page.playMusic(toy)) goals.planFailure();
    } else if (plan.step === 16) finishWithTarget(goals, page);
    else if (plan.step === 68) {
      // Approach the instrument without docking, even while the other baby holds the Drum (0x572000–0x572063).
      Object.assign(goals.free, {talk: false, look: 1});
      if (!page.goToSprite(plan.musician, {reach: 200, tolerance: 64})) goals.planFailure();
    } else if (plan.step === 70) {
      // PickFrom3(3, 2, 1) once on arrival. A repeated watch reuses this pose (0x57206e–0x572082).
      plan.value = 3 - rand2(0, 2, page.random);
    } else if (plan.step === 72) {
      if (!plan.musician.playing()) return goals.planFailure();
      const stage = page.musicStage();
      // PlayMusic2 with the empty sprite and a partner starts a clap. A watcher looks at the
      // instrument or its holder, which can be the empty sprite at the piano (0x572087–0x572194).
      if (stage > 0 && (percent(page) < 50 || (stage === 7 && percent(page) < 90))) {
        if (!page.playMusic(null, plan.musician)) goals.planFailure();
      } else page.watch(percent(page) < 50 ? toy : plan.musician.holder(), plan.value);
    } else if (plan.step === 74) goals.setupGoToStep(plan, percent(page) < 80 ? 72 : 16);
  },
};

export function createGoalManager(page) {
  // GoalManager (vtable 0x6c9b30) keeps ten goal slots, slot 0 the active goal, each with its plan. A slot keeps its
  // place: deleting or inserting a goal copies the goals from slot to slot, as CopyGoal does (0x5ab5d2).
  const slots = Array.from({length: 10}, emptyGoal);
  let processing = true;
  // The baby's look mode and whether it may talk on its own, fields 0x4594 and 0x4599 (GetFreeToAutoLook and
  // GetFreeToAutoTalk, 0x419a80, 0x419ba0), which the plans set. InitBabySprite sets mode 2 and talking on
  // (0x58512e-0x58516a).
  const free = {look: 2, talk: true};
  const assign = (slot, {plan, ...goal}) => {
    Object.assign(slot, goal);
    Object.assign(slot.plan, plan);
  };
  const clearGoal = index => assign(slots[index], emptyGoal());
  function deleteGoal(index) {
    // DeleteGoal moves the goals after the slot up and clears slot 9 (0x5ac299).
    for (let i = index; i < 9; i++) assign(slots[i], slots[i + 1]);
    clearGoal(9);
  }
  function trimGoals(priority, keep) {
    // TrimGoals deletes from the first of slots 1-9 at the priority as many times as there are more than it keeps,
    // one slot further each time, as the goals move up (0x5acd8c).
    let first = -1, count = 0;
    for (let i = 1; i < 10; i++) {
      if (slots[i].priority !== priority) continue;
      if (first < 0) first = i;
      count++;
    }
    for (let i = first; i < first + count - keep; i++) deleteGoal(i);
  }
  function addGoal({id, priority, sprite = null, peer = null, concept = -1, action = 0, sleepy = false, lesson = null,
                    grip = null}) {
    // AddGoal (0x5ab607). An asleep baby takes only priority 100, goal 9 or a goal into an empty manager, priority 0 is
    // refused, and so is a goal of the same ID and sprite as one at the same or a higher priority. Lower ones go.
    if (page.asleep() && priority !== 100 && id !== 9 && slots[0].id !== -1) return;
    if (priority === 0) return;
    // AddGoal compares the primary target before and after FilterGoal (0x5ab6be, 0x5ab7af).
    const repeat = slots.findIndex(slot => slot.id === id && slot.sprite === sprite);
    if (repeat !== -1 && priority <= slots[repeat].priority) return;
    if (priority === 75) {
      // New ordinary activities take precedence. Investigating a loose toy waits instead
      // when there is already a goal at 75 (BabySprite::FilterGoal, 0x560833–0x560922).
      const current = slots.findIndex(slot => slot.priority === 75);
      if (current !== -1) {
        if (id === 16 && !(sprite && page.inHand?.(sprite))) priority = 50;
        else {
          slots[current].priority = 60;
          for (let i = current + 1; i < slots.length; i++) {
            if (slots[i].priority === 60) slots[i].priority = 50;
          }
        }
      }
    }
    if (repeat !== -1) {
      if (priority <= slots[repeat].priority) return;
      deleteGoal(repeat);
    }
    // The goal goes before the first slot whose priority is lower, or, from priority 98, not higher.
    let index = 0;
    const passes = slot => (priority < 98 || priority < slot.priority) && priority <= slot.priority;
    while (index < 10 && passes(slots[index])) index++;
    if (index > 9) return;
    // A running goal it displaces waits with status 2, its plan cleaned up (0x5ab8f5). An active goal whose byte 0x15c
    // is set is replaced, and otherwise the goals from the slot move down, the one in slot 9 lost.
    if (slots[index].status === 1) {
      cleanUp(slots[index].plan);
      slots[index].status = 2;
    }
    if (index !== 0 || !slots[0].ends) for (let i = 8; i >= index; i--) assign(slots[i + 1], slots[i]);
    clearGoal(index);
    Object.assign(slots[index], {id, priority, sprite, peer, concept, action, sleepy, lesson, grip});
    // A playmate's toy can be the target even when it has no word. Keep that distinction
    // through the walk and while a higher priority goal answers the giver (event 26).
    if (id === 23 && sprite?.dataset?.babyHolder && !page.holding?.(sprite)) slots[index].playmateToy = true;
    // TrimGoals(50, 2) and TrimGoals(25, 2) (0x5abbca-0x5abbf4).
    trimGoals(50, 2);
    trimGoals(25, 2);
    // A goal that went into slot 0 of a baby that holds a sprite (GetWhatThisSpriteIsHolding1, slot +0x448) makes the
    // baby put it away first (0x5abc2a-0x5ac19c), unless the goal is goal 6 or 37, its priority is 100, or it is a goal
    // whose byte 0x17 is set, as goals 6 and 23 and the goals that play blocks and music set it, and its sprite is the
    // held one. A percent draw below 25 adds goal 6, the drop, at priority 99 with no sprite, and any other goal 37,
    // the throw, at priority 99 with the held sprite (0x5abe20-0x5abe9b, 0x5ac04f, babyz/toys.md#throwing-the-toy).
    if (index === 0) releaseBefore(slots[0], page.heldSprite?.());
    // AddGoal calls PossibleNewObjectWord for the accepted goal's primary sprite (0x5ac1f7).
    if (sprite) page.objectWord?.(wantConcept(sprite));
  }
  function releaseBefore({id, priority, sprite}, held) {
    if (!held || id === 6 || id === 37 || priority >= 100) return;
    // Instrument goals carry a description around the same toy the baby can hold.
    if ((id === 21 || id === 22 || id === 23) && (sprite?.toy ?? sprite) === held) return;
    if (page.goalAllowed?.(37) === false || percent(page) < 25) addGoal({id: 6, priority: 99});
    else addGoal({id: 37, priority: 99, sprite: held});
  }
  function deleteAll(index) {
    // DeleteAllGoalsBeyondIndex deletes every goal after the slot, from slot 9 up (0x5accfc). The page's baby is never
    // in a container, which would keep them.
    for (let i = 9; i > index; i--) if (slots[i].id !== -1) deleteGoal(i);
  }
  function putAway(toy) {
    // DeleteAllGoalsWithSprite compares both sprites of each goal and its plan
    // (+0x14, +0x24, +0x54, +0x64 at 0x5acb98). A direct deletion skips CleanUp.
    for (let i = 0; i < slots.length && slots[i].id !== -1;) {
      const {sprite, peer, plan} = slots[i];
      if ([sprite, peer, plan.target, plan.held, plan.tower?.base].some(item => (item?.toy ?? item) === toy)) {
        deleteGoal(i);
      } else i++;
    }
    // MaybeAddPauseGoal(-1, 0) can still put down another toy (0x5555d2).
    // With empty hands the missing goal class ends the check (0x555a8a).
    releaseBefore(slots[0], page.heldSprite?.());
  }
  function execute(goal) {
    // The goal's Execute through DispatchGoals: at status 0 it sets byte 0x15c and selects its plan, and the status
    // of a plan that succeeded (3) or failed (4) becomes 5 (BabyGoalBabble::Execute, 0x54321a).
    if (goal.id === 2) return executeBring(goal);
    if (goal.id === 7) return executeEat(goal);
    if (goal.id === 13) return executeHoard(goal);
    if (goal.id === 21 && goal.status === 3 && goal.phase === 1 && page.holding(goal.sprite)) again(goal);
    if (goal.id === 23) executePlay(goal);
    if (goal.id === 37) executeThrow(goal);
    if (!(goal.id in PLAN_OF)) return;
    // BabyGoalPause can start over once after a completed action (0x547b71–0x547bf7).
    if (goal.id === 19 && goal.status === 3 && !goal.tries && page.energy() < 25 && percent(page) < 75) {
      goal.tries++;
      again(goal);
    }
    if (goal.id === 36 && goal.status === 3) {
      // Recheck the room after teaching. A second copy can now be closest.
      const toy = page.findWant(goal.lesson.concept);
      page.lessonFinished(goal.sprite, toy);
      if (toy) {
        deleteAll(0);
        goal.priority = 100;
        addGoal({id: 23, priority: 98, sprite: toy, grip: toy.babyzGrip,
                 concept: toy.dataset?.babyHolder ? goal.lesson.concept : -1});
      }
    }
    if (goal.id === 39 && goal.status === 3 && goal.plan.target) {
      // BabyGoalWantAndSeekSprite::Execute keeps slot 0 until it has posted event 21
      // and added the instrument or ordinary play goal behind it (0x5511d2-0x551459).
      deleteAll(0);
      goal.priority = 100;
      const sprite = page.foundWant(goal.plan.target);
      addGoal({id: sprite.noisy > 0 ? 22 : 23, priority: 98, sprite, grip: goal.grip,
               concept: goal.plan.target.dataset?.babyHolder ? page.want() : -1});
    }
    if (goal.id === 26 && goal.status === 3) {
      // BabyGoalReactToCursorHeldSprite clears the waiting goals and adds goal 21 for a block, 23 otherwise
      // (0x54c168-0x54c237, 0x54c39b-0x54c3e5). Both keep the toy in the baby's hand.
      deleteAll(0);
      addGoal({id: goal.sprite?.dataset?.toyKind === "block" ? 21 : 23, priority: 98, sprite: goal.sprite});
    }
    if (goal.status === 3 || goal.status === 4) goal.status = 5;
    if (goal.status !== 0) return;
    // Investigation, the pillow, book and reaction to music leave the byte clear (0x5470c6, 0x54783f, 0x54810d, 0x54ca89).
    // The suckle sets byte 0x15d in its place (0x54e318).
    goal.ends = goal.id === 38 ? percent(page) < 50 : ![16, 18, 20, 27, 34].includes(goal.id);
    goal.plan.id = PLAN_OF[goal.id];
    // A loose block starts the ordinary pickup with value 0, a held one starts phase 2 directly.
    // Phase 1 keeps its goal through the pickup and runs Execute again (0x549115-0x5491fb).
    if (goal.id === 21) {
      goal.priority = 99;
      if (!goal.peer && goal.sprite?.dataset?.toyKind !== "block-bucket" && !page.holding(goal.sprite)) {
        goal.phase = 1;
        goal.ends = false;
        goal.plan.id = 23;
      } else if (goal.phase === 1) {
        goal.phase = 2;
        return;
      } else goal.phase = 2;
    }
    // BabyGoalChaseSprite draws before it tests Flies, so even the bunny takes the draw (0x543d34-0x543da8).
    if (goal.id === 4 && page.canCrawl?.() && percent(page) < 50 && goal.sprite.flies > 0) goal.plan.id = 29;
    // BabyGoalIdle stores action 10 for its plan (0x546fb9), and BabyGoalCry deletes every goal after it
    // (DeleteAllGoalsBeyondIndex(0, false), 0x5443b4).
    if (goal.id === 14) goal.plan.value = 10;
    if (goal.id === 19) {
      // A dirty diaper usually replaces the sitting pause with the same fuss as a walk (0x54794a–0x547b6c).
      goal.plan.value = 48;
      if (page.diaper() === 1 && percent(page) < 90) {
        goal.plan.value = 695;
        const seconds = rand2(3, 6, page.random);
        page.feel(percent(page) < 75 ? 2 : 1, 25, {seconds});
      }
    }
    if (goal.id === 5) deleteAll(0);
    const name = Object.keys(GOAL_IDS).find(key => GOAL_IDS[key] === goal.id);
    if (name) page.started(name);
  }
  function again(goal) {
    // A goal that starts again sets its status to 0 and updates the goals, which start its plan afresh.
    const now = page.frames();
    Object.assign(goal.plan, emptyGoal().plan, {start: now, stepStart: now});
    goal.status = 0;
  }
  // The three callers of FindABabyOrWallToThrowAt pass the flag that skips walls.
  // Only phase 3 of the play goal uses the cursor on the other half of the draw.
  function throwTarget(allowHand = false) {
    if (percent(page) < 50) return page.findThrowTarget?.() ?? null;
    return allowHand && page.handPoint?.() ? "hand" : null;
  }
  function executeBring(goal) {
    // BringSpriteToSprite keeps the same toy and partner through plan 23 and
    // plan 2. Only the delivery sets byte +0x15c (0x5435e8-0x54360e).
    if (goal.status === 3 && goal.phase === 2) {
      goal.status = 5;
      return;
    }
    const partner = page.meeting(goal.peer);
    if (partner) goal.sprite ??= page.findGift();
    const toy = goal.sprite;
    if (!partner || !toy || !page.toyThere(toy) || page.inHand(toy) || page.toySize(toy) === 100 ||
        (goal.status === 3 && !page.holding(toy)) ||
        (goal.status === 4 && (page.toyAboveHorizon(toy, 0) || ++goal.tries > 3))) {
      if (toy && page.holding(toy)) page.letGo();
      goal.status = 5;
      return;
    }
    if (goal.status !== 0) again(goal);
    goal.ends = page.holding(toy);
    goal.phase = goal.ends ? 2 : 1;
    goal.plan.id = goal.ends ? 2 : 23;
    goal.plan.target = goal.peer;
    page.started("bringSpriteToSprite");
  }
  function executeHoard(goal) {
    // BabyGoalHoardSprites (0x546841). Only a successful drop resets phase 3
    // to zero for a new toy. A failed plan ends the whole goal.
    if (goal.status === 4) {
      goal.status = 5;
      return;
    }
    if (goal.status === 3) {
      if (goal.phase === 3) goal.phase = 0;
      again(goal);
    }
    if (goal.phase === 0) {
      goal.sprite = page.findHoardingSprite();
      // State 36 can take the original grip. Leave later grabs to the player.
      goal.grip = goal.sprite?.babyzGrip;
    }
    if (!goal.sprite || !page.toyThere(goal.sprite) || (page.inHand(goal.sprite) && !goal.grip?.held)) {
      goal.status = 5;
      return;
    }
    const held = page.heldSprite() === goal.sprite;
    goal.phase = held ? 3 : 2;
    goal.plan.id = held ? 16 : 23;
    page.started("hoardSprites");
  }
  function executeEat(goal) {
    // Goal 7 keeps its place through pickup. A fresh goal here would make the
    // baby choose whether to put the snack down before it could take the bite.
    if (goal.status === 3 || goal.status === 4) {
      // Step 40 marks the serving for a throw (0x5458a0). The same goal
      // resumes hand feeding after the throw if the original offer remains.
      if (goal.status === 3 && goal.phase === 3 && goal.plan.step === 40) {
        again(goal);
        goal.phase = 4;
        Object.assign(goal.plan, {id: 41, target: throwTarget()});
        return;
      }
      if (goal.phase !== 1 && !(goal.status === 3 && goal.phase === 4 && page.inHand(goal.sprite))) {
        goal.status = 5;
        return;
      }
      again(goal);
    }
    if (goal.status !== 0) return;
    const food = goal.sprite;
    if (page.inHand(food)) {
      goal.phase = 3;
      goal.plan.id = 14;
    } else if (!page.toyThere(food) || (!page.holding(food) && ++goal.tries > 3)) {
      goal.status = 5;
      return;
    } else if (page.holding(food)) {
      goal.phase = 2;
      goal.plan.id = 9;
    } else {
      page.resetStack();
      goal.phase = 1;
      goal.plan.id = 23;
    }
    goal.ends = true;
    page.started("eat");
  }
  function executePlay(goal) {
    // A search after teaching can also name the bunny. It fails the strong container
    // check (0x54aeaa, 0x5d66ce–0x5d66f2), while a butterfly passes its flying exception.
    if (butterflyGone(goal.sprite) || (goal.sprite.grabable === false && !goal.sprite.nonGrabbableFlyingSprite)) {
      goal.status = 5;
      return;
    }
    // BabyGoalPlayWithSprite::Execute (0x54ae20, babyz/autonomous-play.md#walking-toward-a-toy) leaves byte 0x15c
    // clear. At status 0 it sets its phase, 1 for a toy that lies in no container and that the baby does not hold, as
    // every toy of the page. Phase 1 selects plan 38, the swat, for a toy of size 100, a baby that cannot grasp or a
    // percent draw below 20, and otherwise plan 23, the pick-up. The page's baby can always grasp, and shell field
    // 0x30, whose zero also selects the swat, is taken as set. A baby that does not cry then asks at a percent draw
    // below 50 for sound PickFrom2(23, 111) (0x4f8f5f, RequestBabyVocalization at 0x434cc7).
    //
    // After a plan that succeeded in a phase below 2, but for the swat, the goal counts the phase up and starts again
    // at status 0, and after the swat it ends. The page starts again while the baby holds the toy and ends the goal
    // otherwise, as on a page that does not play the pick-up. A plan that failed draws rand2(2, 3), and while the
    // phase lies below the draw, the toy does not lie above the horizon and fewer than four plans have failed, the
    // goal starts again at status 0.
    //
    // At status 0 a goal in another phase than 3 sets its phase again: for a baby that holds the toy 2 at a percent
    // draw below 75, else 3 at one below 90, else 4. Phase 2 selects plan 27, which plays with the held toy, with
    // metascript 53 for a toy smaller than size 75 and 289 otherwise (0x54b129-0x54b172). When that plan has succeeded,
    // a percent draw below 75 moves the goal on to phase 3, and otherwise it ends with the toy in the baby's hands.
    // Phase 3 selects plan 41, the throw, and draws a percent: below 50 the baby throws at what
    // FindABabyOrWallToThrowAt finds (slot +0x718, 0x54b18e-0x54b21e), which draws for each other baby and with its
    // third argument set looks for no wall, so on a page of one baby at nothing, and from 50 at the cursor
    // (0x54b531-0x54b6ef). Phase 4 selects plan 2, which brings the toy to the cursor (0x54b70e,
    // babyz/toys.md#throwing-the-toy). The page takes the hand's point for the cursor's, and the throw takes no target
    // while the pointer has not moved over the room. A baby in phase 3 that no longer holds the toy ends the goal on
    // the page. On a page that does not play the hold the baby lets the toy go and the goal ends.
    if (goal.status === 3) {
      if (goal.phase < 2 && goal.plan.id !== 38 && page.holding(goal.sprite)) {
        goal.phase++;
        again(goal);
      } else if (goal.phase === 2 && percent(page) < 75) {
        goal.phase = 3;
        again(goal);
      } else goal.status = 5;
    } else if (goal.status === 4) {
      const draw = rand2(2, 3, page.random);
      // A playmate can put the toy down during the walk. Stop after one approach if it is still unavailable.
      if (goal.phase < draw && (!goal.playmateToy || page.toyThere(goal.sprite)) &&
          !page.toyAboveHorizon(goal.sprite, 0) && ++goal.tries < 4) again(goal);
      else goal.status = 5;
    }
    if (goal.status !== 0) return;
    if (goal.phase === 3 && !page.holding(goal.sprite)) {
      goal.status = 5;
      return;
    }
    if (page.holding(goal.sprite)) {
      if (goal.phase !== 3) goal.phase = percent(page) < 75 ? 2 : percent(page) < 90 ? 3 : 4;
      if (!page.playsHeld?.()) {
        page.letGo();
        goal.status = 5;
      } else if (goal.phase === 2) {
        goal.plan.id = 27;
        goal.plan.value = page.toySize(goal.sprite) < 75 ? 53 : 289;
      } else if (goal.phase === 3) {
        goal.plan.id = 41;
        goal.plan.target = throwTarget(true);
      } else Object.assign(goal.plan, {id: 2, target: "hand"});
      return;
    }
    goal.phase = 1;
    // A butterfly is size 10 to 20 (Flowers RVA 0x1599), so it always gets the swat draw.
    const large = !goal.sprite.nonGrabbableFlyingSprite && page.toySize(goal.sprite) === 100;
    goal.plan.id = large || percent(page) < 20 ? 38 : 23;
    if (!page.crying() && percent(page) < 50) page.requestSound([23, 111][(page.random() >> 2) % 2]);
    page.started("playWithSprite");
  }
  function executeThrow(goal) {
    // BabyGoalThrowSpriteAtSprite::Execute (0x54f820, babyz/toys.md#throwing-the-toy), the goal with which AddGoal has
    // a baby throw away the sprite it holds. It leaves byte 0x15c clear. At status 0 a goal whose token holds no value
    // (+0x28), as AddGoal's, ends for a toy of size 100 (0x54f970-0x54f97e) and takes phase 2 for the toy the baby
    // holds, its control sprite at field 0x39fc, and phase 1 for any other (0x54f9ef-0x54fa18). A toy in a strong
    // container that is not rooted ends the goal, and one in a container or rooted takes phase 0, which ends it too
    // (slots +0x464, +0x460 and +0x334, 0x54f8e6-0x54f9e3): the page's toys lie in no container, and the one rooted
    // toy, a live plant, is never held. Phase 1 selects plan 23, the pick-up, with no value (0x54fa67, 0x54fa71).
    // Phase 2 selects plan 41. With a second sprite it keeps that target (0x54fa94–0x54faa9).
    // Otherwise it draws a percent for what it throws at, below 50 what
    // FindABabyOrWallToThrowAt finds and else nothing, so on a page of one baby at nothing (0x54fa8a-0x54fb3f,
    // 0x54fe52). After a plan that succeeded in phase 1 the goal starts again at status 0, and after any other it ends
    // (0x54ffdb-0x550040). The page starts again only while the baby holds the toy, as executePlay does for a page
    // that does not play the pick-up. After a plan that failed it starts again while the toy lies in no container and
    // not above the horizon and fewer than four plans have failed, and otherwise ends (0x55004c-0x550124). On a page
    // that does not play the hold the baby lets the toy go and the goal ends.
    // A hit goes straight to the reaction. The projectile need not still be available for pickup
    // and the thrower can be in a high chair (0x54f89a–0x54f8e1, 0x54ffe0–0x54fff4).
    if (goal.action) {
      if (goal.status === 0) {
        Object.assign(goal.plan, {id: 41, value: goal.action});
        page.started("throwSpriteAtSprite");
      } else goal.status = 5;
      return;
    }
    if (goal.peer && (!page.meeting(goal.peer) || !page.toyThere(goal.sprite) || page.inHand(goal.sprite))) {
      if (page.holding(goal.sprite)) page.letGo();
      goal.status = 5;
      return;
    }
    if (goal.status === 3) {
      if (goal.phase < 2 && page.holding(goal.sprite)) again(goal);
      else goal.status = 5;
    } else if (goal.status === 4) {
      if (!page.toyAboveHorizon(goal.sprite, 0) && ++goal.tries < 4) again(goal);
      else goal.status = 5;
    }
    if (goal.status !== 0) return;
    if (page.toySize(goal.sprite) === 100) {
      goal.status = 5;
      return;
    }
    if (page.holding(goal.sprite)) {
      goal.phase = 2;
      const target = goal.peer ?? throwTarget();
      if (!page.playsHeld?.()) {
        page.letGo();
        goal.status = 5;
        return;
      }
      Object.assign(goal.plan, {id: 41, target});
    } else {
      goal.phase = 1;
      Object.assign(goal.plan, {id: 23, value: 0});
    }
    page.started("throwSpriteAtSprite");
  }
  function maybePause(id, sprite) {
    // MaybeAddPauseGoal after a goal ends with empty hands (0x5559bb–0x555ee9). These
    // goal classes clear byte +0x18. A continued activity on the same target also goes straight on.
    const next = slots[0];
    // The held branch runs first, even when the outgoing activity emptied the queue
    // (0x5555d2–0x5559b4). heldSprite returns the baby's own control sprite.
    const carried = page.heldSprite?.();
    if (carried) return releaseBefore(next, carried);
    if (next.id === -1 || next.priority >= 98 || !page.hasPause?.() ||
        [0, 6, 8, 9, 14, 17, 18, 19, 20, 24, 25, 29, 35, 36, 39].includes(id) ||
        (sprite && sprite === next.sprite) || next.sprite === "hand" || (next.sprite && page.inHand(next.sprite))) return;
    // The cursor or an offer within twice the baby's reach usually avoids the wait.
    const held = page.handToy();
    if ((next.peer === "hand" || (held && page.toyDistance(held) < 260)) && percent(page) < 90) return;
    if (page.goalAllowed?.(17) !== false && percent(page) < 20) addGoal({id: 17, priority: 75});
    else addGoal({id: 19, priority: 99});
  }
  function update() {
    // UpdateGoals (0x5ab1f2): with goal processing on, an empty manager draws a new goal (baby slot +0x3d8), and an
    // active goal at priority 60 or 50 returns to 75. A new goal starts its plan; a goal that waited resumes it.
    if (!processing) return;
    const goal = slots[0];
    if (goal.id === -1) page.generate(manager);
    else if (goal.priority === 60 || goal.priority === 50) goal.priority = 75;
    if (goal.status === 0) {
      const now = page.frames();
      Object.assign(goal.plan, emptyGoal().plan, {start: now, stepStart: now});
    } else if (goal.status === 2) {
      goal.status = 1;
      if (goal.plan.resume !== -1) goal.plan.step = goal.plan.resume;
      goal.plan.status = 2;
    }
    if (goal.status !== 1) execute(goal);
    if (goal.status === 0) goal.status = 1;
    if (goal.status === 5) {
      // DeleteGoal copies the waiting goal over this slot. Keep the outgoing target (0x5ab50a–0x5ab559).
      const {id, sprite} = goal;
      deleteGoal(0);
      maybePause(id, sprite);
      update();
    } else if (goal.status === 1) updatePlan(goal.plan);
  }
  const phase = step => step % 4;
  function moveToPhase(plan, to) {
    plan.step += to - phase(plan.step);
  }
  function updatePlan(plan) {
    // UpdatePlan (0x5adee4) counts the plan's seconds and its step's seconds at 14 updates a second, takes up the
    // status a state or the plan set, runs the step and moves a starting step to its running phase. A status other
    // than 1 first frees the baby to look around in mode 2 and to talk (0x5adf3a-0x5adf7c).
    const now = page.frames();
    plan.seconds = Math.trunc((now - plan.start) / 14);
    plan.stepSeconds = Math.trunc((now - plan.stepStart) / 14);
    if (plan.status !== 1) Object.assign(free, {look: 2, talk: true});
    if (plan.status === 0) plan.step = 0;
    else if (plan.status === 2) {
      plan.status = 1;
      if (plan.resume === -1) moveToPhase(plan, 0);
      else Object.assign(plan, {step: plan.resume, stepStart: now, stepSeconds: 0});
    } else if (plan.status === 3) moveToPhase(plan, 2);
    else if (plan.status === 4) moveToPhase(plan, 3);
    else if (plan.status === 5) {
      // AdvanceToNextStep (0x5ae0d9).
      Object.assign(plan, {step: plan.step + 4 - phase(plan.step), stepStart: now, stepSeconds: 0});
      Object.assign(plan, {status: 1, resume: -1});
    }
    dispatch(plan);
    if (phase(plan.step) === 0) moveToPhase(plan, 1);
  }
  function dispatch(plan) {
    // The plan's Execute through DispatchPlans (baby slot +0x3fc). Each starts its status at 1, and while its ID is
    // unchanged a step that succeeded ends with status 5 and one that failed fails the plan (BabyPlanSleep::Execute,
    // 0x575f73, and the other plans alike).
    const run = PLANS[plan.id];
    if (!run) return;
    const id = plan.id;
    const start = plan.status === 0;
    if (start) plan.status = 1;
    run(manager, plan, page, slots.find(slot => slot.plan === plan), start);
    if (plan.id !== id) return;
    if (phase(plan.step) === 2) {
      plan.status = 5;
      updatePlan(plan);
    } else if (phase(plan.step) === 3) manager.planFailure();
  }
  function setPlanStepStatus(status) {
    // SetPlanStepStatus (0x5ac2fb).
    slots[0].plan.status = status;
    update();
  }
  function cleanUp(plan) {
    if (plan.id === 14) page.stopFloorFeeding?.();
    if (plan.id === 32 && plan.listening && plan.listening.concept !== -1) page.wantWord(plan.listening.concept);
    // DispatchPlans with its second argument set calls the plan's CleanUp, which takes away the emotion that
    // plan 7, 12, 24, 25, 28, 29, 31, 41 or 43 gave the baby (0x56ba43, 0x56cd4b, 0x5702de, 0x57323b, 0x573c6f, 0x57abc4).
    // A goal that is only deleted leaves its plan's emotion to the baby.
    page.unfeel?.(plan.emotion);
    // Plan 7 can leave a request for another record (0x56ba51-0x56bab5).
    // Check variable 4 before either draw and an existing want only after both.
    if (plan.id === 7) {
      const urgency = page.wantUrgency();
      if (percent(page) < urgency && percent(page) < 50 && page.want() === -1) page.setWant(104, 25);
    }
  }
  function planEnds(status) {
    // PlanSuccess and PlanFailure (0x5ac328, 0x5ac391).
    cleanUp(slots[0].plan);
    slots[0].status = status;
    update();
  }
  const manager = {
    slots, addGoal, deleteAll, putAway, update, setPlanStepStatus, free,
    active: () => slots[0],
    setupGoToStep(plan, step) {
      // SetupGoToStep (0x5ae165) restarts the step's seconds for another step and runs it at once.
      if (Math.trunc(step / 4) !== Math.trunc(plan.step / 4)) {
        Object.assign(plan, {stepStart: page.frames(), stepSeconds: 0});
      }
      Object.assign(plan, {step, status: 2, resume: -1});
      updatePlan(plan);
    },
    planSuccess: () => planEnds(3),
    planFailure: () => planEnds(4),
    setProcessing(on) {
      // SetGoalProcessing (0x5acb05): turned on, it deletes an active goal whose byte 0x15c is set and updates the
      // goals, or restarts the active goal's plan step with status 2.
      if (on === processing) return;
      processing = on;
      if (!on) return;
      if (slots[0].ends) {
        deleteGoal(0);
        update();
      } else if (slots[0].id !== -1) setPlanStepStatus(2);
    },
    // Whether goal processing is on (byte +0x20), which HandleTickling tests (VA 0x55b5e3).
    processing: () => processing,
    afterTickling() {
      // The goals' part of CleanUpAfterTickling (VA 0x5ced53, babyz/autonomous-play.md#tickling): an active goal whose
      // byte 0x15c is clear has its plan step started again with status 2, and any other is deleted, slot 0 with it,
      // and the goals are updated, which draws the next one.
      if (!slots[0].ends) setPlanStepStatus(2);
      else {
        deleteGoal(0);
        update();
      }
    },
    held() {
      // BabyStateHeld turns goal processing off (0x539ccb-0x539ce1). A baby lifted from a seat loses an active goal 12,
      // the high chair's, or 1, the tub's. The ledges lose goal 15 for the crib, 3 for the changing table,
      // 31 for the couch and 33 for the slide (0x53a071-0x53a0ac, 0x53a183-0x53a1f8).
      manager.setProcessing(false);
      if ([1, 3, 12, 15, 31, 33].includes(slots[0].id)) deleteGoal(0);
    },
    resumeAfterHeld(off) {
      // ResumeAfterHeld (0x53dfd9).
      if (off && !processing) manager.setProcessing(true);
      else setPlanStepStatus(3);
    },
    begin(id, priority) {
      // Goal 8 at the entry and goal 9 at an arrival, added as their first update leaves them, byte 0x15c set, with
      // their plan running: plan 10 in step 4, which its turn test chose and which plays the follow-up action, and
      // plan 11 in step 0, the crawl into the room. Plan 10's step 4 has turned the automatic look off before it played
      // the follow-up (0x56c058-0x56c062), and its Execute talking (0x56bf68-0x56bf72).
      addGoal({id, priority});
      Object.assign(slots[0], {status: 1, ends: true});
      Object.assign(free, id === 8 ? {look: 0, talk: false} : {look: 2, talk: true});
      const now = page.frames();
      const step = id === 8 ? 5 : 1;
      Object.assign(slots[0].plan, {id: PLAN_OF[id], status: 1, step, start: now, stepStart: now});
    },
  };
  return manager;
}

export function drawPoint([left, top, right, bottom]) {
  // XSprite::GetDrawPoint halves the rectangle's sums toward zero (Babyz.exe 0x42c6f7-0x42c718).
  return [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
}

export function chairNearby([x, y], [seatX, seatY]) {
  // GetChairNearby takes a free high chair when the baby's draw point lies from 100 pixels left to 100 right of its
  // seat point and from 200 above to 10 below it (0x5d9a48-0x5d9ab9).
  return x >= seatX - 100 && x < seatX + 100 && y >= seatY - 200 && y < seatY + 10;
}

// The tub keeps the same water and drip when one baby leaves it and another gets in.
const roomTubs = new WeakMap();

export function tubNearby([x, y], [seatX, seatY]) {
  // Without a high chair GetChairNearby takes a free sprite of toy type 3, the tub, in the same way, from 200 to 50
  // pixels above its sit point (0x5d9ce8-0x5d9d59).
  return x >= seatX - 100 && x < seatX + 100 && y >= seatY - 200 && y < seatY - 50;
}

export function nextSuckleAction(current, rand15) {
  // After action 651 a 75 percent draw picks 62, after 62 a 95 percent draw keeps 62 (0x58b65a-0x58b6b0).
  return (rand15() >> 2) % 100 < (current === "suckle-b-" ? 75 : 95) ? "suckle-a-" : "suckle-b-";
}

function reducedDrift(drift, rate, elapsed) {
  // DataValue::Update (0x5e20c6) moves the signed drift toward zero. Rate zero here denotes a fixed value.
  if (!rate || !drift) return drift;
  const steps = Math.floor(elapsed / (rate * 60));
  return drift > 0 ? Math.max(0, drift - steps) : Math.min(0, drift + steps);
}

function updateTrait(trait, milliseconds) {
  const now = Math.floor((milliseconds + (trait.clockOffset ?? 0)) / 17);
  if (trait.rate && trait.drift && now > trait.deadline) {
    trait.drift = reducedDrift(trait.drift, trait.rate, now - trait.deadline);
    trait.deadline = now + trait.rate * 60;
  }
  return now;
}

export function feedingTrait(trait, milliseconds) {
  // GetTraitValue2 updates the saved attitude on assignment (0x5e2294), then its temporary copy (0x5da886).
  // Only the former keeps its deadline.
  const now = updateTrait(trait, milliseconds);
  return trait.value + reducedDrift(trait.drift, trait.rate, now);
}

export function fullChance(fullness, trait, rand15) {
  // Above fullness 95 the baby is full at a 20 percent chance when trait 0 is at least 30, or 5 percent
  // otherwise (0x58b535-0x58b560).
  return fullness > 95 && (rand15() >> 2) % 100 < (trait >= 30 ? 20 : 5);
}

export function handFedFullChance(fullness, trait, rand15) {
  // At a completed action of state 23 a baby above fullness 95 is full at a 25 percent chance when trait 0 is at least
  // 30, or 5 percent otherwise (0x59f216, 0x59f632-0x59f63c).
  return fullness > 95 && (rand15() >> 2) % 100 < (trait >= 30 ? 25 : 5);
}

export function offeredPoint(rect, point) {
  // HandleMiscEnvironment offers the held sprite to the baby while GetSpriteLocation1, the middle of its draw
  // rectangle, lies inside the baby's draw rectangle grown by 50 on each side (0x55656f-0x556642).
  const [left, top, right, bottom] = rect;
  const [x, y] = point;
  return x >= left - 50 && x < right + 50 && y >= top - 50 && y < bottom + 50;
}

export function pointAngle([x1, y1], [x2, y2]) {
  // AlpoSprite::PtToPtAngle (0x649222) turns atan2 of the first point less the second into 256ths of a turn, rounded
  // half away from zero, and adds 64, so that a second point straight below the first lies at 0. NormalizeAngleFunc
  // folds the sum into -128 to 128 (0x4f8c16). Two equal points give 0x7fff.
  if (x1 === x2 && y1 === y2) return 0x7fff;
  const turns = Math.atan2(y1 - y2, x1 - x2) * 256 / (2 * Math.PI);
  const angle = (turns < 0 ? -Math.round(-turns) : Math.round(turns)) + 64;
  return angle > 128 ? angle - 256 : angle;
}

export function inFrontOfFace(head, point, turn = 0) {
  // BabySprite::IsSpriteInFrontOfMyFace (0x58db95) needs the sprite's location at most 200 pixels, rounded, from ball
  // 63, the baby's facing within 100 units either way, and the angle from the ball to the location less than 40 units
  // from the facing, an angle of 0x7fff counting as 0. The facing, `turn` here, is the baby's turn plus that of its
  // head (fudger 3's value, field 0x418, faceTurn in bindBabyPicking), so a baby that faces the player needs the
  // location below its head.
  const angle = pointAngle(head, point);
  const near = Math.round(Math.hypot(point[0] - head[0], point[1] - head[1])) <= 200;
  const apart = (turn - (angle === 0x7fff ? 0 : angle) + 384) % 256 - 128;
  return Math.abs(turn) <= 100 && near && Math.abs(apart) < 40;
}

export function normalizeTurn(angle) {
  // NormalizeAngleFunc (VA 0x4f8c16) folds an angle into -128 to 128 and keeps both ends.
  while (angle < -128) angle += 256;
  while (angle > 128) angle -= 256;
  return angle;
}

export function aimFudger(fudger, value) {
  // One update of a fudger of the angle type that aims (Fudger::DoFudgeModeAim, VA 0x4ae85b): the value after it, in
  // 256ths of a turn. `fudger` keeps the aim `target`, the `velocity` the last update left, the top speed
  // `top` and the speed change of an update `step` (Fudger::SetAimRate, VA 0x4ae5f2: a hundredth of the rate, and a
  // third of that). The fudger speeds up toward the target, the shorter way round, until the distance it would take to
  // stop reaches the target, then slows down, and lands on the target once its speed and what is left are within one
  // step. It keeps nine tenths of its speed after each update (SetDefaultAimRate, VA 0x4ae569). A fudger's `lead`
  // divides the distance it would take to stop by one more than itself (field 0x6c, VA 0x4ae9bc), so it slows down
  // later. The tests against the target compare the plain values, and a remainder of one half or more rounds away from
  // zero.
  const {target, top, step, lead = 0} = fudger;
  let speed = fudger.velocity, stopping = 0, next;
  if (speed !== 0) {
    let slowed = speed, count = 0;
    do {
      stopping += slowed;
      slowed += speed > 0 ? -step : step;
    } while ((speed > 0) === (slowed > 0) && ++count < 10000);
  }
  stopping /= lead + 1;
  let way = target;
  while (way < value) way += 256;
  way -= value;
  if (way > 128) way -= 256;
  if (speed > step || speed < -step || target < value + speed - step || value + speed + step < target) {
    if ((value <= target && target <= value + stopping) || (target <= value && value + stopping <= target)) {
      speed -= speed <= 0 ? -step : step;
    } else speed += way < 1 ? -step : step;
    speed = Math.max(-top, Math.min(top, speed));
    const moved = value + speed, whole = Math.trunc(moved);
    next = Math.abs(moved - whole) >= 0.5 ? whole + Math.sign(moved) : whole;
  } else {
    speed = 0;
    next = target;
  }
  fudger.velocity = speed * 0.9;
  return normalizeTurn(next) || 0;
}

// ClearFood gives the spoon flavor 13 (Sprite_Spoon::ClearFood, 0x63e1cc), and the bite reads the spoon's flavor
// after clearing it (0x5a0130, 0x5a02b7), so every spoonful's Food Blob has flavor 13.
const SPOONFUL_FLAVOR = 13;
function positiveEdible(sprite) {
  // IsThisSpriteComforting (0x52fc6e) accepts Edible above zero below fullness 10.
  // A bottle has 1, a jar or bowl 75–85, a loaded Spoon 99 and a treat 100.
  const data = (sprite?.toy ?? sprite)?.dataset;
  return Boolean(data?.nippleBall || data?.foodKind || (data?.mouthBall && data.food) || Number(data?.edible) > 0);
}
function handFood(sprite) {
  const data = sprite?.dataset;
  if (data?.mouthBall && data.food) return HAND_FOOD_CONCEPT[data.food];
  if (Number(data?.edible) >= 99) return HAND_FOOD_CONCEPT[data.foodConcept || data.toyKind];
}
// The Milk Bottle's word concept, 108, milkBottle: the Sprite_Milk constructor sets field 0x3e08 to it (VA 0x69ffd0),
// and the bottle module's slot +0x240 is AlpoSprite::GetWordConceptIndex (VA 0x40f570), which returns that field
// (babyz/feeding.md#the-bottle-and-the-cry).
const BOTTLE_CONCEPT = 108;
// The word concepts of movable toys, field +0x3e08. Sprite_Ball (0x691c6f) and the picture book base
// (0x6a43c5) supply a shared concept. The other toys set theirs in the modules (babyz/autonomous-play.md).
const TOY_CONCEPT = {"star-ball": 88, "duo-ball": 88, "beach-ball": 88, "teddy-bear": 89, rattle: 90,
                     "amoeba-rattle": 90, "polka-dot-rattle": 90,
                     "panda-bear": 91, "clown-doll": 92, "pink-rag-doll": 93, "brown-rag-doll": 94,
                     piggy: 89, "santa-doll": 93, "witch-doll": 93, ducky: 95, block: 96,
                     "floor-piano": 97, drum: 98, firetruck: 99, "record-player": 104, "toy-car": 105, "dogz-plush": 106, "catz-plush": 107};
// The small toys whose modules set +0x3da8 for the second grip, in addition to the dolls.
const SECOND_GRIP = new Set(["star-ball", "duo-ball", "block", "ducky", "stuffed-man"]);
const toyConcept = toy => toy?.concept ?? (toy?.dataset?.pictureBook !== undefined ? 103 : TOY_CONCEPT[toy?.dataset?.toyKind]);
function wantConcept(sprite) {
  const toy = sprite?.toy ?? sprite;
  if (toy?.dataset?.foodKind) return HAND_FOOD_CONCEPT[toy.dataset.foodKind];
  // ClearFood resets Edible and flavor but leaves the last word in +0x3e08 (0x63e1cc).
  if (toy?.dataset?.mouthBall) return HAND_FOOD_CONCEPT[toy.dataset.food || toy.dataset.foodConcept];
  return toy?.dataset?.nippleBall ? BOTTLE_CONCEPT : handFood(toy) ?? toyConcept(sprite) ?? toyConcept(toy);
}
// The jars, bowls and treats set field +0x3e08 in their toy modules. SetFood copies a container's
// concept to the spoon (0x63cad9, 0x63e251-0x63e25d). It is separate from the swallowed flavor.
const HAND_FOOD_CONCEPT = {cracker: 109, cookie: 110, "banana-food-jar": 111, "peas-food-jar": 112,
                           "carrot-food-jar": 113, "oatmeal-food-bowl": 114, "bowl-of-meat-with-gravy": 115,
                           "veggies-food-bowl": 116};
// The transition groups the pose view may hold: the high chair's between states 42 and 16, those of the crib and of
// sleep (babyz/sleep.md), those of the reach for an offered toy (babyz/toys.md), those between the idle goal's
// sitting states (babyz/autonomous-play.md#metascripts) and to its crawl's state 5 and back
// (babyz/autonomous-play.md#the-crawl), to the actions of the entry's follow-up
// (babyz/autonomous-play.md#fresh-entry), the changing table's between states 27 and 58 and between 27 and 41
// (babyz/clothing.md#the-changing-table-on-the-pages) and the cry's from state 71 back to 3
// (babyz/autonomous-play.md#crying-on-the-pages) and those to the walk's state 26 and back through state 23
// (babyz/autonomous-play.md#walking-toward-a-toy), each named by the states it plays between, and those from the
// pick-up's states 17 to 21 back to state 4 and to the swat's state 40 and back, and those of the play with a held
// toy: from the pick-up's states to state 7, between it and states 9, 12, 14 and 59, and from states 7 and 9 back to
// states 4 and 2 (babyz/toys.md#playing-with-the-toy), those from state 3 to the tickle's states 69, 67 and 70 and
// back (babyz/autonomous-play.md#tickling), the bath's from state 42 to 3 and between states 3, 24 and 25
// (babyz/clothing.md#the-bath-on-the-pages), and the dance's between states 2 and 22, 3 and 16, 3 and 55, and 23 and
// 61 (babyz/autonomous-play.md#reacting-to-music).
const TRANSITIONS = ["suckle-start-", "suckle-end-", "crib-3-24-", "crib-24-3-", "crib-23-49-", "crib-49-23-",
                     "crib-27-50-", "crib-50-27-", "crib-4-3-", "slide-3-60-", "reach-24-3-", "reach-3-30-", "reach-30-3-",
                     "reach-7-35-", "reach-9-35-", "reach-9-22-",
                     "reach-4-28-", "reach-28-4-", "grab-35-3-", "grab-35-7-", "grab-35-9-", "grab-35-30-",
                     "idle-3-2-", "idle-2-3-", "idle-3-4-", "idle-4-3-", "idle-2-4-", "idle-4-2-", "follow-3-13-",
                     "follow-13-3-", "follow-2-10-", "follow-10-2-", "follow-2-29-", "follow-29-2-", "table-27-58-",
                     "table-58-27-", "table-27-41-", "table-41-27-", "cry-71-3-", "idle-4-5-", "idle-5-4-",
                     "walk-3-23-", "walk-4-23-", "walk-23-26-", "walk-26-23-", "walk-23-4-", "pick-17-4-",
                     "pick-18-4-", "pick-19-4-", "pick-20-4-", "pick-21-4-", "swat-4-40-", "swat-40-4-",
                     "eat-held-9-11-", "eat-held-11-9-", "chair-eat-held-44-42-", "chair-44-45-", "chair-45-44-",
                     "chair-42-46-", "chair-46-42-",
                     "hold-17-7-", "hold-18-7-", "hold-19-7-", "hold-20-7-", "hold-21-7-", "hold-7-9-", "hold-9-7-",
                     "hold-9-12-", "hold-12-9-", "hold-9-14-", "hold-14-9-", "hold-7-59-", "hold-59-7-", "hold-7-4-",
                     "hold-9-2-", "carry-7-31-", "carry-31-7-",
                     "tickle-3-69-", "tickle-69-3-", "tickle-3-67-", "tickle-67-3-", "tickle-3-70-",
                     "tickle-70-3-", "chair-42-43-", "chair-43-42-", "clothes-3-52-", "clothes-52-3-", "clothes-2-39-",
                     "clothes-39-2-", "clothes-2-38-", "clothes-38-2-", "bath-42-3-", "bath-3-24-", "bath-24-3-",
                     "bath-3-25-", "bath-25-3-", "music-2-22-", "music-22-2-", "music-3-16-", "music-16-3-",
                     "music-3-55-", "music-55-3-", "music-23-61-", "music-61-23-",
                     "piano-4-53-", "piano-53-4-", "greet-3-34-", "greet-34-3-", "greet-3-36-", "greet-36-3-"];
// BabySprite::WhichRegionBeingPet (VA 0x5ce90d, babyz/autonomous-play.md#tickling): the petting region of a ball, by
// the index table at VA 0x5ce99b. Region 1 holds the head's ball 63 and the ball at its top, 35, region 7 the diaper's
// balls 66, 67 and 70 with ball 4, and region 3 the feet's balls 59 and 60 among its own.
const PET_REGIONS = [
  [3, [[0, 3], [5, 6], [59, 62], [64, 65], [71, 72], [102, 107]]],
  [7, [[4, 4], [66, 67], [70, 70]]],
  [1, [[7, 29], [35, 46], [63, 63], [68, 69], [73, 80], [82, 86], [96, 97], [110, 115]]],
];
export function petRegion(ball) {
  // No ball gives region 0, and a ball of no list region 6.
  if (ball < 0) return 0;
  return PET_REGIONS.find(([, ranges]) => ranges.some(([low, high]) => ball >= low && ball <= high))?.[0] ?? 6;
}
// The balls the White Diaper restyles, by which a take-off finds it: its description's rows give balls 66, 67 and 70,
// and ForceADiaperOnIfNeeded colours the same three (VA 0x5975d7, babyz/clothing.md#the-clothing-modules).
const WHITE_DIAPER = "White Diaper", DIAPER_BALLS = [66, 67, 70];
// The turn a baby sits at in the first high chair, in 256ths of a turn (GetSitAlignAngle, VA 0x560450).
const CHAIR_TURN = 30;
// What the crawl's collisions read of a movable toy, by its kind (babyz/autonomous-play.md#toys-in-the-way).
// GetBumpable and GetDodgeable (slots +0x224 and +0x22c, VA 0x40f0b0 and 0x40f0f0) answer bytes 0x3dd7 and 0x3dd9,
// which AlpoSprite::AlpoSprite sets to 1 and 0 (VA 0x63f143, 0x63f15d). The Block Bucket clears the first and sets the
// second (Sprite_Block_Bucket_X1, VA 0x6159de and 0x6159f2, and its module at RVA 0x120b-0x1218), and the pillows and
// the Floor Piano clear the first (Sprite_Pill, VA 0x6a5830, Sprite_Piano, VA 0x633add, and the piano's module at RVA
// 0x11db). The potted plants clear both bump bytes and set dodgeable (RVA 0x11bc). The toy type, adjective 2
// (GetAdjValue, slot +0x238), is 40 for the pillows and 37 for the Floor Piano, which their modules set (SetAdjValue,
// slot +0x23c, White and Blue Pillow RVA 0x12e3, Floor Piano RVA 0x1b81).
const UNBUMPABLE = new Set(["block-bucket", "white-pillow", "blue-pillow", "floor-piano"]);
// Sprite_Picture_Book_Base sets the same bump and dodge flags as the Block Bucket (0x6a4303, 0x6a4317).
// The turntable stops a crawler (0x638ce0), unlike its loose discs (0x63ad9b).
const DODGEABLE = new Set(["block-bucket", "tall-green-plant", "yellow-flowers-plant", "record-player"]);
const dodgeable = toy => DODGEABLE.has(toy.dataset.toyKind) || toy.dataset.pictureBook !== undefined;
const TOY_TYPES = {"white-pillow": 40, "blue-pillow": 40, "floor-piano": 37};

function curiousSound(random) {
  // GetACuriousSound (0x43584c).
  return [22, 22, 22, 22, 25][(random() >> 2) % 5];
}

function refusalSound(random) {
  // The cry plan, state 23 and the suckle plan's refusal ask for PickFrom4(6, 21, 1, 8) (0x56a08a, 0x59f7a3, 0x576806).
  return [108, 112, 118, 109][(random() >> 2) % 4];
}

// The frames a script shows on one of the baby's layers, as a page that draws the baby live carries them
// (babyz/live-drawing.md#the-layers): "<reference>:<frame>,<frame>,...", the frame the layer is measured from and
// then each frame in turn. A frame goes to the drawing as the pair "<reference>:<frame>", which names the moves it
// adds, and a frame that is its own reference adds none: null.
export function layerPairs(text) {
  const [reference, frames] = text.split(":");
  return frames ? frames.split(",").map(frame => frame === reference ? null : `${reference}:${frame}`) : [];
}

// The baby's animation layers (babyz/live-drawing.md#the-layers). BabySprite keeps a token for the mouth, whose
// scripts play on layered slot 1, and one for the brows, on slot 2: the script that is asked for and the script that
// plays (BabyLayerToken, fields +8 and +0xc). `data` is the page's #baby-face: for each of the two its layer `types`,
// each with its intro, its loop and its outro (GetBabyLayerScript, VA 0x404801), and the type it rests on, which
// InitBabySprite starts it with (VA 0x5852ce-0x5852ec, 0x58537d-0x58539b), and `scripts`, the frames of each script
// (layerPairs). A token starts with the loop of its rest type asked for and playing.
export function createFace(data) {
  const scripts = Object.fromEntries(Object.entries(data.scripts).map(([script, text]) => [script, layerPairs(text)]));
  const token = ({rest, types}) => {
    const loop = types[rest][1];
    return {types, rest, requested: loop, current: loop, script: scripts[loop], shown: -1};
  };
  return {scripts, mouth: token(data.mouth), brows: token(data.brows)};
}

// BabySprite::SetAnimLayer (VA 0x404692) for the layer types the page holds: the token that owns the type asks for
// the type's loop. Types 19 to 24 ask for an expression of the eyes instead (askEyes in bindBabyPicking).
export function setAnimLayer(face, type) {
  for (const token of face ? [face.mouth, face.brows] : []) {
    if (token.types[type]) token.requested = token.types[type][1];
  }
}

// Whether the token that owns a layer type asks for that type's loop.
export function asksForLayer(face, type) {
  return Boolean(face) && [face.mouth, face.brows].some(token => token.types[type]?.[1] === token.requested);
}

// One update of the tokens, which RunUpdate plays before the state (HandleAnimLayering, call at VA 0x5880b6), once the
// baby's expression has asked for its layers (express in bindBabyPicking).
//
// BabySprite::PerformAnimLayering (VA 0x404d7f) gives each token whose slot has no frame left its next script.
// The script that plays is pushed again while it is the one asked for. Otherwise a loop is followed by its type's
// outro, an outro by the intro of the type asked for, and an intro by that type's loop. A type of one script, the
// rest mouth's and the bite's, counts as an outro (VA 0x404ebb-0x404f07). The state's pop then shows one frame of
// each slot (ScriptSprite::PopScript, VA 0x4e4c36-0x4e4c50).
export function stepFace(face) {
  for (const token of [face.mouth, face.brows]) {
    if (token.shown + 1 >= token.script.length) {
      if (token.current !== token.requested) {
        const typeOf = script => Object.values(token.types).find(scripts => scripts.includes(script));
        const [intro, loop, outro] = typeOf(token.current);
        if (token.current === loop && intro !== loop) token.current = outro;
        else token.current = typeOf(token.requested)[token.current === intro && intro !== loop ? 1 : 0];
      }
      token.script = face.scripts[token.current];
      token.shown = -1;
    }
    token.shown++;
  }
}

// The pairs the tokens' slots show, the mouth's and then the brows': the frame each plays, or the first frame of its
// script before the baby's first update.
export function faceLayers(face) {
  return face ? [face.mouth, face.brows].map(token => token.script[Math.max(token.shown, 0)]).filter(Boolean) : [];
}

// The baby's emotions (babyz/live-drawing.md#the-emotions). EmotionManager, field 0x4600, keeps a list of tokens whose
// first is what the baby feels now: an emotion from 0 to 11, what it is about, null for nothing, a priority, a strength
// and the updates it still lasts, null for one that stays until it is taken away.
//
// AddEmotion (VA 0x5a2ced) refuses a token of priority 100 while the first one has that priority. A token like one in
// the list leaves that one the longer time and the greater strength of the two. Any other takes the place of the first
// token whose priority is not higher, or goes behind the last one, and one that stays is refused behind another. The
// loop that should move the tokens from that place on one down never runs (VA 0x5a2f92-0x5a2fc2), so the token that was
// there is gone (babyz/bugs/original/a-new-emotion-erases-the-one-before-it.md). It answers with the token that the
// list keeps, or null for none.
export function addEmotion(emotions, token) {
  if (emotions[0]?.priority === 100 && token.priority === 100) return null;
  const stays = ({updates}) => updates === null;
  const same = emotions.find(kept => kept.emotion === token.emotion && kept.about === token.about &&
    kept.priority === token.priority && stays(kept) === stays(token));
  if (same) {
    if (!stays(same)) same.updates = Math.max(same.updates, token.updates);
    same.strength = Math.max(same.strength, token.strength);
    return same;
  }
  const at = emotions.findIndex(kept => kept.priority <= token.priority);
  const place = at < 0 ? emotions.length : at;
  if (stays(token) && place > 0) return null;
  emotions[place] = token;
  return token;
}

// DeleteEmotionByID (VA 0x5a30a6), which does nothing for a token that is no longer there.
export function removeEmotion(emotions, token) {
  const at = emotions.indexOf(token);
  if (at >= 0) emotions.splice(at, 1);
}

// UpdateEmotions (VA 0x5a2c10), in each of the baby's updates: a token that does not stay lasts one update less and
// goes at 0. The tokens behind it move up at once, so the next one is not counted in that update.
export function stepEmotions(emotions) {
  for (let i = 0; i < emotions.length; i++) {
    if (emotions[i].updates !== null && --emotions[i].updates < 1) emotions.splice(i, 1);
  }
}

// The expression of what the baby feels, its type and strength (GetFacialExpressionForEmotion, VA 0x52e42b). `unwell`
// is a baby that cries or whose energy or fullness lies below 10: its emotions 0, 4 and 6 give expression 1 of strength
// 1. Without an emotion the mood gives the expression (GetFacialExpressionForMood, VA 0x52e5ef). InitEmotions sets it
// to 10 (VA 0x5a2b6c), which nothing changes, and that is expression 13.
export function expressionOf([felt], unwell) {
  if (!felt) return [13, 10];
  return unwell && [0, 4, 6].includes(felt.emotion) ? [1, 1] : [felt.emotion, felt.strength];
}

// The layer types an expression asks for, for the brows, the eyes and the mouth (GetLayersForFacialExpression,
// VA 0x52e652), with its draws in order: PickFrom2 and PickFrom3, and percentChance, whose value for a tired baby is
// twice its tired level, at most 100.
export function expressionLayers([type, strength], tired, random) {
  const pick = (...types) => types[(random() >> 2) % types.length];
  const chance = value => (random() >> 2) % 100 < value;
  const unlessTired = (layers, mouth) => chance(Math.min(2 * tired, 100)) ? [...layers.slice(0, 2), mouth] : layers;
  if (type === 0) return unlessTired([pick(2, 3), 19, strength < 50 ? pick(13, 14) : 15], 11);
  if (type === 1) {
    if (strength < 30) return [pick(3, 6, 2), 19, 9];
    if (strength < 60) return chance(50) ? [pick(3, 4), 22, 7] : [4, 22, 9];
    return [4, 22, 8];
  }
  if (type === 2) return strength < 30 ? [pick(1, 5), 19, 9] : [0, 23, strength < 90 ? pick(7, 10, 12) : 8];
  if (type === 3) return [pick(1, 5), 19, pick(9, 10, 12)];
  if (type === 4) return unlessTired([3, pick(19, 22), pick(11, 13, 16)], 9);
  if (type === 5) return unlessTired([1, 19, pick(11, 14)], 11);
  if (type === 6) return unlessTired([6, pick(21, 22), pick(11, 16)], 9);
  if (type === 7) return [6, pick(21, 22), pick(9, 16)];
  if (type === 8) return chance(30) ? [5, 19, 11] : [pick(5, 3), 19, 9];
  if (type === 9) return [6, 19, 9];
  if (type === 10) return [6, strength > 99 ? 20 : 24, strength > 49 ? 11 : 9];
  if (type === 11) return [3, 20, pick(9, 13, 11)];
  if (type === 13) return unlessTired([pick(2, 3), 19, 11], 9);
  return [2, 19, 11];
}
// What SetAnimLayer asks of the eyes for the layer types 19 to 24 (VA 0x404692). All take the baby's tired level but
// type 24, which takes 100.
const EYE_LAYERS = {19: "normal", 20: "closed", 21: "wide", 22: "sad", 23: "mean", 24: "normal"};

// What a new baby feels: InitBabySprite adds emotion 0 about the player, for rand2(2, 6) seconds and of strength
// rand2(25, 75), drawn in that order (VA 0x586583-0x5865fc).
function firstEmotions(random) {
  const updates = 14 * rand2(2, 6, random);
  return [{emotion: 0, about: "player", priority: 75, strength: rand2(25, 75, random), updates}];
}

// What the baby noticed by itself (SocialAwareness at 0x47dc, whose Init is VA 0x5c0eb8): the updates counted, how long
// something noticed stays out of notice, how long the glance lasts, the update each thing was noticed in, what the
// baby glances at, the player or a toy, what it followed with its look before, whether the hand just let it go
// (byte 0x51e4), and the toy in the hand that the glance last sent an event about with the update it did (fields 0x984
// and 0x974).
const freshAttention = () => ({
  clock: 0, wait: 70, span: 0, noticed: new Map(), to: null, before: null, dropped: false, held: null, heldAt: 0,
});

const CARE_INTERVAL = 30 * 60; // XBrain units of 17 ms
const SEAT_CRY_FRAMES = 30 * 14;

function listenWithSignal(signal, target, type, handler, opts) {
  if (!target?.addEventListener) return;
  if (!signal) {
    target.addEventListener(type, handler, opts);
    return;
  }
  const guarded = (...args) => {
    if (signal.aborted) return;
    return handler(...args);
  };
  target.addEventListener(type, guarded, opts ? {...opts, signal} : {signal});
}

export function createBabyState(doc, random, shown, milliseconds = 0, signal = null) {
  // What belongs to the one baby rather than to a room: the shell's count of its updates (g_ShlGlobals + 0x67c), the
  // script each action played last with playActionStore2, which ScriptSprite keeps at 0x3b1c, and its voice. The house
  // page keeps one for the baby's place in every room (babyz/travel.md#one-baby-in-every-room).
  //
  // The baby's voice, where the pose view holds the vocal actions (babyz/autonomous-play.md#the-babys-voice): the
  // babble's action for each phoneme, the vocalization that waits to be said (0x7514, -1 for none), the one the baby
  // says on its own (0x74e8) and the talk wait (0x74e4). InitBabySprite draws the wait, rand2(10, 30), then the
  // vocalization through GetABabyVocalization(token, 0, -1, 0, 0), and clears the one that waits (0x585a9b-0x585b0a).
  // The waiting vocalization names the drama variable it marks when it is said (0x753c, -1 for none), and the page
  // keeps the frames of drama variable 1, the only one a vocalization marks on the page. `loud` is whether the microphone's level is 3 or more
  // (voice.mjs), `soundAt` the update of the last event 42, and `handled` tells the next update a word
  // arrived instead. The word goes to `shown()`, the binding of the room the player is in.
  //
  // The baby's crying (babyz/autonomous-play.md#the-crying-stage): `cry` is null for crying stage -1 (field 0x5490) and
  // keeps the cry's own fields while it cries, `soothed` and `soothedAt` are the soothed count and its last frame
  // (0x744c, 0x7450), and `disciplined` counts the times the baby was told no (0x7448). InitBabySprite sets the stage
  // to -1 and clears the three counts (0x5854a3, 0x585645-0x585665). A frame field the original clears to 0 lies far
  // back by the time the page reads it, so the page keeps -Infinity there, as for `soundAt`. `wanted` is the concept of
  // the word the baby wants to say (0x74d8), -1 for none, which a fresh baby has. `tears` keeps what TearsWellUp keeps
  // (tearsWellUp in bindBabyPicking): the level the tears aim at (0x54c8), their level (0x54cc), whether they are up
  // (0x54c5) and whether their balls are due, and then whether the last frame shown has those balls (showFrame). They
  // outlast the cry, as they dry after it. `dramaThree` and `dramaSix` keep the frames of drama variable 3, which the
  // cry's goal reads, and of 6, which the reaction to clothes reads.
  //
  // `diaper` is the baby's diaper and poop countdown, which its first update on a page whose pose view holds the poop
  // loads (biorhythms in bindBabyPicking, babyz/autonomous-play.md#poop-on-the-pages). `hiccups` is byte 0x46dc,
  // which that block sets and a blink clears (blinked in bindBabyPicking), and a new baby has none.
  const section = doc.getElementById("babyz-storage"), stored = section?.dataset;
  // PetzInfo +0x95448 holds four stages. Without a readable saved set use InitDevelopment's fresh values (0x449ff8).
  const development = stored?.development?.split(",").map(Number) ?? [0, 0, 0, 0];
  const babble = doc.getElementById("baby-voice")?.dataset.babble;
  const voice = babble ? {babble: babble.split(",").map(Number), token: -1, drama: -1, wait: rand2(10, 30, random),
                          dramaZero: [],
                          dramaOne: [], dramaTwo: [], loud: false, soundAt: -Infinity, handled: false,
                          cry: null, soothed: 0, soothedAt: -Infinity, disciplined: 0, wanted: -1,
                          tears: {aim: 0, level: 0, up: false, due: false, shown: false}, dramaThree: [],
                          dramaSix: [], repeatAfterLesson: 0} : null;
  if (voice) {
    // Stock house actors share the CU body actions. SH and CR have their own layered
    // scripts and sound lists. A private page already carries the chosen child.
    voice.child = Number(stored?.loadType) === 2 ? "SH" : Number(stored?.loadType) === 3 ? "CR" : "";
    const dictionary = doc.getElementById("babyz-voice-words");
    if (dictionary) {
      voice.words = speechMemory(JSON.parse(dictionary.textContent), stored, section?.learnObjectWord);
      if (section) section.liveSpeech = {words: voice.words, development};
      voice.tones = JSON.parse(doc.getElementById("baby-voice").dataset.phonemes ?? "null");
    }
    voice.said = {actions: [babySound(random, development[1])]};
    listenWithSignal(signal, doc, "babyz-voice-word", event => {
      // Use the household selector for the addressed baby. Both the on-screen
      // controls and the microphone send the same dictionary words.
      const house = doc.mainDocument ?? doc, audience = house.getElementById("babyz-say-to");
      const {concept, word, teach, address} = event.detail;
      // A word rules out a sound-only event for every listener (0x611a93–0x611ab3).
      voice.handled = true;
      // A baby can still hear its own name when another is addressed (0x599ef5).
      // To another listener the name is a general sound, concept 2.
      if (audience?.disabled || (audience?.value && audience.value !== stored?.adoptionId &&
          address !== stored?.adoptionId)) return;
      const result = shown()?.hear(address && address !== stored?.adoptionId ? 2 : concept, word, teach);
      // Only one listener reports the result of a group lesson, even with the primary baby in a crib.
      const reporter = audience?.value || audience?.dataset?.lead;
      if (reporter && reporter !== stored?.adoptionId) return;
      const lesson = house.getElementById("babyz-lesson");
      if (lesson) lesson.textContent = !teach || section?.liveSpeech?.lesson ? "" :
        result === "teach" ? "Wait for the baby to try the word. Yes or No comes later." :
        result === "repeat" ? "Place a matching toy nearby. The baby can still repeat the word." :
        result === "playing" ? "Give the baby a moment after the last lesson." :
        result === "picture" ? "That matches a picture on this page." :
        result === "page" ? "Try a word for a picture on the open page." :
        "Try again when the baby is playing on the floor.";
    });
    listenWithSignal(signal, doc, "babyz-voice-sound", event => { voice.loud = Boolean(event.detail?.loud); });
  }
  // The module that draws the eyes asks about each blink (live-models.mjs), and the baby of the room the player is in
  // answers.
  listenWithSignal(signal, doc, "babyz-baby-blink", event => shown()?.blink(event.detail));
  // An event that a sprite of the room sends to every character (PushEventToAllChrz, VA 0x5f4c66), which the baby of
  // the room the player is in answers: detail {event, toy} for a movable toy, or {event, at} for a sprite that the page
  // does not show, `at` being its draw point. The Record Player also sends itself as `sprite` (web/babyz/records.mjs).
  listenWithSignal(signal, doc, "babyz-event-to-all", event => shown()?.pushed(event.detail));
  // The tickle's fields (babyz/autonomous-play.md#tickling): `touchedAt` is the frame of the hand's last touch
  // (0x7454), which the page starts far back, and `tickleLock` byte 0x51e5, set by a grab, help to
  // stand and a bite (0x55ec98, 0x59df37, 0x5a04c7) until an update with the button up.
  // `cryTouch` is byte 0x536c, which a touch of a crying baby sets, and `action` field 0x5420, the action the state
  // plays, which the page starts at -1.
  //
  // `face` keeps the baby's animation layers where the page holds them (createFace), and is null elsewhere. `eyes` is
  // the expression and the tired level last asked of the eyelids (askEyes). `follows` is the toy the baby follows with
  // its look (field 0x3a74, lookAt), or null, and `attention` what it noticed by itself (attend). `emotions` is the
  // list of what it feels, on a page that shows a face, and null on any other, and `expression` the type and the
  // strength of the expression its face shows (field 0x547c, express), null while none is kept.
  // The bite keeps the baby's chew count (field 0x7540), food and flavor. Its action shares
  // layer 0 with the voice. Both the bite and the layer follow the baby out of the chair (babyz/feeding.md).
  const face = doc.getElementById("baby-face")?.dataset.face;
  const feels = face || doc.getElementById("baby-eyes");
  // A new baby starts with no current favorite (0x58f548). A saved baby keeps it at PetzInfo +0x95490.
  const favoriteFood = Number(stored?.favoriteFood ?? -1);
  // Personality::GetBehavioralAttitude supplies DataValue(50, 0) without a goal descriptor (0x5b59e4).
  const [value, drift, rate] = stored?.traitZero?.split(",").map(Number) ?? [50, 0, 0];
  // StreamIn assigns the first entry from a fresh DataValue, updating its drift but leaving the deadline at zero.
  const elapsed = Math.floor(milliseconds / 17);
  function liveTraits(rows) {
    const traits = [];
    for (const [index, row] of Object.entries(rows ?? {})) {
      if (row) traits[index] = {...row, drift: reducedDrift(row.drift, row.rate, elapsed), deadline: 0};
    }
    return traits;
  }
  const goalTraits = liveTraits(section?.attitudes?.goals);
  const spriteTraits = liveTraits(section?.attitudes?.sprites);
  const origin = doc.defaultView?.performance?.timeOrigin ?? globalThis.performance?.timeOrigin;
  let traitClock;
  if (section?.driftRows) {
    const rows = section.driftRows.map(({group, index}) => (group === "goals" ? goalTraits : spriteTraits)[index]);
    // Play Together rebuilds the page, but a continuing baby did not go through StreamIn again.
    // Keep the same clock for the source deadlines and the temporary copy made for a meal.
    const clock = section.resumeRhythms?.traits;
    const offset = Number.isFinite(clock?.origin) && clock.origin > 0 ? origin - clock.origin : -1;
    const continued = offset >= 0 && offset <= 0xffffffff && Array.isArray(clock.deadlines) &&
      clock.deadlines.length === rows.length && clock.deadlines.every((due, i) =>
        Number.isSafeInteger(due) && due >= 0 && due <= Math.floor((milliseconds + offset) / 17) + rows[i].rate * 60);
    if (continued) {
      section.driftRows.forEach(({group, index}, i) => {
        rows[i].drift = section.attitudes[group][index].drift;
        rows[i].deadline = clock.deadlines[i];
        rows[i].clockOffset = offset;
      });
    }
    traitClock = () => ({origin: continued ? clock.origin : origin, deadlines: rows.map(row => row.deadline)});
    section.readDrifts = advance => {
      // Save the source row, never the temporary copy used by GetTraitValue2.
      // Incidental browser writes must not keep moving the next deadline.
      if (advance) {
        const now = doc.defaultView?.performance?.now() ?? milliseconds;
        for (const row of rows) updateTrait(row, now);
      }
      return rows.map(row => row.drift);
    };
  }
  const spriteAssociations = new Map(section?.attitudes?.associations);
  for (const id of section?.familiarToys ?? []) {
    if (!spriteAssociations.has(id)) spriteAssociations.set(id, 0);
  }
  const traitZero = goalTraits[0]?.value >= 0 && goalTraits[0].value <= 100 ? goalTraits[0] :
    {value, drift: reducedDrift(drift, rate, elapsed), rate, deadline: 0};
  const favoriteToy = Number(stored?.favoriteToy ?? -1);
  const favoriteToyTime = stored?.favoriteToyTime === undefined ? null : Number(stored.favoriteToyTime);
  // Rebuilding the house changes performance.now()'s origin. The first eligible
  // update is the unit *after* the deadline. A fresh visit still starts at zero.
  const due = section?.resumeCareAt;
  const deadline = Number.isFinite(due) ? Math.ceil((due - origin) / 17) - 1 : 0;
  const careDeadline = deadline > 0 && deadline <= Math.floor(milliseconds / 17) + CARE_INTERVAL + 1 ? deadline : 0;
  // Changing the play group rebuilds the page. Keep time already spent in this visit
  // separate from the new room's entry, voice and animation clocks.
  const rhythm = section?.resumeRhythms;
  const counter = (n, limit = 0x7fffffff) => Number.isInteger(n) && n >= 0 && n <= limit;
  const since = duration => counter(duration) ? 0 - duration : null;
  const minuteOffset = section?.minuteOffset ?? 0;
  // A seat cry in the previous shell minute can land at or before frame zero after a group change.
  const lastSeatCry = counter(rhythm?.seatCry, SEAT_CRY_FRAMES - 1) ? minuteOffset - rhythm.seatCry : null;
  // Keep one extra mark beyond the highest urgency draw. The original can leave the
  // oldest mark in place and shift the next one out when recording a new occurrence.
  const history = (marks, rule) => Array.isArray(marks) && marks.length <= rule.high + 1 &&
    marks.every((age, i) => counter(age) && (!i || age >= marks[i - 1])) ? marks.map(age => minuteOffset - age) : null;
  if (voice && rhythm) {
    voice.dramaZero = history(rhythm.pickup, DRAMA_ZERO) ?? [];
    voice.dramaOne = history(rhythm.speech, DRAMA_ONE) ?? [];
    voice.dramaThree = history(rhythm.crying, DRAMA_THREE) ?? [];
    voice.dramaSix = history(rhythm.dressing, DRAMA_SIX) ?? [];
    // Lesson practice waits for this baby's own updates, even if the shell advances while away.
    if (counter(rhythm.lesson, 42)) voice.repeatAfterLesson = rhythm.lesson;
    // The word being practiced (0x74d8) can outlast the lesson and the request for an object.
    const word = rhythm.word;
    if (counter(word?.concept) && voice.words?.concepts.has(word.concept) &&
        typeof word.vary === "boolean" && counter(word.repeats)) {
      Object.assign(voice, {wanted: word.concept, vary: word.vary, repeats: word.repeats});
    }
    if (counter(rhythm.disciplined)) voice.disciplined = rhythm.disciplined;
    if (counter(rhythm.soothed)) voice.soothed = rhythm.soothed;
    if (counter(rhythm.soothedAgo)) voice.soothedAt = 0 - rhythm.soothedAgo;
    if (counter(rhythm.noise, 28)) voice.soundAt = minuteOffset - rhythm.noise;
    const tears = rhythm.tears;
    if ((tears?.aim === 0 || tears?.aim === 100) && counter(tears.level, 100) && tears.level % 10 === 0 &&
        typeof tears.up === "boolean" && typeof tears.due === "boolean" && tears.up === (tears.level > 0) &&
        (!tears.up || tears.due) && (tears.up || tears.aim === 0)) {
      Object.assign(voice.tears, {aim: tears.aim, level: tears.level, up: tears.up, due: tears.due, shown: tears.due});
    }
    const cry = rhythm.cry;
    if (counter(cry?.sub, 4) && counter(cry.elapsed) && (cry.concept === -1 || counter(cry.concept, 116)) &&
        counter(cry.chance, 100) && [-1, 105, 106, 107, 112].includes(cry.sound) && counter(cry.plays) &&
        (cry.word == null || counter(cry.word)) && typeof cry.shed === "boolean" && typeof cry.closed === "boolean") {
      voice.cry = {sub: cry.sub, start: 0 - cry.elapsed, concept: cry.concept, chance: cry.chance,
                   sound: cry.sound, plays: cry.plays, wordAt: cry.word == null ? -Infinity : 0 - cry.word,
                   shed: cry.shed, closed: cry.closed};
    }
  }
  // Standing and asking for the player allow one occurrence per period. Searching needs 100 urgency,
  // so one recent search blocks it whichever urgency it draws.
  const lastMark = (elapsed, rule) => counter(elapsed, rule.period * 14 - 1) ? [minuteOffset - elapsed] : [];
  // SetWhatICurrentlyWant stores the request separately from its history (0x52fbd0–0x52fc0f).
  // A change of group keeps both, even if the player already answered the last request.
  const prior = rhythm?.want;
  const want = counter(prior?.concept, 116) && (prior.concept === 31 || prior.concept >= 88) &&
    [25, 50, 100].includes(prior.strength) && counter(prior.elapsed) ?
    {concept: prior.concept, strength: prior.strength, start: minuteOffset - prior.elapsed} : null;
  const dramaFour = history(rhythm?.requests, DRAMA_FOUR);
  const emotions = feels ? firstEmotions(random) : null;
  if (voice?.cry && emotions) {
    voice.cry.emotion = addEmotion(emotions, {emotion: 1, about: null, priority: 100, strength: 50, updates: null});
  }
  const state = {ticks: 0, carriedTicks: 0, careDeadline, storedScripts: {}, voice, development, developmentTicks: 0,
          priorUpdates: counter(rhythm?.active) ? rhythm.active : 0,
          priorRunUpdates: counter(rhythm?.run, EARLY_VISIT_UPDATES) ? rhythm.run : 0,
          pendingBlock: counter(rhythm?.block, 140) ? rhythm.block : undefined,
          minuteOffset, sessionStart: section?.sessionStart,
          houseId: stored?.adoptionId, relations: section?.relations ?? new Map(),
          minutesOut: Number(stored?.minutesOut ?? 0), daysOut: Number(stored?.daysOut ?? 0),
          traitZero, goalTraits, spriteTraits, spriteAssociations, rememberToy: section?.rememberToy,
          diaper: null, hiccups: rhythm?.hiccups === true, touchedAt: since(rhythm?.touched) ?? -Infinity,
          lastSeatCry, awayTicks: 0,
          lastHeldOrTickled: since(rhythm?.held) ?? 0, dirtySince: since(rhythm?.dirty), hungrySince: since(rhythm?.hungry),
          tickleLock: false, bite: null, layer: null, handLayer: null, favoriteFood, favoriteToy, favoriteToyTime,
          want, dramaFour,
          visits: Number(stored?.visits ?? 1), fromGrandma: stored?.fromGrandma === "true",
          dramaFive: lastMark(rhythm?.search, DRAMA_FIVE),
          dramaSeven: lastMark(rhythm?.standing, DRAMA_SEVEN), dramaEight: lastMark(rhythm?.player, DRAMA_EIGHT),
          cryTouch: false, action: -1, face: face ? createFace(JSON.parse(face)) : null, eyes: "", follows: null,
          attention: freshAttention(), emotions, expression: null};
  if (section) {
    section.shellFrame = () => (section.musicOffset ?? 0) + shellTicks(state);
    const duration = start => start === null ? null : state.developmentTicks - start;
    const elapsed = marks => marks.length ? shellTicks(state) - marks[0] : null;
    const recent = (marks, rule) => marks?.slice(0, rule.high + 1).map(frame => shellTicks(state) - frame);
    section.biorhythms = () => {
      const active = state.ticks + state.carriedTicks, cry = voice?.cry;
      return {
        traits: traitClock?.(),
        active: state.priorUpdates + active,
        run: Math.min(EARLY_VISIT_UPDATES, state.priorRunUpdates + state.developmentTicks),
        want: state.want && {concept: state.want.concept, strength: state.want.strength, elapsed: shellTicks(state) - state.want.start},
        pickup: recent(voice?.dramaZero, DRAMA_ZERO), speech: recent(voice?.dramaOne, DRAMA_ONE),
        crying: recent(voice?.dramaThree, DRAMA_THREE), dressing: recent(voice?.dramaSix, DRAMA_SIX),
        requests: recent(state.dramaFour, DRAMA_FOUR),
        search: elapsed(state.dramaFive), standing: elapsed(state.dramaSeven), player: elapsed(state.dramaEight),
        lesson: voice && Math.max(0, voice.repeatAfterLesson - state.developmentTicks),
        word: voice && voice.wanted !== -1 ? {concept: voice.wanted, vary: voice.vary, repeats: voice.repeats} : undefined,
        disciplined: voice?.disciplined,
        soothed: voice?.soothed,
        soothedAgo: Number.isFinite(voice?.soothedAt) ? active - voice.soothedAt : null,
        tears: voice && (voice.tears.up || voice.tears.due) ?
          {aim: voice.tears.aim, level: voice.tears.level, up: voice.tears.up, due: voice.tears.due} : undefined,
        cry: cry && {sub: cry.sub, elapsed: active - cry.start, concept: cry.concept, chance: cry.chance,
                     sound: cry.sound, plays: cry.plays,
                     word: Number.isFinite(cry.wordAt) ? active - cry.wordAt : null,
                     shed: Boolean(cry.shed), closed: Boolean(cry.closed)},
        noise: Number.isFinite(voice?.soundAt) ? shellTicks(state) - voice.soundAt : null,
        hiccups: state.hiccups || undefined,
        touched: Number.isFinite(state.touchedAt) ? active - state.touchedAt : null,
        block: state.diaper?.block ?? state.pendingBlock,
        seatCry: state.lastSeatCry === null ? null : shellTicks(state) - state.lastSeatCry,
        held: duration(state.lastHeldOrTickled), dirty: duration(state.dirtySince), hungry: duration(state.hungrySince)
      };
    };
    // Keep the same instant through repeated switches before the next step.
    section.nextCareAt = () => state.careDeadline && (state.careDeadline === careDeadline ? due :
      origin + (state.careDeadline + 1) * 17);
    if (want && doc.dispatchEvent) sendBabyEvent(doc, "request", {concept: want.concept});
  }
  return state;
}

// Keep the phase of shell checks across group changes. Only the handoff wraps at 840.
// Earlier frames do not count toward this baby's illness or time in the hand.
function shellTicks(baby) {
  return baby.minuteOffset + baby.developmentTicks + baby.awayTicks;
}

// Sprite_Hand draws two filmstrips alongside the baby. JumpCut shows the first frame
// immediately, then RunUpdate takes one frame per tick, including that first frame
// (0x6687b3, 0x668bb3, 0x6691e7). Pointer movement only changes the attachment points.
export function pickupHands(doc, pose, clock, anchors) {
  let frames, pair, timer = null, age, frame, opening, landing, fixedTurn;
  function stop() {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    pair?.forEach(image => image.remove());
    pair = null;
  }
  function place() {
    if (!pair) return;
    const points = anchors();
    if (!points) return stop();
    // GrandmaGo and GrandmaReturn fix the grip throughout the journey (0x53e104–0x53e126).
    const {head, seat} = points, turned = fixedTurn ?? points.turned;
    // DoHandCursorsHoldingBaby maps universal balls 1 and 17 to balls 63 and 70.
    // The left sprite uses the right hand strip and vice versa (0x53a42b, 0x53e038).
    const draw = (image, name, [x, y], dx, dy) => {
      const {src, width, height} = frames[name + (opening ? "Bwd" : "")][Math.max(0, frame - 1)];
      image.setAttribute("x", x + dx - Math.floor(width / 2));
      image.setAttribute("y", y + dy - Math.floor(height / 2));
      image.setAttribute("width", width);
      image.setAttribute("height", height);
      if (image.getAttribute("href") !== src) image.setAttribute("href", src);
    };
    // On a floor landing only the left hand pulls away, two pixels per update
    // (BabyStateDropped, 0x53cc7b and DoHandCursorsHoldingBaby, 0x53e216–0x53e22e).
    const pull = opening && landing ? frame * 2 : 0;
    draw(pair[0], "RBRH", turned ? seat : head, turned ? 0 : -20 + pull, turned ? 35 - pull : 40);
    draw(pair[1], "RBLH", turned ? head : seat, turned ? 20 : 0, turned ? 40 : 30);
  }
  function tick() {
    timer = null;
    if (frame === 14) return stop();
    frame++;
    if (++age === 12) pose.before(...pair);
    place();
    if (pair && (frame < 14 || opening)) timer = clock.setTimeout(tick, 30);
  }
  function start({turned} = {}) {
    stop();
    fixedTurn = turned;
    if (!frames) {
      const data = doc.getElementById("babyz-pickup-hands");
      if (!data) return;
      frames = JSON.parse(data.textContent);
    }
    pair = ["left", "right"].map(side => {
      const image = doc.createElementNS(pose.namespaceURI, "image");
      image.setAttribute("data-pickup-hand", side);
      image.setAttribute("pointer-events", "none");
      return image;
    });
    pose.after(...pair);
    opening = false;
    age = frame = 0;
    place();
    if (pair) timer = clock.setTimeout(tick, 30);
  }
  function release(floor = false) {
    if (!pair) return;
    opening = true;
    landing = floor;
    frame = 0;
    place();
    if (pair && timer === null) timer = clock.setTimeout(tick, 30);
  }
  return {start, place, release, stop};
}

// Keep a single hand when babies overlap. The frontmost drawing with a hit ball wins the press.
const roomHands = new WeakMap();
const pettingScenes = new WeakSet();

export function bindBabyPicking(doc, roomPose, onHold, clock = globalThis, onCue, onScuffle, onResume, onFeeding,
                                baby, signal = null) {
  const status = doc.getElementById("baby-touch");
  if (!status || !roomPose) return;
  const onSignal = (target, type, handler, opts) => listenWithSignal(signal, target, type, handler, opts);
  const scene = roomPose.closest(".scene");
  const input = roomHands.get(scene) ?? {hands: new Map(), primary: null};
  const {hands} = input;
  const actor = doc.prefix || "main";
  const frameBalls = new Map();
  const floors = roomPose.dataset.roomFloors?.split(",").map(Number);
  let heldPointer = null, lifted = false;
  let lastPointer = null;
  let heldTimer = null;
  let heldControls = [];
  let descentTimer = null;
  let departing = null;
  let joining = null;
  // The Kitchen's high chair seat (Sprite_HighChair_X1::GetSitAlignPoint), and the baby's state while it sits there.
  // The Nursery's crib and sleep keep their state there too (babyz/sleep.md).
  const chairPoints = [scene.dataset?.chairSit, scene.dataset?.secondChairSit].map(at => at?.split(",").map(Number));
  let seat = null;
  // The toy the baby holds, its control sprite at field 0x39fc (babyz/toys.md#playing-with-the-toy).
  let carried = null;
  // A held baby's sleep: its held sleep level, 100 while it sleeps in the hand, the shake count and the state its last
  // held action ended in (BabyStateHeld, VA 0x539c4c).
  let heldSleep = null;
  // Whether the hand let the baby go asleep, field 0x4730 still at 100 until state 7 ends (VA 0x53c8ab).
  let droppedAsleep = false;
  // Held and dropped states clear byte 0x51ec on each call (0x539ca7, 0x53bde5). Keep the
  // landing's first action free of floor clipping until the next update (babyz/autonomous-play.md#the-crawl).
  let horizonPush = true;
  // The crawl's collisions (dodge, collide): the toy that LocomoteToSprite1 last went to (field 0x4680) and the
  // interactor (field 0x540c), each null for the cursor, a point or no sprite, and HandleDodging's point of the leading
  // hand and draw point of the update before (fields 0x4694 and 0x469c). InitBabySprite clears all four (VA 0x58261f).
  // The page keeps no draw point until an update stores one, where the original keeps 0.
  let locomotionTarget = null, interactorToy = null, leadHand = [0, 0], lastPlace = null;
  let dodgeSide = 0, stopSize = 0, chestFront, peerFix;
  // The baby's turn, the rotation fudger's value in 256ths of a turn, 0 facing the player
  // (babyz/autonomous-play.md#turning-back-into-the-room). The rule that turns a baby crawling out of the room back
  // into it sets another (animateOnscreen), the spins of state 45 turn it step by step (locomote), the hand, a drop and
  // the places it is put on aim it (showHeld, aimTurn), and the alignment of two actions whose headings differ adds the
  // difference (alignWith). The page turns the baby back to 0 when it enters or leaves a room (faceForward), on a page
  // without the spins where a plan turns the baby toward the player (faceUserFirst), and before it shows a prepared
  // frame, which exists at turn 0 only (showFrame). Byte 0x7568, which keeps the rule from turning the baby again until
  // state 31 starts again (turnedBack).
  let turn = 0;
  let turnedBack = false;
  // The rotation fudger at field 0x1d0 (aimFudger): its aim target, null while it does not aim (mode 0, Fudger::Reset,
  // VA 0x4ae49d, or a drift of 0, SetDriftTarget, VA 0x4ae644, which both keep the velocity), and `on` while the shown
  // action's script or the baby's state has switched the aim on (enableFudgeAim1(0), the baby's byte 0x204 clear).
  // `drift` is the tub's drift while the fudger drifts (bathCues), null otherwise.
  const rotation = {target: null, velocity: 0, top: 10, step: 10 / 3, on: false, drift: null};
  function aimTurn(target) {
    // The update of a state that aims the baby's body: it switches the aim on and takes SetAimRate(400) (VA 0x4ae5f2).
    // Its SetAimTarget puts the fudger back in aim mode, which ends a drift (VA 0x4ae505).
    Object.assign(rotation, {target, top: 4, step: 4 / 3, on: true, drift: null});
  }
  // The roll fudger at field 0x288 (aimFudger), which leans the baby in the picture's plane: UpdateFudgers keeps its
  // value in the ball state's roll (VA 0x4e5b6b), and the place shows it as its data-roll. InitBabySprite gives it
  // SetDefaultAimRate(2000, 2, 90, 4), a top speed of 20 with half of that as the step and a lead of 4
  // (VA 0x582f7c-0x582f9f). Its aim `target` is null while it does not aim, and `align` holds an alignment to 0.
  const lean = {target: null, velocity: 0, top: 20, step: 10, lead: 4, align: null};
  let roll = 0;
  function alignLean() {
    // BabySprite::NewState aligns a roll that is not 0 to 0 over 5 updates as the baby enters any state but the held
    // one, 24 (SetupAlign(0) and AlignOverStepsGo(5), VA 0x5885fc, 0x588723-0x58873f). Each update adds a fifth of the
    // way to a sum and moves the roll by the change of its whole part (DoFudgeModeAlign, VA 0x4aee60).
    if (roll) lean.align = {by: normalizeTurn(-roll) / 5, sum: 0, left: 5};
  }
  function stepLean() {
    // The roll's update in the pop of each frame, after the rotation's (UpdateFudgers, VA 0x4e5b6b).
    const align = lean.align;
    if (lean.target !== null) roll = aimFudger(lean, roll);
    else if (align) {
      const before = Math.trunc(align.sum);
      align.sum += align.by;
      roll = normalizeTurn(roll + Math.trunc(align.sum) - before);
      if (--align.left === 0) lean.align = null;
    }
    if (roll !== shownRoll) {
      shownRoll = roll;
      roomPose.setAttribute("data-roll", String(roll));
    }
  }
  let shownRoll = 0;
  // The turn the baby's place shows, its data-turn, which the place lacks until the turn first changes.
  let shownTurn = 0;
  function showTurn() {
    if (turn === shownTurn) return;
    shownTurn = turn;
    roomPose.setAttribute("data-turn", String(turn));
  }
  // The layers the place shows the baby with (babyz/live-drawing.md#the-layers): the frame of the layered action on
  // slot 0, then the mouth's and the brows' (faceLayers), each as the pair that names the moves it adds to the frame
  // shown, and "tears" for the tears' balls (babyz/live-drawing.md#the-tears). The place carries them as its
  // data-layers for the module that draws the live frames (web/babyz/live-models.mjs). A page that holds no layer
  // frames names the tears alone.
  let shownLayers = "";
  function showLayers() {
    const {layer, handLayer} = baby;
    const layers = [layer?.pairs[layer.shown], ...faceLayers(baby.face), handLayer?.pairs[handLayer.shown],
                    voice?.tears.shown && "tears"].filter(Boolean).join(" ");
    if (layers === shownLayers) return;
    shownLayers = layers;
    roomPose.dataset.layers = layers;
  }
  function faceForward() {
    turn = 0;
    showTurn();
    Object.assign(rotation, {target: null, on: false});
    // The page sets the baby upright at once too.
    Object.assign(lean, {target: null, velocity: 0, align: null});
    roll = 0;
    if (shownRoll) roomPose.setAttribute("data-roll", String(shownRoll = 0));
  }
  const grip = pickupHands(doc, roomPose, clock, () => {
    const frame = doc.getElementById(shownId())?.dataset;
    if (frame?.headBall && frame.landingBall) {
      return {head: ballPoint("headBall"), seat: ballPoint("landingBall"), turned: turn > 0};
    }
  });
  function stopDescent(pickup = false) {
    if (lessonTurn) reportLesson(null);
    grip.stop();
    joining?.stop();
    joining = null;
    baby.fromGrandma = false;
    seat?.unwatchCrib?.();
    if (descentTimer !== null) clock.clearTimeout(descentTimer);
    descentTimer = null;
    // A baby that leaves the floor leaves the tickle's state, the play at an instrument and the suckle's state too
    // (leaveTickle, leaveMusic, leaveSuckleSprite).
    leaveTickle();
    stopPetting();
    stopSupporting();
    if (hand?.toy === null) hand = null;
    leaveMusic();
    leaveFight();
    leaveSuckleSprite();
    if (seat?.state === "suckle") endSuckle(seat.toy);
    // Leaving state 23 restores the spoon (RestoreSpoon through slot +0x654 on exit, 0x59e5d3).
    if (seat?.state === "handfed" || seat?.floorFed) restoreSpoon();
    // An open mouth shuts on exit. A bite already taken keeps its layer until the swallow asks for the rest mouth.
    if (seat?.state === "handfed" || seat?.floorFed) shutOpenMouth();
    // ResetStack on pickup leaves the voice layer playing. BabyStateHeld checks its remaining frames (0x53a205).
    if (!pickup && !eating()) baby.layer = null;
    // ResetCharacter clears slot 3 too. A pickup only resets the main stack.
    if (!pickup) baby.handLayer = null;
    // The exit of the state takes its emotion away, so the baby's next expression opens the eyes of one that slept
    // (express). HandleCrying keeps a crying baby's eyes sad in the hand.
    unfeel(seat?.emotion);
    droppedAsleep = false;
    if (voice?.cry) askEyes("sad");
    // The exits of the high chair's states, the crib's, sleep's, the tub's and the couch's free the baby to talk
    // (0x5c5753, 0x58afbe, 0x59eaf6, 0x5c817e, 0x564c6d, 0x5c9451-0x5c945b, 0x5c7910).
    if (["seated", "suckle", "handfed", "crib", "sleep", "bath", "couch"].includes(seat?.state)) goals.free.talk = true;
    // Those of the bottle's state, the hand-feeding's, the crib's, sleep's and the drop onto a ledge turn its automatic
    // look on (0x58afce, 0x59eb06, 0x5c816e, 0x564c5d, 0x5c35bb).
    if (["suckle", "handfed", "crib", "sleep", "ledgedrop"].includes(seat?.state)) goals.free.look = 2;
    // Leaving state 3 turns automatic talking on and the look mode to 2, and a baby without its bubble suit that wears
    // no diaper gets a clean White Diaper (VA 0x5c4b75-0x5c4be6, ForceADiaperOnIfNeeded at VA 0x5975d7), whose
    // ForceFlatClothingOn sets the status to 0 (VA 0x597b5c-0x597b79).
    if (seat?.state === "table") {
      // Its exit resets the roll fudger, which stops it where it is: the fudger has no target of its own
      // (Fudger::Reset, VA 0x5c4c01, 0x4ae49d).
      Object.assign(lean, {target: null, top: 20, step: 10});
      Object.assign(goals.free, {look: 2, talk: true});
      forceDiaperIfNeeded();
    }
    seat = null;
    tieToCrib(false);
    drawParts();
    showLayers();
    if (departing) {
      // A room change or pickup can interrupt a departure already saved by storage-page.
      const done = departing;
      departing = null;
      done();
    }
  }
  function floorAt(x) {
    const column = Math.floor(x / Number(roomPose.dataset.floorCell));
    return floors[Math.max(0, Math.min(floors.length - 1, column))];
  }
  function hitBalls(id) {
    // A frame's drawn balls, parsed once for each text: a live frame shown at another turn carries its balls there
    // (web/babyz/live-models.mjs).
    const text = doc.getElementById(id).dataset.hitBalls;
    if (frameBalls.get(id)?.text !== text) frameBalls.set(id, {text, balls: JSON.parse(text)});
    return frameBalls.get(id).balls;
  }
  // A ball omitted from the picture can still anchor tears and head care.
  // Older prepared frames only have hit circles for visible balls.
  function eyePoint(index) {
    const id = shownId(), frame = doc.getElementById(id);
    const point = frame.dataset.eyePoints?.split(" ")[index - 35];
    if (point) return point.split(",").map(Number);
    return hitBalls(id).find(([ball]) => ball === index)?.slice(1, 3);
  }
  function drawRect([x, y] = translation()) {
    // The page's frame rectangle: the visible balls plus five pixels, as data-frame-height measures it.
    const id = shownId();
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [, bx, by, r] of hitBalls(id)) {
      [left, top] = [Math.min(left, bx - r), Math.min(top, by - r)];
      [right, bottom] = [Math.max(right, bx + r), Math.max(bottom, by + r)];
    }
    return [x + left - 5, y + top - 5, x + right + 5, y + bottom + 5];
  }
  function showAndShift(id) {
    // A new turn moves the model origin (showFrame).
    const [dx, dy] = showFrame(id);
    if (!dx && !dy) return;
    const [x, y] = translation();
    roomPose.setAttribute("transform", `translate(${x + dx} ${y + dy})`);
  }
  function playFrames(prefix, done, watchedToy = null) {
    const first = doc.getElementById(prefix + "0");
    if (!first) return;
    if (clock.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let index = 0;
      while (doc.getElementById(prefix + (index + 1))) index++;
      showAndShift(prefix + index);
      if (done) descentTimer = clock.setTimeout(done, 30);
      return;
    }
    function advance(index, frame) {
      descentTimer = null;
      if (rotation.on) {
        if (watchedToy && toyThere(watchedToy)) lookAt(watchedToy);
        else look("user");
      }
      showAndShift(prefix + index);
      if (Number(frame.dataset.cueMask) & (1 << 24)) onCue?.();
      const next = doc.getElementById(prefix + (index + 1));
      if (next) {
        descentTimer = clock.setTimeout(() => {
          carriedUpdate();
          advance(index + 1, next);
        }, 30);
      } else if (done) descentTimer = clock.setTimeout(done, 30);
      else finishBiteWhenStill();
    }
    advance(0, first);
  }
  function resumeAfterLanding() {
    // The update after the final landing frame finds the script queue empty (0x4e39b5-0x4e39ed):
    // BabyStateDropped enters BabyStateGimmeSpace (0x53cb6b), which resumes the planner in that
    // same update (0x53d198-0x53d1e5). Resuming deletes the finished goal and draws a new one at once, whose plan
    // starts its first action (playScript).
    descentTimer = null;
    carriedUpdate();
    droppedAsleep = false;
    // The page ends the landing's aim here (babyz/autonomous-play.md#the-turn-in-the-hand).
    Object.assign(rotation, {target: null, on: false});
    // Where the pose view holds the reach, the floor's updates run the goals and take an offered toy.
    if (doc.getElementById("reach-0")) {
      enterFloor();
      goals.resumeAfterHeld(true);
      descentTimer = clock.setTimeout(seatUpdate, 30);
      return;
    }
    goals.resumeAfterHeld(true);
    // A baby lifted from its crib or high chair has lost that goal, and the next update draws one.
    if (goals.active().id === -1) {
      descentTimer = clock.setTimeout(() => {
        descentTimer = null;
        goals.update();
        finishBiteWhenStill();
      }, 30);
    } else finishBiteWhenStill();
  }
  // The turn BabyStateDropped aims at from the landing on, which it draws as the hand lets the baby go (release).
  let landingTurn = 0;
  function landingToy() {
    // BabyStateDropped fixes the body aim at release. Only the eyes and head can keep following a moving toy.
    // The first closest toy in front wins, strictly inside 150 pixels (0x53c3f8-0x53c6d8).
    const from = drawPoint(drawRect());
    let closest = null, distance = 150;
    for (const toy of areaToys({rootedOnTray: true})) {
      if (toy.dataset.chestSlot !== undefined || toy.dataset.shelfSlot !== undefined) continue;
      const to = drawPoint(heldRect(toy));
      const gap = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]));
      if (gap >= distance) continue;
      const angle = pointAngle(from, to);
      if (angle !== 0x7fff && Math.abs(angle) >= 64) continue;
      closest = toy;
      distance = gap;
      landingTurn = angle === 0x7fff ? 0 : angle;
    }
    return closest;
  }
  function playLanding(fell = false, watchedToy = null) {
    // Every update after the fall aims at the chosen turn (0x53ca14-0x53cac0).
    // The one that ends a fall pushes action 20 instead (0x53c9ca-0x53ca07), so that its first
    // frame comes at the turn the baby fell with (babyz/autonomous-play.md#the-turn-in-the-hand).
    aimTurn(landingTurn);
    rotation.on = !fell;
    if (fell) look("user");
    playFrames("landing-", resumeAfterLanding, watchedToy);
    rotation.on = true;
  }
  function comingHomeRequest() {
    // BabyStateGrandmaReturn calls to the player on landing. Visit 1 or half of visits 2–4
    // add goal 39 directly, before its ordinary filter can draw it (0x567e2c–0x567f65).
    if (!baby.fromGrandma || !seeksLive) return false;
    baby.fromGrandma = false;
    if (voice) callForPlayer();
    if (baby.visits !== 1 && !(baby.visits < 5 && percentChance(50))) return false;
    setWant(31, 50);
    return true;
  }
  function pickupSequence(frame) {
    // Actions 286 and 2 lift with action 17 as the landing does (0x5944ad).
    return frame.startsWith("entry-reference-") ? "held-reference-"
      : doc.getElementById(frame.startsWith("planner-") ? "landing-0" : frame)?.dataset.pickupSequence;
  }
  onSignal(doc, "babyz-grandma-depart", event => {
    if (roomPose !== doc.getElementById("room-entry-pose") || roomPose.dataset.babyAbsent === "true" ||
        roomPose.getAttribute("display") === "none" || heldPointer !== null || reduced() || departing) return;
    const id = shownId(), pickup = pickupSequence(id);
    if (!pickup || !doc.getElementById(pickup + "0") || !doc.getElementById("held-still-0") ||
        !doc.getElementById(id).dataset.landingBall) return;
    // BabyStateGrandmaGo (0x566a3a–0x566ba3) carries universal ball 17 from its
    // current position. The draw point sets both the destination and deadline.
    const left = shellRect()[0], [x, y] = drawPoint(drawRect());
    const target = [left - 1000, y - 200], start = ballPoint("landingBall");
    const updates = Math.abs(Math.trunc((x - target[0]) / 15));
    const motion = {release: [0, 0], glide: descentPositions(start, target, updates)};
    onHold?.();
    stopDescent();
    // FlyOffToGrandmasHouse resets the character before entering state 21
    // (0x598b42). A waiting voice token survives the cleared action layers.
    goals.deleteAll(-1);
    goals.setProcessing(false);
    baby.emotions?.splice(0);
    letGo();
    // ResetCharacter clears the tub at +0x5444 before GrandmaGo checks it.
    // A suit already worn stays on (0x58e494–0x58e4d7, 0x5666a5–0x566756).
    if (diaperStatus() === 2) forceDiaperIfNeeded();
    alignLean();
    // GrandmaGo looks forward and aims the head before requesting sound type
    // 12 (0x5667ed–0x566833, 0x434e3e). The first empty stack asks for Grandma.
    goals.free.look = 0;
    look("forward");
    look("aim", {fudger: 3, target: -32});
    if (doc.getElementById("layered-34")) requestSound(34);
    Object.assign(rotation, {on: true, target: 64, drift: null});
    pickupEmotion();
    let group = pickup, frame = 0, step = 0;
    function carry() {
      descentTimer = null;
      if (step) carriedUpdate();
      if (!doc.getElementById(group + frame)) {
        // The first empty stack requests concept 32, with drama 1 (0x566f67–0x567094).
        if (group === pickup && voice) {
          const token = askToken(32);
          reply({syllables: token.syllables, tone: 0}, token.actions[0]);
        }
        group = "held-still-";
        frame = 0;
      }
      showFrame(group + frame++);
      if (step) {
        glide(motion);
        grip.place();
      } else {
        const [bx, by] = pairOf(shownId(), "landingBall");
        roomPose.setAttribute("transform", `translate(${start[0] - bx} ${start[1] - by})`);
        grip.start({turned: true});
      }
      if (step >= updates || drawRect()[2] <= left || reduced()) return stopDescent();
      step++;
      descentTimer = clock.setTimeout(carry, 30);
    }
    departing = event.detail.done;
    event.preventDefault();
    carry();
  });
  function bringHome() {
    if (!baby.fromGrandma || !seeksLive || !floors || !doc.getElementById("held-reference-0") ||
        !doc.getElementById("held-still-0") || !doc.getElementById("landing-0")) return false;
    // BabyStateGrandmaReturn (0x56733a–0x567905) brings universal ball 17 in from the left.
    // BabyMatch and the type-30 match test (250, horizon), including the top
    // and left edges. Obstructions can lower the path, never raise it (0x5677cc).
    const [left, , , bottom] = shellRect(), floor = floorAt(250);
    const covers = ([l, t, r, b]) => l <= 250 && 250 < r && t <= floor && floor < b;
    const chairs = [scene.dataset?.chairRect];
    if (scene.dataset?.secondChairRect && doc.getElementById("second-chair")?.getAttribute("display") === null) {
      chairs.push(scene.dataset.secondChairRect);
    }
    const blocked = chairs.some(rect => rect && covers(rect.split(",").map(Number))) ||
      [...hands].some(([pose, other]) => pose !== roomPose && areaBaby(pose, other.seat()) && covers(other.peer()));
    const horizon = blocked ? Math.max(floor, bottom - 200) : floor;
    const start = [left - 250, horizon - 50], target = [left + 300, horizon + 50];
    const motion = {release: [0, 0], glide: descentPositions(start, target, 30)};
    enter();
    turn = -64;
    // The homecoming emotion about the player starts before the pickup (0x567951–0x567a42).
    pickupEmotion();
    let step = 0, group = "held-reference-", frame = 0;
    function carry() {
      descentTimer = null;
      if (step) carriedUpdate();
      if (step === 30 || reduced()) {
        grip.release();
        // The hold ends and the greeting starts with action 20. Let the landing finish
        // before the floor planner acts on the request (0x567dc6–0x567e54).
        rotation.target = rand2(-10, 10, random);
        const ask = comingHomeRequest();
        playFrames("landing-", () => {
          rotation.target = null;
          rotation.on = false;
          entered(null, ask);
        });
        rotation.on = true;
      } else {
        // After the pickup, repeat the still hold (action 19) until the landing.
        if (!doc.getElementById(group + frame)) {
          group = "held-still-";
          frame = 0;
        }
        showFrame(group + frame++);
        descentTimer = clock.setTimeout(carry, 30);
      }
      if (step || reduced()) glide(motion);
      else {
        const [x, y] = pairOf(shownId(), "landingBall");
        roomPose.setAttribute("transform", `translate(${start[0] - x} ${start[1] - y})`);
      }
      if (!step && !reduced()) grip.start({turned: false});
      else grip.place();
      step++;
    }
    carry();
    return true;
  }
  function entered(followUp = scripts?.followUp, request) {
    // The update after the entry action's last frame. Plan 10 plays the entry action and its follow-up in state 31,
    // whose pop finds the queue empty there and ends the step with status 3 (0x539b89-0x539b9f). The plan succeeds,
    // BabyGoalEmotional::Execute gives the goal status 5 (0x545a4b), and UpdateGoals deletes it and draws the next goal
    // in the same update. Where the pose view holds the follow-up, state 31 pops it in this update, and the step ends
    // when the follow-up has played (babyz/autonomous-play.md#fresh-entry). PlayScript3 pushes it with script -1, which
    // uses the baby's next script choice. A pickup during the entry stops it, and the
    // landing ends goal 8 instead. On the house page a room the baby is not in starts no baby.
    if (goals.active().id !== 8 || seat || heldPointer !== null || roomPose.getAttribute("display") === "none") return;
    if (doc.getElementById("reach-0")) {
      enterFloor();
      // State 31's entry clears byte 0x7568 (playScript).
      turnedBack = false;
      if ((request ?? comingHomeRequest()) && doc?.babyzBehaviorAllowed?.(39) !== false) {
        goals.addGoal({id: 39, priority: 99});
        goals.update();
      } else if (followUp) {
        const count = scripts.actions[followUp].length;
        seat.queue.push(metascript(followUp, choose(count)));
        floor();
      } else goals.setPlanStepStatus(3);
      descentTimer = clock.setTimeout(seatUpdate, 30);
      return;
    }
    goals.setPlanStepStatus(3);
  }
  // The high chair and the Milk Bottle (babyz/feeding.md). The baby's script queue is seat.queue, one frame per update.
  const random = () => Math.floor(clock.Math.random() * 32768);
  const reduced = () => clock.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function shownId() {
    const id = roomPose.getAttribute("href").slice(1);
    return doc.prefix && id.startsWith(doc.prefix) ? id.slice(doc.prefix.length) : id;
  }
  const pairOf = (id, key) => doc.getElementById(id).dataset[key].split(",").map(Number);
  // The goal manager runs once in each of the baby's updates, which the shell counts (g_ShlGlobals + 0x67c), and its
  // plans start the page's states (babyz/autonomous-play.md#the-goal-manager). InitBabySprite adds goal 8 at
  // priority 99 (0x5862a2-0x58633e).
  // BabySprite::AreWeAsleep (slot +0x418, VA 0x58e202): asleep in the crib or on the floor.
  const areWeAsleep = () => Boolean(seat?.asleep && (seat.state === "crib" || seat.state === "sleep"));
  const goals = createGoalManager({
    // Plan and step ages both use the house frame, including time held or in another room (0x5adeff).
    frames: shellFrame,
    asleep: areWeAsleep,
    goalAllowed: id => doc?.babyzBehaviorAllowed?.(id) !== false,
    objectWord(concept) {
      if (baby?.voice?.words?.objectWord?.(concept)) doc.dispatchEvent(new Event("babyz-new-word"));
    },
    started: name => onResume?.(name),
    generate: generateGoal,
    playScript, lookAround, highchair: enterSeated, inCrib: enterCrib, sleep: startSleep, changingTable: enterTable,
    onPillow: enterPillow, sitOnCouch: enterCouch, slideDownSlide: enterSlide, bathtub: enterBath, reach: reachFor, reachFails, random,
    locomoteToCursor,
    disco(player) {
      // The baby name uses strcmp. Only the five filename bytes ignore case (0x56ab03).
      return scripts?.actions[663] && (stored?.adoptionName === "Travolta" || /^disco/i.test(player.song?.()));
    },
    dancePartners() {
      const partners = [];
      for (const [pose, other] of hands) {
        if (pose !== roomPose && inView(pose) && other.canJoinDance()) partners.push(pose);
      }
      return partners;
    },
    meeting(pose) {
      // A crib or couch keeps the recipient in the room. Its priority 100 sit
      // blocks a reply, but the visitor can still bring or throw a toy.
      const other = visiblePlaymate(pose);
      if (!other || seat.state !== "floor") return null;
      const relation = baby.relations.get(other.baby);
      if (!relation) return null;
      return {value: relation.value, together: other.greeting(roomPose), get rect() { return other.peer(); }};
    },
    greet(pose, action) {
      const peer = hands.get(pose).baby;
      // SetWhenLastInteractedWithOtherBaby before each PlayScript3 (0x56c757-0x56c7b3).
      baby.relations.set(peer, {...baby.relations.get(peer), lastInteraction: now()});
      playScript(action);
    },
    reactToThrow,
    recordThrowHit(pose) {
      // A hit appends a separate row with time zero before updating the ordinary
      // interaction time (0x578c8e–0x578dfe). The two clocks are read independently.
      const peer = hands.get(pose)?.baby;
      if (!baby.throwHit || !peer) return false;
      baby.relations.set(peer, {...baby.relations.get(peer), lastThrow: 0, lastInteraction: now()});
      return true;
    },
    findGift,
    spriteWord(toy) {
      // Only a known word makes a token. Draw the tone before requesting a voice (0x569113–0x5691e0).
      const concept = wantConcept(toy);
      const word = concept > 30 && voice?.tones && topicWord(voice.words, concept);
      if (!word || !knowsWord(baby.development[1], word)) return null;
      const tone = percentChance(50) ? 0 : 4;
      return {tone, ...askToken(concept, tone)};
    },
    offerGift(pose, toy) {
      (hands.get(pose).seat().greetings ??= []).push({event: 26, pose: roomPose, toy});
    },
    setWant, wantUrgency, gotConcept, offeredBlock, baseMoved, playBlocks,
    basePoint: toy => drawPoint(heldRect(toy)),
    // Plan 43. Mark the request to the player separately from the search itself.
    want: () => baby.want?.concept ?? -1,
    markPlayerWant: () => setJustOccurred(baby.dramaEight, shellFrame(), DRAMA_EIGHT.period),
    markSearch,
    corePose, babblePose, findWant, searchPoint, fullness: () => fullness(),
    foundWant(toy) {
      seat.lookedAtToy = {toy};
      const sprite = toySprite(toy);
      return sprite.noisy > 0 ? sprite : toy;
    },
    askToken,
    lookAside(left) {
      look("forward");
      look("aim", {fudger: 3, target: left ? rand2(30, 40, random) : rand2(-40, -30, random)});
      look("aim", {fudger: 4, target: rand2(0, 20, random)});
    },
    canCrawl: () => baby.development[0] >= 1, tryToStand, tryToWalk, comforting, cryFor: concept => voice && setCryingStage(0, concept),
    // AddEmotion and DeleteEmotionByID for the emotions of plans 7, 28, 29 and 30 (babyz/live-drawing.md#the-emotions).
    feel, unfeel,
    // The walk toward a toy (babyz/autonomous-play.md#walking-toward-a-toy): LocomoteToSprite1 with the toy, whether
    // the toy is still shown in the room, its size adjective, whether its draw point lies less than `margin` pixels
    // below the horizon there (IsSpriteAboveHorizon1 with no margin, VA 0x5d68ce), and whether its location lies above
    // the baby's.
    locomoteToSprite, toyThere, canInvestigate, rootedToy,
    learnToy(toy) {
      // LearnAboutSprite creates a neutral association before the look event (0x56ed22–0x56eda6).
      const id = Number(toy.toyClass ?? toy.dataset.toyClass);
      if (!baby.spriteAssociations.has(id)) {
        baby.spriteAssociations.set(id, 0);
        baby.rememberToy?.(id);
      }
      seat.lookedAtToy = {toy, includePeerToy: true};
    },
    // Step 1 of plan 11 (babyz/travel.md#arriving): a baby whose rectangle's left edge lies left of the room keeps the
    // turn the plan drew, and the way in ends once that edge lies more than the drawn inset inside the room. It
    // answers whether the baby is still on its way.
    arriving() {
      const arrival = seat?.arrival;
      if (!arrival) return false;
      const [shellLeft] = shellRect();
      const [left] = drawRect();
      if (left < shellLeft) turn = arrival.turn;
      if (left <= shellLeft + arrival.inset) return true;
      seat.arrival = null;
      return false;
    },
    toySize,
    toyAboveHorizon(toy, margin) {
      const [x, y] = drawPoint(toy.rect ?? heldRect(toy));
      return y - margin < floorAt(x);
    },
    toyAbove: toy => drawPoint(heldRect(toy))[1] < drawPoint(drawRect())[1],
    // The pick-up and the swat (babyz/toys.md#playing-with-the-toy): PickUpSprite3 and SwatSprite1 with the toy,
    // whether the baby holds the toy, DetachSprites for it, and the toy's distance from the baby, draw point to draw
    // point and rounded (GetDistanceToSprite1, slot +0x41c).
    pickUp: pickUpSprite, swat: swatSprite, letGo,
    holding: toy => carried === toy,
    // The play with a held toy (babyz/toys.md#playing-with-the-toy): the sprite the baby holds, whether the page plays
    // the hold, DropSprite1 with byte 0x760c set or clear, and the point plan 27 goes to first, with LocomoteToPoint2.
    // A toy the hand has taken is no longer held (carryToy).
    heldSprite: () => carried && scene.dataset?.heldToy !== carried.id ? carried : null,
    playsHeld: () => holdsLive && seat?.state === "floor",
    drop: dropSprite,
    drawPlayPoint, locomoteToPoint,
    haulTo: () => haulTo,
    findHoardingSprite() {
      const toys = hoardingToys();
      return toys.length ? toys[(random() >> 2) % toys.length] : null;
    },
    // The throw and the bring (babyz/toys.md#throwing-the-toy): the hand's point, which the page takes for the
    // cursor's draw point, whether it lies left of the baby's draw point, LocomoteToSprite1 with the cursor in
    // locomotion mode 0, ThrowHeldSpriteAtSprite1 and WaitAndWatchSprite2.
    handPoint, findThrowTarget,
    throwLeft(target) {
      const point = throwPoint(target);
      return point && point[0] < drawPoint(drawRect())[0];
    },
    locomoteToHand: ({reach, tolerance}) => Boolean(handPoint()) &&
      locomoteToSprite(null, {reach, tolerance, area: 1, sit: false, hand: true}),
    throwHeld, watch: watchSprite,
    toyDistance(toy) {
      const [bx, by] = drawPoint(drawRect());
      const [tx, ty] = drawPoint(toy.rect ?? heldRect(toy));
      return Math.round(Math.hypot(tx - bx, ty - by));
    },
    // The turn the plans' step 0 tests, and the turn back to the player that stands in for their locomotion to the
    // cursor on a page without the spins (faceUserFirst).
    turn: () => turn,
    faceUser() {
      turn = 0;
    },
    // The poop's diaper status, SetDiaperStatus(1) and SetCurrentWordIWantToSay (diaper and soil below).
    diaper: () => baby.diaper?.status ?? 0,
    hasPause: () => seat?.state === "floor" && Boolean(scripts?.actions[48]) &&
      (baby.diaper?.status !== 1 || Boolean(scripts.actions[695])),
    hasRefusal: () => Boolean(scripts?.actions[347]),
    soil,
    beginLesson(phrase) {
      setJustOccurred(voice.dramaTwo, shellFrame(), 60);
      const attempt = beginTeaching(phrase, voice.tones, random);
      if (attempt) wantWord(phrase.concept, false);
      return attempt;
    },
    continueLesson(phrase, word, feedback) {
      // ReactToUserTeaching addresses this baby before scoring the reply, except
      // for concept 2 (0x59b04a–0x59b0de). The first learner to use a group reply
      // gets the next word. A choice made while the reply waited takes precedence.
      const audience = (doc.mainDocument ?? doc).getElementById("babyz-say-to");
      if (feedback.concept !== 2 && stored?.adoptionId && audience && !audience.hidden &&
          !audience.disabled && !audience.value) {
        audience.value = stored.adoptionId;
        audience.dispatchEvent(new Event("change"));
      }
      const next = teachWord(phrase, word, feedback, baby.development[1], voice.tones, random);
      if (next?.changes.length) onFeeding?.("word-strength", {changes: next.changes});
      return next;
    },
    topicWord(concept) {
      const word = topicWord(voice.words, concept, 0);
      return word && adjustVocalization(word, voice.tones, random, dislikesConcept(concept) ? 2 : 0);
    },
    lookAtSprite: sprite => sprite.rect ? lookAtTarget({sprite}) : lookAt(sprite.toy ?? sprite),
    looksAt: toy => baby.follows === toy, lookAt,
    lessonFinished(toy, playToy) {
      seat.lookedAtToy = {toy};
      // Goal 36 sets +0x75c4 only when the new search finds a toy for play (0x54f438).
      // RunUpdate counts down once per baby update, including time in the hand (0x5876d8–0x58770b).
      if (playToy) voice.repeatAfterLesson = baby.developmentTicks + 42;
    },
    speechStage: () => baby.development[1],
    phrase: () => voice.phrase, loud: () => voice.soundAt === shellFrame(),
    listen, reply, listenEyes: wide => askEyes(wide ? "wide" : "normal", tiredLevel(), false, wide),
    wantWord,
    // Keep one varied pronunciation with tone 0 (0x572fa0–0x573019). The speech stage
    // applies to each accepted request, after the wait, without a fallback sound.
    diaperWord: () => voice?.words && {syllables: topicWord(voice.words, 33, 0, random)?.phonemes, tone: 0},
    // The cry's plan (PLANS[6]): the crying stage at field 0x5490 and the crying sound at 0x54a8, the layered frames
    // left, RequestBabyVocalization, ResetStack(0, 5) on the floor, the offered sprite and the script state, and
    // SetJustOccured of drama variable 3.
    hasVoice: () => Boolean(voice),
    crying: () => Boolean(voice?.cry),
    cryingSound: () => voice?.cry?.sound ?? -1,
    aimCry: target => look("aim", {fudger: 4, target}),
    cryConcept: () => voice?.cry?.concept ?? -1,
    handToy: () => doc.getElementById(scene.dataset?.heldToy ?? ""),
    layerLeft: () => seat ? layerLeft() : 0,
    requestSound: action => {
      if (!voice || voice.token !== -1) return;
      requestSound(action);
    },
    resetStack() {
      if (seat?.state === "floor") keepRest();
    },
    offered: () => seat?.offered ?? null,
    scriptState: () => seat?.script,
    markCry() {
      setJustOccurred(voice.dramaThree, shellFrame(), DRAMA_THREE.period);
    },
    // The reaction to clothes (PLANS[30]): SetJustOccured of drama variable 6, its sounds, the draw point of the room's
    // mirror, its distance from the baby's, rounded, LookForward and the steps at the mirror.
    markClothed() {
      setJustOccurred(voice.dramaSix, shellFrame(), DRAMA_SIX.period);
    },
    clothesSound, goToMirror, admire,
    mirror: () => mirror,
    mirrorDistance() {
      const [x, y] = drawPoint(drawRect());
      return Math.round(Math.hypot(mirror[0] - x, mirror[1] - y));
    },
    lookForward: () => look("forward"),
    // Babble's vocalization: RequestBabyVocalization(token, 1) copies the babble's token, the action of its phoneme,
    // with drama variable 1 while no vocalization waits, and DumbDownVocalization draws for it (0x43530f, 0x434a5d,
    // 0x568bd5-0x568be9).
    vocalize(phoneme) {
      if (!voice || voice.token !== -1) return;
      voice.token = voice.babble[phoneme];
      voice.drama = 1;
      random();
    },
    // The plans' looks: LookAtRandomPoint, LookAtUser and LookAtUserEarCock, which opens the eyes wide (slots +0xfc,
    // +0xf4 and +0xf8).
    lookAtRandomPoint,
    lookAtUser: () => look("user"),
    lookAtUserEarCock,
    // The reaction to music (PLANS[7], babyz/autonomous-play.md#reacting-to-music): LocomoteToSprite1 with the Record
    // Player after ResetLocomoteVariables0 and a reach of 200, which goes to its drawn rectangle as to a toy's, the
    // energy, brain value 0, and its SetVal. Its WaitAndWatchSprite2 is the throw's (watch).
    // The chase uses the same walk with the moving sprite's current rectangle and a shorter reach.
    goToSprite: (sprite, options = {reach: 200, tolerance: 128}) =>
      locomoteToSprite(null, {area: 1, sit: false, point: drawPoint(sprite.rect), sprite, ...options}),
    energy: () => energy(),
    setEnergy: value => setCare({energy: value}),
    // The play at an instrument (PLANS[26], babyz/autonomous-play.md#playing-music). Step 0 puts the baby's location
    // sprite (field 0x53dc) at the instrument's location, its draw point (GetSpriteLocation1, slot +0x420), moved 100
    // pixels toward the baby's side when that point lies less than 75 pixels below the baby's draw point, and 100
    // pixels up, but at least 20 below the horizon there (slot +0x78 of the area, 0x571aa5-0x571b92). It resets the
    // locomotion variables, makes the instrument the sprite the look follows on the way (field 0x4690, 0x571bf7), sets
    // locomotion mode 9 and goes to that sprite with LocomoteToSprite1 (0x571be1-0x571c27). The page walks the same in
    // modes 9 and 4 as in mode 0 (locomoteToSprite): mode 9 changes only how a crawling baby moves, and mode 4 fails
    // the step for a baby that a dodge has linked to a sprite (field 0x5200), which the page does not keep.
    goToInstrument(toy) {
      const [x, y] = drawPoint(heldRect(toy)), [bx, by] = drawPoint(drawRect());
      const px = by > y - 75 ? x + (bx >= x ? 100 : -100) : x;
      return locomoteToPoint([px, Math.max(y - 100, floorAt(px) + 20)], {mode: 9, watch: toy});
    },
    // How far the bottom of the baby's draw rectangle lies below the instrument's (slot +0x38, 0x571e97-0x571eb3).
    bottomBelow: toy => drawRect()[3] - heldRect(toy)[3],
    musicStage: () => scripts.actions[549] ? baby.development[2] : 0,
    musicPartner, dockToDrum, playMusic, readBook, foodFight, landedAt: toy => seat?.landedAt === toy,
    facingBook(book) {
      const [left, top, right] = drawRect(), [l, t, r, b] = heldRect(book);
      return Math.abs(turn) >= 90 && top >= t - 50 && top <= b + 200 && right >= l - 50 && left <= r + 50;
    },
    // The suckle (PLANS[37], babyz/illness.md#the-medicine-on-the-pages): brain values 3 and 4, whether the hand holds
    // the sprite, IsLocomotionTargetReached with its second argument set, GetToyDistFromChrzMouth and SuckleSprite1.
    brain: number => brain(number),
    inHand,
    reached: (toy, move) => toy.rect ? targetReached({...move, sprite: toy}, drawPoint(toy.rect), true)
                                     : targetReached({...move, toy}, drawPoint(heldRect(toy)), true),
    mouthDistance: toy => suckleDistances(toy).toy,
    peerSuckling() {
      // GetOtherSuitableChrz checks one partner (0x5dacb0). With the preferred pointer clear
      // the first nondependent in the host list wins. The house draws only the primary baby
      // of each save, and uses drawing order for that list, as for a directed throw.
      const peer = [...hands.keys()].filter(pose => pose !== roomPose && inView(pose))
        .sort((a, b) => drawLevel(a) - drawLevel(b))[0];
      return Boolean(sucklingToy(hands.get(peer)?.seat()));
    },
    suckleSprite, feedOnFloor, stopFloorFeeding, eatHeld,
    feedingResult: () => seat.fromMouth ? 2 : seat.refusedFood ? 1 : 0,
    takeFoodOnFloor,
    moveFromFood() {
      const [x, y] = drawPoint(drawRect()), [dx, dy] = projectPoint(turn, -200);
      return locomoteToPoint([x + dx, y + dy]);
    },
  });
  // The baby's update count, stored scripts and voice (createBabyState). A place bound without the pose view keeps
  // its own and hears every word.
  baby ??= createBabyState(doc, random, () => binding, clock.performance?.now());
  const {voice, storedScripts} = baby;
  const choose = baby.chooseScript ?? scriptDraw(random);
  // The baby shows its rest face from the start (showLayers).
  showLayers();
  // The baby's eyelids (babyz/live-drawing.md#the-eyelids), on a page whose pose view gives their colors. The eye
  // routines of ScriptSprite aim them by an expression and a tired level, mostly GetTiredLevel's. The module that draws
  // the live frames steps and draws them (web/babyz/live-models.mjs). Some states ask in each of their updates for what
  // they asked before, so a request goes out only when it differs from the last one.
  const eyeData = doc.getElementById("baby-eyes");
  function askEyes(expression, tired = tiredLevel(), now = false, blink = false) {
    const asked = `${expression} ${tired}`;
    if (!eyeData || (!blink && asked === baby.eyes)) return;
    baby.eyes = asked;
    const detail = {place: roomPose, expression, tired, now};
    if (blink) detail.blink = true;
    doc.dispatchEvent(new CustomEvent("babyz-baby-eyes", {detail}));
  }
  function aimLid(fudger, target) {
    if (!eyeData) return;
    baby.eyes = "";
    doc.dispatchEvent(new CustomEvent("babyz-baby-eyes", {detail: {place: roomPose, fudger, target}}));
  }
  // Where the baby looks (babyz/live-drawing.md#the-turn-of-the-head): the module that draws the live frames aims the
  // head and the irises by the look the baby's state or script asks for and steps them with each frame shown
  // (web/babyz/look.mjs, which lists the kinds). `headTurn` is the head's turn in the last frame shown (showFrame).
  let headTurn = 0;
  function look(kind, detail = {}) {
    if (kind !== "aim") baby.follows = null;
    doc.dispatchEvent?.(new CustomEvent("babyz-baby-look", {detail: {place: roomPose, kind, turn, ...detail}}));
  }
  function lookAtRandomPoint() {
    look("point", {at: randomPoint(drawRect(), random)});
  }
  function lookAtUserEarCock() {
    look("earCock", {aims: earCockAims(random)});
    askEyes("wide");
  }
  function lookAt(target) {
    // LookAtSprite1 (slot +0x7f4, VA 0x52c47d) follows the middle of the sprite's current draw rectangle.
    // A sprite that is gone leaves the head and the eyes their last aims.
    const peer = hands.get(target)?.peer;
    // A visitor can have left between the start of a look around the room and its turn in the list.
    if (target.rect !== undefined) lookAtTarget({sprite: target});
    else look("follow", {at: () => inView(target) ? drawPoint(peer ? peer() : heldRect(target)) : null});
    baby.follows = target;
  }
  function inView(target) {
    if (target.nonGrabbableFlyingSprite) return Boolean(target.rect);
    if (hands.has(target)) return target.getAttribute("display") !== "none" && !scene.closest?.("[hidden]");
    return !target.closest?.('[display="none"]') && measurable(target);
  }
  let recordPlayer = null;
  function pushed({event, toy, at, sprite, musician, fromHand = false, playedByHand = false, wave}) {
    if (event === 1) {
      // EventList::PushEvent accepts direct Area listeners and merges duplicates
      // (0x5a39ac–0x5a3a46). HandleEvents runs after the toy has changed hosts.
      if (toy && walksLive && seat && areaBaby(roomPose, seat)) (seat.putAway ??= new Set()).add(toy);
      return;
    }
    // EventList::PushEvent only lists room broadcasts for a direct Area child (0x5a39ac).
    // Both the high chair and tub take over as host when their drops begin.
    if (seat?.chair !== undefined || inTub()) return;
    if (sprite?.type === 47) recordPlayer = sprite;
    // BabySprite::HandleEvents turns a baby free to look, as GetFreeToAutoLook answers (slot +0x510), toward the
    // sprite of event 13 or 17 with LookAtSprite1 (VA 0x5308c6-0x53094a), whose look follows the sprite's draw point
    // (babyz/rooms.md#the-outdoor-recordings).
    // HandleEvents marks a hit on the instrument in use even when the baby cannot turn to look
    // (0x5308c6-0x530906). Several hits within one update share one flag.
    if ((event === 13 || event === 17) && seat?.play?.music) {
      if (toy && seat.play.toy === toy) seat.play.music.tapped = true;
      // EventMusicalInstrument counts every hit by the hand on either instrument (0x532701–0x532744).
      if (playedByHand && sprite?.noisy > 0) seat.play.music.pendingHits++;
    }
    if ((event === 13 || event === 17) && goals.free.look) {
      if (toy) lookAt(toy);
      else if (sprite?.type === 47 && sprite.rect) lookAt(sprite);
      else look("follow", {at: () => at});
    }
    // The Record Player sends itself as the event's sprite (web/babyz/records.mjs). Where the page plays the dance,
    // event 17 about a sprite of toy type 47 calls EventMusic (slot +0x8b8, 0x530950-0x530987, 0x530f37), which
    // deletes every goal of a baby awake whose active goal's priority lies below 100 (DeleteAllGoalsBeyondIndex(-1,
    // 0), VA 0x5326a5-0x5326f8), and HandleEvents then searches the goals of context 0 (searchEventGoals,
    // babyz/autonomous-play.md#reacting-to-music). The player's events have the empty sprite as their second sprite
    // (VA 0x639615-0x639627, 0x639b3a-0x639b4e), so they do not count the baby as played with, which needs the cursor
    // there (GotPlayedWith, slot +0x8cc, 0x53100b-0x531030). The Floor Piano and the Drum send themselves as well
    // (web/babyz/intercom.mjs), and the page searches their events where it plays the music's goal 22. The
    // second sprite is the cursor for a press or the musician for a baby's hit (babyz/autonomous-play.md#playing-music).
    // A plush, the Back Yard's DistantDog and bunny, bubbles and butterflies also send events that search
    // context 0 (babyz/autonomous-play.md#other-events). EventList::PushEvent lists an event
    // only for a character whose host is an Area (VA 0x5a39ac-0x5a39d9), so the page searches theirs for a baby on the
    // floor, where it draws the walk live that the play with a plush needs (babyz/autonomous-play.md#other-events).
    if (fromHand) {
      // The cursor is second for a pickup (2), gentle release (3), wave (4) or throw (5).
      // The toy can already be in a different room, carried by the baby or back in storage.
      if (!walksLive || seat?.state !== "floor" || !toyThere(toy) || toy === carried ||
          (toy.dataset.toyKind === "block" && !blocksLive) || (handFood(toy) !== undefined && !eatsLoose)) return;
      sprite = toySprite(toy);
    }
    const here = sprite?.type === 47 && !fromHand ? dances : sprite?.noisy > 0 ? playsMusic : walksLive && seat?.state === "floor";
    if (!sprite || !here || (sprite.type === 39 && !readsBooks)) return;
    // HandleEvents introduces a new second baby before searching the instrument's goals.
    // The baby that made the sound and familiar listeners still process the normal hit.
    if (greetings && musician && musician !== roomPose) {
      const other = visiblePlaymate(musician);
      if (other?.seat().state === "floor" && !baby.relations.has(other.baby)) return meet(musician);
    }
    if (sprite.type === 6) {
      // HandleEvents sets byte 0x7611 and skips the search while building (0x530fd8-0x531006).
      // The fall can come from any tower, even while this baby asks for another block.
      const {plan} = goals.active();
      if (event === 17 && plan.id === 25) {
        if (plan.tower) plan.tower.fell = true;
        return;
      }
      if (!blocksLive || !toyThere(toy) || toy === carried || scene.dataset?.heldToy === toy.id) return;
    }
    if ((fromHand || playedByHand) && event !== 19 && event !== 8) onFeeding?.("played");
    searchAndAdd(eventGoalsHere(event, sprite, {fromHand}), event === 4 && fromHand ? wave : null);
  }
  // The glance (babyz/live-drawing.md#the-glance), on a page that draws where the baby looks. `cursor` is the pointer's
  // last event over the room (moveHeld).
  let cursor = null;
  // The flight of a toy thrown at the hand (throwSprite, fly).
  let flight = null;
  function handPoint() {
    // The cursor's draw point, which the throw and the bring go to (babyz/toys.md#throwing-the-toy): the page takes the
    // point of the pointer's last event over the room, and none before the pointer has moved there.
    const at = cursor && pointerIn(cursor, roomPose.ownerSVGElement);
    return at ? [Math.floor(at.x), Math.floor(at.y)] : null;
  }
  // Care, cries and the held voice request count active updates across pickups. The planner's clock
  // stops in the hand, and neither clock runs during the delay before a room reveals the baby.
  const activeTicks = () => baby.ticks + baby.carriedTicks;
  function carriedUpdate() {
    // An update of the baby in the hand, in its fall or in its landing. A baby let go asleep keeps its eyes closed, as
    // each update of state 7 asks (VA 0x53c8b9-0x53c8d6). A toy it threw flies on (fly).
    baby.carriedTicks++;
    const behind = fallFrontTears();
    developmentUpdate();
    // A held baby can hear a sound even while its planner is stopped (0x58807a).
    if (heldPointer !== null) {
      voiceRecognition();
      clearHeardWord();
    }
    environment();
    faceAndVoice();
    if (baby.emotions) stepEmotions(baby.emotions);
    showLayers();
    fallTears(behind.filter(tear => tear.start !== activeTicks()));
    attend();
    biorhythms();
    if (heldPointer !== null) baby.lastHeldOrTickled = baby.developmentTicks;
    fly();
    if (droppedAsleep) askEyes("closed");
  }
  function faceAndVoice(talk = true) {
    express();
    if (baby.face) stepFace(baby.face);
    advanceLayer(talk);
  }
  function faceUpdate() {
    developmentUpdate();
    faceAndVoice(false);
    if (baby.emotions) stepEmotions(baby.emotions);
    showLayers();
  }
  function feel(emotion, strength, {seconds = null, about = null, priority = 75} = {}) {
    // AddEmotion for an emotion of some seconds at 14 updates each, or of one that stays (addEmotion).
    const updates = seconds === null ? null : 14 * seconds;
    return baby.emotions && addEmotion(baby.emotions, {emotion, about, priority, strength, updates});
  }
  function unfeel(token) {
    if (baby.emotions && token) removeEmotion(baby.emotions, token);
  }
  // How long some emotions last, in seconds: rand2(2, 4) at a percentChance(50) and else rand2(3, 10).
  const aWhile = () => percentChance(50) ? rand2(2, 4, random) : rand2(3, 10, random);
  function express() {
    // HandleFacialExpressions (slot +0x864, VA 0x52deef), which runs in each of the baby's updates after the blink:
    // when the baby's expression is not the one its face shows, the brows, the mouth and the eyes get the layers of the
    // new one. It waits while the mouth asks for the open mouth's loop or the bite's script (InSpecialFacialExpression,
    // VA 0x52e3b5). The routines that ask for those forget the expression, so that the next one comes back to the face.
    if (!baby.emotions) return;
    const now = expressionOf(baby.emotions, Boolean(voice?.cry) || energy() < 10 || fullness() < 10);
    if (baby.expression?.every((value, i) => value === now[i])) return;
    if ([17, 18].some(type => asksForLayer(baby.face, type))) return;
    baby.expression = now;
    const [brows, eyes, mouth] = expressionLayers(now, tiredLevel(), random);
    setAnimLayer(baby.face, brows);
    askEyes(EYE_LAYERS[eyes], eyes === 24 ? 100 : tiredLevel());
    setAnimLayer(baby.face, mouth);
  }
  function hasTopic(concept) {
    return Boolean(voice?.tones && topicWord(voice.words, concept));
  }
  // The glance queues an event for the next search in this update.
  let glance = null;
  function attend() {
    // HandleSocialAwareness (slot +0x790, VA 0x57f421), which runs in each of the baby's updates before its goals and
    // its state. While the baby glances at something the routine returns until the glance has lasted its drawn span,
    // unless the baby by then follows another sprite with its look (HasDiversionBeenOverriden, VA 0x57f3ca). Then it
    // looks for something to notice, and a baby free to look around in mode 2 glances at it. Something noticed goes
    // unnoticed until the drawn wait has passed, counted from that update.
    const {attention} = baby;
    attention.clock++;
    glance = null;
    if (!eyeData) return;
    const {clock: tick, dropped, to} = attention;
    attention.dropped = false;
    if (to) {
      const gone = to !== "player" && !inView(to), elsewhere = baby.follows && baby.follows !== to;
      if (!gone && !elsewhere && tick - attention.noticed.get(to) <= attention.span) return;
      // HandleSpriteDestroyed also ends the look at a toy that is gone (VA 0x55c0ae, 0x55c0f0).
      if (gone && baby.follows === to) baby.follows = null;
      divert(null);
    }
    const unnoticed = target => tick - (attention.noticed.get(target) ?? -1000) > attention.wait;
    const near = ([x, y], margin) => {
      const [left, top, right, bottom] = drawRect();
      return x >= left - margin && x < right + margin && y >= top - margin && y < bottom + margin;
    };
    // After the player's 10 percent chance, ChrzMatch supplies the other characters before the cursor.
    // The first unnoticed one inside the 300-pixel margin wins even if outside the closer 150-pixel
    // margin needed for a glance (0x57f7ec-0x57f94a, 0x57fb1d, 0x580068-0x58011b). Edges alone do not overlap.
    const player = unnoticed("player");
    let found = player && percentChance(10) ? "player" : null;
    if (!found && hands.size > 1) {
      const [left, top, right, bottom] = drawRect();
      for (const [pose, {peer}] of hands) {
        if (pose === roomPose || !inView(pose) || !unnoticed(pose)) continue;
        const [l, t, r, b] = peer();
        const gap = Math.max(l - right, t - bottom, left - r, top - b);
        if (gap >= 300) continue;
        if (greetings) glance = {event: 19, peer: pose};
        if (gap < 150 && goals.free.look === 2) divert(pose);
        return;
      }
    }
    if (!found && player && cursor) {
      const at = pointerIn(cursor, roomPose.ownerSVGElement);
      if (at && near([at.x, at.y], 300)) found = "player";
    }
    if (!found) {
      // Otherwise the first toy whose location lies within range of that rectangle: of all toys in every 42nd
      // update and in the one after the hand let the baby go, and else the toy in the hand in every 5th. The toys of
      // the 42nd update alone have to be unnoticed. A wanted toy can displace the first match (0x57fdda).
      const all = dropped || baby.ticks % 42 === 0, carried = doc.getElementById(scene.dataset?.heldToy ?? "");
      // GetAllToys adds the other babies' possessions after the room's toys
      // (0x57f9dd, 0x5d727b–0x5d73c5). The five-update check is for the cursor alone.
      const toys = all ? [...shownToys(), ...looseFeedingToys(), ...peerToys().filter(roomToyKind)]
                       : baby.ticks % 5 === 0 && carried ? [carried] : [];
      for (const toy of toys) {
        if (!inView(toy) || (all && !dropped && !unnoticed(toy))) continue;
        // Mouselike above 50 gets the cursor's distance (0x57fcc5–0x57fcdb).
        // The Red Toy Car sets 60 even on pages without the adjective table.
        const mouselike = toyRating(toy, 37) ?? (toy.dataset.toyKind === "toy-car" ? 60 : 0);
        if (!near(drawPoint(heldRect(toy)), mouselike > 50 ? 300 : 150)) continue;
        found ??= toy;
        const word = wantConcept(toy);
        if (word !== undefined && (word === voice?.cry?.concept || word === baby.want?.concept)) {
          found = toy;
          break;
        }
      }
      // The glance sends event 19 or 21 even before the baby can name the toy (0x57febf–0x57ff15).
      // Familiarity only decides whether HandleEvents also adds an investigation (0x530dc9–0x530ecf).
      const named = found && !dropped && baby.development[1] >= 1 && hasTopic(wantConcept(found));
      const repeat = found && found === carried && attention.held === carried && tick - attention.heldAt < 70;
      const investigate = found && !repeat && unfamiliarClass(found) && canInvestigate(found);
      const familiar = all && found && found !== carried && baby.spriteAssociations.has(Number(found.dataset.toyClass));
      if (all && found && ((eatsLoose && Number(found.dataset.edible) === 100) || (named && found !== carried) ||
          investigate || (familiar && canInvestigate(found)) ||
          (blocksLive && found !== carried && found.dataset.toyKind === "block" && !found.dataset.blockStructure))) {
        glance = {event: dropped ? 21 : 19, toy: found};
      }
      // The routine sends the toy it found to the baby as an event with the cursor as the second sprite (slot +0x410,
      // 0x57fef9-0x57ff15): event 19 for the toys of the 42nd update, 21 in the update after the hand let the baby go,
      // and 20 for the toy in the hand. For the toy in the hand it keeps the toy and the update, and sends nothing
      // about that toy again for 70 updates (fields 0x984 and 0x974, 0x57fea5-0x57fef3, 0x57ff36).
      if (found && found === carried && !repeat) {
        Object.assign(attention, {held: carried, heldAt: tick});
        if (!all && (investigate || named || carried.dataset.suckle !== undefined || handFood(carried) !== undefined)) {
          glance = {event: 20, toy: carried};
        }
      }
    }
    if (found && goals.free.look === 2) divert(found);
  }
  function divert(target, earCock = false) {
    // SetDivertedAttentionToSprite (slot +0x788, VA 0x57ed8f): a glance at the player, a baby or a toy, or null
    // for its end. A glance can name a familiar sprite without starting a talk goal.
    if (!eyeData) return;
    const {attention} = baby;
    if (!target) {
      // A baby in mode 2 that follows no sprite looks at the one it followed before the glance, or forward. One that
      // glanced at a toy still follows it, so it goes on looking at the toy until something else asks for a look
      // (babyz/bugs/original/a-glance-at-a-toy-does-not-end.md).
      const {before} = attention;
      attention.to = attention.before = null;
      if (goals.free.look !== 2 || baby.follows) return;
      if (before && inView(before)) lookAt(before);
      else look("forward");
      return;
    }
    if (!attention.to) attention.before = baby.follows;
    attention.to = target;
    attention.span = rand2(28, hands.has(target) ? 70 : 56, random);
    attention.noticed.set(target, attention.clock);
    if (target !== "player") {
      lookAt(target);
      const word = voice?.tones && topicWord(voice.words, wantConcept(target));
      if (word && knowsWord(baby.development[1], word) && percentChance(30)) {
        // GetABabyVocalization draws even at 100 percent, before the request checks
        // for a waiting sound. Only an accepted word gets adjusted (0x57f037–0x57f09d).
        random();
        reply({syllables: word.phonemes, tone: 0}, undefined, -1);
      }
    } else if (earCock) lookAtUserEarCock();
    else look("user");
    attention.wait = 70 + rand2(-1, 4, random) * 14;
  }
  // The way the baby's face points: its turn plus its head's.
  const faceTurn = () => normalizeTurn(turn + headTurn);
  // A Kitchen without automatic speech can still play a sound requested during feeding. In the house it waits
  // in the same token as the baby's other vocalizations.
  const feedingVoice = [22, 24, 25, 109].every(action => doc.getElementById("layered-" + action));
  const pendingVoice = voice ?? {token: -1};
  goals.begin(8, 99);
  function translation() {
    return /^translate\((\S+) (\S+)\)$/.exec(roomPose.getAttribute("transform")).slice(1).map(Number);
  }
  function frameGroup(prefix) {
    const ids = [];
    while (doc.getElementById(prefix + ids.length)) ids.push(prefix + ids.length);
    return ids;
  }
  const groupStates = prefix => doc.getElementById(prefix + "0").dataset.states.split(",").map(Number);
  // The end state of the last action queued, or the neutral state.
  const queuedEnd = () => seat.queue.findLast(entry => entry.action)?.action.end ?? seat.neutral;
  function push(prefix, events = null, spin = null, transitionOnly = false) {
    // PushScript appends the action behind the transition from the neutral state (babyz/autonomous-play.md). After an
    // action still queued, as the actions of a metascript follow one another, the page takes that action's end state,
    // and after a suppressed transition none. `events` holds the commands between the action's frames, each marked
    // with the index of the frame it comes before (the poop's actions, babyz/autonomous-play.md#poop-on-the-pages).
    // `spin` holds those of a spin: the indexes of the frames that enableFudgeAim1(0) and disableFudgeAim1(0) come
    // before, and that of the frame setRotationPivotBall1 comes before with its ball
    // (babyz/autonomous-play.md#turning-in-place).
    const start = groupStates(prefix)[0];
    const from = queuedEnd();
    const steps = TRANSITIONS.filter(name => doc.getElementById(name + "0")).map(name => [name, ...groupStates(name)]);
    // Standing practice adds transitions with more than one script. Draw a variant only on the chosen path.
    if (scripts?.standing && (seat.play?.practice || [32, 33, 47, 48, 64, 65, 66].includes(from) ||
        [64, 65, 66].includes(start))) {
      for (const action of scripts.standing.transitions) steps.push([action, ...groupStates(variants[action][0])]);
    }
    const path = seat.suppress || from === null || from === start ? [] : transitionPath(steps, from, start);
    seat.suppress = false;
    for (const step of transitionOnly ? path : [...path, prefix]) {
      const choices = typeof step === "number" ? variants[step] : null;
      const name = choices ? choices[choose(choices.length)] : step;
      const ids = frameGroup(name);
      const [start, end] = groupStates(name);
      const action = {start, end, last: ids.at(-1)};
      // A transition can have its own commands, such as the head turn from state 59 back to 7.
      const commands = name === prefix ? events : doc.getElementById("events-" + name);
      ids.forEach((id, index) => {
        const ops = scripts?.standing?.before[name]?.[index];
        if (ops) seat.queue.push({action, program: {ops, pos: 0, loops: []}});
        const at = commands ? Array.from(commands.children).filter(child => Number(child.dataset.at) === index) : [];
        const entry = at.length ? {id, action, events: at} : {id, action};
        if (name === prefix && spin) {
          if (index === spin.aim[0]) entry.aim = true;
          if (index === spin.aim[1]) entry.aim = false;
          if (index === spin.pivot[0]) entry.pivot = spin.pivot[1];
          // The frames of the walk's action, after each of which the rotation aims at the target (aimAtTarget).
          if (spin.walk) entry.walk = true;
        }
        seat.queue.push(entry);
      });
    }
  }
  function resetStack() {
    // ResetStack(0, 5) keeps the rest of the action on screen and drops the actions queued after it.
    seat.queue = seat.queue.filter(entry => entry.action === seat.shown?.action);
    // Feeding can interrupt a chair action on its very last frame, before the next pop sets its end state.
    if (seat.state === "seated" && !seat.queue.length) seat.neutral = seat.shown.action.end;
  }
  // The idle goal's metascripts and the groups of the sitting actions they play (babyz/autonomous-play.md#metascripts),
  // and the group of each script of the actions the entry's follow-up plays (variants). The actions whose every script
  // the page holds take their script as a metascript does, and the baby keeps the script each played last
  // (createBabyState).
  const scripts = JSON.parse(doc.getElementById("baby-scripts")?.dataset.scripts ?? "null");
  const chairScripts = JSON.parse(doc.getElementById("chair-scripts")?.dataset.scripts ?? "null");
  const actions = {...scripts?.actions, ...chairScripts?.actions};
  const variants = {...scripts?.variants, ...chairScripts?.variants};
  const playable = {...variants, ...actions};
  const metascript = (action, variant) => ({program: {ops: actions[action][variant], pos: 0, loops: []}});
  // The body scripts shared by several seats play with the groups of the current seat.
  const placeActions = () => seat.state === "table" ? tableActions : seat.state === "couch" ? couchActions
    : seat.state === "crib" ? cribActions : seat.state === "bath" ? bathActions : null;
  function expand(plays) {
    // The plays of a metascript go before the rest of the queue. Each pushes a new list whose neutral state is the
    // script state, the end state of the action shown last (PushStackList, 0x4d69c8), and its action behind the
    // transition from there. A metascript's actions start and end in the wildcard state and leave the script state as
    // it is (actionStart1 and actionDone0, 0x4dd9a8, 0x4ddc5f). The page plays the sitting actions 1, 2 and 3 and the
    // follow-up's actions by their groups, and the crawl, action 15, where the pose view holds its groups
    // (babyz/autonomous-play.md#the-crawl).
    const rest = seat.queue;
    seat.queue = [];
    seat.neutral = seat.shown ? seat.shown.action.end : seat.neutral;
    for (const [action, variant] of plays) {
      const events = doc.getElementById(`events-${action}-${variant}`);
      if (variant === null) push(variants[action]?.[0] ?? scripts.frames[action], null, null, true);
      else if (actions[action]) seat.queue.push(metascript(action, variant));
      // On the changing table and in the tub a metascript's actions play by their groups (pushTable, pushBath).
      else if (placeActions()?.[action]) push(placeActions()[action][variant]);
      else if (action === 2) push(actionTwo(queuedEnd(), variant));
      else if (variants[action]) push(variants[action][variant], events);
      else if (scripts.frames[action]) push(scripts.frames[action], events);
    }
    seat.queue.push(...rest);
  }
  function scriptLook(kind, detail) {
    // A script that looks at the player in this pop aims the head again after an alignment (alignWith).
    if (kind === "scriptUser") seat.toUser = true;
    look(kind, detail);
  }
  function nextEntry() {
    // The next frame of the queue. A metascript's commands run in the pop until it plays an action, whose frames go
    // before the rest of it, or ends.
    let entry = seat.queue.shift();
    while (entry?.program) {
      // Only floor sitting draws from the entry strips. Other seats keep their own action 2.
      const choices = seat.state === "floor" ? playable : {...playable, 2: null, ...placeActions()};
      const plays = runMetascript(entry.program, choices,
                                  storedScripts, random,
                                  (voice || seat.state === "seated") &&
                                  {canTalk, layered: (action, count) => pushLayered(String(action), count)},
                                  {ask: askEyes, aim: aimLid, look: scriptLook, room: shellRect,
                                   cue: code => { seat.cues |= 1 << code; }}, choose);
      if (plays) {
        seat.queue.unshift(entry);
        expand(plays);
      }
      entry = seat.queue.shift();
    }
    return entry;
  }
  const glueOf = id => doc.getElementById(id).dataset.glueBall?.split(",").map(Number);
  function pivotPoint(id, ball) {
    // The point of a spin's pivot ball in a frame, at the turn the frame's data was worked out at.
    const index = (scripts?.pivotBalls ?? chairScripts?.pivotBalls)?.indexOf(ball) ?? -1;
    const point = index < 0 ? null : doc.getElementById(id).dataset.pivots?.split(" ")[index];
    return point ? point.split(",").map(Number) : null;
  }
  function begin(entry) {
    // The frame PopScript reads becomes the frame before the next. actionDone0 at the end of the action before it has
    // switched the rotation's aim off and cleared the pivot (byte 0x204, field 0x36e4, VA 0x4ddc5f), and a spin's
    // commands before the frame switch the aim and set the pivot (push). A state that emptied the queue as it started
    // left no actionDone0 in it, so the aim it switched on turns the baby from its first frame.
    if (seat.shown && entry.action !== seat.shown.action) {
      rotation.on = false;
      seat.pivot = null;
    }
    if (entry.aim !== undefined) rotation.on = entry.aim;
    if (entry.pivot !== undefined) seat.pivot = entry.pivot;
    // The looks between an action's frames, lookForward0 and the fudgers of setFudgerTarget2, aim before the frame that
    // follows them is shown.
    for (const {dataset} of entry.events ?? []) {
      if (dataset.look) scriptLook(dataset.look);
      if (dataset.aim) aimFudgerOf({aim: aimLid, look}, ...dataset.aim.split(",").map(Number));
    }
    seat.shown = entry;
  }
  function alignWith(entry) {
    // PopScript reads the first frame after alignScripts0 for the alignment only (VA 0x4e37c6-0x4e395e,
    // babyz/autonomous-play.md#the-script-queue). XBallzData::CheckAlignment adds the difference of the two frames'
    // headings to the turn when it is more than 6 either way and both frames have a heading (VA 0x4826b6), and
    // XBallz::MoveFrameRectBall puts the frame's default glue ball where the frame before had it (VA 0x485294), each
    // at the turn its frame was read at. The module that draws the live frames works the frame's data out at the turn
    // without drawing it (web/babyz/live-models.mjs). A prepared frame exists at turn 0 only.
    const [last, first] = [seat.shown.id, entry.id].map(id => doc.getElementById(id).dataset);
    const from = glueOf(seat.shown.id);
    // After a lookAtUser0 of the same pop a new turn aims the head back by it once more.
    if (last.heading !== undefined && first.heading !== undefined) {
      const apart = Number(first.heading) - Number(last.heading);
      if (Math.abs(apart) > 6) {
        turn = normalizeTurn(turn + apart);
        if (seat.toUser) look("aim", {fudger: 3, target: -turn});
      }
    }
    if (first.liveFrame === undefined) turn = 0;
    else {
      showTurn();
      doc.dispatchEvent?.(new CustomEvent("babyz-baby-frame", {detail: {place: roomPose, read: entry.id}}));
    }
    const to = glueOf(entry.id);
    if (!from || !to) return;
    const [x, y] = translation();
    roomPose.setAttribute("transform", `translate(${x + from[0] - to[0]} ${y + from[1] - to[1]})`);
  }
  function pop() {
    // PopScript shows one frame per update. Finding the queue empty sets the neutral state to the end state of the
    // last action and lets the state push and pop again in the same update (babyz/autonomous-play.md).
    //
    // After alignScripts0 the first frame runs its commands in this pop, then the next frame shows.
    // A queue ending on the alignment frame shows it and finishes at once. A fresh stack has no
    // preceding action to align to. Only floor movement needs the shift between the two glue points.
    // A chair, crib or other seat places the visible frame using its own anchor after the pop.
    seat.showed = false;
    seat.toUser = false;
    // The cues of the frames this pop reads, which a state tests after it (ScriptSprite::IsCued).
    seat.cues = 0;
    let entry = nextEntry();
    if (!entry) {
      if (seat.shown) seat.neutral = seat.shown.action.end;
      return true;
    }
    // On the floor the frame rectangle before the pop, which the clipping measures the paws in (moveWithFrame).
    const before = seat.state === "floor" ? seat.shown : null;
    const rect = before && drawRect();
    let aligned = null;
    while (seat.shown && !seat.noAlign && doc.getElementById(entry.id).dataset.align !== undefined) {
      if (before) alignWith(entry);
      begin(entry);
      frameCommands(entry);
      aligned = entry;
      const following = nextEntry();
      if (!following) break;
      entry = following;
    }
    seat.noAlign = false;
    const done = aligned === entry;
    const next = reduced() ? entry.action.last : entry.id;
    if (!done) begin(entry);
    // The points of the pivot ball and of the glue ball in the frame before, shown or read for the alignment, at that
    // frame's turn: showing a frame of the same group works its data out again (moveWithFrame).
    const pivot = before && !done && seat.pivot != null ? pivotPoint((aligned ?? before).id, seat.pivot) : null;
    const glue = before && glueOf(before.id);
    const shift = showFrame(next);
    seat.showed = true;
    if (before) moveWithFrame(before, entry, rect, aligned ? null : shift, pivot, glue);
    if (before && entry.walk) aimAtTarget();
    if (done) seat.neutral = entry.action.end;
    else frameCommands(entry);
    return done;
  }
  function layerGesture() {
    // playLayeredAction3 pushes onto slot 0 even when another sound is still playing.
    pushLayered(percentChance(50) ? "109" : "110", 1);
  }
  function frameCommands(entry) {
    // The commands PopScript runs as it reads a frame.
    const data = doc.getElementById(entry.id).dataset;
    // Wake-up 571 chooses a gesture between cues 0 and 24. Slide landing 611 draws
    // before the scuffle. Landing 612 draws at the start and again just after a scuffle.
    const gesture = (seat.state === "slide" ? scripts?.slideLayers : scripts?.wakeLayers)?.[entry.id];
    if (gesture === "before") layerGesture();
    if (data.scuffle === "true") onScuffle?.((random() >> 2) % 100 < 50 ? "first" : "otherwise");
    if (gesture === "after") layerGesture();
    if (Number(data.cueMask) & (1 << 24)) onCue?.();
    seat.cues |= Number(data.cueMask ?? 0);
    if (data.sound) onFeeding?.("script-sound", data.sound);
    // The block before a frame of the swat's action 422 pushes a layered action at a percent chance, where the pose
    // view holds that action (babyz/toys.md#playing-with-the-toy).
    const block = scripts?.swat?.block;
    if (block && entry.id === scripts.swat.group + block.frame && percentChance(block.chance) && voice) {
      pushLayered(String(block.action), block.count);
    }
    // The commands between an action's frames run in the pop that shows the next frame: a soundPlay command plays one
    // of its slots, and playLayeredVocalAction3 resolves its count and pushes its action on the layer while the baby
    // can talk (0x4e5926-0x4e595a, 0x4de82e-0x4de86f).
    for (const event of entry.events ?? []) {
      const {sound, layeredVocal, layeredAction, count, look: looks, aim} = event.dataset;
      if (looks || aim) continue;
      if (event.dataset.cue24) {
        if (percentChance(Number(event.dataset.cue24))) onCue?.();
        continue;
      }
      if (sound) {
        onFeeding?.("script-sound", sound);
        continue;
      }
      const [low, high] = count.split(",").map(Number);
      const plays = high === undefined ? low : resolveRand(low, high, random);
      if (layeredAction) pushLayered(layeredAction, plays);
      else if (voice && canTalk()) pushLayered(layeredVocal, plays);
    }
  }
  function showFrame(id) {
    // Shows a frame at the baby's turn, which ScriptSprite::UpdateFudgers moves toward the rotation's aim in the pop of
    // each frame while the aim is on (VA 0x4e5b6b, aimFudger). A prepared frame exists at turn 0 only, so the baby
    // turns back to 0 before it shows one. The module that draws the live frames (web/babyz/live-models.mjs) draws it
    // as the event is sent, gives its group the data its balls have at that turn, which the group lacks before, and
    // answers how far a new turn moves the model origin and how its head is turned. Without that module the turn stays
    // 0 (animateOnscreen) and nothing moves. The place names the layers the frame is shown with before that
    // (showLayers). The tears' balls come and go with a frame, as UpdateFudgers sets them in the pop of one
    // (0x4e6f16-0x4e7023).
    // A drift, which only the tub sets (bathCues), adds itself to the turn in each update whether the aim is on or
    // not (Fudger::DoFudgeModeDrift, VA 0x4aedf2, as InternalUpdate calls it in mode 3, VA 0x4af28d).
    if (rotation.target === null && rotation.drift && inTub()) turn = normalizeTurn(turn + rotation.drift);
    else if (rotation.on && rotation.target !== null) turn = aimFudger(rotation, turn);
    if (turn && doc.getElementById(id).dataset.liveFrame === undefined) turn = 0;
    stepLean();
    if (voice) voice.tears.shown = voice.tears.due;
    showTurn();
    showLayers();
    roomPose.setAttribute("href", "#" + (doc.prefix ? doc.getElementById(id).id : id));
    const detail = {place: roomPose, shift: [0, 0]};
    // State 46 tracks the cursor at rate 400 until its exit returns the torso to rest
    // (0x58aeba, 0x58afef, 0x58affd). The hand stays at the grip as the toy turns.
    const grip = seat?.state === "suckle" ? seat.grip : seat?.suckle?.grip;
    if (grip) detail.torsoTarget = grip;
    // State 40 aims at the sprite but tracks the cursor with the torso, except
    // during the crawl's reach (action 366, 0x55f04e). Grabbing ends that tracking.
    const reach = seat?.reach;
    if (reach?.arm) {
      detail.armTarget = reach.arm;
      if (!reach.grabbed && reach.reachState !== 28) detail.torsoTarget = handPoint();
    }
    doc.dispatchEvent?.(new CustomEvent("babyz-baby-frame", {detail}));
    headTurn = detail.head?.[0] ?? 0;
    return detail.shift;
  }
  function moveWithFrame(before, entry, old, shift, pivot, from) {
    // A frame on the floor moves the baby as PopScript moves its frame rectangle (babyz/autonomous-play.md#the-crawl).
    // Within an action XBallz::MoveFrameRect keeps the model origin in place (VA 0x485102), as the page draws every
    // frame about it, and the crawl's frames carry the balls along the depth axis. A frame that comes at a new turn
    // moves the model origin by `shift`, as MoveFrameRect works the frame before out again at the new turn (showFrame).
    // While a spin's script has set a rotation pivot, MoveFrameRect instead keeps that ball where the frame before had
    // it, `pivot`, through MoveFrameRectBall (field 0x36e4, VA 0x485294), each at the turn of its frame.
    //
    // A pop that aligned the action has moved the baby already (alignWith) and passes no shift. The first frame of an
    // action that the pose view does not mark, or that follows ResetStack(2, 5), is shown and glued here on the
    // crawl's path, to state 5, in it and back: by the default glue ball, as glueScriptsBall1 glues the frame after
    // ResetStack(2, 5) (VA 0x4d4997).
    const to = glueOf(entry.id);
    const [x, y] = translation();
    const now = pivot && pivotPoint(shownId(), seat.pivot);
    if (now) roomPose.setAttribute("transform", `translate(${x + pivot[0] - now[0]} ${y + pivot[1] - now[1]})`);
    else if (shift && before.action !== entry.action && from && to &&
             [before.action, entry.action].some(action => action.start === 5 || action.end === 5)) {
      roomPose.setAttribute("transform", `translate(${x + from[0] - to[0]} ${y + from[1] - to[1]})`);
    } else if (shift?.[0] || shift?.[1]) {
      roomPose.setAttribute("transform", `translate(${x + shift[0]} ${y + shift[1]})`);
    }
    if (doc.getElementById(shownId()).dataset.paws) clip(old);
  }
  function clip(old) {
    // ScriptSprite::DoLocationClipping (slot +0x150, VA 0x4e7031) after the move. While byte 0x51ec is set
    // (GetShouldIDoHorizon, VA 0x58cc15) and the rectangle's top lies above the horizon at its center, the baby moves
    // down by the most any paw on the ground lies above the horizon at the paw. Where the rectangle comes within 4
    // pixels of passing wholly out of the shell's left or right edge, a paw in the air counts too. GetBallPoint measures
    // each paw in the rectangle of the frame before (VA 0x4d5d97). Then a rectangle wholly past an edge of the shell
    // moves back to touch it, unless shell byte 0x2b is set, which the page's shell never sets. The page's frames that
    // carry the paws are those of a pose view that holds the crawl.
    const data = doc.getElementById(shownId()).dataset;
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const [shellLeft, shellTop, shellRight, shellBottom] = [box.x, box.y, box.x + box.width, box.y + box.height];
    const [left, top, right, bottom] = drawRect();
    let [dx, dy] = [0, 0];
    if (horizonPush && top < floorAt(Math.trunc((left + right) / 2))) {
      const edge = right - shellLeft <= 4 || shellRight - left <= 4;
      const air = Number(data.air ?? 0);
      const [x, y] = translation();
      data.paws.split(" ").forEach((point, paw) => {
        if (air & 8 << paw && !edge) return;
        const [px, py] = point.split(",").map(Number);
        const [ax, ay] = [x + px + old[0] - left, y + py + old[1] - top];
        dy = Math.max(dy, floorAt(ax) - ay);
      });
    }
    if (right + dx < shellLeft) dx += shellLeft - right - dx;
    if (bottom + dy < shellTop) dy += shellTop - bottom - dy;
    if (left + dx > shellRight) dx += shellRight - left - dx;
    if (top + dy > shellBottom) dy += shellBottom - top - dy;
    if (!dx && !dy) return;
    const [x, y] = translation();
    roomPose.setAttribute("transform", `translate(${x + dx} ${y + dy})`);
  }
  // FixRects moves every sprite the chair holds by the change in its centre
  // (0x62dc16). Keep the remaining steps of a glide into the seat in that same space.
  if (chairPoints[0]) onSignal(scene, "babyz-chair-move", ({detail}) => {
    const {chair, point} = detail;
    const [x, y] = chairPoints[chair];
    chairPoints[chair] = point;
    if (seat?.chair !== chair || roomPose.getAttribute("display") === "none") return;
    detail.occupied = true;
    const dx = point[0] - x, dy = point[1] - y;
    if (!dx && !dy) return;
    const [left, top] = translation();
    roomPose.setAttribute("transform", `translate(${left + dx} ${top + dy})`);
    if (seat.state === "drop") seat.release = [seat.release[0] + dx, seat.release[1] + dy];
    carryToy();
    drawParts();
  });
  function align() {
    // States 23, 25 and 46 hold ball 70 on the seat after each pop (0x59f82f, 0x5c771a, 0x58b70a).
    const seatPoint = chairPoints[seat.chair];
    const [bx, by] = pairOf(shownId(), "landingBall");
    roomPose.setAttribute("transform", `translate(${seatPoint[0] - bx} ${seatPoint[1] - by})`);
    if (seat.state === "handfed" && seat.spoon && seat.inMouth) onFeeding?.("spoon-mouth", ballPoint("suckleBall"));
    const held = doc.getElementById(scene.dataset.heldToy ?? "");
    alignBottle(held);
    if (held?.dataset.hand && held.dataset.mouthBall && doc.getElementById("spoon-live") && feedsHere(held)) turnUtensil(held);
    else seat.spoonAim = null;
  }
  // State 46 belongs to the chair's plan 15 or the floor's plan 37.
  function sucklingToy(place) {
    return place?.state === "suckle" ? place.toy : place?.suckle?.toy;
  }
  function alignBottle(held) {
    // RunUpdateTugging follows ball 123 of the frame just shown, whether the baby sits in a chair or on the floor.
    const attached = Boolean(sucklingToy(seat)?.dataset.nippleBall);
    if (attached) onFeeding?.("suckle-mouth", ballPoint("suckleBall"));
    if (held?.dataset.hand && held.dataset.nippleBall && doc.getElementById("bottle-live") && feedsHere(held)) {
      turnBottle(held, attached);
    }
    else seat.bottleAim = null;
    if (held?.dataset.hand && held.dataset.dropperModel && feedsHere(held)) {
      turnUtensil(held, true);
    } else seat.dropperAim = null;
  }
  function heldForSuckle() {
    const toy = doc.getElementById(scene.dataset?.heldToy ?? "");
    const medicine = toy?.dataset.suckle !== undefined && Number(toy.dataset.medicine) > 0;
    return (medicine || toy?.dataset.nippleBall && toy.dataset.hand) && feedsHere(toy) ? toy : null;
  }
  function distances(toy) {
    // GetHandDistFromChrzMouth and GetToyDistFromChrzMouth measure from the hand and from the bottle's ball 3 to the
    // suckle ball and truncate the length (0x67c611, 0x67c53b).
    const [x, y] = translation();
    const [sx, sy] = pairOf(shownId(), "suckleBall");
    const hand = toy.dataset.hand.split(",").map(Number);
    const [nx, ny] = toy.dataset.nippleBall.split(",").map(Number);
    const [hx, hy] = toy.dataset.holdBall.split(",").map(Number);
    const length = ([ax, ay]) => Math.trunc(Math.hypot(ax - x - sx, ay - y - sy));
    return {grip: hand, hand: length(hand), toy: length([hand[0] + nx - hx, hand[1] + ny - hy])};
  }
  function suckleDistances(toy) {
    if (toy.dataset.nippleBall) return distances(toy);
    // The Medicine Dropper's grip and tip are balls 4 and 0 (fields 0x452c and 0x4528).
    const [x, y] = ballPoint("suckleBall");
    const [tx, ty] = toyTranslation(toy);
    const frame = Array.from(toy.querySelectorAll("[data-toy-frame]"))
      .find(image => image.getAttribute("display") !== "none");
    const point = name => {
      const [ax, ay] = frame.getAttribute(name).split(",").map(Number);
      return [tx + ax, ty + ay];
    };
    // An attached dropper follows the mouth. The 100-pixel release test still measures from the cursor.
    const grip = toy.dataset.hand ? toy.dataset.hand.split(",").map(Number) : point("data-hold");
    const length = ([ax, ay]) => Math.trunc(Math.hypot(ax - x, ay - y));
    return {grip, hand: length(grip), toy: length(point("data-tip"))};
  }
  // A standalone room may lack the Kitchen's fullness line or the Nursery's energy line. The storage panel
  // carries the missing values so that every room starts from the same baby (babyz/storage.md).
  const stored = doc.getElementById("babyz-storage")?.dataset;
  const dislikedFoods = stored?.dislikedFoods?.split(",").map(Number) ?? [];
  const favoriteFoods = stored?.favoriteFoods?.split(",").map(Number) ?? [];
  const favoriteToys = stored?.favoriteToys?.split(",").map(Number) ?? [];
  const dislikedToys = stored?.dislikedToys?.split(",").map(Number) ?? [];
  const toyFavorites = () => baby.favoriteToy === -1 ? favoriteToys : [...favoriteToys, baby.favoriteToy];
  const careLine = doc.getElementById("baby-care"), energyLine = doc.getElementById("baby-energy");
  const food = careLine?.dataset ?? stored, rest = energyLine?.dataset ?? stored;
  const fullness = () => Number(food?.fullness ?? 50);
  // State 23 and state 46 consult the attitude only above 95 (0x59f61a, 0x58b53e).
  const fullAfterAction = (level, chance) =>
    level > 95 && chance(level, feedingTrait(baby.traitZero, clock.performance?.now() ?? 0), random);
  const energy = () => Number(rest?.energy ?? 50);
  // Without either, the baby is a new one, whose brain value 3 is 0 (PetzInfoPOD::PetzInfoPOD, VA 0x5fb7f8).
  const brain3 = () => Number(rest?.brain3 ?? 0);
  // GetTiredLevel (slot +0x9d8, VA 0x59872f): the larger of four times what the energy lacks to 25 and brain value 3.
  const tiredLevel = () => Math.max(4 * Math.max(0, 25 - energy()), brain3());
  // Brain values 4 to 6 go with brain value 3 (babyz/illness.md#on-the-pages).
  const brain = number => Number(rest?.["brain" + number] ?? 0);
  function keepDevelopment() {
    onFeeding?.("development", {stages: [...baby.development], minutes: baby.minutesOut, days: baby.daysOut});
  }
  // The cursor advances the shell clock while the baby stays in the crib in another room.
  // Only BabySprite::RunUpdate can credit a minute, even before the entry delay ends (0x587c38).
  function shellFrame() {
    return shellTicks(baby);
  }
  // Only the lead baby advances the shared room clock, even when asleep in another room.
  function updateRoomEffects() {
    if (doc.mainDocument || !visit?.shellFrame) return;
    const frame = visit.shellFrame();
    // Back Yard calls DownloadArea first, before its own visit and sound draws (RVA 0x1429).
    visit.updateButterflies?.(frame);
    visit.updateBackYard?.(frame);
    if (frame % 98 === 0) visit.dispatchEvent?.(new Event("babyz-record-beat"));
  }
  function developmentUpdate() {
    // RunUpdate (0x587553-0x58764c) counts one minute out every 840 shell updates. Only the change
    // from 4 to 5 minutes increments the days out and calls AdvanceDevelopment (0x598b37, 0x44a16a).
    baby.developmentTicks++;
    updateRoomEffects();
    const frame = shellFrame();
    // RunUpdate clears +0x51e5 through the AlpoSprite at +0x3b50 on the first update with
    // the primary button up (0x58775e–0x58778d, babyz/bugs/port/tickling-after-helping-a-baby.md).
    if (baby.tickleLock && input.primary === null) baby.tickleLock = false;
    // RunUpdate lowers both counts before the entry delay and the crying check (0x5879ed–0x587a85).
    if (voice && frame % 420 === 0) {
      if (voice.disciplined > 0) voice.disciplined--;
      if (voice.soothed > 0) decrementSoothed(1);
    }
    if (frame % 840) return;
    if (++baby.minutesOut === 5) {
      const days = ++baby.daysOut, stages = baby.development;
      // Each eligible skill draws a fresh threshold even when the day count cannot reach it.
      // A single call advances at most one stage per skill. Music advances through practice.
      if (stages[0] === 0 && days >= rand2(2, 3, random)) stages[0] = 1;
      else if (stages[0] === 1 && days >= rand2(8, 10, random)) stages[0] = 4;
      if (stages[1] === 0 && days >= rand2(2, 3, random)) stages[1] = 1;
      else if (stages[1] === 1 && days >= rand2(4, 5, random)) stages[1] = 4;
      else if (stages[1] === 4 && days >= rand2(6, 7, random)) stages[1] = 7;
      if (stages[3] === 0 && days >= 1) stages[3] = 1;
      else if (stages[3] === 1 && days >= 2) stages[3] = 4;
      else if (stages[3] === 4 && days >= 3) stages[3] = 7;
    }
    keepDevelopment();
  }
  function setCare(changes) {
    if (changes.energy !== undefined && rest) {
      rest.energy = String(changes.energy);
      if (energyLine) energyLine.textContent = `Energy: ${changes.energy}`;
    }
    if (changes.fullness !== undefined && food) {
      food.fullness = String(changes.fullness);
      if (careLine) careLine.textContent = `Fullness: ${changes.fullness}`;
    }
    if (changes.fatness !== undefined && food) food.fatness = String(changes.fatness);
    for (const [name, number] of Object.entries(ILLNESS_BRAINS)) {
      if (changes[name] !== undefined && rest) rest["brain" + number] = String(changes[name]);
    }
    onFeeding?.("care-fields", changes);
  }
  function driftCare() {
    // XBrain::Update (VA 0x49339d-0x49340b). The type 2 brains, energy, fullness and the medicine, start with deadline
    // 0, centre 0 and rate 30 (LoadBabyBiorhythms, 0x58bfab-0x58c0f6, 0x58c1fc-0x58c29d).
    // Check the monotonic clock on the baby's updates. A late update still takes just one step.
    const units = Math.floor((clock.performance?.now() ?? 0) / 17);
    if (units <= baby.careDeadline) return;
    baby.careDeadline = units + CARE_INTERVAL;
    const changes = {};
    if (rest && energy() > 0) changes.energy = energy() - 1;
    if (food && fullness() > 0) changes.fullness = fullness() - 1;
    if (rest && brain(4) > 0) changes.medicine = brain(4) - 1;
    if (Object.keys(changes).length) setCare(changes);
  }
  // The illness and the chicken pox (babyz/illness.md#on-the-pages). Beside brain values 3 to 6, the sickness, the
  // medicine, the illness and the chicken pox's level, the baby keeps whether it has caught the illness, the byte at
  // PetzInfo + 0x95480, and which of its spots show (chickenPoxSpots), the sizes at PetzInfo + 0x95464. The storage
  // keeps both and puts them on the line of the values (storage-page.mjs), and babyz-illness, detail {sick, spots},
  // tells it and the live drawing of each change (live-models.mjs).
  function loadIllness() {
    if (baby.illness) return;
    // A dirty diaper on load starts at one before the first RunUpdate (0x58cbd5).
    if (diaperStatus() === 1) baby.dirtySince ??= 0;
    else baby.dirtySince = null;
    baby.illness = {sick: rest?.sick === "1", spots: /^[01]{17}$/.test(rest?.spots ?? "") ? rest.spots : null};
    // InitBabySprite applies even level zero (0x585d21–0x585d6f). A visit can
    // end before HandleSickness gets a chance to set up the hidden spots.
    if (brain(6) === 0 && !baby.illness.spots?.includes("1")) {
      if (baby.illness.spots || stored?.visits === undefined || stored.continuingVisit === "true" || !poxLevel(0)) return;
    } else poxLevel(brain(6));
    onFeeding?.("illness", {...baby.illness});
  }
  function poxLevel(level) {
    // Only setup waits for the second visit (0x597cfb–0x597d47). A shorter save can lack a visit count.
    if (!baby.illness.spots && stored?.visits !== undefined && baby.visits < 2) return false;
    // SetChickenPoxLevel over the garments the baby wears, which live-models.mjs answers. A page that does not draw
    // the baby live knows only whether it wears its diaper. Answers whether the level is kept.
    const worn = clothes();
    const spots = chickenPoxSpots(level, baby.illness.spots, worn.kinds ?? (worn.diapered ? [1] : []), random);
    if (spots === null) return false;
    baby.illness.spots = spots;
    return true;
  }
  function spotsAfterTakeOff() {
    // CreateClothingTakenOffBaby reads value 6 again after handing over a garment or tossing it out of the
    // tub (0x598ae1-0x598b11). Reapply that level without advancing the illness clock.
    if (rest?.brain6 === undefined) return;
    const before = baby.illness.spots;
    if (poxLevel(brain(6)) && before !== baby.illness.spots) onFeeding?.("illness", {...baby.illness});
  }
  function handleSickness() {
    // HandleSickness (slot +0x9dc, VA 0x55ae2a), which the biorhythms' block calls first (0x55a5c0). The illness,
    // value 5, counts up by 1 to 100 while the baby has caught it and down by 1 to 0 once it has not
    // (0x55aeb3-0x55af1c). RunUpdate increments +0x46f8 every update and +0x46f0 and +0x46f4 only
    // while positive (0x5874ea–0x58754d). Use the baby's own update clock, excluding time away.
    const before = JSON.stringify(baby.illness), changes = {};
    let ill = brain(5);
    // The dirty and hungry counters start at one. Any count above 25,200 starts a fever
    // at one, which the same call then advances to two (0x55ae63–0x55aee0).
    const overdue = since => since !== null && baby.developmentTicks - since >= 25_200;
    if (ill === 0 && (baby.developmentTicks - baby.lastHeldOrTickled > 25_200 ||
                      overdue(baby.dirtySince) || overdue(baby.hungrySince))) {
      ill = 1;
      baby.illness.sick = true;
    }
    if (ill > 0) {
      ill += baby.illness.sick && ill < 100 ? 1 : -1;
      changes.illness = ill;
    }
    // The chicken pox's level goes up by 1 unless it is 0, 50 or 100 (0x55af4f-0x55af67), and the spots follow it
    // (0x55af76).
    let pox = brain(6);
    if (pox !== 0 && pox !== 50 && pox !== 100) pox++;
    if (poxLevel(pox) && pox !== brain(6)) changes.chickenPox = pox;
    // The sickness, value 3, is the larger of the illness and twice the level's distance from 0 or 100, less half the
    // medicine, value 4, and at least 0 (0x55af7c-0x55b074). The energy then stays at most 100 less the tired level,
    // which is at least the sickness (GetTiredLevel, 0x55b09e-0x55b0f2).
    let unwell = Math.max(Math.abs(ill), 2 * (pox > 50 ? 100 - pox : pox));
    if (brain(4) > 0) unwell = Math.max(0, unwell - Math.trunc(brain(4) / 2));
    if (unwell !== brain3()) changes.sickness = unwell;
    const tired = Math.max(4 * Math.max(0, 25 - energy()), unwell);
    if (energy() > 100 - tired) changes.energy = 100 - tired;
    if (Object.keys(changes).length) setCare(changes);
    if (JSON.stringify(baby.illness) !== before) onFeeding?.("illness", {...baby.illness});
  }
  // The spoon (babyz/feeding.md#spoon-and-hand-feeding). Its element keeps its balls and draw rectangle relative to
  // its translation, and data-food while it carries a portion.
  const toyTranslation = toy => /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
  function spoonBall(spoon, key) {
    const [x, y] = toyTranslation(spoon);
    const [bx, by] = spoon.dataset[key].split(",").map(Number);
    return [x + bx, y + by];
  }
  const awakeOnPillow = () => seat?.state === "pillow" && !seat.asleep;
  // FindClosetSpriteToAimAt compares the truncated distance from the tip to each mouth. The first
  // equal distance wins (Milk Bottle 0x67bf14, Spoon 0x63dd74, Dropper 0x62514e). While attached,
  // RunUpdateTugging follows that same mouth (0x67b088). A hand-fed treat uses its draw point.
  function feedingDistance(toy) {
    if (!seat || roomPose.getAttribute("display") === "none") return Infinity;
    if (sucklingToy(seat) === toy || (seat.inMouth && seat.spoon === toy)) return -1;
    const pillow = awakeOnPillow() && sucklesHeld && toy.dataset.suckle !== undefined;
    if (!(inChair() || seat.state === "floor" || pillow) || !doc.getElementById(shownId()).dataset.suckleBall) return Infinity;
    if (toy.dataset.mouthBall) return spoonDistances(toy).toy;
    if (toy.dataset.nippleBall || toy.dataset.suckle !== undefined) return suckleDistances(toy).toy;
    return feederDistance(toy);
  }
  function feedsHere(toy) {
    if (hands.size < 2) return true;
    let nearest = Infinity, target;
    for (const [pose, baby] of hands) {
      const distance = baby.feedingDistance(toy);
      if (distance < nearest || (distance === nearest && target && drawLevel(pose) < drawLevel(target))) {
        nearest = distance;
        target = pose;
      }
    }
    return target === roomPose;
  }
  function offer() {
    // Every 7th update (0x556516-0x55652c) the sprite the hand holds becomes the offered sprite, baby field 0x5430,
    // while it lies near the baby. An empty hand clears it (0x5570cc). On the floor, test a movable toy from
    // the 14th update after it became the offer (0x5566a1, babyz/toys.md#the-offer-test). A seated baby has
    // priority 100 and tests the offer in state 25 instead.
    const toy = areWeAsleep() ? null : doc.getElementById(scene.dataset?.heldToy ?? "");
    // A Milk Bottle can supply the word for a lesson (+0x5430, 0x59a46a). Keep it out of
    // the ordinary reach and refusal tests. The glance offers the drink separately.
    if (seat.lessonBottle !== toy) seat.lessonBottle = null;
    const frame = shellFrame();
    if (seat.state === "floor" && toy?.dataset.nippleBall && frame % 7 === 0) {
      const near = feedsHere(toy) && measurable(toy) && offeredPoint(drawRect(), drawPoint(heldRect(toy)));
      seat.lessonBottle = near ? toy : null;
    }
    const edible = toy?.dataset.edible !== undefined;
    if ((toy?.dataset.mouthBall || edible) && !feedsHere(toy)) {
      seat.offered = null;
      return;
    }
    const chairToy = seat.state === "seated" && variants[460] && pick && !toy?.dataset.nippleBall &&
      Number(toy?.dataset.toySize) < 100;
    // Jars and bowls have a food word and size 100. Their Edible value is below
    // the threshold for a bite from the hand, but the baby can swat the container.
    const container = seat.state === "floor" && toy?.dataset.foodKind && measurable(toy);
    const movable = container || (seat.state === "floor" && toy?.dataset.record !== undefined) ||
      ((seat.state === "floor" || chairToy) && toy?.dataset.toyKind && !edible);
    if (seat.offered !== toy) seat.offered = null;
    if (!toy?.dataset.mouthBall && !movable && !edible) {
      seat.offered = null;
      return;
    }
    if (frame % 7) return;
    if (!offeredPoint(drawRect(), drawPoint(heldRect(toy)))) seat.offered = null;
    else if (movable && seat.state === "floor" && seat.offered === toy && frame - seat.offeredAt > 13) testOffer(toy);
    else if (!seat.offered) Object.assign(seat, {offered: toy, offeredAt: frame});
  }
  // Whether the page can measure a toy: one drawn from a filmstrip needs a frame that is shown.
  const measurable = toy => Boolean(toy.dataset.drawRect) ||
    Array.from(toy.querySelectorAll?.(toy.dataset.capacity ? "[data-food-frame]" : "[data-toy-frame]") ?? [])
      .some(image => image.getAttribute("display") !== "none");
  function heldRect(toy) {
    if (toy.nonGrabbableFlyingSprite) return toy.rect;
    // The Record Player and the Toy Chest move their parts inside an outer layer.
    // Its draw rectangle is already in room coordinates.
    if (toy.dataset.recordPlayer !== undefined || toy.id === "babyz-chest") return toy.dataset.drawRect.split(",").map(Number);
    // The Spoon and Milk Bottle keep their own draw rectangle relative to their translation. Other movable toys
    // have the rectangle of the frame they show.
    const [x, y] = toyTranslation(toy);
    if (toy.dataset.drawRect) {
      const [left, top, right, bottom] = toy.dataset.drawRect.split(",").map(Number);
      return [x + left, y + top, x + right, y + bottom];
    }
    const frame = Array.from(toy.querySelectorAll(toy.dataset.capacity ? "[data-food-frame]" : "[data-toy-frame]"))
      .find(image => image.getAttribute("display") !== "none");
    const left = x + Number(frame.getAttribute("x")), top = y + Number(frame.getAttribute("y"));
    return [left, top, left + Number(frame.getAttribute("width")), top + Number(frame.getAttribute("height"))];
  }
  function spoonDistances(spoon) {
    // GetToyDistFromChrzMouth measures from the spoon's ball 4, which Sprite_Spoon::Sprite_Spoon stores at 0x4528
    // (0x63c5f8), and GetHandDistFromChrzMouth from the hand, each to the suckle ball (0x67c53b, 0x67c611).
    const [x, y] = translation();
    const [sx, sy] = pairOf(shownId(), "suckleBall");
    const length = ([ax, ay]) => Math.trunc(Math.hypot(ax - x - sx, ay - y - sy));
    const held = scene.dataset?.heldToy === spoon.id && Boolean(spoon.dataset.hand);
    return {toy: length(spoonBall(spoon, "mouthBall")),
            hand: held ? length(spoon.dataset.hand.split(",").map(Number)) : Infinity, held};
  }
  function handAim(toy, [x, y]) {
    // AlignToPoints measures from the vertical (0x67c9cb-0x67ca28). Coincident targets keep the angle.
    const [hx, hy] = toy.dataset.hand.split(",").map(Number);
    const dx = hx - x, dy = hy - y;
    const angle = Math.atan2(dx, dy) * 256 / (2 * Math.PI);
    return {angle: angle < 0 ? -Math.round(-angle) : Math.round(angle),
            distance: Math.min(1000, Math.round(Math.hypot(dx, dy)))};
  }
  function turnBottle(bottle, attached) {
    // ToySprite3D::CustomAlignToPointsOrientation sets the XY angle directly. The two other turns aim
    // at the Milk Bottle's PreRoll and PreTilt, 64 and 12 (0x67d188-0x67d1d5, 0x69ffa9-0x69ffc3).
    if (seat.bottleAim?.toy !== bottle) {
      seat.bottleAim = {toy: bottle, roll: 64, preRoll: 0, preTilt: 0,
                        turn: {top: 10, step: 10 / 3, velocity: 0, target: 0},
                        tilt: {top: 10, step: 10 / 3, velocity: 0, target: 0}};
    }
    const aim = seat.bottleAim;
    aim.preRoll = aimFudger(aim.turn, aim.preRoll);
    aim.preTilt = aimFudger(aim.tilt, aim.preTilt);
    const {angle, distance} = handAim(bottle, ballPoint("suckleBall"));
    if (distance) aim.roll = angle;
    if (distance || attached) {
      aim.turn.target = 64;
      aim.tilt.target = 12;
    }
    onFeeding?.("bottle-turn", {roll: aim.roll, preRoll: aim.preRoll, preTilt: aim.preTilt, distance});
  }
  // The toy still runs while a baby stays behind in the crib. Leave every turn
  // to the usual nearest mouth if one can aim the toy in this room.
  if (!hands.size) scene.babyzAimAtContainer = toy => {
    for (const baby of hands.values()) if (Number.isFinite(baby.feedingDistance(toy))) return;
    turnUtensil(toy, Boolean(toy.dataset.dropperModel), toy.babyzGrip);
  };
  function turnUtensil(toy, dropper = false, grip = null) {
    // RunUpdateTugging (0x67b037) keeps the tip on the mouth during a bite or dose. Otherwise a bowl
    // (0x63dbfb) or Medicine Bottle (0x624fd5) wins a tie with the mouth. Measure from the draw point
    // for containers, from the tip for a mouth.
    const attached = !grip && (dropper ? sucklingToy(seat) === toy :
      (seat.state === "handfed" || seat.floorFed) && seat.inMouth && seat.spoon === toy);
    let target = grip ? null : ballPoint("suckleBall");
    if (!attached) {
      const [x, y] = drawPoint(heldRect(toy));
      let nearest = grip ? 10_000 : (dropper ? suckleDistances(toy) : spoonDistances(toy)).toy + 1;
      for (const item of scene.querySelectorAll(dropper ? '[data-toy-kind="medicine-bottle"]' : "[data-capacity]")) {
        if ((dropper ? item.ownerSVGElement : item).getAttribute("display") === "none" || item.dataset.held) continue;
        const point = drawPoint(heldRect(item));
        const distance = Math.round(Math.hypot(point[0] - x, point[1] - y));
        if (distance < nearest) {
          nearest = distance;
          target = point;
        }
      }
    }
    if (!target) return;
    // The toy pops its frame before setting the next targets. The two angle fudgers start with rate 1000.
    const state = grip ?? seat;
    const key = dropper ? "dropperAim" : "spoonAim";
    if (state[key]?.toy !== toy) state[key] = null;
    const aim = state[key] ??= {toy, yaw: 0, rotationYZ: 0, turn: {top: 10, step: 10 / 3, velocity: 0, target: 0},
                               tilt: {top: 10, step: 10 / 3, velocity: 0, target: 0}};
    aim.yaw = aimFudger(aim.turn, aim.yaw);
    aim.rotationYZ = aimFudger(aim.tilt, aim.rotationYZ);
    const {angle, distance} = handAim(toy, target);
    if (distance) {
      // Spoon and Dropper add a quarter turn, negate the folded angle and aim the YZ rotation
      // at a fifth of it (0x63d7f3–0x63d868, 0x624bcd–0x624c42).
      aim.turn.target = -normalizeTurn(angle + 64);
      aim.tilt.target = Math.trunc(aim.turn.target / 5);
    }
    const detail = {yaw: aim.yaw, rotationYZ: aim.rotationYZ, distance};
    if (dropper) {
      detail.mouth = attached ? target : null;
      toy.dispatchEvent(new CustomEvent("babyz-dropper-turn", {detail}));
    } else onFeeding?.("spoon-turn", detail);
  }
  function feederDistance(feeder) {
    // Without a spoon state 23 measures from the feeder's draw point to the suckle ball and truncates the length, and
    // takes 0 while the cursor is the feeder (0x59e5d3).
    if (!feeder) return 0;
    const [x, y] = translation();
    const [sx, sy] = pairOf(shownId(), "suckleBall");
    const [px, py] = drawPoint(heldRect(feeder));
    return Math.trunc(Math.hypot(px - x - sx, py - y - sy));
  }
  function pushLayered(name, count) {
    // PushLayeredScript plays an action on the baby's layer. The page shows its first frame in the update that pushes
    // it, then one frame each update, and plays a soundPlay command's slots with the frame that follows it. The place
    // names each frame for the module that draws the live frames (showLayers), and a prepared frame is shown without
    // it. Each script holds its frame count and sounds. A vocal action's sounds go out as the baby's voice.
    //
    // While layered frames remain, PushLayeredAction (0x4d8927) appends the new script to the layer's stack through
    // PushScript (0x4d9e77), so it plays after them, and the new action and its count replace the layer's own at
    // 0x3414 and 0x3428: the earlier action's plays still to come are lost.
    let node = doc.getElementById("layered-" + name);
    if (count < 1 || !node) return;
    if (voice?.child && node.dataset.voice !== undefined) {
      node = doc.getElementById("layered-" + voice.child + "-" + name) ?? node;
    }
    // Layered scripts take the next choice from the same table (0x4d89e4).
    const lengths = node.dataset.frames.split(",");
    const variant = choose(lengths.length);
    const type = node.dataset.voice === undefined ? "script-sound" : "baby-voice";
    // The two bites use layer 4 (0x5a01de, 0x5a030d). Their sound-only scripts play independently of the
    // voice and chews on layer 0.
    const bite = name === "bite" || name === "hand-bite";
    const kept = !bite && layerLeft() > 0 ? baby.layer : null;
    const start = kept ? kept.frames : 0;
    const sounds = Array.from(node.children)
      .filter(child => child.dataset.script === undefined || Number(child.dataset.script) === variant)
      .map(child => [start + Number(child.dataset.layerFrame), child.dataset.sound, type]);
    const frames = start + Number(lengths[variant]);
    if (bite && !frames) {
      for (const [, slots, kind] of sounds) onFeeding?.(kind, slots);
      return;
    }
    // Where the page holds the script's frames, data-poses, the layer keeps each frame's pair at its place in the
    // stack for the drawing (layerPairs, showLayers).
    const pairs = Array.from({length: start}, (_, at) => kept.pairs[at] ?? null)
      .concat(layerPairs(node.dataset.poses?.split(";")[variant] ?? ""));
    baby.layer = kept ? {...kept, name, count, frames, sounds: [...kept.sounds, ...sounds], pairs}
      : {name, count, frames, shown: 0, sounds, pairs};
    if (!kept) layerSounds();
  }
  function layerSounds() {
    for (const [at, slots, type] of baby.layer.sounds) if (at === baby.layer.shown) onFeeding?.(type, slots);
  }
  function advanceLayer(talk) {
    if (baby.handLayer && ++baby.handLayer.shown >= baby.handLayer.pairs.length) baby.handLayer = null;
    // HandleVocalization checks the stack before the state's PopScript takes another frame. A chew
    // starts on the update after the previous action's last frame, at the earliest (0x4340b1-0x4340e0).
    if (baby.bite && layerLeft() < 1 && percentChance(90)) {
      baby.layer = null;
      chew(baby.bite);
      return;
    }
    if (talk && !baby.bite) {
      // A word or a cry tests the same stack before PopScript (0x4341cd, 0x52f0cf).
      // A newly pushed script already shows its first frame.
      const previous = baby.layer;
      vocalization();
      if (baby.layer !== previous) return;
    }
    if (!baby.layer) return;
    if (++baby.layer.shown < baby.layer.frames) {
      layerSounds();
      return;
    }
    // At the layer's end its count drops, and while plays remain the action plays again with a script drawn anew
    // (ScriptSprite::PopScript, 0x4e4316-0x4e43a3).
    const {name, count} = baby.layer;
    baby.layer = null;
    if (count > 1) pushLayered(name, count - 1);
  }
  // ScriptSprite::GetLayeredFramesRemaining(0).
  const layerLeft = () => baby.layer ? baby.layer.frames - baby.layer.shown - 1 : 0;
  function eating() {
    return baby.bite || baby.layer?.name === "swallow";
  }
  function finishBiteWhenStill() {
    // A short preview without held loops or the standalone Kitchen's last sitting frame has no further updates.
    // Finish the bite on the same timer so a release or another pickup passes it back to the moving baby.
    if (!eating() || heldTimer !== null || descentTimer !== null) return;
    const timer = clock.setTimeout(() => {
      heldTimer = descentTimer = null;
      faceUpdate();
      finishBiteWhenStill();
    }, 30);
    if (heldPointer !== null) heldTimer = timer;
    else descentTimer = timer;
  }
  function chew(bite) {
    // HandleVocalization (0x4340a4-0x43416f): while chews remain and no layered frame is left, a 90 percent draw chews
    // once, with action 341 while chews remain and action 342 at the last, which swallows the Food Blob as a meal
    // through BabyJustAteSomething. The swallow asks for the rest mouth, layer 11 (0x434137-0x434141), and the next
    // update puts the baby's expression back on its face, which the bite cleared (express).
    if (--bite.chews > 0) {
      pushLayered("chew", 1);
      return;
    }
    pushLayered("swallow", 1);
    setAnimLayer(baby.face, 11);
    baby.bite = null;
    onFeeding?.("meal", {flavor: bite.flavor});
  }
  // GetCanIDoVocalScripts (0x4357b2): no layered frame left, or the baby not free to talk.
  const canTalk = () => layerLeft() < 1 || !goals.free.talk;
  function playRequestedSound() {
    // A pending vocalization at 0x7514 plays once the layer is free, even when automatic speech is off. It marks
    // its drama variable and restarts the talk wait (HandleVocalization, 0x4341ab-0x4341cd, 0x4342ed-0x434387).
    if (layerLeft() > 0) return;
    // MapPhonemeToScript checks the crying stage when the syllable reaches the layer
    // (0x434212, 0x435900–0x435909). Settling before the last one leaves its ordinary tone.
    const ending = voice?.cry?.speaking && !pendingVoice.remaining?.length ? voice.cry.ending : null;
    pushLayered(String(ending ?? pendingVoice.token), 1);
    if (pendingVoice.remaining?.length) {
      pendingVoice.token = pendingVoice.remaining.shift();
      return;
    }
    if (voice?.drama === 0) setJustOccurred(voice.dramaZero, shellFrame(), DRAMA_ZERO.period);
    if (voice?.drama === 1) setJustOccurred(voice.dramaOne, shellFrame(), DRAMA_ONE.period);
    pendingVoice.token = -1;
    pendingVoice.drama = -1;
    if (voice?.cry) voice.cry.speaking = false;
    pendingVoice.wait = (random() >> 2) % 100 < 80 ? rand2(20, 50, random) : rand2(100, 150, random);
  }
  function wantWord(wanted, vary = true) {
    if (voice) Object.assign(voice, {wanted, vary, repeats: 0});
  }
  function vocalization() {
    // The rest of HandleVocalization (0x434098), which RunUpdate calls in every update whatever the state (call at
    // 0x5880d4): on the floor, in the crib, in the high chair and on the changing table alike, as each state gives or
    // takes the baby's freedom to talk (babyz/autonomous-play.md#the-voice-off-the-floor). A crying baby whose byte
    // 0x54b8 is clear cries instead (HandleCrying, slot +0x5e4, 0x43417d-0x43419d).
    if (baby.bite) return;
    if (voice?.cry && !voice.cry.speaking) {
      handleCrying();
      return;
    }
    if (pendingVoice.token !== -1) {
      playRequestedSound();
      return;
    }
    // Free to talk, the baby counts the talk wait down, and when it runs out (0x43439a-0x4343e5) it may choose a new
    // vocalization: the word it wants to say, which a fresh baby does not have (SetCurrentWordIWantToSay(-1, 0),
    // 0x585487-0x585497), a sound about the active goal's sprite, or at a percentChance(3) a sound of its own through
    // GetABabyVocalization(token, null, 100, 0), whose percentChance(100) draws too, and a talk wait of
    // rand2(40, 200) (0x434576-0x4345d2). Then the vocalization at 0x74e8 waits to be said (0x4345db-0x434619).
    // 0x74e8 persists across requests. Only copying a wanted word to the free voice counts as a repetition.
    if (!voice || !goals.free.talk || --voice.wait >= 1) return;
    const sprite = goals.active().sprite;
    if (sprite && !voice.words) return;
    const release = voice.words && voice.repeats >= 4 && percentChance(20);
    if (release) wantWord(-1, false);
    if (voice.words && voice.wanted !== -1) {
      voice.said = wantedToken(voice.words, voice.wanted, voice.vary, baby.development[1],
                               voice.babble, voice.tones, tiredLevel(), random);
      voice.wait = rand2(40, 120, random);
      voice.repeats++;
    } else if (sprite || release || voice.said.word || percentChance(3)) {
      const concept = wantConcept(sprite);
      const {token, changes} = aboutSprite(voice.words, concept, baby.development[1], baby.daysOut, voice.tones,
                                           dislikesConcept(concept), random);
      if (token) voice.said = token;
      if (changes?.length) onFeeding?.("word-strength", {changes});
      voice.wait = rand2(40, 200, random);
    }
    [voice.token, ...voice.remaining] = voice.said.actions;
  }
  function listen(phrase) {
    // The skill test for training uses the stage from before promotion (0x57541e–0x575485).
    const stage = baby.development[1];
    if (stage === 0 && percentChance(50)) {
      baby.development[1] = 1;
      keepDevelopment();
    }
    const changes = practiceWord(phrase, stage);
    if (changes.length) onFeeding?.("word-strength", {changes});
    const tone = [0, 0, 1, 1, 4][(random() >> 2) % 5];
    const syllables = phrase.alternatives.find(word => word.id === phrase.id)?.phonemes;
    return {tone, syllables: syllables?.length > 1 && percentChance(30) ? syllables.slice(0, 1) : syllables};
  }
  function askToken(concept, tone) {
    return wantedToken(voice?.words, concept, false, baby.development[1],
                       voice?.babble, voice?.tones, tiredLevel(), random, tone);
  }
  function reply(word, sound, drama = 1) {
    if (!voice || voice.token !== -1) return;
    const [first, ...remaining] = talkToken(baby.development[1], word?.syllables, voice.babble, random, sound,
                                            voice.tones, word?.tone, tiredLevel()).actions;
    voice.token = first;
    voice.drama = drama;
    voice.remaining = remaining;
  }
  // Report changes of turn without adding a clock. The plan can move with the toy,
  // repeat an attempt or be interrupted before it accepts a reply (0x578500–0x5785bf).
  let lessonTurn = "";
  function reportLesson(goal) {
    let turn = "";
    if (goal?.id === 36 && seat?.state === "floor") {
      const {plan} = goal, {listening} = plan;
      const ready = goals.processing() && plan.status === 1 && plan.step % 4 === 1 &&
        listening && !listening.ready && plan.talkWait <= 0;
      turn = ready ? "ready" : listening?.feedback === 3 ? "yes" : listening?.feedback === 4 ? "no" : "wait";
    }
    if (turn === lessonTurn) return;
    lessonTurn = turn;
    onFeeding?.("lesson-turn", {turn, word: goal?.lesson?.entry.words[0][1]});
  }
  function hearWord(concept, word, teach) {
    // A word reaches an Area's characters (0x5a39ac). The hand returns a baby to the Area (0x539f95).
    // The ledges keep that host (0x5c35f7–0x5c3655), even in the crib (0x67122b). The chair and tub take
    // the baby inside. Floor sleep keeps the baby in the room and turns off automatic looks (0x564c91).
    const floor = seat?.state === "floor";
    // A pillow leaves the baby in the Area. Goal 18 starts at 99 and keeps both voice flags
    // (0x5ca8a9, 0x54783f–0x547880). The sleepy landing starts goal 32 instead.
    const canReply = floor || seat?.state === "pillow";
    if (!voice || (!canReply && heldPointer === null &&
        !["crib", "couch", "table", "slide", "sleep"].includes(seat?.state))) return;
    const goal = goals.active();
    if (!floor && (scene.closest?.("[hidden]") || roomPose.getAttribute("display") === "none")) return;
    // Keep the phrase for the lesson, but skip ordinary word and noise reactions in either
    // custom listening context (0x599bc7–0x599c25, 0x599c53–0x599c72, 0x59ba48–0x59ba5d).
    // A name has no dictionary entry. Both listening plans still read its concept (0x5753fc, 0x59b042).
    const phrase = canReply && (word >= 1000 && word < 10000 ? {concept} : word < 1000 && voice.words?.heard.get(word));
    if (phrase && phrase.concept === concept) voice.phrase = {...phrase, frame: shellFrame()};
    if (goal.id === 36 || goal.plan.id === 31) return;
    // ReactToVoiceInterpretation (0x599c76) can soothe or discipline without starting a goal.
    // InternalInitialize sets byte 0x15e, which the entry's goal 8, the high chair's,
    // the crib's and sleep's clear (0x5aa24c, 0x545a4b, 0x546203, 0x547026, 0x54d70e). The rectangle and the
    // active goal's priority can also prevent a new goal (0x599cb7–0x599d8d).
    let mayStart = false;
    if (canReply) {
      const box = roomPose.ownerSVGElement.viewBox.baseVal;
      const [left, , right, bottom] = drawRect();
      mayStart = ![1, 3, 6, 8, 12, 15, 20, 28, 31, 32, 33].includes(goal.id)
        && goal.priority < 100 && left - box.x >= -20
        && right - (box.x + box.width) <= 20 && bottom - (box.y + box.height) <= 20;
    }
    function startReaction(reaction) {
      if (doc?.babyzBehaviorAllowed?.(reaction.id) === false) return;
      goals.addGoal({...reaction, priority: Math.max(98, goal.priority)});
      interruptPillow();
    }
    // Positive feedback, concept 3: HandleRewarded(cursor, empty sprite, false, true) (0x59a12d-0x59a14c), which
    // soothes the baby once (0x5cf118-0x5cf128), then, free to look around, a giggle, PickFrom4(24, 24, 24, 26)
    // (GetAGiggle, 0x435869), through RequestBabyVocalization(int, 1) (0x434cc7, 0x59a345-0x59a3c7). Negative
    // feedback, concept 4: HandleDisciplined (disciplined), then goal 28 where a goal may start, and otherwise, free to
    // look around, sound type 20, action 112 (0x434d05, 0x59a3cf-0x59a3e1).
    //
    // An unrecognized phrase, a general sound or another baby's name, concepts -2, 0 and 2: a percentChance(25) for
    // IncrementSoothed(1), then action 111 while drama variable 1's urgency is 100, and otherwise a curious sound,
    // PickFrom5(22, 22, 22, 22, 25) (GetACuriousSound, 0x43584c), which the baby asks for free to look around
    // (0x59a030-0x59a109). The shh of concept 7 soothes the baby three times (IncrementSoothed(3), 0x59a3f2-0x59a402).
    // A baby free to look around first glances at the player with its head cocked, each time with such a sound
    // (0x59a0ef, 0x59a38a).
    if (canReply && word !== undefined && voice.words) {
      // A recognized name also breaks the quiet spell while reading. Raw noise has no word.
      if (phrase?.concept === concept) {
        voice.recognized = phrase;
        voice.recognizedAt = activeTicks() + 1; // The next seat update consumes the word at age zero.
        if (seat.play?.book?.pages && concept >= 9) {
          return bookPage(seat.play)?.concepts.includes(concept) ? "picture" : "page";
        }
        // The sound gate (+0x15d) can be closed while a No (+0x15e) is still allowed.
        // Suckling closes +0x15d at step 8 (0x576738). A medicine refusal skips that step.
        const plan = goal.plan;
        if (concept > 30 && mayStart && goal.id !== 26 && goal.id !== 38 && ![25, 41].includes(plan.id)
            && !(plan.id === 14 && plan.step >= 4) && !(plan.id === 37 && plan.step === 9)) {
          // Teach with toy requests a single lesson without changing microphone permissions or state.
          const teaching = voice.tones && walksLive && !voice.cry &&
            (teach || doc.getElementById("babyz-say")?.dataset.mic === "on");
          const offer = seat.lessonBottle ?? seat.offered;
          const offered = offer && inHand(offer) && wantConcept(offer) === concept &&
            (utensil(offer) || offer.dataset.foodKind ? heldLessonFood(offer) : toyThere(offer));
          // A matching offer wins. Otherwise search before checking whether goal 23
          // already has that exact toy (0x59a46a–0x59a591).
          const target = teaching && (offered ? offer : findWant(concept, true));
          if (target && !(goal.id === 23 && goal.sprite === target)) {
            startReaction({id: 36, sprite: target, lesson: {...phrase, held: inHand(target)}});
            reportLesson(goals.active());
            return "teach";
          }
          // Only the fallback to goal 29 waits. A fresh toy lesson can start sooner (0x59a811–0x59a82f).
          if (baby.developmentTicks < voice.repeatAfterLesson) return "playing";
          startReaction({id: 29});
          return "repeat";
        }
      }
    }
    if (concept === -2 || concept === 0 || concept === 2) {
      if (percentChance(25)) soothe(1);
      const urgency = urgencyOfOccurring(voice.dramaOne, shellFrame(), DRAMA_ONE.period, DRAMA_ONE.low, DRAMA_ONE.high,
                                         random);
      const action = urgency === 100 ? 111 : curiousSound(random);
      if (goals.free.look) {
        divert("player", true);
        requestSound(action);
      }
    } else if (concept === 3) {
      soothe(1);
      if (goals.free.look) {
        divert("player", true);
        requestSound([24, 24, 24, 26][(random() >> 2) % 4]);
      }
    } else if (concept === 4) {
      disciplined();
      if (mayStart) startReaction({id: 28});
      else if (goals.free.look) {
        divert("player", true);
        requestSound(112);
      }
    } else if (concept === 7) soothe(3);
  }
  // AlpoSprite::percentChance (0x4113d0), and GetSecondsSinceFrame, which counts 14 shell frames a second (0x5d69f0).
  const drawPercent = () => (random() >> 2) % 100;
  const percentChance = value => drawPercent() < value;
  const secondsSince = frame => Math.trunc((activeTicks() - frame) / 14);
  function soothe(count) {
    // IncrementSoothed (slot +0x87c, 0x52f68f) adds to the soothed count and keeps the frame.
    voice.soothed += count;
    voice.soothedAt = activeTicks();
  }
  function decrementSoothed(count) {
    // DecrementSoothed (0x52f6ce) clears the frame even if the count stays positive.
    voice.soothed = Math.max(0, voice.soothed - count);
    voice.soothedAt = -Infinity;
  }
  function disciplined() {
    // HandleDisciplined(cursor, empty sprite, false) (slot +0x8e0, 0x5cf52d, called at 0x59a174) for a no.
    // DecrementSoothed(3) comes before the count of times told no rises (0x5cf58d–0x5cf5b8).
    // LearnByReinforcement does nothing (0x5cfd9e). Up to the second no at a percentChance(90), and at any no at a
    // percentChance(10), the baby only gets emotion 7 for rand2(3, 5) seconds (0x5cf8b4-0x5cf96c). Otherwise a
    // percentChance(75) starts a cry about the cursor's concept, which the AlpoSprite constructor sets to -1 and no
    // routine changes for the cursor (0x5cfa3b-0x5cfa8a, 0x63f187), and else it gets emotion 2 for a while
    // (0x5cfaaf-0x5cfb59). Both have strength 25, and the second is about the player. After the first one a baby free
    // to look around glances at the player (0x5cfa30).
    decrementSoothed(3);
    voice.disciplined++;
    if ((voice.disciplined <= 2 && percentChance(90)) || percentChance(10)) {
      feel(7, 25, {seconds: rand2(3, 5, random)});
      if (goals.free.look) divert("player");
    } else if (percentChance(75)) setCryingStage(areWeAsleep() ? -1 : 0);
    else feel(2, 25, {seconds: aWhile(), about: "player"});
  }
  function setCryingStage(stage, concept = -1) {
    // SetCryingStage (slot +0x878, 0x52ec68) for stage 0 about a concept, or -1. The shell's byte 0x2b, which the page
    // treats as clear, or an asleep baby would set -1 (0x52eca7, 0x52ecd3). The diaper check can reach an asleep
    // baby and passes -1 then. Stage 0 starts a cry only for a baby that does not cry: sub-stage 0 from
    // this frame, the concept the cry is about (0x54b0), a sound chance of 100, no sound and no play, the tears and the
    // eyes cleared, the frame of its last word at 0 and the soothed count at 0 (0x52ed01-0x52edcb). Clearing the tears'
    // aim, level and byte leaves their balls, so tears still drying from an earlier cry stay until tears have next
    // welled up and dried (babyz/bugs/original/a-new-cry-keeps-the-tears-of-the-last-one.md). Stage 0 also
    // adds emotion 1 at priority 100 and strength 50 (0x52eddd-0x52ede8, 0x52ee62), and stage -1 takes it away
    // (0x52efab), with which the baby's expression changes and opens its eyes again (express). The page sends
    // babyz-crying-stage when the stage changes.
    if (stage === 0 && !voice.cry) {
      voice.cry = {sub: 0, start: activeTicks(), concept, chance: 100, sound: -1, plays: 0, wordAt: -Infinity, shed: false,
                   closed: false, emotion: feel(1, 50, {priority: 100})};
      Object.assign(voice.tears, {aim: 0, level: 0, up: false});
      voice.soothed = 0;
    } else if (stage === -1 && voice.cry) {
      unfeel(voice.cry.emotion);
      voice.cry = null;
    } else return;
    onFeeding?.("crying-stage", {stage});
  }
  function tearsWellUp(on) {
    // TearsWellUp (slot +0x5f4, 0x52f857): the tears aim at 100 or 0 and their level moves 10 toward it at each call.
    // Tears that start to well up are up (byte 0x54c5) until their level is back at 0. Their six balls are due for the
    // same time: the routine sets the balls' two fudgers to 100 as the tears start and to 0 as the level is back at 0,
    // and the next frame shown takes the balls up or drops them (showFrame). It writes new sizes for the balls at each
    // level, but only the first ones, of level 10, are ever used (babyz/live-drawing.md#the-tears).
    const tears = voice.tears;
    const welling = on && tears.aim === 0;
    if (welling) tears.aim = 100;
    else if (!on && tears.aim === 100) tears.aim = 0;
    tears.level += Math.sign(tears.aim - tears.level) * 10;
    if (welling) tears.up = tears.due = true;
    else if (tears.level === 0) tears.up = tears.due = false;
  }
  // The falling tears (babyz/live-drawing.md#the-falling-tears): two sprites, Sprite_Tears, one beside each eyeball,
  // universal balls 0xb and 0xc, which are balls 35 and 36 (MapFromUBall's table at VA 0x794694). A sprite shows a
  // burst of six frames, the first of them in two updates. `next` is the frame its next update shows, 6 after the last
  // and -1 for a sprite that shows nothing, `shown` the frame it shows, `at` how far that lies from the frame's own
  // place and `start` the update the burst started in.
  const fallingTears = doc.getElementById("tear-left-0") ? ["left", "right"].map(side => ({side, next: -1, shown: 0,
    hidden: false, at: [0, 0], start: 0, use: null})) : [];
  function fallFrontTears() {
    const behind = fallingTears.filter(tear => tear.hidden && tear.next >= 0);
    fallTears(fallingTears.filter(tear => !tear.hidden));
    return behind;
  }
  function fallTears(tears) {
    // Sprite_Tears::RunUpdate (VA 0x5c1ea3): the next frame comes at the same distance from its own place
    // (UpdateFilmstripAndRect, VA 0x641db8), and the update after the last one sends the sprite away.
    // Host::RunUpdate runs the sprites from the front to the back (VA 0x5e39e5), as the last drawing put them in order,
    // so the tears in front of the baby fall before its update and the hidden ones after it (seatUpdate).
    for (const tear of tears) {
      if (tear.next === 6) dryTear(tear);
      if (tear.next < 0) continue;
      tear.shown = tear.next++;
      showTear(tear);
    }
  }
  function dryTear(tear) {
    tear.next = -1;
    tear.use?.setAttribute("display", "none");
  }
  function shedTears() {
    // ShedTears (slot +0x5f0, VA 0x52f71e) and Sprite_Tears::Animate (VA 0x5c1f3e), the left eye's first. A burst
    // starts at a percentChance(25) once the last one has shown its six frames. A face turned 46 or more away from
    // that eye's side starts none while the sprite shows nothing. The middle of a burst's frame goes 10 pixels beside
    // the eyeball, SetDrawPoint (VA 0x641f9e), and a burst whose eye turned away is drawn behind the baby (SetZFix).
    const angle = faceTurn();
    for (const tear of fallingTears) {
      const left = tear.side === "left", hidden = left ? angle <= -46 : angle >= 46;
      if ((tear.next < 0 || tear.next === 6) && percentChance(25) && !(hidden && tear.next < 0)) {
        Object.assign(tear, {next: 0, shown: 0, at: [0, 0], start: activeTicks()});
      }
      if (tear.next < 0) continue;
      const point = eyePoint(left ? 35 : 36);
      if (!point) {
        dryTear(tear);
        continue;
      }
      const [x, y] = translation(), [bx, by] = point;
      const [l, t, r, b] = tearRect(tear), [dx, dy] = tear.at;
      const middle = (low, high, move) => Math.trunc((low + high + 2 * move) / 2);
      tear.at = [dx + x + bx + (left ? 10 : -10) - middle(l, r, dx), dy + y + by - middle(t, b, dy)];
      tear.hidden = hidden;
      showTear(tear);
    }
  }
  const tearRect = ({side, shown}) =>
    doc.getElementById(`tear-${side}-${shown}`).dataset.rect.split(",").map(Number);
  function showTear(tear) {
    // The baby in the high chair is drawn inside the chair, whose picture then covers the tears.
    if (!tear.use) {
      tear.use = doc.createElementNS(roomPose.namespaceURI, "use");
      tear.use.setAttribute("data-baby-tear", tear.side);
      tear.use.setAttribute("pointer-events", "none");
    }
    tear.use.setAttribute("href", `#tear-${tear.side}-${tear.shown}`);
    tear.use.setAttribute("transform", `translate(${tear.at.join(" ")})`);
    if (tear.hidden) roomPose.before(tear.use);
    else roomPose.after(tear.use);
    if (inChair()) tear.use.setAttribute("display", "none");
    else tear.use.removeAttribute("display");
  }
  function handleCrying() {
    // HandleCrying (slot +0x5e4, 0x52efbe), in each update of a crying baby
    // (babyz/autonomous-play.md#a-crying-babys-voice). A soothed count above 9 moves the cry to sub-stage 4. Tears that
    // are up and not shed (ShedTears, slot +0x5f0, byte 0x54c4) dry at a percentChance(2), and otherwise follow their
    // aim. The eyes then close or turn sad by the last draw of the sound choice (slots +0x114, +0x11c). The crib's
    // state and sleep's, which the original runs after it, ask for their own in each update, and those stand.
    const cry = voice.cry;
    if (voice.soothed > 9 && cry.sub !== 4) cry.sub = 4;
    if (cry.shed) shedTears();
    if (voice.tears.up) tearsWellUp(!cry.shed && percentChance(2) ? false : voice.tears.aim === 100);
    if (seat?.state !== "crib" && seat?.state !== "sleep") askEyes(cry.closed ? "closed" : "sad");
    // The sound waits until no layered frame is left (0x52f0cf), which stops the tears' shedding, a percentChance of
    // the sound chance passes and the last word lies at least 3 seconds back (0x52f10e-0x52f13c). A touch of the hand,
    // field 0x7454 less than 3 seconds back (0x52f16a), hurries the sub-stages (babyz/autonomous-play.md#tickling).
    if (layerLeft() > 0) return;
    cry.shed = false;
    if (!percentChance(cry.chance) || secondsSince(cry.wordAt) < 3) return;
    const touched = secondsSince(baby.touchedAt) < 3;
    let sound = -1, eyes = 25;
    if (cry.sub === 0) {
      // Action 112 once, and sub-stage 1 after 4 seconds or at a touch (0x52f1a3-0x52f217).
      if (cry.plays === 0) {
        pushLayered("112", 1);
        cry.plays++;
      }
      if (secondsSince(cry.start) >= 4 || touched) Object.assign(cry, {sub: 1, plays: 0});
    } else if (cry.sub === 1) {
      // Action 112 at a chance of 10, and after more than one play a percentChance(50), or a touch, moves to sub-stage
      // 2 with sound 105 and the tears welling up (0x52f230-0x52f2a4).
      sound = 112;
      cry.chance = 10;
      if ((cry.plays > 1 && percentChance(50)) || touched) {
        Object.assign(cry, {sub: 2, sound: 105, plays: 0});
        eyes = 100;
        tearsWellUp(true);
      }
    } else if (cry.sub === 2) {
      // Sound 105 or 107 becomes 106 at a percentChance(75). Otherwise, after more than one play, a percentChance(50),
      // or a touch, makes it 105 at a percentChance(80) and else 107, with tears shed and welling up. A sound that is then neither
      // 105 nor 107 becomes 106 at a percentChance(80) and else 112 (0x52f2b2-0x52f3cb). The chance is 25. Soothing in
      // the last 3 seconds moves to sub-stage 3, and otherwise a percentChance(5) to 3 or 1 at a percentChance(50).
      // From 20 seconds into the cry a percentChance(5) moves to sub-stage 4 (0x52f3e0-0x52f4b6).
      if ((cry.sound === 105 || cry.sound === 107) && percentChance(75)) {
        Object.assign(cry, {sound: 106, plays: 0});
        eyes = 50;
      } else if ((cry.plays > 1 && percentChance(50)) || touched) {
        Object.assign(cry, {sound: percentChance(80) ? 105 : 107, plays: 0, shed: true});
        eyes = 100;
        shedTears();
        tearsWellUp(true);
      }
      if (cry.sound !== 105 && cry.sound !== 107) cry.sound = percentChance(80) ? 106 : 112;
      sound = cry.sound;
      cry.chance = 25;
      if (voice.soothed > 0 && secondsSince(voice.soothedAt) <= 3) Object.assign(cry, {sub: 3, plays: 0});
      else if (percentChance(5)) Object.assign(cry, {sub: percentChance(50) ? 3 : 1, plays: 0});
      if (secondsSince(cry.start) > 19 && percentChance(5)) cry.sub = 4;
    } else if (cry.sub === 3) {
      // No sound, and at a percentChance(1), or at a touch, sub-stage 2 at a percentChance(75), else 1
      // (0x52f4c5-0x52f514).
      if (percentChance(1) || touched) Object.assign(cry, {sub: percentChance(75) ? 2 : 1, plays: 0});
    } else {
      // Action 112 at a chance of 15, and the cry ends at a percentChance(30), or at a percentChance(90) once the
      // soothed count is above 9 (0x52f52d-0x52f581). Tears that aim at 100 then start to dry (0x52f58a-0x52f59d).
      sound = 112;
      cry.chance = 15;
      if (percentChance(30) || (voice.soothed > 9 && percentChance(90))) {
        setCryingStage(-1);
        if (voice.tears.aim === 100) tearsWellUp(false);
      }
    }
    // A cry about a concept, the dirty diaper's 33, the butterfly's 101 or the bottle's 108, says its word at a
    // percentChance(20) unless its sound is 105 or 107: it clears the vocalization that waits, asks for the word with
    // RequestBabyVocalization(concept, -1, 1) (slot +0x5ac), keeps the frame and sets byte 0x54b8, which hands the next
    // updates to the word (0x52f5a6-0x52f629). Pages without speech data keep the gap in the cry.
    // Otherwise the sound goes on the layer with a count of 1 and counts as a play
    // (0x52f641), and a percentChance of the eyes' value decides how they look (0x52f668).
    if (cry.concept !== -1 && cry.sound !== 105 && cry.sound !== 107 && percentChance(20)) {
      voice.token = -1;
      voice.remaining = null;
      voice.drama = -1;
      if (voice.words) {
        // Stage 4 can map a single sound here (0x434b8c), fixing its tone immediately.
        // For a full word keep tone 0 in the queue and the tone 3 ending with this cry.
        const token = wantedToken(voice.words, cry.concept, false, baby.development[1],
                                  voice.babble, voice.tones, tiredLevel(), random, voice.cry ? 3 : 0);
        cry.ending = token.word ? token.actions.at(-1) : null;
        if (token.word) token.actions[token.actions.length - 1] = voice.tones[token.syllables.at(-1)]?.[1] ?? 103;
        [voice.token, ...voice.remaining] = token.actions;
        voice.drama = 1;
        cry.speaking = true;
      }
      cry.wordAt = activeTicks();
    } else if (sound !== -1) {
      pushLayered(String(sound), 1);
      cry.plays++;
    }
    cry.closed = percentChance(eyes);
  }
  function requestSound(action) {
    // RequestBabyVocalization(int, 1) and (BabySoundType, 1) (0x434cc7, 0x434d05) set the action and drama variable 1
    // only while no vocalization waits.
    if (pendingVoice.token !== -1) return;
    pendingVoice.token = action;
    pendingVoice.drama = 1;
  }
  function asksForPlayer() {
    const {period, low, high} = DRAMA_ZERO;
    return percentChance(urgencyOfOccurring(voice.dramaZero, shellFrame(), period, low, high, random));
  }
  function callForPlayer() {
    const token = askToken(31);
    reply({syllables: token.syllables, tone: 0}, token.actions[0], 0);
  }
  function requestPlayerWord() {
    // The concept overload checks the waiting token first and adjusts speech once (0x4351e4).
    if (voice.token !== -1) return;
    [voice.token, ...voice.remaining] = askToken(31).actions;
    voice.drama = 0;
  }
  function pickupSound() {
    // BabyStateHeld, 0x53a1fb–0x53a307. A playing layer skips both draws. Reduced script sets
    // without the two pickup sounds still get the separate chance at the end of the first action.
    if (!voice || layerLeft() > 0 || !doc.getElementById("layered-34") || !doc.getElementById("layered-350")) return;
    if (percentChance(50) && asksForPlayer()) {
      requestPlayerWord();
    } else {
      requestSound(fullness() > 95 && percentChance(50) ? 350 : 34);
    }
  }
  function blinked(detail) {
    // What CharacterSprite::HandleBlinkingHiccupingBurping (VA 0x5d87ae) asks for with a blink, through
    // RequestBabyVocalization(type, 1) (slot +0x5b8, 0x434d05). `detail` names the blink, "closed" as it shuts the lids
    // or "opened" as it opens them, and holds the count of updates it drew to its next step, which a yawn and the
    // hiccups change. The test of slot +0x1c that comes first always passes for a baby (0x5d882d, 0x5d89ab), and the
    // screen saver's, which the pages do not have, is left out (0x5d8a31).
    if (detail.blink === "closed") {
      // A yawn at a percentChance of brain value 3 for a baby awake (0x5d89f1-0x5d8a1e): type 3, action 481, at
      // percentChance(80), which puts the blink's next step rand2(10, 30) updates away, and otherwise type 15, action
      // 482, rand2(2, 4) x 14 away (0x5d8a65-0x5d8acb). The count holds even when another vocalization waits.
      if (areWeAsleep() || !percentChance(brain3())) return;
      const long = !percentChance(80);
      requestSound(long ? 482 : 481);
      detail.countdown = long ? rand2(2, 4, random) * 14 : rand2(10, 30, random);
    } else if (!baby.hiccups) {
      // A burp, type 2, action 350, for a baby fuller than 97 at percentChance(10), awake (0x5d88fd-0x5d8941).
      if (fullness() > 97 && percentChance(10) && !areWeAsleep()) requestSound(350);
    } else {
      // A hiccup, type 9, action 353, then twice the count at percentChance(50), and the hiccups end at
      // percentChance(5) or for a baby asleep (0x5d8858-0x5d88ca).
      requestSound(353);
      if (percentChance(50)) detail.countdown *= 2;
      if (percentChance(5) || areWeAsleep()) baby.hiccups = false;
    }
  }
  function clothesSound() {
    // The reaction to clothes and the slide's landing ask for type PickFrom3(11, 5, 18) (0x4f8f9a, 0x56552d).
    // This gives a laugh, which GetALaugh draws with
    // PickFrom4(26, 26, 26, 24) while no vocalization waits (0x435884, 0x434e27), or action 23 or 111.
    const action = [0, 23, 111][(random() >> 2) % 3];
    if (pendingVoice.token === -1) requestSound(action || [26, 26, 26, 24][(random() >> 2) % 4]);
  }
  function voiceRecognition() {
    if (!voice) return;
    // RunUpdate clears +0x51de through AlpoSprite (+0x3b50 + 0x168e, 0x587684). HandleEvents
    // sets it for event 42 (0x53061f). Both listening plans read that one update's cue
    // (0x575802, 0x57832a). HandleVoiceRec requires no word and a gap over 28 frames (0x611a74).
    if (voice.loud && !voice.handled && shellFrame() > voice.soundAt + 28) {
      voice.soundAt = shellFrame();
      // Concept -2 passes the same listener check as words (0x599c62, 0x599ef5).
      // Keep the level and event timing even while another baby is addressed.
      const audience = (doc.mainDocument ?? doc).getElementById("babyz-say-to");
      if (!audience?.disabled && (!audience?.value || audience.value === stored?.adoptionId)) hearWord(-2);
    }
  }
  function clearHeardWord() {
    if (!voice) return;
    voice.handled = false;
    voice.recognized = null;
  }
  function seatInChair(frameId) {
    // BabyStateHeld tests for a chair before the ordinary drop and enters state 12 (0x53a976-0x53aacf).
    if (!chairPoints[0] || !doc.getElementById("chair-drop-0")) return false;
    const point = drawPoint(drawRect());
    const chair = chairPoints.findIndex((at, index) => at && chairNearby(point, at) &&
      (!index || doc.getElementById("second-chair")?.getAttribute("display") === null) &&
      !occupied(other => other?.chair === index));
    if (chair < 0) return false;
    const seatPoint = chairPoints[chair];
    // State 12 resets the queue without a transition and pushes action 435 (0x5c3d6a-0x5c3d84, 0x5c3f26-0x5c3f39),
    // then glides ball 70 from where it is to the seat in 18 updates (0x5c3f3f-0x5c3fd4), as HandleMiscEnvironment
    // moves a falling baby (0x557371-0x5575f5).
    const release = pairOf(frameId, "landingBall");
    seat = {state: "drop", chair, queue: [], neutral: null, shown: null, release, ticks: 0, offered: null,
            glide: descentPositions(translation(), [seatPoint[0] - release[0], seatPoint[1] - release[1]], 18)};
    // Each update of state 12 aims the baby, from the turn it was held with, at GetSitAlignAngle, 30 for the first
    // chair or -30 for the second, before it pops action 435. The baby looks at the player as it starts
    // (0x560450, 0x5c3ee7-0x5c3f26, 0x5c406a-0x5c40aa).
    aimTurn(chair ? -CHAIR_TURN : CHAIR_TURN);
    look("user");
    push("chair-drop-");
    pop();
    // MoveAlpoInside puts the baby in the chair as state 12 starts (0x5c3dfa-0x5c3e09), so the first frame of the drop
    // is drawn around the tray already.
    drawParts();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function glide(motion = seat) {
    // One step of HandleMiscEnvironment's glide. A baby put on a pillow asleep glides by ball 4,
    // a baby on a chair or ledge by ball 70. The motion keeps the ball's point in the frame it started from.
    let step = motion.glide.next();
    if (step.done) return false;
    if (reduced()) for (let next = motion.glide.next(); !next.done; next = motion.glide.next()) step = next;
    const [bx, by] = typeof motion.glideBall === "number" ? pivotPoint(shownId(), motion.glideBall)
      : pairOf(shownId(), motion.glideBall ?? "landingBall");
    const [x, y] = step.value;
    roomPose.setAttribute("transform", `translate(${x + motion.release[0] - bx} ${y + motion.release[1] - by})`);
    return true;
  }
  function enterSeated() {
    // Plan 15's first step calls Highchair1, which keeps the rest of the current action and enters state 25
    // (0x52c16f). Its entry looks at the player, pushes 449 while holding a toy or 433 and draws rand2(30, 500)
    // (0x5c556e-0x5c571f).
    //
    // The step first turns the automatic look off (0x56dcd8).
    resetStack();
    goals.free.look = 0;
    const returning = seat.state === "returning-chair";
    seat.state = "seated";
    seat.reach = null;
    if (!returning) {
      seat.counter = 0;
      seat.wantsOut = false;
    }
    seat.trayLook = false;
    seat.trayTarget = null;
    look("user");
    if (seat.fromMouth) push(variants[677][0], doc.getElementById("events-677-0"));
    else push(carried ? variants[449][0] : "chair-sit-");
    if (!returning) seat.wait = rand2(30, 500, random);
  }
  function trayToys() {
    // During a drag the old slot is kept for cancellation. The toy in the hand no longer occupies it.
    if (!scene.dataset.chairTray) return [];
    return Array.from(scene.querySelectorAll("[data-chair-slot]"))
      .filter(toy => !toy.dataset.held && Math.floor(Number(toy.dataset.chairSlot) / 3) === seat.chair)
      .sort((a, b) => Number(a.dataset.chairSlot) - Number(b.dataset.chairSlot));
  }
  const utensil = toy => toy?.dataset?.mouthBall || toy?.dataset?.nippleBall;
  const containerThere = toy => toy.dataset.foodKind && doc.getElementById(toy.id) === toy &&
    !toy.dataset.held && measurable(toy);
  const hasFood = toy => Number(toy.dataset.taken) < Number(toy.dataset.capacity);
  const floorFood = toy => toy.dataset.chairSlot === undefined && toy.dataset.cribX === undefined &&
    toy.id !== scene.dataset?.heldToy &&
    toy.getAttribute("display") !== "none" && !toy.closest?.('[display="none"]') && containerThere(toy);
  function scoopFood(toy, floor = false) {
    // States 34 and 18 both require universal ball 20 to be within 50 pixels on cue 2.
    if (carried || !hasFood(toy)) return null;
    const hand = pivotAt(shownId(), pick.holdBall), [x, y] = drawPoint(heldRect(toy));
    if (!hand || Math.round(Math.hypot(x - hand[0], y - hand[1])) > 50) return null;
    const detail = {portion: null, actor};
    if (floor) detail.floor = true;
    toy.dispatchEvent(new CustomEvent("babyz-food-scoop", {detail}));
    return detail.portion;
  }
  function reachForTray() {
    // State 25 tries the three places in order on each empty-handed update from skill 3 stage 4
    // (0x5c5aa9-0x5c60c1). Plan 15 takes an ordinary toy to step 40. A food container with portions
    // left takes step 44 instead. All six food jars and bowls pass IsThisAFoodContainer (0x67e920).
    const stage = baby.development[3];
    if (stage < 4 || !pick || !chairScripts?.variants?.[446]) return false;
    // Crackers and cookies draw size 5 to 10. The Spoon and Milk Bottle draw 55 to 65 (module RVAs
    // 0x118f and 0x1177). A full Spoon has Edible 99, so it still gets the ordinary one percent draw.
    const toys = trayToys().filter(toy => toy.dataset.foodKind ? variants[506] && hasFood(toy) && containerThere(toy) :
      toyThere(toy) && (toy.dataset.toySize === undefined
      ? utensil(toy) || Number(toy.dataset.edible) === 100 : Number(toy.dataset.toySize) < 100));
    const chosen = toys.find(toy => percentChance(Number(toy.dataset.edible) === 100 ? 3 : 1));
    if (chosen) seat.trayTarget = chosen;
    const toy = seat.trayTarget;
    if (!toys.includes(toy) || (stage <= 6 && percentChance(20))) return false;
    // PickUpSprite3 enters state 36. Tray slots at 0x4534, 0x4544 and 0x4554 select fixed actions in
    // place of the floor's angle test (0x56dbbe-0x56dc1b, 0x55c775-0x55c804).
    resetStack();
    leavePlace();
    seat.state = "traypick";
    seat.attach = false;
    seat.slot = toy.dataset.chairSlot;
    lookAt(toy);
    const action = (toy.dataset.foodKind ? [508, 506, 507] : [448, 446, 447])[Number(seat.slot) % 3];
    push(variants[action][0]);
    pickFromTray();
    return true;
  }
  function pickFromTray() {
    // Cue 2 sets distance and delay to zero in the chair, so the next pop attaches the toy to
    // universal ball 20 (0x55c996-0x55c9aa, 0x55ca24-0x55ca87). The hand can take it first.
    const toy = seat.trayTarget;
    if (pop()) {
      enterSeated();
      seated();
      return;
    }
    const contact = Boolean(seat.cues & (1 << 2));
    if (toy.dataset.foodKind) {
      // State 34 checks the hand on cue 2 itself (0x55d4d2). The container stays on the tray.
      align();
      if (!contact || toy.dataset.chairSlot !== seat.slot || !containerThere(toy)) return;
      const portion = scoopFood(toy);
      if (portion) holdPickedToy(portion, toy);
      return;
    }
    if (seat.attach && toy.dataset.chairSlot === seat.slot && !toy.dataset.held && toyThere(toy)) {
      holdPickedToy(toy);
    }
    seat.attach = contact;
    align();
  }
  function aimAtWall() {
    // FindABabyOrWallToThrowAt tries up to ten rectangles from Area row 10 (0x5cc286–0x5cc420).
    // The right-side comparison really is reversed. rand2 then returns x + 150 without a draw.
    const walls = scene.babyzFoodWalls;
    if (!walls?.length || !percentChance(50)) return null;
    const [x] = drawPoint(drawRect());
    for (let i = 0; i < 10; i++) {
      const [left, top, right, bottom] = walls[(random() >> 2) % walls.length];
      let aim;
      if (turn > -15 && left < x - 150) aim = rand2(left, x - 150, random);
      else if (turn < 15 && right < x + 150) aim = x + 150;
      const y = rand2(top, bottom, random);
      if (aim !== undefined) return [aim, y];
    }
    return null;
  }
  function releaseFromChair() {
    // Cue 3 of action 450 puts the toy back in the chair. Action 451 bites the treat.
    if (seat.chairAction === 451) return biteHeldTreat(carried);
    const held = carried, toy = held.id;
    carry(null);
    if (seat.chairAction === 450) return onFeeding?.("toy-baby-drop", seat.chair ? {toy, tray: true, chair: 1} : {toy, tray: true});
    // Only a Food Blob tries a directed flight. A miss delays its collisions by five updates
    // and uses the ordinary chair throw at speed 50 (0x5c689d–0x5c69db).
    const portion = held.dataset.toyKind === "food-blob";
    if (portion) {
      const target = aimAtBaby(true);
      const point = target?.point ?? aimAtWall();
      if (point) {
        startFlight(held, point, !target);
        if (target) lookAt(target.pose);
        return;
      }
    }
    const [dx, dy] = projectPoint(rand2(96, 128, random) * (turn > 0 ? 1 : -1), 50);
    onFeeding?.("toy-baby-drop", portion ? {toy, dx, dy, delay: 5} : {toy, dx, dy});
  }
  function completedInChair(offeredFood) {
    // Each occupied place of the tray gets a 10 percent chance in order, and the baby looks at the toy of the first
    // that wins. If none wins, a previous tray target raises the chance of looking elsewhere from 50 to 90 percent: at
    // the player at 70 percent, else at a random point (VA 0x5c6b86-0x5c6fa8).
    const chosen = trayToys().find(() => percentChance(10));
    if (chosen) {
      seat.trayLook = true;
      lookAt(chosen);
    } else if (percentChance(seat.trayLook ? 90 : 50)) {
      seat.trayLook = false;
      if (percentChance(70)) look("user");
      else lookAtRandomPoint();
    }
    // State 25 can let the toy go, eat a treat, tap the tray or hold on to the toy. An offered meal
    // also makes the baby put down or throw a held non-food toy. Only empty hands allow the cry's
    // metascript 631 to replace the choice (0x5c70bd-0x5c73e5).
    const treat = Number(carried?.dataset.edible) === 100;
    let action;
    // A Food Blob gets another throw draw and never goes back on the tray (0x5c70bd–0x5c7237).
    const portion = carried?.dataset.toyKind === "food-blob";
    if (carried && (percentChance(50) || (offeredFood && !treat) || (portion && percentChance(50)))) {
      const choices = portion ? [452, 453, 454] : [450, 452, 453, 454];
      action = choices[(random() >> 2) % choices.length];
    } else if (treat && percentChance(50)) {
      action = 451;
      look("forward");
    } else if (percentChance(seat.wantsOut ? 50 : 30)) action = carried ? 457 : 438;
    else action = carried ? 449 : percentChance(90) ? 433 : 436;
    seat.chairAction = action;
    if (wantsOut(seat.counter)) seat.wantsOut = true;
    const cry = seat.wantsOut && !carried && actions[631] && percentChance(75);
    if (seat.wantsOut) goals.free.talk = !cry;
    feelInPlace(cry);
    if (cry) {
      baby.lastSeatCry = shellFrame();
      seat.queue.push(metascript(631, choose(actions[631].length)));
    } else {
      const groups = variants[action];
      const index = choose(groups.length);
      push(groups[index], doc.getElementById(`events-${action}-${index}`));
    }
  }
  // The chair, couch, crib, table and bath all use the baby's last cry to get out (+0x51b0).
  function wantsOut(count) {
    // GetSecondsSinceFrame (0x5d69f0) divides by 14. The five states ignore a missing cry
    // or one at least 30 seconds old (0x5c4e96, 0x5c7331, 0x5c7a4c, 0x5c896e, 0x5c9b89).
    return count > seat.wait * 14 || (baby.lastSeatCry !== null && shellFrame() - baby.lastSeatCry < SEAT_CRY_FRAMES);
  }
  function feelInPlace(cries) {
    // At a completed action of the high chair's state 25, of the crib's state 26 for a baby awake and of the changing
    // table's state 3 the last emotion of the state goes. A baby that cries with the state's metascript then gets one
    // of strength rand2(1, 30), emotion 2 at a 50 percent chance and else 1. Any other gets emotion 0 of strength
    // rand2(1, 100) at a 75 percent chance (VA 0x5c7409-0x5c753c, 0x5c8ab5-0x5c8c07, 0x5c5043-0x5c5192). It stays until
    // the next completed action or the state's exit. The answer is whether the baby got one, as the tub asks.
    unfeel(seat.emotion);
    seat.emotion = null;
    if (!cries && !percentChance(75)) return false;
    const strength = rand2(1, cries ? 30 : 100, random);
    seat.emotion = feel(cries ? percentChance(50) ? 2 : 1 : 0, strength);
    return true;
  }
  function leavePlace() {
    // State 25 takes its emotion away on exit (0x5c5766). State 23 removes its dislike emotion
    // when opening the mouth (0x59fa00) or leaving the state (0x59ea6e).
    unfeel(seat.emotion);
    seat.emotion = null;
  }
  function hearThrower(thrower) {
    const action = percentChance(50) ? 111 : [118, 108, 109][(random() >> 2) % 3];
    requestSound(action);
    lookAt(thrower);
  }
  function seated() {
    // State 25 asks for a touch on the top half and discards the answer before counting (0x5c577f–0x5c5798).
    touchInSeat(true);
    // State 25 ends after its third update with the milk nipple or dropper tip closer than 20 to the mouth
    // (0x5c578f-0x5c582a, 0x5c5a3d-0x5c5aa1). Both the state and plan 15 require sickness and at most 50
    // medicine for the dropper (0x5c588f-0x5c58da, 0x56d90a-0x56d955).
    seat.counter++;
    if (carried && (!toyThere(carried) || scene.dataset?.heldToy === carried.id)) carry(null);
    if (seat.fromMouth) {
      // The same cue releases a held toy in other actions. In 677 it fills the hand instead (0x5c6a1f).
      if (!pop()) {
        if (shownId().startsWith("chair-677-") && (seat.cues & 8)) takeBiteInHand();
        align();
        return;
      }
      seat.fromMouth = false;
    }
    const toy = heldForSuckle();
    const accepts = toy && (Number(toy.dataset.medicine) <= 0 || (brain3() > 0 && brain(4) <= 50)) &&
      suckleDistances(toy).toy < 20;
    if (!carried && seat.counter > 3 && accepts) {
      // SuckleSprite1 keeps the rest of the current action (0x52d1c9). State 46 hides the bottle's ball 3 and
      // pushes action 62 (0x58adf2-0x58ae9f). Its entry looks at the cursor's sprite, the player (0x58aee0), and then
      // ends a cry: a cry about the bottle's concept first gets what it cries about (GotWhatIAmCryingAbout,
      // 0x58af0f-0x58af35), and every path ends with SetCryingStage(-1, -1) (0x58af92-0x58af9e). Without such a cry the
      // entry clears a want of the bottle (GotWhatICurrentlyWant, 0x58af66-0x58af8c). It also turns
      // the automatic look off (0x58aeca).
      resetStack();
      leavePlace();
      goals.free.look = 0;
      seat.state = "suckle";
      seat.count = 0;
      seat.action = "suckle-a-";
      seat.toy = toy;
      look("user");
      if (toy.dataset.nippleBall) onFeeding?.("suckle-start");
      push("suckle-a-");
      comfortAtBottle(toy.dataset.nippleBall);
      suckle();
      return;
    }
    // A sprite offered at field 0x5430 with an edible adjective of at least 99, a spoon with food or a treat, ends
    // state 25 in the same way (0x5c591d-0x5c5942, 0x5c5a70-0x5c5aa1).
    const treat = Number(seat.offered?.dataset.edible) >= 99 && doc.getElementById("layered-hand-bite");
    const food = seat.offered?.dataset.food || treat;
    if (!carried && seat.counter > 3 && food && doc.getElementById("spoon-bite-0")) {
      enterHandFed();
      return;
    }
    // A small non-food offer other than the spoon must pass ShouldWeFumbleGrasp before the reach.
    // The test comes before the counter, and state 40 checks again at the hand (0x5c595a-0x5c5aa1).
    const offered = seat.offered;
    if (!carried && offered && !food && !offered.dataset.mouthBall && Number(offered.dataset.toySize) < 100 &&
        variants[460] && pick && !fumblesOffer(offered) && seat.counter > 3) {
      goals.setPlanStepStatus(3);
      return;
    }
    if (!carried && reachForTray()) return;
    // State 25 checks the thrower at +0x51c8 after the tray search, before the next frame
    // (0x5c60c9–0x5c628f). Consume the hit once so a playmate in view cannot keep it firing.
    const thrower = seat.splashedBy;
    if (thrower) {
      seat.splashedBy = null;
      if (inView(thrower)) {
        hearThrower(thrower);
        unfeel(seat.emotion);
        seat.emotion = feel(2, 50, {seconds: 1});
      }
    }
    if (pop() && chairScripts) {
      completedInChair(accepts || food);
      pop();
    } else if (seat.cues & (1 << 6)) {
      // State 25 calls the chair's SetUsed on cue 6 (0x5c62a3-0x5c62c0). After a feeding handoff the rest
      // of this action still plays, but its new state no longer taps the tray.
      // SetUsed tests each toy independently before playing the tray sound (0x62c28b-0x62c394).
      for (const toy of trayToys()) if (percentChance(75)) toy.dispatchEvent(new Event("babyz-chair-tap"));
      onFeeding?.("chair-tray", seat.chair ? {chair: 1} : undefined);
    }
    if (carried && (seat.cues & (1 << 3))) releaseFromChair();
    align();
  }
  function feederConcept() {
    const {food, foodConcept, toyKind} = seat.feeder.dataset;
    return HAND_FOOD_CONCEPT[food || foodConcept || toyKind];
  }
  function dislikesConcept(concept) {
    if (concept >= 88 && concept <= 107) {
      return dislikedToys.includes(concept) || (baby.favoriteToy !== -1 && baby.favoriteToy !== concept);
    }
    return concept >= 108 && concept <= 116 && dislikesFood(concept);
  }
  function dislikesFood(concept) {
    // DoIHateConcept (0x590ae1-0x590b88). A current favorite rules out every other food.
    return concept !== undefined && (dislikedFoods.includes(concept) ||
      (baby.favoriteFood !== -1 && baby.favoriteFood !== concept));
  }
  function feedOnFloor(toy) {
    if (seat?.state !== "floor" || !eatsOffered || handFood(toy) === undefined || !feedsHere(toy)) return false;
    interactorToy = toy;
    Object.assign(seat, {reach: null, look: null, offered: toy, floorFed: true, refusedFood: false});
    endLocomotion();
    enterHandFed();
    return true;
  }
  function offerNextBite(toy) {
    // Event 20 can replace the cursor in goal 7 and its plan without queuing a second goal
    // (0x544e2b–0x544fc7). The plan reads its target from the goal. Keep the usual offer checks.
    const goal = goals.active();
    if (goal.id !== 7 || goal.sprite !== "hand" || scene.dataset.heldToy !== toy.id ||
        handFood(toy) === undefined || !feedsHere(toy)) return;
    if (!eventGoalsHere(20, toy, {noticed: true}).some(choice => choice.name === "eat")) return;
    goal.sprite = toy;
    // State 23 takes the changed feeder and checks for a spoon before the next dislike check
    // (0x59ebac–0x59eecc). The first bite keeps its own chew count and flavor.
    interactorToy = seat.feeder = toy;
    seat.spoon = toy.dataset.mouthBall ? toy : null;
  }
  function feedingSit() {
    if (seat.floorFed) pushPlay(2);
    else push("chair-sit-");
  }
  function enterHandFed() {
    // Plan 15's step 2 takes the offered spoon (edible 99, 0x56d992-0x56d9ad) to step 4, which calls HandFed1 with it
    // (0x56da73-0x56da8e). HandFed1 keeps the rest of the current action and enters state 23 (0x52c093), whose entry
    // keeps the spoon and pushes action 433 in a chair (0x59e5d3). A treat, edible 100, takes the same steps, and the
    // state keeps it as the sprite that feeds the baby, field 0x540c, with no spoon at 0x537c. The entry takes the
    // baby's freedom to talk (0x59e947) and its automatic look (0x59e957), which its exit gives back (0x59eaf6,
    // 0x59eb06), and looks at that sprite (0x59e97d).
    if (seat.floorFed) keepRest();
    else {
      resetStack();
      seat.state = "handfed";
    }
    leavePlace();
    Object.assign(goals.free, {look: 0, talk: false});
    seat.spoon = seat.offered.dataset.mouthBall ? seat.offered : null;
    seat.feeder = seat.offered;
    // The right food answers a want or a cry. Below fullness 30 any food does, even one the baby
    // refuses (0x59e700-0x59e7b0, GotWhatIAmCryingAbout at 0x52fa4d).
    const concept = feederConcept();
    if (voice?.cry && (voice.cry.concept === concept || fullness() < 30)) voice.cry.sub = 4;
    if (baby.want?.concept === concept || fullness() < 30) changeWant(null);
    seat.disliked = dislikesFood(concept); // Byte 0x760e (0x59e9c0-0x59e9d8).
    seat.mouthOpen = false;
    seat.refusing = false;
    seat.inMouth = false;
    seat.speechWait = 0;
    seat.waited = 0;
    feedingSit();
    lookAt(seat.feeder);
    handFed();
  }
  function shutOpenMouth() {
    // The exit of state 23 asks for the rest mouth, layer 11, while the mouth's token still asks for the open mouth's
    // loop, and then for normal eyes (0x59eaa5-0x59ead8, 0x59eb23).
    if (asksForLayer(baby.face, 18)) setAnimLayer(baby.face, 11);
    askEyes("normal");
  }
  function restoreSpoon() {
    // A previous feeding can finish after the hand has already brought the spoon to another mouth.
    if (seat.spoon && feedsHere(seat.spoon)) onFeeding?.("spoon-restore", {toy: seat.spoon.id});
  }
  function finishFeeding() {
    restoreSpoon();
    shutOpenMouth();
    leavePlace();
    Object.assign(goals.free, {look: 2, talk: true});
    seat.floorFed = false;
    seat.spitting = null;
    seat.spoon = seat.feeder = null;
  }
  function stopFloorFeeding() {
    if (seat?.floorFed) finishFeeding();
    if (seat?.state === "floor") {
      if (seat.refusedFood && seat.locomote) endLocomotion();
      seat.fromMouth = seat.refusedFood = false;
    }
  }
  function takeFoodOnFloor() {
    keepRest();
    pushPlay(393);
    takeFoodUpdate();
  }
  function takeFoodUpdate() {
    const done = popFloor();
    if (done === null) return;
    if (shownId().startsWith("floor-393-") && (seat.cues & 4)) takeBiteInHand();
    if (done) {
      seat.fromMouth = false;
      goals.setPlanStepStatus(carried ? 3 : 4);
    }
  }
  function takeBiteInHand() {
    if (!baby.bite || carried) return;
    const serving = {scene, food: baby.bite.food, flavor: baby.bite.flavor};
    onFeeding?.("food-hand", serving);
    if (!serving.portion) return;
    baby.bite = null;
    setAnimLayer(baby.face, 11);
    carry(serving.portion);
    onFeeding?.("toy-baby-hold", {toy: serving.portion.id});
    carryToy();
    if (percentChance(50)) look("user");
  }
  function leaveHandFed(status = 3) {
    // Plan 15 returns to the chair. Plan 14 gives the floor back to the goal manager.
    const floor = seat.floorFed;
    finishFeeding();
    if (floor) goals.setPlanStepStatus(status);
    else {
      enterSeated();
      seated();
    }
  }
  function openMouth(food, near, full) {
    // PossiblyOpenMouthForFood (0x59f906) tests a disliked food or a full baby only every 14th update.
    // The check for action 463 follows this opening draw (0x59f9b6). A dislike changes the brows and eyes
    // from layers 3 and 19 to 1 and 23 (0x59fa3a-0x59fa8c).
    if (!food || baby.bite || seat.mouthOpen || near > 99) return;
    if ((seat.disliked || full) && (seat.ticks % 14 || !percentChance(10))) return;
    if (seat.refusing) return;
    leavePlace();
    seat.mouthOpen = true;
    setAnimLayer(baby.face, 18);
    setAnimLayer(baby.face, seat.disliked ? 1 : 3);
    askEyes(seat.disliked ? "mean" : "normal");
    baby.expression = null;
  }
  function eatingSound() {
    // DoEatingTalkingAndSound (0x59fab0) counts only updates with a shut, empty mouth. Without a learned
    // word a disliked food gets the refusal sounds (0x59fed3). After a treat the cursor takes over.
    // RequestBabyVocalization (0x434d05) draws the action only if no request waits (babyz/feeding.md).
    if (seat.mouthOpen || seat.inMouth || --seat.speechWait > 0) return;
    // Before speaking, add emotion 2 about the player once and keep its token at +0x7620 (0x59fb24-0x59fbde).
    if (seat.disliked && !seat.emotion) seat.emotion = feel(2, 25, {about: "player"});
    if (!feedingVoice) return;
    const waiting = pendingVoice.token !== -1;
    const word = seat.feeder && feedingWord(voice, feederConcept(), baby.favoriteFood, seat.disliked,
                                            baby.development[1], tiredLevel(), random);
    if (word) {
      if (word.lookAtUser) look("user");
      if (!waiting) {
        [pendingVoice.token, ...pendingVoice.remaining] = word.actions;
        pendingVoice.drama = -1;
      }
    } else if (seat.feeder && seat.disliked) requestSound(refusalSound(random));
    else {
      const kind = seat.feeder ? [4, 8][(random() >> 2) % 2] : [4, 10, 10][(random() >> 2) % 3];
      if (!waiting && kind === 4) requestSound(curiousSound(random));
      else if (!waiting) requestSound(kind === 8 ? 109 : genericBabySound(random));
    }
    seat.speechWait = rand2(2, 5, random) * 14;
  }
  function startBite(toy, spoon) {
    // The chewing sprite stays with the baby (SetChewingSprite, 0x5a1876). A later offer can
    // make the baby spit it out or take it back in hand after the original seat is gone.
    const food = spoon ? spoon.dataset.food : toy.dataset.serving || toy.dataset.toyKind;
    baby.bite = {food, flavor: spoon ? SPOONFUL_FLAVOR : Number(toy.dataset.flavor),
                 chews: rand2(3, 7, random) + 1};
  }
  function chompDown(food, near) {
    // PossiblyChompDownOnFood (0x59ff67) bites a spoon with food closer than 10 to the open mouth (0x5a001a). It
    // clears the queue with ResetStack(2, 5), pushes action 443 and then 464, whose first variant plays action 433
    // rand2(1, 3) times (0x5a003d-0x5a0062). The spoon loses its food and hides balls 5 to 18 in the mouth
    // (0x5a0130), the baby chews rand2(3, 7) + 1 times (0x5a017f-0x5a0191), plays layered action 343 (0x5a01e2) and
    // closes its eyes at an 80 percent chance (0x5a0adf), and the spoon returns after 15 updates (0x5a0b3f).
    // Without a spoon the bite plays layered action 344 (0x5a0311) and makes the Food Blob with the feeder's flavor,
    // adjective 7 (0x5a0440-0x5a0490). The feeder is deleted (0x5a04c1), the hand lets go of it (0x5a04d6-0x5a051c) and
    // the cursor becomes the feeder (0x5a067c), so no food is left to measure.
    if (!food || !seat.mouthOpen || near >= 10) return;
    // The floor uses 279 and 346 in place of 443 and 464. PushScript selects the follow-up before the chew count. Its loops and looks run only after 443
    // (0x5a0071, 0x5a017f, 0x4d8cbe). The basic chair has just the first script's repeats.
    const follow = seat.floorFed ? 346 : 464;
    const later = actions[follow] && metascript(follow, choose(actions[follow].length));
    startBite(seat.feeder, seat.spoon);
    // The bite asks for the mouth's layer 17 and forgets the expression before either bite's branch
    // (0x5a0197-0x5a01ad).
    setAnimLayer(baby.face, 17);
    baby.expression = null;
    if (seat.spoon) {
      onFeeding?.("spoon-bite", {toy: seat.spoon.id});
      pushLayered("bite", 1);
    } else {
      pushLayered("hand-bite", 1);
      onFeeding?.("treat-eaten", {toy: seat.feeder.id});
      seat.feeder = null;
      if (seat.floorFed) {
        // A treat leaves the cursor in the goal and plan (0x5a0721–0x5a0a21).
        goals.active().sprite = "hand";
        interactorToy = null;
      }
      // This bite sets byte 0x51e5 (VA 0x5a04c7), as the reach's grab does.
      baby.tickleLock = true;
    }
    if (percentChance(80)) askEyes("closed"); // After the layer's choice (0x5a0adf).
    seat.queue = [];
    push(seat.floorFed ? "floor-bite-" : "spoon-bite-");
    if (later) seat.queue.push(later);
    else for (let repeat = 1 + (random() >> 2) % 3; repeat > 0; repeat--) push("chair-sit-");
    seat.mouthOpen = false;
    seat.inMouth = true;
    seat.waited = 0;
    seat.returnIn = 15;
  }
  function spoonInMouth(near, hand, held) {
    // DoSpoonFoodInMouth (0x5a0b59) restores the spoon when its 15 updates run out, or at once when the hand is more
    // than 200 from the mouth or lets the spoon go. The open mouth closes for a spoon 201 or more away, with the rest
    // mouth's layer 11, and the expression is forgotten (0x5a0cbc-0x5a0cdd). Without a spoon only the 15 updates end
    // the bite.
    if (seat.inMouth && (--seat.returnIn < 1 || (seat.spoon && (hand > 200 || !held)))) {
      seat.inMouth = false;
      if (seat.spoon) onFeeding?.("spoon-restore", {toy: seat.spoon.id});
    }
    // With a disliked food still near the open mouth, a second 10 percent draw can close it
    // even on the update it opened (0x5a0c73-0x5a0cbc).
    if (seat.mouthOpen && (near >= 201 || (seat.disliked && seat.ticks % 14 === 0 && percentChance(10)))) {
      seat.mouthOpen = false;
      setAnimLayer(baby.face, 11);
      baby.expression = null;
    }
  }
  function reactToBite() {
    // PossiblyVomitOrThrowFood (0x5a0cea). The spit takes the bite out of HandleVocalization.
    // The hand route keeps it there for up to 15 chews until the pick-up cue.
    const script = seat.floorFed ? 352 : 465;
    if (!baby.bite || baby.bite.chews < 2 || seat.ticks % 15 || !actions[script]) return false;
    const level = fullness(), reluctant = (seat.disliked || level > 95) && level >= 30;
    if (percentChance(reluctant ? 20 : 5)) {
      seat.spitting = {food: baby.bite.food, flavor: baby.bite.flavor};
      baby.bite = null;
      setAnimLayer(baby.face, 11);
      resetStack();
      seat.queue.push(metascript(script, 0));
      look("forward");
      leavePlace();
      seat.emotion = feel(1, 25, {about: "player"});
    } else if (!carried && pick && baby.development[3] >= 4 && percentChance(reluctant ? 30 : 5)) {
      baby.bite.chews = 15;
      seat.fromMouth = true;
      leaveHandFed();
      return true;
    }
    return false;
  }
  function spitCues() {
    // State 23 reads the previously displayed frame before popping (0x5a1085–0x5a1170).
    if (!shownId().startsWith(seat.floorFed ? "floor-349-" : "chair-445-")) return;
    if (seat.cues & 1) {
      baby.layer = null;
      pushLayered("351", 1);
    }
    if ((seat.cues & 8) && !seat.spitting.released) {
      const [dx, dy] = projectPoint(normalizeTurn(faceTurn() + rand2(-20, 20, random)), rand2(20, 40, random));
      const {food, flavor} = seat.spitting;
      // PossiblyVomitOrThrowFood delays the portion's first collision (0x5a130a).
      onFeeding?.("food-fling", {scene, food, flavor, point: ballPoint("suckleBall"), dx, dy, delay: 4});
      seat.spitting.released = true;
    }
  }
  function handFed() {
    // State 23's update (0x59e5d3): without chews left it counts its updates and ends with status 4 after more than 140
    // in a chair or 280 on the floor (0x59f223-0x59f24e). Otherwise the mouth, voice, bite and spoon routines run before the pop.
    // A loose portion returned to a spoon or jar can no longer feed the seated baby.
    const needsHand = seat.floorFed || seat.feeder?.dataset.serving !== undefined;
    if (seat.feeder && ((needsHand && scene.dataset.heldToy !== seat.feeder.id) || !feedsHere(seat.feeder))) {
      leaveHandFed(4);
      return;
    }
    const spoon = seat.spoon;
    const {toy: near, hand, held} = spoon ? spoonDistances(spoon) : {toy: feederDistance(seat.feeder)};
    const food = spoon ? Boolean(spoon.dataset.food) : Boolean(seat.feeder);
    // State 23 can notice a different food on the same spoon (0x59eecc-0x59ef68). ClearFood leaves
    // the concept in place. Skip the recheck when the baby has no dislikes.
    if ((dislikedFoods.length || baby.favoriteFood !== -1) && seat.feeder &&
        seat.ticks % 14 === 0 && percentChance(25) && food) {
      seat.disliked = dislikesFood(feederConcept());
    }
    if (!baby.bite && ++seat.waited > (seat.floorFed ? 280 : 140)) {
      leaveHandFed(4);
      return;
    }
    if (!seat.spitting) {
      openMouth(food, near, fullness() > 95);
      eatingSound();
      chompDown(food, near);
    }
    spoonInMouth(near, hand, held);
    if (seat.spitting) spitCues();
    else if (reactToBite()) return;
    if (!popFeeding()) return;
    if (seat.spitting) {
      if (percentChance(50)) leavePlace();
      seat.spitting = null;
    }
    // Test after a completed action (0x59f39b). A seated feeding times out at 140.
    if (seat.floorFed && seat.disliked && seat.waited > 168 && percentChance(25)) {
      seat.refusedFood = true;
      leaveHandFed();
      return;
    }
    // At an action end, Edible exactly zero tests grasp even while chewing (0x59f406-0x59f48d).
    // ClearFood gives the offered Spoon that value. Only the open-mouth exit needs a chair.
    const offer = seat.offered?.dataset;
    const empty = offer?.mouthBall ? !offer.food : Number(offer?.edible) === 0;
    if ((empty && !fumblesGrasp()) || (!seat.floorFed && seat.mouthOpen && !offer)) {
      leaveHandFed();
      return;
    }
    // The baby looks at the feeder at a 75 percent chance, and otherwise at the player. With the cursor as the
    // feeder it looks only at a 50 percent chance, at the player at 70 percent and else at a random point
    // (0x59f500-0x59f5e7). The eyes open again (0x59f60a), and a full baby can end the state by the full rule.
    if (percentChance(75) && seat.feeder) lookAt(seat.feeder);
    else if (seat.feeder) look("user");
    else if (percentChance(50)) {
      if (percentChance(70)) look("user");
      else lookAtRandomPoint();
    }
    askEyes("normal");
    const level = fullness();
    if (fullAfterAction(level, handFedFullChance)) {
      leaveHandFed();
      return;
    }
    // A dislike skips the fullness test and its draw. Both routes need a shut mouth, the second draw
    // and a feeder in front of the face (0x59f688-0x59f753).
    const refusal = seat.floorFed ? 347 : 463;
    seat.refusing = actions[refusal] && (seat.disliked || (level > 95 && percentChance(50))) &&
      !seat.mouthOpen && percentChance(50) &&
      seat.feeder && inFrontOfFace(ballPoint("headBall"), drawPoint(heldRect(seat.feeder)), faceTurn());
    if (seat.refusing) {
      seat.queue.push(metascript(refusal, choose(actions[refusal].length)));
      // After pushing the script a baby with no layered frames left requests a sound and resets the eating
      // voice's wait (0x59f77f-0x59f7cc). The request can play from the following update.
      if (layerLeft() < 1) {
        const sound = refusalSound(random);
        requestSound(sound);
        seat.speechWait = rand2(2, 5, random) * 14;
      }
    } else feedingSit();
    popFeeding();
  }
  function popFeeding() {
    if (seat.floorFed) return popFloor();
    const done = pop();
    if (!done) align();
    return done;
  }
  function comfortAtBottle(milk) {
    if (milk && voice?.cry?.concept !== BOTTLE_CONCEPT && baby.want?.concept === BOTTLE_CONCEPT) {
      changeWant(null);
    }
    if (voice) setCryingStage(-1);
  }
  function wantBottleAgain(concept = BOTTLE_CONCEPT) {
    // The exit of state 46 frees the baby to talk and to look around (0x58afbe, 0x58afce). A baby below fullness 10, or
    // below 30 at a percentChance(30), wants the sprite again and cries for it: SetWhatICurrentlyWant (slot +0x608,
    // 0x52fbd0) with strength 100 and SetCryingStage(0, the sprite's concept, slot +0x240), 108 for the bottle and -1
    // for the dropper (0x58b0cd-0x58b186). HandleBiorhythms can forget the want.
    Object.assign(goals.free, {look: 2, talk: true});
    const level = fullness();
    if (level < 10 || (level < 30 && percentChance(30))) {
      setWant(concept, 100);
      if (voice) setCryingStage(0, concept);
    }
  }
  function endSuckle(toy) {
    // State 46 plays the sprite's foley 5. Only the Milk Bottle restores ball 3 (0x58b1c3-0x58b23c).
    if (toy.dataset.nippleBall) {
      wantBottleAgain();
      onFeeding?.("suckle-end");
    } else {
      wantBottleAgain(-1);
      onFeeding?.("suckle-sprite-end", {toy: toy.id});
    }
  }
  function leaveSuckle() {
    // Plan 15 goes back to its first step (0x56db9c).
    endSuckle(seat.toy);
    enterSeated();
    seated();
  }
  function finishSuckleAction(suckle) {
    // Medicine skips the meal, the full test and the eyes (0x58b390-0x58b3a8, 0x58b4e4). The full dropper
    // gives one dose and empties. Only at 100 does the dose itself end state 46 (0x58b3c9-0x58b4dc).
    if (!suckle.toy.dataset.nippleBall) {
      if (suckle.toy.dataset.dose !== "1") return false;
      const level = Math.min(100, brain(4) + 25);
      setCare({medicine: level});
      onFeeding?.("suckle-sprite-dose", {toy: suckle.toy.id});
      return level === 100;
    }
    // State 46 feeds on the first, third and every other completed action (0x58b4f2-0x58b521). The full test
    // follows the meal and can end the suckle only after ten actions (0x58b535-0x58b560).
    if (suckle.count % 2 === 0) onFeeding?.("meal", {flavor: Number(suckle.toy.dataset.flavor)});
    const full = fullAfterAction(fullness(), fullChance);
    if (++suckle.count > 10 && full) return true;
    askEyes(percentChance(20) ? "closed" : "normal");
    return false;
  }
  function suckle() {
    // Each update of state 46 first takes the baby's freedom to talk (0x58acf9). The state ends with status 4 unless
    // the cursor holds the sprite with the hand within 100 of the suckle ball (0x58b2c1-0x58b33f).
    goals.free.talk = false;
    const toy = heldForSuckle(), held = toy === seat.toy && suckleDistances(toy);
    if (!held || held.hand > 100) {
      leaveSuckle();
      return;
    }
    seat.grip = held.grip;
    if (!pop()) {
      align();
      return;
    }
    if (finishSuckleAction(seat)) {
      leaveSuckle();
      return;
    }
    seat.action = nextSuckleAction(seat.action, random);
    push(seat.action);
    pop();
    align();
  }
  // The Nursery's crib and sleep (babyz/sleep.md) and the Clothes Closet's changing table
  // (babyz/clothing.md#the-changing-table-on-the-pages). The tall ledges of the room's table and couch list that the page
  // plays, where the pose view holds their frames: the crib's three places and the changing table, each with the bounds
  // that hold ball 70 when the hand lets the baby go, the sit point it glides to, the turn it sits at and the ledge's
  // goal, 15 or 3
  // (Area_Nursery::RealInitArea, Nursery module RVA 0x1a29-0x1c58, and Area_ClothesCloset::RealInitArea, Clothes Closet
  // module RVA 0x26f4-0x2778). The changing table's actions come with the groups that play each of them.
  const tableActions = JSON.parse(doc.getElementById("table-actions")?.dataset.actions ?? "null");
  const couchActions = JSON.parse(doc.getElementById("couch-actions")?.dataset.actions ?? "null");
  // The house already holds 294 and 535 for the couch. In the crib, action 2 uses the crib's own sit and transitions.
  const cribActions = couchActions && {...couchActions, 2: ["crib-sit-"]};
  // The Clothes Closet's tub (babyz/clothing.md#the-bath-on-the-pages): the groups that play the bath's actions, and
  // the tub's sit point, which the scene names where the pose view holds them.
  const bathActions = JSON.parse(doc.getElementById("bath-actions")?.dataset.actions ?? "null");
  // The tub's slosh: the number of frames of its front's SloshSmall, SloshInMid and SloshBig groups, which the slosh
  // states 0, 1 and 2 play, and the update that started the slosh that plays, or null.
  const sloshFrames = (scene.dataset?.bathtubSlosh ?? "").split(",").filter(Boolean).map(Number);
  if (bathActions && scene.dataset?.bathtub) {
    if (!roomTubs.has(scene)) {
      roomTubs.set(scene, {
        seat: scene.dataset.bathtub.split(",").map(Number), rect: scene.dataset.bathtubRect?.split(",").map(Number),
        driver: null, tick: 0, updates: 0, slosh: {started: null, state: 0}, sloshShown: "0-0", drip: null, dripShown: null,
      });
    }
    const water = roomTubs.get(scene);
    // The hand and floor physics move the same tub for every baby. A drip already falling keeps its own point.
    onSignal(scene, "babyz-tub-move", ({detail}) => {
      water.seat = detail.seat;
      water.rect = detail.rect;
      if (seat?.state === "bath" && roomPose.getAttribute("display") !== "none") {
        const [bx, by] = pairOf(shownId(), "landingBall");
        roomPose.setAttribute("transform", `translate(${water.seat[0] - bx} ${water.seat[1] - by})`);
      }
    });
    if (!doc.prefix) {
      onSignal(scene, "babyz-tub-slosh", () => {
        // RunClicksGrabbed and RunClicksDropped both try rand2(0, 2) while idle (BathTub RVA 0x1fb8, 0x200d).
        startSlosh(0, 2);
        drawWater();
        emptyWater();
      });
    }
  }
  const tub = roomTubs.get(scene), slosh = tub?.slosh;
  function sloshCount() {
    const since = slosh.started === null ? -1 : tub.tick - slosh.started;
    return since <= sloshFrames[slosh.state] ? since : -1;
  }
  function startSlosh(low, high) {
    // Each start keeps the slosh state rand2(low, high) when no slosh plays and restarts the count (BathTub RVA
    // 0x2350-0x2363, 0x26a8-0x26c4, 0x20b7-0x20d7). Draw shows the frame of the count once per update here
    // and counts on, and stops the slosh once the count passes the group's number of frames (RVA 0x3034-0x305b). So a
    // slosh started in one update still plays in as many updates after it as its group has frames.
    if (sloshCount() >= 0) return;
    slosh.started = tub.tick;
    slosh.state = rand2(low, high, random);
  }
  // The tub's own update (tubAlways, tubUpdate), which the page runs where the scene names the tub's draw rectangle:
  // the frames of the drip's group, where the page holds them, the updates the tub has counted since the baby went in
  // (field 0x45a4), and the drip, with the update in which its own update takes its first frame and its draw point,
  // or null.
  const dripFrames = tub?.rect ? Number(scene.dataset.bathtubDrip ?? 0) : 0;
  // The tub drips, byte 0x45a8, until the drip's update after its last frame deletes it and clears the byte
  // (Sprite_Big_Drip::RunUpdate, BathTub RVA 0x1509-0x1539).
  const dripping = () => tub.drip !== null && tub.tick - tub.drip.started <= dripFrames;
  function startDrip(started) {
    // on_start_dripping sets the byte and makes a Sprite_Big_Drip, whose initialize draws its place: rand2(left,
    // right) of the tub's draw rectangle across, and 55 pixels below the rectangle's top, less the square of the
    // distance from the rectangle's middle over 500 (BathTub RVA 0x1e30, 0x13ae-0x141b). It plays no sound.
    if (!dripFrames) return;
    const [left, top, right] = tub.rect, x = rand2(left, right, random);
    tub.drip = {started, at: [x, top + 55 - Math.trunc((x - Math.trunc((left + right) / 2)) ** 2 / 500)]};
  }
  const ledgeList = (places, goal) => (places ?? "").split(";").filter(Boolean).map((ledge, index) => {
    const [left, top, right, bottom, x, y, sitTurn] = ledge.split(",").map(Number);
    return {rect: [left, top, right, bottom], point: [x, y], turn: sitTurn, goal, index};
  });
  const ledges = [...(doc.getElementById("crib-sit-0") ? ledgeList(scene.dataset?.cribLedges, 15) : []),
                  ...(tableActions ? ledgeList(scene.dataset?.changingTable, 3) : []),
                  ...(couchActions ? ledgeList(scene.dataset?.couch, 31) : []),
                  ...(doc.getElementById("slide-down-0") ? ledgeList(scene.dataset?.slide, 33) : [])];
  const now = () => Math.floor(clock.Date.now() / 1000);
  const setEnergy = value => setCare({energy: value});
  // While BabyStateDroppedOntoTableCouch and BabyStateInCrib tie the baby to the Nursery's crib, Host::FixZFixes draws
  // it just before the crib sprite, under the crib's front and every layer after it (VA 0x5c3656-0x5c372b,
  // 0x5c85b5-0x5c8770, 0x5e6f52). The page moves the baby's layer before the crib's front for that time.
  const overlay = roomPose.ownerSVGElement, cribFront = scene.querySelector?.("img[data-crib-front]");
  let untiedBefore;
  function tieToCrib(tied) {
    if (!cribFront || tied === (untiedBefore !== undefined)) return;
    if (tied) {
      untiedBefore = overlay.nextSibling;
      scene.insertBefore(overlay, cribFront);
      return;
    }
    // A neighbouring baby may now be behind the crib too. Lifting this baby must bring it over the front.
    if (untiedBefore?.parentNode === scene &&
        !occupied((other, pose) => pose.ownerSVGElement === untiedBefore && other?.ledge?.goal === 15)) {
      scene.insertBefore(overlay, untiedBefore);
    } else scene.append(overlay);
    untiedBefore = undefined;
  }
  // GetTableCouchNearby skips each occupied ledge (0x592b52). State 14 claims it
  // at the start of the glide (0x5c3479). Use the seat itself, so a pickup, exit or
  // slide landing frees the place as soon as the baby returns to the hand or floor.
  function occupied(matches) {
    for (const [pose, other] of hands) {
      if (pose !== roomPose && matches(other.seat(), pose)) return true;
    }
    return false;
  }
  function ledgeAt(point) {
    // GetTableCouchNearby takes the first ledge of the table and couch list whose bounds hold ball 70, left and top
    // edges included, and lie inside the shell (VA 0x592abb-0x592c7c).
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const [sl, st, sr, sb] = [box.x, box.y, box.x + box.width, box.y + box.height];
    return ledges.find(({rect: [left, top, right, bottom], goal, index}) => point[0] >= left && point[0] < right &&
      point[1] >= top && point[1] < bottom && [left, right].every(x => x >= sl && x <= sr) &&
      [top, bottom].every(y => y >= st && y <= sb) &&
      !occupied(other => other?.ledge?.goal === goal && other.ledge.index === index));
  }
  function seatOnLedge(frameId) {
    // BabyStateHeld tests the table and couch ledges after the chair and enters state 14 (VA 0x53aad9-0x53abab).
    if (!ledges.length) return false;
    const [bx, by] = pairOf(frameId, "landingBall");
    const [x, y] = translation();
    const ledge = ledgeAt([x + bx, y + by]);
    if (!ledge) return false;
    // State 14 resets the queue without a transition and pushes the ledge's action, 431 on the table and 20 elsewhere.
    // It glides ball 70 to the ledge's sit point in 25 updates, or 15 for action 431 (BabyStateDroppedOntoTableCouch
    // ::Execute, VA 0x5c33c0-0x5c3557, the count at 0x5c351e-0x5c3545). It ties the baby to the crib only in the Nursery.
    // Each of its updates aims the baby at the ledge's turn and looks at the player before its pop (0x5c38cf-0x5c392b).
    // Its entry turns the automatic look to mode 1 (0x5c33ca).
    const table = ledge.goal === 3;
    if (visit && (table || ledge.goal === 31)) visit.seatStay = seatStay;
    goals.free.look = 1;
    seat = {state: "ledgedrop", queue: [], neutral: null, shown: null, ticks: 0, offered: null,
            ledge, release: [bx, by],
            glide: descentPositions([x, y], [ledge.point[0] - bx, ledge.point[1] - by], table ? 15 : 25)};
    tieToCrib(ledge.goal === 15);
    push(table ? tableActions[431][0] : "landing-");
    aimTurn(ledge.turn);
    look("user");
    pop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function ledgeDrop() {
    // HandleMiscEnvironment takes the glide's step before the state runs (BabySprite::RunUpdate, VA 0x588098,
    // 0x5881df). In the Nursery, when the glide's count reaches 20, five before its end, the state has the crib play
    // slot rand() % 7 of its sound list before its pop (VA 0x5c372c-0x5c3778).
    const table = seat.ledge.goal === 3;
    if (seat.ledge.goal === 15 && seat.ticks === 20) onFeeding?.("crib-sound", random() % 7);
    aimTurn(seat.ledge.turn);
    look("user");
    if (pop()) {
      // The update that finds the ledge's action finished adds the ledge's goal at priority 100 and resumes the
      // planner (VA 0x5c39c2-0x5c3a1f, 0x5c3b01). Goal 15 puts the baby in the crib (0x54706a, 0x56e62d),
      // goal 3 on the changing table (0x54375e, 0x5696c9), 31 on the couch (0x54cd1c, 0x575dd0) and 33 on the
      // slide (0x54d7ba, 0x57612e).
      goals.addGoal({id: seat.ledge.goal, priority: 100});
      goals.resumeAfterHeld(true);
      if (table) onTable();
      else if (seat.ledge.goal === 31) onCouch();
      else if (seat.ledge.goal === 33) slideDown();
      else inCrib();
      return;
    }
    // The page takes the step after the pop, as for the high chair, so that the shown frame's ball 70 is on the glide.
    glide();
  }
  function areaBaby(pose, place) {
    // A direct BabyMatch on the Area includes a baby in the hand. A high chair or tub hosts its own baby.
    return inView(pose) && place?.chair === undefined && place?.state !== "tubdrop" && place?.state !== "bath";
  }
  function bookLanding(x, y) {
    // State 9 fixes the point before the glide. Try either side from the original point,
    // then take the last draw without checking it again (0x5bbe77–0x5bc2a2).
    const others = [];
    for (const [pose, other] of hands) {
      if (pose !== roomPose && areaBaby(pose, other.seat())) others.push(other.peer());
    }
    const blocked = (px, py) => others.some(([l, t, r, b]) => px >= l && px < r && py >= t && py < b);
    if (!blocked(x, y)) return [x, y];
    for (const side of [-1, 1]) {
      const px = x + side * rand2(90, 110, random), py = y + rand2(20, 30, random);
      if (!blocked(px, py)) return [px, py];
    }
    return [x + rand2(-100, 100, random), y + rand2(50, 80, random)];
  }
  function dropAtToy() {
    // BabyStateHeld tries an unheld Drum, then a Floor Piano and (after the tower test) a book,
    // then type 8, a jar or bowl (0x53abf3-0x53ad42, 0x53af46-0x53b236). An asleep baby skips these drops.
    const ball = scripts?.toyLanding?.ball, scoops = scripts?.frames[671] && pick?.holdBall;
    if (ball === undefined || !(playsMusic || blocksLive || readsBooks || scoops)) return false;
    // Flags zero walk the Area's draw list without opening a chair's toy host
    // (0x592fce–0x592fe4, 0x58d3cb, 0x5e41ef). A book keeps this order on a distance tie.
    const rect = drawRect(), [x, y] = drawPoint(rect), toys = shownToys().sort(byDepth);
    // GetSpecialSpriteDroppedOn gives the container and the instruments the same box (0x5930e9-0x59318e).
    function droppedOn(toy, bottom = 10) {
      const [tx, ty] = drawPoint(heldRect(toy));
      return x >= tx - 100 && x < tx + 100 && y >= ty - 200 && y < ty + bottom;
    }
    function first(kind, bottom) {
      return toys.find(toy => toy.dataset.toyKind === kind && toy.id !== scene.dataset?.heldToy &&
        measurable(toy) && droppedOn(toy, bottom));
    }
    let toy = playsMusic && ((scripts.drum?.ball && first("drum")) || first("floor-piano"));
    // BabyStateHeld checks an accessible side of a standing tower before a book (0x53ada0).
    if (!toy && blocksLive && turn) {
      const detail = {point: [x, y], turn, room: shellRect(), base: null};
      scene.dispatchEvent?.(new CustomEvent("babyz-block-side", {detail}));
      toy = detail.base;
    }
    // Without an accessible tower the search tries the area above a bucket (0x58d2e4).
    if (!toy && bucketLive) toy = first("block-bucket", -50);
    if (!toy && readsBooks) {
      // GetBookWeAreDroppedAt measures bottom edges and center x. The nearest book off the shelf
      // wins, by rounded distance between draw points (0x5933c8-0x5935be, 0x5d582e).
      let nearest = Infinity;
      for (const book of toys) {
        if (book.dataset.pictureBook === undefined || !measurable(book)) continue;
        const box = heldRect(book), [bx, by] = drawPoint(box), dy = rect[3] - box[3];
        if (dy <= -100 || dy >= 200 || Math.abs(x - bx) >= 200) continue;
        const distance = Math.round(Math.hypot(x - bx, y - by));
        if (distance < nearest) {
          nearest = distance;
          toy = book;
        }
      }
    }
    if (!toy && scoops) {
      // Stock bowls and jars keep Edible above zero even when empty. State 18 checks the count.
      toy = Array.from(scene.querySelectorAll("[data-capacity]")).sort(byDepth)
        .find(food => floorFood(food) && droppedOn(food));
    }
    if (!toy) return false;
    // A lone reader sits 30 pixels below the book. The Drum turns the baby toward it, and the
    // Floor Piano gives a fixed turn (0x5bbd6c-0x5bbe12, 0x5bc293, 0x604f58-0x604f98).
    const book = toy.dataset.pictureBook !== undefined, drum = toy.dataset.toyKind === "drum";
    const box = heldRect(toy), point = drawPoint(box);
    const bowl = Boolean(toy.dataset.foodKind), tower = toy.dataset.toyKind === "block";
    const bucket = toy.dataset.toyKind === "block-bucket";
    const angle = tower || bucket ? (turn > 0 ? 60 : -60) : bowl ? rand2(-10, 10, random)
      : book ? (turn > 0 ? rand2(120, 127, random) : rand2(-127, -120, random))
      : drum ? pointAngle([x, y], point) : -10;
    seat = {state: "toydrop", toy, book, drum, bowl, tower, bucket,
            angle: angle === 0x7fff ? 0 : angle, glideBall: bucket ? 4 : ball,
            target: book ? bookLanding(point[0], box[3] + 30) : null, ticks: 0, queue: [], neutral: null,
            shown: null, offered: null};
    goals.free.look = book ? 0 : 1;
    push("landing-");
    toyDrop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function toyDrop() {
    // States 8 through 11 check action 538's cue 0 before the next pop. The book's target is fixed on
    // entry, the others at the cue. Only the Drum attaches while universal ball 24 glides
    // (0x5bc44c-0x5bc54d, 0x533294-0x53337b, 0x6050f2-0x605238).
    const {toy, book, drum, bowl, tower, bucket, glideBall} = seat;
    if (seat.shown?.id === "landing-" + scripts.toyLanding.cue && (bowl ? floorFood(toy) : toyThere(toy))) {
      const [x, y] = seat.target ?? drawPoint(heldRect(toy));
      const [bx, by] = seat.release = pivotPoint(shownId(), glideBall);
      // For a tower both sides aim ball 24 four pixels right and nineteen above the base (0x5bf345).
      // The bucket glides by universal ball 16, the belly, instead (0x5bf3a1).
      const offset = tower ? [4, -19] : [0, bucket ? -70 : bowl ? -25 : book || drum ? 0 : -50];
      seat.glide = descentPositions(translation(), [x - bx + offset[0], y - by + offset[1]], 25);
      if (drum && scene.dataset?.heldToy !== toy.id) {
        takeToy(toy, glideBall);
      }
    }
    aimTurn(seat.angle);
    if (bowl) look("user");
    const done = pop();
    if (seat.glide) glide();
    if (!done) return;
    // A landing replaces the goals with 11, 20, 21 or 22 at priority 99. The book's token carries 1.
    // The instrument remains at +0x47b8 through ResumeAfterHeld (0x5bc5df-0x5bc745,
    // 0x6052ca-0x605476). Both start playing immediately, without a walk.
    if (drum) letGo();
    enterFloor();
    seat.landedAt = toy;
    goals.deleteAll(-1);
    if (tower || bucket) {
      if (toyThere(toy) && scene.dataset.heldToy !== toy.id) {
        goals.addGoal({id: 21, priority: 99, sprite: bucket ? toy : null, peer: tower ? toy : null});
      }
    } else {
      const sprite = book || bowl ? toy : {type: drum ? 25 : 37, kind: 6, noisy: 100, toy};
      goals.addGoal({id: bowl ? 11 : book ? 20 : 22, priority: 99, sprite});
    }
    goals.resumeAfterHeld(true);
    seat.landedAt = null;
  }
  function dropOnPillow(frameId, asleep) {
    // GetPillowWeAreDroppedOn tests the bottom of the held baby's rectangle at its middle x, once that
    // bottom reaches the room's horizon. It checks size and softness, including the Sponge and Towel
    // (VA 0x5da1ac-0x5da232, 0x5da2cf-0x5da39d, 0x5da402-0x5da46d).
    if (!scripts?.pillow) return false;
    const box = drawRect(), [x] = drawPoint(box);
    if (box[3] < floorAt(x)) return false;
    const pillow = shownToys().sort(byDepth).find(toy => {
      const size = Number(toy.dataset.toySize ?? toyRating(toy, 8));
      if (!(size >= 100) || !softToy(toy)) return false;
      const [left, top, right, bottom] = heldRect(toy);
      return x >= left - 40 && x < right + 40 && box[3] >= top - 50 && box[3] < bottom;
    });
    if (!pillow) return false;
    // State 13 pushes action 20 awake and 431 asleep. It glides universal ball 17 or 16 to twenty pixels
    // above the pillow's center in 25 updates, even if 431 finishes first (0x5ca24c-0x5ca3d5).
    const glideBall = asleep ? "pillowBall" : "landingBall";
    const release = pairOf(frameId, glideBall), [px, py] = drawPoint(heldRect(pillow));
    const angle = asleep ? (turn > 0 ? 60 : -60) : turn > 0 ? rand2(0, 32, random) : rand2(-32, 0, random);
    if (visit && !asleep) visit.seatStay = seatStay;
    seat = {state: "pillowdrop", pillow, asleep, angle, contact: 0, ticks: 0, queue: [], neutral: null, shown: null,
            offered: null, glideBall, release, glide: descentPositions(translation(), [px - release[0], py - 20 - release[1]], 25)};
    goals.free.look = 1;
    push(asleep ? "table-drop-" : "landing-");
    pillowDrop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function pillowDrop() {
    // The first overlap of the two draw rectangles starts a count. At ten, SetUsed presses the pillow
    // (0x5ca526-0x5ca654). The target of the glide stays where the pillow was when the hand let go.
    if (!seat.contact && toyThere(seat.pillow)) {
      const [left, top, right, bottom] = heldRect(seat.pillow);
      const [l, t, r, b] = drawRect();
      if (l < right && t < bottom && r > left && b > top) seat.contact = 1;
    } else if (seat.contact && ++seat.contact === 10 && toyThere(seat.pillow)) {
      onFeeding?.("toy-used", {toy: seat.pillow.id, room: true});
    }
    aimTurn(seat.angle);
    look("user");
    if (!pop()) return;
    // DeleteAllGoalsBeyondIndex(-1), then goal 18 with the pillow or goal 32 with the sleepy value 1
    // (0x5ca6e0-0x5ca9e2). Plan 35 starts the same sleep as a baby put down on the floor.
    goals.deleteAll(-1);
    goals.addGoal({id: seat.asleep ? 32 : 18, priority: 99, sprite: seat.pillow, sleepy: seat.asleep});
    goals.resumeAfterHeld(true);
    if (seat.state === "pillow") onPillow();
  }
  function enterPillow(pillow) {
    if (visit) visit.seatStay = seatStay;
    if (seat.state === "returning-pillow") {
      seat.state = "pillow";
      goals.free.look = 2;
      pushSeatScript();
      return;
    }
    // State 32 keeps the pillow's center as it starts 577 (0x5cab7c-0x5cabcd). A lift leaves goal 18
    // waiting, as can a word or a tickled playmate. OnPillow1 keeps only the current action (0x52c5bc–0x52c5cd).
    resetStack();
    const origin = toyThere(pillow) ? drawPoint(heldRect(pillow)) : null;
    Object.assign(seat, {state: "pillow", action: 577, pillow, origin});
    goals.free.look = 2;
    pushSeatScript();
  }
  function interruptPillow() {
    // At equal priority 99 the sit waits (0x5ab83f, 0x5ab921). Let the new plan use the floor
    // scripts, keeping the current frame and queue for PlayScript3 or LocomoteToSprite1.
    if (seat.state === "pillow" && goals.active().id !== 18) {
      seat.state = "floor";
      seat.script = seat.shown.action.start;
    }
  }
  function onPillow() {
    if (!seat.pillow && seat.pillowId) {
      seat.pillow = doc.getElementById(seat.pillowId);
      if (!seat.pillow || !toyThere(seat.pillow)) {
        enterFloor();
        goals.setPlanStepStatus(4);
        return;
      }
      if (goals.active().id === 18) goals.active().sprite = seat.pillow;
    }
    // A movement of more than ten pixels, rounded, interrupts the sit. The baby looks at the player
    // and asks for type 1, 18 or 12, with emotion 2, 7 or 6 of strength 25 for 56 updates (0x5cac2d-0x5cae93).
    if (seat.origin && toyThere(seat.pillow)) {
      const [x, y] = drawPoint(heldRect(seat.pillow));
      if (Math.round(Math.hypot(x - seat.origin[0], y - seat.origin[1])) > 10) {
        look("user");
        const [sound, emotion] = percentChance(33) ? [118, 2] : percentChance(33) ? [111, 7] : [34, 6];
        requestSound(sound);
        feel(emotion, 25, {seconds: 4});
        // ResetStack(0, 5) leaves the current action to finish on the floor. Step status 4 fails the plan.
        keepRest();
        const {queue, shown} = seat;
        enterFloor();
        Object.assign(seat, {queue, shown});
        goals.setPlanStepStatus(4);
        return;
      }
    }
    // A completed script ends the step at a 50 percent chance, or starts 577 again (0x5cb019-0x5cb07f).
    if (!pop()) return;
    if (percentChance(50)) {
      enterFloor();
      goals.setPlanStepStatus(3);
    } else {
      pushSeatScript();
      pop();
    }
  }
  function pushSeatScript() {
    const action = seat.action;
    seat.queue.push(metascript(action, choose(actions[action].length)));
  }
  function enterCouch() {
    if (visit) visit.seatStay = seatStay;
    if (seat.state === "returning-couch") {
      seat.state = "couch";
      Object.assign(goals.free, {look: 2, talk: seat.action !== 628});
      pushSeatScript();
      return;
    }
    // BabyStateSitOnCouch starts by looking around, then draws a wait of 60 to 120 seconds (VA 0x5c789c-0x5c78f0).
    resetStack();
    goals.free.look = 2;
    Object.assign(seat, {state: "couch", action: 577, count: 0, wantsOut: false});
    pushSeatScript();
    seat.wait = rand2(60, 120, random);
  }
  function onCouch() {
    // State 42 aims the body at the ledge and checks for a tickle before each pop. A tickle during 577 keeps the
    // rest of the action on screen and discards the ones after it (0x5c793c-0x5c79fd).
    seat.count++;
    aimTurn(seat.ledge.turn);
    const tickled = scrubbed(635);
    if (tickled && seat.action === 577) resetStack();
    if (pop()) {
      // Test the wait only at the end of the script. Field 0x51b0 holds the last crying frame across lifts, so
      // putting the baby back within 30 seconds can bring the crying back at once (0x5c7a1f-0x5c7b54).
      if (!seat.wantsOut) {
        seat.wantsOut = wantsOut(seat.count);
        if (tickled) {
          seat.action = 635;
          look("user");
        } else if (seat.action === 635) seat.action = 577;
      }
      if (seat.wantsOut) {
        if (seat.action === 628) {
          if (percentChance(20)) {
            seat.action = 577;
            goals.free.talk = true;
          }
        } else if (percentChance(75)) {
          seat.action = 628;
          goals.free.talk = false;
          baby.lastSeatCry = shellFrame();
        }
      }
      feelInPlace(seat.action === 628);
      pushSeatScript();
      pop();
    }
    // After each pop put universal ball 17, ball 70, on the chosen ledge's sit point (0x5c7ecb-0x5c7fa1).
    const [px, py] = seat.ledge.point;
    const [bx, by] = pairOf(shownId(), "landingBall");
    roomPose.setAttribute("transform", `translate(${px - bx} ${py - by})`);
  }
  function enterSlide() {
    // BabyStateSlideDownSlide enters from the end of action 20, through transition 605 into 610 (VA 0x564e3a).
    goals.free.look = 2;
    Object.assign(seat, {state: "slide", elapsed: 0, speed: 1, cheer: rand2(1, 3, random)});
    push("slide-down-");
  }
  function slideDown() {
    // Byte 0x7568 stops both the looks and the movement when the landing begins
    // (0x564fad–0x564fb5, 0x565163–0x56516b). The ride measures ball 70 before
    // moving and popping. Only steps 8 through 15 draw a multiplier (0x5651f1).
    if (!seat.finished) {
      if (percentChance(2)) lookAtRandomPoint();
      else if (percentChance(2)) look("forward");
      else if (percentChance(4)) look("user");
      const [x, y] = translation();
      const [, by] = pairOf(shownId(), "landingBall");
      const step = ++seat.elapsed;
      if (step % 2 === 0) seat.speed++;
      const dx = seat.speed * (step >= 8 && step <= 15 ? rand2(1, 2, random) : 1);
      const dy = seat.speed * 2;
      if (step === seat.cheer && percentChance(80) && !voice?.cry) {
        // Sound type 19 maps to action 681 (0x565254-0x56529c, 0x434ea7).
        requestSound(681);
      }
      roomPose.setAttribute("transform", `translate(${x + dx} ${y + dy})`);
      if (y + by + dy > 500) {
        // ResetStack(2, 5) and SuppressNextAutoTransition replace the loop at once with 611 or 612.
        // The shorter shell always uses 611 after the chance draw (0x565314-0x5653a6).
        seat.finished = true;
        seat.queue.length = 0;
        seat.suppress = true;
        push(percentChance(50) || roomPose.ownerSVGElement.viewBox.baseVal.height < 700 ? "slide-sit-" : "slide-back-");
      }
    }
    if (!pop()) return;
    if (!seat.finished) {
      push("slide-down-");
      pop();
      return;
    }
    // The last landing frame leads back to the floor and ends the plan step (0x56552d-0x565663).
    clothesSound();
    enterFloor();
    goals.setPlanStepStatus(3);
  }
  function setStatus(status) {
    // SetBabyInCribList keeps the status, time() and a next look of 0 in the cursor's crib list (VA 0x5ddbbe).
    seat.status = status;
    seat.list = {status, time: now(), next: 0};
  }
  // During a group change the current room can be somewhere else. The crib
  // owns the last visible status, and the cursor may already have changed it.
  const visit = doc.getElementById("babyz-storage");
  if (visit && ledges.some(ledge => ledge.goal === 15)) visit.cribStay = () => {
    if (seat?.state !== "crib") return;
    const {ledge, status, action, sleepy, wantsOut, count, wait, turn, list} = seat;
    return {index: ledge.index, status, action, sleepy, wantsOut, count, wait, turn,
            list: {...list, next: Math.max(-21, list.next - shellFrame())}};
  };
  // A change of playmates creates a new page for the same visit. Follow the
  // current Kitchen's seat point, never the old room's pixel coordinates.
  if (visit && chairPoints[0]) visit.chairStay = () => {
    if (!inChair() || seat.chair === undefined) return;
    const {chair: index, counter, wait, wantsOut} = seat;
    return wait === undefined ? {index} : {index, counter, wait, wantsOut};
  };
  function restoreChair() {
    const saved = visit?.resumeChair;
    if (!saved || seat || !doc.getElementById("chair-sit-0")) return false;
    const {index, counter, wait, wantsOut} = saved;
    if ((index !== 0 && index !== 1) || !chairPoints[index] || occupied(other => other?.chair === index)) return false;
    const second = index && doc.getElementById("second-chair");
    if (index && !second) return false;
    // A drop in progress has no wait yet. Feeding and reaching start back in
    // the resting pose without replaying any cue or consuming another bite.
    const landed = wait !== undefined || counter !== undefined || wantsOut !== undefined;
    if (landed && (!Number.isInteger(counter) || counter < 0 || counter > 0x7fffffff ||
        !Number.isInteger(wait) || wait < 30 || wait > 500 || typeof wantsOut !== "boolean")) return false;
    if (second) second.removeAttribute("display");
    roomPose.removeAttribute("display");
    seat = {state: landed ? "returning-chair" : "drop", chair: index, counter, wait, wantsOut,
            queue: [], neutral: null, shown: null, ticks: 0, offered: null};
    turn = index ? -CHAIR_TURN : CHAIR_TURN;
    aimTurn(turn);
    goals.addGoal({id: 12, priority: 100});
    goals.update();
    pop();
    align();
    drawParts();
    activeSuit();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function restoreCrib() {
    const saved = visit?.resumeCrib;
    if (!saved || seat) return false;
    const ledge = ledges.find(place => place.goal === 15 && place.index === saved.index);
    if (!ledge || occupied(other => other?.ledge?.goal === 15 && other.ledge.index === ledge.index)) return false;
    const {status, action, sleepy, wantsOut, count, wait, list} = saved;
    const valid = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
    if (!valid(status, 1, 3) || !valid(list?.status, 1, 3) || !valid(list.next, -21, 50) ||
        !valid(list.time, 0, 0xffffffff) || !valid(count, 0, 0x7fffffff) || !valid(wait, 60, 120) ||
        !valid(saved.turn, -128, 127) || ![566, 568, 569, 570, 571, 572, 574, 575, 577, 628].includes(action)) return false;
    const asleep = action === 574 || action === 575;
    seat = {state: "returning-crib", ledge, status, action, asleep, count, wait, turn: saved.turn,
            sleepy: sleepy === true, wantsOut: wantsOut === true, list: {...list, next: shellFrame() + list.next}, snore: 0,
            queue: [], neutral: action === 577 ? 24 : null, shown: null, ticks: 0, offered: null, suppress: true};
    roomPose.removeAttribute("display");
    tieToCrib(true);
    goals.addGoal({id: 15, priority: 100});
    goals.update();
    turn = seat.turn;
    aimTurn(turn);
    Object.assign(goals.free, {look: asleep ? 1 : 2, talk: !asleep && action !== 628});
    askEyes(asleep ? "closed" : "normal", tiredLevel(), true);
    pop();
    placeInCrib(true);
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }

  function enterCrib() {
    if (seat.state === "returning-crib") {
      seat.state = "crib";
      pushAction(seat.action);
      return;
    }
    // InCrib0 keeps the rest of the current action (VA 0x52c24b). BabyStateInCrib's entry lets the baby stay behind
    // when the player leaves, gives it status 2, awake, pushes action 577 and then draws the rand2(60, 120) seconds it
    // waits before it wants out (VA 0x5c8056-0x5c8135).
    resetStack();
    setStatus(2);
    Object.assign(seat, {state: "crib", asleep: false, sleepy: false, wantsOut: false, count: 0,
                         drift: null, action: 577, turn: seat.ledge.turn, snore: 0});
    pushAction(577);
    seat.wait = rand2(60, 120, random);
  }
  // The scripts of action 578: the player with the head straight or tilted, a random point, or one that only the eyes
  // look at while the head turns somewhere else.
  const LOOKS = [
    [["lookAtUser0"], ["setFudgerTarget2", 5, 0]],
    [["lookAtUser0"], ["setFudgerTarget2", 5, ["rand2", -25, 25]]],
    [["lookAtRandomPt0"]],
    [["lookAtRandomPtEyes0"], ["setFudgerTarget2", 3, ["rand2", -35, 35]], ["setFudgerTarget2", 4, ["rand2", -25, 25]]],
  ];
  function pushAction(action) {
    // The crib shares all six scripts of 577 and all five of 628 with the couch. The latter play the
    // layered cry 630 before the sit or gesture. Each script runs in the pop that reaches its commands.
    if (seat.state === "crib" && cribActions && (action === 577 || action === 628)) {
      pushSeatScript();
      return;
    }
    // Without these groups the crib keeps the looks and sits. 566 and 572 look at the player, nod and tilt
    // the head and ask for normal eyes (cue 23) as they start and behind the yawn, which action 12 shuts the lids for.
    // Their cue 0 changes the baby's emotion (sleepCue).
    const run = (...ops) => seat.queue.push({program: {ops, pos: 0, loops: []}});
    const nod = [["setFudgerTarget2", 4, ["rand2", -10, -2]], ["setFudgerTarget2", 5, ["rand2", -5, 5]]];
    const yawn = () => {
      run(["setFudgerTarget2", 16, 100], ["setFudgerTarget2", 15, 100]);
      push("crib-yawn-");
      run(...nod, ["cueCode1", 23]);
    };
    const repeat = (prefix, low, high) => { for (let n = rand2(low, high, random); n > 0; n--) push(prefix); };
    const chance = percent => (random() >> 2) % 100 < percent;
    if (action === 577) {
      run(...LOOKS[(random() >> 2) % LOOKS.length]);
      repeat("crib-sit-", 3, 8);
    } else if (action === 628) {
      const script = (random() >> 2) % 5;
      if (script < 4) run([script === 2 ? "lookAtRandomPt0" : "lookAtUser0"]);
      repeat("crib-sit-", 2, 4);
    } else if (action === 566) {
      run(["lookAtUser0"], ["cueCode1", 23]);
      repeat("crib-sit-", 2, 4);
      run(["cueCode1", 0], ...nod);
      repeat("crib-sit-", 1, 2);
      if (chance(50)) {
        yawn();
        repeat("crib-sit-", 1, 2);
      }
    } else if (action === 572) {
      run(["lookAtUser0"], ["cueCode1", 23], ...nod);
      repeat("crib-sit-", 1, 2);
      yawn();
      repeat("crib-sit-", 1, 2);
      run(["cueCode1", 0], ["lookAtUser0"]);
      repeat("crib-sit-", 2, 4);
    } else if (action === 574 || action === 575) {
      const side = action === 574 ? "back" : "tummy";
      repeat(`crib-sleep-${side}-`, 2, 5);
      if (chance(20)) push(`crib-stir-${side}-`);
    } else if (action === 573) {
      repeat("crib-stretch-tummy-", 1, 2);
      // The second script of 483 shares its group with the changing table.
      push(doc.getElementById("table-483-1-0") && choose(2) ? "table-483-1-" : "crib-crawl-tummy-");
      repeat("crib-stretch-tummy-", 1, 2);
    } else push({568: "crib-lie-back-", 570: "crib-lie-tummy-", 569: "crib-wake-back-", 571: "crib-wake-tummy-"}[action]);
  }
  function sleepScripts(sleepy) {
    // HandleSleepScripts (VA 0x53e9c8) at a completed action: asleep, the baby gains two points of energy up to 100
    // (0x53ea16-0x53ea93). The baby gets emotion 11 of strength 100 for the one it had (0x53ec88-0x53ed80) as it goes
    // on to lie on the tummy, as it falls asleep on the back, and asleep at a 50 percent chance (0x53ec64).
    const before = energy();
    const settle = () => {
      unfeel(seat.emotion);
      seat.emotion = feel(11, 100);
    };
    if (seat.asleep) setEnergy(Math.min(before + 2, 100));
    if (!seat.asleep) {
      // Awake, 566 goes on to lie on the back, 568, at a 66 percent chance, or on the tummy, 570. Either goes on asleep
      // to 574 or 575, a wake action, 569 or 571, to 572, and 572 ends. Another action becomes 566 for a sleepy baby
      // (0x53eaaa-0x53ebe6).
      const action = seat.action;
      if (action === 566) seat.action = (random() >> 2) % 100 < 66 ? 568 : 570;
      else if (action === 568 || action === 570) Object.assign(seat, {action: action === 568 ? 574 : 575, asleep: true});
      if (seat.action === 570 || action === 568) settle();
      if (action === 566 || action === 568 || action === 570) return true;
      if (action === 569 || action === 571) seat.action = 572;
      else if (action === 572) return false;
      else if (sleepy) seat.action = 566;
      return true;
    }
    // Asleep, it wakes above energy 95, or above 85 at a 10 percent chance, both counted before the gain: from the
    // tummy behind action 573 with 571, from the back with 569 (0x53ebe6-0x53ec53).
    if (before > 95 || (before > 85 && (random() >> 2) % 100 < 10)) {
      if (seat.action === 575) {
        pushAction(573);
        seat.action = 571;
      } else seat.action = 569;
      seat.asleep = false;
    } else if (baby.emotions && percentChance(50)) settle();
    return true;
  }
  const canSnore = () => doc.getElementById("layered-616") && doc.getElementById("layered-617");
  function sleepCue() {
    // HandleSleepCues (VA 0x53e64d) after the pop in states 26 and 43: cue 0 of lying down, action 568 or 570, draws
    // the turn the baby sleeps at, and cue 0 of waking, 569 or 571, takes the ledge's turn back. The crib aims the baby
    // at that turn (inCrib). The floor sleep only draws it (0x564d23-0x564d3e), as it aims no turn. Cue 0 of 566 and of
    // 572 takes the baby's emotion away, and that of 566 gives it emotion 10 of strength 50 (0x53e6a8-0x53e739).
    if (seat.cues & 1) {
      if (seat.action === 566 || seat.action === 572) {
        unfeel(seat.emotion);
        seat.emotion = seat.action === 566 ? feel(10, 50) : null;
      }
      if (seat.action === 568 || seat.action === 570) seat.turn = rand2(25, 35, random);
      else if (seat.action === 569 || seat.action === 571) seat.turn = seat.ledge?.turn;
    }
    // Cue 9 of 476 or 485 starts a snore on a 10 percent draw. Otherwise the 5 percent stop draw runs even
    // when quiet. Field 0x7624 alternates 1 and 2 even if a waiting voice prevents the request (0x53e8fc–0x53e9b2).
    if (!(seat.cues & (1 << 9)) || !canSnore()) return;
    if (!seat.snore && percentChance(10)) seat.snore = 1;
    else if (percentChance(5)) seat.snore = 0;
    if (seat.snore) {
      requestSound(seat.snore === 1 ? 616 : 617);
      seat.snore = 3 - seat.snore;
    }
  }
  function completedInCrib() {
    // At a completed action (VA 0x5c87c5-0x5c8ab5) the sleepy test runs again while the baby is not sleepy or is
    // asleep. A sleepy or asleep baby has status 1 and its sleep actions, and returns to action 577 when they end. An
    // awake one has status 2 and action 577 until it wants out, after its wait or within 30 seconds of its last crying,
    // then status 3, starting to cry with action 628 at a 75 percent chance and stopping at a 20 percent chance.
    // GetSecondsSinceFrame counts 14 updates a second (VA 0x5d69f0).
    if (!seat.sleepy || seat.asleep) seat.sleepy = sleepyAt(energy(), random);
    if (seat.asleep || seat.sleepy) {
      // The sleep actions start the count of the wait again and end the wish to get out.
      setStatus(1);
      if (!sleepScripts(seat.sleepy)) seat.action = 577;
      Object.assign(seat, {count: 0, wantsOut: false});
      return;
    }
    if (!seat.wantsOut) {
      setStatus(2);
      seat.action = 577;
      seat.wantsOut = wantsOut(seat.count);
    }
    if (seat.wantsOut) {
      // Starting 628 takes the baby's freedom to talk, and leaving it gives it back (0x5c8a4a, 0x5c8aaf).
      setStatus(3);
      if (seat.action !== 577 && seat.action !== 628) seat.action = 577;
      if (seat.action === 628) {
        if ((random() >> 2) % 100 < 20) {
          seat.action = 577;
          goals.free.talk = true;
        }
      } else if ((random() >> 2) % 100 < 75) {
        seat.action = 628;
        baby.lastSeatCry = shellFrame();
        goals.free.talk = false;
      }
    }
    if (baby.emotions) feelInPlace(seat.action === 628);
  }
  function placeInCrib(changed) {
    // An awake baby, or one whose status just changed, has ball 70 on the ledge's sit point after each pop. An asleep
    // one glides back there in 25 updates when ball 70 lies more than 10 pixels away on an update the shell counts by
    // 14 (VA 0x5c8ddf-0x5c90e1).
    const [px, py] = seat.ledge.point;
    const [bx, by] = pairOf(shownId(), "landingBall");
    if (!seat.asleep || changed) {
      seat.drift = null;
      roomPose.setAttribute("transform", `translate(${px - bx} ${py - by})`);
      return;
    }
    if (seat.drift && !glide(seat.drift)) seat.drift = null;
    const [x, y] = translation();
    if (shellFrame() % 14 === 0 && Math.round(Math.hypot(x + bx - px, y + by - py)) > 10) {
      seat.drift = {release: [bx, by], glide: descentPositions([x, y], [px - bx, py - by], 25)};
    }
  }
  function inCrib() {
    // BabyStateInCrib's update (VA 0x5c81a8-0x5c90e1): it counts its updates and takes up a status the cursor changed
    // while the player was in another room (ageCribList), after ResetStack(2, 5) without a transition: asleep with
    // energy 20 and action 575 or 574 at a 50 percent chance, awake or crying with energy 75 and action 577 or 628
    // (0x5c81db-0x5c8469). An asleep one turns at once to a turn it draws, behind a percent draw that the original
    // tests against 0, and keeps that turn (0x5c8296-0x5c831e). One awake or crying turns at once to the ledge's
    // (0x5c8408).
    seat.count++;
    const changed = seat.list.status !== seat.status;
    if (changed) {
      seat.status = seat.list.status;
      Object.assign(seat, {queue: [], suppress: true});
      turn = seat.ledge.turn;
      if (seat.status === 1) {
        random();
        turn = seat.turn = rand2(25, 35, random);
        Object.assign(seat, {asleep: true, sleepy: false, snore: 0, action: (random() >> 2) % 100 < 50 ? 575 : 574});
        setEnergy(20);
      } else {
        Object.assign(seat, {asleep: false, wantsOut: seat.status === 3, action: seat.status === 3 ? 628 : 577});
        setEnergy(75);
      }
    }
    // Then each update frees an awake baby to talk and takes that freedom from one asleep (0x5c8492, 0x5c84df), turns
    // the head of one asleep forward (0x5c84a0) and asks for the eyes: normal awake and closed asleep (0x5c84fc,
    // 0x5c84bd). The automatic look is on awake and in mode 1 asleep (0x5c84cf, 0x5c8482). A baby the list finds asleep
    // has them closed at once (SetFudgerNow of both heights, before 0x5c8469). Last it aims the baby at its turn in the
    // crib (0x5c850d-0x5c854d).
    Object.assign(goals.free, {look: seat.asleep ? 1 : 2, talk: !seat.asleep});
    if (seat.asleep) look("forward");
    askEyes(seat.asleep ? "closed" : "normal", tiredLevel(), changed && seat.asleep);
    aimTurn(seat.turn);
    const completed = pop();
    sleepCue();
    if (completed) {
      completedInCrib();
      pushAction(seat.action);
      pop();
    }
    placeInCrib(changed);
  }
  // The changing table's actions by their groups. Each choice advances ScriptRand.
  // Metascripts 633 (crying) and 634 (scrubbing)
  // play their actions by the table's groups (expand).
  function pushTable(action) {
    if (action === 633 || action === 634) {
      seat.queue.push(metascript(action, choose(scripts.actions[action].length)));
      return;
    }
    const groups = tableActions[action];
    push(groups[choose(groups.length)]);
  }
  // The page plays the cry where the pose view holds metascript 633 and the groups of the actions it plays
  // (babyz/clothing.md#the-cry-on-the-changing-table).
  const tableCry = () => Boolean(scripts?.actions["633"] && tableActions["425"]);
  function enterTable() {
    if (visit) visit.seatStay = seatStay;
    if (seat.state === "returning-table") {
      seat.state = "table";
      Object.assign(goals.free, {look: 0, talk: seat.action !== 633});
      pushTable(seat.action);
      return;
    }
    // Plan 3's first step calls ChangingTable0, which keeps the rest of the current action and enters state 3
    // (VA 0x52bbc4-0x52bbe2). The state's entry turns the automatic look off, pushes action 356 and draws the action it
    // plays next: 582 at a 5 percent chance, else 356 at 75 percent, else 428 (VA 0x5c4a6b-0x5c4aeb). It looks forward
    // (0x5c4af9), notes that the baby wears its diaper, clears its count of updates and its wish to get out, and draws
    // the rand2(15, 60) seconds it waits before it wants out (VA 0x5c4b0e-0x5c4b52).
    resetStack();
    goals.free.look = 0;
    Object.assign(seat, {state: "table", worn: clothes().diapered, count: 0, wantsOut: false});
    pushTable(356);
    seat.action = (random() >> 2) % 100 < 5 ? 582 : (random() >> 2) % 100 < 75 ? 356 : 428;
    look("forward");
    seat.wait = rand2(15, 60, random);
  }
  function completedOnTable(isScrubbed) {
    // At a completed action the baby wants out once its wait has passed, counted at 14 updates a second, or within 30
    // seconds of its last crying, and goes on wanting out while it stays (VA 0x5c4e7c-0x5c4ebf). Then its action
    // becomes metascript 633 at a 75 percent chance, which turns its automatic talking off and notes the frame, and 633
    // ends at a 20 percent chance with the action drawn as at the state's entry, which turns the talking on again
    // (VA 0x5c4f20-0x5c503d). The page cries where its pose view holds 633 (tableCry).
    // Only a baby that did not already want out chooses 634 while scrubbed and 356 when the hand moves away,
    // even at the completion that first sets the wish to leave (VA 0x5c4e69-0x5c4f20).
    if (!seat.wantsOut) {
      seat.wantsOut = wantsOut(seat.count);
      if (isScrubbed) seat.action = 634;
      else if (seat.action === 634) seat.action = 356;
    }
    if (seat.wantsOut && tableCry()) {
      if (seat.action !== 633) {
        if ((random() >> 2) % 100 < 75) {
          seat.action = 633;
          baby.lastSeatCry = shellFrame();
          goals.free.talk = false;
        }
      } else if ((random() >> 2) % 100 < 20) {
        seat.action = (random() >> 2) % 100 < 5 ? 582 : (random() >> 2) % 100 < 75 ? 356 : 428;
        goals.free.talk = true;
      }
    }
    feelInPlace(seat.action === 633);
  }
  function onTable() {
    // BabyStateChangingTable's update (VA 0x5c4c0b-0x5c543d). When whether the baby wears its diaper has changed since
    // the last update, it resets the queue, pushes action 441 and sets the diaper status, 0 with a diaper and 2 without
    // one (ResetStack(1, 5), PushScript and SetDiaperStatus, VA 0x5c4c2f-0x5c4caa). ResetStack(1, 5) works as type 0,
    // which keeps the rest of the current action, or as type 2, as fields of the script engine that the page does not
    // keep decide (ScriptSprite::ResetStack, VA 0x4d4997), and the page keeps the rest of the action. With nothing of
    // it left in the queue, the transition starts from the shown action's end state, which the page's next empty pop
    // would give. The update counts itself first (VA 0x5c4c0b-0x5c4c1a).
    //
    // Then each update aims the baby's body at the table's turn, its roll at -8 at the rate 400 (VA 0x5c4d0e-0x5c4d2a,
    // stepLean), its head's turn, nod and tilt at -46, -26 and -33 and its irises at the player
    // (VA 0x5c4cbb-0x5c4dda).
    seat.count++;
    const {diapered} = clothes();
    if (seat.worn !== diapered) {
      seat.worn = diapered;
      resetStack();
      if (!seat.queue.length) seat.neutral = seat.shown.action.end;
      pushTable(441);
      changeDiaper(seat.worn ? 0 : 2);
    }
    aimTurn(seat.ledge.turn);
    Object.assign(lean, {target: -8, top: 4, step: 2, align: null});
    look("user");
    for (const [fudger, target] of [[3, -46], [4, -26], [5, -33]]) look("aim", {fudger, target});
    // A scrub interrupts the queue before the pop, keeping the current action, unless already playing 634
    // or wanting to leave the table (VA 0x5c4dec-0x5c4e47).
    const isScrubbed = scrubbed(634);
    if (isScrubbed && seat.action !== 634 && !seat.wantsOut) resetStack();
    if (pop()) {
      // At a completed action the baby plays its action again (VA 0x5c4e5b-0x5c4f20, 0x5c532f-0x5c5359).
      completedOnTable(isScrubbed);
      pushTable(seat.action);
      pop();
    }
    // After each pop ball 70 lies on the ledge's sit point (VA 0x5c5367-0x5c543d).
    const [px, py] = seat.ledge.point;
    const [bx, by] = pairOf(shownId(), "landingBall");
    roomPose.setAttribute("transform", `translate(${px - bx} ${py - by})`);
  }
  // The tub (babyz/clothing.md#the-bath-on-the-pages). State 12, BabyStateDroppedIntoChairTub, takes the baby into it
  // as into a high chair, and in its tenth update the tub takes the baby's clothes off. Goal 1 then starts state 2,
  // BabyStateBathtub, which plays the bath until the hand lifts the baby out.
  const inTub = () => ["tubdrop", "bath"].includes(seat?.state);
  const diaperStatus = () => baby.diaper?.status ?? Number(doc.getElementById("held-audio")?.dataset.diaperStatus);
  function forceDiaperIfNeeded() {
    const {diapered, suited} = clothes();
    if (!suited && !diapered) {
      clothes({need: true});
      changeDiaper(0);
    }
  }
  // The bubble suit's own sprite, which blows bubbles from ball 70 into the room's bubble layer. The bubble module
  // runs it on the body given here (web/babyz/bubbles.mjs wearBubbleSuit), and `suit` keeps its hooks until GoAway
  // (slot +0x3d0). CreateBubbleSuit makes none for a baby that has one (VA 0x5cb3a7-0x5cb3be), and a page without the
  // layer, or whose baby did not put the suit's garments on, has none (babyz/clothing.md#the-bath-on-the-pages).
  let suit = null;
  function wearSuit({suited}) {
    const layer = scene.querySelector?.(".toy-bubbles [data-bubble-layer]");
    if (!suited || suit || !layer) return;
    const main = doc.mainDocument ?? doc;
    main.dispatchEvent(new CustomEvent("babyz-bubble-suit-bind", {detail: {
      ...doc.prefix && {actor}, clock, scene, layer, draw: range => (random() >> 2) % range,
      point: () => ballPoint("landingBall"),
      hidden: () => Boolean(scene.closest?.("[hidden]")),
      attach: hooks => {
        suit = hooks;
      },
    }}));
  }
  function suitAway(burst) {
    suit?.goAway(burst);
    suit = null;
  }
  function activeSuit() {
    if (roomPose.getAttribute("display") !== "none" && !scene.closest?.("[hidden]")) wearSuit(clothes());
  }
  if (scene.querySelector?.(".toy-bubbles [data-bubble-layer]")) {
    onSignal(doc.mainDocument ?? doc, "babyz-bubble-machine-ready", activeSuit);
  }
  // Sprite_BathTub_X1::RunAlways and RunUpdate (BathTub RVA 0x1f40, 0x1cb0), which the page runs while the tub holds
  // the baby. Oberon::Run runs every sprite's RunAlways before any RunUpdate (VA 0x5f3287), so RunAlways draws before
  // the baby's update, and the tub's RunUpdate runs the baby's update first (AlpoSprite::RunUpdate, called at
  // RVA 0x1cfe, runs Host::RunUpdate) and then draws its own.
  function tubAlways() {
    // RunAlways starts the dripping at percentChance(2) while the tub holds a sprite and does not drip, the hand does
    // not hold it and it does not fall (RVA 0x1f4a-0x1f96).
    if (tub?.driver === roomPose) tub.tick++;
    if (dripFrames && inTub() && !dripping() && percentChance(2)) startDrip(tub.tick);
  }
  function tubUpdate() {
    // RunUpdate first moves the toys that float in the tub (slot +0x408, RVA 0x2ce0, intercom.mjs).
    // It makes a bubble (CreateBubble, slot +0x410) at percentChance(3) while the
    // slosh's count is -1 or 0, 50 while it is 1 to 9 and 20 from 10 on (RVA 0x1d92-0x1dc8). The count is the one
    // that Draw keeps: the updates since the slosh started, until Draw shows the group's first frame again and sets it
    // to -1 (drawTubFront). The bubble module makes the bubble in the room's bubble layer (web/babyz/bubbles.mjs
    // tubBubble). In the fifth update with a sprite inside, counted from MoveAlpoInside, the tub splashes at
    // percentChance(50), which starts a slosh of state rand2(0, 1) when none plays, and otherwise plays a sound of
    // moving water (RVA 0x1dce-0x1e19), as it does at cues 6 and 7 (bathCues).
    if (!tub?.rect || !inTub()) return;
    const count = sloshCount();
    if (percentChance(count <= 0 ? 3 : count < 10 ? 50 : 20)) {
      const layer = scene.querySelector?.(".toy-bubbles [data-bubble-layer]");
      if (layer) {
        onFeeding?.("bubble-tub", {clock, scene, layer, rect: tub.rect, draw: range => (random() >> 2) % range,
                                   hidden: () => Boolean(scene.closest?.("[hidden]"))});
      }
    }
    if (++tub.updates !== 5) return;
    if (percentChance(50)) {
      onFeeding?.("bathtub-sound", {sound: "splash", index: (random() >> 2) % 2});
      startSlosh(0, 1);
    } else onFeeding?.("bathtub-sound", {sound: "water", index: (random() >> 2) % 5});
  }
  function seatInTub(frameId) {
    // BabyStateHeld enters state 12 for a tub that GetChairNearby finds as for a high chair (0x53a976-0x53aacf). The
    // state's entry resets the queue without a transition, puts the baby in the tub (MoveAlpoInside, BathTub RVA
    // 0x22c0), draws the turn the baby sits at, rand2(-50, 50) (GetSitAlignAngle, BathTub RVA 0x16f0), looks at the
    // player, pushes action 435 and glides ball 70 to the tub's sit point in 18 updates (VA 0x5c3d6a-0x5c3fd4). Each of
    // its updates aims the baby at that turn and, in a tub, counts itself, the entry's own update first
    // (VA 0x5c3ee7-0x5c40d8).
    const tubSeat = bathActions && tub?.seat;
    if (!tubSeat || !doc.getElementById(bathActions[435][0] + "0") || !tubNearby(drawPoint(drawRect()), tubSeat) ||
        occupied(other => other?.state === "tubdrop" || other?.state === "bath")) {
      return false;
    }
    const release = pairOf(frameId, "landingBall");
    if (visit) visit.seatStay = seatStay;
    seat = {state: "tubdrop", queue: [], neutral: null, shown: null, release, ticks: 0, offered: null, count: 1,
            glide: descentPositions(translation(), [tubSeat[0] - release[0], tubSeat[1] - release[1]], 18)};
    // MoveAlpoInside starts a slosh of state rand2(1, 2) for a sprite that GetIsAlpo answers for, as the baby
    // (BathTub RVA 0x22dd-0x22e6, 0x2343-0x2363). Before it, it clears the tub's count of updates and starts the
    // dripping unless the tub drips (RVA 0x2328-0x233e). The drip, made during this update, shows its first frame from
    // now on, and its own update takes it in the next update.
    tub.updates = 0;
    if (!dripping()) startDrip(tub.tick + 1);
    startSlosh(1, 2);
    aimTurn(rand2(-50, 50, random));
    look("user");
    pushBath(435);
    pop();
    drawParts();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function tubDrop() {
    // The tenth update takes the clothes off before the pop (bathe). The update that finds action 435 finished adds
    // goal 1, BabyGoalBathtub, at priority 100 and resumes the planner, whose plan 1 starts in that update
    // (VA 0x5c4670-0x5c48e3). The page takes the glide's step after the pop, as for the high chair.
    if (++seat.count === 10) bathe();
    if (!pop()) {
      glide();
      return;
    }
    goals.addGoal({id: 1, priority: 100});
    goals.resumeAfterHeld(true);
    if (seat.state === "bath") inBath();
  }
  function bathe() {
    // The bubble suit goes away without its burst, and the tub takes every garment off, the added ones and then the
    // flat ones, each newest first (Sprite_BubbleSuit::GoAway and Clothing::RemoveAllClothingFromChrz,
    // VA 0x5c40de-0x5c42ac). Each garment flies out of the tub (CreateClothingTakenOffBaby, VA 0x598802): its draw
    // point lies 30 pixels below the baby's, and its speed of rand2(25, 50) points along a direction in 256ths of a
    // turn, 0 straight down (VA 0x5988ec-0x598a03, ProjectPoint at VA 0x4f8da1). The first direction is rand2(-5, 5),
    // and each next one lies rand2(5, 15) farther from 0, negative after a positive one and positive otherwise
    // (VA 0x5c42b1-0x5c4365). A diaper of status 1 flies out dirty (VA 0x598a82-0x598aaa). Then the status becomes 2,
    // and the names of the last diaper and the last socks White Diaper and none (VA 0x5c436a-0x5c43c4). The page gives
    // each garment as a copy of the room's model of it (intercom.mjs tossGarment).
    const dirty = diaperStatus() === 1;
    const [x, y] = drawPoint(drawRect());
    suitAway(false);
    const {removed} = clothes({all: true});
    let direction = rand2(-5, 5, random);
    for (const {name, kind} of removed) {
      const [dx, dy] = projectPoint(direction, rand2(25, 50, random));
      const toy = (kind === 1 && dirty ? "dirty-" : "") + name.toLowerCase().replaceAll(" ", "-");
      onFeeding?.("garment-toss", {scene, toy, point: [x, y + 30], dx, dy});
      spotsAfterTakeOff();
      const next = Math.abs(direction) + rand2(5, 15, random);
      direction = direction > 0 ? -next : next;
    }
    changeDiaper(2);
  }
  function enterBath() {
    if (visit) visit.seatStay = seatStay;
    if (seat.state === "returning-bath") {
      seat.state = "bath";
      Object.assign(goals.free, {look: 2, talk: seat.action !== 629});
      pushBath(seat.action);
      return;
    }
    // Plan 1's first step calls Bathtub1, which ties the baby to the tub, keeps the rest of the current action and
    // enters state 2 (VA 0x52bae8). The state's entry pushes action 499 and keeps metascript 500 as the action it plays
    // next, looks at the player, clears its count and its wish to get out and draws the rand2(60, 120) seconds it waits
    // before it wants out (BabyStateBathtub::Execute, VA 0x5c91cc-0x5c943b). Its first update runs in the same call.
    resetStack();
    Object.assign(seat, {state: "bath", action: 500, count: 0, wantsOut: false});
    pushBath(499);
    look("user");
    seat.wait = rand2(60, 120, random);
  }
  function pushBath(action) {
    // The bath's actions by their groups, and its metascripts 500, 629 and 501, whose actions play by the same groups
    // or, for 501's actions 64 and 46 in state 13, by the poop's and the follow-up's (expand). An action or a
    // metascript takes its next choice from the baby's script table.
    const groups = actions[action] ?? bathActions[action];
    const script = choose(groups.length);
    if (actions[action]) seat.queue.push(metascript(action, script));
    else push(groups[script]);
  }
  function completedInBath(scrubbed) {
    // At a completed action test each occupied slot from left to right. The first look that passes
    // suppresses both the next slot and the ordinary glance (VA 0x5c9663-0x5c9b5c).
    // The baby wants out once its wait has passed, counted at 14
    // updates a second, or within 30 seconds of its last crying (VA 0x5c9b5f-0x5c9bb2). A scrubbed baby then takes
    // metascript 501 as its action, and one that plays 501 unscrubbed takes 500 again (VA 0x5c9bb9-0x5c9c0e). Then
    // its action becomes metascript 629 at a 75 percent chance,
    // which turns its automatic talking off and notes the frame, and 629 ends at a 20 percent chance with 500, which
    // turns the talking on again (VA 0x5c9c13-0x5c9cd9). Its emotion changes as on the changing table, and a baby that
    // does not cry and gets one asks for a sound of type PickFrom3(11, 5, 18) (VA 0x5c9cd9-0x5c9ff1, clothesSound).
    if (scrubbed) look("user");
    else {
      const toy = [0, 1].map(slot => scene.querySelector(`[data-tub-slot="${slot}"]`))
        .find(candidate => candidate && percentChance(10));
      if (toy) lookAt(toy);
      else if (percentChance(baby.follows?.dataset?.tubSlot !== undefined ? 90 : 50)) {
        if (percentChance(70)) look("user");
        else lookAtRandomPoint();
      }
    }
    if (!seat.wantsOut) seat.wantsOut = wantsOut(seat.count);
    if (scrubbed) seat.action = 501;
    else if (seat.action === 501) seat.action = 500;
    if (seat.wantsOut) {
      if (seat.action !== 629) {
        if (percentChance(75)) {
          seat.action = 629;
          baby.lastSeatCry = shellFrame();
          goals.free.talk = false;
        }
      } else if (percentChance(20)) {
        seat.action = 500;
        goals.free.talk = true;
      }
    }
    if (feelInPlace(seat.action === 629) && seat.action !== 629) clothesSound();
  }
  function inBath() {
    // Each update of state 2 counts itself and pops, and at a completed action the baby plays its action
    // (VA 0x5c948a-0x5c94e8, 0x5c9ff7-0x5ca02a). Before the pop it asks whether the baby is scrubbed,
    // and an answer while the action is metascript 500 keeps the rest of the shown action and drops what follows
    // (ResetStack(0, 5), VA 0x5c949c-0x5c94d6). After each pop ball 70 lies on the tub's sit point
    // (VA 0x5ca02f-0x5ca107).
    seat.count++;
    const isScrubbed = scrubbed(501);
    if (isScrubbed && seat.action === 500) resetStack();
    const done = pop();
    bathCues();
    if (done) {
      completedInBath(isScrubbed);
      pushBath(seat.action);
      pop();
    }
    const [bx, by] = pairOf(shownId(), "landingBall");
    roomPose.setAttribute("transform", `translate(${tub.seat[0] - bx} ${tub.seat[1] - by})`);
  }
  function touchInSeat(upperHalf) {
    // The empty hand in CheckForScrubbingOrTickling must pet a ball. The high chair and music states also check the
    // cursor sprite against the top half of the baby's rectangle (0x5cb0c1–0x5cb104, 0x5cb202–0x5cb284). The browser has only
    // the pointer's point, so it must itself lie above the midpoint.
    if (hand?.toy !== null || petBall() === -1) return false;
    if (upperHalf) {
      const [, top, , bottom] = drawRect();
      if (hand.point[1] >= Math.trunc((top + bottom) / 2)) return false;
    }
    // UpdateTicklingCursor at 0x5cb35f keeps the touch (0x5ceede), which can hurry a cry.
    updateTicklingCursor(true);
    return true;
  }
  function scrubbed(action) {
    // CheckForScrubbingOrTickling(false) (slot +0x714, VA 0x5cb095), where the page holds the reaction. The hand
    // holds the Blue Brush, the Rag or the Towel, toy types 9, 44 and 56, and its draw rectangle overlaps the baby's,
    // edges apart, or it holds the Watering Can, type 58, which pours on the baby (its slot +0x3f0), or a ball is
    // being pet (petBall). UpdateTicklingCursor, which follows a pet ball (slot +0x74c), does nothing while the hand
    // holds one of those toys.
    if (!actions[action]) return false;
    if (!scene.dataset?.heldToy) return touchInSeat(false);
    const toy = doc.getElementById(scene.dataset.heldToy);
    const kind = toy?.dataset.toyKind;
    if (["blue-brush", "rag", "towel"].includes(kind)) {
      const [left, top, right, bottom] = drawRect(), [toyLeft, toyTop, toyRight, toyBottom] = heldRect(toy);
      if (toyLeft < right && toyTop < bottom && left < toyRight && top < toyBottom) return true;
    }
    return (kind === "watering-can" && canOnBaby) || petBall() !== -1;
  }
  function bathCues() {
    // After the pop (VA 0x5c94fc-0x5c9663). At cue 7 the tub plays a water sound, slot 4 + (rand() >> 2) % 5 of its
    // list (PlayWaterMoveSound, BathTub RVA 0x20f0), and at a 75 percent chance the baby drifts: a drift of
    // rand2(-3, -1) for a turn above 64, rand2(1, 3) below -64 and rand2(-3, 3) otherwise, for rand2(10, 20) updates.
    // The count goes down in every update and sets the drift to 0 as it ends. At cue 6 the tub splashes at a 50 percent
    // chance, slot 2 + (rand() >> 2) % 2, and starts a slosh of state rand2(0, 1) (PlaySplashSound, RVA 0x2080), and
    // otherwise plays a hand splash, slot (rand() >> 2) % 2 (PlayHandSplashSound, RVA 0x2040). The tub's rand, an
    // import of MSVCRT, draws from the page's generator as the game's does.
    if (seat.cues & (1 << 7)) {
      onFeeding?.("bathtub-sound", {sound: "water", index: (random() >> 2) % 5});
      if (percentChance(75)) {
        const drift = turn > 64 ? rand2(-3, -1, random) : turn < -64 ? rand2(1, 3, random) : rand2(-3, 3, random);
        Object.assign(rotation, {target: null, drift});
        seat.drifting = rand2(10, 20, random);
      }
    }
    if (seat.drifting > 0 && --seat.drifting === 0) rotation.drift = 0;
    if (seat.cues & (1 << 6)) {
      if (percentChance(50)) {
        onFeeding?.("bathtub-sound", {sound: "splash", index: (random() >> 2) % 2});
        startSlosh(0, 1);
      } else onFeeding?.("bathtub-sound", {sound: "hand", index: (random() >> 2) % 2});
    }
  }
  const intercom = '.movable-toy:not([display]) [data-toy-kind="intercom"]';
  function hearCrib(status) {
    // The bar goes with the player. Look for a second Intercom in its room on each successful poll, so taking one
    // from the medicine cabinet or putting it back takes effect while the baby stays in the Nursery.
    const room = doc.getElementById("house-controls")?.closest(".scene");
    if (!room?.querySelector(intercom)) return;
    const [sound, count] = status === 1 ? ["asleep", 12] : status === 2 ? ["awake", 14] : ["crying", 37];
    onFeeding?.("crib-intercom", {sound, index: (random() >> 2) % count});
  }
  function staysBehind() {
    // A baby in its crib stays behind when the player leaves (BabyStateInCrib, VA 0x5c8056). The Nursery stops running,
    // and the cursor looks at the crib list in the room the player goes to.
    if (seat?.state !== "crib") return false;
    if (seat.unwatchCrib) return true;
    // The Nursery's exit sets the cursor's flag for an Intercom left out in the room (VA 0x68df51–0x68e0ab).
    seat.intercom = Boolean(scene.querySelector(intercom));
    if (descentTimer !== null) clock.clearTimeout(descentTimer);
    descentTimer = null;
    seat.unwatchCrib = watchCrib(scene, clock, () => {
      baby.awayTicks++;
      updateRoomEffects();
      ageCribList(seat.list, shellFrame(), now(), random, seat.intercom ? hearCrib : null);
    });
    return true;
  }
  function resume() {
    // Back in the Nursery the baby goes on in its crib, and its next update takes up the crib list's status.
    if (!seat?.unwatchCrib) return;
    seat.unwatchCrib();
    seat.unwatchCrib = null;
    descentTimer = clock.setTimeout(seatUpdate, 30);
  }
  function sleepOnFloor() {
    // A baby held asleep and put on the floor lands with action 641 and adds goal 32, BabyGoalSleep, at priority 99
    // with 1 as the token's sleepy value, after deleting every goal (BabyStateDropped::Execute, VA 0x53c256-0x53c2fc).
    goals.deleteAll(-1);
    goals.addGoal({id: 32, priority: 99, sleepy: true});
    seat = {state: "sleepdrop", queue: [], neutral: null, shown: null, ticks: 0, offered: null};
    // State 7 aims and looks as it does with an awake baby (playLanding).
    aimTurn(landingTurn);
    look("user");
    push("drop-asleep-");
    pop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
  }
  // CheckForAdoptedBabyz keeps the babies already in play (0x60e6ad). A nap on a
  // pillow also uses state 43. Unlike the crib, a floor nap cannot stay behind.
  function floorSleepStay() {
    if (seat?.state !== "sleep" || !seat.asleep) return;
    const [x, y] = translation();
    return {room: scene.dataset.room, x, y, turn, action: seat.action, priority: goals.active().priority};
  }
  function restoreFloorSleep() {
    const saved = visit?.resumeFloorSleep;
    if (!saved || seat || !saved.room || saved.room !== scene.dataset.room) return false;
    const {x, y, action, priority} = saved;
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    if (![x, y, saved.turn].every(Number.isInteger) || x < box.x || x >= box.x + box.width ||
        y < box.y || y >= box.y + box.height || Math.abs(saved.turn) > 128 ||
        ![75, 99].includes(priority) || ![574, 575].includes(action) ||
        !doc.getElementById(action === 574 ? "crib-sleep-back-0" : "crib-sleep-tummy-0")) return false;
    roomPose.removeAttribute("display");
    roomPose.setAttribute("transform", `translate(${x} ${y})`);
    turn = saved.turn;
    seat = {state: "returning-sleep", action, queue: [], neutral: null, shown: null, ticks: 0, offered: null};
    goals.deleteAll(-1);
    goals.addGoal({id: 32, priority, sleepy: true});
    goals.update();
    Object.assign(goals.free, {look: 0, talk: false});
    askEyes("closed", tiredLevel(), true);
    activeSuit();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function seatStay() {
    if (seat?.state === "couch") {
      const {ledge, action, count, wait, wantsOut} = seat;
      return {kind: "couch", index: ledge.index, action, count, wait, wantsOut, turn};
    }
    if (seat?.state === "ledgedrop" && (seat.ledge.goal === 3 || seat.ledge.goal === 31)) {
      return {kind: seat.ledge.goal === 3 ? "table" : "couch", index: seat.ledge.index};
    }
    if (seat?.state === "table") {
      const {ledge, action, worn, count, wait, wantsOut} = seat;
      return {kind: "table", index: ledge.index, action, worn, count, wait, wantsOut, turn};
    }
    if (seat?.state === "bath") {
      const {action, count, wait, wantsOut} = seat;
      return {kind: "bath", action, count, wait, wantsOut, turn};
    }
    if (seat?.state === "tubdrop" && seat.count >= 10) return {kind: "bath"};
    if (seat?.state === "pillow") {
      const [x, y] = translation(), id = seat.pillow?.id ?? seat.pillowId;
      if (id && seat.origin) return {kind: "pillow", room: scene.dataset.room, pillow: id, origin: seat.origin, x, y, turn};
    }
    if (seat?.state === "pillowdrop" && !seat.asleep && seat.pillow?.id && toyThere(seat.pillow)) {
      const origin = drawPoint(heldRect(seat.pillow));
      return {kind: "pillow", room: scene.dataset.room, pillow: seat.pillow.id, origin,
              x: origin[0] - seat.release[0], y: origin[1] - 20 - seat.release[1], turn: seat.angle};
    }
  }
  function restoreSeat() {
    const saved = visit?.resumeSeat;
    if (!saved || seat) return false;
    const valid = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
    if (saved.kind === "couch" || saved.kind === "table") {
      const table = saved.kind === "table", goal = table ? 3 : 31;
      const ledge = ledges.find(place => place.goal === goal && place.index === saved.index);
      if (!ledge || occupied(other => other?.ledge?.goal === goal && other.ledge.index === ledge.index)) return false;
      const landed = saved.wait !== undefined || saved.count !== undefined || saved.wantsOut !== undefined ||
        saved.action !== undefined || saved.turn !== undefined || (table && saved.worn !== undefined);
      if (landed) {
        const okAction = table
          ? ([356, 428, 582].includes(saved.action) || (saved.action === 633 && tableCry()) ||
             (saved.action === 634 && Boolean(actions?.[634]))) &&
            Boolean(actions?.[saved.action] ?? tableActions?.[saved.action])
          : [577, 628, 635].includes(saved.action) && Boolean(actions?.[saved.action]);
        if (!okAction || !valid(saved.count, 0, 0x7fffffff) || !valid(saved.wait, table ? 15 : 60, table ? 60 : 120) ||
            typeof saved.wantsOut !== "boolean" || !valid(saved.turn, -128, 128) ||
            (table && typeof saved.worn !== "boolean")) return false;
        if (table && !saved.worn) {
          if (!clothes().state) bare = true;
          setDiaper(2);
        }
      }
      seat = {state: landed ? (table ? "returning-table" : "returning-couch") : "ledgedrop",
              ledge, action: saved.action, worn: saved.worn, count: saved.count, wait: saved.wait,
              wantsOut: saved.wantsOut, queue: [], neutral: !table && saved.action === 577 ? 24 : null,
              shown: null, ticks: 0, offered: null, suppress: true};
      roomPose.removeAttribute("display");
      turn = landed ? saved.turn : ledge.turn;
      aimTurn(ledge.turn);
      if (table) {
        Object.assign(lean, {target: -8, top: 4, step: 2, align: null});
        look("user");
        for (const [fudger, target] of [[3, -46], [4, -26], [5, -33]]) look("aim", {fudger, target});
      }
      goals.deleteAll(-1);
      goals.addGoal({id: goal, priority: 100});
      goals.update();
      pop();
      const [px, py] = ledge.point, [bx, by] = pairOf(shownId(), "landingBall");
      roomPose.setAttribute("transform", `translate(${px - bx} ${py - by})`);
      drawParts();
      activeSuit();
      descentTimer = clock.setTimeout(seatUpdate, 30);
      return true;
    }
    if (saved.kind === "bath") {
      if (!bathActions || !tub?.seat || occupied(other => other?.state === "tubdrop" || other?.state === "bath")) {
        return false;
      }
      const landed = saved.wait !== undefined || saved.count !== undefined || saved.wantsOut !== undefined ||
        saved.action !== undefined || saved.turn !== undefined;
      if (landed && (![500, 501, 629].includes(saved.action) ||
          !Boolean(actions?.[saved.action] ?? bathActions?.[saved.action]) ||
          !valid(saved.count, 0, 0x7fffffff) || !valid(saved.wait, 60, 120) ||
          typeof saved.wantsOut !== "boolean" || !valid(saved.turn, -128, 128))) return false;
      if (!clothes().state) bare = true;
      setDiaper(2);
      tub.updates = 5;
      seat = {state: landed ? "returning-bath" : "tubdrop", action: saved.action, count: saved.count,
              wait: saved.wait, wantsOut: saved.wantsOut, queue: [], neutral: null, shown: null, ticks: 0,
              offered: null, suppress: true};
      roomPose.removeAttribute("display");
      turn = landed ? saved.turn : rand2(-50, 50, random);
      aimTurn(turn);
      goals.deleteAll(-1);
      goals.addGoal({id: 1, priority: 100});
      goals.update();
      pop();
      const [bx, by] = pairOf(shownId(), "landingBall");
      roomPose.setAttribute("transform", `translate(${tub.seat[0] - bx} ${tub.seat[1] - by})`);
      drawParts();
      descentTimer = clock.setTimeout(seatUpdate, 30);
      return true;
    }
    if (saved.kind === "pillow") {
      if (!scripts?.pillow || !actions?.[577] || !saved.room || saved.room !== scene.dataset.room ||
          typeof saved.pillow !== "string" || !saved.pillow || !Array.isArray(saved.origin) ||
          saved.origin.length !== 2 || !saved.origin.every(Number.isInteger)) return false;
      const {x, y} = saved, box = roomPose.ownerSVGElement.viewBox.baseVal;
      if (![x, y, saved.turn].every(Number.isInteger) || x < box.x || x >= box.x + box.width ||
          y < box.y || y >= box.y + box.height || Math.abs(saved.turn) > 128) return false;
      const pillow = doc.getElementById(saved.pillow);
      if (pillow && !toyThere(pillow)) return false;
      roomPose.removeAttribute("display");
      roomPose.setAttribute("transform", `translate(${x} ${y})`);
      turn = saved.turn;
      seat = {state: "returning-pillow", action: 577, pillow, pillowId: saved.pillow, origin: saved.origin,
              queue: [], neutral: 24, shown: null, ticks: 0, offered: null, suppress: true};
      goals.deleteAll(-1);
      goals.addGoal({id: 18, priority: 99, sprite: pillow, sleepy: false});
      goals.update();
      pop();
      activeSuit();
      descentTimer = clock.setTimeout(seatUpdate, 30);
      return true;
    }
    return false;
  }
  function startSleep(sleepy) {
    // Goal 32 passes the sleepy value to plan 35 (0x54d762-0x54d765, 0x575fd4-0x575fec).
    // Sleep0 keeps the rest of the action on screen. After a landing asleep, state 43 goes
    // straight to 485. A baby that chose sleep sits first (0x52d0cd, 0x564a0f, 0x564bd8).
    if (seat.state === "floor") {
      endLocomotion();
      keepRest();
    }
    if (visit) visit.floorSleepStay = floorSleepStay;
    const returning = seat.state === "returning-sleep";
    droppedAsleep = false;
    Object.assign(seat, {state: "sleep", asleep: sleepy, sleepy, snore: 0, action: returning ? seat.action : sleepy ? 575 : 2,
                         emotion: sleepy ? feel(11, 100) : null});
    // Restart the sleep action without repeating the landing, yawn or energy gain.
    if (returning) pushAction(seat.action);
    else push(sleepy ? "crib-sleep-tummy-" : "crib-sit-");
    popFloor();
  }
  function floorSleep() {
    // BabyStateSleep's update: at a completed action HandleSleepScripts(true) gives the next action, and its false,
    // after action 572, ends the plan step with status 3 (VA 0x564d11-0x564da6). Plan 35 then succeeds, the planner
    // draws the next goal, and Babble and LookAroundAtToys play action 2 from the state 24 that 572 ends in. Each
    // update first frees an awake baby to talk and takes that freedom from one asleep (0x564ca1, 0x564cee), and the
    // state's exit frees it (0x564c6d). Each also turns the head of one asleep forward (0x564caf) and asks for the
    // eyes, as the crib's does (0x564ccc, 0x564d0b). The automatic look is on awake and off asleep (0x564cde,
    // 0x564c91).
    Object.assign(goals.free, {look: seat.asleep ? 0 : 2, talk: !seat.asleep});
    if (seat.asleep) look("forward");
    askEyes(seat.asleep ? "closed" : "normal");
    // The biorhythm search can start state 43 in this update. Its entry already popped a frame.
    const completed = popFloor();
    if (completed === null) return;
    sleepCue();
    if (!completed) return;
    if (sleepScripts(true)) {
      pushAction(seat.action);
      pop();
      return;
    }
    leaveFloorSleep();
    if (doc.getElementById("reach-0")) enterFloor();
    else seat = null;
    goals.setPlanStepStatus(3);
  }
  function leaveFloorSleep() {
    // State 43 releases its emotion, gaze and voice even when a stroke interrupts the nap (0x564c53–0x564c73).
    unfeel(seat.emotion);
    Object.assign(goals.free, {look: 2, talk: true});
  }
  // The floor (babyz/toys.md#the-offer-and-the-reach-on-the-pages). Where the pose view holds the reach, a baby on the
  // floor under the goal drawn after a landing or a floor sleep plays its frames from the queue, and each update tests
  // a movable toy the hand holds out to it and runs the reach that the offer starts.
  function enterFloor(newRoom = false) {
    // A room change keeps the rectangle but clears the old action. Other
    // entries into floor play continue from the shown action's end state.
    const id = shownId();
    const [start, end] = newRoom ? [null, null] : groupStates(id.replace(/\d+$/, ""));
    // A greeting sent on the last frame of a pillow sit can still reach its recipient.
    const visit = !newRoom && seat?.state === "pillow" ? seat.visit : null;
    seat = {state: "floor", visit, queue: [], neutral: end, shown: {id, action: {start, end, last: id}}, script: end, ticks: 0,
            offered: null, reach: null, look: null, locomote: null, play: null, popped: -1};
  }
  const sitting = scripts?.frames["2"] ?? "crib-sit-";
  const entrySits = doc.getElementById("entry-reference-0")?.dataset.states === "24,24";
  function actionTwo(from, variant) {
    // PushStoredAction chooses a script before the transition to state 24 (0x4d8cbe–0x4d8d23).
    // A metascript already chose it. Three scripts share the usual frames and the fourth its own strip.
    const choices = seat?.state === "floor" && variants[2];
    if (choices) return choices[variant ?? choose(choices.length)];
    // On limited pages planner- combines transition 286 and the first sitting script.
    if (from !== 24) return "planner-";
    return doc.getElementById(sitting + "0") ? sitting : entrySits ? "entry-reference-" : "planner-";
  }
  function pushPlay(action) {
    // PushScript of a plan's action: action 2's frames, or a metascript the pose view holds. Without the idle goal's
    // metascripts the page plays only the transition from the reach state 30 back to 3 for action 10, with which every
    // transition BuildTransition chooses from there to the states of its actions begins. PlayScript3 pushes the action
    // with script -1. Take a choice for a metascript or frame group, even with a single script.
    // See the cry's actions 390 and 391 (babyz/autonomous-play.md#crying-on-the-pages).
    if (action === 2) push(actionTwo(queuedEnd()));
    else if (scripts?.actions[action]) {
      const count = scripts.actions[action].length;
      seat.queue.push(metascript(action, choose(count)));
    } else if (scripts?.variants?.[action]) {
      const count = scripts.variants[action].length;
      const variant = choose(count);
      push(scripts.variants[action][variant], doc.getElementById(`events-${action}-${variant}`));
    } else if (scripts?.frames[action]) {
      choose(1);
      push(scripts.frames[action], doc.getElementById(`events-${action}-0`));
    }
    else if (seat.shown.action.end === 30) push("reach-30-3-");
  }
  function playScript(action, interactor = null) {
    // PlayScript3 keeps the rest of the shown action, pushes the plan's action and enters state 31, whose entry clears
    // byte 0x7568 and pops (ResetStack(0, 5), 0x52cdf1, 0x53970a, 0x539883). Without the reach in the pose view the
    // page plays action 2's frames outside the queue. The interactor is the point that cue 4 looks at (scriptPop).
    // PlayScript3 keeps the sprite the plan passes, its goal's, as the interactor at field 0x540c (VA 0x52ce98), which
    // the crawl's collisions leave alone (collide).
    interactorToy = goals.active().sprite ?? null;
    if (seat?.state !== "floor") {
      if (action === 2) playFrames(actionTwo(endState(shownId())));
      return;
    }
    turnedBack = false;
    // PlayScript3 sets field 0x5420, the action the state plays, to -1 (VA 0x52ce11).
    baby.action = -1;
    Object.assign(seat, {reach: null, look: null, interactor});
    endLocomotion();
    keepRest();
    pushPlay(action);
    scriptPop();
  }
  function lookAround(action) {
    // LookAroundAtToys1 keeps the rest of the shown action and enters state 28 (0x52c448). Its entry takes the toys of
    // the room, starts at the first with a count of 0 and pushes the action (0x53d2ac-0x53d2fa). Without toys it looks
    // at a random point, and otherwise it follows the first toy with its look (0x53d37c, 0x53d38c). Its update runs in
    // the same call (lookUpdate). GetAllToys lists the room before the possessions of its characters
    // (0x5d721d–0x5d73c5). The list keeps each sprite so a moving target is still the same visitor or toy.
    if (seat?.state !== "floor") {
      playScript(action);
      return;
    }
    // LookAroundAtToys1 keeps its action at field 0x5420 (VA 0x52c457).
    baby.action = action;
    Object.assign(seat, {reach: null});
    endLocomotion();
    keepRest();
    // The entry also sets the automatic look to mode 1 (0x53d2d6).
    goals.free.look = 1;
    const toys = [...shownToys(), ...looseFeedingToys(), ...roomVisitors(), ...peerToys()].filter(roomToyKind);
    seat.look = {action, toys, index: 0, count: 0};
    pushPlay(action);
    if (toys.length) lookAt(toys[0]);
    else lookAtRandomPoint();
    lookUpdate();
  }
  function lookUpdate() {
    // State 28's update (0x53d3ab-0x53d7ba): each pop it is not refused counts, and from the ninth a 10 percent draw
    // goes on to the next toy, looks at it and starts the count again. At a completed action the state plays its action
    // again unless a percent draw falls below the index times 3 plus 5, at most 100, or no toy is left. It then draws
    // one of the toys for event 21 and ends the plan's step with status 3. The update
    // first turns a baby that crawls out of the room back into it (animateOnscreen).
    const around = seat.look;
    animateOnscreen();
    const done = popFloor();
    if (done === null) return;
    if (++around.count > 8 && (random() >> 2) % 100 < 10) {
      around.index++;
      around.count = 0;
      if (around.index < around.toys.length) lookAt(around.toys[around.index]);
    }
    if (!done) return;
    if (around.index < around.toys.length && (random() >> 2) % 100 >= Math.min(around.index * 3 + 5, 100)) {
      pushPlay(around.action);
      popFloor();
      return;
    }
    if (around.toys.length) {
      // Even a busy baby draws the index. The priority test precedes the end of the step,
      // which can start another goal before HandleEvents runs (0x53d611-0x53d730).
      const toy = around.toys[(random() >> 2) % around.toys.length];
      if (walksLive && goals.active().priority <= 75) seat.lookedAtToy = {toy, includePeerToy: true};
    }
    seat.look = null;
    goals.setPlanStepStatus(3);
  }
  function animateOnscreen() {
    // BabySprite::IfOffscreenThenAnimateOnscreen (slot +0x668, VA 0x53dbd9), which the updates of states 31 and 28 run
    // before they pop (babyz/autonomous-play.md#turning-back-into-the-room). The draw rectangle, less 10 pixels on each
    // side along a side longer than 20, that does not overlap the shell rectangle at g_ShlGlobals + 0x5c0 turns the
    // baby, while byte 0x7568 is clear, which it then sets (VA 0x53dcca-0x53dcdb). The baby turns from its draw point
    // toward a point past the edge it left by field 0x46b0, or at the draw point along an edge it did not leave
    // (PtToPtAngle, an angle of 0x7fff giving 0). ResetStack(2, 5) empties the queue, the rest of the shown action
    // included: it counts that action's frames and clears the list again (VA 0x59129f, 0x4d4997). It pushes no
    // alignScripts0, so the next frame is shown, glued to the frame before by the default glue ball
    // (glueScriptsBall1). SupressNextAutoTransition leaves the next push without its transition (VA 0x4d8ed2), and an
    // awake baby pushes the crawl, action 15.
    //
    // The original turns a baby whose rectangle has all but left the shell. The page tests the room less the
    // rectangle's size on each side instead, so that the baby turns back while its rectangle comes within 10 pixels of
    // the room's edge, still in reach. A rectangle that only meets that line gets the original's draw point as its
    // target and so turn 0, which would crawl the baby on out of reach, so the page takes the line as passed. Field
    // 0x46b0 is 130 for the baby (BabyInternals::Init, VA 0x5820f3). The page aims at the edge itself, which gives
    // another turn only for a baby that left past a corner, and runs the rule only where the crawl's frames are live
    // (babyz/bugs/original/an-idle-baby-crawls-out-of-view-before-it-turns-back.md).
    const crawl = scripts?.variants?.[15];
    if (turnedBack || !crawl || doc.getElementById(crawl[0] + "0")?.dataset.liveFrame === undefined) return;
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const rect = drawRect();
    let [left, top, right, bottom] = rect;
    const [width, height] = [right - left, bottom - top];
    if (width > 20) [left, right] = [left + 10, right - 10];
    if (height > 20) [top, bottom] = [top + 10, bottom - 10];
    const [shellLeft, shellTop] = [box.x + width, box.y + height];
    const [shellRight, shellBottom] = [box.x + box.width - width, box.y + box.height - height];
    if (left < shellRight && top < shellBottom && shellLeft < right && shellTop < bottom) return;
    turnedBack = true;
    const point = drawPoint(rect);
    const target = [right <= shellLeft ? shellLeft : left >= shellRight ? shellRight : point[0],
                    bottom <= shellTop ? shellTop : top >= shellBottom ? shellBottom : point[1]];
    const angle = pointAngle(point, target);
    turn = angle === 0x7fff ? 0 : angle;
    seat.queue = [];
    seat.neutral = seat.shown.action.end;
    Object.assign(seat, {suppress: true, noAlign: true});
    pushPlay(15);
  }
  function popFloor() {
    // BabySprite::PopScript pops once per update: after a pop that shows a frame it pops nothing more in that update
    // and answers true, which ends a state's update, and the page returns null (VA 0x588a4d-0x588a6d,
    // 0x588b17-0x588b2e). A pop that finds the queue empty leaves the next one free. PopScript keeps the script state
    // at 0x36c4: an action's start state while its frames show and its end state once the queue runs empty
    // (ScriptSprite::PopScript, VA 0x4dd9a8, 0x4ddc5f).
    if (seat.popped === seat.ticks) return null;
    const done = pop();
    // The pause can call to the player (0x588a7f–0x588ac8).
    if (voice && (seat.cues & (1 << 25)) && asksForPlayer()) requestPlayerWord();
    if (seat.showed) seat.popped = seat.ticks;
    seat.script = done ? seat.neutral : seat.shown.action.start;
    return done;
  }
  function keepRest() {
    // ResetStack(0, 5) keeps the rest of the shown action, whose end state the next pushed action starts from.
    resetStack();
    if (!seat.queue.length) seat.neutral = seat.shown.action.end;
  }
  // The turn toward the player (babyz/autonomous-play.md#turning-in-place), where the pose view holds the spins,
  // actions 363 and 364, and the page draws them live: by action ID, each spin's group and the indexes of the frames
  // its aim and pivot commands come before (push).
  const spins = scripts?.spins;
  const spinsLive = Boolean(spins) && [363, 364].every(
    action => doc.getElementById(spins[action].group + "0")?.dataset.liveFrame !== undefined);
  function endLocomotion() {
    // The exits of states 33 and 45 reset the rotation fudger, which then aims nowhere (BabyStatePerformLocomote and
    // BabyStateSpinOnAFoot, VA 0x561687, 0x563655, Fudger::Reset, VA 0x4ae49d).
    // A state that starts ends the pick-up, the swat, the drop or the throw as well (seat.play), and the drop's exit
    // lets go of a toy the baby still holds (BabyStateDropSprite, VA 0x55db47). The throw's exit does nothing
    // (BabyStateThrowSpriteAtSprite, VA 0x55f31b), and the play at an instrument has its own (leaveMusic).
    seat.locomote = null;
    if (seat.play?.drop) letGo();
    leaveMusic();
    leaveFight();
    seat.play = null;
    rotation.target = null;
    // A state that starts ends the tickle and the suckle too (leaveTickle, leaveSuckleSprite).
    leaveTickle();
    leaveSuckleSprite();
  }
  function beforeLocomotion(sit = false) {
    // State 27 tests the two current closures, even during a blink (0x560f0d-0x560f3c).
    if (!areWeAsleep() && eyeData?.bothShut?.()) askEyes("reset");
    // State 27 tests plan 23's sit flag (+0x461c), otherwise a 50 percent chance for a baby in a dirty diaper
    // with both hands free. Either path needs screen area 1 and a clear +0x19 on the goal, as on the page
    // (0x561174-0x561235). It checks the diaper and the held sprite again before choosing 695 over the core pose.
    const fuss = baby.diaper?.status === 1 && !carried;
    if (!sit && !(fuss && percentChance(50))) return;
    if (screenArea(drawPoint(drawRect())) !== 1) return;
    if (fuss) {
      if (!scripts?.actions[695]) return;
      pushPlay(695);
      // The duration and the emotion are drawn before aiming the head and popping the script (0x5612aa-0x561371).
      const seconds = rand2(3, 6, random);
      feel(percentChance(75) ? 2 : 1, 25, {seconds});
    } else {
      pushPlay(corePose());
    }
  }
  function locomoteToCursor(low = -30, high = 30) {
    // Step 0 of a plan whose baby is turned 60 units or more away (faceUserFirst), or of the throw (PLANS[41]):
    // locomotion mode 11 with the turns from `low` to `high` as its range, -30 to 30 for the former, and
    // LocomoteToSprite1 with the cursor, which keeps the rest of the shown action and enters state 27 (ResetStack(0,
    // 5), VA 0x52c36c). After beforeLocomotion, BabyStateLocomote's entry (VA 0x560eb3) draws a percent for the way
    // the baby looks, at the cursor or the player, which the plan's own look then replaces. Its update runs in the same call
    // (locomote). The page answers false where it cannot play the spins.
    if (seat?.state !== "floor" || !spinsLive) return false;
    locomotionTarget = null;
    leaveMusic();
    leaveFight();
    Object.assign(seat, {reach: null, look: null, play: null});
    leaveTickle();
    leaveSuckleSprite();
    keepRest();
    beforeLocomotion();
    random();
    rotation.target = null;
    seat.locomote = {state: 27, low, high};
    locomote();
    return true;
  }
  function locomote() {
    // States 27, 33 and 45 in locomotion mode 11. State 27 pops the rest of the shown action and enters state 33 when
    // a pop finds the queue at its end. State 33's entry clears byte 0x7568, and its completed pop ends the plan's
    // step with status 3 once the turn lies in the mode's range (VA 0x561687, SetPlanStepStatus). Otherwise it makes
    // the tired draw every baby makes there, aims at the middle of the range and enters state 45 with the turn's
    // difference from the aim. BabyStateSpinOnAFoot's entry (VA 0x563655) sets the rotation fudger's rate to 1000 and
    // its target to the aim, and pushes action 363 for a difference above 0 and action 364 otherwise, behind the
    // transition to their state 4. With a toy the house uses 584 in state 31 for either direction.
    // Its completed pop returns to state 33, which tests the turn again. A state's
    // entry and its first update run in one call, so each goes on to the next pop, which the update refuses once a
    // frame was shown (popFloor).
    //
    // State 33 would first turn a baby whose rectangle lies outside the shell toward its target at once, which the
    // page leaves out, as its rule that turns a crawling baby back keeps the baby in the room (animateOnscreen). After
    // the tired draw a baby that holds a sprite (field 0x39fc) and cannot crawl ends the step with status 4
    // (0x5630ac-0x563104). AreWeAbleToCrawl (0x44a141) accepts stage 1 and above in skill 0.
    const move = seat.locomote;
    for (;;) {
      // A butterfly can leave between aim frames. Check before a pop reads its next position.
      // BabyStateWaitBelowHorizon also checks every other target before each pop (0x5638e9).
      if (butterflyGone(move.toy) ||
          (move.state === 54 && ((move.toy && !toyThere(move.toy, true)) || (move.sprite && !move.sprite.rect)))) {
        endLocomotion();
        goals.setPlanStepStatus(4);
        return;
      }
      if (move.state === 54) {
        const [x, y] = drawPoint(targetRect(move));
        if (y > floorAt(x)) {
          keepRest();
          move.state = 33;
          lookOnTheWay(move, 0);
          continue;
        }
        if (!popFloor()) return;
        if (++move.waits >= 4 && percentChance(25)) {
          endLocomotion();
          goals.setPlanStepStatus(4);
          return;
        }
        pushPlay(corePose());
        if (percentChance(50)) lookOnTheWay(move, 0);
        else look("user");
        popFloor();
        return;
      }
      // State 33 uses the last stop before it pops a frame. A blocked final instrument
      // approach fails immediately (0x561c39). Other walks keep the goal during the detour.
      if (move.state === 33 && stopSize && (move.toy || move.point || move.hand)) {
        if (move.mode === 4) {
          endLocomotion();
          goals.setPlanStepStatus(4);
          return;
        }
        if (!move.detour && (!move.toy || toyThere(move.toy, true))) move.detour = aroundObstacle(move);
      }
      if (!popFloor()) return;
      if (move.state !== 33) {
        if (move.state === 45) {
          rotation.target = null;
          move.allowSpin = false;
        }
        move.state = 33;
        turnedBack = false;
        lookOnTheWay(move, 0);
        continue;
      }
      if (move.toy || move.point || move.hand) {
        if (!walkOn(move)) return;
        if (move.state !== 33) continue;
        if (popFloor() !== null) lookOnTheWay(move, move.distance);
        return;
      }
      if (turn >= move.low && turn <= move.high) {
        endLocomotion();
        goals.setPlanStepStatus(3);
        return;
      }
      // Even a turn in place chooses the stride that the spin replaces (0x56324e–0x5632de).
      // A page with no pointer yet can only make the unconditional tired draw.
      const point = handPoint();
      if (point) {
        const from = drawPoint(drawRect());
        const angle = pointAngle(from, walkTarget({point}));
        const delta = Math.abs(normalizeTurn(turn - (angle === 0x7fff ? 0 : angle)));
        chooseStride(11, Math.round(Math.hypot(point[0] - from[0], point[1] - from[1])), delta);
      } else random();
      if (carried && baby.development[0] < 1) {
        endLocomotion();
        goals.setPlanStepStatus(4);
        return;
      }
      const aim = move.low + Math.trunc((move.high - move.low) / 2);
      beginSpin(move, aim);
    }
  }
  function beginSpin(move, aim) {
    // With a control sprite both directions select action 584 (0x5636ee–0x563713).
    const spin = spins[carried && carryLive ? 584 : normalizeTurn(turn - aim) < 1 ? 364 : 363];
    Object.assign(rotation, {target: normalizeTurn(aim), top: 10, step: 10 / 3});
    push(spin.group, null, spin);
    move.state = 45;
  }
  function lookOnTheWay(move, distance) {
    // BabySprite::DoLocomoteHeadTracking (slot +0x6dc, VA 0x564646), which state 33 calls as it starts, with 0, and
    // after the pop of each action it pushes, with the distance to the target. Byte 0x466c says whether the baby looks
    // at the player: always on the way to the cursor and never closer than 100 pixels to another target. Farther off it
    // is drawn again at a percentChance(90), at 10 percent. Otherwise the baby looks at the target. A sprite at field
    // 0x4690 takes the place of all that (VA 0x564656-0x5646dd). The mirror has a fixed point.
    // An instrument can move while the baby crawls toward the original approach point.
    if (move.watch) {
      if (Array.isArray(move.watch)) look("follow", {at: () => move.watch});
      else lookAt(move.watch);
      return;
    }
    if (!move.toy && !move.point) move.toUser = true;
    else if (distance < 100) move.toUser = false;
    else if (percentChance(90)) move.toUser = percentChance(10);
    if (move.toUser) look("user");
    else lookAtTarget(move);
  }
  function lookAtTarget({toy, point, hand, sprite}) {
    if (toy) lookAt(toy);
    else if (sprite) look("follow", {at: () => sprite.rect && drawPoint(sprite.rect)});
    else look("follow", {at: () => hand ? handPoint() : point});
  }
  // The walk toward a toy (babyz/autonomous-play.md#walking-toward-a-toy), where the pose view holds action 432 with
  // the transitions to its state 26 and back and the page draws them live: the group of each script of the action
  // with the indexes of the frames its aim commands come before, and the ball the rotation aims from.
  const liveGroup = prefix => doc.getElementById(prefix + "0")?.dataset.liveFrame !== undefined;
  // Goal 38 and plan 42 (0x550168, 0x5797f8). Daily growth takes a crawler to stage 4.
  const canPractice = () => scripts?.standing && (seat?.state === "floor" || awakeOnPillow()) && baby.development[0] >= 4;
  function considerStanding(todo) {
    if (!canPractice() || !okToDoStuff() || voice?.cry || areWeAsleep() || energy() < 25) return;
    const [left, , right, bottom] = drawRect(), [l, , r, b] = shellRect();
    if (left < l + 100 || right > r - 100 || bottom > b - 100 || percentChance(50)) return;
    const {period, low, high} = DRAMA_SEVEN;
    if (percentChance(urgencyOfOccurring(baby.dramaSeven, shellFrame(), period, low, high, random))) {
      todo.push({name: "tryToStandAndWalk", priority: 99, weight: 200});
    }
  }
  function tryToStand(plan) {
    if (!canPractice()) return false;
    endLocomotion();
    keepRest();
    // The side stays fixed throughout the attempt (+0x760c). A baby can try an easier sequence
    // but cannot advance from it (0x59bc46–0x59bd32, 0x59c11b). Stage 9 always rises directly.
    const side = percentChance(75);
    let stage = baby.development[0];
    if (stage < 9 && (stage < 7 || !percentChance(75))) {
      while (stage > 4 && percentChance(30)) stage--;
    }
    const fall = stage === 4 && percentChance(50);
    Object.assign(seat, {reach: null, look: null, play: {practice: {side, stage, fall}}});
    look("forward");
    if (fall) pushPlay(511);
    else if (stage >= 7) pushPlay(side ? 468 : 472);
    else if (stage === 6 && !percentChance(90)) pushPlay(side ? 397 : 388);
    else pushPlay(side ? 398 : 389);
    unfeel(plan.emotion);
    plan.emotion = feel(8, 100);
    popFloor();
    return true;
  }
  function tryToWalk(plan) {
    if (!canPractice() || baby.development[0] < 6) return false;
    endLocomotion();
    keepRest();
    // State 52 (0x59cf3e–0x59d252) opens with a balance in state 47. Stage 8 can try
    // stage 7. Neither 7 nor 9 can move down in this state.
    const level = baby.development[0];
    const stage = level === 8 && percentChance(30) ? 7 : level;
    Object.assign(seat, {reach: null, look: null, play: {practice: {walking: true, stage, fall: false}}});
    unfeel(plan.emotion);
    plan.emotion = null;
    let action = 473;
    if (stage === 6) {
      // A stage 6 balance cannot set the original's completion bit. Let an interruption end it.
      goals.active().ends = true;
      if (!percentChance(90)) action = 509;
      plan.emotion = feel(0, 100);
      look("user");
      walkingVoice();
    }
    pushPlay(action);
    popFloor();
    return true;
  }
  function walkingVoice() {
    if (!voice) return;
    // Tone 4 for the player, or sound type 11, 5 or 18 (0x59d142–0x59d230).
    if (percentChance(50)) {
      const token = askToken(31, 4);
      reply({syllables: token.syllables, tone: 4}, token.actions[0]);
    } else {
      const sound = (random() >> 2) % 3;
      if (pendingVoice.token === -1) requestSound(sound === 0 ? [26, 26, 26, 24][(random() >> 2) % 4]
        : sound === 1 ? 23 : 111);
    }
  }
  function walkingUpdate(practice, helped) {
    const {stage} = practice;
    const plan = goals.active().plan;
    let action;
    const pick = choices => choices[(random() >> 2) % choices.length];
    // Port fix for the stage 6 loop. At the plan's 30-second retry threshold give the baby
    // one chance at the stage 7 fall (babyz/bugs/port/stage-six-movement.md).
    if (stage === 6 && plan.seconds < 30) {
      action = percentChance(75) ? 473 : 509;
      look("user");
      walkingVoice();
    } else {
      practice.fall = percentChance(30) && (!helped || percentChance(10));
      if (practice.fall) action = pick(stage <= 7 ? [510, 503, 511] : [510, 503, 511, 652]);
      else if (stage === 6) {
        seat.play = null;
        goals.planSuccess();
        return;
      } else if (stage === 7) action = percentChance(75) ? 473 : 509;
      else if (stage === 8) action = pick(percentChance(25) ? [494, 495] : [473, 509]);
      else action = pick([494, 495, 473, 473]);
    }
    const happy = stage > 6 && !practice.fall && percentChance(75);
    pushPlay(action);
    unfeel(plan.emotion);
    plan.emotion = happy ? feel(0, 100) : null;
    if (happy && percentChance(30)) walkingVoice();
    popFloor();
  }
  function overStandingBaby(x, y) {
    const [left, top, right, bottom] = drawRect();
    return left <= x && x < right && top <= y && y < bottom;
  }
  function supportHit(button, x, y) {
    const practice = seat?.play?.practice;
    if (button !== 0 || !practice || (practice.walking && practice.stage === 6)) return false;
    const [left, top] = translation();
    return overStandingBaby(left + x, top + y);
  }
  let support = null, supportFrames;
  const handSheetReady = () => {
    const page = doc.mainDocument ?? doc;
    return Boolean(page?.getElementById?.("babyz-house")?.hasAttribute?.("data-house-hand") &&
      Array.isArray(page.adoptedStyleSheets));
  };
  function startSupporting(pointer) {
    const sheet = handSheetReady();
    support ??= {pointer, cursor: sheet ? "" : scene.style?.cursor, sheet, frame: 0};
  }
  function stopSupporting() {
    if (!support) return;
    const {pointer, cursor, sheet} = support;
    support = null;
    if (sheet) delete scene.dataset?.supportHand;
    else if (scene.style) scene.style.cursor = cursor;
    if (hand?.pointer === pointer) hand = null;
    if (scene.hasPointerCapture?.(pointer)) scene.releasePointerCapture(pointer);
  }
  function helpToStand(practice) {
    // HandleBeingHelpedToStand tests the previous cursor position before moving it (0x59dd25).
    // Keep the pointer's movement since the last update relative to that hand, without warping
    // the system pointer. A drag outside the baby's drawing still ends the help.
    let point = handDown() && hand.toy === null && hand.point;
    if (point && support?.at) point = support.at.map((v, i) => v + point[i] - support.from[i]);
    const helped = point && overStandingBaby(...point);
    if (practice.helped) {
      // The draw belongs to each update that starts with help, including the release update.
      if (shellFrame() % (14 * rand2(1, 2, random)) === 0) look(percentChance(90) ? "user" : "forward");
    }
    if (helped) {
      startSupporting(hand.pointer);
      if (support.sheet && scene.dataset) {
        scene.dataset.supportHand = String(support.frame);
      } else {
        if (!supportFrames) {
          const data = (doc.mainDocument ?? doc).getElementById("babyz-support-hand");
          supportFrames = JSON.parse(data?.textContent ?? "[]").map(({src, x, y}) => `url("${src}") ${x} ${y}, grabbing`);
        }
        if (scene.style) scene.style.cursor = supportFrames[support.frame] ?? "grabbing";
      }
      support.frame = Math.min(3, support.frame + 1);
      // Universal balls 6 and 7 map to 90 and 91, the first two paws (0x59de13-0x59de5d).
      const paw = doc.getElementById(shownId()).dataset.paws?.split(" ")[turn <= -32 ? 1 : 0];
      if (practice.helped && paw) {
        const [x, y] = translation(), [px, py] = paw.split(",").map(Number);
        support.at = [x + px, y + py + 10];
        support.from = hand.point;
      }
      baby.tickleLock = true;  // HandleBeingHelpedToStand (0x59df37).
    }
    practice.helped = helped;
    return helped;
  }
  function standingUpdate() {
    const practice = seat.play.practice;
    const {side, stage} = practice;
    // The gain checks for help at the end of the fall, even if a hand helped the baby rise earlier.
    const done = popFloor();
    const helped = helpToStand(practice);
    if (!done) return;
    const level = baby.development[0];
    const standing = seat.script === 47;
    if (!practice.walking && standing && level >= 6) {
      goals.setPlanStepStatus(3);
      return;
    }
    // An interrupted balance or fall at stage 6 gives way to the waiting goal without a gain.
    const balancing = practice.walking && stage === 6;
    if (balancing && goals.slots[1].id !== -1) {
      seat.play = null;
      goals.planSuccess();
      return;
    }
    if (practice.fall) {
      // State 52 checks the same attempted stage, then uses 40% or 30% and stops at 9
      // (0x59d390–0x59d3f1). It succeeds after the fall. State 51 reports a failed stand.
      const chance = practice.walking ? (helped ? 30 : 40) : (helped ? 10 : 15);
      if (stage >= level && level < (practice.walking ? 9 : 6) && percentChance(chance)) {
        baby.development[0]++;
        keepDevelopment();
      }
      seat.play = null;
      if (balancing) goals.planSuccess();
      else goals.setPlanStepStatus(practice.walking ? 3 : 4);
      return;
    }
    if (practice.walking) return walkingUpdate(practice, helped);
    // Help lets the baby try the stage 6 rise (0x59c1a5). State 47 alone does not qualify
    // for walking. A stage 4 or 5 baby needs a completed attempt to advance.
    const steady = () => side ? (percentChance(60) ? 400 : 398) : (percentChance(60) ? 396 : 389);
    const fall = () => side ? (percentChance(80) ? 399 : 511) : 395;
    let action;
    if (helped || stage >= 6) {
      practice.fall = percentChance(50) && (!helped || standing);
      if (practice.fall) action = standing ? (percentChance(50) ? 510 : 511) : fall();
      else if (percentChance(25)) action = steady();
      else action = side ? 468 : 472;
    } else {
      practice.fall = percentChance(stage === 4 ? 80 : 30);
      if (!practice.fall) action = steady();
      else if (stage === 4) action = !side || percentChance(80) ? 3 : 511;
      else action = fall();
    }
    pushPlay(action);
    // The first action does not mark the drama variable. A later choice does (0x59c6f7).
    setJustOccurred(baby.dramaSeven, shellFrame(), DRAMA_SEVEN.period);
    let emotion = -1;
    if (action === 511) emotion = percentChance(50) ? 3 : 1;
    else if (action === 3) {
      look("user");
      if (!percentChance(50)) emotion = 4;
    } else {
      if (percentChance(50)) {
        look("user");
        if (voice) {
          const token = askToken(31, 2);
          reply({syllables: token.syllables, tone: 2}, token.actions[0]);
        }
      } else if (percentChance(50)) look("user");
      else {
        look("forward");
        for (const fudger of [3, 4, 5]) look("aim", {fudger, target: rand2(-10, -10, random)});
      }
      if ([389, 396, 398, 400].includes(action)) {
        emotion = 8;
        pushPlay(side ? 398 : 389);
      } else emotion = percentChance(50) ? 4 : 6;
    }
    const plan = goals.active().plan;
    unfeel(plan.emotion);
    plan.emotion = emotion < 0 ? null : feel(emotion, 100);
    popFloor();
  }
  const walk = scripts?.walk;
  const walksLive = spinsLive && Boolean(walk) && scripts.pivotBalls?.includes(walk.aimBall) &&
    [...walk.groups.map(({group}) => group), "walk-3-23-", "walk-4-23-", "walk-23-26-", "walk-26-23-", "walk-23-4-"]
      .every(liveGroup);
  const targetCrawls = walksLive && [15, 71, 72].every((action, i) =>
    variants[action]?.length === 3 - i && variants[action].every(liveGroup));
  const shellRect = () => {
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    return [box.x, box.y, box.x + box.width, box.y + box.height];
  };
  // The movable toys shown in the baby's room. The Kitchen and visiting animals have their own layers.
  // GetAllToys searches the Area and characters (0x5d721d–0x5d73c5). It does not descend into a
  // high chair's host (0x62d6da, 0x5e3f8b). The hand still belongs to the Area.
  function shownToys({records = false, trays = false} = {}) {
    let selector = ".movable-toy:not([display]) [data-toy-kind], [data-record-player]:not([display])";
    // A loose disc has its own layer. The cabinet and turntable draw their discs inside a group.
    if (records) selector += ", [data-record-layer] > [data-record]:not([display]):not([data-chair-slot])";
    return Array.from(scene.querySelectorAll?.(selector) ?? [])
      .filter(toy => toy.dataset?.tubSlot === undefined && toy.dataset?.cribX === undefined &&
                     toy.dataset?.surpriseHost === undefined &&
                     (trays || toy.dataset?.chairSlot === undefined || inHand(toy)) &&
                     (!toy.dataset?.babyHolder || toy.dataset.babyHolder === actor));
  }
  function byDepth(a, b) {
    return drawLevel(a) - drawLevel(b);
  }
  function areaToys({rootedOnTray = false} = {}) {
    // GetAllToys(0, 0, list, 0, 0) uses the Area's draw order (GetHostList, 0x5e41ef).
    // Collect the separate layers before a collision can move or release a sprite.
    return [...shownToys({records: true, trays: rootedOnTray}), ...looseFeedingToys()].filter(toy => roomToyKind(toy) &&
      (toy.dataset.chairSlot === undefined || (rootedOnTray && rootedToy(toy))) &&
      toy.dataset.blockStructure !== "member" && measurable(toy)).sort(byDepth);
  }
  function roomToyKind(toy) {
    // The ordinary GetAllToys match is kind 6 except type 31 (0x5d70e7–0x5d7172).
    const values = toy.dataset?.toyAdjectives?.split(",", 3);
    return !values || (Number(values[0]) === 6 && Number(values[2]) !== 31);
  }
  // GetAllToys(1, 0, list, 1, 0) adds a type and size check to the ordinary kind 6, non-31 match
  // (0x5d70e7–0x5d7218). Limited previews can have a size without a full set of adjectives.
  function inFavoriteList(toy) {
    if (toy.dataset.foodKind) return false; // Jars and bowls have size 100.
    const values = toy.dataset.toyAdjectives?.split(",", 9);
    return (!values || (Number(values[0]) === 6 && ![31, 55].includes(Number(values[2])))) &&
      Number(toy.dataset.toySize ?? values?.[8] ?? -1) <= 99;
  }
  function toysForFavorites() {
    // Feeding tools have their own layer. Like ordinary toys, a copy in the hand or
    // among a baby's possessions can still be the favorite (0x5d727b–0x5d73c5).
    const toys = [...shownToys(), ...looseFeedingToys(true).filter(utensil), ...peerToys()];
    if (utensil(carried)) toys.push(carried);
    return toys;
  }
  function favoriteAssociation() {
    // Personality::GetFavoriteSprite (0x5b5193) takes the first sprite for each known class.
    // Use the room's shown toys in page order for the live sprite list. Only a strictly better
    // attitude replaces the winner, so ties follow the order of the baby's associations.
    if (!baby.spriteAssociations.size) return null;
    const toys = toysForFavorites(), milliseconds = clock.performance?.now() ?? 0;
    let best = null, highest = 0;
    for (const id of baby.spriteAssociations.keys()) {
      const toy = toys.find(item => Number(item.dataset.toyClass) === id);
      const values = toy?.dataset.toyAdjectives?.split(",", 3);
      // The Milk Bottle and Spoon have kind 6 and types 36 and 50 even on pages
      // with just their class numbers (module RVAs 0x1147 and 0x115f).
      if (values ? Number(values[0]) !== 6 || [5, 8].includes(Number(values[2])) : !utensil(toy)) continue;
      const score = spriteAttitude(toy, baby.spriteTraits, baby.spriteAssociations, milliseconds);
      if (score > highest) {
        best = toy;
        highest = score;
      }
    }
    // GetFavoriteAssociation (0x57ea6b) checks the winning sprite after the search, with no second choice.
    return best && inFavoriteList(best) ? best : null;
  }
  function favoriteToyConcepts() {
    // GetAFavoriteConcept appends the winner's word after the current favorite (0x58fd70–0x58fdc8).
    const concepts = toyFavorites(), extra = wantConcept(favoriteAssociation());
    return extra >= 0 ? [...concepts, extra] : concepts;
  }
  function inHand(toy) {
    return Boolean(toy.id) && scene.dataset?.heldToy === toy.id;
  }
  function toySize(toy) {
    // The six food containers have size 100. The Spoon and Milk Bottle draw 55–65
    // (module RVAs 0x118f and 0x1177). Keep that draw with this copy from its first play.
    if (toy.dataset.foodKind) return 100;
    if (utensil(toy)) toy.dataset.toySize ??= String(rand2(55, 65, random));
    return Number(toy.dataset.toySize);
  }
  function visibleFeedingToy(toy) {
    return (utensil(toy) || toy.dataset?.foodKind) && toy !== carried &&
      !toy.dataset.babyHolder && toy.dataset.chairSlot === undefined && toy.dataset.tubSlot === undefined &&
      toy.dataset.cribX === undefined && toy.dataset.chestSlot === undefined && doc.getElementById(toy.id) === toy &&
      (!scene.contains || scene.contains(toy)) && toy.getAttribute("display") !== "none" && inView(toy);
  }
  function looseFeedingToy(toy) {
    return !inHand(toy) && !toy.dataset.held && visibleFeedingToy(toy);
  }
  function heldLessonFood(toy) {
    return inHand(toy) && visibleFeedingToy(toy) && Boolean(utensil(toy) ? toy.dataset.hand : toy.dataset.held);
  }
  function looseFeedingToys(includeHand = false) {
    // The cursor's feeding tool stays in the Area. Lessons and requests can
    // find it by word before the offer check runs. Keep room order for equal distances
    // (GetAllToys and GenericFindDesktopConceptMatch, 0x594bcc–0x594e31).
    return Array.from(scene.querySelectorAll?.("[data-nipple-ball], [data-mouth-ball], [data-food-kind]") ?? [])
      .filter(toy => looseFeedingToy(toy) || (includeHand && heldLessonFood(toy)));
  }
  function toyThere(toy, approaching = false) {
    if (toy?.nonGrabbableFlyingSprite) return Boolean(toy.rect);
    const goal = goals.active();
    // The walk can follow a playmate's possession (0x54af1c, 0x56fb4f).
    // Pickup and swat require the same toy to be free when the baby arrives.
    if (goal.playmateToy && goal.phase === 1 && goal.sprite === toy && toy !== carried) {
      if (inHand(toy) || toy.dataset.blockStructure === "member" ||
          (goal.concept >= 0 && wantConcept(toy) !== goal.concept)) return false;
      if (approaching && toy.dataset.babyHolder) return peerToys().includes(toy);
    }
    if (toy?.dataset?.babyHolder && toy.dataset.babyHolder !== actor) {
      if (approaching && goal.id === 16 && goal.sprite === toy) return peerToys().includes(toy);
      return goal.id === 36 && goal.sprite === toy && !goal.lesson.held &&
        peerToys(goal.lesson.concept).includes(toy);
    }
    if (utensil(toy) || toy?.dataset?.foodKind) {
      // Keep following the same visible copy and food word. Releasing a feeding
      // tool ends a lesson that started in the hand, even outside offer range.
      if (goal.id === 36 && goal.sprite === toy) {
        return wantConcept(toy) === goal.lesson.concept &&
          (goal.lesson.held ? heldLessonFood(toy) : looseFeedingToy(toy));
      }
      if (doc.getElementById(toy.id) !== toy) return false;
      if (toy === carried || toy === flight?.toy || (inChair() && toy.dataset.chairSlot !== undefined)) return true;
      // Plan 37 can approach the held bottle while another baby drinks.
      if (inHand(toy)) return !toy.dataset.nippleBall || Boolean(toy.dataset.hand);
      return goal.id !== 34 && looseFeedingToy(toy);
    }
    // Check again during a reach. The player can put a gift or projectile on a tray
    // before the hands close (0x543548, 0x54f99f, 0x56fb4f). Seated reaches use their own slots.
    return shownToys({records: toy?.dataset?.record !== undefined, trays: inChair()}).includes(toy);
  }
  function rootedToy(toy) {
    // GetRooted (slot +0x334) of a toy: true only for a live plant (playFilter).
    return /-seed$/.test(toy.dataset?.toyKind) && Array.from(toy.querySelectorAll?.("[data-toy-frame]") ?? []).some(
      image => image.getAttribute("display") !== "none" && /^(Used|Bloom|Planted)[ABC][A-F]$/.test(image.dataset.toyFrame));
  }
  function okToDoStuff() {
    // AmIOKToDoStuff (slot +0x8c8, 0x560933) makes each of its three tests and needs all of them: energy of at least 11
    // or a percentChance of the energy, fullness alike, and brain value 3 of at most 49 or a percentChance of 100 less
    // it.
    const [vigor, fed, worn] = [energy(), fullness(), brain3()];
    const fine = [vigor >= 11 || percentChance(vigor), fed >= 11 || percentChance(fed),
                  worn <= 49 || percentChance(100 - worn)];
    return !fine.includes(false);
  }
  function peerToys(concept) {
    // GetAllToys includes a character's possessions (0x5d7043). IsSpriteInContainer1
    // exempts a toy in a baby's hand (0x5d6528).
    const toys = [];
    for (const [pose, peer] of hands) {
      if (pose === roomPose || !peer.inArea() || !inView(pose)) continue;
      const toy = peer.heldToy();
      if (toy && !inHand(toy) && inView(toy) && (concept === undefined || wantConcept(toy) === concept)) toys.push(toy);
    }
    return toys;
  }
  function roomVisitors() {
    const detail = {sprites: []};
    scene.dispatchEvent?.(new CustomEvent("babyz-lesson-visitors", {detail}));
    return detail.sprites.filter(sprite => sprite.rect);
  }
  function findWant(concept, teaching = false) {
    if (concept === 101 || concept === 102) return nearestToy(roomVisitors().filter(sprite => sprite.concept === concept));
    return findWantedToy(concept, teaching);
  }
  // Lessons, requests and cries use the same search. The cursor can still be holding
  // the nearest match when the baby chooses to play (0x54f108, 0x57a67f, 0x5517bf).
  function findWantedToy(concept, teaching = false) {
    // GenericFindDesktopConceptMatch (0x594b40–0x594eb6) keeps the first match on a tie.
    // The room list comes before the possessions of characters.
    const toys = shownToys({records: concept === 104});
    if (concept >= BOTTLE_CONCEPT && concept <= 116) toys.push(...looseFeedingToys(true));
    // A grabbed movable toy stays in the Area (0x640643–0x640745). A lesson
    // can also name the learner's own copy among the possessions (0x5d73ba).
    const match = toy => toy.dataset.blockStructure !== "member" && wantConcept(toy) === concept && measurable(toy);
    const matches = toys.filter(toy => toy !== carried && match(toy) &&
      (teaching || !inHand(toy) || toy.babyzGrip?.held));
    // A carried Bottle or Spoon is a possession too, outside both the movable and loose Kitchen lists.
    if (teaching && carried && match(carried) && (utensil(carried) ? inView(carried) : toys.includes(carried))) {
      matches.push(carried);
    }
    return nearestToy(matches.concat(peerToys(concept)));
  }
  function nearestToy(toys) {
    const [x, y] = drawPoint(drawRect());
    let nearest = null, distance = Infinity;
    for (const toy of toys) {
      const [tx, ty] = drawPoint(toy.rect ?? heldRect(toy));
      const d = Math.round(Math.hypot(tx - x, ty - y));
      if (d < distance) {
        nearest = toy;
        distance = d;
      }
    }
    return nearest;
  }
  function searchPoint() {
    // Two offsets at right angles (ProjectPointGivenRotation, 0x5d8d10-0x5d8d42).
    // Step 12 bounds the result within the room and below the horizon (0x57a35e-0x57a548).
    const [x, y] = drawPoint(drawRect()), [left, , right, bottom] = shellRect();
    const [ax, ay] = projectPoint(turn + 64, rand2(-300, 300, random));
    const [bx, by] = projectPoint(turn, rand2(-300, 300, random));
    const px = Math.min(right - 100, Math.max(left + 100, x + ax + bx));
    return [px, Math.min(bottom - 150, Math.max(floorAt(px) + 50, y + ay + by))];
  }
  function goalTrait(index) {
    const trait = baby.goalTraits?.[index];
    return trait ? feedingTrait(trait, clock.performance?.now() ?? 0) : 50;
  }
  const traitFive = () => goalTrait(5);
  function blockFilter() {
    // FindBlockToy(NULL, false) takes the first nearest free block by rounded draw-point distance
    // (0x5955c3, 0x595909-0x595ac3). AreWeAbleToGrasp always answers true (0x44a0c2).
    if (!blocksLive || seat?.state !== "floor" || goals.slots.some(goal => goal.id === 21)) return null;
    const blocks = shownToys().filter(toy => toy.dataset.toyKind === "block" && !toy.dataset.blockStructure &&
      toy !== carried && scene.dataset?.heldToy !== toy.id && measurable(toy));
    if (!blocks.length || !okToDoStuff() || energy() < 15 || (voice?.cry && voice.cry.concept !== 96)) return null;
    const nearest = nearestToy(blocks);
    if (!nearest || refusesToy(nearest, traitFive, drawPercent)) return null;
    const bonus = spriteBonus(nearest, baby.spriteTraits, baby.spriteAssociations, clock.performance?.now() ?? 0);
    // FilterCryingForIt found the concept before the ordinary search. The filter then replaces the
    // three personality matches with 200 and keeps one third of the toy match (0x548e1b-0x548e2b).
    if (voice?.cry) {
      comforting(nearest);
      return {sprite: nearest, weight: 200 + bonus, priority: 98};
    }
    // A search outside context 0 takes the ordinary priority (0x54886c-0x548870).
    return {sprite: nearest, weight: toyPlayWeight(baby.goalTraits, bonus), priority: 75};
  }
  function drawPlayPoint() {
    const [left, , right, bottom] = shellRect();
    const x = rand2(left + 100, right - 100, random);
    return [x, rand2(floorAt(x) + 25, bottom - 100, random)];
  }
  function looseToys(limit, includeHand = false) {
    const toys = shownToys().filter(toy => toy !== carried && (!inHand(toy) || (includeHand && toy.babyzGrip?.held)) &&
      Number(toy.dataset.toySize) <= limit && toy.dataset.blockStructure !== "member" && !rootedToy(toy) && measurable(toy));
    // The Kitchen draws its own toys. Every Spoon and Milk Bottle is size 55–65,
    // inside the 80 and 99 limits. Jars and bowls are 100. Keep the size draw
    // for the first play with a particular copy (babyz/autonomous-play.md).
    if (limit >= 65) {
      for (const toy of looseFeedingToys(includeHand)) {
        if (utensil(toy) && (!inHand(toy) || toy.babyzGrip?.held)) toys.push(toy);
      }
    }
    return toys;
  }
  // GetHaulToPoint uses the same bounds as the play point. Keep one per visit
  // (0x583dc3, 0x58e90b, 0x58ef20), drawing it only on the first eligible search.
  let haulTo = null;
  function hoardingToys() {
    const [x, y] = haulTo ??= drawPlayPoint();
    // GetHoardingSprite (0x58ea40) tests the direct Area list. A toy in the
    // cursor's grip stays there (0x640643–0x640745). Keep the rounded distance test.
    return looseToys(99, true).filter(toy => {
      const [tx, ty] = drawPoint(heldRect(toy));
      return Math.round(Math.hypot(tx - x, ty - y)) > 100;
    });
  }
  function findGift() {
    // FindSmallDesktopToy passes AdjMatch 2 (size <= limit) with favorites disabled.
    // GenericFindDesktopToyMatch picks one random match (0x596f45, 0x5970dd, 0x594a46).
    for (const limit of [40, 80]) {
      const matches = looseToys(limit);
      if (matches.length) return matches[(random() >> 2) % matches.length];
    }
    return null;
  }
  function playFilter() {
    // A rejection after FindPlayToy (0x54a410) ends this search, including for a favorite.
    const toy = findPlayToy();
    return toy && !refusesToy(toy, traitFive, drawPercent) ? toy : null;
  }
  function findPlayToy() {
    // BabyGoalPlayWithSprite::Filter (0x549e65) for a search that offers no sprite.
    if (!walksLive || seat?.state !== "floor") return null;
    if (voice?.cry) {
      // FilterCryingForIt fills the empty slot with GenericFindDesktopConceptMatch (0x55179d–0x551871).
      // The match passes even if the fresh comfort draws miss. No ordinary toy search follows.
      const toy = voice.cry.concept >= 0 ? findWantedToy(voice.cry.concept) : null;
      if (!toy) return null;
      comforting(toy);
      const data = toy.dataset, values = data.toyAdjectives?.split(",", 3);
      const type = Number(values?.[2]), edible = positiveEdible(toy);
      if (data.pictureBook !== undefined || type === 39 ||
          ((edible || type === 35 || type === 50) && goals.slots.some(goal => goal.id === 7 && goal.priority >= 98)) ||
          (!okToDoStuff() && !(edible && fullness() < 30)) || [4, 5].includes(Number(values?.[0])) ||
          data.chairSlot !== undefined || rootedToy(toy)) return null;
      return toy;
    }
    if (!okToDoStuff()) return null;
    // FindPlayToy picks the match before looking for a favorite (0x595352–0x59551c).
    // Both use GetAllToys, which lists kind 6 except type 31 (0x5d70e7–0x5d7140).
    const kindOnly = percentChance(50);
    // GetAllToys appends each character's possessions after the room list (0x5d727b–0x5d73c5)
    // for both the ordinary draw and the two favorite draws. The Kitchen keeps its own layers.
    const toys = [...shownToys(), ...looseFeedingToys(), ...peerToys()].filter(toy => {
      if (utensil(toy) || toy.dataset.foodKind) {
        return baby.spriteAssociations.has(Number(toy.dataset.toyClass)) && measurable(toy);
      }
      return roomToyKind(toy) && scene.dataset?.heldToy !== toy.id &&
        toy.dataset.blockStructure !== "member" && !rootedToy(toy) && measurable(toy);
    });
    if (!toys.length) return null;
    // GetAFavoriteConcept(1, 1) takes a draw among the matching toys, one entry per toy (0x59005f-0x590185).
    // GetAFavoriteSprite then draws among all copies with that concept (0x590566-0x590647). A 25 percent
    // draw sends GenericFindToyMatch on to the ordinary search (0x5945ea-0x594601).
    const concepts = favoriteToyConcepts();
    if (concepts.length) {
      const favorites = toys.filter(toy => concepts.includes(wantConcept(toy)) && inFavoriteList(toy));
      if (favorites.length) {
        const concept = wantConcept(favorites[rand2(0, favorites.length - 1, random)]);
        const copies = favorites.filter(toy => wantConcept(toy) === concept);
        const favorite = copies[rand2(0, copies.length - 1, random)];
        if (!percentChance(25)) return favorite;
      }
    }
    percentChance(50);
    // After the shelf chance, GenericFindToyMatch screens familiar toys before drawing
    // an index (0x5946a4–0x5947cb). The kind test already passed in GetAllToys. The
    // other match needs all four values at most zero (0x5ed8b9, 0x5edd29).
    const matches = toys.filter(toy => {
      if (unfamiliarClass(toy)) return false;
      if (kindOnly || !toy.dataset.toyAdjectives) return true;
      const values = toy.dataset.toyAdjectives.split(",", 32);
      return [15, 16, 18, 31].every(index => Number(values[index] ?? -1) <= 0);
    });
    return matches.length ? matches[(random() >> 2) % matches.length] : null;
  }
  function screenArea([x, y]) {
    // GetSpriteScreenArea (slot +0x6b0, 0x564391) for the baby: 1 for a location inside the shell rectangle less half
    // of field 0x46b0 on its left and right, 65, and half of field 0x46b4 on its top and bottom, 35
    // (BabyInternals::Init sets the fields to 130 and 70, 0x5820f3), 2 for one inside the rectangle otherwise, and 3
    // for one outside, each with its edges. The location is the sprite's draw point (GetSpriteLocation1, slot +0x420,
    // 0x5d5961, through slot +0x40, XSprite::GetDrawPoint).
    const [left, top, right, bottom] = shellRect();
    const inside = (dx, dy) => x >= left + dx && x <= right - dx && y >= top + dy && y <= bottom - dy;
    return inside(65, 35) ? 1 : inside(0, 0) ? 2 : 3;
  }
  function corePose() {
    // GetNearestActionForCorePose(0) (slot +0x994, 0x5942ad), the sitting action of the baby's script state by the
    // case table at VA 0x59450a: action 1 in states 2, 10, 22, 29 and 37 to 39, action 3 in states 4, 5, 8, 17 to 21,
    // 28 and 40, action 283 in states 23, 26, 48, 49, 51 and 61, action 525 in state 52, action 529 in state 55 and
    // action 2 in the table's default, as states 3, 13, 16, 24 and 25. States 7 and 31 with a toy use 262 on the
    // house page. Other states fall back to 2 here. Babble checks for more poses in the room (babblePose).
    // The walk supplies action 283 and the drum supplies 529 where available.
    const state = seat.script;
    if (carried && carryLive && (state === 7 || state === 31)) return 262;
    if ([47, 64, 65, 66].includes(state) && variants[473]) return 473;
    return [2, 10, 22, 29, 37, 38, 39].includes(state) ? 1
      : [4, 5, 8, 17, 18, 19, 20, 21, 28, 40].includes(state) ? 3
      : [23, 26, 48, 49, 51, 61].includes(state) ? 283 : state === 52 ? 525 : state === 55 ? 529 : 2;
  }
  function babblePose() {
    // The remaining cases of the same table (0x59450a). A limited pose view can always play action 2.
    if (seat?.state !== "floor") return 2;
    const state = seat.script;
    const action = [7, 31, 59].includes(state) ? 262 : [9, 11, 12, 14].includes(state) ? 36
      : [27, 41, 50, 58].includes(state) ? 356 : state === 35 ? 650 : state >= 42 && state <= 46 ? 433
      : state === 53 ? 516 : state === 54 ? 521 : corePose();
    return scripts?.frames[action] || scripts?.variants?.[action] ? action : 2;
  }
  function locomoteToSprite(toy, {reach, tolerance, area, sit, point = null, watch = null, sprite = null, hand = false,
                                  low = -128, high = 128, walkFirst = false, mode = 0, waitBelow = true}) {
    // LocomoteToSprite1 with a toy, in locomotion mode 0: it keeps the rest of the shown action and enters state 27
    // (ResetStack(0, 5), VA 0x52c36c), as with the cursor (locomoteToCursor). Plan 23 sets the sit flag at its 10
    // percent draw (beforeLocomotion). The entry then looks at the target at a percent draw below 75, and otherwise
    // at the player (0x5615c2, 0x5615d2). The page answers false where it
    // cannot play the walk. LocomoteToSprite1 keeps the toy at field 0x4680 (VA 0x52c3f5), and a move to a point leaves
    // the location sprite there (locomoteToPoint). `sprite` gives the current draw rectangle of the Record Player or a flying target
    // (goToSprite). With `hand` the target is the cursor, whose point the page takes from the hand (handPoint),
    // and `low` and `high` give the move's range of turns, fields 0x460c and 0x4610 (targetReached).
    if (seat?.state !== "floor" || !walksLive) return false;
    locomotionTarget = toy;
    leaveMusic();
    leaveFight();
    Object.assign(seat, {reach: null, look: null, play: null});
    leaveTickle();
    leaveSuckleSprite();
    keepRest();
    beforeLocomotion(sit);
    const move = {state: 27, mode, toy, point, sprite, hand, reach, tolerance, area, watch, low, high, walkFirst,
                  allowSpin: true, waitBelow, toUser: !percentChance(75)};
    if (move.toUser) look("user");
    else lookAtTarget(move);
    rotation.target = null;
    seat.locomote = move;
    locomote();
    return true;
  }
  function locomoteToPoint([x, y], options = {}) {
    // LocomoteToPoint2 (slot +0x7e8, VA 0x52c272) keeps the point at fields 0x456c and 0x4570, clears the target
    // sprite and enters state 27, as LocomoteToSprite1 does. BabyStateLocomote's entry holds a point inside the shell
    // rectangle, moves the baby's location sprite (field 0x53cc) there and takes that sprite as the target (VA
    // 0x560fc8-0x56105d), so states 27 and 33 go to it as to a toy (locomoteToSprite). The page keeps the point in the
    // sprite's place and takes the point as its draw rectangle (targetRect). The plan that calls it here has reset the
    // locomotion variables: a reach of 100, an angle tolerance of 128 and screen area 1 (ResetLocomoteVariables0, VA
    // 0x52d84a). `options` holds those it sets after that.
    const [left, top, right, bottom] = shellRect();
    const point = [Math.max(left, Math.min(right, x)), Math.max(top, Math.min(bottom, y))];
    return locomoteToSprite(null, {reach: 100, tolerance: 128, area: 1, sit: false, point, ...options});
  }
  // The mirror of the Clothes Closet (babyz/clothing.md#the-reaction-on-the-pages), its draw point.
  const mirror = scene.dataset?.mirror ? drawPoint(scene.dataset.mirror.split(",").map(Number)) : null;
  function goToMirror(near) {
    // Steps 4 and 8 of plan 30 put the baby's location sprite (field 0x53dc) on the horizon and go to it with
    // LocomoteToSprite1: first 400 pixels left of the mirror, but at least 200 inside the shell's left edge, with the
    // look on the mirror all the way (VA 0x57435c-0x574530), and then under the mirror, with a reach of 200 and an
    // angle tolerance of 32 (VA 0x57453b-0x57461e).
    const x = near ? mirror[0] : Math.max(shellRect()[0] + 200, mirror[0] - 400);
    return locomoteToPoint([x, floorAt(x)], near ? {reach: 200, tolerance: 32} : {watch: mirror});
  }
  function admire() {
    // Step 12 of plan 30 puts the location sprite at the mirror, 30 pixels below the top of the baby's draw rectangle
    // in script state 2 and 5 in any other, and plays metascript 480 with it as the interactor (VA 0x57476d-0x574865).
    playScript(480, [mirror[0], drawRect()[1] + (seat?.script === 2 ? 30 : 5)]);
  }
  // The draw rectangle of the target a move goes to: the toy's, the point of a move to a point (locomoteToPoint), or
  // the hand's point of a move to the cursor, or the current rectangle of a moving target (goToSprite).
  const targetRect = move => {
    const point = move.hand ? handPoint() : move.point;
    return move.sprite?.rect ?? (point ? [...point, ...point] : heldRect(move.toy));
  };
  function walkTarget(move) {
    // The point state 33 goes to (VA 0x561687): the target's draw point, moved to the shell rectangle's edge on a side
    // the target's draw rectangle lies wholly beyond, and to 30 pixels below the horizon at that point where the
    // rectangle's bottom lies above it. The original places a helper sprite at a moved point and goes to that.
    const rect = targetRect(move);
    const [shellLeft, shellTop, shellRight, shellBottom] = shellRect();
    let [x, y] = drawPoint(rect);
    if (rect[2] < shellLeft) x = shellLeft;
    else if (shellRight < rect[0]) x = shellRight;
    if (rect[3] < shellTop) y = shellTop;
    else if (shellBottom < rect[1]) y = shellBottom;
    const horizon = floorAt(x);
    if (rect[3] < horizon) y = horizon + 30;
    return [x, y];
  }
  function aroundObstacle(move) {
    // Rotate the route a quarter turn either way, then scale to the obstacle plus
    // half the baby, capped at 200 (0x5620ac-0x562314, 0x56231f-0x56265d).
    const rect = drawRect(), [x, y] = drawPoint(rect), [tx, ty] = walkTarget(move);
    const size = Math.max(rect[2] - rect[0], rect[3] - rect[1]);
    const distance = Math.min(200, stopSize + Math.trunc(size / 2));
    const sign = percentChance(50) ? 1 : -1;
    const dx = (y - ty) * sign, dy = (tx - x) * sign;
    const length = Math.round(Math.hypot(dx, dy));
    if (!length) return null;
    return [x + Math.trunc(dx * distance / length), y + Math.trunc(dy * distance / length)];
  }
  function targetReached(move, target, doubled = false) {
    // BabySprite::IsLocomotionTargetReached (VA 0x563a63) measures from universal ball 15, which MapFromUBall's table
    // gives as ball 10, the chest and default glue ball (VA 0x794694), to the target, rounded. A reach from 1 to 100,
    // field 0x4608, shrinks with the turn: divided by the turn's distance from 64 either way over 64, times 6 for a
    // turn of 70 or more either way, plus 1, and truncated, so the baby must come nearest when it faces away from the
    // player. A caller that sets the second argument, as the suckle plan does (`doubled`), gets twice the reach and no
    // shrink instead (0x563d22, 0x563dd1-0x563de3). A target above the horizon also needs a turn of 64 or more either
    // way, and any other one a turn in the move's range, fields 0x460c and 0x4610, which ResetLocomoteVariables0 sets
    // to -128 and 128, every turn, and plans 27 and 37 to -64 and 64 (VA 0x563ae9, 0x563b1c, 0x563e34-0x563e9d). The
    // baby's turn must then lie within the tolerance, field 0x4614, of the angle from the chest to the toy's draw
    // point, an angle of 0x7fff counting as 0.
    const chest = ballPoint("glueBall");
    const facing = Math.abs(turn);
    const reach = doubled ? 2 * move.reach : move.reach > 0 && move.reach < 101
      ? Math.trunc(move.reach / ((facing >= 70 ? 6 : 1) * Math.abs(facing - 64) / 64 + 1)) : move.reach;
    if (Math.round(Math.hypot(target[0] - chest[0], target[1] - chest[1])) > reach) return false;
    if (target[1] < floorAt(target[0]) ? facing < 64 : turn < move.low || turn > move.high) return false;
    const angle = pointAngle(chest, drawPoint(targetRect(move)));
    return Math.abs(normalizeTurn(turn - (angle === 0x7fff ? 0 : angle))) <= move.tolerance;
  }
  function chooseStride(mode, distance, delta) {
    // Action 35 has zero chance and still takes a draw on a long, sharp turn (0x562f21–0x562f84).
    const crawler = baby.development[0] >= 1;
    if (crawler && distance > 200 && delta > 80) random();
    const tired = percentChance(tiredLevel());
    if (!crawler || carried || (mode !== 11 && !targetCrawls)) return;
    const scaled = Math.trunc(distance * (1 + Math.abs(Math.abs(turn) - 64) / 64));
    return !tired && (scaled > 200 || mode === 9) ? 72 : percentChance(99) ? 15 : 71;
  }
  function walkOn(move) {
    // State 33's completed pop for a toy, in locomotion mode 0 (VA 0x561687). A baby whose draw rectangle lies outside
    // the shell rectangle turns toward the toy's draw point at once and walks on. Otherwise the step ends with status 3
    // once the target is reached (targetReached) and the baby's screen area is 1 or the one the plan asked for, field
    // 0x4618 (screenArea). A baby that goes on sets the rotation fudger's aim rate to 100 (Fudger::SetAimRate, VA 0x4ae5f2),
    // makes the tired draw and pushes targetSprite4 with the target and the selected action. It then calls
    // PetGetsTiredAndHungry(1, 1) (slot +0x8f0, 0x5634dc-0x5634e8).
    // A baby that holds a sprite and cannot crawl ends the step with status
    // 4 after the tired draw instead (locomote). The page fails the step for a toy that is no longer shown in the room.
    // It answers whether the walk goes on, and keeps the rounded distance from the baby's location to the target's for
    // the look (lookOnTheWay).
    if (move.toy && !toyThere(move.toy, true)) {
      endLocomotion();
      goals.setPlanStepStatus(4);
      return false;
    }
    const rect = drawRect();
    const [x, y] = drawPoint(rect), [tx, ty] = drawPoint(targetRect(move));
    move.distance = Math.round(Math.hypot(tx - x, ty - y));
    const [shellLeft, shellTop, shellRight, shellBottom] = shellRect();
    // targetSprite4 keeps the point for the whole action. Reaching the helper clears
    // the detour for the next decision, without completing this step (0x562c85).
    move.walkAim = move.detour;
    if (move.detour) {
      const helper = {point: move.detour, reach: 130, low: -128, high: 128, tolerance: 128};
      if (!move.walkFirst && targetReached(helper, move.detour)) move.detour = null;
    } else if (!(rect[0] < shellRight && rect[1] < shellBottom && shellLeft < rect[2] && shellTop < rect[3])) {
      const angle = pointAngle(drawPoint(rect), drawPoint(targetRect(move)));
      turn = angle === 0x7fff ? 0 : angle;
    } else if (!move.walkFirst) {
      const target = walkTarget(move);
      if (targetReached(move, target) && [1, move.area].includes(screenArea([x, y]))) {
        // The bottom edge starts the wait, except for plans setting byte 0x4629 (0x562bd2–0x562c15).
        if (move.waitBelow && targetRect(move)[3] < floorAt(target[0])) {
          pushPlay(corePose());
          if (seat.queue.length) {
            rotation.target = null;
            move.state = 54;
            move.waits = 0;
            lookOnTheWay(move, 0);
            return true;
          }
        }
        endLocomotion();
        goals.setPlanStepStatus(3);
        return false;
      }
    }
    // State 33 measures the distance to the final target, but turns toward the current waypoint.
    const crawler = baby.development[0] >= 1;
    const angle = pointAngle([x, y], move.walkAim ?? walkTarget(move));
    const aim = angle === 0x7fff ? 0 : angle;
    const delta = Math.abs(normalizeTurn(turn - aim));
    const action = chooseStride(move.mode, move.distance, delta);
    if (carried && (!carryLive || !crawler)) {
      endLocomotion();
      goals.setPlanStepStatus(4);
      return false;
    }
    // A spin replaces a stride without costing energy. Only a stride rearms it (0x563305–0x5633cf).
    if (crawler && move.allowSpin && delta > 30 && move.distance > 130 && move.distance < 260) {
      beginSpin(move, aim);
      return true;
    }
    move.allowSpin = true;
    Object.assign(rotation, {top: 1, step: 1 / 3});
    if (carried) {
      push(scripts.frames[384], null, {aim: [0], pivot: [], walk: true});
    } else if (action) {
      // Actions 15 and 72 switch the aim on before their first frame. Action 71 leaves it off.
      const groups = variants[action];
      const group = groups[choose(groups.length)];
      push(group, null, {aim: action === 71 ? [] : [0], pivot: [], walk: true});
    } else {
      const group = walk.groups[choose(walk.groups.length)];
      push(group.group, null, {aim: group.aim, pivot: [], walk: true});
    }
    move.walkFirst = false;  // State 33 counts a walk at 0x5634ca-0x5634d6.
    // PetGetsTiredAndHungry (0x58bbc3). Half the walks cost nothing. Otherwise energy and fullness
    // each have a 10 percent chance to fall by one (XBrain::Decrement, 0x49311b). A successful
    // fullness draw also draws for fatness, even with fullness already at zero.
    if (!percentChance(50)) {
      const changes = {};
      if (percentChance(10) && rest && energy() > 0) changes.energy = energy() - 1;
      if (percentChance(10)) {
        if (food && fullness() > 0) changes.fullness = fullness() - 1;
        // The adoption value, PetzInfo +0x95484, is the lower limit (0x58bc8e-0x58bd19).
        // A save without that field still takes the draw and leaves fatness alone.
        const fatness = Number(food?.fatness);
        if (percentChance(50) && fatness > Number(stored?.initialFatness)) changes.fatness = fatness - 1;
      }
      if (Object.keys(changes).length) setCare(changes);
    }
    return true;
  }
  function aimAtTarget() {
    // ScriptSprite::SetTargetLocation (VA 0x4d8ee7), which runs after each frame shown while targetSprite4 keeps a
    // target: the rotation fudger aims at the angle from key ball 9, the belly, to the target, and keeps its aim where
    // the two points are one.
    const move = seat.locomote;
    const point = (move?.toy || move?.point || move?.hand) && pivotPoint(shownId(), walk.aimBall);
    if (!point) return;
    const [x, y] = translation();
    const angle = pointAngle([x + point[0], y + point[1]], move.walkAim ?? walkTarget(move));
    if (angle !== 0x7fff) rotation.target = angle;
  }
  function ballPoint(key) {
    const [x, y] = translation();
    const [bx, by] = pairOf(shownId(), key);
    return [x + bx, y + by];
  }
  function testOffer(toy) {
    // The test goes on for a toy in front of the baby's face while the active goal is not goal 26 and its priority lies
    // below 99 (0x5566e3-0x55673e). A crying baby checks the cry's concept before drawing for comfort
    // (0x556954-0x5569e5). A requested toy passes the first 75 percent test. Edible toys
    // get a separate draw unless goal 7 is already at priority 98 or higher (0x55675b–0x556b4c).
    // Size 100 selects play (23) instead of a reach (26), even for a musical toy. Both have priority 99
    // (0x556b8d-0x556ce5). A toy in the hand still has the room as host (0x640643-0x640745), so goal 23
    // takes phase 1 and selects the swat (0x54af1c-0x54af89, 0x54b044-0x54b0bf).
    const active = goals.active();
    if (active.id === 36 || active.plan.id === 31 || active.id === 26 || active.priority >= 99 ||
        !inFrontOfFace(ballPoint("headBall"), drawPoint(heldRect(toy)), faceTurn())) return;
    const refused = voice?.cry && voice.cry.concept !== wantConcept(toy) && !comforting(toy);
    const unwanted = (active.id === 39 || percentChance(75)) && !wantsToy(toy);
    if (positiveEdible(toy) && (goals.slots.some(goal => goal.id === 7 && goal.priority >= 98) || percentChance(75))) return;
    if (unwanted || refused || active.id === 21 || toy.dataset.suckle !== undefined) return;
    seat.offered = null;
    const large = toySize(toy) === 100;
    if (large && (!swatsLive || !toyThere(toy))) return;
    goals.deleteAll(-1);
    goals.addGoal({id: large ? 23 : 26, priority: 99, sprite: toy});
  }
  function comforting(sprite) {
    const concept = wantConcept(sprite), favorite = favoriteAssociation() === (sprite.toy ?? sprite);
    return spriteComforts(sprite, fullness(), drawPercent, positiveEdible(sprite)) || favorite ||
      toyFavorites().includes(concept) ||
      (concept >= BOTTLE_CONCEPT && (baby.favoriteFood === concept || favoriteFoods.includes(concept)));
  }
  function gotToy(toy) {
    // A successful pickup or grab checks comfort afresh, then the cry's concept and finally the
    // current want (0x55ca90-0x55cb70, 0x55e974-0x55ea06). Only one of them is answered.
    return gotConcept(wantConcept(toy), voice?.cry && comforting(toy));
  }
  function gotConcept(concept, comfort = false) {
    if (voice?.cry && (comfort || (concept >= 0 && concept === voice.cry.concept))) voice.cry.sub = 4;
    else if (baby.want && baby.want.concept === concept) changeWant(null);
    else return false;
    return true;
  }
  function offeredBlock() {
    const toy = doc.getElementById(scene.dataset?.heldToy ?? "");
    return toyConcept(toy) === 96 ? toy : null;
  }
  function reachFor(toy) {
    // Goals 26 and 4 select plan 29, whose first step calls
    // ReachOutForCursorHeldSprite1 (0x573529). The toy becomes the interactor, ResetStack(0, 5) keeps the rest of the
    // shown action and state 40 starts (0x52cfa8-0x52d068). Choose the reach and grab once, before the first
    // pop. On the floor the 25 percent draw comes before the block override (0x55de93-0x55e042).
    // Plan 25 asks for concept 96 without an interactor. Other reaches keep following the original toy,
    // even when the draw gives them the same low reach. Older pages can have only the sitting reach.
    interactorToy = toy;
    keepRest();
    turnedBack = false;
    const chair = seat.state === "seated";
    const frames = scripts?.frames;
    let pose = toy ? 2 : 1;
    if (!chair && frames?.[268] && frames[281] && frames[366] && frames[368]) {
      pose = percentChance(25) || !toy || goals.active().id === 21 ? 1 : corePose();
    }
    const [group, grab, reachState, grabState] = chair ? [variants[460][0], variants[462][0], 46, 44]
      : pose === 2 ? ["reach-", "grab-", 30, 35]
      : pose === 3 ? [frames[366], frames[368], 28, 7] : [frames[268], frames[281], 22, 9];
    const reach = {toy, chair, blocks: !toy, group, grab, reachState, grabState, inReach: false, count: 0};
    Object.assign(seat, {reach, look: null});
    if (chair) {
      leavePlace();
      seat.state = "chairreach";
    } else endLocomotion();
    push(group);
    if (!toy) lookAtTarget({hand: true});
    else if (toy.rect) lookAtTarget({sprite: toy});
    else lookAt(toy);
    if (voice) reach.tone = percentChance(75) ? 0 : 4;
    reachPop(reach);
  }
  function finishReach(reach, status) {
    seat.reach = null;
    goals.setPlanStepStatus(status);
    if (reach.chair) seated();
  }
  function nameOffer(reach) {
    // With no interactor, name the requested block even before the player offers one. The concept
    // overload adjusts the word immediately. The sprite overload only draws percentChance(100).
    // A free voice adjusts the token on acceptance (0x55ee22-0x55ef02, 0x434a3a, 0x43535e).
    const concept = reach.blocks ? baby.want?.concept : wantConcept(reach.toy);
    const word = voice.tones && topicWord(voice.words, concept);
    if (word && knowsWord(baby.development[1], word)) {
      if (reach.blocks) {
        const token = askToken(concept, reach.tone);
        reply({...token, tone: reach.tone}, token.actions[0], -1);
      } else {
        random();
        reply({syllables: word.phonemes, tone: reach.tone}, undefined, -1);
      }
    } else {
      // PickFrom2(4, 8) precedes the busy test. Only a free voice draws the curious action.
      const curious = (random() >> 2) % 2 === 0;
      if (voice.token === -1) {
        requestSound(curious ? curiousSound(random) : 109);
      }
    }
    reach.tone = -1;
  }
  function reachPop(reach) {
    // State 40 pops at 0x55edbd, and a refused pop ends its update (0x55edca). The reach begins at cue 7
    // or in its reach state (0x55eff5-0x55f044). At a completed action short of the grab's end state it pushes
    // the reach again and pops in the same update (0x55f112, 0x55f14a, 0x55f18b).
    const done = popFloor();
    if (done === null) return;
    if (reach.tone >= 0) nameOffer(reach);
    if ((seat.cues & (1 << 7)) || seat.script === reach.reachState) reach.inReach = true;
    // Cue 2 with a second grip queues tone 4 for the following pop (0x55f082-0x55f0e2).
    if (voice && (seat.cues & (1 << 2)) && carried &&
        (carried.dataset.doll !== undefined || SECOND_GRIP.has(carried.dataset.toyKind))) reach.tone = 4;
    if (done && seat.script === reach.grabState) return finishReach(reach, 3);
    if (done) {
      push(reach.group);
      if (voice && percentChance(30)) reach.tone = 0;
      popFloor();
    }
    // In the chair state 40 keeps ball 70 at the seat after each pop (0x55f19f-0x55f2bd).
    if (reach.chair) align();
  }
  function handInToy(toy) {
    // The point of universal ball 7, ball 91, in the toy's draw rectangle, left and top edges included
    // (0x55e7d6-0x55e869).
    const [x, y] = ballPoint("handBall");
    const [left, top, right, bottom] = toy.rect ?? heldRect(toy);
    return x >= left && x < right && y >= top && y < bottom;
  }
  function reachFails(toy, seconds) {
    // Plan 29 fails after more than 10 seconds of 14 updates since it started (0x573796), for a toy more than 400
    // pixels away from draw point to draw point (GetDistanceToSprite1, 0x5737b7), and for one that neither the hand nor
    // the baby holds (0x573b4f-0x573bcb). Flies above 0 exempts bubbles and butterflies from the last two.
    if (seconds > 10) return true;
    if (toy.flies > 0) return false;
    if (scene.dataset?.heldToy !== toy.id && carried !== toy) return true;
    const [bx, by] = drawPoint(drawRect());
    const [tx, ty] = drawPoint(heldRect(toy));
    return Math.round(Math.hypot(tx - bx, ty - by)) > 400;
  }
  // The pick-up and the swat (babyz/toys.md#playing-with-the-toy), where the pose view holds their groups and the
  // page draws them live: the pick-up's group of each of its actions, with the ball the baby holds a toy at and the
  // ball it measures the toy from, whose points the frames carry with the pivot balls', and the swat's groups of
  // actions 422 and 421 with the block of action 422 (frameCommands). The swat reads the point of the hand, which the
  // frames carry where the pose view holds the reach.
  const pick = scripts?.pickUp ?? (chairScripts?.holdBall ? chairScripts : null);
  const picksLive = walksLive && Boolean(scripts?.pickUp) && Boolean(scripts.frames?.["3"]) &&
    [pick.holdBall, pick.measureBall].every(ball => scripts.pivotBalls.includes(ball)) &&
    Object.values(pick.groups).every(liveGroup);
  const swat = scripts?.swat;
  const swatsLive = walksLive && Boolean(swat) && [swat.group, swat.again].every(liveGroup) &&
    Boolean(doc.getElementById("reach-0"));
  function pivotAt(id, ball) {
    // The point of a pivot ball of a frame in the room, at the baby's place.
    const point = pivotPoint(id, ball);
    const [x, y] = translation();
    return point && [x + point[0], y + point[1]];
  }
  function pickUpSprite(toy) {
    // PickUpSprite3 (slot +0x800, VA 0x52c6ba) makes the toy the interactor, keeps the rest of the shown action
    // (ResetStack(0, 5)) and enters state 36, BabyStatePickUpSprite (VA 0x55c443). Its entry looks at the toy
    // (VA 0x55c5c6) and measures the toy's location, its draw point, from universal ball 22, ball 120
    // between the hands: the rounded distance, and for one of at most 200 the baby's turn less the angle from the
    // ball to the toy, an angle of 0x7fff counting as 0. A difference from -90 to -60 with a distance below 50, or
    // from -60 to -30, pushes action 259, one from -30 to -15 action 256, one from -15 to 15 or a distance below 20
    // action 247, one from 15 to 30 action 250 and one from 30 to 60 action 253, the first that holds. Any other toy
    // gets action 3, the sitting action of state 4, with which the step fails. The state's first update runs in the
    // same call (pickUpdate). The page answers false where it cannot play the pick-up, and for a toy whose rectangle
    // lies above the horizon, under which the original waits in state 54 and gives the toy up (walkTarget): the page
    // does not play that state and ends the goal there.
    if (seat?.state !== "floor" || !picksLive) return false;
    interactorToy = toy;
    if (heldRect(toy)[3] < floorAt(walkTarget({toy})[0])) return false;
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    keepRest();
    const hands = pivotAt(shownId(), pick.measureBall);
    const at = drawPoint(heldRect(toy));
    const distance = hands ? Math.round(Math.hypot(at[0] - hands[0], at[1] - hands[1])) : Infinity;
    let action = 3;
    if (distance <= 200) {
      const angle = pointAngle(hands, at);
      const off = normalizeTurn(turn - (angle === 0x7fff ? 0 : angle));
      const within = (low, high) => off >= low && off <= high;
      if ((within(-90, -60) && distance < 50) || within(-60, -30)) action = 259;
      else if (within(-30, -15)) action = 256;
      else if (within(-15, 15) || distance < 20) action = 247;
      else if (within(15, 30)) action = 250;
      else if (within(30, 60)) action = 253;
    }
    if (action === 3) pushPlay(3);
    else push(pick.groups[action]);
    lookAt(toy);
    seat.play = {toy, count: -1, at: -1};
    pickUpdate();
    return true;
  }
  function distanceToHand(rect, [x, y]) {
    // Both the ordinary pickup and the block pickup allow the hand within 20 pixels of the rectangle
    // even when the distance between the hand and the center is greater (0x5d7aac-0x5d7b35).
    if (rect[0] < x + 20 && rect[1] < y + 20 && x - 20 < rect[2] && y - 20 < rect[3]) return 0;
    const [tx, ty] = drawPoint(rect);
    return Math.round(Math.hypot(tx - x, ty - y));
  }
  function attachDistance(toy) {
    // GetShortestAttachDistanceSimulation (slot +0x918, VA 0x58da55) pops the frames that follow, up to the one that
    // carries cue 3, and measures in each the toy's draw point from universal ball 20, ball 119, rounded
    // (GetDistanceFromSpriteToBall, slot +0x498), or 0 for a ball point within 20 pixels of the toy's draw rectangle
    // (IsPointNearRect, VA 0x5d7b45). It answers the first smallest distance and how many frames after the next one
    // it comes, or nothing without a frame. The baby stays in place through an action's frames (moveWithFrame), and
    // the page reads each frame's data at the baby's turn.
    const rect = heldRect(toy);
    let best = null, index = 0;
    for (const entry of seat.queue) {
      if (entry.program || Number(doc.getElementById(entry.id).dataset.cueMask) & (1 << 3)) break;
      doc.dispatchEvent?.(new CustomEvent("babyz-baby-frame", {detail: {place: roomPose, read: entry.id}}));
      const point = pivotAt(entry.id, pick.holdBall);
      if (!point) break;
      const distance = distanceToHand(rect, point);
      if (!best || distance < best.distance) best = {distance, index};
      index++;
    }
    return best;
  }
  function pickUpdate() {
    // State 36's update pops, and a refused pop ends it. A count that runs goes up by one. The pop that reads cue 2
    // measures the frames that follow (attachDistance): a smallest distance of at most 30 starts the count at 0 for
    // that frame. The update in which the count has passed that frame by one, the one that shows it, attaches the toy
    // at universal ball 20 (AttachSprite, slot +0x49c, VA 0x5d7cea): the baby lets go of what it holds
    // (DetachSprites(-1, 666)) and the toy becomes its control sprite, which each update then places on that ball
    // (carryToy). AttachSprite refuses the cursor, a toy of type 31 and one of size 100. The toy the player waves
    // belongs to the Area. SetGrabbing clears the old cursor grip (0x642b58) on a successful pickup.
    // At a percentChance(50) the baby then gets emotion 0 of strength rand2(25, 75) about
    // the toy for rand2(2, 4) seconds. A pop that finds the queue at its
    // end ends the plan's step with status 3 for a baby that holds the toy and with status 4 otherwise.
    //
    // The pop that reads cue 0 attaches a held toy again at universal ball 23, ball 121, when the toy's field 0x3da8
    // is above 0. Ball 121 lies on ball 119, so the page leaves that out.
    const play = seat.play;
    const done = popFloor();
    if (done === null) return;
    const held = inHand(play.toy);
    const there = toyThere(play.toy) && (!held || goals.active().grip?.held);
    if (play.count >= 0) play.count++;
    if (seat.cues & (1 << 2) && there) {
      const found = attachDistance(play.toy);
      if (found && found.distance <= 30) Object.assign(play, {count: 0, at: found.index});
    }
    if (play.count >= 0 && play.count === play.at + 1 && there && Number(play.toy.dataset?.toySize) !== 100) {
      holdPickedToy(play.toy, play.toy, held);
      // State 36 uses the toy after either result of the emotion draw (0x55cb96, 0x55cd8c).
      if (play.toy.id) onFeeding?.("toy-used", {toy: play.toy.id});
    }
    if (!done) return;
    seat.play = null;
    goals.setPlanStepStatus(carried === play.toy ? 3 : 4);
  }
  function takeToy(toy, ball, offered = false) {
    const detail = {toy: toy.id};
    if (offered) detail.offered = true;
    onFeeding?.("toy-baby-hold", detail);
    if (detail.accepted === false) return false;
    carry(toy, ball);
    return true;
  }
  function holdPickedToy(toy, source = toy, offered = false) {
    letGo();
    // State 36 still checks comfort and a want after AttachSprite refuses a butterfly
    // (0x55ca5d–0x55cb96). Without a grip the plan can retry, but the visitor stays in flight.
    if (toy.grabable !== false && !takeToy(toy, undefined, offered)) return;
    if (toy === source) gotToy(toy);
    carryToy();
    if (percentChance(50)) {
      const seconds = rand2(2, 4, random);
      feel(0, rand2(25, 75, random), {seconds, about: source});
    }
  }
  function carryToy() {
    // The held toy follows the baby. In each update BabySprite::RunUpdate calls UpdateShiftSprite (slot +0x17c,
    // VA 0x4d64f7), which gives the control sprite's SetHoldPoint (slot +0x4c) the baby's hold point (slot +0x48): the
    // point of the ball the toy is attached at in the frame shown (ScriptSprite::GetHoldPoint, VA 0x4d5df6).
    // AlpoSprite::SetHoldPoint (VA 0x642436) moves the toy's rectangle so that the toy's own hold point comes to lie
    // there. For a toy drawn from a filmstrip that point is its draw point moved by GetHoldMagic (slot +0x2e8,
    // VA 0x410690) less the middle of the frame bounds (AlpoSprite::GetHoldPoint, VA 0x642140, Filmstrip::GetBounds,
    // VA 0x4aadf7). In filmstrip coordinates the default point (128, 90) lands on the ball. Kitchen Magnets
    // and blocks share the hand's point (300, 300) from intercom.mjs (VA 0x598b90). SetHoldPoint then clips the toy to the playpen
    // (slot +0x2ec, VA 0x64268f), which moves only a sprite whose host is an area, and the held toy's host is the baby.
    //
    // AlignToChrz follows UpdateShiftSprite (0x588394) and puts the doll's hidden ball 18 or the
    // Rattle's ball 0 on the baby's hand (0x67b5b6–0x67b759).
    // BabyStateHeld detaches it on a lift (VA 0x539c4c). The hand or a room change can take it away too.
    if (!carried) return;
    if (!toyThere(carried) || scene.dataset?.heldToy === carried.id) carry(null);
    else if (seat?.state !== "floor" && seat?.state !== "toydrop" && !inChair()) letGo();
    else {
      const point = pivotAt(shownId(), Number(roomPose.dataset.heldBall));
      if (!point) return;
      if (carried.dataset.doll) {
        carried.dispatchEvent(new CustomEvent("babyz-doll-align", {detail: {point, turn, roll}}));
        return;
      }
      if (carried.dataset.rattleModel) {
        // AlignToChrz reads the signed angles of universal ball 7 (91) even when the grip is on
        // another ball. The baby's turn is added only to the first angle (0x67b4e7–0x67b5ab).
        const wrist = doc.getElementById(shownId()).dataset.handAngles;
        if (wrist) {
          const [yaw, rotationYZ, xy] = wrist.split(",").map(Number);
          carried.dispatchEvent(new CustomEvent("babyz-rattle-align", {
            detail: {point, yaw: normalizeTurn(turn + yaw), roll: xy, rotationYZ}
          }));
          return;
        }
      }
      // The Spoon's ball 2 and the Milk Bottle's ball 0 are the grips supplied by the Kitchen.
      if (utensil(carried)) {
        const [hx, hy] = carried.dataset.holdBall.split(",").map(Number);
        carried.setAttribute("transform", `translate(${point[0] - hx} ${point[1] - hy})`);
        return;
      }
      const frame = carried.dataset.drawRect ? null : Array.from(carried.querySelectorAll?.("[data-toy-frame]") ?? [])
        .find(image => image.getAttribute("display") !== "none");
      const rattleGrip = (carried.dataset.rattleModel !== undefined || carried.dataset.toyKind === "rattle") ? frame?.dataset.hold : null;
      if (rattleGrip || (frame && frame.dataset.hold === undefined && carried.dataset.toyKind !== "drum")) {
        const [hx, hy] = (rattleGrip ?? carried.dataset.toyHold)?.split(",").map(Number) ?? [128, 90];
        carried.setAttribute("transform", `translate(${point[0] - hx} ${point[1] - hy})`);
        return;
      }
      const [x, y] = toyTranslation(carried);
      const [mx, my] = drawPoint(heldRect(carried));
      carried.setAttribute("transform", `translate(${x + point[0] - mx} ${y + point[1] - my})`);
    }
  }
  function letGo(base = null) {
    // DetachSprites(-1, 666) leaves the toy where the baby held it with no speed, as the fumble does
    // (babyz/toys.md#reaching-for-the-toy). The toy's own module then lets it fall.
    if (!carried) return;
    const toy = carried;
    carry(null);
    onFeeding?.("toy-baby-drop", base ? {toy: toy.id, base: base.id} : {toy: toy.id});
  }
  function carry(toy, ball = pick?.holdBall) {
    if (toy !== carried && tugging()) {
      carried.dispatchEvent(new CustomEvent("babyz-toy-tug", {detail: {actor, cancel: true}}));
    }
    // The baby's drawing parts at the ball that holds the toy (data-held-ball, web/babyz/live-models.mjs), and the toy
    // shows between the parts (drawParts). Its own drawing then only takes the hand.
    carried?.ownerSVGElement?.removeAttribute("opacity");
    carried = toy;
    if (toy) roomPose.dataset.heldBall = String(ball);
    else {
      delete roomPose.dataset.heldBall;
      drawParts();
    }
  }
  // The play with a held toy, its drop and its throw (babyz/toys.md#playing-with-the-toy), where the pose view holds
  // their groups and metascripts and the page draws the groups live: the drop's actions in the order
  // BabyStateDropSprite draws from, each with its group.
  const hold = scripts?.hold;
  const holdsLive = picksLive && Boolean(hold) && [53, 289, 65].every(action => scripts.actions[action]) &&
    [36, 56, 58, 262, 591, 602, 392].every(action => scripts.frames[action] && liveGroup(scripts.frames[action])) &&
    Object.values(hold.drop.groups).every(liveGroup) &&
    ["hold-17-7-", "hold-18-7-", "hold-19-7-", "hold-20-7-", "hold-21-7-", "hold-7-9-", "hold-9-7-", "hold-9-12-",
     "hold-12-9-", "hold-9-14-", "hold-14-9-", "hold-7-59-", "hold-59-7-", "hold-7-4-", "hold-9-2-"].every(liveGroup);
  const carryLive = holdsLive && spins[584] && scripts.frames[384] &&
    ["carry-7-31-", "carry-31-7-", scripts.frames[384], spins[584].group].every(liveGroup);
  const grabsLive = holdsLive && ["grab-", "grab-35-3-", "grab-35-7-", "grab-35-9-", "grab-35-30-"].every(liveGroup);
  const pickupRows = [552, 553, 554, 556, 557, 558], dropRows = [559, 560, 561, 563, 564, 565];
  const blocksLive = grabsLive && [618, 619, 620].every(action => scripts.actions[action]) &&
    [268, 281, 551, ...pickupRows, ...dropRows].every(action => scripts.frames[action] && liveGroup(scripts.frames[action]));
  const bucketLive = blocksLive && [627, 643].every(action => scripts.frames[action] && liveGroup(scripts.frames[action]));
  function fumblesOffer(toy) {
    // ShouldWeFumbleGrasp (0x44a0c8) reads skill 3. Keep the fresh baby's fumble when the page lacks the grab
    // or the following play, including the block's goal 21.
    if (seat.state === "floor" && (!grabsLive || (!blocksLive && toy.dataset?.toyKind === "block"))) return true;
    return fumblesGrasp();
  }
  function fumblesGrasp() {
    const stage = baby.development[3];
    if (stage === 0) return true;
    if (stage <= 3) return percentChance(50);
    return stage <= 6 && percentChance(20);
  }
  function baseMoved({base, point}) {
    if (!base) return false;
    return !toyThere(base) || scene.dataset?.heldToy === base.id ||
      drawPoint(heldRect(base)).some((value, index) => value !== point[index]);
  }
  function blockPoints() {
    // GetXPointForBlockTowerPosition (0x5bfa4c). Universal ball 16 supplies x, the baby's bottom supplies y.
    const x = pivotAt(shownId(), 4)[0] + (turn > 0 ? -60 : 50), bottom = drawRect()[3];
    return (turn > 0 ? [18, 42, 63, 100, 118, 139] : [17, 40, 62, 97, 116, 138]).map(dy => [x, bottom - dy]);
  }
  function nextBlockAction(play) {
    // ChooseNextPlayBlockScript (0x5bfdb6). Actions 552 and 559 name the whole family
    // of pickup and drop scripts. States 35 and 6 choose the actual script from the row.
    if (seat.script !== 9 && corePose() !== 1) {
      look("user");
      return carried ? 36 : 1;
    }
    const offered = seat.offered;
    if (play.action !== -1 && toyConcept(offered) === 96 && percentChance(90) && (carried || percentChance(50))) {
      lookAt(offered);
      return carried ? 618 : 619;
    }
    const tower = play.tower;
    if (tower.bucket) {
      // Forget a bucket moved more than 20 pixels between choices (0x5c0033, 0x5c023f).
      const [bx, by] = tower.bucketPoint;
      const point = toyThere(tower.bucket) && drawPoint(heldRect(tower.bucket));
      if (!point || Math.round(Math.hypot(point[0] - bx, point[1] - by)) > 20) tower.bucket = null;
    }
    // The next choice notices a block that has slipped off the stack since the drop (0x5c0317-0x5c0507).
    if (play.placed) {
      const {toy, point} = play.placed;
      play.placed = null;
      if (toyThere(toy) && drawPoint(heldRect(toy)).some((value, index) => value !== point[index])) {
        lookAt(toy);
        return carried ? 618 : 619;
      }
    }
    const points = blockPoints();
    play.row = 0;
    let action = carried ? 618 : 619;
    if (play.action !== -1) {
      const {base, bucket} = tower;
      const detail = {base, top: base, x: drawPoint(drawRect())[0]};
      if (base) scene.dispatchEvent?.(new CustomEvent("babyz-block-top", {detail}));
      const [x, y] = detail.top ? drawPoint(heldRect(detail.top)) : [];
      const row = points.findIndex(([px, py]) => Math.abs(x - px) <= 15 && Math.abs(y - py) <= 10);
      if (row < 0) {
        if (carried) action = percentChance(90) ? 559 : 392;
        else if (bucket && !fumblesGrasp()) return turn > 0 ? 643 : 627;
        else if (base || percentChance(90)) return null;
      } else if (carried) {
        // HighestWeCanBuild (0x5c0d71) reads skill 3.
        const stage = baby.development[3];
        const height = stage <= 1 ? 2 : stage <= 4 ? 3 : 6;
        if (row + 1 >= height) return null;
        play.row = row + 1;
        if (!percentChance(90)) action = 392;
        else if (percentChance(75)) action = 559;
      } else {
        play.row = row;
        if (percentChance(20) && play.action !== 559 && !fumblesOffer(detail.top)) {
          play.top = detail.top;
          action = 552;
        } else if (row === 5 || (percentChance(25) && play.action !== 559)) action = 620;
        else if (bucket) {
          if (percentChance(75) && !fumblesGrasp()) return turn > 0 ? 643 : 627;
        } else if (percentChance(play.action === 559 ? 50 : 90)) return null;
      }
    }
    look("point", {at: points[play.row]});
    return action;
  }
  function blockPaw() {
    // Universal ball 8, ball 59, is the third of the four paw points.
    const point = doc.getElementById(shownId()).dataset.paws?.split(" ")[2];
    const [x, y] = translation();
    if (!point) return null;
    const [px, py] = point.split(",").map(Number);
    return [x + px, y + py];
  }
  function playBlocks(tower, action = -1) {
    endLocomotion();
    Object.assign(seat, {reach: null, look: null, play: {tower, action}});
    keepRest();
    blockUpdate();
  }
  function blockUpdate() {
    // State 38 (0x5bd843) keeps the paw planted across the play and states 35 and 6. Action 620
    // may slide it horizontally, then the new position becomes the anchor (0x5bdeb2-0x5bdeef).
    const play = seat.play, {tower} = play;
    if (baseMoved(tower) || Math.abs(turn) <= 55 || Math.abs(turn) >= 65) {
      seat.play = null;
      goals.setPlanStepStatus(4);
      return;
    }
    if (!tower.anchor && (seat.script === 9 || corePose() === 1)) tower.anchor = blockPaw();
    const done = popFloor();
    if (done === null) return;
    const paw = blockPaw();
    if (paw && tower.anchor) {
      const [x, y] = translation();
      const dx = play.action === 620 ? 0 : tower.anchor[0] - paw[0];
      roomPose.setAttribute("transform", `translate(${x + dx} ${y + tower.anchor[1] - paw[1]})`);
      if (play.action === 620 && done) tower.anchor[0] = paw[0];
    }
    if (carried && (!toyThere(carried) || scene.dataset?.heldToy === carried.id)) carry(null);
    const bucketReach = play.action === 627 || play.action === 643;
    if (bucketReach && !carried && seat.cues & (1 << 2) && toyThere(tower.bucket) &&
        scene.dataset.heldToy !== tower.bucket.id) {
      // State 35 creates a fresh block for the hand instead of taking the player's next block (0x5be394).
      const detail = {block: null};
      tower.bucket.dispatchEvent(new CustomEvent("babyz-bucket-reach", {detail}));
      if (detail.block && takeToy(detail.block)) carryToy();
    } else if (play.action === 559 && carried && seat.cues & (1 << 3)) {
      // The cue lets go at the last held point, slightly farther from the baby and above a stack.
      const toy = carried, [x, y] = toyTranslation(toy);
      const dx = turn > 0 ? rand2(-8, -5, random) : rand2(5, 8, random);
      toy.setAttribute("transform", `translate(${x + dx} ${y - (play.row ? 5 : 0)})`);
      letGo(tower.base);
      const point = drawPoint(heldRect(toy));
      if (!tower.base) Object.assign(tower, {base: toy, point});
      else if (toy.dataset.blockStructure === "member") play.placed = {toy, point};
    } else if (play.action === 552 && seat.cues & (1 << 2)) {
      const toy = play.top;
      if (toyThere(toy) && scene.dataset?.heldToy !== toy.id &&
          distanceToHand(heldRect(toy), pivotAt(shownId(), pick.holdBall)) <= 30) {
        if (takeToy(toy) && toy === tower.base) tower.base = null;
      }
    }
    if (!done) return;
    if (bucketReach && !carried) {
      seat.play = null;
      goals.setPlanStepStatus(4);
      return;
    }
    play.action = nextBlockAction(play);
    if (play.action === null) {
      seat.play = null;
      goals.setPlanStepStatus(3);
    } else if (play.action === 392) throwHeld(null, tower);
    else {
      pushPlay(play.action === 559 ? dropRows[play.row] : play.action === 552 ? pickupRows[play.row] : play.action);
      blockUpdate();
    }
  }
  function projectPoint(angle, length) {
    // ProjectPoint (VA 0x4f8da1) of the origin: x back by the angle's sine and y on by its cosine, each from a table
    // in 256ths, times the length, divided by 256 toward zero. The angle counts 256ths of a turn.
    const turned = angle * Math.PI / 128;
    return [0 - Math.trunc(Math.round(256 * Math.sin(turned)) * length / 256),
            Math.trunc(Math.round(256 * Math.cos(turned)) * length / 256)];
  }
  function scriptPop() {
    // State 31's pop (BabyStateMetascript, VA 0x5396d3), which its entry makes too. The pop that reads cue 3 while
    // the baby holds a sprite lets it go (DetachSprites(-1, 666)) and gives it a velocity (SetVelocity, slot +0x374):
    // ProjectPoint of rand2(96, 128), negative for a turn below 1, by a length of 100, which throws the toy up and to
    // a side. Action 602, with which a script of action 52 ends, carries that cue. The state then looks at the toy
    // (VA 0x539b79). Cue 4 looks at the interactor unless the baby holds it, as it does in plan 27, for which the page
    // gives playScript none. Cue 5 looks at PlayScript3's third argument, the partner in plans 12, 2 and 41.
    // Cue 6 acts only while byte 0x760e is set, which only the crib's state sets.
    const done = popFloor();
    const {interactor} = seat;
    if (done !== null && seat.cues & (1 << 4) && interactor) look("follow", {at: () => interactor});
    if (done !== null && seat.cues & (1 << 5)) {
      const goal = goals.active();
      if (goal.id === 10) lookAt(goal.sprite);
      else if (goal.id === 2 || (goal.id === 37 && goal.action)) lookAt(goal.peer);
    }
    if (done !== null && seat.cues & (1 << 3) && carried) {
      const toy = carried;
      letGo();
      const [dx, dy] = projectPoint(rand2(96, 128, random) * (turn < 1 ? -1 : 1), 100);
      onFeeding?.("toy-swat", {toy: toy.id, dx, dy});
      lookAt(toy);
    }
    return done;
  }
  function dropSprite(all = true) {
    // DropSprite1 (slot +0x7c8, VA 0x52bda3) keeps the rest of the shown action (ResetStack(0, 5)) and enters state
    // 15, BabyStateDropSprite (VA 0x55db47). Its entry pushes PickFrom5(69, 37, 263, 588, 589) while byte 0x760c is
    // set, as plan 8 sets it (`all`), and PickFrom2(37, 588) otherwise, as plan 2 clears it (0x55db7f-0x55dbcd), each
    // drawing (rand() >> 2) modulo its count. Its first update runs in the same call (dropUpdate). The page answers
    // false where it cannot play the drop and for a baby that holds nothing, which the original's state plays the
    // action for too.
    if (seat?.state !== "floor" || !holdsLive || !carried) return false;
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    keepRest();
    const actions = all ? hold.drop.actions : [37, 588];
    push(hold.drop.groups[actions[(random() >> 2) % actions.length]]);
    seat.play = {toy: carried, drop: true};
    dropUpdate();
    return true;
  }
  function dropUpdate() {
    // State 15's update pops, and a refused pop ends it. The pop that reads cue 2 attaches the interactor again at
    // universal ball 20 for a baby that holds a sprite, which leaves the toy where it is. The pop that reads cue 6
    // uses the held toy (SetUsed(0), slot +0x354), for which the page sends babyz-toy-used with the toy's id. The pop
    // that reads cue 3 lets the toy go with no speed (DetachSprites(-1, 666)). A pop that finds the queue at its end
    // ends the plan's step with status 3, and the state's exit lets go of a toy still held, which the page does there
    // (and in endLocomotion for a drop that another state ends).
    const done = popFloor();
    if (done === null) return;
    if (seat.cues & (1 << 6) && carried) onFeeding?.("toy-used", {toy: carried.id});
    if (seat.cues & (1 << 3)) letGo();
    if (!done) return;
    seat.play = null;
    letGo();
    goals.setPlanStepStatus(3);
  }
  function findThrowTarget() {
    return carried ? aimAtBaby(false)?.pose ?? null : null;
  }
  function aimAtBaby(portion) {
    // FindABabyOrWallToThrowAt picks universal ball 1 (head) or 16 (belly) for each other baby.
    // The chair passes false at 0x5c68e8, so each qualifying ball needs one more 50 percent draw.
    // Each success replaces the target before the loop continues (0x5cbb18–0x5cc213).
    const [x] = drawPoint(drawRect());
    let target = null;
    for (const pose of [...hands.keys()].sort((a, b) => drawLevel(a) - drawLevel(b))) {
      if (pose === roomPose || !inView(pose)) continue;
      const point = hands.get(pose).throwBall(percentChance(50) ? 63 : 4);
      if (point && (turn > -15 && point[0] < x - 100 || turn < 15 && point[0] > x + 100) &&
          (!portion || percentChance(50))) target = {pose, point};
    }
    return target;
  }
  function throwPoint(target) {
    // The turn and the throw both read the current draw point, not the ball chosen during the search.
    if (target === "hand") return handPoint();
    const other = hands.get(target);
    return other && inView(target) ? drawPoint(other.peer()) : null;
  }
  function throwHeld(target, tower = null) {
    // ThrowHeldSpriteAtSprite1 (slot +0x834, VA 0x52d381) makes the held sprite the interactor and the target,
    // the cursor, a playmate or none, the sprite to throw at (fields 0x540c and 0x541c), keeps the rest of the shown
    // action (ResetStack(0, 5), 0x52d50e-0x52d51a) and enters state 48, BabyStateThrowSpriteAtSprite (VA 0x55f31b,
    // 0x52d520-0x52d525). Its entry pushes action 392, the throw, and action 1, the sitting action, and clears bytes
    // 0x7568 and 0x760c (0x55f363-0x55f393). Its first update runs in the same call (throwUpdate). The page answers
    // false where it cannot play the throw and for a baby that holds nothing.
    if (seat?.state !== "floor" || !holdsLive || !carried) return false;
    interactorToy = carried;
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    keepRest();
    pushPlay(392);
    pushPlay(1);
    turnedBack = false;
    baby.throwHit = false;
    seat.play = {toy: carried, throw: true, target, tower};
    throwUpdate();
    return true;
  }
  function throwUpdate() {
    // State 48's update pops, and a refused pop ends it (0x55f3c5-0x55f3e0). While byte 0x7568 is clear, a baby that
    // holds nothing ends the plan's step with status 4 (0x55f3e5-0x55f429), and the pop that reads cue 3 lets the toy
    // go (DetachSprites(-1, 666)), throws it (ThrowSprite with -666, slot +0x618, throwSprite) and sets the byte
    // (0x55f42e-0x55f476). A pop that finds the queue at its end lets go of a toy still held and ends the step with
    // status 4, and otherwise with status 3 (0x55f5fb-0x55f647). Byte 0x51dc, which a thrown toy sets on its thrower
    // when it hits another baby (AlpoSprite::HandleBabyCollisions, 0x64980b), sets byte 0x760c in each update
    // (0x55f3ac-0x55f3be). Goal 21 returns to state 38 after the throw (0x55f5e2-0x55f5f9).
    const play = seat.play;
    const done = popFloor();
    if (done === null) return;
    if (!turnedBack) {
      if (!carried) {
        seat.play = null;
        goals.setPlanStepStatus(4);
        return;
      }
      if (seat.cues & (1 << 3)) {
        throwSprite(carried, play.target);
        turnedBack = true;
      }
    }
    if (!done) return;
    // At the end of the throw, state 48 may look at the player and ask for "accident".
    // Both branches push 679 and pop it at once (0x55f4c5–0x55f658). The directed
    // throw plan still needs the hit after this reaction.
    if (baby.throwHit && !play.reacted && actions[679]) {
      play.reacted = true;
      if (percentChance(75)) {
        look("user");
        if (voice) {
          const token = askToken(37);
          reply({syllables: token.syllables, tone: 0}, token.actions[0]);
        }
      }
      pushPlay(679);
      popFloor();
      return;
    }
    seat.play = null;
    if (!carried) {
      if (play.tower) playBlocks(play.tower, 392);
      else goals.setPlanStepStatus(3);
      return;
    }
    letGo();
    goals.setPlanStepStatus(4);
  }
  function throwSprite(toy, target, angle) {
    // BabySprite::ThrowSprite (VA 0x55fcdf) with -666, which state 48 calls after DetachSprites(-1, 666). It notes
    // whether the baby is turned above -15 and whether below 15 (GetSpriteRotation1, slot +0x47c, 0x55fd07-0x55fd3b). A
    // target other than none (field 0x541c) that lies on the side the baby faces, its draw point left of the baby's for
    // a baby turned above -15 or right of it for one turned below 15, starts the flight of a toy of kind 6, adjective
    // 0, as every toy of the rooms is (0x55fd3e-0x55fe20), from the toy's draw point to the target's (fly): the count
    // of its updates is the distance between them, rounded, divided by 50 and at least 2 (0x55fe26-0x55ffb8). The baby
    // then looks at the target (LookAtSprite1, slot +0x7f4, 0x5601fb), the toy's physics stops (SetPhysical(0), slot
    // +0x200, 0x56020b), and the toy keeps the baby and counts for its collisions with other babies
    // (0x560211-0x560331). The flag ThrowSprite tests next is only ever cleared (0x55fcee, 0x560337), so every throw
    // gives the toy a velocity (SetVelocity, slot +0x374, 0x5603c9): ProjectPoint (VA 0x4f8da1) of rand2(96, 128),
    // negative for a baby turned -15 or below, by a length of rand2(60, 100), which throws the toy up and to the left,
    // or up and to the right for such a baby. A last rand2(4, 15) goes to the toy's count (0x5603cf-0x5603de), and the
    // baby's head tracks the toy (SetHeadTracking, slot +0x13c, 0x5603e4-0x560409), which the page shows as its look at
    // the toy (lookAt). A toy in flight takes the velocity when its flight ends: SetDrawPoint and SetPhysical leave the
    // speed and the heading that SetVelocity stores alone (VA 0x641faa-0x641fdd, 0x40e78d, 0x6432bf, 0x6432fd).
    const at = throwPoint(target);
    const [x] = drawPoint(drawRect());
    const aimed = Boolean(at) && (turn > -15 && x > at[0] || turn < 15 && x < at[0]);
    carry(null);
    if (aimed) startFlight(toy, at);
    else if (toy.dataset.toyKind !== "food-blob") onFeeding?.("toy-baby-drop", {toy: toy.id});
    // State 18 supplies its own angle (0x560356-0x56035f). The speed and flight rules still apply.
    const velocity = projectPoint(angle ?? rand2(96, 128, random) * (turn > -15 ? 1 : -1), rand2(60, 100, random));
    const delay = rand2(4, 15, random);
    if (aimed) flight.velocity = velocity;
    // A food serving starts moving on release. It has no second swat handler.
    else if (toy.dataset.toyKind === "food-blob") {
      onFeeding?.("toy-baby-drop", {toy: toy.id, dx: velocity[0], dy: velocity[1], delay});
    }
    else onFeeding?.("toy-swat", {toy: toy.id, dx: velocity[0], dy: velocity[1]});
    lookAt(toy);
  }
  function startFlight(toy, to, wall = false) {
    // The chair uses the same arc as ThrowSprite but skips SetVelocity (0x5c695b).
    const from = drawPoint(heldRect(toy));
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const count = Math.max(Math.trunc(Math.round(Math.sqrt(dx * dx + dy * dy)) / 50), 2);
    flight = {toy, from, to, count, done: 0, velocity: [0, 0], wall};
  }
  function fly() {
    // HandleMiscEnvironment (VA 0x5564a8) moves a toy in flight in each of the baby's updates (0x5575ff-0x557a33): the
    // count of updates rises, and its share p of the flight's count puts the toy's draw point that share of the way
    // from its start to the target, each coordinate truncated, and lifts it by 60 times (0.5 - |0.5 - p|) times 2,
    // truncated (SetDrawPoint, slot +0x44, 0x5577bd). The last update ends the flight and marks the toy, whose next
    // update resumes physics (SetPhysical(1) at 0x649431). The page makes the collision check before
    // starting the free motion and ends the flight of a toy that left the room or that the hand took.
    if (!flight) return;
    const {toy, from: [fromX, fromY], to: [toX, toY], count} = flight;
    if (!toyThere(toy) || scene.dataset?.heldToy === toy.id) {
      flight = null;
      return;
    }
    const p = ++flight.done / count;
    const x = fromX + Math.trunc((toX - fromX) * p);
    const y = fromY + Math.trunc((toY - fromY) * p) - Math.trunc((0.5 - Math.abs(0.5 - p)) * 2 * 60);
    const [tx, ty] = toyTranslation(toy), [mx, my] = drawPoint(heldRect(toy));
    toy.setAttribute("transform", `translate(${tx + x - mx} ${ty + y - my})`);
    if (flight.done >= count) landFlight();
  }
  function hitByThrow(thrower, toy = null) {
    // Both collision handlers record the thrower on the baby hit and a hit on the thrower
    // (0x649695, 0x64980b, 0x626bc6, 0x626ce9). The Kitchen handles the food blob itself.
    hands.get(thrower).baby.throwHit = true;
    if (inChair() || seat?.play?.fight) seat.splashedBy = thrower;
    else if (onFloorOrPillow(seat) && actions[672]) seat.hit = {thrower, toy};
  }
  function reactToThrow(toy, thrower) {
    // Plan 41 step 36. DetachSprites(50, 666) gives the held toy a random angle (0x5d8238–0x5d82df).
    stopFloorFeeding();
    if (carried) {
      const id = carried.id;
      carry(null);
      const [dx, dy] = projectPoint(rand2(-128, 127, random), 50);
      onFeeding?.("toy-baby-drop", {toy: id, dx, dy});
    }
    // The anger outlasts the plan. A food splash alone can leave the baby upright (0x57935e–0x57960c).
    const seconds = rand2(3, 10, random);
    feel(2, rand2(1, 75, random), {seconds});
    if (toy || percentChance(50)) {
      seat.queue.length = 0;
      seat.suppress = true;
      look("forward");
      playScript(672);
    } else {
      lookAt(thrower);
      playScript(corePose());
    }
  }
  function rebound(toy, velocity) {
    // AlpoSprite::HandleBabyCollisions checks the toy centre once at the end of the flight.
    // The first other baby it hits replaces the velocity before DoPhysics (0x649519–0x649646).
    const [x, y] = drawPoint(heldRect(toy));
    for (const pose of [...hands.keys()].sort((a, b) => drawLevel(a) - drawLevel(b))) {
      if (pose === roomPose || !inView(pose)) continue;
      const other = hands.get(pose);
      const [l, t, r, b] = other.peer();
      if (x < l || x >= r || y < t || y >= b) continue;
      other.hitByThrow(roomPose, toy);
      return projectPoint(rand2(105, 128, random) * (percentChance(50) ? 1 : -1), 40);
    }
    return velocity;
  }
  function landFlight() {
    const {toy, velocity, done, count, wall} = flight;
    flight = null;
    // ResetCharacter restores physics without setting the collision flag on an interrupted flight.
    const arrived = done >= count;
    if (toy.dataset.toyKind === "food-blob") {
      // ThrowSprite gives the portion three collision checks from the end of the flight (0x560319–0x560331).
      const [dx, dy] = velocity;
      // The wall branch leaves the serving's thrower unset (0x5cc744–0x5cc881).
      onFeeding?.("toy-baby-drop", {toy: toy.id, dx, dy, aimed: arrived, thrower: wall ? undefined : roomPose.ownerSVGElement});
      return;
    }
    const [dx, dy] = arrived ? rebound(toy, velocity) : velocity;
    onFeeding?.("toy-baby-drop", {toy: toy.id});
    onFeeding?.("toy-swat", {toy: toy.id, dx, dy});
  }
  function watchSprite(sprite, action = corePose()) {
    // WaitAndWatchSprite2 (slot +0x840, VA 0x52d57e) with the cursor, a playmate, the thrown or brought toy,
    // the Medicine Dropper or the Record Player, and an action, the sitting action of the script state (corePose) or
    // the suckle plan's action 2: the baby's head tracks the sprite (SetHeadTracking, slot +0x13c, 0x52d5d7), which the
    // page shows as its look at the toy (lookAt) or at the Record Player's draw point, the action goes to field 0x5420
    // and the sprite becomes the interactor (0x52d5dd-0x52d749). It keeps the rest of the shown action (ResetStack(0,
    // 5)) and enters state 31, whose entry pushes that action (0x52d74c-0x52d763, 0x539739), and the state ends the
    // plan's step with status 3 when the action has played (playScript). For the cursor the baby looks at the player
    // instead at a percentChance(90) (0x52d58a-0x52d5b3). A partner can leave before a repeated watch.
    if (!sprite) {
      playScript(action);
      interactorToy = null;
    } else if (sprite === "hand") {
      if (percentChance(90)) look("user");
      else lookAtTarget({hand: true});
      playScript(action, handPoint());
      interactorToy = null;
    } else if (hands.has(sprite) && !inView(sprite)) return false;
    // The Record Player and the sprites the baby chases carry their own draw rectangles.
    else if (sprite.rect) {
      lookAtTarget({sprite});
      playScript(action, drawPoint(sprite.rect));
    } else {
      lookAt(sprite);
      playScript(action);
      interactorToy = sprite;
    }
    baby.action = action;
  }
  function swatSprite(toy) {
    // SwatSprite1 (slot +0x830, VA 0x52d2a5) makes the toy the interactor, keeps the rest of the shown action
    // (ResetStack(0, 5)) and enters state 47, BabyStateSwatSprite (VA 0x55f9d6), whose entry pushes action 422 and
    // whose first update runs in the same call (swatUpdate). The page answers false where it cannot play the swat.
    if (seat?.state !== "floor" || !swatsLive) return false;
    interactorToy = toy;
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    keepRest();
    push(swat.group);
    seat.play = {toy, swat: true};
    swatUpdate();
    return true;
  }
  function swatUpdate() {
    // State 47's update pops, and a refused pop ends it. The pop that reads cue 6 tests the point of universal ball 7,
    // ball 91, against the toy's draw rectangle widened by 20 pixels on its left and right and by 10 on its top and
    // bottom, left and top edges included. A hand inside it draws a percent, and below 90 the toy, unless it is
    // rooted, gets a velocity (SetVelocity, slot +0x374): ProjectPoint (VA 0x4f8da1) of the baby's turn less
    // (rand() >> 2) % 50, folded, by a length of 100 less half the toy's size, which moves x back by the angle's sine
    // and y on by its cosine, each in 256ths, times the length over 256 and truncated. The hit uses the toy
    // (SetUsed at 0x55fc80) even when rooted (0x55fb93), after the push when it moves.
    // A pop that finds the queue at its end pushes action 421 at a percent draw below 50 and action 422
    // otherwise, and pops again. The state does not end the plan's step: plan 38 ends by its seconds.
    const play = seat.play;
    const done = popFloor();
    if (done === null) return;
    // An offer has priority 99. A wave or a matching toy at 98 permits a swat only during that grip.
    const held = inHand(play.toy);
    const offered = held && (goals.active().grip?.held || (goals.active().priority === 99 && toySize(play.toy) === 100));
    if (seat.cues & (1 << 6) && toyThere(play.toy) && (!held || offered)) {
      const [x, y] = ballPoint("handBall");
      const [left, top, right, bottom] = heldRect(play.toy);
      if (x >= left - 20 && x < right + 20 && y >= top - 10 && y < bottom + 10 && percentChance(90)) {
        if (rootedToy(play.toy)) onFeeding?.("toy-used", {toy: play.toy.id, room: true});
        else {
          const angle = normalizeTurn(turn - (random() >> 2) % 50);
          // The butterfly flies under its own power. Its SetUsed returns immediately (Flowers RVA 0x12e0).
          if (!play.toy.nonGrabbableFlyingSprite) {
            const [dx, dy] = projectPoint(angle, 100 - Math.trunc(toySize(play.toy) / 2));
            onFeeding?.("toy-swat", {toy: play.toy.id, dx, dy, use: true, ...(offered && {offered})});
          }
        }
      }
    }
    if (!done) return;
    push(percentChance(50) ? swat.again : swat.group);
    popFloor();
  }
  // PictureBook1 keeps the rest of the shown action, sets the interactor and enters state 37
  // (0x52c852-0x52c923). See babyz/autonomous-play.md#reading-a-picture-book.
  const readsBooks = walksLive && [401, 675, 676].every(action => scripts.actions[action]) &&
    scripts.variants?.[504]?.every(liveGroup);
  function readBook(toy) {
    interactorToy = toy;
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    keepRest();
    pushPlay(2);
    const pages = toy.dataset.bookLessons && JSON.parse(toy.dataset.bookLessons);
    seat.play = {toy, book: {pages, page: toy.dataset.pictureBook, sinceTurn: 0, quiet: 0, side: 2, look: true}};
    bookUpdate();
  }
  function bookPage({toy, book}) {
    return book.pages?.[Number(toy.dataset.pictureBook) - 1];
  }
  function bookReply(page) {
    // The tone draw precedes the check for an available voice, even for a counting action.
    const tone = [1, 0, 4, 4][(random() >> 2) % 4];
    if (page.reaction && voice.token === -1) {
      [voice.token, ...voice.remaining] = askToken(page.reaction, tone).actions;
      voice.drama = 1;
    } else if (page.count && scripts.actions[478]) {
      keepRest();
      for (let i = 0; i < page.count; i++) pushPlay(478);
    }
  }
  function bookSound(actions) {
    const sound = actions[(random() >> 2) % actions.length];
    requestSound(sound);
  }
  function bookUpdate() {
    const {toy, book} = seat.play, page = bookPage(seat.play);
    book.quiet++;
    book.sinceTurn++;
    // The picture comes from the current spread even on the update that resets its timer below.
    if ((book.sinceTurn < 56 && percentChance(3)) || percentChance(2)) {
      if (book.sinceTurn >= 14 && page?.reaction && topicWord(voice?.words, page.reaction, 50)) bookReply(page);
      else if (percentChance(50)) bookSound([22, 22, 25, 111]);
    } else if (activeTicks() - voice?.recognizedAt < 14 && percentChance(10)) {
      bookSound([22, 25]);
    }
    // A turn can queue a reaction while fewer than ten entries remain (0x5bcd82-0x5bcdcf).
    if (book.page !== toy.dataset.pictureBook) {
      book.page = toy.dataset.pictureBook;
      book.sinceTurn = 0;
      if (seat.queue.length < 10) pushPlay((random() >> 2) % 2 ? 401 : 675);
    }
    // A fresh word counts once. Practice the word heard, then answer with the picture's own word
    // or the Number Book's claps (0x5bcdfb–0x5bd0bf). A letter can prompt a reply without a talk ID.
    const phrase = voice?.recognized;
    if (!book.reacted && phrase) {
      book.quiet = 0;
      if (page?.concepts.includes(phrase.concept)) {
        if (Number.isInteger(phrase.id)) {
          const changes = practiceWord(phrase, baby.development[1]);
          if (changes.length) onFeeding?.("word-strength", {changes});
        }
        bookReply(page);
        book.reacted = true;
      }
    }
    // After looking at the player choose either picture. Otherwise switch sides or look up (0x5bd208).
    if (book.look) {
      book.side = book.side === 2 ? Number(!percentChance(50)) : percentChance(25) ? 2 : 1 - book.side;
      if (book.side === 2) look("user");
      else {
        const [x, y] = drawPoint(heldRect(toy));
        lookAtTarget({point: [x + (book.side ? 50 : -50), y]});
      }
    }
    book.look = percentChance(1);
    if (!popFloor()) return;
    // Finish only after 210 updates on this spread and 420 quiet updates (0x5bd401–0x5bd465).
    if (book.sinceTurn > 210 && book.quiet > 420 && percentChance(25)) {
      seat.play = null;
      goals.setPlanStepStatus(3);
      return;
    }
    pushPlay((book.reacted && percentChance(50)) || percentChance(10) ? 401 : 2);
    book.reacted = false;
    popFloor();
  }
  function dockToDrum(toy) {
    // State 5 queues action 539. Its alignment command brings universal ball 24
    // to the drum's draw point (0x6067b4-0x60685b).
    const dock = scripts?.drum;
    if (seat?.state !== "floor" || !dock?.ball || !toyThere(toy) || scene.dataset?.heldToy === toy.id) return false;
    interactorToy = toy;
    endLocomotion();
    keepRest();
    const at = drawPoint(heldRect(toy));
    const angle = pointAngle(drawPoint(drawRect()), at);
    rotation.target = angle === 0x7fff ? turn : angle;
    push("drum-dock-", null, {aim: [dock.align, -1], pivot: [-1]});
    seat.play = {toy, docking: at};
    drumApproach();
    return true;
  }
  function drumApproach() {
    const {toy, docking} = seat.play;
    if (!toyThere(toy) || scene.dataset?.heldToy === toy.id) {
      rotation.target = null;
      seat.play = null;
      goals.setPlanStepStatus(4);
      return;
    }
    const done = popFloor();
    if (done === null) return;
    if (shownId().startsWith("drum-dock-") && rotation.on) {
      const point = pivotPoint(shownId(), scripts.drum.ball);
      if (point) roomPose.setAttribute("transform", `translate(${docking[0] - point[0]} ${docking[1] - point[1]})`);
    }
    if (!done) return;
    rotation.target = null;
    seat.play = null;
    goals.setPlanStepStatus(3);
  }
  function musicPartner(toy) {
    for (const [pose, other] of hands) {
      if (pose === roomPose || !other.playingInstrument(toy)) continue;
      const playing = () => playmateOnFloor(pose) && other.playingInstrument(toy) && inView(toy) &&
        (other.holding(toy) || toyThere(toy));
      if (playing()) return {
        playing, holder: () => other.holding(toy) ? pose : null,
        get rect() { return playing() ? heldRect(toy) : null; },
      };
    }
  }
  function chooseInstrument(sprite) {
    // GetMusicalInstrumentNearby (0x593719–0x5937f9) draws from the area's noisy toys, including
    // the same instrument. A Drum attached to a baby lives on that baby's host (0x5d8108).
    if (baby.development[2] !== 7 || !musicPartner(sprite.toy) || !percentChance(90)) return sprite;
    const choices = shownToys().filter(toy => toy !== carried &&
      (toy.dataset.toyKind === "drum" || toy.dataset.toyKind === "floor-piano"))
      .map(toy => toy === sprite.toy ? sprite : toySprite(toy)).filter(item => item.noisy > 0);
    return choices.length ? choices[rand2(0, choices.length - 1, random)] : sprite;
  }
  function drumStrike() {
    return rand2(0, 1, random) ? 530 : 528;
  }
  function playMusic(toy, partner = null) {
    // Skill 2 starts with listening, a single strike, a solo phrase or clapping alongside another baby
    // (0x605958-0x605a69, babyz/autonomous-play.md#playing-music).
    if (seat?.state !== "floor" || !playsMusic || (!partner && (!toyThere(toy) || scene.dataset?.heldToy === toy.id))) return false;
    const drum = toy?.dataset.toyKind === "drum";
    interactorToy = toy;
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    keepRest();
    goals.free.talk = false;
    const sing = percentChance(25);
    if (drum) {
      letGo();
      if (!takeToy(toy, scripts.drum.ball)) return false;
      carryToy();
    }
    const stage = partner || drum || (scripts.frames[505] && scripts.actions[545]) ? baby.development[2] ?? 0 : 0;
    const action = partner ? 549 : drum ? (stage === 0 ? 537 : stage === 1 ? drumStrike() : 544)
      : (stage === 0 ? 536 : stage === 1 ? 505 : 545);
    const countdown = partner ? -1 : stage < 2 ? rand2(1, 10, random) : 0;
    pushPlay(action);
    seat.play = {toy, music: {at: toy && drawPoint(heldRect(toy)), partner, drum, stage, action, count: 0, sinceHit: 0,
                              tapped: false, sing, countdown, emotion: null, handHits: 0, pendingHits: 0,
                              pose: roomPose, face: facePlayer}};
    musicUpdate();
    return true;
  }
  function facePlayer(player) {
    if (player) lookAt(player.pose);
    else look("user");
    askEyes("normal");
  }
  function startJam(players) {
    // The score starts and plays on the house clock (0x6080da, 0x608c55), even when a
    // guest leads. Standalone poses without a house clock share the leader's counter.
    const frame = (doc.mainDocument ?? doc).getElementById("babyz-storage")?.shellFrame ?? (() => players[0].count);
    const start = frame();
    const parts = players.map(member => !member ? "hand" : member.drum ? "drum" : member.partner ? "clap" : "piano");
    const {pattern, scores} = composeJam(parts, players[0].jam?.pattern ?? -1, random);
    for (const [index, member] of players.entries()) {
      if (!member) continue;
      const partners = players.filter(other => other !== member);
      member.jam = {players, partners, pattern, beats: scores[index], next: 0, frame, start};
      member.face(partners[rand2(0, partners.length - 1, random)]);
    }
  }
  function findMusicians(music) {
    // HandleJamming checks for new partners every 14 updates. Only the leader searches
    // again. A hand that played twice gets a part of its own (0x607624–0x607af0).
    if (music.stage < 7 || music.count % 14 || (music.jam && music.jam.players[0] !== music)) return;
    const players = music.jam?.players.slice() ?? [music];
    const count = players.length;
    for (const pose of hands.keys()) {
      if (pose === roomPose) continue;
      const peer = playmateOnFloor(pose)?.seat().play?.music;
      if (peer?.stage >= 7 && !players.includes(peer)) players.push(peer);
    }
    if (music.handHits >= 2 && !players.includes(null)) players.push(null);
    if (players.length > count) startJam(players);
  }
  function jamStep(music, done) {
    // PickNextJamMusicalScript (0x608bcf) replaces the remaining frames at a scheduled
    // beat and suppresses the next transition. Between beats the instrument has its own rest.
    const jam = music.jam;
    const {players, partners, beats, next, start} = jam;
    const beat = beats[next];
    if (!beat) {
      // Only the leader can end or restart the score. A follower waits in the core
      // pose, including action 516 for the piano's state 53 (0x606424–0x6064aa).
      if (players[0] === music) {
        if (percentChance(25)) return false;
        startJam(players);
      } else if (done) pushPlay(seat.script === 53 ? 516 : corePose());
      return true;
    }
    // A musician whose callback came late still gets its turn.
    if (jam.frame() - start >= beat[0]) {
      seat.queue.length = 0;
      Object.assign(seat, {suppress: true, noAlign: true});
      if ((partners.length > 1 || partners[0]) && percentChance(50) && next > 5) {
        pushPlay(547);
        pushPlay(546);
      } else music.face(partners[rand2(0, partners.length - 1, random)]);
      music.action = music.drum ? drumStrike() : music.partner ? 504 : [518, 505, 517][beat[1]];
      pushPlay(music.action);
      jam.next++;
      // Only the due strike gets another pop before state 39 reads the cues.
      // A rest waits for the next update (0x608e8c–0x608f0c).
      if (done) popFloor();
    } else if (done) {
      music.action = music.drum ? 529 : music.partner ? 525 : 516;
      pushPlay(music.action);
    }
    return true;
  }
  function musicUpdate() {
    // State 39's update (0x605bc4-0x60671d) counts its updates in fields 0x7564 and 0x761c and looks for partners to
    // jam with every 14th update, which only a baby at development stage 7 in skill 2 finds (HandleJamming, slot
    // +0x704, VA 0x607624, UpdateJamSessionPartners, VA 0x6076c7). It ends the plan's step with status 4 for an
    // instrument that something other than the baby holds or that moved from the point the entry noted
    // (0x605c60-0x605d5c), and the page for one that left the room too. In the update that takes the countdown, which
    // goes down by one in each update until it is below 0, from 0 to -1, a baby at development stage 0 or 1 in skill 2
    // (0x60571e, 0x605db8-0x605dc2) gets emotion 4 of strength 10 at priority 75 that stays until the state ends
    // (EmotionToken, VA 0x5a24f0, 0x605d61-0x605e6c). The update then pops, and a refused pop ends it
    // (0x60606a-0x606079). Cue 4 turns the baby's head to the instrument (SetHeadTracking, slot +0x13c,
    // 0x6064b5-0x60651f), which the page shows as its look at the instrument (lookAt).
    const {toy, music} = seat.play;
    // RunUpdate takes one hit off the count every 14 shell updates before handling new events
    // (0x58770c–0x587754). The musician's own 14-update beat can start between those ticks.
    if (shellFrame() % 14 === 0 && music.handHits) music.handHits--;
    music.handHits += music.pendingHits;
    music.pendingHits = 0;
    music.count++;
    music.sinceHit++;
    // A musician who has left state 39 ends the other players' parts (0x60632f–0x6063ef).
    if (music.jam?.partners.some(peer => peer && playmateOnFloor(peer.pose)?.seat().play?.music !== peer)) {
      leaveMusic();
      goals.setPlanStepStatus(3);
      return;
    }
    findMusicians(music);
    // With an empty instrument the movement check is skipped (0x605c06). End the clapping
    // on the page if the other baby is picked up, stops playing or leaves the room.
    const [x, y] = toy && toyThere(toy) ? drawPoint(heldRect(toy)) : [];
    const gone = music.partner ? !music.partner.playing() : x === undefined || scene.dataset?.heldToy === toy.id ||
      (music.drum ? carried !== toy : x !== music.at[0] || y !== music.at[1]);
    if (gone) {
      if (music.drum && carried === toy) carry(null);
      leaveMusic();
      goals.setPlanStepStatus(4);
      return;
    }
    if (music.countdown >= 0 && music.countdown-- === 0) {
      unfeel(music.emotion);
      if (music.stage < 2) music.emotion = feel(4, 10);
      else {
        // A more practiced baby changes expression every 20 to 100 updates (0x605ed9-0x605fa6).
        music.countdown = rand2(20, 100, random);
        music.emotion = percentChance(50)
          ? playEmotion(rand2(1, 100, random)) : null;
      }
    }
    if (music.tapped) answerMusicHit(toy, music);
    const done = popFloor();
    if (done === null) return;
    if (music.jam && !jamStep(music, done)) {
      leaveMusic();
      goals.setPlanStepStatus(3);
      return;
    }
    if (toy && seat.cues & (1 << 4)) lookAt(toy);
    if (music.drum && (seat.cues & (1 << 6))) {
      toy.dispatchEvent(new CustomEvent("babyz-drum-hit", {detail: {musician: roomPose}}));
    } else if (toy && seat.cues & (1 << 6)) {
      // State 39 uses the selected score action. A solo metascript keeps the full keyboard
      // even when it plays one of these actions internally (0x60657e–0x60665d).
      const key = music.action === 518 ? rand2(1, 2, random) : music.action === 505 ? rand2(3, 5, random)
        : music.action === 517 ? rand2(6, 7, random) : rand2(1, 7, random);
      toy.dispatchEvent(new CustomEvent("babyz-piano-hit", {detail: {key, musician: roomPose}}));
    }
    // The jam flag skips the entire solo tail, including its timeout (0x606662–0x606683).
    if (music.jam || !done) return;
    if ((music.count > 420 && percentChance(3)) ||
        (music.stage < 2 && music.sinceHit > 140 && percentChance(10))) {
      leaveMusic();
      goals.setPlanStepStatus(3);
      return;
    }
    // PickNextSoloMusicalScript can repeat a strike, try a quiet phrase or sit back (0x607459-0x6075ef).
    if (music.partner) music.action = 549;
    else if (music.stage === 1) {
      if (percentChance(50)) music.action = music.drum ? drumStrike() : 505;
      else if (percentChance(80)) music.action = music.drum ? 540 : 548;
      else music.action = music.drum ? 537 : 536;
    } else if (music.stage > 1) music.action = music.drum ? 544 : 545;
    // PickNextSoloMusicalScript selects this phrase at the old level, then rolls
    // for practice if the baby can grasp (0x607423, 0x607585, 0x6075ef).
    const grasp = baby.development[3];
    if (music.partner || music.drum || scripts.actions[545]) {
      if (music.stage === 0 && grasp >= 1 && percentChance(25)) learnMusic(music, 1);
      else if (music.stage === 1 && grasp >= 1 && percentChance(10)) learnMusic(music, 4);
      else if (music.stage > 1 && grasp >= 7 && percentChance(30)) learnMusic(music, 7);
    }
    pushPlay(music.action);
    popFloor();
  }
  // HandleMusicalInstrumentTapped runs after the expression timer and before the next pose
  // (0x606058, 0x6068bf). Only the short exit timer restarts. A note on the piano can also
  // bring the baby's attention back from watching the player.
  function answerMusicHit(toy, music) {
    music.tapped = false;
    music.sinceHit = 0;
    if (music.stage < 2) {
      lookAt(toy);
      const reaction = percentChance(50) ? 6 : percentChance(50) ? 0 : null;
      if (reaction != null) {
        requestSound(reaction === 6 ? 111 : 23);
        unfeel(music.emotion);
        music.emotion = feel(reaction, rand2(1, 100, random));
        music.countdown = rand2(10, 20, random);
      } else if (pendingVoice.token === -1) requestSound(curiousSound(random));
      if (!music.drum && !scripts.actions[545]) return;
      if (music.stage === 0) {
        if (baby.development[3] >= 1 && percentChance(20)) learnMusic(music, 1);
      } else {
        if (![528, 530, 505, 504].includes(music.action)) {
          keepRest();
          music.action = music.drum ? drumStrike() : 505;
          pushPlay(music.action);
        }
        if (percentChance(20)) learnMusic(music, 4);
      }
    } else {
      unfeel(music.emotion);
      music.emotion = playEmotion(rand2(1, 100, random), 4);
      if (!music.sing) music.sing = percentChance(5);
      if (music.sing && percentChance(75)) {
        requestSound(379);
        music.sing = percentChance(80);
      }
    }
  }
  function learnMusic(music, stage) {
    if (music.stage === stage) return;
    music.stage = baby.development[2] = stage;
    keepDevelopment();
  }
  function playEmotion(strength, fourth = 5) {
    return feel([0, 0, 0, fourth, 8][rand2(0, 4, random)], strength);
  }
  function leaveMusic() {
    // State 39's exit (0x605a80-0x605bbc) frees the baby to talk on its own, lets go of what it holds
    // (DetachSprites(-1, 666)) and takes away the emotion the state gave it.
    const music = seat?.play?.music;
    if (!music) return;
    seat.play = null;
    goals.free.talk = true;
    letGo();
    unfeel(music.emotion);
  }
  function foodFight(toy) {
    if (seat?.state !== "floor" || !floorFood(toy)) return false;
    interactorToy = toy;
    endLocomotion();
    keepRest();
    const fight = {at: drawPoint(heldRect(toy)), wait: 0, mood: 0, attacker: null};
    Object.assign(seat, {reach: null, look: null, play: {toy, fight}});
    baby.throwHit = false;
    goals.free.look = 1;
    lookAt(toy);
    pushPlay(2);
    fightUpdate();
    return true;
  }
  function leaveFight() {
    if (!seat?.play?.fight) return;
    seat.play = null;
    seat.splashedBy = null;
    unfeel(seat.emotion);
    seat.emotion = null;
    letGo();
  }
  function flingFood() {
    // Each other baby gets a draw. The last one that passes and is over 100 pixels away
    // replaces the target. ThrowSprite still checks which way the thrower faces (0x533fac-0x5341cf).
    const [x, y] = drawPoint(drawRect());
    let target = null;
    for (const [pose, other] of hands) {
      if (pose === roomPose || !inView(pose) || !percentChance(50)) continue;
      const [px, py] = drawPoint(other.peer());
      if (Math.round(Math.hypot(x - px, y - py)) > 100) target = pose;
    }
    const angle = percentChance(75) ? rand2(96, 128, random) * (rand2(0, 1, random) ? -1 : 1)
      : rand2(-127, 127, random);
    throwSprite(carried, target, angle);
  }
  function fightUpdate() {
    // BabyStateFoodFight (0x533925-0x5349d0). A jar can run out while the baby holds the
    // last serving. Only a missing or displaced container interrupts that throw.
    const {toy, fight} = seat.play;
    const [x, y] = fight.at;
    const point = floorFood(toy) && drawPoint(heldRect(toy));
    if (!point || Math.round(Math.hypot(x - point[0], y - point[1])) > 25) {
      leaveFight();
      goals.setPlanStepStatus(4);
      return;
    }
    if (fight.wait) fight.wait--;
    const done = popFloor();
    if (done === null) return;
    if (seat.cues & (1 << 2)) {
      const portion = scoopFood(toy, true);
      if (portion && takeToy(portion)) carryToy();
    }
    if (carried && (seat.cues & (1 << 3))) {
      flingFood();
      fight.wait = 28;
    }
    // A hit replaces the timed play expression and remembers whom to watch on the next scoop.
    const thrower = seat.splashedBy;
    if (thrower) seat.splashedBy = null;
    if (thrower && inView(thrower)) {
      fight.attacker = thrower;
      unfeel(seat.emotion);
      seat.emotion = feel(2, rand2(1, 75, random));
      fight.mood = rand2(20, 50, random);
      hearThrower(thrower);
    } else if (--fight.mood <= 0) {
      unfeel(seat.emotion);
      seat.emotion = playEmotion(rand2(1, 100, random));
      fight.mood = rand2(20, 50, random);
    }
    if (!done) return;
    const watches = () => fight.attacker && inView(fight.attacker) && percentChance(50);
    if (!carried && baby.throwHit) {
      // Consume the hit at the action boundary (0x53467a-0x5346c7, 0x5349bd).
      baby.throwHit = false;
      if (percentChance(50)) look("user");
      pushPlay(675);
    } else if (fight.wait) pushPlay(carried ? 650 : 2);
    else if (carried) {
      if (percentChance(50)) {
        pushPlay(650);
        if (percentChance(50)) look("user");
        else if (watches()) lookAt(fight.attacker);
        else lookAtRandomPoint();
      } else pushPlay(608);
    } else if (percentChance(5) || !hasFood(toy)) {
      leaveFight();
      goals.setPlanStepStatus(3);
      return;
    } else {
      pushPlay(671);
      lookAt(watches() ? fight.attacker : toy);
    }
    popFloor();
  }
  function eatHeld(toy) {
    if (seat?.state !== "floor" || !eatsLoose || Number(toy.dataset.edible) !== 100) return false;
    endLocomotion();
    keepRest();
    Object.assign(seat, {reach: null, look: null, play: {toy, eating: true, bitten: false}});
    Object.assign(goals.free, {look: 0, talk: false});
    look("forward");
    pushPlay(376);
    eatHeldUpdate();
    return true;
  }
  function biteHeldTreat(toy) {
    // Cue 3 of the chair's 451 and the floor's 376 uses the same chew count, chomp and deletion (0x5c63ef-0x5c643a).
    startBite(toy);
    pushLayered("hand-bite", 1);
    carry(null);
    onFeeding?.("treat-eaten", {toy: toy.id});
  }
  function eatHeldUpdate() {
    // State 16 takes one bite on cue 3. Until then a missing snack cancels it.
    // The layer and chew count survive leaving the pose (0x5a1c95-0x5a2372).
    const play = seat.play, toy = play.toy;
    const done = popFloor();
    if (done === null) return;
    const lost = !play.bitten && (carried !== toy || !toyThere(toy) ||
      scene.dataset?.heldToy === toy.id || Number(toy.dataset.edible) !== 100);
    if (!lost && !play.bitten && (seat.cues & (1 << 3))) {
      play.bitten = true;
      biteHeldTreat(toy);
    }
    if (!lost && !done) return;
    seat.play = null;
    Object.assign(goals.free, {look: 2, talk: true});
    goals.setPlanStepStatus(play.bitten ? 3 : 4);
  }
  function floor() {
    // seatUpdate ran HandleMiscEnvironment's offer and UpdateGoals, whose plan 29 checks the reach from the update
    // after the one it started in. Its PlanFailure (0x57380a) ends goal 26 inside UpdateGoals, so the next goal's state
    // starts and pops there, and the state then runs its first update, whose pop is refused when the first one showed
    // a frame (BabySprite::RunUpdate, VA 0x588098, 0x5881df).
    const reach = seat.reach;
    // States 49 and 30, the tickle and its end (tickleUpdate, mayEndUpdate).
    if (seat.tickle) {
      if (seat.tickle.state === 49) tickleUpdate();
      else mayEndUpdate();
      return;
    }
    // States 36, 47, 15, 48, 39 and 37, the pick-up, the swat, the drop, the throw, music and reading
    // (pickUpdate, swatUpdate, dropUpdate, throwUpdate, musicUpdate, bookUpdate).
    if (seat.play) {
      if (seat.play.practice) standingUpdate();
      else if (seat.play.eating) eatHeldUpdate();
      else if (seat.play.fight) fightUpdate();
      else if (seat.play.swat) swatUpdate();
      else if (seat.play.drop) dropUpdate();
      else if (seat.play.throw) throwUpdate();
      else if (seat.play.tower) blockUpdate();
      else if (seat.play.docking) drumApproach();
      else if (seat.play.music) musicUpdate();
      else if (seat.play.book) bookUpdate();
      else pickUpdate();
      return;
    }
    if (seat.locomote) {
      locomote();
      return;
    }
    if (seat.look) {
      lookUpdate();
      return;
    }
    // In state 20 action 393 takes the bite into the hand on cue 2 (0x55f6b9).
    if (seat.fromMouth) {
      takeFoodUpdate();
      return;
    }
    // State 46, the suckle of the sprite in the hand (suckleSpriteUpdate).
    if (seat.floorFed) {
      if (seat.popped !== seat.ticks) handFed();
      return;
    }
    if (seat.suckle) {
      suckleSpriteUpdate();
      return;
    }
    // State 31's update (BabyStateMetascript, 0x5396d3) turns a baby that crawls out of the room back into it
    // (animateOnscreen), pops, and ends the plan's step with status 3 when a pop finds the script at its end
    // (0x539b89-0x539b9f).
    if (!reach) {
      animateOnscreen();
      if (scriptPop()) goals.setPlanStepStatus(3);
      return;
    }
    reachUpdate(reach);
  }
  function reachOffset(previous = 0) {
    // State 40 draws separately for each axis (0x55e4dd, 0x55e558).
    if (percentChance(5)) return rand2(-5, 5, random);
    return percentChance(20) ? previous + rand2(-2, 2, random) : previous;
  }
  function reachUpdate(reach) {
    // State 40 counts the updates it starts in its reach state, and from the sixth tests the hand
    // (0x55e793-0x55e869). A fumble attaches the toy at ball 119 and lets it go at once with
    // DetachSprites(-1, 666). Status 4 fails plan 29 on the floor or returns plan 15 to sitting in the chair.
    // Without an interactor state 40 samples the cursor anew each update, matching the wanted concept
    // before testing universal ball 7 against the toy (0x55e738-0x55e7e0).
    if (reach.blocks && !reach.grabbed) reach.toy = offeredBlock();
    if (!reach.grabbed && reach.inReach && doc.getElementById(shownId()).dataset.rightShoulder) {
      const at = reach.blocks ? handPoint() : drawPoint(reach.toy.rect ?? heldRect(reach.toy));
      const {yaw, pitch, roll = 0} = reach.arm ?? {};
      reach.arm = {at, yaw: reachOffset(yaw), pitch: reachOffset(pitch), roll: percentChance(20) ? rand2(-5, 5, random) : roll};
      // The hand flex plays once on slot 3, independently of the voice and the grab (0x55e6eb–0x55e732).
      const flex = !baby.handLayer && doc.getElementById("layered-277")?.dataset.poses;
      if (flex && percentChance(25)) {
        const scripts = flex.split(";");
        baby.handLayer = {pairs: layerPairs(scripts[choose(scripts.length)]), shown: 0};
      }
    }
    if (!reach.grabbed && reach.inReach && seat.script === reach.reachState &&
        ++reach.count >= 6 && reach.toy && handInToy(reach.toy)) {
      // The grab sets byte 0x51e5 (VA 0x55ec98) even if the toy slips away.
      baby.tickleLock = true;
      // Both calls of AttachSprite set argument 7 (0x55e8b5, 0x55e902). It refuses a sprite the hand
      // cannot take (0x5d7d37-0x5d7d52), so a bubble or butterfly keeps flying even on a successful grab.
      if (voice || reach.chair) requestSound(109);  // Vocalization 8 with either outcome (0x55ed75).
      if (fumblesOffer(reach.toy)) {
        if (reach.toy.grabable !== false) onFeeding?.("toy-fumble", {toy: reach.toy.id});
        return finishReach(reach, 4);
      }
      // A take keeps the toy on ball 119, clears the reach with ResetStack(2, 5) and pushes the grab action
      // (0x55e902-0x55e967). Where present, cue 2 reattaches it at ball 121. For an ordinary offer
      // the baby draws the duration and strength of emotion 0 about the toy (0x55ea2a-0x55eaf3).
      if (reach.toy.grabable !== false && !takeToy(reach.toy, undefined, true)) return finishReach(reach, 4);
      reach.grabbed = true;
      if (reach.arm) reach.arm = {roll: reach.arm.roll};
      seat.queue.length = 0;
      seat.neutral = reach.reachState;
      push(reach.grab);
      // The happy expression lasts longer after answering a cry or a want (0x55ea0a-0x55ea28).
      const seconds = gotToy(reach.toy) ? rand2(5, 15, random) : aWhile();
      feel(0, rand2(25, 75, random), {seconds, about: reach.toy});
    }
    reachPop(reach);
  }
  function suckleSprite(toy) {
    // SuckleSprite1 (slot +0x82c, VA 0x52d1c9) with the sprite in the hand, which becomes the interactor: it keeps the
    // rest of the shown action (ResetStack(0, 5)) and enters state 46, BabyStateSuckleSprite (VA 0x58acc3). Its entry
    // pushes action 62, which the page plays behind the transitions from state 24 to its state 16 (0x58ae9f), turns
    // the automatic look off (0x58aeca), looks at the cursor's sprite, the player (0x58aee0), and ends a cry
    // (0x58af9e), as in the high chair (seated). Its first update runs in the same call (suckleSpriteUpdate). The page
    // turns the Milk Bottle and hides ball 3 as in the chair (0x58adf2-0x58ae1c). The torso follows the grip in
    // showFrame. The dropper follows the same mouth with its own tip (turnUtensil).
    if (seat?.state !== "floor" || !sucklesHeld || !feedsHere(toy)) return false;
    interactorToy = toy;
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    keepRest();
    goals.free.look = 0;
    seat.suckle = {toy, action: "suckle-a-", count: 0};
    look("user");
    if (toy.dataset.nippleBall) onFeeding?.("suckle-start");
    push("suckle-a-");
    comfortAtBottle(toy.dataset.nippleBall);
    suckleSpriteUpdate();
    return true;
  }
  function suckleSpriteUpdate() {
    // Each update of state 46 takes the baby's freedom to talk (0x58acf9) and ends the state with status 4 unless the
    // cursor holds the sprite with the hand within 100 of the suckle ball (0x58b2c1-0x58b33f), as in the high chair
    // (suckle). At a completed action the baby takes a dose or drinks milk (finishSuckleAction).
    // Unless that ended the state the next action follows (nextSuckleAction), pushed and
    // popped in the same update (0x58b657-0x58b6f6), so a dose that leaves value 4 below 100 keeps the baby at the
    // empty dropper (babyz/bugs/original/a-dose-of-medicine-never-ends-the-suckle.md).
    goals.free.talk = false;
    const {toy} = seat.suckle, held = scene.dataset?.heldToy === toy.id && suckleDistances(toy);
    if (!held || held.hand > 100) {
      leaveSuckleSprite();
      goals.setPlanStepStatus(4);
      return;
    }
    seat.suckle.grip = held.grip;
    if (!popFloor()) return;
    if (finishSuckleAction(seat.suckle)) {
      leaveSuckleSprite();
      goals.setPlanStepStatus(3);
      return;
    }
    seat.suckle.action = nextSuckleAction(seat.suckle.action, random);
    push(seat.suckle.action);
    popFloor();
  }
  function leaveSuckleSprite() {
    // The exit of state 46 (0x58afbe-0x58b1d5): the freedom to talk and to look around, the want and the cry of a
    // hungry baby for the sprite's concept (wantBottleAgain), and the sprite's foley type 5. The Milk Bottle also
    // shows ball 3 again. The original runs the exit as the next state starts, after the plan
    // took the state's status, and the page before, as the walk's end does (walkOn).
    const suckle = seat?.suckle;
    if (!suckle) return;
    seat.suckle = null;
    endSuckle(suckle.toy);
  }
  // The tickle (babyz/autonomous-play.md#tickling), where the pose view holds the groups of its actions 686, 683 and
  // 689 with the follow-up's action 46 and the poop's action 64: the baby's answer to a bare hand or one holding
  // the Rag, the Towel, the Blue Brush or the Watering Can.
  const tickles = scripts?.tickle;
  const ticklePlays = Boolean(tickles) && Boolean(scripts.variants?.["46"]) && Boolean(scripts.frames?.["64"]);
  // Limited previews can lack the alternate sitting pose or its follow-up and music gestures.
  const firstTicklePose = scripts?.frames?.[1] && scripts.variants?.[43]?.length && scripts.variants?.[60]?.length;
  // A press on the room background that did not lift the baby can stroke it. Capture that pointer so a release
  // outside the room ends the stroke too. A press on a control or a toy never starts a bare stroke.
  let hand = null;
  function trackHand(event, barePress = false) {
    if (!event.isPrimary) return;
    if (!(event.buttons & 1)) {
      // Releasing the left button while another is down sends pointermove, not pointerup.
      if (event.type === "pointermove" && event.button === 0) endStroke(event.pointerId);
      return;
    }
    const toy = scene.dataset?.heldToy ?? null;
    if (toy === null) {
      if (barePress) {
        // A stand-alone room may have the seat reactions without the floor's tickle scripts.
        const strokes = ["floor", "sleep"].includes(seat?.state) ? ticklePlays
          : ["table", "bath", "couch", "seated"].includes(seat?.state);
        if (!seat?.play?.practice && (event.target !== scene || !strokes)) return;
        scene.setPointerCapture(event.pointerId);
        if (seat?.play?.practice) startSupporting(event.pointerId);
      } else if (hand?.toy !== null || hand.pointer !== event.pointerId) return;
    } else if (!ticklePlays) return;
    const room = pointerIn(event, roomPose.ownerSVGElement);
    if (room) hand = {point: [Math.floor(room.x), Math.floor(room.y)], toy, pointer: event.pointerId, downAt: baby.ticks};
  }
  const handDown = () => hand !== null && hand.pointer !== null && hand.toy === (scene.dataset?.heldToy ?? null);
  // Sprite_WCan::IsPouringOnTopOfHead (VA 0x6ab548): the can's field 0x4540 names the baby, which its update clears
  // and sets again for the baby under its water while it pours (Sprite_WCan::RunUpdate, VA 0x6aa9a8). The can's module
  // tells each update what lies under the water and when the pour starts and ends (babyz/toys.md#the-watering-can).
  let canPours = false, canOnBaby = false;
  if (ticklePlays) {
    onSignal(scene, "babyz-toy-pour", ({detail: {under}}) => {
      // A shared room identifies the one wet baby by its own drawing. A single baby uses the original null marker.
      canOnBaby = canPours && (under.includes(roomPose.ownerSVGElement) || (!doc.prefix && under.includes(null)));
    });
    // A travelling Watering Can still plays the recording in its original room.
    onSignal(scene, "babyz-water-flow", ({detail}) => {
      canPours = detail;
      if (!detail) canOnBaby = false;
    });
    onSignal(scene, "babyz-watering-can-pour", () => { canPours = true; });
    onSignal(scene, "babyz-watering-can-pour-end", () => { canPours = canOnBaby = false; });
  }
  // The tickling modes at field 0x529c, the last first (SetTicklingMode and GetTicklingModeHistory, slots +0x72c and
  // +0x730), which InitTicklingModes clears (slot +0x71c).
  let petModes = Array(40).fill(0);
  const setPetMode = mode => { petModes = [mode, ...petModes.slice(0, 39)]; };
  function petToy() {
    // IsUserHoldingBrush (slot +0x4ec, VA 0x5da0f3): the hand holds a sprite of type 9, 58, 44 or 56, the Blue Brush,
    // the Watering Can, the Rag or the Towel.
    const toy = handDown() && hand.toy ? doc.getElementById(hand.toy) : null;
    return toy && ["blue-brush", "watering-can", "rag", "towel"].includes(toy.dataset.toyKind) ? toy : null;
  }
  function petBall() {
    // WhichBallBeingPet (slot +0x720, VA 0x5ce666) takes an empty hand or one of the four toys, button down.
    // A can pouring on the baby gives ball 63. Otherwise use the shown frame's hit ball up through 117.
    // On the floor HandleTickling refuses the bare hand in state 46 (0x55b7c7–0x55b7e2).
    const toy = petToy();
    if (!toy && (!handDown() || hand.toy !== null || seat.suckle)) return -1;
    if (toy?.dataset.toyKind === "watering-can" && canOnBaby) return 63;
    const [x, y] = translation();
    const ball = hitBabyBall(hitBalls(shownId()), hand.point[0] - x, hand.point[1] - y);
    return ball < 120 && ball !== 118 && ball !== 119 ? ball : -1;
  }
  function brushesHead(toy) {
    // Sprite_Brus::IsBrushingTopOfHead (VA 0x6970ec) as the brush's module reads it (babyz/toys.md#the-blue-brush):
    // the brush's draw rectangle overlaps the baby's down to 20 rows above the point of ball 35.
    const top = eyePoint(35);
    if (!top) return false;
    const [left, up, right] = drawRect();
    const bottom = translation()[1] + top[1] - 20;
    const [toyLeft, toyTop, toyRight, toyBottom] = heldRect(toy);
    return toyLeft < right && toyTop < bottom && toyRight > left && toyBottom > up;
  }
  // The pressed toy stays attached until the baby's tenth tug update
  // (HandleUserTugging, 0x55b2a5–0x55b33a). Only this baby's updates count.
  const tugging = () => carried?.dataset?.held === "true" && carried.dataset.babyHolder === actor;
  function tugToy() {
    const toy = carried, detail = {actor};
    toy.dispatchEvent(new CustomEvent("babyz-toy-tug", {detail}));
    // A successful pickup emits babyz-toy-taken synchronously and clears carried.
    if (!detail.taken) return;
    requestSound(109); // sound type 8, drama variable 1
    if (percentChance(75)) {
      if (voice) setCryingStage(0, wantConcept(toy));
    } else feel(2, 25, {seconds: aWhile(), about: toy});
  }
  // Each room has one pointer even when a stroke crosses two babies. Keep the hand until the
  // current action finishes or contact ends, and restore the cursor on pickup or cancellation.
  let petting = null, petFrames;
  function stopPetting() {
    if (!petting) return;
    if (petting.sheet) delete scene.dataset?.petHand;
    else if (scene.style.cursor === petting.painted) scene.style.cursor = petting.cursor;
    pettingScenes.delete(scene);
    petting = null;
  }
  function updateTicklingCursor(contact) {
    if (!petting?.queue.length) baby.touchedAt = activeTicks();
    const useSheet = handSheetReady();
    if (!handDown() || hand.toy || (!useSheet && !scene.style) || support) return;
    const page = doc.mainDocument ?? doc;
    if (!petting) {
      if (!contact || pettingScenes.has(scene)) return;
      const data = page.getElementById("babyz-petting-hand");
      if (!data) return;
      petFrames ??= JSON.parse(data.textContent);
      pettingScenes.add(scene);
      petting = {cursor: useSheet ? "" : scene.style.cursor, sheet: useSheet, queue: [], armed: false, turned: false};
    }
    const {queue} = petting;
    petting.at = baby.ticks;
    // UpdateTicklingCursor (0x5cee54) alternates byte 0x5366 only on an empty stack. XCursor
    // joins action 10 with 8, and actions 4 and 5 with 9 when leaving pose 2 (table 0x782900).
    if (!queue.length) {
      if (!petting.armed) {
        petting.armed = contact;
        return;
      }
      petting.armed = false;
      if (contact) {
        if (!petting.turned) queue.push(1120, 1121, 1122, 1123, 1002);
        queue.push(1140, 1141, 1142, 1143, 1144, 1145, 1146, 1145, 1144, 1143, 1142, 1141, 1140, 1002);
        const index = (random() >> 2) % 4;
        page.dispatchEvent(new CustomEvent("babyz-petting-sound", {detail: {index}}));
      } else {
        if (petting.turned) queue.push(1123, 1122, 1121, 1120, 1000);
        queue.push(1204, 1006, 1200, 1000);
      }
      petting.turned = contact;
    }
    const frameId = queue.shift();
    if (petting.sheet && scene.dataset) {
      scene.dataset.petHand = String(frameId);
    } else {
      const {src, x, y} = petFrames[frameId];
      scene.style.cursor = `url("${src}") ${x} ${y}, auto`;
      petting.painted = scene.style.cursor;
    }
  }
  function tickling() {
    // HandleTickling (slot +0x69c, VA 0x55b5e3), in each update while goal processing is on. The page runs it on the
    // floor: the states of the crib, the high chair, the changing table and the tub ask CheckForScrubbingOrTickling
    // instead (VA 0x5cb095, scrubbed).
    //
    // A baby that is not tickled, whose bytes 0x536c and 0x51e5 are clear, starts when a ball is being pet
    // (petBall), no goal has priority 100, and the toy allows it: the brush only while it brushes the top of the head,
    // the can only while it pours on the baby, the Rag and the Towel always (VA 0x55b78c-0x55b85f). The touch keeps
    // the frame at 0x7454. A crying baby only sets byte 0x536c. Any other is rewarded and played with
    // (HandleRewarded, GotPlayedWith), lets go of what it holds (DetachSprites(-1, 666)),
    // clears the modes, keeps the rest of the shown action (ResetStack(0, 5)) and enters state 49 through
    // PetRegionSwitch.
    if (!ticklePlays || seat.play?.practice) return;
    // The shell keeps whether the button was down in this update and the three before it (g_ShlGlobals + 0x5f6).
    if (handDown()) hand.downAt = baby.ticks;
    // The landing finishes before ResumeAfterHeld turns processing on (0x53cb4d, 0x53dfd9).
    // State 43 keeps it on, and goal 32's priority of 75 or 99 allows a stroke.
    if ((seat.state !== "floor" && seat.state !== "sleep") || !goals.processing()) return;
    // State 39 sets byte 0x51e0 for the Drum and Floor Piano except during claps
    // (0x60563d–0x60570e). The upper-body stroke moves the hand cursor. HandleTickling
    // skips the ordinary tickle that would detach the Drum (0x55b638–0x55b652).
    const music = seat.play?.music;
    if (music && (music.drum || seat.play.toy?.dataset.toyKind === "floor-piano") &&
        music.action !== 549 && music.action !== 504) {
      touchInSeat(true);
      return;
    }
    const urgent = () => goals.slots.some(slot => slot.id !== -1 && slot.priority >= 100);
    if (!seat.tickle && !baby.cryTouch && !baby.tickleLock) {
      const ball = petBall();
      const toy = petToy();
      const kind = toy?.dataset.toyKind;
      if (ball !== -1 && !urgent() && (kind !== "blue-brush" || brushesHead(toy)) &&
          (kind !== "watering-can" || canOnBaby)) {
        baby.touchedAt = activeTicks();
        if (!voice?.cry) {
          onFeeding?.("played"); // GotPlayedWith before the baby lets go (0x55b978).
          letGo();
          petModes = Array(40).fill(0);
          keepRest();
          (doc.mainDocument ?? doc).dispatchEvent(new Event("babyz-tickled"));
          petRegionSwitch();
          return;
        }
        baby.cryTouch = true;
      }
    }
    if (!seat.tickle && !baby.cryTouch) return;
    // A tickled baby, or one touched while it cried: a goal at priority 100 ends the tickle (CleanUpAfterTickling).
    // Otherwise UpdateTicklingCursor (slot +0x74c, VA 0x5cee54) runs for an empty hand or one of the four toys, and
    // does nothing while the hand holds one of them. An empty hand that leaves the baby clears a crying touch.
    // Otherwise it keeps the frame of the touch (0x5ceea5–0x5ceede).
    if (urgent() && !baby.cryTouch) {
      cleanUpAfterTickling();
      return;
    }
    if (scene.dataset?.heldToy) return;
    const contact = petRegion(petBall()) !== 0;
    if (baby.cryTouch && !contact && !petting?.queue.length) baby.cryTouch = false;
    else updateTicklingCursor(contact);
  }
  function leaveTickle(next = 0) {
    // The exit of state 49 (BabyStateTickling::Execute, VA 0x5ccda3) frees the baby's mood and talk, removes the
    // state's emotion and, unless state 30 follows, adds emotion 0 of strength 25 and priority 50 about the player for
    // rand2(4, 10) seconds. State 30's exit removes its emotion and looks forward (0x5cdff6).
    const tickle = seat?.tickle;
    if (!tickle) return;
    seat.tickle = null;
    unfeel(tickle.emotion);
    if (tickle.state !== 49) {
      look("forward");
      return;
    }
    baby.lastHeldOrTickled = baby.developmentTicks;
    goals.free.talk = true;
    if (next !== 30) feel(0, 25, {seconds: rand2(4, 10, random), about: "player", priority: 50});
  }
  function petRegionSwitch() {
    // PetRegionSwitch (slot +0x728, VA 0x5ceb52) sets tickling mode 2, or 3 for a baby in state 49 whose byte 0x5365 is
    // set, which no routine sets, and enters state 49. Its entry clears byte 0x7568, the cursor's point at 0x5354 and
    // the two counts, draws once, looks at the player, takes the baby's freedom of mood and talk, adds emotion 0 of
    // strength rand2(25, 75) about the player and takes the action of core pose 0 nearest the script state, or action 2
    // when that is neither 1 nor 2 (0x5ccfab–0x5ccfd5, field 0x7614). It also asks for normal eyes (0x5cce79).
    // The state's first update runs in the same call.
    setPetMode(2);
    leaveTickle(49);
    if (seat.state === "sleep") {
      // Let the current action finish. CleanUpAfterTickling deletes the sleep goal (+0x15c at 0x54d70e).
      leaveFloorSleep();
      Object.assign(seat, {state: "floor", asleep: false, emotion: null});
    }
    Object.assign(seat, {reach: null, look: null});
    endLocomotion();
    const pose = firstTicklePose && corePose() === 1 ? 1 : 2;
    seat.tickle = {state: 49, count: 0, played: 0, point: null, entry: 0, pose};
    turnedBack = false;
    random();
    look("user");
    askEyes("normal");
    goals.free.talk = false;
    seat.tickle.emotion = feel(0, rand2(25, 75, random), {about: "player"});
    tickleUpdate();
  }
  function cursorMovement(tickle) {
    // GetCursorMovement (slot +0x73c, VA 0x5cea10): 1 while the point at 0x5354 is not set, and otherwise the rounded
    // distance from it to the cursor's location.
    if (!tickle.point) return 1;
    return Math.round(Math.hypot(hand.point[0] - tickle.point[0], hand.point[1] - tickle.point[1]));
  }
  function userStopped(moved) {
    // HasUserStoppedTickling (slot +0x740, VA 0x5cebc2): false only for a cursor that moved, or a hand that holds one
    // of the four toys, inside the baby's draw rectangle grown by 10 on each side, left and top edges included, with
    // the button down in one of the last four updates.
    if (!hand || (moved === 0 && !petToy())) return true;
    const [left, top, right, bottom] = drawRect();
    const [x, y] = hand.point;
    return !(x >= left - 10 && x < right + 10 && y >= top - 10 && y < bottom + 10 && baby.ticks - hand.downAt < 4);
  }
  function moreIntimate() {
    // IsPetGettingMoreIntimate (0x5ce4d7) compares MapTraitToRange(1, 10, 6) recent modes.
    // For descending bounds, 0x5da751 reverses the fraction before truncating the product.
    const count = 6 + Math.trunc((1 - goalTrait(1) / 100) * 4);
    return petModes.slice(0, count).every(mode => mode === petModes[0]) && percentChance(15);
  }
  function tickleUpdate() {
    // State 49's update (BabyStateTickling::Execute, VA 0x5ccda3). It pops, and a refused pop ends it. Each update
    // counts (0x7618). While the button is down the baby draws whether it is tired, a percent below twice
    // GetTiredLevel (tiredLevel), at a percent draw below 5 looks at the player at 80 percent and else forward
    // (0x5cd2ae, 0x5cd2be), and at another below 5 draws for its eyes, normal or pleased (0x5cd2e6-0x5cd33a), and
    // giggles at a percent draw below 50 while field 0x5420 is neither 1 nor 2 and no layered frame is left: action 26
    // at a percent draw below 40 and else PickFrom3(24, 22, 21) for a baby that is not tired, PickFrom4(24, 22, 21, 21)
    // for a tired one (VA 0x4f8f9b, 0x4f8fdb), each with a count of 1. A dirty diaper can replace this giggle
    // with a word on balls 70, 66 and 67, or silence on any other ball (0x5cd3b5–0x5cd4b6).
    //
    // With fewer than 5 frames queued and byte 0x7568 set, the cursor's location becomes the point at 0x5354 and the
    // byte is cleared.
    // State 49 resets the contact count on entry, every update and exit (0x5ccde7).
    baby.lastHeldOrTickled = baby.developmentTicks;
    const tickle = seat.tickle;
    const done = popFloor();
    if (done === null) return;
    tickle.count++;
    if (handDown()) {
      const tired = percentChance(Math.min(2 * tiredLevel(), 100));
      if (percentChance(5)) look(percentChance(80) ? "user" : "forward");
      if (percentChance(5)) askEyes((random() >> 2) % 2 ? "pleased" : "normal");
      if (baby.action !== 2 && baby.action !== 1 && percentChance(50) && layerLeft() < 1) {
        if (diaperStatus() === 1 && percentChance(30)) {
          if (voice?.words && DIAPER_BALLS.includes(petBall())) {
            // The request takes the strongest pronunciation even at strength zero. A missing word leaves it unset.
            const word = topicWord(voice.words, 33, 0);
            reply({syllables: word?.phonemes, tone: 0}, -1);
          }
        } else if (tired) pushLayered(String([24, 22, 21, 21][(random() >> 2) % 4]), 1);
        else if (percentChance(40)) pushLayered("26", 1);
        else pushLayered(String([24, 22, 21][(random() >> 2) % 3]), 1);
      }
    }
    if (seat.queue.length < 5 && turnedBack && hand) {
      tickle.point = [...hand.point];
      turnedBack = false;
    }
    // Event 27 goes to each other baby after the first successful pop and on a
    // one percent draw on later pops (0x5cd6a2-0x5cd8c0). Draw even when alone.
    if ((tickle.count === 1 || percentChance(1)) && greetings) {
      for (const pose of hands.keys()) {
        if (pose === roomPose) continue;
        const other = visiblePlaymate(pose);
        if (other) (other.seat().greetings ??= []).push({pose: roomPose, event: 27});
      }
    }
    if (!done) return;
    // A pop that finds the queue at its end (VA 0x5cd9e5-0x5cdd0e). In mode 2 a percent draw below 30 with the hand
    // in region 3 enters the state again. A hand that stopped (userStopped) enters state 30 at a percent draw below
    // 20. Otherwise byte 0x7568 is set, the mode is kept, or the baby looks forward as the petting gets more intimate,
    // and a hand that holds one of the four toys sets mode 2. Then the baby pushes an action by the region the hand
    // pets: the core pose's for no region, action 686 for region 1, 683 for region 7 and 689 for region 3, each at a
    // percent draw below 80. Otherwise field 0x5420 takes the pose at a draw below 10 or a gesture for that pose
    // and the distance moved. Only after pushing this action can the baby switch poses (0x5cdc7a–0x5cdccc).
    // The count of actions rises (0x7564) and the state pops.
    const moved = cursorMovement(tickle);
    const region = petRegion(petBall());
    if (petModes[0] === 2 && percentChance(30) && region > 2 && region < 6) {
      petRegionSwitch();
      return;
    }
    const stopped = userStopped(moved);
    if (stopped && percentChance(20)) {
      // State 30's entry keeps the mode at 0x535c, looks at the player, draws for its eyes, normal, wide or twice as
      // often sad (0x5cde09-0x5cde82), and adds emotion 4 of strength rand2(25, 75) about the player
      // (BabyStateMayEndTickling::Execute, VA 0x5cdd6d). Its update runs in the same call.
      leaveTickle(30);
      seat.tickle = {...tickle, state: 30, entry: petModes[0]};
      look("user");
      askEyes(["normal", "wide", "sad", "sad"][(random() >> 2) % 4]);
      seat.tickle.emotion = feel(4, rand2(25, 75, random), {about: "player"});
      mayEndUpdate();
      return;
    }
    turnedBack = true;
    if (!moreIntimate() || stopped) setPetMode(petModes[0]);
    else look("forward");
    if (petToy()) setPetMode(2);
    if (region === 0) pushPlay(tickle.pose);
    else if (region === 1 && percentChance(80)) push(tickles.groups["686"]);
    else if (region === 7 && percentChance(80)) push(tickles.groups["683"]);
    else if (region === 3 && percentChance(80)) push(tickles.groups["689"]);
    else {
      if (percentChance(10)) baby.action = tickle.pose;
      else if (tickle.pose === 1) baby.action = moved < 10 ? 43 : 60;
      else baby.action = moved < 10 ? 46 : 64;
      pushPlay(baby.action);
      if (percentChance(5)) tickle.pose = percentChance(50) || !firstTicklePose ? 2 : 1;
    }
    tickle.played++;
    popFloor();
  }
  function mayEndUpdate() {
    // State 30's update (VA 0x5cdd6d). It pops, and a refused pop ends it. Every other update draws once. At a pop
    // that finds the queue at its end the baby looks at the player (0x5ce03d). Then a hand that pets a region with the
    // button down, after the cursor moved from the point at 0x5354, enters state 49 again. Otherwise a mode below 2
    // ends the tickle (cleanUpAfterTickling). Any other mode drops by one at a percent draw below 37, or for a mode
    // other than 2 at one below 75 first, and the baby pushes its core pose's action for a state entered in mode 2 to 6
    // and pops. Without the point the movement counts as 0.
    const tickle = seat.tickle;
    const done = popFloor();
    if (done === null) return;
    random();
    if (!done) return;
    look("user");
    const moved = tickle.point ? cursorMovement(tickle) : 0;
    if (petRegion(petBall()) !== 0 && moved !== 0 && handDown()) {
      petRegionSwitch();
      return;
    }
    const mode = petModes[0];
    if (mode < 2) {
      cleanUpAfterTickling();
      return;
    }
    if ((mode !== 2 && percentChance(75)) || percentChance(37)) setPetMode(mode - 1);
    if (tickle.entry >= 2 && tickle.entry <= 6) pushPlay(tickle.pose);
    popFloor();
  }
  function cleanUpAfterTickling() {
    // CleanUpAfterTickling (slot +0x744, VA 0x5ced53) returns the cursor, resets the eyelids (0x5ced7d),
    // looks at the player (0x5ced8b) and hands the baby back to its goals (afterTickling).
    stopPetting();
    askEyes("reset");
    look("user");
    goals.afterTickling();
  }
  // The poop and the diaper (babyz/autonomous-play.md#poop-on-the-pages), where the pose view holds plan 28's
  // metascripts. The baby's diaper keeps its status, 0 clean or 1 dirty, the time in seconds it got dirty, the poop
  // countdown in updates and the count of updates to the next pass of HandleBiorhythms' block.
  const poops = Boolean(scripts?.actions["360"]);
  const canSleep = Boolean(doc.getElementById("crib-yawn-0"));
  // The cry's goal and plan, where the pose view holds metascript 358 (babyz/autonomous-play.md#crying-on-the-pages).
  const cries = Boolean(scripts?.actions["358"]);
  function generateGoal() {
    // GenerateNewGoal considers playmates first, then the usual search (0x4540aa–0x4541a8).
    if (holdsLive && hands.size > 1) searchPlaymates();
    searchAndAdd(goalsHere(3));
  }
  function goalsHere(context) {
    // The goals the page draws from in a search of `context`, for the draw rectangle in the prepared room, the shell
    // rectangle at g_ShlGlobals + 0x5c0.
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    // BabyGoalHoardSprites checks care before the other toy filters (0x546316–0x54643e).
    // Omit an empty search here to avoid a recursive redraw when no toy remains.
    const hoard = context === 3 && carryLive && seat?.state === "floor" && !voice?.cry && !areWeAsleep() &&
      baby.development[3] >= 7 && okToDoStuff() && energy() >= 25 && hoardingToys().length;
    const todo = searchGoals(drawRect(), [box.x, box.y, box.x + box.width, box.y + box.height], Boolean(voice?.cry),
                             poopDue(), cries ? () => cryFilter(context) : null, context === 3 ? playFilter : null,
                             context === 3 ? blockFilter : null,
                             context === 1 && canSleep ? energy() : null, baby, clock.performance?.now() ?? 0);
    if (context === 3) {
      // Goal 13 precedes Idle (14) even when Babble is outside the inset.
      if (hoard) todo.splice(todo.findIndex(goal => goal.name === "idle"), 0, {name: "hoardSprites", weight: 50});
      considerStanding(todo);
      considerWant(todo, context);
    }
    return todo;
  }
  // The reaction to music (babyz/autonomous-play.md#reacting-to-music), where the pose view holds the dance's
  // metascript 382 and the page draws the walk live.
  const dances = walksLive && Boolean(scripts?.actions["382"]);
  // The play at an instrument (babyz/autonomous-play.md#playing-music), where the pose view holds metascript 536, which
  // a baby at development stage 0 plays at the Floor Piano, and the page draws the walk live.
  const playsMusic = walksLive && Boolean(scripts?.actions["536"]);
  function canInvestigate(toy) {
    // A toy in the player's hand can still be investigated. Its host remains the room
    // (0x640643–0x640745), so it passes goal 16's container checks (0x547129–0x547182).
    if (seat?.state !== "floor" || toy === carried) return false;
    // The flying visitor can be studied while visible. A rooted plant also passes
    // both host checks (0x54714f, 0x5471a8), even though it can't be picked up.
    if (toy.nonGrabbableFlyingSprite) {
      if (!toy.rect) return false;
    } else {
      if (toy.grabable === false || toy.dataset.chairSlot !== undefined || toy.dataset.blockStructure ||
          !measurable(toy)) return false;
      // Both container tests exempt a character holding the toy (0x5d6528, 0x5d6646).
      if (!toyThere(toy) && !peerToys().includes(toy)) return false;
    }
    // Plan 18 can learn a visible toy before it even asks for a walk (0x56e89d).
    const [x, y] = drawPoint(toy.rect ?? heldRect(toy)), [left, top, right, bottom] = shellRect();
    return x >= left && x <= right && y >= top && y <= bottom;
  }
  function unfamiliarClass(toy) {
    // Limited previews without the investigation scripts or class numbers keep ordinary play available.
    // DoIKnowOfSprite compares signed class IDs, including associations with a score of zero (0x5b556c–0x5b55b2).
    if (!walksLive || !actions[49] || !actions[51]) return false;
    const id = Number(toy.toyClass ?? toy.dataset?.toyClass);
    return Number.isInteger(id) && id !== 0 && id >= -32768 && id <= 32767 && !baby.spriteAssociations.has(id);
  }
  function unfamiliarToy(event, sprite) {
    // HandleEvents checks a toy's class before the context 0 search (0x530dc9–0x530ecf).
    const toy = sprite.toy ?? sprite;
    if (!unfamiliarClass(toy) || voice?.cry || areWeAsleep()) return;
    const data = toy.dataset ?? {};
    const values = data.toyAdjectives?.split(",");
    const type = sprite.type ?? Number(values?.[2]);
    if (Number(sprite.kind ?? values?.[0] ?? 6) !== 6 || type === 30 ||
        Number(data.edible ?? values?.[12]) === 100 || !canInvestigate(toy)) return;
    // One investigation at a time, except for event 20 (0x532798–0x532808).
    if (doc?.babyzBehaviorAllowed?.(16) === false) return;
    if (event !== 20 && goals.slots.some(slot => slot.id === 16 && slot.priority >= 75)) return;
    goals.addGoal({id: 16, priority: 75, sprite: toy});
  }
  function eventGoalsHere(event, sprite, {afterLook = false, fromHand = false, noticed = false} = {}) {
    unfamiliarToy(event, sprite);
    // EventMusic runs after EventUnfamiliarSprite. Starting a song also clears
    // the investigation just added for a new Record Player (0x530ecf–0x530f37).
    if (event === 17 && sprite.type === 47 && goals.active().priority < 100 && !areWeAsleep()) {
      // Starting a record cancels the sit even when the search does not pick a dance (0x5326e2).
      goals.deleteAll(-1);
      if (awakeOnPillow()) interruptPillow();
    }
    // The goals the page draws from in the search of context 0 that an event about `sprite` makes, as goalsHere.
    const todo = searchEventGoals(event, sprite, drawRect(), shellRect(), Boolean(voice?.cry), poopDue(),
                            cries ? () => cryFilter(0) : null, okToDoStuff,
                            {afterLook, fromHand, canSleep, playing: goals.active().id === 22, energy: energy(), fullness: fullness(),
                             cryConcept: voice?.cry?.concept, favoriteFood: baby.favoriteFood, favoriteFoods,
                             favoriteToys: toyFavorites(), favoriteSprite: voice?.cry ? favoriteAssociation() : null,
                             activeTarget: goals.active().sprite,
                             noticed, chooseInstrument, traitFive, goalTraits: baby.goalTraits, spriteTraits: baby.spriteTraits,
                             spriteAssociations: baby.spriteAssociations, milliseconds: clock.performance?.now() ?? 0,
                             speechStage: baby.development[1], talking: goals.slots.some(goal => goal.id === 35),
                             recordPlaying: recordPlayer?.playing?.(), hasWord: hasTopic,
                             eating: goals.slots.some(goal => goal.id === 7 && goal.priority >= 98),
                             building: goals.slots.some(goal => goal.id === 21),
                             playingWithBlock: goals.slots.some(goal => goal.id === 23 && goal.sprite?.dataset?.toyKind === "block"),
                             inHand: inHand(sprite.toy ?? sprite),
                             percent: drawPercent});
    considerWant(todo, 0);
    return todo;
  }
  const seeksLive = walksLive && scripts?.actions[347] && scripts.variants?.[294]?.length &&
    [...scripts.variants[294], "bath-3-25-", "bath-25-3-"].every(liveGroup);
  function markSearch() {
    setJustOccurred(baby.dramaFive, shellFrame(), DRAMA_FIVE.period);
  }
  function considerWant(todo, context) {
    // The last filter in searches 0 and 3 (BabyGoalWantAndSeekSprite, 0x55092f).
    // GenerateNewGoal can search during a pillow sit (0x55ac03, 0x45418c). Goal 18 leaves +0x15f clear.
    // The chance of wanting the player comes before the active goal and inset tests.
    if (!seeksLive || (seat?.state !== "floor" && !awakeOnPillow()) || voice?.cry) return;
    const urgent = (times, {period, low, high}) =>
      urgencyOfOccurring(times, shellFrame(), period, low, high, random) === 100;
    if (!baby.want && urgent(baby.dramaEight, DRAMA_EIGHT)) {
      // The early visit limit uses this baby's RunUpdate count (+0x46c8, 0x550a1c).
      const early = baby.visits < rand2(5, 10, random);
      if ((baby.priorRunUpdates + baby.developmentTicks < EARLY_VISIT_UPDATES && early) || percentChance(10)) setWant(31, 50);
    }
    const active = goals.active();
    if (!baby.want || busyWithGoal() ||
        wantConcept(active.sprite) === baby.want.concept || (baby.want.concept === 96 && active.id === 21) ||
        (fullness() > 10 && recordPlayer?.playing?.()) || [10, 24].includes(active.id)) return;
    const [left, , right, bottom] = drawRect(), [l, , r, b] = shellRect();
    if (left < l + 100 || right > r - 100 || bottom > b - 100 || !urgent(baby.dramaFive, DRAMA_FIVE)) return;
    if (!percentChance(context === 0 ? 90 : 50)) {
      todo.push({name: "wantAndSeekSprite", weight: 100, priority: 99});
    }
  }
  function cryFilter(context) {
    // The rest of BabyGoalCry::Filter: the urgency of drama variable 3 (DramaManager::GetUrgencyOfOccuring, 0x543f1e).
    // Below 100 the goal answers only context 3 (0x543f2c), unless the active goal already targets the sprite the
    // baby cries for, at a percent draw of 100 less the urgency or more (0x543f77-0x543fb7). At 100 it answers at
    // a percent draw of 25 or more (0x543fce-0x543fe1).
    const urgency = urgencyOfOccurring(voice.dramaThree, shellFrame(), DRAMA_THREE.period, DRAMA_THREE.low,
                                       DRAMA_THREE.high, random);
    const target = goals.active().sprite;
    if (urgency < 100 && (context !== 3 || (wantConcept(target) >= 0 && voice.cry.concept === wantConcept(target)))) return false;
    return !percentChance(urgency < 100 ? 100 - urgency : 25);
  }
  const careGoal = ({name}) => name === "cry" || name === "poop" || name === "sleep";
  const goalAllowed = id => doc?.babyzBehaviorAllowed?.(id) !== false;
  function searchAndAdd(todo, wave = null) {
    // The goal a search draws goes in at its filter's priority: the one the music's filter or the play's gives, 99 for
    // the cry, the poop, the reaction to music and the suckle, and 75 for the others, with the toy its filter found.
    // A flying visitor has a live rectangle but no hand or closet ID.
    const allowedTodo = doc?.babyzBehaviorAllowed ? todo.filter(item => goalAllowed(GOAL_IDS[item.name])) : todo;
    const goal = drawGoal(allowedTodo, random);
    if (!goal) return;
    const grip = goal.grip ?? wave;
    if (goal.name === "playWithSprite") {
      if (rootedToy(goal.sprite) || (inHand(goal.sprite) && !grip?.held)) return;
      // IsSpriteInStrongContainer1 exempts a character holding the toy (0x5d6646).
      if (!toyThere(goal.sprite) && !peerToys(goal.concept).includes(goal.sprite)) return;
    }
    // A toy the baby wants gets priority 98 (BabyGoalPlayWithSprite::Filter, 0x54a6d6-0x54a6e8).
    const wanted = (goal.name === "playWithSprite" || goal.name === "playBlocks") && wantsToy(goal.sprite);
    goals.addGoal({id: GOAL_IDS[goal.name],
                   priority: wanted ? 98 : goal.priority ??
                     (["cry", "poop", "reactToMusic", "suckleSprite"].includes(goal.name) ? 99 : 75),
                   sprite: goal.sprite ?? null, peer: goal.peer, concept: goal.concept,
                   grip: goal.name === "playWithSprite" ? grip : null});
    // Standing practice and a dance can also displace the sit at 99 (0x5507e8, 0x54c9e8).
    // Check the winning slot. A lower priority goal leaves the sit active.
    if (seat?.state === "pillow") interruptPillow();
  }
  // The suckle of the sprite in the hand on the floor (babyz/illness.md#the-medicine-on-the-pages), where the pose view
  // holds the refusal's metascript 347 and the page draws the walk, the high chair's suckle actions 62 and 651, and the
  // transitions from state 24 to state 16 and back, live.
  const sucklesHeld = walksLive && Boolean(scripts?.actions["347"]) &&
    ["suckle-a-", "suckle-b-", "music-3-16-", "music-16-3-"].every(liveGroup) &&
    ["reach-24-3-", "crib-24-3-"].some(liveGroup);
  const eatsOffered = walksLive && Boolean(actions[346] && actions[347]) && liveGroup("floor-bite-") &&
    Boolean(doc.getElementById("layered-hand-bite"));
  const eatsLoose = eatsOffered && holdsLive && Boolean(variants[376]) &&
    ["eat-held-9-11-", "eat-held-"].every(liveGroup);
  function lookEvent() {
    // HandleEvents searches before the new glance (0x53032a-0x5303ad). An investigation
    // or Look Around can lead to a playmate's toy. Teaching and seeking already queue
    // their own approach, which can end in one update with the toy still in that hand.
    const {toy, includePeerToy} = seat.lookedAtToy;
    seat.lookedAtToy = null;
    if (toy.nonGrabbableFlyingSprite || toy.type === 12) {
      // The bunny can start a chase even though it fails the test for investigation.
      if (toy.type === 12 ? seat.state === "floor" && roomVisitors().includes(toy) : canInvestigate(toy)) {
        searchAndAdd(eventGoalsHere(21, toy, {afterLook: true}));
      }
      return;
    }
    if (seat.state !== "floor" || (!toyThere(toy) && !(includePeerToy && peerToys().includes(toy))) ||
        toy === carried || scene.dataset?.heldToy === toy.id ||
        toy.dataset.blockStructure === "member" || !measurable(toy) ||
        (toy.dataset.toyKind === "block" && !blocksLive) || (handFood(toy) !== undefined && !eatsLoose)) return;
    const sprite = toySprite(toy);
    if (sprite.noisy > 0 && !playsMusic) return;
    searchAndAdd(eventGoalsHere(21, sprite, {afterLook: true}));
  }
  function toySprite(toy) {
    // Reuse the sprite the toy sends with its own events, including a moving car's live rectangle.
    const detail = {};
    toy.dispatchEvent?.(new CustomEvent("babyz-toy-sprite", {detail}));
    return detail.sprite ?? toy;
  }
  const greetings = walksLive && Boolean(actions[664] && actions[665]);
  const onFloorOrPillow = place => place?.state === "floor" || place?.state === "pillow";
  // The shell keeps its launch time through room changes (0x4cb8cf-0x4cb8e6).
  if (greetings) baby.sessionStart ??= Math.floor((clock.performance?.timeOrigin ?? clock.Date.now()) / 1000);
  function visiblePlaymate(pose) {
    // The Area's BabyMatch includes the crib, couch and changing table (0x5cd757-0x5cd79d).
    // An awake baby there can notice a playmate without leaving its ledge.
    const other = hands.get(pose);
    const free = place => place?.state === "floor" ? !place.floorFed && !place.suckle && !place.play?.eating
      : place?.state === "couch" || place?.state === "table" ||
        ((place?.state === "crib" || place?.state === "pillow") && !place.asleep);
    return other && inView(roomPose) && inView(pose) && free(seat) && free(other.seat()) ? other : null;
  }
  function playmateOnFloor(pose, fromPillow = false) {
    const other = visiblePlaymate(pose);
    return other && other.seat().state === "floor" &&
      (seat.state === "floor" || (fromPillow && seat.state === "pillow")) ? other : null;
  }
  function alreadyInvolvedWith(pose, glance = false) {
    // AlreadyInvolvedWith (0x5605d8) checks both sprites throughout the queue. For a glance,
    // EventBaby also checks the active goal regardless of priority (0x531367).
    return goals.slots.some((slot, i) => (slot.priority >= 98 || (glance && i === 0)) &&
      (slot.sprite === pose || slot.peer === pose));
  }
  function searchPlaymates() {
    // GenerateNewGoal (0x453d46–0x453fef) tests a zero impression and the last entry
    // of each baby's throw list. After a hit, the other must have thrown more
    // recently and more than ten whole minutes ago before this baby tries again.
    // The Area's BabyMatch includes a pillow sit on either side (0x453c16).
    // A throw at 98 can wait behind the thrower's own sit at 99.
    if (!onFloorOrPillow(seat)) return;
    for (const [pose, other] of hands) {
      if (pose === roomPose || !visiblePlaymate(pose) || alreadyInvolvedWith(pose)) continue;
      const relation = baby.relations.get(other.baby);
      if (relation?.value !== 0) continue;
      if (relation.lastThrow !== undefined) {
        const reply = other.baby.relations.get(baby)?.lastThrow;
        if (reply === undefined) continue;
        const time = now();
        const elapsed = Math.trunc((time - reply) / 60);
        if (elapsed <= 10 || Math.trunc((time - relation.lastThrow) / 60) <= elapsed) continue;
      }
      // Context 2 can also draw the cry and diaper goals. The throw names its
      // target here, before the pick-up (0x54f5d0–0x54f627, 0x54f676–0x54f7a7).
      const todo = goalsHere(2).filter(goal => goal.name === "cry" || goal.name === "poop");
      if (okToDoStuff() && !voice?.cry && !areWeAsleep() && baby.development[3] >= 4) {
        const sprite = findGift();
        if (sprite) todo.push({name: "throwSpriteAtSprite", sprite, peer: pose, weight: 200, priority: 98});
      }
      searchAndAdd(todo);
    }
  }
  function meet(pose, event = 19) {
    const other = visiblePlaymate(pose);
    if (!other) return;
    const relation = baby.relations.get(other.baby);
    if (!relation) {
      // A first encounter copies an existing impression or draws one for both babies
      // (HandleEvents 0x530a54-0x530b52, SetRelationshipValueToOtherBaby 0x57e054).
      const known = other.baby.relations.get(baby);
      const value = known?.value ?? (percentChance(75) ? 100 : 0);
      baby.relations.set(other.baby, {value, lastInteraction: 0});
      if (!known) other.baby.relations.set(baby, {value, lastInteraction: 0});
      // HandleEvents starts an introduction before EventBaby sees the tickle.
      if (event === 27) event = 19;
    }
    // A ledge keeps its priority 100 sit. On a pillow goal 18 runs at 99 with the
    // event gate clear. A greeting at 98 can wait for the sit to end (0x5477f8, 0x5ca8a9).
    const canReply = onFloorOrPillow(seat), partnerCanReply = onFloorOrPillow(other.seat());
    if ((!canReply && !partnerCanReply) || (event === 27 && other.seat().state !== "floor")) return;
    if ((event === 19 || event === 27) && alreadyInvolvedWith(pose, event === 19)) return;
    let priority = 98;
    if (event === 19) {
      let reply = 24;
      if (relation && relation.lastInteraction >= baby.sessionStart) {
        // A meeting before launch still gets the first greeting. After that,
        // wait over 45 seconds, then try a familiar approach (0x53151b-0x531574).
        if (now() - relation.lastInteraction <= 45 || !actions[667] || !actions[668] || !percentChance(4)) return;
        if (!percentChance(80)) {
          // BringSpriteToSprite starts with an empty toy slot (0x5316c9-0x53176e).
          // A giver sitting on a pillow waits to choose the toy until the sit ends.
          if (holdsLive && canReply && goalAllowed(2)) goals.addGoal({id: 2, peer: pose, priority: 98});
          return;
        }
        reply = 25;
      }
      event = reply;
      // Deliver on the partner's own update. A lift cancels a pending visit.
      if (partnerCanReply) (other.seat().greetings ??= []).push({pose: roomPose, event, source: seat.visit ??= {}});
    } else if (event === 27) {
      // A tickled playmate can draw a look at the player and a sound of
      // type 5 or 1, or a familiar gesture without a reply (0x531ef1-0x5322df).
      const active = goals.active().priority;
      if (active === 100 || percentChance(20)) {
        if (goals.free.look) {
          divert("player", true);
          const sound = relation.value > 0 ? 23 : 118;
          if (doc.getElementById("layered-" + sound)) requestSound(sound);
        }
        return;
      }
      if (!actions[667] || !actions[668]) return;
      priority = Math.max(priority, active);
      event = 25;
    }
    if (!canReply || !goalAllowed(10)) return;
    // Each partner chooses its own gesture (0x5317ef and 0x531927).
    const action = (event === 25 ? 667 : 664) + (baby.relations.get(other.baby).value > 0 ? 0 : 1);
    goals.addGoal({id: 10, priority, sprite: pose, action});
    interruptPillow();
  }
  function busyWithGoal() {
    // Execute sets +0x15f on a drop, No, repetition and teaching (0x544468,
    // 0x54cb52, 0x54cbef, 0x54f0be). Before Execute the new token still has
    // the clear byte from InternalInitialize (0x5aa29f).
    const goal = goals.active();
    return goal.status !== 0 && ([6, 8, 11, 20, 22, 26, 28, 29, 33, 36].includes(goal.id) ||
      (goal.id === 21 && goal.phase === 2));
  }
  function receiveGift(pose, toy) {
    // Event 26 reaches the recipient while the other baby can still hold the toy.
    // Check the active priority, byte +0x15f, sleep and crying before replacing any goals (0x531a5f-0x531b05).
    const other = playmateOnFloor(pose, true);
    if (!other || !holdsLive || goals.active().priority >= 100 || busyWithGoal() || voice?.cry ||
        scene.dataset?.heldToy === toy.id || (!other.holding(toy) && !toyThere(toy))) return;
    // Event 26 bypasses AlreadyInvolvedWith even with a greeting from the same
    // baby waiting (0x5605d8). Delete the sit as well before starting either goal.
    goals.deleteAll(-1);
    const concept = wantConcept(toy);
    // Event 26 tests the concept (0x531b4f). AddGoal can teach the first pronunciation before plan 39 asks for it.
    if (concept > 30 && voice?.tones && goalAllowed(35)) {
      goals.addGoal({id: 35, priority: 99, sprite: toy, concept});
    }
    goals.addGoal({id: 23, priority: 98, sprite: toy, action: 1});
    interruptPillow();
  }
  function chestEvent(toy) {
    // HandleEvents maps trait 2 from 75 down to 50, truncating before adding
    // the lower bound (0x53075a–0x530856, 0x5da6bd–0x5da7c7).
    if (percentChance(50 + Math.trunc((1 - goalTrait(2) / 100) * 25))) {
      goals.putAway(toy);
      interruptPillow();
      if (seat.state === "sleep" && goals.active().id !== 32) {
        leaveFloorSleep();
        enterFloor();
      }
      return;
    }
    // A miss reaches GotPlayedWith and the ordinary search. The house keeps a toy
    // in the chest out of reach even when the lid is open.
    onFeeding?.("played");
    if (seat.state !== "floor") return;
    const todo = eventGoalsHere(1, toySprite(toy), {fromHand: true});
    searchAndAdd(toy.dataset.chestSlot === undefined ? todo : todo.filter(goal => !goal.sprite));
  }
  function glanceEvent() {
    // BabySprite::HandleEvents (VA 0x53012b), which RunUpdate calls after HandleBiorhythms (0x58816a), takes the event
    // the glance sent about the toy in the hand (attend). For event 20 it keeps the rest of the shown action of an
    // active goal 19, the pause, or 17, the look around at the toys
    // (ResetStack(0, 5), 0x5304df-0x53053d), and searches the goals of context 0 with the event (0x531036-0x531062,
    // searchEventGoals). The page takes fields 0x4788, 0x46b8 and 0x4744, whose tests come first, as clear.
    // With the cursor second, events 20 and 21 count as play. Event 19 does not (0x53100b–0x531030).
    if (seat?.putAway) {
      const toys = seat.putAway;
      seat.putAway = null;
      for (const toy of toys) chestEvent(toy);
    }
    if (seat?.greetings) {
      for (const {pose, event, toy, source} of seat.greetings) {
        if (source && hands.get(pose)?.seat()?.visit !== source) continue;
        if (event === 26) receiveGift(pose, toy);
        else meet(pose, event);
      }
      seat.greetings = null;
    }
    if (!glance) return;
    const {toy, event, peer} = glance;
    glance = null;
    if (peer) return meet(peer);
    if (event === 20 || event === 21) onFeeding?.("played");
    // The sit leaves +0x19 clear (0x547814, 0x53073c). A bottle or dropper can win
    // the usual event 20 search at the sit's own priority of 99 (0x54e238, 0x5ca8a9).
    if (seat?.state !== "floor" && !(awakeOnPillow() && event === 20 && toy.dataset.suckle !== undefined)) return;
    if (seat.play?.eating || toy === carried) return;
    if (seat.floorFed) {
      if (event === 20) offerNextBite(toy);
      return;
    }
    if (toy.dataset.toyKind === "block") {
      if (!blocksLive || (event !== 20 && scene.dataset?.heldToy === toy.id) || toy.dataset.blockStructure) return;
    } else if (handFood(toy) !== undefined ? !eatsOffered :
               event === 20 && toy.dataset.suckle !== undefined ? !sucklesHeld : !walksLive) {
      return;
    }
    if (event === 20 && [17, 19].includes(goals.active().id)) keepRest();
    // A glance at the cursor's toy and a wave share the play filter (0x54a646, 0x54a65e).
    // Keep this grip only. A later grab of the same toy is a new offer.
    searchAndAdd(eventGoalsHere(event, toySprite(toy), {noticed: true}), event === 20 ? toy.babyzGrip : null);
  }
  // An awake pillow sit has priority 99 and leaves +0x19 and +0x15f clear
  // (0x5ca8a9, 0x547814, 0x547851–0x54786f). A landing asleep goes straight to goal 32.
  const canSearchForCare = () => onFloorOrPillow(seat);
  function poopDue() {
    // BabyGoalPoop::Filter needs the countdown run out, byte +0x15f clear and a diaper status
    // other than 2 (0x54bbc9, 0x54bbe2).
    const diaper = baby.diaper;
    return Boolean(diaper) && canSearchForCare() && diaper.countdown < 1 && diaper.status !== 2 &&
      !busyWithGoal();
  }
  function setDiaper(status) {
    // SetDiaperStatus (slot +0x164, 0x590b8b): status 1 keeps the time, time(), and restarts the poop countdown at
    // rand2(30, 90) x 14 x 60 (0x590bdc-0x590c03). Only the first soiling starts +0x46f0 (0x590c0c–0x590c3d).
    baby.dirtySince = status === 1 ? baby.dirtySince ?? baby.developmentTicks : null;
    const diaper = baby.diaper;
    if (diaper) {
      diaper.status = status;
      if (status === 1) Object.assign(diaper, {time: now(), countdown: rand2(30, 90, random) * 840});
    }
    const audio = doc.getElementById("held-audio");
    if (audio) audio.dataset.diaperStatus = String(status);
  }
  function soil() {
    // Plan 28's SetDiaperStatus(1), which the page sends as babyz-diaper for the storage to keep.
    setDiaper(1);
    onFeeding?.("diaper", {status: 1});
  }
  function changeDiaper(status) {
    // The changing table's SetDiaperStatus, 0 or 2, sent in the same way. A page whose pose view holds no poop keeps
    // no diaper record and keeps the status on #held-audio only. A clean diaper does not end a cry about concept 33:
    // HandleBiorhythms draws its chance to stop that cry only while the diaper is dirty (0x55a96c-0x55aaa3).
    setDiaper(status);
    onFeeding?.("diaper", {status});
  }
  // What the baby wears (babyz/clothing.md#in-the-browser). The module that draws the baby live keeps it, answers about
  // it and changes it (live-models.mjs, babyz-baby-clothes). A page that shows prepared frames only, or whose
  // installation has no White Diaper to prepare, keeps no more than whether the baby wears its diaper, which the tub
  // also takes off.
  let bare = false;
  function clothes(request = {}) {
    const detail = {...request};
    doc.dispatchEvent?.(new CustomEvent("babyz-baby-clothes", {detail}));
    if (detail.state) return detail;
    if (request.need) bare = false;
    const taken = !bare && request.table && DIAPER_BALLS.includes(request.take) ? WHITE_DIAPER : null;
    const removed = request.all && !bare ? [{name: WHITE_DIAPER, kind: 1}] : [];
    if (taken || request.all) bare = true;
    return {...detail, taken, kind: taken ? 1 : undefined, removed, balls: bare ? [] : DIAPER_BALLS, diapered: !bare};
  }
  function loadDiaper() {
    // LoadBabyBiorhythms skips the draw (0x58c48f) on a short return. Storage supplies the saved
    // countdown then, including zero. A dirty diaper on a new visit takes the load time and draws
    // again through SetDiaperStatus (0x58cbb2-0x58cbd5). A group change continues the old countdown.
    const countdown = stored?.diaperCountdown !== undefined ? Number(stored.diaperCountdown) :
      (percentChance(20) ? rand2(2, 5, random) : rand2(2, 30, random)) * 840;
    const dirty = diaperStatus() === 1;
    baby.diaper = {status: diaperStatus() === 2 ? 2 : 0, time: Number(stored?.diaperTime ?? 0), countdown,
                   block: baby.pendingBlock ?? 0};
    if (dirty && baby.pendingBlock !== undefined && stored?.diaperCountdown !== undefined) baby.diaper.status = 1;
    else if (dirty) setDiaper(1);
    // All rooms share this baby. Read the current count at save time without writing every update.
    onSignal(doc, "babyz-diaper-clock", event => {
      Object.assign(event.detail, {countdown: baby.diaper.countdown, time: baby.diaper.time});
    });
  }
  function wantsToy(toy) {
    return Boolean(baby.want && baby.want.concept === wantConcept(toy));
  }
  function wantUrgency() {
    const {period, low, high} = DRAMA_FOUR;
    return urgencyOfOccurring(baby.dramaFour ?? [], shellFrame(), period, low, high, random);
  }
  function changeWant(next) {
    const changed = (baby.want?.concept ?? -1) !== (next?.concept ?? -1);
    baby.want = next;
    if (changed) onFeeding?.("request", {concept: next?.concept ?? -1});
  }
  function setWant(concept, strength) {
    // SetWhatICurrentlyWant (0x52fbd0) keeps the concept, strength and frame separately from the
    // word the baby would like to say. Even a draw of -1 marks the drama variable.
    const start = shellFrame(); // The shell frame at +0x67c (0x52fbf2–0x52fbfe) includes time in the hand.
    changeWant(concept === -1 ? null : {concept, strength, start});
    if (baby.dramaFour) setJustOccurred(baby.dramaFour, start, DRAMA_FOUR.period);
  }
  function chooseConcept(choices) {
    return choices.length ? choices[rand2(0, choices.length - 1, random)] : -1;
  }
  function favoriteConcept(food) {
    // GetAFavoriteConcept appends the current favorite to a copy of the list (0x58fd11-0x58fe90).
    if (!food) return chooseConcept(favoriteToyConcepts());
    return chooseConcept(baby.favoriteFood === -1 ? favoriteFoods : [...favoriteFoods, baby.favoriteFood]);
  }
  function pickFavoriteFood(choose) {
    // PickNewFavoriteCurrentFood (0x58fa3a-0x58fb11) tries the foods that pass DoIHateConcept.
    const foods = [BOTTLE_CONCEPT, ...Object.values(HAND_FOOD_CONCEPT)];
    const next = choose ? chooseConcept(foods.filter(food => !dislikesFood(food))) : -1;
    // The original dates every draw, even the same food or no food (0x58fb19–0x58fb37).
    baby.favoriteFood = next;
    onFeeding?.("favorite-food", {concept: next, time: now()});
  }
  function pickFavoriteToy(choose) {
    // PickNewFavoriteCurrentToy (0x58f822) tries every concept from 88 through 107. An existing
    // favorite excludes the others and a listed dislike always fails (DoIHateConcept, 0x590a39).
    const choices = [];
    if (choose) {
      for (let toy = 88; toy <= 107; toy++) {
        if ((baby.favoriteToy === -1 || baby.favoriteToy === toy) && !dislikedToys.includes(toy)) choices.push(toy);
      }
    }
    baby.favoriteToy = chooseConcept(choices);
    baby.favoriteToyTime = now();
    onFeeding?.("favorite-toy", {concept: baby.favoriteToy, time: baby.favoriteToyTime});
  }
  function pickSomethingToWant(hungry) {
    // PickSomethingToWant(0) (0x52fa71) first tries the player (31). Below fullness 70 it can
    // choose food, with a second try for a toy if the food list was empty. Hunger always asks for food.
    let concept = !hungry && percentChance(60) ? 31 : -1;
    const food = hungry || (fullness() < 70 && percentChance(10));
    if (concept === -1) concept = favoriteConcept(food);
    if (concept === -1 && food && !hungry) concept = favoriteConcept(false);
    if (concept === -1 || percentChance(20)) {
      if (food) pickFavoriteFood(true);
      else pickFavoriteToy(true);
      concept = favoriteConcept(food);
    }
    setWant(concept, 50);
  }
  function hunger() {
    // HandleBiorhythms asks for food at fullness below 10 or at 5 percent below 30 (0x55a5e6).
    const level = fullness();
    // Only the branch without a request can clear +0x46f4, and only above 10 (0x55a627–0x55a65a).
    if (level >= 30 || (level >= 10 && !percentChance(5))) {
      if (level > 10) baby.hungrySince = null;
      return;
    }
    if (level < 10) baby.hungrySince ??= baby.developmentTicks;
    if (!poops || (doc.getElementById("babyz-saved-baby") && stored?.favoriteFood === undefined)) return;
    pickSomethingToWant(true);
  }
  function shortenCountdown(diaper) {
    // HandleBiorhythms checks the Area's direct BabyMatch list before the baby's fullness
    // (0x55a6c7–0x55a893).
    const time = now();
    const minutes = ({time: last = 0}) => Math.trunc((time - last) / 60);
    let roomReady = true;
    for (const [pose, other] of hands) {
      if (!areaBaby(pose, other.seat())) continue;
      const clock = other.baby.diaper;
      if (!clock || minutes(clock) <= 10 || clock.countdown <= 1680) {
        roomReady = false;
        break;
      }
    }
    // The 5% draw still runs for a full baby. RunUpdate increments +0x46c8 before the room entrance delay.
    if (((roomReady && percentChance(5)) || fullness() > 80) && diaper.countdown > 1680 &&
        baby.priorRunUpdates + baby.developmentTicks > EARLY_VISIT_UPDATES && minutes(diaper) > 30) {
      diaper.countdown = rand2(15, 120, random) * 14;
    }
  }
  function biorhythms() {
    driftCare();
    // Field 0x46e0 counts these updates across rooms. At 1,209,600 the count starts over and
    // XBrain::Increment raises brain 8 by six (0x55a28d-0x55a302).
    const updates = baby.priorUpdates + activeTicks();
    if (updates % 1209600 === 0) onFeeding?.("age");
    // HandleBiorhythms (slot +0x694, 0x55a218), which RunUpdate calls before UpdateGoals (0x58814c, 0x5881a7). Each
    // update counts the poop countdown down to 0 (0x55a4d2-0x55a514). Its block runs when the count at field 0x46e4 is
    // below 1, which it then sets to 140, and otherwise the count drops by 1 (0x55a524-0x55a5a8). The block's test of
    // the active goal's byte 0x19 always passes, as no goal sets it (Goal::Goal, 0x5aa69f). The page starts the count
    // at 0.
    if (!poops) {
      // A standalone Kitchen has the saved illness values without the poop scripts. Run the same first
      // update and every 141st thereafter on the baby's clock, even across a change of chair action.
      if (rest?.brain5 !== undefined && (updates - 1) % 141 === 0) {
        handleSickness();
        hunger();
      }
      return;
    }
    if (!baby.diaper) loadDiaper();
    const diaper = baby.diaper;
    diaper.countdown = Math.max(0, diaper.countdown - 1);
    if (diaper.block > 0) {
      diaper.block--;
      return;
    }
    diaper.block = 140;
    handleSickness();
    // RunUpdate checks hunger (0x55a5dd–0x55a64c) and the diaper (0x55a96c–0x55aaa3) before
    // state dispatch, even in the hand or during a fall (0x58814c–0x5881df).
    hunger();
    shortenCountdown(diaper);
    dirtyDiaper(diaper);
    // After ten seconds a percent draw can clear the want while leaving the favorite (0x55aaa3-0x55ab5e).
    const want = baby.want;
    if (want && shellFrame() - want.start >= 140 && percentChance(Math.max(25, Math.trunc((100 - want.strength) / 2)))) {
      changeWant(null);
    }
    // After SearchAndAddGoal(1), HandleBiorhythms can call GenerateNewGoal even while a
    // goal is active (0x55ab75–0x55ac03). With shell byte 0x2b clear the chance is 15 percent.
    // Carrying and landing still reach the rest of the block.
    if (canSearchForCare()) {
      searchAndAdd(goalsHere(1).filter(careGoal));
      if (percentChance(15)) generateGoal();
    }
    // At its end the block gives a baby awake the hiccups at percentChance(1) and then percentChance(30)
    // (0x55ac16-0x55ac77).
    if (percentChance(1) && percentChance(30) && !areWeAsleep()) baby.hiccups = true;
    // A baby with no word in mind may choose a family word or one about an object (0x55ac84).
    if (voice?.words && voice.wanted === -1 && percentChance(25)) {
      if (percentChance(50)) wantWord(rand2(35, 36, random));
      else if (percentChance(10)) wantWord(rand2(88, 116, random));
    }
    // The last check in the block asks for something at the urgency of drama variable 4, then at
    // 20 percent (0x55ad3a-0x55ada0). The page starts the variable with live toy play on entry.
    if (baby.dramaFour && percentChance(wantUrgency()) && percentChance(20)) pickSomethingToWant(false);
  }
  function dirtyDiaper(diaper) {
    // A dirty diaper (0x55a96c-0x55aaa3): without a word it wants to say, the baby wants to say concept 33's at
    // percentChance(5) (slot +0x614, 0x55a980-0x55a9ba). More than 15 whole minutes, difftime of time() and the
    // diaper's time over 60.0, truncated, and a percentChance(5) start a cry about concept 33 (0x55a9c0-0x55aa45).
    // Otherwise a baby that cries about concept 33 stops at percentChance(10) (IsThisWhatIAmCryingAbout, slot +0x5e8,
    // 0x52fa05, called at 0x55aa5d).
    if (diaper.status === 1 && voice) {
      if (voice.wanted === -1 && percentChance(5)) wantWord(33);
      if (Math.trunc((now() - diaper.time) / 60) > 15 && percentChance(5)) setCryingStage(areWeAsleep() ? -1 : 0, 33);
      else if (voice.cry?.concept === 33 && percentChance(10)) setCryingStage(-1);
    }
  }
  function environment() {
    // The rest of HandleMiscEnvironment (0x5564a8) after the offer. While the baby cries, every 70th shell frame
    // searches context 3, as GenerateNewGoal does, and adds the drawn goal (SearchAndAddGoal(3), 0x5572ea-0x557337):
    // the page searches on the floor or a pillow. Tears that are up dry, TearsWellUp(false), in each update of a
    // baby that does not cry (0x557340-0x55736b).
    if (!voice) return;
    if (!voice.cry) {
      if (voice.tears.up) tearsWellUp(false);
    } else if (canSearchForCare() && shellFrame() % 70 === 0) searchAndAdd(goalsHere(3));
  }
  function handBorderPoint(chest) {
    // GetHandBorderPoint (0x559114) compares the hands, except that near the
    // chest each raised hand gives way to its matching foot (balls 59 and 60).
    const data = doc.getElementById(shownId()).dataset;
    const paws = data.paws.split(" ").map(point => point.split(",").map(Number));
    let air = Number(data.air ?? 0);
    if (air & 24) {
      // IsSpriteJuxtaposedWithShelf1(false) accepts either horizontal edge
      // in the chest's band or a draw point below the chest centre (0x5d636d).
      if (!chest) air = 0;
      else {
        const [left, top, right, bottom] = drawRect();
        const [l, t, r, b] = chest;
        const beside = ((l <= left && left <= r) || (l <= right && right <= r)) &&
          t - Math.trunc((bottom - top) / 2) < bottom && bottom < b;
        if (!beside && Math.trunc((top + bottom) / 2) <= Math.trunc((t + b) / 2)) air = 0;
      }
    }
    const [ax, ay] = paws[air & 8 ? 2 : 0], [bx, by] = paws[air & 16 ? 3 : 1];
    const [x, y] = translation();
    return (turn < -64 || turn > 64 ? ay < by : by < ay) ? [x + ax, y + ay] : [x + bx, y + by];
  }
  function dodge() {
    // HandleDodging (slot +0x68c, VA 0x557a76) stops the crawling baby at another baby, the chest, Block Bucket,
    // plants or books (babyz/autonomous-play.md#toys-in-the-way). While byte 0x51ec is set and the
    // baby's rectangle lies at least 50 pixels inside the shell's left, right and bottom (VA 0x557ae4-0x557b80), it
    // takes the point of the leading hand (handBorderPoint) and each such sprite whose host is the room and that the
    // hand does not hold (slot +0x438). A sprite's depth line lies a quarter of its height, truncated, above its
    // bottom. The hand runs into the sprite when it lies strictly between the sprite's left and right edges and has,
    // since the update before, come down across the depth line or up across the bottom, each with 2 pixels to spare,
    // or when it lies from the depth line to just above the bottom (VA 0x5580b6-0x5581cb). The baby then goes back to
    // its draw point of the update before (SetDrawPoint, slot +0x44, VA 0x558631). Each update keeps the hand's point
    // after that and the draw point, and one with the rectangle nearer an edge the draw point alone (VA 0x557c94,
    // 0x559044-0x55908a). Keep the size of the last actual hit (0x5200) for the next update.
    // A mere overlap can keep the drawing side but does not divert a walk to a floor toy.
    stopSize = 0;
    chestFront = peerFix = undefined;
    if (!horizonPush || !doc.getElementById(shownId()).dataset.paws) return;
    let [left, top, right, bottom] = drawRect();
    const [shellLeft, , shellRight, shellBottom] = shellRect();
    if (left >= shellLeft + 50 && right <= shellRight - 50 && bottom <= shellBottom - 50) {
      // InitCase makes the chest a prop, kind 4 (VA 0x6812ec), so it participates in dodging alone.
      const chest = scene.querySelector?.("#babyz-chest");
      const shelf = chest?.dataset?.drawRect && chest.getAttribute("display") !== "none"
        ? chest.dataset.drawRect.split(",").map(Number) : null;
      const [hx, hy] = handBorderPoint(shelf), [beforeX, beforeY] = leadHand;
      const obstacles = shownToys().filter(toy => dodgeable(toy) && toy !== carried &&
        scene.dataset?.heldToy !== toy.id && measurable(toy));
      if (shelf && scene.dataset?.heldToy !== chest.id) obstacles.push(chest);
      // BabySprite sets GetDodgeable but clears both bump flags (0x580e44–0x580e64).
      // HandleDodging skips the crawler itself and anyone in the hand or on another host (0x557f31–0x558060).
      for (const [pose, other] of hands) {
        if (pose !== roomPose && !pose.dataset.held && areaBaby(pose, other.seat())) obstacles.push(pose);
      }
      let touching = false;
      for (const obstacle of obstacles) {
        const [l, t, r, b] = obstacle === chest ? shelf : hands.get(obstacle)?.peer() ?? heldRect(obstacle);
        const depth = b - Math.trunc((b - t) / 4);
        const down = hy >= depth - 2 && beforeY <= depth + 2, up = hy <= b + 2 && beforeY >= b - 2;
        const hit = lastPlace && hx > l && hx < r && (down || up || (hy >= depth && hy < b));
        if (hit) {
          // A hand already inside the band uses the baby's turn. Keep the first side until clear
          // (field 0x5218, VA 0x5581e5-0x558247, 0x5585c6-0x558602, 0x559013-0x559025).
          stopSize = Math.max(r - l, b - t);
          dodgeSide ||= up || (!down && Math.abs(turn) > 64) ? 1 : 2;
          const [x, y] = translation(), [px, py] = drawPoint([left, top, right, bottom]);
          roomPose.setAttribute("transform", `translate(${x + lastPlace[0] - px} ${y + lastPlace[1] - py})`);
          // Later playmates can take the drawing link only where the baby actually stopped (0x558bde).
          [left, top, right, bottom] = drawRect();
          // Of these sprites only the chest is bumpable. Draw before testing its height below the
          // horizon. The hand may push one pixel per axis in the direction of the turn and approach
          // (VA 0x558726-0x558758, 0x5588a1-0x5589bd, 0x558a45).
          if (obstacle === chest && percentChance(3) && b - floorAt(Math.trunc((l + r) / 2)) > 75) {
            let dx = Math.sign(hx - beforeX), dy = Math.sign(hy - beforeY);
            if (dx !== (turn > 0 ? -1 : 1)) dx = 0;
            if (dy !== (dodgeSide === 1 ? -1 : 1)) dy = 0;
            if (dx || dy) chest.dispatchEvent(new CustomEvent("babyz-chest-bump", {detail: {dx, dy}}));
          }
        }
        // HandleDodging marks the crawler behind the obstacle for side 2 and in front for side 1.
        // Before a stop use the hand relative to its bottom (0x558bde–0x558d72). The last
        // matching sprite gets the one link at +0x4414, with mode 0 behind or 3 in front.
        if (hit || (l < right && t < bottom && left < r && top < b)) {
          touching = true;
          const front = dodgeSide ? dodgeSide === 1 : hy >= b;
          if (obstacle === chest) chestFront = !front;
          else if (hands.has(obstacle)) peerFix = {baby: obstacle.ownerSVGElement, front};
        }
      }
      if (!touching) dodgeSide = 0;
      leadHand = handBorderPoint(shelf);
    }
    lastPlace = drawPoint(drawRect());
  }
  function collide() {
    // HandleCollisions (slot +0x690, VA 0x55946a) nudges the toys that the crawling baby's paws meet
    // (babyz/autonomous-play.md#toys-in-the-way). It acts in every fourth shell update (VA 0x5594d6-0x5594dc) while
    // byte 0x51ec is set, with the box about universal balls 6 to 9 and 2, balls 90, 91, 59, 60 and 81 (MapFromUBall,
    // VA 0x5596da-0x5597ce), which the frames give as their paws and pickup center, and with the room's toys
    // (GetAllToys, slot +0x488, VA 0x559670), in the Area's drawing order. It leaves out the toy
    // the baby last went to (field 0x4680), the interactor (field 0x540c), a dodgeable toy, a toy the baby holds
    // or the cursor holds (slot +0x444, 0x649bf0), and one outside the room such as a toy on a high chair tray
    // (VA 0x559b92-0x559d20). A toy goes on when its bottom lies below the horizon at its draw point (VA 0x559dc3) and
    // the lower half of its draw rectangle meets the box, edges apart (VA 0x559dfe-0x559ee3). A pillow, toy type 40,
    // or the Floor Piano, toy type 37, cuts the box to its lowest 25 rows for itself and every toy after it
    // (VA 0x559e5d-0x559ea8), and a pillow counts only in state 33, the locomotion (field 0x45b4, VA 0x559f30), which
    // the page keeps as seat.locomote.
    // A toy that is not rooted and that GetBumpable answers true for (slots +0x334 and +0x224, VA 0x559f89, 0x559fc9)
    // gets a velocity to one side of the baby's heading (SetVelocity, slot +0x374, VA 0x55a0e0): the turn plus
    // rand2(-64, -40) where NormalizeAngleFunc of the turn less the angle from the toy's draw point to the baby's
    // (GetAngleBetweenSprites2, slot +0x424) is below 1, and plus rand2(40, 64) otherwise, with a length of
    // rand2(5, 15) (ProjectPoint, VA 0x4f8da1). The baby then uses a toy that GetBumpuseable answers true for, every
    // toy of the pages, at percentChance(80) (slots +0x228 and +0x354, VA 0x55a113-0x55a175). The movable toy module
    // moves and uses the toy that the events name (web/babyz/intercom.mjs). The original skips blocks while the
    // baby plays with them (goal 21 or state 8, 0x559696-0x5596a9). Only a block hosting others can be nudged
    // (GetBumpable, 0x554e10). A separate SetUsed releases it from the structure (0x61952b).
    if (shellFrame() % 4 || !horizonPush) return;
    // State 32 keeps the pillow as the interactor (+0x540c, 0x5cab6d).
    const interactor = awakeOnPillow() ? seat.pillow : interactorToy;
    const data = doc.getElementById(shownId()).dataset;
    if (!data.paws) return;
    const [x, y] = translation();
    const points = [...data.paws.split(" "), data.grabCenter].map(point => point.split(",").map(Number));
    const xs = points.map(([px]) => x + px), ys = points.map(([, py]) => y + py);
    const [left, right, bottom] = [Math.min(...xs), Math.max(...xs), Math.max(...ys)];
    let top = Math.min(...ys);
    const at = drawPoint(drawRect());
    // GetAllToys lists the room's toys before any collision. A member freed as its base moves waits for
    // the next pass, even if the room draws it after the base (0x559670, 0x559cc3-0x559d20).
    for (const toy of areaToys()) {
      const kind = toy.dataset.toyKind;
      if ((kind === "block" && goals.active().id === 21) || dodgeable(toy) ||
          toy === locomotionTarget || toy === interactor ||
          toy === carried || scene.dataset?.heldToy === toy.id) continue;
      const rect = heldRect(toy);
      if (floorAt(drawPoint(rect)[0]) >= rect[3]) continue;
      if (TOY_TYPES[kind]) top = bottom - 25;
      const middle = rect[1] + Math.trunc((rect[3] - rect[1]) / 2);
      if (!(left < rect[2] && top < rect[3] && rect[0] < right && middle < bottom) ||
          (TOY_TYPES[kind] === 40 && seat.locomote?.state !== 33)) continue;
      // The Record clears GetBumpable and keeps GetBumpuseable (0x63ad87–0x63ad91).
      if (toy.dataset.record === undefined && !rootedToy(toy) && !UNBUMPABLE.has(kind) &&
          (kind !== "block" || toy.dataset.blockStructure === "host")) {
        const angle = pointAngle(drawPoint(rect), at);
        const side = normalizeTurn(turn - (angle === 0x7fff ? 0 : angle)) < 1 ? rand2(-64, -40, random)
          : rand2(40, 64, random);
        const [dx, dy] = projectPoint(normalizeTurn(turn + side), rand2(5, 15, random));
        onFeeding?.("toy-nudge", {toy: toy.id, dx, dy});
      }
      if (percentChance(80)) onFeeding?.("toy-used", {toy: toy.id, room: true});
    }
  }
  // All seated actions share the 30 ms shell timer (0x50a9a9, 0x5881df). Dividing elapsed frames
  // by 14 for game seconds (GetSecondsSinceFrame, 0x5d69f7) leaves this interval unchanged.
  function seatUpdate() {
    descentTimer = null;
    // RunUpdate handles the face and any chew before the state (0x5880b6, 0x5880d4, 0x5881df).
    // A chew, including the swallow, takes the whole voice turn (0x434175).
    // Requests made by the state wait for the next turn, even when the layer is empty.
    seat.ticks++;
    baby.ticks++;
    developmentUpdate();
    // RunUpdate ends by restoring +0x51ec through AlpoSprite (+0x3b50 + 0x169c, 0x5885c5).
    // HandleDodging saves the draw point even when it skips the stop (0x557c94). Use the
    // landing position if the first step on the floor runs straight into furniture.
    if (!horizonPush && onFloorOrPillow(seat)) {
      horizonPush = true;
      lastPlace = drawPoint(drawRect());
    }
    // RunUpdate offers the hit once, before the face and the goals (0x587dc9–0x587f65).
    if (seat.hit) {
      const {toy, thrower} = seat.hit;
      seat.hit = null;
      const {priority, id} = goals.active();
      if (priority < 100 && !areWeAsleep() && id !== 11 && horizonPush) {
        goals.deleteAll(-1);
        goals.addGoal({id: 37, priority: 100, action: 1, sprite: toy, peer: thrower});
        // Goal 18 leaves +0x5444 and +0x5454 clear (GetShouldIDoHorizon, 0x58cc15).
        // The hit replaces the sit as well as any waiting reply.
        interruptPillow();
      }
    }
    // The tub that holds the baby runs its RunAlways before the baby's update and its own part of RunUpdate after it.
    const behind = fallFrontTears();
    tubAlways();
    voiceRecognition();
    // HandleMiscEnvironment checks offers and the existing cry before the voice turn (0x588098).
    offer();
    environment();
    faceAndVoice();
    fly();
    attend();
    // RunUpdate checks for a tug before tickling and biorhythms (0x588110–0x58814c).
    // A positive tug count at +0x7458 skips tickling even on the transfer (0x55b5f5).
    if (tugging()) tugToy();
    else tickling();
    biorhythms();
    if (seat.lookedAtToy) lookEvent();
    glanceEvent();
    if (baby.emotions) stepEmotions(baby.emotions);
    goals.update();
    if (seat.state === "drop") {
      if (pop()) {
        // The update that finds action 435 finished adds the high chair's goal 12 at priority 100 and resumes the
        // planner, whose plan 15 starts in that update (0x5c4670-0x5c48e3).
        goals.addGoal({id: 12, priority: 100});
        goals.resumeAfterHeld(true);
        seated();
      } else glide();
    } else if (seat.state === "seated") seated();
    else if (seat.state === "chairreach") reachUpdate(seat.reach);
    else if (seat.state === "traypick") pickFromTray();
    else if (seat.state === "handfed") handFed();
    else if (seat.state === "suckle") suckle();
    else if (seat.state === "toydrop") toyDrop();
    else if (seat.state === "pillowdrop") pillowDrop();
    else if (seat.state === "pillow") onPillow();
    else if (seat.state === "ledgedrop") ledgeDrop();
    else if (seat.state === "couch") onCouch();
    else if (seat.state === "slide") slideDown();
    else if (seat.state === "crib") inCrib();
    else if (seat.state === "table") onTable();
    else if (seat.state === "tubdrop") tubDrop();
    else if (seat.state === "bath") inBath();
    else if (seat.state === "sleepdrop") {
      // The landing's end resumes the planner (VA 0x53cb4d-0x53cb75), whose plan 35 starts state 43 (startSleep).
      askEyes("closed");
      aimTurn(landingTurn);
      look("user");
      if (pop()) goals.resumeAfterHeld(true);
    } else if (seat.state === "floor") floor();
    else floorSleep();
    if (petting && petting.at !== baby.ticks) stopPetting();
    if (support && !seat?.play?.practice) stopSupporting();
    else if (support && support.frame && !seat.play.practice.helped) {
      // Both states clear help on exit (0x59bfb9, 0x59d275). On an immediate retry or a drag away,
      // keep tracking the pressed pointer so it can offer help again.
      if (support.sheet) delete scene.dataset?.supportHand;
      else if (scene.style) scene.style.cursor = support.cursor;
      support.frame = 0;
      support.at = null;
    }
    if (seat?.pillow && seat.glide && !glide()) seat.glide = null;
    // RunUpdate calls HandleDodging and HandleCollisions after the state (0x5881fa, 0x588218).
    // A ledge (crib, couch or table) at +0x5454 or a chair or tub at +0x5444 excludes floor
    // movement independently of +0x51ec (0x557baf–0x557bff, 0x58cc15).
    if (seat?.state === "floor") dodge();
    // An awake pillow sit leaves both fields clear. Sleep fails AreWeAsleep's check at 0x559597.
    if (seat?.state === "floor" || awakeOnPillow()) collide();
    if (seat?.state === "floor") {
      if (seat.floorFed && seat.spoon?.dataset.hand && seat.inMouth) onFeeding?.("spoon-mouth", ballPoint("suckleBall"));
      // RunUpdateTugging aims the held Spoon even before a bite is offered (0x63c82d, 0x67b21b).
      const spoon = doc.getElementById(scene.dataset?.heldToy ?? "");
      if (spoon?.dataset?.hand && spoon.dataset.mouthBall && doc.getElementById("spoon-live") &&
          doc.getElementById(shownId()).dataset.suckleBall && feedsHere(spoon)) {
        turnUtensil(spoon);
      } else seat.spoonAim = null;
    }
    if (sucklesHeld && (seat?.state === "floor" || awakeOnPillow())) alignBottle(heldForSuckle());
    // The toy the baby holds follows the frame shown (carryToy).
    carryToy();
    clearHeardWord();
    if (!seat) {
      drawParts();
      showLayers();
      return;
    }
    if (lessonTurn || goals.active().id === 36) reportLesson(goals.active());
    tubUpdate();
    // A burst that has just started joins the front of the sprites, which have run by then (Host::AddAlpo).
    fallTears(behind.filter(tear => tear.start !== activeTicks()));
    drawParts();
    showLayers();
    descentTimer = clock.setTimeout(seatUpdate, 30);
  }
  // The high chair's tray (babyz/kitchen.md#high-chairs). While the chair holds the baby, the original draws the tray
  // inside the baby's drawing: after ball 4 with its paint balls and faces, and before the rest of the baby
  // (XBallz::DisplayBallzFrame, VA 0x48dbf4-0x48dc37). A chair frame keeps what it draws after that ball in a group
  // of its own, "<frame>-over-tray", and the Kitchen its tray frames in #chair-tray-frames, which it draws below the
  // baby's place. Two <use> after the baby's draw the tray again over the whole baby and then that group over the
  // tray, which gives the original's picture. The chair holds the baby from the release that seats it
  // (MoveAlpoInside, VA 0x62d004) to the press that lifts it out (Oberon::MoveAlpoToHere, called at VA 0x539f95).
  // At any other time, and for a frame without the group, the tray stays below the baby alone, as the empty chair
  // draws it. A toy in the baby's hands shows in the same way, at the ball that holds it (VA 0x48dbb0-0x48dbf1,
  // 0x48d4bd-0x48d4fe, babyz/toys.md#playing-with-the-toy), with the group "<frame>-over-toy".
  const partUses = new Map();
  // The live drawing nests the two foreground groups in the order of their balls. Draw each sprite followed
  // by its group in that same order, even when the baby picked up a toy before sitting in the chair.
  let toyFirst = false;
  function orderParts() {
    const order = toyFirst ? ["toy", "tray"] : ["tray", "toy"];
    roomPose.after(...order.flatMap(name => partUses.get(name) ?? []));
  }
  onSignal(roomPose, "babyz-tray-order", ({detail}) => {
    if (toyFirst === detail.toyFirst) return;
    toyFirst = detail.toyFirst;
    if (partUses.size === 2) orderParts();
  });
  const inChair = () => ["drop", "seated", "chairreach", "traypick", "handfed", "suckle"].includes(seat?.state);
  function drawPart(name, id) {
    if (!id || roomPose.getAttribute("display") === "none") {
      for (const use of partUses.get(name) ?? []) use.setAttribute("display", "none");
      return false;
    }
    if (!partUses.has(name)) {
      partUses.set(name, [`data-baby-${name}`, `data-baby-over-${name}`].map(attribute => {
        const use = doc.createElementNS(roomPose.namespaceURI, "use");
        use.setAttribute(attribute, "");
        return use;
      }));
      orderParts();
    }
    const [held, rest] = partUses.get(name);
    held.setAttribute("href", "#" + id);
    rest.setAttribute("href", `#${doc.prefix ?? ""}${shownId()}-over-${name}`);
    rest.setAttribute("transform", roomPose.getAttribute("transform"));
    for (const use of [held, rest]) use.removeAttribute("display");
    return true;
  }
  function drawParts() {
    const frames = seat?.chair ? "second-chair-tray-frames" : "chair-tray-frames";
    const tray = inChair() && doc.getElementById(frames) && doc.getElementById(`${shownId()}-over-tray`);
    drawPart("tray", tray ? frames : null);
    // The live drawing parts a frame for the toy by the time the page draws it, after this update for a toy just taken.
    const live = carried && doc.getElementById(shownId()).dataset.liveFrame !== undefined;
    const own = carried?.ownerSVGElement;
    if (drawPart("toy", live ? carried.id : null)) own?.setAttribute("opacity", "0");
    else own?.removeAttribute("opacity");
    drawTubFront();
  }
  // The tub's front (babyz/clothing.md#the-bath-on-the-pages). Sprite_BathTub_X1::Draw draws the tub, then the baby it
  // holds and then its front (BathTub RVA 0x2ef0). The tub has a separate back and a layer above it for the front,
  // #bathtub-front (tools/babyz/bathtub.py), which the page draws again over the baby while the tub holds it: from the
  // release that puts the baby in (MoveAlpoInside, BathTub RVA 0x22c0) to the press that lifts it out.
  let tubFront = null;
  function drawWater() {
    // The front shows the frame of the slosh's count in the group of the slosh's state, and the group's first frame
    // from the update whose count reaches the group's frames, which stops the slosh, and while none plays. The state
    // stays from the last slosh (BathTub RVA 0x2fb0-0x305b).
    const count = sloshCount();
    const frame = `${slosh.state}-${count > 0 && count < sloshFrames[slosh.state] ? count : 0}`;
    if (frame !== tub.sloshShown && doc.getElementById("bathtub-slosh-" + frame)) {
      doc.getElementById("bathtub-slosh-" + tub.sloshShown).setAttribute("display", "none");
      doc.getElementById("bathtub-slosh-" + frame).removeAttribute("display");
      tub.sloshShown = frame;
    }
    // The drip (startDrip) shows the frame that its filmstrip took last, at its draw point: its group's first frame
    // from its start, the next one in each of its updates and the last one again in the update whose update deletes
    // it, as Filmstrip::Update keeps the frame once the group has run out (VA 0x4ab497, Sprite_Big_Drip::RunUpdate,
    // BathTub RVA 0x1500-0x154c). The drip is drawn after the slosh, in #bathtub-front (tools/babyz/bathtub.py).
    const drip = doc.getElementById("bathtub-drip");
    if (drip) {
      const since = tub.drip ? tub.tick - tub.drip.started : dripFrames + 1;
      const dripFrame = since > dripFrames ? null : Math.min(Math.max(since, 0), dripFrames - 1);
      if (dripFrame !== tub.dripShown) {
        doc.getElementById("bathtub-drip-" + tub.dripShown)?.setAttribute("display", "none");
        doc.getElementById("bathtub-drip-" + dripFrame)?.removeAttribute("display");
        tub.dripShown = dripFrame;
      }
      if (dripFrame === null) drip.setAttribute("display", "none");
      else {
        drip.setAttribute("transform", `translate(${tub.drip.at.join(" ")})`);
        drip.removeAttribute("display");
      }
    }
    return count;
  }
  // The empty-tub clock takes over the slosh and drip at the lift, including a slosh started by the lift itself.
  function stepEmptyWater() {
    tub.tick++;
    const count = drawWater();
    return count < 0 && !dripping() ? null : count;
  }
  function emptyWater() {
    const lift = new CustomEvent("babyz-tub-lift", {cancelable: true, detail: {step: stepEmptyWater}});
    if (scene.dispatchEvent?.(lift) === false) tub.driver = null;
    else {
      // Without a bubble layer the last baby drives the slosh.
      tub.driver = roomPose;
      tub.drip = null;
    }
  }
  function drawTubFront() {
    if (!tub) return;
    // From the same release the tub is the baby's container, field 0x5444, which the Rag's and the Towel's update
    // read (web/babyz/intercom.mjs bathed).
    if (inTub()) {
      roomPose.dataset.container = "bathtub";
      tub.driver = roomPose;
    } else if (roomPose.dataset.container === "bathtub") {
      delete roomPose.dataset.container;
      emptyWater();
    }
    if (tub.driver === roomPose) drawWater();
    const shown = inTub() && roomPose.getAttribute("display") !== "none" && doc.getElementById("bathtub-front");
    if (shown && !tubFront) {
      tubFront = doc.createElementNS(roomPose.namespaceURI, "use");
      tubFront.setAttribute("href", "#bathtub-front");
      tubFront.setAttribute("data-tub-front", "");
      roomPose.ownerSVGElement.append(tubFront);
    }
    if (shown) tubFront.removeAttribute("display");
    else tubFront?.setAttribute("display", "none");
  }
  function descend(start, target, updates, releaseBall, frameAt, asleep) {
    const positions = descentPositions(start, target, updates);
    function draw([x, y], tick) {
      const id = frameAt(tick);
      look("user");
      if (id) {
        showFrame(id);
        const [bx, by] = doc.getElementById(id).dataset.landingBall.split(",").map(Number);
        x += releaseBall[0] - bx;
        y += releaseBall[1] - by;
      }
      roomPose.setAttribute("transform", `translate(${x} ${y})`);
      grip.place();
      return [x, y];
    }
    function recheck(origin) {
      descentTimer = null;
      carriedUpdate();
      // When the descent ends, DoWeNeedToAutoDrop tests the displayed pose again (0x53c935-0x53c99d).
      // A baby held asleep lands with action 20 too (VA 0x53c9ca-0x53ca07).
      if (!beginAutoDrop(origin, shownId(), asleep)) {
        grip.release(true);
        playLanding(true);
      }
    }
    if (clock.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let last = start;
      for (const position of positions) last = position;
      const origin = draw(last, updates - 1);
      descentTimer = clock.setTimeout(() => recheck(origin), 30);
      return;
    }
    let tick = 0;
    function advance() {
      carriedUpdate();
      const origin = draw(positions.next().value, tick);
      descentTimer = clock.setTimeout(++tick < updates ? advance : () => recheck(origin), 30);
    }
    descentTimer = clock.setTimeout(advance, 30);
  }
  // The states a group of frames plays between: its first frame's, or state 6 for the held groups that carry none.
  const heldStates = prefix => (doc.getElementById(prefix + "0")?.dataset.states ?? "6,6").split(",").map(Number);
  const endState = id => heldStates(id.replace(/\d+$/, ""))[1];
  function dropObstacles() {
    // GetAllToys(0, 0, list, 0, 0) and an exact size of 100, then the chest
    // and the other characters in the Area (0x53f15b–0x53f53f). GetHostList
    // walks each group from the first sprite drawn to the last (0x5e41ef).
    const obstacles = [];
    for (const toy of areaToys()) {
      const data = toy.dataset;
      const size = data.foodKind ? toySize(toy) : Number(data.toySize ?? data.toyAdjectives?.split(",", 9)[8]);
      if (size !== 100) continue;
      const low = ["white-pillow", "blue-pillow", "floor-piano"].includes(data.toyKind) &&
        scene.dataset?.heldToy !== toy.id && !data.held;
      obstacles.push({rect: heldRect(toy), low});
    }
    const chest = scene.querySelector?.("#babyz-chest");
    if (chest?.dataset?.drawRect && chest.getAttribute("display") !== "none") {
      obstacles.push({rect: chest.dataset.drawRect.split(",").map(Number)});
    }
    for (const pose of [...hands.keys()].sort(byDepth)) {
      const other = hands.get(pose);
      if (pose !== roomPose && inView(pose) && other.inArea()) obstacles.push({rect: other.peer()});
    }
    return obstacles;
  }
  function beginAutoDrop(origin, frameId, asleep = false) {
    const frame = doc.getElementById(frameId).dataset;
    const [cx, cy] = frame.holdCenter.split(",").map(Number);
    const x = origin[0] + cx, y = origin[1] + cy;
    const floor = floorAt(x);
    const ball = frame.landingBall.split(",").map(Number);
    let target = highDropPosition(x, y, Number(frame.frameHeight), floor, ...ball);
    if (!target) {
      const obstacles = dropObstacles();
      if (!obstacles.length) return false;
      const spot = obstacleDropPosition(drawRect(), y, obstacles, shellRect(), random);
      if (!spot) return false;
      target = [x + spot[0] - ball[0], spot[1] - ball[1]];
    }
    const exists = id => Boolean(doc.getElementById(id));
    // A baby held asleep falls with action 638, behind the transition from state 6 where the held action ends there,
    // and an awake one whose held action ends in state 62 falls with action 19 behind the transition back
    // (BabyStateDropped::Execute, VA 0x53bf38-0x53bf90).
    const end = endState(frameId);
    const transition = asleep ? end === 6 && "held-6-62-" : end === 62 && "held-62-6-";
    const lead = transition ? frameGroup(transition) : [];
    descend(origin, target, Math.trunc((target[1] + ball[1] - y) / 10), ball,
            dropFrameIds(frameId, exists, asleep ? {loop: "held-asleep-still-", lead} : {lead}), asleep);
    return true;
  }
  function pointerIn(event, element) {
    const transform = element.getScreenCTM();
    if (!transform) return null;
    const point = roomPose.ownerSVGElement.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(transform.inverse());
  }
  function moveHeld(event) {
    if (event.isPrimary !== false) cursor = event;
    // A toy can leave the hand before the button comes up. A chorded release sends a move.
    if (event.isPrimary && (event.buttons & 1)) input.primary = event.pointerId;
    else if (input.primary === event.pointerId) input.primary = null;
    trackHand(event);
    if (event.pointerId !== heldPointer) return;
    const room = pointerIn(event, roomPose.ownerSVGElement);
    if (!room) return;
    lastPointer = event;
    const frame = doc.getElementById(shownId());
    const [cx, cy] = frame.dataset.holdCenter.split(",").map(Number);
    // DoHandCursorsHoldingBaby limits the current pose, top and left first
    // (0x53e389–0x53e587). Both hands follow it while the pointer stays free.
    const [left, top, right, bottom] = drawRect([0, 0]);
    const [l, t, r, b] = shellRect();
    const x = Math.min(r + 75 - right, Math.max(l - 75 - left, Math.floor(room.x) - cx));
    const y = Math.min(b + 75 - bottom, Math.max(t - 100 - top, Math.floor(room.y) - cy));
    roomPose.setAttribute("transform", `translate(${x} ${y})`);
    grip.place();
  }
  function pickupEmotion() {
    if (!baby.emotions) return;
    const seconds = aWhile();
    feel(0, rand2(25, 75, random), {seconds, about: "player"});
  }
  function holdAsleep() {
    // DoHeldAsleepPose (VA 0x53ee5e) closes the eyes and gives the baby emotion 10 of strength 100 for the last one.
    unfeel(heldSleep.emotion);
    heldSleep.emotion = feel(10, 100);
    askEyes("closed");
  }
  function wakeInHand() {
    // A baby held asleep that wakes loses that emotion, aims the head's tilt, fudger 5, at 0 and asks for normal eyes
    // (VA 0x53a8f4-0x53a90b, 0x53bc78-0x53bc8f).
    heldSleep.level = 0;
    unfeel(heldSleep.emotion);
    heldSleep.emotion = null;
    look("aim", {fudger: 5, target: 0});
    askEyes("normal");
  }
  // The baby among the room's toys (web/babyz/draw-order.mjs). Its offset is 50, and 20,000 from the lift until it has
  // landed (BabyStateHeld and BabyStateDropped, VA 0x539c4c, 0x53bda0). The crib, the high chair and the tub draw the
  // baby they hold. Skip its separate drawing there, but let a toy test the seated baby's own rectangle.
  onSignal(scene, "babyz-draw-order", ({detail}) => {
    if (roomPose.getAttribute("display") === "none") return;
    if (inTub() && !detail.toyTargets) detail.tubBaby = roomPose.ownerSVGElement;
    if (inChair() && !detail.toyTargets && scene.babyzChairs?.[seat.chair]) {
      (detail.chairBabies ??= [])[seat.chair] = {view: roomPose.ownerSVGElement, holds: carried};
    }
    if (!detail.toyTargets && (untiedBefore !== undefined || inChair() || inTub())) return;
    const raised = heldPointer !== null || (lifted && (!seat || seat.state === "sleepdrop"));
    const drawing = {rect: drawRect(), offset: raised ? 20000 : 50, holds: carried};
    if (seat?.state === "slide" && !seat.finished && seat.elapsed > 0 && !raised) drawing.sliding = true;
    if (!raised && !detail.toyTargets) {
      // States 10 and 18 keep the food in front (0x532f9c, 0x53376a). Of the two drops
      // in state 8 only the bucket gets this mark. A tower has type 6 (0x5bef72).
      const play = seat?.play, landing = seat?.state === "toydrop";
      const food = landing && seat.bowl ? seat.toy : play?.fight && play.toy;
      if (food && floorFood(food)) drawing.toyInFront = food;
      // State 38 marks the base behind and the bucket in front (0x5bdb7a, 0x5bdc7d).
      // Picking up, setting down and throwing switch to states 35, 6 and 48.
      const tower = play?.tower && !play.throw && ![552, 559, 627, 643].includes(play.action) && play.tower;
      const bucket = landing && seat.bucket ? seat.toy : tower?.bucket;
      if (bucket && !inHand(bucket) && toyThere(bucket)) drawing.toyInFront = bucket;
      if (tower?.base && !baseMoved(tower)) drawing.toyBehind = tower.base;
    }
    if (detail.toyTargets) {
      drawing.bathtub = inTub();
      drawing.inChair = inChair();
      if (detail.food) {
        drawing.foodHit = view => {
          const thrower = [...hands.keys()].find(other => other !== roomPose && other.ownerSVGElement === view);
          if (thrower) hitByThrow(thrower);
        };
      }
      if (detail.heads) {
        // The Brush and Thermometer need this baby's ball 35. The reading uses its own illness.
        const head = eyePoint(35);
        if (head) drawing.headY = translation()[1] + head[1];
        drawing.illness = brain(5);
      }
    }
    if (horizonPush && seat?.state === "floor" && peerFix) drawing.peerFix = peerFix;
    else if (horizonPush && chestFront !== undefined && scene.dataset?.heldToy !== "babyz-chest") drawing.chestFront = chestFront;
    if (!doc.prefix) Object.assign(detail, drawing);
    if (hands.size > 1) (detail.babies ??= new Map()).set(roomPose.ownerSVGElement, drawing);
  });
  onSignal(scene, "babyz-toy-taken", ({detail}) => {
    if (detail.actor !== actor) return;
    if (detail.toy === carried) carry(null);
    if (detail.toy === flight?.toy) flight = null;
  });
  // A garment that the hand lets go over the baby in the Clothes Closet goes on it, at any speed: its draw point must
  // lie in the baby's draw rectangle (Clot::DropOnChrz, VA 0x698f31), and a dirty diaper does not go on (VA 0x589a80,
  // babyz/clothing.md#putting-clothes-on). A diaper makes the baby's diaper clean (VA 0x699504).
  function putGarment({garment, point: [x, y]}) {
    // DropOnChrz asks only for the Area's direct children (0x698fea). The tub takes the baby at release.
    if (inTub() || roomPose.getAttribute("display") === "none") return;
    const [left, top, right, bottom] = drawRect();
    if (x < left || x >= right || y < top || y >= bottom) return;
    const {done, kind} = clothes({put: garment});
    // A garment of kinds 1 to 5 sends the bubble suit away with its burst, whether it goes on or not (Clot::DropOnChrz,
    // VA 0x699373-0x6993e9).
    if (kind >= 1 && kind <= 5) suitAway(true);
    if (!done) return kind ? false : undefined;
    status.textContent = `${garment} put on.`;
    if (kind === 1) changeDiaper(0);
    // EventClothed (slot +0x8b4, VA 0x532320) adds goal 25 at priority 99 at a chance of drama variable 6's urgency
    // (babyz/clothing.md#the-reaction-on-the-pages).
    if (scripts?.actions["479"] && voice && goalAllowed(25) &&
        percentChance(urgencyOfOccurring(voice.dramaSix, shellFrame(), DRAMA_SIX.period, DRAMA_SIX.low, DRAMA_SIX.high,
                                         random))) goals.addGoal({id: 25, priority: 99});
    return true;
  }
  const drawLevel = sprite => Number(sprite.ownerSVGElement?.style?.zIndex || 0);
  // Clot::DropOnChrz tries the area's characters in drawing order and stops at the first
  // successful put (0x69901b, 0x6994fe, 0x6996de, 0x699790). A chest at the point masks
  // only the babies behind it (0x6990bf). One listener handles the whole room.
  if (!input.clothesDropBound) {
    input.clothesDropBound = true;
    scene.addEventListener("babyz-clothes-drop", event => {
      if (scene.dataset?.room !== "Clothes Closet") return;
      const chest = scene.querySelector?.("#babyz-chest");
      let covered = -Infinity;
      if (chest?.dataset.drawRect && chest.getAttribute("display") !== "none") {
        const [x, y] = event.detail.point, [l, t, r, b] = chest.dataset.drawRect.split(",").map(Number);
        if (l <= x && x < r && t <= y && y < b) covered = Number(chest.style.zIndex);
      }
      let refused = false;
      for (const pose of [...hands.keys()].sort((a, b) => drawLevel(a) - drawLevel(b))) {
        if (drawLevel(pose) < covered) continue;
        const result = hands.get(pose).put(event.detail);
        if (result) return event.preventDefault();
        if (result === false) refused = true;
      }
      if (refused) (doc.mainDocument ?? doc).dispatchEvent(new Event("babyz-clothes-refused"));
    });
  }
  roomHands.set(scene, input);
  function clothesAt(frame, x, y) {
    if (inTub()) return -1; // RunClicks allows take-off only with the Area as host (0x586c8b).
    const [left, top, right, bottom] = drawRect(), [tx, ty] = translation();
    return x + tx >= left && x + tx < right && y + ty >= top && y + ty < bottom
      ? hitClothesBall(hitBalls(frame), x, y, clothes().balls, 10) : -1;
  }
  // Read the current seat at release so another baby can skip an occupied ledge.
  hands.set(roomPose, {seat: () => seat, peer: drawRect, baby, hitByThrow,
    inArea: () => !inChair() && !inTub(),
    heldToy: () => carried?.dataset.babyHolder === actor ? carried : null,
    holding: toy => carried === toy,
    greeting: pose => goals.active().id === 10 && goals.active().sprite === pose,
    playingInstrument: toy => goals.active().id === 22 && interactorToy === toy,
    canJoinDance() {
      // Step 10 tests byte +0xcc of the peer's active goal (0x56adc0). Its plan starts at +0x40,
      // so this reads whichever meaning that plan gives +0x8c, even outside the music goal.
      const {plan} = goals.active();
      if (plan.id === 15 || plan.id === 29) return !plan.cryDrawn;
      if (plan.id === 41) return !plan.marked;  // The throw hit its target (0x578cb2).
      return !(plan.paired || plan.aimed || plan.listening?.ready || plan.seek?.left);
    },
    throwBall(index) {
      const ball = hitBalls(shownId()).find(([id]) => id === index);
      if (!ball) return null;
      const [x, y] = translation();
      return [x + ball[1], y + ball[2]];
    },
    feedingDistance, put: putGarment, press, hit(event) {
    if (roomPose.getAttribute("display") === "none") return false;
    const at = pointerIn(event, roomPose);
    if (!at) return false;
    const x = Math.floor(at.x), y = Math.floor(at.y), frame = shownId();
    // Help uses the whole drawing, including points between the baby's balls.
    const button = event.babyzRightTap ? 2 : event.button;
    return hitBabyBall(hitBalls(frame), x, y) >= 0 || supportHit(button, x, y) ||
      (button === 0 && scene.dataset?.room === "Clothes Closet" && clothesAt(frame, x, y) >= 0);
  }});
  // Crib glides share a depth. tieToCrib moves each new arrival just before
  // the bars, so the later sibling is the one drawn on top.
  function drawnBehind(pose, front) {
    for (let layer = pose.ownerSVGElement.nextSibling; layer; layer = layer.nextSibling) {
      if (layer === front.ownerSVGElement) return true;
    }
    return false;
  }
  function frontBaby(event) {
    let front = null, z = -Infinity;
    for (const [pose, {hit}] of hands) {
      const depth = drawLevel(pose);
      if (depth >= z && hit(event)) {
        if (depth === z && drawnBehind(pose, front)) continue;
        front = pose;
        z = depth;
      }
    }
    return front;
  }
  // Room controls such as the record player bind after the first baby, before guests arrive.
  // Route their presses through the same listener so a guest in front gets the first chance too.
  if (!input.pressBound) {
    input.pressBound = true;
    let rightPickup = false;
    scene.addEventListener("contextmenu", event => {
      if (rightPickup && event.button === 2) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      rightPickup = false;
    }, true);
    // RunClicks walks FixZOrder's list front to back (0x5e38c4, 0x5e63d0).
    // The baby drawing passes pointer events through to a toy behind it, so
    // offer that press to a visible ball before the toy can start its drag.
    scene.addEventListener("pointerdown", event => {
      if (!event.isPrimary || (event.button !== 0 && event.button !== 2)) return;
      const layer = event.target.closest(".movable-toy");
      if (!layer || scene.dataset?.heldToy || scene.querySelector?.('[data-held="true"]')) return;
      rightPickup = false;
      const front = frontBaby(event);
      if (front && drawLevel(front) > Number(layer.style?.zIndex)) {
        if (event.buttons & 1) input.primary = event.pointerId;
        rightPickup = hands.get(front).press(event, true) === true;
      }
    }, true);
    scene.addEventListener("pointerdown", event => {
      // Mouse and touch can each have a primary pointer. BabySprite::RunClicks
      // checks one shared user grab before a pickup or take-off (0x586a08).
      if (hands.size > 1) {
        for (const pose of hands.keys()) if (pose.dataset.held === "true") return;
      }
      if (event.isPrimary && (event.buttons & 1)) input.primary = event.pointerId;
      rightPickup = false;
      if (scene.querySelector?.('[data-held="true"]')?.dataset?.babyHolder) return;
      const front = hands.size > 1 && !scene.dataset?.heldToy && event.isPrimary && frontBaby(event);
      if (front) rightPickup = hands.get(front).press(event) === true;
      else for (const hand of hands.values()) {
        if (hand.press(event) === true) rightPickup = true;
      }
    });
  }
  function press(event, overToy = false) {
    if (scene.dataset?.heldToy) trackHand(event);
    // A room the baby is not in keeps its place for the baby out of sight, as while the baby sleeps in its crib. A press
    // on the diaper genie is the genie's (diaper-genie.mjs).
    if (heldPointer !== null || scene.dataset?.heldToy || !event.isPrimary || (event.button !== 0 && event.button !== 2) ||
        roomPose.getAttribute("display") === "none" || event.target.closest("input,button,.diaper-genie") ||
        (!overToy && event.target.closest(".movable-toy"))) {
      return;
    }
    const record = event.target.closest("[data-record-layer]");
    if (record && Number(record.style.zIndex) > drawLevel(roomPose)) return;
    const local = pointerIn(event, roomPose);
    if (!local) return;
    const frame = shownId();
    const data = doc.getElementById(frame).dataset;
    const x = Math.floor(local.x), y = Math.floor(local.y);
    // In standing practice the empty hand supports this baby. Secondary pickup still works.
    const button = event.babyzRightTap ? 2 : event.button;
    if (supportHit(button, x, y)) {
      if (overToy || hands.size > 1) event.stopImmediatePropagation();
      return trackHand(event, true);
    }
    // In the Clothes Closet a press in the draw rectangle of the baby is a take-off: XBallz::HitTestForClothes picks a
    // ball of its clothes within 10 pixels of the pointer, and Clothing::RemoveItemFromChrz takes the garment on that
    // ball off, the diaper only in state 3, on the changing table (BabySprite::RunClicks, VA 0x586c13-0x586c42,
    // 0x586d82-0x586db7, babyz/clothing.md#taking-clothes-off). State 3 sees the change at its next update. A press
    // that takes nothing off goes on as any other press (VA 0x586dc3, 0x586fa8), which on the page lifts the baby.
    if (button === 0 && scene.dataset?.room === "Clothes Closet") {
      const picked = clothesAt(frame, x, y);
      const {taken, kind} = picked < 0 ? {} : clothes({take: picked, table: seat?.state === "table"});
      if (taken) {
        if (overToy || hands.size > 1) event.stopImmediatePropagation();
        status.textContent = `${taken} taken off.`;
        // BabySprite::CreateClothingTakenOffBaby makes the garment a sprite of its module, gives it to the hand and
        // marks a diaper dirty when the baby's diaper status is 1 (VA 0x598874-0x5988c7, 0x598a7a-0x598aaa). The page
        // gives the hand a copy of the room's model of that garment, as a closet's slot gives a toy (intercom.mjs
        // takeFromCloset, babyz/clothing.md#a-garment-in-the-hand).
        const dirty = kind === 1 &&
          (baby.diaper?.status ?? Number(doc.getElementById("held-audio")?.dataset.diaperStatus)) === 1;
        onFeeding?.("closet-take", {toy: (dirty ? "dirty-" : "") + taken.toLowerCase().replaceAll(" ", "-"),
                                    pointer: event});
        spotsAfterTakeOff();
        return;
      }
    }
    const ball = hitBabyBall(hitBalls(frame), x, y);
    status.textContent = ball < 0 ? "" : `Baby selected (ball ${ball}).`;
    if (ball < 0) delete roomPose.dataset.selectedBall;
    else roomPose.dataset.selectedBall = String(ball);
    // A background press reaches every baby. Only the one chosen above may capture it for help.
    if (ball < 0 && hands.size > 1 && seat?.play?.practice) return;
    if (ball < 0 || !data.grabCenter) return trackHand(event, true);
    const [cx, cy] = data.grabCenter.split(",").map(Number);
    // RunClicks uses a 150-pixel square at the model's default scale.
    if (x < cx - 75 || x >= cx + 75 || y < cy - 75 || y >= cy + 75) return trackHand(event, true);
    if (overToy || hands.size > 1) event.stopImmediatePropagation();
    scene.setPointerCapture(event.pointerId);
    heldControls = Array.from(scene.querySelectorAll("#spin-mobile:enabled, button[data-picture-frame]:enabled, #choose-picture:enabled, input[data-nursery-window]:enabled"));
    for (const control of heldControls) control.disabled = true;
    // BabyStateHeld starts the held sleep level at 100 for a baby lifted asleep from its crib or the floor, which
    // sleeps on in the hand, and at 0 for any other, and the shake count at 0 (BabyStateHeld::Execute,
    // VA 0x53a328-0x53a388, 0x53a3f8). The page keeps them where the pose view holds the frames of a baby held asleep.
    const asleep = Boolean(seat?.asleep && (seat.state === "crib" || seat.state === "sleep"));
    const fromTub = inTub();
    stopDescent(true);
    // BabyStateHeld's entry puts the bubble suit on a baby whose diaper status is 2 that the hand lifts out of the tub,
    // and a clean White Diaper on any other of that status that wears neither the suit nor a diaper
    // (CreateBubbleSuit, slot +0x5f8, ForceADiaperOnIfNeeded, slot +0xa14, VA 0x539d9d-0x539e46,
    // babyz/clothing.md#the-bath-on-the-pages).
    if (diaperStatus() === 2) {
      if (fromTub) wearSuit(clothes({suit: true}));
      else forceDiaperIfNeeded();
    }
    if (voice) soothe(2);  // BabyStateHeld, after the clothes check (0x539e4c–0x539e56).
    if (fromTub) {
      // BabyStateHeld returns the baby to the room (0x539f95). The tub starts a slosh only if idle,
      // then plays moving water on every lift (RemAlpoExtraCode, BathTub RVA 0x26a8–0x26d6).
      startSlosh(1, 2);
      onFeeding?.("bathtub-sound", {sound: "water", index: (random() >> 2) % 5});
      drawWater();
    }
    // A baby the hand lifts lets go of the toy it holds, the page's rule (babyz/toys.md#playing-with-the-toy).
    letGo();
    goals.held();
    // BabyStateHeld clears +0x46f8 immediately and on each held update (0x539cb1).
    baby.lastHeldOrTickled = baby.developmentTicks;
    // A requested pickup also starts the wait before another search (BabyStateHeld, 0x539d5e-0x539d90).
    if (baby.want?.concept === 31) {
      changeWant(null);
      markSearch();
    }
    horizonPush = false;
    // BabyStateHeld sets byte 0x7568 at its first completed action (VA 0x53b58b), which the page takes at the lift.
    turnedBack = true;
    heldSleep = doc.getElementById("held-asleep-still-0") ? {level: asleep ? 100 : 0, shake: 0, end: 6} : null;
    pickupSound();
    // BabyStateHeld looks at the player as it starts (VA 0x53a322) and turns the baby to one side, a quarter turn away
    // from the player, toward which each of its updates aims (VA 0x53a42b-0x53a47b, 0x53b3fd-0x53b421). It keeps the
    // fudger's rate.
    look("user");
    // Its entry also turns the automatic look off (0x539ece).
    goals.free.look = 0;
    rotation.target = turn < 1 ? -64 : 64;
    // An awake baby gets emotion 0 about the player for a while (0x53a51a-0x53a58d).
    if (heldSleep?.level === 100) holdAsleep();
    else pickupEmotion();
    heldPointer = event.pointerId;
    lifted = true;
    roomPose.dataset.held = "true";
    status.textContent = "Holding baby.";
    onHold?.();
    const pickup = pickupSequence(frame);
    if (pickup && doc.getElementById(pickup + "0")) {
      const reduced = clock.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const history = [];
      function sampleHand() {
        const p = pointerIn(lastPointer ?? event, roomPose.ownerSVGElement);
        if (!p) return false;
        const x = Math.floor(p.x), y = Math.floor(p.y);
        const moving = history.some(point => point.x !== x || point.y !== y);
        history.push({x, y});
        if (history.length > 5) history.shift();
        return moving;
      }
      // The groups still to play of the held action pushed last, behind its transition.
      let heldNext = [], firstAction = true;
      function heldLoop(moving) {
        // The held state's next action at a completed one (VA 0x53b840-0x53b951). Moving, it is 598 in state 6 while
        // the shake count runs, else for a baby held asleep 669 from state 6 and 640 from state 62, and 67 otherwise.
        // Still, it is 638 for a baby held asleep and 19 for any other. An action that starts in the other of states 6
        // and 62 plays behind the transition between them.
        if (!heldSleep) return [moving ? "held-moving-" : "held-still-"];
        const {level, end, shake: shaken} = heldSleep;
        const name = !moving ? (level === 100 ? "held-asleep-still-" : "held-still-")
          : end === 6 && shaken > 0 ? "held-shaken-"
          : level === 100 ? (end === 6 ? "held-asleep-rise-" : "held-asleep-moving-") : "held-moving-";
        return heldStates(name)[0] === end ? [name] : [end === 6 ? "held-6-62-" : "held-62-6-", name];
      }
      function heldCompleted(rocked) {
        // Then the sleep level (VA 0x53b951-0x53bc96). The tiredness is 100 less the energy, and at least 20 while
        // the hand rocks the baby with a moving action other than 598. A baby below energy 25 is at level 70 at least.
        // Below level 100 a baby that does not cry rises by 10 at a chance of half the tiredness in percent, and
        // sleeps at 100, its eyes closed. A baby held asleep gains one point of energy and on a 30 percent draw
        // asks for one breath with an even choice of direction (0x53bb98-0x53bbf0). Otherwise it wakes at a 10
        // percent chance with normal eyes. Any other with a level above 0 asks for normal eyes at that level if
        // it is above its tired level (0x53bca2-0x53bd0c), so the lids come down as it falls asleep.
        let tired = 100 - energy();
        if (tired > 75) heldSleep.level = Math.max(heldSleep.level, 70);
        if (rocked) tired = Math.max(tired, 20);
        if (heldSleep.level < 100 && !voice?.cry && (random() >> 2) % 100 < Math.trunc(tired / 2)) {
          heldSleep.level += 10;
          if (heldSleep.level > 99) {
            heldSleep.level = 100;
            holdAsleep();
          }
        } else if (heldSleep.level === 100) {
          setEnergy(Math.min(energy() + 1, 100));
          if (percentChance(30)) {
            if (canSnore()) requestSound(percentChance(50) ? 616 : 617);
          } else if (percentChance(10)) wakeInHand();
        } else if (heldSleep.level > 0) askEyes("normal", Math.max(tiredLevel(), heldSleep.level));
      }
      function shake() {
        // Each update the shake count runs down. At 0, for a baby that does not cry and whose brain value 3 is below
        // 20, below sleep level 50 or else at a 10 percent chance, a hand that moved more than 100 pixels since the
        // last update starts the count at 35 and wakes a baby held asleep, with normal eyes (VA 0x53a711-0x53a960).
        heldSleep.shake = Math.max(0, heldSleep.shake - 1);
        if (heldSleep.shake || voice?.cry || brain3() >= 20 || (heldSleep.level >= 50 && (random() >> 2) % 100 >= 10)) {
          return;
        }
        const [previous, last] = history.slice(-2);
        if (last && previous && Math.round(Math.hypot(last.x - previous.x, last.y - previous.y)) > 100) {
          const waking = heldSleep.level === 100;
          if (waking) wakeInHand();
          // Sound type 18 when woken, 19 otherwise (0x53a92d-0x53a94d).
          const sound = waking ? 111 : 681;
          if (doc.getElementById("layered-" + sound)) requestSound(sound);
          heldSleep.shake = 35;
        }
      }
      function showHeld(sequence, index) {
        // The first pickup frame is shown in the press itself. Only the following frames run on updates.
        if (heldTimer !== null) carriedUpdate();
        const moving = sampleHand();
        // Each update first frees the baby to talk at a held sleep level of 60 or below and takes that freedom from one
        // above it (0x53a711-0x53a729). The landing keeps it (babyz/autonomous-play.md#the-voice-off-the-floor).
        goals.free.talk = !heldSleep || heldSleep.level <= 60;
        if (heldSleep) shake();
        if (!sequence) {
          // The end of the first held action has its own chance to ask for the player (0x53b484–0x53b58b).
          if (firstAction && voice && asksForPlayer()) callForPlayer();
          firstAction = false;
          if (!heldNext.length) {
            heldNext = heldLoop(moving);
            // Every moving action gets one 75 percent chance to soothe, including 598.
            // Only the other three count as rocking toward sleep (0x53b89d–0x53ba0a).
            if (moving && voice && percentChance(75)) soothe(1);
            if (heldSleep) heldCompleted(moving && heldNext.at(-1) !== "held-shaken-");
          }
          sequence = heldNext.shift();
        }
        const id = sequence + index;
        const layer = doc.getElementById(id);
        if (!layer) return;
        // The baby looks at the player until it has turned all the way (VA 0x53b432-0x53b44b). The frame that starts an
        // action after another comes at the turn of the one before it (begin). With reduced motion the baby keeps the
        // turn it was lifted with.
        rotation.on = !reduced && (index > 0 || sequence === pickup);
        // Keep the first pose for reduced motion. The action, voice and care clocks keep running.
        if (!reduced || heldTimer === null) {
          if (turn !== rotation.target) look("user");
          showFrame(id);
        }
        const data = layer.dataset;
        if (data.scuffle === "true") {
          const percent = (Math.floor(clock.Math.random() * 32768) >> 2) % 100;
          onScuffle?.(percent < 50 ? "first" : "otherwise");
        }
        if (Number(data.cueMask) & (1 << 24)) onCue?.();
        if (lastPointer) moveHeld(lastPointer);
        heldTimer = null;
        if (heldSleep && !doc.getElementById(sequence + (index + 1))) heldSleep.end = endState(id);
        if (doc.getElementById(sequence + (index + 1))) {
          heldTimer = clock.setTimeout(() => showHeld(sequence, index + 1), 30);
        } else if (heldNext.length || doc.getElementById("held-still-0") || doc.getElementById("held-moving-0")) {
          heldTimer = clock.setTimeout(() => showHeld(null, 0), 30);
        } else finishBiteWhenStill();
      }
      showHeld(pickup, 0);
    }
    moveHeld(event);
    if (!reduced()) grip.start();
    return button === 2;
  }
  onSignal(scene, "pointermove", moveHeld);
  function endStroke(pointer) {
    if (support?.pointer === pointer) stopSupporting();
    // Keep the last point for the movement test while the tickle winds down.
    if (hand && hand.pointer === pointer) {
      stopPetting();
      hand.pointer = null;
    }
  }
  function release(event) {
    if (input.primary === event.pointerId) input.primary = null;
    endStroke(event.pointerId);
    if (event.pointerId !== heldPointer) return;
    // The held state's exit clears the count too, even after a still frame with a chew.
    baby.lastHeldOrTickled = baby.developmentTicks;
    if (heldTimer !== null) clock.clearTimeout(heldTimer);
    heldTimer = null;
    // Capture loss can report (0,0) or no coordinates. Drop from the displayed grip.
    if (floors && event.type === "pointerup") moveHeld(event);
    else grip.stop();
    let lowering = false, floorDrop = false;
    if (lastPointer && floors) {
      const frameId = shownId();
      const frame = doc.getElementById(frameId).dataset;
      // The held state's exit leaves the baby at its turn (SetDriftTarget(0), VA 0x53a67f-0x53a6a1), and the next state
      // sets it upright (alignLean).
      Object.assign(rotation, {target: null, on: false});
      alignLean();
      if (frame.landingBall) {
        // The held frame and native hand both use integer room pixels. The high chair and the crib take a baby asleep
        // or awake. Otherwise a baby held asleep falls from high up with action 638 and lands as an awake one does, and
        // one let go near the floor lands asleep (babyz/sleep.md#lifting-the-baby-out).
        const asleep = heldSleep?.level === 100;
        // The held state's exit takes the emotion of a baby held asleep away.
        unfeel(heldSleep?.emotion);
        // The states of a baby let go turn the automatic look on (0x53be40, 0x5c3db7) and mark it as just dropped
        // (0x53be49, 0x5c3d8d, 0x5c33f3), which their next update clears.
        goals.free.look = 2;
        baby.attention.dropped = true;
        if (!seatInChair(frameId) && !seatInTub(frameId) && !seatOnLedge(frameId) &&
            (asleep || !dropAtToy()) && !dropOnPillow(frameId, asleep)) {
          // Both draws precede the tests for sleep and a fall (0x53be5f, 0x53bf25, 0x53c249).
          landingTurn = rand2(-10, 10, random);
          const watch = percentChance(50);
          if (asleep) landingTurn = turn;
          droppedAsleep = asleep;
          floorDrop = true;
          lowering = beginAutoDrop(translation(), frameId, asleep);
          if (!lowering) {
            if (asleep && doc.getElementById("drop-asleep-0")) sleepOnFloor();
            else {
              const toy = asleep ? null : landingToy();
              playLanding(false, watch ? toy : null);
            }
          }
        }
      }
    }
    // When let go high up, the hands keep lowering the baby until the floor is near.
    if (!lowering) grip.release(floorDrop);
    endHold();
  }
  function endHold() {
    heldSleep = null;
    heldPointer = null;
    lastPointer = null;
    for (const control of heldControls) control.disabled = false;
    heldControls = [];
    delete roomPose.dataset.held;
    status.textContent = "";
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) onSignal(scene, type, release);
  function arrive(room, index = 0) {
    // The house page moves the baby into this room with the player (house-travel.mjs, babyz/travel.md). Leaving the
    // last room emptied the baby's queue, as BabySprite::ResetCharacter does (VA 0x58e338), and
    // SwitchToNewEnvironment does so again here (VA 0x58e82f). ResetCharacter deletes every goal
    // (VA 0x58e338). A landing the player left before it ended never resumed the goals that the lift turned off, and
    // the page turns them on here, as the baby's next landing would
    // (babyz/bugs/port/a-baby-carried-away-mid-landing-stopped-playing.md). It also empties the list of emotions, where
    // a cry that goes on leaves its own.
    stopDescent();
    baby.emotions?.splice(0);
    faceForward();
    goals.deleteAll(-1);
    goals.setProcessing(true);
    horizonPush = true;
    // SwitchToNewEnvironment keeps the place it draws as HandleDodging's draw point of the update before (VA
    // 0x58e8f0-0x58e8f9). The page keeps none, so the first update stores the baby's own (dodge).
    lastPlace = null;
    dodgeSide = stopSize = 0;
    chestFront = peerFix = undefined;
    const updates = arrivalUpdates(random);
    // SwitchToNewEnvironment calls ForceADiaperOnIfNeeded before the baby appears (0x58e942).
    // Only a newly fitted diaper clears the status. A prepared room shares the status alone.
    const outfit = clothes();
    const needsDiaper = outfit.state ? !outfit.diapered : diaperStatus() === 2;
    if (needsDiaper || outfit.suited) {
      const changed = clothes({need: true});
      if (needsDiaper && changed.diapered) changeDiaper(0);
    }
    // SetDrawPoint moves the existing frame rectangle (0x641f9e). Use the
    // prepared sitting pose only when the page has no live departure frame.
    const prior = baby.travelFrame;
    baby.travelFrame = null;
    if (walksLive && prior && doc.getElementById(prior.id)?.dataset.liveFrame !== undefined) {
      turn = prior.turn;
      showFrame(prior.id);
    } else {
      let last = 0;
      while (doc.getElementById("entry-reference-" + (last + 1))) last++;
      showFrame("entry-reference-" + last);
    }
    roomPose.setAttribute("transform", "translate(0 0)");
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    // All selected playmates have a place in every room, including a baby that stayed
    // in its crib. The order of their layers can change when the crib is in use.
    const count = 1 + (scene.querySelectorAll?.("use[data-playmate]").length ?? 0);
    const {start, end, turn: inward, inset, target} = arrivalPlacement(
      drawRect(), floorAt(box.x + 10), [box.x, box.y, box.x + box.width, box.y + box.height], room === "Back Yard",
      random, index, count);
    roomPose.setAttribute("transform", `translate(${start[0]} ${start[1]})`);
    // BabySprite::RunUpdate counts those updates down from the one the player arrives in, and the baby is drawn
    // again in the update the count reaches 0 (VA 0x587c38-0x587c5a).
    let unseen = updates - 1;
    developmentUpdate();
    function reveal() {
      descentTimer = null;
      developmentUpdate();
      if (--unseen > 0) {
        descentTimer = clock.setTimeout(reveal, 30);
        return;
      }
      roomPose.removeAttribute("display");
      // RunUpdate then adds goal 9 at priority 99 (VA 0x587cd3, 0x587ce4), whose plan 11 starts the way in in that
      // update: LocomoteToPoint2 with the point 400 pixels inside the room at the drawn height (VA
      // 0x56c463-0x56c48d). Where the pose view holds the walk, the baby goes in from where the plan put it, and step
      // 1 of the plan ends its way (arriving). On any other page the baby is put where the way in ends, so the next
      // update ends the plan and draws the next goal: on the floor where the pose view holds the reach, and otherwise
      // in that one update, as after a lift from the crib.
      goals.begin(9, 99);
      if (doc.getElementById("reach-0")) {
        enterFloor(walksLive);
        // ResetCharacter clears the stack and suppresses the next transition
        // (0x58e341–0x58e35b). The first stride has no earlier action to align with.
        if (walksLive) seat.suppress = seat.noAlign = true;
        seat.arrival = {turn: inward, inset};
        if (!locomoteToPoint(target)) {
          seat.arrival = null;
          roomPose.setAttribute("transform", `translate(${end[0]} ${end[1]})`);
        }
        descentTimer = clock.setTimeout(seatUpdate, 30);
      } else {
        roomPose.setAttribute("transform", `translate(${end[0]} ${end[1]})`);
        descentTimer = clock.setTimeout(() => {
          descentTimer = null;
          goals.update();
        }, 30);
      }
    }
    descentTimer = clock.setTimeout(reveal, 30);
  }
  function enter(entry = "entry-reference-") {
    // InitBabySprite turns a baby to rand2(-32, 32) at once, after it drew its place (SetFudgerNow, VA
    // 0x585c29-0x585c4b). The first frame then moves the model origin as any frame at a new turn does (showFrame).
    faceForward();
    // The initial want precedes the turn (0x58543a-0x58547f). Limit this to pages with live play,
    // toys and the biorhythm block. Replaying the entry keeps the same baby and its choices.
    const first = !baby.dramaFour && walksLive && poops && toysForFavorites().length > 0 &&
      (!doc.getElementById("babyz-saved-baby") || stored?.favoriteToy !== undefined);
    // CheckForAdoptedBabyz starts InitBabySprite at the first arrival (0x60f44b–0x60f476).
    // A group change rebuilds the page for everyone, including babies already playing.
    const arriving = first && stored?.continuingVisit !== "true";
    if (first) {
      baby.dramaFour = [];
      if (arriving && percentChance(20)) pickSomethingToWant(false);
      if (baby.favoriteToyTime === null) pickFavoriteToy(false);
    }
    if (doc.getElementById("entry-reference-0")?.dataset.liveFrame !== undefined) {
      turn = rand2(-32, 32, random);
      const [dx, dy] = showFrame(entry + "0"), [x, y] = translation();
      roomPose.setAttribute("transform", `translate(${x + dx} ${y + dy})`);
    }
    // InitBabySprite tests the time of the toy (+0x9548c), not the food, for a whole day before
    // giving the food a 30 percent chance to change (0x585c86-0x585cfb).
    if (arriving && now() - baby.favoriteToyTime >= 86400 && percentChance(30)) pickFavoriteFood(percentChance(50));
    activeSuit();
  }
  function updateEntry(first) {
    faceUpdate();
    // Plan 10 runs after HandleFacialExpressions. The third value passed with goal 8 is
    // zero for all three entry actions, asking for sad lids only on entry (0x56bf45-0x56bf62).
    if (first && scripts?.followUp) askEyes("sad");
  }
  function startCompanion(index) {
    // InitBabySprite (0x58606c) chooses the entry and follow-up by adopted index. Each guest
    // plays on its own clock so a pickup or a room change can stop just that baby's entry.
    const followUp = index === 1 ? 696 : 697;
    const group = scripts?.frames[index === 1 ? 1 : 3];
    if (!group || !scripts.actions[followUp]) {
      enter();
      entered();
      return;
    }
    enter(group);
    let count = 1;
    while (doc.getElementById(group + count)) count++;
    joining = createEntryPlayback(count, frame => {
      if (frame) showAndShift(group + frame);
    }, clock);
    joining.onUpdate = updateEntry;
    joining.onEnd = () => {
      joining = null;
      entered(followUp);
    };
    if (reduced()) joining.settle();
    else joining.play();
  }
  function restart() {
    // Play entry shows the entry again, and the baby starts over from it with goal 8 as at the page's start, so that
    // the update after the entry draws its next goal (entered).
    stopDescent();
    fallingTears.forEach(dryTear);
    goals.deleteAll(-1);
    goals.setProcessing(true);
    goals.begin(8, 99);
    horizonPush = true;
    if (baby.emotions) baby.emotions = firstEmotions(random);
    baby.expression = null;
    // InitBabySprite clears byte 0x51e5 (VA 0x583df3) and what the baby noticed (VA 0x58261f), and the fields that the
    // crawl's collisions read (dodge, collide).
    baby.tickleLock = false;
    baby.attention = freshAttention();
    [locomotionTarget, interactorToy, leadHand, lastPlace] = [null, null, [0, 0], null];
    dodgeSide = stopSize = 0;
    chestFront = peerFix = undefined;
    look("fresh");
  }
  function leave() {
    // A baby that leaves its room lets go of the toy it holds: BabySprite::ResetCharacter calls DetachSprites(-1, 666)
    // (VA 0x58e430-0x58e43f), so the toy stays in the room it was held in and falls there (letGo). It also looks
    // forward (VA 0x58e467), and the page puts the head straight at once: the baby is out of sight until the next room
    // shows it, and a frame the slider chooses is shown as it was prepared. It ends a thrown toy's flight and lets the
    // toy's physics go on (0x58e615, SetPhysical(1) at 0x58e64d), as the flight's end does (landFlight).
    if (walksLive) baby.travelFrame = {id: shownId(), turn};
    if (heldPointer !== null) {
      if (input.primary === heldPointer) input.primary = null;
      if (heldTimer !== null) clock.clearTimeout(heldTimer);
      heldTimer = null;
      endHold();
    }
    stopDescent();
    haulTo = null;
    fallingTears.forEach(dryTear);
    faceForward();
    letGo();
    if (flight) landFlight();
    look("fresh");
    Object.assign(baby.attention, {to: null, before: null});
    // SwitchToNewEnvironment sends the bubble suit away without its burst as the baby arrives in the next room
    // (VA 0x58e948-0x58e97e). The page stops the bubbles here. Arrival removes the garments
    // (babyz/clothing.md#the-bath-on-the-pages).
    suitAway(false);
  }
  if (stored?.continuingVisit === "true") {
    const outfit = clothes();
    if (outfit.state && !outfit.diapered) setDiaper(2);
  }
  loadIllness();
  function dispose() {
    leave();
    for (const uses of partUses.values()) for (const use of uses) use.remove?.();
    partUses.clear();
    tubFront?.remove?.();
    tubFront = null;
    if (tub?.driver === roomPose) tub.driver = null;
    hands.delete(roomPose);
  }
  const binding = {stop: leave, dispose, arrive, staysBehind, resume, restoreCrib, restoreChair, restoreFloorSleep, restoreSeat,
                   enter, entered, bringHome, startCompanion, restart,
                   update: updateEntry,
                   hear: hearWord, blink: blinked, pushed};
  return binding;
}

// PetzApp::Run requests a 30 ms application tick in Babyz.exe at 0x50a9be. Set, `onEnd` runs in the update after the
// last frame, or 30 ms after `settle`, which shows no frame, and `onUpdate` in each update before its frame is shown.
export function createEntryPlayback(frameCount, display, clock = globalThis) {
  let frame = 0;
  let timer = null;
  const playback = {play, seek, stop, settle, onStart: null, onEnd: null, onUpdate: null};

  function stop() {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
  }

  function end() {
    timer = null;
    playback.onUpdate?.();
    playback.onEnd();
  }

  function finish() {
    if (playback.onEnd) timer = clock.setTimeout(end, 30);
  }

  function advance() {
    timer = null;
    frame += 1;
    playback.onUpdate?.();
    display(frame);
    if (frame + 1 < frameCount) timer = clock.setTimeout(advance, 30);
    else finish();
  }

  function play() {
    stop();
    frame = 0;
    playback.onStart?.();
    playback.onUpdate?.(true);
    display(frame);
    if (frameCount > 1) timer = clock.setTimeout(advance, 30);
    else finish();
  }

  function seek(index) {
    stop();
    frame = index;
    display(frame);
  }

  function settle() {
    stop();
    finish();
  }

  return playback;
}

export function playDiaperCue(status, rand15, play) {
  const draw = count => (rand15() >> 2) % count;
  play("diaper", draw(15));
  if (status === 1 && draw(100) < 50) play("squish", draw(4));
}

export function bindGazeControl(control, irises) {
  const points = Array.from(irises, iris => ({
    iris, centered: iris.dataset.eyeCenter.split(","),
    original: [iris.getAttribute("cx"), iris.getAttribute("cy")],
  }));
  function apply() {
    for (const {iris, centered, original} of points) {
      const [x, y] = control.checked ? centered : original;
      iris.setAttribute("cx", x);
      iris.setAttribute("cy", y);
    }
  }
  control.addEventListener("change", apply);
  if (control.checked) apply();
}

// A toy or portion belongs to the room. Its holder, meals and care belong to one baby.
// Keep the same detail object so the room can hand back the portion it created.
export function sendBabyEvent(doc, type, detail) {
  const main = doc.mainDocument ?? doc;
  const shared = type === "closet-take" || type === "garment-toss" || type === "bubble-tub" || type === "bathtub-sound";
  const portion = type === "food-hand" || type === "food-fling" || type === "treat-eaten";
  const sound = type === "baby-voice" || type === "script-sound" || type === "crib-sound" || type === "crib-intercom";
  const utensil = type === "chair-tray" || type === "bottle-turn" || type.startsWith("spoon-") || type.startsWith("suckle-");
  const tagged = type.startsWith("toy-") || portion || (doc.prefix && shared);
  if (tagged) detail.actor = doc.prefix || "main";
  const target = tagged || sound || utensil ? main : doc;
  target.dispatchEvent(new CustomEvent("babyz-" + type, {detail}));
}

function bindActor(doc, pose, stop, clock, state, signal = null) {
  const main = doc.mainDocument ?? doc;
  const announce = (type, detail, target = main) => target.dispatchEvent(new CustomEvent("babyz-" + type, {detail}));
  return bindBabyPicking(doc, pose, stop, clock,
    () => playDiaperCue(Number(doc.getElementById("held-audio")?.dataset.diaperStatus),
      () => Math.floor(clock.Math.random() * 32768),
      (group, slot) => announce("held-cue-24", {group, slot})),
    detail => announce("held-scuffle", detail),
    goal => announce("resume-after-held", {goal}, doc),
    (type, detail) => sendBabyEvent(doc, type, detail), state, signal);
}

export function playmatePoint(pose, offset, random) {
  // InitBabySprite samples 51 columns around the center of each baby's lane. Read the horizon in
  // those columns from the full surface map, since data-entry-floors only covers the middle lane.
  const first = Number(pose.dataset.firstX) + offset, cell = Number(pose.dataset.floorCell);
  const floors = pose.dataset.roomFloors.split(",").map(Number);
  const lane = Array.from({length: 51}, (_, i) => {
    const column = Math.floor((first + i) / cell);
    return floors[Math.max(0, Math.min(floors.length - 1, column))];
  });
  return sampleEntryPoint(first, lane, random);
}

function bindPlaymate({doc, pose, index, count}, clock, primary) {
  const random = () => Math.floor(clock.Math.random() * 32768);
  const actorAbort = new AbortController();
  const {signal} = actorAbort;
  let binding;
  const state = createBabyState(doc, random, () => doc.visible() ? binding : null, clock.performance.now(), signal);
  state.chooseScript = scriptChoices(random);
  binding = bindActor(doc, pose, () => {}, clock, state, signal);
  if (!binding) {
    actorAbort.abort();
    return null;
  }
  const bindings = new Map([[pose, binding]]);
  function place(target, offset) {
    const [x, y] = playmatePoint(target, offset, random);
    target.setAttribute("transform", `translate(${x} ${y})`);
  }
  return {
    restoredCrib: binding.restoreCrib(),
    staysBehind: () => binding.staysBehind(),
    resume: () => binding.resume(),
    start(travel) {
      pose = doc.getElementById("room-entry-pose");
      if (!bindings.has(pose)) bindings.set(pose, bindActor(doc, pose, () => {}, clock, state, signal));
      binding = bindings.get(pose);
      if (travel) {
        binding.arrive(pose.closest(".scene").dataset.room, index);
        return;
      }
      if (count === 2 && primary?.ownerSVGElement.parentNode === pose.ownerSVGElement.parentNode) {
        place(primary, -150);
      }
      if (binding.restoreChair() || binding.restoreFloorSleep() || binding.restoreSeat()) return;
      place(pose, count === 3 && index === 1 ? -150 : 150);
      pose.removeAttribute("display");
      binding.startCompanion(index);
    },
    stop() {
      binding.stop();
      pose.setAttribute("display", "none");
    },
    dispose() {
      for (const [target, actorBinding] of bindings) {
        actorBinding.dispose ? actorBinding.dispose() : actorBinding.stop();
        target.setAttribute("display", "none");
      }
      bindings.clear();
      actorAbort.abort();
    },
  };
}

export function bindEntryPlayback(doc, clock = doc?.babyzSimClock ?? globalThis) {
  const frames = doc.querySelectorAll("#baby-pose g[data-frame]");
  if (!frames.length) return;
  const alternate = doc.querySelectorAll("#baby-pose g[data-alternate-frame]");
  const poses = [...frames, ...alternate];
  const slider = doc.getElementById("pose-frame");
  const gaze = doc.getElementById("pose-gaze");
  if (gaze) bindGazeControl(gaze, doc.querySelectorAll("defs [data-eye-center]"));
  const number = doc.getElementById("pose-number"), play = doc.getElementById("pose-play");
  // The house gives the current room's pose this id even while the baby stays behind in its crib.
  function currentPose() {
    const pose = doc.getElementById("room-entry-pose");
    return pose?.dataset?.babyAbsent === "true" ? null : pose;
  }

  let tearDownCurrent = null;
  function mountPrimaryActor() {
    tearDownCurrent?.();
    const entryAbort = new AbortController();
    const {signal} = entryAbort;
    const listen = (target, type, handler, opts) => listenWithSignal(signal, target, type, handler, opts);
    let useAlternate = false;
    let shown = 0;
    if (play) play.disabled = false;
    const roomPose = doc.getElementById("room-entry-pose");
    if (roomPose?.dataset?.entryFloors) {
      const floors = roomPose.dataset.entryFloors.split(",").map(Number);
      const [x, y] = sampleEntryPoint(Number(roomPose.dataset.firstX), floors,
                                      () => Math.floor(clock.Math.random() * 32768));
      roomPose.setAttribute("transform", `translate(${x} ${y})`);
    }
    const playback = createEntryPlayback(frames.length, index => {
      poses[shown].setAttribute("display", "none");
      shown = useAlternate ? frames.length + index : index;
      poses[shown].removeAttribute("display");
      if (slider) slider.value = String(index);
      if (useAlternate) {
        if (number) number.value = alternate[index].dataset.alternateFrame;
        currentPose()?.setAttribute("href", "#entry-alternate-" + index);
        return;
      }
      if (number) number.value = frames[index].dataset.frame;
      // The baby the player sees: on the house page this id goes with the player from room to room (house-travel.mjs).
      currentPose()?.setAttribute("href", "#entry-reference-" + index);
    }, clock);
    // The baby of the room the player is in, and the one baby's update count, scripts and voice, which go with it from
    // room to room (babyz/travel.md#one-baby-in-every-room).
    const babies = new Map();
    const shownBaby = () => babies.get(currentPose());
    const random = () => Math.floor((clock.Math ?? Math).random() * 32768);
    const state = createBabyState(doc, random, shownBaby, clock.performance?.now(), signal);
    state.chooseScript = scriptChoices(random);
    const bind = pose => bindActor(doc, pose, playback.stop, clock, state, signal);
    let placed = false;
    listen(doc, "babyz-bind-playmate", ({detail}) => {
      detail.binding = bindPlaymate(detail, clock, placed ? null : roomPose);
    });
    // The house page holds the baby's place in each of its rooms. Every place is bound here, before the rooms' own
    // modules, so that the baby takes a press first in whichever room it is (babyz/travel.md).
    if (roomPose) babies.set(roomPose, bind(roomPose));
    for (const pose of doc.querySelectorAll("use[data-house-baby]")) {
      if (!pose.dataset?.playmate && !babies.has(pose)) babies.set(pose, bind(pose));
    }
    listen(doc, "babyz-baby-leave", event => {
      playback.stop();
      const baby = babies.get(event.detail.baby);
      // A baby in its crib stays behind and says so by cancelling the announcement (house-travel.mjs, babyz/sleep.md).
      if (baby?.staysBehind()) {
        event.preventDefault();
        // The slider can still show a reference frame. A replay would start another baby update timer.
        if (play) play.disabled = true;
      } else baby?.stop();
    });
    listen(doc, "babyz-baby-arrive", event => babies.get(event.detail.baby)?.arrive(event.detail.room));
    listen(doc, "babyz-baby-return", event => {
      if (play) play.disabled = false;
      babies.get(event.detail.baby)?.resume();
    });
    // A frame the slider chooses stays on the baby until Play entry or a pickup starts it again, and Play entry starts
    // its goals over from the entry (babyz/autonomous-play.md#fresh-entry).
    listen(slider, "input", () => {
      shownBaby()?.stop();
      playback.seek(slider.valueAsNumber);
    });
    function replayEntry() {
      shownBaby()?.restart();
      playback.play();
    }
    if (roomPose) roomPose.babyzReplayEntry = replayEntry;
    listen(play, "click", () => {
      if (play.disabled) return;
      replayEntry();
    });
    // Choose once per play. A slider seek keeps the same script. The first three
    // scripts share their frames and lift, and the fourth has its own poses.
    playback.onStart = () => {
      if (alternate.length === frames.length && doc.getElementById("entry-alternate-0")) {
        const variant = state.chooseScript(4);
        const variantNode = doc.getElementById("pose-variant");
        if (variantNode) variantNode.textContent = String(variant);
        const pose = currentPose();
        if (pose?.dataset) pose.dataset.entryVariant = String(variant);
        useAlternate = variant === 3;
      }
      shownBaby()?.enter(useAlternate ? "entry-alternate-" : "entry-reference-");
    };
    // The update after the entry ends the entry's goal and draws the next one (babyz/autonomous-play.md#fresh-entry).
    // With reduced motion the entry does not play, and the goals start an update after the page binds.
    // The baby's expression and its blinks run in the entry's updates too.
    if (babies.get(roomPose)) playback.onEnd = () => shownBaby()?.entered();
    playback.onUpdate = first => shownBaby()?.update(first);

    let emptyTimer = null;
    tearDownCurrent = () => {
      if (emptyTimer !== null) {
        clock.clearTimeout(emptyTimer);
        emptyTimer = null;
      }
      playback.stop();
      for (const [pose, actorBinding] of babies) {
        if (!pose) continue;
        actorBinding?.dispose ? actorBinding.dispose() : actorBinding?.stop();
        delete pose.babyzReplayEntry;
        for (const field of ["turn", "roll", "held", "heldBall", "layers", "selectedBall", "container", "entryVariant"]) {
          if (pose.dataset) delete pose.dataset[field];
        }
        pose.removeAttribute?.("data-turn");
        pose.removeAttribute?.("data-roll");
        pose.removeAttribute?.("data-held");
        pose.removeAttribute?.("data-held-ball");
        pose.removeAttribute?.("data-layers");
        pose.removeAttribute?.("data-selected-ball");
        pose.removeAttribute?.("data-container");
        pose.setAttribute?.("href", "#entry-reference-0");
        if (pose !== doc.getElementById("room-entry-pose") || pose.dataset?.babyAbsent === "true") {
          pose.setAttribute?.("display", "none");
        }
      }
      babies.clear();
      entryAbort.abort();
    };

    if (doc.getElementById("babyz-storage")?.resumeCrib) {
      for (const [pose, binding] of babies) {
        if (!binding?.restoreCrib()) continue;
        placed = true;
        if (pose !== roomPose) {
          binding.staysBehind();
          if (play) play.disabled = true;
          doc.dispatchEvent(new CustomEvent("babyz-crib-resumed"));
        }
        return;
      }
    }
    if (shownBaby()?.restoreChair() || shownBaby()?.restoreFloorSleep() || shownBaby()?.restoreSeat()) {
      placed = true;
      return;
    }
    if (state.fromGrandma && shownBaby()?.bringHome()) return;
    if (roomPose && roomPose.dataset?.babyAbsent !== "true") {
      if (!clock.matchMedia("(prefers-reduced-motion: reduce)").matches) playback.play();
      else {
        shownBaby()?.enter();
        playback.settle();
      }
    } else if (roomPose) {
      // Keep the shared room clock running while all Babyz are at Grandma's House or before the first
      // baby is adopted so Back Yard visitors, outdoor sounds, butterflies, and the Family Room Record
      // Player stay alive in an empty house.
      const visit = doc.getElementById("babyz-storage");
      function tickEmptyHouse() {
        if (signal.aborted || currentPose()) {
          emptyTimer = null;
          return;
        }
        state.awayTicks++;
        if (!doc.mainDocument && visit?.shellFrame) {
          const frame = visit.shellFrame();
          visit.updateButterflies?.(frame);
          visit.updateBackYard?.(frame);
          if (frame % 98 === 0) visit.dispatchEvent?.(new Event("babyz-record-beat"));
        }
        emptyTimer = clock.setTimeout(tickEmptyHouse, 30);
      }
      emptyTimer = clock.setTimeout(tickEmptyHouse, 30);
      listen(clock, "pagehide", ({persisted} = {}) => {
        if (!persisted && emptyTimer !== null) {
          clock.clearTimeout(emptyTimer);
          emptyTimer = null;
        }
      });
    }
  }

  doc.addEventListener?.("babyz-rebind-entry", () => mountPrimaryActor());
  mountPrimaryActor();
}

if (typeof document !== "undefined") bindEntryPlayback(document);
