import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';
import {randomSample} from './goal-selection.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//tossSpriteWithPet54f2e0..54f878. Actual aligned124-byte stack, owned
//relationship temporaries, config/value overlay and priority-dependent RNG.
export function createNativeGoalTossFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native toss filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native toss filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0||v(actor,0x18c,1)!==1||nil(call('getShell').field30)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalTossFilterStackBytes',124);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==124)throw Error('Native toss filter requires shared actor and124-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,124),links=createNativeReferenceLink(world),refs=[];data.setFloat64(16,1,true);let activeValue=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base,variation){const r=views.record(offset,32);activeValue=r;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=base;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,index){const r=value(offset,base,50),p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,r,index):call('evaluateNativeSocialGoalTrait530a80',p,r,index);endValue();return score;}
  try{
   let captured=actor.execution.field0;if(!low(child(actor,captured,0x26c,second.fieldc)))return finish(0);captured=actor.execution.field0;if(low(child(actor,captured,0x7e0,second.fieldc,priority,0)))return finish(0);
   data.setInt32(12,-1,true);if(priority>=24&&priority<=37){const manager=second.fieldc.execution.field3d50,token=world.invokeNativeGoalTossManagerVirtual===undefined?createNativeGoalManagerQueries(world).invoke(manager,manager.field0,0xc):call('invokeNativeGoalTossManagerVirtual',manager,manager.field0,0xc),index=token.field4;if(index<0)return finish(0);const registry=world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');if(index>=registry.field4)return finish(0);const storage=registry.field0,entry=nativeRuntimeMemoryFor(storage)?.readPointer(storage,index*4)??storage[index];if(nil(entry)||descriptor.field20!==entry.field20)return finish(0);data.setInt32(12,priority,true);}else if(priority!==-1&&priority!==19)return finish(0);
   const supplied=first.fieldc;let missing=nil(supplied);if(!missing)missing=supplied===empty();
   if(!missing){if(low(v(actor,0x35c,supplied)))return finish(0);const target=first.fieldc;if(target===cursor()||v(target,0x18c,8)>=50||low(v(actor,0x26c,first.fieldc)))return finish(0);if(v(first.fieldc,0x18c,25)>50&&v(first.fieldc,0x18c,26)>50)data.setFloat64(16,1.5,true);}
   else{links.assign(first,v(actor,0x878));if(nil(first.fieldc))return finish(0);}
   const flag=((priority&-256)|Number(priority!==data.getInt32(12,true)))|0;data.setInt32(64,1,true);data.setInt32(68,0,true);data.setInt32(80,2,true);data.setInt32(84,0,true);data.setInt32(88,0,true);captured=actor.execution.field0;const config=Array.from({length:9},(_,i)=>data.getInt32(56+i*4,true));if(!low(child(actor,captured,0x814,second,...config,flag)))return finish(0);
   const nullRef=ref(40,empty()),target=second.fieldc;let affinity=0;if(target!==nullRef.fieldc){const retained=ref(24,target),r=value(56,100,100),p=v(actor,0x2ec);affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,r,retained):call('evaluateNativeSocialGoalRelationship530b00',p,r,retained);endValue();retire(true);}retire(true);
   if(priority===19){const threshold=v(actor,0x7f8);if(((randomSample(()=>call('nextRandom'))>>2)%100)>=threshold)return finish(0);const multiplied=data.getFloat64(16,true)*10;value28.field0=1;data.setFloat64(16,multiplied,true);}else if(priority===data.getInt32(12,true)){const multiplied=data.getFloat64(16,true)*10;value28.field0=0;data.setFloat64(16,multiplied,true);}
   priorityOut.field0=98;const score=(trait(92,100,5)+Math.trunc(affinity/3))|0;data.setInt32(12,score,true);const result=Math.trunc(score*data.getFloat64(16,true));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
