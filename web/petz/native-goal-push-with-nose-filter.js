import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//PushWithNose546ca0..5471cc. Adult/child trait10 profiles differ; the
//adult branch adds25 after independently truncated relationship/trait thirds.
export function createNativeGoalPushWithNoseFilter(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native push-with-nose requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native push-with-nose requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_v28,_v2c,_v30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),childFlag=descriptor.flag1b,infant=descriptor.flag1a,attached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(attached))return 0;
  if(low(v(actor,0x47c))&&!low(infant)||low(v(actor,0x480))&&!low(childFlag))return 0;
  if(mode!==2&&mode!==3)return 0;const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');if(!nil(shell())&&low(shell().flag2b))return 0;if(nil(shell().field30)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(low(v(actor,0x488)))return 0;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalPushWithNoseFilterStackBytes',104);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==104)throw Error('Native push-with-nose requires104-byte shared scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),refs=[];let data=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=offset;n<offset+16;n+=4)views.pointers.add(n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(){links.destroy(refs.pop(),0);}
  function value(offset,base,variation){for(let n=offset;n<offset+32;n+=4)views.pointers.delete(n);data=views.record(offset,32);data.field0=0x5b68a0;data.field4=base;data.field8=variation;data.fieldc=100;data.flag10=1;data.flag11=0;data.flag12=0;data.field14=0;data.field18=60;data.field1c=0;return data;}
  const end=()=>{data.field0=0x5b6888;data=null;};
  function relationship(reference,blankOffset,targetOffset){const blank=ref(blankOffset,empty()),target=reference.fieldc;let result=0;if(target!==blank.fieldc){const retained=ref(targetOffset,target),comparison=value(40,100,100),personality=v(actor,0x2ec);result=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,comparison,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,comparison,retained);end();retire();}retire();return result;}
  function trait(offset,base,variation,index){const comparison=value(offset,base,variation),personality=v(actor,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,comparison,index):call('evaluateNativeSocialGoalTrait530a80',personality,comparison,index);end();return result;}
  try{
   let target=first.fieldc,missing=nil(target);if(!missing)missing=target===empty();
   if(missing){links.assign(first,v(actor,0x85c));target=first.fieldc;if(nil(target))return finish(0);}
   else{if(low(v(actor,0x358,target)))return finish(0);if(v(first.fieldc,0x18c,8)>80)return finish(0);target=first.fieldc;if(target===cursor())return finish(0);}
   if(!low(v(actor,0x7f0,target))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
   const firstScore=relationship(first,24,8);
   if(!nil(second.fieldc)){const nullTarget=empty();if(second.fieldc!==nullTarget)return finish(0);}
   const blank=ref(8,empty());links.assign(second,blank.fieldc);retire();priorityOut.field0=98;
   const childNow=low(v(actor,0x480)),score=trait(40,childNow?100:0,50,10),last=trait(72,100,75,1);
   return finish((Math.trunc(score/3)+Math.trunc(firstScore/3)+last+(childNow?0:25))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
