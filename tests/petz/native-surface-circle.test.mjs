import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const alloc=n=>world.allocateNativePetConstruction(n),s=createNativeWorldRendererSurfaces(world).constructSurface(alloc(0xac));
 s.field14=500;s.field18=500;
 const raw=alloc(64),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0x3c);const p=views.record(0,64);
 p.field20=100;p.field24=100;p.field28=120;p.field2c=120;p.field1c=-1;
 return {heap,world,s,p,api:createNativeSurfaceCircle(world)};
}
test('circle admission clamps fuzz and recenters capped bounds with truncation toward zero',()=>{
 const f=fixture(),seen=[];f.world.drawNativeFilledCircle4657c0=(s,p)=>seen.push([p.field20,p.field24,p.field28,p.field2c,p.fieldc]);
 Object.assign(f.p,{field20:-150,field24:-201,field28:151,field2c:100,fieldc:90});f.s.fieldc=300;f.s.field10=300;
 assert.equal(f.api.draw(f.s,f.p),true);assert.deepEqual(seen,[[-60,-110,61,11,7]]);
 //The tiny-width return precedes even fuzz mutation.
 f.p.field28=f.p.field20+1;f.p.fieldc=-20;assert.equal(f.api.draw(f.s,f.p),false);assert.equal(f.p.fieldc,-20);
 f.p.field28=f.p.field20+2;f.p.fieldc=-20;f.s.fieldc=0;assert.equal(f.api.draw(f.s,f.p),false);assert.equal(f.p.fieldc,0);
});
test('material switch preserves child result low byte and releases through the live surface table',()=>{
 const f=fixture(),seen=[],replacement={address:0x123456};
 for(const [mode,name,result] of [[-4,'Rotated',256],[-3,'Highlight',false],[-2,'Thin',false],[-1,'Filled',false],[0,'Thin',false],[1,'Thick',false],[-5,'Thick',false]]){
  const address={Rotated:'4651e0',Highlight:'467360',Thin:'465a70',Filled:'4657c0',Thick:'466000'}[name];
  f.world[`drawNative${name}Circle${address}`]=(s,p)=>{seen.push(name);s.field0=replacement;return result;};
  f.world.invokeNativeSurfaceCircleVirtual=(s,t,slot)=>{assert.equal(t,replacement);assert.equal(slot,8);seen.push('release');};
  f.p.field1c=mode;assert.equal(f.api.draw(f.s,f.p),mode!==-4);
 }
 assert.deepEqual(seen,['Rotated','release','Highlight','release','Thin','release','Filled','release','Thin','release','Thick','release','Thick','release']);
});
test('parent bypasses viewport only and ellipse calls retain an aliased rectangle without release',()=>{
 const f=fixture();f.p.field20=-30;f.p.field28=-10;f.p.field3c=f.p;
 let count=0;f.world.drawNativeClippedCircle466920=()=>{count++;return 257;};
 assert.equal(f.api.draw(f.s,f.p),true);assert.equal(count,1);
 f.world.drawNativeSurfaceEllipse43f8e0=(s,r,fill,outline)=>{assert.equal(s,f.s);assert.equal(r.field0,-30);r.field4=17;assert.deepEqual([fill,outline],f.p.field0===1?[3,8]:[-1,244]);};
 f.p.field4=3;f.p.field8=8;for(const type of [1,2]){f.p.field0=type;assert.equal(f.api.draw(f.s,f.p),true);assert.equal(f.p.field24,17);}
 f.p.field0=3;assert.equal(f.api.draw(f.s,f.p),false);assert.equal(count,1);
});
test('rotated circle normalizes original signed angle wrap and propagates child failures',()=>{
 const f=fixture();f.p.field1c=-4;f.world.drawNativeRotatedCircle4651e0=()=>1;
 for(const [value,expected] of [[0,128],[256,-128],[129,-1],[-1,-127],[-129,1],[0x7fffffff,-127],[-0x80000000,-128]]){
  f.p.field34=value;assert.equal(f.api.draw(f.s,f.p),true);assert.equal(f.p.field34,expected);
 }
 const failure=new Error('pixel failure');f.world.drawNativeRotatedCircle4651e0=()=>{throw failure;};f.s.field0={address:123};
 let release=false;f.world.invokeNativeSurfaceCircleVirtual=()=>{release=true;};assert.throws(()=>f.api.draw(f.s,f.p),e=>e===failure);assert.equal(release,false);
});
