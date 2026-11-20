import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeWildWestResourcesFromPayload as create} from '../../web/petz/native-wild-west-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_wild_west_resources import native_wild_west_resource_packet;print(json.dumps(native_wild_west_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);

test('Wild West data keeps canonical module owners, exact original bytes and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,16632441);assert.equal(first.diagnostics().resources,83);assert.equal(first.modules[0],again.modules[0]);
 for(const [i,module]of payload.modules.entries())for(const row of module.resources){const handle=first.hostServices.findResource(first.modules[i],row.name,row.type),lease=again.hostServices.loadResource(again.modules[i],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Wild West rejects omitted, duplicate or changed data and executable payloads before publication',async()=>{
 for(const change of[p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.push(p.modules[0].resources[0]),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.at(-1).encoded='AAAA'+p.modules[0].resources.at(-1).encoded.slice(4)]){
  const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics(),altered=structuredClone(payload);change(altered);
  await assert.rejects(create({payload:altered,moduleRegistry}),/Native Wild West resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);
 }
});
