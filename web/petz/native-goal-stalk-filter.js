import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//stalkAttackSprite54d590..54dc2e. Aligned124-byte scratch retains affinity,
//the live target multiplier, two reference scopes and DataValue ownership.
export function createNativeGoalStalkFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native stalk filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native stalk filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(![0,2,3].includes(mode)||!low(v(actor,0x7e8))||v(actor,0x18c,1)!==0)return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalStalkFilterStackBytes',124);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==124)throw Error('Native stalk filter requires shared actor and124-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,124),links=createNativeReferenceLink(world),refs=[];data.setFloat64(16,1,true);let activeValue=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base,variation){const r=views.record(offset,32);activeValue=r;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=base;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,index){const r=value(offset,base,150),p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,r,index):call('evaluateNativeSocialGoalTrait530a80',p,r,index);endValue();return score;}
  try{
   const supplied=first.fieldc;let missing=nil(supplied);if(!missing)missing=supplied===empty();
   if(!missing){if(low(v(actor,0x35c,supplied))||v(first.fieldc,0x18c,8)===100)return finish(0);if(v(first.fieldc,0x18c,36)>90)data.setFloat64(16,10,true);else if(v(actor,0x324,first.fieldc)>0||low(v(actor,0x330,first.fieldc)))data.setFloat64(16,2,true);else if(v(first.fieldc,0x18c,36)>50)data.setFloat64(16,1.5,true);}
   else{links.assign(first,v(actor,0x874));if(nil(first.fieldc))return finish(0);}
   if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
   const nullRef=ref(44,empty()),target=first.fieldc;
   if(target===nullRef.fieldc)data.setInt32(12,0,true);
   else{const retained=ref(28,target),r=value(60,100,100),p=v(actor,0x2ec),affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,r,retained):call('evaluateNativeSocialGoalRelationship530b00',p,r,retained);data.setInt32(12,affinity,true);endValue();retire();}retire();
   let secondEmpty=nil(second.fieldc);if(!secondEmpty){const target=empty();secondEmpty=second.fieldc===target;}
   if(!secondEmpty){const target=cursor();if(second.fieldc!==target)return finish(0);const cleared=ref(28,empty());links.assign(second,cleared.fieldc);retire(true);data.setFloat64(16,data.getFloat64(16,true)*0.75,true);}
   else{const cleared=ref(44,empty());links.assign(second,cleared.fieldc);retire();}
   let urgent=false;if(v(first.fieldc,0x18c,36)>90){const shell=call('getShell');urgent=nil(shell)||!low(call('getShell').flag2b);}
   if(urgent)priorityOut.field0=99;else if(mode===0&&![20,5,6,21,4].includes(priority))priorityOut.field0=25;else{const target=cursor();priorityOut.field0=second.fieldc===target?98:75;}
   const a=trait(60,0,1),b=trait(92,100,0),sum=(Math.trunc(data.getInt32(12,true)/3)+Math.trunc(((a+b)|0)/2))|0;data.setInt32(12,sum,true);const result=Math.trunc(sum*data.getFloat64(16,true));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
