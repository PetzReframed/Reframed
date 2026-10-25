import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import { randomSample } from "./goal-selection.js";
import { compressNativeStack } from "./native-stack-compress.js";
import { createNativeStackRand } from "./native-stack-rand.js";
import { createNativeSoundPlayback } from "./native-sound-playback.js";
import { createNativeCursorFrame } from "./native-cursor-frame.js";

// Original PE SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Cursor constructor 4ba5c0 installs 5b64c8: +2dc=4ba970, +2a4=4a8c90.
// Pet +404=4b87a0, +340=4b5f40. Manager transition/command/tick:
// 45eb20/45ef60/45f190. Complete-body and table pins live in the PE tests.
//
// Manager is the actual global 663238, NOT per-pet storage. field124 is the
// existing stack {words,field90,field98}; words is its fixed physical allocation.
// commandLengths aliases 23 DWORDs at +8, commandTransitions aliases 23 pairs
// at +64. Native Init (45ea00) derives these from the rows below: length=row.length,
// pair=[row[0],row.at(-1)]. Do not silently initialize or replace a live manager.
// field128=destination, field130=repeat start, field12c=repeats remaining,
// field134=frame interval, field138=elapsed ticks, field11c=last emitted frame.
//
// Synchronous host readers (actor first): getCursorSprite -> global66a338;
// getPettingCursorManager -> global663238; getPettingHeldSprite -> global66a094
// (object|null); getPettingHeldType(held,2) -> held virtual+18c.
// Noncursor +340 lookup additionally requires isPettingAttachmentCarrier(+26c),
// isPettingAttachmentContainer(+270), getPettingSpriteAttachment(target,+100).
// The ordinary stable singleton path does not reach those callbacks.
//
// nextRandom() is the shared raw MSVCRT stream. Action sound uses the existing
// native sound playback with CURSOR as its actor, owner=0 and a fresh result.
// Its real sound host contracts and cursor.execution XSound storage are required.
// applyPettingCursorFrame may override the recovered45f310 default, which
// requires real cursor resource/window services from native-cursor-frame.js.
// Queueing does not pump frames; tickPettingCursor belongs to the host's native
// manager update schedule, not to each pet or each queued action.
export const NATIVE_PETTING_CURSOR_COMMANDS = Object.freeze([
  [0,40,41,42,43,44,5],
  [5,60,61,62,0],
  [0,80,81,82,4],
  [4,82,81,80,0],
  [0,200,201,202,203,204,6],
  [6,204,203,202,201,200,0],
  [0,160,160,161,161,162,162,1],
  [1,180,181,182,0],
  [0,120,121,122,123,2],
  [2,123,122,121,120,0],
  [2,140,141,142,143,144,145,146,145,144,143,142,141,140,2],
  [2,220,221,222,223,224,225,226,227,228,229,228,227,226,225,224,223,222,221,220,2],
  [2,240,241,242,243,3],
  [3,243,242,241,240,2],
  [3,260,261,262,263,262,261,260,3],
  [0,20,21,22,22,23,23,24,24,25,25,24,24,23,22,21,0],
  [0,280,281,282,283,284,285,284,283,282,281,0],
  [4,82,300,301,302,303,302,301,300,301,302,303,302,301,300,82,4],
  [4,320,321,322,323,324,325,324,323,322,321,322,323,324,325,324,323,322,321,320,82,4],
  [4,82,340,341,342,343,344,345,344,343,342,341,340,341,342,343,344,345,344,343,342,341,340,82,4],
  [4,82,360,361,362,363,364,363,362,361,360,361,362,363,364,363,362,361,360,4],
  [0,380,381,382,383,384,385,7],
  [7,385,384,383,382,381,380,0],
].map(Object.freeze));
const COMMAND_WORDS = NATIVE_PETTING_CURSOR_COMMANDS.flatMap(row =>
  [...row, -1, ...Array(29 - row.length).fill(0)]);

