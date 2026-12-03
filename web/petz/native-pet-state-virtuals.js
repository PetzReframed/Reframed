import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import { createNativePetStateGaze } from "./native-pet-state-gaze.js";
import { createNativePetStartupWorldReferences } from './native-pet-startup-world-references.js';
import { createNativeReferenceLink } from './native-reference-link.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { isNativeBreedStateVtable } from './native-breed-construction.js';
import { isNativeBreedVtable, getNativeBreedVtableEvidence } from './native-breed-startup-values.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from './native-pet-utility-sprites.js';
import { createNativeFudgerSetup } from './native-fudger-setup.js';
import { createNativeFudgerControls } from './native-fudger-controls.js';
import { createNativePettingContact } from './native-petting-contact.js';
import { createNativePetEmotions } from './native-pet-emotions.js';
import { createNativeFrameUpdate } from './native-frame-update.js';
import { createNativeAlpoDrawPoint } from './native-alpo-draw-point.js';
import { createNativeGoalTargetTypes } from './native-goal-target-types.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeActorStorage } from './native-actor-storage.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeBreedFriendlyExpression} from './native-breed-friendly-expression.js';

// Captured native Pet vtable slots reached by state3. Receiver fields are read
// live, but dispatch never rereads the already captured virtual table.
export function createNativePetStateVirtuals(world) {
  let caseReferences, referenceLinks;
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') throw new Error(`Native pet state virtuals require ${name}.`);
    const result = world[name](...args);
    if (result?.then) throw new Error(`Native pet state virtuals require synchronous ${name}.`);
    return result;
  };
  const known = table => isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table?.address);
  // A missing route names its slot and captured table; page errors carry no stack.
  const unknown = (owner, table, slot, args) => {
    if (typeof world?.invokeUnknownNativePetStateVirtual !== 'function') throw new Error(`Native pet state virtuals require invokeUnknownNativePetStateVirtual for Pet +${(slot >>> 0).toString(16)} on table ${getNativeBreedVtableEvidence(table)?.name ?? `${table?.module ? 'module rva ' : ''}${((table?.address ?? table?.rva ?? 0) >>> 0).toString(16)}`}.`);
    return call('invokeUnknownNativePetStateVirtual', owner, table, slot, ...args);
  };
  function invoke(owner, table, slot, ...args) {
    if (!known(table)&&!(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x348,0x350].includes(slot))) return unknown(owner, table, slot, args);
    const s = owner.execution;
    switch (slot) {
      case 0x410: return createNativeTraitMapping(owner,world).map(...args);
      case 0x414: return createNativeTraitMapping(owner,world).value(args[1],args[0]);
      case 0x41c: return; //4b8d20 RET12: original IncrementTraitValue3 has no effects.
      case 0x310: { //57e4c0, manager reloaded before second virtual0c
        const active = () => {
          const manager = s.field3d50;
          return manager.field0?.address === 0x5bf1ec ? manager.field14[0]
            : call('callNativePetManagerVirtual', manager, 0xc);
        };
        const id = active().field4;
        return ((id === 86 || id === 87) && active().field28 === 1) || id === 88;
      }
      case 0x3a0: return createNativeScriptSpriteAttachment(world).invoke(owner,table,slot,...args);
      case 0x100: return s.field32fc; //420d10
      case 0xe8: return createNativePettingContact(owner, world).getModelBall(args[0]);
      case 0x2e8: return createNativePetEmotions(owner, world).getEmotionLevel(owner, args[0]);
      case 0x3b4: { //4b72c0: four Reset calls, then distinct ordered AimTarget stores
        const setup = createNativeFudgerSetup(owner, world), controls = createNativeFudgerControls(owner, world);
        for (const offset of [0x630, 0x6e8, 0x7a0, 0x858]) setup.resetStackFudger(offset);
        for (const [offset, rate] of [[0x6e8,20],[0x630,20],[0x858,0],[0x7a0,0]]) controls.setAimTarget(offset, rate);
        return;
      }
      case 0x3b8: case 0x3bc: case 0x3c0: case 0x3cc: {
        // 29 of the 32 breed tables override +3b8 (EyesNormal 4b74d0) with their own body.
        if(slot===0x3b8&&isNativeBreedVtable(table))return createNativeBreedFriendlyExpression(world).invoke(owner,table,slot);
        const controls=createNativeFudgerControls(owner,world),eye=slot===0x3b8?20:slot===0x3bc?100:slot===0x3cc?65:0;
        controls.setAimTarget(0x6e8,eye);controls.setAimTarget(0x630,eye);
        if(slot===0x3b8||slot===0x3cc){const slant=slot===0x3b8?10:20;controls.setAimTarget(0x858,slant);controls.setAimTarget(0x7a0,slant);}
        return;
      }
      case 0x3c4: {
        const controls = createNativeFudgerControls(owner, world);
        for (const [offset, rate] of [[0x6e8,30],[0x630,30],[0x858,40],[0x7a0,40]]) controls.setAimTarget(offset, rate);
        return;
      }
      case 0x348: { //4b57e0
        const target = args[0];
        if (target !== null && target !== 0) {
          const targetTable = target.execution.field0;
          // +1c is the original type predicate, not IsPet (+10). Pet/Cat/Dog
          // and the shipped breeds return zero here, as do canonical toys.
          const pet = known(targetTable) || isNativeUtilitySpriteTable(targetTable) ? 0
            : world.invokeUnknownNativeStateTargetVirtual !== undefined
              ? call('invokeUnknownNativeStateTargetVirtual', target, 0x1c)
              : createNativeGoalTargetTypes(world).invoke(target, targetTable, 0x1c);
          if ((Number(pet) & 255) !== 0) {
            const machine = target.stateMachine;
            const state = machine.field0===NATIVE_MOUSE_SPRITE_TABLES.state || isNativeBreedStateVtable(machine.field0) || [0x5b7dc0,0x5b8858,0x5b9270].includes(machine.field0?.address)
              ? machine.field4 : call('invokeNativeStateMachineVirtual', target, machine, 8);
            return state === 1;
          }
        }
        if (!(Number(invoke(owner, s.field0, 0x350)) & 255) || target === null || target === 0) return false;
        const host = target.execution.field3b64;
        let alpo=null;
        if(host!==null&&host!==0&&host.field0!==NATIVE_AREA_TABLES.root&&host.field0!==NATIVE_AREA_TABLES.crib){
          if(world.castNativeStateAttachmentAlpo!==undefined)alpo=call('castNativeStateAttachmentAlpo',host);
          else{const heap=nativeRuntimeMemoryFor(host),receiver=heap&&heap.bytes(host).byteOffset-heap.owner(host).byteOffset===0x3430?createNativeActorStorage(heap,heap.owner(host)):owner;alpo=call('castNativeHost',receiver,host,'AlpoSprite');}
        }
        const ref = (caseReferences ??= createNativePetStartupWorldReferences(world)).caseReference();
        const result = alpo === ref.fieldc;
        (referenceLinks ??= createNativeReferenceLink(world)).destroy(ref, 0);
        return result;
      }
      case 0x350: return (caseReferences ??= createNativePetStartupWorldReferences(world)).shelfHere();
      case 0xdc: return createNativePetStateGaze(owner, world).setGaze(...args);
      case 0x68c: return invoke(owner, s.field0, 0xdc, 1, args[0], 0, 2500, 1); //4f4270, EyeTrackSprite1
      case 0x3ac: { //4b7480, LookForward
        invoke(owner,s.field0,0xdc,0,null,0,2500,0);
        const controls=createNativeFudgerControls(owner,world);
        for(const offset of [0x408,0x4c0,0x578])controls.setAimTarget(offset,0);
        return;
      }
      case 0x3b0: { //4b7420, LookAtUser
        invoke(owner, s.field0, 0xdc, 0, null, 0, 2500, 0);
        const controls = createNativeFudgerControls(owner, world);
        controls.setAimTarget(0x408, (-s.field31f8) | 0);
        controls.setAimTarget(0x4c0, 0); controls.setAimTarget(0x578, 0);
        s.field3240 = 2; s.field3230 = 0;
        return;
      }
      case 0x4a0: {
        const output = args[0], alias = {};
        Object.defineProperty(alias, 'value', { get: () => output.field0, set: value => { output.field0 = value; } });
        return createNativeFrameUpdate(owner, world).popPetScript(alias);
      }
      default: return unknown(owner, table, slot, args);
    }
  }
  function target(owner, slot, ...args) {
    if (slot === 0x38 && (known(owner?.execution?.field0) || isNativeUtilitySpriteTable(owner?.execution?.field0))) {
      return createNativeAlpoDrawPoint(owner, world).setDrawPoint(...args);
    }
    return call('invokeUnknownNativeStateTargetVirtual', owner, slot, ...args);
  }
  return { invoke, target };
}
