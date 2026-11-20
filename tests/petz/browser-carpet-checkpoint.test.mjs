import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/carpet-candidates/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeOberonStorage}=await import('../../web/petz/native-oberon-construction.js');
const {createNativeFamilyRoomToyConstruction}=await import('../../web/petz/native-family-room-toy-construction.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const {createNativeSpriteCarpet}=await import('../../web/petz/native-sprite-carpet.js');
const {createNativeSharedWorldRouting}=await import('../../web/petz/native-shared-world-routing.js');
const {createBrowserWorldCheckpoint}=await import('../../web/petz/browser-world-checkpoint.js');
const {createBrowserOptionCheckpoint}=await import('../../web/petz/browser-option-checkpoint.js');
const {createBrowserOptionPlatform}=await import('../../web/petz/browser-option-platform.js');
const {createNativeOptionStorage}=await import('../../web/petz/native-option-storage.js');
const {createNativeOptionWriting}=await import('../../web/petz/native-option-writing.js');
const {createNativeApplicationSplashCrt}=await import('../../web/petz/native-application-splash-crt.js');
const ansi=s=>new TextEncoder().encode(s+'\0');
function fixture(){
 const saved=new Map(),durable={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)},journal=createBrowserOptionCheckpoint({storage:durable,namespace:'carpet'}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage:journal.storage,namespace:'carpet'}),shell={flag2c:1,flag2d:0,field30:1,flag2da:0,flag2d0:0};
 const world={...heap.hostServices,...platform.hostServices,...createNativeApplicationSplashCrt().hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeCarpetStackBytes:(_a,n)=>new Uint8Array(n)};
 createNativeSharedWorldRouting(world,heap).install();const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;manager.field34=[];manager.field38=0;manager.field4.fieldc=null;manager.field14.fieldc=null;world.global66a088={fieldc:null};world.global66a338=null;
 const module=inventory.find(m=>m.container==='Toyz/Blue Carpet.toy'),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module),s=actor.execution;s.field3694=-2;s.field3696.fill(0);s.field3696.set(ansi('Carpet'));s.flag366a=1;s.field39a8=0;s.field3430.flag8=0;
 world.global66a85c=world.allocateNativePetConstruction(4);heap.writePointer(world.global66a85c,0,actor);world.global66a860=1;const key="Carpet -2's rolled",api=createBrowserWorldCheckpoint(world),capture=()=>journal.transaction(()=>{api.capture();journal.commit();});
 const fresh=()=>{const heap2=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),store=createBrowserOptionCheckpoint({storage:durable,namespace:'carpet'}).storage,platform2=createBrowserOptionPlatform({storage:store,namespace:'carpet'}),world2={...heap2.hostServices,...platform2.hostServices,...createNativeApplicationSplashCrt().hostServices,getNativeCarpetStackBytes:(_a,n)=>new Uint8Array(n)},options2=createNativeOptionStorage(world2);world2.global6658d0=options2.initialize(heap2.registerStaticStorage(new Uint8Array(0x3000)));const restored=createNativeFamilyRoomToyConstruction(world2).construct(world2.allocateNativePetConstruction(0x3c84),module);restored.execution.field3694=-2;restored.execution.field3696.fill(0);restored.execution.field3696.set(ansi('Carpet'));createNativeSpriteCarpet(world2).baseProperties(restored);return[restored.execution.field3c6c,restored.execution.field3b6c];};
 const read=()=>{const bytes=new Uint8Array(4);return options.read(world.global6658d0,key,bytes,4,3,0)?new DataView(bytes.buffer).getInt32(0,true):null;};
 return{saved,durable,journal,heap,world,platform,shell,actor,s,key,capture,fresh,read};
}
test('abrupt refresh restores unrolled and rolled carpets through native options without altering live bytes',()=>{
 const f=fixture();createNativeOptionWriting(f.world).write(f.world.global6658d0,f.key,Uint8Array.of(1,0,0,0),4,3);f.s.field3c6c=1;f.s.field3c70=1;const before=f.heap.bytes(f.actor).slice();f.capture();assert.equal(f.read(),2);assert.deepEqual(f.fresh(),[1,-50000]);assert.deepEqual(f.heap.bytes(f.actor).slice(),before);
 f.s.field3c6c=5;f.capture();assert.equal(f.read(),1);assert.equal(f.fresh()[0],5);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);
});
test('carpet checkpoint honors saveability and stops capturing after the world is disabled',()=>{
 const f=fixture();f.s.field3c6c=1;f.capture();assert.equal(f.read(),2);f.s.field3c6c=5;
 for(const gate of['unsaveable','temporary']){f.s.flag366a=gate==='unsaveable'?0:1;f.s.field39a8=gate==='temporary'?0x200:0;f.capture();assert.equal(f.read(),2);}
 f.s.flag366a=1;f.s.field39a8=0;f.shell.flag2c=0;f.capture();assert.equal(f.read(),2);assert.equal(f.fresh()[0],1);
});
test('failed carpet checkpoint publication leaves the previous complete generation restorable',()=>{
 const f=fixture();f.s.field3c6c=1;f.capture();const before=[...f.saved];f.s.field3c6c=5;f.durable.setItem=()=>{throw Error('quota');};assert.throws(f.capture,/quota/);assert.deepEqual([...f.saved],before);assert.deepEqual(f.fresh(),[1,-50000]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
