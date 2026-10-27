import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createNativeDownloadLoading} from '../web/native-download-loading.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {createNativeAdoptionStarterToyInitialization} from '../web/native-adoption-starter-toy-initialization.js';

test('original Family Room Pillow pair, Post and Brush complete descriptor loading and full InitToy',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell})=>{
 const root=fileURLToPath(new URL('..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from petz.import_assets import load_project_assets;from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet;print(json.dumps(native_family_room_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 // The shared registry is already routed alongside the actual EXE resources.
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const base=Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1');
 const factory=createNativeFamilyRoomToyFactory(world,heap),platform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot:`${base}\\Resource`});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativePillowAssetsScratch=scratch;
 const registry=createNativeDownloadRegistry(world,heap),loader=createNativeDownloadLoading(world,heap),initialization=createNativeAdoptionStarterToyInitialization(world);
 const originalCount=world.global66a810.field50;let position=0;
 for(const module of [toys.modules[2],toys.modules[3],toys.modules[4],toys.modules[5]]){
  const path=`\\Resource\\${module.container.replaceAll('/','\\')}`,library=libraries.clone(createBorrowedNativeResourceLibrary([module]));
  registry.getToyLoadInfo(module,path,library);
  const toy=loader.load(2,path,0);
  assert.ok(toy,'original module path resolves against the actual shell directory');
  try{initialization.initialize(toy,1,0);}finally{automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));automatic.length=0;}
  const s=toy.execution;assert.equal(s.field0.module,module);assert.equal(s.field3c24.field110,1);assert.equal(s.field3c60.field110,1);assert.equal(s.field3692,[10042,10044,10039,10022][position++]);
  assert.equal(toys.diagnostics().outstandingLoads,0);
 }
 assert.equal(world.global66a810.field50,originalCount+4);assert.equal(heap.stackDiagnostics().frames,0);
}));
