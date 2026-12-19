import {createNativeSurfaceLine} from './native-surface-line.js';
import {selectNativePartPalette} from './native-palette-spans.js';
import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeDrawRecordSpan,spanInt,spanSetInt,spanSetByte} from './native-draw-spans.js';
//458e30..458ef4 reverse line-list traversal and45a570..45a93e line pen.
//492360 metadata recoloring is implemented below;4684a0 raster stays explicit.
export function createNativeBallzLineDrawing(world){
 const fail=n=>{throw new Error(`Native Ballz line drawing requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('shared storage');return m.bytes(p);};
 const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 const i=(p,o)=>data(p).getInt32(o,true),w=(p,o)=>data(p).getInt16(o,true),b=(p,o)=>data(p).getUint8(o);
 const ptr=(p,o)=>nativeRuntimeMemoryFor(p).readPointer(p,o),nil=p=>p===null||p===0;
 const shade=(color,value)=>{if(color<10||color>=150)return color;const band=Math.trunc((color-10)/10);return Math.max(band*10+10,Math.min(band*10+19,(color+value)|0));};
 function recolor(texture,color){
  const d=data(texture);if(color<10||color>=150){d.setInt32(0x13c,-1,true);d.setInt32(0x140,-1,true);return;}
  const band=b(texture,0x11c)?Math.trunc((color-10)/10):0;d.setInt32(0x140,band,true);d.setInt32(0x13c,(color-10)%10,true);
 }
 // Checked byte reads through a span made by nativeRuntimeSpan(value): the
 // same freed check and bytes as i/w/b while the heap's methods are its own,
 // value keeps the backing it had and the read is inside value's bytes;
 // otherwise the checked read itself.
 const spanView=value=>nativeRuntimeSpan(value);
 const same=(s,p)=>s!==null&&(!s.backed||p.backing===s.held)&&s.direct();
 const I=(s,p,o)=>o>=0&&o+4<=s?.length&&same(s,p)?(s.access(),s.data.getInt32(s.offset+o,true)):i(p,o);
 const W=(s,p,o)=>o>=0&&o+2<=s?.length&&same(s,p)?(s.access(),s.data.getInt16(s.offset+o,true)):w(p,o);
 const B=(s,p,o)=>o>=0&&o+1<=s?.length&&same(s,p)?(s.access(),s.data.getUint8(s.offset+o)):b(p,o);
 // line after its automatic pen is projected, with the pen written through
 // the validated span K of its 64 automatic bytes (pen at +4, pointer +10).
 function lineSpans(ballz,destination,frame,offset,model,row,first,second,style,memory,stack,pen,K){
  const get=o=>spanInt(K,4+o),put=(o,v)=>spanSetInt(K,4+o,v),flag=v=>spanSetByte(K,0x1c,v),pointer=v=>memory.writePointer(stack,0x14,v);
  put(0,style);put(4,244);put(8,244);put(0xc,0);pointer(null);put(0x14,0);flag(0);
  const finish=()=>memory.releaseStackStorage(stack);
  const base=ballz.field150;
  if((first>=base&&ballz.field9cc[first-base]<=0)||(second>=base&&ballz.field9cc[second-base]<=0)){finish();return;}
  const colors=ballz.field184,C=spanView(colors),F=spanView(frame);
  if(B(C,colors,0x35cc+first)||B(C,colors,0x35cc+second)||W(F,frame,0x144+first*2)<=0||W(F,frame,0x144+second*2)<=0){finish();return;}
  const points=frame.field544,T=spanView(points),x=offset.field0;
  put(0x1c,(x+W(T,points,first*10)-1)|0);const y=offset.field4;put(0x20,(y+W(T,points,first*10+2)-1)|0);
  put(0x24,(x+W(T,points,second*10)-1)|0);put(0x28,(y+W(T,points,second*10+2)-1)|0);
  if(get(0x1c)===get(0x24)&&get(0x20)===get(0x28)){finish();return;}
  const diameter1=Math.min(W(F,frame,0x144+first*2)*2-1,127),diameter2=Math.min(W(F,frame,0x144+second*2)*2-1,127);
  const M=spanView(model),width1=Math.trunc(Math.imul(I(M,model,row+0xc),diameter1)/100),width2=Math.trunc(Math.imul(I(M,model,row+0x10),diameter2)/100);
  if(width1<1&&width2<1){finish();return;}
  put(0x2c,Math.max(width1,1));put(0x30,Math.max(width2,1));
  put(4,I(M,model,row+0x14));put(8,I(M,model,row+0x18));put(0x34,I(M,model,row+0x1c));put(0x38,I(M,model,row+0x20));
  const color=get(4),average=()=>Math.trunc(((ballz.fielda220[second]+ballz.fielda220[first])|0)/2),Z=spanView(ballz);
  if(color>=0&&!B(Z,ballz,0x78e9+first)&&!B(Z,ballz,0x78e9+second))put(4,shade(color,average()));
  else{
   const selected=color===-1?first:second;put(4,shade(I(C,colors,0xd7d4+selected*4),average()));
   const texture=ptr(ballz.field10dc,selected*4);
   if(!nil(texture)&&get(4)>=10&&get(4)<150){
    if(world.recolorNativeBallzLineTexture492360===undefined)recolor(texture,get(4));else call('recolorNativeBallzLineTexture492360',texture,get(4));pointer(texture);
    const X=spanView(texture);let value=Math.imul((I(X,texture,0x140)+1)|0,10);if(I(X,texture,0x120)<0)value=(value-10)|0;
    put(0x14,value);flag(Number(I(X,texture,0x120)>=0));
   }else{pointer(null);put(0x14,0);flag(0);}
  }
  put(0xc,I(M,model,row+8));if(b(call('getShell'),4))pointer(null);
  if(world.drawNativeSurfaceLine4684a0===undefined)createNativeSurfaceLine(world).draw(destination,pen);else call('drawNativeSurfaceLine4684a0',destination,pen);finish();
 }
 function line(actor,ballz,destination,state,frame,index,offset){
  const model=ballz.field184,row=index*40+0x37d4,first=i(model,row),second=i(model,row+4),style=i(model,0x3228);
  const memory=nativeRuntimeMemoryFor(ballz),raw=call('getNativeBallzLineDrawingStackBytes',0x40);
  if(!(raw instanceof Uint8Array)||raw.length!==0x40)fail('explicit64-byte stack');
  return registered(ballz,destination,frame,offset,model,row,first,second,style,memory,memory.registerStackStorage(raw));
 }
 // line after its automatic bytes are registered; also the checked
 // continuation of the Ballz drawing kernel (native-ballz-draw-kernel.js).
 function registered(ballz,destination,frame,offset,model,row,first,second,style,memory,stack){
  const views=createNativeHeapRecordViews(memory,stack);views.pointers.add(0x14);
  const pen=views.record(4,0x3c,{bytes:[0x18]}),K=nativeDrawRecordSpan(stack,0x40);
  if(K)return lineSpans(ballz,destination,frame,offset,model,row,first,second,style,memory,stack,pen,K);
  pen.field0=style;pen.field4=244;pen.field8=244;pen.fieldc=0;pen.field10=null;pen.field14=0;pen.flag18=0;
  const finish=()=>memory.releaseStackStorage(stack);
  const base=ballz.field150;
  if((first>=base&&ballz.field9cc[first-base]<=0)||(second>=base&&ballz.field9cc[second-base]<=0)){finish();return;}
  const colors=ballz.field184;
  if(b(colors,0x35cc+first)||b(colors,0x35cc+second)||w(frame,0x144+first*2)<=0||w(frame,0x144+second*2)<=0){finish();return;}
  const points=frame.field544,x=offset.field0;
  pen.field1c=(x+w(points,first*10)-1)|0;const y=offset.field4;pen.field20=(y+w(points,first*10+2)-1)|0;
  pen.field24=(x+w(points,second*10)-1)|0;pen.field28=(y+w(points,second*10+2)-1)|0;
  if(pen.field1c===pen.field24&&pen.field20===pen.field28){finish();return;}
  const diameter1=Math.min(w(frame,0x144+first*2)*2-1,127),diameter2=Math.min(w(frame,0x144+second*2)*2-1,127);
  const width1=Math.trunc(Math.imul(i(model,row+0xc),diameter1)/100),width2=Math.trunc(Math.imul(i(model,row+0x10),diameter2)/100);
  if(width1<1&&width2<1){finish();return;}
  pen.field2c=Math.max(width1,1);pen.field30=Math.max(width2,1);
  pen.field4=i(model,row+0x14);pen.field8=i(model,row+0x18);pen.field34=i(model,row+0x1c);pen.field38=i(model,row+0x20);
  const color=pen.field4,average=()=>Math.trunc(((ballz.fielda220[second]+ballz.fielda220[first])|0)/2);
  if(color>=0&&!b(ballz,0x78e9+first)&&!b(ballz,0x78e9+second))pen.field4=shade(color,average());
  else{
   const selected=color===-1?first:second;pen.field4=shade(i(colors,0xd7d4+selected*4),average());
   const texture=ptr(ballz.field10dc,selected*4);
   if(!nil(texture)&&pen.field4>=10&&pen.field4<150){
    if(world.recolorNativeBallzLineTexture492360===undefined)recolor(texture,pen.field4);else call('recolorNativeBallzLineTexture492360',texture,pen.field4);pen.field10=texture;
    let value=Math.imul((i(texture,0x140)+1)|0,10);if(i(texture,0x120)<0)value=(value-10)|0;
    pen.field14=value;pen.flag18=Number(i(texture,0x120)>=0);
   }else{pen.field10=null;pen.field14=0;pen.flag18=0;}
  }
  pen.fieldc=i(model,row+8);if(b(call('getShell'),4))pen.field10=null;
  if(world.drawNativeSurfaceLine4684a0===undefined)createNativeSurfaceLine(world).draw(destination,pen);else call('drawNativeSurfaceLine4684a0',destination,pen);finish();
 }
 function lines(actor,ballz,destination,state,frame,flags,index,offset){
  if(b(call('getShell'),5)||b(ballz,0x9c8))return;
  const list=index*40+0x87d4;let cursor=i(ballz.field184,list)-1;
  for(;cursor>=0;cursor--){
   const model=ballz.field184,id=b(model,list+4+cursor),row=id*40+0x37d4;
   if(b(flags,id))continue;
   if(b(model,row+0x24)&&(!b(ballz,0x9014+i(model,row))||!b(ballz,0x9014+i(model,row+4))))continue;
   const parts=world.nativePetPalettes?.parts;
   if(parts)selectNativePartPalette(world,parts,parts.lines[id]);
   line(actor,ballz,destination,state,frame,id,offset);
   if(parts)selectNativePartPalette(world,parts,parts.balls[index]);
   data(flags).setUint8(id,1);
  }
 }
 return {line,lines,recolor,registered,hostServices:{drawNativeBallzLines458e30:lines}};
}



