import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {selectNativePartPalette} from './native-palette-spans.js';
import {createNativeBallzPen} from './native-ballz-pen.js';
import {createNativeSurfaceCircle} from './native-surface-circle.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {rotateNativeAddedOffsetInPlace,rotateHeadPointInPlace,rotateNativeActorPointInPlace} from '../shared/texture-orientation.js';
import {nativeSignedRound as round} from './color-state.js';
import {normalizePetzAngle} from './motion.js';
// Complete459ba0..45a56c. The local XColor is reused for the iris and eyelid;
// the second draw reloads the parent rectangle and current model after the first.
export function createNativeBallzIris(world){
 const fail=n=>{throw new Error(`Native Ballz iris requires ${n}.`);};
 // A byte view's DataView is the one nativeByteDataView keeps for it (the same bytes).
 const data=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)fail('shared storage');const b=h.bytes(p);return b instanceof Uint8Array?nativeByteDataView(b):new DataView(b.buffer,b.byteOffset,b.length);};
 const i=(p,o)=>data(p).getInt32(o,true),w=(p,o)=>data(p).getInt16(o,true);
 // The surface circle module keeps no state of its own, so one serves every call.
 let surfaceCircle,irisPen;
 const circle=(surface,pen)=>{if(world.drawNativeSurfaceCircle467500===undefined)return (surfaceCircle??=createNativeSurfaceCircle(world)).draw(surface,pen);const r=world.drawNativeSurfaceCircle467500(surface,pen);if(r?.then)fail('synchronous circle');return r;};
 function basis(ballz,state,frame,index,vector){
  const p=data(frame.field544),at=index*10;
  rotateNativeAddedOffsetInPlace(vector,p.getInt8(at+6),p.getInt8(at+7),p.getInt8(at+8));
  const head=NATIVE_HEAD_FLAGS[i(ballz.field184,0x74+index*4)];if(head===undefined)fail('native head category');
  if(head&&(index<ballz.field150||ballz.field9cc[index-ballz.field150]>0))rotateHeadPointInPlace(vector,i(state,0x54),i(state,0x58),i(state,0x5c));
  rotateNativeActorPointInPlace(vector,i(state,0x40),i(state,0x48),i(state,0x44),i(state,0x4c));
 }
 function draw(actor,ballz,destination,frame,state,index,parent,radius,point){
  const heap=nativeRuntimeMemoryFor(ballz),raw=world.getNativeBallzIrisStackBytes?.(0xac);if(!(raw instanceof Uint8Array)||raw.length!==0xac)fail('getNativeBallzIrisStackBytes(0xac)');
  const stack=heap.registerStackStorage(raw),views=createNativeHeapRecordViews(heap,stack);for(const o of [0x6c,0x8c,0x98])views.pointers.add(o);
  const pen=views.record(0x5c,64,{bytes:[0x18]});
  let model=ballz.field184;const right=index===i(model,0x8a4),iris=i(model,right?0x8ac:0x8a8);
  let closure=Math.max(0,Math.min(100,i(state,right?0x74:0x70))),dx=(w(frame.field544,iris*10)-w(frame.field544,index*10))|0,dy=(w(frame.field544,iris*10+2)-w(frame.field544,index*10+2))|0;
  const mode=i(state,0x88);if(mode===2){dx=0;dy=0;}else{
   if(mode===1){dx=(dx+i(state,0x80))|0;dy=(dy+i(state,0x84))|0;}
   if(dx||dy){const length=Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);if(length>radius){dx=Math.trunc(dx*radius/length)|0;dy=Math.trunc(dy*radius/length)|0;}}
  }
  pen.field0=i(ballz.field184,0x3224);pen.field4=244;pen.field8=244;pen.fieldc=0;pen.field10=null;pen.field14=0;pen.flag18=0;pen.field1c=-1;
  for(let o=0x20;o<=0x2c;o+=4)pen['field'+o.toString(16)]=0;pen.field30=null;pen.field34=0;pen.field38=0;pen.field3c=null;
  const irisRadius=w(frame,0x144+iris*2),place=(x,y)=>{pen.field20=(point.field0+x-irisRadius)|0;pen.field24=(point.field4+y-irisRadius)|0;pen.field28=(point.field0+x+irisRadius)|0;pen.field2c=(point.field4+y+irisRadius)|0;};place(dx,dy);
  model=ballz.field184;pen.field1c=i(model,0xefd4+iris*4);pen.field4=i(model,0xd7d4+iris*4);pen.field8=i(model,0xe7d4+iris*4);pen.fieldc=i(model,0x1ca70+iris*4);pen.field3c=parent;
  const textured=(world.nativeHexForPet?.(actor)??world.nativeHexOptions)?.texturedIrises;
  if(textured){
   // The iris has its own ball number, texture and orientation. The lid
   // reuses this record but must never inherit the iris texture.
   if(world.prepareNativeBallzPen458740)world.prepareNativeBallzPen458740(actor,ballz,pen,state,frame,iris);
   else (irisPen??=createNativeBallzPen(world)).prepare(actor,ballz,pen,state,frame,iris);
  }
  if(closure===0){circle(destination,pen);heap.releaseStackStorage(stack);return;}
  const otherEye=[0,0,0];
  const average=vector=>{
   otherEye[0]=vector[0];otherEye[1]=vector[1];otherEye[2]=vector[2];
   basis(ballz,state,frame,i(ballz.field184,0x8a4),vector);
   basis(ballz,state,frame,i(ballz.field184,0x8a0),otherEye);
   for(let axis=0;axis<3;axis++){
    const sum=(vector[axis]+otherEye[axis])|0;
    vector[axis]=((sum-(sum>>31))|0)>>1;
   }
  };
  const up=[0,256,0],across=[256,0,0];
  average(up);average(across);
  const tau=world.global6631a0??6.283185307179586;
  const angle=(a,b)=>a===0&&b===0?0:round(Math.atan2(a,b)*256/tau),length=v=>round(Math.sqrt((Math.imul(v[0],v[0])+Math.imul(v[1],v[1]))|0));
  const tilt=angle(up[2],length(up))<<2,magnitude=Math.abs(tilt);
  let rotation;
  if(magnitude<=64)rotation=-angle(up[0],up[1]);
  else if(magnitude>=192)rotation=angle(across[1],across[0]);
  else{
   const upAngle=angle(up[0],up[1]),acrossAngle=angle(across[1],across[0]);
   rotation=Math.trunc(((Math.imul(acrossAngle,magnitude)-Math.imul(upAngle,256-magnitude))|0)/256);
  }
  const remaining=100-closure,slant=Math.trunc(Math.imul(index===i(ballz.field184,0x8a4)?i(state,0x60):(-i(state,0x64))|0,remaining)/100);
  if(Math.abs(slant)>9)rotation=(rotation+slant)|0;else{
   const inclination=angle(across[2],length(across)),correction=(Math.trunc(Math.imul(((slant>0?inclination:-inclination)+27)|0,slant)/27)-Math.trunc(inclination/3))|0;rotation=(rotation+correction)|0;
   if(correction>0)closure=round((Math.imul(Math.imul(Math.abs(Math.imul(correction,3)),remaining),remaining)*Math.fround(.0000015625)+1)*closure);
  }
  closure=Math.max(1,Math.min(100,(closure+Math.trunc(Math.imul(100-closure,tilt)/256))|0));rotation=normalizePetzAngle(rotation);
  const height=Math.trunc(Math.imul((i(parent,0x2c)-i(parent,0x24))|0,closure)/100),radians=rotation*(world.global6631a8??0.02454369260617026),sine=Math.sin(radians),negativeCosine=-Math.cos(radians),shift=-(height-radius+dy*negativeCosine+dx*sine);
  if(shift<0)place((dx+round(shift*sine))|0,(dy+round(shift*negativeCosine))|0);
  circle(destination,pen);
  if(textured){pen.field10=null;pen.field14=0;pen.flag18=0;pen.field30=null;}
  pen.field20=i(parent,0x20);pen.field28=i(parent,0x28);pen.field24=i(parent,0x24);pen.field2c=i(parent,0x2c);pen.field4=i(ballz.field184,0x35c0);pen.fieldc=0;pen.field3c=null;pen.field38=height;pen.field8=244;pen.field1c=-4;pen.field34=rotation;
  const parts=world.nativePetPalettes?.parts;
  if(parts?.eyelid){
   const previous=world.global662cd8;
   selectNativePartPalette(world,parts,parts.eyelid);
   try{circle(destination,pen);}finally{selectNativePartPalette(world,parts,previous);}
  }else circle(destination,pen);
  heap.releaseStackStorage(stack);
 }
 return {draw,hostServices:{drawNativeBallzIris459ba0:draw}};
}
