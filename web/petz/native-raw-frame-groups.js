import { createNativeRawFrameCache, NativeRawFrameCacheError } from './native-raw-frame-cache.js';
import { createNativeRawFrameRelease } from './native-raw-frame-release.js';
import { createNativeRawFrameModification } from './native-raw-frame-modification.js';
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from './native-raw-memory.js';
import { createNativeMemoryLoading } from './native-memory-loading.js';
import { createNativeMemoryDestruction } from './native-memory-destruction.js';
import { createNativeHeapRecordViews, createNativeRawFrameLink } from './native-actor-storage.js';
import { canBorrowNativeSnapshot, nativeRuntimeMemoryFor, nativeRuntimeAttachments } from '../shared/native-runtime-memory.js';
import { createCachedRawFrameStorage, createNativeRawFrameStorage, installNativeRawFrameOffsets } from './native-raw-frame-storage.js';

export const NATIVE_RAW_FRAME_GROUP_VTABLE = 0x5a94b4;
const LINK_TABLE = 0x5a94c4;
const links = new WeakMap(), nodes = new WeakMap();
// Eviction releases the bytes but keeps every group in the ring. Multiple
// frame hosts share one master. Remember how far from its oldest end all
// groups are empty, so each busy update need not free that same tail again.
const emptyTails = new WeakMap();
const fail = name => { throw new Error(`Native raw frame groups require ${name}.`); };
const nil = value => value === null || value === 0;
const bytes = value => {
  if (!(value instanceof Uint8Array)) fail('locked original byte backing');
  return value;
};

