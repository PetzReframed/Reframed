import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomResourcesFromPayload} from '../../web/petz/native-family-room-resources.js';
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';
const r=spawnSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_family_room_resources import native_family_room_resource_packet;print(json.dumps(native_family_room_resource_packet(load_project_assets())))'],{encoding:'utf8',maxBuffer:24*1024*1024});assert.equal(r.status,0,r.stderr);const payload=JSON.parse(r.stdout);
test('original Family Room Lair A/B initialize through actual shared Alpo, Filmstrip, registry and Host',async context=>{
 await runAlley(context,'active',true,async({world,heap,provider,libraries})=>{
  const family=await createNativeFamilyRoomResourcesFromPayload({payload,moduleRegistry:provider.moduleRegistry});
  world.getNativeLairStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const api=createNativeFamilyRoomLair(world),library=libraries.clone(family.library);
  const originalRegistryCount=world.global66a810.field50;
  for(const name of ['A','B']){
   const actor=api.construct(world.allocateNativePetConstruction(0x3c6c),family.modules[0]);
   api.initialize(actor,world.mapNativeLoadInfoId(1000),library,'\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Lair_'+name+'.spr',null);
   const s=actor.execution;assert.equal(s.field3692,208);assert.equal(s.field3c24.field112,0);assert.notEqual(s.field4,library);
   assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],name==='A'?[153,290,178,324]:[765,291,790,325]);
   assert.equal(s.field3b6c,-50000);assert.equal(s.flag3b78,1);
  }
  assert.equal(world.global66a810.field50,originalRegistryCount+2);
  libraries.destroy(library,1);assert.equal(family.diagnostics().outstandingLoads,0);
 });
});
