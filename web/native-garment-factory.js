import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY as inventory} from './native-garment-resource-inventory.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGarmentSprite} from './native-garment-sprite.js';
// The bundled clothing modules' GetSprite (100012a0: selector 0 the garment, built by
// native-garment-sprite.js, whose ToySprite or ToySprite3D at +0x20 it returns; 1..4 an 8-byte
// XDownload with the module table, 244c Flat or 247c More; others null), GetLoadInfo (XDownload::GetDefaultLoadInfoFromDLL 463880, then the
// library deleted), GetFilmstrip (GetFilmstripFromDLL 463e00 with the module's name table: selector
// 0 the Sprite_Clot name, 1..4 "XDownload"; Flat modules' table at 10003030, More modules' at
// 10004030) and GetDLLVersion (0x44000004). Kind: the EXE class GetSprite constructs
// (Sprite_Clot_Flat 496bb0, 0x3c94 bytes, or Sprite_Clot_More 496fa0, 0x3cd4 bytes).
export const NATIVE_GARMENT_MODULES=Object.freeze([
 {container:"Clothes/Gray Sweater.clo",kind:'flat',prefixes:["Sprite_Clot_SweaterGray","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Jones Hat ArabHost.clo",kind:'more',prefixes:["Sprite_Clot_HatIndyArabHost","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Jones Knife ArabHost.clo",kind:'more',prefixes:["Sprite_Clot_KnifeIndyArabHost","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Jones Pants ArabHost.clo",kind:'flat',prefixes:["Sprite_Clot_PantsIndyArabHost","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Jones Shirt ArabHost.clo",kind:'flat',prefixes:["Sprite_Clot_ShirtIndyArabHost","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Maroon Sweater.clo",kind:'flat',prefixes:["Sprite_Clot_SweaterMaroon","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Orange Sweater.clo",kind:'flat',prefixes:["Sprite_Clot_SweaterOrange","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Pink Bow.clo",kind:'more',prefixes:["Sprite_Clot_HatBowPink","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Pink Sweater.clo",kind:'flat',prefixes:["Sprite_Clot_SweaterPink","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Plaid Sweater.clo",kind:'flat',prefixes:["Sprite_Clot_SweaterPlaid","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Red Sweater.clo",kind:'flat',prefixes:["Sprite_Clot_SweaterRed","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Sphinx Beard ArabHost.clo",kind:'more',prefixes:["Sprite_Clot_BeardSxArabHost","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Sphinx Hat ArabHost.clo",kind:'more',prefixes:["Sprite_Clot_HatSxArabHost","XDownload","XDownload","XDownload","XDownload"]},
 {container:"Clothes/Sphinx Pants ArabHost.clo",kind:'flat',prefixes:["Sprite_Clot_PantsSxArabHost","XDownload","XDownload","XDownload","XDownload"]}].map(Object.freeze));
const modules=new WeakMap(),actors=new WeakMap(),auxiliaries=new WeakMap();
function metadata(module){const index=NATIVE_GARMENT_MODULES.findIndex(x=>x.container===module?.container);if(index<0||inventory[index]?.container!==module.container||inventory[index].sha256!==module.sha256)return null;if(!modules.has(module))modules.set(module,{...NATIVE_GARMENT_MODULES[index],tokens:Object.fromEntries(['GetSprite','GetLoadInfo','GetFilmstrip','GetDLLVersion'].map(name=>[name,Object.freeze({module,name})]))});return modules.get(module);}
export const nativeGarmentModule=module=>metadata(module);
export function createNativeGarmentFactory(world,heap){
 const previous=world.invokeNativeDownloadExport,previousCast=world.castNativeHostToyDownload;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native garment factory requires ${n}.`);return world[n](...a);};
 function getProcAddress(module,name){return metadata(module)?.tokens[name]??null;}
 function invokeExport(module,entry,...args){const d=metadata(module);if(!d||entry!==d.tokens[entry?.name])return previous?previous.call(world,module,entry,...args):call('invokeUnknownNativeDownloadExport',module,entry,...args);
  if(entry.name==='GetDLLVersion')return 0x44000004;
  if(entry.name==='GetSprite')return getSprite(module,d,...args);
  if(entry.name==='GetLoadInfo')return createNativeBreedLoadInfo(world,heap).getLoadInfo(...args);
  const selector=args[0].field308>>>0;if(selector>=d.prefixes.length)throw Error('Native garment GetFilmstrip requires an allocated selector-table entry.');
  return createNativeDownloadFilmstrip(world,heap).load(d.prefixes[selector],args[1]);
 }
 function getSprite(module,d,info,library){const selector=info.field308>>>0;if(selector>4)return null;
  if(selector!==0){const raw=call('allocateNativePetConstruction',8);if(raw===null||raw===0)return null;nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);const v=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8),table=Object.freeze({module,rva:d.kind==='flat'?0x244c:0x247c});target.field0={address:0x5aa31c};target.field4=null;target.field0=table;target.field4=library;auxiliaries.set(target,table);return target;} //XDownload 463560, InitDownload 4635d0
  const actor=createNativeGarmentSprite(world).construct(module,d.kind,info,library);actors.set(actor,actor.execution.field0);return actor;}
 // XDownload -> ToySprite: the garment's XDownload is its ToySprite's first base, at the same address.
 function castDownload(value,from='XDownload',to='ToySprite'){if(value===null||value===0)return null;if(from==='XDownload'&&to==='ToySprite'){if(auxiliaries.has(value)&&value.field0===auxiliaries.get(value))return null;if(actors.has(value)&&value.execution.field0===actors.get(value))return value;}if(previousCast)return previousCast.call(world,value,from,to);return call('castUnknownNativeHostToyDownload',value,from,to);}
 return{getProcAddress,invokeExport,castDownload,hostServices:{invokeNativeDownloadExport:invokeExport,castNativeHostToyDownload:castDownload,...createNativeDownloadFilmstrip(world,heap).hostServices}};
}
