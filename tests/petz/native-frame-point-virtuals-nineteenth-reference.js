// Reference copy of web/petz/native-frame-point-virtuals.js before the nineteenth speed pass (imports point at web/); native-callsites-nineteenth-fast.test.mjs compares the current module with it.
import {isNativeUtilitySpriteTable} from '../../web/petz/native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from '../../web/petz/native-kitchen-prop-tables.js';
import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import {nativeNurseryPropKind} from '../../web/petz/native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {isNativePictureFrameTable} from '../../web/petz/native-family-room-picture-frame.js';
import {isNativeCaseTable} from '../../web/petz/native-case-construction.js';
import {isNativeAlpoDrawPointTable} from '../../web/petz/native-alpo-draw-point.js';
import { nativeStarterToyKind } from '../../web/petz/native-adoption-starter-toy-construction.js';
import { nativeFamilyRoomToyKind } from '../../web/petz/native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import { isNativeBreedVtable } from '../../web/petz/native-breed-startup-values.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from '../../web/petz/native-pet-utility-sprites.js';
import { NATIVE_CURSOR_TABLES } from '../../web/petz/native-cursor-construction.js';
import { createNativeGazeTargets } from '../../web/petz/native-gaze-targets.js';
import { isNativeAdoptionSpriteTable } from '../../web/petz/native-adoption-sprite-construction.js';
import {isNativeKitchenCabinetTable} from '../../web/petz/native-kitchen-cabinet.js';
// The routing of the live file (RF-7A38D582): every verified AlpoSprite table.
import {isNativeAlpoSpriteTable} from '../../web/petz/native-alpo-sprite-tables.js';

// Native bodies [start,end), SHA256:
//48d490..48d4c8:5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4
//420c30..420c5a:5a9501967aa193f850b78840034ee391758e066c8dec06d6a63bb14c49ffdcce
//420c60..420c8a:26c44be16f97318a2a65b91f650b449e8a26d86eb74d9b12b6b5209e1c7a17e1
//+28=420c10 returns the LIVE member RECT at+140. Compare captures target's
//RECT before calling owner's +28; its bottom is read only after that call.
//+c4 delegates the complete recovered480cb0 gaze body; +c8 the480ba0 eye body. Its nonnull point
//requires getGazeDrawRect/getGazeBallOffset from the production geometry host.
//Unknown virtuals require invokeUnknownNativeFramePointVirtual(receiver,
//capturedTable,slot,...args), synchronous; +28 returns a live named RECT.
const knownFrameTable = table => table === NATIVE_MOUSE_SPRITE_TABLES.root || isNativeUtilitySpriteTable(table) || table === NATIVE_CURSOR_TABLES.root ||
  isNativeBreedVtable(table) || nativeStarterToyKind(table) || isNativeAdoptionSpriteTable(table) || [0x5b7e28,0x5b88c0,0x5b92d8,0x5b9e98].includes(table?.address);
export const isNativeFrameRectangleTable = table => knownFrameTable(table) || isNativeAlpoDrawPointTable(table) || table === NATIVE_BANNER_SPRITE_TABLES.root;
export function createNativeFramePointVirtuals(world) {
  const fail = name => { throw new Error(`Native frame point virtuals require ${name}.`); };
  const state = actor => { if (!actor?.execution) fail('live actor.execution'); return actor.execution; };
  const integer = value => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail('signed DWORD');
    return value;
  };
  const known = knownFrameTable;
  // One live RECT view per execution record, as long as this instance lives.
  // Most instances serve one call: the first record's view is held here and
  // later records' views go to a WeakMap made on demand.
  let firstState = null, firstRect = null, rectangles = null;
  function invoke(actor, table, slot, ...args) {
    if (!known(table) && !isNativeAlpoSpriteTable(table) && !(slot===0x28&&(isNativeAlpoDrawPointTable(table)||table===NATIVE_BANNER_SPRITE_TABLES.root)) && !(slot===0x34&&(nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||isNativeCaseTable(table)||isNativePictureFrameTable(table)||isNativeEnchantedBoxTable(table)||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))||isNativeLairTable(table)))) { //Lair +34 is the shared 48d490
      if (typeof world?.invokeUnknownNativeFramePointVirtual !== 'function') fail(`invokeUnknownNativeFramePointVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
      const result=world.invokeUnknownNativeFramePointVirtual(actor,table,slot,...args);
      if (result?.then) fail('synchronous owner virtual');
      return result;
    }
    const s=state(actor);
    if (slot===0x28) {
      if(s===firstState)return firstRect;
      if(rectangles?.has(s))return rectangles.get(s);
      const rect={};
      for(const [name,field] of [['left','field140'],['top','field144'],['right','field148'],['bottom','field14c']]) {
        Object.defineProperty(rect,name,{enumerable:true,get:()=>s[field],set:value=>{s[field]=value;}});
      }
      if(firstState===null&&(typeof s==='object'||typeof s==='function')){firstState=s;firstRect=rect;}else(rectangles??=new WeakMap()).set(s,rect);
      return rect;
    }
    if (slot===0x34) {
      const right=integer(s.field148),left=integer(s.field140);
      const sumX=(right+left)|0;
      const top=integer(s.field144),bottom=integer(s.field14c);
      return {x:Math.trunc(sumX/2)|0,y:Math.trunc(((bottom+top)|0)/2)|0};
    }
    if (slot===0x54 || slot===0x58) {
      const target=args[0];
      const targetRect=invoke(target,state(target).field0,0x28);
      const ownerRect=invoke(actor,state(actor).field0,0x28);
      const ownerBottom=integer(ownerRect.bottom),targetBottom=integer(targetRect.bottom);
      return Number(slot===0x54 ? ownerBottom>targetBottom : ownerBottom<targetBottom);
    }
    if (slot===0xd0) {
      if (typeof world?.makeFocusRectBall !== 'function') fail('makeFocusRectBall');
      return world.makeFocusRectBall(actor,...args);
    }
    if (slot===0xc0) return createNativeGazeTargets(actor,world).setTargetLocation(...args);
    if (slot===0xc4) return createNativeGazeTargets(actor,world).setHeadTarget(...args);
    if (slot===0xc8) return createNativeGazeTargets(actor,world).setEyesTarget(...args);
    fail(`recovered virtual ${slot.toString(16)}`);
  }
  const hostServices=Object.freeze({
    getFrameUpdateHoldPoint:(actor,target)=>invoke(target,state(target).field0,0x34),
    frameUpdateCompare58:(actor,target)=>invoke(actor,state(actor).field0,0x58,target),
    frameUpdateCompare54:(actor,target)=>invoke(actor,state(actor).field0,0x54,target),
    getFrameUpdateTargetRect:(actor,...args)=>invoke(actor,state(actor).field0,0xd0,...args),
    frameUpdatePointC0:(actor,point)=>invoke(actor,state(actor).field0,0xc0,point),
    frameUpdatePointC4:(actor,point,side)=>invoke(actor,state(actor).field0,0xc4,point,side),
    frameUpdatePointC8:(actor,point)=>invoke(actor,state(actor).field0,0xc8,point),
  });
  return Object.freeze({invoke,hostServices,...hostServices});
}

