import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeRawFrameCache} from '../../web/petz/native-raw-frame-cache.js';
import {nativeRawFrameOffsetReader,nativeRawFrameStorageData} from '../../web/petz/native-raw-frame-storage.js';
import {createNativeRawFrameHost,createNativeRawFrameGroups,nativeRawFrameDirectoryHeader,nativeRawFrameGroupHeader,nativeRawFrameGroupPointer,NATIVE_RAW_FRAME_GROUP_VTABLE} from '../../web/petz/native-raw-frame-groups.js';

function fixture(){
  const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)});
  const error={code:0,parameter:'',previousCode:0};
  let globals=null;
  const world={...heap.hostServices,getShlGlobals:()=>globals,
    getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic(){throw Error('native diagnostic');}};
  const api=createNativeRawFrameGroups(world),manager={field34:0};
  return {heap,world,api,manager,node:{fieldc:{field180:manager},field10:null},setGlobals:value=>globals=value};
}

test('inline XBallGroup constructor retains exact shared pointer, manager capture and padding',()=>{
  const f=fixture(),group=f.api.allocate(f.node),row=f.api.link(group);
  assert.equal(group.field0,NATIVE_RAW_FRAME_GROUP_VTABLE);
  assert.equal(group.length,0x30);assert.equal(row.field4,row);assert.equal(row.field8,row);
  assert.equal(row.fieldc,f.manager);assert.equal(f.heap.readPointer(group,0x24),row);
  assert.equal(createNativeRawFrameGroups(f.world).link(group),row);
  assert.deepEqual([...group.subarray(0x11,0x14)],[0xa5,0xa5,0xa5]);
  f.api.destroy(group); assert.equal(f.heap.diagnostics().allocatedBytes,0);
});

test('derived allocation and free preserve linked manager byte accounting and destruction detaches',()=>{
  const f=fixture(),group=f.api.allocate(f.node),row=f.api.link(group);
  const head={field4:row,field8:row};row.field4=head;row.field8=head;
  f.api.allocateMemory(group,25,2);assert.equal(f.manager.field34,25);
  f.api.allocateMemory(group,40,2);assert.equal(f.manager.field34,40);
  assert.equal(group.field8,40);
  Object.assign(f.world,createNativeRawFrameHost(f.world).hostServices);
  f.world.freeRawMemory(group);assert.equal(f.manager.field34,0);assert.equal(group.field18,null);
  f.world.allocateRawMemory(group,40,2);assert.equal(f.manager.field34,40);
  f.world.destroyRawMemory(group,1);assert.equal(f.manager.field34,0);
  assert.equal(head.field4,head);assert.equal(head.field8,head);
  assert.equal(f.heap.diagnostics().allocatedBytes,0);
});

test('real XLoad copies BDT resource bytes and releases its source lease before raw lock',()=>{
  const f=fixture(),group=f.api.allocate(f.node),source=new Uint8Array(110);
  const data=new DataView(source.buffer);data.setInt32(0,source.length,true);data.setInt16(4,15,true);
  source.set(new TextEncoder().encode('signature\0'),6);data.setInt16(84+14,123,true);
  const module={},resource={},lease={};let loads=0;
  f.setGlobals({flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0});
  Object.assign(f.world,{
    findResource(owner,name,type){assert.equal(owner,module);assert.equal(name.toUpperCase(),'CAT0');assert.equal(type.toUpperCase(),'BDT');return resource;},
    sizeofResource:()=>source.length,loadResource(){loads++;return lease;},
    lockResource:value=>{assert.equal(value,lease);return source;},freeResource(){loads--;},
  });
  assert.equal(f.api.load(group,'\\PtzFiles\\Cat\\cat0.bdt'),0);assert.equal(loads,0);
  const locked=f.api.lock(group),header=nativeRawFrameGroupHeader(locked);
  assert.deepEqual([...locked],[...source]);assert.equal(header.field4,15);
  const frame=nativeRawFrameGroupPointer(header,84,1);
  assert.equal(frame.points[0][0],123);frame.points[0][0]=-77;
  assert.equal(new DataView(locked.buffer,locked.byteOffset).getInt16(98,true),-77);
  assert.equal(data.getInt16(98,true),123,'source resource remains untouched');
  f.api.unlock(group);f.api.destroy(group);assert.equal(f.heap.diagnostics().allocatedBytes,0);
});

