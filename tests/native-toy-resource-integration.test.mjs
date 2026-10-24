import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {createNativeToyResourceInitialization,nativePillowFilmstripTables} from '../web/native-toy-resource-initialization.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
const r=spawnSync('.venv/Scripts/python.exe',['-c','import json;from petz.import_assets import load_project_assets;from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet;print(json.dumps(native_family_room_toy_resource_packet(load_project_assets())))'],{encoding:'utf8',maxBuffer:24*1024*1024});assert.equal(r.status,0,r.stderr);const payload=JSON.parse(r.stdout);
test('original Family Room Pillow pair, Post and Brush load real main/away sprites and Banner with shared ownership',async context=>{
 await runAlley(context,'active',true,async({world,heap,provider,libraries})=>{
  const resources=await createNativeFamilyRoomToyResourcesFromPayload({payload,moduleRegistry:provider.moduleRegistry}),automatic=[];world.getNativeStarterToyAssetsScratch=(_actor,n)=>{const raw=heap.registerStackStorage(new Uint8Array(n).fill(0xa5));automatic.push(raw);return raw;};
  const api=createNativeToyResourceInitialization(world),construction=createNativeFamilyRoomToyConstruction(world);
  for(const index of [2,3,4,5]){
   const module=resources.modules[index],actor=construction.construct(world.allocateNativePetConstruction(0x3c74),module),s=actor.execution;s.field4=libraries.clone(createBorrowedNativeResourceLibrary([module]));
   if(index===2||index===4)api.pillow(actor,s.field0);else api.initialize(actor);
   for(const field of ['field3c24','field3c60']){const strip=s[field];assert.equal(strip.field110,1);assert.equal(strip.field112,0);assert.ok(strip.field148.field88>0);if(index===2||index===4)assert.equal(strip.field0,nativePillowFilmstripTables(module).root);}
   assert.equal(resources.diagnostics().outstandingLoads,0);
  }
  for(const raw of automatic.reverse())heap.releaseStackStorage(raw);assert.equal(heap.stackDiagnostics().frames,0);
 });
});
