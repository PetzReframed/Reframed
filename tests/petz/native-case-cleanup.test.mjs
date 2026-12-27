import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseCleanup,BROWSER_CLEANUP_OPTIONS_KEY,readBrowserCleanupOptions,writeBrowserCleanupOptions} from '../../web/petz/native-case-cleanup.js';
import {registerNativeExeFamilyRoomToy,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {nativePictureFrameTables} from '../../web/petz/native-family-room-picture-frame.js';
import {NATIVE_PLAYPEN_AREA_TABLES} from '../../web/petz/native-playpen-area-tables.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeApplicationMenuCommand} from '../../web/petz/native-application-menu-command.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {createNativeClothesCloset} from '../../web/petz/native-clothes-closet.js';
import {createNativeGarmentFactory} from '../../web/petz/native-garment-factory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
// Options > Cleanup: CleanUpPlaypen 4e2f70, NukeClot 4e6c20, DestroyAllToys 4e31a0
// and the 4046b0 arm. Toys use a registered EXE toy table (Sprite_Hole's kind),
// so the cleanup slots run their real AlpoSprite bodies.
const TOY=Object.freeze({root:Object.freeze({address:0x5b0040}),host:Object.freeze({address:0x5b000c}),member:Object.freeze({address:0x5afffc})});
registerNativeExeFamilyRoomToy(TOY,'hole');
const PET=Object.freeze({address:0x5b7e28});
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),log=[];
 const host=(children=[])=>({flag8:children.length?1:0,field110:children,field114:children.length,flag109:0,field10c:3});
 const area={field0:'area',...host()},caseHost={field0:NATIVE_CASE_TABLES.host,...host()};
 const caseActor={field130:{field4:0},execution:{field0:NATIVE_CASE_TABLES.root,field3430:caseHost,field3c60:1,flag1c8:0}};caseHost.owner=caseActor;
 const world={...heap.hostServices,global66a820:area,global66ab54:caseActor,global66ab98:null,
  castNativeHost:(actor,h,type)=>h===area?(type==='Area'?h:null):h.owner===undefined?null:type==='AlpoSprite'?h.owner:null,
  resolveReferenceLinkHead:()=>{const head={};head.field4=head;head.field8=head;return head;},
  moveNativeAlpoInsideCase4e2560:(h,toy,second)=>{log.push(['inside',toy.name,second]);return 1;},
  setNativeCaseSize4e2b90:(c,size)=>{log.push(['size',size]);}};
 const toy=(name,{order=0,caseable=1,saveable=1,type=1,holder=area}={})=>{const a={name,execution:{field0:TOY.root,flag1c8:0,flag365d:caseable,field3b98:order,flag366a:saveable,field3acc:type,field3b64:holder,field3430:host()}};return a;};
 const set=(h,children)=>Object.assign(h,host(children));
 return{heap,world,log,area,caseHost,caseActor,toy,set,host,api:createNativeCaseCleanup(world)};
}
test('four put-away passes follow GetCleanUpOrder, last to first, and adjective 2 = 16 is deleted every pass',()=>{
 const f=fixture(),a=f.toy('a',{order:2}),b=f.toy('b'),c=f.toy('c',{holder:f.caseHost}),d=f.toy('d',{order:1,caseable:0}),e=f.toy('e',{order:3,type:16}),g=f.toy('g',{order:4}),h=f.toy('h');
 f.set(f.area,[a,b,c,d,e,g,h]);let deletions=0;const remove=e.execution;
 Object.defineProperty(remove,'flag1c8',{get:()=>0,set:v=>{if(v===1)deletions++;}});
 f.api.cleanUpPlaypen(f.caseActor,0);
 assert.deepEqual(f.log.filter(r=>r[0]==='inside').map(r=>r[1]),['h','b','a','e']);
 assert.equal(deletions,4);assert.deepEqual(f.log.at(-1),['size',1]);
 assert.equal(c.execution.flag1c8,0);assert.equal(d.execution.flag1c8,0);assert.equal(g.execution.flag1c8,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('with the argument set every toy that is not saveable is deleted after the passes',()=>{
 const f=fixture(),keep=f.toy('keep',{caseable:0}),drop=f.toy('drop',{caseable:0,saveable:0});f.set(f.area,[keep,drop]);
 f.api.cleanUpPlaypen(f.caseActor,0);assert.equal(drop.execution.flag1c8,0);
 f.api.cleanUpPlaypen(f.caseActor,1);assert.equal(drop.execution.flag1c8,1);assert.equal(keep.execution.flag1c8,0);
});
test('pets held by a sprite or holding one, and not leaving, run ResetPet +918 last to first',()=>{
 const f=fixture(),order=[],other=f.toy('basket'),pet=(name,s)=>({name,execution:{field0:PET,flag1c8:0,field3b64:f.area,field330c:0,flag3e0c:0,field3430:f.host(),...s}});
 other.execution.field3430.owner=other;
 const held=pet('held',{field3b64:other.execution.field3430}),holding=pet('holding',{field330c:{}}),leaving=pet('leaving',{field330c:{},flag3e0c:1}),free=pet('free');
 f.set(f.area,[held,holding,leaving,free]);
 f.world.invokeNativeCaseCleanupVirtual=(a,t,slot)=>{if(slot===0x918){order.push(a.name);return;}if(slot===0x68)return a.execution.flag1c8;if(slot===0x10)return 1;if(slot===0x20)return 0;throw Error('slot '+slot.toString(16));};
 f.api.cleanUpPlaypen(f.caseActor,1);assert.deepEqual(order,['holding','held']);
});
test('GetIsInside walks the holder chain to the Case and faults on a non-Alpo holder',()=>{
 const f=fixture(),pet={execution:{field0:PET,field3b64:f.caseHost}},held=f.toy('held'),loose=f.toy('loose'),orphan=f.toy('orphan',{holder:{field0:'foreign'}});
 const petHost={owner:pet};held.execution.field3b64=petHost;
 assert.equal(f.api.isInside(held,f.caseActor),1);assert.equal(f.api.isInside(loose,f.caseActor),0);
 assert.throws(()=>f.api.isInside(orphan,f.caseActor),/dereferences null at 4a7c4a/);
});
test('real slot bodies: +144 +178 +18c +1c4 +20 +24 +68 and +6c on an Alpo toy class',()=>{
 const f=fixture(),t=f.toy('t',{order:3,type:7,saveable:0});
 assert.deepEqual([0x144,0x178,0x1c4,0x20,0x24,0x68].map(s=>f.api.invoke(t,s)),[1,0,3,1,0,0]);assert.equal(f.api.invoke(t,0x18c,2),7);
 assert.equal(f.api.invoke(t,0x6c,1),1);assert.equal(t.execution.flag1c8,1);
 const unknown={execution:{field0:{address:1}}};f.world.invokeUnknownNativeCaseCleanupVirtual=(a,table,slot)=>`unknown ${slot}`;assert.equal(f.api.invoke(unknown,0x20),'unknown 32');
});
test('DestroyAllToys deletes only the Case Host toys, first to last; NukeClot without clothing needs no clothing case',()=>{
 const f=fixture(),inside=f.toy('inside',{holder:f.caseHost}),pet={execution:{field0:PET,flag1c8:0,field3430:f.host()}};f.set(f.caseHost,[inside,pet]);f.set(f.area,[f.toy('room')]);
 f.api.destroyAllToys(f.caseActor);assert.equal(inside.execution.flag1c8,1);assert.equal(pet.execution.flag1c8,0);
 assert.doesNotThrow(()=>f.api.nukeClot(null));
 f.world.invokeNativeCaseCleanupVirtual=(a,t,slot)=>slot===0x68?0:slot===0x24?1:0;assert.throws(()=>f.api.nukeClot(null),/g_CClo/);
});
test('restored Toy Closet cleanup takes only toys with adjective 4 equal to minus one and no pet inside',()=>{
 const f=fixture(),keep=f.toy('keep'),putAway=f.toy('put away');
 keep.execution.field3ad4=0;putAway.execution.field3ad4=-1;
 f.set(f.area,[keep,putAway]);
 const returned=[];f.world.invokeNativeClothingCaseHostVirtual=(host,slot,actor)=>{assert.equal(slot,0x14);returned.push(actor);};
 f.api.nukeClot({execution:{field3430:{}}},true);
 assert.deepEqual(returned,[putAway]);
});
test('confirmed Toy Closet cleanup returns the eligible room toy to the closet, cancel preserves it',()=>{
 const f=fixture(),w=f.world,closets=createNativeClothesCloset(w),queued=[];
 Object.assign(w,{restoredRoomSet:{},getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>({field540:{}}),
  getNativeApplicationCommandStackBytes:n=>new Uint8Array(n),queueNativeApplicationTask:task=>queued.push(task)});
 const closet=closets.construct(closets.allocate(0x3d34),1,'Toy Closet');
 w.restoredClosets=new Map([['Toy Closet',closet]]);
 const toy=f.toy('loose toy');toy.execution.field3694=31;toy.execution.field3ad4=-1;
 f.set(f.area,[toy]);const app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48)));
 for(const answer of [2,1]){
  assert.equal(createNativeApplicationMenuCommand(w).dispatch(app,null,20045,0),1);
  const task=claimNativeTaskContinuation(queued.shift());
  assert.equal(task.next().value.kind,'message-box');
  assert.equal(toy.execution.flag1c8,0);
  assert.deepEqual(task.next(answer),{done:true,value:1});
  assert.equal(toy.execution.flag1c8,Number(answer===1));
 }
 const ids=closet.execution.field3d18;assert.equal(ids.field4,1);
 const bytes=f.heap.bytes(ids.field0);assert.equal(new DataView(bytes.buffer,bytes.byteOffset).getInt16(0,true),31);
});