test('opening a packed BHD does not construct an accessor for every animation frame',()=>{
  const f=fixture(),backing=f.heap.hostServices.allocateNativePetConstruction(0xc66+1025*4);
  const define=Object.defineProperty;
  let offsets=0;
  try{
    Object.defineProperty=(object,key,descriptor)=>{
      if(Array.isArray(object)&&object.length===1025)offsets++;
      return define(object,key,descriptor);
    };
    nativeRawFrameDirectoryHeader(backing);
  }finally{
    Object.defineProperty=define;
    f.heap.hostServices.freeNativePetConstruction(backing);
  }
  assert.equal(offsets,0);
});

test('a captured BHD table keeps its bytes across replacements and reads new array entries',()=>{
  const f=fixture(),backing=f.heap.hostServices.allocateNativePetConstruction(0xc66+11);
  const bytes=new DataView(backing.buffer,backing.byteOffset,backing.byteLength);
  const header=nativeRawFrameDirectoryHeader(backing);
  const item=(values,index,name)=>{
    assert.equal(name,'fieldc66');
    if(!Number.isInteger(index)||index<0||index>=values.length)throw Error('outside table');
    return values[index];
  };
  const offsetAt=nativeRawFrameOffsetReader(header,item);
  bytes.setUint32(0xc6a,0xfedcba98,true);
  assert.equal(offsetAt(1),0xfedcba98);
  assert.throws(()=>offsetAt(2),/outside table/);
  const table=header.fieldc66;
  assert.equal(table,header.fieldc66);
  assert.equal(table.length,2);
  table[1]=33;
  table.push(44);
  header.fieldc66=new Uint32Array([55,66]);
  assert.equal(offsetAt(1),33);
  assert.equal(offsetAt(2),44);
  assert.equal(nativeRawFrameOffsetReader(header,item)(1),66);
  const second=nativeRawFrameDirectoryHeader(backing);
  let gets=0;
  Object.defineProperty(second,'fieldc66',{get(){gets++;return [77];}});
  const read=nativeRawFrameOffsetReader(second,item);
  assert.equal(read(0),77);
  assert.equal(read(0),77);
  assert.equal(gets,1);
  f.heap.hostServices.freeNativePetConstruction(backing);
});

test('packed BHD cache pointers and frame offsets alias the original shared allocation',()=>{
  const f=fixture(),backing=f.heap.hostServices.allocateNativePetConstruction(0xc6a);
  backing.fill(0);const header=nativeRawFrameDirectoryHeader(backing),group=f.api.allocate(f.node);
  header.field496[7]=group;header.fieldae[7]=123;header.fieldc66[0]=84;
  assert.equal(f.heap.resolvePointer(new DataView(backing.buffer).getUint32(0x496+7*4,true)),group);
  assert.equal(new DataView(backing.buffer).getInt16(0xae+14,true),123);
  assert.equal(new DataView(backing.buffer).getUint32(0xc66,true),84);
  f.api.destroy(group);f.heap.hostServices.freeNativePetConstruction(backing);
});


