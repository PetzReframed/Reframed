import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomPictureFrame,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativePictureFrameInteractions} from '../../web/petz/native-picture-frame-interactions.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
function fixture(rects=[[0,0,100,100]]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),events=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},global66a820:{field114:0},global66a338:null,getShlGlobals:()=>({flag2d:1}),getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n).fill(165),getNativePictureFrameDestructionStackBytes:(_a,n)=>new Uint8Array(n).fill(165)},picture=createNativeFamilyRoomPictureFrame(world),actor=picture.construct(world.allocateNativePetConstruction(0x402c),{container:'Toyz/Yellow Picture Frame.toy',sha256:NATIVE_PICTURE_FRAME_MODULES['Toyz/Yellow Picture Frame.toy'].sha256}),s=actor.execution;
 Object.assign(s,{field140:20,field144:20,field148:40,field14c:40,field3b64:{},field3b6c:99});
 const storage=heap.registerStaticStorage(new Uint8Array(rects.length*16)),v=createNativeHeapRecordViews(heap,storage);
 rects.forEach((r,i)=>{const out=v.record(i*16,16);[out.field0,out.field4,out.field8,out.fieldc]=r;});
 const region={field0:storage,field4:rects.length,field1c:0,field20:0,field24:100,field28:100,field2c:null};
 world.castNativePictureFrameDropArea=()=>({field0:{}});world.getNativePictureFrameDropRegion=()=>region;
 world.invokeNativePictureFrameInteractionVirtual=(a,t,slot,...args)=>{if(slot===0x28)return createNativeHeapRecordViews(heap,a).record(0x140,16);if(slot===0x214)return a.execution.flag3667;if(slot===0x174){s.flag3669=args[0];events.push(['physical',args[0]]);return;}if(slot===0x2a8){events.push(['sound',...args]);return;}assert.fail('slot'+slot.toString(16));};
 world.releaseNativePictureFrame=(a,...args)=>events.push(['release',...args]);
 const api=createNativePictureFrameInteractions(world),dispose=()=>{s.field3b64=null;picture.deleteActor(actor,1);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,actor,s,region,events,api,dispose};
}
test('drop uses seven-pixel lower margin and full region coverage, including split cells',()=>{
 for(const [rects,mounted]of[[[[0,0,100,46]],false],[[[0,0,100,47]],true],[[[20,20,30,47],[30,20,40,47]],true],[[[20,20,29,47],[30,20,40,47]],false]]){
  const f=fixture(rects);createNativeToyUpdateVirtuals(f.world)(f.actor,f.s.field0,0x19c,11,12);
  assert.equal(f.s.flag3669,Number(!mounted));assert.equal(f.s.field3b6c,mounted?-50000:0);
  assert.deepEqual(f.events,mounted?[['physical',0],['sound',5,-1],['release','MountedA','HangingA']]:[['physical',1],['release',11,12]]);f.dispose();
 }
});
test('native summed intersections retain overlap and nonempty zero-area behavior',()=>{
 const f=fixture([[20,20,30,47],[20,20,30,47]]);f.api.dropped(f.actor,0,0);assert.equal(f.s.flag3669,0);f.dispose();
 for(const rects of[[],[[0,0,100,100]]]){const f=fixture(rects);f.s.field148=20;f.api.dropped(f.actor,0,0);assert.equal(f.s.flag3669,rects.length?0:1);f.dispose();}
});
test('speed above one rejects hanging while equality and unordered comparison retain original branch',()=>{
 for(const [speed,mounted]of[[1,true],[1.0001,false],[NaN,true]]){const f=fixture(),b=f.heap.bytes(f.actor,0x3bd0,8);new DataView(b.buffer,b.byteOffset,8).setFloat64(0,speed,true);f.api.dropped(f.actor,0,0);assert.equal(f.s.flag3669,Number(!mounted));f.dispose();}
});
test('drop queries actual scene candidates, ignores self/cursor and rejects grabbable overlap in the lower margin',()=>{
 const f=fixture(),other=createNativeFamilyRoomPictureFrame(f.world).construct(f.world.allocateNativePetConstruction(0x402c),{container:'Toyz/Yellow Picture Frame.toy',sha256:NATIVE_PICTURE_FRAME_MODULES['Toyz/Yellow Picture Frame.toy'].sha256});
 Object.assign(other.execution,{field140:25,field144:45,field148:35,field14c:55,flag3667:1});
 const list=f.heap.registerStaticStorage(new Uint8Array(8));f.heap.writePointer(list,0,f.actor);f.heap.writePointer(list,4,other);Object.assign(f.world.global66a820,{field114:2,field110:list});
 f.api.dropped(f.actor,7,8);assert.equal(f.s.flag3669,1);f.world.global66a338=other;f.api.dropped(f.actor,7,8);assert.equal(f.s.flag3669,0);
 createNativeFamilyRoomPictureFrame(f.world).deleteActor(other,1);f.dispose();
});
test('dynamic region receives captured manager and expanded snapshot, not a later live rectangle',()=>{
 const f=fixture(),manager={field0:{}};f.region.field2c=manager;f.region.field30=17;
 f.world.invokeNativePictureFrameRegionVirtual=(a,t,slot,index,r)=>{assert.equal(a,manager);assert.equal(t,manager.field0);assert.equal(slot,0);assert.equal(index,17);assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc],[20,20,40,47]);f.s.field14c=90;return 257;};
 f.api.dropped(f.actor,0,0);assert.equal(f.s.flag3669,0);f.dispose();
});
test('native query failure frees borrowed-pointer vector and predicate scratch; host faults retain diagnostic state',()=>{
 for(const nativeCode of[7,undefined]){const f=fixture(),before=f.heap.diagnostics().heapAllocations;f.world.enumerateNativePictureFrameDrop=()=>{throw Object.assign(Error('query'),{nativeCode});};assert.throws(()=>f.api.dropped(f.actor,0,0),/query/);assert.equal(f.heap.diagnostics().heapAllocations,before+(nativeCode?0:1));assert.equal(f.heap.stackDiagnostics().frames,nativeCode?0:1);if(nativeCode)f.dispose();}
});
test('frame click emits code13 and native actor pointer with untouched notice padding',()=>{
 const f=fixture();f.world.queueNativePictureFrameNotice=(_owner,raw)=>{const b=f.heap.bytes(raw);assert.equal(new DataView(b.buffer,b.byteOffset,20).getInt32(0,true),13);assert.equal(f.heap.readPointer(raw,12),f.actor);assert.deepEqual([...b.subarray(4,12)],Array(8).fill(165));assert.deepEqual([...b.subarray(16,20)],Array(4).fill(165));};
 createNativeToyUpdateVirtuals(f.world)(f.actor,f.s.field0,0x194);f.dispose();
});
