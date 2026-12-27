import {nativeSpecialBreedBehavior} from './native-special-breed-initialization.js';
import {createNativeSpecialBreedBehavior} from './native-special-breed-behavior.js';
import {createNativeSnowSceneRunAndSlide,nativeSnowRunAndSlideKind} from './native-snow-scene-run-and-slide.js';
import {createNativeLegacyDogbedBehavior} from './native-legacy-dogbed-behavior.js';
import {nativeDogbedBehaviorKind} from './native-legacy-dogbed-registration.js';
import {createNativeLegacySkateboardBehavior} from './native-legacy-skateboard-behavior.js';
import {nativeSkateboardBehaviorKind} from './native-legacy-skateboard-registration.js';
import {createNativeSledBehavior} from './native-sled-behavior.js';
import {nativeSledBehaviorKind} from './native-sled-behavior-registration.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetStateMate} from './native-pet-state-mate.js';
import {createNativePetStatePreStalking} from './native-pet-state-pre-stalking.js';
import {createNativePetStateCatFightResponse} from './native-pet-state-cat-fight-response.js';
import {createNativePetStateCatFightInitiator} from './native-pet-state-cat-fight-initiator.js';
import {createNativePetStateTurningToAngle} from './native-pet-state-turning-to-angle.js';
import {createNativePetStateCatFightEnd} from './native-pet-state-cat-fight-end.js';
import {createNativePetWrestleTransitions} from './native-pet-wrestle-transitions.js';
import {createNativePetStateWrestling} from './native-pet-state-wrestling.js';
import {createNativePetState21} from './native-pet-state21.js';
import {createNativePetStateSnagHanging} from './native-pet-state-snag-hanging.js';
import {createNativePetStateSnagPouncing} from './native-pet-state-snag-pouncing.js';
import {createNativePetStateDropSprite} from './native-pet-state-drop-sprite.js';
import {createNativePetStateCatStalking} from './native-pet-state-cat-stalking.js';
import {createNativePetState63} from './native-pet-state63.js';
import {createNativePetState8} from './native-pet-state8.js';
import {createNativePetStateTripAndSkid} from './native-pet-state-trip-and-skid.js';
import {createNativePetStateMaltoScript} from './native-pet-state-malto-script.js';
import {createNativePetState62} from './native-pet-state62.js';
import {createNativePetStateEnterBasket} from './native-pet-state-enter-basket.js';
import {createNativePetStateInBasket} from './native-pet-state-in-basket.js';
import {createNativePetState13} from './native-pet-state13.js';
import {createNativePetStateExitDoor} from './native-pet-state-exit-door.js';
import {createNativePetState11} from './native-pet-state11.js';
import {createNativePetStatePouncing} from './native-pet-state-pouncing.js';
import {createNativePetStateInactive} from './native-pet-state-inactive.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {createNativePetStateOnLedge} from './native-pet-state-on-ledge.js';
import {createNativePetStateWallJump} from './native-pet-state-wall-jump.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetStateLedgeEntry} from './native-pet-state-ledge-entry.js';
import {createNativePetStateTurn} from './native-pet-state-turn.js';
import {createNativePetStateLookAroundAtToys} from './native-pet-state-look-around-at-toys.js';
import {createNativePetStateCatMoment} from './native-pet-state-cat-moment.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetStatePickup} from './native-pet-state-pickup.js';
import {createNativePetStatePickupSprite} from './native-pet-state-pickup-sprite.js';
import {createNativePetStateAction} from './native-pet-state-action.js';
import {createNativePettingStates} from './native-petting-states.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import { createNativePetStartupWorldReferences } from "./native-pet-startup-world-references.js";
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { createNativeReferenceLink } from './native-reference-link.js';
import { createNativePetState } from './native-pet-state.js';
import {createNativePetState5} from './native-pet-state5.js';
import {createNativePetState22} from './native-pet-state22.js';
import {createNativePetState69} from './native-pet-state69.js';
import {createNativePetStateNip} from './native-pet-state-nip.js';
import {createNativePetState65} from './native-pet-state65.js';
import {createNativePetState71} from './native-pet-state71.js';
import {createNativePetState36} from './native-pet-state36.js';
import {createNativePetState57} from './native-pet-state57.js';
import {createNativePetState50} from './native-pet-state50.js';
import {createNativePetState61} from './native-pet-state61.js';
import {createNativePetState20} from './native-pet-state20.js';
import {createNativePetState26} from './native-pet-state26.js';
import {createNativePetState59} from './native-pet-state59.js';
import {createNativePetState9} from './native-pet-state9.js';
import {createNativePetState10} from './native-pet-state10.js';
import {createNativePetDroppedStates} from './native-pet-dropped-states.js';
import {createNativePetStateLeanOnLedge} from './native-pet-state-lean-on-ledge.js';
import {createNativePetTugEndStates} from './native-pet-state-tug-ends.js';
import {createNativePetState46} from './native-pet-state46.js';
import {createNativePetState64} from './native-pet-state64.js';
import {createNativePetState66} from './native-pet-state66.js';
import {createNativePetState67} from './native-pet-state67.js';
import {createNativePetState28} from './native-pet-state28.js';
import {createNativePetState45} from './native-pet-state45.js';
import {createNativePetState37} from './native-pet-state37.js';
import {createNativePetStateToss} from './native-pet-state-toss.js';
import {createNativePetState38} from './native-pet-state38.js';
import { getNativeActionRegistry } from './native-behavior-registry.js';
import {createNativePlushBehavior,isNativePlushBehaviorTable} from './native-plush-behavior.js';
import {createNativeMusicBoxBehavior,isNativeMusicBoxBehaviorTable} from './native-music-box-behavior.js';

