import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeAdoptionDoor} from '../../web/petz/native-adoption-door.js';
import {createNativePetStateInactive} from '../../web/petz/native-pet-state-inactive.js';
import {createNativeScriptSpriteSelection} from '../../web/petz/native-script-sprite-selection.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:1,field2c8:null,field30:1,field274:0,field368:1},events=[];
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeInactiveStateStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const alloc=n=>world.allocateNativePetConstruction(n),actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');createNativePetConstruction(actor,world).construct(1);
 const caseActor=createNativeCaseConstruction(world).construct(alloc(0x43bc)),door=createNativeAdoptionDoor(world).construct(alloc(0x3ca4));world.global66ab54=caseActor;
 Object.assign(door.execution,{field3ac4:2,field3c68:10,field3c6c:20,field3c70:110,field3c74:120});
 world.global66a820={field32a:'Family Room',field110:[door,actor],field114:2};world.global66a85c=alloc(4);heap.writePointer(world.global66a85c,0,actor);world.global66a860=1;
 actor.execution.field4900=-1;actor.execution.flag4918=1;actor.execution.flag4917=0;actor.execution.field3694=3000;
 world.invokeNativeInactiveStateVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x420)return createNativeScriptSpriteSelection(world).invoke(a,t,slot,...args);if(slot===0xe8)return args[0]+100;if(slot===0x4a0)return 1;};
 const api=createNativePetStateInactive(world),run=(enter=1,exit=0)=>api.continueState(actor,enter,exit,alloc(1)),baseline=heap.diagnostics().heapAllocations;
 return{heap,world,shell,events,alloc,actor,caseActor,door,api,run,baseline};
}
const balanced=f=>{assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);const head=f.caseActor.execution.field43b0;assert.equal(head.field4,head);assert.equal(head.field8,head);};

test('inactive entry selects actual Door, binds clipping and queues original entrance words',()=>{
 const f=fixture(),s=f.actor.execution;f.run();assert.equal(s.field4b68,1);assert.equal(s.flag4917,1);assert.equal(s.flag3e0c,1);assert.equal(s.flag4b88,1);
 assert.deepEqual([s.flag32a0,s.field32a4,s.field32b8,s.field32a8,s.field32ac,s.field32b0,s.field32b4],[1,-32000,0,10,20,110,120]);
 assert.deepEqual([s.field4b70,s.field4b74],[60,70]);assert.equal(f.actor.fudgers['0x1e0'].field10,64);
 assert.deepEqual(f.events.find(e=>e[0]===0x38).slice(2),[110,50]);
 assert.deepEqual(f.events.find(e=>e[0]===0x90).slice(1),[0x40000039,0,2000,0x4000003a,0,0,0x40000004,107,50,110,0x40000063]);
 assert.deepEqual(f.events.find(e=>e[0]===0x8b8),[0x8b8,393]);balanced(f);
});

test('closed suitcase outside Adoption and empty candidate query preserve pet state and skip RNG',()=>{
 for(const closed of[true,false]){const f=fixture();if(closed)f.caseActor.execution.field3c60=2;else f.door.execution.field3ac4=1;
  f.world.nextRandom=()=>{throw Error('unexpected random');};f.actor.execution.field4b68=18;f.run();assert.equal(f.actor.execution.field4b68,18);assert.deepEqual(f.events,[]);balanced(f);
 }
});

test('exit still selects a candidate and resets entry counter before skipping behavior',()=>{
 const f=fixture();let draws=0;f.world.nextRandom=()=>{draws++;return 0;};f.actor.execution.field4b68=18;f.run(1,1);assert.equal(draws,1);assert.equal(f.actor.execution.field4b68,0);assert.equal(f.actor.execution.flag4917,0);assert.deepEqual(f.events,[]);balanced(f);
});

test('linked entrance attaches through second candidate selection and uses action137/model10',()=>{
 const f=fixture();f.actor.execution.flag4918=0;const attached=[];f.world.addNativeInactivePetToDoor=(...a)=>attached.push(a);f.run();assert.deepEqual(attached,[[f.door,f.actor,0]]);
 assert.deepEqual(f.events.find(e=>e[0]===0x8b8),[0x8b8,137]);assert.deepEqual(f.events.find(e=>e[0]===0x90).slice(8),[110,60,75,0x40000063]);balanced(f);
});

test('disabled Door admission preserves the existing scene reference',()=>{
 const f=fixture();f.actor.execution.flag4918=0;f.door.execution.flag3c94=0;
 const previous=f.actor.execution.field3b58.fieldc;f.run();
 assert.equal(f.actor.execution.field3b58.fieldc,previous);assert.equal(f.door.execution.field3430.field114,0);balanced(f);
});

