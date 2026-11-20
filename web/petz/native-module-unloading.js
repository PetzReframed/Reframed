// Global deferred HMODULE queue6656e0: init46d100, append46d20d..46d274,
// exact reallocation4efa00, flush46d170 and atexit destructor46d130.
// Caller supplies the actual shared queue through getNativeResourceLibraryModuleQueue
// (or {queue}): field0 malloc pointer, field4 signed count, field8 capacity,
// shutdownFlags the live byte665720. No queue/global or allocator is fabricated.
// allocateNativePetConstruction/freeNativePetConstruction own original byte or
// pointer-array allocations. registerNativeExitHandler(callback) is CRT atexit.
// append receives a live source getter because the Small destructor reloads its
// module field AFTER reserve/count publication. It does not acquire a reference.
// flush invokes the captured FreeLibrary import and clears count only on normal
// completion; atexit destroy frees storage alone, never queued modules.
const fail=name=>{throw new Error(`Native module unloading requires ${name}.`);};
const nil=value=>value===null||value===0;
const signed=value=>{
  if(!Number.isInteger(value)||value< -2147483648||value>2147483647)fail("signed DWORD");
  return value;
};
const pointer=value=>{if(value===undefined||typeof value==="boolean")fail("explicit pointer or null");return value;};
const views=new WeakMap();
function view(pointer){
  if(pointer instanceof Uint8Array){
    if(!views.has(pointer)){
      const slots=new Array(Math.floor(pointer.length/4));
      Object.defineProperty(slots,"backing",{value:pointer});views.set(pointer,slots);
    }
    return views.get(pointer);
  }
  if(!Array.isArray(pointer))fail("allocated queue pointer backing");
  return pointer;
}
function slot(pointer,index){
  const slots=view(pointer);
  if(!Number.isInteger(index)||index<0||index>=slots.length)fail("allocated queue slot");
  return slots;
}
function write(pointer,index,value){
  const slots=slot(pointer,index);
  if(value===0||value===null){
    if(slots.backing instanceof Uint8Array)new DataView(slots.backing.buffer,slots.backing.byteOffset,slots.backing.byteLength).setUint32(index*4,0,true);
  }
  slots[index]=value;
}

export function createNativeModuleUnloading(world,{queue}={}){
  function invoke(callback,name,...args){
    if(typeof callback!=="function")fail(name);
    const result=callback.call(world,...args);
    if(result&&typeof result.then==="function")fail(`synchronous ${name}`);
    return result;
  }
  const call=(name,...args)=>invoke(world?.[name],name,...args);
  function state(){
    const value=queue??call("getNativeResourceLibraryModuleQueue");
    if(!value||typeof value!=="object"||Array.isArray(value))fail("live module queue");
    return value;
  }
  function initialize(){
    const q=state();q.field0=null;q.field4=0;q.field8=0;
    q.field0=pointer(call("allocateNativePetConstruction",0));
    call("registerNativeExitHandler",destroy);
    return q;
  }
  function reserve(q,capacity){
    const previous=pointer(q.field0);q.field8=capacity;
    const allocated=pointer(call("allocateNativePetConstruction",(capacity*4)>>>0));
    const initialCount=signed(q.field4)>>>0;q.field0=allocated;
    for(let index=0;index<initialCount;index++)write(allocated,index,0);
    const count=signed(q.field4),destination=pointer(q.field0);
    for(let index=0;index<count;index++)write(destination,index,pointer(slot(previous,index)[index]));
    if(!nil(previous))call("freeNativePetConstruction",previous);
  }
  function append(readHandle){
    const q=state(),requested=(signed(q.field4)+1)|0,capacity=signed(q.field8);
    if(requested>capacity)reserve(q,Math.max((capacity*2)|0,1,requested));
    const count=(signed(q.field4)+1)|0,backing=pointer(q.field0);
    q.field4=count;write(backing,(count-1)|0,0);
    write(backing,(count-1)|0,pointer(invoke(readHandle,"live queued module source")));
  }
  function flush(){
    const q=state();
    if(signed(q.field4)>0){
      const freeLibrary=world?.freeLibrary;
      for(let index=0;;){
        const backing=pointer(q.field0),module=pointer(slot(backing,index)[index]);
        invoke(freeLibrary,"freeLibrary",module);
        const count=signed(q.field4);index=(index+1)|0;
        if(index>=count)break;
      }
    }
    q.field4=0;
  }
  function destroy(){
    const q=state(),flags=q.shutdownFlags;
    if(!Number.isInteger(flags)||flags<0||flags>255)fail("live shutdown flags byte");
    if(flags&1)return;
    const allocation=pointer(q.field0);q.shutdownFlags=flags|1;
    if(!nil(allocation)){call("freeNativePetConstruction",allocation);q.field0=null;}
  }
  return {initialize,append,flush,destroy};
}
