import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetLedgeActions} from '../../web/petz/native-pet-ledge-actions.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {NATIVE_LEDGE_REFERENCE_TABLE} from '../../web/petz/native-alpo-physics-area.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;Object.assign(actor,{kind:'pet',id:1,guidHex:'a'.repeat(32),field130:{field4:0}});s.field0={address:0x5b88c0};s.field31fc=0;s.field3200=0;s.field4aec=actor;constructNativeSpriteReference(s.field4b10);const ref=s.field495c;ref.field0=NATIVE_LEDGE_REFERENCE_TABLE;ref.field4=ref;ref.field8=ref;ref.fieldc=null;const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;const raw=heap.hostServices.allocateNativePetConstruction(48),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,28])views.pointers.add(n);const ledge=views.record(0,48);ledge.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;ledge.field4=ledge;ledge.field8=ledge;ledge.fieldc=100;ledge.field10=200;ledge.field14=300;ledge.field18=250;ledge.field1c=null;ledge.field20=0;ledge.field24=0;const target={field130:{field4:0},execution:{field3678:ledge}},events=[],world={...heap.hostServices,resolveReferenceLinkHead:()=>head,petStateMachineNewState:(_a,id)=>events.push(['state',id]),invokeNativeLedgeActionVirtual:(_a,_t,slot,...args)=>events.push([slot,...args])};return{actor,s,heap,ledge,target,head,events,world,run:(slot,targetArg=target,direction=6)=>createNativePetLedgeActions(world).action(actor,slot,targetArg,direction)};}
test('sprite entry retains ledge and adds real occupant exactly once before state43',()=>{const f=fixture();f.run(0x6ac);assert.equal(f.s.field4b1c,f.target);assert.equal(f.s.field4968,f.ledge);assert.equal(f.ledge.field20,1);assert.ok(f.heap.readPointer(f.ledge.field1c,12)===f.actor);assert.deepEqual(f.events.map(e=>e[0]),[0x52c,0x84,'state']);assert.equal(f.s.field4958,6);assert.deepEqual(f.events.at(-1),['state',43]);f.run(0x6ac);assert.equal(f.ledge.field20,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('empty rectangles retain bindings but skip transition, and direct exit clears sprite',()=>{const f=fixture();f.ledge.field10=251;f.run(0x6f8);assert.equal(f.s.field4968,f.ledge);assert.deepEqual(f.events,[]);f.run(0x640,{fieldc:f.ledge});assert.equal(f.s.field4b1c,null);assert.deepEqual(f.events.at(-1),['state',48]);});
test('direct entry does not add occupant and preserves reset failure prefix',()=>{const f=fixture();f.world.invokeNativeLedgeActionVirtual=(_a,_t,slot,...args)=>{f.events.push([slot,...args]);if(slot===0x84)throw{nativeCode:3};};assert.throws(()=>f.run(0x6a8,{fieldc:f.ledge},7),e=>e.nativeCode===3);assert.equal(f.ledge.field20,0);assert.equal(f.s.field4958,7);assert.equal(f.s.flag4b88,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('utility placement captures relative point and uses selected ledge edge',()=>{const f=fixture();f.world.invokeNativeLedgeActionVirtual=(_a,_t,slot,...args)=>{if(slot===0x318){args[0].field0=10;args[0].field4=20;return args[0];}f.events.push([slot,...args]);};for(const [direction,x,y]of[[6,150,200],[7,250,200],[3,10,20]]){createNativePetLedgeActions(f.world).utilityPoint(f.actor,{fieldc:f.ledge},direction);assert.deepEqual(f.events.at(-1).slice(2),[x,y]);}assert.equal(f.heap.stackDiagnostics().frames,0);});
test('occupant growth preserves earlier actor references across dispatcher instances',()=>{const f=fixture();f.run(0x6ac);const second=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');Object.assign(second,{kind:'pet',id:2,guidHex:'b'.repeat(32),field130:{field4:0}});const s=second.execution;s.field0=f.s.field0;s.field31fc=0;s.field3200=0;constructNativeSpriteReference(s.field4b10);const r=s.field495c;r.field0=NATIVE_LEDGE_REFERENCE_TABLE;r.field4=r;r.field8=r;r.fieldc=null;createNativePetLedgeActions(f.world).action(second,0x6ac,f.target,7);assert.equal(f.ledge.field20,2);assert.ok(f.heap.readPointer(f.ledge.field1c,12)===f.actor);assert.ok(f.heap.readPointer(f.heap.owner(f.ledge.field1c),28)===second);f.run(0x6ac);assert.equal(f.ledge.field20,2);});
test('utility selector5 preserves x but consumes shifted CRT sample for vertical target',()=>{const f=fixture();let samples=0;f.world.nextRandom=()=>{samples++;return 196;};f.world.invokeNativeLedgeActionVirtual=(_a,_t,slot,...args)=>{if(slot===0x318){args[0].field0=10;args[0].field4=300;return args[0];}f.events.push([slot,...args]);};createNativePetLedgeActions(f.world).utilityPoint(f.actor,{fieldc:f.ledge},5);assert.deepEqual(f.events.at(-1).slice(2),[10,101]);assert.equal(samples,1);});
test('occupant allocation failure retains ledge binding and capacity prefix, retiring temporary actor reference',()=>{const f=fixture(),error={};f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=(...args)=>f.events.push(['diagnostic',...args]);assert.throws(()=>f.run(0x6ac),e=>e.nativeCode===1);assert.equal(error.parameter,'16');assert.equal(f.ledge.field24,1);assert.equal(f.ledge.field20,0);assert.ok(f.s.field4968===f.ledge);assert.ok(f.head.field4===f.s.field4b10);assert.ok(f.head.field8===f.s.field4b10);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.events.length,1);});


test('real +6ac occupant registration passes the allocated Pet root to boundary notifications',()=>{
 const f=fixture(),api=createNativeSpriteBoundary(f.world);
 const boundary=api.construct(f.world.allocateNativePetConstruction(48),{field0:100,field4:200,field8:300,fieldc:250},0,1);
 f.target.execution.field3678=boundary;
 f.run(0x6ac);
 assert.equal(boundary.field20,1);
 assert.equal(f.heap.readPointer(boundary.field1c,12),f.actor);
 assert.equal(f.actor.field0,undefined); // Canonical actor root lives in shared execution storage.
 const notifications=[];
 f.world.invokeNativeBoundaryTargetVirtual=(target,table,slot,owner)=>{notifications.push({target,table,slot,owner});};
 api.setRectangle(boundary,{field0:110,field4:210,field8:310,fieldc:260});
 assert.equal(notifications.length,1);
 assert.equal(notifications[0].target,f.actor);
 assert.equal(notifications[0].table,f.s.field0);
 assert.equal(notifications[0].slot,0x1e8);
 assert.equal(notifications[0].owner,boundary);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('real registered Pet inherits FixLedgeMove no-op without a host callback',()=>{
 const f=fixture(),api=createNativeSpriteBoundary(f.world);
 const boundary=api.construct(f.world.allocateNativePetConstruction(48),{field0:100,field4:200,field8:300,fieldc:250},0,1);
 f.target.execution.field3678=boundary;f.run(0x6ac);
 const before=Uint8Array.from(f.heap.bytes(f.actor)),owners=f.heap.diagnostics();
 api.setRectangle(boundary,{field0:110,field4:210,field8:310,fieldc:260});
 assert.deepEqual(f.heap.bytes(f.actor),before);
 assert.deepEqual(f.heap.diagnostics(),owners);
 assert.equal(f.heap.readPointer(boundary.field1c,12),f.actor);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 f.s.field0={address:0x123456};
 assert.throws(()=>api.setRectangle(boundary,{field0:120,field4:210,field8:310,fieldc:260}),/Native sprite boundary/);
});


test('registered original breed boundary notification preserves bytes and rejects copied module table',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const f=fixture(),binding=await createNativeBreedStartupValues({},readFileSync(join(process.env.PETZ_GAME_DIR,'Resource','Catz','Calico.cat')),f.world);
 f.s.field0=binding.vtable;
 const api=createNativeSpriteBoundary(f.world),boundary=api.construct(f.world.allocateNativePetConstruction(48),{field0:100,field4:200,field8:300,fieldc:250},0,1);
 f.target.execution.field3678=boundary;f.run(0x6ac);
 const before=Uint8Array.from(f.heap.bytes(f.actor));
 api.setRectangle(boundary,{field0:110,field4:210,field8:310,fieldc:260});
 assert.deepEqual(f.heap.bytes(f.actor),before);
 f.s.field0={...binding.vtable};
 assert.throws(()=>api.setRectangle(boundary,{field0:120,field4:210,field8:310,fieldc:260}),/Native sprite boundary/);
});
