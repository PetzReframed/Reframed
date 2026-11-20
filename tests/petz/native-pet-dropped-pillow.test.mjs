import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetState10} from '../../web/petz/native-pet-state10.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const make=(adj8=75,adj23=75)=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;s.field0={address:0x5b88c0};s.field3ae4=adj8;s.field3b20=adj23;s.flag1c8=0;return actor;};
 const actor=make(),rects=new Map(),calls=[];
 world.global66a820={field110:[],field114:0,flag109:0};
 world.invokeNativeState10Virtual=(a,t,slot,...args)=>{
  calls.push(slot);
  if(slot===0x34){args[0].field0=100;args[0].field4=-999;return {field0:-999,field4:-999};}
  if(slot===0x28)return{fieldc:100};
  if(slot===0x328){const r=rects.get(args[1]);for(let i=0;i<4;i++)args[0]['field'+(i*4).toString(16)]=r[i];return{field0:-999,field4:-999,field8:-999,fieldc:-999};}
  throw Error('Unexpected virtual '+slot.toString(16));
 };
 const scene=actors=>{world.global66a820.field110=actors;world.global66a820.field114=actors.length;};
 return{heap,world,actor,make,scene,rects,calls,api:createNativePetState10(world)};
}
function balanced(f,before){assert.deepEqual(f.heap.diagnostics(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}

test('dropped-pillow query uses both >=75 adjectives, excludes unavailable actors, and returns the first geometry hit',()=>{
 const f=fixture(),low8=f.make(74,100),low23=f.make(100,74),deleted=f.make(),outside=f.make(),first=f.make(),later=f.make();deleted.execution.flag1c8=1;
 f.scene([low8,low23,deleted,outside,first,later]);for(const a of [low8,low23,deleted,first,later])f.rects.set(a,[90,100,110,100]);f.rects.set(outside,[0,0,10,10]);
 const before=f.heap.diagnostics();assert.equal(f.api.pillowUnder(f.actor),first);assert.deepEqual(f.calls,[0x34,0x28,0x328,0x328]);balanced(f,before);
});

test('dropped-pillow rectangle is half-open after bottom+40, and ignores returned output pointers',()=>{
 for(const [r,hit]of [[[100,115,101,76],true],[[101,100,110,100],false],[[90,100,100,100],false],[[90,116,110,100],false],[[90,100,110,75],false]]){
  const f=fixture(),candidate=f.make();f.scene([candidate]);f.rects.set(candidate,r);const before=f.heap.diagnostics();assert.equal(f.api.pillowUnder(f.actor),hit?candidate:null);balanced(f,before);
 }
});

test('dropped-pillow query rereads the borrowed result after the geometry callback mutates the vector',()=>{
 const f=fixture(),candidate=f.make(),replacement=f.make();let vector;
 f.world.queryNativeDroppedPillows=(area,v,p,flags,extra)=>{assert.equal(area,f.world.global66a820);assert.equal(flags,0);assert.equal(extra,0);f.world.freeNativePetConstruction(v.field0);v.field0=f.world.allocateNativePetConstruction(4);v.field4=v.field8=1;f.heap.pointerWords(v.field0)[0]=candidate;vector=v;return 1;};
 const original=f.world.invokeNativeState10Virtual;f.rects.set(candidate,[90,100,110,100]);f.world.invokeNativeState10Virtual=(a,t,slot,...args)=>{const result=original(a,t,slot,...args);if(slot===0x328)f.heap.pointerWords(vector.field0)[0]=replacement;return result;};
 const before=f.heap.diagnostics();assert.equal(f.api.pillowUnder(f.actor),replacement);balanced(f,before);
});

test('dropped-pillow query releases its predicate, query vector and automatic storage on a native geometry exception',()=>{
 const f=fixture(),candidate=f.make();f.scene([candidate]);const original=f.world.invokeNativeState10Virtual;f.world.invokeNativeState10Virtual=(a,t,slot,...args)=>{if(slot===0x328)throw{nativeCode:4};return original(a,t,slot,...args);};
 const before=f.heap.diagnostics();assert.throws(()=>f.api.pillowUnder(f.actor),e=>e.nativeCode===4);balanced(f,before);
});

test('StateDropped routes the real Pet+408 default and leaves an empty scene balanced',()=>{
 const f=fixture();delete f.world.invokeNativeState10Virtual;Object.assign(f.actor.execution,{field140:90,field144:90,field148:110,field14c:100});
 const before=f.heap.diagnostics();assert.equal(f.api.invoke(f.actor,f.actor.execution.field0,0x408),null);balanced(f,before);
});
