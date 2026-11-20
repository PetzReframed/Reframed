import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdoptionStarterToyConstruction} from './native-adoption-starter-toy-construction.js';
import {createNativeAdoptionBallConstruction} from './native-adoption-ball-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
const modules=new WeakMap(),actors=new WeakMap(),auxiliary=new WeakMap();
// Kind names the EXE class layout (chew Sprite_Chew, toss Sprite_Toss, beach Beach Ball's own Sprite_Ball,
// ragdoll the Sprite_Chew modules with their own bodies: Scarecrow Ragdoll and Unicorn;
// plush the Catz, Dogz and Parrot Plush, Sprite_Chew modules with their own behaviors);
// Fish Bone reuses Sprite_Bone, Driftwood Sprite_Stic and Hair Ball Sprite_Ball
// with the same GetSprite table RVAs, so module-local bodies are selected by container.
const definitions={'Toyz/Snowballz.toy':['snwb',0x3cac,0x48bc,'Sprite_SnwB_B1'],'Toyz/Pirate Flag.toy':['flag',0x3c84,0x3810,'Sprite_Flag_P1'],'Toyz/Gold Hoop.toy':['hoop',0x3c74,0x2790,'Sprite_Hoop_G1'],'Toyz/Silver Hoop.toy':['hoop',0x3c74,0x2790,'Sprite_Hoop_S1'],'Toyz/Mosquito.toy':['fbug',0x3c94,0x242c,'Sprite_FBug_M1'],'Toyz/Beetle.toy':['fbug',0x3c94,0x242c,'Sprite_FBug_B1'],'Toyz/Blue Butterfly.toy':['fbug',0x3c94,0x242c,'Sprite_FBug_B2'],'Toyz/Red Butterfly.toy':['fbug',0x3c94,0x242c,'Sprite_FBug_B3'],'Toyz/Purple Feather.toy':['fthr',0x3c74,0x242c,'Sprite_Fthr_P1'],'Toyz/Red Feather.toy':['fthr',0x3c74,0x242c,'Sprite_Fthr_R1'],'Toyz/Blue Feather.toy':['fthr',0x3c74,0x242c,'Sprite_Fthr_B1'],'Toyz/Milk Bottle.toy':['milk',0x3cb4,0x247c,'Sprite_Milk_X1'],'Toyz/Yarn Ball.toy':['yarn',0x3cdc,0x37a0,'Sprite_Ball_Y1'],'Toyz/Bone.toy':['bone',0x3cb4,0x246c,'Sprite_Bone_X1'],'Toyz/Rubber Star Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_S1'],'Toyz/Fish Bone.toy':['bone',0x3cb4,0x246c,'Sprite_Bone_F1'],'Toyz/Hair Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_H1'],'Toyz/Stick.toy':['stick',0x3cb4,0x2484,'Sprite_Stic_X1'],'Toyz/Driftwood.toy':['stick',0x3cb4,0x2484,'Sprite_Stic_D1'],'Toyz/Tug Toy.toy':['tug',0x3cb4,0x247c,'Sprite_Tugs_X1'],'Toyz/Tennis Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_T1'],'Toyz/Jingle Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_J1'],'Toyz/Soccer Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_S2'],'Toyz/Rubber Duo Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_D1'],'Toyz/Red And Yellow Circus Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_C1'],'Toyz/Striped Circus Ball.toy':['star',0x3c7c,0x243c,'Sprite_Ball_C2'],
 'Toyz/Chewy Sneaker.toy':['chew',0x3c74,0x243c,'Sprite_Chew_K1'],'Toyz/Leprechaun.toy':['chew',0x3c74,0x243c,'Sprite_Chew_L1'],'Toyz/Wool Chew Doll.toy':['chew',0x3c74,0x243c,'Sprite_Chew_W1'],
 'Toyz/Green Flying Disk.toy':['toss',0x3ccc,0x244c,'Sprite_Toss_G1'],'Toyz/Yellow Flying Disk.toy':['toss',0x3ccc,0x244c,'Sprite_Toss_Y1'],'Toyz/Beach Ball.toy':['beach',0x3c84,0x37c4,'Sprite_Ball_B2'],'Toyz/Red Boomerang.toy':['boom',0x3cd4,0x37e4,'Sprite_Toss_B1'],'Toyz/Hermit Crab.toy':['crab',0x3c8c,0x243c,'Sprite_Crab_H1'],'Toyz/Green Message Bottle.toy':['bttl',0x3c7c,0x243c,'Sprite_Bttl_G1'],'Toyz/Clear Message Bottle.toy':['bttl',0x3c7c,0x243c,'Sprite_Bttl_C1'],'Toyz/Brown Message Bottle.toy':['bttl',0x3c7c,0x243c,'Sprite_Bttl_B1'],
 'Toyz/Scarecrow Ragdoll.toy':['ragdoll',0x3c74,0x34ac,'Sprite_Chew_R1'],'Toyz/Unicorn.toy':['ragdoll',0x3c74,0x34ac,'Sprite_Chew_U1'],
 'Toyz/Auto-Rolling Ball.toy':['autoroll',0x3d1c,0x492c,'Sprite_Ball_A1'],
 'Toyz/Catz Plush.toy':['plush',0x3cb4,0x58dc,'Sprite_Chew_C1'],'Toyz/Dogz Plush.toy':['plush',0x3cac,0x48a4,'Sprite_Chew_D1'],'Toyz/Parrot Plush.toy':['plush',0x3cac,0x48a4,'Sprite_Chew_P1']};
