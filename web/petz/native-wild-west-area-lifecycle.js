import './native-wild-west-gopher.js';
import './native-wild-west-hummingbird.js';
import {createNativeArabiaLifecycle} from './native-arabia-lifecycle.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {createNativeWildWestRoomContents} from './native-wild-west-room-contents.js';
import {createNativeWildWestAreaInitialization} from './native-wild-west-area-initialization.js';
import {createNativeWildWestHost} from './native-wild-west-host.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaWorldBoundary} from './native-area-world-boundary.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeRoomHostList} from './native-room-host-list.js';

// Wild West.env entry4d50, exit4e90, ambient4f50, update5480,
// boundary55f0 and clicks6b70. Each automatic scope survives native yields.
export function createNativeWildWestAreaLifecycle(world){
 const nil=x=>x===null||x===0;
 function call(n,...a){if(typeof world[n]!=='function')throw Error(`Native Wild West lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Wild West lifecycle requires synchronous ${n}.`);return r;}
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),rand=()=>call('nextRandom')>>2;
 function automatic(area,n){const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeWildWestLifecycleStackBytes',area,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Wild West lifecycle requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,v:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 const miniGame=area=>nativeRuntimeMemoryFor(area.field9d4).bytes(area.field9d4,0x14,1)[0];
 function allocate(size){const p=call('allocateNativePetConstruction',Math.max(1,size>>>0));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Wild West allocation failed.'),{nativeCode:e.code});}
 function actorVirtual(actor,table,slot,...args){return use('invokeNativeWildWestLifecycleActorVirtual',(a,t,s,...rest)=>{const kind=nativeKitchenPropKind(t),provider=nativeScenePropModule(kind);if(!provider)throw Error('Native Wild West requires canonical entry actor.');return provider.factory(world).invoke(a,t,s,...rest);},actor,table,slot,...args);}
 function construct(kind,raw,module){return use('constructNativeWildWestEntryActor',(k,p,m)=>{const provider=nativeScenePropModule(k);if(!provider)throw Error(`Native Wild West requires original ${k} constructor.`);return provider.factory(world).construct(p,m,1);},kind,raw,module);}
 function* enterTask(area){const f=automatic(area,36),module=area.field0.module;try{
  yield*resolveNativeTaskResultTask(use('enterNativeWildWestBaseArea',a=>createNativeFamilyRoomLifecycle(world).enter(a),area));
  if(world.restoredRoomSet?.['Wild West']){f.release();return;}
  for(const[kind,size,key,pending,slot]of[['westgopher',0x3c74,'field21c',28,0x2dc],['westhummingbird',0x3c7c,'fieldca0',20,0x2d8]]){
   const raw=allocate(size);f.heap.writePointer(f.raw,pending,raw);let actor;try{actor=construct(kind,raw,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',f.heap.readPointer(f.raw,pending));throw e;}area[key]=actor;
   const library=area.fieldaec,id=call('mapNativeLoadInfoId',4000),receiver=area[key];actorVirtual(receiver,receiver.execution.field0,slot,id,library);
  }f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function* exitTask(area){const f=automatic(area,28);try{for(const key of['field21c','fieldca0']){const actor=area[key];if(!nil(actor)){yield*resolveNativeTaskResultTask(actorVirtual(actor,actor.execution.field0,0,1));area[key]=null;}}
  yield*resolveNativeTaskResultTask(invoke(area,area.field0,0x13c));yield*resolveNativeTaskResultTask(use('exitNativeWildWestDownloadArea',a=>createNativeFamilyRoomLifecycle(world).exit(a),area));f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function ambient(area){const f=automatic(area,188);try{
  if((call('getShlGlobals').field368|0)%20!==0){f.release();return;}
  const quiet=world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)===true;
  const pan=()=>use('randomNativeWildWestPan',(lo,hi)=>{const width=(hi-lo+1)|0;return ((rand()%width)+lo)|0;},-100,100);
  const sound=(offset,id,p)=>{if(quiet)return;const out=f.v.record(offset,20);invoke(area,area.field0,0x130,out,id,0,100,p,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out);};
  if(area.flagc85){if(rand()%100<30){const n=rand();sound(168,n%8+0xf5,pan());}else if(rand()%100<30){const n=rand();sound(148,n%3+0xfd,pan());}area.flagc85=Number(rand()%100<50);}else area.flagc85=Number(rand()%100<2);
  if(area.flagc86){if(rand()%100<30){const n=rand();sound(128,n%2+0xf0,pan());}area.flagc86=Number(rand()%100<10);}else area.flagc86=Number(rand()%100<1);
  if(rand()%100<20){if(rand()%100<2)sound(108,rand()%3+0x101,0);
   else if(rand()%100<1&&rand()%100<10)sound(88,0x100,pan());
   else if(rand()%100<1&&rand()%100<15){const n=rand();sound(68,n%3+0xf2,pan());}
   else if(rand()%100<1&&rand()%100<7){const n=rand();sound(48,n%2+0x104,pan());}
   else if(rand()%100<1&&rand()%100<7){const n=rand();sound(28,n%3+0x106,pan());}}
  f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function* runUpdateTask(area,updateScenePhase){const f=automatic(area,12);try{
  const shell=call('getShlGlobals');if(!world.restoredRoomSet?.['Wild West'])nativeRuntimeMemoryFor(shell).bytes(shell,1,1)[0]=0;
  yield*resolveNativeTaskResultTask(use('runNativeWildWestBaseAreaUpdateTask',a=>createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(a),area));
  if((world.restoredRoomSet?.['Wild West']||!miniGame(area))&&(call('getShlGlobals').field368|0)%20===0){if(createNativeRoomHostList(world).vacancy(area,area.fieldc6c)&&(call('getShlGlobals').field368|0)>50){if(world.invokeNativeWildWestLifecycleVirtual!==undefined)yield*resolveNativeTaskResultTask(invoke(area,area.field0,0x138));else yield*createNativeWildWestHost(world).makeHostTask(area);}ambient(area);}f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 // 100055f0 GetWorldBoundary: Area4aeab0 (the base body itself, as the original's import calls it), then the top 1000 higher and each side 200 wider.
 // rect: the shell client rectangle, when the caller has already read it.
 function boundary(area,out,rect){const f=automatic(area,4);try{use('getNativeWildWestBaseBoundary',(_a,p)=>createNativeAreaWorldBoundary(world).base(p,rect),area,out);out.field4=(out.field4-1000)|0;out.field8=(out.field8+200)|0;out.field0=(out.field0-200)|0;f.release();return out;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function* clicksTask(area,updateScenePhase){if(world.restoredRoomSet?.['Wild West']){if(world.runNativeWildWestHostClicksTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeWildWestHostClicksTask',area));else yield*resolveNativeTaskResultTask(updateScenePhase(area,0));return;}const f=automatic(area,60);let owned=false;try{
  const vector=f.v.record(48,12);f.v.pointers.add(48);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);owned=true;
  if(world.runNativeWildWestHostClicksTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeWildWestHostClicksTask',area));else{if(typeof updateScenePhase!=='function')throw Error('Native Wild West clicks requires Host phase dispatcher.');yield*resolveNativeTaskResultTask(updateScenePhase(area,0));}
  const child=(slot,...args)=>{const a=area.field21c;return actorVirtual(a,a.execution.field0,slot,...args);};
  const hide=()=>{const rect=child(0x28);child(0x48,rect,1);child(0x2d8,0);};
  if(miniGame(area))hide();else{child(0x2d8,1);const rect=child(0x28);if(Number(invoke(area,area.field0,0x120,rect))&255)hide();}
  owned=false;if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode)){if(owned){const p=f.heap.readPointer(f.raw,48);if(!nil(p)){call('freeNativePetConstruction',p);f.heap.writePointer(f.raw,48,null);}}f.release();}throw e;}}
 function invoke(area,table,slot,...args){if(world.invokeNativeWildWestLifecycleVirtual!==undefined)return call('invokeNativeWildWestLifecycleVirtual',area,table,slot,...args);if(isNativeWildWestAreaTable(table)){
  if(slot===0x70)return invoke(area,area.field0,0x78);if(slot===0x74)return invoke(area,area.field0,0x7c);if(slot===0x78)return runNativeSynchronousTask(enterTask(area));if(slot===0x7c)return runNativeSynchronousTask(exitTask(area));
  if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);if(slot===0x54)return 2;if(slot===0x3c||slot===0x40)return 1;if(slot===0xcc||slot===0xe4||slot===0xe8)return 0;
  if(slot===0xf0)return boundary(area,...args);if(slot===0x30||slot===0xf4)return createNativeWildWestAreaInitialization(world).invoke(area,table,slot,...args);
  if(slot===0x1c){if(!world.restoredRoomSet?.['Wild West'])return createNativeWildWestRoomContents(world).fillOnce(area,...args);return;}if(slot===0x90)return createNativeWildWestRoomContents(world).killTemp(area);if(slot===0x8c)return createNativeWildWestRoomContents(world).initTemp(area);
  if(slot===0x138)return createNativeWildWestHost(world).makeHost(area);if(slot===0x13c)return createNativeRoomHostList(world).killAll(area,area.fieldc6c,()=>createNativeWildWestHost(world).killHost(area));if(slot===0xf8)return createNativeWildWestHost(world).setHostInfo(area,...args);
  if(slot===0x120)return createNativeArabiaLifecycle(world).checkMiniGame(area,...args);if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args);if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
 }return call('invokeUnknownNativeWildWestLifecycleVirtual',area,table,slot,...args);}
 return{enterTask,enter:a=>runNativeSynchronousTask(enterTask(a)),exitTask,exit:a=>runNativeSynchronousTask(exitTask(a)),ambient,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),boundary,clicksTask,clicks:(...a)=>runNativeSynchronousTask(clicksTask(...a)),invoke};
}
