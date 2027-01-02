import test from 'node:test';
import {createBrowserCheatRooms} from '../../web/petz/browser-cheat-rooms.js';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {NATIVE_PLAYPEN_AREA_TABLES} from '../../web/petz/native-playpen-area-tables.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {nativeKitchenTables,NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {nativeSalonTables,NATIVE_SALON_MODULE_SHA256} from '../../web/petz/native-salon-construction.js';
import {nativeSouthSeasTables,NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {nativeBeachTables,NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {nativeArabiaTables,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {nativeAsianTempleTables,NATIVE_ASIAN_TEMPLE_MODULE_SHA256} from '../../web/petz/native-asian-temple-construction.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {nativeSnowSceneTables,NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {nativeFantasyCastleTables,NATIVE_FANTASY_CASTLE_MODULE_SHA256} from '../../web/petz/native-fantasy-castle-construction.js';
import {nativeHauntedMansionTables,NATIVE_HAUNTED_MANSION_MODULE_SHA256} from '../../web/petz/native-haunted-mansion-construction.js';
import {nativeNurseryTables,NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';
import {nativeAdoptionAreaTables} from '../../web/petz/native-download-area-construction.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeBackyardAnts} from '../../web/petz/native-backyard-ants.js';
import {createBrowserGameplaySettings,browserGameplayWorldFlags} from '../../web/petz/browser-general-options-extension.js';
import {BROWSER_SCENE_ROWS} from '../../web/shared/browser-application-menu-platform.js';
import {createNativeSceneOptions} from '../../web/petz/native-scene-options.js';
// The Scene menu's rows for the room the game is in (port addition, native-scene-options.js): which room has which
// row, what a row's tick reads and what a click on it changes. The menu itself is in browser-scene-menu.test.mjs.
const root=(tables,container,sha256)=>tables({container,sha256}).root;
const TABLES={
 playpen:NATIVE_PLAYPEN_AREA_TABLES.root,
 familyRoom:root(nativeFamilyRoomTables,'Area/Family Room.env',NATIVE_FAMILY_ROOM_MODULE_SHA256),
 backYard:root(nativeBackYardTables,'Area/Back Yard.env',NATIVE_BACK_YARD_MODULE_SHA256),
 kitchen:root(nativeKitchenTables,'Area/Kitchen.env',NATIVE_KITCHEN_MODULE_SHA256),
 salon:root(nativeSalonTables,'Area/Salon.env',NATIVE_SALON_MODULE_SHA256),
 southSeas:root(nativeSouthSeasTables,'Area/South Seas.env',NATIVE_SOUTH_SEAS_MODULE_SHA256),
 beach:root(nativeBeachTables,'Area/Beach.env',NATIVE_BEACH_MODULE_SHA256),
 arabia:root(nativeArabiaTables,'Area/Arabia.env',NATIVE_ARABIA_MODULE_SHA256),
 asianTemple:root(nativeAsianTempleTables,'Area/AsianTemple.env',NATIVE_ASIAN_TEMPLE_MODULE_SHA256),
 circus:root(nativeCircusAreaTables,'Area/Circus.env',NATIVE_CIRCUS_MODULE_SHA256),
 wildWest:root(nativeWildWestAreaTables,'Area/Wild West.env',NATIVE_WILD_WEST_MODULE_SHA256),
 snowScene:root(nativeSnowSceneTables,'Area/Snow Scene.env',NATIVE_SNOW_SCENE_MODULE_SHA256),
 fantasyCastle:root(nativeFantasyCastleTables,'Area/Fantasy Castle.env',NATIVE_FANTASY_CASTLE_MODULE_SHA256),
 hauntedMansion:root(nativeHauntedMansionTables,'Area/Haunted Mansion.env',NATIVE_HAUNTED_MANSION_MODULE_SHA256),
 nursery:root(nativeNurseryTables,'Area/Nursery.env',NATIVE_NURSERY_MODULE_SHA256),
 adoptionCenter:root(nativeAdoptionAreaTables,'Area/Adoption Center.env','45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'),
 editor:root(nativeEditorAreaTables,'Area/Editor.env','7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'),
};
// species: Shell +278 (0 cats only, 1 dogs only, 2 both). live: the game runs (Shell +2c), so an option is stored.
function fixture({species=2,live=1,ants=true,storage=null,openRoomItems=null}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),stored=[];
 const raw=heap.hostServices.allocateNativePetConstruction(0x600);heap.bytes(raw).fill(0);
 const shell=nativePlainHeapRecord(heap,raw,0,0x600,[]);shell.field30=1;shell.field278=species;shell.flag2c=live;
 const gameplay=createBrowserGameplaySettings();
 const world={...heap.hostServices,ensureNativeSceneLairs:()=>{},getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,global6658d0:{settings:true},nativeGameplay:browserGameplayWorldFlags(gameplay),
  writeNativeShellOption477ab0:(file,name,bytes,size,type)=>{stored.push([file===world.global6658d0,name,bytes[0],size,type]);}};
 if(ants)world.nativeBackyardAnts=createNativeBackyardAnts(world,{surface:{},loadModel:()=>assert.fail('no ant model is loaded for the menu')});
 const options=createNativeSceneOptions(world,{gameplay,storage,openRoomItems});
 // An Area of the room's class. hole: the Editor Area's +d04, not 0 where the edited playscene has a mouse hole.
 function area(room,{hole=0}={}){
  if(room!=='editor')return{field0:TABLES[room]??room};
  const block=heap.hostServices.allocateNativePetConstruction(0x102c),bytes=heap.bytes(block);bytes.fill(0);new DataView(bytes.buffer,bytes.byteOffset,0x102c).setInt32(0xd04,hole,true);
  const record=nativePlainHeapRecord(heap,block,0,0x102c,[0]);record.field0=TABLES.editor;return record;
 }
 const kinds=room=>{options.refresh(room);return options.rows().map(row=>row.kind);};
 return{heap,shell,world,gameplay,options,stored,area,kinds,covered:()=>heap.bytes(shell,0x3ef,1)[0]};
}

test('Scene effects follow global defaults, persist separately and retain the saved manual weather and lighting choices',()=>{
 const saved=new Map(),storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
 function game(){
  const f=fixture({storage}),a=f.area('familyRoom'),b=f.area('kitchen');
  f.world.nativeSceneOptions=f.options;
  f.world.global66a810={field4:{fieldc:a}};
  f.world.restoredWideRoomTimeAvailable=area=>area===a;
  const cheats=createBrowserCheatRooms(f.world,{storage});
  const weather=f.world.allocateNativePetConstruction(0x44);
  f.heap.bytes(weather).fill(0);f.heap.bytes(weather)[15]=1;f.heap.writePointer(weather,4,{});
  a.field9b8=weather;
  f.options.refresh(a);
  return{...f,a,b,cheats,row:kind=>f.options.rows().find(r=>r.kind===kind)};
 }
 const f=game();
 assert.equal(f.row('weather').selected,'default');
 assert.equal(f.row('lighting').selected,'default');
 f.shell.field4f8=0;assert.equal(f.options.weatherEnabled(f.a),false);
 f.row('weather').select('enabled');assert.equal(f.options.weatherEnabled(f.a),true);
 assert.equal(f.options.weatherEnabled(f.b),false);
 assert.deepEqual(f.row('weather').manual.choices,['natural','clear','rain']);
 f.row('weather').manual.select('clear');
 assert.equal(f.world.nativeRoomWeatherMode(f.a.field9b8),'clear');
 f.row('lighting').select('night');assert.equal(f.world.nativeRoomTimeMode(f.a),3);
 assert.equal(f.world.nativeRoomTimeMode(f.b),null);
 assert.equal(f.row('lighting').selected,'night');
 const g=game();
 assert.equal(g.row('weather').selected,'enabled');
 assert.equal(g.row('weather').manual.selected,'clear');
 assert.equal(g.row('lighting').selected,'night');
 g.cheats.apply({action:'set-room-time',roomId:'familyRoom',mode:'real-time'});
 assert.equal(g.row('lighting').selected,'real-time');
 g.row('lighting').select('default');assert.equal(g.world.nativeRoomTimeMode(g.a),null);
 g.shell.field4f8=1;g.row('weather').select('disabled');assert.equal(g.options.weatherEnabled(g.a),false);
 const manual=g.row('weather').manual;
 assert.equal(manual.disabled('rain'),true);assert.equal(manual.disabled('natural'),false);
 manual.select('natural');assert.equal(g.row('weather').manual.selected,'natural');
 g.row('weather').select('default');assert.equal(g.options.weatherEnabled(g.a),true);
 g.shell.field4f8=0;assert.equal(g.options.weatherEnabled(g.a),false);
 g.options.refresh(g.b);
 assert.equal(g.row('weather'),undefined);assert.equal(g.row('lighting'),undefined);
});

test('every playable room offers mice and cockroaches with original defaults',()=>{
 const f=fixture();
 for(const [name,mice,roaches] of [['familyRoom',true,false],['backYard',true,false],['kitchen',false,true],['southSeas',true,false],['salon',false,false],['editor',false,false],['playpen',false,false]]){
  const area=f.area(name);f.options.refresh(area);
  assert.equal(f.options.rows().find(r=>r.kind==='mouse-holes').checked,!mice,name);
  assert.equal(f.options.rows().find(r=>r.kind==='cockroaches').checked,!roaches,name);
 }
 assert.deepEqual(f.kinds(f.area(NATIVE_AREA_TABLES.root)),[]);
 assert.deepEqual(f.kinds(f.area({})),[]);
 assert.deepEqual(BROWSER_SCENE_ROWS.map(r=>r.kind),['mouse-holes','ants','cockroaches','leaking-faucet','refrigerator-hum','mosquito','ship','waves','outdoor-noises','weather','lighting','room-items']);
});

test('Room Items is available in a room even without weather or lighting controls',()=>{
 let opened=0;
 const f=fixture({openRoomItems:()=>opened++});
 assert.ok(!f.options.rows().some(row=>row.kind==='room-items'));
 f.options.refresh(f.area('kitchen'));
 const item=f.options.rows().find(row=>row.kind==='room-items');
 assert.equal(item.room,'kitchen');item.open();assert.equal(opened,1);
 assert.ok(!f.kinds(f.area({})).includes('room-items'));
});

test('room choices survive travel and reload without changing global options',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},f=fixture({storage});
 const change=kind=>f.options.rows().find(r=>r.kind===kind).toggle();
 f.options.refresh(f.area('familyRoom'));change('mouse-holes');change('cockroaches');
 f.options.refresh(f.area('backYard'));assert.equal(f.options.rows()[0].checked,false);
 assert.equal(f.options.rows().find(r=>r.kind==='cockroaches').checked,true);
 f.options.refresh(f.area('familyRoom'));assert.equal(f.options.rows()[0].checked,true);
 assert.equal(f.options.rows().find(r=>r.kind==='cockroaches').checked,false);
 assert.equal(f.covered(),0);assert.deepEqual(f.stored,[]);assert.equal(f.gameplay.disableCockroaches.enabled,false);
 const next=fixture({storage});next.options.refresh(next.area('familyRoom'));
 assert.equal(next.options.rows()[0].checked,true);assert.equal(next.options.rows()[1].checked,false);
});

test('failed persistence leaves the current scene choice unchanged',()=>{
 const f=fixture({storage:{getItem:()=>null,setItem(){throw Error('full');}}});f.options.refresh(f.area('familyRoom'));
 assert.throws(()=>f.options.rows()[0].toggle(),/full/);assert.equal(f.options.rows()[0].checked,false);
});

test('opening a formerly empty room requests native entrances and closing it does not re-enable activity',()=>{
 const f=fixture(),salon=f.area('salon'),calls=[];f.world.ensureNativeSceneLairs=a=>calls.push(a);
 f.options.refresh(salon);assert.equal(calls.length,0);
 f.options.rows()[0].toggle();f.options.refresh(salon);assert.deepEqual(calls,[salon]);
 f.options.rows()[0].toggle();f.options.refresh(salon);assert.equal(calls.length,1);
 f.options.rows()[1].toggle();f.options.refresh(salon);assert.equal(calls.length,2);
 assert.equal(f.options.mouseHolesClosed(salon),true);assert.equal(f.options.cockroachesDisabled(salon),false);
});

test('dog-only mode retains the native mouse restriction',()=>{
 const f=fixture({species:1});
 assert.deepEqual(f.kinds(f.area('familyRoom')),['cockroaches','outdoor-noises']);
 assert.deepEqual(f.kinds(f.area('salon')),['cockroaches']);
});

test('waves are independently saved and other scene switches retain their polarity',()=>{
 const f=fixture(),sea=f.area('southSeas');f.options.refresh(sea);
 const waves=()=>f.options.rows().find(r=>r.kind==='waves');assert.equal(waves().checked,false);waves().toggle();
 assert.equal(f.options.wavesDisabled(sea),true);assert.equal(f.options.wavesDisabled(f.area('kitchen')),false);
 f.options.refresh(f.area('kitchen'));const faucet=f.options.rows().find(r=>r.kind==='leaking-faucet');faucet.toggle();assert.equal(f.gameplay.leakingFaucet.enabled,false);
 f.options.refresh(sea);assert.equal(waves().checked,true);
 for(const [kind,key]of [['ship','disableShip'],['mosquito','disableMosquito']]){f.options.rows().find(r=>r.kind===kind).toggle();assert.equal(f.gameplay[key].enabled,true);}
 f.options.refresh(f.area('backYard'));f.options.rows().find(r=>r.kind==='ants').toggle();assert.equal(f.gameplay.disableAnts.enabled,true);
});

test('subscribers hear room or checked-state changes once',()=>{
 const f=fixture(),room=f.area('familyRoom');let heard=0;const stop=f.options.subscribe(()=>heard++);
 f.options.refresh(room);f.options.refresh(room);assert.equal(heard,1);
 f.options.rows()[0].toggle();f.options.refresh(room);assert.equal(heard,2);
 f.options.refresh(f.area('salon'));assert.equal(heard,3);stop();f.options.refresh(room);assert.equal(heard,3);
});


test('dog-only mode can enable cockroaches in a room without native entrances',()=>{
 const f=fixture({species:1}),room=f.area('playpen'),calls=[];f.world.ensureNativeSceneLairs=a=>calls.push(a);
 f.options.refresh(room);assert.deepEqual(calls,[]);
 f.options.rows().find(row=>row.kind==='cockroaches').toggle();f.options.refresh(room);
 assert.deepEqual(calls,[room]);assert.equal(f.options.cockroachesDisabled(room),false);
});

test('separate custom scenes keep separate choices',()=>{
 const f=fixture(),first=f.area('editor'),second=f.area('editor');
 f.heap.bytes(first,0x32a,256).set(new TextEncoder().encode('Custom Garden'));
 f.heap.bytes(second,0x32a,256).set(new TextEncoder().encode('Custom Attic'));
 f.options.refresh(first);f.options.rows()[0].toggle();
 f.options.refresh(second);assert.equal(f.options.rows()[0].checked,true);
 f.options.refresh(first);assert.equal(f.options.rows()[0].checked,false);
});

test('Disable Refrigerator Hum is offered in both Kitchen room sets and Disable Outdoor Noises only in rooms with outdoor sounds',()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},f=fixture({storage});
 const kitchen=f.area('kitchen');
 f.options.refresh(kitchen);
 assert.ok(f.options.rows().some(r=>r.kind==='refrigerator-hum'));
 assert.ok(!f.options.rows().some(r=>r.kind==='outdoor-noises'),'classic Kitchen windows have no outdoor ambience');
 f.options.rows().find(r=>r.kind==='refrigerator-hum').toggle();
 assert.equal(f.gameplay.disableRefrigeratorHum.enabled,true);
 f.world.restoredRoomSet={Kitchen:{}};
 f.options.refresh(kitchen);
 assert.ok(f.options.rows().some(r=>r.kind==='refrigerator-hum'));
 assert.ok(f.options.rows().some(r=>r.kind==='outdoor-noises'),'restored Kitchen windows play outdoor ambience');
 for(const room of ['adoptionCenter','familyRoom','nursery','backYard','beach','southSeas','arabia','asianTemple','circus','wildWest','snowScene']){
  assert.ok(f.kinds(f.area(room)).includes('outdoor-noises'),room);
  assert.ok(!f.kinds(f.area(room)).includes('refrigerator-hum'),room);
 }
 for(const room of ['playpen','salon','fantasyCastle','hauntedMansion']){
  assert.ok(!f.kinds(f.area(room)).includes('outdoor-noises'),room);
  assert.ok(!f.kinds(f.area(room)).includes('refrigerator-hum'),room);
 }
 const silentCustom=f.area('editor'),ambientCustom=f.area('editor');
 f.heap.bytes(silentCustom,0x32a,256).set(new TextEncoder().encode('Quiet Room'));
 f.heap.bytes(ambientCustom,0x32a,256).set(new TextEncoder().encode('Garden Scene'));
 const ambientBytes=f.heap.bytes(ambientCustom);
 new DataView(ambientBytes.buffer,ambientBytes.byteOffset,ambientBytes.byteLength).setInt32(0xd48,2,true);
 assert.ok(!f.kinds(silentCustom).includes('outdoor-noises'));
 assert.ok(f.kinds(ambientCustom).includes('outdoor-noises'));
 // Toggling Disable Outdoor Noises saves per room and immediately stops active tracked outdoor sounds for that room.
 const stopped=[];
 f.world.stopNativeOutdoorSound=(actor,handle)=>stopped.push([actor,handle.field0,handle.flag8]);
 const yard=f.area('backYard'),beach=f.area('beach'),soundActor=f.world.allocateNativePetConstruction(0x40);
 const handle=f.world.allocateNativePetConstruction(20),handleBytes=f.heap.bytes(handle,0,20),view=new DataView(handleBytes.buffer,handleBytes.byteOffset,20);
 view.setInt32(0,7,true);handleBytes[8]=1;
 f.options.noteOutdoorSound(yard,handle,soundActor);
 f.options.refresh(yard);
 assert.equal(f.options.outdoorNoisesDisabled(yard),false);
 f.options.rows().find(r=>r.kind==='outdoor-noises').toggle();
 assert.equal(f.options.outdoorNoisesDisabled(yard),true);
 assert.equal(f.options.outdoorNoisesDisabled(beach),false);
 assert.deepEqual(stopped,[[soundActor,7,1]]);
 const reloaded=fixture({storage});
 assert.equal(reloaded.options.outdoorNoisesDisabled(reloaded.area('backYard')),true);
 assert.equal(reloaded.options.outdoorNoisesDisabled(reloaded.area('beach')),false);
});