test('one confirmed restored Cleanup returns toys and both garment classes before room cleanup, while Cancel preserves them',()=>{
 for(const garmentName of ['Red Sweater','Pink Bow']){
  const f=fixture(),w=f.world,closets=createNativeClothesCloset(w),queued=[];
  Object.assign(w,{restoredRoomSet:{},nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,
   getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>({field540:{}}),
   getNativeApplicationCommandStackBytes:n=>new Uint8Array(n),queueNativeApplicationTask:task=>queued.push(task)});
  const toyCloset=closets.construct(closets.allocate(0x3d34),1,'Toy Closet'),clothesCloset=closets.construct(closets.allocate(0x3d34),1,'Clothes Closet');
  w.restoredClosets=new Map([['Toy Closet',toyCloset],['Clothes Closet',clothesCloset]]);
  const factory=createNativeGarmentFactory(w,f.heap),module=NATIVE_GARMENT_RESOURCE_INVENTORY.find(row=>row.container===`Clothes/${garmentName}.clo`);
  const info=nativeLoadInfoStorage(w.allocateNativePetConstruction(0x430));info.field308=0;info.field0=15001;
  const garment=factory.invokeExport(module,factory.getProcAddress(module,'GetSprite'),info,null);
  Object.assign(garment.execution,{field3b64:f.area,flag3b68:0,field3694:info.field0});
  const loose=f.toy('loose toy',{caseable:0}),room=f.toy('room toy'),stored=f.toy('stored toy',{holder:f.caseHost});
  loose.execution.field3694=31;loose.execution.field3ad4=-1;room.execution.field3ad4=0;
  f.set(f.area,[loose,garment,room]);f.set(f.caseHost,[stored]);
  const app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48)));
  for(const answer of [2,1]){
   assert.equal(createNativeApplicationMenuCommand(w).dispatch(app,null,20014,0),1);
   assert.equal(queued.length,1);const task=claimNativeTaskContinuation(queued.shift()),intent=task.next().value;
   assert.equal(intent.kind,'message-box');assert.equal(intent.flags,0x121);
   assert.deepEqual([loose.execution.flag1c8,garment.execution.flag1c8,stored.execution.flag1c8],[0,0,0]);
   assert.deepEqual(task.next(answer),{done:true,value:1});
   if(answer!==1){assert.equal(f.log.length,0);assert.equal(toyCloset.execution.field3d18.field4,0);assert.equal(clothesCloset.execution.field3d18.field4,0);}
  }
  assert.deepEqual([loose.execution.flag1c8,garment.execution.flag1c8,stored.execution.flag1c8],[1,1,1]);
  assert.deepEqual(f.log,[['inside','room toy',0],['size',1]]);
  for(const [closet,id]of[[toyCloset,loose.execution.field3694],[clothesCloset,garment.execution.field3694]]){
   const ids=closet.execution.field3d18;assert.equal(ids.field4,1);
   const bytes=f.heap.bytes(ids.field0);assert.equal(new DataView(bytes.buffer,bytes.byteOffset).getInt16(0,true),id);
  }
  f.api.command();assert.equal(toyCloset.execution.field3d18.field4,1);assert.equal(clothesCloset.execution.field3d18.field4,1);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('the 0x4e2e arm runs CleanUpPlaypen(1), NukeClot and DestroyAllToys through two Case references',()=>{
 const f=fixture(),room=f.toy('room'),stored=f.toy('stored',{holder:f.caseHost,saveable:0});f.set(f.area,[room]);f.set(f.caseHost,[stored]);
 assert.equal(f.api.command(),1);
 assert.deepEqual(f.log,[['inside','room',0],['size',1]]);assert.equal(stored.execution.flag1c8,1);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native allocation failure inside a pass frees the cleanup vector',()=>{
 const f=fixture(),freed=[],free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);free(p);};
 f.set(f.area,[f.toy('a')]);f.world.moveNativeAlpoInsideCase4e2560=()=>{throw Object.assign(Error('native'),{nativeCode:1});};
 assert.throws(()=>f.api.cleanUpPlaypen(f.caseActor,1),/native/);assert.ok(freed.length>=1);
});

