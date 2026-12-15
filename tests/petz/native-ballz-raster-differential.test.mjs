import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeFilledCircle} from '../../web/petz/native-filled-circle.js';
import {createNativeThinCircle} from '../../web/petz/native-thin-circle.js';
import {createNativeThickCircle} from '../../web/petz/native-thick-circle.js';
import {createNativeClippedCircle} from '../../web/petz/native-clipped-circle.js';
import {createNativeRotatedCircle} from '../../web/petz/native-rotated-circle.js';
import {createNativeCircleTexture} from '../../web/petz/native-circle-texture.js';
import {createNativeSurfaceLine} from '../../web/petz/native-surface-line.js';
import {createNativeBallzWhiskers} from '../../web/petz/native-ballz-whiskers.js';
import {fillNativePaletteSpan,copyNativeTextureSpan,copyNativeTextureSpanAt,tryCopyPackedNativeTextureSpan} from '../../web/petz/native-palette-spans.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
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
test('a plain grey circle fills its wide BGR rows in bulk with native pixel parity',()=>{
 const counts=[],results=pair().map(f=>{
  Object.assign(f.pen,{field0:0,field4:42,field8:42,fieldc:0,field10:null,field1c:-1,
   field20:12,field24:12,field28:37,field2c:37,field3c:null});
  f.world.global663388[42]=42;f.world.global662cd8.set([117,117,117,0],42*4);
  const buffer=f.s.field94.buffer,fill=Uint8Array.prototype.fill,widths=[];
  Uint8Array.prototype.fill=function(value,start,end){
   if(this.buffer===buffer&&value===117)widths.push(end-start);
   return fill.call(this,value,start,end);
  };
  try{return f.run(()=>f.circle.draw(f.s,f.pen));}finally{Uint8Array.prototype.fill=fill;counts.push(widths);}
 });
 assert.deepEqual(results[0],results[1]);assert.equal(results[0].outcome.value,true);
 assert.ok(counts[0].length>=16&&counts[0].reduce((a,b)=>a+b,0)>900,'expected wide circle rows to use contiguous byte fills');
 assert.deepEqual(counts[1],[]);
});

test('a solid coloured circle writes four BGR pixels with three packed stores',()=>{
 const stores=[],results=pair().map(f=>{
  Object.assign(f.pen,{field0:0,field4:42,field8:42,fieldc:0,field10:null,field1c:-1,
   field20:12,field24:12,field28:37,field2c:37,field3c:null});
  f.world.global663388[42]=42;
  f.world.global662cd8.set([11,53,177,0],42*4);
  const buffer=f.s.field94.buffer,write=DataView.prototype.setUint32;
  let count=0;
  DataView.prototype.setUint32=function(offset,value,littleEndian){
   if(this.buffer===buffer)count++;
   return write.call(this,offset,value,littleEndian);
  };
  try{return f.run(()=>f.circle.draw(f.s,f.pen));}
  finally{DataView.prototype.setUint32=write;stores.push(count);}
 });
 assert.deepEqual(results[0],results[1]);
 assert.equal(results[0].outcome.value,true);
 assert.ok(stores[0]>=225,'expected packed stores for at least 300 coloured pixels');
 assert.equal(stores[0]%3,0);
 assert.equal(stores[1],0);
});

test('wide grey spans retain shared and aliased stores and the first out-of-range fault',()=>{
 const palette=Uint8Array.of(117,117,117,0),shared=new Uint8Array(new SharedArrayBuffer(30));
 const alias=new Uint8Array(30);alias.set(palette);
 const clipped=new Uint8Array(28),buffers=new Set([shared.buffer,alias.buffer,clipped.buffer]);
 const fill=Uint8Array.prototype.fill;let bulk=0;
 Uint8Array.prototype.fill=function(...args){if(buffers.has(this.buffer))bulk++;return fill.apply(this,args);};
 try{
  fillNativePaletteSpan(shared,palette,3,9,0);
  fillNativePaletteSpan(alias,alias,3,9,0);
  assert.throws(()=>fillNativePaletteSpan(clipped,palette,3,9,0),RangeError);
 }finally{Uint8Array.prototype.fill=fill;}
 assert.deepEqual([...shared],[0,0,0,...Array(27).fill(117)]);
 assert.ok(alias.every(v=>v===117));
 assert.deepEqual([...clipped],[0,0,0,...Array(25).fill(117)]);
 assert.equal(bulk,0);
});

