import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,tryEqualNativeHeapRecordDwords} from '../../web/petz/native-actor-storage.js';
import {nativeBallStatesEqualRaw,createNativeFrameReference} from '../../web/petz/native-frame-reference.js';

// Differential gate for the BallState comparison kernel: nativeBallStatesEqualRaw
// must give the same result, or the same failure, as the former loop of 57
// record reads (kept here as the reference), over seeded record contents and
// every eligibility breaker (decorated or aliased fields, pointer slots, narrow
// widths, foreign heaps, freed owners). Reads through decorators are counted.
const key=o=>`field${o.toString(16)}`;
const integer=(value,name)=>{if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)throw new Error(`Native frame reference requires ${name} signed DWORD.`);return value===0?0:value;};
function referenceEqual(left,leftOffset,right,rightOffset){
 for(let i=0;i<0xe4;i+=4)if(integer(left[key(leftOffset+i)],key(leftOffset+i))!==integer(right[key(rightOffset+i)],key(rightOffset+i)))return false;
 return true;
}
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const outcome=fn=>{try{return {value:fn()};}catch(error){return {error:error.message};}};
function build(random,mode){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),size=0x400,raw=heap.hostServices.allocateNativePetConstruction(size),views=createNativeHeapRecordViews(heap,raw);
 const narrow=mode==='narrow'?{[['bytes','words','unsigned'][Math.floor(random()*3)]]:[0x100+4*Math.floor(random()*57)]}:{};
 const record=views.record(0,size,narrow);
 const data=new DataView(raw.buffer,raw.byteOffset,raw.length);
 const left=0x10,right=left+0xe4+4*Math.floor(random()*8);
 for(let i=0;i<0xe4;i+=4){const v=random()<0.5?(random()*2**32)|0:[0,-1,1,0x7fffffff,-0x80000000][Math.floor(random()*5)];data.setInt32(left+i,v,true);data.setInt32(right+i,v,true);}
 if(random()<0.6){const i=4*Math.floor(random()*57);data.setInt32((random()<0.5?left:right)+i,(random()*2**32)|0,true);}
 let reads=0,other=record;
 if(mode==='decorated'){const o=(random()<0.5?left:right)+4*Math.floor(random()*57);Object.defineProperty(record,key(o),{configurable:true,get(){reads++;return 5;}});}
 if(mode==='pointer'){const o=(random()<0.5?left:right)+4*Math.floor(random()*57);views.pointers.add(o);}
 if(mode==='foreign'){const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),r=h.hostServices.allocateNativePetConstruction(size);new Uint8Array(r.buffer,r.byteOffset,size).set(new Uint8Array(raw.buffer,raw.byteOffset,size));other=createNativeHeapRecordViews(h,r).record(0,size);}
 if(mode==='freed')heap.hostServices.freeNativePetConstruction(raw);
 if(mode==='plain'&&random()<0.3){other=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(size)).record(0,size);const d=new DataView(other.backing.buffer,other.backing.byteOffset,size);for(let i=0;i<0xe4;i+=4)d.setInt32(right+i,data.getInt32(right+i,true),true);}
 return {record,other,left,right,reads:()=>reads};
}
test('BallState comparison equals the reference read loop over seeded states and eligibility breakers',()=>{
 const counts={};
 for(const mode of ['plain','decorated','pointer','narrow','foreign','freed'])for(let n=0;n<400;n++){
  const a=build(rng(n*31+mode.length),mode),b=build(rng(n*31+mode.length),mode);
  const fast=outcome(()=>nativeBallStatesEqualRaw(a.record,a.left,a.other,a.right)),reference=outcome(()=>referenceEqual(b.record,b.left,b.other,b.right));
  assert.deepStrictEqual(fast,reference,`${mode} ${n}`);
  assert.equal(a.reads(),b.reads(),`${mode} ${n} decorated reads`);
  const k=`${mode}:${fast.error?'error':fast.value}`;counts[k]=(counts[k]??0)+1;
 }
 // Both outcomes occur for plain records; breakers fall back with their own results.
 assert.ok(counts['plain:true']>50&&counts['plain:false']>50&&counts['freed:error']===400&&counts['decorated:false']>0,JSON.stringify(counts));
});
test('equality kernel is used only for eligible records and reports null otherwise',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(64),v=createNativeHeapRecordViews(heap,raw),r=v.record(0,64);
 r.field0=3;r.field20=3;assert.equal(tryEqualNativeHeapRecordDwords(r,0,r,0x20,8),true);r.field24=9;assert.equal(tryEqualNativeHeapRecordDwords(r,0,r,0x20,8),false);
 v.pointers.add(0x24);assert.equal(tryEqualNativeHeapRecordDwords(r,0,r,0x20,8),null);v.pointers.delete(0x24);
 assert.equal(tryEqualNativeHeapRecordDwords(r,0,r,0x24,8),null); // overlapping runs keep the read loop
 heap.hostServices.freeNativePetConstruction(raw);assert.equal(tryEqualNativeHeapRecordDwords(r,0,r,0x20,8),null);
});
test('a changed frame or counter settles the comparison before the bulk range check',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const raw=heap.hostServices.allocateNativePetConstruction(0x3400);
 const state=createNativeHeapRecordViews(heap,raw).record(0,0x3400);
 const descriptor=Object.getOwnPropertyDescriptor;
 let checks=0;
 const compare=()=>{
  checks=0;
  try{
   Object.getOwnPropertyDescriptor=(target,key)=>{
    if(target===Set.prototype&&key==='has')checks++;
    return descriptor(target,key);
   };
   return nativeBallStatesEqualRaw(state,0x3084,state,0x31b8);
  }finally{Object.getOwnPropertyDescriptor=descriptor;}
 };
 state.field31b8=1;
 assert.equal(compare(),false);assert.equal(checks,0);
 state.field3084=1;state.field31bc=2;
 assert.equal(compare(),false);assert.equal(checks,0);
 state.field3088=2;
 assert.equal(compare(),true);assert.ok(checks>0);
 let reads=0;
 Object.defineProperty(state,'field31bc',{get(){
  reads++;
  Object.defineProperty(state,'field3298',{get:()=>-1,configurable:true});
  return 2;
 }});
 assert.equal(compare(),false);assert.equal(reads,1);
});
test('AdvanceToNextBallState sets the changed flag from the comparison',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(0x3400),v=createNativeHeapRecordViews(heap,raw),execution=v.record(0,0x3400);
 const actor={execution},list=()=>{const l=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(0x1c)).record(0,0x1c);return l;};
 for(const o of [0x3168,0x329c])v.pointers.add(o);
 const a=list(),b=list();for(const l of[a,b]){l.field0=null;l.field4=0;l.field8=0;l.fieldc={field0:{},field4:null,field8:null,fieldc:null};l.fieldc.field4=l.fieldc;l.fieldc.field8=l.fieldc;}
 execution.field3168=a;execution.field329c=b;
 const ref=createNativeFrameReference(actor,{});
 const flags=[];
 for(const [o,v,flag] of [[0,0,false],[0x31c0,7,true],[0,0,false],[0,0,false],[0x3164+0x134,-5,false]]){
  if(o)execution[key(o)]=v;const expected=referenceEqual(execution,0x3084,execution,0x31b8)?0:1;
  ref.advanceToNextBallState(flag);assert.equal(execution.flag2d48,expected);flags.push(expected);
 }
 assert.deepEqual(flags,[0,1,1,0,1]);
});
