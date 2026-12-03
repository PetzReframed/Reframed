import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldControllerConstruction} from '../../web/petz/native-world-controller-construction.js';
import {createNativeWorldControllerDestruction} from '../../web/petz/native-world-controller-destruction.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {initializeNativeBehaviorRegistries,getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry} from '../../web/petz/native-behavior-registry.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},alloc=world.allocateNativePetConstruction,ctor=createNativeWorldControllerConstruction(world);ctor.bind(heap.registerStaticStorage(new Uint8Array(12)));const controller=ctor.construct(alloc(4));world.global66a810=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.getNativeWorldControllerRetirementStackBytes=n=>new Uint8Array(n).fill(0xa5);world.deleteNativeWorldAreaVector4cf1f0=(storage,count)=>assert.equal(count,0);return{heap,world,alloc,ctor,controller,api:createNativeWorldControllerDestruction(world)};}
test('controller retires real references, all behavior descriptors and owned PetzInfo before scalar free',()=>{const f=fixture(),head={};head.field4=head;head.field8=head;const links=createNativeReferenceLink(f.world);for(let i=0;i<5;i++){const ref=f.ctor.refAt(f.world.global66a7c0,i);ref.fieldc={};links.link(ref,head);}initializeNativeBehaviorRegistries(f.world);const registry=createNativePetRegistry(f.world,f.heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructInfos();registry.constructDescriptors();const info=constructNativePetzInfo(f.alloc(0x5bc88),f.world);registry.assignInfo(registry.appendInfo(),info);const vector=f.world.global66a7c0;assert.equal(f.api.deleteController(f.controller,1),f.controller);assert.throws(()=>f.heap.bytes(f.controller));assert.throws(()=>f.heap.bytes(info));assert.equal(registry.infoRows()[0].fieldc,null);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.world.global66a7c4,0);assert.equal(f.world.global66a7c0,vector);assert.equal(f.heap.bytes(vector).length,80);for(const get of[getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry])assert.equal(get(f.world).field4,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('controller captures reference backing/count but reloads row tables and preserves failure prefix',()=>{const f=fixture(),old=f.world.global66a7c0,first={address:1},second={address:2},replacement=f.alloc(80),seen=[];for(let i=0;i<5;i++)f.ctor.refAt(old,i).field0=first;f.world.invokeNativeWorldControllerReferenceVirtual=(row,table,slot,flag)=>{seen.push(table.address);assert.equal(slot,8);assert.equal(flag,0);if(seen.length===1){f.world.global66a7c0=replacement;f.world.global66a7c4=0;f.ctor.refAt(old,1).field0=second;}};f.world.clearNativeControllerBehavior50bdf0=()=>{assert.equal(f.world.global66a7c4,0);throw Object.assign(Error('clear'),{nativeCode:9});};assert.throws(()=>f.api.deleteController(f.controller,1),e=>e.nativeCode===9);assert.deepEqual(seen,[1,2,1,1,1]);assert.equal(f.heap.bytes(f.controller).length,4);assert.equal(f.world.global66a7c0,replacement);});
test('world retirement stores live post-exit Area name and skips Screen Saver option',()=>{for(const name of ['Family Room','Screen Saver']){const f=fixture(),manager=f.world.global66a810,first={field0:{}},raw=f.alloc(0x500),views=createNativeHeapRecordViews(f.heap,raw),second=views.record(0,0x500),events=[];f.heap.bytes(second,0x32a,name.length+1).set(Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0)));f.heap.writePointer(manager,0x10,first);f.world.global6658d0={};f.world.invokeNativeControllerAreaVirtual=(area,table,slot)=>{assert.equal(area,first);assert.equal(table,first.field0);assert.equal(slot,0x74);f.heap.writePointer(manager,0x10,second);events.push('exit');};f.world.writeNativeShellOption477ab0=(owner,key,bytes,size,type)=>{assert.equal(key,"Oberon's Area");assert.equal(type,1);assert.equal(size,name.length+1);assert.equal(String.fromCharCode(...bytes.subarray(0,size-1)),name);events.push('option');};f.world.deleteNativeWorldAreaVector4cf1f0=(storage,count)=>{assert.equal(count,0);events.push('delete');};f.api.retireWorld(manager);assert.deepEqual(events,name==='Screen Saver'?['exit','delete']:['exit','option','delete']);assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('PetInfo retirement reloads live vector and count after each deletion',()=>{const f=fixture(),old=f.alloc(32),replacement=f.alloc(32),a={field0:{}},b={field0:{}},c={field0:{}};f.world.global66aa10=old;f.world.global66aa14=2;f.heap.writePointer(old,12,a);f.heap.writePointer(old,28,b);f.heap.writePointer(replacement,28,c);const seen=[];f.world.invokeNativeControllerInfoDestructor=(info,table,slot,flags)=>{seen.push(info);assert.equal(table,info.field0);assert.equal(slot,0);assert.equal(flags,1);if(info===a)f.world.global66aa10=replacement;};f.api.retireInfos();assert.deepEqual(seen,[a,c]);});


import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
const editorModule={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
test('active canonical Editor exits through its native lifecycle before world retirement',()=>{
 const f=fixture(),area=createNativeAreaStorage(f.heap,f.alloc(0x102c),'editor'),events=[];
 area.field0=nativeEditorAreaTables(editorModule).root;
 f.heap.bytes(area,0x32a,7).set(Uint8Array.from('Editor\0',c=>c.charCodeAt(0)));
 f.heap.writePointer(f.world.global66a810,0x10,area);f.world.global6658d0={};
 f.world.stopNativeDownloadAreaSound48c920=download=>{assert.equal(download,area.fieldae8);assert.equal(f.heap.stackDiagnostics().bytes,256);events.push('sound');};
 f.world.exitNativeArea4af3c0=owner=>{assert.equal(owner,area);events.push('exit');};
 f.world.writeNativeShellOption477ab0=(_owner,key,bytes,size,type)=>{assert.equal(key,"Oberon's Area");assert.equal(Buffer.from(bytes.subarray(0,size)).toString(),'Editor\0');assert.equal(type,1);events.push('option');};
 f.world.deleteNativeWorldAreaVector4cf1f0=(_storage,count)=>{assert.equal(count,0);events.push('retire');};
 f.api.retireWorld(f.world.global66a810);
 assert.deepEqual(events,['sound','exit','option','retire']);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('active Editor lifecycle routing rejects a copied table before dispatch',()=>{
 const f=fixture(),area=createNativeAreaStorage(f.heap,f.alloc(0x102c),'editor');area.field0={...nativeEditorAreaTables(editorModule).root};
 f.heap.writePointer(f.world.global66a810,0x10,area);
 f.world.stopNativeDownloadAreaSound48c920=()=>assert.fail('copied table must not dispatch');
 assert.throws(()=>f.api.retireWorld(f.world.global66a810),/canonical active Area exit/);
 assert.equal(f.heap.stackDiagnostics().bytes,256,'unsupported boundary retains its diagnostic frame');
});

test('parked rooms retire after the active native area vector completes its Host saves',()=>{
  const f=fixture(),events=[];
  f.world.deleteNativeWorldAreaVector4cf1f0=()=>events.push('save and retire active rooms');
  f.world.destroyDormantRoomAreas=()=>events.push('retire parked rooms');
  f.api.retireWorld(f.world.global66a810);
  assert.deepEqual(events,['save and retire active rooms','retire parked rooms']);
  assert.equal(f.heap.stackDiagnostics().frames,0);
});
