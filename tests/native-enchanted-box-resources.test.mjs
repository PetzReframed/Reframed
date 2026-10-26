import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeEnchantedBoxResourcesFromPayload as create,loadNativeEnchantedBoxResources as load} from '../web/native-enchanted-box-resources.js';
import {createNativeResourceModuleRegistry} from '../web/native-texture-resources.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from petz.import_assets import load_project_assets;from petz.native_enchanted_box_resources import native_enchanted_box_resource_packet;print(json.dumps(native_enchanted_box_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);

test('Enchanted Box data registers exact original resources with shared canonical handles and balanced leases',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry});assert.equal(first.diagnostics().sourceBytes,4237046);assert.equal(first.diagnostics().resources,12);const module=first.modules[0],again=await create({payload,moduleRegistry});assert.equal(again.modules[0],module);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(module,row.name,row.type);assert.equal(again.hostServices.findResource(module,row.name,row.type),handle);const lease=first.hostServices.loadResource(module,handle);assert.deepEqual(Buffer.from(first.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));again.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('Enchanted Box provider rejects changed bytes and incomplete or executable-bearing packets before publishing modules',async()=>{
 for(const mutate of [p=>p.modules[0].resources.pop(),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].type='CODE',p=>{const row=p.modules[0].resources[0],b=Buffer.from(row.encoded,'base64');b[0]^=1;row.encoded=b.toString('base64');}]){const changed=structuredClone(payload),moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics();mutate(changed);await assert.rejects(create({payload:changed,moduleRegistry}),/Native Enchanted Box resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);}
});

test('Enchanted Box loader uses its bounded data endpoint and forwards cancellation',async()=>{
 const controller=new AbortController();let requests=0;const provider=await load({signal:controller.signal,fetchImpl:async(url,options)=>{assert.equal(url,'/api/native-enchanted-box-resources');assert.equal(options.signal,controller.signal);assert.equal(options.headers.Accept,'application/json');requests++;return{ok:true,json:async()=>payload};}});assert.equal(requests,1);assert.equal(provider.modules[0].container,'Toyz/Enchanted Box.toy');controller.abort();await assert.rejects(load({signal:controller.signal,fetchImpl:()=>assert.fail('aborted request')}),{name:'AbortError'});
});