import {nativeSalonTables,NATIVE_SALON_MODULE_SHA256} from '../../web/petz/native-salon-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
test('explicit Cleanup repairs direct Salon tool duplicates, retaining its exact pair and nested tools',()=>{
 for(const mode of ['salon','other','missing','wrong-kind','cursor-held']){
  const salon=mode!=='other';
  const f=fixture();if(salon)f.area.field0=nativeSalonTables({container:'Area/Salon.env',sha256:NATIVE_SALON_MODULE_SHA256}).root;
  const make=name=>{const module=inventory.find(m=>m.container===`Toyz/${name}.toy`),sample=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),module),actor=f.toy(name,{caseable:0});actor.execution.field0=sample.execution.field0;return actor;};
  const sponge=make('Sponge'),towel=make('Towel'),oldSponge=make('Sponge'),oldTowel=make('Towel'),nested=make('Sponge');
  if(mode==='cursor-held')oldSponge.execution.field3c38={cursor:true};
  const basket=f.toy('basket',{caseable:0});basket.execution.field3430.owner=basket;nested.execution.field3b64=basket.execution.field3430;f.set(basket.execution.field3430,[nested]);
  f.area.fieldc6c=mode==='missing'?null:mode==='wrong-kind'?towel:sponge;f.area.fieldc70=mode==='missing'?undefined:mode==='wrong-kind'?sponge:towel;f.set(f.area,[sponge,towel,oldSponge,oldTowel,basket]);
  f.api.cleanUpPlaypen(f.caseActor,1);assert.equal(oldSponge.execution.flag1c8,0,'ordinary internal cleanup unchanged');
  f.api.command();
  assert.deepEqual([sponge,towel,oldSponge,oldTowel,nested].map(a=>a.execution.flag1c8),mode==='salon'?[0,0,1,1,0]:mode==='cursor-held'?[0,0,0,1,0]:[0,0,0,0,0]);
  if(mode==='salon'){assert.equal(f.area.fieldc6c,sponge);assert.equal(f.area.fieldc70,towel);}
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('cleanup option storage defaults both checkboxes off, stores active choices and deletes cleared state',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 assert.deepEqual(readBrowserCleanupOptions(null),{keepWalls:false,keepLedges:false});
 assert.deepEqual(readBrowserCleanupOptions(storage),{keepWalls:false,keepLedges:false});
 map.set(BROWSER_CLEANUP_OPTIONS_KEY,'{corrupt');
 assert.deepEqual(readBrowserCleanupOptions(storage),{keepWalls:false,keepLedges:false});
 assert.deepEqual(writeBrowserCleanupOptions(storage,{keepWalls:true,keepLedges:0}),{keepWalls:true,keepLedges:false});
 assert.equal(map.get(BROWSER_CLEANUP_OPTIONS_KEY),'{"version":1,"keepWalls":true,"keepLedges":false}');
 assert.deepEqual(readBrowserCleanupOptions(storage),{keepWalls:true,keepLedges:false});
 assert.deepEqual(writeBrowserCleanupOptions(storage,{keepWalls:false,keepLedges:false}),{keepWalls:false,keepLedges:false});
 assert.equal(map.has(BROWSER_CLEANUP_OPTIONS_KEY),false);
 let fallback=null;const fullStorage={getItem:()=>null,setItem(){throw Error('quota');},removeItem(){throw Error('quota');}};
 assert.deepEqual(writeBrowserCleanupOptions(fullStorage,{keepWalls:true,keepLedges:true},()=>{fallback={keepWalls:true,keepLedges:true};}),{keepWalls:true,keepLedges:true});
 assert.deepEqual(readBrowserCleanupOptions(fullStorage,fallback),{keepWalls:true,keepLedges:true});
});

