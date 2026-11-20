import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateNames} from './native-pet-state-names.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeMouseStateActivation} from './native-mouse-state-activation.js';
export const NATIVE_MOUSE_STATE_MACHINE_TABLE=Object.freeze({address:0x5b7a94});
//48fb80 construction,4caa90 owner/name setup,4caab0 dispatch and4cf740 wrapper.
//48fc20 is the same complete base transition used by the Pet state machine.
export function createNativeMouseStateMachine(world,embeddedActor=null){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse state requires synchronous ${n}.`);return r;};
 const sprite=(...args)=>world.invokeNativeMouseSpriteVirtual===undefined?createNativeMouseStateActivation(world).execute(...args):call('invokeNativeMouseSpriteVirtual',...args);
 function construct(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x48)throw Error('Native Mouse state requires shared0x48 allocation.');const v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);v.pointers.add(0x44);const m=v.record(0,0x48,{unsigned:[0x38,0x3c]});m.field0={address:0x5ab4b4};m.field38=0;m.field3c=0;m.flag40=0;m.flag41=0;m.field4=0;for(let o=12;o<52;o+=4)m[`field${o.toString(16)}`]=0;m.field0=NATIVE_MOUSE_STATE_MACHINE_TABLE;return m;}
 function invoke(m,table,slot,...a){
  if(slot===0x10&&(table===NATIVE_MOUSE_STATE_MACHINE_TABLE||(embeddedActor&&table===NATIVE_MOUSE_SPRITE_TABLES.state))){const leave=m.flag41,captured=m.field0,enter=m.flag40;return invoke(m,captured,4,enter,leave);} //48fd00..48fd0e

  if(embeddedActor&&table===NATIVE_MOUSE_SPRITE_TABLES.state){
   if(slot===0x14)return transition(m,a[0]);
   if(slot===4){const id=m.field4;if(id>=1&&id<=8)return sprite(embeddedActor,embeddedActor.execution.field0,[0x46c,0x470,0x474,0x478,0x47c,0x454,0x458,0x480][id-1],...a);return;}
  }
  if(table!==NATIVE_MOUSE_STATE_MACHINE_TABLE)return call('invokeNativeMouseStateVirtual',m,table,slot,...a);
  if(slot===0x24){const captured=m.field0;m.field44=a[0];return invoke(m,captured,0x18,4000,4);}
  if(slot===0x18)return createNativePetStateNames(m.field44,world).load(m,...a);
  if(slot===0x20)return invoke(m,m.field0,0x14,a[0]);
  if(slot===0x14)return transition(m,a[0]);
  if(slot===4){const id=m.field4;if(id>=1&&id<=3){const actor=m.field44;return sprite(actor,actor.execution.field0,0x448+(id-1)*4,a[0],a[1]);}return;}
  return call('invokeNativeMouseStateVirtual',m,table,slot,...a);
 }
 function transition(m,requested){if(!Number.isInteger(requested))throw Error('Native Mouse state requires signed state.');const memory=m.field38;if(memory!==0){const raw=createNativeRawMemory(world);raw.unlock(call('resolveRawMemoryPointer',memory));raw.unlock(call('resolveRawMemoryPointer',m.field3c));}
  const entering=m.flag40!==0;if(entering)m.flag40=0;m.flag41=1;m.field8=requested;invoke(m,m.field0,4,0,1);m.flag41=0;if(entering)m.flag40=1;
  for(let o=0x30;o>=0x10;o-=4)m[`field${o.toString(16)}`]=m[`field${(o-4).toString(16)}`];m.fieldc=requested;
  if(entering){const leave=m.flag41,enter=m.flag40;m.field4=requested;invoke(m,m.field0,4,enter,leave);}else{const now=call('nextMilliseconds');if(!Number.isInteger(now)||now<0||now>0xffffffff)throw Error('Native Mouse state requires DWORD milliseconds.');const leave=m.flag41;m.field34=Math.floor(now/17);m.field4=requested;m.flag40=1;invoke(m,m.field0,4,1,leave);}m.flag40=0;
 }
 return{construct,invoke,transition};
}
