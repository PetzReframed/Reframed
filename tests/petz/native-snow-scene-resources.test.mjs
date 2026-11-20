import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeSnowSceneResourcesFromPayload as create} from '../../web/petz/native-snow-scene-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_snow_scene_resources import native_snow_scene_resource_packet;print(json.dumps(native_snow_scene_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);
test('all original Snow Scene resources preserve canonical module, handles, bytes and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,9446494);assert.equal(first.diagnostics().resources,36);assert.equal(first.modules[0],again.modules[0]);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(first.modules[0],row.name,row.type),lease=again.hostServices.loadResource(again.modules[0],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});
test('Snow Scene provider rejects modified resource bytes, omitted inventory and executable payloads',async()=>{
 for(const change of [p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].encoded='AAAA'+p.modules[0].resources[0].encoded.slice(4)]){const altered=structuredClone(payload);change(altered);await assert.rejects(create({payload:altered}),/Native Snow Scene resources/);}
});

