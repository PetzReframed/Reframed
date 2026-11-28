import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
import {retainNativeResourceModule,releaseNativeResourceModule,nativeResourceModuleReferences} from './native-texture-resources.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
const registries=new WeakMap();
const fail=message=>{throw new Error(`Native starter toy module platform requires ${message}.`);};
const pathKey=path=>{if(typeof path!=='string'||path.includes('\0')||path.length>=260||[...path].some(c=>c.charCodeAt(0)>127))fail('bounded ANSI module path');return path.replaceAll('/','\\').toUpperCase();};
// Platform module acquisition over preverified data. Retains canonical registry
// owners; the engine still creates/destroys native libraries and unload queues.
export function createNativeToyModulePlatform({provider,factory,resourceRoot},inventory){
 const registry=provider?.moduleRegistry;if(!registry||typeof factory?.getProcAddress!=='function')fail('canonical provider and native export factory');
 const root=pathKey(resourceRoot).replace(/\\+$/,'');if(!root)fail('explicit Resource root');
 let state=registries.get(registry);if(!state){state={paths:new Map(),owners:new Set(),factories:new Map(),acquired:new Map(),loads:0,releases:0};registries.set(registry,state);}
 const entries=[];
 for(let i=0;i<inventory.length;i++){
  const module=provider.modules[i],expected=inventory[i];
  if(module?.container!==expected.container||module.sha256!==expected.sha256)fail('original toy module ordering');
  nativeResourceModuleReferences(registry,module);
  const path=`${root}\\${pathKey(module.container)}`,previous=state.paths.get(path);if(previous&&previous!==module)fail('canonical path owner conflict');entries.push([path,module]);
 }
 for(const [path,module] of entries){state.paths.set(path,module);state.owners.add(module);state.factories.set(module,[...(state.factories.get(module)??[]),factory]);}
 // A module shared by several platforms (a Case default toy is also a starter or
 // Family Room toy) keeps every factory: an export comes from the latest one
 // that offers it, so the Case thumbnail wrappers do not hide GetSprite.
 const exporter=(module,name)=>{const list=state.factories.get(module);for(let i=list.length-1;i>=0;i--)if(list[i].getProcAddress(module,name))return list[i];return null;};
 function load(path){const module=state.paths.get(pathKey(path));if(!module)return null;retainNativeResourceModule(registry,module);state.acquired.set(module,(state.acquired.get(module)??0)+1);state.loads++;return module;}
 function free(module){if(!state.owners.has(module))fail('known module owner');const count=state.acquired.get(module)??0;if(!count)fail('owned acquisition');releaseNativeResourceModule(registry,module);if(count===1)state.acquired.delete(module);else state.acquired.set(module,count-1);state.releases++;return true;}
 const hostServices={invokeNativeDownloadExport(module,entry,...args){if(!state.owners.has(module)||!(state.acquired.get(module)>0))fail('acquired original module');const factory=exporter(module,entry?.name);if(!factory||entry!==factory.getProcAddress(module,entry?.name))fail('captured canonical export');return factory.invokeExport(module,entry,...args);},invokeNativeCatalogLoadInfoExport(module,entry,...args){if(!state.owners.has(module)||!(state.acquired.get(module)>0))fail('acquired original module');const factory=exporter(module,'GetLoadInfo');if(!factory||entry!==factory.getProcAddress(module,'GetLoadInfo'))fail('captured canonical GetLoadInfo entry');return factory.invokeExport(module,entry,...args);},loadLibraryA:load,loadLibraryExA(path,file,flags){if(file!==null&&file!==0)fail('null file handle');if(flags!==2)fail('data-file flag2');return load(path);},freeLibrary:free,getProcAddress(module,name){if(!state.owners.has(module)||!(state.acquired.get(module)>0))fail('acquired original module');return exporter(module,name)?.getProcAddress(module,name)??null;}};
 hostServices.castToyDownload=(module,value)=>exporter(module,'GetSprite').castDownload(value,'XDownload','ToySprite');
 return {owns:module=>state.owners.has(module),handlesPath:path=>state.paths.has(pathKey(path)),hostServices,diagnostics:()=>({loads:state.loads,releases:state.releases,outstandingModules:[...state.acquired.values()].reduce((a,b)=>a+b,0)})};
}

// Toy rows only: the shared Rez row is a data module, not a GetSprite export owner.
const toyModule=row=>row?.container?.startsWith('Toyz/');
export const createNativeStarterToyModulePlatform=options=>createNativeToyModulePlatform({...options,provider:options?.provider&&{moduleRegistry:options.provider.moduleRegistry,modules:options.provider.modules?.filter(toyModule)}},NATIVE_TOY_RESOURCE_INVENTORY.filter(toyModule));
export const createNativeFamilyRoomToyModulePlatform=options=>createNativeToyModulePlatform(options,NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY);
