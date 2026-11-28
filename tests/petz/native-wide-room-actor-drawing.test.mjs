import assert from 'node:assert/strict';
import test from 'node:test';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {drawWideRoomActor,wideRoomDrawingPlacement} from '../../web/petz/native-wide-room-actor-drawing.js';
import {projectWideRoomPlane} from '../../web/petz/wide-room-geometry.js';
import {wideRoomActorAnchor,wideRoomActorProjection,wideRoomProjectPoint,wideRoomUnprojectPoint} from '../../web/petz/wide-room-actor-projection.js';

function scene(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const surface=heap.registerStaticStorage(new Uint8Array(0xac)),pixels=heap.registerStaticStorage(new Uint8Array(28*8));
 const d=new DataView(surface.buffer),at=(x,y)=>(7-y)*28+x*3;
 for(const [off,n] of [[8,24],[20,9],[24,8],[28,28]])d.setInt32(off,n,true);
 heap.writePointer(surface,0x94,pixels);
 for(let i=0;i<pixels.length;i++)pixels[i]=i%173;
 const bounds={field0:-2,field4:0,field8:6,fieldc:8};
 const actor={execution:{field140:-2,field144:0,field148:6,field14c:8}};
 const world={wideRoomForegroundScale:()=>.5};
 return {surface,pixels,d,at,actor,bounds,world};
}
test('only covered projected pixels change on a clipped offscreen actor, including when the scratch plane overlaps the backdrop',()=>{
 const {world,actor,surface,bounds,pixels,d,at}=scene(),expected=pixels.slice();
 const clip={field0:0,field4:4,field8:3,fieldc:8};
 drawWideRoomActor(world,actor,surface,bounds,clip,()=>{
  assert.deepEqual(wideRoomDrawingPlacement(surface),{projection:{x:2,y:8,scale:.5},ox:0,oy:0});
  const ox=d.getInt32(12,true),oy=d.getInt32(16,true);
  for(let y=0;y<8;y++)for(let x=-2;x<6;x++)if(x===1 || (x===5&&y===1))pixels.fill(223,at(x+ox,y+oy),at(x+ox,y+oy)+3);
 });
 // x=1 samples native x=1, while x=3 (native 5) is outside the dirty clip.
 for(let y=4;y<8;y++)expected.fill(223,at(1,y),at(1,y)+3);
 assert.deepEqual(pixels,expected);
 assert.equal(wideRoomDrawingPlacement(surface),undefined);
 assert.equal(d.getInt32(12,true),0);
});
test('a failed draw restores surface pixels and coordinates',()=>{
 const {world,actor,surface,bounds,pixels,d}=scene(),before=pixels.slice();
 assert.throws(()=>drawWideRoomActor(world,actor,surface,bounds,bounds,()=>{pixels[0]=254;throw Error('draw');}),/draw/);
 assert.deepEqual(pixels,before);assert.equal(d.getInt32(12,true),0);
});
test('native frame, erase and pose planes use the same bottom-centred transform and sampling',()=>{
 const {actor,world}=scene(),p=wideRoomActorProjection(world,actor);
 assert.deepEqual(wideRoomActorAnchor(actor),{x:2,y:8});
 const point=wideRoomProjectPoint(p,1,3);
 assert.deepEqual(wideRoomUnprojectPoint(p,point.x,point.y),{x:1,y:3});
 const mask=Uint8Array.from({length:64},(_,i)=>i),native=Uint8Array.from({length:192},(_,i)=>i);
 const output=projectWideRoomPlane({left:-2,top:0,width:8,height:8,mask,native},p);
 assert.deepEqual([output.left,output.top,output.width,output.height],[0,4,4,4]);
 assert.deepEqual([...output.mask.slice(0,4)],[9,11,13,15]);
 assert.deepEqual([...output.native.slice(0,3)],[27,28,29]);
 const mid=projectWideRoomPlane({left:-2,top:0,width:8,height:8,mask},{...p,previousX:-2},.5);
 assert.equal(mid.left,-1);
});

test('a one-pixel Case label stroke between sample centres survives on a patterned backdrop',()=>{
 const {world,actor,surface,bounds,pixels,d,at}=scene();
 actor.execution.field0=NATIVE_CASE_TABLES.root;
 const expected=pixels.slice();
 // At 2:1 the centre sample misses native x=0. It covers exactly half of
 // output column 1, and the transparent half retains the original background.
 drawWideRoomActor(world,actor,surface,bounds,bounds,()=>{
  const ox=d.getInt32(12,true),oy=d.getInt32(16,true);
  for(let y=0;y<8;y++)pixels.fill(252,at(ox,y+oy),at(ox,y+oy)+3);
 });
 for(let y=4;y<8;y++)for(let c=0;c<3;c++){
  const i=at(1,y)+c;expected[i]=Math.round((expected[i]+252)/2);
 }
 assert.deepEqual(pixels,expected);
});
