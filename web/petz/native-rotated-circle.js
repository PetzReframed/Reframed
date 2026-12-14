import {nativeDrawSurfaceSlot} from './native-draw-spans.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from './native-actor-storage.js';
import {fillNativePaletteSpan,nativeColorTableByte} from './native-palette-spans.js';

//4651e0..465762, 1410 bytes. Flat BGR pixels only: this material never
//locks pen.texture. Circle widths/deltas are borrowed from screen initialization.
//4672c0 initializes6655f8 from the double6.283185307179586 at5aa340.
export function createNativeRotatedCircle(world){
 const fail=n=>{throw new Error(`Native rotated circle requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))fail('byte storage');return b;};
 const tableViews=new WeakMap();
 function data(p){
  const b=bytes(p),buffer=b.buffer,offset=b.byteOffset,length=b.length;
  // Keep the table lookup and its lifetime check live. Only the private
  // read view is reusable; variable-length storage takes a fresh extent.
  if(!length||buffer.resizable||buffer.growable)return new DataView(buffer,offset,length);
  let view=tableViews.get(b);
  if(!view||view.buffer!==buffer||view.byteOffset!==offset||view.byteLength!==length){
   view=new DataView(buffer,offset,length);tableViews.set(b,view);
  }
  return view;
 }
 const record=(p,n,pointers=[])=>{const h=nativeRuntimeMemoryFor(p);if(!h)fail('shared storage');const owner=h.owner(p),offset=h.bytes(p).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,n,pointers);};
 const global=(n,service)=>world[n]===undefined?call(service):world[n];
 const fallback=(surface,table,slot)=>call('invokeNativeRotatedCircleVirtual',surface,table,slot);
 const virtual=(surface,slot)=>nativeDrawSurfaceSlot(surface,slot,record,fallback);
 const angle=n=>{n|=0;if(n< -128)n=(n+((((127-n)|0)>>>8)<<8))|0;if(n>128)n=(n+(-(((n+127)|0)>>>8)<<8))|0;return n;};
 const round=n=>{if(!Number.isFinite(n)||n< -2147483648||n>2147483647)fail('finite native signed rounding');return n<0?-Math.floor(-n+.5):Math.floor(n+.5);};
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface),s=record(surface,0xac),p=record(pen,64);
  const size=(((p.field28-p.field20)|0)-1)|0,initial=p.field4,mapped=initial===255?244:initial===0?245:initial===8?7:initial===9?248:initial;
  const color=nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),mapped);
  const firstStride=virtual(surface,0x10);
  let rowBase=Math.imul((Math.imul((s.field18-p.field24-s.field10-size)|0,Math.trunc(firstStride/3))+s.fieldc+p.field20)|0,3);
  const pixels=bytes(virtual(surface,4));let destination=rowBase;
  const product=Math.imul(size-1,size),index=((product-(product>>31))|0)>>1;
  const widths=data(global('global663530','getNativeCircleWidths'));
  const deltas=data(record(heap.bytes(surface,0x2c+Math.imul(p.fieldc,12),12),12,[0]).field0);
  const stride=virtual(surface,0x10),height=(p.field38-1)|0;
  if(height<1)return false;
  const rotation=p.field34,magnitude=Math.abs(rotation);let row=0;
  function advance(){destination=(destination+Math.imul(deltas.getInt16((index+row)*2,true),3))|0;}
  function fill(at,count){if(count<=0)return;fillNativePaletteSpan(pixels,bytes(global('global662cd8','getNativeBitmapDibPalette')),at,count,color);}
  if(magnitude<3||height>=size){for(;row<height;row++){advance();fill(destination,widths.getUint8(index+row));}return true;}
  if(magnitude>125){for(;row<size-height;row++)advance();for(;row<size;row++){advance();fill(destination,widths.getUint8(index+row));}return true;}
  const radians=angle((rotation+64)|0)*(world.global6655f8??6.283185307179586)*.00390625,slope=-Math.tan(radians),center=size*.5,distance=center-height;
  let intersection=center-Math.cos(radians)*distance+(Math.sin(radians)*distance-center)*slope;
  for(;row<size;row++){
   advance();const cut=round(intersection),width=widths.getUint8(index+row);
   if(rotation>0&&rotation<=128){
    if(cut<=size){if(cut<0)fill(destination,width);else{const cutPointer=(rowBase+Math.imul(cut,3))|0;if((cutPointer>>>0)>(destination>>>0))fill(cutPointer,(width-Math.trunc(((cutPointer-destination)|0)/3))|0);else fill(destination,width);}}
   }else if(cut>=0){
    if(cut>size)fill(destination,width);else fill(destination,Math.min(width,(cut-Math.trunc(((destination-rowBase)|0)/3))|0));
   }
   rowBase=(rowBase+stride)|0;intersection+=slope;
  }
  return true;
 }
 return {draw,hostServices:{drawNativeRotatedCircle4651e0:draw}};
}
