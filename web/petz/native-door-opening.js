import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NativeSoundNameError} from './native-sound-names.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
//4e7ce0..4e7e07. State zero releases the hold without closing immediately;
// the Door update performs that closing when the animation becomes idle.
export function createNativeDoorOpening(world){
 const nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Door opening requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Door opening requires synchronous ${n}.`);return r;},use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 function virtual(actor,table,slot,...args){if(world.invokeNativeDoorOpeningVirtual!==undefined)return call('invokeNativeDoorOpeningVirtual',actor,table,slot,...args);if(table===NATIVE_DOOR_TABLES.root){if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),nativeRuntimeMemoryFor(actor).owner(actor)).record(0x140,16);if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);}if(slot===0x48&&isNativeAlpoDrawPointTable(table))return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);return call('invokeUnknownNativeDoorOpeningVirtual',actor,table,slot,...args);}
 function open(actor,state,hold){const s=actor.execution;if(state===0){s.flag3c65=0;return s.field3c60;}const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeDoorOpeningStackBytes',20);if(!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native Door opening requires20 automatic bytes.');const raw=heap.registerStackStorage(bytes);
  try{const initialStrip=s.field3c24;s.field3c60=state;s.flag3c65=Number(hold)&255;const films=createNativeFilmstripPlayback(world);use('resetNativeToyFilmstrip435b00',films.reset,initialStrip,1);const opening=s.field3c60===1?'OpenForwA':'OpenBackA';use('selectNativeToyFilmstrip4351a0',films.selectNamed,s.field3c24,opening);const resting=s.field3c60===1?'OpenA':'BackA';use('selectNativeToyFilmstrip4351a0',films.selectNamed,s.field3c24,resting);const table=s.field0,random=call('nextRandom');if(!Number.isInteger(random)||random<0||random>32767)throw Error('Native Door opening requires CRT rand.');virtual(actor,table,0x2a4,raw,((random>>2)%8)+8,0,100,0,0);
   const draw=createNativeAlpoDrawPoint(actor,world),firstParent=s.field3b64;if(!nil(firstParent)&&!nil(draw.castParent(firstParent))){const secondParent=s.field3b64,parent=nil(secondParent)?null:draw.castParent(secondParent),table=s.field0,parentTable=parent.execution.field0,rectangle=virtual(actor,table,0x28);virtual(parent,parentTable,0x48,rectangle,1);}const result=s.field3c60;heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)||error instanceof NativeSoundNameError)heap.releaseStackStorage(raw);throw error;}
 }
 return{open};
}
