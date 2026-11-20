import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeCaseResourcesFromPayload as create} from '../../web/petz/native-case-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {createBrowserReadonlyFilePlatform} from '../../web/petz/browser-readonly-file-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {createNativeMemoryLoading} from '../../web/petz/native-memory-loading.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_case_resources import native_case_resource_packet;print(json.dumps(native_case_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:4*1024*1024});
assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);
test('Case original common owner and independent file bytes retain actual source contents',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),a=await create({payload,moduleRegistry}),b=await create({payload,moduleRegistry});
 assert.equal(a.modules[0],b.modules[0]);assert.equal(a.diagnostics().sourceBytes,316727);assert.equal(a.diagnostics().fileBytes,1440056);
 const file=a.getFileBytes('\\Skinz\\default.bmp');assert.deepEqual(Buffer.from(file),Buffer.from(payload.files[0].encoded,'base64'));
 file[0]=0;assert.equal(a.getFileBytes('Skinz/Default.bmp')[0],66);assert.equal(a.getFileBytes('../Skinz/Default.bmp'),null);assert.equal(a.getFileBytes('Skinz/custom.bmp'),null);
 for(const row of payload.modules[0].resources){const h=a.hostServices.findResource(a.modules[0],row.name,row.type),l=a.hostServices.loadResource(a.modules[0],h);assert.deepEqual(Buffer.from(a.hostServices.lockResource(l)),Buffer.from(row.encoded,'base64'));a.hostServices.freeResource(l);}
 assert.equal(a.diagnostics().outstandingLoads,0);
});
test('Case file schema and original digest reject mutations before resource registration',async()=>{
 for(const mutate of [p=>p.files[0].path='../Default.bmp',p=>p.files[0].size++,p=>p.files[0].encoded='A'+p.files[0].encoded.slice(1),p=>p.files.push(p.files[0])]){
  const p=structuredClone(payload);mutate(p);await assert.rejects(create({payload:p}),/Native Case resources/);
 }
});
test('original loose skin loads through actual XMemory disk path and balances FILE/global memory ownership',async()=>{
 const provider=await create({payload}),bytes=provider.getFileBytes('Skinz/Default.bmp');
 const files=createBrowserReadonlyFilePlatform({files:[{path:'C:\\Petz\\Skinz\\Default.bmp',bytes}]}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 let shell=null;const world={...heap.hostServices,...files.hostServices,getShlGlobals:()=>shell};
 const raw=world.allocateNativePetConstruction(32),api=createNativeRawMemory(world),memory=api.construct(raw,null);
 shell={field38:'C:\\Petz'};
 assert.equal(createNativeMemoryLoading(world).loadFile(memory,'\\Skinz\\default.bmp','rb',0),0);
 api.lock(memory,0,0);assert.deepEqual(Buffer.from(memory.field4),Buffer.from(bytes));api.unlock(memory);api.free(memory);
 world.freeNativePetConstruction(raw);assert.equal(files.diagnostics().openFiles,0);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.diagnostics().globalAllocations,0);
});