// Inline constructor452094..4520e6, allocate4518b0, free4518e0,
// destructor4517f0. The 0x30 receiver and +20 ring use the shared heap.
// These direct-pointer operations leave cache selection/ownership to451fa0.
export function createNativeRawFrameGroups(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const result = world[name](...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  function link(group) {
    if (links.has(group)) return links.get(group);
    const heap = nativeRuntimeMemoryFor(group);
    if (!heap) fail('shared heap group');
    const views = createNativeHeapRecordViews(heap, group);
    const row = createNativeRawFrameLink(views);
    links.set(group,row);
    return row;
  }
  // A world function is bound once per function, not on every lookup.
  const bound = new WeakMap();
  const scoped = new Proxy(world, { get(target,key) {
    if (key === 'allocateRawMemory') return allocateMemory;
    if (key === 'freeRawMemory') return freeMemory;
    const value = Reflect.get(target,key,target);
    if (typeof value !== 'function') return value;
    let result = bound.get(value);
    if (result === undefined) bound.set(value, result = value.bind(target));
    return result;
  } });
  // Only allocation and destruction need the group overrides. Locking
  // dispatches directly to the world's current globalLock and globalUnlock.
  const raw = createNativeRawMemory(scoped), locks = createNativeRawMemory(world);
  function allocateMemory(group,size,flags) {
    if (group.field0 !== NATIVE_RAW_FRAME_GROUP_VTABLE) {
      if (group.field0 === NATIVE_RAW_MEMORY_VTABLE) return raw.allocate(group,size,flags);
      return call('invokeUnknownNativeRawMemoryVirtual',group,group.field0,4,size,flags);
    }
    raw.allocate(group,size,flags);
    const row=link(group);
    if (row.field4 !== row) {
      const manager=row.fieldc, tail=emptyTails.get(manager);
      // A refill normally moves straight to the front on the following
      // touch. Interleaved refills must restart from the actual oldest row.
      if(tail){
        if(tail.refill)emptyTails.delete(manager);
        else tail.refill=row;
      }
      manager.field34=(row.fieldc.field34+group.field8)|0;
    }
  }
  function freeMemory(group) {
    if (group.field0 !== NATIVE_RAW_FRAME_GROUP_VTABLE) {
      if (group.field0 === NATIVE_RAW_MEMORY_VTABLE) return raw.free(group);
      return call('invokeUnknownNativeRawMemoryVirtual',group,group.field0,8);
    }
    const row=link(group);
    if (row.field4 !== row) row.fieldc.field34=(row.fieldc.field34-group.field8)|0;
    return raw.free(group);
  }
  function allocate(node) {
    const allocation=call('allocateNativePetConstruction',0x30);
    if (nil(allocation)) return allocation;
    // Native captures the manager before441980 can invoke progress/library callbacks.
    const base=node.fieldc, libraries=node.field10, manager=base.field180;
    let group;
    try { group=raw.construct(allocation,libraries); }
    catch(error) {
      // MSVC new-expression unwind595cc0 deletes storage on a native exception.
      if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);
      throw error;
    }
    const row=link(group);
    row.field0=0x5a76ac; row.field8=row; row.field4=row;
    row.fieldc=manager; group.field0=NATIVE_RAW_FRAME_GROUP_VTABLE; row.field0=LINK_TABLE;
    nodes.set(group,node); return group;
  }
  function detach(row) {
    if (row.field4 !== row) {
      row.field4.field8=row.field8; row.field8.field4=row.field4;
      row.field8=row; row.field4=row;
    }
  }
  function destroyMemory(memory,flags) {
    const capturedTable=memory.field0;
    if(capturedTable===NATIVE_RAW_FRAME_GROUP_VTABLE)return destroy(memory,flags);
    if(capturedTable===NATIVE_RAW_MEMORY_VTABLE)return createNativeMemoryDestruction(scoped).deleteMemory(memory,flags);
    return call('invokeUnknownNativeRawMemoryVirtual',memory,capturedTable,0,flags);
  }
  function destroy(group,flags=1) {
    const row=link(group);
    group.field0=NATIVE_RAW_FRAME_GROUP_VTABLE; row.field0=LINK_TABLE;
    if (row.field4 !== row) {
      const manager=row.fieldc;
      emptyTails.delete(manager);
      manager.field34=(row.fieldc.field34-group.field8)|0;
    }
    raw.free(group); detach(row); row.field0=0x5a76ac; detach(row);
    createNativeMemoryDestruction(scoped).destroy(group);
    if (flags&1) call('freeNativePetConstruction',group);
    return group;
  }
  function touch(group) {
    const row=link(group),manager=row.fieldc;
    const head=nil(manager)?null:link(manager);
    // Embedded+4 virtual4517b0 adds bytes once, then moves the node to the head.
    if(row.field4===row)manager.field34=(manager.field34+group.field8)|0;
    let tail=emptyTails.get(manager);
    if(tail){
      // Only the original receiver has the same row identity as the ring.
      // Moving it through a second view can move the end of the empty tail.
      if(!nodes.has(group)||(tail.refill&&tail.refill!==row)){emptyTails.delete(manager);tail=null;}
      else{
        tail.refill=null;
        if(tail.through===row)tail.through=row.field4;
      }
    }
    if(row.field4!==row)detach(row);
    row.field4=head.field4; row.field4.field8=row; row.field8=head; head.field4=row;
    let currentManager=row.fieldc;
    if((currentManager.field34>>>0)<=(currentManager.field38>>>0))return;
    const parent=entry=>nil(entry)?null:nativeRuntimeMemoryFor(entry).owner(entry);
    const heap=nativeRuntimeMemoryFor(manager);
    // A foreign free virtual can leave the group live for a later pass.
    if(manager===world.global663150&&manager===currentManager&&canBorrowNativeSnapshot(heap,world)&&
       world.globalFree===heap.hostServices.globalFree&&world.invokeUnknownNativeRawMemoryVirtual===undefined){
      if(!tail)emptyTails.set(manager,tail={through:head,refill:null});
    }else{
      emptyTails.delete(manager);
      tail=null;
    }
    let candidate=parent((tail?.through??link(currentManager)).field8);
    for(;;){
      if(candidate===group||candidate===currentManager)return;
      if(candidate.fieldc<=0){
        freeMemory(candidate);
        if(tail)tail.through=link(candidate);
      }else tail=null; // A locked entry must be checked again next time.
      candidate=parent(link(candidate).field8);
      currentManager=row.fieldc;
      if((currentManager.field34>>>0)<=(currentManager.field38>>>0))return;
    }
  }
  function load(group,path,mode='rb',flags=2,throwing=true) {
    return createNativeMemoryLoading(scoped).load(group,path,mode,flags,throwing);
  }
  return { allocate, allocateMemory, freeMemory, load, destroy, destroyMemory, link, touch,
    lock:(group,first=false,second=false)=>locks.lock(group,first,second),
    unlock:group=>locks.unlock(group) };
}