const STATE_TABLE_SPECS = new Map([
  [0x5bf384, [createNativePetStateMate, 'execute']],
  [0x5bf130, [createNativePetState8, 'execute']],
  [0x5bf140, [createNativePetStateTripAndSkid, 'execute']],
  [0x5be108, [createNativePetStateMaltoScript, 'execute']],
  [0x5bdfac, [createNativePetStateDropSprite, 'execute']],
  [0x5bdd50, [createNativePetStatePreStalking, 'execute']],
  [0x5bdd60, [createNativePetStateCatStalking, 'execute']],
  [0x5bf704, [createNativePetState63, 'execute']],
  [0x5bdedc, [createNativePetState71, 'execute']],
  [0x5bf784, [createNativePetState59, 'execute']],
  [0x5be168, [createNativePetState9, 'execute']],
  [0x5be178, [createNativePetState10, 'execute']],
  [0x5bf324, [createNativePetDroppedStates, 'ledge']],
  [0x5bddec, [createNativePetDroppedStates, 'basket']],
  [0x5bf7a4, [createNativePetTugEndStates, 'execute56']],
  [0x5bf774, [createNativePetTugEndStates, 'execute58']],
  [0x5bf794, [createNativePetTugEndStates, 'execute60']],
  [0x5bf2f4, [createNativePetState46, 'execute']],
  [0x5bf5fc, [createNativePetState64, 'execute']],
  [0x5bf614, [createNativePetState66, 'execute']],
  [0x5bf6b4, [createNativePetState67, 'execute']],
  [0x5bf6c4, [createNativePetState67, 'execute68']], //State68 5787b0
  [0x5bdfdc, [createNativePetState28, 'execute']],
  [0x5bdfec, [createNativePetStateLeanOnLedge, 'execute']], //State29 4fdaa0
  [0x5bdf7c, [createNativePetState20, 'execute']],
  [0x5bdfbc, [createNativePetState26, 'execute']],
  [0x5bf2e4, [createNativePetState45, 'execute']],
  [0x5be02c, [createNativePetState37, 'execute']],
  [0x5bdeec, [createNativePetStateToss, 'execute', 79]],
  [0x5bdefc, [createNativePetStateToss, 'execute', 80]],
  [0x5bdf0c, [createNativePetStateToss, 'execute', 81]],
  [0x5bf160, [createNativePetState5, 'execute']],
  [0x5bf120, [createNativePetStateAction, 'execute12']],
  [0x5be01c, [createNativePetState36, 'execute']],
  [0x5bf7b4, [createNativePetState57, 'execute']],
  [0x5bf5ec, [createNativePetState50, 'execute']],
  [0x5bf7c4, [createNativePetState61, 'execute']],
  [0x5bf624, [createNativePetState65, 'execute']],
  [0x5be03c, [createNativePetState38, 'execute']],
  [0x5bdf6c, [createNativePetState22, 'execute']],
  [0x5bdebc, [createNativePetState69, 'execute']],
  [0x5bf3ec, [createNativePetStateNip, 'execute', 76]],
  [0x5bf3fc, [createNativePetStateNip, 'execute', 77]],
  [0x5bf6f4, [createNativePetState62, 'execute']],
  [0x5be188, [createNativePetState11, 'execute']],
  [0x5be138, [createNativePetStateExitDoor, 'execute']],
  [0x5bdddc, [createNativePetStateEnterBasket, 'execute']],
  [0x5bddfc, [createNativePetStateInBasket, 'execute40']],
  [0x5bde0c, [createNativePetStateInBasket, 'execute41']],
  [0x5bde1c, [createNativePetStateInBasket, 'execute42']],
  [0x5be158, [createNativePetState13, 'execute']],
  [0x5be148, [createNativePetStateEnterDoor, 'execute']],
  [0x5be0f8, [createNativePetStateAction, 'execute']],
  [0x5bf314, [createNativePetStateOnLedge, 'execute']],
  [0x5bf2d4, [createNativePetStateWallJump, 'execute']],
  [0x5bf304, [createNativePetStateLedgeJump, 'execute']],
  [0x5bf2c4, [createNativePetStateLedgeEntry, 'execute']],
  [0x5bf150, [createNativePetStateTurn, 'execute']],
  [0x5bf170, [createNativePetStateLocomotion, 'execute']],
  [0x5be198, [createNativePetStateCatMoment, 'execute']],
  [0x5bde5c, [createNativePetStateCatFightResponse, 'execute']],
  [0x5bde4c, [createNativePetStateCatFightInitiator, 'execute']],
  [0x5bde6c, [createNativePetStateCatFightEnd, 'execute']],
  [0x5bf854, [createNativePetWrestleTransitions, 'execute', 75]],
  [0x5bf40c, [createNativePetWrestleTransitions, 'execute', 78]],
  [0x5bf834, [createNativePetStateWrestling, 'execute', 73]],
  [0x5bf844, [createNativePetStateWrestling, 'execute', 74]],
  [0x5bdf5c, [createNativePetState21, 'execute']],
  [0x5bdf4c, [createNativePetStateBounceDock, 'execute']],
  [0x5bdf3c, [createNativePetStatePickup, 'execute']],
  [0x5bdf8c, [createNativePetStateTurningToAngle, 'execute']],
  [0x5bdf9c, [createNativePetStatePickupSprite, 'execute']],
  [0x5be1a8, [createNativePetStateLookAroundAtToys, 'execute']],
  [0x5bdd90, [createNativePetStateSnagHanging, 'execute']],
  [0x5bdd80, [createNativePetStateSnagPouncing, 'execute']],
  [0x5bdd70, [createNativePetStatePouncing, 'execute']],
]);

