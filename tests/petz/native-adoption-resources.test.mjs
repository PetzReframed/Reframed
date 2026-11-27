import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createNativeAdoptionResourcesFromPayload} from '../../web/petz/native-adoption-resources.js';
import {NATIVE_ADOPTION_RESOURCE_INVENTORY} from '../../web/petz/native-adoption-resource-inventory.js';
import {createFixedNativeResourceProvider} from '../../web/petz/native-fixed-resources.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
const scope='adoption-startup-resources';
function retailPacket(){
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const python=process.env.PYTHON || (process.platform==='win32'?`${root}/.venv/Scripts/python.exe`:'python3');
 const result=spawnSync(python,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_adoption_resources import native_adoption_resource_packet;print(json.dumps(native_adoption_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:24*1024*1024});
 assert.equal(result.status,0,result.error?.message || result.stderr);
 return JSON.parse(result.stdout);
}
function authoredFixture(){
 const modules=NATIVE_ADOPTION_RESOURCE_INVENTORY.map(({container},i)=>{
  const bytes=Buffer.from([97+i,12,34]), sha256=createHash('sha256').update(bytes).digest('hex');
  return {container,size:bytes.length,sha256,resources:[{type:'SPR',name:'ADPT',language:'1033',offset:0,size:bytes.length,sha256,encoded:bytes.toString('base64')}]};
 });
 const inventory=modules.map(row=>({...row,resources:row.resources.map(({encoded,...metadata})=>metadata)}));
 return {payload:{version:1,scope,modules},create:createFixedNativeResourceProvider({inventory,scope,label:'Native adoption resources'}).fromPayload};
}
const retail=process.env.PETZ_VERIFY_RETAIL==='1';
const {payload,create}=retail?{payload:retailPacket(),create:createNativeAdoptionResourcesFromPayload}:authoredFixture();
test('production adoption provider accepts the complete deferred inventory',async()=>{
 const modules=NATIVE_ADOPTION_RESOURCE_INVENTORY.map(row=>({...row,resources:row.resources.map(resource=>({...resource,encoded:null}))}));
 const provider=await createNativeAdoptionResourcesFromPayload({payload:{version:1,scope,modules}});
 assert.equal(provider.diagnostics().sourceBytes,15328034);
 assert.equal(provider.diagnostics().resources,47);
});
test('exact data joins canonical common owner without replacing existing handles or leases',async()=>{
 const registry=createNativeResourceModuleRegistry(), row=payload.modules[1], source=row.resources[0];
 const module=Object.freeze({container:row.container,size:row.size,sha256:row.sha256}), metadata=Object.freeze({...source,encoded:undefined});
 registerNativeResourceModules(registry,[{module,resources:[{metadata,bytes:Uint8Array.from(Buffer.from(source.encoded,'base64'))}]}]);
 const old=registry.hostServices.findResource(module,source.name,source.type), lease=registry.hostServices.loadResource(module,old);
 const provider=await create({payload,moduleRegistry:registry});
 assert.equal(provider.modules[1],module);assert.equal(provider.hostServices.findResource(module,source.name,source.type),old);
 assert.equal(provider.hostServices.lockResource(lease).length,source.size);provider.hostServices.freeResource(lease);
 assert.equal(provider.diagnostics().sourceBytes,retail?15328034:3*payload.modules.length);
 assert.equal(provider.diagnostics().resources,retail?47:payload.modules.length);
 for(const owner of provider.modules){const rows=payload.modules.find(m=>m.container===owner.container).resources;for(const r of rows){const h=provider.hostServices.findResource(owner,r.name,r.type);assert.ok(h);const l=provider.hostServices.loadResource(owner,h);assert.deepEqual(Buffer.from(provider.hostServices.lockResource(l)),Buffer.from(r.encoded,'base64'));provider.hostServices.freeResource(l);}}
 assert.equal(provider.diagnostics().outstandingLoads,0);assert.deepEqual(provider.library.field10,[...provider.modules,null]);
});
test('malformed inventory, oversized rows, code payload and corrupted bytes fail before registration',async()=>{
 for(const mutate of [p=>p.modules[0].resources[0].type='CODE',p=>p.modules[0].resources[0].size=5*1024*1024,p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources.pop(),p=>{const r=p.modules[0].resources[0];r.encoded=(r.encoded[0]==='A'?'B':'A')+r.encoded.slice(1);}]){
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
