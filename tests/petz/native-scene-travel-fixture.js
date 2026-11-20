import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createNativeAreaModulePlatform} from '../../web/petz/native-area-module-platform.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeAreaLookup} from '../../web/petz/native-area-lookup.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createNativeBackYardResourcesFromPayload} from '../../web/petz/native-back-yard-resources.js';
import {createNativeBackYardInitialization} from '../../web/petz/native-back-yard-initialization.js';
import {createNativeSnowSceneResourcesFromPayload} from '../../web/petz/native-snow-scene-resources.js';
import {createNativeSnowSceneInitialization} from '../../web/petz/native-snow-scene-initialization.js';
import {createNativeHauntedMansionResourcesFromPayload} from '../../web/petz/native-haunted-mansion-resources.js';
import {createNativeHauntedMansionInitialization} from '../../web/petz/native-haunted-mansion-initialization.js';
import {createNativeBeachResourcesFromPayload} from '../../web/petz/native-beach-resources.js';
import {createNativeBeachInitialization} from '../../web/petz/native-beach-initialization.js';
import {createNativeSouthSeasResourcesFromPayload} from '../../web/petz/native-south-seas-resources.js';
import {createNativeSouthSeasInitialization} from '../../web/petz/native-south-seas-initialization.js';
import {createNativeSalonResourcesFromPayload} from '../../web/petz/native-salon-resources.js';
import {createNativeSalonInitialization} from '../../web/petz/native-salon-initialization.js';
import {createNativeCircusResourcesFromPayload} from '../../web/petz/native-circus-resources.js';
import {createNativeCircusAreaInitialization} from '../../web/petz/native-circus-area-initialization.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform,createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';

