import {retainNativeResourceModule,releaseNativeResourceModule,nativeResourceModuleReferences} from './native-texture-resources.js';
// Data-file acquisition only:479470(flag1) must not resolve or execute exports.
// Paths are explicit installed Resource paths; identities come from the already
// hash-validated registry. No data-file owner can masquerade as a code factory.
export function createNativeResourceDataModulePlatform({provider,modules=provider?.modules,resourceRoot}){
 const registry=provider?.moduleRegistry;if(!registry||!Array.isArray(modules)||typeof resourceRoot!=='string'||!resourceRoot)throw new TypeError('Data module platform requires canonical provider and explicit Resource root.');
 const key=p=>{if(typeof p!=='string'||p.includes('\0')||p.length>=260)throw new TypeError('Data module platform requires bounded ANSI path.');return p.replaceAll('/','\\').toUpperCase();},root=key(resourceRoot).replace(/\\+$/,''),paths=new Map(),owned=new Set(),acquired=new Map();
 for(const module of modules){nativeResourceModuleReferences(registry,module);const path=`${root}\\${key(module.container)}`;if(paths.has(path)&&paths.get(path)!==module)throw Error('Conflicting canonical module path.');paths.set(path,module);owned.add(module);}
 function loadLibraryExA(path,file,flags){if(file!==null&&file!==0)throw Error('Data module requires NULL file.');if(flags!==2)throw Error('Data module requires LOAD_LIBRARY_AS_DATAFILE.');const module=paths.get(key(path));if(!module)return null;retainNativeResourceModule(registry,module);acquired.set(module,(acquired.get(module)??0)+1);return module;}
 function freeLibrary(module){const count=acquired.get(module)??0;if(!owned.has(module)||!count)throw Error('Data module requires owned acquisition.');releaseNativeResourceModule(registry,module);if(count===1)acquired.delete(module);else acquired.set(module,count-1);return true;}
 return {hostServices:{loadLibraryExA,freeLibrary},owns:module=>owned.has(module),handlesPath:path=>paths.has(key(path)),diagnostics:()=>({outstandingModules:[...acquired.values()].reduce((a,b)=>a+b,0)})};
}
