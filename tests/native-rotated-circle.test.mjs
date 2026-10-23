import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../web/native-screen-surface.js';
import {createNativeSurfaceCircle} from '../web/native-surface-circle.js';
import {createNativeRotatedCircle} from '../web/native-rotated-circle.js';
import {eyelidExtentRows} from '../web/eyelids.js';
import {createBrowserSurfacePlatform} from '../web/browser-surface-platform.js';
import {NativeFuzzLookup} from '../web/ball-surface.js';
function fixture(width=160,height=150){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserSurfacePlatform(heap);
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(1064);info.fill(0);const header=new DataView(info.buffer,info.byteOffset,info.length);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...platform.hostServices,global662cb0:info,global6626b4:platform.createDisplayContext(),getShell:()=>({field298:24}),getNativeThinCircleStackBytes:n=>new Uint8Array(n).fill(0xa5)};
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
test('default rotated material matches independently decoded eyelid cuts across both directions and vertical cases',()=>{
 const f=fixture(40,40),api=createNativeSurfaceCircle(f.world),before=f.draws();
 for(const extent of [8,14])for(const closure of [0,25,55,100])for(const angle of [-128,-100,-64,-32,0,32,64,100,128]){
  f.s.field94.fill(0);Object.assign(f.p,{field20:10,field24:10,field28:10+extent,field2c:10+extent,fieldc:0,field4:9,field1c:-4,field34:angle,field38:Math.trunc(extent*closure/100)});
  const actual=api.draw(f.s,f.p),expected=new Uint8Array(f.s.field94.length),rows=eyelidExtentRows(extent,{closure,angle:closure===0?null:angle}),color=f.world.global663388[248];
  for(let y=0;y<rows.length;y++)for(let x=rows[y].start;x<rows[y].end;x++)expected.set(f.world.global662cd8.subarray(color*4,color*4+3),((40-1-10-y)*40+10+x)*3);
  assert.deepEqual(f.s.field94,expected,`extent${extent} closure${closure} angle${angle}`);assert.equal(actual,Math.trunc(extent*closure/100)-1>=1);
 }
 assert.equal(f.draws(),before);
});
test('empty cut still acquires pixels and second stride; live cut mutation and captured tables are honored',()=>{
 const f=fixture(20,20),api=createNativeRotatedCircle(f.world),table={address:123},calls=[];f.s.field0=table;Object.assign(f.p,{field20:2,field24:2,field28:10,field2c:10,field38:0,field34:0});
 f.world.invokeNativeRotatedCircleVirtual=(surface,captured,slot)=>{calls.push(slot);assert.equal(captured,table);return slot===4?surface.field94:surface.field1c;};
 assert.equal(api.draw(f.s,f.p),false);assert.deepEqual(calls,[16,4,16]);assert.ok(f.s.field94.every(x=>x===0));
 calls.length=0;f.world.invokeNativeRotatedCircleVirtual=(surface,captured,slot)=>{calls.push(slot);if(calls.length===3)f.p.field38=3;return slot===4?surface.field94:surface.field1c;};
 assert.equal(api.draw(f.s,f.p),true);assert.ok(f.s.field94.some(x=>x!==0));
});
test('near180 cut advances skipped signed row deltas and samples only its final rows without texture locks',()=>{
 const f=fixture(20,20);Object.assign(f.p,{field20:2,field24:2,field28:8,field2c:8,field38:3,field34:128,field10:f.alloc(4)});
 f.world.global663530.set([1,2,3,4,5],10);const views=createNativeHeapRecordViews(f.heap,f.s);views.pointers.add(0x2c);const bytes=f.heap.bytes(views.record(0x2c,12).field0),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 [1,20,19,21,20].forEach((x,i)=>d.setInt16((10+i)*2,x,true));createNativeRotatedCircle(f.world).draw(f.s,f.p);
 const expected=new Uint8Array(f.s.field94.length),c=f.world.global663388[2],base=(20-2-5)*20+2;
 for(const [offset,width] of [[61,4],[81,5]])for(let x=0;x<width;x++)expected.set(f.world.global662cd8.subarray(c*4,c*4+3),(base+offset+x)*3);
 assert.deepEqual(f.s.field94,expected);
});
test('rotated cut intersects displaced fuzzy spans in pixel coordinates for both angle signs',()=>{
 const f=fixture(20,20),api=createNativeRotatedCircle(f.world);Object.assign(f.p,{field20:3,field24:2,field28:9,field2c:8,field38:3,fieldc:3});
 f.world.global663530.fill(5,10,15);const views=createNativeHeapRecordViews(f.heap,f.s);views.pointers.add(0x50);const bytes=f.heap.bytes(views.record(0x50,12).field0),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 [-1,20,20,20,20].forEach((x,i)=>d.setInt16((10+i)*2,x,true));
 for(const [angle,start,count] of [[64,3,1],[-64,-1,3]]){
  f.p.field34=angle;f.s.field94.fill(0);api.draw(f.s,f.p);const expected=new Uint8Array(f.s.field94.length),color=f.world.global663388[2];
  for(let row=0;row<5;row++)for(let x=0;x<count;x++)expected.set(f.world.global662cd8.subarray(color*4,color*4+3),(((13+row)*20+3+start+x)*3));
  assert.deepEqual(f.s.field94,expected);
 }
});
