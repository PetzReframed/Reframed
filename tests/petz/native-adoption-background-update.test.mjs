import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBackgroundConstruction} from '../../web/petz/native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundUpdate} from '../../web/petz/native-adoption-background-update.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},ctor=createNativeAdoptionBackgroundConstruction(world),parent=ctor.construct(world.allocateNativePetConstruction(0x3c84),module),post=ctor.construct(world.allocateNativePetConstruction(0x3c84),module,'post');post.execution.field3c74=parent;parent.execution.field3c6c=post;return{heap,world,parent,post,api:createNativeAdoptionBackgroundUpdate(world)};}
test('captured local input method obeys live button gates and rejects foreign Host identity',()=>{
 const f=fixture(),host=f.post.execution.field3430.field0;let calls=0;f.world.getShlGlobals=()=>{calls++;return{flag2da:0};};f.post.execution.field0={address:1};f.api.invoke(f.post,host,0);assert.equal(calls,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.throws(()=>f.api.invoke(f.post,{...host},0),/canonical captured background Host/);
});
test('large post captures shell import and readopts the actual selected owning info row',()=>{
 const f=fixture(),s=f.post.execution,p=f.parent.execution,info={id:12},refs=f.world.allocateNativePetConstruction(16);f.heap.writePointer(refs,12,info);p.field3c60=refs;p.field3c64=1;p.flag3c70=1;s.field3c6c=10;s.field3c70=20;
 const shell={flag2da:1,flag2db:0,field2f8:12,field2fc:23};let calls=0;f.world.getShlGlobals=()=>{calls++;f.world.getShlGlobals=()=>{throw Error('import reloaded');};return shell;};
 f.world.getNativeBackgroundFrameBounds=(_strip,out,index)=>{assert.equal(index,2);Object.assign(out,{field0:0,field4:0,field8:10,fieldc:10});return out;};
 let requested;f.world.requestNativePetReadoption409f40=value=>{requested=value;};f.api.invoke(f.post,s.field3430.field0,0);assert.equal(requested,info);assert.equal(calls,3);assert.equal(p.flag3c70,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('small post translates the large board rectangle (stores after the argument push) and reloads live roots after rebuild',()=>{
 const f=fixture(),s=f.parent.execution,post=f.post.execution,host=s.field3430.field0,events=[];s.field3c64=1;post.field3c6c=100;post.field3c70=200;
 f.world.getShlGlobals=()=>({flag2da:1,flag2db:0,field2f8:5,field2fc:5});
 f.world.getNativeBackgroundFrameBounds=(_strip,out)=>Object.assign(out,{field0:0,field4:0,field8:10,fieldc:10});
 f.world.rebuildNativeBackgroundPost1870=actor=>{assert.equal(actor,f.post);post.field0={address:123};s.field0={address:456};};
 f.world.getNativeBackgroundBitmapBounds=(_strip,out)=>Object.assign(out,{field0:1,field4:2,field8:11,fieldc:22});
 f.world.invokeUnknownNativeAdoptionBackgroundUpdateVirtual=(actor,table,slot,value)=>{events.push([actor,table.address,slot,slot===0x2c?[value.field0,value.field4,value.field8,value.fieldc]:value]);};
 f.api.invoke(f.parent,host,0);assert.equal(s.flag3c70,1);assert.deepEqual(events,[[f.post,123,0x2c,[101,202,111,222]],[f.post,123,0x4c,1],[f.parent,456,0x4c,1]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('large post phase8 preserves refresh/rebuild/base/refresh ordering and live flag clear',()=>{
 const f=fixture(),s=f.post.execution,host=s.field3430.field0,shell={flag2:1},events=[],api=createNativeAdoptionBackgroundUpdate(f.world,(receiver,slot)=>{assert.equal(receiver,s.field3430);assert.equal(slot,8);events.push('children');s.field0={address:999};});
 f.world.getShlGlobals=()=>shell;f.world.getCursorSprite=()=>({});
 f.world.refreshNativeBackgroundPets2150=parent=>{assert.equal(parent,f.parent);events.push('lost pets');};
 f.world.rebuildNativeBackgroundPost1870=actor=>{assert.equal(actor,f.post);events.push('thumbnails');s.field0={address:99};};
 f.world.invokeUnknownNativeAdoptionBackgroundUpdateVirtual=(actor,table,slot,...args)=>{assert.equal(actor,f.post);events.push([table.address,slot,...args]);};
 api.invoke(f.post,host,8);assert.equal(shell.flag2,0);assert.deepEqual(events,['lost pets','thumbnails',[99,0x4c,1],'children',[999,0x1f8]]);
});
