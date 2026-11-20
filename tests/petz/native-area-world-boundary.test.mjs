import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {nativeAdoptionAreaTables} from '../../web/petz/native-download-area-construction.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {nativeNurseryTables,NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';
import {nativeKitchenTables,NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {nativeArabiaTables,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {nativeAsianTempleTables,NATIVE_ASIAN_TEMPLE_MODULE_SHA256} from '../../web/petz/native-asian-temple-construction.js';
import {nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {nativeBeachTables,NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {nativeFantasyCastleTables,NATIVE_FANTASY_CASTLE_MODULE_SHA256} from '../../web/petz/native-fantasy-castle-construction.js';
import {nativeHauntedMansionTables,NATIVE_HAUNTED_MANSION_MODULE_SHA256} from '../../web/petz/native-haunted-mansion-construction.js';
import {nativeSalonTables,NATIVE_SALON_MODULE_SHA256} from '../../web/petz/native-salon-construction.js';
import {nativeSnowSceneTables,NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {nativeSouthSeasTables,NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {createNativeWildWestAreaLifecycle} from '../../web/petz/native-wild-west-area-lifecycle.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeSceneAreaVirtuals} from '../../web/petz/native-scene-area-virtuals.js';
import {isNativeSceneAreaTable} from '../../web/petz/native-scene-area-tables.js';

// Area +f0 GetWorldBoundary, for the shell client rectangle (0,0,1024,768). The numbers are the ones the original
// bodies compute (tests/petz/test_native_area_slot_matrix.py runs their bytes): Area 4aeab0 moves every edge 200 out;
// nine modules call it and raise the top by another 1,000; the Wild West's 100055f0 calls it, raises the top by
// 1,000 and moves each side another 200 out.
const CLIENT={left:0,top:0,right:1024,bottom:768};
const BASE={field0:-200,field4:-200,field8:1224,fieldc:968},TOP={...BASE,field4:-1200},WEST={field0:-400,field4:-1200,field8:1424,fieldc:968};
const module=(name,sha256)=>({container:`Area/${name}.env`,sha256});
// name, Area storage layout, bytes of the Area, its verified table, the original answer
const AREAS=[
 ['Adoption Center','adoption',0xc84,nativeAdoptionAreaTables(module('Adoption Center','45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')).root,TOP],
 ['Arabia','arabia',0xcb4,nativeArabiaTables(module('Arabia',NATIVE_ARABIA_MODULE_SHA256)).root,TOP],
 ['AsianTemple','asianTemple',0xca0,nativeAsianTempleTables(module('AsianTemple',NATIVE_ASIAN_TEMPLE_MODULE_SHA256)).root,TOP],
 ['Back Yard','backYard',0xd00,nativeBackYardTables(module('Back Yard',NATIVE_BACK_YARD_MODULE_SHA256)).root,TOP],
 ['Beach','beach',0xcb4,nativeBeachTables(module('Beach',NATIVE_BEACH_MODULE_SHA256)).root,TOP],
 ['Circus','circus',0xcc8,nativeCircusAreaTables(module('Circus',NATIVE_CIRCUS_MODULE_SHA256)).root,TOP],
 ['Editor','editor',0x102c,nativeEditorAreaTables(module('Editor','7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')).root,TOP],
 ['Family Room','familyRoom',0xc8c,nativeFamilyRoomTables(module('Family Room',NATIVE_FAMILY_ROOM_MODULE_SHA256)).root,BASE],
 ['Fantasy Castle','fantasyCastle',0xca8,nativeFantasyCastleTables(module('Fantasy Castle',NATIVE_FANTASY_CASTLE_MODULE_SHA256)).root,BASE],
 ['Haunted Mansion','hauntedMansion',0xc8c,nativeHauntedMansionTables(module('Haunted Mansion',NATIVE_HAUNTED_MANSION_MODULE_SHA256)).root,BASE],
 ['Kitchen','kitchen',0xcc0,nativeKitchenTables(module('Kitchen',NATIVE_KITCHEN_MODULE_SHA256)).root,BASE],
 ['Nursery','nursery',0xc84,nativeNurseryTables(module('Nursery',NATIVE_NURSERY_MODULE_SHA256)).root,BASE],
 ['Salon','salon',0xca0,nativeSalonTables(module('Salon',NATIVE_SALON_MODULE_SHA256)).root,BASE],
 ['Snow Scene','snowScene',0xcf4,nativeSnowSceneTables(module('Snow Scene',NATIVE_SNOW_SCENE_MODULE_SHA256)).root,TOP],
 ['South Seas','southSeas',0xcac,nativeSouthSeasTables(module('South Seas',NATIVE_SOUTH_SEAS_MODULE_SHA256)).root,TOP],
 ['Wild West','wildWest',0xcb0,nativeWildWestAreaTables(module('Wild West',NATIVE_WILD_WEST_MODULE_SHA256)).root,WEST],
];
const WILD_WEST=AREAS.find(row=>row[0]==='Wild West'),OTHERS=AREAS.filter(row=>row!==WILD_WEST);
// A room of the module's own size on a runtime heap, with its verified table; a guard hook that is reached fails the test.
function room([name,layout,size,table]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field2ac:{...CLIENT}};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,getNativeWildWestLifecycleStackBytes:(_area,n)=>new Uint8Array(n),global66ab54:null};
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(size),layout);area.field0=table;world.global66a820=area;
 return{name,heap,world,area,table};
}
// What the physics dispatcher answers a toy (Alpo::DoPhysics 4a9ac0, the Red Toy Car's RunUpdate 10001750).
function physics(f){const out={};assert.equal(createNativeAlpoPhysicsArea(f.world).invoke(f.area,f.table,0xf0,out),out,f.name);return out;}
// What AlpoSprite::ClipToPlaypen 4a83a0 holds a sprite to: a 10 by 10 sprite far outside two opposite corners comes back to the edges.
function clipped(f){
 const edges={};
 for(const far of[-5000,5000]){
  const s={field0:{address:0x5b7e28},field3b64:f.area,flag13c:0,flag137:0,flag3665:1,field3bb0:0,field3bb4:0,field3bb8:0,field3bbc:0,field140:far,field144:far,field148:far+10,field14c:far+10};
  createNativeAlpoDrawPoint({execution:s},f.world).clip();
  if(far<0){edges.field0=s.field140;edges.field4=s.field144;assert.deepEqual([s.field148-s.field140,s.field14c-s.field144],[10,10],f.name);}else{edges.field8=s.field148;edges.fieldc=s.field14c;}
 }
 return edges;
}

test('the Wild West answers its own world boundary (100055f0) to a toy, to the playpen clip and to its own virtual',()=>{
 const f=room(WILD_WEST);
 assert.deepEqual(physics(f),WEST);
 assert.deepEqual(clipped(f),WEST);
 const out={};assert.equal(createNativeSceneAreaVirtuals(f.world).invoke(f.area,f.table,0xf0,out),out);assert.deepEqual(out,WEST);
 const own={};assert.equal(createNativeWildWestAreaLifecycle(f.world).boundary(f.area,own),own);assert.deepEqual(own,WEST);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0}); // the 4-byte frame of 100055f0 is released each time
});
test('the Wild West body calls the base body 4aeab0 once and no dispatcher: no guard hook is entered',()=>{
 const f=room(WILD_WEST);for(const hook of['invokeNativeAlpoPhysicsAreaVirtual','invokeUnknownNativeWildWestLifecycleVirtual'])f.world[hook]=()=>assert.fail(hook);
 let shellReads=0;const shell=f.world.getShlGlobals();f.world.getShlGlobals=()=>{shellReads++;return shell;};
 assert.deepEqual(physics(f),WEST);assert.equal(shellReads,1);
 f.world.getShlGlobals().field2ac={left:10,top:20,right:810,bottom:620};assert.deepEqual(physics(f),{field0:-390,field4:-1180,field8:1210,fieldc:820});
});
test('the other fifteen Areas answer what they answered: six the base rectangle, nine with the top 1,000 higher',()=>{
 assert.equal(OTHERS.length,15);assert.equal(OTHERS.filter(row=>row[4]===BASE).length,6);assert.equal(OTHERS.filter(row=>row[4]===TOP).length,9);
 for(const row of OTHERS){const f=room(row);assert.deepEqual(physics(f),row[4],row[0]+' physics');assert.deepEqual(clipped(f),row[4],row[0]+' clip');}
});
test('every scene module answers +f0 through its own virtual dispatcher from the same owner',()=>{
 for(const row of AREAS){const f=room(row);if(!isNativeSceneAreaTable(f.table))continue;const out={};assert.equal(createNativeSceneAreaVirtuals(f.world).invoke(f.area,f.table,0xf0,out),out,row[0]);assert.deepEqual(out,row[4],row[0]);}
});
test('the exe Area and Crib keep the base rectangle at the playpen clip',()=>{
 for(const table of[NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib]){const f=room(['exe','area',0xaf4,table]);assert.deepEqual(clipped(f),BASE);}
});
