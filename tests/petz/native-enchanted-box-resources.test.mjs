import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeEnchantedBoxResourcesFromPayload as create,loadNativeEnchantedBoxResources as load} from '../../web/petz/native-enchanted-box-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet;print(json.dumps(native_enchanted_box_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);

test('Enchanted and Haunted Box data register exact resources with canonical handles and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});
 assert.equal(first.diagnostics().sourceBytes,7914756);assert.equal(first.diagnostics().resources,29);
 assert.deepEqual(payload.modules.map(m=>[m.container,m.resources.length,m.resources.reduce((n,r)=>n+Buffer.from(r.encoded,'base64').length,0)]),[
  ['Toyz/Enchanted Box.toy',12,4237046],['Toyz/Haunted Box.toy',17,3677710]]);
 for(let i=0;i<payload.modules.length;i++){
  const module=first.modules[i];assert.equal(again.modules[i],module);
  for(const row of payload.modules[i].resources){const handle=first.hostServices.findResource(module,row.name,row.type);assert.equal(again.hostServices.findResource(module,row.name,row.type),handle);const lease=first.hostServices.loadResource(module,handle);assert.deepEqual(Buffer.from(first.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));again.hostServices.freeResource(lease);}
 }
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Enchanted Box provider rejects changed bytes and incomplete or executable-bearing packets before publishing modules',async()=>{
 for(const index of[0,1])for(const mutate of [p=>p.modules[index].resources.pop(),p=>p.modules[index].encoded='MZ',p=>p.modules[index].resources[0].type='CODE',p=>{const row=p.modules[index].resources[0],b=Buffer.from(row.encoded,'base64');b[0]^=1;row.encoded=b.toString('base64');}]){const changed=structuredClone(payload),moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics();mutate(changed);await assert.rejects(create({payload:changed,moduleRegistry}),/Native Enchanted Box resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);}
});

test('Enchanted Box loader uses its bounded data endpoint and forwards cancellation',async()=>{
 const controller=new AbortController();let requests=0;const provider=await load({signal:controller.signal,fetchImpl:async(url,options)=>{assert.equal(url,'/api/native-enchanted-box-resources');assert.equal(options.signal,controller.signal);assert.equal(options.headers.Accept,'application/json');requests++;return{ok:true,json:async()=>payload};}});assert.equal(requests,1);assert.equal(provider.modules[0].container,'Toyz/Enchanted Box.toy');controller.abort();await assert.rejects(load({signal:controller.signal,fetchImpl:()=>assert.fail('aborted request')}),{name:'AbortError'});
});
