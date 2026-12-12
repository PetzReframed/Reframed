import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeThinCircle} from '../../web/petz/native-thin-circle.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {NativeFuzzLookup} from '../../web/shared/ball-surface.js';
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
test('thin modes preserve opposite one-pixel edges with actual fuzzy row deltas and no new random samples',()=>{
 const f=fixture(40,40),api=createNativeSurfaceCircle(f.world);let draws=0;const lookup=new NativeFuzzLookup(()=>((++draws)*97)&32767),before=f.draws();
 for(const mode of [0,-2])for(const fuzz of [0,3]){
  f.s.field94.fill(0);Object.assign(f.p,{field20:10,field24:10,field28:18,field2c:18,fieldc:fuzz,field4:8,field8:255,field1c:mode});
  api.draw(f.s,f.p);const expected=new Uint8Array(f.s.field94.length),inside=f.world.global663388[7],edge=f.world.global663388[244];
  for(const [row,span] of lookup.rows(7,fuzz).entries())for(let x=span.start;x<span.end;x++){
   const c=(mode===0?x===span.start:x===span.end-1)?edge:inside;
   expected.set(f.world.global662cd8.subarray(c*4,c*4+3),((23+row)*40+10+x)*3);
  }
  assert.deepEqual(f.s.field94,expected);
 }
 assert.equal(f.draws(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('texture edges retain unshifted row source, selective band wrap, final delta read and live release owner',()=>{
 const f=fixture(12,8),api=createNativeThinCircle(f.world),texture=f.alloc(80),owner=f.alloc(4),replacement=f.alloc(4),table={address:123};
 f.heap.writePointer(owner,0,{address:122});f.heap.writePointer(replacement,0,table);
 Object.assign(f.p,{field20:2,field24:1,field28:6,field2c:5,fieldc:0,field8:9,field14:250,field10:owner});
 f.world.global663530.set([1,3,2],3);
 const sv=createNativeHeapRecordViews(f.heap,f.s);sv.pointers.add(0x2c);const delta=f.heap.bytes(sv.record(0x2c,12).field0),dv=new DataView(delta.buffer,delta.byteOffset,delta.length);
 [1,11,13,777].forEach((n,i)=>dv.setInt16((3+i)*2,n,true));texture[1]=9;texture.set([10,255,4],16);texture.set([2,20],33);
 let released=0;f.world.prepareNativeFilledCircleTexture4643d0=(s,p,size,out)=>{assert.equal(out.field0,0xa5a5a50f|0);out.field0=4;p.field10=replacement;return texture;};
 f.world.invokeNativeThinCircleTextureVirtual=(p,t,slot)=>{assert.equal(p,replacement);assert.equal(t,table);assert.equal(slot,8);released++;};
 for(const mode of [0,-2])for(const selective of [0,1]){
  f.p.field1c=mode;f.p.flag18=selective;f.s.field94.fill(0);api.draw(f.s,f.p);const expected=new Uint8Array(f.s.field94.length);
  for(const [start,count,source] of [[51,1,1],[62,3,16],[75,2,33]])for(let x=0;x<count;x++){
   let index=f.world.global663388[248];
   if(x!==(mode===0?0:count-1)){const value=texture[source+x-(mode===0?1:0)];index=selective&&value>=10?value:(value+250)&255;}
   expected.set(f.world.global662cd8.subarray(index*4,index*4+3),(start+x)*3);
  }
  assert.deepEqual(f.s.field94,expected);
 }
 assert.equal(released,4);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});