test('actual raw cache acquires original bytes through packed BHD then balances native locks',async()=>{
  const {prepareNativeBallzStorage,nativeBallzDwords}=await import('../../web/petz/native-ballz-storage.js');
  const {createNativeRawMemory}=await import('../../web/petz/native-raw-memory.js');
  const {createNativeBallzHeader}=await import('../../web/petz/native-ballz-header.js');
  const {createNativeBallGroupMaster}=await import('../../web/petz/native-ball-group-master.js');
  const f=fixture(),alloc=f.world.allocateNativePetConstruction;
  const node=prepareNativeBallzStorage(f.heap,alloc(0xb220));
  node.field4=node;node.fieldc=node;
  node.field180=createNativeBallGroupMaster(f.world).construct(f.heap.registerStaticStorage(new Uint8Array(0x3c)));
  node.field184=null;node.field10=null;
  node.field158=0;node.field154=1;node.field150=1;
  node.field138=alloc(4);nativeBallzDwords(node.field138)[0]=0;
  node.field14.fill(0);node.field118.fill(0);node.field118.set(new TextEncoder().encode('CAT'));
  const raw=createNativeRawMemory(f.world),memory=raw.construct(alloc(32));raw.allocate(memory,0xc6a,0);
  let backing=raw.lock(memory,0,0);backing.fill(0);nativeRawFrameDirectoryHeader(backing).fieldc66[0]=84;raw.unlock(memory);
  node.field164=memory;
  const source=new Uint8Array(110),data=new DataView(source.buffer);
  data.setInt32(0,110,true);data.setInt16(4,15,true);
  source.set(new TextEncoder().encode('PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)\0'),6);
  data.setInt16(98,321,true);
  const module={},resource={};let loads=0;
  f.setGlobals({flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0});
  const bhd=new Uint8Array(0xc6a),bhdData=new DataView(bhd.buffer);
  for(const [offset,value] of [[0,0xc66],[2,14],[4,15],[6,1],[0xac,1],[0xae,1]])bhdData.setInt16(offset,value,true);
  bhdData.setInt32(0xc,1,true);bhdData.setInt32(0xc66,84,true);
  Object.assign(f.world,{updateInitGasGuage(){},findResource:(_module,_name,type)=>({bytes:type.toUpperCase()==='BHD'?bhd:source}),
    sizeofResource:(_module,res)=>res.bytes.length,loadResource(_module,res){loads++;return res;},
    lockResource:res=>res.bytes,freeResource(){loads--;}});
  const host=createNativeRawFrameHost(f.world);Object.assign(f.world,host.hostServices);
  const actor={},frame=f.world.acquireRawFrame(actor,node,0);
  assert.equal(frame.points[0][0],321);assert.equal(memory.fieldc,0);assert.equal(loads,0);
  backing=raw.lock(memory,0,0);const group=nativeRawFrameDirectoryHeader(backing).field496[0];raw.unlock(memory);
  assert.equal(group.fieldc,1);
  // Change callbacks after warming the cache. Nested group locks still
  // share the first global lock, while every header read takes its own.
  const {globalLock,globalUnlock}=f.world,events=[];
  f.world.globalLock=function(handle){
    assert.equal(this,f.world);events.push(['lock',handle]);return globalLock.call(this,handle);
  };
  f.world.globalUnlock=function(handle){
    assert.equal(this,f.world);events.push(['unlock',handle]);return globalUnlock.call(this,handle);
  };
  assert.equal(f.world.acquireRawFrame(actor,node,0),frame);
  assert.equal(group.fieldc,2);f.world.releaseRawFrame(actor,node,0);
  f.world.releaseRawFrame(actor,node,0);assert.equal(group.fieldc,0);assert.equal(memory.fieldc,0);
  const headerLock=['lock',memory.field18],headerUnlock=['unlock',memory.field18];
  assert.deepEqual(events,[headerLock,headerUnlock,headerLock,headerUnlock,headerLock,['unlock',group.field18],headerUnlock]);
  Object.assign(f.world,{globalLock,globalUnlock});
  assert.equal(node.field180.field34,110);
  node.field15c=1;node.field13c=1;node.field140=1;
  node.field144=alloc(4);node.field148=1;node.field14c=1;
  const oldHeader=node.field164;
  createNativeBallzHeader(actor,f.world).load(node);
  assert.throws(()=>f.heap.bytes(group),/freed/);assert.throws(()=>f.heap.bytes(oldHeader),/freed/);
  assert.equal(node.field180.field34,0);assert.equal(node.field164.fieldc,0);assert.equal(loads,0);
  backing=raw.lock(node.field164,0,0);assert.equal(nativeRawFrameDirectoryHeader(backing).field496[0],null);raw.unlock(node.field164);
  f.world.destroyRawMemory(node.field164,1);
  for(const value of [node.field138,node.field144,node])f.world.freeNativePetConstruction(value);
  assert.equal(f.heap.diagnostics().allocatedBytes,0);
});