test('short textured rows use scalar writes and long rows pack complete BGR quartets across unaligned tails',()=>{
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*73+91)&255);
 const texture=Uint8Array.from({length:272},(_,i)=>[0,255,9,10,34,45,231][i%7]);
 for(const offset of [false,true])for(const width of [16,252,256])for(let tail=0;tail<4;tail++){
  const n=width+tail,at=1+tail,storage=new Uint8Array(n*3+12).fill(0x71),expected=storage.slice();
  const pixels=storage.subarray(1),source=offset?5:2;
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)expected[1+at+3*i+c]=palette[texture[source+i]*4+c];
  const get=DataView.prototype.getUint32,set=DataView.prototype.setUint32;
  let reads=0,writes=0;
  try{
   DataView.prototype.getUint32=function(...args){if(this.buffer===palette.buffer)reads++;return get.apply(this,args);};
   DataView.prototype.setUint32=function(...args){if(this.buffer===storage.buffer)writes++;return set.apply(this,args);};
   if(offset)copyNativeTextureSpanAt(pixels,palette,at,texture,3,texture.length-3,2,n,true,0);
   else copyNativeTextureSpan(pixels,palette,at,texture,2,n,false,0);
  }finally{DataView.prototype.getUint32=get;DataView.prototype.setUint32=set;}
  assert.deepEqual(storage,expected);
  assert.deepEqual([reads,writes],width===256?[256,192]:[0,0]);
 }
});
test('authored flat indexed texture groups load each uniform palette colour once',()=>{
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*53+(i>>2)*17)&255);
 const indices=Uint8Array.of(...[0,9,10,253,255].flatMap(i=>[i,i,i,i]),20,21,20,20);
 for(const skip of [false,true])for(const selective of [false,true]){
  palette[249*4+2]++;
  const pixels=new Uint8Array(indices.length*3+4).fill(79),expected=pixels.slice(),reads=[];
  const get=DataView.prototype.getUint32;
  for(let i=0;i<indices.length;i++){
   const index=indices[i];if(skip&&index===253)continue;
   const entry=(selective&&index>=10?index:(index+249)&255)*4;
   expected.set(palette.subarray(entry,entry+3),2+i*3);
  }
  try{
   DataView.prototype.getUint32=function(offset,le){
    if(this.buffer===palette.buffer)reads.push(offset);
    return get.call(this,offset,le);
   };
   assert.equal(tryCopyPackedNativeTextureSpan(pixels,palette,2,indices,0,indices.length,selective,249,skip),true);
  }finally{DataView.prototype.getUint32=get;}
  assert.deepEqual(pixels,expected);
  assert.equal(reads.length,skip?8:9,'one lookup per visible solid quartet and four for the mixed quartet');
 }
});
test('the first packed texture word can be all ones or all zeros after transparent groups',()=>{
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*37+113)&255);
 for(const index of [255,0])for(const skip of [false,true])for(const prefix of [0,8]){
  const texture=new Uint8Array(prefix+21).fill(index);
  texture.fill(253,0,prefix);
  const pixels=new Uint8Array(texture.length*3+6).fill(79),expected=pixels.slice();
  for(let i=0;i<texture.length;i++){
   if(skip&&texture[i]===253)continue;
   const at=texture[i]*4;
   expected.set(palette.subarray(at,at+3),1+i*3);
  }
  assert.equal(tryCopyPackedNativeTextureSpan(pixels,palette,1,texture,0,texture.length,false,0,skip),true);
  assert.deepEqual(pixels,expected);
 }
});
test('authored alternating texture pairs resolve two palette entries per new opaque quartet',()=>{
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*53+(i>>2)*17)&255);
 const texture=Uint8Array.from([3,19,3,19, 3,19,3,19, 253,4,253,4, 1,2,3,4, 17,17,17,17, 255]);
 const get=DataView.prototype.getUint32;
 for(const skip of [false,true])for(const selective of [false,true]){
  const pixels=new Uint8Array(3*texture.length+4).fill(79),expected=pixels.slice();
  for(let i=0;i<texture.length;i++){
   const index=texture[i];if(skip&&index===253)continue;
   const offset=(selective&&index>=10?index:(index+249)&255)*4;
   expected.set(palette.subarray(offset,offset+3),1+i*3);
  }
  const reads=[];
  try{
   DataView.prototype.getUint32=function(...args){if(this.buffer===palette.buffer)reads.push(args[0]);return get.apply(this,args);};
   assert.equal(tryCopyPackedNativeTextureSpan(pixels,palette,1,texture,0,texture.length,selective,249,skip),true);
  }finally{DataView.prototype.getUint32=get;}
  assert.deepEqual(pixels,expected);
  // Selective recolouring maps 4 to 253 and leaves 253 unchanged. With
  // transparency off this pair therefore needs just one packed palette read.
  const pair=skip?[]:selective?[253]:[246,253];
  const entries=[252,selective?19:12,...pair,250,251,252,253,selective?17:10];
  assert.deepEqual(reads,entries.map(index=>index*4));
 }
});

