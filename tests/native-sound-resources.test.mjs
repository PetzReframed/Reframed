import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeSoundResourcesFromPayload as create} from '../web/native-sound-resources.js';
import {createNativeResourceModuleRegistry} from '../web/native-texture-resources.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',"import json;from petz.import_assets import load_project_assets;from petz.native_sound_resources import native_sound_resource_packet;s=load_project_assets();print(json.dumps({k:native_sound_resource_packet(s,k) for k in ['cat','dog','common']}))"],{cwd:root,encoding:'utf8',maxBuffer:24*1024*1024});
assert.equal(result.status,0,result.stderr);const packets=JSON.parse(result.stdout);

test('all original sound modules retain canonical owners and exact RIFF data under resource leases',async()=>{
 const registry=createNativeResourceModuleRegistry();
 for(const [kind,payload] of Object.entries(packets)){
  const provider=await create({kind,payload,moduleRegistry:registry}),owner=provider.modules[0];
  assert.equal(provider.diagnostics().resources,payload.modules.reduce((n,m)=>n+m.resources.length,0));
  payload.modules.forEach((module,i)=>{for(const row of module.resources){const holder=provider.modules[i],resource=provider.hostServices.findResource(holder,row.name,row.type),lease=provider.hostServices.loadResource(holder,resource);assert.deepEqual(Buffer.from(provider.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));provider.hostServices.freeResource(lease);}});
  assert.equal(provider.diagnostics().outstandingLoads,0);
  if(kind==='cat'){
   const handle=provider.hostServices.findResource(owner,'KPLAY1','WAV'),lease=provider.hostServices.loadResource(owner,handle);
   const again=await create({kind,payload,moduleRegistry:registry});assert.equal(again.modules[0],owner);assert.equal(again.hostServices.findResource(owner,'KPLAY1','WAV'),handle);assert.equal(again.hostServices.lockResource(lease).length,8604);again.hostServices.freeResource(lease);
  }
 }
});

test('sound packet verification rejects wrong scope, resource kind and corrupt bytes before registration',async()=>{
 for(const mutate of [p=>p.scope='sound-playback-dog',p=>p.modules[0].resources[0].type='CODE',p=>{const r=p.modules[0].resources[0];r.encoded='A'+r.encoded.slice(1);}]){
  const payload=structuredClone(packets.cat);mutate(payload);const registry=createNativeResourceModuleRegistry();await assert.rejects(create({kind:'cat',payload,moduleRegistry:registry}),/Native sound resources/);assert.equal(registry.diagnostics().outstandingLoads,0);
 }
 assert.throws(()=>create({kind:'foreign',payload:packets.cat}),/Unknown native sound/);
});
