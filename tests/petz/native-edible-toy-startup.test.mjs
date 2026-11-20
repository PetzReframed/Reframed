import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createNativeDownloadLoading} from '../../web/petz/native-download-loading.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';

test('original Milk and Bone complete InitToy with real filmstrips, LnZ, BHD, BDT and scripts in the existing world',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell})=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 // The shared registry is already routed alongside the actual EXE resources.
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const base=Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1');
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:`${base}\\Resource`});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 const registry=createNativeDownloadRegistry(world,heap),loader=createNativeDownloadLoading(world,heap),initialization=createNativeAdoptionStarterToyInitialization(world);
 for(const module of [toys.modules[0],toys.modules[2]]){
  const path=`\\Resource\\${module.container.replaceAll('/','\\')}`,library=libraries.clone(createBorrowedNativeResourceLibrary([module]));
  registry.getToyLoadInfo(module,path,library);
  const toy=loader.load(2,path,0);
  assert.ok(toy,'original module path resolves against the actual shell directory');
  try{initialization.initialize(toy,1,0);}finally{automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));automatic.length=0;}
  const s=toy.execution;assert.equal(s.field0.module,module);assert.ok(s.field3c9c);assert.ok(s.field3080);assert.ok(s.field339c>0);assert.equal(s.field3c60.field110,1);
  assert.equal(toys.diagnostics().outstandingLoads,0);
 }
}));
