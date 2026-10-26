import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// ENV10002dd0: inherited Area update precedes background state and timed events.
export function createNativeAdoptionAreaUpdate(world,updateScenePhase){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Adoption Area update requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Adoption Area update requires synchronous ${n}.`);return r;};
 function* runTask(area){
  if(!isNativeAdoptionAreaTable(area.field0))throw Error('Native Adoption Area update requires canonical module table.');const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeAdoptionAreaUpdateStackBytes',area,0x60);if(!(bytes instanceof Uint8Array)||bytes.length!==0x60)throw Error('Native Adoption Area update requires actual automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);let shellGetter=world.getShlGlobals;if(typeof shellGetter!=='function')throw Error('Native Adoption Area update requires getShlGlobals.');const shell=()=>shellGetter.call(world);
  shell().flag1=0;
  if(world.runNativeAdoptionBaseAreaUpdateTask!==undefined)yield* resolveNativeTaskResultTask(call('runNativeAdoptionBaseAreaUpdateTask',area));else if(world.runNativeAdoptionBaseAreaUpdate===undefined)yield* createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);else yield* resolveNativeTaskResultTask(call('runNativeAdoptionBaseAreaUpdate',area));
  const background=heap.readPointer(area,0xc74),media=heap.readPointer(area,0x690),state=heap.bytes(media,0x14,1)[0],backgroundBytes=heap.bytes(background),bd=new DataView(backgroundBytes.buffer,backgroundBytes.byteOffset,backgroundBytes.length);
  if(state!==bd.getUint8(0x3c71)){const table=background.execution.field0;if(nativeAdoptionBackgroundKind(table))createNativeAlpoDrawPoint(background,world).dirty(1);else call('invokeNativeAdoptionAreaUpdateVirtual',background,table,0x4c,1);}bd.setUint8(0x3c71,state);
  if((shell().field368|0)%20!==0){heap.releaseStackStorage(raw);return;}
  const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Adoption Area update requires nextRandom.');const sample=()=>random.call(world)>>2,areaBytes=heap.bytes(area),data=new DataView(areaBytes.buffer,areaBytes.byteOffset,areaBytes.length);
  if(data.getUint8(0xc6c)){
   if(sample()%100<30){const selection=sample(),table=area.field0,pan=world.randomNativeAreaRange490bc0===undefined?(((call('nextRandom')>>2)%201)-100):call('randomNativeAreaRange490bc0',-100,100);(world.invokeNativeAdoptionAreaUpdateVirtual===undefined?createNativeDownloadAreaSound(world).invoke:(_area,_table,...args)=>call('invokeNativeAdoptionAreaUpdateVirtual',_area,_table,...args))(area,table,0x130,views.record(0x18,24),selection%13+240,0,100,pan,0);shellGetter=world.getShlGlobals;}
   data.setUint8(0xc6c,sample()%100<90?1:0);
  }else data.setUint8(0xc6c,sample()%100<3?1:0);
  if(data.getInt32(0xc70,true)<(shell().field368|0)){
   data.setInt32(0xc70,(shell().field368+2400)|0,true);
   if(sample()%100<10)call('continueNativeAdoptionFlowerAdmission10002f18',area,raw,random,shellGetter);
  }
  heap.releaseStackStorage(raw);
 }
 return{run:area=>runNativeSynchronousTask(runTask(area)),runTask};
}
