import {isNativeCaseTable} from './native-case-construction.js';

// Port diagnostics (no native counterpart). g_Case (66ab54, the Case global
// reference's +c) taken from the Case to null by a reference unlink or assign
// (native-reference-link.js) while the Case still has its own table: Case
// destruction replaces the table before the Alpo base clears its references.
// The last such clear (update, scene, the clearing stack) is kept for the error
// report. Nothing runs until a Case-table reference clears g_Case.
export function installNativeCaseNullWatch(world) {
  const watch = { last: null };
  world.noteNativeCaseCleared = previous => {
    if (!isNativeCaseTable(previous?.execution?.field0)) return;
    const limit = Error.stackTraceLimit;
    let stack;
    try { Error.stackTraceLimit = 60; stack = String(new Error('g_Case cleared').stack); } finally { Error.stackTraceLimit = limit; }
    let tick = null, scene = null;
    try { tick = world.getShlGlobals?.()?.field368 ?? null; } catch {}
    try {
      const name = world.global66a820?.field32a;
      if (name?.length) { const end = name.indexOf(0); scene = String.fromCharCode(...name.slice(0, end < 0 ? name.length : end)); }
    } catch {}
    watch.last = { tick, scene, stack };
  };
  return watch;
}
