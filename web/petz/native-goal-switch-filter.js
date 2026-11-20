import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetPlayTargets} from './native-pet-play-targets.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {randomSample} from './goal-selection.js';
//switchSprite54e640..54ea2b. Candidate storage48e0 remains owned by the
//actor. Candidate pointers/counts reload after each target-info callback.
export function createNativeGoalSwitchFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native switch filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native switch filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>invoke(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function invoke(actor,table,slot,...args){if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return child(actor,table,slot,...args);if(known(table)){if(slot===0x384)return createNativePetSocialObjects(world).query(actor,...args);if(slot===0x964)return createNativePetPlayTargets(world).invoke(actor,table,slot,...args);if(slot===0x350)return createNativePetStartupWorldReferences(world).shelfHere();}return child(actor,table,slot,...args);}
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==2||v(actor,0x18c,1)!==1)return 0;const shell=call('getShell');if(!nil(shell)&&low(call('getShell').flag2b))return 0;if(nil(call('getShell').field274)||!low(v(actor,0x7e8))||v(actor,0x414,actor,10)<95)return 0;
  if(!nil(first.fieldc)){const target=empty();if(first.fieldc!==target)return 0;}createNativeReferenceLink(world).assign(first,empty());
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalSwitchFilterStackBytes',84);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==84)throw Error('Native switch filter requires shared actor and84-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),data=new DataView(raw.buffer,raw.byteOffset,84);let reference=null,value=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(target){for(const n of[0,4,8,12])views.pointers.add(n);reference=constructNativeSpriteReference(views.record(0,16));links.assign(reference,target);return reference;}
  function retire(inline=false){const r=reference;reference=null;if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  try{
   const vector=actor.execution.field48e0,count=v(actor,0x384,0,0,vector,0,0);
   if((count===0||((randomSample(()=>call('nextRandom'))>>2)%100)<50)&&low(v(actor,0x350))){for(const n of[0,4,8,12])views.pointers.add(n);reference=createNativePetStartupWorldReferences(world).caseReference(views.record(0,16));const target=reference.fieldc;v(actor,0x384,0,target,vector,0,0);retire();}
   if(v(actor,0x964,vector)===0)return finish(0);
   const rows=createNativeSocialCandidateQuery(world);let index=0,rowIndex=0;data.setInt32(80,0,true);
   if(vector.field4>0){while(true){const target=empty();if(first.fieldc!==target)break;const storage=vector.field0,captured=actor.execution.field0,candidate=rows.refAt(storage,rowIndex).fieldc;invoke(actor,captured,0x760,candidate,views.record(16,16),0);if(data.getInt32(16,true)<40)links.assign(first,rows.refAt(vector.field0,rowIndex).fieldc);index=(data.getInt32(80,true)+1)|0;const liveCount=vector.field4;rowIndex++;data.setInt32(80,index,true);if(index>=liveCount)break;}}
   const target=empty();if(first.fieldc===target)return finish(0);
   if(!nil(second.fieldc)){const target=empty();if(second.fieldc!==target)return finish(0);}
   const cleared=ref(empty());links.assign(second,cleared.fieldc);retire(true);
   priorityOut.field0=98;value=views.record(32,32);value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field4=100;value.field8=100;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;const p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,value,10):call('evaluateNativeSocialGoalTrait530a80',p,value,10);value.field0=0x5b6888;value=null;return finish(score);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;if(reference)links.destroy(reference,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
