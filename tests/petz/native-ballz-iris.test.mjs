import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBallzIris} from '../../web/petz/native-ballz-iris.js';
import {rotateNativeAddedOffset,rotateHeadPoint,rotateNativeActorPoint} from '../../web/shared/texture-orientation.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeBallzIrisStackBytes:n=>new Uint8Array(n).fill(0xa5)},alloc=n=>world.allocateNativePetConstruction(n),view=(p,n,ptrs=[])=>{const v=createNativeHeapRecordViews(heap,p);for(const o of ptrs)v.pointers.add(o);return v.record(0,n);},data=p=>{const b=heap.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 const model=alloc(0x20000),ballz=view(alloc(0x200),0x200,[0x184]),state=alloc(0x100),frame=view(alloc(0x548),0x548,[0x544]),parent=view(alloc(64),64),points=alloc(40);
 ballz.field184=model;ballz.field150=4;frame.field544=points;for(const [o,v] of [[0x8a0,0],[0x8a4,1],[0x8a8,2],[0x8ac,3],[0xd7dc,23],[0xe7dc,24]])if(Number.isInteger(o))data(model).setInt32(o,v,true);
 data(model).setInt32(0xefdc,-1,true);data(model).setInt32(0x35c0,31,true);data(frame).setInt16(0x148,2,true);Object.assign(parent,{field20:10,field24:20,field28:30,field2c:40});
 const calls=[];world.drawNativeSurfaceCircle467500=(_s,p)=>calls.push({pen:p,color:p.field4,mode:p.field1c,parent:p.field3c,rect:[p.field20,p.field24,p.field28,p.field2c],closure:p.field38,angle:p.field34});
 const draw=()=>createNativeBallzIris(world).draw({},ballz,{},frame,state,0,parent,10,{field0:20,field4:30});return {heap,world,model,ballz,state,frame,parent,points,data,calls,draw};
}
test('open iris clamps animated offset and publishes original parent without eyelid draw',()=>{
 const f=fixture();f.data(f.points).setInt16(20,30,true);f.data(f.points).setInt16(22,40,true);f.draw();assert.equal(f.calls.length,1);assert.deepEqual(f.calls[0].rect,[24,36,28,40]);assert.equal(f.calls[0].parent,f.parent);assert.equal(f.calls[0].color,23);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('an exact paint override colors the eyelid separately from the iris',()=>{
 const f=fixture(),base=new Uint8Array(1024),eyelid=base.slice(),seen=[];
 f.data(f.state).setInt32(0x70,50,true);
 f.world.global662cd8=base;f.world.nativePetPalettes={parts:{base,eyelid}};
 f.world.drawNativeSurfaceCircle467500=()=>seen.push(f.world.global662cd8);
 f.draw();assert.equal(seen.length,2);assert.equal(seen[0],base);assert.equal(seen[1],eyelid);
 assert.equal(f.world.global662cd8,base);
});
test('closed iris reuses actual pen and reloads parent rectangle and model after iris draw',()=>{
 const f=fixture();f.data(f.state).setInt32(0x70,50,true);const original=f.world.drawNativeSurfaceCircle467500;f.world.drawNativeSurfaceCircle467500=(s,p)=>{original(s,p);if(f.calls.length===1){f.parent.field20=13;f.data(f.model).setInt32(0x35c0,44,true);}};f.draw();assert.equal(f.calls.length,2);assert.equal(f.calls[0].pen,f.calls[1].pen);assert.equal(f.calls[1].mode,-4);assert.equal(f.calls[1].color,44);assert.equal(f.calls[1].parent,null);assert.deepEqual(f.calls[1].rect,[13,20,30,40]);assert.equal(f.calls[1].closure,10);assert.equal(f.calls[1].angle,0);
});
test('host renderer failure retains reached local pen and scratch ownership',()=>{const f=fixture();f.world.drawNativeSurfaceCircle467500=()=>{throw Error('renderer');};assert.throws(f.draw,/renderer/);assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:0xac});});

test('rotated eyelid basis publishes its signed angle without allocating mapped vectors',()=>{
 const f=fixture();f.data(f.state).setInt32(0x70,50,true);f.data(f.state).setInt32(0x48,32,true);
 const map=Array.prototype.map;let mappedVectors=0;
 Array.prototype.map=function(...args){
  if(this.length===3&&typeof this[0]==='number'&&typeof this[1]==='number'&&typeof this[2]==='number')mappedVectors++;
  return Reflect.apply(map,this,args);
 };
 try{f.draw();}finally{Array.prototype.map=map;}
 assert.deepEqual(f.calls.map(call=>[call.mode,call.rect,call.angle,call.closure]),[
  [-1,[18,28,22,32],0,0],[-4,[10,20,30,40],-32,10],
 ]);
 assert.equal(mappedVectors,0);
});

