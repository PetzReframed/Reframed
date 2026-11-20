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

// Embedded StateMachine dispatch4d33c0, indexed registry50c100,
// state0 handler524ac0 and locomotion state3 handler524b80..524ee4.
// Unknown descriptor and actor slots remain explicit synchronous consumers.
export function createNativePetStateDispatch(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') throw new Error(`Native pet state dispatch requires ${name}.`);
    const value = world[name](...args);
    if (value?.then) throw new Error(`Native pet state dispatch requires synchronous ${name}.`);
    return value;
  };
  const known = table => isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table?.address);
  const low = value => (Number(value) & 255) !== 0;
  const nil = value => value === null || value === 0;
  const v = (owner, slot, ...args) => call('invokeNativePetStateVirtual', owner, owner.execution.field0, slot, ...args);
  const shell = owner => call('getScriptCallbackGlobals', owner);
  function state0(owner) {
    if (!low(owner.execution.flag3e0c) && !nil(shell(owner))) shell(owner);
  }
  function* inactiveTask(owner, enter, exit) {
    //505320 constructs a zero-capacity temporary vector even on the null-case
    // fast return. The missing Case really skips the remaining behavior.
    const allocation = call('allocateNativePetConstruction', 0);
    let ref;
    try { ref = createNativePetStartupWorldReferences(world).caseReference(); }
    catch(error) { if(Number.isInteger(error?.nativeCode)&&!nil(allocation))call('freeNativePetConstruction',allocation);throw error; }
    const absent = nil(ref.fieldc);
    createNativeReferenceLink(world).destroy(ref, 0);
    if (!absent) return yield* resolveNativeTaskResultTask(world.continueNativeInactiveState===undefined
      ?createNativePetStateInactive(world).continueStateTask(owner,enter,exit,allocation)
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
        createNativeReferenceLink(world).assign(s.field3dc8, s.field4adc);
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
    if(nativeSnowRunAndSlideKind(descriptor.field0)==='state')return yield* createNativeSnowSceneRunAndSlide(world).executeStateTask(descriptor,owner,enter,exit);
    if(nativeDogbedBehaviorKind(descriptor.field0)==='state')return yield* createNativeLegacyDogbedBehavior(world).executeStateTask(descriptor,owner,enter,exit);
    if(nativeSkateboardBehaviorKind(descriptor.field0)==='state')return yield* createNativeLegacySkateboardBehavior(world).executeStateTask(descriptor,owner,enter,exit);
    if(nativeSledBehaviorKind(descriptor.field0)==='state')return yield* createNativeSledBehavior(world).executeStateTask(descriptor,owner,enter,exit);
    if(nativeSpecialBreedBehavior(descriptor.field0)?.kind==='state')return yield* createNativeSpecialBreedBehavior(world).executeStateTask(descriptor,owner,enter,exit); //Pig StatePigSwatting
    if(isNativePlushBehaviorTable(descriptor.field0))return yield* createNativePlushBehavior(world).executeStateTask(descriptor,owner,enter,exit); //StateCatPlushToyDropSprite
    if(isNativeMusicBoxBehaviorTable(descriptor.field0))return yield* createNativeMusicBoxBehavior(world).executeStateTask(descriptor,owner,enter,exit); //Music Box state 3e30
    if(descriptor.field0?.address===0x5bf384)return yield* createNativePetStateMate(world).executeTask(owner,enter,exit);
    if(descriptor.field0?.address===0x5bf130)return yield* executeStateTask(createNativePetState8(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf140)return yield* executeStateTask(createNativePetStateTripAndSkid(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5be108)return yield* executeStateTask(createNativePetStateMaltoScript(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdfac)return yield* executeStateTask(createNativePetStateDropSprite(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdd50)return yield* executeStateTask(createNativePetStatePreStalking(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdd60)return yield* executeStateTask(createNativePetStateCatStalking(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf704)return yield* executeStateTask(createNativePetState63(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdedc)return yield* executeStateTask(createNativePetState71(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf784)return yield* executeStateTask(createNativePetState59(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5be168)return yield* executeStateTask(createNativePetState9(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5be178)return yield* executeStateTask(createNativePetState10(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf324)return yield* executeStateTask(createNativePetDroppedStates(world),'ledge',owner,enter,exit);
    if(descriptor.field0?.address===0x5bddec)return yield* executeStateTask(createNativePetDroppedStates(world),'basket',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf7a4)return yield* executeStateTask(createNativePetTugEndStates(world),'execute56',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf774)return yield* executeStateTask(createNativePetTugEndStates(world),'execute58',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf794)return yield* executeStateTask(createNativePetTugEndStates(world),'execute60',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf2f4)return yield* executeStateTask(createNativePetState46(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf5fc)return yield* executeStateTask(createNativePetState64(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf614)return yield* executeStateTask(createNativePetState66(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf6b4)return yield* executeStateTask(createNativePetState67(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf6c4)return yield* executeStateTask(createNativePetState67(world),'execute68',owner,enter,exit); //State68 5787b0
    if(descriptor.field0?.address===0x5bdfdc)return yield* executeStateTask(createNativePetState28(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdfec)return yield* executeStateTask(createNativePetStateLeanOnLedge(world),'execute',owner,enter,exit); //State29 4fdaa0
    if(descriptor.field0?.address===0x5bdf7c)return yield* executeStateTask(createNativePetState20(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdfbc)return yield* executeStateTask(createNativePetState26(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf2e4)return yield* executeStateTask(createNativePetState45(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5be02c)return yield* executeStateTask(createNativePetState37(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdeec)return yield* executeStateTask(createNativePetStateToss(world),'execute',owner,enter,exit,79);
    if(descriptor.field0?.address===0x5bdefc)return yield* executeStateTask(createNativePetStateToss(world),'execute',owner,enter,exit,80);
    if(descriptor.field0?.address===0x5bdf0c)return yield* executeStateTask(createNativePetStateToss(world),'execute',owner,enter,exit,81);
    if(descriptor.field0?.address===0x5bf160)return yield* executeStateTask(createNativePetState5(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf120)return yield* executeStateTask(createNativePetStateAction(world),'execute12',owner,enter,exit);
    if(descriptor.field0?.address===0x5be01c)return yield* executeStateTask(createNativePetState36(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf7b4)return yield* executeStateTask(createNativePetState57(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf5ec)return yield* executeStateTask(createNativePetState50(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf7c4)return yield* executeStateTask(createNativePetState61(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf624)return yield* executeStateTask(createNativePetState65(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5be03c)return yield* executeStateTask(createNativePetState38(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdf6c)return yield* executeStateTask(createNativePetState22(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdebc)return yield* executeStateTask(createNativePetState69(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bf3ec)return yield* executeStateTask(createNativePetStateNip(world),'execute',owner,enter,exit,76);
    if(descriptor.field0?.address===0x5bf3fc)return yield* executeStateTask(createNativePetStateNip(world),'execute',owner,enter,exit,77);
    if(descriptor.field0?.address===0x5bf6f4)return yield* executeStateTask(createNativePetState62(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5be188)return yield* executeStateTask(createNativePetState11(world),'execute',owner,enter,exit);
    if (descriptor.field0?.address === 0x5bf354) return state0(owner);
    if (descriptor.field0?.address === 0x5be128) return yield* inactiveTask(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be138) return yield* executeStateTask(createNativePetStateExitDoor(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdddc) return yield* executeStateTask(createNativePetStateEnterBasket(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bddfc) return yield* executeStateTask(createNativePetStateInBasket(world),'execute40',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bde0c) return yield* executeStateTask(createNativePetStateInBasket(world),'execute41',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bde1c) return yield* executeStateTask(createNativePetStateInBasket(world),'execute42',owner, enter, exit);
    if (descriptor.field0?.address === 0x5be158) return yield* executeStateTask(createNativePetState13(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5be148) return yield* executeStateTask(createNativePetStateEnterDoor(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf180) return yield* locomotionTask(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be0f8) return yield* executeStateTask(createNativePetStateAction(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf314) return yield* executeStateTask(createNativePetStateOnLedge(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf2d4) return yield* executeStateTask(createNativePetStateWallJump(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf304) return yield* executeStateTask(createNativePetStateLedgeJump(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf2c4) return yield* executeStateTask(createNativePetStateLedgeEntry(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf150) return yield* executeStateTask(createNativePetStateTurn(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf170) return yield* executeStateTask(createNativePetStateLocomotion(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5be198) return yield* executeStateTask(createNativePetStateCatMoment(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bde5c) return yield* executeStateTask(createNativePetStateCatFightResponse(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bde4c) return yield* executeStateTask(createNativePetStateCatFightInitiator(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bde6c) return yield* executeStateTask(createNativePetStateCatFightEnd(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf854) return yield* executeStateTask(createNativePetWrestleTransitions(world),'execute',owner, enter, exit,75);
    if (descriptor.field0?.address === 0x5bf40c) return yield* executeStateTask(createNativePetWrestleTransitions(world),'execute',owner, enter, exit,78);
    if (descriptor.field0?.address === 0x5bf834) return yield* executeStateTask(createNativePetStateWrestling(world),'execute',owner, enter, exit,73);
    if (descriptor.field0?.address === 0x5bf844) return yield* executeStateTask(createNativePetStateWrestling(world),'execute',owner, enter, exit,74);
    if (descriptor.field0?.address === 0x5bdf5c) return yield* executeStateTask(createNativePetState21(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdf4c) return yield* executeStateTask(createNativePetStateBounceDock(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdf3c) return yield* executeStateTask(createNativePetStatePickup(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdf8c) return yield* executeStateTask(createNativePetStateTurningToAngle(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdf9c) return yield* executeStateTask(createNativePetStatePickupSprite(world),'execute',owner, enter, exit);
    if (descriptor.field0?.address === 0x5be1a8) return yield* executeStateTask(createNativePetStateLookAroundAtToys(world),'execute',owner, enter, exit);
    if(descriptor.field0?.address===0x5bdd90)return yield* executeStateTask(createNativePetStateSnagHanging(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdd80)return yield* executeStateTask(createNativePetStateSnagPouncing(world),'execute',owner,enter,exit);
    if(descriptor.field0?.address===0x5bdd70)return yield* executeStateTask(createNativePetStatePouncing(world),'execute',owner,enter,exit);
    const pettingState=new Map([[0x5b9cb0,52],[0x5b9cc8,53],[0x5b9cd8,54],[0x5b9ce8,55]]).get(descriptor.field0?.address);
    if(pettingState!==undefined){yield* createNativePettingStates(owner,world).dispatchPettingStateTask(pettingState,enter,exit);return;}
    if(world.executeNativeStateVirtualTask!==undefined){return yield* resolveNativeTaskResultTask(call('executeNativeStateVirtualTask',descriptor,owner,enter,exit));}
    if (world.executeNativeStateVirtual === undefined) throw new Error(`Native pet state dispatch requires executeNativeStateVirtual for state ${index}, table0x${Number(descriptor.field0?.address).toString(16)}.`);
    const result=call('executeNativeStateVirtual', descriptor, owner, enter, exit);
    return yield* resolveNativeTaskResultTask(result);
  }
  const dispatch=(...args)=>runNativeSynchronousTask(dispatchTask(...args));
  return { dispatch, dispatchTask };
}
