import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeThickCircle} from '../../web/petz/native-thick-circle.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {NativeFuzzLookup} from '../../web/shared/ball-surface.js';
function fixture(width=160,height=150){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserSurfacePlatform(heap);
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(1064);info.fill(0);const header=new DataView(info.buffer,info.byteOffset,info.length);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...platform.hostServices,global662cb0:info,global6626b4:platform.createDisplayContext(),getShell:()=>({field298:24}),getNativeThickCircleStackBytes:n=>new Uint8Array(n).fill(0xa5)};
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
test('thick flat outlines use actual inner and outer fuzzy spans, including full outline fallback',()=>{
 const f=fixture(40,40),api=createNativeSurfaceCircle(f.world);let draws=0;const lookup=new NativeFuzzLookup(()=>((++draws)*97)&32767),before=f.draws();
 for(const outline of [1,2,3,5])for(const fuzz of [0,3]){
  f.s.field94.fill(0);Object.assign(f.p,{field20:10,field24:10,field28:18,field2c:18,fieldc:fuzz,field4:8,field8:255,field1c:outline});api.draw(f.s,f.p);
  const expected=new Uint8Array(f.s.field94.length),inside=f.world.global663388[7],edge=f.world.global663388[244],t=outline-1,outer=lookup.rows(7,fuzz),inner=7>2*t?lookup.rows(7-2*t,fuzz):[];
  for(const [row,span] of outer.entries()){
   const width=span.end-span.start;let left=width,center=0;
   if(7>2*t){if(t===0){left=1;center=Math.max(width-2,0);}else if(row>=t&&row<7-t){const target=inner[row-t];center=target.end-target.start;const difference=width-center,candidate=target.start-span.start+t;left=candidate<1?1:candidate>difference?difference:candidate;}}
   for(let x=0;x<width;x++){const color=x>=left&&x<left+center?inside:edge;expected.set(f.world.global662cd8.subarray(color*4,color*4+3),((23+row)*40+10+span.start+x)*3);}
  }
  assert.deepEqual(f.s.field94,expected,`outline${outline} fuzz${fuzz}`);
 }
 assert.equal(f.draws(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('outline1 texture writes two edges on a one-pixel row and skips the first texture pixel',()=>{
 const f=fixture(12,8),api=createNativeThickCircle(f.world),texture=f.alloc(80),owner=f.alloc(4),replacement=f.alloc(4),table={address:123};
 f.heap.writePointer(owner,0,{address:122});f.heap.writePointer(replacement,0,table);
 Object.assign(f.p,{field20:2,field24:1,field28:6,field2c:5,fieldc:0,field8:9,field14:250,field10:owner,field1c:1});f.world.global663530.set([1,4,2],3);
 const sv=createNativeHeapRecordViews(f.heap,f.s);sv.pointers.add(0x2c);const delta=f.heap.bytes(sv.record(0x2c,12).field0),dv=new DataView(delta.buffer,delta.byteOffset,delta.length);[1,11,13,777].forEach((n,i)=>dv.setInt16((3+i)*2,n,true));texture.set([99,10,4],16);
 f.world.prepareNativeFilledCircleTexture4643d0=(s,p,size,out)=>{assert.equal(out.field0,0xa5a5a50f|0);out.field0=4;p.field10=replacement;return texture;};let released=0;
 f.world.invokeNativeThickCircleTextureVirtual=(p,t,slot)=>{assert.equal(p,replacement);assert.equal(t,table);assert.equal(slot,8);released++;};
 for(const selective of [0,1]){f.p.flag18=selective;f.s.field94.fill(0);api.draw(f.s,f.p);const expected=new Uint8Array(f.s.field94.length),edge=f.world.global663388[248];
  for(const pixel of [51,52,62,65,75,76])expected.set(f.world.global662cd8.subarray(edge*4,edge*4+3),pixel*3);
  for(const [pixel,value]of [[63,10],[64,4]]){const index=selective&&value>=10?value:(value+250)&255;expected.set(f.world.global662cd8.subarray(index*4,index*4+3),pixel*3);}assert.deepEqual(f.s.field94,expected);
 }
 assert.equal(released,2);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('wide textured outline uses inner fuzzy placement and skips texture acquisition for the full-border fallback',()=>{
 const f=fixture(40,40),api=createNativeThickCircle(f.world),owner=f.alloc(4),texture=f.alloc(4096);f.heap.writePointer(owner,0,{address:123});texture.fill(4);
 let releases=0,prepares=0;f.world.prepareNativeFilledCircleTexture4643d0=(_s,_p,_size,out)=>{prepares++;out.field0=0;return texture;};f.world.invokeNativeThickCircleTextureVirtual=()=>releases++;
 let draws=0;const lookup=new NativeFuzzLookup(()=>((++draws)*97)&32767);
 for(const outline of [2,3,5]){
  f.s.field94.fill(0);Object.assign(f.p,{field20:10,field24:10,field28:18,field2c:18,fieldc:3,field8:255,field1c:outline,field10:owner,field14:6});
  api.draw(f.s,f.p);const expected=new Uint8Array(f.s.field94.length),edge=f.world.global663388[244],t=outline-1,outer=lookup.rows(7,3),inner=7>2*t?lookup.rows(7-2*t,3):[];
  for(const [row,span]of outer.entries()){let left=span.end-span.start,count=0;if(inner.length&&row>=t&&row<7-t){const target=inner[row-t];count=target.end-target.start;const diff=span.end-span.start-count,candidate=target.start-span.start+t;left=candidate<1?1:candidate>diff?diff:candidate;}
   for(let x=0;x<span.end-span.start;x++){const value=x>=left&&x<left+count?10:edge;expected.set(f.world.global662cd8.subarray(value*4,value*4+3),((23+row)*40+10+span.start+x)*3);}
  }assert.deepEqual(f.s.field94,expected);
 }
 assert.equal(prepares,2);assert.equal(releases,2);
});