test('four half-closed level eyes compute only the angles used by their eyelid geometry',()=>{
 const eyes=Array.from({length:4},()=>fixture());
 for(const f of eyes){
  f.data(f.state).setInt32(0x70,50,true);
  f.data(f.state).setInt32(0x48,32,true);
 }
 const atan2=Math.atan2;
 let angles=0;
 Math.atan2=function(y,x){angles++;return atan2(y,x);};
 try{for(const f of eyes)f.draw();}finally{Math.atan2=atan2;}
 for(const f of eyes)assert.deepEqual(f.calls.map(p=>[p.mode,p.rect,p.angle,p.closure]),[
  [-1,[18,28,22,32],0,0],[-4,[10,20,30,40],-32,10],
 ]);
 // Tilt, up orientation and slant correction. The across orientation enters
 // the interpolated or steep tilt branches, outside this geometry.
 assert.equal(angles,12);
});

test('asymmetric eye frames average independent projections with head rotation on one eye',()=>{
 const f=fixture(),state=f.data(f.state),points=f.data(f.points);
 const left=[3,-2,31],right=[-2,4,-8],head=[4,-1,13],actor={yaw:5,pitch:17,roll:2,tilt:-3};
 f.data(f.model).setInt32(0x74,8,true); // Left eye uses head category 8; right remains category 0.
 for(let axis=0;axis<3;axis++){
  points.setInt8(6+axis,left[axis]);points.setInt8(16+axis,right[axis]);
  state.setInt32(0x54+4*axis,head[axis],true);
 }
 for(const [offset,value] of [[0x40,actor.yaw],[0x48,actor.pitch],[0x44,actor.roll],[0x4c,actor.tilt],[0x70,50],[0x64,-40]]){
  state.setInt32(offset,value,true);
 }
 // Project the up axis with the separate, array-returning reference functions.
 const a=rotateNativeActorPoint(rotateHeadPoint(rotateNativeAddedOffset([0,256,0],left),head),actor);
 const b=rotateNativeActorPoint(rotateNativeAddedOffset([0,256,0],right),actor);
 const up=a.map((value,axis)=>Math.trunc((value+b[axis])/2));
 const angle=(x,y)=>{const n=Math.atan2(x,y)*128/Math.PI;return n<0?-Math.round(-n):Math.round(n);};
 const tilt=angle(up[2],Math.round(Math.hypot(up[0],up[1])))*4;
 assert.ok(Math.abs(tilt)<=64);
 const expected=20-angle(up[0],up[1]); // Left slant +20 at half closure.
 assert.notEqual(expected,20-angle(a[0],a[1]));
 assert.notEqual(expected,20-angle(b[0],b[1]));
 f.draw();assert.equal(f.calls.length,2);assert.equal(f.calls[1].angle,expected);
 const closure=50+Math.trunc(50*tilt/256);
 assert.equal(f.calls[1].closure,Math.trunc(20*closure/100));
});


test('eyelid row count is captured pixel height, not percent or a callback-mutated rectangle',()=>{
 for(const [extent,closure,expected] of [[14,100,14],[20,50,10],[42,25,10]]){
  const f=fixture();f.parent.field2c=20+extent;f.data(f.state).setInt32(0x70,closure,true);
  const record=f.world.drawNativeSurfaceCircle467500;f.world.drawNativeSurfaceCircle467500=(surface,pen)=>{record(surface,pen);if(f.calls.length===1)f.parent.field2c=120;};
  f.draw();assert.equal(f.calls[1].closure,expected);assert.equal(f.calls[1].rect[3],120);
 }
});

test('Hex iris texture uses the iris ball number and leaves the eyelid untextured',()=>{
 const f=fixture(),texture={},seen=[];
 f.world.nativeHexOptions={texturedIrises:true};
 f.data(f.state).setInt32(0x70,50,true);
 f.world.prepareNativeBallzPen458740=(_actor,ballz,pen,state,frame,index)=>{
  assert.equal(ballz,f.ballz);assert.equal(state,f.state);assert.equal(frame,f.frame);assert.equal(index,2);
  pen.field10=texture;pen.field14=30;pen.flag18=1;
 };
 f.world.drawNativeSurfaceCircle467500=(_surface,p)=>seen.push([p.field10,p.field14,p.flag18]);
 f.draw();assert.deepEqual(seen,[[texture,30,1],[null,0,0]]);
 f.world.nativeHexOptions.texturedIrises=false;seen.length=0;f.draw();
 assert.deepEqual(seen,[[null,0,0],[null,0,0]]);
});
