import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNativeFamilyRoomToyPacket} from './native-family-room-toy-packet.js';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createNativeDownloadLoading} from '../../web/petz/native-download-loading.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';
import {createNativeRuntimeModulePlatform} from '../../web/petz/native-runtime-module-platform.js';

test('original Family Room pillows, post and brush initialize and Showcase loads the Gray Dog Food Bowl',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell})=>{
 const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:loadNativeFamilyRoomToyPacket(),moduleRegistry:provider.moduleRegistry});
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
 // The Showcase's random BringProp action reached this exact LoadInfo entry.
 Object.assign(world,createNativeRuntimeModulePlatform([platform]).hostServices);
 const bowl=toys.modules.find(module=>module.container==='Toyz/Gray Dog Food Bowl.toy');
 const path='\\Resource\\Toyz\\Gray Dog Food Bowl.toy';
 registry.getToyLoadInfo(bowl,path,libraries.clone(createBorrowedNativeResourceLibrary([bowl])));
 const actor=loader.load(2,path,0);
 assert.equal(actor.execution.field3692,10013);
 assert.equal(world.castNativeScreensaverDownloadToy(actor),actor);
}));