test('native child failure unwinds actual peer references while host diagnostic retains them',()=>{
 for(const native of[true,false]){const f=fixture(),error=native?{nativeCode:7}:Error('missing child'),dispatch=f.world.invokeNativeInactiveStateVirtual;
  f.world.invokeNativeInactiveStateVirtual=(a,t,slot,...args)=>{if(slot===0x84)throw error;return dispatch(a,t,slot,...args);};assert.throws(()=>f.run(),e=>e===error);
  assert.equal(f.actor.execution.flag4917,1);if(native)balanced(f);else{assert.equal(f.heap.stackDiagnostics().frames,1);assert.ok(f.heap.diagnostics().heapAllocations>f.baseline);}
 }
});

test('occupied entrance waits for peer states13 through16 and releases retained vector',()=>{
 const f=fixture(),peer=createNativeActorStorage(f.heap,f.alloc(0x4be4),'pet');createNativePetConstruction(peer,f.world).construct(1);peer.execution.field3694=3001;peer.stateMachine.field4=14;
 const registry=f.alloc(8);f.heap.writePointer(registry,0,f.actor);f.heap.writePointer(registry,4,peer);f.world.global66a85c=registry;f.world.global66a860=2;f.world.global66a820.field110.push(peer);f.world.global66a820.field114++;
 f.actor.execution.field4900=3000;f.actor.execution.flag4918=1;f.baseline=f.heap.diagnostics().heapAllocations;
 f.run();assert.equal(f.actor.execution.flag4918,0);assert.equal(f.actor.execution.flag4917,0);assert.deepEqual(f.events.map(e=>e[0]),[0x420]);assert.equal(peer.execution.field4bd8.field4,peer.execution.field4bd8);balanced(f);
});

test('later Door movement shifts existing point and refreshes clipping before script event processing',()=>{
 const f=fixture(),s=f.actor.execution;s.flag4917=1;s.field4b70=50;s.field4b74=65;const dispatch=f.world.invokeNativeInactiveStateVirtual;
 f.world.invokeNativeInactiveStateVirtual=(a,t,slot,...args)=>{if(slot===0x318){args[0].field0=100;args[0].field4=200;return args[0];}return dispatch(a,t,slot,...args);};
 f.run(0);assert.deepEqual(f.events.find(e=>e[0]===0x38).slice(2),[110,205]);assert.deepEqual([s.field4b70,s.field4b74,s.field32a8,s.field32b4],[60,70,10,120]);balanced(f);
});

test('script completion chooses15/16 and event3 opens the Door only on unlinked outside entrance',()=>{
 for(const outside of[0,1]){const f=fixture(),s=f.actor.execution,states=[],opened=[];s.flag4917=1;s.field4b70=60;s.field4b74=70;s.flag4b88=outside;s.field3068=8;
  Object.assign(f.actor,{kind:'pet',id:3000,guidHex:'1'.repeat(32)});f.world.petStateMachineNewState=(_a,id)=>states.push(id);f.world.openNativeDoor4e7ce0=(...a)=>opened.push(a);const dispatch=f.world.invokeNativeInactiveStateVirtual;
  f.world.invokeNativeInactiveStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}return dispatch(a,t,slot,...args);};
  f.run(0);assert.deepEqual(states,[outside?16:15]);assert.deepEqual(opened,outside?[[f.door,1,1]]:[]);balanced(f);
 }
});

test('live trait threshold uses95 before tick1800 and75 thereafter with strict shared RNG comparison',()=>{
 for(const [tick,sample,outside]of[[1799,94,0],[1799,95,1],[1800,74,0],[1800,75,1]]){
  const f=fixture(),s=f.actor.execution;f.shell.field274=2;f.shell.field368=tick;s.flag490e=1;s.field4b64.field1c=50;const samples=[0,sample*4];f.world.nextRandom=()=>{assert.ok(samples.length);return samples.shift();};const dispatch=f.world.invokeNativeInactiveStateVirtual;
  f.world.invokeNativeInactiveStateVirtual=(a,t,slot,...args)=>slot===0x72c?49:dispatch(a,t,slot,...args);f.run();assert.equal(s.flag4b88,outside);assert.equal(samples.length,0);balanced(f);
 }
});

test('second inactive tick reselects and inserts into the real Door once even after initial entry',()=>{
 const f=fixture(),s=f.actor.execution,attached=[];s.flag4917=1;s.field4b68=1;s.field4b70=60;s.field4b74=70;f.world.addNativeInactivePetToDoor=(...a)=>attached.push(a);let samples=0;f.world.nextRandom=()=>{samples++;return 0;};
 f.run(0);assert.equal(s.field4b68,2);assert.deepEqual(attached,[[f.door,f.actor,0]]);assert.equal(samples,2);balanced(f);
});
