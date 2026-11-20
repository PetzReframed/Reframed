import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';

// DownloadInfo::Load463600. FindLoadInfo borrows its row; a successful export
// receives an owned Small library. No exception/failure cleanup is invented.
export function createNativeDownloadLoading(world,heap){
 const fail=name=>{throw new Error(`Native download loading requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const nil=value=>value===null||value===0;
 function load(type,path,selector){
  const info=createNativeDownloadRegistry(world,heap).findPath(type,path,selector);
  if(nil(info)){call('reportNativeDownloadNotFound',0x640ac4,path,selector);return null;}
  if(info.field310===1)type=1;
  const module=createNativeModuleLoading(world).load(call('getShlGlobals'),path,0,-1,-1);
  if(nil(module))return null;
  const entry=call('getProcAddress',module,type===3?'GetFilmstrip':'GetSprite');
  if(nil(entry)){call('freeLibrary',module);return null;}
  const libraries=createNativeResourceLibrary(world),raw=libraries.allocateObject(0x1c);
  if(nil(raw)){
   const state=call('getRawMemoryErrorState');state.parameter='28';state.code=1;
   call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
   throw Object.assign(new Error('Native download library allocation failure.'),{nativeCode:state.code,parameter:state.parameter});
  }
  const library=libraries.constructSmall(raw,module,null);
  return call('invokeNativeDownloadExport',module,entry,info,library);
 }
 return {load,hostServices:{loadNativeHostToyDownload:load}};
}
