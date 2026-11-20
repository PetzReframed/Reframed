import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetFoodPreference} from '../../web/petz/native-pet-food-preference.js';import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),a=()=>createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),actor=a(),target=a(),events=[];actor.execution.field0={address:0x5b88c0};target.execution.field0={address:0x5b88c0};let mask=0,state=2,kind=3;const world={getNativePetFoodPreferenceStackBytes:n=>new Uint8Array(n).fill(0xa5),invokeNativeGoalCandidateOwnerVirtual(a,t,s,...args){events.push([s,...args]);if(s===0x18c)return args[0]===7?kind:10;if(s===0x2ec)return actor;if(s===0x72c)return 100;if(s===0x414)return 0;throw Error('slot');},readNativeFoodPreferenceAttitude(p,index,out){events.push(index);out.field4=index===7?mask:index===40?50:state;out.field14=0;}};return{heap,actor,target,events,world,api:createNativePetFoodPreference(world),set:(m,s,k=3)=>{mask=m;state=s;kind=k;}};}
test('null target allocates/releases native automatic frame without child reads',()=>{const f=fixture();assert.equal(f.api.accepts(f.actor,null),false);assert.deepEqual(f.events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('allowed kind bypasses physiology only after reading both original learned rows',()=>{const f=fixture();f.set(1<<3,2);assert.equal(f.api.accepts(f.actor,f.target),true);assert.deepEqual(f.events.filter(Number.isInteger),[7,40]);assert.equal(f.events.some(x=>Array.isArray(x)&&x[0]===0x72c),false);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('first set-bit states preserve distinct refusal, target property and physiology branches',()=>{for(const[bits,want]of[[2,false],[4,true],[16,true],[32,true],[-1,true]]){const f=fixture();f.set(0,bits);assert.equal(f.api.accepts(f.actor,f.target),want);assert.deepEqual(f.events.filter(Number.isInteger),[7,40,39]);assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('spatial override remains available and native child errors unwind both DataValues',()=>{const f=fixture();f.set(0,8);f.world.evaluateNativeFoodPreferenceSpatial4fec19=(actor,target,raw)=>{assert.equal(actor,f.actor);assert.equal(target,f.target);assert.equal(f.heap.bytes(raw).length,160);throw Object.assign(Error('spatial'),{nativeCode:1});};assert.throws(()=>f.api.accepts(f.actor,f.target),/spatial/);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('spatial branch filters actual heap scene rows, insets both sides and visits after a hit',()=>{
 const f=fixture();f.set(0,8);Object.assign(f.world,f.heap.hostServices);
 const candidates=[f.actor,f.target],storage=f.heap.hostServices.allocateNativePetConstruction(8);f.heap.pointerWords(storage)[0]=f.actor;f.heap.pointerWords(storage)[1]=f.target;
 f.world.global66a820={field110:storage,field114:2};
 f.world.invokeNativeAdjectivePredicateActorVirtual=(a,t,s,index)=>s===0x68?0:100;
 const base=f.world.invokeNativeGoalCandidateOwnerVirtual,visited=[];let x=20;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{if(s===0x318){args[0].field0=x;args[0].field4=5;return args[0];}if(s===0x328){visited.push(args[1]);Object.assign(args[0],{field0:0,field4:0,field8:100,fieldc:10});return args[0];}return base(a,t,s,...args);};
 for(const[px,want]of[[20,true],[79,true],[19,false],[80,false]]){x=px;visited.length=0;assert.equal(f.api.accepts(f.actor,f.target),want);assert.deepEqual(visited,candidates);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('spatial native exception frees real predicate vectors and output allocation',()=>{
 const f=fixture();f.set(0,8);const live=new Set();Object.assign(f.world,f.heap.hostServices);
 const allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction;
 f.world.allocateNativePetConstruction=n=>{const p=allocate(n);live.add(p);return p;};f.world.freeNativePetConstruction=p=>{live.delete(p);return free(p);};
 f.world.global66a820={field114:0};const base=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{if(s===0x318)throw Object.assign(Error('point'),{nativeCode:2});return base(a,t,s,...args);};
 assert.throws(()=>f.api.accepts(f.actor,f.target),/point/);assert.equal(live.size,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
