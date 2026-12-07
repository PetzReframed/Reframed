import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT,WIDE_ROOM_HEIGHT,WIDE_ROOM_WING} from './wide-room-geometry.js';

// Preserve off-frame entrance margins when the room gains side and bottom space.
export function createNativeWideRoomLairs(world){
 const phases=createNativeLairPhases(world);
 let active=null;
 function each(area,visit){
  const heap=nativeRuntimeMemoryFor(area?.field680);
  if(!heap)return;
  for(let i=0;i<area.field684;i++){
   const actor=heap.readPointer(area.field680,i*4);
   if(isNativeLairTable(actor?.execution?.field0))visit(actor);
  }
 }
 function move(actor,rect){
  createNativeAlpoDrawPoint(actor,world).setDrawRect(rect);
  // Reposition children before the enlarged room's first frame. Roaming mice
  // keep their identity and find this entrance through its live rectangle.
  phases.geometry(actor,1);
 }
 function restore(){
  const previous=active;if(!previous)return;
  active=null;
  each(previous.area,actor=>{
   const rect=previous.positions.get(actor);
   if(rect)move(actor,rect);
  });
 }
 function apply(area){
  if(active?.area!==area)restore();
  if(!area)return false;
  active??={area,positions:new Map()};
  each(area,actor=>{
   if(active.positions.has(actor))return;
   const s=actor.execution,rect={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
   const dx=rect.field8<=0?-WIDE_ROOM_WING:rect.field0>=CLASSIC_ROOM_WIDTH?WIDE_ROOM_WING:0;
   const dy=rect.field4>=CLASSIC_ROOM_HEIGHT?WIDE_ROOM_HEIGHT-CLASSIC_ROOM_HEIGHT:0;
   if(!dx&&!dy)return;
   active.positions.set(actor,rect);
   move(actor,{field0:rect.field0+dx,field4:rect.field4+dy,field8:rect.field8+dx,fieldc:rect.fieldc+dy});
  });
  return active.positions.size>0;
 }
 return{apply,restore};
}
