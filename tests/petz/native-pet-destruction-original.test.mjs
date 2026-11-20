import test from 'node:test';import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {runNativeStartupFixture} from './native-startup-fixture.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';

for(const mode of ['inactive',true])test(`original Alley pet completes full scalar teardown with balanced owners (${mode===true?'active':'inactive'} shell)`,async context=>{
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
 if(!existsSync(python)||!existsSync(`${root}/resources/petz/index.json`)){context.skip('Imported original resources and project Python required');return;}
 const run=spawnSync(python,['-c',
  "import json;from dataclasses import asdict;from server.petz.import_assets import load_project_assets;from server.petz.scp import ScriptLibrary;from server.petz.native_texture_resources import native_startup_resource_packet;from server.petz.native_state_name_resources import native_state_name_sources;s=load_project_assets();print(json.dumps(dict(startup=native_startup_resource_packet(s,'cat-767cdc04a0d124a6'),names=native_state_name_sources(s),commands=[asdict(v) for v in ScriptLibrary(s).specs()],adoption=None)))"
 ],{cwd:root,encoding:'utf8',maxBuffer:48*1024*1024});assert.equal(run.status,0,run.stderr);
 const allocations=[];
 await runNativeStartupFixture({observeAllocation:raw=>allocations.push({raw,trace:process.env.PETZ_TEARDOWN_AUDIT?new Error().stack:undefined}),source:JSON.parse(run.stdout),assert,digest:b=>createHash('sha256').update(b).digest('hex')},mode,false,
  async({world,heap,actor,provider,shell})=>{
   world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
   world.getShell=()=>shell;world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);
   world.getNativeHostSaveStackBytes=n=>new Uint8Array(n);
   const stored=new Map(),options=createBrowserOptionPlatform({namespace:'pet-teardown',storage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}});
   Object.assign(world,options.hostServices);
   world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
   const s=actor.execution,privateOwners=[actor,...[4,0x20,0x24,0x28,0x3d44,0x3d48,0x3d50,0x3d54,0x3c28,0x3d58,0x4b64,0x4afc,0x4b0c,0x4aec,0x4adc].map(n=>s['field'+n.toString(16)])].filter(p=>p!==null&&p!==0).map(p=>heap.owner(p));
   const scene=world.global66a820,cache=world.getNativeTextureCache(),registry=world.global66a810,actorSceneReference=s.field3b58;
   const before=heap.diagnostics();
   createNativePetDestruction(world).deletePet(actor,1);
   assert.throws(()=>heap.bytes(actor),/freed/);
   for(const owner of privateOwners)assert.throws(()=>heap.bytes(owner),/freed/);
   assert.equal(heap.diagnostics().globalAllocations,0);assert.equal(heap.diagnostics().globalLocks,0);
   // Native scene removal retains its slot count and writes a reusable hole.
   assert.ok(heap.pointerWords(scene.field110).slice(0,scene.field114).every(p=>p===null||p===0));
   const ring=new Set();for(let link=scene.fieldae8.field4;link!==scene.fieldae8;link=link.field4){assert.ok(!ring.has(link));ring.add(link);assert.ok(link!==actorSceneReference);assert.ok(link.field4.field8===link);}
   // Cache capacity/count survive; released textures leave reusable null holes.
   for(let i=0;i<cache.field4;i++)assert.equal(heap.readPointer(cache.field0,i*16+12),null);
   assert.ok(!heap.pointerWords(registry.field4c).slice(0,registry.field50).includes(actor));
   assert.equal(provider.diagnostics().outstandingLibraries,1,'provider root acquisition remains shared');
   assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(heap.stackDiagnostics().frames,0);
   const reachable=new Set(),seen=new Set(),queue=[world,shell,world.getNativeTextureCache()];
   while(queue.length){const value=queue.pop();if(!value||typeof value!=='object'||seen.has(value))continue;seen.add(value);
    if(nativeRuntimeMemoryFor(value)===heap){let owner;try{owner=heap.owner(value);}catch{continue;}if(reachable.has(owner))continue;reachable.add(owner);const bytes=heap.bytes(owner);for(let offset=0;offset+4<=bytes.length;offset+=4){try{const target=heap.readPointer(owner,offset);if(target&&typeof target==='object')queue.push(target);}catch{}}}
    else if(!ArrayBuffer.isView(value))queue.push(...Object.values(value));
   }
   const remaining=allocations.filter(({raw})=>{try{heap.bytes(raw);return true;}catch{return false;}}).map(({raw,trace})=>({size:raw.length,trace}));
   const unreachable=allocations.filter(({raw})=>{try{heap.bytes(raw);return !reachable.has(raw);}catch{return false;}});
   assert.deepEqual(unreachable.map(({raw,trace})=>({size:raw.length,trace})),[],'every surviving allocation is reachable from shared world owners');
   assert.equal(remaining.length,heap.diagnostics().heapAllocations);
   if(process.env.PETZ_TEARDOWN_AUDIT)writeFileSync(`${root}/local/pet-teardown-remaining.json`,JSON.stringify({before,after:heap.diagnostics(),provider:provider.diagnostics(),remaining},null,2));

  });
});
