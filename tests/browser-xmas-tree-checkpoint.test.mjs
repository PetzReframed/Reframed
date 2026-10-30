import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/xmas-family-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../web/native-runtime-memory.js');
const {createNativeOberonStorage}=await import('../web/native-oberon-construction.js');
const {nativeFamilyRoomToyTables}=await import('../web/native-family-room-toy-construction.js');
const {createNativeFamilyRoomToyConstruction}=await import('../web/native-family-room-toy-construction.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../web/native-family-room-toy-resource-inventory.js');
const {createNativeXmasDecoration}=await import('../web/native-xmas-decoration.js');
const {createNativeToyUpdateVirtuals}=await import('../web/native-toy-update-virtuals.js');
const {createNativeXmasTree}=await import('../web/native-xmas-tree.js');
const {createNativeSharedWorldRouting}=await import('../web/native-shared-world-routing.js');
const {createBrowserWorldCheckpoint}=await import('../web/browser-world-checkpoint.js');
const {createBrowserOptionCheckpoint}=await import('../web/browser-option-checkpoint.js');
const {createBrowserOptionFilePlatform}=await import('../web/browser-option-file-platform.js');
const {createBrowserOptionPlatform}=await import('../web/browser-option-platform.js');
const {createNativeOptionStorage}=await import('../web/native-option-storage.js');
const {createNativeApplicationSplashCrt}=await import('../web/native-application-splash-crt.js');
const ansi=s=>new TextEncoder().encode(s+'\0');
function fixture(){
 const saved=new Map(),durable={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)},journal=createBrowserOptionCheckpoint({storage:durable,namespace:'xmas'}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage:journal.storage,namespace:'xmas'}),shell={flag2c:1,flag2d:0,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0};
 const files=createBrowserOptionFilePlatform({storage:journal.storage,namespace:'xmas-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const world={...heap.hostServices,...platform.hostServices,...files.hostServices,getNativeModulePathBuffer:()=>new Uint8Array(260),...createNativeApplicationSplashCrt().hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeXmasTreeStackBytes:(_a,n)=>new Uint8Array(n)};
 createNativeSharedWorldRouting(world,heap).install();const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;manager.field34=[];manager.field38=0;manager.field4.fieldc=null;manager.field14.fieldc=null;world.global66a088={fieldc:null};world.global66a338=null;
 const module=inventory.find(m=>m.container==='Toyz/Xmas Tree.toy'),make=()=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3d84),module),actor=make(),s=actor.execution;s.flag366a=1;s.field39a8=0;s.field3430.flag8=0;s.flag3c75=1;heap.bytes(actor,0x3c76,5).set(ansi('null'));
 world.global66a85c=world.allocateNativePetConstruction(4);heap.writePointer(world.global66a85c,0,actor);world.global66a860=1;
 const setRows=(n,color)=>{world.freeNativePetConstruction(s.field3c68);s.field3c68=world.allocateNativePetConstruction(n*24);s.field3c6c=n;s.field3c70=n;const bytes=heap.bytes(s.field3c68),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);bytes.fill(0);for(let i=0;i<n;i++){d.setUint16(i*24,1,true);d.setUint16(i*24+2,300+i,true);d.setInt32(i*24+4,color,true);d.setInt32(i*24+8,4,true);d.setInt32(i*24+16,i,true);d.setInt32(i*24+20,-i,true);}};
 setRows(2,1);const api=createBrowserWorldCheckpoint(world),capture=()=>journal.transaction(()=>{const result=api.capture();if(result.captured)journal.commit();return result;});
 const fresh=(number=1)=>{const heap2=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),store=createBrowserOptionCheckpoint({storage:durable,namespace:'xmas'}).storage,platform2=createBrowserOptionPlatform({storage:store,namespace:'xmas'}),files2=createBrowserOptionFilePlatform({storage:store,namespace:'xmas-files',keysDirectory:'C:\\Petz\\Resource\\Keys'}),world2={...heap2.hostServices,...platform2.hostServices,...files2.hostServices,getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>new Uint8Array(260),...createNativeApplicationSplashCrt().hostServices,getNativeXmasTreeStackBytes:(_a,n)=>new Uint8Array(n)},options2=createNativeOptionStorage(world2);world2.global6658d0=options2.initialize(heap2.registerStaticStorage(new Uint8Array(0x3000)));const output=[];for(let i=0;i<number;i++){const restored=createNativeFamilyRoomToyConstruction(world2).construct(world2.allocateNativePetConstruction(0x3d84),module);createNativeXmasTree(world2).loadState(restored);output.push({count:restored.execution.field3c6c,state:heap2.bytes(restored,0x3c75,257).slice(),rows:heap2.bytes(restored.execution.field3c68).slice()});}return number===1?output[0]:output;};
 const read=key=>{const bytes=new Uint8Array(4);return options.read(world.global6658d0,key,bytes,4,3,0)?new DataView(bytes.buffer).getInt32(0,true):null;};
 return{saved,durable,journal,heap,world,platform,shell,actor,s,module,make,capture,fresh,read,setRows};
}

