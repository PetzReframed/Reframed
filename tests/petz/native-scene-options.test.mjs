import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {nativeKitchenTables,NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {nativeSalonTables,NATIVE_SALON_MODULE_SHA256} from '../../web/petz/native-salon-construction.js';
import {nativeSouthSeasTables,NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeBackyardAnts} from '../../web/petz/native-backyard-ants.js';
import {createBrowserGameplaySettings,browserGameplayWorldFlags} from '../../web/petz/browser-general-options-extension.js';
import {BROWSER_SCENE_ROWS} from '../../web/shared/browser-application-menu-platform.js';
import {createNativeSceneOptions} from '../../web/petz/native-scene-options.js';
// The Scene menu's rows for the room the game is in (port addition, native-scene-options.js): which room has which
// row, what a row's tick reads and what a click on it changes. The menu itself is in browser-scene-menu.test.mjs.
const root=(tables,container,sha256)=>tables({container,sha256}).root;
const TABLES={
 familyRoom:root(nativeFamilyRoomTables,'Area/Family Room.env',NATIVE_FAMILY_ROOM_MODULE_SHA256),
 backYard:root(nativeBackYardTables,'Area/Back Yard.env',NATIVE_BACK_YARD_MODULE_SHA256),
 kitchen:root(nativeKitchenTables,'Area/Kitchen.env',NATIVE_KITCHEN_MODULE_SHA256),
 salon:root(nativeSalonTables,'Area/Salon.env',NATIVE_SALON_MODULE_SHA256),
 southSeas:root(nativeSouthSeasTables,'Area/South Seas.env',NATIVE_SOUTH_SEAS_MODULE_SHA256),
 editor:root(nativeEditorAreaTables,'Area/Editor.env','7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'),
};
// species: Shell +278 (0 cats only, 1 dogs only, 2 both). live: the game runs (Shell +2c), so an option is stored.
function fixture({species=2,live=1,ants=true}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),stored=[];
 const raw=heap.hostServices.allocateNativePetConstruction(0x600);heap.bytes(raw).fill(0);
 const shell=nativePlainHeapRecord(heap,raw,0,0x600,[]);shell.field30=1;shell.field278=species;shell.flag2c=live;
 const gameplay=createBrowserGameplaySettings();
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,global6658d0:{settings:true},nativeGameplay:browserGameplayWorldFlags(gameplay),
  writeNativeShellOption477ab0:(file,name,bytes,size,type)=>{stored.push([file===world.global6658d0,name,bytes[0],size,type]);}};
 if(ants)world.nativeBackyardAnts=createNativeBackyardAnts(world,{surface:{},loadModel:()=>assert.fail('no ant model is loaded for the menu')});
 const options=createNativeSceneOptions(world,{gameplay});
 // An Area of the room's class. hole: the Editor Area's +d04, not 0 where the edited playscene has a mouse hole.
 function area(room,{hole=0}={}){
  if(room!=='editor')return{field0:TABLES[room]??room};
  const block=heap.hostServices.allocateNativePetConstruction(0x102c),bytes=heap.bytes(block);bytes.fill(0);new DataView(bytes.buffer,bytes.byteOffset,0x102c).setInt32(0xd04,hole,true);
  const record=nativePlainHeapRecord(heap,block,0,0x102c,[0]);record.field0=TABLES.editor;return record;
 }
 const kinds=room=>{options.refresh(room);return options.rows().map(row=>row.kind);};
 return{heap,shell,world,gameplay,options,stored,area,kinds,covered:()=>heap.bytes(shell,0x3ef,1)[0]};
}