const PETTING_STATES = new Map([[0x5b9cb0, 52], [0x5b9cc8, 53], [0x5b9cd8, 54], [0x5b9ce8, 55]]);

const dispatchByWorld = new WeakMap();

// Embedded StateMachine dispatch4d33c0, indexed registry50c100,
// state0 handler524ac0 and locomotion state3 handler524b80..524ee4.
// Unknown descriptor and actor slots remain explicit synchronous consumers.
export function createNativePetStateDispatch(world) {
  const cacheable = world !== null && (typeof world === 'object' || typeof world === 'function');
  if (cacheable) {
    const existing = dispatchByWorld.get(world);
    if (existing !== undefined) return existing;
  }
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') throw new Error(`Native pet state dispatch requires ${name}.`);
    const value = world[name](...args);
    if (value?.then) throw new Error(`Native pet state dispatch requires synchronous ${name}.`);
    return value;
  };
  const known = table => isNativeBreedVtable(table) || table?.address === 0x5b7e28 || table?.address === 0x5b88c0 || table?.address === 0x5b92d8;
  const low = value => (Number(value) & 255) !== 0;
  const nil = value => value === null || value === 0;
  const v = (owner, slot, ...args) => call('invokeNativePetStateVirtual', owner, owner.execution.field0, slot, ...args);
  const shell = owner => call('getScriptCallbackGlobals', owner);
  const instances = new Map();
  function instanceOf(factory) {
    let instance = instances.get(factory);
    if (instance === undefined) {
      instance = factory(world);
      instances.set(factory, instance);
    }
    return instance;
  }
  function state0(owner) {
    if (!low(owner.execution.flag3e0c) && !nil(shell(owner))) shell(owner);
  }
  function* inactiveTask(owner, enter, exit) {
    //505320 constructs a zero-capacity temporary vector even on the null-case
    // fast return. The missing Case really skips the remaining behavior.
    const allocation = call('allocateNativePetConstruction', 0);
    let ref;
    try { ref = instanceOf(createNativePetStartupWorldReferences).caseReference(); }
    catch(error) { if(Number.isInteger(error?.nativeCode)&&!nil(allocation))call('freeNativePetConstruction',allocation);throw error; }
    const absent = nil(ref.fieldc);
    instanceOf(createNativeReferenceLink).destroy(ref, 0);
    if (!absent) return yield* resolveNativeTaskResultTask(world.continueNativeInactiveState===undefined
      ?instanceOf(createNativePetStateInactive).continueStateTask(owner,enter,exit,allocation)
      :call('continueNativeInactiveState', owner, enter, exit, allocation));
    if (!nil(allocation)) call('freeNativePetConstruction', allocation);
  }
  function* locomotionTask(owner, enter, exit) {
    const s = owner.execution;
    if (low(enter)) {
      if (!low(v(owner, 0x310)) && s.field322c === 100 && s.field3228 === 100) v(owner, 0x3b4);
      if (!nil(v(owner, 0x100))) {
        let ball = s.field3310;
        if (ball !== v(owner, 0xe8, 3)) {
          ball = s.field3310;
          if (ball !== v(owner, 0xe8, 2)) v(owner, 0x3a0, -1, 0x29a);
        }
      }
      s.flag3ea0 = Number(low(s.flag3d71) && nil(s.field3ef4));
      if (nil(s.field3dd4)) {
        const current = () => {
          const manager = s.field3d50;
          if (manager.field0?.address === 0x5bf1ec) return manager.field14[0];
          return call('callNativePetManagerVirtual', manager, 0xc);
        };
        const planId = current().field44, phase = current().field78;
        const special = planId === 97 && [36, 37, 44, 48, 45, 49, 52, 53].includes(phase);
        if ((nil(shell(owner)) || !low(shell(owner).flag2b)) && !special) {
          if (s.field3cc4 < shell(owner).field2ac.left) s.field3cc4 = shell(owner).field2ac.left;
          if (s.field3cc8 < shell(owner).field2ac.top) s.field3cc8 = shell(owner).field2ac.top;
          if (s.field3cc4 > shell(owner).field2ac.right) s.field3cc4 = shell(owner).field2ac.right;
          if (s.field3cc8 > shell(owner).field2ac.bottom) s.field3cc8 = shell(owner).field2ac.bottom;
        }
        instanceOf(createNativeReferenceLink).assign(s.field3dc8, s.field4adc);
        const point = {};
        call('invokeNativeStateTargetVirtual', s.field3dd4, 0x38, point, s.field3cc4, s.field3cc8);
      }
      s.flag4b88 = 1;
      if (v(owner, 0x2e8, 6) > 50) v(owner, 0x3c4);
      if (!nil(s.field3ef4)) v(owner, 0x68c, s.field3dd4);
      else if (s.field3d84 !== 4) {
        if ((call('nextRandom') >> 2) % 100 < 75) {
          const target = s.field3dd4;
          const force = low(v(owner, 0x348, target)) ? 1 : s.field3da4;
          v(owner, 0xdc, 1, s.field3dd4, force, 2500, 0);
        } else v(owner, 0x3b0);
      }
      s.flag3d70 = 0;
    }
    if (!low(exit)) {
      const result = {};
      if (!low(v(owner, 0x4a0, result)) && (result.field0 & 1)) yield* createNativePetState(owner, world).newStateTask(4);
    }
  }
  function* executeStateTask(implementation,name,...args){
    const task=implementation[`${name}Task`];
    return yield* resolveNativeTaskResultTask(task===undefined?implementation[name](...args):task(...args));
  }
  function* dispatchTask(owner, machine, enter, exit) {
    if (!known(owner?.execution?.field0)) throw new Error('Native pet state dispatch requires verified Pet receiver.');
    const index = machine.field4; // virtual45c is551fc0 for every original breed
    const registry = world?.getNativeActionRegistry === undefined ? getNativeActionRegistry(world) : call('getNativeActionRegistry');
    const descriptor = registry.field0[index];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native state registry read outside initialized storage: ${index}.`);
    const table = descriptor.field0, address = table?.address;
    if (address === 0x5bf354) return state0(owner);
    if (address === 0x5be128) return yield* inactiveTask(owner, enter, exit);
    if (address === 0x5bf180) return yield* locomotionTask(owner, enter, exit);
    const spec = STATE_TABLE_SPECS.get(address);
    if (spec !== undefined) {
      const impl = instanceOf(spec[0]);
      if (spec.length === 2) return yield* executeStateTask(impl, spec[1], owner, enter, exit);
      return yield* executeStateTask(impl, spec[1], owner, enter, exit, spec[2]);
    }
    const pettingState = PETTING_STATES.get(address);
    if (pettingState !== undefined) { yield* createNativePettingStates(owner, world).dispatchPettingStateTask(pettingState, enter, exit); return; }
    if(nativeSnowRunAndSlideKind(table)==='state')return yield* instanceOf(createNativeSnowSceneRunAndSlide).executeStateTask(descriptor,owner,enter,exit);
    if(nativeDogbedBehaviorKind(table)==='state')return yield* instanceOf(createNativeLegacyDogbedBehavior).executeStateTask(descriptor,owner,enter,exit);
    if(nativeSkateboardBehaviorKind(table)==='state')return yield* instanceOf(createNativeLegacySkateboardBehavior).executeStateTask(descriptor,owner,enter,exit);
    if(nativeSledBehaviorKind(table)==='state')return yield* instanceOf(createNativeSledBehavior).executeStateTask(descriptor,owner,enter,exit);
    if(nativeSpecialBreedBehavior(table)?.kind==='state')return yield* instanceOf(createNativeSpecialBreedBehavior).executeStateTask(descriptor,owner,enter,exit); //Pig StatePigSwatting
    if(isNativePlushBehaviorTable(table))return yield* instanceOf(createNativePlushBehavior).executeStateTask(descriptor,owner,enter,exit); //StateCatPlushToyDropSprite
    if(isNativeMusicBoxBehaviorTable(table))return yield* instanceOf(createNativeMusicBoxBehavior).executeStateTask(descriptor,owner,enter,exit); //Music Box state 3e30
    if(world.executeNativeStateVirtualTask!==undefined){return yield* resolveNativeTaskResultTask(call('executeNativeStateVirtualTask',descriptor,owner,enter,exit));}
    if (world.executeNativeStateVirtual === undefined) throw new Error(`Native pet state dispatch requires executeNativeStateVirtual for state ${index}, table0x${Number(address).toString(16)}.`);
    const result=call('executeNativeStateVirtual', descriptor, owner, enter, exit);
    return yield* resolveNativeTaskResultTask(result);
  }
  const dispatch=(...args)=>runNativeSynchronousTask(dispatchTask(...args));
  const api = { dispatch, dispatchTask };
  if (cacheable) dispatchByWorld.set(world, api);
  return api;
}
