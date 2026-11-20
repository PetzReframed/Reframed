import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from './native-runtime-memory.js';
import {nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeScreenSurface} from './native-screen-surface.js';
import {spanInt,spanSetInt} from './native-draw-spans.js';
//468010/468090 static construction,4680e0 polygon bounds,
//4681b0/468470 scan conversion,469960/434070 reserve, native lazy fuzz RNG.
// Polygon corner fields: x at +0,+8,+10,+18 and y at +4,+c,+14,+1c.
const CORNER_X=['field0','field8','field10','field18'],CORNER_Y=['field4','fieldc','field14','field1c'];
const CX=[0,8,0x10,0x18],CY=[4,0xc,0x14,0x1c];
// The first endpoint has already updated this row. Every intervening
// integer x lies between the endpoints and cannot change its final extrema.
// Retain individual visits on shared storage or delegated row access.
function privateHorizontalRow(rows){
 if(Object.getPrototypeOf(rows)!==DataView.prototype||Object.hasOwn(rows,'getInt32')||
    Object.hasOwn(rows,'setInt32')||Object.hasOwn(rows,'buffer'))return false;
 const buffer=rows.buffer;
 return buffer instanceof ArrayBuffer&&!buffer.resizable;
}
export function createNativeLineScanlines(world){
 const fail=n=>{throw new Error(`Native line scanlines require ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('actual shared storage');return m.bytes(p);};
 const data=p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];};
 // Both raster entry points share these accessors. Each access still resolves
 // the current world field, including after allocation or a nested draw.
 const scanVector={
  get field0(){return global('global663488');},set field0(value){world.global663488=value;},
  get field4(){return global('global66348c');},set field4(value){world.global66348c=value;},
  get field8(){return global('global663490');},set field8(value){world.global663490=value;},
 };
 const nil=p=>p===null||p===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const s=call('getRawMemoryErrorState');s.parameter=String(n|0);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native scanline allocation failure'),{nativeCode:s.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 // Reused while its layout is unchanged; the vector fields themselves stay live.
 function vector(storage,offset=0){const m=nativeRuntimeMemoryFor(storage);if(!m)fail('actual shared storage');const owner=m.owner(storage);return nativePlainHeapRecord(m,owner,m.bytes(storage).byteOffset-owner.byteOffset+offset,12,[0]);}
 function constructGlobals(scanStorage,fuzzStorage,registerExit=false){
  const v=vector(scanStorage);
  for(const [name,field]of [['global663488','field0'],['global66348c','field4'],['global663490','field8']])Object.defineProperty(world,name,{configurable:true,enumerable:true,get:()=>v[field],set:x=>{v[field]=x;}});
  v.field0=null;v.field4=0;v.field8=128;v.field0=allocate(1024);
  if(registerExit)call('registerNativeExitHandler',destroyScanlines);
  world.global6634a0=fuzzStorage;createNativeScreenSurface(world).constructGlobals(fuzzStorage);
  if(registerExit)call('registerNativeExitHandler',destroyFuzz);
  return {scanStorage,fuzzStorage};
 }
 //468050 captures backing before publishing guard bit1, clears only after
 //successful free;4680b0 publishes bit2 before reverse eight-row destruction.
 function destroyScanlines(){const guard=global('global665609');if(guard&1)return;const old=global('global663488');world.global665609=guard|1;if(!nil(old)){free(old);world.global663488=null;}}
 function destroyFuzz(){const guard=global('global665609');if(guard&2)return;world.global665609=guard|2;createNativeScreenSurface(world).destroyGlobals(global('global6634a0'));}
 function reserve(v,wanted,width){
  if(wanted<=v.field8)return;
  const old=v.field0;v.field8=Math.max(wanted,Math.max(v.field8*2|0,1));const p=allocate(Math.imul(v.field8,width)),count=v.field4;v.field0=p;
  bytes(p).fill(0,0,Math.imul(count,width)>>>0);
  const n=v.field4,destination=v.field0;if(n>0){const src=data(old),dst=data(destination);for(let j=0;j<n;j++)for(let k=0;k<width;k+=4)dst.setInt32(j*width+k,src.getInt32(j*width+k,true),true);}
  free(old);
 }
 function bounds(p){
  let left=p.field0,right=left,top=p.field4,bottom=top;
  for(let j=1;j<4;j++){const x=p[CORNER_X[j]],y=p[CORNER_Y[j]];left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  p.field28=(right-left+p.field30+1)|0;p.field2c=(bottom-top+1)|0;p.field24=top;p.field20=(left-Math.trunc(p.field30/2))|0;
  return right-left>0||bottom-top>0;
 }
 function raster(p){
  const v=scanVector;
  if(v.field4<p.field2c){const wanted=Math.max(p.field2c,v.field4*2|0);reserve(v,wanted,8);if(wanted>v.field4)bytes(v.field0).fill(0,v.field4*8,wanted*8);v.field4=wanted;}
  // These scan loops make no calls or vector writes, so the live vector cannot
  // move or be freed inside one loop: each reuses its first acquired view.
  const once=read=>{let view=null;return ()=>view??=data(read());},cleared=once(()=>v.field0);
  for(let y=p.field2c-1;y>=0;y--){cleared().setInt32(y*8,32767,true);cleared().setInt32(y*8+4,-32768,true);}
  world.global665620=p.field2c;
  const edges=once(()=>v.field0),visit=(x,y)=>{const d=edges();if(x<d.getInt32(y*8,true))d.setInt32(y*8,x,true);if(x>d.getInt32(y*8+4,true))d.setInt32(y*8+4,x,true);};
  for(let j=3;j>=0;j--){const other=j>0?j-1:3;let x=p[CORNER_X[j]],y=p[CORNER_Y[j]];const tx=p[CORNER_X[other]],ty=p[CORNER_Y[other]],dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;visit(x,y);
   if(y===ty&&dx>2&&x===(x|0)&&tx===(tx|0)&&y===(y|0)&&privateHorizontalRow(edges())){visit(tx,y);continue;}
   if(dx>dy){let error=dy-dx/2;while(x!==tx){if(error>=0){y+=sy;error-=dx;}x+=sx;error+=dy;visit(x,y);}}
   else{let error=dx-dy/2;while(y!==ty){if(error>=0){x+=sx;error-=dy;}y+=sy;error+=dx;visit(x,y);}}
  }
  const fuzz=p.field30;if(fuzz<=0)return;
  const f=vector(global('global6634a0'),fuzz*12),oldCount=f.field4;
  if(oldCount<p.field2c){const wanted=v.field4;reserve(f,wanted,4);if(wanted>f.field4)bytes(f.field0).fill(0,f.field4*4,wanted*4);f.field4=wanted;
   const random=world.nextRandom;if(typeof random!=='function')fail('nextRandom');
   for(let j=oldCount;j<f.field4;j++){const level=p.field30,sample=random.call(world);if(!Number.isInteger(sample)||sample<0||sample>32767)fail('CRT rand');data(f.field0).setInt32(j*4,(sample>>2)%(level+1)-Math.trunc(level/2),true);}
  }
  const rows=once(()=>v.field0),offsets=once(()=>f.field0);
  for(let y=p.field2c-1;y>=0;y--){const d=rows();d.setInt32(y*8,(d.getInt32(y*8,true)+offsets().getInt32(y*4,true))|0,true);d.setInt32(y*8+4,(d.getInt32(y*8+4,true)+offsets().getInt32(y*4,true))|0,true);}
 }
 // bounds and raster for a polygon at offset base of a validated record span
 // (native-draw-spans.js): the same reads, writes and random samples in order.
 function boundsAt(span,base){
  const get=o=>spanInt(span,base+o),put=(o,v)=>spanSetInt(span,base+o,v);
  let left=get(0),right=left,top=get(4),bottom=top;
  for(let j=1;j<4;j++){const x=get(CX[j]),y=get(CY[j]);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  put(0x28,(right-left+get(0x30)+1)|0);put(0x2c,(bottom-top+1)|0);put(0x24,top);put(0x20,(left-Math.trunc(get(0x30)/2))|0);
  return right-left>0||bottom-top>0;
 }
 function rasterAt(span,base){
  const get=o=>spanInt(span,base+o);
  const v=scanVector;
  if(v.field4<get(0x2c)){const wanted=Math.max(get(0x2c),v.field4*2|0);reserve(v,wanted,8);if(wanted>v.field4)bytes(v.field0).fill(0,v.field4*8,wanted*8);v.field4=wanted;}
  const once=read=>{let view=null;return ()=>view??=data(read());},cleared=once(()=>v.field0);
  for(let y=get(0x2c)-1;y>=0;y--){cleared().setInt32(y*8,32767,true);cleared().setInt32(y*8+4,-32768,true);}
  world.global665620=get(0x2c);
  const edges=once(()=>v.field0),visit=(x,y)=>{const d=edges();if(x<d.getInt32(y*8,true))d.setInt32(y*8,x,true);if(x>d.getInt32(y*8+4,true))d.setInt32(y*8+4,x,true);};
  for(let j=3;j>=0;j--){const other=j>0?j-1:3;let x=get(CX[j]),y=get(CY[j]);const tx=get(CX[other]),ty=get(CY[other]),dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;visit(x,y);
   if(y===ty&&dx>2&&privateHorizontalRow(edges())){visit(tx,y);continue;}
   if(dx>dy){let error=dy-dx/2;while(x!==tx){if(error>=0){y+=sy;error-=dx;}x+=sx;error+=dy;visit(x,y);}}
   else{let error=dx-dy/2;while(y!==ty){if(error>=0){x+=sx;error-=dy;}y+=sy;error+=dx;visit(x,y);}}
  }
  const fuzz=get(0x30);if(fuzz<=0)return;
  const f=vector(global('global6634a0'),fuzz*12),oldCount=f.field4;
  if(oldCount<get(0x2c)){const wanted=v.field4;reserve(f,wanted,4);if(wanted>f.field4)bytes(f.field0).fill(0,f.field4*4,wanted*4);f.field4=wanted;
   const random=world.nextRandom;if(typeof random!=='function')fail('nextRandom');
   for(let j=oldCount;j<f.field4;j++){const level=get(0x30),sample=random.call(world);if(!Number.isInteger(sample)||sample<0||sample>32767)fail('CRT rand');data(f.field0).setInt32(j*4,(sample>>2)%(level+1)-Math.trunc(level/2),true);}
  }
  const rows=once(()=>v.field0),offsets=once(()=>f.field0);
  for(let y=get(0x2c)-1;y>=0;y--){const d=rows();d.setInt32(y*8,(d.getInt32(y*8,true)+offsets().getInt32(y*4,true))|0,true);d.setInt32(y*8+4,(d.getInt32(y*8+4,true)+offsets().getInt32(y*4,true))|0,true);}
 }
 return {constructGlobals,initializeGlobals:(scan,fuzz)=>constructGlobals(scan,fuzz,true),destroyScanlines,destroyFuzz,bounds,raster,boundsAt,rasterAt,reserve};
}