// Views of already locked memory: no allocation, copying, lock or initialization.
export function nativeRawFrameGroupHeader(backing) {
  backing=bytes(backing);
  const data=new DataView(backing.buffer,backing.byteOffset,backing.byteLength);
  return { backing,
    get field0(){ return data.getInt32(0,true); },
    get field4(){ return data.getInt16(4,true); },
    get field6(){ let text=''; for(let i=6;i<backing.length;i++) {
      if(backing[i]===0)return text; text+=String.fromCharCode(backing[i]);
    } fail('terminated BDT signature'); } };
}
// Without an explicit end, the view stops at the frame's own BDT boundary: the
// i16 trailer count's size-change rows. Group frames are contiguous and their
// counts are read-only, so this preserves every reachable row while keeping the
// fixed-capacity sizeChanges array linear in the frame rather than the group.
export function nativeRawFrameGroupPointer(header,offset,ballCount,end) {
  return groupPointer(header,offset,ballCount,end,createNativeRawFrameStorage);
}
function groupPointer(header,offset,ballCount,end,storage) {
  if(end===undefined){
    const length=header.backing.length,trailer=offset+14+ballCount*10;end=length;
    if(Number.isInteger(trailer)&&offset>=0&&trailer+2<=length){
      const count=new DataView(header.backing.buffer,header.backing.byteOffset+trailer,2).getInt16(0,true);
      if(count>=0)end=Math.min(length,trailer+2+count*4);
    }
  }
  if(!Number.isInteger(offset)||!Number.isInteger(end)||offset<0||end>header.backing.length||offset>=end)
    fail('bounded BDT frame pointer');
  return storage(header.backing.subarray(offset,end),ballCount);
}
export function nativeRawFrameDirectoryHeader(backing) {
  backing=bytes(backing);
  const heap=nativeRuntimeMemoryFor(backing);
  if(!heap||backing.length<0xc66)fail('shared heap packed BHD');
  const data=new DataView(backing.buffer,backing.byteOffset,backing.byteLength);
  function cells(offset,count,width) {
    const result=new Array(count);
    for(let i=0;i<count;i++)Object.defineProperty(result,i,{enumerable:true,
      get:()=>width===2?data.getInt16(offset+i*width,true):data.getUint32(offset+i*width,true),
      set:value=>width===2?data.setInt16(offset+i*width,value,true):data.setUint32(offset+i*width,value,true)});
    return result;
  }
  const groups=new Array(500);
  for(let i=0;i<500;i++)Object.defineProperty(groups,i,{enumerable:true,
    get:()=>heap.resolvePointer(data.getUint32(0x496+i*4,true)),set:value=>data.setUint32(0x496+i*4,heap.token(value),true)});
  const header={backing,fieldae:cells(0xae,500,2),field496:groups};
  installNativeRawFrameOffsets(header,data,cells);
  return header;
}


