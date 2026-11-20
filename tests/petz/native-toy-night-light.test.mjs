import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeToyNightLight,isNativeNightLightTable,isNativeNightLightHostTable,nativeNightLightName,NATIVE_NIGHT_LIGHT_MODULES} from '../../web/petz/native-toy-night-light.js';
import {nativePillowFilmstripTables,isNativePillowFilmstripTable} from '../../web/petz/native-toy-resource-initialization.js';
// Cat Night Light.toy and Paw Night Light.toy: Sprite_Cloc 495be0 with the module bodies
// +40 100011f0, +198 100014b0, +19c 10001790, +1ac 10001b40 and Host +8 100015d0.
const find=name=>NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===name);
const GROUPS=['GrabbedA','catlightoff','catlighton','catlightonBright','HangingA','MountedA','DroppedA','RestingA','pawlightoff','pawlighton','pawlightonBright'];
function fixture(container='Toyz/Cat Night Light.toy'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),calls=[],events=[];
 const world={...heap.hostServices,nextRandom:()=>0,getNativeNightLightStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),global66a820:{flag220:0},global66a338:{cursor:true},notifyNativeToyPickup:(...a)=>events.push(a)};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=123;
 const light=createNativeFamilyRoomToyFactory(world,heap).getSprite(find(container),info,null),s=light.execution;
 const stack=nativeStackStorage(world.allocateNativePetConstruction(0xa4));stack.words=new Array(64).fill(0);stack.field90=0;stack.field98=0;
 const film={fieldc:1,field114:stack,field112:0,field118:0,field148:{field84:GROUPS.map((name,i)=>({field10:name,field14:i,field1c:1,field18:new Uint8Array(24)})),field88:GROUPS.length}};
 s.field3c24=film;
 // An Area whose region 13 holds one rectangle [10,10,50,50].
 const regions=world.allocateNativePetConstruction(52*14),rv=createNativeHeapRecordViews(heap,regions);for(const p of[0,12,44])rv.pointers.add(13*52+p);
 const region=rv.record(13*52,52),rects=world.allocateNativePetConstruction(16),rd=new DataView(heap.bytes(rects).buffer,heap.bytes(rects).byteOffset,16);[10,10,50,50].forEach((n,i)=>rd.setInt32(i*4,n,true));
 region.field0=rects;region.field4=1;region.field1c=10;region.field20=10;region.field24=50;region.field28=50;region.field2c=null;
 const area={field0:NATIVE_AREA_TABLES.root,field668:regions};s.field3b64=area;
 const point={x:20,y:20},draw={field0:20,field4:20,field8:40,fieldc:40};
 const v=(actor,table,slot,...args)=>{calls.push([slot,...args]);if(slot===0x34){args[0].field0=point.x;args[0].field4=point.y;return args[0];}if(slot===0x28)return draw;if(slot===0x18c)return -1;};
 const stacked=()=>stack.words.slice(0,stack.field90).map(i=>GROUPS[i]);
 return{heap,world,light,s,film,stack,region,area,point,draw,calls,events,stacked,api:createNativeToyNightLight(world,v)};
}
const bytes=(f,o)=>new DataView(f.heap.bytes(f.light).buffer,f.heap.bytes(f.light).byteOffset,f.heap.bytes(f.light).length).getUint8(o);

test('both night lights are Sprite_Cloc modules with their own tables, names and filmstrip tables',()=>{
 for(const container of NATIVE_NIGHT_LIGHT_MODULES){const f=fixture(container),s=f.s;
  assert.equal(nativeFamilyRoomToyKind(s.field0),'clock');assert.ok(isNativeNightLightTable(s.field0));assert.ok(isNativeNightLightHostTable(s.field3430.field0));assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'clock');
  assert.equal(s.field0.rva,0x34d0);assert.equal(s.field3430.field0.rva,0x349c);assert.equal(s.field364c.field0.rva,0x348c);assert.equal(s.field130.rva,0x37c8);assert.equal(f.heap.bytes(f.light).length,0x3cac);
  assert.equal(bytes(f,0x3c94),1);
  const films=nativePillowFilmstripTables(s.field0.module);assert.equal(films.root.rva,0x37f8);assert.equal(films.member.rva,0x37d4);assert.ok(isNativePillowFilmstripTable(films.root));}
 assert.equal(nativeNightLightName(find('Toyz/Cat Night Light.toy')),'Cloc_C2');assert.equal(nativeNightLightName(find('Toyz/Paw Night Light.toy')),'Cloc_P1');
 assert.equal(nativeNightLightName(find('Toyz/Cuckoo Clock.toy')),undefined);
});

