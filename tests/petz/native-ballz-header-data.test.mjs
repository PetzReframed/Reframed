import test from "node:test";
import assert from "node:assert/strict";
import { createNativeBallzHeaderData } from "../../web/petz/native-ballz-header-data.js";
import { NATIVE_RAW_MEMORY_VTABLE } from "../../web/petz/native-raw-memory.js";

function fixture() {
  const actor={},header={},data=new DataView(new ArrayBuffer(0x4a2)),events=[],objects=new Map();
  const node={field164:header,field150:3,field15c:3},world={
    lockNativeBallzHeader(a,h,x,y){assert.equal(this,world);assert.equal(a,actor);events.push(["lock",h,x,y]);return data;},
    unlockNativeBallzHeader(a,h){assert.equal(a,actor);events.push(["unlock",h]);},
    resolveRawMemoryPointer(token){events.push(["resolve",token]);assert.ok(objects.has(token));return objects.get(token);},
    freeRawMemory(memory){events.push(["free",memory]);memory.field18=null;},
  };
  [-32768,123,32767].forEach((value,i)=>data.setInt16(0x26+i*2,value,true));
  return {actor,header,data,events,objects,node,world,api:createNativeBallzHeaderData(actor,world)};
}
test("BHD sizes sign-extend original WORDs, retain trailing storage and unlock the live header",()=>{
  const f=fixture(),out=new Int32Array(5).fill(99),replacement={};
  f.world.lockNativeBallzHeader=()=>{f.node.field164=replacement;return f.data;};
  f.api.sizes(f.node,out);assert.deepEqual([...out],[-32768,123,32767,99,99]);assert.deepEqual(f.events,[["unlock",replacement]]);
});
test("size count changes during a write retain captured destination and live count",()=>{
  const f=fixture(),out=[0,0,0];let first;
  Object.defineProperty(out,0,{get:()=>first,set:value=>{first=value;f.node.field150=1;f.node.field188=[777];}});
  f.api.sizes(f.node,out);assert.deepEqual(out,[-32768,0,0]);assert.deepEqual(f.node.field188,[777]);
});
test("nonpositive counts still lock and unlock but do not inspect null bytes or output",()=>{
  for(const method of ["sizes","purge"])for(const count of [0,-1]){
    const f=fixture();f.node.field150=count;f.node.field15c=count;f.world.lockNativeBallzHeader=()=>null;
    f.api[method](f.node,null);assert.deepEqual(f.events,[["unlock",f.header]]);
  }
});
test("short size output preserves the successful prefix and native lock on failure",()=>{
  const f=fixture(),out=[0];assert.throws(()=>f.api.sizes(f.node,out),/allocated size/);
  assert.deepEqual(out,[-32768]);assert.equal(f.events.some(e=>e[0]==="unlock"),false);
});
test("purge keeps BDT objects and pointer table, freeing only nonempty contents",()=>{
  const f=fixture(),active={field18:{}},empty={field18:null};f.objects.set(1,active);f.objects.set(2,empty);
  [1,0,2].forEach((value,i)=>f.data.setUint32(0x496+i*4,value,true));
  f.api.purge(f.node);assert.deepEqual(f.events.map(e=>e[0]),["lock","resolve","free","resolve","unlock"]);
  assert.deepEqual([0,1,2].map(i=>f.data.getUint32(0x496+i*4,true)),[1,0,2]);assert.equal(active.field18,null);
});
test("purge captures locked table but rereads count and final header after callbacks",()=>{
  const f=fixture(),active={field18:{}},replacement={};f.objects.set(1,active);f.data.setUint32(0x496,1,true);
  f.world.freeRawMemory=memory=>{memory.field18=null;f.node.field15c=1;f.node.field164=replacement;};
  f.api.purge(f.node);assert.equal(f.events.filter(e=>e[0]==="resolve").length,1);assert.deepEqual(f.events.at(-1),["unlock",replacement]);
});
test("purge virtual failure retains cached pointer and leaves header locked",()=>{
  const f=fixture(),active={field18:{}},error=Object.assign(new Error("free failed"),{nativeCode:7});
  f.objects.set(1,active);f.data.setUint32(0x496,1,true);f.world.freeRawMemory=()=>{throw error;};
  assert.throws(()=>f.api.purge(f.node),e=>e===error);assert.equal(f.data.getUint32(0x496,true),1);assert.equal(f.events.some(e=>e[0]==="unlock"),false);
});
test("known XMemory defaults balance BHD locks and free actual cached global memory",()=>{
  const actor={},headerBytes=new Uint8Array(0x49a),view=new DataView(headerBytes.buffer),events=[];
  const header={field0:NATIVE_RAW_MEMORY_VTABLE,field18:{bytes:headerBytes},field4:null,fieldc:0};
  const cached={field0:NATIVE_RAW_MEMORY_VTABLE,field18:{bytes:new Uint8Array(9)},field4:null,fieldc:0,field8:9};
  view.setUint32(0x496,19,true);view.setInt16(0x26,-2,true);
  const world={globalLock:handle=>handle.bytes,globalUnlock:handle=>events.push(["unlock",handle]),globalFree:handle=>events.push(["free",handle]),resolveRawMemoryPointer:token=>{assert.equal(token,19);return cached;}};
  const node={field164:header,field150:1,field15c:1},api=createNativeBallzHeaderData(actor,world),out=[0];
  api.sizes(node,out);api.purge(node);assert.deepEqual(out,[-2]);assert.equal(header.fieldc,0);assert.equal(header.field4,null);
  assert.equal(cached.field18,null);assert.equal(cached.field8,0);assert.equal(view.getUint32(0x496,true),19);assert.equal(events.filter(e=>e[0]==="free").length,1);
});
