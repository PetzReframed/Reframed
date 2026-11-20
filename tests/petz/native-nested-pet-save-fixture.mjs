import {isNativeBreedVtable} from '/petz/native-breed-startup-values.js';
import {createNativeActorStorage} from '/petz/native-actor-storage.js';
import {activeBrowserPetSaveRows} from '/petz/browser-active-pet-save.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from '/petz/native-family-room-toy-construction.js';
export function droppedBasketGeometry(petRect,bedRect){
 const half=(a,b)=>Math.trunc(((a+b)|0)/2)|0;
 const point=[half(petRect[0],petRect[2]),half(petRect[1],petRect[3])];
 const band=[bedRect[0],(bedRect[1]-50)|0,bedRect[2],(bedRect[3]-50)|0];
 return {point,band,aim:[half(band[0],band[2]),half(band[1],band[3])],inside:point[0]>=band[0]&&point[0]<band[2]&&point[1]>=band[1]&&point[1]<band[3]};
}
export function heldDropSnapshot(R,id){
 const {world:w,heap:h,manager:m,windows}=R.owners,rows=m.actors.slice(0,m.actorCount).filter(Boolean);
 const pet=rows.find(a=>isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id),bed=rows.find(a=>a.execution.field0?.module?.container==='Toyz/Nest Bed.toy');
 if(!pet||!bed)throw Error('Exact live pet and Nest Bed required');
 const s=pet.execution,b=bed.execution,rect=o=>[o.field140,o.field144,o.field148,o.field14c],shell=w.getShlGlobals(),held=w.global66a088===undefined?w.global66a094:w.global66a088.fieldc;
 // For these direct-Area owners +348 is false: +318/+328 select the stored
 // +34 midpoint/+28 rectangle. Do not invoke those reference-producing queries.
 const direct=s.field3b64===w.global66a820&&b.field3b64===w.global66a820;
 const geometry=droppedBasketGeometry(rect(s),rect(b)),client=windows.clientElement(shell.field540),bounds=client.getBoundingClientRect();
 const raw=h.bytes(shell,0x2f8,8),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 return {...geometry,tick:shell.field368,petRect:rect(s),bedRect:rect(b),direct,held:held===pet,state:s.field3d04,motherId:(s.field4900<<16)>>16,runaway:h.bytes(s.field4b64,0x5bbb2,1)[0],bedChildren:b.field3430.field114,cursor:[view.getInt16(0,true),view.getInt16(4,true)],transform:{left:bounds.left,top:bounds.top,width:bounds.width,height:bounds.height,clientWidth:client.clientWidth,clientHeight:client.clientHeight}};
}
export function acceptNestedSnapshot(s){
 if(s.inactive||![40,41].includes(s.state)||!s.parentLive||!s.parentInArea||s.parentModule!=='Toyz/Nest Bed.toy'||!s.canonicalBasket||s.members!==1||s.target!==s.parent||s.selected.length!==1||s.selected[0]!==s.id)throw Error('A single active resting Nest Bed parent is required');
 return s;
}
export function inspectNestedPet(world,heap,id){
 const pets=[];for(let i=0;i<world.global66a860;i++){const a=heap.readPointer(world.global66a85c,i*4);if(a&&isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id)pets.push(a);}
 if(pets.length!==1)throw Error('One exact registered Pet is required');
 const pet=pets[0],s=pet.execution,host=s.field3b58.fieldc;
 if(!host||host===world.global66a820)throw Error('Pet must be nested');
 const owner=heap.owner(host),offset=heap.bytes(host).byteOffset-heap.bytes(owner).byteOffset-0x3430;
 if(offset<0)throw Error('Canonical embedded Host required');
 const parent=createNativeActorStorage(heap,heap.bytes(owner,offset)),p=parent.execution;
 let members=0;const n=host.field114;if(!Number.isInteger(n)||n<0||n>heap.pointerWordCount(host.field110))throw Error('Invalid child vector');
 for(let i=0;i<n;i++)if(heap.token(heap.readPointer(host.field110,i*4))===heap.token(pet))members++;
 return acceptNestedSnapshot({id,state:s.field3d04,inactive:s.flag1c8&255,pet:heap.token(pet),host:heap.token(host),parent:heap.token(parent),target:s.field4b1c?heap.token(s.field4b1c):0,parentLive:!(p.flag1c8&255),parentInArea:p.field3b58.fieldc===world.global66a820,parentModule:p.field0?.module?.container,canonicalBasket:nativeFamilyRoomToyKind(p.field0)==='bask'&&nativeFamilyRoomToyHostKind(host.field0)==='bask'&&heap.token(p.field3430)===heap.token(host),members,selected:activeBrowserPetSaveRows(world).map(r=>r.descriptor.field0&65535)});
}

import {createNativePettingContact} from '/petz/native-petting-contact.js';
import {nativeBallScreenPoint} from '/petz/eyelids.js';
export function liftPoint(R,id){
 const {world,manager,windows}=R.owners;
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)===id);
 if(!actor)return {missing:true};
 const s=actor.execution,contact=createNativePettingContact(actor,world),ball=contact.getModelBall(2);
 const frame=world.getPettingCartesianPose(actor,s.field3080,0x31b8),p=frame.field544.points[ball];
 const center=nativeBallScreenPoint({x:p[0],y:p[1]},{x:frame.field0,y:frame.field2},{x:s.field140,y:s.field144});
 const numerator=Math.imul(s.field31cc,150),denominator=s.field4b64.field12d10;
 if(denominator===0||(numerator===-2147483648&&denominator===-1))throw Error('Invalid native lift size division');
 const extent=Math.trunc(numerator/denominator),half=Math.trunc(extent/2);
 const left=(center.x-half)|0,top=(center.y-half)|0,focus=[left,top,(left+extent)|0,(top+extent)|0];
 const client=windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect();
 const limits=[Math.max(0,s.field140,focus[0]),Math.max(0,s.field144,focus[1]),Math.min(client.clientWidth,s.field148,focus[2]),Math.min(client.clientHeight,s.field14c,focus[3])];
 let best=null;
 const consider=(x,y)=>{
  if(x<limits[0]||y<limits[1]||x>=limits[2]||y>=limits[3])return;
  const picked=contact.pickCartesianBall(s.field3080,{x:s.field140,y:s.field144},{x,y});
  if(picked<0)return;
  const distance=(x-center.x)**2+(y-center.y)**2;
  if(!best||distance<best.distance)best={x,y,picked,distance};
 };
 consider(center.x,center.y);
 if(!best)for(let y=limits[1];y<limits[3];y+=2)for(let x=limits[0];x<limits[2];x+=2)consider(x,y);
 const details={ball,focus,tick:world.getShlGlobals().field368};
 if(!best)return {missing:true,...details};
 return {...details,native:[best.x,best.y],picked:best.picked,x:box.left+best.x*box.width/client.clientWidth,y:box.top+best.y*box.height/client.clientHeight};
}
