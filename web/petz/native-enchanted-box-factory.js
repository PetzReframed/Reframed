import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeEnchantedBoxConstruction,nativeEnchantedBoxTables,nativeEnchantedBoxLayout,allocateNativeEnchantedBox} from './native-enchanted-box-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from './native-enchanted-box-resource-inventory.js';
const modules=new WeakMap(),actors=new WeakMap(),auxiliaries=new WeakMap();
// The Haunted Box's GetSprite 10004500 (0x3cec, constructor 100016e0), GetLoadInfo 100044d0 and
// GetFilmstrip 100045e0 ('Sprite_HBox_A1') have the Enchanted Box's shape.
function metadata(module){const row=inventory.find(r=>r.container===module?.container);if(!row||module.sha256!==row.sha256)return null;if(!modules.has(module))modules.set(module,{tables:nativeEnchantedBoxTables(module),size:nativeEnchantedBoxLayout(module).size,prefix:module.container==='Toyz/Haunted Box.toy'?'Sprite_HBox_A1':'Sprite_EBox_A1',exports:Object.fromEntries(['GetSprite','GetLoadInfo','GetFilmstrip','GetDLLVersion'].map(name=>[name,Object.freeze({module,name})]))});return modules.get(module);}
// Original GetSprite3fa0..403e, GetLoadInfo3f70..3f9c, GetFilmstrip4080..40a1.
export function createNativeEnchantedBoxFactory(world,heap){
 const previousExport=world.invokeNativeDownloadExport,previousCast=world.castNativeHostToyDownload;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Enchanted Box factory requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Enchanted Box factory requires synchronous ${name}.`);return r;};
 function getSprite(module,info,library){const d=metadata(module);if(!d)throw Error('Native Enchanted Box factory requires verified original module.');const selector=info.field308>>>0;if(selector>4)return null;
  if(selector!==0){const raw=allocateNativeEnchantedBox(world,8),v=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=d.tables.secondary;target.field4=library;auxiliaries.set(target,d.tables.secondary);return target;}
  const raw=allocateNativeEnchantedBox(world,d.size),actor=createNativeEnchantedBoxConstruction(world).construct(raw,module);actors.set(actor,actor.execution.field0);createNativeAdoptionStarterToyInitialization(world).download(actor,info,library);return actor;
 }
 function getProcAddress(module,name){return metadata(module)?.exports[name]??null;}
 function invokeExport(module,entry,...args){const d=metadata(module);if(!d||entry!==d.exports[entry?.name]){if(previousExport)return previousExport.call(world,module,entry,...args);return call('invokeUnknownNativeDownloadExport',module,entry,...args);}
  if(entry.name==='GetSprite')return getSprite(module,...args);
  if(entry.name==='GetLoadInfo')return createNativeBreedLoadInfo(world,heap).getLoadInfo(...args);
  if(entry.name==='GetFilmstrip'){const selector=args[0].field308>>>0;if(selector>4)throw Error('Native Enchanted Box GetFilmstrip requires reached selector table.');return createNativeDownloadFilmstrip(world,heap).load(selector===0?d.prefix:'XDownload',args[1]);}
  return 0x44000004;
 }
 function castDownload(value,from='XDownload',to='ToySprite'){if(value===null||value===0)return null;if(from==='XDownload'&&to==='ToySprite'){if(auxiliaries.has(value)&&value.field0===auxiliaries.get(value))return null;if(actors.has(value)&&value.execution.field0===actors.get(value))return value;}if(previousCast)return previousCast.call(world,value,from,to);return call('castUnknownNativeHostToyDownload',value,from,to);}
 return{getSprite,getProcAddress,invokeExport,castDownload,hostServices:{invokeNativeDownloadExport:invokeExport,castNativeHostToyDownload:castDownload,...createNativeDownloadFilmstrip(world,heap).hostServices}};
}
