import {createNativeRuntimeModulePlatform}from'../../web/petz/native-runtime-module-platform.js';
import {createNativeAreaLookup}from'../../web/petz/native-area-lookup.js';
import {createBrowserNativeReadFilePlatform}from'../../web/petz/browser-native-read-file-platform.js';
import {createBrowserRuntimeFilesystem}from'../../web/petz/browser-runtime-filesystem.js';
import {createNativeEnchantedBoxResourcesFromPayload}from'../../web/petz/native-enchanted-box-resources.js';
import {createNativeEnchantedBoxFactory}from'../../web/petz/native-enchanted-box-factory.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as boxInventory}from'../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativeToyModulePlatform}from'../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry}from'../../web/petz/native-download-registry.js';
import {createNativeNurseryResourcesFromPayload}from'../../web/petz/native-nursery-resources.js';
import {createNativeAreaModulePlatform}from'../../web/petz/native-area-module-platform.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows}from'../../web/petz/native-breed-load-info.js';
import {createNativeNurseryInitialization}from'../../web/petz/native-nursery-initialization.js';
import {createNativeAreaStorage}from'../../web/petz/native-area-construction.js';
import {nativeNurseryTables}from'../../web/petz/native-nursery-construction.js';

// Original resource installation only: callers retain scene selection, clock,
// rendering and saved-pet namespace ownership. No simulation updates run here.
export async function installOriginalNurseryFixture({world,heap,provider,libraries,shell,source,assert,filesystem,modulePlatforms=[]}){
  const nursery=await createNativeNurseryResourcesFromPayload({payload:source.nursery,moduleRegistry:provider.moduleRegistry}),root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0)));
  const box=await createNativeEnchantedBoxResourcesFromPayload({payload:source.box,moduleRegistry:provider.moduleRegistry}),factory=createNativeEnchantedBoxFactory(world,heap),boxPlatform=createNativeToyModulePlatform({provider:box,factory,resourceRoot:root+'\\Resource'},boxInventory);Object.assign(world,factory.hostServices,createNativeRuntimeModulePlatform([boxPlatform,...modulePlatforms]).hostServices);
  for(const name of['EnchantedBoxConstruction','EnchantedBoxInitialization','EnchantedBoxDestruction','EnchantedBoxProperties','EnchantedBoxPhase','EnchantedBoxDrawing','WaveFileLoading','SoundNamedPlayback'])world['getNative'+name+'StackBytes']??=(_a,n)=>new Uint8Array(n).fill(0xa5);
  world.getNativeDoorChildrenStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeSoundFilePlaybackStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeEnchantedBoxBehaviorStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  const files=source.boxFiles.map(row=>({path:root+'\\Resource\\'+row.relativePath.replaceAll('/','\\'),bytes:new Uint8Array(Buffer.from(row.encoded,'base64'))}));
  if(filesystem===undefined)filesystem=createBrowserRuntimeFilesystem({files,currentDirectory:root});
  else for(const file of files){const parent=file.path.slice(0,file.path.lastIndexOf('\\'));for(const directory of[root+'\\Resource',parent])if(!filesystem.directoryExists(directory))assert.equal(filesystem.createDirectory(directory),1);filesystem.mountFile(file);}
  for(const name of['getCurrentDirectoryA','setCurrentDirectoryA','findFirstFileA','findNextFileA','findClose'])world[name]=filesystem.hostServices[name];const readFiles=createBrowserNativeReadFilePlatform({filesystem,fallback:{...world}});Object.assign(world,readFiles.hostServices);
  world.timeGetTime??=()=>world.nextMilliseconds()>>>0;
  world.getNativePetSaveStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  const registry=createNativeDownloadRegistry(world,heap);factory.invokeExport(box.modules[0],factory.getProcAddress(box.modules[0],'GetLoadInfo'),registry.toyVector,2,'\\Resource\\Toyz\\Enchanted Box.toy',libraries.clone(box.library));
  createNativeAreaModulePlatform({provider:nursery,world,resourceRoot:root+'\\Resource'}); // shares the registered toy/area module platform
  for(const name of['AlpoPhysics','AlpoPhysicsArea','AlpoPhysicsOrder','NurseryInitialization','NurseryLifecycle','NurseryPetTransfer','NurseryProps','FamilyRoomDestruction'])world['getNative'+name+'StackBytes']??=(_a,n)=>new Uint8Array(n).fill(0xa5);
  const vector={field0:null,field4:0,field8:0};createNativeBreedLoadInfo(world,heap).getLoadInfo(vector,4,'\\Resource\\Area\\Nursery.env',libraries.clone(nursery.library));assert.ok(vector.field4>0);
  const member=createNativeNurseryInitialization(world).getSprite(nursery.modules[0],nativeLoadInfoRows(vector.field0)[0],libraries.clone(nursery.library)),room=createNativeAreaStorage(heap,heap.owner(member),'nursery');assert.equal(room.fieldae8,member);assert.equal(room.field0,nativeNurseryTables(nursery.modules[0]).root);assert.equal(room.field65c,2);assert.equal(createNativeAreaLookup(world).find(world.global66a810,'Nursery'),room,'actual scene registry exposes Nursery for pregnancy lifecycle');
  return{room,nursery,box,filesystem};
}
