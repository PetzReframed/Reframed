import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import { nativeStarterToyKind } from './native-adoption-starter-toy-construction.js';
import { nativeFamilyRoomToyKind } from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from './native-pet-utility-sprites.js';
import { NATIVE_CURSOR_TABLES } from './native-cursor-construction.js';
import { createNativeGazeTargets } from './native-gaze-targets.js';
import { isNativeAdoptionSpriteTable } from './native-adoption-sprite-construction.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {isNativeAlpoSpriteTable} from './native-alpo-sprite-tables.js';

// Native bodies [start,end), SHA256:
//48d490..48d4c8:5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4
//420c30..420c5a:5a9501967aa193f850b78840034ee391758e066c8dec06d6a63bb14c49ffdcce
//420c60..420c8a:26c44be16f97318a2a65b91f650b449e8a26d86eb74d9b12b6b5209e1c7a17e1
//+28=420c10 returns the LIVE member RECT at+140. Compare captures target's
//RECT before calling owner's +28; its bottom is read only after that call.
//+c4 delegates the complete recovered480cb0 gaze body; +c8 the480ba0 eye body. Its nonnull point
//requires getGazeDrawRect/getGazeBallOffset from the production geometry host.
//These slots are the same bodies in all 612 AlpoSprite classes, so every verified
//AlpoSprite table answers them (native-alpo-sprite-tables.js; a Family Room Window
//Sprite_WinF a pet's script looks at asks +34).
//Unknown virtuals require invokeUnknownNativeFramePointVirtual(receiver,
//capturedTable,slot,...args), synchronous; +28 returns a live named RECT.
const frameTableAddresses = new Set([0x5b7e28,0x5b88c0,0x5b92d8,0x5b9e98]);
const knownFrameTable = table => table === NATIVE_MOUSE_SPRITE_TABLES.root || isNativeUtilitySpriteTable(table) || table === NATIVE_CURSOR_TABLES.root ||
  isNativeBreedVtable(table) || nativeStarterToyKind(table) || isNativeAdoptionSpriteTable(table) || frameTableAddresses.has(table?.address);
export const isNativeFrameRectangleTable = table => knownFrameTable(table) || isNativeAlpoDrawPointTable(table) || table === NATIVE_BANNER_SPRITE_TABLES.root;
function supportsFramePoint(table, slot) {
  return knownFrameTable(table) || isNativeAlpoSpriteTable(table)
    || (slot === 0x28 && (isNativeAlpoDrawPointTable(table) || table === NATIVE_BANNER_SPRITE_TABLES.root))
    || (slot === 0x34 && (nativeFamilyRoomToyKind(table) || nativeAdoptionBallKind(table) || isNativeCaseTable(table)
      || isNativePictureFrameTable(table) || isNativeEnchantedBoxTable(table) || nativeNurseryPropKind(table)
      || nativeKitchenPropKind(table) || isNativeKitchenCabinetTable(table) || isNativeLairTable(table)));
}
// Read-only consumers can share accessors. Capture the execution record now,
// but read each edge only when requested, even across a nested virtual call.
class FrameBounds {
  constructor(record) { this.record = record; }
  get left() { return this.record.field140; }
  get top() { return this.record.field144; }
  get right() { return this.record.field148; }
  get bottom() { return this.record.field14c; }
}
export function createNativeFramePointVirtuals(world, cacheRectangles = true) {
  const fail = name => { throw new Error(`Native frame point virtuals require ${name}.`); };
  const state = actor => { if (!actor?.execution) fail('live actor.execution'); return actor.execution; };
  const integer = value => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail('signed DWORD');
    return value;
  };
  // One live RECT view per execution record, as long as this instance lives.
  // Most instances serve one call: the first record's view is held here and
  // later records' views go to a WeakMap made on demand.
  let firstState = null, firstRect = null, rectangles = null;
  // The three gaze commands share only the actor and world bindings. Each
  // call reads the live pose and aim channels, even during a nested command.
  let gazeTargets;
  function gaze(actor) {
    gazeTargets ??= new WeakMap();
    let targets = gazeTargets.get(actor);
    if (!targets) {
      targets = createNativeGazeTargets(actor, world);
      gazeTargets.set(actor, targets);
    }
    return targets;
  }
  function unknown(actor,table,slot,args) {
    if (typeof world?.invokeUnknownNativeFramePointVirtual !== 'function') fail(`invokeUnknownNativeFramePointVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
    const result=world.invokeUnknownNativeFramePointVirtual(actor,table,slot,...args);
    if (result?.then) fail('synchronous owner virtual');
    return result;
  }
  function readRect(actor, table) {
    if (!supportsFramePoint(table, 0x28)) return unknown(actor, table, 0x28, []);
    return new FrameBounds(state(actor));
  }
  function copyRect(actor, table, out) {
    if (!supportsFramePoint(table, 0x28)) {
      const rect = unknown(actor, table, 0x28, []);
      out.field0 = rect.left;
      out.field4 = rect.top;
      out.field8 = rect.right;
      out.fieldc = rect.bottom;
    } else {
      // +28 returns a live view of this captured execution. Interleave reads
      // and writes because each output setter may change the next edge.
      const s = state(actor);
      out.field0 = s.field140;
      out.field4 = s.field144;
      out.field8 = s.field148;
      out.fieldc = s.field14c;
    }
    return out;
  }
  function invoke(actor, table, slot, ...args) {
    if (!supportsFramePoint(table, slot)) return unknown(actor,table,slot,args);
    const s=state(actor);
    if (slot===0x28) {
      if(s===firstState)return firstRect;
      if(rectangles?.has(s))return rectangles.get(s);
      const rect={};
      // Each edge's accessors spell its field, in the former order.
      Object.defineProperty(rect,'left',{enumerable:true,get:()=>s.field140,set:value=>{s.field140=value;}});
      Object.defineProperty(rect,'top',{enumerable:true,get:()=>s.field144,set:value=>{s.field144=value;}});
      Object.defineProperty(rect,'right',{enumerable:true,get:()=>s.field148,set:value=>{s.field148=value;}});
      Object.defineProperty(rect,'bottom',{enumerable:true,get:()=>s.field14c,set:value=>{s.field14c=value;}});
      // Some callers previously created one dispatcher per call. Their callbacks can retain each RECT.
      if (!cacheRectangles) return rect;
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
    if (slot===0xc0) return gaze(actor).setTargetLocation(...args);
    if (slot===0xc4) return gaze(actor).setHeadTarget(...args);
    if (slot===0xc8) return gaze(actor).setEyesTarget(...args);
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
  return Object.freeze({invoke,readRect,copyRect,hostServices,...hostServices});
}