test('authored repeated four-texel patterns reuse packed BGR words within one span',()=>{
 const mixed=[3,15,8,41],holes=[253,17,253,19],solid=[255,255,255,255];
 const texture=Uint8Array.from([mixed,mixed,mixed,holes,holes,mixed,solid,solid].flat());
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*17+(i>>2)*23)&255);
 for(const skip of [false,true])for(const shade of [33,77]){
  palette[8*4]=shade; // selective shift maps index 3 to palette entry 8
  const pixels=new Uint8Array(3+texture.length*3+2).fill(59),expected=pixels.slice();
  for(let i=0;i<texture.length;i++){
   const index=texture[i];if(skip&&index===253)continue;
   const at=(index<10?index+5:index)*4;
   expected.set(palette.subarray(at,at+3),3+i*3);
  }
  const read=DataView.prototype.getUint32;let lookups=0;
  try{
   DataView.prototype.getUint32=function(at,little){
    if(this.buffer===palette.buffer)lookups++;return read.call(this,at,little);
   };
   assert.equal(tryCopyPackedNativeTextureSpan(pixels,palette,3,texture,0,texture.length,true,5,skip),true);
  }finally{DataView.prototype.getUint32=read;}
  assert.deepEqual(pixels,expected);
  assert.equal(lookups,skip?5:13);
 }
});
test('authored mixed and short indexed spans skip repeat-copy ownership checks',()=>{
 const proto=Object.getPrototypeOf(Uint8Array.prototype),descriptor=Object.getOwnPropertyDescriptor(proto,'buffer');
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*17)&255);
 for(const [count,repeated,expectedReads] of [[8,true,6],[32,false,6],[32,true,9]]){
  const texture=Uint8Array.from({length:count},(_,i)=>repeated?i%4:i),pixels=new Uint8Array(count*3);
  const draw=()=>tryCopyPackedNativeTextureSpan(pixels,palette,0,texture,0,count,false,0);
  assert.equal(draw(),true); // Measure a steady draw with its DataViews already established.
  const expected=Uint8Array.from({length:count*3},(_,i)=>palette[texture[Math.floor(i/3)]*4+i%3]);
  pixels.fill(0);
  let reads=0;
  try{
   Object.defineProperty(proto,'buffer',{...descriptor,get(){
    if(this===pixels||this===palette||this===texture)reads++;
    return descriptor.get.call(this);
   }});
   assert.equal(draw(),true);
  }finally{Object.defineProperty(proto,'buffer',descriptor);}
  assert.deepEqual(pixels,expected);assert.equal(reads,expectedReads);
 }
});
test('authored long indexed patterns copy completed BGR groups up to a transparent break',async()=>{
 const proto=Uint8Array.prototype,descriptor=Object.getOwnPropertyDescriptor(proto,'copyWithin'),copy=proto.copyWithin;
 const set=DataView.prototype.setUint32,pattern=[19,4,200,37],palette=Uint8Array.from({length:1024},(_,i)=>(i*67+(i>>>2))&255);
 let pixels,writes=0,bulk=[];
 try{
  proto.copyWithin=function(to,from,end){
   if(this===pixels)bulk.push([to,from,end]);return copy.call(this,to,from,end);
  };
  DataView.prototype.setUint32=function(...args){
   if(this.buffer===pixels?.buffer)writes++;return set.apply(this,args);
  };
  const {tryCopyPackedNativeTextureSpan:paint}=await import('../../web/petz/native-palette-spans.js?repeatTextureRun');
  for(const hole of [false,true]){
   const texture=Uint8Array.from({length:107},(_,i)=>pattern[i%4]);
   if(hole)texture[48]=253;
   const storage=new Uint8Array(texture.length*3+9).fill(83),expected=storage.slice();
   pixels=storage.subarray(2,-2);writes=0;bulk=[];
   for(let i=0;i<texture.length;i++){
    const index=texture[i];if(index===253)continue;
    const at=(index<10?index+5:index)*4;expected.set(palette.subarray(at,at+3),4+i*3);
   }
   assert.equal(paint(pixels,palette,2,texture,0,texture.length,true,5,true),true);
   assert.deepEqual(storage,expected);
   assert.equal(writes,hole?12:6);
   assert.equal(bulk.length,hole?6:4);
   assert.ok(bulk.every(([to,from,end])=>end<=to&&from>=2&&to+end-from<=2+104*3));
  }
 }finally{
  DataView.prototype.setUint32=set;
  if(descriptor)Object.defineProperty(proto,'copyWithin',descriptor);else delete proto.copyWithin;
 }
});
test('authored recolored texture spans read four indices at once and preserve the selective threshold',()=>{
 const texture=Uint8Array.from({length:272},(_,i)=>[255,0,9,10,1,254,11][i%7]);
 const palette=Uint8Array.from({length:1024},(_,i)=>((i>>>2)*37+(i&3)*71)&255);
 for(const selective of [false,true])for(const shift of [-257,253])for(const count of [16,17,256,257,258,259]){
  const storage=new Uint8Array(count*3+12).fill(29),expected=storage.slice(),source=3;
  for(let i=0;i<count;i++){
   const index=texture[source+i],color=(selective&&index>=10?index:(index+shift)&255)*4;
   for(let ch=0;ch<3;ch++)expected[2+3*i+ch]=palette[color+ch];
  }
  const get=DataView.prototype.getUint32,set=DataView.prototype.setUint32;
  let inputs=0,colors=0,writes=0;
  try{
   DataView.prototype.getUint32=function(...args){
    if(this.buffer===texture.buffer)inputs++;
    if(this.buffer===palette.buffer)colors++;
    return get.apply(this,args);
   };
   DataView.prototype.setUint32=function(...args){if(this.buffer===storage.buffer)writes++;return set.apply(this,args);};
   if(selective)copyNativeTextureSpanAt(storage,palette,2,texture,1,texture.length-1,2,count,true,shift);
   else copyNativeTextureSpan(storage,palette,2,texture,source,count,false,shift);
  }finally{DataView.prototype.getUint32=get;DataView.prototype.setUint32=set;}
  assert.deepEqual(storage,expected);
  assert.deepEqual([inputs,colors,writes],count>=256?[64,256,192]:[0,0,0]);
 }
});
test('authored textured spans preserve overlapping palette reads and a truncated write prefix',()=>{
 const texture=Uint8Array.from({length:18},(_,i)=>i%4),alias=Uint8Array.from({length:1024},(_,i)=>i);
 const expected=alias.slice();
 for(let i=0;i<texture.length;i++)for(let c=0;c<3;c++)expected[i*3+2+c]=expected[texture[i]*4+c];
 copyNativeTextureSpan(alias,alias,2,texture,0,18,false,0);
 assert.deepEqual(alias,expected);
 const short=new Uint8Array(51).fill(0x88),prefix=short.slice();
 for(let i=0;i<short.length-1;i++)prefix[1+i]=expected[texture[Math.floor(i/3)]*4+i%3];
 assert.throws(()=>copyNativeTextureSpan(short,expected,1,texture,0,18,true,0),RangeError);
 assert.deepEqual(short,prefix);
});
test('solid coloured spans respect unaligned subview starts and every BGR tail',()=>{
 const palette=Uint8Array.of(243,37,129,0);
 for(let at=0;at<4;at++)for(let count=8;count<12;count++){
  const storage=new Uint8Array(42).fill(73),expected=storage.slice();
  const pixels=storage.subarray(2,40);
  for(let i=0;i<count*3;i++)expected[2+at+i]=palette[i%3];
  fillNativePaletteSpan(pixels,palette,at,count,0);
  assert.deepEqual(storage,expected,`view offset ${at}, length ${count}`);
 }
});

