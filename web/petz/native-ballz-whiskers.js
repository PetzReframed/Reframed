import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {nativeSignedRound as round} from './color-state.js';
import {drawNativeBgrEdge,fillNativePaletteSpan} from './native-palette-spans.js';
const scalarPointers=Object.freeze([]),surfacePointers=Object.freeze([0,0x94]);
//458f00..458fc9,467e50..468006,467bf0..467e4e.
export function createNativeBallzWhiskers(world){
 const fail=n=>{throw new Error(`Native Ballz whiskers requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))fail('byte storage');return b;};
 // A byte view's DataView is the one nativeByteDataView keeps for it (the same bytes).
 const data=p=>nativeByteDataView(bytes(p));
 const i=(p,o)=>data(p).getInt32(o,true),w=(p,o)=>data(p).getInt16(o,true);
 const record=(p,n,ptrs=scalarPointers)=>{const h=nativeRuntimeMemoryFor(p);if(!h)fail('shared storage');const owner=h.owner(p),at=h.bytes(p).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,at,n,ptrs);};
 const virtual=(surface,slot)=>{const s=record(surface,0xa0,surfacePointers),table=s.field0;if(table?.address===0x5aa34c){if(slot===8)return;if(slot===4)return s.field94;if(slot===0x10)return s.field1c;}return call('invokeNativeWhiskerSurfaceVirtual',surface,table,slot);};
 function raster(surface,first,second,color){
  const s=record(surface,0x20);let x=first.field0,y=first.field4,endX=second.field0,endY=second.field4;
  const left=(-s.fieldc)|0,right=(s.field14-s.fieldc)|0,top=(-s.field10)|0,bottom=(s.field18-s.field10)|0;
  if(x<left||x>=right||y<top||y>=bottom||endX<left||endX>=right||endY<top||endY>=bottom)return;
  const height=s.field18;x=(x+s.fieldc)|0;y=(height-((y+s.field10)|0)-1)|0;endX=(endX+s.fieldc)|0;endY=(height-((endY+s.field10)|0)-1)|0;
  const pixels=bytes(virtual(surface,4)),stride=virtual(surface,0x10),dx=(endX-x)|0,dy=(endY-y)|0,ax=(Math.abs(dx)*2)|0,ay=(Math.abs(dy)*2)|0,sx=dx>=0?1:-1,sy=dy>=0?1:-1;
  // The pixel loop makes no calls, so one palette acquisition serves the line.
  const palette=bytes(world.global662cd8===undefined?call('getNativeBitmapDibPalette'):world.global662cd8);
  // Only sample the colour once when no pixel can change it. Prove the
  // bounding rectangle fits before replacing the wrapped signed products;
  // keep the original byte-at-a-time failure path for incomplete surfaces.
  if(typeof color==='number'&&Number.isInteger(stride)&&stride>0&&stride<=0x7fffffff&&
     x>=0&&endX>=0&&y>=0&&endY>=0&&Math.abs(dx)<=0x1fffffff&&Math.abs(dy)<=0x1fffffff&&
     ArrayBuffer.isView(pixels)&&Object.getPrototypeOf(pixels)===Uint8Array.prototype&&
     ArrayBuffer.isView(palette)&&Object.getPrototypeOf(palette)===Uint8Array.prototype&&
     !Object.hasOwn(pixels,'length')&&!Object.hasOwn(pixels,'buffer')&&
     !Object.hasOwn(palette,'length')&&!Object.hasOwn(palette,'buffer')&&
     pixels.buffer instanceof ArrayBuffer&&palette.buffer instanceof ArrayBuffer&&pixels.buffer!==palette.buffer){
   const last=Math.max(y,endY)*stride+Math.max(x,endX)*3,entry=(color&255)*4;
   if(last<=0x7fffffff&&last+3<=pixels.length&&entry+3<=palette.length){
    drawNativeBgrEdge(pixels,y*stride+x*3,sy*stride,sx*3,ax,ay,palette[entry],palette[entry+1],palette[entry+2]);
    virtual(surface,8);return;
   }
  }
  const paint=()=>fillNativePaletteSpan(pixels,palette,(Math.imul(y,stride)+Math.imul(x,3))|0,1,color);
  if(ax>ay){let error=(ay-(ax>>1))|0;for(;;){paint();if(x===endX)break;if(error>=0){y=(y+sy)|0;error=(error-ax)|0;}x=(x+sx)|0;error=(error+ay)|0;}}
  else{let error=(ax-(ay>>1))|0;for(;;){paint();if(y===endY)break;if(error>=0){x=(x+sx)|0;error=(error-ay)|0;}y=(y+sy)|0;error=(error+ax)|0;}}
  virtual(surface,8);
 }
 function line(surface,line){
  const heap=nativeRuntimeMemoryFor(surface),raw=call('getNativeWhiskerLineStackBytes',0x14);if(!(raw instanceof Uint8Array)||raw.length!==0x14)fail('actual20-byte automatic storage');
  return lineRegistered(surface,line,heap,heap.registerStackStorage(raw));
 }
 // line after its automatic bytes are registered. The Ballz drawing kernel
 // (native-ballz-draw-kernel.js) also continues here as its checked code.
 function lineRegistered(surface,line,heap,stack){
  const v=createNativeHeapRecordViews(heap,stack),second=v.record(4,8),first=v.record(12,8);
  second.field0=line.fieldc;second.field4=line.field10;first.field0=line.field4;first.field4=line.field8;
  if(first.field0===second.field0&&first.field4===second.field4){heap.releaseStackStorage(stack);return;}
  if(line.field0%6===0){const sample=call('nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)fail('CRT rand sample');const jitter=((sample>>2)%6)-3,dx=(first.field0-second.field0)|0,dy=(second.field4-first.field4)|0,denominator=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0),offsetY=round(Math.imul(dx,jitter)/denominator),offsetX=round(Math.imul(dy,jitter)/denominator);second.field0=(second.field0+offsetX)|0;second.field4=(second.field4+offsetY)|0;}
  if(world.drawNativeWhiskerRaster467bf0===undefined)raster(surface,first,second,line.field14);else call('drawNativeWhiskerRaster467bf0',surface,first,second,line.field14);
  heap.releaseStackStorage(stack);
 }
 function draw(actor,ballz,destination,state,frame,index,offset){
  const heap=nativeRuntimeMemoryFor(ballz),raw=call('getNativeBallzWhiskersStackBytes',0x18);if(!(raw instanceof Uint8Array)||raw.length!==0x18)fail('actual24-byte automatic storage');
  return registered(ballz,destination,state,frame,index,offset,heap,heap.registerStackStorage(raw));
 }
 // draw after its automatic bytes are registered. The Ballz drawing kernel
 // also continues here as its checked code.
 function registered(ballz,destination,state,frame,index,offset,heap,stack){
  const pen=createNativeHeapRecordViews(heap,stack).record(0,24);pen.field0=i(state,4);pen.field4=(w(frame.field544,index*10)+offset.field0)|0;pen.field8=(w(frame.field544,index*10+2)+offset.field4)|0;
  for(let cursor=i(ballz.field184,0x100d4+index*12)-1;cursor>=0;cursor--){const model=ballz.field184,id=data(model).getUint8(0x100d8+index*12+cursor),row=0x10014+id*12;const target=i(model,row+4);pen.fieldc=(w(frame.field544,target*10)+offset.field0)|0;pen.field10=(w(frame.field544,i(model,row+4)*10+2)+offset.field4)|0;pen.field14=i(model,row+8);if(world.drawNativeWhiskerLine467e50===undefined)line(destination,pen);else call('drawNativeWhiskerLine467e50',destination,pen);}
  heap.releaseStackStorage(stack);
 }
 return {draw,registered,line,lineRegistered,raster,hostServices:{drawNativeBallzWhiskers458f00:draw}};
}

