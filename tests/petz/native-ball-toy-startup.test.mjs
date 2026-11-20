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

test('original Yarn and Rubber complete InitToy in existing world',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell,names})=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource'});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 const registry=createNativeDownloadRegistry(world,heap),loader=createNativeDownloadLoading(world,heap),initialization=createNativeAdoptionStarterToyInitialization(world);
 for(const module of [toys.modules[1],toys.modules[3]]){
  const path=`\\Resource\\${module.container.replaceAll('/','\\')}`,library=libraries.clone(createBorrowedNativeResourceLibrary([module]));
  registry.getToyLoadInfo(module,path,library);
  const toy=loader.load(2,path,0);
  const samples=[],random=world.nextRandom;world.nextRandom=(...args)=>{const value=random.apply(world,args);samples.push(value);return value;};
  try{initialization.initialize(toy,1,0);}finally{world.nextRandom=random;automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));automatic.length=0;}
  const s=toy.execution;assert.equal(s.field0.module,module);assert.equal(s.field3c24.field110,1);assert.equal(s.field3c60.field110,1);
  const yarn=module===toys.modules[1];assert.equal(samples.length,yarn?11:((samples[9]>>2)%100<=4?10:11));
  assert.equal(s.field3ae4,((samples[0]>>2)%11)+(yarn?35:40));
  assert.equal(s.field3ae8,((samples[1]>>2)%11)+(yarn?35:40));
  assert.equal(Buffer.from(s.field3b64.field32a.subarray(0,s.field3b64.field32a.indexOf(0))).toString(),'Crib');assert.equal(s.field3b58.fieldc,s.field3b64);
  assert.ok(Array.from(heap.pointerWords(s.field3b64.field110)).slice(0,s.field3b64.field114).includes(toy));
  assert.notEqual(s.field3c24,s.field3c60);
  assert.equal(toys.diagnostics().outstandingLoads,0);assert.equal(names.diagnostics().outstandingLoads,0);
 }
}));
