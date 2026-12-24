import { NATIVE_PETTING_CURSOR_COMMANDS as commands, nativePettingCursorAction,
  nativePettingRegion } from "../native-cursor-commands.js";

// Carry just the frames used in a single-pet pen. Several commands share
// endpoints, and repeating a frame holds it for another 50 ms tick.
const actions = [0, 1, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
export const handFrames = [...new Set(actions.flatMap(id => commands[id]))];

export function createPlayerHand(root, cursors, species) {
  const frames = new Map(handFrames.map((id, i) => [id, cursors[i]]));
  let current, pending = [], state, command;
  function show(id) {
    current = frames.get(id);
    root.style.cursor = state === 1 ? "none" : current.css;
  }
  function reset() {
    pending = [];
    state = 0;
    show(0);
  }
  function step() {
    if (pending.length) show(pending.shift());
  }
  function play(...ids) {
    command = ids.at(-1);
    pending = ids.flatMap(id => commands[id].slice(1));
    state = pending.at(-1);
    step();
  }
  function stroke(ball) {
    // Use Reframed's starting petting mode. Scratching enters and leaves
    // state 3 via the open hand in state 2.
    const region = nativePettingRegion(species === "cat" ? 0 : 1, ball);
    const action = nativePettingCursorAction(region || 6, 2);
    if (action === 14 && state !== 3) play(12, action);
    else if (action !== 14 && state === 3) play(13, action);
    else play(action);
  }
  function release() {
    // Let a short click show the grab before the hand opens. A new press
    // replaces the pending frames immediately, without delaying input.
    if (state === 5 || (command === 8 && pending.length)) {
      pending.push(...commands[command + 1].slice(1));
      state = 0;
    } else if (state === 3) play(13, 9);
    else play(state === 1 ? 7 : 9);
  }
  reset();
  return { reset, step, stroke, release, grab: () => play(0), lift: () => play(6),
    pet: () => play(8), call: () => play(15),
    get busy() { return pending.length > 0; },
    get frame() { return current; } };
}
