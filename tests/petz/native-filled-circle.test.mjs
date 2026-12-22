import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeFilledCircle} from '../../web/petz/native-filled-circle.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {NativeFuzzLookup,rasterNativeBall} from '../../web/shared/ball-surface.js';
import {createNativeHighlightCircle} from '../../web/petz/native-highlight-circle.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE} from '../../web/petz/native-texture-ownership.js';
import {createNativeTextureImages,createNativeTextureDataStorage} from '../../web/petz/native-texture-images.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {createNativeLnzTextures} from '../../web/petz/native-lnz-textures.js';
import {createNativeBitmapPaletteTables} from '../../web/petz/native-texture-codec.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';
import {playsceneBmp} from './playscene-fixture.mjs';
function fixture(width=160,height=150){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserSurfacePlatform(heap);
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(1064);info.fill(0);const header=new DataView(info.buffer,info.byteOffset,info.length);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...platform.hostServices,global662cb0:info,global6626b4:platform.createDisplayContext(),getShell:()=>({field298:24}),getNativeFilledCircleStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const surfaces=createNativeWorldRendererSurfaces(world),s=surfaces.constructSurface(alloc(0xac));
 surfaces.initializeSurface(s,{field0:0,field4:0,field8:width,fieldc:height},24,0,1,1);
 s.field94.fill(0);world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;
 let draws=0;world.nextRandom=()=>((++draws)*97)&32767;
 const screen=createNativeScreenSurface(world);screen.constructGlobals(world.global663328);screen.initializeNativeScreenSurface464790(s);
 world.global663388=Uint8Array.from({length:256},(_,i)=>(i+13)&255);world.global662cd8=Uint8Array.from({length:1024},(_,i)=>((i>>2)*7+(i&3)*41)&255);
 const views=createNativeHeapRecordViews(heap,alloc(128));views.pointers.add(32+0x10);views.pointers.add(32+0x3c);const p=views.record(32,64);
 for(let offset=0;offset<64;offset+=4)if(offset!==0x10&&offset!==0x3c)p[`field${offset.toString(16)}`]=0;
 p.field10=null;p.field3c=null;p.field1c=-1;p.field4=2;
 return {heap,world,alloc,s,p,platform,draws:()=>draws};
}
test('shared screen lookup paints exact independent fuzzy spans into the browser DIB without more RNG',()=>{
 const f=fixture();let oracleDraws=0;const lookup=new NativeFuzzLookup(()=>((++oracleDraws)*97)&32767),api=createNativeSurfaceCircle(f.world),before=f.draws();
 for(const [extent,fuzz,color] of [[2,0,0],[4,1,8],[17,3,9],[64,7,255],[128,0,31],[121,7,31]]){
  f.s.field94.fill(0);Object.assign(f.p,{field20:15,field24:11,field28:15+extent,field2c:11+extent,fieldc:fuzz,field4:color});
  assert.equal(api.draw(f.s,f.p),true);
  const size=extent-1,expected=new Uint8Array(f.s.field94.length),mapped=f.world.global663388[color===0?245:color===8?7:color===9?248:color===255?244:color];
  for(const [row,span] of lookup.rows(size,fuzz).entries())for(let x=span.start;x<span.end;x++){
   const offset=((150-11-size+row)*160+15+x)*3;expected.set(f.world.global662cd8.subarray(mapped*4,mapped*4+3),offset);
  }
  assert.deepEqual(f.s.field94,expected,`extent ${extent}, fuzz ${fuzz}, color ${color}`);
 }
 assert.equal(f.draws(),before);assert.equal(before,oracleDraws);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 const context={createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
 const image=f.platform.present(f.s,context),index=((150-1-(150-11-120))*160+15+lookup.rows(120,7)[0].start)*4;
 const paletteIndex=f.world.global663388[31]*4;
 assert.deepEqual([...image.data.subarray(index,index+4)],[f.world.global662cd8[paletteIndex+2],f.world.global662cd8[paletteIndex+1],f.world.global662cd8[paletteIndex],255]);
});
test('pixel start retains native stride divided by three quirk for padded 24-bit rows',()=>{
 const f=fixture(5,8);Object.assign(f.p,{field20:1,field24:1,field28:3,field2c:3});
 createNativeFilledCircle(f.world).draw(f.s,f.p);
 const expected=new Uint8Array(128),index=f.world.global663388[2];expected.set(f.world.global662cd8.subarray(index*4,index*4+3),(6*5+1)*3);
 assert.equal(f.s.field1c,16);assert.deepEqual(f.s.field94,expected);
});
test('texture selection after a callback receives the originally bound scratch even after its frame was freed',()=>{
 const f=fixture(12,8),api=createNativeFilledCircle(f.world),owner=f.alloc(4);
 Object.assign(f.p,{field20:2,field24:1,field28:6,field2c:5,field10:null});
 const colors=f.world.global663388,raw=new Uint8Array(0x24),marker=Error('observed freed stride');
 f.world.getNativeFilledCircleStackBytes=()=>raw;
 Object.defineProperty(f.world,'global663388',{get(){
  f.heap.releaseStackStorage(raw);
  f.p.field10=owner;
  return colors;
 }});
 f.world.prepareNativeFilledCircleTexture4643d0=(_surface,_pen,_size,out)=>{
  assert.throws(()=>out.field0,/freed/);
  throw marker;
 };
 assert.throws(()=>api.draw(f.s,f.p),error=>error===marker);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('texture rows honor signed deltas, band byte wrap, selective colors, and the live release owner',()=>{
 const f=fixture(12,8),api=createNativeFilledCircle(f.world),texture=f.alloc(80),owner=f.alloc(4),replacement=f.alloc(4),table={address:123};
 f.heap.writePointer(owner,0,{address:122});f.heap.writePointer(replacement,0,table);
 Object.assign(f.p,{field20:2,field24:1,field28:6,field2c:5,fieldc:0,field14:250,field10:owner});
 f.world.global663530.set([1,3,2],3);
 const sv=createNativeHeapRecordViews(f.heap,f.s);sv.pointers.add(0x2c);const delta=f.heap.bytes(sv.record(0x2c,12).field0),dv=new DataView(delta.buffer,delta.byteOffset,delta.length);
 [1,11,13,777].forEach((n,i)=>dv.setInt16((3+i)*2,n,true));texture.fill(0);texture[1]=9;texture.set([10,255,4],16);texture.set([2,20],33);
 let releases=0;f.world.prepareNativeFilledCircleTexture4643d0=(s,p,size,out)=>{assert.equal(size,3);assert.equal(out.field0,0xa5a5a50f|0);out.field0=4;p.field10=replacement;return texture;};
 f.world.invokeNativeFilledCircleTextureVirtual=(p,t,slot)=>{assert.equal(p,replacement);assert.equal(t,table);assert.equal(slot,8);releases++;};
 for(const selective of [0,1]){
  f.p.flag18=selective;f.s.field94.fill(0);api.draw(f.s,f.p);
  const expected=new Uint8Array(f.s.field94.length);for(const [pixel,source] of [[51,9],[62,10],[63,255],[64,4],[75,2],[76,20]]){
   const index=selective&&source>=10?source:(source+250)&255;expected.set(f.world.global662cd8.subarray(index*4,index*4+3),pixel*3);
  }
  assert.deepEqual(f.s.field94,expected);
 }
 assert.equal(releases,2);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('a pet texture list paints the same asymmetric rows in a room and in a picture',()=>{
 const f=fixture(40,40),file=playsceneBmp(8,8,8),palette=file.slice(54,1078),tables=createNativeBitmapPaletteTables(palette);
 const cache={field0:null,field4:0,field8:0},module={};
 for(let row=0;row<8;row++)file.fill(20+row,1078+row*8,1078+row*8+8);
 Object.assign(f.world,{
  getShlGlobals:()=>({flag18:0,field518:module,field52c:0,field520:0}),
  getNativeCircleTextureStackBytes:n=>new Uint8Array(n),getNativeTextureCache:()=>cache,
  getNativeBitmapDibPalette:()=>palette,getNativeBitmapPaletteLookup:()=>tables.lookup,getNativeBitmapColorMap:()=>tables.colorMap,
  readNativeLnzTextureRow(_,row){Object.assign(row,{path:new TextEncoder().encode('Coat.bmp\0'),mode:1,end:false});},
  destroyNativeLnzTextureRow(){},updateInitGasGuage(){},reportRawMemoryDiagnostic(){},getLastError:()=>0,
  findResource:()=>file,sizeofResource:()=>file.length,loadResource:()=>file,lockResource:()=>file,freeResource(){},
 });
 const lnz={field8cc:{field0:null,field4:0,field8:0},field8b8:null};
 createNativeLnzTextures(f.world).populate(lnz,{field17c:{field10:{field4:[Uint8Array.of(1,0)],field8:1},field14:0}});
 const texture=lnz.field8cc.field0[0];
 Object.assign(f.p,{field20:10,field24:10,field28:18,field2c:18,field10:texture,fieldc:0});
 f.heap.writePointer(f.heap.bytes(f.p),0x30,null);
 assert.equal(createNativeSurfaceCircle(f.world).draw(f.s,f.p),true);
 const {width,height,indices}=indexedBitmap(file),data=new Uint8ClampedArray(width*height*4);
 indices.forEach((v,i)=>data.set([f.world.global662cd8[4*v+2],f.world.global662cd8[4*v+1],f.world.global662cd8[4*v],255],4*i));
 let draws=0;
 const preview=rasterNativeBall({radius:4,fuzz:0,color:'#000000',source:{width,height,data},
  lookup:new NativeFuzzLookup(()=>((++draws)*97)&32767)});
 const expected=new Uint8Array(f.s.field94.length);
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const at=(y*8+x)*4;
  if(preview.data[at+3])expected.set([preview.data[at+2],preview.data[at+1],preview.data[at]],((39-10-y)*40+10+x)*3);
 }
 assert.deepEqual(f.s.field94,expected);
});

test('default circle path locks real texture variants, samples their pixels and balances cache locks',()=>{
 const f=fixture(40,40);f.world.getShlGlobals=()=>null;f.world.getNativeCircleTextureStackBytes=n=>new Uint8Array(n);
 const raw=f.alloc(0x144);raw.fill(0);const texture=createNativeTextureStorage(raw);texture.field0=NATIVE_TEXTURE_VTABLE;texture.fieldc=256;texture.field10=256;texture.field14=256;texture.field120=-1;
 const images=createNativeTextureImages(f.world),source=createNativeTextureDataStorage(f.alloc(0x184));images.constructData(source,null,texture.field4);texture.field134=source;
 source.field17c=128;source.field180=128;
 const memory=createNativeRawMemory(f.world);memory.allocate(source.field134,65536,2);memory.lock(source.field134,0,0).fill(19);memory.unlock(source.field134);
 Object.assign(f.p,{field20:10,field24:10,field28:18,field2c:18,field10:texture,fieldc:0});
 const penMemory=f.heap.bytes(f.p);f.heap.writePointer(penMemory,0x30,null);
 const api=createNativeSurfaceCircle(f.world),before=f.draws();
 assert.equal(api.draw(f.s,f.p),true);const variant=source.field154[0];assert.ok(variant);assert.equal(variant.fieldc,0);assert.equal(source.field134.fieldc,0);
 const expected=new Uint8Array(f.s.field94.length);let draws=0;const lookup=new NativeFuzzLookup(()=>((++draws)*97)&32767);
 for(const [row,span] of lookup.rows(7,0).entries())for(let x=span.start;x<span.end;x++)expected.set(f.world.global662cd8.subarray(12*4,12*4+3),((23+row)*40+10+x)*3);
 assert.deepEqual(f.s.field94,expected);f.s.field94.fill(0);assert.equal(api.draw(f.s,f.p),true);assert.deepEqual(f.s.field94,expected);
 assert.equal(source.field154[0],variant);assert.equal(variant.fieldc,0);assert.equal(source.field134.fieldc,0);assert.equal(f.draws(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('highlight pixel composition matches independent eight-layer raster on shared browser storage',()=>{
 const f=fixture();f.world.getNativeHighlightCircleStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const palette=Array.from({length:256},(_,i)=>{const at=f.world.global663388[i]*4;return '#'+[2,1,0].map(c=>f.world.global662cd8[at+c].toString(16).padStart(2,'0')).join('');});
 let draws=0;const lookup=new NativeFuzzLookup(()=>((++draws)*97)&32767),api=createNativeHighlightCircle(f.world),before=f.draws();
 for(const radius of [1,7,32,64]){
  f.s.field94.fill(0);Object.assign(f.p,{field20:14,field24:10,field28:14+2*radius,field2c:10+2*radius,field1c:-3});api.draw(f.s,f.p);
  const reference=rasterNativeBall({radius,fuzz:0,color:'#000000',lookup,outline:-3,palette}),expected=new Uint8Array(f.s.field94.length);
  for(let y=0;y<reference.height;y++)for(let x=0;x<reference.width;x++){
   const at=(y*reference.width+x)*4;if(!reference.data[at+3])continue;
   expected.set([reference.data[at+2],reference.data[at+1],reference.data[at]],((149-10-y)*160+14+x)*3);
  }
  assert.deepEqual(f.s.field94,expected,`highlight radius ${radius}`);
 }
 assert.equal(f.draws(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