test('keepWalls preserves mounted wall clocks, frames, lights and outlet night lights while cleaning floor, held, tree, Playpen and outlet-less items',()=>{
 const f=fixture();
 const table=(name,treat=false)=>{const m=inventory.find(r=>r.container===`Toyz/${name}.toy`);return name.includes('Picture Frame')?nativePictureFrameTables(m).root:nativeFamilyRoomToyTables(m,treat).root;};
 const wall=(name,t,extra={})=>{const a=f.toy(name,extra);Object.assign(a.execution,{field0:t,flag3669:0,field3c38:null,...extra.state});return a;};
 const wallClock=wall('wall clock',table('Art Deco Clock')),floorClock=wall('floor clock',table('Art Deco Clock'),{state:{flag3669:1}}),heldClock=wall('held clock',table('Art Deco Clock'),{state:{field3c38:{cursor:true}}});
 const wallFrame=wall('wall frame',table('Yellow Picture Frame')),floorFrame=wall('floor frame',table('Yellow Picture Frame'),{state:{flag3669:1}});
 const wallLight=wall('wall light',table('Xmas Light Box',true),{caseable:0,saveable:0,state:{flag3c6c:0}}),treeLight=wall('tree light',table('Xmas Light Box',true),{caseable:0,saveable:0,state:{flag3c6c:1}});
 const wallNightLight=wall('wall night light',table('Cat Night Light'));
 f.set(f.area,[wallClock,floorClock,heldClock,wallFrame,floorFrame,wallLight,treeLight,wallNightLight]);
 f.api.cleanUpPlaypen(f.caseActor,1,false,{keepWalls:true,keepLedges:false});
 assert.deepEqual(f.log.filter(r=>r[0]==='inside').map(r=>r[1]),['floor frame','held clock','floor clock']);
 assert.equal(wallLight.execution.flag1c8,0);assert.equal(treeLight.execution.flag1c8,1);

 // Playpen has no walls: even flag3669 === 0 items are cleaned up.
 const playpen=fixture();playpen.area.field0=NATIVE_PLAYPEN_AREA_TABLES.root;
 const playpenClock=playpen.toy('playpen clock');Object.assign(playpenClock.execution,{field0:table('Art Deco Clock'),flag3669:0,field3c38:null});
 playpen.set(playpen.area,[playpenClock]);
 playpen.api.cleanUpPlaypen(playpen.caseActor,1,false,{keepWalls:true,keepLedges:false});
 assert.deepEqual(playpen.log.filter(r=>r[0]==='inside').map(r=>r[1]),['playpen clock']);

 // Rooms with an empty outlet region (region 13, such as Fantasy Castle's floor Cat Night Light) clean up unmounted night lights.
 const castle=fixture();castle.area.field0=Object.freeze({address:0x5b5a7c});castle.area.field66c=15;castle.area.field668=castle.world.allocateNativePetConstruction(15*52);castle.heap.bytes(castle.area.field668).fill(0);
 const floorNightLight=castle.toy('castle night light');Object.assign(floorNightLight.execution,{field0:table('Cat Night Light'),flag3669:0,field3c38:null});
 castle.set(castle.area,[floorNightLight]);
 castle.api.cleanUpPlaypen(castle.caseActor,1,false,{keepWalls:true,keepLedges:false});
 assert.deepEqual(castle.log.filter(r=>r[0]==='inside').map(r=>r[1]),['castle night light']);
});

