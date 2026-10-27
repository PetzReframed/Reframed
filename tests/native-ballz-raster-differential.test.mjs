import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../web/native-screen-surface.js';
import {createNativeLineScanlines} from '../web/native-line-scanlines.js';
import {createNativeSurfaceCircle} from '../web/native-surface-circle.js';
import {createNativeFilledCircle} from '../web/native-filled-circle.js';
import {createNativeThinCircle} from '../web/native-thin-circle.js';
import {createNativeThickCircle} from '../web/native-thick-circle.js';
import {createNativeClippedCircle} from '../web/native-clipped-circle.js';
import {createNativeRotatedCircle} from '../web/native-rotated-circle.js';
import {createNativeCircleTexture} from '../web/native-circle-texture.js';
import {createNativeSurfaceLine} from '../web/native-surface-line.js';
import {createNativeBallzWhiskers} from '../web/native-ballz-whiskers.js';
import {fillNativePaletteSpan,copyNativeTextureSpan} from '../web/native-palette-spans.js';
import {createBrowserSurfacePlatform} from '../web/browser-surface-platform.js';
import * as reference from './native-raster-reference-fixture.mjs';

// The typed-array rasterizers must equal the previous per-channel DataView
// implementations: same pixels, same failing byte after the same partial
// writes, same texture lock/unlock calls, random draws and stack frames.
const implementations={
 current:{filled:createNativeFilledCircle,thin:createNativeThinCircle,thick:createNativeThickCircle,clipped:createNativeClippedCircle,rotated:createNativeRotatedCircle,texture:createNativeCircleTexture,line:createNativeSurfaceLine,whiskers:createNativeBallzWhiskers},
 reference:{filled:reference.createReferenceNativeFilledCircle,thin:reference.createReferenceNativeThinCircle,thick:reference.createReferenceNativeThickCircle,clipped:reference.createReferenceNativeClippedCircle,rotated:reference.createReferenceNativeRotatedCircle,texture:reference.createReferenceNativeCircleTexture,line:reference.createReferenceNativeSurfaceLine,whiskers:reference.createReferenceNativeBallzWhiskers},
};
function generator(seed){return ()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
function fixture(kind,width=48,height=40){
 const random=generator(0x5eed),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserSurfacePlatform(heap);
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(1064);info.fill(0);const header=new DataView(info.buffer,info.byteOffset,info.length);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...platform.hostServices,global662cb0:info,global6626b4:platform.createDisplayContext(),getShell:()=>({field298:24})};
 for(const name of ['FilledCircle','ThinCircle','ThickCircle','ClippedCircle','CircleTexture','HighlightCircle','SurfaceLine','WhiskerLine'])world[`getNative${name}StackBytes`]=n=>new Uint8Array(n).fill(0xa5);
 const surfaces=createNativeWorldRendererSurfaces(world),s=surfaces.constructSurface(alloc(0xac));
 surfaces.initializeSurface(s,{field0:0,field4:0,field8:width,fieldc:height},24,0,1,1);
 world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;
 let draws=0;world.nextRandom=()=>(Math.imul(++draws,0x9e3779b1)>>>17)&32767;
 const screen=createNativeScreenSurface(world);screen.constructGlobals(world.global663328);screen.initializeNativeScreenSurface464790(s);
 createNativeLineScanlines(world).constructGlobals(alloc(12),alloc(96));
 world.global663388=Uint8Array.from({length:256},()=>random()*256|0);world.global662cd8=Uint8Array.from({length:1024},()=>random()*256|0);
 for(let i=0;i<s.field94.length;i++)s.field94[i]=random()*256|0;
 const record=(n,pointers=[])=>{const raw=alloc(n);raw.fill(0);const v=createNativeHeapRecordViews(heap,raw);for(const o of pointers)v.pointers.add(o);return v.record(0,n);};
 // Indexed texture: table 5ab550, 64x64 pixels, live repeat periods at +134.
 const texture=record(0x138,[0,0x134]),source=record(0x184),texels=alloc(64*64),calls=[];
 for(let i=0;i<texels.length;i++)texels[i]=random()*256|0;
 texture.field0={address:0x5ab550};texture.field134=source;source.field17c=64;source.field180=64;
 world.invokeNativeTextureSurfaceVirtual=(receiver,table,slot,out)=>{assert.equal(receiver,texture);assert.equal(table.address,0x5ab550);calls.push(slot);
  if(slot===4)return texels;if(slot===0x10)return 64;if(slot===8)return;if(slot===0xc){Object.assign(out,{field0:0,field4:0,field8:64,fieldc:64});return out;}assert.fail(`slot ${slot}`);};
 const pen=record(64,[0x10,0x30,0x3c]),parent=record(64,[0x10,0x30,0x3c]),angles=record(8),first=record(8),second=record(8);
 const api=Object.fromEntries(Object.entries(implementations[kind]).map(([name,create])=>[name,create(world)]));
 Object.assign(world,{prepareNativeFilledCircleTexture4643d0:api.texture.prepare,drawNativeFilledCircle4657c0:api.filled.draw,drawNativeThinCircle465a70:api.thin.draw,drawNativeThickCircle466000:api.thick.draw,drawNativeClippedCircle466920:api.clipped.draw,drawNativeRotatedCircle4651e0:api.rotated.draw});
 const bytes=v=>[...heap.bytes(v)];
 const state=outcome=>({outcome,pixels:[...s.field94],calls:[...calls],draws,pen:bytes(pen),parent:bytes(parent),angles:bytes(angles),stack:heap.stackDiagnostics(),scan:world.global665620,rows:bytes(world.global663488)});
 const run=action=>{let outcome;try{outcome={value:action()};}catch(error){outcome={error:`${error.name}: ${error.message}`};}return state(outcome);};
 return {world,s,pen,parent,angles,texture,first,second,api,circle:createNativeSurfaceCircle(world),run};
}
const pair=()=>[fixture('current'),fixture('reference')];
const int=(random,low,high)=>low+Math.floor(random()*(high-low+1));
function circlePen(random,f,{direct=false}={}){
 const size=int(random,2,direct?24:60),left=int(random,-12,52),top=int(random,-12,44),textured=random()<0.5;
 Object.assign(f.pen,{field0:0,field4:int(random,0,255),field8:int(random,-1,255),fieldc:direct?int(random,0,7):int(random,-2,9),field14:int(random,-24,24),flag18:random()<0.5?1:0,
  field1c:[-4,-3,-2,-1,0,1,2,3,6][int(random,0,8)],field20:left,field24:top,field28:left+size+1,field2c:top+size+1,field34:int(random,-260,260),field38:int(random,-2,size+2)});
 f.pen.field10=textured?f.texture:null;f.pen.field30=textured&&random()<0.5?f.angles:null;
 f.angles.field0=int(random,-90,90);f.angles.field4=int(random,-90,90);
 const parentSize=int(random,size,size+30),px=left-int(random,0,parentSize-size),py=top-int(random,0,parentSize-size);
 Object.assign(f.parent,{field0:0,field1c:int(random,-1,6),fieldc:direct?int(random,0,7):int(random,0,7),field20:px,field24:py,field28:px+parentSize+1,field2c:py+parentSize+1});
 f.pen.field3c=random()<0.3?f.parent:null;
}
test('span writers match per-channel DataView writes at every view edge',()=>{
 const random=generator(7);
 for(let n=0;n<6000;n++){
  const sizes=[int(random,0,40),random()<0.5?1024:int(random,0,1030),int(random,0,30)],seed=int(random,1,1e9);
  const at=int(random,-4,44),count=int(random,-2,16),source=int(random,-3,32),index=int(random,-300,300),selective=random()<0.5,shift=int(random,-20,20),textured=n%2===1;
  const make=()=>{const r=generator(seed);return sizes.map(size=>Uint8Array.from({length:size},()=>r()*256|0));};
  const [pixels,palette,texture]=make(),[expected,colors,input]=make();
  let error=null,expectedError=null;
  try{if(textured)copyNativeTextureSpan(pixels,palette,at,texture,source,count,selective,shift);else fillNativePaletteSpan(pixels,palette,at,count,index);}catch(e){error=`${e.name}: ${e.message}`;}
  try{const out=new DataView(expected.buffer),pal=new DataView(colors.buffer),tex=new DataView(input.buffer);
   for(let i=0;i<count;i++){let value=index;if(textured){value=tex.getUint8(source+i);if(selective?value<10:shift!==0)value=(value+shift)&255;}for(let c=0;c<3;c++)out.setUint8(at+i*3+c,pal.getUint8((value&255)*4+c));}
  }catch(e){expectedError=`${e.name}: ${e.message}`;}
  assert.equal(error,expectedError,`case ${n}`);assert.deepEqual(pixels,expected,`case ${n}`);
 }
 // Views sharing one buffer keep the per-byte order, including overlap.
 const shared=new Uint8Array(64).map((_,i)=>i*7),copy=shared.slice(),palette=shared.subarray(0,32),pixels=shared.subarray(6,40);
 fillNativePaletteSpan(pixels,palette,0,5,1);
 const out=new DataView(copy.buffer,6,34),pal=new DataView(copy.buffer,0,32);for(let i=0;i<5;i++)for(let c=0;c<3;c++)out.setUint8(i*3+c,pal.getUint8(4+c));
 assert.deepEqual(shared,copy);
});
function compare(name,cases,setup,action){
 const [current,previous]=pair(),random=generator(name.length*7919);
 for(let n=0;n<cases;n++){
  const seed=int(random,1,1e9),states=[current,previous].map(f=>{setup(generator(seed),f,n);return f.run(()=>action(f,n));});
  assert.deepEqual(states[0],states[1],`${name} case ${n}`);
 }
}
test('surface circles match the previous rasterizers for every material, fuzz and clip',()=>{
 compare('surface circle',800,(random,f)=>circlePen(random,f),f=>f.circle.draw(f.s,f.pen));
});
test('direct circle bodies match the previous rasterizers past surface edges',()=>{
 const bodies=['filled','thin','thick','clipped','rotated'];
 compare('direct circle',1000,(random,f,n)=>{circlePen(random,f,{direct:true});if(bodies[n%5]==='clipped')f.pen.field3c=f.parent;if(bodies[n%5]==='rotated')f.pen.field10=null;},(f,n)=>f.api[bodies[n%5]].draw(f.s,f.pen));
});
test('surface lines match the previous rasterizer for fills, outlines, textures and fuzz',()=>{
 const line=(random,f)=>{
  const textured=random()<0.5;
  Object.assign(f.pen,{field0:0,field4:int(random,0,255),field8:int(random,-1,255),fieldc:int(random,-2,9),field14:int(random,-24,24),flag18:random()<0.5?1:0,
   field1c:int(random,-20,68),field20:int(random,-20,60),field24:int(random,-20,68),field28:int(random,-20,60),field2c:int(random,0,30),field30:int(random,0,30),field34:int(random,-1,255),field38:int(random,-1,2)});
  f.pen.field10=textured?f.texture:null;
 };
 compare('surface line',1000,line,f=>f.api.line.draw(f.s,f.pen));
});
test('whisker rasters match the previous single-pixel writer',()=>{
 compare('whisker',600,(random,f)=>{Object.assign(f.first,{field0:int(random,-4,52),field4:int(random,-4,44)});Object.assign(f.second,{field0:int(random,-4,52),field4:int(random,-4,44)});f.pen.field4=int(random,-300,300);},f=>f.api.whiskers.raster(f.s,f.first,f.second,f.pen.field4));
});
