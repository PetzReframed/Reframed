import {isNativePictureFrameTable,createNativeFamilyRoomPictureFrame} from './native-family-room-picture-frame.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
// ToySprite+2cc 4ebbe0 and +2d0 4ebc20: a toy inside the Case shows its
// Petz5Filmstrip (+3c60) "AwayA" frame plus the row offset, centred in its
// inventory cell, bottom-aligned with the cell's offset point and clamped to
// the cell's left and right edges. Every built toy module imports both bodies,
// +2c 4a8040 and its own +1ac.
export function createNativeToyCasePlacement(world){
 const half=value=>((value-(value>>31))|0)>>1,frames=createNativeFilmstripFrames(world);
 function child(actor,slot,...args){
  const table=actor.execution.field0;
  if(world.invokeNativeToyCasePlacementVirtual!==undefined)return world.invokeNativeToyCasePlacementVirtual(actor,table,slot,...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x1ac&&isNativePictureFrameTable(table))return createNativeFamilyRoomPictureFrame(world).invoke(actor,table,slot,...args);
  if(slot===0x1ac&&nativeFamilyRoomToyKind(table))return createNativeFamilyRoomToyInitialization(world).invoke(actor,table,slot,...args);
  if(slot===0x1ac&&(nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return; //4ad580 RET4
  if(typeof world.invokeUnknownNativeToyCasePlacementVirtual!=='function')throw Error('Native toy Case placement requires invokeUnknownNativeToyCasePlacementVirtual.');
  return world.invokeUnknownNativeToyCasePlacementVirtual(actor,table,slot,...args);
 }
 //4ebbe0: 435010 returns the matched row's WORD in AX; only that word reaches +2d0.
 //Original-game fix: with no away strip (+3c60 0, Sprite_Crab 497730 loads none) 435010
 //reads [0+148] and the game faults; such a toy is left unplaced (petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md).
 function away(actor,offset,cell,point){const film=actor.execution.field3c60;if(film===null||film===0)return;return place(actor,(frames.find(actor.execution.field3c60,'AwayA')+offset)<<16>>16,cell,point);}
 //4ebc20
 function place(actor,index,cell,point){
  const s=actor.execution,r=frames.rectangle(s.field3c60,{},index),rect={field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc};
  const dx=(half((cell.field8+cell.field0)|0)-half((rect.field8+rect.field0)|0))|0,dy=(half((cell.field4+cell.fieldc)|0)-half((rect.field4+rect.fieldc)|0))|0;
  rect.field0=(rect.field0+dx)|0;rect.field4=(rect.field4+dy)|0;rect.field8=(rect.field8+dx)|0;rect.fieldc=(rect.fieldc+dy)|0;
  const lift=(point.field4-rect.fieldc+cell.fieldc)|0;rect.field4=(rect.field4+lift)|0;rect.fieldc=(rect.fieldc+lift)|0;
  rect.field0=(rect.field0+point.field0)|0;rect.field8=(rect.field8+point.field0)|0;
  if(rect.field8>cell.field8){const shift=(cell.field8-rect.field8)|0;rect.field0=(rect.field0+shift)|0;rect.field8=(rect.field8+shift)|0;}
  if(rect.field0<cell.field0){const shift=(cell.field0-rect.field0)|0;rect.field0=(rect.field0+shift)|0;rect.field8=(rect.field8+shift)|0;}
  s.field3c60.field112=index;
  child(actor,0x2c,rect);child(actor,0x1ac,0);
 }
 return{away,place};
}
