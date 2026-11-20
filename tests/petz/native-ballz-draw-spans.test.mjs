import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeSpan} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeFilledCircle} from '../../web/petz/native-filled-circle.js';
import {createNativeThinCircle} from '../../web/petz/native-thin-circle.js';
import {createNativeThickCircle} from '../../web/petz/native-thick-circle.js';
import {createNativeCircleTexture} from '../../web/petz/native-circle-texture.js';
import {createNativeSurfaceLine} from '../../web/petz/native-surface-line.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeBallzLineDrawing} from '../../web/petz/native-ballz-line-drawing.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';

// The Ballz drawing fast paths validate their storage once (native-draw-spans.js)
// and must equal the checked paths they bypass. The checked mode replaces the
// heap's bytes() with an identical wrapper, which makes every span validation
// fail, so the same modules run their checked code. Both modes must give the
// same pixels, stack bytes, record bytes, texture calls, random draws, stack
// frames and errors, including storage freed or heap methods replaced while a
// primitive runs, and pens that leave or misalign within their owner.
function generator(seed){return ()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
const int=(random,low,high)=>low+Math.floor(random()*(high-low+1));
// One fixture per mode and test (building the screen tables is slow); faults
// act on per-case pens, angles and surface copies and restore heap methods.
function fixture(mode,width=48,height=40){
 const random=generator(0x5eed),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserSurfacePlatform(heap);
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(1064);info.fill(0);const header=new DataView(info.buffer,info.byteOffset,info.length);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...platform.hostServices,global662cb0:info,global6626b4:platform.createDisplayContext(),getShell:()=>({field298:24})},stacks=[];
 for(const name of ['FilledCircle','ThinCircle','ThickCircle','ClippedCircle','CircleTexture','HighlightCircle','SurfaceLine'])world[`getNative${name}StackBytes`]=n=>{const raw=new Uint8Array(n).fill(0xa5);stacks.push(raw);return raw;};
 const surfaces=createNativeWorldRendererSurfaces(world),s=surfaces.constructSurface(alloc(0xac));
 surfaces.initializeSurface(s,{field0:0,field4:0,field8:width,fieldc:height},24,0,1,1);
 world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;
 let draws=0;world.nextRandom=()=>(Math.imul(++draws,0x9e3779b1)>>>17)&32767;
 const screen=createNativeScreenSurface(world);screen.constructGlobals(world.global663328);screen.initializeNativeScreenSurface464790(s);
 createNativeLineScanlines(world).constructGlobals(alloc(12),alloc(96));
 world.global663388=Uint8Array.from({length:256},()=>random()*256|0);world.global662cd8=Uint8Array.from({length:1024},()=>random()*256|0);
 const pixels=s.field94;for(let i=0;i<pixels.length;i++)pixels[i]=random()*256|0;
 const record=(n,pointers=[],at=0,size=n)=>{const raw=alloc(size);raw.fill(0);const v=createNativeHeapRecordViews(heap,raw);for(const o of pointers)v.pointers.add(at+o);return v.record(at,n);};
 // Indexed texture: table 5ab550, 64x64 pixels, live repeat periods at +134.
 const texture=record(0x138,[0,0x134]),source=record(0x184),texels=alloc(64*64),calls=[];
 for(let i=0;i<texels.length;i++)texels[i]=random()*256|0;
 texture.field0={address:0x5ab550};texture.field134=source;source.field17c=64;source.field180=64;
 const f={world,heap,s,texture,calls,stacks,alloc,record,inject:null};
 world.invokeNativeTextureSurfaceVirtual=(receiver,table,slot,out)=>{assert.equal(receiver,texture);assert.equal(table.address,0x5ab550);calls.push(slot);
  if(slot===4){f.inject?.();return texels;}if(slot===0x10)return 64;if(slot===8)return;if(slot===0xc){Object.assign(out,{field0:0,field4:0,field8:64,fieldc:64});return out;}assert.fail(`slot ${slot}`);};
 f.pen=record(64,[0x10,0x30,0x3c]);f.parent=record(64,[0x10,0x30,0x3c]);f.angles=record(8);
 if(mode==='checked'){const bytes=heap.bytes;heap.bytes=(...args)=>bytes(...args);}
 assert.equal(nativeRuntimeSpan(s)===null,mode==='checked');
 Object.assign(f,{circle:createNativeSurfaceCircle(world),filled:createNativeFilledCircle(world),thin:createNativeThinCircle(world),thick:createNativeThickCircle(world),texturePrepare:createNativeCircleTexture(world),line:createNativeSurfaceLine(world)});
 const live=v=>{try{return [...heap.bytes(v)];}catch(error){return error.message;}};
 const methods={bytes:heap.bytes,readPointer:heap.readPointer};
 f.run=action=>{calls.length=0;stacks.length=0;let outcome;try{outcome={value:action()};}catch(error){outcome={error:`${error.name}: ${error.message}`};}
  const state={outcome,pixels:[...pixels],calls:[...calls],draws,pen:live(f.pen),parent:live(f.parent),angles:live(f.angles),surface:live(f.target),stacks:stacks.map(raw=>[...raw]),frames:heap.stackDiagnostics(),scan:world.global665620,rows:live(world.global663488)};
  Object.assign(heap,methods);return state;};
 // A copy of the surface record: its pointer words name the same tables and pixels.
 f.copySurface=()=>{const raw=alloc(0xac);raw.set(heap.bytes(s));return createNativeHeapRecordViews(heap,raw).record(0,0xac);};
 f.target=s;
 return f;
}
function circlePen(random,f,{direct=false}={}){
 const size=int(random,2,direct?24:60),left=int(random,-12,52),top=int(random,-12,44),textured=random()<0.5;
 Object.assign(f.pen,{field0:random()<0.05?int(random,1,3):0,field4:int(random,0,255),field8:int(random,-1,255),fieldc:direct?int(random,0,7):int(random,-2,9),field14:int(random,-24,24),flag18:random()<0.5?1:0,
  field1c:[-4,-3,-2,-1,0,1,2,3,6][int(random,0,8)],field20:left,field24:top,field28:left+size+1,field2c:top+size+1,field34:int(random,-260,260),field38:int(random,-2,size+2)});
 f.pen.field10=textured?f.texture:null;f.pen.field30=textured&&random()<0.5?f.angles:null;
 f.angles.field0=int(random,-90,90);f.angles.field4=int(random,-90,90);
 const parentSize=int(random,size,size+30),px=left-int(random,0,parentSize-size),py=top-int(random,0,parentSize-size);
 Object.assign(f.parent,{field0:0,field1c:int(random,-1,6),fieldc:int(random,0,7),field20:px,field24:py,field28:px+parentSize+1,field2c:py+parentSize+1});
 f.pen.field3c=random()<0.2?f.parent:null;
}
function linePen(random,f){
 const textured=random()<0.5;
 Object.assign(f.pen,{field0:random()<0.05?int(random,1,3):0,field4:int(random,0,255),field8:int(random,-1,255),fieldc:int(random,-2,9),field14:int(random,-24,24),flag18:random()<0.5?1:0,
  field1c:int(random,-20,68),field20:int(random,-20,60),field24:int(random,-20,68),field28:int(random,-20,60),field2c:int(random,0,30),field30:int(random,0,30),field34:int(random,-1,255),field38:int(random,-1,2)});
 f.pen.field10=textured?f.texture:null;
}
// Mid-draw faults, injected at the texture lock (which every textured
// primitive reaches before most of its pen and surface reads).
const faults={
 none:null,
 pen:f=>f.heap.hostServices.freeNativePetConstruction(f.heap.owner(f.pen)),
 surface:f=>f.heap.hostServices.freeNativePetConstruction(f.heap.owner(f.target)),
 angles:f=>f.heap.hostServices.freeNativePetConstruction(f.heap.owner(f.angles)),
 readPointer:f=>{const read=f.heap.readPointer;f.heap.readPointer=(...args)=>read(...args);},
 bytes:f=>{const bytes=f.heap.bytes;f.heap.bytes=(...args)=>bytes(...args);},
};
function compare(name,cases,setup,action){
 const random=generator(name.length*7919),names=Object.keys(faults),pair=['fast','checked'].map(mode=>fixture(mode));
 for(let n=0;n<cases;n++){
  const seed=int(random,1,1e9),fault=names[n%names.length],states=pair.map(f=>{
   // Faulted cases free per-case storage, so the shared fixture stays live.
   if(fault!=='none'){f.pen=f.record(64,[0x10,0x30,0x3c]);f.angles=f.record(8);}
   f.target=fault==='surface'?f.copySurface():f.s;
   setup(generator(seed),f,n);f.inject=faults[fault]&&(()=>{f.inject=null;faults[fault](f);});return f.run(()=>action(f,n));});
  assert.deepEqual(states[0],states[1],`${name} case ${n} (${fault})`);
 }
}
test('surface circles over spans equal the checked path, including mid-draw faults',()=>{
 compare('surface circle',360,(random,f)=>circlePen(random,f),f=>f.circle.draw(f.target,f.pen));
});
test('filled, thin and thick bodies over spans equal the checked path',()=>{
 const bodies=['filled','thin','thick'];
 compare('circle body',360,(random,f)=>circlePen(random,f,{direct:true}),(f,n)=>f[bodies[n%3]].draw(f.target,f.pen));
});
test('circle texture preparation over spans equals the checked path, including angle wraps',()=>{
 compare('circle texture',300,(random,f)=>{circlePen(random,f,{direct:true});f.pen.field10=f.texture;f.pen.field30=random()<0.8?f.angles:null;f.angles.field0=int(random,-400,400);f.angles.field4=int(random,-400,400);},
  f=>{const out=createNativeHeapRecordViews(f.heap,f.alloc(4)).record(0,4),size=(f.pen.field28-f.pen.field20-1)|0,bytes=f.texturePrepare.prepare(f.target,f.pen,size,out);return [bytes.byteOffset,bytes.length,out.field0];});
});
test('surface lines over spans equal the checked path, including mid-draw faults',()=>{
 compare('surface line',480,linePen,f=>f.line.draw(f.target,f.pen));
});
test('pens that leave, misalign or lose their owner keep the checked failures',()=>{
 // Each case gives the same outcome in both modes; spans reject or fall back.
 const pens={
  overhanging:f=>{const raw=f.alloc(0x48);raw.fill(0);return f.heap.bytes(raw,0x10);},
  misaligned:f=>{const raw=f.alloc(0x50);raw.fill(0);const v=createNativeHeapRecordViews(f.heap,raw).record(1,0x40);Object.assign(v,{field20:4,field24:4,field28:14,field2c:14,field1c:-1});return f.heap.bytes(raw,1,0x40);},
  freed:f=>{const p=f.record(64);Object.assign(p,{field20:4,field24:4,field28:14,field2c:14});f.heap.hostServices.freeNativePetConstruction(f.heap.owner(p));return p;},
  unowned:()=>new Uint8Array(64),
 };
 const pair=['fast','checked'].map(mode=>fixture(mode));
 for(const [name,make] of Object.entries(pens))for(const draw of ['circle','filled','line']){
  const states=pair.map(f=>{const pen=make(f);return f.run(()=>f[draw].draw(f.s,pen));});
  assert.deepEqual(states[0],states[1],`${name} pen, ${draw}`);
  assert.ok(states[0].outcome.error||name==='overhanging'&&draw!=='circle',`${name} pen, ${draw} fails`);
 }
});
test('spans describe the checked bytes of allocations, views and records',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(64);
 const view=heap.bytes(raw,8,16),rec=createNativeHeapRecordViews(heap,raw).record(12,20);
 for(const [value,offset,length] of [[raw,0,64],[view,8,16],[rec,12,20]]){
  const span=nativeRuntimeSpan(value);assert.equal(span.offset,offset);assert.equal(span.length,length);assert.equal(span.bytes,raw);assert.equal(span.access(),raw);assert.equal(span.direct(),true);
 }
 assert.equal(nativeRuntimeSpan(new Uint8Array(4)),null);assert.equal(nativeRuntimeSpan({}),null);
 const span=nativeRuntimeSpan(raw);heap.hostServices.freeNativePetConstruction(raw);
 assert.throws(()=>span.access(),/allocation that has not been freed/);assert.equal(nativeRuntimeSpan(raw),null);
 const other=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),own=other.hostServices.allocateNativePetConstruction(8);
 const live=nativeRuntimeSpan(own);other.readPointer=(...args)=>args;assert.equal(live.direct(),false);assert.equal(nativeRuntimeSpan(own),null);
});
function lineFixture(mode,random){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n);
 const record=n=>{const raw=alloc(n);raw.fill(0);return createNativeHeapRecordViews(heap,raw).record(0,n);},stacks=[],seen=[];
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),frame=record(0x550),points=record(80),shell=record(8),textures=alloc(32),offset={field0:int(random,-20,20),field4:int(random,-20,20)};
 heap.bytes(ballz).fill(0);textures.fill(0);
 ballz.field184=model;ballz.field150=int(random,0,6);ballz.field10dc=textures;Object.defineProperty(frame,'field544',{value:points});
 const put=(p,o,v,size=4)=>{const a=heap.bytes(p),d=new DataView(a.buffer,a.byteOffset,a.length);if(size===4)d.setInt32(o,v,true);else if(size===2)d.setInt16(o,v,true);else d.setUint8(o,v);};
 const list=[];for(let i=0;i<8;i++){const texture=alloc(0x144);texture.fill(0);put(texture,0x11c,random()<0.5?1:0,1);put(texture,0x120,int(random,-2,3));list.push(texture);if(random()<0.7)heap.writePointer(textures,i*4,texture);}
 const row=0x37d4+int(random,0,3)*40;
 for(let i=0;i<8;i++){put(frame,0x144+i*2,int(random,-2,90),2);put(points,i*10,int(random,-30,30),2);put(points,i*10+2,int(random,-30,30),2);put(model,0x35cc+i,random()<0.1?1:0,1);put(model,0xd7d4+i*4,int(random,-5,160));
  ballz.field9cc[i]=int(random,-1,2);ballz.fielda220[i]=int(random,-8,8);put(ballz,0x78e9+i,random()<0.3?1:0,1);}
 for(const [o,v] of [[0,int(random,0,7)],[4,int(random,0,7)],[8,int(random,-2,9)],[0xc,int(random,-10,150)],[0x10,int(random,-10,150)],[0x14,int(random,-1,160)],[0x18,int(random,-1,255)],[0x1c,int(random,-1,255)],[0x20,int(random,-1,2)]])put(model,row+o,v);
 put(model,0x3228,int(random,0,2));put(shell,4,random()<0.2?1:0,1);
 const index=(row-0x37d4)/40,f={heap,world,ballz,model,frame,points,textures,list,inject:null};
 world.getShell=()=>{f.inject?.();return shell;};
 world.getNativeBallzLineDrawingStackBytes=n=>{const raw=new Uint8Array(n).fill(0xa5);stacks.push(raw);return raw;};
 world.drawNativeSurfaceLine4684a0=(surface,pen)=>{seen.push([...heap.bytes(pen)]);};
 if(mode==='checked'){const bytes=heap.bytes;heap.bytes=(...args)=>bytes(...args);}
 // Half the cases also reach their fault at the recolor call, before the last model and texture reads.
 if(random()<0.5)world.recolorNativeBallzLineTexture492360=(texture,color)=>{f.inject?.();api.recolor(texture,color);};
 const api=createNativeBallzLineDrawing(world),live=v=>{try{return [...heap.bytes(v)];}catch(error){return error.message;}};
 f.run=()=>{let outcome;try{outcome={value:api.line({},ballz,{},null,frame,index,offset)};}catch(error){outcome={error:`${error.name}: ${error.message}`};}
  return {outcome,seen,stacks:stacks.map(raw=>[...raw]),frames:heap.stackDiagnostics(),textures:list.map(live),model:live(model)};};
 return f;
}
test('Ballz line pens over spans equal the checked path, including faults at the recolor and shell calls',()=>{
 const free=(f,v)=>f.heap.hostServices.freeNativePetConstruction(f.heap.owner(v));
 const lineFaults={none:null,model:f=>free(f,f.model),frame:f=>free(f,f.frame),points:f=>free(f,f.points),texture:f=>f.list.forEach(t=>free(f,t)),
  shifted:f=>{f.model.backing=f.heap.bytes(f.heap.owner(f.model),4);},foreign:f=>{f.model.backing=f.heap.bytes(f.points);},
  bytes:f=>{const bytes=f.heap.bytes;f.heap.bytes=(...args)=>bytes(...args);},readPointer:f=>{const read=f.heap.readPointer;f.heap.readPointer=(...args)=>read(...args);}};
 const names=Object.keys(lineFaults),random=generator(4242);let drawn=0;
 for(let n=0;n<500;n++){
  const seed=int(random,1,1e9),fault=names[n%names.length];
  const states=['fast','checked'].map(mode=>{const f=lineFixture(mode,generator(seed));f.inject=lineFaults[fault]&&(()=>{f.inject=null;lineFaults[fault](f);});return f.run();});
  assert.deepEqual(states[0],states[1],`line case ${n} (${fault})`);drawn+=states[0].seen.length;
 }
 assert.ok(drawn>100,`lines reached the raster (${drawn})`);
});
