import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeAdoptionResourcesFromPayload as create} from '../../web/petz/native-adoption-resources.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_adoption_resources import native_adoption_resource_packet;print(json.dumps(native_adoption_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:24*1024*1024});
assert.equal(result.status,0,result.stderr);
const payload=JSON.parse(result.stdout);
test('exact data joins canonical common owner without replacing existing handles or leases',async()=>{
 const registry=createNativeResourceModuleRegistry(), row=payload.modules[1], source=row.resources[0];
 const module=Object.freeze({container:row.container,size:row.size,sha256:row.sha256}), metadata=Object.freeze({...source,encoded:undefined});
 registerNativeResourceModules(registry,[{module,resources:[{metadata,bytes:Uint8Array.from(Buffer.from(source.encoded,'base64'))}]}]);
 const old=registry.hostServices.findResource(module,source.name,source.type), lease=registry.hostServices.loadResource(module,old);
 const provider=await create({payload,moduleRegistry:registry});
 assert.equal(provider.modules[1],module);assert.equal(provider.hostServices.findResource(module,source.name,source.type),old);
 assert.equal(provider.hostServices.lockResource(lease).length,source.size);provider.hostServices.freeResource(lease);
 assert.equal(provider.diagnostics().sourceBytes,15328034);assert.equal(provider.diagnostics().resources,47);
 for(const owner of provider.modules){const rows=payload.modules.find(m=>m.container===owner.container).resources;for(const r of rows){const h=provider.hostServices.findResource(owner,r.name,r.type);assert.ok(h);const l=provider.hostServices.loadResource(owner,h);assert.deepEqual(Buffer.from(provider.hostServices.lockResource(l)),Buffer.from(r.encoded,'base64'));provider.hostServices.freeResource(l);}}
 assert.equal(provider.diagnostics().outstandingLoads,0);assert.deepEqual(provider.library.field10,[...provider.modules,null]);
});
test('malformed inventory, oversized rows, code payload and corrupted bytes fail before registration',async()=>{
 for(const mutate of [p=>p.modules[0].resources[0].type='CODE',p=>p.modules[0].resources[0].size=5*1024*1024,p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.pop(),p=>{const r=p.modules[0].resources[0];r.encoded='A'+r.encoded.slice(1);}]){
  const p=structuredClone(payload);mutate(p);await assert.rejects(create({payload:p}),/Native adoption resources/);
 }
});
test('payload mutation during asynchronous verification cannot change registered identities',async()=>{
 const p=structuredClone(payload), pending=create({payload:p});
 p.modules[0].container='foreign.env';p.modules[1].resources[0].name='FORGED';
 const provider=await pending;
 assert.equal(provider.modules[0].container,'Area/Adoption Center.env');
 assert.equal(provider.hostServices.findResource(provider.modules[1],'FORGED','SPR'),null);
 assert.ok(provider.hostServices.findResource(provider.modules[1],'ADPT','SPR'));
});
