import {nativeRuntimeMemoryFor,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeSpriteTreatBox,NATIVE_SPRITE_TREAT_BOX_MODULES} from './native-sprite-treat-box.js';

const claims=new WeakMap(),nil=value=>value===null||value===0||value===undefined;
const foodBowls=new Set(['Toyz/Blue Dog Food Bowl.toy','Toyz/Gray Dog Food Bowl.toy',
 'Toyz/Green Cat Food Bowl.toy','Toyz/Red Cat Food Bowl.toy','Toyz/Plate of Leftovers.toy']);
// Opaque side contacts in the canonical resting frames, scaled with the body.
// A bowl's tapered base does not reach the corners of its draw rectangle.
// The full, first-used and later-used frames can have different cropped bounds.
const bowlGrips=new Map([
 ['Toyz/Green Cat Food Bowl.toy',[[66,37,[[1,13],[65,13],[6,28],[60,28]]],[66,36,[[1,13],[64,13],[6,27],[60,27]]]]],
 ['Toyz/Red Cat Food Bowl.toy',[[62,32,[[0,11],[61,11],[10,24],[52,24]]],[62,29,[[1,10],[60,10],[11,22],[51,22]]],[62,30,[[1,11],[60,11],[11,23],[51,23]]]]],
 ['Toyz/Blue Dog Food Bowl.toy',[[86,44,[[5,15],[77,15],[9,33],[80,33]]]]],
 ['Toyz/Gray Dog Food Bowl.toy',[[84,46,[[10,16],[73,16],[2,35],[81,35]]],[84,44,[[10,15],[74,15],[2,33],[81,33]]],[84,43,[[9,15],[74,15],[2,32],[81,32]]]]],
]);
// Side contacts near the base of each canonical food container's resting art.
const containerGrips=new Map([
 ['Toyz/Beef Treat Box.toy',[71,59,[[11,32],[55,32],[12,47],[54,47]]]],
 ['Toyz/Bone Treat Box.toy',[71,59,[[12,32],[55,32],[12,47],[54,47]]]],
 ['Toyz/Candy Hearts.toy',[67,59,[[7,32],[53,32],[8,47],[53,47]]]],
 ['Toyz/Chicken Treat Box.toy',[71,59,[[11,32],[55,32],[12,47],[54,47]]]],
 ['Toyz/Cotton Candy Treat Box.toy',[88,71,[[17,39],[70,39],[17,57],[69,57]]]],
 ['Toyz/Fish Treat Box.toy',[71,59,[[12,32],[55,32],[12,47],[54,47]]]],
 ['Toyz/Healthy Treat Box.toy',[42,49,[[0,27],[41,27],[0,39],[41,39]]]],
 ['Toyz/Olive Treat Dish.toy',[84,44,[[2,24],[82,24],[14,35],[71,35]]]],
 ['Toyz/Popcorn Treat Box.toy',[87,71,[[16,39],[69,39],[16,57],[68,57]]]],
 ['Toyz/Bacon Treat Box.toy',[66,49,[[6,27],[51,27],[17,39],[38,39]]]],
 ['Toyz/Spider Snacks Box.toy',[57,72,[[7,40],[48,40],[8,58],[46,58]]]],
 ['Toyz/Cheese.toy',[42,35,[[0,19],[41,19],[1,28],[41,28]]]],
]);
const smallClasses=new Set(['food','crumb','treat']);
const owner=actor=>nativeRuntimeMemoryFor(actor)?.owner(actor);
function samePointer(a,b){
 if(a===b)return true;
 const heap=nativeRuntimeMemoryFor(a);
 return !!heap&&heap===nativeRuntimeMemoryFor(b)&&heap.token(a)===heap.token(b);
}
function rectangle(actor){
 const s=actor.execution,left=s.field140,top=s.field144,right=s.field148,bottom=s.field14c;
 const rect={x:Math.trunc((left+right)/2),y:Math.trunc((top+bottom)/2),width:right-left,height:bottom-top,left,top,right,bottom};
 const module=s.field0?.module?.container,kind=nativeFamilyRoomToyKind(s.field0),variants=bowlGrips.get(module);
 const grip=variants?variants[Math.min(s.field3c70,variants.length-1)]:kind==='tbox'||kind==='food'?containerGrips.get(module):null;
 if(grip)rect.grips=grip[2].map(([x,y])=>({x:left+x*rect.width/grip[0],y:top+y*rect.height/grip[1]}));
 return rect;
}
function available(actor,area){
 const s=actor.execution;
 return !s.flag1c8&&samePointer(s.field3b64,area)&&nil(s.field3c38)&&nil(s.field3c58)&&nil(s.field367c);
}
function edible(actor){
 const s=actor.execution,kind=nativeFamilyRoomToyKind(s.field0),module=s.field0?.module?.container;
 if(kind==='tbox'&&NATIVE_SPRITE_TREAT_BOX_MODULES.includes(module)){
  // Treat boxes store actual children, not a food amount. Their own edible
  // adjective is unset. Seed and non-food boxes do not belong to this family.
  const host=s.field3430,heap=nativeRuntimeMemoryFor(host.field110);
  for(let i=0;i<host.field114;i++){
   const child=heap.readPointer(host.field110,i*4),c=child?.execution;
   if(c&&!c.flag1c8&&nativeFamilyRoomToyKind(c.field0)==='treat'&&samePointer(c.field3b64,host)&&c.field3af4>=2)return 'plate';
  }
  return null;
 }
 if(!smallClasses.has(kind)&&!(kind==='bowl'&&foodBowls.has(module)))return null;
 // Mouse idle 52ad70 and target selection 52d350 use adjective 12 >= 2.
 // Water bowls share that adjective, so edible classes exclude drinkables.
 if(!(s.field3af4>=2))return null;
 if(smallClasses.has(kind))return kind;
 // Food bowls and the plate share one four-ant cooperative load.
 if(kind==='bowl'&&foodBowls.has(module)&&s.field3c68>0&&s.field3c6c>0)return 'plate';
 return null;
}
// The native physics loop consults this before applying gravity or offscreen
// recovery. A real cursor/pet holder or host change immediately takes priority.
export function isNativeBackyardAntCarried(actor){
 const handle=claims.get(owner(actor));
 return !!handle&&handle.carried&&handle.check();
}

