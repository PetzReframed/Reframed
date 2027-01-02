import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// ENV10002dd0: inherited Area update precedes background state and timed events.
export function createNativeAdoptionAreaUpdate(world,updateScenePhase){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Adoption Area update requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Adoption Area update requires synchronous ${n}.`);return r;};
 //10002f18..10003120: AdjMatch(2 == 3), fewer than two direct children,
 //then DLLNew(Flowers,selector1), ToySprite RTTI and offscreen placement.
 function flowers(area,heap,raw,random,shellGetter){
  const predicates=createNativeAdjectivePredicate(world),predicate=predicates.construct(heap.bytes(raw,0x2c,0x34),0);let count;
  try{const values=new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,0x60);values.setInt32(0xc,3,true);values.setInt32(8,0,true);values.setInt32(4,2,true);predicates.appendPointers(predicate,heap.bytes(raw,4,4),heap.bytes(raw,8,4),heap.bytes(raw,0xc,4));
   const proxy=new Proxy(world,{get(target,name){if(name==='invokeNativeSceneCandidatePredicate')return(p,t,slot,...a)=>createNativeAdjectivePredicate(proxy).invoke(p,t,slot,...a);if(name==='invokeNativeAdjectivePredicateActorVirtual')return(a,t,slot,...args)=>createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}});
   count=createNativeSceneCandidateQuery(proxy).count(world.global66a810.field4.fieldc,predicate,0);
  }catch(error){if(Number.isInteger(error?.nativeCode))predicates.destroy(predicate);throw error;}
  heap.bytes(raw,3,1)[0]=Number(count<2);predicates.destroy(predicate);if(heap.bytes(raw,3,1)[0]===0)return;
  const path=Uint8Array.from([...String.raw`\Resource\Toyz\Flowers.toy`].map(c=>c.charCodeAt(0)).concat(0));
  const loaded=world.loadNativeAdoptionFlowerToy===undefined?createNativeDownloadLoading(world,heap).load(2,path,1):call('loadNativeAdoptionFlowerToy',2,path,1);
  const captured=loaded?.execution?.field0??loaded?.field0,toy=world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(captured)?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');if(toy===null||toy===0)return; //a known toy class (the butterfly) casts to itself
  const sample=()=>random.call(world)>>2,shell=()=>shellGetter.call(world);let x,y;
  if(sample()%2!==0){x=sample()%2!==0?(shell().field2b4+10)|0:-10;const captured=shell();y=sample()%captured.field2b8;}
  else{const captured=shell();x=sample()%captured.field2b4;y=sample()%2!==0?(shell().field2b8+10)|0:-10;}
  const invoke=(slot,...args)=>world.invokeNativeAdoptionFlowerToyVirtual!==undefined?call('invokeNativeAdoptionFlowerToyVirtual',toy,toy.execution.field0,slot,...args):slot===0x2d8?createNativeFamilyRoomToyInitialization(world).invoke(toy,toy.execution.field0,slot,...args):createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,slot,...args);
  invoke(0x2d8,1,0);invoke(0x38,createNativeHeapRecordViews(heap,raw).record(0x10,8),x,y);
  createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);
 }
 function* runTask(area){
  if(!isNativeAdoptionAreaTable(area.field0))throw Error('Native Adoption Area update requires canonical module table.');const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeAdoptionAreaUpdateStackBytes',area,0x60);if(!(bytes instanceof Uint8Array)||bytes.length!==0x60)throw Error('Native Adoption Area update requires actual automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);let shellGetter=world.getShlGlobals;if(typeof shellGetter!=='function')throw Error('Native Adoption Area update requires getShlGlobals.');const shell=()=>shellGetter.call(world);
  try{shell().flag1=0;
  if(world.runNativeAdoptionBaseAreaUpdateTask!==undefined)yield* resolveNativeTaskResultTask(call('runNativeAdoptionBaseAreaUpdateTask',area));else if(world.runNativeAdoptionBaseAreaUpdate===undefined)yield* createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);else yield* resolveNativeTaskResultTask(call('runNativeAdoptionBaseAreaUpdate',area));
  const media=heap.readPointer(area,0x690),background=heap.readPointer(area,0xc74),state=world.restoredRoomSet?.['Adoption Center']?Number(Boolean(world.wideRoomNight?.())):heap.bytes(media,0x14,1)[0],backgroundBytes=heap.bytes(background),bd=new DataView(backgroundBytes.buffer,backgroundBytes.byteOffset,backgroundBytes.length);heap.bytes(raw,3,1)[0]=state;
  if(state!==bd.getUint8(0x3c71)){const table=background.execution.field0;if(nativeAdoptionBackgroundKind(table))createNativeAlpoDrawPoint(background,world).dirty(1);else call('invokeNativeAdoptionAreaUpdateVirtual',background,table,0x4c,1);}bd.setUint8(0x3c71,heap.bytes(raw,3,1)[0]);
  if((shell().field368|0)%20!==0){heap.releaseStackStorage(raw);return;}
  const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Adoption Area update requires nextRandom.');const sample=()=>random.call(world)>>2,areaBytes=heap.bytes(area),data=new DataView(areaBytes.buffer,areaBytes.byteOffset,areaBytes.length);
  if(data.getUint8(0xc6c)){
   if(sample()%100<30){const selection=sample(),table=area.field0,pan=world.randomNativeAreaRange490bc0===undefined?(((call('nextRandom')>>2)%201)-100):call('randomNativeAreaRange490bc0',-100,100);if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)!==true){const out=views.record(0x18,24);(world.invokeNativeAdoptionAreaUpdateVirtual===undefined?createNativeDownloadAreaSound(world).invoke:(_area,_table,...args)=>call('invokeNativeAdoptionAreaUpdateVirtual',_area,_table,...args))(area,table,0x130,out,selection%13+240,0,100,pan,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out);}shellGetter=world.getShlGlobals;}
   data.setUint8(0xc6c,sample()%100<90?1:0);
  }else data.setUint8(0xc6c,sample()%100<3?1:0);
  const currentShell=shell();if(data.getInt32(0xc70,true)<(currentShell.field368|0)){
   data.setInt32(0xc70,(shell().field368+2400)|0,true);
   if(sample()%100<10)flowers(area,heap,raw,random,shellGetter);
  }
  heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{run:area=>runNativeSynchronousTask(runTask(area)),runTask};
}
