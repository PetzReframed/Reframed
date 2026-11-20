import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,nativeAdoptionAreaTables} from '../../web/petz/native-download-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {registerNativeSceneAreaTables,isNativeSceneAreaTable} from '../../web/petz/native-scene-area-tables.js';
import {createNativePetLureMouse} from '../../web/petz/native-pet-lure-mouse.js';
import {createNativeMouseTarget} from '../../web/petz/native-mouse-target.js';
import {createNativeMouseActivity} from '../../web/petz/native-mouse-activity.js';
import {createNativeSpriteFlowers} from '../../web/petz/native-sprite-flowers.js';
import {nativeNurseryTables,NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';

// Area slots that every Area module answers with the same exe body through an import thunk
// (tests/petz/test_native_area_slot_matrix.py) are routed for every Area the game has: the exe's Area, Crib and
// DownloadArea, the Adoption Center, the Family Room, the Nursery, the twelve travel and home scenes and the
// Editor's room. Stand-in tables are registered as the scene modules register theirs.
const kitchen=registerNativeSceneAreaTables('kitchen',{root:Object.freeze({scene:'kitchen-test-root'}),download:{},banner:{}}).root;
const backYard=registerNativeSceneAreaTables('backYard',{root:Object.freeze({scene:'back-yard-test-root'}),download:{},banner:{}}).root;
const adoption=nativeAdoptionAreaTables({container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'}).root;
const family=nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root;
const editor=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;
const AREAS={area:NATIVE_AREA_TABLES.root,crib:NATIVE_AREA_TABLES.crib,download:NATIVE_DOWNLOAD_AREA_TABLES.root,adoption,family,kitchen,backYard,editor};
function room(heap,world,table,lairs){const raw=world.allocateNativePetConstruction(0x102c),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);views.pointers.add(0x680);views.pointers.add(0xc28);
 const area=views.record(0,0x102c);area.field0=table;area.field680=world.allocateNativePetConstruction(Math.max(4,lairs.length*4));lairs.forEach((lair,i)=>heap.writePointer(area.field680,i*4,lair));area.field684=lairs.length;area.field688=lairs.length;return area;}

test('Pet +934 (57fb30) reads the Lair list of every Area: +d0 is Area::GetLairList 4ad550 in all of them',()=>{
 assert.ok(isNativeSceneAreaTable(kitchen)&&isNativeSceneAreaTable(backYard));
 for(const [name,table]of Object.entries(AREAS)){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2b:0,field2ac:{left:0,top:0,right:1020,bottom:718}},world={...heap.hostServices,getShlGlobals:()=>shell,getShell:()=>shell,nextRandom:()=>4};
  world.invokeUnknownNativeLureMouseAreaVirtual=()=>assert.fail(name+': Area +d0 was not routed');
  world.global66a820=room(heap,world,table,[]);assert.equal(createNativePetLureMouse(world).chooseLair({execution:{}}),0,name); // an empty list: false, and no stop
 }
});
test('the Mouse reads the Lair list (+d0) and the cockroach and mouse answers (+e4, +e8) of the Adoption Center and DownloadArea',()=>{
 for(const [name,table]of[['adoption',adoption],['download',NATIVE_DOWNLOAD_AREA_TABLES.root]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>9};world.invokeNativeMouseTargetVirtual=()=>assert.fail(name+': Area +d0 was not routed');
  world.global66a820=room(heap,world,table,[null,null]);assert.equal(createNativeMouseTarget(world).hosts().field4,2,name);
  const activity=createNativeMouseActivity({...heap.hostServices});assert.deepEqual([activity.invoke(world.global66a820,table,0xe4),activity.invoke(world.global66a820,table,0xe8)],[0,0],name); // 4b2670: false
 }
});
// +cc (is the room indoors?) is a constant in every Area: the exe's 4cfdb0 (true) for the Family Room and the Kitchen,
// the Nursery's own 10002a40 (true), the Adoption Center's own 10002700 and the Editor's 1000b410 (false). A full-grown
// Flowers toy (RunUpdate 10002940) asks it before it calls a butterfly.
test('a full-grown Flowers toy asks any Area whether it is indoors (+cc)',()=>{
 const nursery=nativeNurseryTables({container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256}).root;
 const ask=table=>{const world={nextRandom:()=>4,global66a810:{field4:{fieldc:{field0:table}}},global66a338:{}},flowers=createNativeSpriteFlowers(world,(actor,t,slot)=>slot===0x21c?null:slot===0x1f8?'tail':assert.fail('slot '+slot));
  return flowers.flowerUpdate({execution:{field0:{},field3c70:1,field3c88:0,field3320:null}},()=>{});};
 for(const [name,table]of[['family',family],['kitchen',kitchen],['nursery',nursery]])assert.equal(ask(table),'tail',name); // indoors: no butterfly is counted or called
 for(const [name,table]of[['adoption',adoption],['editor',editor]])assert.throws(()=>ask(table),TypeError,name); // out of doors: it goes on to count the butterflies, which needs a real actor
 assert.throws(()=>ask({unknown:true}),/invokeNativeFlowersAreaVirtual/);
});
