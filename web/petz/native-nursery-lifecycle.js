import {createNativeNurseryProps} from './native-nursery-props.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeNurseryPetTransfer} from './native-nursery-pet-transfer.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Nursery.env RealGoTo2b70..2b96, FillOnce2ba0..2c86, RunUpdate2c90..2d20.
export function createNativeNurseryLifecycle(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Nursery lifecycle requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Nursery lifecycle requires synchronous ${n}.`);return r;};
 function invoke(area,table,slot,...args){if(world.invokeNativeNurseryLifecycleVirtual!==undefined)return call('invokeNativeNurseryLifecycleVirtual',area,table,slot,...args);if(isNativeNurseryAreaTable(table)){if(slot===0x8c)return createNativeNurseryProps(world).initialize(area);if(slot===0x90)return createNativeNurseryProps(world).destroy(area);if(slot===0x70)return invoke(area,area.field0,0x78);if(slot===0x74)return invoke(area,area.field0,0x7c);if(slot===0x7c)return createNativeFamilyRoomLifecycle(world).exit(area);if(slot===0x3c||slot===0x40)return 1;if(slot===0x54)return 2;if(slot===0x80)return createNativeNurseryPetTransfer(world).save(area);if(slot===0x84)return createNativeNurseryPetTransfer(world).restore(area);if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args);if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);if(slot===0x78)return enter(area);if(slot===0x1c)return onceOnly(area,...args);}return call('invokeUnknownNativeNurseryLifecycleVirtual',area,table,slot,...args);}
 function enter(area){const time=call('timeGetTime');area.fieldc74=time;call('getShlGlobals').flag500=0;return world.enterNativeArea4aefd0===undefined?createNativeAreaActivation(world).enter(area):call('enterNativeArea4aefd0',area);}
 function scratch(area,n){const h=nativeRuntimeMemoryFor(area),b=call('getNativeNurseryLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Nursery requires exact lifecycle automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),d:new DataView(raw.buffer,raw.byteOffset,n)};}
 function onceOnly(area,mode,explicit){const{h,raw,v,d}=scratch(area,48),set=(o,n)=>d.setInt32(o,n,true),get=o=>d.getInt32(o,true);set(40,mode);set(44,explicit);
  try{const shell=call('getShlGlobals');let left=shell.field2ac.left,right=shell.field2b4,top=shell.field2b0,bottom=shell.field2b8;set(24,top);const point=v.record(4,8);point.field0=Math.trunc(((right+left)|0)/2);point.field4=Math.trunc(((get(24)+bottom)|0)/2);const floor=invoke(area,area.field0,0xbc,point),lower=(bottom-250)|0;set(4,floor);set(0,lower);const minimum=Math.max(lower,get(4));left=(left+50)|0;right=(right-50)|0;set(24,(minimum+50)|0);bottom=(bottom-50)|0;
   if((get(44)&255)===0){set(44,call('nextRandom')>>2);const draw=call('nextRandom')>>2,low=get(24),width=(right-left)|0,height=(bottom-low)|0;if(!width||!height)throw Error('Native Nursery integer divide by zero.');const y=((draw%height)+low)|0,x=((get(44)%width)+left)|0,out=v.record(12,8);out.field4=y;out.field0=x;invoke(area,area.field0,0x20,Uint8Array.from('Enchanted Box\0',c=>c.charCodeAt(0)),0,out);}
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}h.releaseStackStorage(raw);
 }
 function* runUpdateTask(area,updateScenePhase){const{h,raw,v}=scratch(area,20);try{const now=call('timeGetTime'),then=area.fieldc74,getShell=world.getShlGlobals;if(typeof getShell!=='function')throw Error('Native Nursery requires getShlGlobals.');if(((now-then)>>>0)>10000)getShell.call(world).flag500=1;getShell.call(world).flag1=0;
   if(world.runNativeNurseryBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeNurseryBaseAreaUpdateTask',area));else if(world.runNativeNurseryBaseAreaUpdate!==undefined)yield*resolveNativeTaskResultTask(call('runNativeNurseryBaseAreaUpdate',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Nursery requires nextRandom.');if(((random.call(world)>>2)%100)<2&&((random.call(world)>>2)%100)<10){const table=area.field0,pan=world.randomNativeAreaRange490bc0===undefined?(((call('nextRandom')>>2)%201)-100):call('randomNativeAreaRange490bc0',-100,100);invoke(area,table,0x130,v.record(0,20),240,0,100,pan,0);}
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}h.releaseStackStorage(raw);
 }
 return{enter,onceOnly,invoke,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a))};
}
