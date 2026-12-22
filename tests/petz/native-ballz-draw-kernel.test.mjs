import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateNativeAutomaticBytes,createNativeRuntimeMemory,nativeRuntimeMemoryFor,nativeRuntimeSpan} from '../../web/shared/native-runtime-memory.js';
import {createNativeClippedCircle} from '../../web/petz/native-clipped-circle.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {extendNativeShallowLineRows} from '../../web/petz/native-ballz-draw-kernel.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {prepareNativeBallzStorage,nativeBallzFrameStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE} from '../../web/petz/native-texture-ownership.js';
import {createNativeTextureImages,createNativeTextureDataStorage} from '../../web/petz/native-texture-images.js';
import {createNativeTextureSurfaceVirtuals} from '../../web/petz/native-texture-surface-virtuals.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {nativeColorTableByte} from '../../web/petz/native-palette-spans.js';
import {readFileSync} from 'node:fs';

// The Ballz drawing kernel (native-ballz-draw-kernel.js) must equal the
// checked drawing code it bypasses. Each case draws one seeded Ballz twice on
// separate fixtures: normally, and in checked mode, where the heap's bytes()
// is an identical wrapper, so no storage span validates and every module runs
// its checked code. Both runs must give the same outcome or error, pixels,
// Ballz, model, frame, state and texture bytes, automatic stack bytes and
// frame counts, random draws, scanline state and hook calls. Faults are
// injected at the shell, texture lock and stack-provider calls: storage
// freed, automatic frames released, heap methods replaced and the model's
// backing moved.
// The coordinator over the kernel before the typed-array push (Ballz drawing)
// (native-ballz-draw-kernel-typed-push-reference.js), every other module current.
const web=new URL('../../web/petz/',import.meta.url).href,reference=new URL('./native-ballz-draw-kernel-typed-push-reference.js',import.meta.url).href;
const moduleUrl=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
const localSource=name=>readFileSync(new URL(name,web),'utf8').replace(/from '(\.\.?\/[^']+)'/g,(_,file)=>`from '${new URL(file,web).href}'`);
function drawingWithKernel(url){
 const core=localSource('native-ballz-drawing-core.js'),entry=localSource('native-ballz-drawing.js');
 const observed=core.replace(web+'native-ballz-draw-kernel.js',url);
 assert.notEqual(observed,core);
 const drawing=entry.replace(web+'native-ballz-drawing-core.js',moduleUrl(observed));
 assert.notEqual(drawing,entry);
 return import(moduleUrl(drawing));
}
const {createNativeBallzDrawing:createReferenceBallzDrawing}=await drawingWithKernel(reference);
function generator(seed){return ()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
const int=(random,low,high)=>low+Math.floor(random()*(high-low+1));
const W=96,H=80,BALLS=12,LINES=8;
import {resolveReframedHex} from '../../web/petz/reframed-hex.js';
function fixture(mode){
 const random=generator(0x5eed),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserSurfacePlatform(heap);
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(1064);info.fill(0);const header=new DataView(info.buffer,info.byteOffset,info.length);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const stacks=[],calls=[],f={heap,alloc,stacks,calls,inject:null,at:null,mode,shared:null};
 const world={...heap.hostServices,...platform.hostServices,global662cb0:info,global6626b4:platform.createDisplayContext(),getShlGlobals:()=>null};
 for(const name of ['BallzDrawing','BallzLineDrawing','SurfaceLine','BallzPen','BallzPaint','BallzWhiskers','WhiskerLine','BallzIris','BallzClip','BallzDrawOrder','FilledCircle','ThinCircle','ThickCircle','ClippedCircle','CircleTexture','HighlightCircle','SurfaceBlit'])
  world[`getNative${name}StackBytes`]=n=>{const raw=new Uint8Array(n).fill(0xa5);stacks.push(raw);if(f.at==='stack'&&stacks.length===f.nth)f.fire();return raw;};
 // The surface platform reads the shell's +298 depth while surfaces are built.
 world.getShell=()=>{if(f.at==='shell'&&++f.shells===f.nth)f.fire();return f.shell??{field298:24};};
 const surfaces=createNativeWorldRendererSurfaces(world),s=surfaces.constructSurface(alloc(0xac));
 surfaces.initializeSurface(s,{field0:0,field4:0,field8:W,fieldc:H},24,0,1,1);
 world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;
 let draws=0;world.nextRandom=()=>(Math.imul(++draws,0x9e3779b1)>>>17)&32767;f.draws=()=>draws;
 const screen=createNativeScreenSurface(world);screen.constructGlobals(world.global663328);screen.initializeNativeScreenSurface464790(s);
 createNativeLineScanlines(world).constructGlobals(alloc(12),alloc(96));
 world.global663388=Uint8Array.from({length:256},()=>random()*256|0);world.global662cd8=Uint8Array.from({length:1024},()=>random()*256|0);
 const pixels=s.field94;for(let i=0;i<pixels.length;i++)pixels[i]=random()*256|0;
 world.drawNativeSurfacePolygon43f670=(surface,polygon,a,b)=>{calls.push(['polygon',[...heap.bytes(polygon)],a,b]);};
 world.drawNativeSurfaceEllipse43f8e0=(surface,rect,a,b)=>{calls.push(['ellipse',[...heap.bytes(rect)],a,b]);};
 const lock=world.globalLock;world.globalLock=handle=>{if(f.at==='lock'&&++f.locks===f.nth)f.fire();if(f.nullLock){f.nullLock=false;return null;}return lock(handle);};
 world.reportRawMemoryDiagnostic=(...args)=>{calls.push(['diagnostic',...args]);};
 world.getNativeBallzDrawingCartesian=()=>f.frame;
 world.invokeNativeBallzDrawingVirtual=(actor,value,table,slot,destination,part)=>{calls.push(['virtual',table.address,slot,part]);};
 if(mode==='checked'){const bytes=heap.bytes;heap.bytes=(...args)=>bytes(...args);}
 f.fire=()=>{const fault=f.inject;f.inject=null;fault?.(f);};
 Object.assign(f,{world,s,platform,pixels,surface:s,api:(mode==='reference'?createReferenceBallzDrawing:createNativeBallzDrawing)(world),methods:{bytes:heap.bytes,readPointer:heap.readPointer,writePointer:heap.writePointer},images:createNativeTextureImages(world),raw:createNativeRawMemory(world)});
 return f;
}
const record=(f,n,at=0,size=n)=>{const raw=f.alloc(size);raw.fill(0);return createNativeHeapRecordViews(f.heap,raw).record(at,n);};
const put=(f,p,o,v,size=4)=>{const a=f.heap.bytes(p),d=new DataView(a.buffer,a.byteOffset,a.length);if(size===4)d.setInt32(o,v,true);else if(size===2)d.setInt16(o,v,true);else d.setUint8(o,v);};
// A real XTexture (5ab550) over a 32x32 source, locked through its variants.
function texture(f,random){
 const raw=f.alloc(0x144);raw.fill(0);const t=createNativeTextureStorage(raw);t.field0=NATIVE_TEXTURE_VTABLE;t.fieldc=32;t.field10=32;t.field14=32;t.field120=int(random,-1,3);t.field11c=random()<0.5?1:0;
 const source=createNativeTextureDataStorage(f.alloc(0x184));f.images.constructData(source,null,t.field4);t.field134=source;source.field17c=int(random,8,32);source.field180=int(random,8,32);
 f.raw.allocate(source.field134,32*32,2);const texels=f.raw.lock(source.field134,0,0);for(let i=0;i<texels.length;i++)texels[i]=int(random,0,160);f.raw.unlock(source.field134);
 return raw;
}
function scene(f,random,sharedPaint=false){
 const {heap}=f,count=int(random,2,BALLS),added=int(random,0,Math.min(3,BALLS-count)),total=count+added;
 const ballz=prepareNativeBallzStorage(heap,f.alloc(0xb220));heap.bytes(ballz).fill(0);
 const model=record(f,0x1e274,0x20,0x1e2a0),state=record(f,0x134,0x40,0x200),retained=record(f,0x20),shell=record(f,8),textures=f.alloc(BALLS*4);textures.fill(0);
 const frame=random()<0.5?nativeBallzFrameStorage(f.alloc(0x550)):record(f,0x550),points=f.alloc(BALLS*10);
 // A few textures shared by the balls, so variants are built once and locked again.
 const pool=Array.from({length:int(random,1,4)},()=>texture(f,random)),paints=[];
 heap.bytes(frame).fill(0);points.fill(0);heap.writePointer(frame,0x544,points);if(!Object.hasOwn(frame,'field544'))Object.defineProperty(frame,'field544',{get:()=>heap.readPointer(frame,0x544)});
 heap.writePointer(state,0xe4,retained);put(f,state,0xe8,0,1);put(f,state,0x78,random()<0.2?int(random,1,3):0);
 for(const o of [0x40,0x44,0x48,0x4c,0x54,0x58,0x5c])put(f,state,o,int(random,-128,128));
 put(f,shell,4,random()<0.1?1:0,1);put(f,shell,5,random()<0.1?1:0,1);
 ballz.field184=model;ballz.field150=count;ballz.field10c0=added;ballz.field10dc=textures;put(f,ballz,0x78e8,random()<0.5?1:0,1);put(f,ballz,0x9c8,random()<0.05?1:0,1);
 for(let i=0;i<total;i++)ballz.field9a20[i]=i;
 for(let i=0;i<added;i++)ballz.field9cc[i]=int(random,-1,2);
 put(f,model,0x3224,0);put(f,model,0x3228,random()<0.05?int(random,1,3):0);put(f,model,0x3230,int(random,0,5));
 for(const o of [0x870,0x874,0x878,0x880,0x884,0x888,0x88c,0x894,0x8a0,0x8a4,0x8a8,0x8ac])put(f,model,o,-1);
 put(f,frame,0,int(random,-4,4),2);put(f,frame,2,int(random,-4,4),2);put(f,frame,0x12c,int(random,0,40));
 for(let i=0;i<total;i++){
  put(f,frame,0x144+i*2,random()<0.1?0:int(random,1,14),2);put(f,points,i*10,int(random,4,W-4),2);put(f,points,i*10+2,int(random,4,H-4),2);put(f,points,i*10+4,int(random,-40,40),2);
  for(let k=6;k<9;k++)put(f,points,i*10+k,int(random,-128,127),1);
  put(f,model,0x74+i*4,random()<0.2?[8,11,12,14][int(random,0,3)]:0);put(f,model,0xd7d4+i*4,int(random,-2,160));put(f,model,0xe7d4+i*4,int(random,-1,255));
  put(f,model,0x1da70+i*4,int(random,0,4));put(f,model,0x1ca70+i*4,int(random,0,4));put(f,model,0xefd4+i*4,[-1,-1,-1,0,-2,1,3,-1][int(random,0,7)]);
  put(f,model,0x35cc+i,0,1);put(f,model,0x8e0+i*20,random()<0.5?1:0,1);ballz.fielda220[i]=int(random,-6,6);put(f,ballz,0x78e9+i,random()<0.3?1:0,1);put(f,ballz,0x10f0+i*52,int(random,-300,300));put(f,ballz,0x10f4+i*52,int(random,-300,300));
  for(let j=0;j<9;j++)put(f,ballz,0x10f8+i*52+j*4,(j%4===0?256:0)+int(random,-90,90));
  if(random()<0.7)heap.writePointer(textures,i*4,pool[int(random,0,pool.length-1)]);
  // PaintBall rows (474640/4748d0): direction, size, colour, texture and placement fields.
  if(random()<0.3){const rows=int(random,1,3),storage=sharedPaint?heap.registerStaticStorage(new Uint8Array(new SharedArrayBuffer(rows*0x90))):f.alloc(rows*0x90);storage.fill(0);
   for(let r=0;r<rows;r++){const d=new DataView(storage.buffer,storage.byteOffset+r*0x90,0x90);
    for(let k=0;k<3;k++)d.setFloat64(k*8,random()*2-1,true);
    d.setInt32(0x18,int(random,10,90),true);d.setInt32(0x1c,random()<0.5?0:int(random,4,30),true);d.setInt32(0x34,int(random,-1,2),true);d.setInt32(0x38,int(random,0,160),true);
    d.setInt32(0x3c,int(random,-120,120),true);d.setInt32(0x40,int(random,-120,120),true);d.setUint8(0x44,random()<0.2?1:0);d.setInt32(0x48,random()<0.3?int(random,0,14):-1,true);
    d.setInt32(0x54,int(random,-1,255),true);d.setInt32(0x58,int(random,0,7),true);d.setInt32(0x68,[-1,-1,1,2][int(random,0,3)],true);}
   heap.writePointer(model,0x8e4+i*20,storage);put(f,model,0x8e8+i*20,rows);paints.push(storage);}
  // Whiskers (458f00): line ids and their target balls and colours.
  if(random()<0.2){const n=int(random,1,2);put(f,model,0x100d4+i*12,n);for(let k=0;k<n;k++)put(f,model,0x100d8+i*12+k,int(random,0,3),1);}
  const lines=random()<0.6?int(random,1,3):0;put(f,model,0x87d4+i*40,lines);put(f,model,0x87f8+i*40,random()<0.3?1:0,1);
  for(let k=0;k<lines;k++)put(f,model,0x87d4+i*40+4+k,int(random,0,LINES-1),1);
 }
 for(let id=0;id<4;id++){put(f,model,0x10014+id*12+4,int(random,0,total-1));put(f,model,0x10014+id*12+8,int(random,0,255));}
 put(f,state,4,int(random,0,255));for(let k=0;k<15;k++)put(f,ballz,0x7aec+k*4,int(random,-1,160));
 if(random()<0.7){const paintTextures=f.alloc(12);paintTextures.fill(0);for(let k=0;k<3;k++)if(random()<0.7)heap.writePointer(paintTextures,k*4,pool[int(random,0,pool.length-1)]);heap.writePointer(model,0x8cc,paintTextures);}
 // Attached resources (retained rows +c) on some balls, and the head resource at +18.
 if(random()<0.4){const count=int(random,1,total),rows=f.alloc(count*16);rows.fill(0);heap.writePointer(retained,0,rows);put(f,retained,4,count);
  for(let k=0;k<count;k++)if(random()<0.5){const r=f.alloc(4);heap.writePointer(r,0,{address:0x1000+k});heap.writePointer(rows,k*16+12,r);}
  if(random()<0.5){const r=f.alloc(4);heap.writePointer(r,0,{address:0x2000});heap.writePointer(retained,0x18,r);}
  for(let i=0;i<total;i++)if(random()<0.15)put(f,model,0x35cc+i,1,1);}
 // Eyes (459ba0) on two balls, with their irises on two others.
 if(total>=4&&random()<0.3){const eyes=[0,1,2,3].sort(()=>random()-0.5);put(f,model,0x8a0,eyes[0]);put(f,model,0x8a4,eyes[1]);put(f,model,0x8a8,eyes[2]);put(f,model,0x8ac,eyes[3]);
  put(f,model,0x35c0,int(random,0,160));for(const o of [0x60,0x64,0x80,0x84])put(f,state,o,int(random,-6,6));put(f,state,0x70,int(random,0,100));put(f,state,0x74,int(random,0,100));put(f,state,0x88,int(random,0,2));}
 for(let id=0;id<LINES;id++){const row=0x37d4+id*40;
  for(const [o,v] of [[0,int(random,0,total-1)],[4,int(random,0,total-1)],[8,int(random,-2,9)],[0xc,int(random,-10,150)],[0x10,int(random,-10,150)],[0x14,int(random,-1,160)],[0x18,int(random,-1,255)],[0x1c,int(random,-1,255)],[0x20,int(random,-1,2)]])put(f,model,row+o,v);
  put(f,model,row+0x24,random()<0.3?1:0,1);
 }
 const left=int(random,-8,20),top=int(random,-8,20);
 Object.assign(f,{ballz,model,state,frame,points,shell,textures,paints,list:[...Array(total).keys()].map(i=>heap.readPointer(textures,i*4)).filter(Boolean),bounds:{field0:left,field4:top,field8:left+int(random,20,W),fieldc:top+int(random,20,H)}});
}
const free=(f,v)=>f.heap.hostServices.freeNativePetConstruction(f.heap.owner(v));
const faults={
 none:null,nullLock:f=>{f.nullLock=true;},ballz:f=>free(f,f.ballz),model:f=>free(f,f.model),frame:f=>free(f,f.frame),points:f=>free(f,f.points),state:f=>free(f,f.state),texture:f=>f.list.forEach(t=>free(f,t)),
 shifted:f=>{f.model.backing=f.heap.bytes(f.heap.owner(f.model),0x24,0x1e274);},foreign:f=>{f.model.backing=f.heap.bytes(f.points);},
 bytes:f=>{const bytes=f.heap.bytes;f.heap.bytes=(...args)=>bytes(...args);},readPointer:f=>{const read=f.heap.readPointer;f.heap.readPointer=(...args)=>read(...args);},
 writePointer:f=>{const write=f.heap.writePointer;f.heap.writePointer=(...args)=>write(...args);},
 // Automatic frames released early: the previous one (a line's, under its
 // surface line) or the coordinator's. The kernel keeps a frame nothing else
 // reaches as the provider's own bytes, which no callback can release, so
 // both runs release the previous frame only where the kernel run had
 // registered it (one passed to checked code or a hook).
 release:f=>{const raw=f.stacks.at(-2);if(f.mode==='kernel')f.shared.release=raw!==undefined&&nativeRuntimeMemoryFor(raw)!==null;if(f.shared.release)try{f.heap.releaseStackStorage(raw);}catch{}},releaseDraw:f=>{try{f.heap.releaseStackStorage(f.stacks[0]);}catch{}},
};
function run(f){
 const {heap}=f,live=v=>{try{return new Uint8Array(heap.bytes(v));}catch(error){return error.message;}};
 f.calls.length=0;f.stacks.length=0;let outcome;
 try{outcome={value:f.api.draw({},f.ballz,f.surface,f.bounds,f.state)??null};}catch(error){outcome={error:`${error.name}: ${error.message}`};}
 Object.assign(heap,f.methods);
 const textures=f.list.map(t=>{const all=[live(t)];try{const d=heap.readPointer(t,0x134);all.push(live(d));for(let k=0;k<10;k++){const v=heap.readPointer(d,0x154+k*4);if(v)all.push(live(v),live(heap.readPointer(v,4)));}}catch(error){all.push(error.message);}return all;});
 return {outcome,pixels:new Uint8Array(f.pixels),ballz:live(f.ballz),model:(()=>{try{return live(heap.owner(f.model));}catch(error){return error.message;}})(),frame:live(f.frame),points:live(f.points),state:live(f.state),textures,paints:f.paints.map(live),
  stacks:f.stacks.map(raw=>new Uint8Array(raw)),frames:heap.stackDiagnostics(),heap:heap.diagnostics(),draws:f.draws(),calls:f.calls,scan:f.world.global665620,rows:live(f.world.global663488)};
}
function compare(name,cases,places,modes=['kernel','checked']){
 const random=generator(name.length*7919),names=Object.keys(faults);let pair,drawn=0;
 for(let n=0;n<cases;n++){
  // scene() constructs a new model, surfaces and textures. Its heap keeps
  // live pointer targets, including objects left allocated by injected faults.
  // Exercise successive draws in one world, then retire the entire fixture.
  if(n%8===0)pair=modes.map(mode=>fixture(mode));
  // Every fault meets every injection place; a quarter of the cases have none.
  const seed=int(random,1,1e9),fault=n<cases/4?'none':names[n%names.length],at=places[Math.floor(n/names.length)%places.length],nth=int(random,1,12);
  const shared={};
  const states=pair.map(f=>{f.shared=shared;f.at=null;f.inject=null;f.nullLock=false;scene(f,generator(seed));f.at=fault==='none'?null:at;f.nth=nth;f.shells=0;f.locks=0;f.inject=faults[fault];return run(f);});
  assert.deepEqual(states[0],states[1],`${name} case ${n} (${fault} at ${at} ${nth})`);
  if(!states[0].outcome.error)drawn++;
 }
 assert.ok(drawn>cases/4,`${name}: ${drawn} complete draws`);
}
function drawScanlineFixture(mode,reverse,shared=false,rise=0,fuzz=0,shortRows=false,shiftX=0,startY=24,fuzzSample,countReads=false){
  const f=fixture(mode);scene(f,()=>0.6);
  if(fuzzSample!==undefined){const next=f.world.nextRandom;f.world.nextRandom=()=>{next();return fuzzSample;};}
  const {ballz,model,frame,points}=f;
  ballz.field150=2;ballz.field10c0=0;ballz.field9a20[0]=0;ballz.field9a20[1]=1;
  for(let i=0;i<2;i++){
   put(f,model,0x87d4+i*40,1);put(f,model,0x87d8+i*40,0,1);
   const start=i===Number(reverse);
   put(f,frame,0x144+i*2,3,2);put(f,points,i*10,(start?10:60)+shiftX,2);put(f,points,i*10+2,start?startY:startY+rise,2);
  }
  const row=0x37d4;
  for(const [off,value] of [[0,0],[4,1],[8,fuzz],[12,100],[16,100],[20,41]])put(f,model,row+off,value);
  put(f,model,row+0x24,0,1);put(f,f.shell,5,0,1);
  if(shared){
   const rows=f.heap.bytes(f.world.global663488),storage=new Uint8Array(new SharedArrayBuffer(rows.length));
   storage.set(rows);f.world.global663488=f.heap.registerStaticStorage(storage);
  }
  if(shortRows)f.world.global663488=f.alloc(8);
  const buffer=f.heap.bytes(f.world.global663488).buffer,write=DataView.prototype.setInt32;
  const typedArrays=Object.getPrototypeOf(BigUint64Array.prototype),fill=typedArrays.fill;
  let stores=0,clearStores=0,state,reads=0;const bulkRows=[],read=DataView.prototype.getInt32;
  if(countReads)DataView.prototype.getInt32=function(...args){if(this.buffer===buffer)reads++;return read.apply(this,args);};
  DataView.prototype.setInt32=function(...args){if(this.buffer===buffer){stores++;if(args[1]===32767||args[1]===-32768)clearStores++;}return write.apply(this,args);};
  typedArrays.fill=function(value,start=0,end=this.length){if(this instanceof BigUint64Array&&this.buffer===buffer)bulkRows.push(end-start);return fill.call(this,value,start,end);};
  try{state=run(f);}finally{if(countReads)DataView.prototype.getInt32=read;DataView.prototype.setInt32=write;typedArrays.fill=fill;}
  if(!shortRows)assert.equal(state.outcome.error,undefined);
  return {state,stores,clearStores,bulkRows,reads};
}

for(const shared of [false,true])test('rotating a textured Ballz pen '+(shared?'retains shared prior matrix rereads':'reads each private prior matrix coefficient once'),()=>{
 const draws=['checked','kernel'].map(mode=>{
  const f=fixture(mode);
  if(shared){
   const allocate=f.alloc;
   f.alloc=n=>n===0xb220?f.heap.registerStaticStorage(new Uint8Array(new SharedArrayBuffer(n))):allocate(n);
  }
  scene(f,()=>0.6);
  const {ballz,model}=f;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
  put(f,model,0x8e0,1,1);put(f,model,0x87d4,0);
  const bytes=f.heap.bytes(ballz),start=bytes.byteOffset+0x10f8,reads=new Array(9).fill(0);
  for(let j=0;j<9;j++)put(f,ballz,0x10f8+j*4,Math.imul(j+1,0x4598ef57));
  const get=DataView.prototype.getInt32;
  DataView.prototype.getInt32=function(offset,littleEndian){
   const index=(this.byteOffset+offset-start)/4;
   if(this.buffer===bytes.buffer&&Number.isInteger(index)&&index>=0&&index<9)reads[index]++;
   return get.call(this,offset,littleEndian);
  };
  try{return {state:run(f),reads};}finally{DataView.prototype.getInt32=get;}
 });
 assert.equal(draws[0].state.outcome.error,undefined);
 assert.deepEqual(draws[1].state,draws[0].state);
 assert.deepEqual(draws[1].reads,new Array(9).fill(shared?3:1));
});

for(const fallback of [false,true])test(fallback?
 'two textured ball draws dispatch custom texture slots through one fallback receiver per draw':
 'two canonical textured ball draws avoid constructing an unused texture virtual receiver',async()=>{
 const instrumented=localSource('native-ballz-draw-kernel.js').replace(
  'import {createNativeTextureSurfaceVirtuals}', 'import {createNativeTextureSurfaceVirtuals as makeTextureReceiver}');
 const url=moduleUrl(instrumented+`
  export const textureDispatch=[];
  function createNativeTextureSurfaceVirtuals(world){
   const calls=[];textureDispatch.push(calls);
   const receiver=makeTextureReceiver(world),invoke=receiver.invoke;
   receiver.invoke=function(...args){calls.push(args[2]);return invoke.apply(this,args);};
   return receiver;
  }`);
 const {textureDispatch}=await import(url);
 textureDispatch.length=0;
 const observed=await drawingWithKernel(url);
 function draw(mode){
  const f=fixture(mode);scene(f,()=>0.6);
  f.ballz.field150=1;f.ballz.field10c0=0;f.ballz.field9a20[0]=0;
  put(f,f.model,0x87d4,0);put(f,f.model,0x8e8,0);put(f,f.model,0xefd4,-1);
  put(f,f.model,0x1da70,0);put(f,f.model,0x1ca70,0);
  if(mode==='kernel')f.api=observed.createNativeBallzDrawing(f.world);
  const initial=new Uint8Array(f.pixels),windows=[];
  const allocate=f.world.getNativeCircleTextureStackBytes;
  const table={address:0x123456},slots=[],texture=f.heap.readPointer(f.textures,0);
  if(fallback){
   const native=createNativeTextureSurfaceVirtuals(f.world);
   f.world.invokeUnknownNativeTextureSurfaceVirtual=(owner,captured,slot,...args)=>{
    assert.equal(captured,table);
    slots.push(slot);
    const result=native.invoke(owner,NATIVE_TEXTURE_VTABLE,slot,...args);
    // At the final pitch read restore the normal table before the body unlocks.
    if(slots.length%5===0)f.heap.writePointer(texture,0,NATIVE_TEXTURE_VTABLE);
    return result;
   };
  }
  f.world.getNativeCircleTextureStackBytes=function(size){
   windows.push(size);
   if(fallback)f.heap.writePointer(texture,0,table);
   return allocate.call(this,size);
  };
  const first=run(f),second=run(f);
  assert.equal(first.outcome.error,undefined);assert.equal(second.outcome.error,undefined);
  assert.notDeepEqual(first.pixels,initial);
  assert.deepEqual(windows,[0x24,0x24]);
  if(fallback)assert.deepEqual(slots,[4,16,12,12,16,4,16,12,12,16]);
  return [first,second];
 }
 assert.deepEqual(draw('kernel'),draw('checked'));
 assert.deepEqual(textureDispatch,fallback?[[4,16,12,12,16],[4,16,12,12,16]]:[]);
});

test('visible Ballz reads the live retained-vector length once per attachment lookup',()=>{
 function draw(mode){
  const f=fixture(mode);scene(f,()=>0.6);
  const {ballz,heap,model,state,world}=f;ballz.field150=5;ballz.field10c0=0;
  const retained=heap.readPointer(state,0xe4),vector=heap.bytes(retained),storage=f.alloc(5*16);
  storage.fill(0);
  heap.writePointer(retained,0,heap.bytes(storage,16,16));put(f,retained,4,3);
  for(let i=0;i<5;i++){
   ballz.field9a20[i]=i;put(f,f.points,i*10+4,0,2);
   put(f,model,0x35cc+i,Number(i===1),1);put(f,model,0x87d4+i*40,0);
  }
  for(const i of [1,3]){
   const sprite=f.alloc(4);heap.writePointer(sprite,0,{address:0x2000+i});heap.writePointer(storage,16+i*16+12,sprite);
  }
  const invoke=world.invokeNativeBallzDrawingVirtual,order=[];
  world.invokeNativeBallzDrawingVirtual=(actor,sprite,table,...args)=>{
   order.push(table.address);
   if(table.address===0x2001)put(f,retained,4,4);
   return invoke(actor,sprite,table,...args);
  };
  const get=DataView.prototype.getInt32;let reads=0,result;
  DataView.prototype.getInt32=function(offset,...args){
   if(this.buffer===vector.buffer&&this.byteOffset+offset===vector.byteOffset+4)reads++;
   return get.call(this,offset,...args);
  };
  try{result=run(f);}finally{DataView.prototype.getInt32=get;}
  assert.equal(result.outcome.error,undefined);assert.deepEqual(order,[0x2001,0x2003]);
  return {reads,result};
 }
 const checked=draw('checked'),kernel=draw('kernel');
 assert.deepEqual(kernel.result,checked.result);assert.equal(checked.reads,5);
 assert.equal(kernel.reads,checked.reads,'null, attached and out-of-range slots each use one live count');
});

test('a textured head pen skips identity rotations and preserves the first invalid angle failure',async()=>{
 const names=['rotateNativeAddedOffsetInPlace','rotateHeadPointInPlace','rotateNativeActorPointInPlace'];
 let source=localSource('native-ballz-draw-kernel.js');
 const imports=names.map((name,i)=>name+' as rotation'+i).join(',');
 source=source.replace('import {'+names.join(',')+'}', 'import {'+imports+'}');
 source+='\nexport const calls=[0,0,0];\n'+names.map((name,i)=>
  'function '+name+'(...args){calls['+i+']++;return rotation'+i+'(...args);}').join('\n');
 const url=moduleUrl(source),{calls}=await import(url);
 const observed=await drawingWithKernel(url);
 for(const [offset,head,actor,counts] of [[0,0,0,[0,0,0]],[5,-8,12,[3,3,3]],[0,129,-129,[0,1,0]],[0,0,-129,[0,0,1]]]){
  const draw=mode=>{
   const f=fixture(mode);scene(f,()=>0.6);
   f.ballz.field150=1;f.ballz.field10c0=0;f.ballz.field9a20[0]=0;
   put(f,f.model,0x8e0,1,1);put(f,f.model,0x87d4,0);put(f,f.model,0x74,8);
   for(let i=6;i<=8;i++)put(f,f.points,i,i===7?offset:0,1);
   for(const field of [0x40,0x44,0x48,0x4c,0x54,0x58,0x5c])put(f,f.state,field,field===0x44?actor:field===0x58?head:0);
   // Observe the completed pen at its first consumer. The rotated texture's
   // sampling coordinates belong to the separate circle-rendering fixture.
   f.world.drawNativeSurfaceCircle467500=(_surface,pen)=>{
    const angles=f.heap.readPointer(pen,0x30);
    f.calls.push(['pen angles',angles.field0,angles.field4]);
    return 0;
   };
   if(mode==='kernel')f.api=observed.createNativeBallzDrawing(f.world);
   return run(f);
  };
  const checked=draw('checked');calls.fill(0);
  assert.deepEqual(draw('kernel'),checked);
  assert.deepEqual(calls,counts);
  if(head===129||actor===-129)assert.match(checked.outcome.error,head===129?/Head rotation/:/Actor rotation/);
  else {
   assert.equal(checked.outcome.error,undefined);
   assert.equal(checked.calls.filter(call=>call[0]==='pen angles').length,1);
  }
 }
});

test('successive textured balls reuse clean ordinary pen scratch and retain custom provider frames',async()=>{
 const source=localSource('native-ballz-draw-kernel.js').replace(
  'const stackBuffer=raw.buffer;', 'frames.push({raw,initial:raw.slice()});const stackBuffer=raw.buffer;');
 const url=moduleUrl(source+'\nexport const frames=[];'),{frames}=await import(url);
 const observed=await drawingWithKernel(url);
 function draw(mode,custom){
  const f=fixture(mode);scene(f,()=>0.6);
  f.ballz.field150=4;f.ballz.field10c0=0;
  for(let i=0;i<4;i++){
   f.ballz.field9a20[i]=i;put(f,f.model,0x8e0+i*20,1,1);put(f,f.model,0x87d4+i*40,0);
  }
  if(!custom)f.world.getNativeBallzPenStackBytes=allocateNativeAutomaticBytes;
  f.world.drawNativeSurfaceCircle467500=()=>0;
  if(mode==='kernel')f.api=observed.createNativeBallzDrawing(f.world);
  frames.length=0;
  const state=run(f);
  assert.equal(state.outcome.error,undefined);
  return {state,entries:frames.slice()};
 }
 for(const custom of [false,true]){
  const {state,entries}=draw('kernel',custom);
  assert.deepEqual(state,draw('checked',custom).state);
  assert.equal(entries.length,4);
  assert.equal(new Set(entries.map(entry=>entry.raw)).size,custom?4:1);
  for(const entry of entries)assert.deepEqual(entry.initial,new Uint8Array(0x50).fill(custom?0xa5:0));
 }
});

test('rotating a textured Ballz pen reuses private current orientation coefficients only during the product',async()=>{
 // Ordinary deferred automatic frames use FrameBytes, while the checked
 // renderer reads the same scratch through DataView. Count their real reads.
 const kernelUrl=moduleUrl(localSource('native-ballz-draw-kernel.js')+'\nexport {FrameBytes};');
 const {FrameBytes}=await import(kernelUrl);
 const observed=await drawingWithKernel(kernelUrl);
 for(const shared of [false,true]){
  function draw(mode){
   const f=fixture(mode);scene(f,()=>0.6);
   const {ballz,model}=f;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
   put(f,model,0x8e0,1,1);put(f,model,0x87d4,0);
   for(let j=0;j<9;j++)put(f,ballz,0x10f8+j*4,Math.imul(j+1,0x4598ef57));
   const scratch=new Uint8Array(shared?new SharedArrayBuffer(0x50):0x50).fill(0xa5);
   f.world.getNativeBallzPenStackBytes=()=>{f.stacks.push(scratch);return scratch;};
   Object.defineProperty(f.world,'global6631a0',{configurable:true,get(){
    new DataView(scratch.buffer).setInt32(0x2c,1337,true);
    return 2*Math.PI;
   }});
   if(mode==='kernel')f.api=observed.createNativeBallzDrawing(f.world);
   const reads=new Array(9).fill(0),get=DataView.prototype.getInt32,frameGet=FrameBytes.prototype.getInt32;
   FrameBytes.prototype.getInt32=function(offset){
    const j=(offset-0x2c)/4;
    if(this.bytes===scratch&&Number.isInteger(j)&&j>=0&&j<9)reads[j]++;
    return frameGet.call(this,offset);
   };
   DataView.prototype.getInt32=function(offset,little){
    const j=(this.byteOffset+offset-0x2c)/4;
    if(this.buffer===scratch.buffer&&Number.isInteger(j)&&j>=0&&j<9)reads[j]++;
    return get.call(this,offset,little);
   };
   try{return {state:run(f),reads};}finally{DataView.prototype.getInt32=get;FrameBytes.prototype.getInt32=frameGet;}
  }
  const original=draw('checked'),current=draw('kernel');
  assert.equal(original.state.outcome.error,undefined);
  assert.deepEqual(current.state,original.state);
  assert.equal(new DataView(current.state.ballz.buffer).getInt32(0x10f8,true),1337);
  // One read to rotate each basis vector, three for the native matrix
  // product (one in the private case), then one to publish after angle lookup.
  assert.deepEqual(original.reads,new Array(9).fill(5));
  assert.deepEqual(current.reads,new Array(9).fill(shared?5:3));
 }
});

for(const alias of [false,true])test('rotating a textured Ballz pen '+(alias?'rejects an overlapping stack before its first write':'preserves shared output stack bytes'),()=>{
 const draw=mode=>{
  const f=fixture(mode);scene(f,()=>0.6);
  const {ballz,model}=f;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
  put(f,model,0x8e0,1,1);put(f,model,0x87d4,0);
  const backing=f.heap.bytes(ballz);
  // Give the disjoint output case the same prior orientation as the passing
  // checked textured draw above, so only the stack backing changes.
  if(!alias)for(let j=0;j<9;j++)put(f,ballz,0x10f8+j*4,Math.imul(j+1,0x4598ef57));
  const raw=alias?backing.subarray(0x10f0,0x1140):new Uint8Array(new SharedArrayBuffer(0x50));
  raw.fill(0xab);
  let requests=0;
  f.world.getNativeBallzPenStackBytes=()=>{requests++;return raw;};
  const state=run(f);assert.equal(requests,1);
  if(alias){
   assert.match(state.outcome.error,/nonoverlapping live storage/);
   assert.ok(raw.every(v=>v===0xab),'overlap must fail before the identity basis or angles are written');
  }else assert.equal(state.outcome.error,undefined);
  return {state,stack:[...raw]};
 };
 const expected=draw('checked');
 assert.deepEqual(draw('kernel'),expected);
});

test('rotating a textured Ballz pen faults on a truncated prior matrix after its first three products',()=>{
 const draw=mode=>{
  const f=fixture(mode);scene(f,()=>0.6);
  const {ballz,model,heap}=f;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
  put(f,model,0x8e0,1,1);put(f,model,0x87d4,0);
  const old=0x10f8,short=heap.bytes(ballz).subarray(0,old+28),raw=new Uint8Array(0x50).fill(0xab);
  f.world.getNativeBallzPenStackBytes=()=>{
   const bytes=heap.bytes;heap.bytes=(value,...rest)=>value===ballz&&rest.length===0?short:bytes(value,...rest);
   return raw;
  };
  const get=DataView.prototype.getInt32,reads=[];
  DataView.prototype.getInt32=function(offset,littleEndian){
   if(this.buffer===short.buffer&&this.byteLength===short.length&&offset>=old)reads.push(offset-old);
   return get.call(this,offset,littleEndian);
  };
  let state;try{state=run(f);}finally{DataView.prototype.getInt32=get;}
  assert.match(state.outcome.error,/RangeError/);
  assert.deepEqual(reads,[0,12,24,0,12,24,0,12,24,4,16,28]);
  assert.ok(raw.subarray(8,20).some(v=>v!==0xab));assert.ok(raw.subarray(20,44).every(v=>v===0xab));
  return {state,stack:[...raw]};
 };
 assert.deepEqual(draw('kernel'),draw('checked'));
});

test('private Ballz line raster clears tall scan bounds in one fill',()=>{
 const tall=(mode,reverse,shared=false)=>drawScanlineFixture(mode,reverse,shared,66,0,false,0,6);
 for(const reverse of [false,true]){
  const checked=tall('checked',reverse),kernel=tall('kernel',reverse);
  assert.deepEqual(kernel.state,checked.state);
  assert.ok(checked.clearStores/2>64);
  assert.deepEqual(kernel.bulkRows,[checked.clearStores/2]);assert.equal(kernel.clearStores,0);
 }
 const shared=tall('kernel',false,true),checked=tall('checked',false,true);
 assert.deepEqual(shared,checked,'shared scan rows preserve individual stores');
});

test('private Ballz line raster keeps the 38-row clear scalar',()=>{
 const checked=drawScanlineFixture('checked',false,false,33),kernel=drawScanlineFixture('kernel',false,false,33);
 assert.deepEqual(kernel.state,checked.state);assert.deepEqual(kernel.bulkRows,[]);
 assert.equal(checked.clearStores,76);assert.equal(kernel.clearStores,76);
});

test('consecutive Ballz line edges share three private scanline corner visits',()=>{
 for(const reverse of [false,true])for(const shared of [false,true]){
  const args=[reverse,shared,38,0,false,0,12,undefined,true];
  const checked=drawScanlineFixture('checked',...args),kernel=drawScanlineFixture('kernel',...args);
  assert.deepEqual(kernel.state,checked.state);
  assert.equal(kernel.stores,checked.stores);
  assert.equal(kernel.reads,checked.reads-(shared?0:6),'two bounds reads per repeated corner');
 }
});

test('horizontal Ballz line edges publish only their endpoints to each scanline',()=>{
 const draw=drawScanlineFixture;
 for(const reverse of [false,true]){
  const checked=draw('checked',reverse),kernel=draw('kernel',reverse);
  // The checked raster (native-line-scanlines.js privateHorizontalRow) publishes only the endpoints of a horizontal
  // edge on private rows too, so neither run walks the two 50-pixel edges; the rows they leave must be the same.
  assert.deepEqual(kernel.state,checked.state);
  for(const [name,run] of [['kernel',kernel],['checked',checked]])assert.ok(run.stores<50,`${name} scan rows used ${run.stores} stores`);
 }
 const sharedChecked=draw('checked',false,true),sharedKernel=draw('kernel',false,true);
 assert.deepEqual(sharedKernel,sharedChecked,'shared scan rows retain the checked per-pixel stores');
});

test('shallow Ballz edges accumulate scanline bounds without visiting every interior pixel',()=>{
 for(const [reverse,rise,fuzz] of [[false,5,0],[true,5,0],[false,-5,2],[true,-5,2]]){
  const checked=drawScanlineFixture('checked',reverse,false,rise,fuzz),kernel=drawScanlineFixture('kernel',reverse,false,rise,fuzz);
  assert.deepEqual(kernel.state,checked.state);
  assert.ok(kernel.stores<=checked.stores-24,`rise ${rise}, reverse ${reverse}: ${kernel.stores} stores vs ${checked.stores}`);
 }
 for(const [shared,shortRows] of [[true,false],[false,true]]){
  const args=[false,shared,5,0,shortRows],checked=drawScanlineFixture('checked',...args);
  if(shortRows)assert.match(checked.state.outcome.error,/RangeError/);
  assert.deepEqual(drawScanlineFixture('kernel',...args),checked);
 }
});

test('every shallow integer slope through 64 pixels preserves checked row bounds in all four directions',()=>{
 for(let width=4;width<=64;width++)for(let height=1;height*4<=width;height++)for(const sx of [-1,1])for(const sy of [-1,1]){
  const words=new Int32Array(2*(height+1)),startX=sx<0?width:0,startY=sy<0?height:0;
  const include=(x,y)=>{words[y*2]=Math.min(words[y*2],x);words[y*2+1]=Math.max(words[y*2+1],x);};
  for(let y=0;y<=height;y++){words[2*y]=y%2?18:32767;words[2*y+1]=y%2?23:-32768;}
  include(startX,startY);
  const actual=words.slice();
  let y=startY,error=2*height-width;
  for(let step=1;step<=width;step++){
   if(error>=0){y+=sy;error-=2*width;}
   error+=2*height;
   include(startX+sx*step,y);
  }
  extendNativeShallowLineRows(new DataView(actual.buffer),startX,startY,startX+sx*width,2*width,2*height,sx,sy);
  assert.deepEqual(actual,words,`${sx*width},${sy*height}`);
 }
});

test('clipping a fuzzy shallow Ballz line preserves the native scan rows and RNG',()=>{
 for(const shift of [-35,62]){
  const args=[false,false,7,2,false,shift];
  assert.deepEqual(drawScanlineFixture('kernel',...args).state,drawScanlineFixture('checked',...args).state);
 }
});

test('fuzzy Ballz line leaves unshifted private scan bounds untouched',()=>{
 // At level 2 the original ((rand >> 2) % 3) - 1 gives 0 for 4 and +1 for 8.
 for(const shared of [false,true]){
  const draw=(mode,sample)=>drawScanlineFixture(mode,false,shared,7,2,false,0,24,sample);
  const zero=draw('kernel',4),plus=draw('kernel',8),checkedZero=draw('checked',4),checkedPlus=draw('checked',8);
  assert.deepEqual(zero.state,checkedZero.state);assert.deepEqual(plus.state,checkedPlus.state);
  assert.ok(zero.state.scan>0);assert.equal(zero.state.draws,plus.state.draws);
  assert.equal(checkedPlus.stores,checkedZero.stores);
  assert.equal(plus.stores-zero.stores,shared?0:2*zero.state.scan);
 }
});

test('base circle size check reuses private pen words after clamping fuzz',()=>{
 function draw(mode,shared){
  const f=fixture(mode);scene(f,()=>0.6);
  f.ballz.field150=2;f.ballz.field10c0=0;
  for(let i=0;i<2;i++){
   put(f,f.model,0x87d4+i*40,0);put(f,f.model,0xefd4+i*4,-1);
   put(f,f.model,0x1da70+i*4,i?12:-3);put(f,f.model,0x1ca70+i*4,0);
   put(f,f.frame,0x144+i*2,9,2);put(f,f.points,i*10,28+i*20,2);
   f.heap.writePointer(f.ballz.field10dc,i*4,null);
  }
  let buffer,window=null,lastRead;const windows=[];
  f.world.getNativeBallzDrawingStackBytes=n=>{
   buffer=shared?new SharedArrayBuffer(n):new ArrayBuffer(n);
   const raw=new Uint8Array(buffer).fill(0xa5);f.stacks.push(raw);return raw;
  };
  const proto=DataView.prototype,read=proto.getInt32,write=proto.setInt32,pointer=proto.getUint32;
  proto.getInt32=function(o,...args){
   if(this.buffer===buffer){lastRead=this.byteOffset+o;if(window)window.push(lastRead);}
   return read.call(this,o,...args);
  };
  proto.setInt32=function(o,...args){
   if(this.buffer===buffer){
    window=this.byteOffset+o===0x4c&&lastRead===0x4c?[]:null;
    lastRead=undefined;
   }
   return write.call(this,o,...args);
  };
  proto.getUint32=function(o,...args){
   if(this.buffer===buffer&&window&&this.byteOffset+o===0x7c){windows.push(window);window=null;}
   return pointer.call(this,o,...args);
  };
  try{return {state:run(f),windows};}
  finally{proto.getInt32=read;proto.setInt32=write;proto.getUint32=pointer;}
 }
 for(const shared of [false,true]){
  const before=draw('reference',shared),after=draw('kernel',shared);
  assert.equal(after.state.outcome.error,undefined);assert.deepEqual(after.state,before.state);
  assert.deepEqual(before.windows,[[0x68,0x60,0x4c],[0x68,0x60,0x4c]]);
  assert.deepEqual(after.windows,shared?before.windows:[[],[]]);
 }
});

test('Golden Retriever nostril highlights reuse one nested circle renderer for both layered balls',async()=>{
 // Colour, outline, material and ball ID from GR.lnz. Sparse builds exercise the same draw.
 const nostrils=[[244,244,-3,17],[244,244,-3,41]];
 const source=new URL('../../resources/petz/breeds/dogz/Golden Retriever/lnz/GR.lnz',import.meta.url);
 if(process.env.PETZ_VERIFY_RETAIL==='1'){
  const lnz=readFileSync(source,'latin1');
  const rows=[...lnz.matchAll(/^([^;\r\n]+);\*[LR] nostril\s*$/gim)].map(match=>match[1].trim().split(/[\s,]+/).map(Number));
  assert.deepEqual(rows.map(fields=>[fields[0],fields[1],fields[4],fields.at(-1)]),nostrils);
 }
 const surfaceUrl=moduleUrl(localSource('native-surface-circle.js').replace('import {createNativeFilledCircle}',
  'import {createNativeFilledCircle as makeFilled}')+`
  export const filledLayers=[];
  function createNativeFilledCircle(world){
   const renderer=makeFilled(world),colors=[];filledLayers.push(colors);
   return {draw(surface,pen){colors.push(pen.field4);return renderer.draw(surface,pen);}};
  }`);
 const {filledLayers}=await import(surfaceUrl);
 const highlightUrl=moduleUrl(localSource('native-highlight-circle.js').replace(web+'native-surface-circle.js',surfaceUrl).replace('import {createNativeSurfaceCircle}',
  'import {createNativeSurfaceCircle as makeCircle}')+`
  export const visits=[];
  function createNativeSurfaceCircle(world){
   const renderer=makeCircle(world),colors=[];visits.push(colors);
   return {draw(surface,pen){colors.push(pen.field4);return renderer.draw(surface,pen);}};
  }`);
 const kernelUrl=moduleUrl(localSource('native-ballz-draw-kernel.js').replace(web+'native-highlight-circle.js',highlightUrl));
 const observed=await drawingWithKernel(kernelUrl);
 const {visits}=await import(highlightUrl);visits.length=0;
 function draw(mode,replace=false){
  const f=fixture(mode);scene(f,()=>0.6);
  if(mode==='kernel')f.api=observed.createNativeBallzDrawing(f.world);
  const overrides=[];
  if(replace){
   const allocate=f.world.getNativeFilledCircleStackBytes;
   let armed=false;
   f.world.getNativeFilledCircleStackBytes=function(n){
    if(!armed){armed=true;f.world.drawNativeSurfaceCircle467500=function(surface,pen){
     assert.equal(this,f.world);assert.equal(surface,f.surface);overrides.push(pen.field4);
     delete this.drawNativeSurfaceCircle467500;
    };}
    return allocate(n);
   };
  }
  f.ballz.field150=2;f.ballz.field10c0=0;f.bounds={field0:0,field4:0,field8:W,fieldc:H};
  for(const [i,[color,outline,material]] of nostrils.entries()){
   put(f,f.model,0x87d4+i*40,0);put(f,f.model,0x8e8+i*20,0);
   put(f,f.model,0xd7d4+i*4,color);put(f,f.model,0xe7d4+i*4,outline);put(f,f.model,0xefd4+i*4,material);
   put(f,f.model,0x1da70+i*4,0);put(f,f.model,0x1ca70+i*4,0);
   put(f,f.frame,0x144+i*2,12,2);put(f,f.points,i*10,24+i*38,2);put(f,f.points,i*10+2,35,2);
   f.heap.writePointer(f.ballz.field10dc,i*4,null);
  }
  const before=f.pixels.slice(),state=run(f);
  assert.equal(state.outcome.error,undefined);
  assert.notDeepEqual(state.pixels,before);
  if(replace)assert.deepEqual(overrides,[27]);
  return state;
 }
 assert.deepEqual(draw('kernel'),draw('reference'));
 const colors=visits.flat();
 assert.equal(colors.filter(color=>color===244).length,2);
 assert.ok(colors.length>4);
 assert.equal(visits.length,1);
 assert.deepEqual(filledLayers.flat(),colors);
 assert.equal(filledLayers.length,1,'all visible layers use one filled-circle receiver');
 filledLayers.length=0;
 visits.length=0;
 assert.deepEqual(draw('kernel',true),draw('reference',true));
 assert.equal(visits.length,1);
 assert.deepEqual(visits[0],[244,...colors.slice(2)]);
 assert.deepEqual(filledLayers,[visits[0]]);
});

test('base circles reuse clean private frames by material and preserve checked drawing state',async()=>{
 const kernelUrl=moduleUrl('export const entries=[];\n'+localSource('native-ballz-draw-kernel.js')
  .replace('const O=frameSpan(K,raw,false,released),S=recordSpan(K,surface,0xac),scratch=raw;',
   'const O=frameSpan(K,raw,false,released),S=recordSpan(K,surface,0xac),scratch=raw;entries.push({raw,initial:raw.slice(),span:O});'));
 const {entries}=await import(kernelUrl);
 const observed=await drawingWithKernel(kernelUrl);
 function draw(mode,custom){
  const f=fixture(mode);scene(f,()=>0.6);
  const materials=[-1,0,2,-1,0,2,-1,0,2,-1,0,2];
  f.ballz.field150=materials.length;f.ballz.field10c0=0;
  for(let i=0;i<materials.length;i++){
   f.ballz.field9a20[i]=i;f.heap.writePointer(f.textures,i*4,null);
   put(f,f.points,i*10,10+(i%4)*13,2);put(f,f.points,i*10+2,12+Math.floor(i/4)*13,2);
   put(f,f.frame,0x144+i*2,5,2);put(f,f.model,0xefd4+i*4,materials[i]);
   put(f,f.model,0xd7d4+i*4,25+i);put(f,f.model,0xe7d4+i*4,23);
   put(f,f.model,0x87d4+i*40,0);put(f,f.model,0x8e8+i*20,0);put(f,f.model,0x100d4+i*12,0);
  }
  for(const name of ['FilledCircle','ThinCircle','ThickCircle'])
   if(!custom)f.world['getNative'+name+'StackBytes']=allocateNativeAutomaticBytes;
  if(mode==='kernel')f.api=observed.createNativeBallzDrawing(f.world);
  entries.length=0;const state=run(f);assert.equal(state.outcome.error,undefined);
  return {state,frames:entries.slice()};
 }
 for(const custom of [true,false]){
  const actual=draw('kernel',custom);
  assert.deepEqual(actual.state,draw('checked',custom).state);
  for(const size of [36,48,76]){
   const frames=actual.frames.filter(frame=>frame.raw.length===size);
   assert.equal(frames.length,4);
   for(const frame of frames)assert.deepEqual(frame.initial,new Uint8Array(size).fill(custom?0xa5:0));
   assert.equal(new Set(frames.map(frame=>frame.raw)).size,custom?4:1);
   assert.equal(new Set(frames.map(frame=>frame.span)).size,custom?4:1);
  }
 }
});

test('nested, failed, escaped and replaced circle providers retain their own frame ownership',async()=>{
 const source=localSource('native-ballz-draw-kernel.js')
  .replace('const O=frameSpan(K,raw,false,released),S=recordSpan(K,surface,0xac),scratch=raw;',
   'frames.push(raw);const O=frameSpan(K,raw,false,released),S=recordSpan(K,surface,0xac),scratch=raw;');
 const {body,FILLED_BODY,createNativeBallzDrawKernel,frames}=await import(moduleUrl(source+'\nexport {body,FILLED_BODY};export const frames=[];'));
 const f=fixture('kernel');scene(f,()=>0.6);
 const stack=f.heap.registerStackStorage(new Uint8Array(0x294));
 try{
  const k=createNativeBallzDrawKernel(f.world,f.heap,f.ballz,f.frame,f.surface,stack);
  const pen=record(f,64);
  Object.assign(pen,{field20:24,field24:25,field28:34,field2c:35,field1c:-1,field4:2});
  const draw=()=>body(k,f.surface,pen,nativeRuntimeSpan(pen),FILLED_BODY);
  const hook='getNativeFilledCircleStackBytes',map=f.world.global663388;
  f.world[hook]=allocateNativeAutomaticBytes;
  draw();
  let nest=true;
  Object.defineProperty(f.world,'global663388',{configurable:true,get(){if(nest){nest=false;draw();}return map;}});
  draw();assert.notEqual(frames[1],frames[2]);
  Object.defineProperty(f.world,'global663388',{configurable:true,get(){throw Error('interrupted circle');}});
  assert.throws(draw,/interrupted circle/);
  const failed=frames.at(-1);
  Object.defineProperty(f.world,'global663388',{configurable:true,value:map});
  draw();assert.notEqual(frames.at(-1),failed);
  const retained=f.alloc(4096);retained.fill(45);
  f.heap.writePointer(pen,0x10,f.list[0]);let outOwner;
  f.world.prepareNativeFilledCircleTexture4643d0=(_surface,_pen,_size,out)=>{
   outOwner=f.heap.owner(out);out.field0=32;return retained;
  };
  f.world.invokeNativeFilledCircleTextureVirtual=()=>{};
  draw();assert.equal(frames.at(-1),outOwner);
  f.heap.writePointer(pen,0x10,null);
  const saved=outOwner.slice();draw();assert.notEqual(frames.at(-1),outOwner);assert.deepEqual(outOwner,saved);
  const custom=[];
  f.world[hook]=n=>{const raw=new Uint8Array(n).fill(0xa5);custom.push(raw);return raw;};
  draw();draw();assert.deepEqual(frames.slice(-2),custom);assert.notEqual(custom[0],custom[1]);
  f.world[hook]=allocateNativeAutomaticBytes;draw();assert.ok(!custom.includes(frames.at(-1)));
 }finally{f.heap.releaseStackStorage(stack);}
});

function verifyLineGeometry(definition,animation,line,ends,{divisor,includeBreedSize}){
 const root=new URL('../../resources/petz/',import.meta.url);
 const lnz=readFileSync(new URL(definition,root),'latin1');
 const head=readFileSync(new URL(animation+'.bhd',root)),frames=readFileSync(new URL(animation+'0.bdt',root));
 const section=name=>lnz.split('['+name+']')[1].split(/\r?\n\[/)[0].split(/\r?\n/).filter(s=>/^\s*-?\d/.test(s));
 const fields=s=>s.trim().split(/[\s,]+/).map(Number);
 const sourceLine=section('Linez').map(fields).find(row=>row[0]===line[0]&&row[1]===line[1]);
 assert.deepEqual(sourceLine.slice(0,8),line);
 const balls=section('Ballz Info'),firstFrame=head.readUInt32LE(head.readUInt16LE(0));
 assert.equal(head.readUInt16LE(4),15);assert.equal(frames.readUInt16LE(4),15);
 const measured=line.slice(0,2).map(id=>{
  const src=firstFrame+14+id*10;
  const diameter=head.readUInt16LE(38+id*2)+(includeBreedSize?fields(balls[id])[5]:0);
  return {x:frames.readInt16LE(src),y:frames.readInt16LE(src+2),radius:Math.trunc(diameter/divisor)};
 });
 assert.deepEqual(measured,ends);
}

test('stock Pig equal-width finger line reuses its rounded endpoint offsets and interior corners',async()=>{
 const line=[9,11,0,-1,-1,-1,100,100],ends=[{x:45,y:-15,radius:9},{x:65,y:-13,radius:9}];
 if(process.env.PETZ_VERIFY_RETAIL==='1')verifyLineGeometry('breeds/pigz/Pig/lnz/PG.lnz','species/dogz/animations/DOG',line,ends,{divisor:2,includeBreedSize:true});
 // Instrument only the original 148-byte automatic frame's corner writes.
 const kernelUrl=moduleUrl('export const cornerWrites=[],zeroBounds=[],rasterCornerReads=[],initialPolygonBytes=[],initialPenBytes=[],lineAccessors=[]; let scanning=false;\n'+localSource('native-ballz-draw-kernel.js')
  .replace('constructor(bytes){this.bytes=bytes;', 'constructor(bytes){if(bytes.length===0x94||bytes.length===0x40)lineAccessors.push(bytes.length);this.bytes=bytes;')
  .replace('function frameSpan(K,raw,register=false,released=null){','function frameSpan(K,raw,register=false,released=null){if(raw.length===0x94)initialPolygonBytes.push(Array.from(raw));if(raw.length===0x40)initialPenBytes.push(Array.from(raw));')
  .replace('setInt32(o,v){this.at(o,4);','setInt32(o,v){if(this.n===0x94&&o>=0x34&&o<=0x50)cornerWrites.push([o,v]);if(this.n===0x94&&o>=0x54&&o<=0x60&&v===0)zeroBounds.push(o);this.at(o,4);')
  .replace('function raster(K,Q,base','function raster(...args){scanning=true;try{return observedRaster(...args);}finally{scanning=false;}}\nfunction observedRaster(K,Q,base')
  .replace('getInt32(o){this.at(o,4);','getInt32(o){if(scanning&&this.n===0x94&&o>=0x34&&o<=0x50)rasterCornerReads.push(o);this.at(o,4);'));
 const {cornerWrites,zeroBounds,rasterCornerReads,initialPolygonBytes,initialPenBytes,lineAccessors}=await import(kernelUrl);
 const observed=await drawingWithKernel(kernelUrl);
 function draw(mode,taper,custom=false,clipped=false,lineCount=1,escapePolygon=false,exposePen=false,roundFault=false){
  const f=fixture(mode);scene(f,()=>0.6);
  const {ballz,model,points,world}=f;ballz.field150=2;ballz.field10c0=0;
  for(let i=0;i<2;i++){
   ballz.field9a20[i]=i;
   put(f,points,i*10,ends[i].x-(clipped?58:20),2);put(f,points,i*10+2,ends[i].y+42,2);put(f,f.frame,0x144+i*2,ends[i].radius,2);
   put(f,model,0x87d4+i*40,1);put(f,model,0x87d8+i*40,0,1);put(f,model,0xd7d4+i*4,25);
  }
  const base=0x37d4,widths=[line[6],taper?50:line[7]];
  for(const [at,v] of [[0,0],[4,1],[8,line[2]],[12,widths[0]],[16,widths[1]],[20,line[3]],[24,line[4]],[28,line[5]],[32,0]])put(f,model,base+at,v);
  put(f,model,base+0x24,0,1);put(f,f.shell,5,0,1);world.drawNativeSurfaceCircle467500=()=>0;
  for(let id=1;id<lineCount;id++){
   const data=f.heap.bytes(model);data.copyWithin(base+id*40,base,base+40);
   put(f,model,0x87d8+id,id,1);
  }
  put(f,model,0x87d4,lineCount);
  if(escapePolygon)put(f,model,0x3228,1);
  if(!custom){
   world.getNativeSurfaceLineStackBytes=allocateNativeAutomaticBytes;
   world.getNativeBallzLineDrawingStackBytes=allocateNativeAutomaticBytes;
  }
  const exposed=[];
  if(exposePen)world.drawNativeSurfaceLine4684a0=(_surface,pen)=>{exposed.push(f.heap.owner(pen));};
  if(mode==='kernel')f.api=observed.createNativeBallzDrawing(world);
  cornerWrites.length=0;
  zeroBounds.length=0;
  rasterCornerReads.length=0;
  initialPolygonBytes.length=0;
  initialPenBytes.length=0;lineAccessors.length=0;
  const dx=ends[0].x-ends[1].x,dy=ends[1].y-ends[0].y,length=2*Math.sqrt(dx*dx+dy*dy);
  const args=new Set(widths.flatMap(w=>{const n=Math.trunc(17*w/100)-1;return [n*dx/length,n*dy/length];}));
  const trunc=Math.trunc,Bytes=Uint8Array;let rounds=0,state,polygonAllocations=0,penAllocations=0;
  let faultFrame;
  Math.trunc=function(v){if(args.has(v)){rounds++;if(roundFault)throw Error('interrupted line rounding');}return trunc(v);};
  if(lineCount>1||roundFault)globalThis.Uint8Array=new Proxy(Bytes,{construct(target,args,newTarget){
   const value=Reflect.construct(target,args,newTarget);
   if(args.length===1&&args[0]===0x94)polygonAllocations++;
   if(roundFault&&args.length===1&&args[0]===0x94)faultFrame=value;
   if(args.length===1&&args[0]===0x40)penAllocations++;
   return value;
  }});
  try{state=run(f);}finally{Math.trunc=trunc;globalThis.Uint8Array=Bytes;}
  if(roundFault)assert.match(state.outcome.error,/interrupted line rounding/);
  else assert.equal(state.outcome.error,undefined);
  return {rounds,state,accessors:lineAccessors.slice(),writes:cornerWrites.slice(),zeroBounds:zeroBounds.slice(),reads:rasterCornerReads.slice(),polygonAllocations,penAllocations,exposed,faultFrame};
 }
 for(const taper of [false,true]){
  const checked=draw('checked',taper),kernel=draw('kernel',taper);
  assert.deepEqual(kernel.state,checked.state);assert.equal(checked.rounds,4);
  assert.equal(kernel.rounds,taper?4:2);
  const offsets=Array.from({length:8},(_,i)=>0x34+i*4);
  const widened=kernel.writes.slice(8,16);
  assert.deepEqual(widened.map(([o])=>o),offsets);
  assert.ok(widened.every(([,value],i)=>value>0&&value<(i%2?H:W)-1));
  assert.equal(kernel.writes.length,24,'initial, widened and raster-relative corners');
  assert.deepEqual(kernel.reads,[0x4c,0x50,0x44,0x48,0x3c,0x40,0x34,0x38], 'each private raster corner is read once');
 }
 for(const [custom,clipped] of [[true,false],[false,true]]){
  const checked=draw('checked',false,custom,clipped),kernel=draw('kernel',false,custom,clipped);
  assert.deepEqual(kernel.state,checked.state);
  const widened=kernel.writes.slice(8,16),clamped=kernel.writes.slice(16,24);
  if(clipped){
   const xs=widened.filter((_,i)=>i%2===0).map(([,x])=>x);
   assert.ok(Math.min(...xs)<0&&Math.max(...xs)>0,'projected Pig crosses the left surface edge');
   assert.equal(Math.min(...clamped.filter((_,i)=>i%2===0).map(([,x])=>x)),0);
  }
  assert.equal(kernel.writes.length,32,custom?'custom provider must retain every store':'left-edge clip must retain every store');
  if(custom)assert.deepEqual(kernel.zeroBounds,[0x54,0x58,0x5c,0x60]);
  if(custom)assert.deepEqual(kernel.reads,[0x4c,0x50,0x44,0x48,0x44,0x48,0x3c,0x40,0x3c,0x40,0x34,0x38,0x34,0x38,0x4c,0x50]);
  assert.equal(widened.some(([,value],i)=>value!==clamped[i][1]),clipped);
 }
 const repeated=draw('kernel',false,false,false,4);
 const freshFrames=Array.from({length:4},()=>Array(0x94).fill(0));
 assert.deepEqual(initialPolygonBytes,freshFrames);
 assert.deepEqual(initialPenBytes,Array.from({length:4},()=>Array(0x40).fill(0)));
 const reference=draw('checked',false,false,false,4);
 assert.deepEqual(repeated.state,reference.state);
 const faulted=mode=>draw(mode,false,false,false,1,false,false,true);
 const fault=faulted('kernel'),originalFault=faulted('checked');
 assert.deepEqual(fault.state,originalFault.state);
 assert.ok(fault.faultFrame instanceof Uint8Array&&originalFault.faultFrame instanceof Uint8Array);
 assert.deepEqual(fault.faultFrame,originalFault.faultFrame);
 assert.ok(fault.faultFrame.subarray(0x34,0x54).some(value=>value!==0),'the initial corners survive interrupted widening');
 assert.deepEqual(repeated.zeroBounds,[],'four private lines reuse their zeroed bounds');
 assert.equal(repeated.reads.length,4*8,'four complete Pig finger polygons rasterized');
 assert.equal(reference.polygonAllocations,4);
 assert.equal(repeated.polygonAllocations,1,'one private surface-line buffer for the body draw');
 assert.equal(reference.penAllocations,4);
 assert.equal(repeated.penAllocations,1,'one private line pen for four stock finger polygons');
 assert.deepEqual(repeated.accessors,[0x40,0x94],'four stock strokes share their checked-out private frame accessors');
 const delegated=draw('kernel',false,false,false,4,false,true);
 assert.equal(new Set(delegated.exposed).size,4);
 assert.deepEqual(delegated.accessors,Array(4).fill(0x40),'each delegated pen keeps a distinct accessor');
 assert.equal(delegated.penAllocations,4,'a host can retain each delegated line pen');
 assert.deepEqual(delegated.state,draw('checked',false,false,false,4,false,true).state);
 for(const [custom,escapePolygon] of [[false,true],[true,false]]){
  const actual=draw('kernel',false,custom,false,4,escapePolygon);
  if(!custom)assert.deepEqual(initialPolygonBytes,freshFrames);
  const checked=draw('checked',false,custom,false,4,escapePolygon);
  assert.deepEqual(actual.state,checked.state);
  assert.equal(actual.polygonAllocations,4,'all provided or registered frames stay distinct');
  assert.equal(actual.accessors.filter(size=>size===0x94).length,4);
 }
});

test('stock Bunny ankle line counts unchanged bounds in its first animation pose',t=>{
 const row=[32,0,2,-1,-1,-1,100,100],ends=[{x:43,y:-85,radius:13},{x:46,y:-56,radius:7}];
 if(process.env.PETZ_VERIFY_RETAIL==='1')verifyLineGeometry('breeds/bunnyz/Bunny/lnz/BN.lnz','breeds/bunnyz/Bunny/animations/BN',row,ends,{divisor:4,includeBreedSize:false});
 const draw=(mode,positiveOnly)=>{
  const f=fixture(mode);scene(f,()=>0.6);
  const {ballz,model,points,world,heap}=f;ballz.field150=2;ballz.field10c0=0;
  // Isolate one untextured line in a front view at half diameter. Coordinates
  // are translated into this small surface; no whole-pet pose is reconstructed.
  world.drawNativeSurfaceCircle467500=()=>0;
  for(let i=0;i<2;i++){
   const {x,y,radius}=ends[i];
   ballz.field9a20[i]=i;put(f,model,0x87d4+i*40,1);put(f,model,0x87d8+i*40,0,1);
   put(f,points,i*10,x,2);put(f,points,i*10+2,112+y,2);
   put(f,f.frame,0x144+i*2,radius,2);heap.writePointer(f.textures,i*4,null);
  }
  const line=0x37d4;
  for(const [offset,value] of [[0,0],[4,1],[8,row[2]],[12,row[6]],[16,row[7]],[20,row[3]],[24,row[4]],[28,row[5]],[32,0]])put(f,model,line+offset,value);
  put(f,model,line+0x24,0,1);put(f,f.shell,5,0,1);
  if(positiveOnly){const next=world.nextRandom;world.nextRandom=()=>{next();return 8;};}
  const buffer=heap.bytes(world.global663488).buffer,set=DataView.prototype.setInt32;
  let stores=0,state;DataView.prototype.setInt32=function(...args){if(this.buffer===buffer)stores++;return set.apply(this,args);};
  try{state=run(f);}finally{DataView.prototype.setInt32=set;}
  assert.equal(state.outcome.error,undefined);
  const offsets=heap.bytes(heap.readPointer(world.global6634a0,row[2]*12)),view=new DataView(offsets.buffer,offsets.byteOffset,offsets.byteLength);
  let zero=0;for(let y=0;y<state.scan;y++)if(view.getInt32(y*4,true)===0)zero++;
  return {state,stores,zero};
 };
 const normal=draw('kernel',false),checked=draw('checked',false),positive=draw('kernel',true),checkedPositive=draw('checked',true);
 assert.deepEqual(normal.state,checked.state);assert.deepEqual(positive.state,checkedPositive.state);
 assert.ok(normal.zero>0&&normal.zero<normal.state.scan);assert.equal(positive.zero,0);
 assert.equal(checked.stores,checkedPositive.stores);assert.equal(positive.stores-normal.stores,2*normal.zero);
 t.diagnostic(`Bunny line 32→0: ${normal.zero} of ${normal.state.scan} rows had zero shift; ${2*normal.zero} bounds stores avoided`);
});

for(const shared of [false,true])test('a projected paint row moves to the parent rectangle while its opposite facing row stays unplaced'+(shared?' with shared rows':''),async()=>{
 const rereads=[],centeredReads=[];
 const kernelUrl=moduleUrl('export const paintCallbacks=[],paintPens=[],clipResults=[];\n'+localSource('native-ballz-draw-kernel.js')
  .replace('const clippedSpan=width=>{','const clippedSpan=width=>{const result=rowSpan(width);clipResults.push(typeof result);return result;};const rowSpan=width=>{')
  .replaceAll('derived(R,0x4c,64)','(paintPens.push(R),derived(R,0x4c,64))').replace(
  /(function paintDraw\([^)]*\)\{)/,'$1 paintCallbacks.push(Array.from(arguments).filter(value=>typeof value==="function"));'));
 const observed=await drawingWithKernel(kernelUrl);
 const {paintCallbacks,paintPens,clipResults}=await import(kernelUrl);paintCallbacks.length=0;paintPens.length=0;clipResults.length=0;
 const results=['kernel','reference'].map(mode=>{
  const f=fixture(mode);scene(f,()=>0.6);
  if(mode==='kernel')f.api=observed.createNativeBallzDrawing(f.world);
  const {heap,ballz,model,frame,points,state}=f;
  const rows=shared?heap.registerStaticStorage(new Uint8Array(new SharedArrayBuffer(2*0x90))):f.alloc(2*0x90);
  rows.fill(0);f.paints.push(rows);
  ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
  put(f,model,0x74,0);put(f,model,0x87d4,0);put(f,model,0x100d4,0);put(f,model,0xefd4,1);
  put(f,frame,0x144,8,2);put(f,points,0,30,2);put(f,points,2,35,2);points.fill(0,6,9);
  for(const offset of [0x40,0x44,0x48,0x4c])put(f,state,offset,0);
  put(f,model,0x8e8,2);heap.writePointer(model,0x8e4,rows);
  const data=new DataView(rows.buffer,rows.byteOffset,rows.byteLength);
  for(const [offset,z] of [[0,-1],[0x90,1]]){
   data.setFloat64(offset,0.5,true);data.setFloat64(offset+8,-0.25,true);
   data.setFloat64(offset+16,z,true);
   for(const [field,value] of [[0x18,75],[0x1c,-1],[0x34,-1],[0x38,88],[0x48,-1],[0x68,1]])
    data.setInt32(offset+field,value,true);
   data.setUint8(offset+0x44,1);
  }
  // Count reads of the first row's rectangle after its second bottom store
  // (facing projection) and before its next left store (centering).
  const read=DataView.prototype.getInt32,write=DataView.prototype.setInt32,reads=[];
  const finalReads=[];let bottoms=0,projected=false,result;
  DataView.prototype.setInt32=function(offset,...args){
   if(this.buffer===rows.buffer){
    const field=this.byteOffset+offset-rows.byteOffset;
    if(field===0x78)projected=++bottoms===2;
    if(field===0x6c)projected=false;
   }
   return write.call(this,offset,...args);
  };
  DataView.prototype.getInt32=function(offset,...args){
   if(projected&&this.buffer===rows.buffer){
    const field=this.byteOffset+offset-rows.byteOffset;
    if(field>=0x6c&&field<=0x78)reads.push(field);
   }
   if(bottoms===3&&this.buffer===rows.buffer){
    const field=this.byteOffset+offset-rows.byteOffset;
    if(field>=0x6c&&field<=0x78)finalReads.push(field);
   }
   return read.call(this,offset,...args);
  };
  try{result=run(f);}finally{DataView.prototype.getInt32=read;DataView.prototype.setInt32=write;}
  assert.ok(bottoms>=4);rereads.push(reads);centeredReads.push(finalReads);assert.equal(result.outcome.error,undefined);
  assert.ok(data.getInt32(0x28,true)>0&&data.getInt32(0x2c,true)<0,'visible paint has a nonzero offset on both axes');
  for(const offset of [0,0x90])assert.ok(data.getInt32(offset+0x24,true)>1,'both sized rows entered paint preparation');
  assert.ok(data.getInt32(0x6c,true)>0&&data.getInt32(0x70,true)>0,'visible row centered on the onstage ball');
  assert.deepEqual([data.getInt32(0x90+0x6c,true),data.getInt32(0x90+0x70,true)],[0,0],'hidden row keeps its unplaced origin');
  const failure=new Error('stop inside the visible paint callback'),seen=[];
  let parent;
  f.world.drawNativeSurfaceCircle467500=(_destination,pen)=>{
   const view=heap.bytes(pen);
   if(view.buffer!==rows.buffer){parent=pen;return true;}
   seen.push(view.byteOffset-rows.byteOffset);
   assert.equal(view.byteLength,64);
   assert.equal(heap.token(pen.field3c),heap.token(parent));
   pen.field4=97;throw failure;
  };
  assert.throws(()=>f.api.draw({},ballz,f.surface,f.bounds,state),e=>e===failure);
  assert.deepEqual(seen,[0x4c]);
  assert.equal(data.getInt32(0x50,true),97);
  assert.equal(heap.token(heap.readPointer(rows,0x88)),heap.token(parent));
  return result;
 });
 assert.deepEqual(results[0],results[1]);
 assert.deepEqual(rereads[1].slice(0,4),[0x74,0x6c,0x78,0x70]);
 assert.deepEqual(rereads[0],shared?rereads[1]:[]);
 assert.deepEqual(centeredReads[1],[0x6c,0x74,0x70,0x78]);
 assert.deepEqual(centeredReads[0],shared?centeredReads[1]:[]);
 assert.equal(paintCallbacks.length,4);
 assert.equal(paintPens.length,1,'only the visible native circle needs the derived pen span; the handoff to the custom renderer uses its own record');
 assert.ok(clipResults.length>1,'the visible paint crossed multiple clipped scanlines');
 assert.ok(clipResults.every(type=>type==='number'),'clipped scanlines return a scalar count without allocating start/count records');
 for(const i of [0,2]){
  const first=new Set(paintCallbacks[i]);
  assert.equal(paintCallbacks[i+1].filter(callback=>!first.has(callback)).length,0,
   'the second row of one PaintBall must not need a fresh callback');
 }
});

for(const shared of [false,true])test('painting a resized parent preserves paint storage and pixels through the draw kernel'+(shared?' with shared paint rows':''),t=>{
 const rectReads=[];
 const results=['kernel','reference'].map(mode=>{
  const f=fixture(mode);
  scene(f,generator(123),shared);
  for(const storage of f.paints){
   const view=new DataView(storage.buffer,storage.byteOffset,storage.byteLength);
   for(let offset=0;offset<storage.length;offset+=0x90){
    view.setInt32(offset+0x1c,-1,true);
    view.setInt32(offset+0x34,-1,true); // Use the paint's authored colour without a texture table.
   }
  }
  const ranges=new Map(f.paints.map(p=>[p.buffer,[p.byteOffset,p.byteOffset+p.byteLength]]));
  const read=DataView.prototype.getInt32,trace=[];let result;
  DataView.prototype.getInt32=function(offset,...args){
   const range=ranges.get(this.buffer),address=this.byteOffset+offset;
   if(range&&address>=range[0]&&address<range[1]){
    const field=(address-range[0])%0x90;
    if(field>=0x6c&&field<=0x78)trace.push(address-range[0]);
   }
   return read.call(this,offset,...args);
  };
  try{result=run(f);}finally{DataView.prototype.getInt32=read;}
  rectReads.push(trace);
  assert.equal(result.outcome.error,undefined);
  assert.ok(f.paints.some(storage=>{
   const view=new DataView(storage.buffer,storage.byteOffset,storage.byteLength);
   for(let offset=0;offset<storage.length;offset+=0x90)if(view.getInt32(offset+0x1c,true)!==-1)return true;
   return false;
  }),'the draw refreshed at least one paint row');
  return result;
 });
 assert.deepEqual(results[0],results[1]);
 const [kernel,reference]=rectReads;
 t.diagnostic(`paint rectangle reads: kernel ${kernel.length}, reference ${reference.length}`);
 if(shared){
  assert.ok(reference.length>0);
  assert.deepEqual(kernel,reference,'shared row coordinates retain every original read in order');
 }else assert.ok(reference.length-kernel.length>=4);
});
test('textured clipped circles reuse only clean, private frames after completed draws',async()=>{
 const source=localSource('native-ballz-draw-kernel.js');
 const {clipped,createNativeBallzDrawKernel}=await import(moduleUrl(source+'\nexport {clipped};'));
 const f=fixture('kernel');scene(f,()=>0.6);
 const {heap,world,surface}=f,pen=record(f,64),parent=record(f,64);
 Object.assign(pen,{field20:24,field24:25,field28:38,field2c:39,field1c:-1,field4:2});
 Object.assign(parent,{field20:28,field24:22,field28:50,field2c:44,field1c:-1});
 heap.writePointer(pen,0x3c,parent);heap.writePointer(pen,0x10,f.list[0]);
 const initial=f.pixels.slice();
 assert.equal(createNativeClippedCircle(world).draw(surface,pen),true);
 const expected=f.pixels.slice();assert.notDeepEqual(expected,initial);
 const stack=heap.registerStackStorage(new Uint8Array(0x294));
 try{
  const k=createNativeBallzDrawKernel(world,heap,f.ballz,f.frame,surface,stack);
  const draw=()=>clipped(k,surface,pen,nativeRuntimeSpan(pen));
  const visible=()=>{f.pixels.set(initial);assert.equal(draw(),true);assert.deepEqual(f.pixels,expected);};
  const ordinary=()=>{world.getNativeClippedCircleStackBytes=world.getNativeCircleTextureStackBytes=allocateNativeAutomaticBytes;};
  ordinary();visible();
  const clip=k.releasedClippedCircle,window=k.releasedCircleTexture;
  clip.bytes.fill(0xa5);window.bytes.fill(0xa5);
  parent.field20=60;parent.field28=82;
  assert.equal(draw(),false);assert.equal(k.releasedClippedCircle,clip);assert.equal(clip.bytes[0],0);
  parent.field20=28;parent.field28=50;
  visible();assert.equal(k.releasedClippedCircle,clip);assert.equal(k.releasedCircleTexture,window);assert.equal(window.bytes[0],0);
  const custom=[];
  world.getNativeClippedCircleStackBytes=world.getNativeCircleTextureStackBytes=function(n){
   assert.equal(this,world);const raw=new Uint8Array(n).fill(0xa5);custom.push(raw);return raw;
  };
  visible();visible();
  assert.deepEqual(custom.map(raw=>raw.length),[0x60,0x24,0x60,0x24]);assert.ok(custom.every(raw=>raw[0]===0xa5));
  ordinary();
  const native=createNativeTextureSurfaceVirtuals(world);
  let nested=false,rectangle;
  world.invokeNativeTextureSurfaceVirtual=function hook(texture,table,slot,...args){
   if(!nested){
    nested=true;delete world.invokeNativeTextureSurfaceVirtual;
    assert.equal(draw(),true);
    assert.notEqual(k.releasedClippedCircle,clip);assert.notEqual(k.releasedCircleTexture,window);
    world.invokeNativeTextureSurfaceVirtual=hook;
   }
   if(slot===0xc)rectangle=heap.owner(args[0]);
   return native.invoke(texture,table,slot,...args);
  };
  visible();delete world.invokeNativeTextureSurfaceVirtual;
  assert.equal(rectangle,window.bytes);
  const saved=rectangle.slice();visible();
  assert.notEqual(k.releasedCircleTexture.bytes,rectangle);assert.deepEqual(rectangle,saved);
  world.invokeNativeTextureSurfaceVirtual=()=>{throw Object.assign(Error('texture interrupted'),{nativeCode:1});};
  assert.throws(draw,/texture interrupted/);delete world.invokeNativeTextureSurfaceVirtual;
  assert.equal(k.releasedClippedCircle,undefined);assert.equal(k.releasedCircleTexture,undefined);
  visible();
 }finally{heap.releaseStackStorage(stack);}
});

test('a textured clipped circle keeps its scanline start across a nested palette draw',async()=>{
 const source=localSource('native-ballz-draw-kernel.js').replace('clipStart=offset>0?offset:0;',
  'clipStart=offset>0?offset:0;world.observeClipStart(clipStart);');
 const {clipped,createNativeBallzDrawKernel}=await import(moduleUrl(source+'\nexport {clipped};'));
 const f=fixture('kernel');scene(f,()=>0.6);
 const makePen=(left,top,size)=>{
  const p=record(f,64);Object.assign(p,{field20:left,field24:top,field28:left+size,field2c:top+size,field1c:-1,field4:2});
  return p;
 };
 const outer=makePen(24,25,14),inner=makePen(64,26,8);
 f.heap.writePointer(outer,0x3c,makePen(28,22,22));f.heap.writePointer(inner,0x3c,makePen(55,20,25));
 f.heap.writePointer(outer,0x10,f.list[0]);
 const texture=f.alloc(4096);texture.fill(45);
 let exposed;
 f.world.prepareNativeFilledCircleTexture4643d0=(_surface,_pen,_size,out)=>{exposed=f.heap.owner(out);out.field0=32;return texture;};
 f.world.invokeNativeClippedCircleTextureVirtual=()=>{};
 const initial=f.pixels.slice(),checked=createNativeClippedCircle(f.world);
 assert.equal(checked.draw(f.surface,outer),true);assert.equal(checked.draw(f.surface,inner),true);
 const expected=f.pixels.slice();f.pixels.set(initial);
 f.world.getNativeClippedCircleStackBytes=allocateNativeAutomaticBytes;
 const stack=f.heap.registerStackStorage(new Uint8Array(0x294));
 try{
  const k=createNativeBallzDrawKernel(f.world,f.heap,f.ballz,f.frame,f.surface,stack);
  assert.ok(k);
  let start,nested=false,entries=0;
  f.world.observeClipStart=value=>{start=value;};
  const palette=f.world.global662cd8;
  Object.defineProperty(f.world,'global662cd8',{get(){
   if(!nested&&!entries&&start>0){
    nested=true;entries++;
    assert.equal(clipped(k,f.surface,inner,nativeRuntimeSpan(inner)),true);
    assert.equal(start,0,'inner circle ends fully inside its own parent');
    nested=false;
   }
   return palette;
  }});
  assert.equal(clipped(k,f.surface,outer,nativeRuntimeSpan(outer)),true);
  assert.equal(entries,1);assert.deepEqual(f.pixels,expected);
  const saved=exposed.slice();
  assert.notEqual(k.releasedClippedCircle.bytes,exposed);
  assert.equal(clipped(k,f.surface,inner,nativeRuntimeSpan(inner)),true);assert.deepEqual(exposed,saved);
 }finally{f.heap.releaseStackStorage(stack);}
});

for(const [place,fault] of [['ordinary',null],['shell','frame'],['lock','nullLock'],['stack','model']]){
 test('bounded checked Ballz renderer parity at '+place,()=>{
  const results=['checked','kernel'].map(mode=>{
   const f=fixture(mode);scene(f,()=>0.6);
   const {ballz,model}=f;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
   put(f,model,0x8e0,1,1);put(f,model,0x87d4,0);
   for(let j=0;j<9;j++)put(f,ballz,0x10f8+j*4,Math.imul(j+1,0x4598ef57));
   if(fault){
    f.at=place;f.nth=1;f.shells=0;f.locks=0;f.inject=faults[fault];
   }
   const state=run(f);
   if(fault)assert.equal(f.inject,null,mode+' must reach the '+place+' injection');
   else assert.equal(state.outcome.error,undefined);
   return state;
  });
  assert.deepEqual(results[1],results[0]);
 });
}
test('successive seeded draws match both reference renderers across fixture retirement',()=>{
 compare('ballz kernel',17,['shell','lock','stack']);
 compare('ballz kernel typed push',17,['shell','lock','stack'],['kernel','reference']);
});

test('Ballz draws through the kernel equal the checked drawing code, including faults at shell, lock and stack calls',()=>{
 compare('ballz kernel',400,['shell','lock','stack']);
});
// Typed-array push (Ballz drawing): kernel frames stay the provider's bytes, spans are
// kept with their values, base-allocation views are the allocation's own and
// the line output record over a kernel frame is made where it is passed. The
// whole draw must equal the former kernel's, faults included.
test('Ballz draws through the kernel equal the former kernel, including faults at shell, lock and stack calls',()=>{
 compare('ballz kernel typed push',400,['shell','lock','stack'],['kernel','reference']);
});

// XDrawPort's colour table (663388) and the bytes the original reads beside it for an index outside 0..255: below it,
// the eight circle delta vectors of 663328, each a data pointer (which changes from run to run, read as 0), a count and
// a capacity (0x20c1 each); above it, pointers and counts that change from run to run. The port reads 0 there and
// further out.
test('a colour index outside 0..255 reads the bytes the original keeps beside its colour table',()=>{
 const table=Uint8Array.from({length:256},(_,i)=>(i*7+3)&255),map=new DataView(table.buffer);
 assert.deepEqual(Array.from({length:256},(_,i)=>nativeColorTableByte(map,i)),[...table]);
 assert.deepEqual(Array.from({length:96},(_,i)=>nativeColorTableByte(map,i-96)),Array.from({length:8},()=>[0,0,0,0,0xc1,0x20,0,0,0xc1,0x20,0,0]).flat());
 for(const index of [-97,-1000,-0x80000000,256,259,300,0x7fffffff])assert.equal(nativeColorTableByte(map,index),0,`index ${index}`);
});
// A young of two kinds under Mixed looks can carry its other parent's outline colour (or colour) outside 0..255 on a
// ball its own outline draws (docs/petz/engine/bugs/port/a-colour-outside-the-colour-table-stopped-the-game.md). Through
// the kernel and through the checked circle modules, each body draws the byte the original reads beside its colour
// table: the same pixels as an index inside the table that holds that byte, and other pixels than one holding another.
test('a ball whose colour or outline colour is outside 0..255 draws the byte the original reads beside its colour table',()=>{
 // [outline type, colour, outline colour]: thin with its edge on the left and on the right, filled, and thick with an
 // inset of 0 and of 2. Indices 210 and 211 stand in for a colour and an outline colour inside the table.
 const cases=[[0,200,-1],[-2,-1,201],[-1,-4,201],[1,256,-3],[3,-8,300]],beside=new Map([[-1,0],[-3,0x20],[-4,0xc1],[-8,0xc1],[256,0],[300,0]]);
 for(const mode of ['kernel','checked'])for(const [outline,color,edge] of cases){
  const label=`${mode}: outline ${outline}, colour ${color}, outline colour ${edge}`;
  const draw=(fill,line,bytes)=>{
   const f=fixture(mode);scene(f,()=>0.6);
   const {ballz,model}=f;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
   put(f,model,0x8e0,1,1);put(f,model,0x87d4,0);
   for(let j=0;j<9;j++)put(f,ballz,0x10f8+j*4,Math.imul(j+1,0x4598ef57));
   put(f,model,0xefd4,outline);put(f,model,0xd7d4,fill);put(f,model,0xe7d4,line);
   for(const [index,byte] of bytes)f.world.global663388[index]=byte;
   const state=run(f);assert.equal(state.outcome.error,undefined,label);
   return state.pixels;
  };
  const inside=(value,index)=>beside.has(value)?index:value,held=(flip)=>[[color,210],[edge,211]].filter(([value])=>beside.has(value)).map(([value,index])=>[index,beside.get(value)^flip]);
  const outside=draw(color,edge,[]);
  assert.deepEqual(outside,draw(inside(color,210),inside(edge,211),held(0)),label);
  assert.notDeepEqual(outside,draw(inside(color,210),inside(edge,211),held(0xff)),label+': the byte read shows');
 }
});

test('Reframed opacity composites the real 24-bit raster once and extra heads retain the native pixels',()=>{
 function draw(effects){
  const f=fixture('kernel');scene(f,()=>.6);
  const {ballz,model,world,points,frame}=f;
  ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
  put(f,model,0x74,8);put(f,model,0x87d4,0);put(f,model,0xefd4,-1);
  put(f,frame,0,0,2);put(f,frame,2,0,2);put(f,frame,0x144,6,2);
  put(f,points,0,18,2);put(f,points,2,20,2);
  put(f,model,0x1da70,0);put(f,model,0x1ca70,0);
  world.nativeHexSurface=f.platform;world.nativeHexOptions={reframed:resolveReframedHex(effects)};
  f.pixels.fill(30);
  f.api.draw({},ballz,f.surface,f.bounds,f.state);
  return {pixels:f.pixels,draws:f.draws()};
 }
 const ordinary=draw(),half=draw({ballOpacity:50}),hidden=draw({ballOpacity:0});
 assert.ok(ordinary.pixels.some(n=>n!==30));
 assert.deepEqual(half.pixels,ordinary.pixels.map(n=>Math.round((n+30)/2)));
 assert.ok(hidden.pixels.every(n=>n===30));
 const extra=draw({heads:2,headX:150}),expected=ordinary.pixels.slice();
 for(let i=0;i<expected.length;i++)if(ordinary.pixels[i]!==30)expected[i+18*3]=ordinary.pixels[i];
 assert.deepEqual(extra.pixels,expected);
 assert.equal(extra.draws,ordinary.draws);
});

test('Hex transparency leaves the room visible through colour 253 in both Ballz renderers',()=>{
 for(const mode of ['kernel','checked'])for(const enabled of [true,false]){
  const f=fixture(mode);scene(f,()=>0.6);
  const {ballz,model,world}=f;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;
  put(f,model,0x8e0,1,1);put(f,model,0x87d4,0);put(f,model,0xefd4,-1);put(f,model,0xd7d4,210);
  f.heap.writePointer(f.textures,0,0);world.global663388[210]=253;
  world.nativeHexOptions={enableTransparency:enabled};
  const before=f.pixels.slice();
  f.api.draw({},ballz,f.surface,f.bounds,f.state);
  if(enabled)assert.deepEqual(f.pixels,before,mode);
  else assert.notDeepEqual(f.pixels,before,mode);
 }
});
