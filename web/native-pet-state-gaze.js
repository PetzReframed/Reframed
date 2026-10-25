import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { createNativeGazeTargets } from './native-gaze-targets.js';
import { createNativeFudgerControls } from './native-fudger-controls.js';
import { createNativeFudgerSetup } from './native-fudger-setup.js';
import { createNativeReferenceLink, clearNativeReferenceTarget } from './native-reference-link.js';

// PetSprite virtual+dc, 481a40..481b81 (321 bytes), SHA256:
// 340b9695159b349dc9bf6c318f003a34b7e6d16f95e7fe3f184f579970967f96.
// c8=480ba0 SetEyesTarget, c4=480cb0 SetHeadTarget. The initial c8
// receiver table is captured before any stores; the default acuteness reloads
// after it. Target assignment owns the actual intrusive reference at+3378.
// Nonnull changed targets require resolveReferenceLinkHead(resource,offset);
// unknown tables require invokeUnknownNativePetStateVirtual(actor,table,slot,...args).
export function createNativePetStateGaze(actor, world) {
  const gaze = createNativeGazeTargets(actor, world);
  const controls = createNativeFudgerControls(actor, world);
  const setup = createNativeFudgerSetup(actor, world);
  const links = createNativeReferenceLink(world);
  function invoke(table, slot, ...args) {
    const address = typeof table === 'number' ? table : table?.address;
    if (table === NATIVE_MOUSE_SPRITE_TABLES.root || isNativeBreedVtable(table) || [0x5b7e28,0x5b88c0,0x5b92d8].includes(address)) {
      return slot === 0xc8 ? gaze.setEyesTarget(...args) : gaze.setHeadTarget(...args);
    }
    if (typeof world?.invokeUnknownNativePetStateVirtual !== 'function') {
      throw new Error('Native pet state gaze requires invokeUnknownNativePetStateVirtual.');
    }
    const result=world.invokeUnknownNativePetStateVirtual(actor,table,slot,...args);
    if (result?.then) throw new Error('Native pet state gaze requires synchronous owner virtual.');
    return result;
  }
  function setGaze(enable, target, mode, rate, eyesOnly) {
    const state=actor.execution;
    const acuteness=state.field3040, table=state.field0;
    state.field303c=acuteness;
    state.field3240=1;
    state.field3230=0;
    state.flag3034=0;
    invoke(table,0xc8,null);
    const currentAcuteness=state.field3040;
    state.flag3034=Number(eyesOnly)&255;
    state.field303c=currentAcuteness;
    state.flag3048=0;
    if (target !== null && (Number(enable)&255) !== 0) {
      controls.setAimRate(0x408,rate);
      controls.setAimRate(0x4c0,rate);
      state.field3044=mode;
      links.assign(state.field3378,target);
    } else {
      invoke(state.field0,0xc4,null,0);
      setup.resetStackFudger(0x408);
      setup.resetStackFudger(0x4c0);
      clearNativeReferenceTarget(state.field3378);
    }
    controls.setAimTarget(0x578,0);
  }
  return {setGaze};
}
