import {createNativeClothingResourcesFromPayload} from './native-clothing-resources.js';
// Clothing modules named by installed breeds' [Flat Clothing] rows. Their
// original CLZ/BMP resources share the application's module registry, so an
// Adoption Center pet that arrives wearing a sweater acquires the real module.
export async function createNativeClothingModulePlatform({packets,moduleRegistry,resourceRoot}){
 if(!Array.isArray(packets))throw Error('Native clothing modules require the application clothing packets.');
 const owners=[];for(const payload of packets)owners.push(await createNativeClothingResourcesFromPayload({payload,clothingId:payload?.clothingId,moduleRegistry,resourceRoot}));
 const key=value=>String(value).replaceAll('/','\\').toUpperCase(),root=key(resourceRoot).replace(/\\+$/,'');
 const clothes=new Set(owners.map(o=>o.modules[0])),paths=new Set([...clothes].map(m=>`${root}\\${key(m.container)}`));
 const hostServices=owners[0]?.hostServices??{};
 return{owns:module=>clothes.has(module),handlesPath:path=>paths.has(key(path)),hostServices,diagnostics:()=>owners[0]?.diagnostics()??{}};
}