test('RunUpdate shows the off group once, then mounts and lights while the draw point is in region 13',()=>{
 const f=fixture(),bases=[],child=[];f.point.x=5;
 f.api.runUpdate(f.light,a=>bases.push(a),(a,slot,...args)=>child.push([slot,...args]));
 assert.equal(bytes(f,0x3c94),0);assert.deepEqual(f.stacked(),['catlightoff']);assert.equal(bases.length,1);
 assert.deepEqual(child.map(c=>c[0]),[0x48,0x1f8]);assert.equal(child[0][2],1);
 assert.equal(f.calls.some(c=>c[0]===0x2a8),false);
 f.point.x=20;f.stack.field90=0;f.film.field112=1;f.s.field3b6c=0;
 f.api.runUpdate(f.light,()=>{},()=>{});
 assert.equal(bytes(f,0x3669),0);assert.equal(f.s.field3b6c,-50000);assert.equal(f.s.flag3b78,1);
 assert.deepEqual(f.calls.filter(c=>c[0]===0x2a8),[[0x2a8,5,-1]]);assert.deepEqual(f.stacked(),['catlighton']);
 // Already on the lit group: nothing is pushed again (but it still mounts and asks for the sound).
 f.stack.field90=0;f.film.field112=2;f.api.runUpdate(f.light,()=>{},()=>{});assert.deepEqual(f.stacked(),[]);
 f.world.global66a820.flag220=1;f.api.runUpdate(f.light,()=>{},()=>{});assert.deepEqual(f.stacked(),['catlightonBright']);
});

test('RunUpdate leaves a grabbed light alone and uses half-open rectangles',()=>{
 const f=fixture();f.film.field112=0;f.heap.bytes(f.light)[0x3c94]=0;
 f.api.runUpdate(f.light,()=>{},()=>{});assert.deepEqual(f.stacked(),[]);assert.equal(f.calls.some(c=>c[0]===0x2a8),false);
 f.film.field112=1;f.point.x=50;f.api.runUpdate(f.light,()=>{},()=>{});assert.deepEqual(f.stacked(),[]);

});

test('the Paw Night Light uses its own groups',()=>{
 const f=fixture('Toyz/Paw Night Light.toy');f.point.x=5;f.api.runUpdate(f.light,()=>{},()=>{});assert.deepEqual(f.stacked(),['pawlightoff']);
 f.point.x=20;f.stack.field90=0;f.film.field112=1;f.api.runUpdate(f.light,()=>{},()=>{});assert.deepEqual(f.stacked(),['pawlighton']);
});

function sprites(f,list){f.world.enumerateNativeNightLightSprites41b990=(scene,vector)=>{const raw=f.world.allocateNativePetConstruction(list.length*4||1);list.forEach((x,i)=>f.heap.writePointer(raw,i*4,x));f.world.freeNativePetConstruction(vector.field0);vector.field0=raw;vector.field4=list.length;vector.field8=list.length;};}
const other=(f,rect,grab=1)=>{const raw=f.world.allocateNativePetConstruction(0x3cac),actor=f.light.constructor===Object?{}:{};return{execution:{field0:f.s.field0,field140:rect[0],field144:rect[1],field148:rect[2],field14c:rect[3],flag3667:grab}};};

test('a slow drop inside region 13 overlapping no grabbable sprite mounts the light',()=>{
 const f=fixture();sprites(f,[f.light,f.world.global66a338,other(f,[100,100,120,120]),other(f,[25,25,30,30],0)]);f.heap.bytes(f.light)[0x3669]=1;
 f.api.dropped(f.light,null,null);
 assert.equal(bytes(f,0x3669),0);assert.equal(f.s.field3b6c,-50000);assert.equal(f.s.flag3b78,1);
 assert.deepEqual(f.stacked(),['MountedA','HangingA','catlighton']);assert.deepEqual(f.calls.filter(c=>c[0]===0x2a8),[[0x2a8,5,-1],[0x2a8,1,-1]]);
});

test('an overlapping, fast or uncovered drop falls with the caller groups and turns the light off',()=>{
 for(const change of[f=>sprites(f,[other(f,[25,25,30,30])]),f=>{sprites(f,[]);new DataView(f.heap.bytes(f.light).buffer,f.heap.bytes(f.light).byteOffset).setFloat64(0x3bd0,1.5,true);},f=>{sprites(f,[]);Object.assign(f.draw,{field0:5});},f=>{sprites(f,[]);f.region.field24=100;f.region.field28=100;Object.assign(f.draw,{field0:30,field4:30,field8:70,fieldc:70});}]){
  const f=fixture();change(f);f.s.field3b6c=-50000;f.api.dropped(f.light,null,null);
  assert.equal(bytes(f,0x3669),1);assert.equal(f.s.field3b6c,0);assert.deepEqual(f.stacked(),['catlightoff']);}
 const f=fixture();sprites(f,[]);f.api.dropped(f.light,'DroppedA','RestingA');assert.deepEqual(f.stacked(),['MountedA','HangingA','catlighton']);
});

