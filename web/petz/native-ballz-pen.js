import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeBallzLineDrawing} from './native-ballz-line-drawing.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {rotateNativeAddedOffset,rotateHeadPoint,rotateNativeActorPoint} from '../shared/texture-orientation.js';
import {nativeSignedRound} from './color-state.js';
//458740..45898d,456420..4564a8,458990..4589cc,4589d0..458b42.
//453e30 initializes6631a0 to the exact double at5a9490 (2*pi).
export function createNativeBallzPen(world){
 const fail=n=>{throw new Error(`Native Ballz pen requires ${n}.`);};
 const bytes=p=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('shared storage');return m.bytes(p);};
 const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 const i=(p,o)=>data(p).getInt32(o,true),byte=(p,o)=>data(p).getUint8(o),ptr=(p,o)=>nativeRuntimeMemoryFor(p).readPointer(p,o);
 const recolor=createNativeBallzLineDrawing(world).recolor;
 function prepare(actor,ballz,pen,state,frame,index){
  const memory=nativeRuntimeMemoryFor(ballz),p=data(pen),texture=ptr(ballz.field10dc,index*4),color=p.getInt32(4,true);
  if(texture===null||texture===0||color<10||color>=150){p.setInt32(0x10,0,true);p.setInt32(0x14,0,true);p.setUint8(0x18,0);return;}
  recolor(texture,color);memory.writePointer(pen,0x10,texture);
  let band=Math.imul((i(texture,0x140)+1)|0,10);if(i(texture,0x120)<0)band=(band-10)|0;
  p.setInt32(0x14,band,true);p.setUint8(0x18,Number(i(texture,0x120)>=0));
  if(!byte(ballz.field184,0x8e0+index*20)){p.setInt32(0x30,0,true);return;}
  const raw=world.getNativeBallzPenStackBytes?.(0x50);if(!(raw instanceof Uint8Array)||raw.length!==0x50)fail('getNativeBallzPenStackBytes(0x50)');
  const stack=memory.registerStackStorage(raw),sd=new DataView(raw.buffer,raw.byteOffset,raw.length),points=frame.field544,point=data(points),pointOffset=index*10;
  // Local basis begins native esp+3c minus16 saved registers, at2c.
  for(let j=0;j<9;j++)sd.setInt32(0x2c+j*4,j%4===0?256:0,true);
  // The rotation rows call only pure helpers, so one checked state access
  // serves their reads; it is still made at the first read.
  let stateData;const stateWord=o=>(stateData??=data(state)).getInt32(o,true);
  for(let row=0;row<3;row++){
   let vector=Array.from({length:3},(_,c)=>sd.getInt32(0x2c+row*12+c*4,true));
   vector=rotateNativeAddedOffset(vector,[point.getInt8(pointOffset+6),point.getInt8(pointOffset+7),point.getInt8(pointOffset+8)]);
   const category=i(ballz.field184,0x74+index*4),head=NATIVE_HEAD_FLAGS[category];if(head===undefined)fail('native head category');
   if(head&&(index<ballz.field150||ballz.field9cc[index-ballz.field150]>0))vector=rotateHeadPoint(vector,[stateWord(0x54),stateWord(0x58),stateWord(0x5c)]);
   vector=rotateNativeActorPoint(vector,{yaw:stateWord(0x40),pitch:stateWord(0x48),roll:stateWord(0x44),tilt:stateWord(0x4c)});
   for(let c=0;c<3;c++)sd.setInt32(0x2c+row*12+c*4,vector[c],true);
  }
  const old=0x10f8+index*52,d=data(ballz);
  //4589d0 computes transpose(previous)*current, wrapping each product/sum.
  for(let r=0;r<3;r++)for(let c=0;c<3;c++){
   let sum=0;for(let k=0;k<3;k++)sum=(sum+Math.imul(d.getInt32(old+k*12+r*4,true),sd.getInt32(0x2c+k*12+c*4,true)))|0;
   sd.setInt32(8+r*12+c*4,Math.trunc(sum/256),true);
  }
  const x=sd.getInt32(0x20,true),y=sd.getInt32(0x24,true),z=sd.getInt32(0x28,true);
  const angle=(a,b)=>a===0&&b===0?0:nativeSignedRound(Math.atan2(a,b)*256/(world.global6631a0===undefined?6.283185307179586:world.global6631a0));
  const dx=angle(x,z),base=0x10e8+index*52;d.setInt32(base,dx,true);
  const dy=angle(y,z);d.setInt32(base+4,dy,true);d.setInt32(base+8,(d.getInt32(base+8,true)+dx)|0,true);d.setInt32(base+12,(d.getInt32(base+12,true)+dy)|0,true);
  for(let j=0;j<9;j++)d.setInt32(old+j*4,sd.getInt32(0x2c+j*4,true),true);
  const owner=memory.owner(ballz),relative=bytes(ballz).byteOffset-bytes(owner).byteOffset,view=nativePlainHeapRecord(memory,owner,relative+base+8,8);memory.writePointer(pen,0x30,view);
  memory.releaseStackStorage(stack);
 }
 return {prepare,hostServices:{prepareNativeBallzPen458740:prepare}};
}
