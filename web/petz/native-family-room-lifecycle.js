import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeFamilyRoomBackgroundDestruction} from './native-family-room-background-destruction.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomBackground} from './native-family-room-background.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
// Original Family Room root73e0 inherits both live dispatch thunks and
// DownloadArea exit4b0d50: stop the embedded XSound before base Area exit.
export function createNativeFamilyRoomLifecycle(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Family Room lifecycle requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Family Room lifecycle requires synchronous ${name}.`);return result;};
 function enter(area){return world.enterNativeArea4aefd0===undefined?createNativeAreaActivation(world).enter(area):call('enterNativeArea4aefd0',area);}
 function exit(area){if(world.stopNativeDownloadAreaSound48c920===undefined)createNativeDownloadAreaSound(world).stop(area.fieldae8);else call('stopNativeDownloadAreaSound48c920',area.fieldae8);return world.exitNativeArea4af3c0===undefined?createNativeAreaActivation(world).exit(area):call('exitNativeArea4af3c0',area);}
 function clearBackground(area){for(const key of['fieldc6c','fieldc70','fieldc74','fieldc78','fieldc7c']){const actor=area[key];if(actor!==null&&actor!==0){createNativeFamilyRoomBackgroundDestruction(world).deleteActor(actor,1);area[key]=null;}}}
 function* updateTask(area,updateScenePhase){
  const byte=(p,o,value)=>{const memory=nativeRuntimeMemoryFor(p);if(!memory)throw Error('Native Family Room update requires real byte storage.');const b=memory.bytes(p);if(value===undefined)return b[o];b[o]=value;};
  const restored=world.restoredFamilyRoom===true;
  if(!restored)byte(call('getShlGlobals'),1,1);
  if(world.runNativeFamilyRoomBaseAreaUpdateTask!==undefined)yield* resolveNativeTaskResultTask(call('runNativeFamilyRoomBaseAreaUpdateTask',area));else if(world.runNativeFamilyRoomBaseAreaUpdate===undefined)yield* createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);else yield* resolveNativeTaskResultTask(call('runNativeFamilyRoomBaseAreaUpdate',area));
  const captured=world.resetNativeFamilyRoomFilmstrip,reset=film=>captured===undefined?createNativeFilmstripPlayback(world).reset(film,0):captured.call(world,film,0),state=a=>a.execution??a;
  for(const offset of ['fieldc78','fieldc74']){
   const day=restored?Number(!world.wideFamilyWindowNight?.()):Number(byte(area.field690,0x14)===0),actor=area[offset],s=state(actor);if(day!==byte(actor,0x3c81)){byte(actor,0x3c81,day);reset(s.field3c24);}
  }
  const mode=restored?0:area.field9c0>>>0;
  if(mode===1){createNativeFilmstripPlayback(world).selectNamed(state(area.fieldc7c).field3c24,'DayToCloudyanim');area.field9c0=3;return;}
  if(mode===2){if(world.reverseNativeFamilyRoomFilmstrip4353a0===undefined)createNativeFilmstripPlayback(world).selectReverse(state(area.fieldc7c).field3c24,'DayToCloudyanim');else call('reverseNativeFamilyRoomFilmstrip4353a0',state(area.fieldc7c).field3c24,'DayToCloudyanim');area.field9c0=3;for(const offset of ['fieldc78','fieldc74']){const actor=area[offset];if(byte(actor,0x3c60)){byte(actor,0x3c60,0);reset(state(actor).field3c24);}}return;}
  if(mode===3){const stack=state(area.fieldc7c).field3c24.field114;if((stack.field90|0)<=(stack.field98|0))area.field9c0=4;return;}
  if(mode===0||mode===4){for(const [offset,flag]of [['fieldc78',0xc],['fieldc74',0xd]]){const enabled=Number(byte(area.field9b8,flag)!==0),actor=area[offset];if(byte(actor,0x3c60)!==enabled){byte(actor,0x3c60,enabled);reset(state(actor).field3c24);}}}
 }
 function invoke(area,table,slot,...args){
  if(isNativeFamilyRoomAreaTable(table)){
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0x78)return enter(area);
   if(slot===0x7c)return exit(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x90)return clearBackground(area);
  if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x8c)return createNativeFamilyRoomBackground(world).initialize(area);
  }
  return call('invokeUnknownNativeFamilyRoomLifecycle',area,table,slot,...args);
 }
 return{enter,exit,invoke,update:(...args)=>runNativeSynchronousTask(updateTask(...args)),updateTask};
}
