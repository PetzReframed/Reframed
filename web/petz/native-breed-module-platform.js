import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {retainNativeResourceModule,releaseNativeResourceModule,nativeResourceModuleReferences} from './native-texture-resources.js';
import {NATIVE_BREED_STARTUP_EVIDENCE,isNativeBreedVtable,isNativeBreedChildDigest,nativeBreedEvidenceForDigest} from './native-breed-startup-values.js';
import {NATIVE_PIGS_BUNNIES_FILES,nativePigsBunniesFilePath} from './native-pigs-bunnies.js';
// Host module acquisition for already hash-verified reconstructed breed factories.
// GetSprite's opaque identity is the original export RVA in its canonical module.
export function createNativeBreedModulePlatform({moduleRegistry,resourceRoot,breeds,world}){
 const fail=n=>{throw Error(`Native breed module platform requires ${n}.`);};
 const key=p=>{if(typeof p!=='string'||p.includes('\0')||p.length>=260||[...p].some(c=>c.charCodeAt(0)>127))fail('bounded ANSI path');return p.replaceAll('/','\\').toUpperCase();};
 const root=key(resourceRoot).replace(/\\+$/,''),paths=new Map(),owners=new WeakMap(),acquired=new Map();
 function bind({provider,factory}){
  const module=provider?.modules?.[0],evidence=isNativeBreedChildDigest(module?.sha256)?nativeBreedEvidenceForDigest(module.sha256):NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.sha256===module?.sha256&&module.container.endsWith('/'+row.name)); //a player's breed file answers under its own name with its parent's exports (native-custom-breeds.js)
  if(provider.moduleRegistry!==moduleRegistry||!evidence||!isNativeBreedVtable(factory?.tables?.root)||factory.tables.root.module!==module||typeof factory.getSprite!=='function')fail('canonical verified breed factory');
  nativeResourceModuleReferences(moduleRegistry,module);const path=root+'\\'+key(module.container);
  if(paths.has(path))fail('unique canonical module path');
  paths.set(path,module);owners.set(module,{factory,entry:Object.freeze({module,rva:evidence.getSpriteRva,name:'GetSprite'}),catalog:Object.freeze({module,name:'GetLoadInfo'}),version:Object.freeze({module,name:'GetDLLVersion'})});
 }
 for(const breed of breeds)bind(breed);
 // Adoptable pigs and bunnies (each animal's switch on): the moved byte copies in \Resource\Pigz
 // and \Resource\Bunnyz load the same verified module; the old path of an animal that is on is gone.
 for(const from of Object.keys(NATIVE_PIGS_BUNNIES_FILES)){const to=nativePigsBunniesFilePath(from,world?.nativePigsBunnies);if(to===from)continue;const module=paths.get(key(from));if(module){paths.delete(key(from));paths.set(key(to),module);}}
 function loadLibraryA(path){const module=paths.get(key(path));if(!module)return null;retainNativeResourceModule(moduleRegistry,module);acquired.set(module,(acquired.get(module)??0)+1);return module;}
 function freeLibrary(module){const count=acquired.get(module)??0;if(!count)fail('owned module acquisition');releaseNativeResourceModule(moduleRegistry,module);if(count===1)acquired.delete(module);else acquired.set(module,count-1);return true;}
 function getProcAddress(module,name){if(!(acquired.get(module)>0))fail('acquired breed module');const owner=owners.get(module);return name==='GetSprite'?owner.entry:name==='GetLoadInfo'?owner.catalog:name==='GetDLLVersion'?owner.version:null;}
 function invokeNativeDownloadExport(module,entry,info,library){const owner=owners.get(module);if(!owner||entry!==owner.entry||!(acquired.get(module)>0))fail('captured canonical GetSprite export');return owner.factory.getSprite(info,library);}
 function invokeNativeCatalogLoadInfoExport(module,entry,...args){const owner=owners.get(module);if(!owner||entry!==owner.catalog||!(acquired.get(module)>0))fail('captured canonical GetLoadInfo export');if(!world)fail('explicit catalog world');return createNativeBreedLoadInfo(world).getLoadInfo(...args);}
 function invokeNativeModuleVersion(module,entry){const owner=owners.get(module);if(!owner||entry!==owner.version||!(acquired.get(module)>0))fail('captured canonical GetDLLVersion export');return 0x44000004;}
 function replace(path,next){
  const k=key(path),prior=paths.get(k);
  paths.delete(k);
  try{if(next)bind(next);}catch(error){if(prior)paths.set(k,prior);throw error;}
 }
 return{replace,owns:module=>owners.has(module),handlesPath:path=>paths.has(key(path)),hostServices:{loadLibraryA,loadLibraryExA(path,file,flags){if(file!==null&&file!==0)fail('NULL data-file handle');if(flags!==2)fail('LOAD_LIBRARY_AS_DATAFILE');return loadLibraryA(path);},freeLibrary,getProcAddress,invokeNativeDownloadExport,invokeNativeCatalogLoadInfoExport,invokeNativeModuleVersion},diagnostics:()=>({outstandingModules:[...acquired.values()].reduce((a,b)=>a+b,0)})};
}
