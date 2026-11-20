import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetAreaExit} from '../../web/petz/native-pet-area-exit.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeAdoptionDoor} from '../../web/petz/native-adoption-door.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';

test('restriction resolves canonical enclosing Door and Case then invokes their false pet virtual',()=>{
 for(const door of[false,true]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,global66a338:{},global66a820:{field110:null,field114:0}},parent=door?createNativeAdoptionDoor(world).construct(world.allocateNativePetConstruction(0x3ca4)):createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),actor={execution:{field0:{address:0x5b7e28},field3c38:null,field3b64:parent.execution.field3430}};let casts=0;
 world.castNativeHost=(owner,host,type)=>{assert.equal(owner,parent);assert.equal(host,parent.execution.field3430);assert.equal(type,'AlpoSprite');casts++;return owner;};
 assert.equal(createNativePetAreaExit(world).restricted(actor,actor),1);assert.equal(casts,2);assert.equal(heap.stackDiagnostics().frames,0);
 }
});
test('exit captures event rows/count, reloads all actor/manager tables, and retains full prefix at scene move boundary',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},raw=world.allocateNativePetConstruction(80),views=createNativeHeapRecordViews(heap,raw);for(const off of [0,40])views.pointers.add(off);const first=views.record(0,40),second=views.record(40,40);first.field0={address:901};second.field0={address:902};
 const ref={fieldc:{}};ref.field4=ref;ref.field8=ref;const actor={execution:{field0:{address:123},field3d50:{field0:{address:1}},field3d54:{field0:{address:2}},field3cd0:ref,field4b48:{field0:raw},field4b4c:2,field3b58:{fieldc:null}}},s=actor.execution,calls=[];
 world.invokeNativePetAreaExitVirtual=(a,receiver,table,slot,...args)=>{assert.equal(a,actor);calls.push([receiver,table,slot,...args]);if(receiver===actor){assert.equal(table,s.field0);s.field0={address:s.field0.address+1};}if(table.address===901){s.field4b4c=0;second.field0={address:903};}};
 assert.throws(()=>createNativePetAreaExit(world).exit(actor),/manager/);
 assert.deepEqual(calls.map(row=>row[2]),[0x84,0xbc,0xb4,0xb4,0xb4,0x34,0x600,0x3a0,4,0x3ac,0,0]);assert.deepEqual(calls[0].slice(3),[2,5]);assert.deepEqual(calls[5].slice(3),[-1,1]);assert.deepEqual(calls[7].slice(3),[-1,666]);assert.equal(calls.at(-1)[1].address,903);assert.equal(ref.fieldc,null);assert.equal(s.flag4920,1);assert.equal(s.field492c,0);assert.equal(s.field4b4c,0);assert.equal(s.flag4b54,0);assert.equal(s.flag32a0,0);assert.equal(heap.bytes(raw).length,80);
});
test('canonical null held-object release reads actual pointer and does not invent a release callback',()=>{
 const actor={execution:{field0:{address:0x5b7e28},field32fc:null}},api=createNativePetAreaExit({});assert.equal(api.invoke(actor,actor,actor.execution.field0,0x3a0,-1,666),undefined);});
test('held sprite: +3a0 runs DetachSprites 4b6ee0 and drops it into the scene being left',async()=>{
 const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js'),{constructNativeSpriteReference}=await import('../../web/petz/native-reference-link.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],scene={};
 const sprite=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);for(const name of['field3b7c','field4930'])constructNativeSpriteReference(a.execution[name]);return a;};
 const pet=sprite(),toy=sprite();pet.execution.field32fc=toy;
 const world={global66a810:scene,resolveReferenceLinkHead:a=>heads.get(a),getNativeScriptSpriteAttachmentStackBytes:n=>new Uint8Array(n),
  clearNativeScriptSpriteAttachment47f3a0:a=>{events.push('clear');a.execution.field32fc=null;},addNativeAttachmentToCurrentArea:(area,a,index)=>events.push(['scene',area,a,index]),
  invokeNativeScriptSpriteAttachmentVirtual:(a,table,slot)=>{events.push(slot);if(slot===0x100)return a.execution.field32fc;if(slot===0x1c||slot===0x20)return 0;if(slot===0x10)return 1;if(slot===0x374)return 80;throw Error('unexpected '+slot);}};
 createNativePetAreaExit(world).invoke(pet,pet,pet.execution.field0,0x3a0,-1,666);
 assert.deepEqual(events,[0x100,0x100,'clear',0x1c,0x20,['scene',scene,toy,-1],0x10,0x374]);
 assert.equal(pet.execution.field32fc,null);assert.equal(toy.execution.field3b7c.fieldc,pet);assert.equal(toy.execution.field3b8c,0);assert.equal(pet.execution.field4930.fieldc,toy);assert.equal(heap.stackDiagnostics().frames,0);
});

test('forced goal clear still executes real holder query and reloads manager table for each descending deletion',async()=>{
 const {NATIVE_GOAL_MANAGER_VTABLE}=await import('../../web/petz/native-pet-managers.js');const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66a338:{cursor:true},global66a820:{field110:null,field114:0}},owner={execution:{field0:{address:0x5b7e28},field3c38:null,field32fc:null,field3b64:null,field3ce4:0}},manager={field0:NATIVE_GOAL_MANAGER_VTABLE,field10:owner,field14:Array.from({length:10},()=>({field4:-1}))},freed=[];const free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);free(p);};const api=createNativePetAreaExit(world);
 api.invoke(owner,manager,manager.field0,0x34,-1,1);assert.equal(freed.length,2,'force flag still executes holder outer and query temporary ownership');
 owner.execution.field0={address:777};manager.field14.forEach(row=>row.field4=1);const calls=[];world.invokeNativePetAreaExitVirtual=(actor,receiver,table,slot,...args)=>{calls.push([table,slot,...args]);if(slot===0x358){manager.field0={address:888};return 1;}if(slot===0x24)manager.field0={address:table.address+1};};
 api.invoke(owner,manager,NATIVE_GOAL_MANAGER_VTABLE,0x34,-1,1);assert.deepEqual(calls.slice(1,11).map(row=>row.slice(1)),Array.from({length:10},(_,i)=>[0x24,9-i,0]));assert.deepEqual(calls.slice(1).map(row=>row[0].address),Array.from({length:11},(_,i)=>888+i));assert.equal(calls.at(-1)[1],0x28);
});
test('holder query returns actual carrier and retires its temporary vectors and reference predicate',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),target={execution:{field0:{address:0x5b7e28},field3c38:null}},carrier={execution:{field0:{address:0x5b7e28},field32fc:target,flag1c8:0,field3430:{flag8:0}}},world={...heap.hostServices,global66a338:{cursor:true},global66a820:{field110:[carrier],field114:1,flag109:0}},freed=[];const free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);free(p);};assert.equal(createNativePetAreaExit(world).holder(target,target),carrier);assert.equal(freed.length,4);
});

test('Family Room Area attachment is not an Alpo carrier in the native restriction check',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),table=nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root,area={field0:table,field110:null,field114:0},actor={execution:{field0:{address:0x5b7e28},field3c38:null,field3b64:area}},world={...heap.hostServices,global66a338:{cursor:true},global66a820:area},api=createNativePetAreaExit(world);assert.equal(api.restricted(actor,actor),0);area.field0={...table};assert.throws(()=>api.restricted(actor,actor),/castNativeHost/);
});
