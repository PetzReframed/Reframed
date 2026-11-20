import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {runNativeStartupFixture} from './native-startup-fixture.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';

test('sole-owned original Alley PetzInfo deletes its loaded native members and invalidates the pet reference',async context=>{
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
 if(!existsSync(python)||!existsSync(`${root}/resources/petz/index.json`)){context.skip('Imported original resources and project Python required');return;}
 const run=spawnSync(python,['-c',
  "import json;from dataclasses import asdict;from server.petz.import_assets import load_project_assets;from server.petz.scp import ScriptLibrary;from server.petz.native_texture_resources import native_startup_resource_packet;from server.petz.native_state_name_resources import native_state_name_sources;s=load_project_assets();print(json.dumps(dict(startup=native_startup_resource_packet(s,'cat-767cdc04a0d124a6'),names=native_state_name_sources(s),commands=[asdict(v) for v in ScriptLibrary(s).specs()],adoption=None)))"
 ],{cwd:root,encoding:'utf8',maxBuffer:48*1024*1024});assert.equal(run.status,0,run.stderr);
 await runNativeStartupFixture({source:JSON.parse(run.stdout),assert,digest:b=>createHash('sha256').update(b).digest('hex')},'inactive',false,
  async({world,heap,actor,provider})=>{
   const s=actor.execution,info=s.field4b64,reference=s.field4b58,head=info.field1408;
   assert.equal(head.field4,reference);assert.equal(head.field8,reference);
   assert.equal(info.field1414.field8,67);assert.ok(info.field5bb88,'actual startup genome');
   const before=heap.diagnostics();
   createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);
   assert.throws(()=>heap.bytes(info),/freed/);
   assert.equal(s.field4b64,null);assert.equal(reference.field4,reference);assert.equal(reference.field8,reference);
   assert.ok(heap.diagnostics().heapAllocations<before.heapAllocations);
   assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,0);
   assert.equal(heap.bytes(actor).length,0x4be4,'PetSprite and its other owners remain for the enclosing destructor');
  });
});
