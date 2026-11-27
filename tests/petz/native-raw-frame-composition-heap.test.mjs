import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeRawFrameStorage} from '../../web/petz/native-raw-frame-storage.js';
import {createNativeRawFrameComposition} from '../../web/petz/native-raw-frame-composition.js';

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
test('nonempty difference frames reuse a clean size table across factories and isolate nested poses',()=>{
 const outer=fixture(),inner=fixture();
 const compose=f=>createNativeRawFrameComposition({},f.world).generateDiffFrame('node',f.base,1,2,true);
 const change=(f,delta)=>{f.to.sizeChangeCount=1;f.to.sizeChanges[0]={ball:0,delta};};
 change(outer,7);change(inner,-9);
 assert.equal(compose(outer).sizeChanges[0].delta,7);
 const original=globalThis.Int32Array;
 let allocations=0;
 try{
  globalThis.Int32Array=new Proxy(original,{construct(type,args){
   if(args.length===1&&args[0]===512)allocations++;
   return Reflect.construct(type,args);
  }});
  for(const f of [inner,outer,inner,outer])assert.equal(compose(f).sizeChanges[0].delta,f===inner?-9:7);
  assert.equal(allocations,0);
  const definition=outer.node.field184;
  Object.defineProperty(outer.node,'field184',{configurable:true,get(){
   Object.defineProperty(outer.node,'field184',{value:definition,configurable:true});
   assert.equal(compose(inner).sizeChanges[0].delta,-9);
   return definition;
  }});
  assert.equal(compose(outer).sizeChanges[0].delta,7);
  assert.equal(allocations,1);
  Object.defineProperty(outer.node,'field184',{configurable:true,get(){throw new Error('pose interrupted');}});
  assert.throws(()=>compose(outer),/pose interrupted/);
  assert.equal(compose(inner).sizeChanges[0].delta,-9);
  assert.equal(allocations,2);
 }finally{globalThis.Int32Array=original;}
});
test('scratch aliases retain size trailers and final return reloads a replacement pointer',()=>{
 const f=fixture(),alias=createNativeRawFrameStorage(f.scratch,1);f.scratch.fill(0);alias.points[0]=[1,2,3];alias.sizeChangeCount=1;alias.sizeChanges[0]={ball:0,delta:9};
 const replacement=f.allocate(32);replacement.fill(0);const other=createNativeRawFrameStorage(replacement,1);other.points[0]=[7,8,9];
 f.world.releaseRawFrame=(_actor,_key,index)=>{f.released.push(index);if(index===2)f.node.field7b34=replacement;};
 const result=f.api.generateDiffFrame('node',alias,1,2,true);
 assert.deepEqual([...alias.points[0]],[4,7,10]);assert.equal(alias.sizeChanges[0].delta,9);
 assert.equal(result.bytes,replacement);assert.deepEqual([...result.points[0]],[7,8,9]);assert.deepEqual(f.released,[1,2]);
});


test('scratch adapters reuse across factories while bytes, pointer replacement and lifetime stay live',()=>{
 const f=fixture(),run=()=>createNativeRawFrameComposition({},f.world).generateDiffFrame('node',f.base,1,2,true);
 const first=run();f.base.points[0]=[30,40,50];const second=run();
 assert.equal(second,first);assert.deepEqual([...first.points[0]],[33,45,57]);
 const prior=f.node.field7b34;f.node.field7b34=f.allocate(32);f.node.field7b34.fill(0);
 const replaced=run();assert.notEqual(replaced,first);assert.equal(replaced.bytes,f.node.field7b34);
 f.node.field7b34=prior;f.heap.hostServices.freeNativePetConstruction(prior);
 assert.throws(run,/allocation that has not been freed/);
});
test('shared scratch adapters re-read layout on every factory use',()=>{
 const f=fixture();f.node.field7b34=f.allocate(64);f.node.field7b34.fill(0);
 const base=createNativeRawFrameStorage(f.allocate(64),2);base.bytes.fill(0);base.points[0]=[1,2,3];base.points[1]=[4,5,6];
 f.world.acquireRawFrame=()=>base;
 const run=()=>createNativeRawFrameComposition({},f.world).generateDiffFrame('node',base,1,2,true);
 const one=run();f.node.field150=2;const two=run();
 assert.notEqual(two,one);assert.equal(two.bytes,one.bytes);assert.equal(two.points.length,2);assert.deepEqual([...two.points[1]],[4,5,6]);
 f.node.field150=0;assert.throws(run,/ball count requires/);
});
