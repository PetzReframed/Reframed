import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeSoundResourcesFromPayload as create} from '../../web/petz/native-sound-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const venv=join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const python=process.env.PETZ_PYTHON??(existsSync(venv)?venv:process.platform==='win32'?'python':'python3');
function packet(kind){
 const result=spawnSync(python,['-m','tests.petz.native_sound_packet_fixture',kind],{cwd:root,encoding:'utf8',maxBuffer:12*1024*1024});
 assert.equal(result.status,0,result.error?.message??result.stderr);return JSON.parse(result.stdout);
}

test('all original sound modules retain canonical owners and exact RIFF data under resource leases',async()=>{
 const registry=createNativeResourceModuleRegistry();
 for(const kind of ['cat','dog','common']){
  const payload=packet(kind);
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
 const cat=packet('cat');
 for(const mutate of [p=>p.scope='sound-playback-dog',p=>p.modules[0].resources[0].type='CODE',p=>{const r=p.modules[0].resources[0];r.encoded='A'+r.encoded.slice(1);}]){
  const payload=structuredClone(cat);mutate(payload);const registry=createNativeResourceModuleRegistry();await assert.rejects(create({kind:'cat',payload,moduleRegistry:registry}),/Native sound resources/);assert.equal(registry.diagnostics().outstandingLoads,0);
 }
 assert.throws(()=>create({kind:'foreign',payload:cat}),/Unknown native sound/);
});
