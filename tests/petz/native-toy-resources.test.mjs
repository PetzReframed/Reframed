import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeToyResourcesFromPayload as create,loadNativeToyResources} from '../../web/petz/native-toy-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {createNativeLoadStringA} from '../../web/petz/native-load-string.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);

test('four original starter toy modules expose exact data and names through canonical module owners',async()=>{
 const registry=createNativeResourceModuleRegistry(),provider=await create({payload,moduleRegistry:registry}),h=provider.hostServices;
 assert.equal(provider.diagnostics().sourceBytes,10301990);assert.equal(provider.diagnostics().resources,514);
 for(let i=0;i<5;i++)for(const row of payload.modules[i].resources){
  const owner=provider.modules[i],resource=h.findResource(owner,row.name,row.type),lease=h.loadResource(owner,resource);
  assert.deepEqual(Buffer.from(h.lockResource(lease)),Buffer.from(row.encoded,'base64'));h.freeResource(lease);
 }
 const names=provider.modules.slice(0,4).map(module=>{const out=new Uint8Array(80);const n=createNativeLoadStringA(h).loadStringA(module,1002,out,80);return new TextDecoder().decode(out.subarray(0,n));});
 assert.deepEqual(names,['Milk_X1','Ball_Y1','Bone_X1','Ball_S1']);
 const yarn=h.findResource(provider.modules[1],'BALL','WAV'),star=h.findResource(provider.modules[3],'BALL','WAV');assert.notEqual(yarn,star);
 const lease=h.loadResource(provider.modules[1],yarn),again=await create({payload,moduleRegistry:registry});
 assert.equal(again.modules[1],provider.modules[1]);assert.equal(again.hostServices.findResource(again.modules[1],'BALL','WAV'),yarn);
 assert.equal(h.lockResource(lease).length,4272);h.freeResource(lease);assert.equal(provider.diagnostics().outstandingLoads,0);
});

test('late corruption, changed inventory and executable payloads never partially register modules',async()=>{
 for(const mutate of [p=>p.scope='adoption-startup-resources',p=>p.modules[0].encoded='MZ',p=>p.modules[2].resources.pop(),p=>p.modules[0].resources[0].type='CODE',p=>{const r=p.modules[3].resources.at(-1);r.encoded=(r.encoded[0]==='A'?'B':'A')+r.encoded.slice(1);}]){
  const registry=createNativeResourceModuleRegistry(),before=registry.diagnostics(),changed=structuredClone(payload);mutate(changed);
  await assert.rejects(create({payload:changed,moduleRegistry:registry}),/Native starter toy resources/);assert.deepEqual(registry.diagnostics(),before);
 }
});

test('verification snapshots caller data and fetch uses the fixed endpoint',async()=>{
 const copy=structuredClone(payload),pending=create({payload:copy});copy.modules[0].container='forged.toy';copy.modules[1].resources[0].name='FORGED';
 const provider=await pending;assert.equal(provider.modules[0].container,'Toyz/Milk Bottle.toy');assert.equal(provider.hostServices.findResource(provider.modules[1],'FORGED','SPR'),null);
 const controller=new AbortController();controller.abort();await assert.rejects(create({payload,signal:controller.signal}),{name:'AbortError'});
 await loadNativeToyResources({fetchImpl:async(url,options)=>{assert.equal(url,'/api/native-toy-resources');assert.equal(options.headers.Accept,'application/json');return {ok:true,json:async()=>payload};}});
});