test('keepLedges preserves room-ledge items, nested contents and pets inside kept baskets while cleaning floor stools and pet-carried toys',()=>{
 const f=fixture(),mantle={ledge:'mantle'},floorStoolLedge={ledge:'floor-stool'},ledgeStoolLedge={ledge:'ledge-stool'};
 const stoolTable=nativeFamilyRoomToyTables(inventory.find(r=>r.container==='Toyz/Short Stool.toy')).root;
 const ledgeBall=f.toy('ledge ball'),floorBall=f.toy('floor ball');ledgeBall.execution.field367c=mantle;
 const vase=f.toy('ledge vase'),flower=f.toy('flower in vase',{caseable:0,saveable:0});
 vase.execution.field367c=mantle;vase.execution.field3430.owner=vase;flower.execution.field3b64=vase.execution.field3430;f.set(vase.execution.field3430,[flower]);
 const ledgeBasket=f.toy('ledge basket'),nestedToy=f.toy('toy in ledge basket'),floorBasket=f.toy('floor basket');
 ledgeBasket.execution.field367c=mantle;ledgeBasket.execution.field3430.owner=ledgeBasket;floorBasket.execution.field3430.owner=floorBasket;
 nestedToy.execution.field3b64=ledgeBasket.execution.field3430;
 const carriedFromLedge=f.toy('pet-carried from ledge');
 const makePet=(name,extra)=>({name,execution:{field0:PET,flag1c8:0,field3b64:f.area,field330c:0,flag3e0c:0,field3430:f.host(),...extra}});
 const petInKeptBasket=makePet('sleeping in ledge basket',{field3b64:ledgeBasket.execution.field3430});
 const petInFloorBasket=makePet('in floor basket',{field3b64:floorBasket.execution.field3430});
 const petCarrier=makePet('carrying toy',{field330c:carriedFromLedge});
 carriedFromLedge.execution.field367c=mantle;carriedFromLedge.execution.field3c38=petCarrier;
 f.set(ledgeBasket.execution.field3430,[nestedToy,petInKeptBasket]);f.set(floorBasket.execution.field3430,[petInFloorBasket]);
 const floorStool=f.toy('floor stool'),onFloorStool=f.toy('on floor stool');
 Object.assign(floorStool.execution,{field0:stoolTable,field3c68:floorStoolLedge,field3c6c:null,field367c:null});onFloorStool.execution.field367c=floorStoolLedge;
 const ledgeStool=f.toy('ledge stool'),onLedgeStool=f.toy('on ledge stool');
 Object.assign(ledgeStool.execution,{field0:stoolTable,field3c68:ledgeStoolLedge,field3c6c:null,field367c:mantle});onLedgeStool.execution.field367c=ledgeStoolLedge;
 f.set(f.area,[ledgeBall,floorBall,vase,ledgeBasket,floorBasket,petCarrier,carriedFromLedge,floorStool,onFloorStool,ledgeStool,onLedgeStool]);
 const resetPets=[],origInvoke=f.api.invoke;
 f.world.invokeNativeCaseCleanupVirtual=(a,t,slot,...args)=>{
  if(a.execution.field0===PET){
   if(slot===0x918){resetPets.push(a.name);if(a===petCarrier){a.execution.field330c=0;carriedFromLedge.execution.field3c38=null;}return;}
   if(slot===0x68)return a.execution.flag1c8;if(slot===0x10)return 1;if(slot===0x20)return 0;
  }
  delete f.world.invokeNativeCaseCleanupVirtual;
  try{return origInvoke(a,slot,...args);}finally{f.world.invokeNativeCaseCleanupVirtual=dispatch;}
 };
 const dispatch=f.world.invokeNativeCaseCleanupVirtual;
 f.api.cleanUpPlaypen(f.caseActor,1,false,{keepWalls:false,keepLedges:true});
 assert.deepEqual(resetPets,['carrying toy','in floor basket']);
 assert.deepEqual(f.log.filter(r=>r[0]==='inside').map(r=>r[1]),['on floor stool','floor stool','pet-carried from ledge','floor basket','floor ball']);
 assert.equal(flower.execution.flag1c8,0);
});

