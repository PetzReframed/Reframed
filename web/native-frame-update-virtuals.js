import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import { nativeStarterToyKind } from './native-adoption-starter-toy-construction.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { createNativeFudgerPass } from './native-fudger-pass.js';
import { createNativeFudgerStep } from './native-fudger-step.js';

// Every original breed root+124 -> ScriptSprite::UpdateFudgers485960.
// InternalUpdate46a4a0 is a direct Fudger body, not another actor virtual.
// Existing pass/step preserve ordered field stores and reached morph callbacks.
export function createNativeFrameUpdateVirtuals(world) {
  function invoke(owner, capturedTable, slot) {
    if (slot !== 0x124 || !(capturedTable === NATIVE_MOUSE_SPRITE_TABLES.root || isNativeBreedVtable(capturedTable) || nativeStarterToyKind(capturedTable) ||
        [0x5b5510,0x5b7e28,0x5b88c0,0x5b92d8].includes(capturedTable?.address))) {
      if (typeof world?.invokeUnknownNativeFrameUpdateVirtual !== 'function') {
        throw new Error('Native frame update virtuals require invokeUnknownNativeFrameUpdateVirtual.');
      }
      const result = world.invokeUnknownNativeFrameUpdateVirtual(owner, capturedTable, slot);
      if (result?.then) throw new Error('Native frame update virtuals require synchronous dispatch.');
      return result;
    }
    return createNativeFudgerPass(owner, world).updateFudgers();
  }
  function updateFrame(owner) { return invoke(owner, owner.execution.field0, 0x124); }
  function internalUpdate(owner, offset, input) { return createNativeFudgerStep(owner, world).internalUpdate(offset, input); }
  return { invoke, updateFrame, internalUpdate };
}

