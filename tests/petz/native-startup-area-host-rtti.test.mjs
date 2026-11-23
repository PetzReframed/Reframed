// castNativeStartupArea: __RTDynamicCast(Host 63bf30 -> Area 643c98), e.g. Clip4a83a0 on +3b64.
// RTTI facts: tests/petz/test_native_startup_area_host_rtti.py. Crash report RF-C87EA51F.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeCircusCannon} from '../../web/petz/native-circus-cannon.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_UPDATE_INTERFACE_VTABLE} from '../../web/petz/native-update-interface-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from '../../web/petz/native-special-area-construction.js';
import {castNativeStartupArea,castNativePetUpdateAttachment} from '../../web/petz/native-pet-startup-world-references.js';

const module=name=>inventory.find(m=>m.container===`Toyz/${name}.toy`);
// A production-shaped world: the shared routing is installed and there is no castNativeAreaHost.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const services={...heap.hostServices,global66a094:null,nextRandom:()=>0,nextUnixTime:()=>1,getNativeNullSprite:()=>null,getNativeApplicationGlobals:()=>({field24:null}),getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]};
 const world=new Proxy(services,{get:(t,k)=>k in t?t[k]:typeof k==='string'&&/^getNative.*StackBytes$/.test(k)?(_a,n)=>new Uint8Array(n):undefined});
 createNativeSharedWorldRouting(world,heap).install();
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;manager.field34=[];manager.field38=0;manager.field4.fieldc=null;manager.field14.fieldc=null;world.global66a088={fieldc:null};world.global66a338=null;
 return{heap,world};
}

test('a Confetti Ball admitted into the Circus Cannon keeps its draw rectangle (RF-C87EA51F)',()=>{
 const {world}=fixture(),toys=createNativeFamilyRoomToyConstruction(world);
 const cannon=toys.construct(world.allocateNativePetConstruction(0x3c84),module('Circus Cannon'));
 const ball=toys.construct(world.allocateNativePetConstruction(0x3c9c),module('Confetti Ball'));
 // Cannon +14 MoveInside: the Ball's Fodder interface, then Host +14 into the Cannon's own Host.
 assert.equal(createNativeCircusCannon(world).moveInside(cannon,ball,null),1);
 const host=cannon.execution.field3430;assert.equal(ball.execution.field3b64,host);assert.equal(cannon.execution.field3c68,1);
 // AlpoSprite::SetDrawRect 4a8040 ends in Clip4a83a0. Sprite_Cnon is not an Area, so the cast is null and Clip returns.
 ball.execution.flag3665=1;const scene=world.global66a820=Symbol('untouched current scene');
 const rect=createNativeAlpoDrawPoint(ball,world).setDrawRect({field0:100,field4:200,field8:140,fieldc:240});
 assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],[100,200,140,240]);
 assert.equal(castNativeStartupArea(host,world),null);assert.equal(world.global66a820,scene);
});

test('every Family Room toy Host casts to no Area without a castNativeAreaHost service',()=>{
 const {heap,world}=fixture(),api=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const checked=[];
 for(const m of inventory)for(const selector of[0,1]){
  let actor;heap.bytes(info).fill(0);info.field308=selector;try{actor=api.getSprite(m,info,null);}catch{continue;}
  if(!actor?.execution)continue;
  assert.equal(castNativeStartupArea(actor.execution.field3430,world),null,`${m.container} selector ${selector}`);checked.push(m.container);
 }
 assert.ok(checked.length>=150,String(checked.length));
 for(const name of['Circus Cannon','Water Spray Bottle','Cuckoo Clock','Vacuum','Yellow Picture Frame'])assert.ok(checked.includes(`Toyz/${name}.toy`),name);
});

test('Area tables cast to themselves, the bare Host to null, and only an unknown table at +0 fails',()=>{
 const {heap,world}=fixture();
 const area=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(0x100)).record(0,0x100);
 area.field0=NATIVE_AREA_TABLES.root;assert.equal(castNativeStartupArea(area,world),area);
 for(const kind of['screenSaver','fullscreen','transitory']){area.field0=NATIVE_SPECIAL_AREA_TABLES[kind];assert.equal(castNativeStartupArea(area,world),area,kind);}
 assert.throws(()=>castNativeStartupArea({field0:{...NATIVE_SPECIAL_AREA_TABLES.transitory}},world),/unknown Host RTTI/); //identity, not address
 area.field0=NATIVE_UPDATE_INTERFACE_VTABLE;assert.equal(castNativeStartupArea(area,world),null);
 area.field0=Object.freeze({address:0x5b0000});assert.throws(()=>castNativeStartupArea(area,world),/castNativeAreaHost for unknown Host RTTI/);
 const unknown={field0:{address:0x123}};let asked=0;assert.equal(castNativeStartupArea(unknown,{castNativeAreaHost:h=>{asked++;return h===unknown?null:h;}}),null);assert.equal(asked,1);
 const cursor=constructNativeCursor(heap,world.allocateNativePetConstruction(0x3cdc),world);
 assert.equal(castNativePetUpdateAttachment(cursor,cursor.execution.field3430,{castNativeHost:()=>assert.fail('resolved by displacement')}),null);
});