test('restored Cleanup honors keepWalls and keepLedges across Clothes Closet, Toy Closet and Case passes',()=>{
 const f=fixture(),w=f.world,closets=createNativeClothesCloset(w),queued=[],mantle={ledge:'mantle'};
 Object.assign(w,{restoredRoomSet:{},nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,
  getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>({field540:{}}),
  getNativeApplicationCommandStackBytes:n=>new Uint8Array(n),queueNativeApplicationTask:task=>queued.push(task)});
 const toyCloset=closets.construct(closets.allocate(0x3d34),1,'Toy Closet'),clothesCloset=closets.construct(closets.allocate(0x3d34),1,'Clothes Closet');
 w.restoredClosets=new Map([['Toy Closet',toyCloset],['Clothes Closet',clothesCloset]]);
 const factory=createNativeGarmentFactory(w,f.heap),garment=(name,id,ledge)=>{
  const module=NATIVE_GARMENT_RESOURCE_INVENTORY.find(row=>row.container===`Clothes/${name}.clo`);
  const info=nativeLoadInfoStorage(w.allocateNativePetConstruction(0x430));info.field308=0;info.field0=id;
  const g=factory.invokeExport(module,factory.getProcAddress(module,'GetSprite'),info,null);
  Object.assign(g.execution,{field3b64:f.area,flag3b68:0,field3694:id,field367c:ledge});return g;
 };
 const ledgeSweater=garment('Red Sweater',15001,mantle),floorBow=garment('Pink Bow',15002,null);
 const clockTable=nativeFamilyRoomToyTables(inventory.find(r=>r.container==='Toyz/Art Deco Clock.toy')).root;
 const wallClock=f.toy('wall clock',{caseable:0});Object.assign(wallClock.execution,{field0:clockTable,flag3669:0,field3c38:null,field3694:41,field3ad4:-1});
 const ledgeClosetToy=f.toy('ledge closet toy',{caseable:0});Object.assign(ledgeClosetToy.execution,{field367c:mantle,field3694:42,field3ad4:-1});
 const floorClosetToy=f.toy('floor closet toy',{caseable:0});Object.assign(floorClosetToy.execution,{field3694:43,field3ad4:-1});
 const ledgeCaseToy=f.toy('ledge case toy');Object.assign(ledgeCaseToy.execution,{field367c:mantle,field3ad4:0});
 const floorCaseToy=f.toy('floor case toy');floorCaseToy.execution.field3ad4=0;
 f.set(f.area,[wallClock,ledgeClosetToy,floorClosetToy,ledgeSweater,floorBow,ledgeCaseToy,floorCaseToy]);
 const app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48)));
 assert.equal(createNativeApplicationMenuCommand(w).dispatch(app,null,20014,0),1);
 const task=claimNativeTaskContinuation(queued.shift());task.next();
 assert.deepEqual(task.next({result:1,checks:{keepWalls:true,keepLedges:true}}),{done:true,value:1});
 assert.deepEqual([wallClock,ledgeClosetToy,ledgeSweater,ledgeCaseToy].map(a=>a.execution.flag1c8),[0,0,0,0]);
 assert.deepEqual([floorClosetToy,floorBow].map(a=>a.execution.flag1c8),[1,1]);
 assert.deepEqual(f.log,[['inside','floor case toy',0],['size',1]]);
 for(const [closet,id]of[[toyCloset,43],[clothesCloset,15002]]){
  const ids=closet.execution.field3d18;assert.equal(ids.field4,1);
  const bytes=f.heap.bytes(ids.field0);assert.equal(new DataView(bytes.buffer,bytes.byteOffset).getInt16(0,true),id);
 }
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
