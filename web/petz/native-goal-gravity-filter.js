import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//gravityGame53e8a0..53ee7d. Cursor second-target halves weight and is replaced
//with the null sprite; all other nonempty second targets reject after scoring.
export function createNativeGoalGravityFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native gravity filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native gravity filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativeGoalGiftFilter(world).child;
 function child(a,t,s,...args){if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);if(s===0x14||s===0x18){const e=getNativeBreedVtableEvidence(t);if(e)return e.kind==='bunny'||e.kind==='pig'?0:Number(e.name.endsWith('.cat')===(s===0x14));if(t?.address===0x5b88c0||t?.address===0x5b92d8)return Number((t.address===0x5b88c0)===(s===0x14));}return fallback(a,t,s,...args);}
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(![0,2,3].includes(mode)||v(actor,0x18c,1)!==0||!call('getShell').field30||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(!low(v(actor,0x14))&&!low(v(actor,0x18)))return 0;
  const captured=first.fieldc;let supplied=!nil(captured);if(supplied)supplied=captured!==nullSprite();
  const links=createNativeReferenceLink(world);
  if(supplied){if(low(v(actor,0x35c,captured)))return 0;const target=first.fieldc;if(target===cursor()||v(target,0x18c,8)===100||low(v(actor,0x26c,first.fieldc)))return 0;}
  else{links.assign(first,v(actor,0x84c));if(nil(first.fieldc))return 0;}
  if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native gravity filter requires shared actor.');const bytes=call('getNativeGoalGravityFilterStackBytes',108);if(!(bytes instanceof Uint8Array)||bytes.length!==108)throw Error('Native gravity filter requires exact108-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,108),refs=[];data.setFloat64(4,1,true);let activeValue=null;
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=views.record(offset,32);r.field4=100;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=100;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,index){const r=value(offset),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   const empty=ref(28,nullSprite()),target=first.fieldc;let affinity=0;
   if(target!==empty.fieldc){const retained=ref(12,target),r=value(44),personality=v(actor,0x2ec);affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);endValue();retire();}retire();
   let secondEmpty=nil(second.fieldc);if(!secondEmpty){const emptyTarget=nullSprite();secondEmpty=second.fieldc===emptyTarget;}
   if(!secondEmpty){const pointer=cursor();if(second.fieldc!==pointer)return finish(0);const r=ref(12,nullSprite());links.assign(second,r.fieldc);retire(true);data.setFloat64(4,0.5,true);}
   else{const r=ref(12,nullSprite());links.assign(second,r.fieldc);retire(true);}
   priorityOut.field0=75;value28.field0=0;const a=trait(44,1),b=trait(76,5),score=(Math.trunc(affinity/3)+Math.trunc(((a+b)|0)/2))|0,result=Math.trunc(score*data.getFloat64(4,true));
   return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter,child};
}
