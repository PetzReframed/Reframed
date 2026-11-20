import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeCircusResourcesFromPayload as create} from '../../web/petz/native-circus-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_circus_resources import native_circus_resource_packet;print(json.dumps(native_circus_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);

test('Circus resources retain canonical owners, exact original bytes and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,8928160);assert.equal(first.diagnostics().resources,56);assert.equal(first.modules[0],again.modules[0]);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(first.modules[0],row.name,row.type),lease=again.hostServices.loadResource(again.modules[0],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Circus rejects changed bytes, omitted resources and executable payloads before publishing owners',async()=>{
 for(const change of [p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.at(-1).encoded='AAAA'+p.modules[0].resources.at(-1).encoded.slice(4)]){
  const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics(),altered=structuredClone(payload);change(altered);
  await assert.rejects(create({payload:altered,moduleRegistry}),/Native Circus resources/);
  assert.deepEqual(moduleRegistry.diagnostics(),before);
 }
});
