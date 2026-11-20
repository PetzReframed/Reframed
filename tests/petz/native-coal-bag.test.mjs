import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeCoalBag} from '../../web/petz/native-coal-bag.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c84),'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,actor),trace=[];
 for(const offset of[0x3c68,0x3c6c,0x3c70,0x3c74]){const r=views.record(offset,4);Object.defineProperty(s,'field'+offset.toString(16),{get:()=>r.field0,set:x=>{r.field0=x;}});}
 s.field0={};s.field3430.field0={};s.field3430.field10c=0;world.getNativeCoalBagStackBytes=(_a,n)=>new Uint8Array(n).fill(0xcc);world.global66ab54=null;world.getShlGlobals=()=>({field2f8:-100,field2fc:-100});
 const invoke=(a,t,slot,...args)=>{trace.push([a,t,slot,...args]);const e=a.execution;if(slot===0x238)return e.flag3bcc;if(slot===0x23c){e.flag3bcc=args[0];return;}if(slot===0x28)return{field0:e.field140,field4:e.field144,field8:e.field148,fieldc:e.field14c};if(slot===0x34){args[0].field0=e.field140;args[0].field4=e.field144;return args[0];}if(slot===0x38){args[0].field0=args[1];args[0].field4=args[2];return args[0];}if(slot===0x22c)return;if(slot===0x190){e['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];return;}if(slot===0x15c)return e.flag3662;if(slot===0x1a8)return 1;throw Error('Unexpected virtual '+slot.toString(16));};
 const makeChild=()=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/White Pillow.toy'));
 const children=rows=>{const raw=world.allocateNativePetConstruction(rows.length*4);rows.forEach((r,i)=>heap.writePointer(raw,i*4,r));s.field3430.field110=raw;s.field3430.field114=rows.length;};
 return{heap,world,actor,s,trace,invoke,makeChild,children,api:()=>createNativeCoalBag(world,invoke)};
}

test('original Coal and Bag embedded Hosts are canonical non-Area bases, cloned tables remain rejected',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Coal Bag.toy');
 for(const [selector,size] of [[false,0x3c84],[true,0x3c7c]]){
  const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(size),module,selector);
  assert.equal(castNativeStartupArea(actor.execution.field3430,world),null);
  assert.throws(()=>castNativeStartupArea({field0:{...actor.execution.field3430.field0}},world),/unknown Host RTTI/);
 }
 assert.equal(heap.stackDiagnostics().frames,0);
});
test('Coal Bag properties use its own type45 and five captured random draws',()=>{const f=fixture();f.api().tail(f.actor);let draws=0;f.world.nextRandom=()=>++draws*4;f.api().properties(f.actor,1);assert.deepEqual([2,6,7,8,9,10,19,26].map(k=>f.s['field'+(0x3ac4+k*4).toString(16)]),[45,9,10,56,57,31,19,10]);assert.equal(draws,5);assert.equal(f.s.field366c,5);f.api().properties(f.actor,256);assert.equal(draws,5);});
test('Coal Bag unchanged FixRects still clips the last actual queried child',()=>{const f=fixture(),a=f.makeChild(),b=f.makeChild();f.children([a,b]);f.s.flag3bcc=0;[f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.field3c74]=[10,20,30,45];const before=f.heap.diagnostics();f.api().fixRects(f.actor,0);const clipping=f.trace.filter(r=>r[2]===0x22c);assert.equal(clipping.length,1);assert.equal(clipping[0][0],b);assert.deepEqual([clipping[0][3].field0,clipping[0][3].field4,clipping[0][3].field8,clipping[0][3].fieldc],[10,20,30,45]);assert.ok(!f.trace.some(r=>r[2]===0x38));assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Coal Bag forced FixRects recentres real children and balances temporary Match/Case references',()=>{const f=fixture(),a=f.makeChild(),b=f.makeChild();f.children([a,b]);[f.s.field140,f.s.field144,f.s.field148,f.s.field14c]=[-11,3,10,44];const before=f.heap.diagnostics();f.api().fixRects(f.actor,1);assert.equal(f.s.field3c74,23,'original null parent equals null Case, selecting height20');const points=f.trace.filter(r=>r[2]===0x38);assert.equal(points.length,2);assert.deepEqual(points.map(r=>r.slice(4)),[[0,13],[0,13]]);assert.equal(f.s.flag3bcc,0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Coal Bag acceptance preserves half-open bounds and target TBoxable virtual',()=>{const f=fixture(),a=f.makeChild();[f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.field3c74]=[10,20,30,40];a.execution.flag3662=1;a.execution.field140=10;a.execution.field144=20;assert.equal(f.api().accepts(f.actor,a),2);a.execution.field140=30;assert.equal(f.api().accepts(f.actor,a),0);f.world.getShlGlobals=()=>({field2f8:29,field2fc:39});assert.equal(f.api().accepts(f.actor,a),2);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('Coal Bag FixRects casts an actual smaller Area parent without projecting an Alpo allocation',()=>{
 const f=fixture(),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xaf4));area.field0=NATIVE_AREA_TABLES.root;
 createNativeSharedWorldRouting(f.world,f.heap).install();f.s.field3b64=area;f.children([]);
 [f.s.field140,f.s.field144,f.s.field148,f.s.field14c]=[10,20,40,70];
 f.api().fixRects(f.actor,1);assert.deepEqual([f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.field3c74],[10,20,40,40]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('canonical Coal Bag drop override wins over generic Alpo response and reads actual Coal TBoxable byte',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeCoalBagStackBytes:(_a,n)=>new Uint8Array(n)},module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Coal Bag.toy'),make=(size,child)=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(size),module,child),bag=make(0x3c84,false),coal=make(0x3c7c,true),invoke=createNativeToyUpdateVirtuals(world);
 [bag.execution.field3c68,bag.execution.field3c6c,bag.execution.field3c70,bag.execution.field3c74]=[10,20,100,60];
 [coal.execution.field140,coal.execution.field144,coal.execution.field148,coal.execution.field14c]=[20,30,40,50];
 assert.equal(invoke(coal,coal.execution.field0,0x15c),1);
 assert.equal(invoke(coal,coal.execution.field0,0x6c,1),1);assert.equal(coal.execution.flag1c8,1);invoke(coal,coal.execution.field0,0x6c,0);
 assert.equal(invoke(bag,bag.execution.field0,0x1a4,coal),2);
 assert.equal(heap.stackDiagnostics().frames,0);
});
