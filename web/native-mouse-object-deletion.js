import {createNativeMouseTargetSelection} from './native-mouse-target-selection.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
// MouseSprite+460,4cc240..4cc2e3. Each comparison reloads live state after
// prior callbacks. Target reselection uses the shared52d350 selector.
export function createNativeMouseObjectDeletion(world){
 function invoke(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeMouseDeletionVirtual!==undefined){const result=world.invokeNativeMouseDeletionVirtual(actor,table,slot,...args);if(result?.then)throw Error('Native Mouse deletion requires synchronous virtual.');return result;}
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x49c)return createNativeMouseTargetSelection(world).select(actor);if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).drop(actor,...args);if(slot===0xdc)return createNativePetStateGaze(actor,world).setGaze(...args);}
  throw Error(`Native Mouse deletion requires virtual ${slot.toString(16)}.`);
 }
 function notify(actor,removed){const s=actor.execution;if(s?.field0!==NATIVE_MOUSE_SPRITE_TABLES.root)throw Error('Native Mouse deletion requires canonical Mouse.');if(s.field330c===removed)invoke(actor,0x3a0,-1,666);if(s.field3d7c===removed){const next=invoke(actor,0x49c);createNativeReferenceLink(world).assign(s.field3d70,next);}if(s.field3384===removed)invoke(actor,0xdc,0,0,0,2500,0);}
 return{notify};
}
