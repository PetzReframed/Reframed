// Draw name tags on petz (General Options; port addition, after PetzA's "Draw name tags on
// pets"; off by default) and the Petz Photo dialog's Name tags box: the game's side, where the Application runs (the
// page or its worker). The tags themselves are drawn by shared/browser-name-tags.js, on the page.
// Presentation only and read-only: nothing here writes native memory, draws on a game surface or draws a random
// number; with the option off and the photo box unticked the game has no world.nativePetNameTags and none of this runs.
// - head(): every Ballz draw (native-ballz-drawing.js 459140) into the room's picture tells where it drew the pet's
//   head: the largest ball of the [Head Balls] body area (XBallzDataBase +74 = 8), whose centre on the surface is
//   bounds - frame origin + point and whose radius is the frame's +144 word, as the draw itself places every ball.
//   The top of that ball is the pet's head point, kept with the draw rectangle's corner (a pet that is not drawn
//   again has not moved its head in its rectangle). The in-between poses the port draws for presentation are left out.
// - display(): each time the game shows its picture on the main window (the surface platform's display write), the
//   pets of the pet roster (66a85c/66a860) that are out in the room at that moment (inRoomNow: the camera's own rule;
//   carried ones included, pets in the Case and pets left in another room not) and have a name and a head point drawn
//   into that picture give the frame's tags, in the window's pixels. A pet standing still is not drawn again and keeps
//   its head point; a pet that is no longer out loses it at once. The list goes to the page with that
//   frame, as the Case's search does (overlay records, browser-frame-presenter.js), only when it changed; the page
//   moves each tag from its last place to this one over the frame's in-between phases (browser-name-tag-frames.js).
// - A pet's name is its row of the adopted registry (LoadInfo +2, by the pet's +3694 id), as the game shows it. A host
//   character has no row and so no name: hosts get no tag. A newborn has a row once it has a name.
// - photo: the camera's part (native-photo-dialog.js): the room a photo needs above its pets' heads, the tags of a
//   photo's rectangle, and their stamp on the photo's own bytes.
import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {nativeAnsiDisplay} from './native-ansi-text.js';
import {renderBrowserPhotoNameTags,BROWSER_NAME_TAG_ROOM} from '../shared/browser-name-tags.js';
import {wideRoomActorProjection,wideRoomProjectPoint} from './wide-room-actor-projection.js';
const HEAD_AREA=8,NAME_UPDATES=20;
const nil=x=>x===null||x===0||x===undefined;
const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(nativeRuntimeMemoryFor(p).bytes(p));
const latin1=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));};
// The top of the head a Ballz draw is about to draw, on its surface: {x, y}, or null for a model without a head ball.
export function nativePetHeadTop(ballz,frame,bounds){
 const model=data(ballz.field184),words=data(frame),count=ballz.field150|0;
 let head=-1,radius=0;
 for(let i=0;i<count;i++){
  if(model.getInt32(0x74+i*4,true)!==HEAD_AREA)continue;
  const r=words.getInt16(0x144+i*2,true);
  if(r>radius){radius=r;head=i;}
 }
 if(head<0)return null;
 const points=data(frame.field544);
 return{x:(bounds.field0-words.getInt16(0,true)+points.getInt16(head*10,true))|0,y:(bounds.field4-words.getInt16(2,true)+points.getInt16(head*10+2,true)-radius)|0};
}
// A 24-bit photo (a DIB: a 40-byte header, rows from the bottom, blue first) with the tags laid over it. Answers 1 for
// each pixel a tag took, rows from the top, or null when nothing was drawn (no tag, another kind of picture, or a
// browser without a canvas outside the page).
export function stampBrowserPhotoNameTags(dib,tags,createCanvas=typeof OffscreenCanvas==='function'?(width,height)=>new OffscreenCanvas(width,height):null){
 if(!tags.length||!createCanvas||dib.length<40)return null;
 const header=new DataView(dib.buffer,dib.byteOffset,40),width=header.getInt32(4,true),height=header.getInt32(8,true),stride=(width*3+3)&-4;
 if(header.getUint32(0,true)!==40||header.getUint16(14,true)!==24||width<=0||height<=0||dib.length<40+stride*height)return null;
 const drawn=renderBrowserPhotoNameTags(width,height,tags,{createCanvas});
 if(!drawn)return null;
 const taken=new Uint8Array(width*height);
 for(let y=0;y<height;y++)for(let x=0,s=40+(height-1-y)*stride,i=y*width;x<width;x++,s+=3,i++){
  const at=i*4;
  if(drawn[at+3]<128)continue;
  dib[s]=drawn[at+2];dib[s+1]=drawn[at+1];dib[s+2]=drawn[at];
  taken[i]=1;
 }
 return taken;
}
// surface: the surface platform (bitmapForSurface, bitmapOriginForSurface); pets: the adopted registry
// (descriptorRows); client(): the main window's client element; canvas(): its picture's canvas (null before the
// window is made); overlay(record): the frame presenter's overlay for that canvas.
export function createBrowserPetNameTags(world,{surface,pets,client,canvas,overlay}){
 let heads=new WeakMap(),ids=new WeakMap(),area=world.global66a820;
 const names=new WeakMap();
 let pendingArea=null;
 function clearArea(){
  heads=new WeakMap();
  ids=new WeakMap();
  blit=null;
  if(published.length)publish([]);
 }
 function sceneRequested(scene){
  pendingArea=scene&&scene!==world.global66a820?scene:null;
  if(pendingArea)clearArea();
 }
 function syncArea(){
  if(area!==world.global66a820){area=world.global66a820;clearArea();}
  if(pendingArea===area)pendingArea=null;
  return pendingArea===null;
 }
 let nextId=1,seq=0,element=null,shown=false,published=[],blit=null,updates=0;
 function publish(tags){
  published=tags;
  overlay({seq:++seq,element:host(),x:0,y:0,hidden:false,actor:null,styles:[],tags});
 }
 function removed(actor){
  heads.delete(actor);
  const id=ids.get(actor);
  if(id===undefined)return;
  ids.delete(actor);
  if(published.some(tag=>tag.id===id))publish(published.filter(tag=>tag.id!==id));
 }
 const inRoom=destination=>{try{return surface.bitmapForSurface(destination)===blit.source;}catch{return false;}};
 function head(actor,ballz,frame,bounds,destination){
  if(!syncArea())return;
  if((Number(actor.execution?.flag1c8)&255)||world.nativeBallzPoseFrames?.rendering||(blit&&!inRoom(destination)))return;
  const top=nativePetHeadTop(ballz,frame,bounds);
  if(top)heads.set(actor,{destination,left:bounds.field0,top:bounds.field4,x:top.x,y:top.y});else heads.delete(actor);
 }
 // The sprites that are out in the room now, by the camera's own rule for "the scene's pets" (41b6b0 with flags 8,
 // native-scene-candidate-query.js): the children (+110, +114) of the current area 66a820 and, through a child's own
 // host (+3430, in use: +8), the children of every nested host whose policy (+10c) is 3. A host of another policy is not
 // entered: a pet put away is a child of the Case and is not out. Read-only, no allocation of the game's.
 function inRoomNow(host=world.global66a820,found=new Set(),depth=0){
  if(nil(host)||depth>4||(host.field10c|0)!==3)return found;
  const count=host.field114|0,list=host.field110,heap=count>0?nativeRuntimeMemoryFor(list):null;
  if(!heap)return found;
  for(let i=0;i<count;i++){
   const child=heap.readPointer(list,i*4);if(nil(child)||found.has(child))continue;
   found.add(child);
   const nested=child.execution?.field3430;if(nested&&(Number(nested.flag8)&255))inRoomNow(nested,found,depth+1);
  }
  return found;
 }
 // The pets out in the room: those of the pet roster (66a85c/66a860, every pet sprite the game holds, the ones in the
 // Case too) that are in the room now and not being deleted. A roster pet that is not out loses its head point, so
 // it has no tag until the game draws it in the room again.
 function roster(){
  const list=world.global66a85c,count=world.global66a860|0,heap=nativeRuntimeMemoryFor(list),out=[];
  if(!heap||count<=0)return out;
  const here=inRoomNow();
  for(let i=0;i<count;i++){
   const actor=heap.readPointer(list,i*4);if(nil(actor))continue;
   if(!here.has(actor)||(Number(actor.execution.flag1c8)&255)){heads.delete(actor);continue;}
   out.push(actor);
  }
  return out;
 }
 // Read again every NAME_UPDATES pictures: a name is only ever changed by the player.
 function nameOf(actor){
  const kept=names.get(actor);
  if(kept&&updates-kept.at<NAME_UPDATES)return kept.name;
  const id=actor.execution.field3694&65535,row=pets.descriptorRows().find(row=>(row.field0&65535)===id);
  const name=row?nativeAnsiDisplay(latin1(row.field2)).trim():'';
  names.set(actor,{name,at:updates});
  return name;
 }
 // The pet's head point in the room now: where it was drawn, moved as its draw rectangle (+140) moved since.
 function headOf(actor){
  if(!syncArea())return null;
  const drawn=heads.get(actor);
  if(!drawn||!blit||!inRoom(drawn.destination))return null;
  const s=actor.execution;
  return{destination:drawn.destination,x:drawn.x+s.field140-drawn.left,y:drawn.y+s.field144-drawn.top};
 }
 function host(){
  if(element)return element;
  const owner=client();
  element=owner.ownerDocument.createElement('div');element.dataset.petNameTags='true';element.setAttribute('aria-hidden','true');
  Object.assign(element.style,{position:'absolute',left:'0',top:'0',width:'0',height:'0',zIndex:'0',pointerEvents:'none'});
  owner.appendChild(element);
  return element;
 }
 function display(target,write){
  if(nil(target)||target!==canvas())return;
  if(!syncArea())return;
  if(write)blit={source:write.source,dx:write.x-write.sourceX,dy:write.y-write.sourceY};
  if(!shown||!blit)return;
  updates++;
  let tags=null,count=0;
  for(const actor of roster()){
   const at=headOf(actor);if(!at)continue;
   const name=nameOf(actor);if(!name)continue;
   const origin=surface.bitmapOriginForSurface(at.destination),head=wideRoomProjectPoint(wideRoomActorProjection(world,actor),at.x,at.y);
   const x=Math.round(head.x)+origin.x+blit.dx,y=Math.round(head.y)+origin.y+blit.dy;
   if(x<0||x>=target.width||y>=target.height)continue;
   let id=ids.get(actor);if(id===undefined)ids.set(actor,id=nextId++);
   const prior=published[count];
   if(prior&&prior.id===id&&prior.name===name&&prior.x===x&&prior.y===y){
    if(tags)tags.push(prior);
   }else{
    if(!tags)tags=published.slice(0,count);
    tags.push({id,name,x,y});
   }
   count++;
  }
  if(!tags){
   if(count===published.length)return;
   tags=published.slice(0,count);
  }
  publish(tags);
 }
 // The camera: area is the photo's rectangle in the room (a RECT view). pets(): the named pets whose draw rectangle
 // touches it. room(): how far the photo's top must move up so each of them has a tag's room above its head (a pet
 // whose head is not known yet counts as reaching its rectangle's top). tags(): their tags in the photo's pixels,
 // corner being the photo's top left in the room.
 function photoPets(area){
  const out=[];
  for(const actor of roster()){
   const s=actor.execution;
   if(!(s.field140<area.field8&&area.field0<s.field148&&s.field144<area.fieldc&&area.field4<s.field14c))continue;
   const name=nameOf(actor);if(name)out.push({name,at:headOf(actor)});
  }
  return out;
 }
 const photo=Object.freeze({
  room(area){let room=0;for(const pet of photoPets(area))room=Math.max(room,pet.at?BROWSER_NAME_TAG_ROOM-(pet.at.y-area.field4):BROWSER_NAME_TAG_ROOM);return Math.min(BROWSER_NAME_TAG_ROOM,room)|0;},
  tags(area,corner){return photoPets(area).filter(pet=>pet.at).map(pet=>({name:pet.name,x:pet.at.x-corner.x,y:pet.at.y-corner.y}));},
  stamp:(dib,tags)=>stampBrowserPhotoNameTags(dib,tags),
 });
 const api=Object.freeze({head,display,photo,sceneRequested,removed});
 // on: General Options' box; photos: the Petz Photo dialog's. Either keeps the head points; only on shows tags.
 function use({on=false,photos=false}={}){
  if(on||photos)world.nativePetNameTags=api;else if(world.nativePetNameTags===api)delete world.nativePetNameTags;
  const was=shown;shown=on;
  if(was&&!on&&published.length){published=[];overlay({seq:++seq,element:host(),x:0,y:0,hidden:true,actor:null,styles:[],tags:[]});}
  else if(on&&!was&&blit)display(canvas(),null);
 }
 return Object.freeze({use,head,display,photo});
}
