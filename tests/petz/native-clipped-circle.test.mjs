import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeClippedCircle} from '../../web/petz/native-clipped-circle.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeBallzPaint} from '../../web/petz/native-ballz-paint.js';
import {nativePaintballGeometry} from '../../web/shared/paintball-geometry.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {NativeFuzzLookup,rasterNativeClippedCircle} from '../../web/shared/ball-surface.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE} from '../../web/petz/native-texture-ownership.js';
import {createNativeTextureImages,createNativeTextureDataStorage} from '../../web/petz/native-texture-images.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserSurfacePlatform(heap),alloc=n=>heap.hostServices.allocateNativePetConstruction(n);
 const info=alloc(1064);info.fill(0);const header=new DataView(info.buffer,info.byteOffset,info.length);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...platform.hostServices,global662cb0:info,global6626b4:platform.createDisplayContext(),getShell:()=>({field298:24}),getNativeClippedCircleStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const surfaces=createNativeWorldRendererSurfaces(world),s=surfaces.constructSurface(alloc(0xac));surfaces.initializeSurface(s,{field0:0,field4:0,field8:160,fieldc:150},24,0,1,1);s.field94.fill(0);
 world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;let draws=0;world.nextRandom=()=>((++draws)*97)&32767;
 const screen=createNativeScreenSurface(world);screen.constructGlobals(world.global663328);screen.initializeNativeScreenSurface464790(s);
 world.global663388=Uint8Array.from({length:256},(_,i)=>(i+13)&255);world.global662cd8=Uint8Array.from({length:1024},(_,i)=>((i>>2)*7+(i&3)*41)&255);
 const backing=alloc(160);backing.fill(0);const views=createNativeHeapRecordViews(heap,backing);for(const base of [16,80])for(const p of [0x10,0x30,0x3c])views.pointers.add(base+p);
 const child=views.record(16,64),parent=views.record(80,64);child.field3c=parent;child.field4=2;child.field8=8;parent.field20=68;parent.field24=63;parent.field28=92;parent.field2c=87;parent.field1c=-1;
 let referenceDraws=0;const lookup=new NativeFuzzLookup(()=>((++referenceDraws)*97)&32767);
 return {heap,world,alloc,s,child,parent,lookup,api:createNativeClippedCircle(world),draws:()=>draws};
}
function color(f,n){const mapped=f.world.global663388[n===255?244:n===0?245:n===8?7:n===9?248:n];return '#'+[2,1,0].map(c=>f.world.global662cd8[mapped*4+c].toString(16).padStart(2,'0')).join('');}
test('clipped flat outlines match independent pixel masks across fuzz, insets and all clipping sides',()=>{
 const f=fixture(),before=f.draws();let cases=0;
 for(const [x,y] of [[-16,-16],[-16,-6],[-6,-16],[5,5],[-6,8],[-6,-6],[12,0],[-24,0]])for(const outline of [-4,-3,-2,-1,0,1,2,4,9])for(const fuzz of [0,3]){
  const parentFuzz=fuzz?4:0,parentOutline=outline===4?3:outline===0?-3:-1;f.parent.fieldc=parentFuzz;f.parent.field1c=parentOutline;
  const edge=outline===-4||outline===-3?-1:8;
  Object.assign(f.child,{field20:80+x,field24:75+y,field28:90+x,field2c:85+y,fieldc:fuzz,field1c:outline,field8:edge});f.s.field94.fill(0);
  const reference=rasterNativeClippedCircle({parent:{radius:12,fuzz:parentFuzz,outline:parentOutline},geometry:{extent:10,bounds:{left:x,top:y,right:x+10,bottom:y+10}},material:{fuzz,outline,color:color(f,2),outlineColor:edge<0?null:color(f,8)},lookup:f.lookup,paint:true});
  const result=f.api.draw(f.s,f.child),expected=new Uint8Array(f.s.field94.length);assert.equal(result,reference!==null,`${x},${y} outline${outline} fuzz${fuzz}`);
  if(reference)for(let row=0;row<reference.height;row++)for(let col=0;col<reference.width;col++){
   const at=(row*reference.width+col)*4;if(reference.data[at+3])expected.set([reference.data[at+2],reference.data[at+1],reference.data[at]],((149-(75+reference.offsetY+row))*160+80+reference.offsetX+col)*3);
  }
  assert.deepEqual(f.s.field94,expected,`${x},${y} outline${outline} fuzz${fuzz}`);cases++;
 }
 assert.equal(cases,144);assert.equal(f.draws(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('zero and negative child thickness retain the native forced left-edge pixel',()=>{
 const f=fixture();Object.assign(f.child,{field20:76,field24:71,field28:84,field2c:79});
 for(const outline of [0,1]){
  f.child.field1c=outline;f.s.field94.fill(0);assert.equal(f.api.draw(f.s,f.child),true);const expected=new Uint8Array(f.s.field94.length),inside=f.world.global663388[2],edge=f.world.global663388[7];
  for(const [row,span] of f.lookup.rows(7,0).entries())for(let x=span.start;x<span.end;x++){const index=x===span.start?edge:inside;expected.set(f.world.global662cd8.subarray(index*4,index*4+3),((72+row)*160+76+x)*3);}
  assert.deepEqual(f.s.field94,expected,`outline ${outline}`);
 }
});
test('rejected parent overlap still performs both surface acquisitions before returning false',()=>{
 const f=fixture(),calls=[],pixels=f.s.field94;f.s.field0={address:123};f.world.invokeNativeClippedCircleVirtual=(s,t,slot)=>{calls.push(slot);return slot===0x10?480:pixels;};
 Object.assign(f.child,{field20:100,field24:100,field28:110,field2c:110,field1c:-1});
 assert.equal(f.api.draw(f.s,f.child),false);assert.deepEqual(calls,[0x10,4,0x10,4]);assert.ok(pixels.every(n=>n===0));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('clipped textures compose real placement and source locks with independent masked texture pixels',()=>{
 const f=fixture();f.world.getShlGlobals=()=>null;f.world.getNativeCircleTextureStackBytes=n=>new Uint8Array(n);
 const raw=f.alloc(0x144);raw.fill(0);const texture=createNativeTextureStorage(raw);texture.field0=NATIVE_TEXTURE_VTABLE;texture.fieldc=256;texture.field10=256;texture.field14=256;texture.field13c=-1;
 const image=createNativeTextureImages(f.world),source=createNativeTextureDataStorage(f.alloc(0x184));image.constructData(source,null,texture.field4);texture.field134=source;source.field17c=128;source.field180=128;
 const memory=createNativeRawMemory(f.world);memory.allocate(source.field134,65536,2);const pixels=memory.lock(source.field134,0,0);
 const indexAt=(x,y)=>(x%16+(y%16)*3)%15;for(let y=0;y<256;y++)for(let x=0;x<256;x++)pixels[y*256+x]=indexAt(x,y);memory.unlock(source.field134);
 f.child.field10=texture;f.child.field14=250;f.child.fieldc=3;f.parent.fieldc=4;f.parent.field1c=3;
 const before=f.draws();
 for(const [x,y] of [[-16,-6],[-6,8],[-6,-16],[-6,-6]])for(const selective of [0,1])for(const outline of [-2,0,1,4]){
  f.child.field1c=outline;
  f.child.flag18=selective;Object.assign(f.child,{field20:80+x,field24:75+y,field28:90+x,field2c:85+y});f.s.field94.fill(0);
  const rgba=new Uint8ClampedArray(16*16*4);for(let row=0;row<16;row++)for(let col=0;col<16;col++){
   let value=indexAt(col,15-row);if(!selective||value<10)value=(value+250)&255;const at=(row*16+col)*4,palette=f.world.global662cd8;
   rgba.set([palette[value*4+2],palette[value*4+1],palette[value*4],255],at);
  }
  const reference=rasterNativeClippedCircle({parent:{radius:12,fuzz:4,outline:3},geometry:{extent:10,bounds:{left:x,top:y,right:x+10,bottom:y+10}},material:{fuzz:3,outline,color:color(f,2),outlineColor:color(f,8)},lookup:f.lookup,paint:true,source:{width:16,height:16,data:rgba}});
  assert.equal(f.api.draw(f.s,f.child),reference!==null);const expected=new Uint8Array(f.s.field94.length);
  if(reference)for(let row=0;row<reference.height;row++)for(let col=0;col<reference.width;col++){
   const at=(row*reference.width+col)*4;if(reference.data[at+3])expected.set([reference.data[at+2],reference.data[at+1],reference.data[at]],((149-(75+reference.offsetY+row))*160+80+reference.offsetX+col)*3);
  }
  assert.deepEqual(f.s.field94,expected,`texture ${x},${y}, selective${selective}, outline${outline}`);assert.equal(source.field134.fieldc,0);
 }
 assert.equal(f.draws(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
// 466920 indexes the colour table (663388) with the whole colour, and with the whole outline colour when it is not
// negative: an index outside 0..255 draws the byte the original reads beside the table (native-palette-spans.js
// nativeColorTableByte), the same pixels as index 200 holding that byte, and other pixels than 200 holding another.
test('a clipped colour or outline colour outside 0..255 draws the byte the original reads beside the colour table',()=>{
 const draw=(color,edge,table)=>{const f=fixture();Object.assign(f.world.global663388,table);Object.assign(f.child,{field20:80,field24:75,field28:90,field2c:85,fieldc:0,field1c:2,field4:color,field8:edge});f.s.field94.fill(0);f.api.draw(f.s,f.child);return f.s.field94.slice();};
 // [colour, outline colour, the byte read for the one outside]: a negative outline colour takes the colour.
 for(const [color,edge,byte] of [[-1,8,0],[-4,-1,0xc1],[2,300,0]]){
  const outside=draw(color,edge,{}),stand=color<0||color>255?[200,edge]:[color,200];
  assert.deepEqual(outside,draw(...stand,{200:byte}),`colour ${color}, outline colour ${edge}`);
  assert.notDeepEqual(outside,draw(...stand,{200:byte^0xff}),`colour ${color}, outline colour ${edge}: the byte read shows`);
 }
});
test('oversized and nonpositive PaintBall percentages match 474640, 4748d0, 467500 and 466920 pixel output',()=>{
 const f=fixture();f.world.getNativeBallzPaintStackBytes=n=>new Uint8Array(n);
 const paintApi=createNativeBallzPaint(f.world),circleApi=createNativeSurfaceCircle(f.world);
 const paint=f.alloc(0x90),d=new DataView(paint.buffer,paint.byteOffset,paint.length);
 f.parent.field20=68;f.parent.field24=63;f.parent.field28=92;f.parent.field2c=87;f.parent.fieldc=2;f.parent.field1c=-1;
 const parentSize=23,parentExtent=24;
 for(const sizePercent of [-30,0,120,185,620])for(const [dx,dy,dz] of [[0,0,-1],[-1,-1,-1],[1,-1,-1]])for(const fuzz of [0,3]){
  d.fill?.(0);paint.fill(0);
  const length=Math.hypot(dx,dy,dz);
  d.setFloat64(0,dx/length,true);d.setFloat64(8,dy/length,true);d.setFloat64(16,dz/length,true);
  d.setInt32(0x18,sizePercent,true);d.setInt32(0x1c,-1,true);d.setInt32(0x34,-1,true);
  d.setInt32(0x38,2,true);d.setInt32(0x48,-1,true);d.setUint8(0x44,1);
  d.setInt32(0x50,2,true);d.setInt32(0x54,-1,true);d.setInt32(0x58,fuzz,true);d.setInt32(0x68,-1,true);
  const point={};paintApi.prepare(paint,parentSize,point);
  f.s.field94.fill(0);
  const placed=paintApi.place(paint,point,{field0:68,field4:63,field8:92,fieldc:87});
  if(placed){
   f.heap.writePointer(paint,0x88,f.parent);
   const pen=createNativeHeapRecordViews(f.heap,paint);for(const p of [0x10,0x30,0x3c])pen.pointers.add(0x4c+p);
   circleApi.draw(f.s,pen.record(0x4c,64));
   f.heap.writePointer(paint,0x88,null);
  }
  const geometry=nativePaintballGeometry({parentExtent,sizePercent,direction:[dx,dy,dz],project:true});
  const reference=rasterNativeClippedCircle({parent:{radius:12,fuzz:2,outline:-1},geometry,
   material:{fuzz,outline:-1,color:color(f,2),outlineColor:null},lookup:f.lookup,paint:true});
  const expected=new Uint8Array(f.s.field94.length);
  if(reference)for(let row=0;row<reference.height;row++)for(let col=0;col<reference.width;col++){
   const at=(row*reference.width+col)*4;if(reference.data[at+3])expected.set([reference.data[at+2],reference.data[at+1],reference.data[at]],((149-(75+reference.offsetY+row))*160+80+reference.offsetX+col)*3);
  }
  assert.deepEqual(f.s.field94,expected,`size ${sizePercent} dir ${dx},${dy},${dz} fuzz ${fuzz}`);
 }
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
