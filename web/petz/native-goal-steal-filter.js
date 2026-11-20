import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
//stealToy54dcb0..54e057. The92-byte view includes the native owner/priority
//argument slots: only the owner's low byte is replaced for the818 argument.
export function createNativeGoalStealFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native steal filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native steal filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0||![19,21,33].includes(priority)||v(actor,0x18c,1)!==1||nil(call('getShell').field30))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const table=actor.execution.field0,target=second.fieldc;
  if(!low(child(actor,table,0x26c,target))||!low(v(second.fieldc,0x18)))return 0;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalStealFilterStackBytes',92);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==92)throw Error('Native steal filter requires shared actor and92-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,92),links=createNativeReferenceLink(world);data.setInt32(0,0,true);data.setFloat64(4,1,true);heap.writePointer(raw,80,owner);data.setUint8(80,allowChild);data.setInt32(88,priority,true);let reference=null,value=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function retire(inline){const r=reference;reference=null;if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  const reject=()=>{retire(true);return finish(0);};
  try{
   const held=v(actor,0x340,second.fieldc);for(const n of[12,16,20,24])views.pointers.add(n);reference=constructNativeSpriteReference(views.record(12,16));links.assign(reference,held);
   const selected=reference.fieldc;if(nil(selected)){retire(false);return finish(0);}links.assign(first,selected);
   const manager=second.fieldc.execution.field3d50,token=world.invokeNativeGoalStealManagerVirtual===undefined?createNativeGoalManagerQueries(world).invoke(manager,manager.field0,0xc):call('invokeNativeGoalStealManagerVirtual',manager,manager.field0,0xc),goal=token.field4;
   if(goal!==15&&(goal!==103||priority!==33))return reject();
   const peer=second.fieldc,captured=actor.execution.field0;for(const index of[2,3,7,8])data.setInt32(28+index*4,0,true);data.setInt32(52,1,true);
   let mutual=low(child(actor,captured,0x920,peer));if(!mutual)mutual=low(v(peer,0x920,actor));data.setUint8(80,Number(mutual));
   let capturedTable=actor.execution.field0,config=Array.from({length:9},(_,i)=>data.getInt32(28+i*4,true));
   if(!low(child(actor,capturedTable,0x818,...config,data.getInt32(80,true))))return reject();
   if(!data.getUint8(80)){capturedTable=actor.execution.field0;config=Array.from({length:9},(_,i)=>data.getInt32(28+i*4,true));if(!low(child(actor,capturedTable,0x814,second,...config,1)))return reject();}
   priorityOut.field0=98;let score;
   if(priority===33)score=10000;
   else{value=views.record(28,32);value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field4=100;value.field8=50;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;const p=v(actor,0x2ec),trait=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,value,4):call('evaluateNativeSocialGoalTrait530a80',p,value,4);value.field0=0x5b6888;value=null;if(v(actor,0x414,actor,4)>50)data.setFloat64(4,10,true);score=(trait+data.getInt32(0,true))|0;}
   data.setInt32(88,score,true);const result=Math.trunc(score*data.getFloat64(4,true));retire(true);return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;if(reference)links.destroy(reference,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