test('SetHoldPoint centres the draw rectangle on the point and FixRects follows frame min(current, HangingA)',()=>{
 const f=fixture(),out={};f.s.field140=10;f.s.field144=20;f.s.field148=31;f.s.field14c=41;
 const v=(actor,table,slot,...args)=>{f.calls.push([slot,...args]);if(slot===0x28)return{field0:f.s.field140,field4:f.s.field144,field8:f.s.field148,fieldc:f.s.field14c};if(slot===0x4c||slot===0x208)return;if(slot===0x238)return 1;};
 f.world.dispatchNativeAlpoDrawPoint=(actor,table,slot,...args)=>{f.calls.push(['drawPoint',slot,...args]);};
 const api=createNativeToyNightLight(f.world,v);api.holdPoint(f.light,out,100,200);
 assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[90,190,111,211]);assert.deepEqual(out,{field0:100,field4:200});assert.ok(f.calls.some(c=>c[0]===0x4c&&c[1]===1));
 // Frame 4 ("HangingA") has bounds [3,4,27,17]; the draw rectangle starts at (90,190), so +3c68.. is [90,190,114,203].
 const api2=createNativeToyNightLight(f.world,v);
 f.film.field148.field84[4].field18=Uint8Array.from([3,0,4,0,0,0,0,0,13,0,24,0,0,0,0,0,0,0,0,0,0,0,0,0]);f.film.field112=7;
 api2.fixRects(f.light,0);assert.ok(f.calls.some(c=>c[0]===0x23c&&c[1]===0));
 assert.deepEqual([f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.field3c74],[90,190,114,203]);
 // Not moved and not forced: nothing.
 const still=createNativeToyNightLight(f.world,(a,t,slot)=>slot===0x238?0:assert.fail('no other call'));f.s.field3c68=1;still.fixRects(f.light,0);assert.equal(f.s.field3c68,1);
});

test('the drop query matches its Match table by address after the drop-target search used the same table',async()=>{
 // Browser real-input drop: the drop-target search (4a7070) writes the world output predicate
 // (Match 5a79b8) into the heap first, so the light's Match record reads back that object.
 const {NATIVE_WORLD_OUTPUT_PREDICATE}=await import('../../web/petz/native-world-frame-output.js');
 const f=fixture(),slot=f.world.allocateNativePetConstruction(4);f.heap.writePointer(slot,0,NATIVE_WORLD_OUTPUT_PREDICATE);
 const list=f.world.allocateNativePetConstruction(4);f.heap.writePointer(list,0,f.light);Object.assign(f.world.global66a820,{field110:list,field114:1,flag109:0,field10c:0});
 f.api.dropped(f.light,null,null);
 assert.deepEqual(f.stacked(),['MountedA','HangingA','catlighton']);
});

function nonAreaParent(f,kind){
 if(kind==='null')return null;
 const info=nativeLoadInfoStorage(f.world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=124;
 const basket=createNativeFamilyRoomToyFactory(f.world,f.heap).getSprite(find('Toyz/Wicker Basket.toy'),info,null);
 assert.equal(nativeFamilyRoomToyHostKind(basket.execution.field3430.field0),'bask');
 return basket.execution.field3430;
}
for(const container of NATIVE_NIGHT_LIGHT_MODULES)for(const parentKind of ['basket','null']){
 test(`${container} update with ${parentKind} parent skips mounting and retains base/geometry work`,()=>{
  const f=fixture(container),off=container.includes('Cat ')?'catlightoff':'pawlightoff';
  f.s.field3b64=nonAreaParent(f,parentKind);f.s.flag3669=1;f.s.field3b6c=0;
  f.world.nextRandom=()=>assert.fail('non-Area update must not consume RNG');
  const bases=[],children=[];
  f.api.runUpdate(f.light,a=>bases.push(a),(a,slot,...args)=>children.push([a,slot,...args]));
  assert.deepEqual(bases,[f.light]);assert.deepEqual(children.map(c=>c[1]),[0x48,0x1f8]);
  assert.deepEqual(f.stacked(),[off]);assert.equal(bytes(f,0x3669),1);assert.equal(f.s.field3b6c,0);
  assert.equal(f.calls.some(c=>c[0]===0x2a8),false);assert.equal(f.heap.stackDiagnostics().frames,0);
 });
 test(`${container} slow unobstructed drop with ${parentKind} parent follows physical off fallback`,()=>{
  const f=fixture(container),off=container.includes('Cat ')?'catlightoff':'pawlightoff';
  f.s.field3b64=nonAreaParent(f,parentKind);f.s.flag3669=0;f.s.field3b6c=-50000;
  new DataView(f.heap.bytes(f.light).buffer,f.heap.bytes(f.light).byteOffset).setFloat64(0x3bd0,0,true);
  sprites(f,[]);f.world.nextRandom=()=>assert.fail('non-Area drop must not consume RNG');
  f.api.dropped(f.light,'DroppedA','RestingA');
  assert.deepEqual(f.stacked(),[off]);assert.equal(bytes(f,0x3669),1);assert.equal(f.s.field3b6c,0);
  assert.equal(f.calls.some(c=>c[0]===0x2a8&&c[1]===5),false);assert.equal(f.heap.stackDiagnostics().frames,0);
 });
}

test('unknown parent RTTI still requires an explicit native cast service',()=>{
 const f=fixture();f.s.field3b64={field0:{address:0x123}};
 assert.throws(()=>f.api.runUpdate(f.light,()=>{},()=>{}),/castNativeAreaHost for unknown Host RTTI/);
});