export function createNativePettingCursor(actor, world) {
  const fail = name => { throw new Error(`Native petting cursor requires ${name}.`); };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`signed ${name}`);
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const pointer = (value, name) => value === null ? null : record(value, name);
  const call = (name, ...args) => {
    if(world?.[name]===undefined){
      if(name==='getPettingHeldSprite'){const held=world.global66a094===undefined?world.global66a088?.fieldc:world.global66a094;if(held===undefined)fail('getPettingHeldSprite or global66a094 / global66a088.fieldc');return held;}
      if(name==='getPettingHeldType'){if(!args[0]?.execution)fail(name);return createNativePetSocialObjects(world).actorVirtual(args[0],args[0].execution.field0,0x18c,args[1]);}
    }
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const boolean = (value, name) => typeof value === "boolean" ? value
    : (signed(value, name) & 255) !== 0;
  const read = (array, index, name) => {
    if (!Array.isArray(array) || index < 0 || index >= array.length) fail(`${name}[${index}]`);
    return array[index];
  };
  const queue = manager => record(record(manager, "manager").field124, "manager.field124");
  const length = (manager, command) => signed(read(manager.commandLengths, command,
    "manager.commandLengths"), "command length");
  const endpoint = (manager, command, side) => signed(read(read(manager.commandTransitions,
    command, "manager.commandTransitions"), side, "transition"), "transition endpoint");
  const random = () => {
    if (typeof world?.nextRandom !== "function") fail("nextRandom");
    return randomSample(() => world.nextRandom());
  };
  function applyPettingCursorFrame(manager, frame) {
    if (world?.applyPettingCursorFrame === undefined) {
      createNativeCursorFrame(actor, world).applyPettingCursorFrame(manager, frame);
    } else call("applyPettingCursorFrame", manager, frame);
  }

  function isPettingCursorFeedbackSuppressed() {
    const cursor = pointer(call("getCursorSprite"), "cursor singleton");
    let held;
    if (cursor === pointer(call("getCursorSprite"), "cursor singleton")) {
      held = pointer(call("getPettingHeldSprite"), "held sprite");
    } else if (boolean(call("isPettingAttachmentCarrier", cursor), "carrier result") ||
               boolean(call("isPettingAttachmentContainer", cursor), "container result")) {
      held = pointer(call("getPettingSpriteAttachment", cursor), "sprite attachment");
    } else {
      held = null;
    }
    return held !== null && signed(call("getPettingHeldType", held, 2), "held type") === 6;
  }

  function appendCommand(manager, command) {
    for (let i = 1; i < length(manager, command); i++) {
      const stack = queue(manager);
      // This really checks the READ cursor, not the logical end. 4098f0 is RET.
      if (signed(stack.field98, "queue.field98") >= 4096) continue;
      const index = signed(stack.field90, "queue.field90");
      const word = signed(read(COMMAND_WORDS, command * 30 + i, "command words"), "command word");
      read(stack.words, index, "queue.words");
      stack.words[index] = word;
      stack.field90 = (signed(stack.field90, "queue.field90") + 1) | 0;
    }
  }

  function setPettingCursorState(manager, state) {
    record(manager, "manager");
    signed(state, "cursor state");
    const current = signed(manager.field128, "manager.field128");
    if (current === -1) {
      const stack = queue(manager);
      stack.field98 = 0;
      stack.field90 = 0;
      manager.field12c = 0;
      manager.field130 = -1;
      manager.field128 = state;
      manager.field11c = state;
      applyPettingCursorFrame(manager, state);
      return;
    }
    if (current === state) return;
    let path;
    for (let i = 0; i < 23; i++) {
      if (endpoint(manager, i, 0) === current && endpoint(manager, i, 1) === state) {
        path = [i]; break;
      }
    }
    if (!path) {
      outer: for (let i = 0; i < 23; i++) {
        if (endpoint(manager, i, 0) !== signed(manager.field128, "manager.field128")) continue;
        const middle = endpoint(manager, i, 1);
        for (let j = 0; j < 23; j++) {
          if (endpoint(manager, j, 0) === middle && endpoint(manager, j, 1) === state) {
            path = [i, j]; break outer;
          }
        }
      }
    }
    if (!path) {
      outer: for (let i = 0; i < 23; i++) {
        if (endpoint(manager, i, 0) !== signed(manager.field128, "manager.field128")) continue;
        const first = endpoint(manager, i, 1);
        for (let j = 0; j < 23; j++) {
          if (endpoint(manager, j, 0) !== first) continue;
          const second = endpoint(manager, j, 1);
          for (let k = 0; k < 23; k++) {
            if (endpoint(manager, k, 0) === second && endpoint(manager, k, 1) === state) {
              path = [i, j, k]; break outer;
            }
          }
        }
      }
    }
    for (const command of path ?? []) {
      compressNativeStack(queue(manager));
      appendCommand(manager, command);
    }
    const interval = signed(manager.field134, "manager.field134");
    manager.field128 = state;
    manager.field12c = 0;
    manager.field138 = interval;
  }

  function queuePettingCursorCommand(manager, command, value) {
    compressNativeStack(queue(manager));
    signed(command, "command");
    setPettingCursorState(manager, endpoint(manager, command, 0));
    manager.field130 = signed(queue(manager).field90, "queue.field90");
    compressNativeStack(queue(manager));
    appendCommand(manager, command);
    signed(value, "repeat count");
    const interval = signed(manager.field134, "manager.field134");
    manager.field12c = value;
    manager.field128 = endpoint(manager, command, 1);
    manager.field138 = interval;
  }

  function setPettingCursorAction(cursor, action) {
    signed(action, "action");
    if (action === 10 || action === 11 || action === 14) {
      const sound = ((random() >> 2) % 4) + (action === 10 ? 10 : 14);
      // 4a8c90 constructs local XSoundFX(100,0,0,0), then XSoundPlay(...,0).
      // Playback's field8/c/10/flag14 names represent FX relative to XSound+8.
      createNativeSoundPlayback(cursor, world).play(new Array(5), sound,
        { field8: 100, fieldc: 0, field10: 0, flag14: 0 }, 0);
    }
    queuePettingCursorCommand(call("getPettingCursorManager"), action, 1);
  }

  function tickPettingCursor(manager) {
    const stack = queue(manager);
    if (signed(stack.field90, "queue.field90") <= signed(stack.field98, "queue.field98")) {
      manager.field12c = (signed(manager.field12c, "manager.field12c") - 1) | 0;
      if (manager.field12c > 0 && signed(manager.field130, "manager.field130") >= 0) {
        stack.field98 = manager.field130;
      }
    } else {
      const elapsed = (signed(manager.field138, "manager.field138") + 1) | 0;
      const interval = signed(manager.field134, "manager.field134");
      manager.field138 = elapsed;
      if (elapsed >= interval) {
        const position = signed(stack.field98, "queue.field98");
        let frame = signed(read(stack.words, position, "queue.words"), "cursor frame");
        if (frame === 0x4000002f) frame = createNativeStackRand(random)(stack);
        else stack.field98 = (position + 1) | 0;
        manager.field11c = frame;
        applyPettingCursorFrame(manager, frame);
        manager.field138 = 0;
      }
    }
    if (signed(manager.field12c, "manager.field12c") < 0) manager.field12c = 0;
  }
  return { isPettingCursorFeedbackSuppressed, setPettingCursorAction,
    queuePettingCursorCommand, setPettingCursorState, tickPettingCursor, applyPettingCursorFrame };
}
