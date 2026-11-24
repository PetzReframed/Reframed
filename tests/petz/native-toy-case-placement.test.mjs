import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeToyCasePlacement} from '../../web/petz/native-toy-case-placement.js';

// A Petz5Filmstrip with RestingA at 0 and three AwayA frames at 1..3.
function fixture(frames){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const sprite=(name,start,rects)=>{const raw=memory.hostServices.allocateNativePetConstruction(rects.length*24),data=new DataView(raw.buffer);
  rects.forEach(([x,y,width,height],i)=>{data.setInt16(i*24,x,true);data.setInt16(i*24+2,y,true);data.setUint16(i*24+8,height,true);data.setUint16(i*24+10,width,true);});
  return{field10:new TextEncoder().encode(`${name}\0`),field14:start,field1c:rects.length,field18:raw};};
 const strip={fieldc:1,field112:0,field148:{field88:2,field84:[sprite('RestingA',0,[[0,0,8,8]]),sprite('AwayA',1,frames)]},field114:{field98:0,field90:0}};
 const calls=[],table={address:0x7001};
 const actor={execution:{field0:table,field3c60:strip}};
 const world={invokeNativeToyCasePlacementVirtual:(receiver,captured,slot,...args)=>{assert.equal(receiver,actor);assert.equal(captured,table);calls.push([slot,...args.map(a=>typeof a==='object'?{...a}:a)]);}};
 return{actor,strip,calls,api:createNativeToyCasePlacement(world)};
}
const rect=(left,top,right,bottom)=>({field0:left,field4:top,field8:right,fieldc:bottom});

test('Case +2cc shows AwayA plus the row offset centred in the cell, bottom-aligned with the cell point',()=>{
 const f=fixture([[0,0,10,10],[-5,-20,20,30],[0,0,4,4]]);
 // Frame 2 (AwayA+1) spans x -5..15, y -20..10; the cell is 100..140 by 50..90.
 f.api.away(f.actor,1,rect(100,50,140,90),{field0:3,field4:-4});
 assert.equal(f.strip.field112,2);
 // Centred: x 110..130; bottom moved to cell bottom 90 + point.y -4 = 86; x shifted by point.x 3.
 assert.deepEqual(f.calls,[[0x2c,rect(113,56,133,86)],[0x1ac,0]]);
});

test('Case placement clamps the rectangle to the cell, right edge first',()=>{
 const f=fixture([[0,0,30,10]]);
 f.api.place(f.actor,1,rect(0,0,20,20),{field0:50,field4:0});
 // 30 wide in a 20 wide cell: the right clamp puts it at -10..20, then the left clamp at 0..30.
 assert.deepEqual(f.calls[0],[0x2c,rect(0,10,30,20)]);
});

// Sprite_Crab (Hermit Crab) loads no away strip (497730), so +3c60 stays 0. The
// original's 4ebbe0 then reads [0+148] in GetCommentIndex 435010 and faults; the
// port leaves the toy unplaced instead (petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md).
test('Case +2cc leaves a toy with no away strip unplaced',()=>{
 for(const film of[null,0]){const f=fixture([[0,0,10,10]]);f.actor.execution.field3c60=film;
  assert.equal(f.api.away(f.actor,0,rect(0,0,20,20),{field0:0,field4:0}),undefined);assert.deepEqual(f.calls,[]);}
});
