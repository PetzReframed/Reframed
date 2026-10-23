import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeRawFrameStorage} from '../web/native-raw-frame-storage.js';
import {createNativeRawFrameComposition} from '../web/native-raw-frame-composition.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)}),allocate=heap.hostServices.allocateNativePetConstruction;
 const scratch=allocate(32),base=createNativeRawFrameStorage(allocate(32),1),from=createNativeRawFrameStorage(allocate(32),1),to=createNativeRawFrameStorage(allocate(32),1);
 for(const frame of [base,from,to]){frame.bytes.fill(0);frame.points[0]=[10,20,30];}
 base.points[0]=[100,200,300];to.points[0]=[13,25,37];
 const node={field150:1,field7b34:scratch,field184:{field89e:0,field74:[0]}},released=[];
 const world={getRawFrameNode:()=>node,acquireRawFrame:(_actor,_node,index)=>index===1?from:to,releaseRawFrame:(_actor,_node,index)=>released.push(index)};
 return {heap,allocate,scratch,base,from,to,node,world,released,api:createNativeRawFrameComposition({},world)};
}
test('DiffFrame projects the actual scratch pointer and writes packed shared bytes',()=>{
 const f=fixture();f.scratch.fill(0xa5);const result=f.api.generateDiffFrame('node',f.base,1,2,true);
 assert.equal(f.node.field7b34,f.scratch);assert.equal(result.bytes,f.scratch);
 assert.deepEqual([...result.points[0]],[103,205,307]);
 assert.equal(new DataView(f.scratch.buffer,f.scratch.byteOffset).getInt16(14,true),103);
 assert.deepEqual(f.released,[1,2]);assert.equal(f.scratch[31],0xa5);
});
test('scratch aliases retain size trailers and final return reloads a replacement pointer',()=>{
 const f=fixture(),alias=createNativeRawFrameStorage(f.scratch,1);f.scratch.fill(0);alias.points[0]=[1,2,3];alias.sizeChangeCount=1;alias.sizeChanges[0]={ball:0,delta:9};
 const replacement=f.allocate(32);replacement.fill(0);const other=createNativeRawFrameStorage(replacement,1);other.points[0]=[7,8,9];
 f.world.releaseRawFrame=(_actor,_key,index)=>{f.released.push(index);if(index===2)f.node.field7b34=replacement;};
 const result=f.api.generateDiffFrame('node',alias,1,2,true);
 assert.deepEqual([...alias.points[0]],[4,7,10]);assert.equal(alias.sizeChanges[0].delta,9);
 assert.equal(result.bytes,replacement);assert.deepEqual([...result.points[0]],[7,8,9]);assert.deepEqual(f.released,[1,2]);
});