export function createNativeBackyardAntFood(world){
 const links=createNativeReferenceLink(world),handles=new Set(),floor=createNativePetRestoredAdmission(world);
 function candidate(actor,area){
  if(!actor?.execution||!nativeRuntimeMemoryFor(actor))return null;
  const food=edible(actor);if(!food)return null;
  if(!available(actor,area))return null;
  const rect=rectangle(actor),s=actor.execution;
  if(!(rect.width>0&&rect.height>0)||s.flag3b9e||s.field3c10!==1||!(nativeRuntimeByteDataView(actor).getFloat64(0x3bd0,true)<1))return null;
  if(rect.bottom<floor.floor(area,area.field0,{field0:rect.x,field4:rect.bottom}))return null;
  const kind=food==='plate'?'plate':rect.width<=32&&rect.height<=32?'small':food==='food'?'plate':null;
  return {actor,kind,...rect};
 }
 function candidates(area){
  const result=[],raw=area.field110,heap=nativeRuntimeMemoryFor(raw),count=area.field114;
  for(let i=0;i<count;i++){
   const actor=heap.readPointer(raw,i*4),row=candidate(actor,area);
   if(row)result.push(row);
  }
  return result;
 }
 function release(handle){
  if(!handles.delete(handle))return;
  claims.delete(handle.key);handle.carried=false;
  links.assign(handle.reference,null);links.destroy(handle.reference,0);
 }
 function valid(handle){
  if(!handles.has(handle))return false;
  const actor=handle.reference.fieldc;
  if(nil(actor)||!available(actor,handle.area)||!samePointer(world.global66a820,handle.area)||!edible(actor)){
   release(handle);return false;
  }
  if(handle.carried){
   const rect=rectangle(actor),last=handle.position;
   // SetHoldPoint and room resizing can move an actor outside SetDrawPt.
   // Cancel instead of snapping food back out of a player's or pet's control.
   if(Math.abs(rect.x-last.x)>1||Math.abs(rect.y-last.y)>1||actor.execution.field3c10!==1||
    !(nativeRuntimeByteDataView(actor).getFloat64(0x3bd0,true)<1)){release(handle);return false;}
  }
  return true;
 }
 function claim(actor,area){
  const row=candidate(actor,area),key=owner(actor);
  if(!row?.kind||claims.has(key)||!samePointer(world.global66a820,area))return null;
  const reference=constructNativeSpriteReference({});links.assign(reference,actor);
  const handle={reference,key,area,kind:row.kind,carried:false,position:null,
   get actor(){return reference.fieldc;},check:()=>valid(handle)};
  handles.add(handle);claims.set(key,handle);return handle;
 }
 const bounds=handle=>valid(handle)?rectangle(handle.reference.fieldc):null;
 function move(handle,x,y){
  if(!valid(handle))return false;
  if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Native ant carry requires finite draw-center coordinates.');
  const actor=handle.reference.fieldc;
  if(!handle.carried&&!candidate(actor,handle.area)){release(handle);return false;}
  createNativeAlpoDrawPoint(actor,world).setDrawPoint({},Math.round(x),Math.round(y));
  if(nativeFamilyRoomToyKind(actor.execution.field0)==='tbox')createNativeSpriteTreatBox(world).fixRects(actor,1);
  // Resume native physics from the new body rectangle after any interruption.
  actor.execution.flag3c14=1;
  handle.carried=true;handle.position=rectangle(actor);return true;
 }
 function depart(handle){
  if(!valid(handle)||!handle.carried)return false;
  const actor=handle.reference.fieldc;
  try{createNativeActorRemoval(world).invoke(actor,actor.execution.field0,0x6c,1);}
  finally{release(handle);}
  return true;
 }
 function dispose(){for(const handle of handles)release(handle);}
 return {candidates,claim,valid,bounds,move,release,depart,dispose};
}