test('live Tree checkpoint restores native Case rows exactly without touching live actors or shutdown flags',()=>{
 const f=fixture(),before=f.heap.bytes(f.actor).slice(),rows=f.heap.bytes(f.s.field3c68).slice();assert.equal(f.shell.flag2d,0);f.capture();assert.deepEqual(f.fresh(),{count:2,state:f.heap.bytes(f.actor,0x3c75,257).slice(),rows});assert.deepEqual(f.heap.bytes(f.actor).slice(),before);assert.deepEqual(f.heap.bytes(f.s.field3c68),rows);assert.equal(f.read('Tree IDCurrent Key'),0);assert.equal(f.read('Tree IDTotal Key'),-1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);
});
test('native Close after a live snapshot overwrites the first record with the newest decorations',()=>{
 const f=fixture();f.capture();f.setRows(3,2);const expected=f.heap.bytes(f.s.field3c68).slice();f.shell.flag2d=1;
 f.journal.transaction(()=>{createNativeXmasTree(f.world,(a,t,slot)=>{assert.equal(slot,0x178);return a.execution.flag366a;}).destroy(f.actor,nativeFamilyRoomToyTables(f.module),()=>{});f.journal.commit();});
 assert.equal(f.read('Tree IDTotal Key'),1);assert.equal(f.fresh().count,3);assert.deepEqual(f.fresh().rows,expected);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('empty or retired Tree snapshots stop stale rows from attaching to a newly created Tree',()=>{
 const f=fixture();f.capture();f.setRows(0,0);f.capture();assert.equal(f.fresh().count,0);f.setRows(1,3);f.capture();f.world.global66a860=0;f.capture();assert.equal(f.fresh().count,0);
});
test('Tree hold deferral and failed commit keep the preceding complete generation',()=>{
 const f=fixture();f.capture();const before=[...f.saved],expected=f.fresh();f.setRows(4,3);f.world.global66a088.fieldc=f.actor;assert.deepEqual(f.capture(),{captured:false,reason:'pointer-capture'});assert.deepEqual([...f.saved],before);assert.deepEqual(f.fresh(),expected);f.world.global66a088.fieldc=null;f.durable.setItem=()=>{throw Error('quota');};assert.throws(f.capture,/quota/);assert.deepEqual([...f.saved],before);assert.deepEqual(f.fresh(),expected);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('multiple positive Tree lists preserve native sequential order and terminate removed trailing records',()=>{
 const f=fixture(),second=f.make(),s=second.execution;s.flag3c75=1;s.field3430.flag8=0;f.heap.bytes(second,0x3c76,5).set(ansi('null'));f.world.freeNativePetConstruction(s.field3c68);s.field3c68=f.world.allocateNativePetConstruction(24);s.field3c6c=1;s.field3c70=1;f.heap.bytes(s.field3c68).set(f.heap.bytes(f.s.field3c68,0,24));new DataView(f.heap.bytes(s.field3c68).buffer,f.heap.bytes(s.field3c68).byteOffset,24).setInt32(4,3,true);
 f.world.freeNativePetConstruction(f.world.global66a85c);f.world.global66a85c=f.world.allocateNativePetConstruction(8);f.heap.writePointer(f.world.global66a85c,0,f.actor);f.heap.writePointer(f.world.global66a85c,4,second);f.world.global66a860=2;f.capture();const rows=f.fresh(2);assert.deepEqual(rows.map(r=>r.count),[2,1]);assert.equal(new DataView(rows[1].rows.buffer).getInt32(4,true),3);f.world.global66a860=1;f.capture();assert.deepEqual(f.fresh(2).map(r=>r.count),[2,0]);
});
test('large native Tree rows survive the real LKV storage path without redundant durable rewrites',()=>{
 const f=fixture();f.setRows(100,2);let writes=0;const set=f.durable.setItem;f.durable.setItem=(...args)=>{writes++;return set(...args);};f.capture();assert.equal(writes,1);const expected=f.heap.bytes(f.s.field3c68).slice();assert.equal(f.fresh().count,100);assert.deepEqual(f.fresh().rows,expected);f.capture();assert.equal(writes,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

function wallLight(f){
 const {world,heap}=f;world.getNativeXmasDecorationStackBytes=(_a,n)=>new Uint8Array(n);world.nextRandom=()=>16;const module=inventory.find(m=>m.container==='Toyz/Xmas Light Box.toy'),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module,true),s=actor.execution;s.field3694=-2;s.field3430.flag8=0;s.flag366a=1;s.flag3669=0;s.flag3c6c=0;s.field3c68=3;heap.writePointer(world.global66a85c,0,actor);return{actor,s,module};
}
test('standalone wall Light snapshots feed original resource initialization and retain its nondefault color',()=>{
 const f=fixture(),{actor,s,module}=wallLight(f),before=f.heap.bytes(actor).slice();f.capture();assert.deepEqual(f.heap.bytes(actor).slice(),before);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),store=createBrowserOptionCheckpoint({storage:f.durable,namespace:'xmas'}).storage,platform=createBrowserOptionPlatform({storage:store,namespace:'xmas'}),world={...heap.hostServices,...platform.hostServices,...createNativeApplicationSplashCrt().hostServices,nextRandom:()=>16,getNativeXmasDecorationStackBytes:(_a,n)=>new Uint8Array(n)},options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const restored=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module,true);restored.execution.field3694=-2;let filmPath;
 // Resource/device I/O is isolated; original native option reads and filename
 // selection run unchanged against a fresh durable settings owner.
 world.constructNativePetz5Filmstrip=()=>{};world.loadNativePetz5Filmstrip=(_film,path)=>{filmPath=path;};world.loadNativeStarterToySounds=()=>{};world.loadNativeStarterToyBanner=()=>{};
 createNativeXmasDecoration(world,createNativeToyUpdateVirtuals(world)).resources(restored,module);assert.equal(restored.execution.field3c68,3);assert.equal(restored.execution.flag3c6c,0);assert.equal(restored.execution.flag3669,0);assert.equal(restored.execution.flag366a,1);assert.ok(filmPath.endsWith('Xmas_L4.spr'));assert.equal(heap.stackDiagnostics().frames,0);
});
test('Tree-owned and temporary Lights do not independently overwrite saved standalone Light keys',()=>{
 const f=fixture(),{s}=wallLight(f);f.capture();assert.equal(f.read("Light -2's ColorKey"),3);s.field3c68=1;s.flag366a=0;f.capture();assert.equal(f.read("Light -2's ColorKey"),3);s.flag366a=1;s.field39a8=0x200;f.capture();assert.equal(f.read("Light -2's ColorKey"),3);
});
