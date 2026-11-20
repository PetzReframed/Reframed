import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
//sunYourself54e2a0..54e5a2. Borrowed permission7, two lifetimes of the
//same reference bytes, and the final score in the native owner argument slot.
export function createNativeGoalSunFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native sun filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native sun filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==3&&mode!==2)return 0;if(!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalSunFilterStackBytes',76);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==76)throw Error('Native sun filter requires shared actor and76-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),data=new DataView(raw.buffer,raw.byteOffset,76);data.setFloat64(0,1,true);let reference=null,value=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(target){for(const n of[8,12,16,20])views.pointers.add(n);reference=constructNativeSpriteReference(views.record(8,16));links.assign(reference,target);return reference;}
  function retire(inline=false){const r=reference;reference=null;if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  try{
   if(!nil(first.fieldc)){const target=empty();if(first.fieldc!==target)return finish(0);}
   const area=world.global66a820,permissions=createNativeAreaPermissions(world),table=area.field0,permission=world.invokeNativeGoalSunWorldVirtual===undefined?permissions.invoke(area,table,0xb0,7):call('invokeNativeGoalSunWorldVirtual',area,table,0xb0,7),modifier=permission.field2c;let allowed;
   if(nil(modifier))allowed=permission.field4;else{const argument=permission.field30,captured=modifier.field0;allowed=world.invokeNativeGoalSunPermissionVirtual===undefined?permissions.modifier(modifier,captured,8,argument):call('invokeNativeGoalSunPermissionVirtual',modifier,captured,8,argument);}if(allowed===0)return finish(0);
   let cleared=ref(empty());links.assign(first,cleared.fieldc);retire();
   if(!nil(second.fieldc)){const target=empty();if(second.fieldc!==target)return finish(0);}
   cleared=ref(empty());links.assign(second,cleared.fieldc);retire(true);
   priorityOut.field0=98;value=views.record(24,32);value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field4=0;value.field8=100;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;const p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,value,0):call('evaluateNativeSocialGoalTrait530a80',p,value,0);data.setInt32(72,score,true);value.field0=0x5b6888;value=null;const result=Math.trunc(data.getInt32(72,true)*(mode===3?3:data.getFloat64(0,true)));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;if(reference)links.destroy(reference,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
