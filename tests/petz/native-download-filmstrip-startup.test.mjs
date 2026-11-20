import test from 'node:test';import assert from 'node:assert/strict';
import {loadNativeFamilyRoomToyPacket} from './native-family-room-toy-packet.js';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeDownloadFilmstrip} from '../../web/petz/native-download-filmstrip.js';
const payload=loadNativeFamilyRoomToyPacket();
test('original six Family Room GetFilmstrip exports load Away resources and consume owned libraries',async context=>{
 await runAlley(context,'active',true,async({world,heap,provider,libraries})=>{
  const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload,moduleRegistry:provider.moduleRegistry});world.getNativeDownloadFilmstripStackBytes=n=>new Uint8Array(n).fill(0xa5);const api=createNativeDownloadFilmstrip(world,heap);
  for(const name of ['Cloc_C1','Pict_Y1','Pill_W1','Post_W1','Pill_B1','Brus_D1']){
   const owned=libraries.clone(toys.library),strip=api.load('Sprite_'+name,owned);assert.ok(strip,name);assert.equal(api.cast(strip),strip);assert.equal(strip.field4,null);assert.equal(strip.field110,1);
  }
  assert.equal(toys.diagnostics().outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,0);
 });
});
