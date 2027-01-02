import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeCircusAreaTable} from './native-circus-area-construction.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeCircusHost} from './native-circus-host.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeCircusRoomContents} from './native-circus-room-contents.js';
import {createNativeAreaWorldBoundary} from './native-area-world-boundary.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeRoomHostList} from './native-room-host-list.js';

// Complete Circus first fill3ef0, KillTemp3ed0, Update3160 and Exit33a0.
// InitTemp composes the room's shelves and persistent band or balloon machine.
export function createNativeCircusAreaLifecycle(world){
 const nil=x=>x===null||x===0;
 function call(name,...args){if(typeof world[name]!=='function')throw Error(`Native Circus lifecycle requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Circus lifecycle requires synchronous ${name}.`);return result;}
 function automatic(area,size){const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeCircusLifecycleStackBytes',area,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Circus lifecycle requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function fillOnce(area,mode,explicit){const f=automatic(area,8);try{
  const shell=call('getShlGlobals'),left=shell.field2ac.left,right=shell.field2b4,top=shell.field2b0,bottom=shell.field2b8,point=f.views.record(0,8);
  point.field0=Math.trunc(((left+right)|0)/2);point.field4=Math.trunc(((top+bottom)|0)/2);
  point.field0=invoke(area,area.field0,0xbc,point);point.field0=(bottom-250)|0;
  if(!(Number(explicit)&255)){
   const table=area.field0;point.field0=800;point.field4=500;
   const actor=invoke(area,table,0x20,Uint8Array.from('Circus Cannon\0',c=>c.charCodeAt(0)),0,point);
   if(!nil(actor)){
    const s=actor.execution,right=s.field148,left=s.field140,bottom=s.field14c,initialTop=s.field144;
    const dx=(point.field0-Math.trunc(((left+right)|0)/2))|0,dy=(point.field4-Math.trunc(((initialTop+bottom)|0)/2))|0;
    const top=s.field144;s.field140=(left+dx)|0;s.field144=(top+dy)|0;s.field148=(right+dx)|0;s.field14c=(bottom+dy)|0;
    if(world.invokeNativeCircusSpawnedVirtual!==undefined)call('invokeNativeCircusSpawnedVirtual',actor,s.field0,0x4c,1);
    else createNativeToyUpdateVirtuals(world)(actor,s.field0,0x4c,1);
   }
  }f.release();
 }catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}}
 function killTemp(area){const actor=area.fieldcb8;if(!nil(actor)){const table=actor.execution.field0;if(world.invokeNativeCircusTemporaryVirtual!==undefined)call('invokeNativeCircusTemporaryVirtual',actor,table,0,1);else createNativeActorDeletion(world).invoke(actor,table,0,1);area.fieldcb8=null;}}
 function exit(area){invoke(area,area.field0,0x13c);return world.exitNativeCircusDownloadArea===undefined?createNativeFamilyRoomLifecycle(world).exit(area):call('exitNativeCircusDownloadArea',area);}
 function* runUpdateTask(area,updateScenePhase){const f=automatic(area,20);try{
  const getShell=world.getShlGlobals;if(typeof getShell!=='function')throw Error('Native Circus lifecycle requires getShlGlobals.');
  const shell=getShell.call(world);nativeRuntimeMemoryFor(shell).bytes(shell,1,1)[0]=0;
  if(world.runNativeCircusBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeCircusBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  if((getShell.call(world).field368|0)%20===0&&createNativeRoomHostList(world).vacancy(area,area.fieldc6c)&&(getShell.call(world).field368|0)>50){
   if(world.invokeNativeCircusLifecycleVirtual!==undefined)yield*resolveNativeTaskResultTask(invoke(area,area.field0,0x138));
   else yield*createNativeCircusHost(world).makeHostTask(area);
  }
  if((getShell.call(world).field368|0)%20===0){
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Circus lifecycle requires nextRandom.');
   if(((random.call(world)>>2)%100)<1){const table=area.field0,id=0xf0+((random.call(world)>>2)%16);if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)!==true){const out=f.views.record(0,20);invoke(area,table,0x130,out,id,0,100,0,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out);}}
  }f.release();
 }catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}}
 function invoke(area,table,slot,...args){
  if(world.invokeNativeCircusLifecycleVirtual!==undefined)return call('invokeNativeCircusLifecycleVirtual',area,table,slot,...args);
  if(isNativeCircusAreaTable(table)){
   if(slot===0x70)return invoke(area,area.field0,0x78);if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0x78)return createNativeFamilyRoomLifecycle(world).enter(area);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;if(slot===0x3c||slot===0x40)return 1;
   if(slot===0xcc||slot===0xe4||slot===0xe8)return 0;
   if(slot===0xf0)return createNativeAreaWorldBoundary(world).invoke(area,table,...args); //3330: Area4aeab0, then top -=1000.
   if(slot===0x1c)return fillOnce(area,...args);if(slot===0x90)return killTemp(area);if(slot===0x7c)return exit(area);
   if(slot===0x8c)return createNativeCircusRoomContents(world).initTemp(area);
   if(slot===0x138)return createNativeCircusHost(world).makeHost(area);if(slot===0x13c)return createNativeRoomHostList(world).killAll(area,area.fieldc6c,()=>createNativeCircusHost(world).killHost(area));if(slot===0xf8)return createNativeCircusHost(world).setHostInfo(area,...args);
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args);
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }return call('invokeUnknownNativeCircusLifecycleVirtual',area,table,slot,...args);
 }
 return{fillOnce,killTemp,exit,runUpdateTask,runUpdate:(...args)=>runNativeSynchronousTask(runUpdateTask(...args)),invoke};
}
