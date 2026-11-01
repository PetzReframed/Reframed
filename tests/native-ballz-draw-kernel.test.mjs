import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeMemoryFor} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../web/native-screen-surface.js';
import {createNativeLineScanlines} from '../web/native-line-scanlines.js';
import {createBrowserSurfacePlatform} from '../web/browser-surface-platform.js';
import {createNativeBallzDrawing} from '../web/native-ballz-drawing.js';
import {prepareNativeBallzStorage,nativeBallzFrameStorage} from '../web/native-ballz-storage.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE} from '../web/native-texture-ownership.js';
import {createNativeTextureImages,createNativeTextureDataStorage} from '../web/native-texture-images.js';
import {createNativeRawMemory} from '../web/native-raw-memory.js';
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
const web=new URL('../web/',import.meta.url).href,reference=new URL('./native-ballz-draw-kernel-typed-push-reference.js',import.meta.url).href;
const {createNativeBallzDrawing:createReferenceBallzDrawing}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../web/native-ballz-drawing.js',import.meta.url),'utf8')
 .replace(/from '\.\/([^']+)'/g,(_,file)=>`from '${file==='native-ballz-draw-kernel.js'?reference:web+file}'`)).toString('base64'));
function generator(seed){return ()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
const int=(random,low,high)=>low+Math.floor(random()*(high-low+1));
const W=96,H=80,BALLS=12,LINES=8;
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
 Object.assign(f,{world,s,pixels,surface:s,api:(mode==='reference'?createReferenceBallzDrawing:createNativeBallzDrawing)(world),methods:{bytes:heap.bytes,readPointer:heap.readPointer,writePointer:heap.writePointer},images:createNativeTextureImages(world),raw:createNativeRawMemory(world)});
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
function scene(f,random){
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
  if(random()<0.3){const rows=int(random,1,3),storage=f.alloc(rows*0x90);storage.fill(0);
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
 const {heap}=f,live=v=>{try{return [...heap.bytes(v)];}catch(error){return error.message;}};
 f.calls.length=0;f.stacks.length=0;let outcome;
 try{outcome={value:f.api.draw({},f.ballz,f.surface,f.bounds,f.state)??null};}catch(error){outcome={error:`${error.name}: ${error.message}`};}
 Object.assign(heap,f.methods);
 const textures=f.list.map(t=>{const all=[live(t)];try{const d=heap.readPointer(t,0x134);all.push(live(d));for(let k=0;k<10;k++){const v=heap.readPointer(d,0x154+k*4);if(v)all.push(live(v),live(heap.readPointer(v,4)));}}catch(error){all.push(error.message);}return all;});
 return {outcome,pixels:[...f.pixels],ballz:live(f.ballz),model:(()=>{try{return live(heap.owner(f.model));}catch(error){return error.message;}})(),frame:live(f.frame),points:live(f.points),state:live(f.state),textures,paints:f.paints.map(live),
  stacks:f.stacks.map(raw=>[...raw]),frames:heap.stackDiagnostics(),heap:heap.diagnostics(),draws:f.draws(),calls:f.calls,scan:f.world.global665620,rows:live(f.world.global663488)};
}
function compare(name,cases,places,modes=['kernel','checked']){
 const random=generator(name.length*7919),names=Object.keys(faults),pair=modes.map(mode=>fixture(mode));let drawn=0;
 for(let n=0;n<cases;n++){
  // Every fault meets every injection place; a quarter of the cases have none.
  const seed=int(random,1,1e9),fault=n<cases/4?'none':names[n%names.length],at=places[Math.floor(n/names.length)%places.length],nth=int(random,1,12);
  const shared={};
  const states=pair.map(f=>{f.shared=shared;f.at=null;f.inject=null;f.nullLock=false;scene(f,generator(seed));f.at=fault==='none'?null:at;f.nth=nth;f.shells=0;f.locks=0;f.inject=faults[fault];return run(f);});
  assert.deepEqual(states[0],states[1],`${name} case ${n} (${fault} at ${at} ${nth})`);
  if(!states[0].outcome.error)drawn++;
 }
 assert.ok(drawn>cases/4,`${name}: ${drawn} complete draws`);
}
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
