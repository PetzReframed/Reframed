import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeMouseStateMachine,NATIVE_MOUSE_STATE_MACHINE_TABLE} from './native-mouse-state-machine.js';

// MouseSprite+468,4cc3a0..4cc41f: reset playback and gaze, zero three
// aim targets, transfer to the current Area, then activate outer state1.
export function createNativeMouseAreaExit(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse Area exit requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Mouse Area exit requires synchronous ${n}.`);return r;};
 function invoke(owner,table,slot,...args){
  if(world.invokeNativeMouseAreaExitVirtual!==undefined)return call('invokeNativeMouseAreaExitVirtual',owner,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){
   if(slot===0x84)return createNativeStackReset(owner,world).resetScriptStack(...args);
   if(slot===0xbc)return createNativeStoredActions(owner,world).suppressNextAutoTransition();
   if(slot===0xb4)return createNativeLayeredActions(owner,world).resetLayeredAction(...args);
   if(slot===0xdc)return createNativePetStateGaze(owner,world).setGaze(...args);
  }
  if(table===NATIVE_MOUSE_STATE_MACHINE_TABLE)return createNativeMouseStateMachine(world).invoke(owner,table,slot,...args);
  return call('invokeUnknownNativeMouseAreaExitVirtual',owner,table,slot,...args);
 }
 function exit(actor){
  const s=actor.execution;if(s.field0!==NATIVE_MOUSE_SPRITE_TABLES.root)throw Error('Native Mouse Area exit requires canonical Mouse.');
  const child=(slot,...args)=>invoke(actor,s.field0,slot,...args);
  child(0x84,2,5);child(0xbc);child(0xb4,0);child(0xdc,0,0,0,2500,0);
  const fudgers=createNativeFudgerControls(actor,world);for(const offset of [0x408,0x4c0,0x578])fudgers.setAimTarget(offset,0);
  createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1);
  const machine=s.field3d48;invoke(machine,machine.field0,0x20,1);
 }
 return{exit,invoke};
}
