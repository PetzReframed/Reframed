import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeBallzAlignment} from '../../web/petz/native-ballz-alignment.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeStackWords} from '../../web/petz/native-stack-storage.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),views=new Map(),events=[],error={};
 const make=(first,headings)=>{
  const raw=heap.hostServices.allocateNativePetConstruction(0x188),v=createNativeHeapRecordViews(heap,raw).record(0,0x188);
  v.field158=first;v.field154=headings.length;v.field4=raw;
  const headingBytes=heap.hostServices.allocateNativePetConstruction(headings.length*4);nativeStackWords(headingBytes).splice(0,headings.length,...headings);
  v.field144=headingBytes;v.field138=heap.hostServices.allocateNativePetConstruction(headings.length*4);v.field164={header:true};
  const node=new Proxy(v,{get(target,key){return key==='field144'||key==='field138'?nativeStackWords(target[key]):target[key];},set(target,key,value){target[key]=value;return true;}});
  views.set(raw,node);return {raw,node,v};
 };
 const world={getRawFrameNode:(_,raw)=>views.get(raw),getRawFrameErrorState:()=>error};
 return {heap,views,events,error,make,world,api:createNativeBallzAlignment(world),actor:{}};
}
test('native shared heading lookup delegates to ring owner and maps only9999 to zero',()=>{
 const f=fixture(),root=f.make(0,[9999,17]),other=f.make(10,[-85,9998]);root.v.field4=other.raw;other.v.field4=root.raw;
 assert.equal(f.api.getFrameUpdateAlignment(f.actor,root.raw,0),0);
 assert.equal(f.api.getFrameUpdateAlignment(f.actor,root.raw,1),17);
 assert.equal(f.api.getFrameUpdateAlignment(f.actor,root.raw,10),-85);
 assert.throws(()=>f.api.getFrameUpdateAlignment(f.actor,root.raw,5),e=>e.nativeCode===0x24&&e.parameter==='5');
 assert.deepEqual(f.error,{parameter:'5',code:0x24});
});
test('sentinel acquisition returns no fabricated lease; inline release captures index and reloads header owner and headings',()=>{
 const f=fixture(),root=f.make(10,[9998,44]),originalHeader=root.v.field164,replacementHeader={},firstGroup={},secondGroup={};
 root.node.field138[0]=1;
 f.world.acquireRawFrame=(actor,node,frame)=>{assert.equal(actor,f.actor);assert.equal(node,root.raw);assert.equal(frame,10);f.events.push('acquire');root.node.field144[0]=31;return {unusedPointer:true};};
 f.world.lockRawFrameMemory=(_,memory,write,discard)=>{assert.equal(memory,originalHeader);assert.deepEqual([write,discard],[false,false]);f.events.push('lock');root.v.field158=9;root.node.field138[0]=0;return {field496:[firstGroup,secondGroup]};};
 f.world.unlockRawFrameMemory=(_,memory)=>{
  f.events.push(memory);
  if(memory===firstGroup){root.v.field164=replacementHeader;root.node.field144[1]=-19;}
 };
 assert.equal(f.api.getFrameUpdateAlignment(f.actor,root.raw,10),-19);
 assert.deepEqual(f.events,['acquire','lock',firstGroup,replacementHeader]);
});
test('post-acquisition foreign release starts at newly matching node, final heading remains original owner',()=>{
 const f=fixture(),root=f.make(0,[9998,35]),other=f.make(10,[88]);root.v.field4=other.raw;other.v.field4=root.raw;
 f.world.acquireRawFrame=()=>{root.v.field158=-1;root.v.field154=1;other.v.field158=0;f.events.push('acquire');};
 f.world.releaseRawFrame=(_,node,frame)=>{assert.equal(node,other.raw);assert.equal(frame,0);f.events.push('release foreign');root.node.field144[1]=9999;};
 assert.equal(f.api.getFrameUpdateAlignment(f.actor,root.raw,0),0);
 assert.deepEqual(f.events,['acquire','release foreign']);
});
test('release traversal failure after acquire reports native error without invented cleanup',()=>{
 const f=fixture(),root=f.make(0,[9998]);
 f.world.acquireRawFrame=()=>{root.v.field158=1;f.events.push('acquire');};
 f.world.unlockRawFrameMemory=()=>f.events.push('unexpected unlock');
 assert.throws(()=>f.api.getFrameUpdateAlignment(f.actor,root.raw,0),e=>e.nativeCode===0x24);
 assert.deepEqual(f.events,['acquire']);
});
test('failed group unlock leaves header locked and heading reload unreached',()=>{
 const f=fixture(),root=f.make(0,[9998]),group={},error=new Error('host unlock');
 f.world.acquireRawFrame=()=>{root.node.field144[0]=45;};
 f.world.lockRawFrameMemory=()=>({field496:[group]});
 f.world.unlockRawFrameMemory=(_,memory)=>{assert.equal(memory,group);f.events.push('unlock group');throw error;};
 assert.throws(()=>f.api.getFrameUpdateAlignment(f.actor,root.raw,0),value=>value===error);
 assert.deepEqual(f.events,['unlock group']);assert.equal(root.node.field144[0],45);
});

import {createNativeRawFrameHost,nativeRawFrameDirectoryHeader} from '../../web/petz/native-raw-frame-groups.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
test('real warm cache acquisition and inline release balance shared XMemory group/header locks',()=>{
 const f=fixture(),root=f.make(0,[9998]),node=root.v;
 node.field4=node;node.fieldc={field180:null};node.field10=null;node.field180=null;node.field150=1;
 const world={...f.heap.hostServices,getShlGlobals:()=>null,getRawMemoryErrorState:()=>f.error};
 const host=createNativeRawFrameHost(world);Object.assign(world,host.hostServices);
 const raw=createNativeRawMemory(world),headerMemory=f.heap.hostServices.allocateNativePetConstruction(32);
 raw.construct(headerMemory,null);raw.allocate(headerMemory,0xc6a,2);node.field164=headerMemory;
 const headerBytes=raw.lock(headerMemory,0,0);headerBytes.fill(0);
 const header=nativeRawFrameDirectoryHeader(headerBytes),group=host.groups.allocate(node);
 host.groups.allocateMemory(group,128,2);
 const groupBytes=host.groups.lock(group,0,0);groupBytes.fill(0);host.groups.unlock(group);
 header.field496[0]=group;header.fieldc66[0]=84;raw.unlock(headerMemory);
 assert.equal(headerMemory.fieldc,0);assert.equal(group.fieldc,0);
 //Warm data can retain9998; GetAlignment reloads and returns it verbatim.
 assert.equal(createNativeBallzAlignment(world).getFrameUpdateAlignment(f.actor,node,0),9998);
 assert.equal(headerMemory.fieldc,0);assert.equal(group.fieldc,0);
 assert.equal(f.heap.diagnostics().globalLocks,0);
});
