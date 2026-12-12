import {withAdoptionVariant} from './native-adoption-variants.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows,nativeLoadInfoStorage,createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
// Complete4ddfe0..4de2a2. Selected slot remains live through loader/init callbacks.
// Filename failure dialog401430 is an explicit synchronous boundary.
export function createNativeAdoptionPetInsertion(world){
 const nil=x=>x===null||x===0,low=x=>Number(x)&255,fail=n=>{throw Error(`Native adoption pet insertion requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals');
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const text=bytes=>{if(typeof bytes==='string')return bytes.split('\0')[0];const end=bytes.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...bytes.subarray(0,end));};
 function virtual(actor,slot,...args){const table=actor.execution.field0;
  if(world.invokeNativeAdoptionInsertionVirtual!==undefined)return call('invokeNativeAdoptionInsertionVirtual',actor,table,slot,...args);
  if(slot===0x4c&&isNativeAdoptionSpriteTable(table))return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(known(table)){if(slot===0x468)return call('initializeNativeBreedNormal',actor,...args);if(slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);}
  return call('invokeUnknownNativeAdoptionInsertionVirtual',actor,table,slot,...args);
 }
 function insert(actor,id,playAction,showErrors,variant=null){
  const h=nativeRuntimeMemoryFor(actor),s=actor.execution;if(!h||!isNativeAdoptionSpriteTable(s?.field0))fail('canonical actual adoption sprite');
  const bytes=call('getNativeAdoptionPetInsertionStackBytes',0x530);if(!(bytes instanceof Uint8Array)||bytes.length!==0x530)fail('1328 automatic bytes');const raw=h.registerStackStorage(bytes),descriptor=nativeLoadInfoStorage(h.bytes(raw,0,0x430));
  createNativeBreedLoadInfo(world).construct(descriptor,-1,null);virtual(actor,0x4c,1);
  const random=call('nextRandom');if(!Number.isInteger(random)||random<0||random>32767)fail('MSVCRT random sample');shell().field370=(((random>>2)%30)+15)*20;
  const prior=shell(),current=shell(),frame=prior.field368,reset=world.resetEvent;current.field36c=frame;
  if(typeof reset!=='function')fail('resetEvent');
  for(const [name,captureFirst] of [['global6597f0',false],['global6597f4',true]]){const watcher=global(name);if(!nil(watcher)){let event;if(captureFirst)event=watcher.field0;watcher.flag14=1;if(!captureFirst)event=watcher.field0;const r=reset.call(world,event);if(r?.then)fail('synchronous resetEvent');}}
  const source=nativeLoadInfoRows(global('global66a598'))[(id|0)-3000];if(!source)fail('selected breed descriptor');copyNativeLoadInfoBytes(descriptor,source,0x430);
  descriptor.field0=world.getUniqueNativeAdoptionPetId===undefined?createNativeAlpoIdAllocation(null,world).getUniqueId(3000):call('getUniqueNativeAdoptionPetId',3000);
  if(world.initializeNativeSavedGuid46cfa0===undefined)createNativeSavedGuid(world).initialize(h.bytes(raw,0x320,16));else call('initializeNativeSavedGuid46cfa0',h.bytes(raw,0x320,16));
  const set=world.setEvent;if(typeof set!=='function')fail('setEvent');
  for(const name of ['global6597f0','global6597f4']){const watcher=global(name);if(!nil(watcher)){const r=set.call(world,watcher.field0);if(r?.then)fail('synchronous setEvent');watcher.flag14=0;}}
  const loaded=world.loadNativeAdoptionInsertionPet===undefined?createNativeDownloadLoading(world,h).load(0,descriptor.field202,descriptor.field308):call('loadNativeAdoptionInsertionPet',0,descriptor.field202,descriptor.field308);
  const pet=nil(loaded)?null:known(loaded.execution?.field0)?loaded:call('castNativeAdoptionInsertionPet',loaded);
  const reference=s['field'+(0x3ce4+(s.field3d04<<4)).toString(16)],links=createNativeReferenceLink(world);
  if(reference.fieldc!==pet){if(reference.field4!==reference)links.detach(reference);reference.fieldc=pet;if(!nil(pet)){const offset=(pet.execution.field130.field4+0x130)|0,head=pet.execution['field'+offset.toString(16)];if(!head)fail('actual Pet reference head');if(world.linkNativeAdoptionInsertionReference===undefined)links.link(reference,head);else call('linkNativeAdoptionInsertionReference',reference,reference.field0,head);}}
  const selected=()=>s['field'+(0x3ce4+(s.field3d04<<4)).toString(16)].fieldc;
  const admitted=selected();
  if(!nil(admitted)){
   const initialize=()=>virtual(admitted,0x468,descriptor,Number(!low(playAction)));
   withAdoptionVariant(admitted,variant,()=>world.nativeBunnyLooks?.withAdoption?world.nativeBunnyLooks.withAdoption(initialize):initialize());
   const live=selected();live.execution.field39a8|=0x200;
   if(low(playAction))virtual(selected(),0x8c8,0x265,1,2);
   s.field3d04=-1;h.releaseStackStorage(raw);return true;
  }
  if(low(playAction)&&low(showErrors)){
   const suffix=descriptor.field310===1?'.dog':'.cat',nameBytes=descriptor.field102,pathBytes=descriptor.field202,rootBytes=shell().field38,message=`${text(rootBytes)}${text(pathBytes)} or ${text(nameBytes)}X${suffix}`;
   if(message.length>=256)fail('bounded failure text');const output=h.bytes(raw,0x430,256);for(let i=0;i<message.length;i++)output[i]=message.charCodeAt(i);output[message.length]=0;
   call('showNativeAdoptionInsertionFailure401430',(descriptor.field314&1)?0x2d:0x2e,output,descriptor.field2,0x159a,0x159b,0x84a50000,1);
  }
  s.field3d04=-1;h.releaseStackStorage(raw);return false;
 }
 return{insert,hostServices:{insertNativeAdoptionPet4ddfe0:insert}};
}
