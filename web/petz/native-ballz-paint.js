import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeBallzLineDrawing} from './native-ballz-line-drawing.js';
import {createNativeSurfaceCircle} from './native-surface-circle.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {rotateNativeAddedOffset,rotateHeadPoint,rotateNativeActorPoint} from '../shared/texture-orientation.js';
import {nativeSignedRound} from './color-state.js';

// The paint normal is three doubles at +0/+8/+10. Read them before publishing
// the new radius and its signed x87-rounded offsets in the same record.
export function writeNativePaintOffsets(data,radius,round){
 const x=data.getFloat64(0,true),y=data.getFloat64(8,true),z=data.getFloat64(16,true);
 data.setInt32(0x20,radius,true);
 if(x===0&&y===0&&z===0){
  data.setInt32(0x28,0,true);
  data.setInt32(0x2c,0,true);
  data.setInt32(0x30,0,true);
  return;
 }
 const scale=radius/Math.sqrt(x*x+y*y+z*z);
 data.setInt32(0x28,round(x*scale),true);
 data.setInt32(0x2c,round(y*scale),true);
 data.setInt32(0x30,round(z*scale),true);
}

//458b70..458df5, PaintBall prepare474640..4748c8, placement4748d0..474b30,
//and draw474b30..474b6e. Paint lists traverse backwards and reload their model.
export function createNativeBallzPaint(world){
 let surfaceCircle,lineDrawing;
 const fail=n=>{throw new Error(`Native Ballz paint requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name].call(world,...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const bytes=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)fail('shared storage');return h.bytes(p);};
 const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 const i=(p,o)=>data(p).getInt32(o,true),b=(p,o)=>data(p).getUint8(o),ptr=(p,o)=>nativeRuntimeMemoryFor(p).readPointer(p,o),nil=p=>p===null||p===0;
 const view=(p,o,n,pointers=[])=>{const h=nativeRuntimeMemoryFor(p),owner=h.owner(p),at=bytes(p).byteOffset-owner.byteOffset+o;return nativePlainHeapRecord(h,owner,at,n,pointers);};
 const half=n=>((n-(n>>31))|0)>>1;
 //Inline x87 rounding also preserves FISTP's indefinite DWORD for NaN.
 const round=n=>{if(Number.isNaN(n))return -2147483648;if(n===0)return 0;const t=Math.trunc(n),integer=Number.isFinite(t)&&t>=-2147483648&&t<=2147483647?t:-2147483648;return n>0?(integer+Number(!(n-integer<0.5)))|0:(integer-Number(!(integer-n<0.5)))|0;};
 const move=(rect,x,y)=>{rect.field0=(rect.field0+x)|0;rect.field8=(rect.field8+x)|0;rect.field4=(rect.field4+y)|0;rect.fieldc=(rect.fieldc+y)|0;};
 function prepare(paint,size,point){
  const d=data(paint);
  if(size!==i(paint,0x1c)){
   const diameter=Math.trunc(Math.imul(i(paint,0x18),size)/100)|0;
   d.setInt32(0x24,diameter,true);d.setInt32(0x6c,0,true);d.setInt32(0x70,0,true);d.setInt32(0x74,(diameter+1)|0,true);d.setInt32(0x78,(diameter+1)|0,true);d.setInt32(0x1c,size,true);
   writeNativePaintOffsets(d,half(size),round);
  }
  const heap=nativeRuntimeMemoryFor(paint);heap.writePointer(paint,0x7c,view(paint,0x3c,8));heap.writePointer(paint,0x5c,null);
  point.field0=i(paint,0x28);point.field4=i(paint,0x2c);point.field8=i(paint,0x30);d.setInt32(0x50,i(paint,0x38),true);
  return view(paint,0x4c,64,[0x10,0x30,0x3c]);
 }
 function place(paint,point,parent){
  const d=data(paint),rect=view(paint,0x6c,16);
  if(b(paint,0x44)){
   if(point.field8>=0)return false;
   const halfSize=i(paint,0x20),distance=Math.min(halfSize,(-point.field8)|0);if(halfSize===0)fail('nonzero projected radius');
   const diameter=Math.trunc(Math.imul(i(paint,0x24),distance)/halfSize)|0;if(diameter<=1)return false;
   rect.field0=0;rect.field4=0;rect.field8=(diameter+1)|0;rect.fieldc=(diameter+1)|0;
  }
  const ownX=half((rect.field8+rect.field0)|0),ownY=half((rect.fieldc+rect.field4)|0),centerX=half((parent.field8+parent.field0)|0),centerY=half((parent.fieldc+parent.field4)|0);
  move(rect,(centerX-ownX)|0,(centerY-ownY)|0);
  let x=point.field0,y=point.field4;
  if(point.field8>0){
   if(x===0&&y===0)return false;
   const length=Math.sqrt((Math.imul(x,x)+Math.imul(y,y))|0),radius=(i(paint,0x20)+point.field8)|0;
   y=round(Math.imul(y,radius)/length);x=round(Math.imul(x,radius)/length);
  }
  move(rect,x,y);return true;
 }
 function drawPaint(paint,destination,point,parentPen){
  if(!place(paint,point,view(parentPen,0x20,16)))return;
  const heap=nativeRuntimeMemoryFor(paint);heap.writePointer(paint,0x88,parentPen);
  const pen=view(paint,0x4c,64,[0x10,0x30,0x3c]);
  if(world.drawNativeSurfaceCircle467500===undefined)(surfaceCircle??=createNativeSurfaceCircle(world)).draw(destination,pen);else call('drawNativeSurfaceCircle467500',destination,pen);
  heap.writePointer(paint,0x88,null);
 }
 function draw(actor,ballz,destination,index,parentPen,state,frame){
  const heap=nativeRuntimeMemoryFor(ballz),raw=call('getNativeBallzPaintStackBytes',0x30);if(!(raw instanceof Uint8Array)||raw.length!==0x30)fail('actual48-byte automatic storage');
  return registered(ballz,destination,index,parentPen,state,frame,heap,heap.registerStackStorage(raw));
 }
 // draw after its automatic bytes are registered, and one row of its list;
 // also the checked continuations of the Ballz drawing kernel.
 function registered(ballz,destination,index,parentPen,state,frame,heap,stack){
  const point=createNativeHeapRecordViews(heap,stack).record(0x24,12);
  try{
   const count=i(ballz.field184,0x8e8+index*20),size=(i(parentPen,0x28)-i(parentPen,0x20)-1)|0;
   if(size>=4)for(let row=count-1;row>=0;row--)drawRow(ballz,destination,index,parentPen,state,frame,heap,point,row,size);
   heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 function drawRow(ballz,destination,index,parentPen,state,frame,heap,point,row,size){
    const storage=ptr(ballz.field184,0x8e4+index*20),paint=heap.bytes(storage,row*0x90,0x90),pen=prepare(paint,size,point);
    const p=data(frame.field544),offset=index*10;let vector=rotateNativeAddedOffset([point.field0,point.field4,point.field8],[p.getInt8(offset+6),p.getInt8(offset+7),p.getInt8(offset+8)]);
    point.field0=vector[0];point.field4=vector[1];point.field8=vector[2];
    const category=i(ballz.field184,0x74+index*4),head=NATIVE_HEAD_FLAGS[category];if(head===undefined)fail('native head category');
    if(head&&(index<ballz.field150||ballz.field9cc[index-ballz.field150]>0)){vector=rotateHeadPoint(vector,[i(state,0x54),i(state,0x58),i(state,0x5c)]);point.field0=vector[0];point.field4=vector[1];point.field8=vector[2];}
    vector=rotateNativeActorPoint(vector,{yaw:i(state,0x40),pitch:i(state,0x48),roll:i(state,0x44),tilt:i(state,0x4c)});point.field0=vector[0];point.field4=vector[1];point.field8=vector[2];
    const override=i(paint,0x48);if(override>=0){const color=i(ballz,0x7aec+override*4);if(color>=0)pen.field4=color;}
    let color=pen.field4;const shade=i(ballz,0xa220+index*4);if(color>=10&&color<150){const band=Math.trunc((color-10)/10);color=Math.max(band*10+10,Math.min(band*10+19,(color+shade)|0));}pen.field4=color;
    const textureIndex=i(paint,0x34);
    if(textureIndex>=0){
     const textures=ptr(ballz.field184,0x8cc);
     if(nil(textures)&&textureIndex===0){drawPaint(paint,destination,point,parentPen);return;}
     const texture=ptr(textures,textureIndex*4);
     if(nil(texture)||color<10||color>=150){pen.field10=null;pen.field14=0;pen.flag18=0;}
     else{
      (lineDrawing??=createNativeBallzLineDrawing(world)).recolor(texture,color);pen.field10=texture;
      let band=Math.imul((i(texture,0x140)+1)|0,10);if(i(texture,0x120)<0)band=(band-10)|0;pen.field14=band;pen.flag18=Number(i(texture,0x120)>=0);
      if(!nil(ptr(parentPen,0x30))&&!nil(pen.field30)){const angles=view(pen.field30,0,8),base=0x10e8+index*52;angles.field0=(angles.field0+i(ballz,base))|0;angles.field4=(angles.field4+i(ballz,base+4))|0;}
     }
    }
    drawPaint(paint,destination,point,parentPen);
 }
 return {prepare,place,drawPaint,draw,registered,drawRow,hostServices:{drawNativeBallzPaint458b70:draw}};
}

