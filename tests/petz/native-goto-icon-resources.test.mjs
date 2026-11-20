import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeGotoIconResourcesFromPayload as create} from '../../web/petz/native-goto-icon-resources.js';
import {createNativeResourceModuleRegistry,validateNativeResourceBitmap} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
const run=spawnSync(python,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_goto_icon_resources import native_goto_icon_resource_packet;print(json.dumps(native_goto_icon_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8'});
assert.equal(run.status,0,run.stderr);const payload=JSON.parse(run.stdout);
test('original Goto icons join the common module with exact bytes and independent leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),a=await create({payload,moduleRegistry}),b=await create({payload,moduleRegistry});
 assert.equal(a.modules[0],b.modules[0]);assert.equal(a.modules[0].container,'Petz 5 Rez.dll');assert.equal(a.diagnostics().resources,8);
 for(const row of payload.modules[0].resources){const h=a.hostServices.findResource(a.modules[0],row.name,'BMP'),l=a.hostServices.loadResource(a.modules[0],h),bytes=a.hostServices.lockResource(l);assert.deepEqual(Buffer.from(bytes),Buffer.from(row.encoded,'base64'));validateNativeResourceBitmap(bytes);a.hostServices.freeResource(l);}
 assert.equal(a.hostServices.findResource(a.modules[0],'UNVERIFIED_ICON','BMP'),null);assert.equal(a.diagnostics().outstandingLoads,0);
});
test('Goto icons reject altered bytes and resource identity',async()=>{
 const bad=structuredClone(payload),row=bad.modules[0].resources[0],bytes=Buffer.from(row.encoded,'base64');bytes[bytes.length-1]^=1;row.encoded=bytes.toString('base64');await assert.rejects(create({payload:bad}),/SHA-256/);
 const identity=structuredClone(payload);identity.modules[0].resources[0].offset++;await assert.rejects(create({payload:identity}),/inventory/);
});
