import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeMiniGameResourcesFromPayload as create} from '../../web/petz/native-mini-game-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_mini_game_resources import native_mini_game_resource_packet;print(json.dumps(native_mini_game_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);

test('shared mini-game data retains canonical Rez ownership and exact bytes across independent providers',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),first=await create({payload,moduleRegistry}),again=await create({payload,moduleRegistry});assert.equal(first.modules[0],again.modules[0]);assert.equal(first.diagnostics().resources,15);assert.equal(first.diagnostics().sourceBytes,24120470);
 for(const row of payload.modules[0].resources){const handle=first.hostServices.findResource(first.modules[0],row.name,row.type),lease=again.hostServices.loadResource(again.modules[0],handle);assert.deepEqual(Buffer.from(again.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));first.hostServices.freeResource(lease);}
 assert.equal(first.diagnostics().outstandingLoads,0);
});

test('mini-game provider rejects missing, duplicate, corrupt and executable payloads before committing any owner',async()=>{
 for(const change of[p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.push(p.modules[0].resources[0]),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].encoded='AAAA'+p.modules[0].resources[0].encoded.slice(4)]){
  const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics(),altered=structuredClone(payload);change(altered);await assert.rejects(create({payload:altered,moduleRegistry}),/Native MiniGame resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);
 }
});
