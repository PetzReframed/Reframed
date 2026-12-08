import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeAdoptionAreaTable,NATIVE_DOWNLOAD_AREA_TABLES} from './native-download-area-construction.js';
// Mouse+4a0,52de50..52dfae. Every gate is evaluated in native order,
// including the time sample when an earlier gate already prohibits activity.
export function createNativeMouseActivity(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Mouse activity requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Mouse activity requires synchronous ${name}.`);return result;},state=a=>a.execution??a,low=n=>(Number(n)&255)!==0,shell=()=>call('getShlGlobals');
 function invoke(actor,table,slot){if(world.invokeNativeMouseActivityVirtual!==undefined)return call('invokeNativeMouseActivityVirtual',actor,table,slot);if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&slot===0x43c)return state(actor).flag3d5c?0:Number(world.nativeSceneOptions?.mouseHolesClosed(world.global66a820)??shell().flag3ef);if(slot===0xe4||slot===0xe8){if(isNativeNurseryAreaTable(table))return 0;if(isNativeSceneAreaTable(table))return createNativeSceneAreaVirtuals(world).flags(table,slot);if(isNativeFamilyRoomAreaTable(table))return Number(slot===0xe8);if(table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(table)||table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table))return 0;if(isNativeEditorAreaTable(table)){if(slot===0xe4)return 0;const h=nativeRuntimeMemoryFor(actor),d=h.bytes(actor,0xd04,4);return Number(new DataView(d.buffer,d.byteOffset,4).getInt32(0,true)!==0);}}throw Error('Native Mouse activity requires recovered captured virtual.');} //Editor +e4 imports false 4b2670; +e8 is 1000b420 (+d04!=0)
 function otherMouse(actor){const refs=world.global66a7c0,heap=nativeRuntimeMemoryFor(refs);if(!heap)throw Error('Native Mouse activity requires shared Mouse references.');const first=heap.readPointer(refs,12);return first===actor?heap.readPointer(refs,28):first;}
 function canActivate(actor){const s=state(actor),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseActivityStackBytes',actor,4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native Mouse activity requires shared actor and four automatic bytes.');const raw=heap.registerStackStorage(bytes),flags=heap.bytes(raw);
  let blocked=false;if(s.flag3d5c){const area=world.global66a820;blocked=world.nativeSceneOptions?world.nativeSceneOptions.cockroachesDisabled(area):!low(invoke(area,state(area).field0,0xe4));}flags[2]=Number(blocked);
  if(!world.nativeSceneOptions&&s.flag3d5c&&world.nativeGameplay?.disableCockroaches===true)flags[2]=1; //port addition: Scene > Disable Cockroaches, as a room without cockroaches
  blocked=false;if(!s.flag3d5c){const area=world.global66a820;blocked=world.nativeSceneOptions?world.nativeSceneOptions.mouseHolesClosed(area):!low(invoke(area,state(area).field0,0xe8));}flags[1]=Number(blocked);
  flags[0]=!world.nativeSceneOptions&&!s.flag3d5c&&low(invoke(actor,s.field0,0x43c))?1:0;
  flags[3]=!s.flag3d5c&&shell().field278===1?1:0;
  let busy=false;if(s.flag3d5c){const refs=world.global66a7c0,memory=nativeRuntimeMemoryFor(refs);if(!memory)throw Error('Native Mouse activity requires shared Mouse references.');busy=!!state(memory.readPointer(refs,44)).flag3da4||!!state(memory.readPointer(refs,60)).flag3da4||!!state(memory.readPointer(refs,76)).flag3da4;}
  const now=call('nextUnixTime',null),started=shell().field24,value=((now-started)|0)*0.000011574074074074073,days=Number.isFinite(value)&&value>=-9223372036854775808&&value<9223372036854775808?Math.trunc(value)|0:0;
  const early=!!s.flag3d5c&&(shell().field368<24000||days<7),result=Number(!flags[0]&&!flags[1]&&!flags[2]&&!flags[3]&&!busy&&!early);heap.releaseStackStorage(raw);return result;
 }
 return{canActivate,otherMouse,invoke};
}
