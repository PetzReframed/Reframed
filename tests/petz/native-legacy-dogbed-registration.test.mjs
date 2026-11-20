import test from 'node:test';
import {createNativeSledBehaviorRegistration,nativeSledBehaviorTables,NATIVE_SLED_MODULE_SHA256} from '../../web/petz/native-sled-behavior-registration.js';
import {NATIVE_BEHAVIOR_REGISTRY_DATA} from '../../web/petz/native-behavior-registry-data.js';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeDogbedBehaviorRegistration,nativeDogbedBehaviorTables,NATIVE_DOGBED_MODULE_SHA256,isNativeDogbedBehaviorTable} from '../../web/petz/native-legacy-dogbed-registration.js';
import {initializeNativeBehaviorRegistryStorage,getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry,releaseNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeLegacyDogbedBehaviorStackBytes:n=>new Uint8Array(n).fill(0xa5)},module={container:'Toyz/Dogbed.toy',sha256:NATIVE_DOGBED_MODULE_SHA256},api=createNativeDogbedBehaviorRegistration(world),actor={execution:{field0:{module},field4:null,field3c68:-99,field3c6c:-99}},raw=heap.registerStackStorage(new Uint8Array(0x4c).fill(0xa5));const args=[actor,heap.bytes(raw,0x20,44),heap.bytes(raw,0x20,24),heap.bytes(raw,0xc,20),module];world.callNativeBehaviorDescriptorVirtual=(d,slot,...args)=>api.invoke(d,slot,...args);initializeNativeBehaviorRegistryStorage(world);return{heap,world,module,api,actor,raw,args};}
const text=b=>new TextDecoder().decode(b.subarray(0,b.indexOf(0)));
test('Dogbed descriptor constructors preserve goal/state padding, flags, codes and pointer-stable names',()=>{
 const f=fixture(),tables=nativeDogbedBehaviorTables(f.module);assert.equal(nativeDogbedBehaviorTables(f.module),tables);assert.equal(isNativeDogbedBehaviorTable({...tables.goal}),false);
 for(const[kind,size]of[['goal',44],['plan',24],['state',20]]){const raw=f.world.allocateNativePetConstruction(size),d=f.api.construct(raw,kind,f.module);assert.equal(d.field0,tables[kind]);assert.equal(d.field4,null);if(kind==='goal'){assert.deepEqual([d.flag16,d.flag18,d.flag19,d.flag1a,d.flag1b],[1,1,0,0,0]);assert.equal(d.field28,0x4e9f);assert.equal(text(d.field1c),'dogbed_rideOnDogbed');assert.deepEqual([...raw.subarray(42)],[0xa5,0xa5]);}else if(kind==='plan'){assert.equal(d.field14,-1);assert.equal(text(d.field8),'dogbed_runAndSlidePlan');}else{assert.equal(d.field10,0x7000);assert.deepEqual([...raw.subarray(18)],[0xa5,0xa5]);}}
 assert.throws(()=>nativeDogbedBehaviorTables({...f.module,sha256:'bad'}),/verified/);
});
test('Dogbed registers three independent library owners, publishes only plan/state IDs, deduplicates and clears actual registries',()=>{
 const f=fixture(),libraries=[{id:0},{id:1},{id:2}],retained=[],freed=[];f.actor.execution.field4=libraries[0];
 f.world.getRawMemoryLibrary=l=>{retained.push(l);f.actor.execution.field4=libraries[Math.min(retained.length,2)];return l;};f.world.deleteRawMemoryLibrary=(l,flag)=>{assert.equal(flag,1);freed.push(l);};
 f.api.register(...f.args);const goals=getNativeGoalRegistry(f.world),plans=getNativePlanRegistry(f.world),states=getNativeActionRegistry(f.world);
 assert.deepEqual(retained,libraries);assert.deepEqual([goals.field4,plans.field4,states.field4],[1,1,1]);assert.deepEqual([f.actor.execution.field3c68,f.actor.execution.field3c6c],[0,0]);
 assert.equal(goals.field0[0].field4,libraries[0]);assert.equal(plans.field0[0].field4,libraries[1]);assert.equal(states.field0[0].field4,libraries[2]);assert.deepEqual([goals.field0[0].flag16,goals.field0[0].flag18,goals.field0[0].flag1b],[1,1,0]);
 f.api.register(...f.args);assert.equal(retained.length,3);releaseNativeBehaviorRegistries(f.world);assert.deepEqual(freed,libraries);f.heap.releaseStackStorage(f.raw);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Dogbed clone reads source fields after retain and never copies goal/state padding',()=>{
 const f=fixture(),source=f.api.construct(f.args[1],'goal',f.module),library={};source.field4=library;f.world.getRawMemoryLibrary=()=>{source.flag1b=7;source.field24=81;return library;};f.world.deleteRawMemoryLibrary=()=>{};
 const copy=f.api.clone(source);assert.equal(copy.flag1b,7);assert.equal(copy.field24,81);assert.equal(copy.field4,library);assert.deepEqual([...f.heap.bytes(copy).subarray(42)],[0,0]);f.api.invoke(copy,0,1);
 const state=f.api.construct(f.args[3],'state',f.module),cloned=f.api.clone(state);assert.deepEqual([...f.heap.bytes(cloned).subarray(18)],[0,0]);f.api.invoke(cloned,0,1);assert.equal(f.heap.stackDiagnostics().frames,1);
});
test('Dogbed clone unwinds native retain failure without leaking its pending allocation or automatic frame',()=>{
 const f=fixture(),source=f.api.construct(f.args[1],'goal',f.module),error={nativeCode:23};source.field4={};f.world.getRawMemoryLibrary=()=>{throw error;};const before=f.heap.diagnostics();assert.throws(()=>f.api.clone(source),e=>e===error);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,1);
});
test('Dogbed failed plan allocation retains registered goal and retry deduplicates that committed prefix',()=>{
 const f=fixture(),allocate=f.world.allocateNativePetConstruction,error={nativeCode:24};let armed=true;f.world.allocateNativePetConstruction=n=>{if(n===24&&armed){armed=false;throw error;}return allocate(n);};
 assert.throws(()=>f.api.register(...f.args),e=>e===error);assert.equal(getNativeGoalRegistry(f.world).field4,1);assert.equal(getNativePlanRegistry(f.world).field4,0);assert.equal(f.actor.execution.field3c68,-99);assert.equal(f.heap.stackDiagnostics().frames,1);
 f.api.register(...f.args);assert.deepEqual([getNativeGoalRegistry(f.world).field4,getNativePlanRegistry(f.world).field4,getNativeActionRegistry(f.world).field4],[1,1,1]);releaseNativeBehaviorRegistries(f.world);f.heap.releaseStackStorage(f.raw);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('exact legacy state mapping preserves all86 built-in keys and separates Sled/Dogbed in either registration order',()=>{
 assert.equal(NATIVE_BEHAVIOR_REGISTRY_DATA.action.length,86);assert.equal(NATIVE_BEHAVIOR_REGISTRY_DATA.action.some(r=>r.stores.some(([o,_width,n])=>o===16&&n===0x7000)),false);
 for(const first of['sled','dogbed']){const f=fixture(),sled=createNativeSledBehaviorRegistration(f.world),module={container:'Toyz/Sled.toy',sha256:NATIVE_SLED_MODULE_SHA256},actor={execution:{field0:{module},field4:null}},tables=nativeSledBehaviorTables(module);f.world.getNativeSledBehaviorStackBytes=n=>new Uint8Array(n);f.world.callNativeBehaviorDescriptorVirtual=(d,slot,...args)=>(Object.values(tables).includes(d.field0)?sled:f.api).invoke(d,slot,...args);const add=k=>k==='sled'?sled.register(actor,...f.args.slice(1,4),module):f.api.register(...f.args);add(first);add(first==='sled'?'dogbed':'sled');const states=getNativeActionRegistry(f.world);assert.equal(states.field4,2);assert.notEqual(actor.execution.field3c6c,f.actor.execution.field3c6c);assert.equal(states.field0[actor.execution.field3c6c].field0,tables.state);assert.equal(states.field0[f.actor.execution.field3c6c].field0,nativeDogbedBehaviorTables(f.module).state);assert.equal(states.field0[actor.execution.field3c6c].field10,0x6202);assert.equal(states.field0[f.actor.execution.field3c6c].field10,0x7000);assert.equal(f.api.globals(f.module,f.heap).field2,0x6202,'original module global remains unchanged');releaseNativeBehaviorRegistries(f.world);f.heap.releaseStackStorage(f.raw);assert.equal(f.heap.diagnostics().heapAllocations,0);}
});