function metadata(module){
 const definition=Object.hasOwn(definitions,module?.container??'')?definitions[module.container]:null;if(!definition||!NATIVE_TOY_RESOURCE_INVENTORY.some(row=>row.container===module.container&&row.sha256===module.sha256))return null;
 if(!modules.has(module)){const [kind,size,rva,filmstrip]=definition;modules.set(module,{kind,size,filmstrip,auxiliary:Object.freeze({module,rva}),exports:Object.fromEntries(['GetSprite','GetLoadInfo','GetDLLVersion','GetFilmstrip'].map(name=>[name,Object.freeze({module,name})]))});}
 return modules.get(module);
}
// Original starter and spawned-toy GetSprite exports: selector0 constructs the native actor;
// selectors1..4 construct XDownload only. The owned library is transferred.
export function createNativeStarterToyFactory(world,heap){
 const fail=n=>{throw new Error(`Native starter toy factory requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 function allocate(size){const raw=call('allocateNativePetConstruction',size);if(raw===null||raw===0){const state=call('getRawMemoryErrorState');state.code=1;state.parameter=String(size);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native toy allocation failure.'),{nativeCode:state.code});}const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('shared allocation');memory.bytes(raw).fill(0);return raw;}
 function getSprite(module,info,library){
  const d=metadata(module);if(!d)fail('verified original toy module');const selector=info.field308>>>0;if(selector>4)return null;
  if(selector!==0){const raw=allocate(8),views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);views.pointers.add(0);views.pointers.add(4);const result=views.record(0,8);result.field0={address:0x5aa31c};result.field4=null;result.field0=d.auxiliary;result.field4=library;auxiliary.set(result,d.auxiliary);return result;}
  const raw=allocate(d.size),actor=(d.kind==='milk'||d.kind==='bone'||d.kind==='stick'||d.kind==='tug'||d.kind==='autoroll')?createNativeAdoptionStarterToyConstruction(world).construct(raw,d.kind,module):createNativeAdoptionBallConstruction(world).construct(raw,d.kind,module);
  const table=actor.execution.field0;actors.set(actor,table);
  // Every listed module's root+4 thunk resolves to4a6e30.
  createNativeAdoptionStarterToyInitialization(world).download(actor,info,library);
  return actor;
 }
 function getProcAddress(module,name){const d=metadata(module);return d?d.exports[name]??null:call('getUnknownNativeToyProcAddress',module,name);}
 function invokeExport(module,entry,...args){
  const d=metadata(module);if(!d||entry!==d.exports[entry?.name])return call('invokeUnknownNativeDownloadExport',module,entry,...args);
  if(entry.name==='GetSprite')return getSprite(module,...args);
  if(entry.name==='GetFilmstrip'){const selector=args[0].field308>>>0;if(selector>4)fail('reached GetFilmstrip selector table');const prefix=selector===0?d.filmstrip:'XDownload';return createNativeDownloadFilmstrip(world,heap).load(prefix,args[1]);}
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
