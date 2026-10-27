import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeDownloadFilmstrip} from '../web/native-download-filmstrip.js';
const result=spawnSync('.venv/Scripts/python.exe',['-c','import json;from petz.import_assets import load_project_assets;from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet;print(json.dumps(native_family_room_toy_resource_packet(load_project_assets())))'],{encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);
test('original six Family Room GetFilmstrip exports load Away resources and consume owned libraries',async context=>{
 await runAlley(context,'active',true,async({world,heap,provider,libraries})=>{
  const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload,moduleRegistry:provider.moduleRegistry});world.getNativeDownloadFilmstripStackBytes=n=>new Uint8Array(n).fill(0xa5);const api=createNativeDownloadFilmstrip(world,heap);
  for(const name of ['Cloc_C1','Pict_Y1','Pill_W1','Post_W1','Pill_B1','Brus_D1']){
   const owned=libraries.clone(toys.library),strip=api.load('Sprite_'+name,owned);assert.ok(strip,name);assert.equal(api.cast(strip),strip);assert.equal(strip.field4,null);assert.equal(strip.field110,1);
  }
  assert.equal(toys.diagnostics().outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,0);
 });
});
