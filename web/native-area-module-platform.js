import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeToyModulePlatform} from './native-starter-toy-module-platform.js';
import {NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY} from './native-family-room-resource-inventory.js';
import {NATIVE_ADOPTION_RESOURCE_INVENTORY} from './native-adoption-resource-inventory.js';
// Both original44-byte GetLoadInfo wrappers forward463880 then delete library.
// Only these verified ENV exports are registered; GetSprite is not substituted.
export function createNativeAreaModulePlatform({provider,world,resourceRoot}){
 const inventory=[NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY[0],NATIVE_ADOPTION_RESOURCE_INVENTORY[0]],module=provider?.modules?.[0],row=inventory.find(x=>x.container===module?.container&&x.sha256===module?.sha256);if(!row)throw Error('Native Area module platform requires verified Family Room or Adoption module.');
 const entries=Object.fromEntries(['GetLoadInfo','GetDLLVersion'].map(name=>[name,Object.freeze({module,name})]));
 const factory={getProcAddress:(owner,name)=>owner===module?entries[name]??null:null,invokeExport(owner,entry,...args){if(owner!==module||entry!==entries[entry?.name])throw Error('Native Area module platform requires canonical captured export.');if(entry.name==='GetDLLVersion')return 0x44000004;return createNativeBreedLoadInfo(world).getLoadInfo(...args);}};
 return createNativeToyModulePlatform({provider,factory,resourceRoot},[row]);
}
