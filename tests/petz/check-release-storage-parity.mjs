// Asset-free parity for the canonical and generated heap-record accessors.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const release=process.argv[2];
assert.ok(release,'release directory required');
async function exercise(root){
 const {createNativeRuntimeMemory}=await import(new URL('shared/native-runtime-memory.js',root));
 const {createNativeHeapRecordViews}=await import(new URL('petz/native-actor-storage.js',root));
 const results=[];
 const failure=fn=>{try{fn();return 'unexpected success';}catch(error){return [error.name,error.message];}};
 for(const offset of [0,1]){
  const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(new ArrayBuffer(n+offset),offset,n)});
  const raw=memory.hostServices.allocateNativePetConstruction(32);
  const views=createNativeHeapRecordViews(memory,raw),r=views.record(0,32,{words:[4],unsigned:[8],bytes:[12]});
  const target={};const value=x=>x===target?'target':x;
  // Define and then reach the real/generated field accessor, not its lazy fallback.
  r.field0=17;results.push(r.field0,r.field0);
  if(offset){
   const writeError=failure(()=>{r.field0=target;});
   assert.match(writeError[1],/DWORD-aligned pointer access/);
   results.push(writeError,failure(()=>r.field0),Array.from(raw));
   memory.hostServices.freeNativePetConstruction(raw);
   results.push(failure(()=>r.field0));
   continue;
  }
  r.field0=target;results.push(value(r.field0));
  // The public pointer-set's native bitmap behavior must match even when an
  // intrinsic Set call bypasses its add/delete overrides.
  Set.prototype.delete.call(views.pointers,0);results.push(value(r.field0));
  const originalWrite=memory.writePointer;let writes=0;
  memory.writePointer=()=>{writes++;throw new Error('pointer write hook');};
  results.push(failure(()=>{r.field0=19;}),writes,Array.from(raw));
  memory.writePointer=originalWrite;
  views.pointers.clear();Set.prototype.add.call(views.pointers,0);results.push(value(r.field0));
  const calls=[];
  Object.defineProperty(views.pointers,'has',{configurable:true,get(){calls.push('get');return function(index){assert.equal(this,views.pointers);calls.push(index);return index===0;};}});
  results.push(value(r.field0));r.field0=null;results.push(r.field0,calls.slice());delete views.pointers.has;
  r.field0=target;
  const originalRead=memory.readPointer;let reads=0;
  memory.readPointer=function(...args){reads++;return originalRead.apply(this,args);};
  results.push(value(r.field0),reads);memory.readPointer=originalRead;
  r.field4=-32767;r.field8=0xffffffff;r.fieldc=255;r.flag10=129;
  results.push(r.field4,r.field8,r.fieldc,r.flag10,Array.from(raw));
  results.push(failure(()=>r.field20));
  memory.hostServices.freeNativePetConstruction(raw);
  results.push(failure(()=>r.field0),failure(()=>{r.field0=1;}));
 }
 return results;
}
const original=await exercise(new URL('../../web/',import.meta.url));
const generated=await exercise(pathToFileURL(resolve(release)+'/'));
assert.deepEqual(generated,original,'release accessors must preserve pointer membership, hooks, widths, bytes and failures');
console.log('Release storage parity passed: aligned/misaligned backing, pointer bitmap/overrides, widths and freed-owner failures.');
