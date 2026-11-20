import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/xmas-family-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeOberonStorage}=await import('../../web/petz/native-oberon-construction.js');
const {nativeFamilyRoomToyTables}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeFamilyRoomToyConstruction}=await import('../../web/petz/native-family-room-toy-construction.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const {createNativeXmasDecoration}=await import('../../web/petz/native-xmas-decoration.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {createNativeXmasTree}=await import('../../web/petz/native-xmas-tree.js');
const {createNativeSharedWorldRouting}=await import('../../web/petz/native-shared-world-routing.js');
const {createBrowserWorldCheckpoint}=await import('../../web/petz/browser-world-checkpoint.js');
const {createBrowserOptionCheckpoint}=await import('../../web/petz/browser-option-checkpoint.js');
const {createBrowserOptionFilePlatform}=await import('../../web/petz/browser-option-file-platform.js');
const {createBrowserOptionPlatform}=await import('../../web/petz/browser-option-platform.js');
const {createNativeOptionStorage}=await import('../../web/petz/native-option-storage.js');
const {createNativeApplicationSplashCrt}=await import('../../web/petz/native-application-splash-crt.js');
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

const {fixture:hostFixture,prepareCabinet,checkpoint:hostCheckpoint,savedHost,loadSavedHost}=await import('./fixtures/tree-host-persistence.mjs');
const {snapshotTree}=await import('../../web/petz/native-tree-host-payload.js');
function restoredTrees(f,host){return loadSavedHost(f,host,{onInitialize:a=>createNativeXmasTree(f.world).loadState(a)}).actors.map(a=>snapshotTree(a));}

test('offroom empty live registry preserves durable Host-bound Tree state and restores actual loadState',()=>{
 const f=hostFixture(),{host}=prepareCabinet(f);hostCheckpoint(f);const expected=snapshotTree(f.actor),before=savedHost(f,host);f.world.global66a860=0;hostCheckpoint(f);
 assert.deepEqual(savedHost(f,host),before);assert.deepEqual(restoredTrees(f,host),[expected]);assert.equal(f.read('Tree IDCurrent Key'),null);assert.equal(f.read('Tree IDTotal Key'),null);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('removing all decorations publishes explicit zero and does not revive earlier rows on offroom reload',()=>{
 const f=hostFixture(),{host}=prepareCabinet(f);hostCheckpoint(f);f.setRows(0,0);hostCheckpoint(f);const expected=snapshotTree(f.actor);assert.ok(savedHost(f,host).payload);f.world.global66a860=0;hostCheckpoint(f);assert.deepEqual(restoredTrees(f,host),[expected]);assert.equal(expected.count,0);
 const fresh=f.make();createNativeXmasTree(f.world).loadState(fresh);assert.equal(fresh.execution.field3c6c,0);
});

test('Host Tree hold deferral and failed commit retain the preceding complete generation',()=>{
 const f=hostFixture(),{host}=prepareCabinet(f);hostCheckpoint(f);const before=[...f.saved],expected=restoredTrees(f,host);f.setRows(4,3);f.world.global66a088.fieldc=f.actor;
 assert.deepEqual(f.capture(),{captured:false,reason:'pointer-capture'});assert.deepEqual([...f.saved],before);f.world.global66a088.fieldc=null;f.durable.setItem=()=>{throw Error('quota');};assert.throws(()=>hostCheckpoint(f),/quota/);assert.deepEqual([...f.saved],before);assert.deepEqual(restoredTrees(f,host),expected);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('large Host-bound Tree rows restore through real LKV and unchanged checkpoints avoid durable rewrites',()=>{
 const f=hostFixture(),{host}=prepareCabinet(f);f.setRows(100,2);let writes=0;const set=f.durable.setItem;f.durable.setItem=(...args)=>{writes++;return set(...args);};hostCheckpoint(f);assert.equal(writes,1);assert.deepEqual(restoredTrees(f,host),[snapshotTree(f.actor)]);hostCheckpoint(f);assert.equal(writes,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('two Host-bound Trees retain distinct rows when the live registry order changes',()=>{
 const f=hostFixture(),{host,cab,membership}=prepareCabinet(f),second=f.make(),s=second.execution;for(const field of['flag366a','field39a8','field3670','field3674'])s[field]=f.s[field];s.field3694=141;s.field3430.flag8=0;s.flag3c75=1;
 for(const [offset,size]of[[0x3696,256],[0x3896,260]])f.heap.bytes(second,offset,size).set(f.heap.bytes(f.actor,offset,size));
 f.world.freeNativePetConstruction(s.field3c68);s.field3c68=f.world.allocateNativePetConstruction(24);s.field3c6c=s.field3c70=1;f.heap.bytes(s.field3c68).set(f.heap.bytes(f.s.field3c68,0,24));new DataView(f.heap.bytes(s.field3c68).buffer,f.heap.bytes(s.field3c68).byteOffset).setInt32(4,3,true);
 const children=f.world.allocateNativePetConstruction(8);f.heap.writePointer(children,0,f.actor);f.heap.writePointer(children,4,null);f.world.freeNativePetConstruction(host.field110);host.field110=children;host.field114=2;membership.moveToArea(f.world.global66a810,second,host,1);const registry=f.world.allocateNativePetConstruction(12);f.world.freeNativePetConstruction(f.world.global66a85c);f.world.global66a85c=registry;f.world.global66a860=3;[f.actor,second,cab].forEach((actor,i)=>f.heap.writePointer(registry,i*4,actor));
 hostCheckpoint(f);const expected=restoredTrees(f,host);assert.deepEqual(expected.map(x=>x.count).sort(),[1,2]);assert.equal(new DataView(expected.find(x=>x.count===1).rows.buffer).getInt32(4,true),3);
 [second,cab,f.actor].forEach((actor,i)=>f.heap.writePointer(registry,i*4,actor));hostCheckpoint(f);assert.deepEqual(restoredTrees(f,host),expected);f.world.global66a860=0;hostCheckpoint(f);assert.deepEqual(restoredTrees(f,host),expected);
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
