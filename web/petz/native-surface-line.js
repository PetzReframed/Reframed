import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {NativeRuntimeView,nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeLineScanlines} from './native-line-scanlines.js';
import {nativeSignedRound} from './color-state.js';
import {fillNativePaletteSpan,copyNativeTextureSpan,nativeColorTableByte} from './native-palette-spans.js';
import {nativeDrawRecordSpan,spanInt,spanByte,spanSetInt,spanPointer} from './native-draw-spans.js';
//4684a0..469261: four-corner clipped24-bit line fill, texture rows and outlines.
//Known surface storage is live; texture calls retain the captured native table.
// Polygon corner fields: x at +0,+8,+10,+18 and y at +4,+c,+14,+1c.
const CORNER_X=['field0','field8','field10','field18'],CORNER_Y=['field4','fieldc','field14','field1c'];
const CX=[0,8,0x10,0x18],CY=[4,0xc,0x14,0x1c],FIELD={0:'field0',4:'field4',8:'field8',0xc:'fieldc'};
const PTR_NONE=Object.freeze([]),PTR_10=Object.freeze([0x10]),PTR_SURFACE=Object.freeze([0,0x94]);
const surfaceSpan=receiver=>nativeDrawRecordSpan(receiver,0xa0);
// A line uses its destination and optionally one texture. A virtual may
// replace the pen's texture mid-draw, so retain additional receivers on demand.
function lineReceiverLookup(surface,project){
 let destination,texture,textureValue,others;
 return receiver=>{
  if(receiver===surface){
   if(destination===undefined)destination=project(receiver);
   return destination;
  }
  if(textureValue===undefined){textureValue=project(receiver);texture=receiver;}
  if(receiver===texture)return textureValue;
  others??=new Map();
  if(!others.has(receiver))others.set(receiver,project(receiver));
  return others.get(receiver);
 };
}
export function createNativeSurfaceLine(world){
 const fail=n=>{throw new Error(`Native surface line requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const m=nativeRuntimeMemoryFor(p);if(m)return m.bytes(p);if(p instanceof Uint8Array)return p;fail('explicit byte storage');};
 const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 const record=(p,n,pointers=PTR_NONE)=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('shared receiver');const owner=m.owner(p),offset=m.bytes(p).byteOffset-m.bytes(owner).byteOffset;return nativePlainHeapRecord(m,owner,offset,n,pointers);};
 const surfaceRecord=receiver=>record(receiver,0xa0,PTR_SURFACE);
 const nil=p=>p===null||p===0;
 let textureSurfaces;
 // s is the receiver's 0xa0 projection; its table and fields are read live.
 function dispatch(s,receiver,slot,...args){const table=s.field0;
  if(table?.address===0x5aa34c){if(slot===0x10)return s.field1c;if(slot===4)return s.field94;if(slot===8)return;if(slot===0xc){const out=args[0];out.field0=0;out.field4=0;out.field8=s.field14;out.fieldc=s.field18;return out;}}
  if(table?.address===0x5ab550)return world.invokeNativeTextureSurfaceVirtual===undefined?(textureSurfaces??=createNativeTextureSurfaceVirtuals(world)).invoke(receiver,table,slot,...args):call('invokeNativeTextureSurfaceVirtual',receiver,table,slot,...args);
  return call('invokeNativeSurfaceLineVirtual',receiver,table,slot,...args);
 }
 const scan=createNativeLineScanlines(world),global=(name,service)=>world[name]===undefined?call(service):world[name];
 const mapColor=color=>{const index=color===255?244:color===0?245:color===8?7:color===9?248:color;return nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),index);};
 // draw's body over validated spans of the surface (0x1c), pen (0x3c, pointer
 // +10) and its automatic bytes Q (polygon at +34, outputs at +74/+84): the
 // same reads, calls and writes in the same order. Each receiver's 0xa0
 // projection becomes a span at its first virtual call; known surface and
 // texture +c/+10 virtuals read it directly, other virtuals are the same calls
 // with record arguments. A +c result is returned as a field reader.
 function drawSpans(surface,pen,memory,stack,views,checkedBase,S,P,Q){
  const finish=()=>memory.releaseStackStorage(stack);
  const pi=o=>spanInt(P,o),qi=o=>spanInt(Q,0x34+o),qs=(o,v)=>spanSetInt(Q,0x34+o,v),si=o=>spanInt(S,o);
  const stackRecord=(offset,length)=>(views??=createNativeHeapRecordViews(memory,stack,checkedBase)).record(offset,length);
  const spanFor=lineReceiverLookup(surface,surfaceSpan);
  let recordFor;
  const virtual=(receiver,slot,at)=>{
   const R=spanFor(receiver);
   // Keep checked stack projections and an overridden bindView observable.
   const checkedOut=slot===0xc&&(views||memory.bindView!==checkedBase.bindView)?stackRecord(at,16):null;
   if(!R){
    const out=slot===0xc?(checkedOut??stackRecord(at,16)):null;
    recordFor??=lineReceiverLookup(surface,surfaceRecord);
    const s=recordFor(receiver);
    if(!out)return dispatch(s,receiver,slot);
    const value=dispatch(s,receiver,slot,out);return o=>value[FIELD[o]];
   }
   const table=spanPointer(R,0);
   if(table?.address===0x5aa34c){
    if(slot===0x10)return spanInt(R,0x1c);if(slot===4)return spanPointer(R,0x94);if(slot===8)return;
    if(slot===0xc){spanSetInt(Q,at,0);spanSetInt(Q,at+4,0);spanSetInt(Q,at+8,spanInt(R,0x14));spanSetInt(Q,at+12,spanInt(R,0x18));return o=>spanInt(Q,at+o);}
   }
   let method='invokeNativeSurfaceLineVirtual';
   if(table?.address===0x5ab550){
    method='invokeNativeTextureSurfaceVirtual';
    if(world.invokeNativeTextureSurfaceVirtual===undefined){
     if((slot===0xc||slot===0x10)&&R.length>=24){
      R.access();const d=R.data,base=R.offset;
      if(slot===0x10)return d.getInt32(base+20,true);
      spanSetInt(Q,at,d.getInt32(base+4,true));spanSetInt(Q,at+4,d.getInt32(base+8,true));spanSetInt(Q,at+8,d.getInt32(base+12,true));spanSetInt(Q,at+12,d.getInt32(base+16,true));return o=>spanInt(Q,at+o);
     }
     textureSurfaces??=createNativeTextureSurfaceVirtuals(world);
     if(slot!==0xc)return textureSurfaces.invoke(receiver,table,slot);
     const value=textureSurfaces.invoke(receiver,table,slot,checkedOut??stackRecord(at,16));return o=>value[FIELD[o]];
    }
   }
   if(slot!==0xc)return call(method,receiver,table,slot);
   const value=call(method,receiver,table,slot,checkedOut??stackRecord(at,16));return o=>value[FIELD[o]];
  };
  spanSetInt(P,0xc,Math.max(0,Math.min(7,pi(0xc))));
  qs(0,pi(0x1c));qs(8,pi(0x1c));qs(4,pi(0x20));qs(0xc,pi(0x20));qs(0x10,pi(0x24));qs(0x18,pi(0x24));qs(0x14,pi(0x28));qs(0x1c,pi(0x28));
  qs(0x20,0);qs(0x24,0);qs(0x28,0);qs(0x2c,0);qs(0x30,pi(0xc));
  const dx=(pi(0x1c)-pi(0x24))|0,dy=(pi(0x28)-pi(0x20))|0,length=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
  const ax=nativeSignedRound(Math.imul((pi(0x2c)-1)|0,dx)/length),ay=nativeSignedRound(Math.imul((pi(0x2c)-1)|0,dy)/length);
  qs(0,(qi(0)-ay)|0);qs(4,(qi(4)-ax)|0);qs(8,(qi(8)+ay)|0);qs(0xc,(qi(0xc)+ax)|0);
  const bx=nativeSignedRound(Math.imul((pi(0x30)-1)|0,dx)/length),by=nativeSignedRound(Math.imul((pi(0x30)-1)|0,dy)/length);
  qs(0x10,(qi(0x10)+by)|0);qs(0x14,(qi(0x14)+bx)|0);qs(0x18,(qi(0x18)-by)|0);qs(0x1c,(qi(0x1c)-bx)|0);
  const width=(si(0x14)-si(0xc))|0,left=(Math.trunc(pi(0xc)/2)-si(0xc))|0,bottom=(si(0x18)-si(0x10)-1)|0,top=(-si(0x10))|0;
  for(let j=0;j<4;j++){const x=CX[j],y=CY[j],right=(Math.trunc(pi(0xc)/2)-pi(0xc)+width-1)|0;qs(x,Math.max(left,Math.min(right,qi(x))));qs(y,Math.max(top,Math.min(bottom,qi(y))));}
  if(!scan.boundsAt(Q,0x34)){finish();return;}
  const type=pi(0);if(type!==0){if(type===1||type===2)call('drawNativeSurfacePolygon43f670',surface,stackRecord(0x34,0x34),type===2?-1:pi(4),type===2?244:pi(8));finish();return;}
  for(let j=0;j<4;j++){const x=CX[j],y=CY[j];qs(x,(qi(x)-qi(0x20))|0);qs(y,(qi(y)-qi(0x24))|0);}
  if(!nil(spanPointer(P,0x10))){
   const width=qi(0x28),r=virtual(spanPointer(P,0x10),0xc,0x74);
   if(width>((r(8)-r(0))|0)){finish();return;} //4098f0 diagnostic is a bare RET.
   const height=qi(0x2c),r2=virtual(spanPointer(P,0x10),0xc,0x74);
   if(height>((r2(0xc)-r2(4))|0)){finish();return;}
  }
  scan.rasterAt(Q,0x34);
  let stride=virtual(surface,0x10),destination=(Math.imul((si(0x18)-si(0x10)-qi(0x2c)-qi(0x24))|0,stride)+Math.imul((qi(0x20)+si(0xc))|0,3))|0;
  const pixels=bytes(virtual(surface,4)),fill=mapColor(pi(4)),leftColor=pi(8)<0?fill:mapColor(pi(8)),rightColor=pi(0x34)<0?fill:mapColor(pi(0x34));
  stride=virtual(surface,0x10);const rows=data(global('global663488','getNativeLineScanlines')),height=qi(0x2c);
  let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
  let texture=null,textureStride=0,source=0;const owner=spanPointer(P,0x10);
  if(!nil(owner)){
   const width=qi(0x28);texture=bytes(virtual(owner,4));textureStride=virtual(owner,0x10);
   let r=virtual(owner,0xc,0x74),x=Math.trunc((((r(8)-r(0))|0)-width|0)/2);
   r=virtual(owner,0xc,0x84);const y=Math.trunc((((r(0xc)-r(4))|0)-height|0)/2);
   source=(Math.imul(virtual(owner,0x10),y)+x)|0;
  }
  const mode=pi(0x38);
  if(mode===-1||mode===0||mode===1){
   for(let row=height-1;row>=0;row--){const start=rows.getInt32(row*8,true),end=rows.getInt32(row*8+4,true),count=(end-start+1)|0;
    const selective=spanByte(P,0x18)!==0,shift=pi(0x14),colors=palette();
    let first=start,last=end;
    if(mode===0&&start<=end){if(count<=2){fillNativePaletteSpan(pixels,colors,destination+start*3,end-start+1,leftColor);first=end+1;}else{fillNativePaletteSpan(pixels,colors,destination+start*3,1,leftColor);first=start+1;last=end-1;}}
    if(texture)copyNativeTextureSpan(pixels,colors,destination+first*3,texture,source+first,last-first+1,selective,shift);
    else fillNativePaletteSpan(pixels,colors,destination+first*3,last-first+1,fill);
    if(mode===0&&count>2&&start<=end)fillNativePaletteSpan(pixels,colors,destination+end*3,1,rightColor);
    source=(source+textureStride)|0;destination=(destination+stride)|0;
   }
  }
  if(texture)virtual(spanPointer(P,0x10),8);
  if(pi(0x38)===1){
   for(let j=0;j<4;j++){const x=CX[j],y=CY[j];qs(x,(qi(x)+si(0xc)+qi(0x20))|0);qs(y,(si(0x18)-((qi(y)+si(0x10)+qi(0x24))|0)-1)|0);}
   function edge(a,b,color){const pixels=bytes(virtual(surface,4)),stride=virtual(surface,0x10),palette=bytes(global('global662cd8','getNativeBitmapDibPalette'));let x=qi(CX[a]),y=qi(CY[a]);const tx=qi(CX[b]),ty=qi(CY[b]),dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;
    const put=()=>fillNativePaletteSpan(pixels,palette,Math.imul(y,stride)+Math.imul(x,3),1,color);put();
    if(dx>dy){let e=dy-dx/2;while(x!==tx){if(e>=0){y+=sy;e-=dx;}x+=sx;e+=dy;put();}}else{let e=dx-dy/2;while(y!==ty){if(e>=0){x+=sx;e-=dy;}y+=sy;e+=dx;put();}}
   }
   edge(0,3,leftColor);edge(1,2,rightColor);
  }
  virtual(surface,8);finish();
 }
 function draw(surface,pen){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('shared surface');const raw=call('getNativeSurfaceLineStackBytes',0x94);if(!(raw instanceof Uint8Array)||raw.length!==0x94)fail('explicit148-byte stack');
  return registered(surface,pen,memory,memory.registerStackStorage(raw));
 }
 // draw after its automatic bytes are registered; also the checked
 // continuation of the Ballz drawing kernel (native-ballz-draw-kernel.js).
 function registered(surface,pen,memory,stack){
  // Validate the stack before the surface and pen. For an ordinary fixed
  // stack the span covers its bytes; only a record-taking call needs views.
  const checkedBase=NativeRuntimeView.base(memory,stack);
  const ordinaryStack=checkedBase?.fixed&&Object.getPrototypeOf(stack)===Uint8Array.prototype
   &&!Object.hasOwn(stack,'buffer')&&stack.buffer instanceof ArrayBuffer;
  let views=ordinaryStack?null:createNativeHeapRecordViews(memory,stack,checkedBase);
  const S=nativeDrawRecordSpan(surface,0x1c),P=nativeDrawRecordSpan(pen,0x3c),Q=nativeDrawRecordSpan(stack,0x94);
  if(S&&P&&Q)return drawSpans(surface,pen,memory,stack,views,checkedBase,S,P,Q);
  views??=createNativeHeapRecordViews(memory,stack,checkedBase);
  const polygon=views.record(0x34,0x34),out=views.record(0x74,16),out2=views.record(0x84,16),s=record(surface,0x1c),p=record(pen,0x3c,PTR_10);
  const finish=()=>memory.releaseStackStorage(stack);
  // One projection per receiver for this draw; plain projections are reused
  // while their layout is unchanged, and nothing here reshapes a receiver.
  const recordFor=lineReceiverLookup(surface,surfaceRecord);
  const virtual=(receiver,slot,...args)=>dispatch(recordFor(receiver),receiver,slot,...args);
  p.fieldc=Math.max(0,Math.min(7,p.fieldc));
  polygon.field0=p.field1c;polygon.field8=p.field1c;polygon.field4=p.field20;polygon.fieldc=p.field20;polygon.field10=p.field24;polygon.field18=p.field24;polygon.field14=p.field28;polygon.field1c=p.field28;
  polygon.field20=0;polygon.field24=0;polygon.field28=0;polygon.field2c=0;polygon.field30=p.fieldc;
  const dx=(p.field1c-p.field24)|0,dy=(p.field28-p.field20)|0,length=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
  const ax=nativeSignedRound(Math.imul((p.field2c-1)|0,dx)/length),ay=nativeSignedRound(Math.imul((p.field2c-1)|0,dy)/length);
  polygon.field0=(polygon.field0-ay)|0;polygon.field4=(polygon.field4-ax)|0;polygon.field8=(polygon.field8+ay)|0;polygon.fieldc=(polygon.fieldc+ax)|0;
  const bx=nativeSignedRound(Math.imul((p.field30-1)|0,dx)/length),by=nativeSignedRound(Math.imul((p.field30-1)|0,dy)/length);
  polygon.field10=(polygon.field10+by)|0;polygon.field14=(polygon.field14+bx)|0;polygon.field18=(polygon.field18-by)|0;polygon.field1c=(polygon.field1c-bx)|0;
  const width=(s.field14-s.fieldc)|0,left=(Math.trunc(p.fieldc/2)-s.fieldc)|0,bottom=(s.field18-s.field10-1)|0,top=(-s.field10)|0;
  for(let j=0;j<4;j++){const x=CORNER_X[j],y=CORNER_Y[j],right=(Math.trunc(p.fieldc/2)-p.fieldc+width-1)|0;polygon[x]=Math.max(left,Math.min(right,polygon[x]));polygon[y]=Math.max(top,Math.min(bottom,polygon[y]));}
  if(!scan.bounds(polygon)){finish();return;}
  const type=p.field0;if(type!==0){if(type===1||type===2)call('drawNativeSurfacePolygon43f670',surface,polygon,type===2?-1:p.field4,type===2?244:p.field8);finish();return;}
  for(let j=0;j<4;j++){const x=CORNER_X[j],y=CORNER_Y[j];polygon[x]=(polygon[x]-polygon.field20)|0;polygon[y]=(polygon[y]-polygon.field24)|0;}
  if(!nil(p.field10)){
   const width=polygon.field28,r=virtual(p.field10,0xc,out);
   if(width>((r.field8-r.field0)|0)){finish();return;} //4098f0 diagnostic is a bare RET.
   const height=polygon.field2c,r2=virtual(p.field10,0xc,out);
   if(height>((r2.fieldc-r2.field4)|0)){finish();return;}
  }
  scan.raster(polygon);
  let stride=virtual(surface,0x10),destination=(Math.imul((s.field18-s.field10-polygon.field2c-polygon.field24)|0,stride)+Math.imul((polygon.field20+s.fieldc)|0,3))|0;
  const pixels=bytes(virtual(surface,4)),fill=mapColor(p.field4),leftColor=p.field8<0?fill:mapColor(p.field8),rightColor=p.field34<0?fill:mapColor(p.field34);
  stride=virtual(surface,0x10);const rows=data(global('global663488','getNativeLineScanlines')),height=polygon.field2c;
  // The fill loop makes no calls; an unchanged published palette keeps its view.
  let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
  let texture=null,textureStride=0,source=0;const owner=p.field10;
  if(!nil(owner)){
   const width=polygon.field28;texture=bytes(virtual(owner,4));textureStride=virtual(owner,0x10);
   let r=virtual(owner,0xc,out),x=Math.trunc((((r.field8-r.field0)|0)-width|0)/2);
   r=virtual(owner,0xc,out2);const y=Math.trunc((((r.fieldc-r.field4)|0)-height|0)/2);
   source=(Math.imul(virtual(owner,0x10),y)+x)|0;
  }
  const mode=p.field38;
  if(mode===-1||mode===0||mode===1){
   for(let row=height-1;row>=0;row--){const start=rows.getInt32(row*8,true),end=rows.getInt32(row*8+4,true),count=(end-start+1)|0;
    const selective=p.flag18!==0,shift=p.field14,colors=palette();
    // Left to right: mode 0 puts its left edge first and right edge last.
    let first=start,last=end;
    if(mode===0&&start<=end){if(count<=2){fillNativePaletteSpan(pixels,colors,destination+start*3,end-start+1,leftColor);first=end+1;}else{fillNativePaletteSpan(pixels,colors,destination+start*3,1,leftColor);first=start+1;last=end-1;}}
    if(texture)copyNativeTextureSpan(pixels,colors,destination+first*3,texture,source+first,last-first+1,selective,shift);
    else fillNativePaletteSpan(pixels,colors,destination+first*3,last-first+1,fill);
    if(mode===0&&count>2&&start<=end)fillNativePaletteSpan(pixels,colors,destination+end*3,1,rightColor);
    source=(source+textureStride)|0;destination=(destination+stride)|0;
   }
  }
  if(texture)virtual(p.field10,8);
  if(p.field38===1){
   for(let j=0;j<4;j++){const x=CORNER_X[j],y=CORNER_Y[j];polygon[x]=(polygon[x]+s.fieldc+polygon.field20)|0;polygon[y]=(s.field18-((polygon[y]+s.field10+polygon.field24)|0)-1)|0;}
   function edge(a,b,color){const pixels=bytes(virtual(surface,4)),stride=virtual(surface,0x10),palette=bytes(global('global662cd8','getNativeBitmapDibPalette'));let x=polygon[CORNER_X[a]],y=polygon[CORNER_Y[a]];const tx=polygon[CORNER_X[b]],ty=polygon[CORNER_Y[b]],dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;
    const put=()=>fillNativePaletteSpan(pixels,palette,Math.imul(y,stride)+Math.imul(x,3),1,color);put();
    if(dx>dy){let e=dy-dx/2;while(x!==tx){if(e>=0){y+=sy;e-=dx;}x+=sx;e+=dy;put();}}else{let e=dx-dy/2;while(y!==ty){if(e>=0){x+=sx;e-=dy;}y+=sy;e+=dx;put();}}
   }
   edge(0,3,leftColor);edge(1,2,rightColor);
  }
  virtual(surface,8);finish();
 }
 return {draw,registered,hostServices:{drawNativeSurfaceLine4684a0:draw}};
}


