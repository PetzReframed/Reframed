import {createNativeCaseToyResourcesFromPayload} from '../../web/petz/native-case-toy-resources.js';
import {createNativeCaseToyFactory} from '../../web/petz/native-case-toy-factory.js';
import {NATIVE_CASE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-case-toy-resource-inventory.js';
import {createNativeToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
// Test composition loads the bounded original catalog through its actual
// DLL GetLoadInfo wrappers. It does not manufacture descriptor flags/IDs.
export async function installOriginalCaseCatalog({world,heap,provider,libraries,shell},payload){
 const toys=await createNativeCaseToyResourcesFromPayload({payload,moduleRegistry:provider.moduleRegistry}),factory=createNativeCaseToyFactory(world,heap),root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),platform=createNativeToyModulePlatform({provider:toys,factory,resourceRoot:root+'\\Resource'},NATIVE_CASE_TOY_RESOURCE_INVENTORY);
 Object.assign(world,factory.hostServices,platform.hostServices);
 if(world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
 const registry=createNativeDownloadRegistry(world,heap);
 for(let i=0;i<toys.modules.length;i++){
  const module=toys.modules[i],path='\\Resource\\'+module.container.replaceAll('/','\\'),owned=libraries.clone(createBorrowedNativeResourceLibrary([module]));
  factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,owned);
 }
 return{toys,factory,platform,registry};
}