test('raw group links retain the numeric table, live pointer slots and allocation lifetime',()=>{
  const {heap,api,node,manager}=fixture(),group=api.allocate(node),row=api.link(group);
  const read=heap.readPointer,write=heap.writePointer,reads=[],writes=[];
  heap.readPointer=(bytes,offset)=>{reads.push(offset);return read(bytes,offset);};
  heap.writePointer=(bytes,offset,value)=>{writes.push(offset);write(bytes,offset,value);};
  assert.equal(row.field0,0x5a94c4);
  row.field4=row;row.field8=row;row.fieldc=manager;
  assert.equal(row.field4,row);assert.equal(row.field8,row);assert.equal(row.fieldc,manager);
  assert.deepEqual(writes,[0x24,0x28,0x2c]);
  assert.deepEqual(reads,writes);
  write(group,0x2c,null);
  assert.equal(row.fieldc,null);
  row.fieldc=manager;
  api.destroy(group);
  assert.throws(()=>row.field4,/freed/);
  assert.throws(()=>{row.field8=row;},/freed/);
});

test('native touch inserts at head and evicts only older unlocked group storage',()=>{
  const f=fixture(),manager=f.world.allocateNativePetConstruction(0x3c),data=new DataView(manager.buffer);
  for(const [key,offset] of [['field34',0x34],['field38',0x38]])Object.defineProperty(manager,key,{
    get:()=>data.getInt32(offset,true),set:value=>data.setInt32(offset,value,true)});
  manager.field34=0;manager.field38=30;
  const head=f.api.link(manager);head.field0=0x5a94c4;head.field4=head;head.field8=head;
  f.node.fieldc.field180=manager;
  const first=f.api.allocate(f.node),second=f.api.allocate(f.node);
  f.api.allocateMemory(first,25,2);f.api.allocateMemory(second,20,2);
  f.api.touch(first);assert.equal(manager.field34,25);
  f.api.touch(second);assert.equal(manager.field34,20);assert.equal(first.field18,null);
  assert.equal(head.field4,f.api.link(second));assert.equal(head.field8,f.api.link(first));
  f.api.destroy(first);f.api.destroy(second);assert.equal(manager.field34,0);
  f.world.freeNativePetConstruction(manager);assert.equal(f.heap.diagnostics().allocatedBytes,0);
});


test('constructor captures manager before native callbacks and frees only classified native unwind storage',()=>{
  const f=fixture(),original=f.manager,replacement={field34:0};
  f.setGlobals({});f.world.updateInitGasGuage=()=>{f.node.fieldc.field180=replacement;};
  const group=f.api.allocate(f.node);assert.equal(f.api.link(group).fieldc,original);f.api.destroy(group);
  f.world.updateInitGasGuage=()=>{throw Object.assign(new Error('native'),{nativeCode:1});};
  assert.throws(()=>f.api.allocate(f.node),/native/);assert.equal(f.heap.diagnostics().allocatedBytes,0);
});


