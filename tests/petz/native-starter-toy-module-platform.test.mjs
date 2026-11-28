import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {nativeResourceModuleReferences} from '../../web/petz/native-texture-resources.js';
const root=fileURLToPath(new URL('../..',import.meta.url)),result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(result.status,0,result.stderr);const payload=JSON.parse(result.stdout);
test('module acquisition shares verified canonical owners and balances real registry references',async()=>{
 const provider=await createNativeToyResourcesFromPayload({payload}),factory=createNativeStarterToyFactory({}),platform=createNativeStarterToyModulePlatform({provider,factory,resourceRoot:'C:\\Petz\\Resource'}),h=platform.hostServices;
 const module=provider.modules[0],before=nativeResourceModuleReferences(provider.moduleRegistry,module);
 assert.equal(h.loadLibraryA('c:/petz/resource/toyz/milk bottle.toy'),module);assert.equal(h.loadLibraryExA('C:\\Petz\\Resource\\Toyz\\Milk Bottle.toy',null,2),module);assert.equal(nativeResourceModuleReferences(provider.moduleRegistry,module),before+2);
 assert.equal(h.getProcAddress(module,'GetSprite'),factory.getProcAddress(module,'GetSprite'));assert.equal(h.getProcAddress(module,'missing'),null);
 const second=createNativeStarterToyModulePlatform({provider,factory,resourceRoot:'C:\\Petz\\Resource'});second.hostServices.freeLibrary(module);h.freeLibrary(module);assert.equal(nativeResourceModuleReferences(provider.moduleRegistry,module),before);assert.equal(platform.diagnostics().outstandingModules,0);assert.throws(()=>h.freeLibrary(module),/owned acquisition/);assert.throws(()=>h.getProcAddress(module,'GetSprite'),/acquired original/);
});
test('unknown paths, foreign owners and altered provider order cannot become native acquisitions',async()=>{
 const provider=await createNativeToyResourcesFromPayload({payload}),factory=createNativeStarterToyFactory({}),platform=createNativeStarterToyModulePlatform({provider,factory,resourceRoot:'.\\Resource'}),h=platform.hostServices;
 assert.equal(h.loadLibraryA('.\\Resource\\Toyz\\unknown.toy'),null);assert.equal(h.loadLibraryA('.\\Resource\\common.dll'),null);assert.throws(()=>h.freeLibrary({...provider.modules[0]}),/known module owner/);assert.throws(()=>h.loadLibraryExA('x',null,0),/flag2/);
 assert.throws(()=>createNativeStarterToyModulePlatform({provider:{...provider,modules:[provider.modules[1],...provider.modules.slice(1)]},factory,resourceRoot:'.\\Resource'}),/ordering/);assert.equal(platform.diagnostics().outstandingModules,0);
});

import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeResourceLibrary,createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createNativeDownloadLoading} from '../../web/petz/native-download-loading.js';
import {createNativeRuntimeModulePlatform} from '../../web/petz/native-runtime-module-platform.js';
test('original packets parse then acquire and construct all four native actors through the actual loader',async()=>{
 const provider=await createNativeToyResourcesFromPayload({payload}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),error={code:0,parameter:''},world={...heap.hostServices,...provider.hostServices,global66a348:null,global66a34c:0,global66a350:0,getNativeLoadInfoStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>null,updateInitGasGuage(){},getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic:()=>assert.fail('native failure'),nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider,factory,resourceRoot:'.\\Resource'});Object.assign(world,createNativeRuntimeModulePlatform([platform]).hostServices);
 const libraries=createNativeResourceLibrary(world);world.getRawMemoryLibrary=value=>libraries.clone(value);world.getRawMemoryLibraryHandles=value=>libraries.handles(value);
 const registry=createNativeDownloadRegistry(world,heap),loader=createNativeDownloadLoading(world,heap);
 for(const module of provider.modules.slice(0,4)){
  const path=`\\Resource\\${module.container.replaceAll('/','\\')}`,library=libraries.clone(createBorrowedNativeResourceLibrary([module]));registry.getToyLoadInfo(module,path,library);
  const actor=loader.load(2,path,0);assert.equal(actor.execution.field0.module,module);assert.equal(actor.execution.field4.field10,module);assert.equal(factory.castDownload(actor),actor);assert.equal(actor.execution.field4.field14,null);
  assert.equal(world.castNativeScreensaverDownloadToy(actor),actor);
  const auxiliary=world.invokeNativeDownloadExport(module,world.getProcAddress(module,'GetSprite'),{field308:1},actor.execution.field4);
  assert.equal(world.castNativeScreensaverDownloadToy(auxiliary),null);
 }
 assert.equal(world.global66a34c,4);assert.equal(platform.diagnostics().outstandingModules,4);assert.equal(provider.diagnostics().outstandingLoads,0);
 // These actors and their native Small libraries intentionally remain alive.
 assert.ok(heap.diagnostics().allocatedBytes>0);
});

test('catalog export bridge rejects forged tokens and unacquired modules before dispatch',async()=>{const provider=await createNativeToyResourcesFromPayload({payload}),factory=createNativeStarterToyFactory({}),platform=createNativeStarterToyModulePlatform({provider,factory,resourceRoot:'C:\\Petz\\Resource'}),h=platform.hostServices,module=provider.modules[0],entry=factory.getProcAddress(module,'GetLoadInfo');assert.throws(()=>h.invokeNativeCatalogLoadInfoExport(module,entry),/acquired original/);h.loadLibraryA('C:\\Petz\\Resource\\'+module.container.replaceAll('/','\\'));assert.throws(()=>h.invokeNativeCatalogLoadInfoExport(module,{...entry}),/captured canonical/);h.freeLibrary(module);assert.equal(platform.diagnostics().outstandingModules,0);});
test('a module registered by a later wrapper platform keeps the earlier factory exports the wrapper lacks',async()=>{
 const {createNativeToyModulePlatform}=await import('../../web/petz/native-starter-toy-module-platform.js');
 const provider=await createNativeToyResourcesFromPayload({payload}),factory=createNativeStarterToyFactory({}),platform=createNativeStarterToyModulePlatform({provider,factory,resourceRoot:'C:/Petz/Resource'});
 const module=provider.modules.find(m=>m.container==='Toyz/Tennis Ball.toy'),filmstrip=Object.freeze({name:'GetFilmstrip'}),wrapper={getProcAddress:(m,name)=>m===module&&name==='GetFilmstrip'?filmstrip:null,invokeExport:()=>'wrapper'};
 const later=createNativeToyModulePlatform({provider:{moduleRegistry:provider.moduleRegistry,modules:[module]},factory:wrapper,resourceRoot:'C:/Petz/Resource'},[{container:module.container,sha256:module.sha256}]),h=later.hostServices;
 assert.equal(h.loadLibraryA('C:/Petz/Resource/Toyz/Tennis Ball.toy'),module);
 assert.equal(h.getProcAddress(module,'GetFilmstrip'),filmstrip);assert.equal(h.invokeNativeDownloadExport(module,filmstrip),'wrapper');
 assert.equal(h.getProcAddress(module,'GetSprite'),factory.getProcAddress(module,'GetSprite'));assert.ok(h.getProcAddress(module,'GetSprite'));
 assert.equal(platform.hostServices.getProcAddress(module,'GetSprite'),factory.getProcAddress(module,'GetSprite'));h.freeLibrary(module);
});
