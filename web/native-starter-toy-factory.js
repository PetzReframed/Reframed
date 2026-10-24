import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdoptionStarterToyConstruction} from './native-adoption-starter-toy-construction.js';
import {createNativeAdoptionBallConstruction} from './native-adoption-ball-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
const modules=new WeakMap(),actors=new WeakMap(),auxiliary=new WeakMap();
const definitions=[['milk',0x3cb4,0x247c],['yarn',0x3cdc,0x37a0],['bone',0x3cb4,0x246c],['star',0x3c7c,0x243c]];
function metadata(module){
 const index=NATIVE_TOY_RESOURCE_INVENTORY.findIndex(row=>row.container===module?.container&&row.sha256===module?.sha256);if(index<0||index>=definitions.length)return null;
 if(!modules.has(module)){const [kind,size,rva]=definitions[index];modules.set(module,{kind,size,auxiliary:Object.freeze({module,rva}),exports:Object.fromEntries(['GetSprite','GetLoadInfo','GetDLLVersion','GetFilmstrip'].map(name=>[name,Object.freeze({module,name})]))});}
 return modules.get(module);
}
// Original four GetSprite exports: selector0 constructs the native actor;
// selectors1..4 construct XDownload only. The owned library is transferred.
export function createNativeStarterToyFactory(world,heap){
 const fail=n=>{throw new Error(`Native starter toy factory requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 function allocate(size){const raw=call('allocateNativePetConstruction',size);if(raw===null||raw===0){const state=call('getRawMemoryErrorState');state.code=1;state.parameter=String(size);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native toy allocation failure.'),{nativeCode:state.code});}const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('shared allocation');memory.bytes(raw).fill(0);return raw;}
 function getSprite(module,info,library){
  const d=metadata(module);if(!d)fail('verified original toy module');const selector=info.field308>>>0;if(selector>4)return null;
  if(selector!==0){const raw=allocate(8),views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);views.pointers.add(0);views.pointers.add(4);const result=views.record(0,8);result.field0={address:0x5aa31c};result.field4=null;result.field0=d.auxiliary;result.field4=library;auxiliary.set(result,d.auxiliary);return result;}
  const raw=allocate(d.size),actor=(d.kind==='milk'||d.kind==='bone')?createNativeAdoptionStarterToyConstruction(world).construct(raw,d.kind,module):createNativeAdoptionBallConstruction(world).construct(raw,d.kind,module);
  const table=actor.execution.field0;actors.set(actor,table);
  // All four original module root+4 thunks resolve to4a6e30.
  createNativeAdoptionStarterToyInitialization(world).download(actor,info,library);
  return actor;
 }
 function getProcAddress(module,name){const d=metadata(module);return d?d.exports[name]??null:call('getUnknownNativeToyProcAddress',module,name);}
 function invokeExport(module,entry,...args){
  const d=metadata(module);if(!d||entry!==d.exports[entry?.name])return call('invokeUnknownNativeDownloadExport',module,entry,...args);
  if(entry.name==='GetSprite')return getSprite(module,...args);
  if(entry.name==='GetFilmstrip'){const selector=args[0].field308>>>0;if(selector>4)fail('reached GetFilmstrip selector table');const prefix=selector===0?{milk:'Sprite_Milk_X1',yarn:'Sprite_Ball_Y1',bone:'Sprite_Bone_X1',star:'Sprite_Ball_S1'}[d.kind]:'XDownload';return createNativeDownloadFilmstrip(world,heap).load(prefix,args[1]);}
  if(entry.name==='GetLoadInfo')return createNativeBreedLoadInfo(world,heap).getLoadInfo(...args);
  return call('invokeUnknownNativeDownloadExport',module,entry,...args);
 }
 function castDownload(value,from='XDownload',to='ToySprite'){
  if(from!=='XDownload'||to!=='ToySprite')fail('verified RTTI pair');if(value===null||value===0)return null;
  if(auxiliary.has(value)&&value.field0===auxiliary.get(value))return null;
  const expected=actors.get(value);if(expected&&value.execution.field0===expected)return value;
  return call('castUnknownNativeHostToyDownload',value,from,to);
 }
 return {getSprite,getProcAddress,invokeExport,castDownload,hostServices:{invokeNativeDownloadExport:invokeExport,castNativeHostToyDownload:castDownload}};
}
