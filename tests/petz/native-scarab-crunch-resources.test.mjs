import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeScarabCrunchResourcesFromPayload as create} from '../../web/petz/native-scarab-crunch-resources.js';
import {createNativeMiniGameResourcesFromPayload as createCommon} from '../../web/petz/native-mini-game-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets as l;from server.petz.native_scarab_crunch_resources import native_scarab_crunch_resource_packet as s;from server.petz.native_mini_game_resources import native_mini_game_resource_packet as m;a=l();print(json.dumps([s(a),m(a)]))'],{cwd:root,encoding:'utf8',maxBuffer:96*1024*1024});
assert.equal(result.status,0,result.stderr);const [payload,common]=JSON.parse(result.stdout);

test('Scarab Crunch art joins the canonical Rez module beside the common MiniGame rows with exact bytes',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),base=await createCommon({payload:common,moduleRegistry}),art=await create({payload,moduleRegistry});
 assert.equal(art.modules[0],base.modules[0]);assert.equal(art.diagnostics().resources,8);assert.equal(art.diagnostics().sourceBytes,1966624);
 for(const row of[...payload.modules[0].resources,...common.modules[0].resources]){const handle=base.hostServices.findResource(base.modules[0],row.name,row.type),lease=art.hostServices.loadResource(art.modules[0],handle);assert.deepEqual(Buffer.from(art.hostServices.lockResource(lease)),Buffer.from(row.encoded,'base64'));art.hostServices.freeResource(lease);}
 assert.equal(art.diagnostics().outstandingLoads,0);
});

test('Scarab Crunch provider rejects missing, duplicate, corrupt and executable payloads before committing any owner',async()=>{
 for(const change of[p=>p.modules[0].resources.pop(),p=>p.modules[0].resources.push(p.modules[0].resources[0]),p=>p.modules[0].encoded='MZ',p=>p.modules[0].resources[0].encoded='AAAA'+p.modules[0].resources[0].encoded.slice(4)]){
  const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics(),altered=structuredClone(payload);change(altered);await assert.rejects(create({payload:altered,moduleRegistry}),/Native Scarab Crunch resources/);assert.deepEqual(moduleRegistry.diagnostics(),before);
 }
});
