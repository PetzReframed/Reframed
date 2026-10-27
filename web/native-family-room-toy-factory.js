import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from './native-family-room-toy-construction.js';
import {createNativeFamilyRoomPictureFrame} from './native-family-room-picture-frame.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from './native-family-room-toy-resource-inventory.js';
const modules=new WeakMap(),actors=new WeakMap(),auxiliaries=new WeakMap();
const definitions=[[0x3cac,0x27a4,'Sprite_Cloc_C1'],[0x402c,0x243c,'Sprite_Pict_Y1'],[0x3c74,0x249c,'Sprite_Pill_W1'],[0x3c74,0x243c,'Sprite_Post_W1'],[0x3c74,0x249c,'Sprite_Pill_B1'],[0x3c74,0x243c,'Sprite_Brus_D1'],[0x3c94,0x2454,'Sprite_Bowl_D2'],[0x3c94,0x2454,'Sprite_Bowl_D1'],[0x3c94,0x2454,'Sprite_Bowl_C2'],[0x3c94,0x2454,'Sprite_Bowl_C1'],[0x3c94,0x2454,'Sprite_Bowl_T1'],[0x3c94,0x2454,'Sprite_Bowl_W2'],[0x3c94,0x2454,'Sprite_Bowl_W1'],[0x3c84,0x34bc,'Sprite_TBox_B1',0x3c74,'Sprite_Trea_B1'],[0x3c84,0x34bc,'Sprite_TBox_O1',0x3c74,'Sprite_Trea_O1'],[0x3c84,0x34bc,'Sprite_TBox_H1',0x3c7c,'Sprite_Trea_H1'],[0x3c84,0x34bc,'Sprite_TBox_C1',0x3c74,'Sprite_Trea_C1'],[0x3c84,0x34cc,'Sprite_TBox_C2',0x3c74,'Sprite_Trea_C2'],[0x3c84,0x34bc,'Sprite_TBox_F1',0x3c74,'Sprite_Trea_F1'],[0x3c84,0x34bc,'Sprite_TBox_L1',0x3c74,'Sprite_Trea_L1'],[0x3c84,0x34d4,'Sprite_TBox_O2',0x3c74,'Sprite_Trea_O2'],[0x3c84,0x34cc,'Sprite_TBox_P1',0x3c74,'Sprite_Trea_P1'],[0x3c84,0x34cc,'Sprite_TBox_B2',0x3c74,'Sprite_Trea_B2'],[0x3c84,0x34cc,'Sprite_TBox_S1',0x3c74,'Sprite_Trea_S1'],[0x3c74,0x34ac,'Sprite_Food_C1',0x3c7c,'Sprite_Crum_C1'],[0x3c84,0x2454,'Sprite_HotC_H1'],[0x3c84,0x2454,'Sprite_HotC_S1'],[0x3c84,0x2454,'Sprite_HotC_S2'],[0x3c7c,0x34bc,'Sprite_Spra_W1',0x3c84,'Sprite_Mist_W1'],[0x3c7c,0x34bc,'Sprite_Spra_F1',0x3c84,'Sprite_Mist_F1'],[0x3c7c,0x34bc,'Sprite_Spra_P1',0x3c84,'Sprite_Mist_P1'],[0x3c7c,0x3500,'Sprite_Spra_L1',0x3c84,'Sprite_Mist_L1'],[0x3cf4,0x6910,'Sprite_MBox_H1']];
function metadata(module){const index=inventory.findIndex(row=>row.container===module?.container&&row.sha256===module?.sha256);if(index<0)return null;if(!modules.has(module)){const[size,rva,prefix,treatSize,treatPrefix]=definitions[index];modules.set(module,{index,size,prefix,treatSize,treatPrefix,auxiliary:Object.freeze({module,rva}),exports:Object.fromEntries(['GetSprite','GetLoadInfo','GetFilmstrip','GetDLLVersion'].map(name=>[name,Object.freeze({module,name})]))});}return modules.get(module);}
export function createNativeFamilyRoomToyFactory(world,heap){
 const previousExport=world.invokeNativeDownloadExport,previousCast=world.castNativeHostToyDownload;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Family Room toy factory requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Family Room toy factory requires synchronous ${name}.`);return result;};
 function allocate(size){const raw=call('allocateNativePetConstruction',size);if(raw===null||raw===0){const state=call('getRawMemoryErrorState');state.code=1;state.parameter=String(size);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Family Room toy allocation failure.'),{nativeCode:state.code});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
 function getSprite(module,info,library){const d=metadata(module);if(!d)throw Error('Native Family Room toy factory requires original module.');const selector=info.field308>>>0;if(selector>4)return null;
  // Treat box modules construct the dispensed Sprite_Trea at selector 1, Cheese its Sprite_Crum
  // and each spray bottle its Sprite_Mist.
  if(selector===1&&d.treatSize){const raw=allocate(d.treatSize),actor=createNativeFamilyRoomToyConstruction(world).construct(raw,module,true);actors.set(actor,actor.execution.field0);createNativeAdoptionStarterToyInitialization(world).download(actor,info,library);return actor;}
  if(selector!==0){const raw=allocate(8),v=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=d.auxiliary;target.field4=library;auxiliaries.set(target,d.auxiliary);return target;}
  const raw=allocate(d.size),actor=d.index===1?createNativeFamilyRoomPictureFrame(world).construct(raw,module):createNativeFamilyRoomToyConstruction(world).construct(raw,module);actors.set(actor,actor.execution.field0);createNativeAdoptionStarterToyInitialization(world).download(actor,info,library);return actor;
 }
 function getProcAddress(module,name){return metadata(module)?.exports[name]??null;}
 function invokeExport(module,entry,...args){const d=metadata(module);if(!d||entry!==d.exports[entry?.name]){if(previousExport)return previousExport.call(world,module,entry,...args);return call('invokeUnknownNativeDownloadExport',module,entry,...args);}
  if(entry.name==='GetSprite')return getSprite(module,...args);
  if(entry.name==='GetLoadInfo')return createNativeBreedLoadInfo(world,heap).getLoadInfo(...args);
  if(entry.name==='GetFilmstrip'){const selector=args[0].field308>>>0;if(selector>4)throw Error('Native Family Room GetFilmstrip requires reached selector table.');return createNativeDownloadFilmstrip(world,heap).load(selector===0?d.prefix:selector===1&&d.treatPrefix?d.treatPrefix:'XDownload',args[1]);}
  return call('invokeUnknownNativeDownloadExport',module,entry,...args);
 }
 function castDownload(value,from='XDownload',to='ToySprite'){if(value===null||value===0)return null;if(from==='XDownload'&&to==='ToySprite'){if(auxiliaries.has(value)&&value.field0===auxiliaries.get(value))return null;if(actors.has(value)&&value.execution.field0===actors.get(value))return value;}if(previousCast)return previousCast.call(world,value,from,to);return call('castUnknownNativeHostToyDownload',value,from,to);}
 return{getSprite,getProcAddress,invokeExport,castDownload,hostServices:{invokeNativeDownloadExport:invokeExport,castNativeHostToyDownload:castDownload,...createNativeDownloadFilmstrip(world,heap).hostServices}};
}
