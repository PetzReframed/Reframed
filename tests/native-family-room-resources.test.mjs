import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeFamilyRoomResourcesFromPayload as create} from '../web/native-family-room-resources.js';
import {createFixedNativeResourceProvider} from '../web/native-fixed-resources.js';
import {NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY as inventory} from '../web/native-family-room-resource-inventory.js';
import {createNativeResourceModuleRegistry} from '../web/native-texture-resources.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from petz.import_assets import load_project_assets;from petz.native_family_room_resources import native_family_room_resource_packet;print(json.dumps(native_family_room_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:24*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);
test('Family Room original bytes share canonical module and leases across repeated provider loads',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,15693582);assert.equal(first.diagnostics().resources,45);
 const module=first.modules[0],h=first.hostServices.findResource(module,'DAYTOCLOUDY','SPR'),lease=first.hostServices.loadResource(module,h);
 const again=await create({payload,moduleRegistry});assert.equal(again.modules[0],module);
 assert.equal(again.hostServices.findResource(module,'DAYTOCLOUDY','SPR'),h);
 assert.equal(again.hostServices.lockResource(lease).length,4300380);again.hostServices.freeResource(lease);
 for(const row of payload.modules[0].resources){
  const resource=first.hostServices.findResource(module,row.name,row.type),load=first.hostServices.loadResource(module,resource);
  assert.deepEqual(Buffer.from(first.hostServices.lockResource(load)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(load);
 }
 assert.equal(first.diagnostics().outstandingLoads,0);
});
test('Family Room exact-row exception does not loosen default limits or accept altered inventory/code',async()=>{
 const ordinary=createFixedNativeResourceProvider({inventory,scope:payload.scope,label:'Default provider',endpoint:'/unused'});
 await assert.rejects(ordinary.fromPayload({payload}),/budget/);
 for(const mutate of [p=>p.modules[0].resources[0].type='CODE',p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.find(r=>r.name==='DAYTOCLOUDY').size++]){
  const p=structuredClone(payload);mutate(p);await assert.rejects(create({payload:p}),/Native Family Room resources/);
 }
});
