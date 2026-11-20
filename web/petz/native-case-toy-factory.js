import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {NATIVE_CASE_TOY_RESOURCE_INVENTORY as inventory,NATIVE_CASE_TOY_EXPORTS as definitions} from './native-case-toy-resource-inventory.js';
// Verified GetLoadInfo/GetFilmstrip export wrappers only. These entries do
// not claim a GetSprite implementation for any of the eight modules.
const modules=new WeakMap();
function metadata(module){const index=inventory.findIndex(x=>x.container===module?.container&&x.sha256===module?.sha256);if(index<0)return null;if(!modules.has(module))modules.set(module,{...definitions[index],tokens:Object.fromEntries(['GetLoadInfo','GetFilmstrip','GetDLLVersion'].map(name=>[name,Object.freeze({module,name})]))});return modules.get(module);}
export function createNativeCaseToyFactory(world,heap){
 const previous=world.invokeNativeDownloadExport;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case toy factory requires ${n}.`);return world[n](...a);};
 function getProcAddress(module,name){return metadata(module)?.tokens[name]??null;}
 function invokeExport(module,entry,...args){const d=metadata(module);if(!d||entry!==d.tokens[entry?.name])return previous?previous.call(world,module,entry,...args):call('invokeUnknownNativeDownloadExport',module,entry,...args);
  if(entry.name==='GetDLLVersion')return d.version;
  if(entry.name==='GetLoadInfo')return createNativeBreedLoadInfo(world,heap).getLoadInfo(...args);
  const selector=args[0].field308>>>0;if(selector>=d.prefixes.length)throw Error('Native Case GetFilmstrip requires an allocated selector-table entry.');
  return createNativeDownloadFilmstrip(world,heap).load(d.prefixes[selector],args[1]);
 }
 return{getProcAddress,invokeExport,hostServices:{invokeNativeDownloadExport:invokeExport,...createNativeDownloadFilmstrip(world,heap).hostServices}};
}
