import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeCircusAreaConstruction,nativeCircusAreaTables,isNativeCircusAreaTable,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeCircusAreaInitialization,NATIVE_CIRCUS_REGIONS} from '../../web/petz/native-circus-area-initialization.js';
import {nativeSceneOfAreaTable,nativeSceneExtendsWorldTop} from '../../web/petz/native-scene-area-tables.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides} from '../../web/petz/native-scene-area-virtuals.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52).fill(0xa5),
  getScriptCallbackGlobals:()=>({field4fc:3}),getNativeCircusInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeRegionAddStackBytes:n=>new Uint8Array(n).fill(0xa5),getShell:()=>({field288:0,field28c:0,field290:1024,field294:768}),nextRandom:()=>assert.fail('no construction/RealInit RNG')};
 const module={container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256};
 const construct=()=>createNativeCircusAreaConstruction(world).construct(world.allocateNativePetConstruction(0xcc8),module);
 return{heap,world,module,construct,api:createNativeCircusAreaInitialization(world)};
}

test('shared scene routing exposes exact Circus overrides, flags and extended world boundary',()=>{
 const f=fixture(),area=f.construct(),table=area.field0,api=createNativeSceneAreaVirtuals(f.world);
 for(const slot of[8,0x1c,0x30,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c])assert.equal(nativeSceneAreaOverrides(table,slot),true,slot.toString(16));
 for(const slot of[0,0x14,0x20,0x78,0x84,0xe4,0x11c,0x134])assert.equal(nativeSceneAreaOverrides(table,slot),false,slot.toString(16));
 assert.equal(api.flags(table,0xe4),0);assert.equal(api.flags(table,0xe8),0);assert.equal(api.invoke(area,table,0xcc),0);assert.equal(api.invoke(area,table,0xe8),0);
 f.world.getShlGlobals=()=>({field2ac:{field0:0,field4:0,field8:1024,fieldc:768}});const out={};assert.equal(api.invoke(area,table,0xf0,out),out);assert.deepEqual(out,{field0:-200,field4:-1200,field8:1224,fieldc:968});
 let calls=0;f.world.initializeNativeCircusDownloadArea=a=>{assert.equal(a,area);calls++;};api.invoke(area,table,0x30);assert.equal(calls,1);assert.equal(area.flagc84,0);
});
test('Circus actual DownloadArea construction preserves uninitialized host state and owns thirteen null slots',()=>{
 const f=fixture(),a=f.construct(),t=nativeCircusAreaTables(f.module);
 assert.equal(a.field0,t.root);assert.equal(a.field4,t.vb);assert.equal(a.fieldae8.field0,t.download);assert.equal(a.fieldc18.field0,t.banner);
 assert.equal(a.fieldcbc.field0,t.head);assert.equal(a.fieldcbc.field4,a.fieldcbc);assert.equal(a.fieldcbc.field8,a.fieldcbc);
 assert.equal(a.fieldc6c.field0,t.hostLink);assert.equal(a.fieldc6c.field4,a.fieldc6c);assert.equal(a.fieldc6c.field8,a.fieldc6c);assert.equal(a.fieldc78,null);
 for(let o=0xc88;o<=0xcb8;o+=4)assert.equal(a['field'+o.toString(16)],null);
 assert.deepEqual([...f.heap.bytes(a).subarray(0xc7c,0xc88)],Array(12).fill(0xa5));assert.equal(a.flag694,1);
 assert.equal(a.field66c,31);assert.equal(a.field65c,0);assert.equal(a.field684,0);assert.equal(nativeSceneOfAreaTable(t.root),'circus');assert.equal(nativeSceneExtendsWorldTop(t.root),true);
 assert.equal(isNativeCircusAreaTable({...t.root}),false);assert.throws(()=>nativeCircusAreaTables({...f.module,sha256:'bad'}),/verified original/);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Circus constructor native base failure unwinds moved virtual head, leaving caller allocation owned',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0xcc8),error={nativeCode:7};
 f.world.allocateNativePetConstruction=()=>{throw error;};
 assert.throws(()=>createNativeCircusAreaConstruction(f.world).construct(raw,f.module),e=>e===error);
 assert.equal(f.heap.readPointer(raw,0xcbc),NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.heap.readPointer(raw,0xcc0),f.heap.readPointer(raw,0xcc4));
 assert.equal(f.heap.diagnostics().heapAllocations,1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Circus selector factory returns actual download member and all four small library owners',()=>{
 const f=fixture(),library={},calls=[];
 f.world.initializeNativeCircusDownload=(a,info,lib)=>{calls.push(a);assert.equal(info.field308,0);assert.equal(lib,library);assert.equal(a.field0,nativeCircusAreaTables(f.module).root);};
 const download=f.api.getSprite(f.module,{field308:0},library);assert.equal(download,calls[0].fieldae8);
 for(let field308=1;field308<=4;field308++){const p=f.api.getSprite(f.module,{field308},library);assert.equal(f.heap.bytes(p).length,8);assert.equal(p.field0,nativeCircusAreaTables(f.module).secondary);assert.equal(p.field4,library);}
 const before=f.heap.diagnostics();for(const field308 of[-1,5,0x80000000])assert.equal(f.api.getSprite(f.module,{field308},library),null);assert.deepEqual(f.heap.diagnostics(),before);
});
test('Circus RealInit performs base initialization before unlinking the live host, resets only host gate',()=>{
 const f=fixture(),a=f.construct(),link=a.fieldc6c,peer={},host={};
 link.fieldc=host;link.field4=link.field8=peer;peer.field4=peer.field8=link;a.flagc84=9;a.fieldc7c=0x12345678;
 const before=f.heap.diagnostics();f.world.initializeNativeCircusDownloadArea=area=>{assert.equal(area,a);assert.equal(link.fieldc,host);assert.equal(a.flagc84,9);};
 f.api.initialize(a);assert.equal(link.fieldc,null);assert.equal(link.field4,link);assert.equal(link.field8,link);assert.equal(peer.field4,peer);assert.equal(peer.field8,peer);assert.equal(a.flagc84,0);assert.equal(a.fieldc7c,0x12345678);
 assert.deepEqual(f.heap.diagnostics(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Circus RealInit propagates base failure before changing host or gate',()=>{
 const f=fixture(),a=f.construct(),host={},error={nativeCode:3};a.fieldc78=host;a.flagc84=7;
 f.world.initializeNativeCircusDownloadArea=()=>{throw error;};assert.throws(()=>f.api.initialize(a),e=>e===error);assert.equal(a.fieldc78,host);assert.equal(a.flagc84,7);
});
test('Circus appends the five exact source regions using actual region ownership',()=>{
 const f=fixture(),a=f.construct();
 // Isolate RealAppend with valid empty-region bounds; the constructor fixture
 // intentionally fills untouched automatic bytes with a5 for separate checks.
 const initial=createNativeHeapRecordViews(f.heap,a.field668);
 for(const offset of[0x208,0xd0,0x1d4]){const r=initial.record(offset,52);r.field1c=r.field20=r.field24=r.field28=0;}
 f.api.configureRegions(a);
 const views=createNativeHeapRecordViews(f.heap,a.field668);
 for(const [offset,expected] of[[0x208,[50,362,975,767]],[0xd0,[0,102,1024,768]],[0x1d4,[547,331,583,394]]]){
  const r=views.record(offset,52);assert.deepEqual([r.field1c,r.field20,r.field24,r.field28],expected);assert.ok(r.field4>0);assert.equal(r.field4,r.field10);
 }
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Circus region append captures function once but reloads destination after every native call',()=>{
 const f=fixture(),a=f.construct(),first=a.field668,other=f.world.allocateNativePetConstruction(31*52),calls=[];
 f.world.appendNativeCircusRegion=(target,rect)=>{calls.push([target,[rect.field0,rect.field4,rect.field8,rect.fieldc]]);if(calls.length===1){a.field668=other;f.world.appendNativeCircusRegion=()=>assert.fail('captured RealAppend must be retained');}};
 f.api.configureRegions(a);assert.deepEqual(calls.map(c=>c[1]),NATIVE_CIRCUS_REGIONS.map(c=>c[1]));assert.equal(f.heap.owner(calls[0][0]),f.heap.owner(first));for(const [target] of calls.slice(1))assert.equal(f.heap.owner(target),other);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Circus automatic region frame retires on native errors and remains available for diagnostic faults',()=>{
 for(const native of[true,false]){const f=fixture(),a=f.construct(),error=native?{nativeCode:2}:Error('host dependency');f.world.appendNativeCircusRegion=()=>{throw error;};assert.throws(()=>f.api.configureRegions(a),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});

import {createNativeCircusAreaDestruction} from '../../web/petz/native-circus-area-destruction.js';
function destructionFixture(){
 const f=fixture(),a=f.construct(),events=[],offsets=[0xc8c,0xc90,0xc94,0xc88,0xc98,0xc9c,0xca0,0xca4,0xca8,0xcac,0xcb0,0xcb4];
 for(const o of offsets)a['field'+o.toString(16)]={field0:{},offset:o};
 const shelf={};a.fieldcb8=shelf;const link=a.fieldc6c,peer={};link.field4=link.field8=peer;peer.field4=peer.field8=link;
 f.world.invokeNativeDerivedAreaOwnedVirtual=(actor,table,slot,flags)=>{assert.equal(actor.field0,table);assert.equal(slot,0);assert.equal(flags,1);assert.equal(a.field0,nativeCircusAreaTables(f.module).root);events.push(actor.offset);};
 f.world.destroyNativeAreaDownload4afee0=area=>{assert.equal(area,a);assert.equal(link.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(link.field4,link);assert.equal(link.field8,link);assert.equal(peer.field4,peer);assert.equal(peer.field8,peer);events.push('base');};
 return{...f,a,events,offsets,shelf,link,api:createNativeCircusAreaDestruction(f.world)};
}
test('Circus destructor restores canonical tables then destroys twelve owners in source order, excluding shelves',()=>{
 const f=destructionFixture(),table=f.a.field0;f.a.field0={};f.api.destroy(f.a,table);
 assert.deepEqual(f.events,[...f.offsets,'base']);for(const o of f.offsets)assert.equal(f.a['field'+o.toString(16)],null);assert.equal(f.a.fieldcb8,f.shelf);assert.equal(f.heap.bytes(f.a).length,0xcc8);
});
test('Circus native child destructor failure only unwinds link and base, preserving failed/unvisited owner slots',()=>{
 const f=destructionFixture(),error={nativeCode:91},original=f.world.invokeNativeDerivedAreaOwnedVirtual,failed=f.a.fieldc94;
 f.world.invokeNativeDerivedAreaOwnedVirtual=(...args)=>{original(...args);if(args[0]===failed)throw error;};
 assert.throws(()=>f.api.destroy(f.a),e=>e===error);assert.deepEqual(f.events,[0xc8c,0xc90,0xc94,'base']);assert.equal(f.a.fieldc8c,null);assert.equal(f.a.fieldc90,null);assert.equal(f.a.fieldc94,failed);assert.notEqual(f.a.fieldc88,null);
});
test('Circus diagnostic child failure retains source prefix, while base native failure never replays base cleanup',()=>{
 const f=destructionFixture(),error=Error('missing actor route');f.world.invokeNativeDerivedAreaOwnedVirtual=()=>{throw error;};assert.throws(()=>f.api.destroy(f.a),e=>e===error);assert.deepEqual(f.events,[]);assert.notEqual(f.link.field4,f.link);
 const g=destructionFixture(),native={nativeCode:5};let count=0;g.world.destroyNativeAreaDownload4afee0=()=>{count++;throw native;};assert.throws(()=>g.api.destroy(g.a),e=>e===native);assert.equal(count,1);
});

import {createNativeAreaHeadDeletion} from '../../web/petz/native-area-head-deletion.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {NATIVE_OBERON_REFERENCE_VTABLE} from '../../web/petz/native-oberon-construction.js';
test('shared Circus deleting-head route uses exact displaced receiver, clears observers and honors only flag bit zero',()=>{
 for(const flags of[0,1,256]){
  const f=destructionFixture(),a=f.a,table=nativeCircusAreaTables(f.module),ref={field0:NATIVE_OBERON_REFERENCE_VTABLE,fieldc:null};ref.field4=ref.field8=ref;
  createNativeAreaRegistration(f.world).assign(ref,a);assert.equal(ref.fieldc,a);
  const api=createNativeAreaHeadDeletion(f.world),before=f.heap.diagnostics();
  assert.throws(()=>api.invoke(a,a.fieldc6c,table.head,8,flags),/exact adjusted deleting receiver/);assert.deepEqual(f.heap.diagnostics(),before);assert.deepEqual(f.events,[]);
  assert.equal(api.invoke(a,a.fieldcbc,table.head,8,flags),a);assert.deepEqual(f.events,[...f.offsets,'base']);assert.equal(ref.fieldc,null);assert.equal(ref.field4,ref);assert.equal(ref.field8,ref);
  if(flags&1)assert.throws(()=>f.heap.bytes(a),/freed/);else{assert.equal(f.heap.bytes(a).length,0xcc8);assert.equal(a.fieldcbc.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);}
 }
});
test('shared Circus deleting-head does not run final head/free after a native owned-child exception',()=>{
 const f=destructionFixture(),a=f.a,t=nativeCircusAreaTables(f.module),error={nativeCode:42},head=a.fieldcbc;f.world.invokeNativeDerivedAreaOwnedVirtual=()=>{throw error;};
 assert.throws(()=>createNativeAreaHeadDeletion(f.world).invoke(a,head,t.head,8,1),e=>e===error);assert.equal(f.heap.bytes(a).length,0xcc8);assert.equal(head.field0,t.head);assert.deepEqual(f.events,['base']);
});
