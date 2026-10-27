import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from './native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeLineScanlines} from './native-line-scanlines.js';
import {nativeSignedRound} from './color-state.js';
import {fillNativePaletteSpan,copyNativeTextureSpan} from './native-palette-spans.js';
//4684a0..469261: four-corner clipped24-bit line fill, texture rows and outlines.
//Known surface storage is live; texture calls retain the captured native table.
// Polygon corner fields: x at +0,+8,+10,+18 and y at +4,+c,+14,+1c.
const CORNER_X=['field0','field8','field10','field18'],CORNER_Y=['field4','fieldc','field14','field1c'];
export function createNativeSurfaceLine(world){
 const fail=n=>{throw new Error(`Native surface line requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const m=nativeRuntimeMemoryFor(p);if(m)return m.bytes(p);if(p instanceof Uint8Array)return p;fail('explicit byte storage');};
 const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 const record=(p,n,pointers=[])=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('shared receiver');const owner=m.owner(p),offset=m.bytes(p).byteOffset-m.bytes(owner).byteOffset;return nativePlainHeapRecord(m,owner,offset,n,pointers);};
 const nil=p=>p===null||p===0;
 let textureSurfaces;
 // s is the receiver's 0xa0 projection; its table and fields are read live.
 function dispatch(s,receiver,slot,...args){const table=s.field0;
  if(table?.address===0x5aa34c){if(slot===0x10)return s.field1c;if(slot===4)return s.field94;if(slot===8)return;if(slot===0xc){const out=args[0];out.field0=0;out.field4=0;out.field8=s.field14;out.fieldc=s.field18;return out;}}
  if(table?.address===0x5ab550)return world.invokeNativeTextureSurfaceVirtual===undefined?(textureSurfaces??=createNativeTextureSurfaceVirtuals(world)).invoke(receiver,table,slot,...args):call('invokeNativeTextureSurfaceVirtual',receiver,table,slot,...args);
  return call('invokeNativeSurfaceLineVirtual',receiver,table,slot,...args);
 }
 const scan=createNativeLineScanlines(world),global=(name,service)=>world[name]===undefined?call(service):world[name];
 const mapColor=color=>{const index=color===255?244:color===0?245:color===8?7:color===9?248:color;return data(global('global663388','getNativeBitmapColorMap')).getUint8(index);};
 function draw(surface,pen){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('shared surface');const raw=call('getNativeSurfaceLineStackBytes',0x94);if(!(raw instanceof Uint8Array)||raw.length!==0x94)fail('explicit148-byte stack');
  const stack=memory.registerStackStorage(raw),views=createNativeHeapRecordViews(memory,stack),polygon=views.record(0x34,0x34),out=views.record(0x74,16),out2=views.record(0x84,16),s=record(surface,0x1c),p=record(pen,0x3c,[0x10]);
  const finish=()=>memory.releaseStackStorage(stack);
  // One projection per receiver for this draw; plain projections are reused
  // while their layout is unchanged, and nothing here reshapes a receiver.
  const projections=new Map(),virtual=(receiver,slot,...args)=>{let r=projections.get(receiver);if(!r)projections.set(receiver,r=record(receiver,0xa0,[0,0x94]));return dispatch(r,receiver,slot,...args);};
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
 return {draw,hostServices:{drawNativeSurfaceLine4684a0:draw}};
}


