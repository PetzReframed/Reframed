import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeAreaRestoredPets} from '../../web/petz/native-area-restored-pets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...heap.hostServices,global66a0ec:0,global66a114:0,global66ab54:null,global66a810:{}};w.global66a0e8=w.allocateNativePetConstruction(32);w.global66a110=w.allocateNativePetConstruction(16);w.resolveReferenceLinkHead=a=>a.head;return{heap,w,api:createNativeAreaRestoredPets(w)};}
function actor(){const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return{head,field130:{field4:0},execution:{field0:{address:123}}};}
function append(f,global,index,a){const r=nativeOberonSceneReferences(f.w[global])[index];constructNativeSpriteReference(r);createNativeReferenceLink(f.w).assign(r,a);return r;}
test('restore reloads the saved actor after admission and destroys captured rows without freeing backing',()=>{const f=fixture(),a=actor(),b=actor(),r=append(f,'global66a0e8',0,a),o=append(f,'global66a110',0,b);f.w.global66a0ec=1;f.w.global66a114=1;const backing=f.w.global66a0e8;const calls=[];f.w.addNativeRestoredPetToCurrent=(manager,who,index)=>{assert.equal(who,a);assert.equal(index,-1);createNativeReferenceLink(f.w).assign(r,b);};f.w.invokeNativeAreaRestoredPetVirtual=(who,table,slot)=>calls.push([who,slot]);f.api.restore({});assert.deepEqual(calls,[[b,0x91c]]);assert.equal(f.w.global66a0ec,0);assert.equal(f.w.global66a114,0);assert.equal(f.w.global66a0e8,backing);assert.equal(b.head.field4,b.head);assert.equal(r.field4,r);assert.equal(o.field4,o);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Case restore uses actual shared reference slots and native exception unwinds only the active reference',()=>{const f=fixture(),a=actor();f.w.global66ab54=a;const vector={field0:f.w.global66a110,field4:0};f.w.getNativeAreaSavedObjectsVector=()=>vector;const error=Object.assign(Error('native'),{nativeCode:7});let active;f.w.invokeNativeAreaRestoredPetVirtual=(who,table,slot,arg)=>{assert.equal(who,a);assert.equal(slot,0x2e4);assert.equal(arg,vector);active=a.head.field4;assert.equal(f.heap.bytes(active).length,16);assert.equal(f.heap.stackDiagnostics().frames,1);throw error;};assert.throws(()=>f.api.restore({}),e=>e===error);assert.equal(a.head.field4,a.head);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.w.global66a0ec,0);});



test('null saved pet compares prior Area name with Nursery without changing scene bytes',()=>{const f=fixture();append(f,'global66a0e8',0,null);f.w.global66a0ec=1;const area=f.w.allocateNativePetConstruction(0x400),bytes=f.heap.bytes(area);bytes.set(new TextEncoder().encode('NuRsErY\0'),0x32a);f.w.global66a840=area;const before=bytes.slice();f.api.restore({});assert.deepEqual(bytes,before);assert.equal(f.w.global66a0ec,0);});

test('row destruction captures backing and count while later global writes remain live',()=>{
 const f=fixture(),a=actor(),b=actor(),one=append(f,'global66a0e8',0,a),two=append(f,'global66a0e8',1,b),original=f.w.global66a0e8,replacement=f.w.allocateNativePetConstruction(16),seen=[];
 f.w.global66a0ec=2;f.w.addNativeRestoredPetToCurrent=()=>{};f.w.invokeNativeAreaRestoredPetVirtual=()=>{};
 const table={address:0x123456};one.field0=table;two.field0=table;
 f.w.invokeNativeAreaRestoredReferenceVirtual=(r,captured,slot,flags)=>{assert.equal(captured,table);assert.equal(slot,8);assert.equal(flags,0);seen.push(r);if(r===one){f.w.global66a0e8=replacement;f.w.global66a0ec=0;}createNativeReferenceLink(f.w).destroy(r,0);};
 f.api.restore({});assert.deepEqual(seen,[one,two]);assert.equal(f.w.global66a0e8,replacement);assert.equal(a.head.field4,a.head);assert.equal(b.head.field4,b.head);assert.equal(f.heap.bytes(original).length,32);
});

test('known restored pet dispatches its original admission body without a scene-specific callback',()=>{
 const f=fixture(),a=actor();a.execution.field0={address:0x5b7e28};a.execution.flag3e0c=1;append(f,'global66a0e8',0,a);f.w.global66a0ec=1;const seen=[];f.w.addNativeRestoredPetToCurrent=()=>{};f.w.invokeNativePetRestoredAdmissionVirtual=(target,table,slot)=>seen.push([target,table,slot]);
 f.api.restore({});assert.deepEqual(seen,[[a,a.execution.field0,0x3a4]]);assert.equal(f.w.global66a0ec,0);assert.equal(a.head.field4,a.head);assert.equal(f.heap.stackDiagnostics().frames,0);
});
// Port addition: a room that is not for young pets puts a parent and its young back in the Case (Pet +6c) and admits
// the other pets. An indoor home room admits them all.
test('a room that is not for young pets puts the family away and admits the others',()=>{
 for(const [room,safe] of [['Back Yard',false],['Playpen',false],['Fantasy Castle',false],['Kitchen',true],['Family Room',true]]){
  const f=fixture(),parent=actor(),young=actor(),other=actor();
  parent.execution.field4b64={field5bc10:{},flag5bbb2:0};young.execution.field4b64={field5bc10:null,flag5bbb2:1};other.execution.field4b64={field5bc10:null,flag5bbb2:0};
  f.w.global66a0e8=f.w.allocateNativePetConstruction(48);[parent,young,other].forEach((a,i)=>append(f,'global66a0e8',i,a));f.w.global66a0ec=3;
  f.w.global66a820={field32a:room};
  const added=[],calls=[];f.w.addNativeRestoredPetToCurrent=(_manager,who)=>added.push(who);f.w.invokeNativeAreaRestoredPetVirtual=(who,_table,slot,...args)=>calls.push([who,slot,...args]);
  f.api.restore({});
  assert.deepEqual(added,safe?[parent,young,other]:[other],room);
  assert.deepEqual(calls,safe?[[parent,0x91c],[young,0x91c],[other,0x91c]]:[[parent,0x6c,1],[young,0x6c,1],[other,0x91c]],room);
  assert.equal(f.w.global66a0ec,0,room);
 }
});
