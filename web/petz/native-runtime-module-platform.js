// Explicit module-platform composition; unknown paths fail native acquisition.
export function createNativeRuntimeModulePlatform(platforms){
 if(!Array.isArray(platforms)||platforms.some(p=>typeof p.owns!=='function'||typeof p.handlesPath!=='function'))throw Error('Native runtime modules require explicit owner/path platforms.');
 const owner=module=>{const p=platforms.find(p=>p.owns(module));if(!p)throw Error('Native runtime modules require a registered owner.');return p;};
 const service=(p,name,...args)=>{if(typeof p.hostServices[name]!=='function')throw Error(`Native runtime modules require ${name}.`);return p.hostServices[name](...args);};
 const hostServices={loadLibraryA(path){const p=platforms.find(p=>p.handlesPath(path));return p?service(p,'loadLibraryA',path):null;},loadLibraryExA(path,file,flags){const p=platforms.find(p=>p.handlesPath(path));return p?service(p,'loadLibraryExA',path,file,flags):null;},freeLibrary:module=>service(owner(module),'freeLibrary',module),getProcAddress:(module,name)=>service(owner(module),'getProcAddress',module,name),invokeNativeCatalogLoadInfoExport:(module,...args)=>service(owner(module),'invokeNativeCatalogLoadInfoExport',module,...args),invokeNativeDownloadExport:(module,...args)=>service(owner(module),'invokeNativeDownloadExport',module,...args)};
 hostServices.castNativeScreensaverDownloadToy=value=>{
  if(value===null||value===0)return null;
  const module=(value.execution?.field0??value.field0).module;
  const platform=owner(module);
  return platform.hostServices.castToyDownload?.(module,value)??null;
 };
 return{hostServices};
}