test('a room has only the Scene settings that apply there',()=>{
 const f=fixture();
 assert.deepEqual(f.options.rows(),[],'no row before the first world update');
 assert.deepEqual(f.kinds(f.area('familyRoom')),['mouse-holes']);
 assert.deepEqual(f.kinds(f.area('backYard')),['mouse-holes','ants']);
 assert.deepEqual(f.kinds(f.area('kitchen')),['cockroaches','leaking-faucet']);
 assert.deepEqual(f.kinds(f.area('southSeas')),['mouse-holes','mosquito','ship']);
 assert.deepEqual(f.kinds(f.area('salon')),[]);
 assert.deepEqual(f.kinds(f.area(NATIVE_AREA_TABLES.root)),[],'the base Area answers both with false');
 assert.deepEqual(f.kinds(f.area({})),[],'a class without answers of its own');
 assert.deepEqual(f.kinds(f.area('editor')),[],'a playscene without a mouse hole');
 assert.deepEqual(f.kinds(f.area('editor',{hole:2})),['mouse-holes']);
 // Every kind is a row the menu knows, in the menu's order.
 assert.deepEqual(BROWSER_SCENE_ROWS.map(row=>row.kind),['mouse-holes','ants','cockroaches','leaking-faucet','mosquito','ship']);
});

test('a dogs-only installation has no Mouse Holes Closed row, and a game without ants no Disable Ants row',()=>{
 const dogs=fixture({species:1});
 assert.deepEqual(dogs.kinds(dogs.area('familyRoom')),[]);assert.deepEqual(dogs.kinds(dogs.area('backYard')),['ants']);assert.deepEqual(dogs.kinds(dogs.area('kitchen')),['cockroaches','leaking-faucet']);
 const cats=fixture({species:0});assert.deepEqual(cats.kinds(cats.area('familyRoom')),['mouse-holes']);
 const plain=fixture({ants:false});assert.deepEqual(plain.kinds(plain.area('backYard')),['mouse-holes']);
});

test('Mouse Holes Closed is the original option: its row reads and writes Shell +3ef and stores "Cover Mouse Hole"',()=>{
 const f=fixture();f.options.refresh(f.area('familyRoom'));
 const row=()=>f.options.rows()[0];
 assert.equal(row().checked,false);row().toggle();
 assert.equal(f.covered(),1);assert.equal(row().checked,true);assert.deepEqual(f.stored,[[true,'Cover Mouse Hole',1,1,3]]);
 row().toggle();assert.equal(f.covered(),0);assert.equal(row().checked,false);assert.deepEqual(f.stored.at(-1),[true,'Cover Mouse Hole',0,1,3]);
 // The byte changed elsewhere (the stored option read at a start) is what the tick shows.
 f.heap.bytes(f.shell,0x3ef,1)[0]=1;assert.equal(row().checked,true);
 // Before the game runs (Shell +2c clear) the byte changes and nothing is stored, as the original saves its options.
 const early=fixture({live:0});early.options.refresh(early.area('familyRoom'));early.options.rows()[0].toggle();
 assert.equal(early.covered(),1);assert.deepEqual(early.stored,[]);
});

test('Disable Ants and Disable Cockroaches are the port\'s own switches, read live by the game',()=>{
 const f=fixture();f.options.refresh(f.area('backYard'));
 const ants=()=>f.options.rows().find(row=>row.kind==='ants');
 assert.equal(ants().checked,false);ants().toggle();
 assert.deepEqual([f.gameplay.disableAnts.enabled,f.world.nativeGameplay.disableAnts,ants().checked],[true,true,true]);
 f.gameplay.disableAnts.set(false);assert.equal(ants().checked,false,'a change made elsewhere shows in the tick');
 f.options.refresh(f.area('kitchen'));
 const cockroaches=()=>f.options.rows()[0];
 assert.equal(cockroaches().checked,false);cockroaches().toggle();
 assert.deepEqual([f.gameplay.disableCockroaches.enabled,f.world.nativeGameplay.disableCockroaches,cockroaches().checked],[true,true,true]);
 cockroaches().toggle();assert.equal(f.gameplay.disableCockroaches.enabled,false);
 assert.deepEqual([f.covered(),f.stored,f.gameplay.disableAnts.enabled],[0,[],false],'neither touches the other settings');
});