// A header built by a host keeps that host's owner memory and frame cache in
// private fields; a header that cannot take them uses the host's WeakMaps.
class HeaderTarget { constructor(header) { return header; } }
class HostHeader extends HeaderTarget {
  #host; #owner; #frames = null;
  constructor(header, host, owner) { super(header); this.#host = host; this.#owner = owner; }
  static mine(header, host) { return typeof header === 'object' && header !== null && #host in header && header.#host === host; }
  static owner(header) { return header.#owner; }
  static frames(header) { return header.#frames; }
  static setFrames(header, frames) { header.#frames = frames; }
}
// Per-world native cache services. Node and memory keys are the original shared
// heap pointers; no parallel synthetic owner/header/cache state is introduced.
// The memory's header is an attachment of the memory when it has them
// (nativeRuntimeAttachments): as WeakMap entries, the headers and their frames
// were marked in each mark-compact's serial ephemeron fixpoint.
export function createNativeRawFrameHost(world) {
  const groups=createNativeRawFrameGroups(world), views=new WeakMap(), owners=new WeakMap(), frames=new WeakMap(), host={}, HEADER=Symbol('raw frame header');
  const error=()=>world.getRawMemoryErrorState();
  const generation={
    get lastBdtFileNotFoundBase(){return world.global6631c0;},
    set lastBdtFileNotFoundBase(value){world.global6631c0=value;},
    get lastBdtLoadErrorCode(){return error().previousCode;},
    set lastBdtLoadErrorCode(value){error().previousCode=value;},
  };
  function header(memory,locked) {
    if(nil(locked))return locked;
    const slot=nativeRuntimeAttachments(memory);
    let prior=slot?.[HEADER]??views.get(memory);
    if(prior?.backing===locked)return prior;
    prior=memory.field0===NATIVE_RAW_FRAME_GROUP_VTABLE
      ? nativeRawFrameGroupHeader(locked):nativeRawFrameDirectoryHeader(locked);
    if(slot)slot[HEADER]=prior;else views.set(memory,prior);
    try{new HostHeader(prior,host,memory);}catch{owners.set(prior,memory);}
    return prior;
  }
  const nativeCall=work=>{
    try{return work();}catch(caught){
      if(caught instanceof NativeRawFrameCacheError||!Number.isInteger(caught?.nativeCode))throw caught;
      throw new NativeRawFrameCacheError(caught.nativeCode,caught.parameter);
    }
  };
  const hostServices={
    allocateRawMemory:(memory,size,flags)=>groups.allocateMemory(memory,size,flags),
    freeRawMemory:memory=>groups.freeMemory(memory),
    destroyRawMemory:(memory,flags)=>groups.destroyMemory(memory,flags),
    getRawFrameNode(_actor,node){if(!nativeRuntimeMemoryFor(node))fail('actual shared heap node');return node;},
    getFrameDataNode(_actor,node){if(!nativeRuntimeMemoryFor(node))fail("actual shared heap node");return node;},
    getRawFrameMemory(_actor,memory){return memory;},
    getRawFrameErrorState:error,
    getFrameDataErrorState:error,
    getRawFrameGenerationState:()=>generation,
    lockRawFrameMemory(_actor,memory,first,second){return header(memory,groups.lock(memory,first,second));},
    unlockRawFrameMemory(_actor,memory){return groups.unlock(memory);},
    allocateRawFrameGroup(_actor,node){return nativeCall(()=>groups.allocate(node));},
    loadRawFrameGroup(_actor,group,...args){return nativeCall(()=>groups.load(group,...args));},
    destroyRawFrameGroup(_actor,group,flags){return groups.destroy(group,flags);},
    touchRawFrameGroup(_actor,_node,group){return groups.touch(group);},
    getRawModificationHeader(_actor,memory){return header(memory,memory.field4);},
    getRawFramePointer(_actor,groupHeader,offset){
      const mine=HostHeader.mine(groupHeader,host),memory=mine?HostHeader.owner(groupHeader):owners.get(groupHeader),node=nodes.get(memory);
      if(!node)fail("constructed raw group owner");
      let cached=mine?HostHeader.frames(groupHeader):frames.get(groupHeader);
      if(!cached){cached=new Map();if(mine)HostHeader.setFrames(groupHeader,cached);else frames.set(groupHeader,cached);}
      const key=`${offset}:${node.field150}`;
      if(!cached.has(key))cached.set(key,groupPointer(groupHeader,offset,node.field150,undefined,createCachedRawFrameStorage));
      return cached.get(key);
    },
    modifyRawBallzData(actor,node,group){return stage(actor,createNativeRawFrameModification,scoped).modify(node,group);},
    acquireRawFrame(actor,node,frame){return stage(actor,createNativeRawFrameCache).acquire(node,frame);},
    releaseRawFrame(actor,node,frame){return stage(actor,createNativeRawFrameRelease).release(node,frame);},
  };
  // Acquire and release use only the frame host's own services. Only
  // modification needs the proxy for the world's anatomy callbacks.
  const instances=new WeakMap(),bound=new WeakMap();
  function stage(actor,create,services=hostServices){
    if(actor===null||(typeof actor!=='object'&&typeof actor!=='function'))return create(actor,services);
    let made=instances.get(actor);
    if(made===undefined)instances.set(actor,made=new Map());
    let instance=made.get(create);
    if(instance===undefined)made.set(create,instance=create(actor,services));
    return instance;
  }
  const scoped=new Proxy(world,{get(target,key){
    if(Object.hasOwn(hostServices,key))return hostServices[key];
    const value=Reflect.get(target,key,target);if(typeof value!=='function')return value;
    let result=bound.get(value);if(result===undefined)bound.set(value,result=value.bind(target));return result;
  }});
  const nonActor=new Set(['allocateRawMemory','freeRawMemory','destroyRawMemory']);
  return {hostServices,groups,
    actorHostServices:Object.fromEntries(Object.entries(hostServices).filter(([name])=>!nonActor.has(name))),
    memoryHostServices:Object.fromEntries([...nonActor].map(name=>[name,hostServices[name]]))};
}
