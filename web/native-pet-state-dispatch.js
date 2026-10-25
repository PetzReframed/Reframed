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
import { getNativeActionRegistry } from './native-behavior-registry.js';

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
  function inactive(owner, enter, exit) {
    //505320 constructs a zero-capacity temporary vector even on the null-case
    // fast return. The missing Case really skips the remaining behavior.
    const allocation = call('allocateNativePetConstruction', 0);
    let ref;
    try { ref = createNativePetStartupWorldReferences(world).caseReference(); }
    catch(error) { if(Number.isInteger(error?.nativeCode)&&!nil(allocation))call('freeNativePetConstruction',allocation);throw error; }
    const absent = nil(ref.fieldc);
    createNativeReferenceLink(world).destroy(ref, 0);
    if (!absent) return world.continueNativeInactiveState===undefined
      ?createNativePetStateInactive(world).continueState(owner,enter,exit,allocation)
      :call('continueNativeInactiveState', owner, enter, exit, allocation);
    if (!nil(allocation)) call('freeNativePetConstruction', allocation);
  }
  function locomotion(owner, enter, exit) {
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
      if (!low(v(owner, 0x4a0, result)) && (result.field0 & 1)) createNativePetState(owner, world).newState(4);
    }
  }
  function dispatch(owner, machine, enter, exit) {
    if (!known(owner?.execution?.field0)) throw new Error('Native pet state dispatch requires verified Pet receiver.');
    const index = machine.field4; // virtual45c is551fc0 for every original breed
    const registry = world?.getNativeActionRegistry === undefined ? getNativeActionRegistry(world) : call('getNativeActionRegistry');
    const descriptor = registry.field0[index];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native state registry read outside initialized storage: ${index}.`);
    if(descriptor.field0?.address===0x5be188)return createNativePetState11(world).execute(owner,enter,exit);
    if (descriptor.field0?.address === 0x5bf354) return state0(owner);
    if (descriptor.field0?.address === 0x5be128) return inactive(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be138) return createNativePetStateExitDoor(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdddc) return createNativePetStateEnterBasket(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bddfc) return createNativePetStateInBasket(world).execute40(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bde0c) return createNativePetStateInBasket(world).execute41(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bde1c) return createNativePetStateInBasket(world).execute42(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be158) return createNativePetState13(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be148) return createNativePetStateEnterDoor(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf180) return locomotion(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be0f8) return createNativePetStateAction(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf314) return createNativePetStateOnLedge(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf2d4) return createNativePetStateWallJump(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf304) return createNativePetStateLedgeJump(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf2c4) return createNativePetStateLedgeEntry(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf150) return createNativePetStateTurn(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bf170) return createNativePetStateLocomotion(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be198) return createNativePetStateCatMoment(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdf4c) return createNativePetStateBounceDock(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdf3c) return createNativePetStatePickup(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5bdf9c) return createNativePetStatePickupSprite(world).execute(owner, enter, exit);
    if (descriptor.field0?.address === 0x5be1a8) return createNativePetStateLookAroundAtToys(world).execute(owner, enter, exit);
    if(descriptor.field0?.address===0x5bdd70)return createNativePetStatePouncing(world).execute(owner,enter,exit);
    const pettingState=new Map([[0x5b9cb0,52],[0x5b9cc8,53],[0x5b9cd8,54],[0x5b9ce8,55]]).get(descriptor.field0?.address);
    if(pettingState!==undefined){createNativePettingStates(owner,world).dispatchPettingState(pettingState,enter,exit);return;}
    if (world.executeNativeStateVirtual === undefined) throw new Error(`Native pet state dispatch requires executeNativeStateVirtual for state ${index}, table0x${Number(descriptor.field0?.address).toString(16)}.`);
    return call('executeNativeStateVirtual', descriptor, owner, enter, exit);
  }
  return { dispatch };
}
