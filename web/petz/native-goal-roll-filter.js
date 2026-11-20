import {createNativeAreaPermissions} from './native-area-permissions.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
//rollOnGround5486d0..548a3a. Scene permission8 precedes reference normalization.
//Priority54 permits an existing second target; automatic mode3 doubles the score.
export function createNativeGoalRollFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native roll filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native roll filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const permissions=createNativeAreaPermissions(world),permissionVirtual=(...args)=>world.invokeNativeGoalRollWorldVirtual===undefined?permissions.invoke(...args):call('invokeNativeGoalRollWorldVirtual',...args),permissionModifier=(...args)=>world.invokeNativeGoalRollPermissionVirtual===undefined?permissions.modifier(...args):call('invokeNativeGoalRollPermissionVirtual',...args);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(![0,2,3].includes(mode)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(mode===0&&priority!==54)return 0;
  if(!nil(first.fieldc)){const target=empty();if(first.fieldc!==target)return 0;}
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalRollFilterStackBytes',60);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==60)throw Error('Native roll filter requires shared actor and60-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,60),links=createNativeReferenceLink(world);data.setInt32(0,0,true);data.setFloat64(4,1,true);for(const offset of[12,16,20,24])views.pointers.add(offset);let active=null,value=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function clear(destination,inline){const target=empty();active=constructNativeSpriteReference(views.record(12,16));links.assign(active,target);links.assign(destination,active.fieldc);const r=active;active=null;if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  try{
   const scene=world.global66a820,permission=permissionVirtual(scene,scene.field0,0xb0,8),modifier=permission.field2c;
   let allowed;if(nil(modifier))allowed=permission.field4;else{const argument=permission.field30;allowed=permissionModifier(modifier,modifier.field0,8,argument);}
   if(allowed===0)return finish(0);
   clear(first,false);
   let secondEmpty=nil(second.fieldc);if(!secondEmpty){const target=empty();secondEmpty=second.fieldc===target;}
   if(secondEmpty)clear(second,true);else if(priority!==54)return finish(0);
   let base;if(mode===0&&priority===54){base=3000;priorityOut.field0=99;}else{base=data.getInt32(0,true);priorityOut.field0=75;}
   value=views.record(28,32);value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field4=100;value.field8=100;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;
   const personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,value,0):call('evaluateNativeSocialGoalTrait530a80',personality,value,0);value.field0=0x5b6888;value=null;
   const sum=(base+score)|0,multiplier=mode===3?2:data.getFloat64(4,true),result=Math.trunc(sum*multiplier);return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
