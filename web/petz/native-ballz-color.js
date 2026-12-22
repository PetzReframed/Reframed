import {isCustomToyColor,toyPaintIndex} from './toy-paint-color.js';
import {readPetPaint,savePetPaint} from './pet-paint-storage.js';
import {createNativeTextureOwnership} from './native-texture-ownership.js';
import {nativeLnzClothingPointerView as pointerView} from './native-lnz-clothing-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeCartesianPoseCache} from './native-cartesian-pose-cache.js';
import {createNativeHeapFrameGeometry} from './native-heap-frame-geometry.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeBallzPaint} from './native-ballz-paint.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {rotateNativeAddedOffset,rotateHeadPoint,rotateNativeActorPoint} from '../shared/texture-orientation.js';

// Ballz::SetBallColor457190, SetGroupColor4573e0 and
// SetGroupBallColor457580. Root LnZ supplies exclusions/count; own LnZ
// supplies group membership, original shades and texture selection.
export function createNativeBallzColor(actor,world){
 const fail=n=>{throw Error('Native Ballz color requires '+n+'.');},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;};
 const ownership=createNativeTextureOwnership(world);
 function setBallColor(node,index,color){
  const root=node.fieldc.field184,category=root.field74[index];
  if(category===19||category===20)return;
  const clothes=root.field3218;if(!nil(clothes)&&clothes.field18[index])return;
  if(!nil(call('getShlGlobals'))&&call('getShlGlobals').flag2b)return;
  if(color<0){
   const destination=pointerView(node.field10dc);color=node.field184.fielddfd4[index];
   ownership.clearSlot(destination,index);
   const own=node.field184;
   if(index>=0){const texture=own.field8dc[index].field0;
    if(texture>=0){const source=own.field8cc.field0;
     if(!nil(source)||texture!==0)ownership.copySlot(pointerView(node.field10dc),index,pointerView(source),texture);
    }
   }
   node.field78e9[index]=0;
  }else{
   const destination=pointerView(node.field10dc),current=destination[index];
   if(!nil(current)&&!(current.field11c&&current.field120<0)){
    ownership.clearSlot(destination,index);
    const owned=node.field184.field8cc;
    if(owned.field4>0&&!nil(owned.field0)){
     const source=pointerView(owned.field0),first=source[0];
     if(!nil(first)&&first.field11c)ownership.copySlot(pointerView(node.field10dc),index,source,0);
    }
   }
   node.field78e9[index]=1;
  }
  node.field184.fieldd7d4[index]=color;
 }
 function setGroupColor(node,group,color){
  if(group===-1)return;
  // The pet always carries palette values that the original games can read.
  // An exact color stays with the pet's Reframed settings.
  const custom=isCustomToyColor(color),groupColor=color<0?-1:toyPaintIndex(world,color);
  const start=groupColor-groupColor%10;
  node.field7aec[group]=groupColor;
  const count=()=>{const root=node.fieldc.field184;return(root.field8+root.fieldc)|0;};
  for(let index=0;index<count();index++){
   const own=node.field184;if(own.fieldf7d4[index]!==group)continue;
   let value=-1;
   if(color>=0){const original=own.fielddfd4[index],shade=original>=10&&original<150?(original-10)%10:2;value=Math.max(start,Math.min(start+9,groupColor+shade-2));}
   setBallColor(node,index,value);
  }
  const own=node.field184;
  if(group===own.field35c8)own.field35c0=groupColor<0?own.field35c4:groupColor;
  if(custom||world.nativePetPaint?.size){
   const colors=readPetPaint(world,actor);
   if((colors?.[group]??null)!==(custom?color:null)){
    const next={...colors};
    if(custom)next[group]=color;else delete next[group];
    savePetPaint(world,actor,next);
    if(custom&&!world.nativePetPalettes)world.bindPaintPalettes?.();
   }
  }
 }
 function setGroupBallColor(node,index,color){const group=node.field184.fieldf7d4[index];if(group>=0)setGroupColor(node,group,color);}
 //4580c0: actual Cartesian ball pick, then frontmost matching PaintBall region.
 // Correct the original miss branch: it decremented its loop count but never
 // advanced the paint offset, so earlier paint rows could never be selected.
 function hitColorGroup(node,rect,state,target){
  const heap=nativeRuntimeMemoryFor(node),bytes=call('getNativeBallzColorStackBytes',actor,56);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==56)fail('56 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(4);views.pointers.add(8);
  const locals=views.record(0,56),point=views.record(28,12),bounds=views.record(40,16);
  const geometry=createNativeHeapFrameGeometry(world).hostServices;
  const scoped=new Proxy(world,{get(o,k){const v=o[k]??geometry[k];return typeof v==='function'?v.bind(world):v;}});
  const pose=()=>world.getNativeBallzColorPose===undefined?createNativeCartesianPoseCache(actor,scoped).get(node,state):call('getNativeBallzColorPose',actor,node,state);
  const picking=new Proxy(scoped,{get(o,k){return k==='getPettingCartesianPose'?pose:o[k];}}),paintApi=createNativeBallzPaint(world);
  try{
   locals.field4=node;
   const origin={get x(){return rect.field0;},get y(){return rect.field4;}},contact={get x(){return target.field0;},get y(){return target.field4;}};
   const ball=createNativePettingContact(actor,picking).pickCartesianBall(node,origin,contact);
   if(ball<0){heap.releaseStackStorage(raw);return -1;}
   const count=node.field184.field8dc[ball].field8.field4;
   if(count>0){
    const frame=pose();locals.field14=(rect.field0-frame.field0)|0;locals.field18=(rect.field4-frame.field2)|0;
    locals.field10=Math.imul(ball,20);locals.fieldc=Math.imul(count-1,0x90);locals.field0=Math.imul(ball,10);
    for(let remaining=count;remaining>0;remaining--,locals.fieldc=(locals.fieldc-0x90)|0){
     const rows=node.field184.field8dc[ball].field8.field0,paint=heap.bytes(rows,locals.fieldc,0x90),radius=frame.field144[ball];
     const p=frame.field544.points[ball],x=(p[0]+locals.field14)|0,y=(p[1]+locals.field18)|0;
     bounds.field0=(x-radius)|0;bounds.field4=(y-radius)|0;bounds.field8=(x+radius)|0;bounds.fieldc=(y+radius)|0;
     const size=(bounds.field8-bounds.field0-1)|0;
     const pen=world.prepareNativeBallzColorPaint===undefined?paintApi.prepare(paint,size,point):call('prepareNativeBallzColorPaint',paint,size,point);locals.field8=pen;
     let vector=rotateNativeAddedOffset([point.field0,point.field4,point.field8],frame.field544.rotations[ball]);
     point.field0=vector[0];point.field4=vector[1];point.field8=vector[2];
     const category=node.field184.field74[ball],head=NATIVE_HEAD_FLAGS[category];if(head===undefined)fail('native head category');
     if(head&&(ball<node.field150||node.field9cc[ball-node.field150]>0)){vector=rotateHeadPoint(vector,[state.field54,state.field58,state.field5c]);point.field0=vector[0];point.field4=vector[1];point.field8=vector[2];}
     vector=rotateNativeActorPoint(vector,{yaw:state.field40,pitch:state.field48,roll:state.field44,tilt:state.field4c});point.field0=vector[0];point.field4=vector[1];point.field8=vector[2];
     const placed=world.placeNativeBallzColorPaint===undefined?paintApi.place(paint,point,bounds):call('placeNativeBallzColorPaint',paint,point,bounds);
     if(Number(placed)&255){const live=locals.field8,x=target.field0;if(x>=live.field20&&x<live.field28){const y=target.field4;if(y>=live.field24&&y<live.field2c){const result=new DataView(paint.buffer,paint.byteOffset,paint.byteLength).getInt32(0x48,true);heap.releaseStackStorage(raw);return result;}}}
    }
   }
   const result=node.field184.fieldf7d4[ball];heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{setBallColor,setGroupColor,setGroupBallColor,hitColorGroup};
}