test('generic lifecycle selects original base/group tables and unknown virtuals without recursion',async()=>{
  const {createNativeRawMemory}=await import('../../web/petz/native-raw-memory.js');
  const f=fixture(),host=createNativeRawFrameHost(f.world);Object.assign(f.world,host.hostServices);
  const base=createNativeRawMemory(f.world).construct(f.world.allocateNativePetConstruction(32));
  f.world.allocateRawMemory(base,9,0);assert.equal(base.field8,9);f.world.freeRawMemory(base);
  f.world.destroyRawMemory(base,1);assert.equal(f.heap.diagnostics().allocatedBytes,0);
  const unknown={field0:0x1234},calls=[];
  f.world.invokeUnknownNativeRawMemoryVirtual=(...args)=>{calls.push(args);return 77;};
  assert.equal(f.world.allocateRawMemory(unknown,8,2),77);assert.equal(f.world.freeRawMemory(unknown),77);
  assert.equal(f.world.destroyRawMemory(unknown,1),77);
  assert.deepEqual(calls,[[unknown,0x1234,4,8,2],[unknown,0x1234,8],[unknown,0x1234,0,1]]);
  assert.equal(host.actorHostServices.freeRawMemory,undefined);
});
test('cached group frames defer their tables and keep live aliases over the packed bytes',()=>{
 const f=fixture(),balls=17,host=createNativeRawFrameHost(f.world).hostServices;
 f.node.field150=balls;
 const group=f.api.allocate(f.node),actor={},size=16+10*balls+4;
 f.api.allocateMemory(group,84+size,2);
 const header=host.lockRawFrameMemory(actor,group,false,false);
 header.backing.fill(0,84);
 header.backing[84+14+10*balls]=1;
 const directory={field496:[group],fieldc66:[84]};
 const cache=createNativeRawFrameCache(actor,{
  getRawFrameNode:()=>({field158:0,field154:1,field138:[0],field164:'header',fieldc:{field180:null}}),
  lockRawFrameMemory:(_,key)=>key==='header'?directory:header,
  getRawFramePointer:host.getRawFramePointer,
  unlockRawFrameMemory:(_,key)=>assert.equal(key,'header'),
 });
 const originalArray=Array;
 let tables=0;
 try{
  globalThis.Array=new Proxy(originalArray,{construct(target,args,newTarget){
   if(args.length===1&&args[0]===balls)tables++;
   return Reflect.construct(target,args,newTarget);
  }});
  const frame=cache.acquire('root',0),packed=nativeRawFrameStorageData(frame);
  assert.ok(Object.isFrozen(frame));
  assert.equal(frame.bytes.length,size);
  assert.equal(packed.ballCount,balls);
  packed.data.setInt16(14,-17,true);
  packed.data.setInt8(21,-6);
  assert.equal(tables,0);
  const points=frame.points;
  assert.equal(tables,1);
  const first=points[0];
  assert.equal(first[0],-17);
  assert.equal(tables,2);
  assert.equal(host.getRawFramePointer(actor,header,84),frame);
  assert.equal(frame.points,points);
  frame.points[0]=[101,102,103];
  assert.equal(points[0],first);
  assert.equal(packed.data.getInt16(16,true),102);
  assert.equal(frame.rotations[0][1],-6);
  frame.rotations[0]=[128,0,1];
  assert.equal(packed.data.getInt8(20),-128);
  frame.trailingBytes[0]=259;
  assert.equal(header.backing[84+23],3);
  frame.sizeChanges[0]={ball:4,delta:-11};
  assert.equal(packed.data.getInt16(size-2,true),-11);
  assert.equal(tables,5);
 }finally{
  globalThis.Array=originalArray;
  f.api.unlock(group);
  f.api.destroy(group);
 }
});
test('group frame pointers stop at their own size-change trailer instead of the group end',()=>{
 const backing=new Uint8Array(4096),data=new DataView(backing.buffer),header=nativeRawFrameGroupHeader(backing);
 // Frame at84 with2 balls: trailer at84+14+20=118, count3 -> rows end at118+2+12=132.
 data.setInt16(118,3,true);for(let i=0;i<3;i++){data.setInt16(120+i*4,i,true);data.setInt16(122+i*4,-i,true);}
 const frame=nativeRawFrameGroupPointer(header,84,2);
 assert.equal(frame.bytes.length,132-84);assert.equal(frame.sizeChanges.length,3);assert.deepEqual({...frame.sizeChanges[2]},{ball:2,delta:-2});
 data.setInt16(118,-1,true);assert.equal(nativeRawFrameGroupPointer(header,84,2).bytes.length,4096-84,'negative count keeps the group bound');
 data.setInt16(118,2000,true);assert.equal(nativeRawFrameGroupPointer(header,84,2).bytes.length,4096-84,'oversized count clamps to the group');
 assert.equal(nativeRawFrameGroupPointer(header,84,2,200).bytes.length,116,'explicit end is unchanged');
});
