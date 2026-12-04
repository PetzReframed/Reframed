import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {randomSample} from './goal-selection.js';
// Pet relationship predicates52a110..52a630 and parent queries52a340..52a468.
// Native digit divisors advance by10, and sibling checks compare ancestry
// pointer identity. Neither is replaced by a different relationship model.
export function createNativePetRelationshipPredicates(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native relationship predicate requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native relationship predicate requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeRelationshipPredicateStackBytes',actor,n);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native relationship predicate requires exact shared automatic storage.');const raw=h.registerStackStorage(bytes),d=new DataView(raw.buffer,raw.byteOffset,n),get=o=>d.getInt32(o,true),put=(o,v)=>d.setInt32(o,v,true);try{const r=body(raw,h,get,put);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function areaValue(){const area=world.global66a820,t=area.field0;if(world.invokeNativeRelationshipAreaVirtual!==undefined)return call('invokeNativeRelationshipAreaVirtual',area,t,0xe0);if(t===NATIVE_AREA_TABLES.root||t===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(t)||t===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(t)||(isNativeFamilyRoomAreaTable(t)||(isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t)))||isNativeEditorAreaTable(t))return area.field674;/*Editor.env +e0: thunk 1001a7f8 to Area::GetLoveMood 4ad570*/return call('invokeUnknownNativeRelationshipAreaVirtual',area,t,0xe0);}
 const v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 function parent(actor,peer,offset){return frame(actor,4,(raw,h)=>{h.writePointer(raw,0,peer);if(nil(peer)||!low(v(actor,0x26c,peer)))return 0;const ancestor=peer.execution.field4b64.field5bbb4['field'+offset.toString(16)];if(nil(ancestor))return 0;return Number(call('uuidEqual',h.bytes(actor,0x39b4,16),h.bytes(ancestor,0x1c,16),raw)!==0);});}
 function invoke(actor,table,slot,peer){
  if(world.invokeNativeRelationshipPredicateVirtual!==undefined)return call('invokeNativeRelationshipPredicateVirtual',actor,table,slot,...Array.prototype.slice.call(arguments,3));
  if(!known(table))return call('invokeUnknownNativeRelationshipPredicateVirtual',actor,table,slot,...Array.prototype.slice.call(arguments,3));
  const args=Array.prototype.slice.call(arguments,3),s=actor.execution;
  if(slot===0x414)return createNativeTraitMapping(actor,world).value(args[1],args[0]);
  if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  if(slot===0x2b8)return Number((randomSample(()=>call('nextRandom'))>>2)%100<peer);
  if(slot===0x57c)return frame(actor,16,(_raw,_h,get,put)=>{const own=v(actor,0x414,actor,17),secondTable=s.field0;put(0,own);const other=invoke(actor,secondTable,0x414,peer,17);put(12,other);const count=own>other?get(0):get(12);put(8,count);if(count===0)return 0;const ownInfo=s.field4b64,peerInfo=peer.execution.field4b64,a=ownInfo.field5bbcc,b=peerInfo.field5bbcc;if(count<=0)return 0;put(0,1);put(12,0);for(let i=0;i<get(8);i++){const step=get(12);put(4,step);const divisor=step<1?get(0):get(4),right=Math.trunc((Math.trunc(b/divisor)%10)/3),left=Math.trunc((Math.trunc(a/divisor)%10)/3);if(left===right)return 1;put(12,(get(12)+10)|0);}return 0;});
  if(slot===0x580){if(shell().field20<2)return 1;if(shell().field20>=4)return 0;const count=(shell().field20-1)|0,now=call('nextUnixTime',null),then=shell().field24,days=Math.trunc(((now-then)|0)*1.1574074074074073e-5)|0;return Number(days>Math.imul(count,5));}
  if(slot===0x584)return 100;
  if(slot===0x588){const first=v(actor,0x584,peer),second=v(peer,0x584,actor);return first<25||second<25?0:Math.trunc(((first+second)|0)/2)|0;}
  if(slot===0x58c)return frame(actor,8,(_raw,_h,get,put)=>{const first=v(actor,0x72c,actor,6),second=v(actor,0x72c,peer,6);if(first<=20&&second<=20)return 0;const sum=(first+second)|0;put(4,100);put(0,sum);return v(actor,0x2b8,sum>100?get(4):get(0));});
  if(slot===0x5a4)return parent(actor,peer,4);
  if(slot===0x5a8)return parent(actor,peer,0);
  if(slot===0x5ac){if(nil(peer)||!low(v(actor,0x26c,peer)))return 0;const own=s.field4b64.field5bbb4,other=peer.execution.field4b64.field5bbb4,a=own.field4,b=own.field0,c=other.field4,d=other.field0;return Number(!nil(a)&&!nil(c)&&a===c||!nil(b)&&!nil(d)&&b===d);}
  if(slot===0x590){if(nil(peer)||!low(v(actor,0x26c,peer)))return 0;if(low(v(actor,0x5ac,peer))||low(v(actor,0x5a4,peer))||low(v(actor,0x5a8,peer))||low(v(peer,0x5a4,actor))||low(v(peer,0x5a8,actor)))return 1;return 0;}
  if(slot===0x594)return Number(!nil(s.field4b64.field5bb90)||!nil(peer.execution.field4b64.field5bb90)||(s.field4900&65535)!==65535||(peer.execution.field4900&65535)!==65535);
  if(slot===0x598)return frame(actor,8,(_raw,_h,get,put)=>{const entryTable=s.field0;put(0,1);if(low(invoke(actor,entryTable,0x580,peer))||low(v(actor,0x57c,peer)))return 1;const first=v(actor,0x72c,actor,6),second=v(actor,0x72c,peer,6);if(first>50&&second>50)return 1;const affinity=v(actor,0x588,peer),area=areaValue();let delay=(Math.trunc(area/-10)-Math.trunc(affinity/10)+30)|0;const delayTable=s.field0;put(4,delay);if(low(invoke(actor,delayTable,0x58c,peer))){delay=(delay-15)|0;put(4,delay);}return delay>1?get(4):get(0);});
  return call('invokeUnknownNativeRelationshipPredicateVirtual',actor,table,slot,...args);
 }
 return{invoke};
}
