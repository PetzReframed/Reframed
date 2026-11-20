import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {constructNativeSpriteReference,isNativeModuleReleasingReferenceTable} from '../../web/petz/native-reference-link.js';
import {createNativeToyGenieLamp,nativeGenieLampSmartPointerTable} from '../../web/petz/native-toy-genie-lamp.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
// Genie Lamp.toy Sprite_GLmp_X1: constructor 10001110, InitToy 100012e0,
// MagicNearbyToyz 10001490, Host RunClicks 10001820, Host RunUpdate 10001760.
const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Genie Lamp.toy');
const draws=list=>{const queue=[...list];return()=>{if(!queue.length)throw Error('unexpected rand');return queue.shift()*4;};};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],calls=[];
 const world={...heap.hostServices,nextRandom:()=>0,getNativeNullSprite:()=>null,global66acf8:null,getNativeGenieLampStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const make=()=>{const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=123;return createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null);};
 const lamp=make(),s=lamp.execution;
 const reference=()=>constructNativeSpriteReference(createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(16))).record(0,16));
 const shell={flag2da:0,flag2db:0,field2f8:0,field2fc:0,field514:0};
 Object.assign(world,{global66a088:reference(),global66a098:reference(),global66a094:null,global66a0a4:null,getShlGlobals:()=>shell,notifyNativeToyEvent4cefd0:(...a)=>events.push(a),resolveReferenceLinkHead:(actor,offset)=>(actor.execution??actor)[`field${offset.toString(16)}`]});
 Object.defineProperty(world,'global66a0a4',{get:()=>world.global66a098.fieldc});
 const rect=[100,100,200,200];
 const v=(actor,table,slot,...args)=>{calls.push(slot);if(slot===0x28)return{field0:rect[0],field4:rect[1],field8:rect[2],fieldc:rect[3]};if(slot===0x21c)return null;if(slot===0x34){args[0].field0=150;args[0].field4=150;return args[0];}};
 return{heap,world,lamp,s,shell,events,calls,make,api:createNativeToyGenieLamp(world,v)};
}

test('the Genie Lamp is a ToySprite module with its own tables, countdown and rubbing flag',()=>{
 const {s,lamp,heap}=fixture();
 assert.equal(nativeFamilyRoomToyKind(s.field0),'glmp');assert.equal(s.field0.rva,0x34e0);assert.equal(s.field3430.field0.rva,0x34ac);assert.equal(s.field364c.field0.rva,0x349c);
 assert.equal(s.field130.rva,0x37d8);assert.equal(s.field3434.rva,0x37d0);assert.equal(heap.bytes(lamp).length,0x3c7c);
 assert.equal(s.field3c68,-1);assert.equal(s.flag3c6c,0);for(const o of[0x3669,0x365d,0x365c,0x365e,0x3660,0x366a,0x3667])assert.equal(s['flag'+o.toString(16)],1);assert.equal(s.field366c,5);
 assert.ok(isNativeModuleReleasingReferenceTable(nativeGenieLampSmartPointerTable(s.field0.module)));
});

test('InitToy sets adjectives 6..8 and draws 9 and 10, only on the first initialization',()=>{
 const f=fixture(),set=[];f.world.nextRandom=draws([12,7]);
 f.api.properties(f.lamp,1,(i,v)=>set.push([i,v]));assert.deepEqual(set,[[6,4],[7,13],[8,100],[9,51],[10,52]]);
 f.api.properties(f.lamp,0,()=>assert.fail('no adjectives'));
});

test('RunUpdate counts the rub down; at zero a draw below 2 does nothing, 4 plays sound 0 and tells every pet (event 9)',()=>{
 const f=fixture(),bases=[];let child=[];const base=a=>bases.push(a),c=(a,slot)=>child.push(slot);
 f.s.field3c68=-1;f.api.runUpdate(f.lamp,base,c);assert.equal(f.s.field3c68,-1);
 f.s.field3c68=3;f.api.runUpdate(f.lamp,base,c);assert.equal(f.s.field3c68,2);assert.deepEqual(child,[0x1f8,0x1f8]);
 f.s.field3c68=1;f.world.nextRandom=draws([6]);f.api.runUpdate(f.lamp,base,c);assert.equal(f.s.field3c68,-1);assert.deepEqual(f.events,[]);assert.ok(!f.calls.includes(0x2a4));
 f.s.field3c68=1;f.world.nextRandom=draws([9]);f.api.runUpdate(f.lamp,base,c);assert.equal(f.s.field3c68,-1);assert.ok(f.calls.includes(0x2a4));assert.deepEqual(f.events,[[9,f.lamp,null,0]]);
 f.s.field3c68=1;f.calls.length=0;f.world.nextRandom=draws([7]);f.api.runUpdate(f.lamp,base,c);assert.deepEqual(f.calls.filter(x=>x===0x2a4||x===0x2ec),[0x2a4,0x2ec]);
 assert.equal(bases.length,5);
});

test('MagicNearbyToyz sends every grabbable toy lying in the Area within 200 away from the lamp at speed 5',()=>{
 const f=fixture(),near=f.make(),far=f.make(),held=f.make(),area={},speeds=new Map();
 const place=(toy,x,y)=>{const t=toy.execution;t.field140=x-5;t.field148=x+5;t.field144=y-5;t.field14c=y+5;};
 place(f.lamp,150,150);place(near,250,150);place(far,400,150);place(held,160,150);
 for(const t of[f.lamp,near,far])t.execution.field3b64=area;held.execution.field3b64={};
 f.world.castNativeAreaHost=host=>host===area?host:null;
 f.world.enumerateNativeGenieLampHostList4c0c90=(scene,vector,predicate,flags)=>{assert.equal(scene,f.world.global66a820);assert.equal(predicate.field0.address,0x5b696c);assert.equal(flags,0);
  const list=[f.lamp,near,far,held],raw=f.world.allocateNativePetConstruction(16);f.heap.bytes(raw).fill(0);list.forEach((a,i)=>f.heap.writePointer(raw,i*4,a));f.world.freeNativePetConstruction(vector.field0);vector.field0=raw;vector.field4=4;vector.field8=4;return 4;};
 f.world.global66a820=area;
 for(const t of[f.lamp,near,far,held]){const b=f.heap.bytes(t);new DataView(b.buffer,b.byteOffset,b.length).setFloat64(0x3bd0,-1,true);}
 const used=[],real=createNativeToyUpdateVirtuals(f.world);f.world.invokeNativeGenieLampToyVirtual=(toy,slot,...args)=>{if(slot!==0x274)return real(toy,toy.execution.field0,slot,...args);used.push([toy,slot,args[0]]);};
 createNativeToyGenieLamp(f.world,(a,t,slot,...args)=>{if(slot===0x34){const s=a.execution;args[0].field0=(s.field140+s.field148)>>1;args[0].field4=(s.field144+s.field14c)>>1;return args[0];}}).magic(f.lamp);
 const read=a=>{const b=f.heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length);return[d.getFloat64(0x3bd0,true),d.getFloat64(0x3bd8,true)];};
 assert.deepEqual(read(f.lamp),[5,0]);assert.deepEqual(read(near),[5,0]);assert.equal(read(far)[0],-1);assert.equal(read(held)[0],-1);
 assert.deepEqual(used,[[f.lamp,0x274,f.lamp],[near,0x274,f.lamp]]);
 // The smart pointers are unlinked again: each toy's head is back to itself.
 for(const t of[f.lamp,near,far,held]){const head=t.execution.field3c70??t.execution.field3c68;assert.equal(head.field4,head);}
});
