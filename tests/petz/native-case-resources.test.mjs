import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {roomResourceFixture} from './fixtures/room-resource-packet.mjs';
import {NATIVE_CASE_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-case-resource-inventory.js';
import {createNativeCaseResourcesFromPayload as fromPayload,createCasePacketReader} from '../../web/petz/native-case-resources.js';
import {createNativeResourceModuleRegistry} from '../../web/petz/native-texture-resources.js';
import {createBrowserReadonlyFilePlatform} from '../../web/petz/browser-readonly-file-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {createNativeMemoryLoading} from '../../web/petz/native-memory-loading.js';
const retail=process.env.PETZ_VERIFY_RETAIL==='1';
const fixture=roomResourceFixture({room:'case',inventory,label:'Native Case resources',fromPayload});
const skin=Buffer.from([66,77,0,1,2,3]);
const skinIdentity={size:skin.length,sha256:createHash('sha256').update(skin).digest('hex')};
const payload=retail?fixture.payload:{...fixture.payload,files:[{path:'Skinz/Default.bmp',...skinIdentity,encoded:skin.toString('base64')}]};
const create=retail?fromPayload:createCasePacketReader(fixture.create,skinIdentity);
test('stock Case reader rejects a fixture skin before publishing resource modules',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),before=moduleRegistry.diagnostics();
 const packet={...fixture.deferred,files:[{path:'Skinz/Default.bmp',...skinIdentity,encoded:skin.toString('base64')}]};
 await assert.rejects(fromPayload({payload:packet,moduleRegistry}),/exact original Default.bmp/);
 assert.deepEqual(moduleRegistry.diagnostics(),before);
});
test('Case original common owner and independent file bytes retain actual source contents',async()=>{
 const moduleRegistry=createNativeResourceModuleRegistry(),a=await create({payload,moduleRegistry}),b=await create({payload,moduleRegistry});
 assert.equal(a.modules[0],b.modules[0]);assert.equal(a.diagnostics().sourceBytes,retail?316727:payload.modules.flatMap(module=>module.resources).reduce((sum,row)=>sum+row.size,0));assert.equal(a.diagnostics().fileBytes,retail?1440056:skin.length);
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
test('loose skin loads through actual XMemory disk path and balances FILE/global memory ownership',async()=>{
 const provider=await create({payload}),bytes=provider.getFileBytes('Skinz/Default.bmp');
 const files=createBrowserReadonlyFilePlatform({files:[{path:'C:\\Petz\\Skinz\\Default.bmp',bytes}]}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 let shell=null;const world={...heap.hostServices,...files.hostServices,getShlGlobals:()=>shell};
 const raw=world.allocateNativePetConstruction(32),api=createNativeRawMemory(world),memory=api.construct(raw,null);
 shell={field38:'C:\\Petz'};
 assert.equal(createNativeMemoryLoading(world).loadFile(memory,'\\Skinz\\default.bmp','rb',0),0);
 api.lock(memory,0,0);assert.deepEqual(Buffer.from(memory.field4),Buffer.from(bytes));api.unlock(memory);api.free(memory);
 world.freeNativePetConstruction(raw);assert.equal(files.diagnostics().openFiles,0);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.diagnostics().globalAllocations,0);
});
