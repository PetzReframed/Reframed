import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {createNativePetzProfile,initializeNativePetzProfileGlobals} from '../../web/petz/native-petz-profile.js';
import {createNativePetColorRestore} from '../../web/petz/native-pet-color-restore.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getNativePetColorRestoreStackBytes:n=>new Uint8Array(n).fill(0xa5)},registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));registry.bind();registry.constructDescriptors();registry.constructInfos();registry.appendDescriptor().field0=3000;registry.appendInfo();const scene={field110:[],field114:0,flag109:0};world.global66a820=scene;return{heap,world,registry,scene,api:createNativePetColorRestore(world)};}
function actor(f,id=3000,mouse=false){const ballz=prepareNativeBallzStorage(f.heap,f.world.allocateNativePetConstruction(0xb220)),raw=f.world.allocateNativePetConstruction(0x1e274),lnz=createNativeLnzStorage(f.heap,raw);ballz.field184=lnz;ballz.field78e9.fill(7);for(let i=0;i<15;i++)ballz.field7aec[i]=90;for(let i=0;i<512;i++){lnz.fieldd7d4[i]=-77;lnz.fielddfd4[i]=i-250;}lnz.field35c0=12;lnz.field35c4=34;const info={field1408:{}};info.field1408.field4=info.field1408.field8=info.field1408;const a={execution:{field0:mouse?NATIVE_MOUSE_SPRITE_TABLES.root:{address:0x5b7e28},field3694:id,flag1c8:0,field3430:{flag8:0},field3080:ballz,field4b64:info}};return{a,ballz,lnz,raw,info};}
function install(f,...actors){f.scene.field110=actors.map(x=>x.a);f.scene.field114=actors.length;}
function restored(f,p){assert.ok(p.ballz.field78e9.every(x=>x===0));assert.ok(p.ballz.field7aec.every(x=>x===-1));assert.deepEqual([...p.lnz.fieldd7d4],[...p.lnz.fielddfd4]);assert.equal(p.lnz.field35c0,34);const b=f.heap.bytes(p.ballz);assert.equal(b[0x78e8],0xa5);assert.equal(b[0x7ae9],0xa5);assert.equal(b[0x7b28],0xa5);}
function close(f,actors){f.registry.destroyInfos();f.registry.destroyDescriptors();for(const p of actors){f.world.freeNativePetConstruction(p.ballz);f.world.freeNativePetConstruction(p.raw);}assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
test('Restore Original Colors repaints the open profile after capturing the restored portrait',()=>{
 const f=fixture(),p=actor(f),dialog={},events=[];
 install(f,p);
 initializeNativePetzProfileGlobals(f.world);
 f.world.getNativePetzProfileDialogStackBytes=n=>new Uint8Array(n);
 f.world.invokeNativePetColorRestoreVirtual=(actor,table,slot)=>{
  if(slot===0x474){restored(f,p);events.push('capture');}
  if(slot===0x8fc)return 0;
 };
 f.world.invalidateRect=(h,rect,erase)=>{
  assert.equal(h,dialog);assert.equal(rect,null);assert.equal(erase,0);
  assert.equal(f.registry.infoRows()[0].fieldc,p.info);events.push('repaint');
 };
 const profile=createNativePetzProfile(f.world);
 assert.equal(profile.procedure(dialog,0x111,0x526,0),1);
 assert.deepEqual(events,['capture','repaint']);
 close(f,[p]);
});
test('direct restore uses actual recursive/flat queries, resets raw Ballz bytes, refreshes portrait then assigns real registry reference',()=>{const f=fixture(),p=actor(f),other=actor(f,3001),events=[];install(f,p,other);const before=f.heap.diagnostics().heapAllocations;f.world.invokeNativePetColorRestoreVirtual=(a,t,slot,arg)=>{assert.equal(a,p.a);assert.equal(t,p.a.execution.field0);events.push([slot,arg]);restored(f,p);if(slot===0x8fc)return 0;};f.api.restore(0);assert.deepEqual(events,[[0x474,243],[0x8fc,1]]);assert.equal(f.registry.infoRows()[0].fieldc,p.info);assert.equal(p.info.field1408.field4,f.registry.infoRows()[0]);assert.equal(other.lnz.field35c0,12);assert.equal(f.heap.diagnostics().heapAllocations,before);close(f,[p,other]);});
test('absent recursive ID returns before portraits and direct fallback, without leaking its three vectors',()=>{const f=fixture(),p=actor(f,3001);install(f,p);f.world.invokeNativePetColorRestoreVirtual=()=>assert.fail('unreached virtual');const before=f.heap.diagnostics().heapAllocations;f.api.restore(0);assert.equal(p.lnz.field35c0,12);assert.equal(f.heap.diagnostics().heapAllocations,before);close(f,[p]);});
test('fallback requires recursively present pet and matching direct mouse, then restores ALL direct mice without portrait or registry assignment',()=>{const f=fixture(),nested=actor(f),first=actor(f,3000,true),second=actor(f,3001,true);first.a.execution.field3430={flag8:1,field110:[nested.a],field114:1,flag109:0};install(f,first,second);f.world.invokeNativePetColorRestoreVirtual=()=>assert.fail('fallback takes no portrait');f.api.restore(0);restored(f,first);restored(f,second);assert.equal(nested.lnz.field35c0,12);assert.equal(f.registry.infoRows()[0].fieldc,null);close(f,[nested,first,second]);});
test('unmatched fallback preserves every candidate even with a recursively present requested pet',()=>{const f=fixture(),nested=actor(f),mouse=actor(f,3001,true);mouse.a.execution.field3430={flag8:1,field110:[nested.a],field114:1,flag109:0};install(f,mouse);f.api.restore(0);assert.equal(mouse.lnz.field35c0,12);close(f,[nested,mouse]);});
test('portrait callback can replace direct vector row and registry; later virtual and assignment reload both',()=>{const f=fixture(),p=actor(f),replacement=actor(f),events=[];install(f,p);const allocate=f.world.allocateNativePetConstruction;let directStorage;f.world.allocateNativePetConstruction=n=>{const raw=allocate(n);if(n===4)directStorage=raw;return raw;};f.world.invokeNativePetColorRestoreVirtual=(a,t,slot)=>{events.push([a,slot]);if(slot===0x474){f.heap.writePointer(directStorage,0,replacement.a);return;}assert.equal(a,replacement.a);f.registry.reserveInfos(2);return 0;};f.api.restore(0);assert.deepEqual(events,[[p.a,0x474],[replacement.a,0x8fc]]);assert.equal(f.registry.infoRows()[0].fieldc,replacement.info);restored(f,p);assert.equal(replacement.lnz.field35c0,12);close(f,[p,replacement]);});
test('native portrait failure unwinds vectors and frame, while diagnostic failure preserves the reached prefix',()=>{for(const native of[true,false]){const f=fixture(),p=actor(f);install(f,p);const before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('portrait failure'),native?{nativeCode:19}:{});f.world.invokeNativePetColorRestoreVirtual=()=>{throw error;};assert.throws(()=>f.api.restore(0),e=>e===error);restored(f,p);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);if(native){assert.equal(f.heap.diagnostics().heapAllocations,before);close(f,[p]);}else assert.equal(f.heap.diagnostics().heapAllocations,before+3);}});
test('native recursive predicate failure destroys predicate and all initialized vectors',()=>{const f=fixture(),p=actor(f);p.a.execution.field0={address:123};install(f,p);const before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('predicate'),{nativeCode:7});f.world.invokeNativeSceneCandidateActorVirtual=()=>{throw error;};assert.throws(()=>f.api.restore(0),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);close(f,[p]);});
test('each outer allocation failure releases only completed preceding owners',()=>{for(const nth of[1,2,3]){const f=fixture(),before=f.heap.diagnostics().heapAllocations,allocate=f.world.allocateNativePetConstruction;let calls=0;f.world.allocateNativePetConstruction=n=>++calls===nth?null:allocate(n);const state={};f.world.getRawMemoryErrorState=()=>state;f.world.reportRawMemoryDiagnostic=()=>{state.code=29;};assert.throws(()=>f.api.restore(0),e=>e.nativeCode===29);assert.equal(f.heap.diagnostics().heapAllocations,before);close(f,[]);}});
test('normal destructors clear vector pointers but original unmatched fallback leaves only vector0 token in retired automatic bytes',()=>{for(const fallback of[false,true]){
 const f=fixture(),nested=actor(f),mouse=actor(f,3001,true),other=actor(f,3002),raw=new Uint8Array(0x34).fill(0xa5);f.world.getNativePetColorRestoreStackBytes=()=>raw;
 if(fallback){mouse.a.execution.field3430={flag8:1,field110:[nested.a],field114:1,flag109:0};install(f,mouse);}else install(f,other);
 f.api.restore(0);const view=new DataView(raw.buffer);assert.equal(view.getUint32(12,true),0);assert.equal(view.getUint32(24,true),0);assert.equal(view.getUint32(0,true)!==0,fallback);close(f,[nested,mouse,other]);
}});
