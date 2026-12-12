import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isMountedWallDecoration} from './native-wall-decorations.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {readBlob,writeBlob,removeBlob} from './native-tree-host-options.js';

import {CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT,WIDE_ROOM_HEIGHT,WIDE_ROOM_WING} from './wide-room-geometry.js';

const moved=new WeakMap(),landed=new WeakMap();
const classic=(x,y)=>x>=0&&x<CLASSIC_ROOM_WIDTH&&y>=0&&y<CLASSIC_ROOM_HEIGHT;
const extension=(x,y)=>y>=0&&y<WIDE_ROOM_HEIGHT&&x>=-WIDE_ROOM_WING&&x<CLASSIC_ROOM_WIDTH+WIDE_ROOM_WING&&!classic(x,y);
const center=(a,b)=>Math.trunc((a+b)/2);
const centerX=s=>center(s.field140,s.field148),centerY=s=>center(s.field144,s.field14c);
const pet=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
export const forgetWideRoomLanding=actor=>landed.delete(actor);
function direct(actor,area){
 const s=actor?.execution;
 if(!area||!s||s.field3b64!==area||s.flag1c8)return false;
 const table=s.field0;
 if(pet(table))return !s.flag3e14&&!s.field4928;
 return Boolean((nativeFamilyRoomToyKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table))&&s.flag366a);
}

// A crossing by a room child distinguishes a wing placement from an offscreen
// spawn. Hidden arrivals start outside the entire wide client. Containers
// retain their children in their own coordinate systems.
export function noteWideRoomMove(world,actor,oldX,oldY,x,y){
 if(classic(x,y)){moved.delete(actor);return;}
 if(!extension(x,y))return;
 const area=world.global66a820;
 const cursor=world.global66a338;
 if((cursor&&actor.execution.field3c38===cursor)||(classic(oldX,oldY)&&direct(actor,area)))moved.set(actor,area);
}
function children(area,visit){
 const heap=nativeRuntimeMemoryFor(area);
 if(!heap)return;
 for(let i=0;i<area.field114;i++){
  const actor=heap.readPointer(area.field110,i*4);
  if(actor&&direct(actor,area))visit(actor);
 }
}
function land(world,actor,area,bounds,x=centerX(actor.execution),y=centerY(actor.execution)){
 const s=actor.execution;
 if(!extension(x,y))return;
 const left=bounds?.left??bounds?.field0??0,right=bounds?.right??bounds?.field8??CLASSIC_ROOM_WIDTH;
 const top=bounds?.top??bounds?.field4??0,bottom=bounds?.bottom??bounds?.fieldc??CLASSIC_ROOM_HEIGHT;
 const inset=Math.min(Math.max(16,Math.ceil((s.field148-s.field140)/2)),Math.floor((right-left-1)/2));
 const safeX=Math.max(left+inset,Math.min(x,right-1-inset));
 const floor=createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:safeX,field4:y});
 const insetY=Math.min(Math.max(1,Math.ceil((s.field14c-s.field144)/2)),Math.floor((bottom-top-1)/2));
 const safeY=Math.min(bottom-1-insetY,Math.max(top+insetY,y,floor));
 const out=createNativeAlpoDrawPoint(actor,world).setDrawPoint({},safeX,safeY);
 landed.set(actor,{area,x,y,safeX:out.field0,safeY:out.field4});
}
export function recoverWideRoomPositions(world,bounds){
 const area=world.global66a820;
 children(area,actor=>{if(moved.get(actor)===area&&!isMountedWallDecoration(actor.execution))land(world,actor,area,bounds);});
}
export function restoreWideRoomPositions(world){
 const area=world.global66a820;
 children(area,actor=>{
  const old=landed.get(actor);if(!old)return;
  landed.delete(actor);
  // A released toy settles and its animation changes its draw rectangle.
  // Picking it up clears the pending landing. Pets can walk away on their own.
  const s=actor.execution;
  if(old.area===area&&!s.field3c38&&(!pet(s.field0)||(centerX(s)===old.safeX&&centerY(s)===old.safeY))){
   createNativeAlpoDrawPoint(actor,world).setDrawPoint({},old.x,old.y);moved.set(actor,area);
  }
 });
}

// A newly loaded Area can read its saved Host before Oberon makes it current.
export const wideRoomSaveHost=host=>{
 const table=host.field0;
 return isNativeFamilyRoomAreaTable(table)||isNativeAdoptionAreaTable(table)||isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table);
};
const rowSize=0x2b4;
const key=name=>`Host ${name}'s Reframed Wide Positions v1`;
export function isWideRoomSavePosition(actor,area){
 return moved.get(actor)===area&&direct(actor,area)&&extension(centerX(actor.execution),centerY(actor.execution));
}
// Bind the recovery decision to the full native row and its ordinal. A replaced
// or imported native save cannot inherit a stale marker for a different toy.
export function saveWideRoomMarkers(world,name,indices,rows){
 const id=key(name);
 if(!indices.length){if(readBlob(world,id)!==null)removeBlob(world,id);return;}
 const payload=new Uint8Array(indices.length*(4+rowSize)),view=new DataView(payload.buffer);
 for(const [n,index] of indices.entries()){
  const at=n*(4+rowSize);view.setUint32(at,index,true);
  payload.set(rows.subarray(index*rowSize,(index+1)*rowSize),at+4);
 }
 writeBlob(world,id,payload);
}
export function readWideRoomMarkers(world,name){
 const bytes=readBlob(world,key(name)),rows=new Map();
 if(!bytes||bytes.length%(4+rowSize))return rows;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 for(let at=0;at<bytes.length;at+=4+rowSize)rows.set(view.getUint32(at,true),bytes.subarray(at+4,at+4+rowSize));
 return rows;
}
export function restoreWideRoomSavedToy(world,area,actor,marker,row){
 if(!marker||!marker.every((b,i)=>b===row[i])||!direct(actor,area))return;
 const d=new DataView(row.buffer,row.byteOffset,row.byteLength);
 const x=center(d.getInt32(0x210,true),d.getInt32(0x218,true)),y=center(d.getInt32(0x214,true),d.getInt32(0x21c,true));
 if(!extension(x,y))return;
 moved.set(actor,area);
 if(!isMountedWallDecoration(actor.execution)&&(area!==world.global66a820||!world.wideRoomActive())){
  const bounds=world.wideRoomActive()?null:world.getShlGlobals().field2ac;
  land(world,actor,area,bounds,x,y);
 }
 else if(x!==centerX(actor.execution)||y!==centerY(actor.execution))createNativeAlpoDrawPoint(actor,world).setDrawPoint({},x,y);
}
