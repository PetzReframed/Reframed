import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGravityFilter} from './native-goal-gravity-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {randomSample} from './goal-selection.js';
//hairball53fe90..5401d5: one captured CRT RNG import, live timer between draws,
//owned null targets, trait11 scoring and direct trait3 raw-value multiplier.
export function createNativeGoalHairballFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native hairball filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native hairball filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGravityFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const empty=r=>{if(nil(r.fieldc))return true;const target=nullSprite();return r.fieldc===target;};
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  if(world.nativeAssetTrial)return 0;
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(![1,3].includes(mode)||v(actor,0x18c,1)!==0||!call('getShell').field30)return 0;
  if(!low(v(actor,0x18))&&!low(v(actor,0x14))||!low(actor.execution.flag3ed5))return 0;
  const random=world.nextRandom;if(typeof random!=='function')throw Error('Native hairball filter requires nextRandom.');const draw=()=>randomSample(()=>random.call(world));
  if(((draw()>>2)%100)>=5&&(actor.execution.field3e1c>=600||((draw()>>2)%100)>=25))return 0;
  if(!empty(first))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native hairball filter requires shared actor.');const bytes=call('getNativeGoalHairballFilterStackBytes',68);if(!(bytes instanceof Uint8Array)||bytes.length!==68)throw Error('Native hairball filter requires exact68-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,68),links=createNativeReferenceLink(world);for(const n of[20,24,28,32])views.pointers.add(n);data.setInt32(0,0,true);data.setInt32(4,0,true);data.setInt32(8,0,true);data.setFloat64(12,1,true);let active=null,value=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function clear(destination,inline){const target=nullSprite();active=constructNativeSpriteReference(views.record(20,16));links.assign(active,target);links.assign(destination,active.fieldc);const old=active;active=null;if(!inline)links.destroy(old,0);else{const next=old.field4;if(next!==old){next.field8=old.field8;old.field8.field4=old.field4;}}}
  try{
   clear(first,false);if(!empty(second))return finish(0);clear(second,true);priorityOut.field0=99;
   let score,count,bonus;if(v(actor,0x414,actor,11)>0){const r=views.record(36,32);r.field4=100;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=75;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;value=r;const personality=v(actor,0x2ec);score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,11):call('evaluateNativeSocialGoalTrait530a80',personality,r,11);value=null;r.field0=0x5b6888;bonus=data.getInt32(0,true);count=1;}else{score=data.getInt32(4,true);count=data.getInt32(8,true);bonus=200;}
   const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[3],table=trait.field0,rawValue=(table?.address??table)===0x5a95bc?trait.field4:call('invokeNativeBiorhythmTraitVirtual',trait,table,0xc),multiplier=rawValue>10?3:data.getFloat64(12,true);
   if(count===-1&&score===-2147483648)throw Object.assign(Error('Native signed division overflow.'),{nativeCode:0xc0000094});const sum=((count===0?0:Math.trunc(score/count))+bonus)|0,result=Math.trunc(sum*multiplier);
   return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