test('authored long solid BGR spans double the painted prefix without touching neighbors',async()=>{
 const prior=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'copyWithin'),copy=Uint8Array.prototype.copyWithin;
 let pixels,copies;
 try{
  Uint8Array.prototype.copyWithin=function(to,from,end){
   if(this===pixels)copies.push([to,from,end]);
   return copy.call(this,to,from,end);
  };
  const {fillNativePaletteSpan:fill}=await import('../../web/petz/native-palette-spans.js?longSolidSpans');
  for(const count of [63,64,65,127,256]){
   const bytes=new Uint8Array(count*3+13).fill(91),expected=bytes.slice();
   const palette=Uint8Array.of(243,31,157,166);
   pixels=bytes.subarray(3,-3);copies=[];
   for(let i=0;i<count*3;i++)expected[5+i]=palette[i%3];
   fill(pixels,palette,2,count,0);
   assert.deepEqual(bytes,expected);
   assert.equal(copies.length,count<64?0:Math.ceil(Math.log2(count/4)));
   for(const [to,from,end] of copies){
    assert.equal(from,2);assert.ok(end<=to);assert.ok(to+end-from<=2+count*3);
   }
  }
 }finally{
  if(prior)Object.defineProperty(Uint8Array.prototype,'copyWithin',prior);
  else delete Uint8Array.prototype.copyWithin;
 }
});

