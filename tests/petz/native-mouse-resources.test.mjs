import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeMouseResourcesFromPayload as create} from '../../web/petz/native-mouse-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_mouse_resources import native_mouse_resource_packet;print(json.dumps(native_mouse_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);

test('Mouse definitions, fourteen animation streams and sixteen sounds retain exact original owners and bytes',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),a=await create({payload,moduleRegistry}),b=await create({payload,moduleRegistry});
 assert.equal(a.modules[0],b.modules[0]);assert.equal(a.modules[1],b.modules[1]);
 assert.equal(a.diagnostics().sourceBytes,208326);assert.equal(a.diagnostics().resources,39);
 assert.equal(a.modules[0].container,'Petz 5 Rez.dll');assert.equal(a.modules[1].container,'Catz 5 Snd.dll');
 for(let i=0;i<2;i++)for(const row of payload.modules[i].resources){
  const h=a.hostServices.findResource(a.modules[i],row.name,row.type),l=a.hostServices.loadResource(a.modules[i],h);
  assert.deepEqual(Buffer.from(a.hostServices.lockResource(l)),Buffer.from(row.encoded,'base64'));a.hostServices.freeResource(l);
 }
 assert.equal(a.hostServices.findResource(a.modules[0],'ROACH','WAV'),null);
 assert.equal(a.diagnostics().outstandingLoads,0);
});

test('Mouse acquisition rejects changed resources before publishing any module',async()=>{
 const changed=structuredClone(payload),row=changed.modules[1].resources.at(-1),bytes=Buffer.from(row.encoded,'base64');bytes[bytes.length-1]^=1;row.encoded=bytes.toString('base64');
 const moduleRegistry=createNativeResourceModuleRegistry();await assert.rejects(create({payload:changed,moduleRegistry}),/SHA-256/);
 const valid=await create({payload,moduleRegistry});assert.equal(valid.diagnostics().resources,39);
});