test('Disable Leaking Faucet checks the inverse saved choice in both Kitchens and across room travel',()=>{
 for(const restored of [false,true]){
  const f=fixture();f.world.restoredRoomSet=restored?{Kitchen:{}}:{};
  const kitchen={execution:{field0:TABLES.kitchen}};
  f.options.refresh(kitchen);
  const faucet=()=>f.options.rows().find(row=>row.kind==='leaking-faucet');
  assert.equal(faucet().checked,false);faucet().toggle();
  assert.deepEqual([faucet().checked,f.gameplay.leakingFaucet.enabled,f.world.nativeGameplay.leakingFaucet],[true,false,false]);
  f.options.refresh(f.area('salon'));assert.deepEqual(f.options.rows(),[]);
  f.options.refresh(kitchen);assert.equal(faucet().checked,true,'returning to Kitchen keeps the disabled leak');
  faucet().toggle();assert.equal(f.world.nativeGameplay.leakingFaucet,true);assert.equal(faucet().checked,false);
  f.gameplay.leakingFaucet.set(false);assert.equal(faucet().checked,true,'a saved disabled leak appears checked');
  assert.deepEqual([f.covered(),f.stored,f.gameplay.disableCockroaches.enabled],[0,[],false],'the faucet changes no other Scene setting');
 }
});

test('Disable Mosquito is a switch of the South Seas in both room sets, read live by the game',()=>{
 for(const restored of [false,true]){
  const f=fixture();f.world.restoredRoomSet=restored?{'South Seas Island':{}}:{};f.options.refresh(f.area('southSeas'));
  const mosquito=()=>f.options.rows().find(row=>row.kind==='mosquito');
  assert.equal(mosquito().checked,false);mosquito().toggle();
  assert.deepEqual([f.gameplay.disableMosquito.enabled,f.world.nativeGameplay.disableMosquito,mosquito().checked],[true,true,true]);
  mosquito().toggle();assert.deepEqual([f.world.nativeGameplay.disableMosquito,mosquito().checked],[false,false]);
  assert.deepEqual([f.covered(),f.stored,f.gameplay.disableAnts.enabled],[0,[],false],'it touches no other setting');
 }
});

test('Disable Ship is a switch of the South Seas in both room sets, read live by the game',()=>{
 for(const restored of [false,true]){
  const f=fixture();f.world.restoredRoomSet=restored?{'South Seas Island':{}}:{};f.options.refresh(f.area('southSeas'));
  const ship=()=>f.options.rows().find(row=>row.kind==='ship');
  assert.equal(ship().checked,false);ship().toggle();
  assert.deepEqual([f.gameplay.disableShip.enabled,f.world.nativeGameplay.disableShip,ship().checked],[true,true,true]);
  ship().toggle();assert.deepEqual([f.world.nativeGameplay.disableShip,ship().checked],[false,false]);
  assert.deepEqual([f.covered(),f.stored,f.gameplay.disableMosquito.enabled],[0,[],false],'it touches no other setting');
 }
});

test('a listener hears when the rows change, and only then',()=>{
 const f=fixture();let heard=0;const stop=f.options.subscribe(()=>heard++);
 const family=f.area('familyRoom'),yard=f.area('backYard'),editor=f.area('editor');
 f.options.refresh(f.area('salon'));assert.equal(heard,0,'no rows, as before');
 f.options.refresh(family);f.options.refresh(family);assert.equal(heard,1);
 f.options.refresh(f.area('familyRoom'));assert.equal(heard,1,'another room with the same rows');
 f.options.refresh(yard);assert.equal(heard,2);
 f.options.refresh(editor);assert.equal(heard,3);
 // The Editor's room gains a mouse hole while the game is in it.
 new DataView(f.heap.bytes(f.heap.owner(editor)).buffer,f.heap.bytes(f.heap.owner(editor)).byteOffset,0x102c).setInt32(0xd04,1,true);
 f.options.refresh(editor);assert.equal(heard,4);assert.deepEqual(f.options.rows().map(row=>row.kind),['mouse-holes']);
 stop();f.options.refresh(f.area('kitchen'));assert.equal(heard,4);
});
