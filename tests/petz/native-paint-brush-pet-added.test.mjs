import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativePaintBrush} from '../../web/petz/native-paint-brush.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativeBreedStartupValues,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';

// A pet that picks up the Paint Brush moves it into the pet's Host, and Sprite_PBru::AddInHostExtraCode 49dc10
// screens that host, cast to AlpoSprite, with AdjMatch(adjective 2 == 20): ManyMatch::ScreenAlpo 4ca170 asks the
// pet's +68 and AdjMatch::Test 4ca4b0 its +18c(2). Every breed table holds XSprite::GetShouldIBeDeleted 420c90 and
// AlpoSprite::GetAdjValue 4206c0 there (tests/petz/test_native_toy_update_pet_and_set_used_routes.py). The toy update router
// stopped the game on the pet's +68 when a B+W Shorthair carried the Brush in tests/petz/check_browser_native_paint.py.
const GAME=process.env.PETZ_GAME_DIR,original={skip:!GAME};
async function breedTable(name){return(await createNativeBreedStartupValues({},readFileSync(join(GAME,'Resource',name.endsWith('.cat')?'Catz':'Dogz',name)),{})).vtable;}
function fixture(table){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:1,field2c8:null};
 const world={...heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field4c:null,field50:0},resolveReferenceLinkHead:(p,n)=>p.execution['field'+n.toString(16)],getNativePaintLifecycleStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintBrushStackBytes:(_a,n)=>new Uint8Array(n)};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field308=1;info.field0=10035;info.field314=1;
 const brush=createNativeFamilyRoomToyFactory(world,heap).getSprite(inventory.find(x=>x.container==='Toyz/Paint Can.toy'),info,null);
 // A constructed Pet (AlpoSprite construction leaves every adjective at -1) published under the breed's own table.
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');createNativePetConstruction(pet,world).construct(1);pet.execution.field0=table;
 const host=pet.execution.field3430;brush.execution.field3b64=host;
 world.castNativeHost=(a,h,type)=>{assert.equal(a,brush);assert.equal(h,host);assert.equal(type,'AlpoSprite');return pet;};
 const invoke=createNativeToyUpdateVirtuals(world),calls=[];
 // Dirty publication is a rendering boundary only; the predicate's pet slots go through the real router.
 const dispatch=(a,t,slot,...args)=>{calls.push([a===pet?'pet':'brush',slot,...args]);if(a===brush&&slot===0x4c)return;return invoke(a,t,slot,...args);};
 return {heap,world,brush,pet,host,calls,api:createNativePaintBrush(world,dispatch)};
}

test('a Paint Brush carried into any breed\'s Host screens the pet through 420c90 and 4206c0 and keeps its color',original,async()=>{
 let count=0;
 for(const row of NATIVE_BREED_STARTUP_EVIDENCE){
  const f=fixture(await breedTable(row.name)),b=f.brush.execution,p=f.pet.execution;b.field3c6c=11;
  assert.equal(p.flag1c8,0,row.name);assert.equal(p.field3acc,-1,row.name);
  const before=f.heap.diagnostics().heapAllocations;
  f.api.added(f.brush,f.host);
  assert.deepEqual(f.calls,[['pet',0x68],['pet',0x18c,2]],row.name);
  assert.equal(b.field3c6c,11,row.name);assert.equal(b.field3b64,f.host,row.name);
  assert.equal(f.heap.diagnostics().heapAllocations,before,row.name);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0},row.name);
  count++;
 }
 assert.equal(count,32);
});

test('a pet marked for deletion stops the Brush predicate before the adjective read',original,async()=>{
 const f=fixture(await breedTable('B+W Shorthair.cat'));f.pet.execution.flag1c8=1;f.brush.execution.field3c6c=11;
 f.api.added(f.brush,f.host);
 assert.deepEqual(f.calls,[['pet',0x68]]);assert.equal(f.brush.execution.field3c6c,11);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('the router answers a breed table\'s +68 and +18c from the raw byte and the adjective DWORD',original,async()=>{
 const f=fixture(await breedTable('Scottie.dog')),pet=f.pet,s=pet.execution,invoke=createNativeToyUpdateVirtuals(f.world);
 for(const value of [0,1,254]){s.flag1c8=value;assert.equal(invoke(pet,s.field0,0x68),value);}
 s.field3acc=20;s.field3ac8=1;assert.equal(invoke(pet,s.field0,0x18c,2),20);assert.equal(invoke(pet,s.field0,0x18c,1),1);
 // A copied table is not the breed module's identity and stays unrouted.
 assert.throws(()=>invoke(pet,{...s.field0},0x68),/invokeUnknownNativeToyUpdateVirtual/);
});