test('solid coloured spans preserve shared, overlapping and truncated byte writes',()=>{
 const palette=Uint8Array.of(11,53,177,0),alias=new Uint8Array(32);
 const shared=new Uint8Array(new SharedArrayBuffer(32)),short=new Uint8Array(31);
 const buffers=new Set([alias.buffer,shared.buffer,short.buffer]);
 const write=DataView.prototype.setUint32;
 let packed=0;
 DataView.prototype.setUint32=function(...args){
  if(buffers.has(this.buffer))packed++;
  return write.apply(this,args);
 };
 alias.set(palette);
 try{
  fillNativePaletteSpan(shared,palette,2,10,0);
  fillNativePaletteSpan(alias,alias,1,10,0);
  assert.throws(()=>fillNativePaletteSpan(short,palette,2,10,0),RangeError);
 }finally{DataView.prototype.setUint32=write;}
 const expected=Uint8Array.from({length:32},(_,i)=>i<2?0:palette[(i-2)%3]);
 assert.deepEqual(shared,expected);
 assert.deepEqual(short,expected.subarray(0,31));
 assert.deepEqual(alias,Uint8Array.from({length:32},(_,i)=>i<31?11:0));
 assert.equal(packed,0);
});

test('solid coloured spans reuse each destination view and sample the current palette',()=>{
 const storage=new Uint8Array(66).fill(61),expected=storage.slice();
 const views=[storage.subarray(1,34),storage.subarray(32,65)];
 const palette=Uint8Array.of(31,47,231,0),seen=new Set();
 const write=DataView.prototype.setUint32;
 DataView.prototype.setUint32=function(...args){
  if(this.buffer===storage.buffer)seen.add(this);
  return write.apply(this,args);
 };
 try{
  for(const index of [0,1,0]){
   palette[1]++;
   fillNativePaletteSpan(views[index],palette,2,9,0);
   for(let i=0;i<27;i++)expected[views[index].byteOffset+2+i]=palette[i%3];
   assert.deepEqual(storage,expected);
  }
 }finally{DataView.prototype.setUint32=write;}
 assert.equal(seen.size,2);
});

test('resized coloured destinations retain byte writes past their original end',
 {skip:typeof ArrayBuffer.prototype.resize!=='function'},()=>{
 const buffer=new ArrayBuffer(24,{maxByteLength:48}),pixels=new Uint8Array(buffer);
 const palette=Uint8Array.of(15,38,199,0);
 fillNativePaletteSpan(pixels,palette,0,8,0);
 buffer.resize(48);
 fillNativePaletteSpan(pixels,palette,24,8,0);
 assert.deepEqual(pixels,Uint8Array.from({length:48},(_,i)=>palette[i%3]));
});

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

test('medium BGR texture spans keep clipped edges and reload live palette and texture values',()=>{
 const count=48,texture=Uint8Array.from({length:64},(_,i)=>i%17);
 const palette=Uint8Array.from({length:1024},(_,i)=>(i*31+17)&255);
 const storage=new Uint8Array(3*count+11).fill(91),pixels=storage.subarray(1);
 for(const [selective,shift] of [[true,0],[true,-9],[false,41]]){
  const expected=storage.slice(),at=2;
  for(let i=0;i<count;i++){
   let index=texture[i+3];if(!selective||index<10)index=(index+shift)&255;
   expected.set(palette.subarray(index*4,index*4+3),1+at+3*i);
  }
  copyNativeTextureSpanAt(pixels,palette,at,texture,1,texture.length-1,2,count,selective,shift);
  assert.deepEqual(storage,expected);
  palette[4]++;texture[3]=1;
 }
 const alias=new Uint8Array(1024);for(let i=0;i<alias.length;i++)alias[i]=(73*i+11)&255;
 const expected=alias.slice();
 for(let i=0;i<count;i++)for(let c=0;c<3;c++)expected[7+3*i+c]=expected[texture[i]*4+c];
 copyNativeTextureSpan(alias,alias,7,texture,0,count,false,0);
 assert.deepEqual(alias,expected);
});