test('Disable Outdoor Noises silences outdoor ambience while keeping visual props and random draws intact',async()=>{
 const {createNativeBackYardConstruction}=await import('../../web/petz/native-back-yard-construction.js');
 const {createNativeBackYardProps}=await import('../../web/petz/native-back-yard-props.js');
 const {createNativeBackYardLifecycle}=await import('../../web/petz/native-back-yard-lifecycle.js');
 function runYard(disabled){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),sounds=[],blinds=[];
  let draws=0;
  const seq=[0,80,16,400,400,400,400,400,400,400,400,0,0,8,0,0,20,20,20,20,0];
  const shell=heap.registerStaticStorage(new Uint8Array(0x400));shell[0x3ed]=1;shell.field368=100;
  const world={...heap.hostServices,
   restoredRoomSet:{'Back Yard':{}},
   getNativeAreaConstructionScratch:()=>new Uint8Array(52),
   getScriptCallbackGlobals:()=>({field4fc:3}),
   getShlGlobals:()=>shell,
   nextRandom:()=>seq[(draws++)%seq.length],
   getNativeBackYardLifecycleStackBytes:(_a,n)=>new Uint8Array(n),
   getNativeBackYardPropsStackBytes:(_a,n)=>new Uint8Array(n),
   getNativeDownloadAreaSoundStackBytes:n=>new Uint8Array(n),
   playNativeDownloadAreaSound48c040:(_actor,out,id)=>{out[0]=10+sounds.length;out[2]=1;sounds.push(id);},
   getAlpoInitializationRegistry:()=>({count:0,actors:[]}),
   global66a85c:heap.hostServices.allocateNativePetConstruction(4),
   global66a860:0,
   global66acf8:{},
   nativeSceneOptions:{outdoorNoisesDisabled:()=>disabled},
  };
  const module={container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256};
  const area=createNativeBackYardConstruction(world).construct(world.allocateNativePetConstruction(0xd00),module);
  const props=createNativeBackYardProps(world);
  for(const key of ['fieldc6c','fieldc70','fieldc74','fieldc78'])area[key]=props.constructProp(world.allocateNativePetConstruction(0x3cb4),module);
  area.flagc7c=1;area.flagca1=1;area.fieldca8=500;
  world.invokeNativeBackYardPropVirtual=(_a,_t,slot)=>{if(slot===0x2dc)blinds.push(slot);};
  world.global66a810={field4:{fieldc:area}};world.global66a820=area;
  createNativeBackYardLifecycle(world).ambience(area);
  return{draws,sounds,blinds};
 }
 const loud=runYard(false),quiet=runYard(true);
 assert.ok(loud.sounds.length>0);
 assert.deepEqual(quiet.sounds,[]);
 assert.ok(loud.blinds.length>0);
 assert.equal(quiet.draws,loud.draws,'exact CRT random stream is preserved');
 assert.deepEqual(quiet.blinds,loud.blinds,'visual prop animations remain intact');
});
