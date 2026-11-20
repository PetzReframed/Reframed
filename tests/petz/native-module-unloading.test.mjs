import test from "node:test";
import assert from "node:assert/strict";
import {createNativeModuleUnloading} from "../../web/petz/native-module-unloading.js";
import {createNativeResourceLibrary} from "../../web/petz/native-resource-library.js";

function fixture() {
  const queue={field0:null,field4:0,field8:0,shutdownFlags:0}, owned=new Set(), events=[];
  const world={getNativeResourceLibraryModuleQueue:()=>queue,
    allocateNativePetConstruction(size) {const value=new Uint8Array(size).fill(0xa5);owned.add(value);events.push(["allocate",size,value]);return value;},
    freeNativePetConstruction(value) {assert.ok(owned.delete(value));events.push(["free",value]);},
    registerNativeExitHandler(callback) {events.push(["atexit",callback]);},
    freeLibrary(module) {events.push(["module",module]);return true;},
  };
  return {queue,owned,events,world,api:createNativeModuleUnloading(world)};
}
test("queue initializer owns malloc0, registers exit cleanup, and append doubles real storage without unloading modules",()=>{
  const f=fixture(), modules=[{},{},{}]; f.api.initialize();
  assert.deepEqual(f.events.map(e=>e.slice(0,2)),[["allocate",0],["atexit",f.events[1][1]]]);
  modules.forEach(module=>f.api.append(()=>module));
  assert.deepEqual(f.events.filter(e=>e[0]==="allocate").map(e=>e[1]),[0,4,8,16]);
  assert.equal(f.queue.field4,3);assert.equal(f.queue.field8,4);assert.equal(f.owned.size,1);
  assert.equal(f.events.some(e=>e[0]==="module"),false);
  const storage=f.queue.field0;f.api.flush();
  assert.deepEqual(f.events.filter(e=>e[0]==="module").map(e=>e[1]),modules);
  assert.equal(f.queue.field4,0);assert.equal(f.queue.field0,storage);assert.equal(f.queue.field8,4);
  f.events.find(e=>e[0]==="atexit")[1]();assert.equal(f.owned.size,0);assert.equal(f.queue.shutdownFlags,1);
});
test("Small default reads module after reserve",()=>{
  const f=fixture(), first={}, replacement={};f.api.initialize();
  const libraries=createNativeResourceLibrary(f.world), root=libraries.constructSmall({},first,null);
  const allocate=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=function(size){const result=allocate.call(this,size);root.field10=replacement;return result;};
  libraries.destroy(root);assert.equal(f.queue.field4,1);f.api.flush();
  assert.deepEqual(f.events.filter(e=>e[0]==="module").map(e=>e[1]),[replacement]);
});
test("append publishes count and zero slot before reading the source module",()=>{
  const f=fixture();f.api.initialize();const boom=new Error("source");
  assert.throws(()=>f.api.append(()=>{assert.equal(f.queue.field4,1);throw boom;}),error=>error===boom);
  f.api.flush();assert.equal(f.events.at(-1)[1],0);
});
test("flush captures FreeLibrary once while reloading queue pointer and count after each call",()=>{
  const f=fixture(), a={},b={};f.api.initialize();f.api.append(()=>a);
  f.world.freeLibrary=function(module){assert.equal(this,f.world);f.events.push(["module",module]);
    if(module===a){f.world.freeLibrary=()=>{throw new Error("replacement import");};f.api.append(()=>b);}};
  f.api.flush();assert.deepEqual(f.events.filter(e=>e[0]==="module").map(e=>e[1]),[a,b]);assert.equal(f.queue.field4,0);
});
test("flush native or host failure preserves queue count and completed unloads without invented unwind",()=>{
  for(const native of [false,true]){
    const f=fixture(), a={},b={},boom=Object.assign(new Error("unload"),native?{nativeCode:7}:{});
    f.api.initialize();f.api.append(()=>a);f.api.append(()=>b);
    f.world.freeLibrary=module=>{f.events.push(["module",module]);if(module===b)throw boom;};
    assert.throws(()=>f.api.flush(),error=>error===boom);assert.equal(f.queue.field4,2);
    assert.deepEqual(f.events.filter(e=>e[0]==="module").map(e=>e[1]),[a,b]);
  }
});
test("nonpositive flush clears count without requiring a FreeLibrary service",()=>{
  const f=fixture();delete f.world.freeLibrary;f.queue.field4=-4;f.api.flush();assert.equal(f.queue.field4,0);
});
test("exit destructor marks shutdown before freeing, never drains queued handles, and does not retry failed free",()=>{
  const f=fixture();f.api.initialize();f.api.append(()=>({}));const old=f.queue.field0;
  f.queue.shutdownFlags=0x80;const boom=new Error("free");f.world.freeNativePetConstruction=()=>{throw boom;};
  assert.throws(()=>f.api.destroy(),error=>error===boom);assert.equal(f.queue.shutdownFlags,0x81);
  assert.equal(f.queue.field0,old);assert.equal(f.queue.field4,1);assert.equal(f.events.some(e=>e[0]==="module"),false);
  f.api.destroy();assert.equal(f.queue.field0,old);
});
test("growth failure retains capacity before allocation and old pointer/count",()=>{
  const f=fixture();f.api.initialize();const old=f.queue.field0,boom=new Error("malloc");
  f.world.allocateNativePetConstruction=()=>{throw boom;};
  assert.throws(()=>f.api.append(()=>({})),error=>error===boom);
  assert.equal(f.queue.field8,1);assert.equal(f.queue.field0,old);assert.equal(f.queue.field4,0);
});