// Scene travel for the original-resource observations, over the
// player-interaction fixture. The scene's data packet is loaded, its Area is
// built through the module's own GetSprite (as Oberon does for every catalog
// row at startup), and the toys the scene loads by name have their module
// LoadInfo registered as downloaded toys (as the startup toy catalog does).
// travel() queues the scene through SetArea (4ceb10), as the Go To menu does;
// ordinary world updates then run the old scene's exit and the new scene's
// entry, which bring the pets along.
const SCENES={
 backYard:{name:'Back Yard',packet:'native_back_yard_resources import native_back_yard_resource_packet as packet',resources:createNativeBackYardResourcesFromPayload,initialization:createNativeBackYardInitialization},
 snowScene:{name:'Snow Scene',packet:'native_snow_scene_resources import native_snow_scene_resource_packet as packet',resources:createNativeSnowSceneResourcesFromPayload,initialization:createNativeSnowSceneInitialization},
 hauntedMansion:{name:'Haunted Mansion',packet:'native_haunted_mansion_resources import native_haunted_mansion_resource_packet as packet',resources:createNativeHauntedMansionResourcesFromPayload,initialization:createNativeHauntedMansionInitialization},
 beach:{name:'Beach',packet:'native_beach_resources import native_beach_resource_packet as packet',resources:createNativeBeachResourcesFromPayload,initialization:createNativeBeachInitialization},
 southSeas:{name:'South Seas',packet:'native_south_seas_resources import native_south_seas_resource_packet as packet',resources:createNativeSouthSeasResourcesFromPayload,initialization:createNativeSouthSeasInitialization},
 salon:{name:'Salon',packet:'native_salon_resources import native_salon_resource_packet as packet',resources:createNativeSalonResourcesFromPayload,initialization:createNativeSalonInitialization},
 circus:{name:'Circus',packet:'native_circus_resources import native_circus_resource_packet as packet',resources:createNativeCircusResourcesFromPayload,initialization:createNativeCircusAreaInitialization},
};
const productionStackNames=[...new Set([...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/world\.getNative(\w+)StackBytes=/g)].map(m=>m[1]))];
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
export async function installOriginalScene(owners,key,{toys=[]}={}){
 const {world,heap,provider,libraries,shell}=owners,scene=SCENES[key];
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json;from server.petz.import_assets import load_project_assets;from server.petz.${scene.packet};print(json.dumps(packet(load_project_assets())))`],{encoding:'utf8',maxBuffer:256*1024*1024});
 assert.equal(result.status,0,result.stderr);
 const resources=await scene.resources({payload:JSON.parse(result.stdout),moduleRegistry:provider.moduleRegistry}),root=text(shell.field38);
 createNativeAreaModulePlatform({provider:resources,world,resourceRoot:root+'\\Resource'});
 await registerToys(owners,toys);
 // Production's individually assigned automatic-stack providers (each takes its size last).
 for(const name of productionStackNames)world[`getNative${name}StackBytes`]??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 const vector={field0:null,field4:0,field8:0};createNativeBreedLoadInfo(world,heap).getLoadInfo(vector,4,`\\Resource\\Area\\${scene.name}.env`,libraries.clone(resources.library));assert.ok(vector.field4>0);
 const member=scene.initialization(world).getSprite(resources.modules[0],nativeLoadInfoRows(vector.field0)[0],libraries.clone(resources.library)),room=createNativeAreaStorage(heap,heap.owner(member),key);
 assert.equal(room.fieldae8,member);assert.equal(createNativeAreaLookup(world).find(world.global66a810,scene.name),room,`the scene registry lists ${scene.name}`);
 return {room,resources,travel:()=>createNativeOberonInitialization(world).request(world.global66a810,ansi(scene.name))};
}
// Registers toy modules' LoadInfo as downloaded toys, so Host toy
// initialization and DLLNew can load them by name: Family Room toy modules from
// the fixture's packet, starter toys (the Stick) from the starter toy packet.
export async function registerToys(owners,names){
 const {world,heap,provider,libraries,source,shell}=owners;
 world.getNativeHostToyLimit??=()=>-1;
 // Production's automatic scratch providers (each takes its size last).
 for(const name of['HostToyInitialization','StarterToyAssets','EdibleInitialization','WeatherMakerInitialization','AdoptionInitialization'])world[`getNative${name}Scratch`]??=(...args)=>new Uint8Array(args.at(-1));
 const root=text(shell.field38)+'\\Resource',registry=createNativeDownloadRegistry(world,heap);
 function install(platform,factory){
  for(const n of['loadLibraryA','loadLibraryExA']){const prior=world[n];world[n]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[n](path,...rest):prior.call(world,path,...rest);}
  for(const n of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[n];world[n]=(module,...rest)=>platform.owns(module)?platform.hostServices[n](module,...rest):prior.call(world,module,...rest);}
  // A cast this factory does not own goes on to the earlier owners.
  const prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>{const saved=world.castUnknownNativeHostToyDownload;world.castUnknownNativeHostToyDownload=(...args)=>prior?prior.call(world,...args):saved.call(world,...args);try{return factory.castDownload(value,...rest)??(prior?prior.call(world,value,...rest):null);}finally{world.castUnknownNativeHostToyDownload=saved;}};
 }
 function register(provider,factory,name){const container=`Toyz/${name}.toy`,path=`\\Resource\\Toyz\\${name}.toy`,modules=provider.modules.filter(m=>m.container===container);
  for(const module of modules)if(!registry.findPath(2,path,0))factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));return modules.length>0;}
 const family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap);
 install(createNativeFamilyRoomToyModulePlatform({provider:family,factory,resourceRoot:root}),factory);
 const rest=names.filter(name=>!register(family,factory,name));
 if(rest.length){
  const result=spawnSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{encoding:'utf8',maxBuffer:256*1024*1024});assert.equal(result.status,0,result.stderr);
  const starter=await createNativeToyResourcesFromPayload({payload:JSON.parse(result.stdout),moduleRegistry:provider.moduleRegistry}),starterFactory=createNativeStarterToyFactory(world,heap);
  install(createNativeStarterToyModulePlatform({provider:starter,factory:starterFactory,resourceRoot:root}),starterFactory);
  for(const name of rest)assert.ok(register(starter,starterFactory,name),`${name} is a Family Room or starter toy module`);
 }
}
