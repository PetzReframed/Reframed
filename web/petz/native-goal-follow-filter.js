import {createNativePersonalityTraitDescriptor} from './native-personality-trait-descriptor.js';
import {createNativeGoalHistoryQuery} from './native-goal-history-query.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {randomSample} from './goal-selection.js';
// FollowSprite53d080..53d95b. Config at scratch+58 contains untouched DWORDs;
// it aliases the later scoring DataValue, after the by-value814 call completes.
export function createNativeGoalFollowFilter(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native follow filter requires ${n}.`);const v=world[n](...a);if(v?.then)throw Error(`Native follow filter requires synchronous ${n}.`);return v;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const inherited=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>inherited(a,a.execution.field0,s,...args);
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,value2c,value30){
  const heap=nativeRuntimeMemoryFor(owner),bytes=call('getNativeGoalFollowFilterStackBytes',124);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==124)throw Error('Native follow filter requires shared owner and124-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let active=[],persistent=null,data=null;
  const finish=n=>{if(persistent){persistent.field0=0x5b6888;persistent=null;}heap.releaseStackStorage(raw);return n;};
  const ref=(offset,target)=>{for(const i of[0,4,8,12])views.pointers.add(offset+i);const r=constructNativeSpriteReference(views.record(offset,16));active.push(r);links.assign(r,target);return r;};
  const retire=(r,inline=false)=>{active=active.filter(x=>x!==r);if(!inline){r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);}else if(r.field4!==r){r.field4.field8=r.field8;r.field8.field4=r.field4;}};
  const value=(offset,base=-1,variation=0)=>{const r=views.record(offset,32);r.field0=0x5b68a0;r.field4=base;r.field8=variation;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field14=0;r.field18=60;r.field1c=0;return r;};
  try{
   const actor=known(owner.execution.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),child=descriptor.flag1b,infant=descriptor.flag1a,attached=descriptor.flag19;
   if((actor.execution.field4900&65535)!==65535&&!low(attached))return finish(0);
   if(low(v(actor,0x47c))&&!low(infant))return finish(0);if(low(v(actor,0x480))&&!low(child))return finish(0);
   if(mode!==0&&mode!==3||!low(v(actor,0x7e8)))return finish(0);
   if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return finish(0);if(v(first.fieldc,0x18c,0)===5)return finish(0);}
   const initial=first.fieldc;
   if(!nil(initial)&&initial!==empty()){if(low(v(actor,0x35c,initial))&&!low(v(first.fieldc,0x260)))return finish(0);}
   else{const other=second.fieldc;if(!nil(other)&&other!==empty())links.assign(first,other);else{const r=ref(40,cursor());links.assign(first,r.fieldc);retire(r);}}
   const distance=v(actor,0x324,first.fieldc);let near=false;if(!nil(first.fieldc)&&v(first.fieldc,0x18c,34)>=50&&distance>0)near=true;
   persistent=value(56);const attitudeOwner=v(actor,0x2ec);if(world.readNativeFollowAttitude5303e0===undefined)createNativePersonalityTraitDescriptor(world).read(attitudeOwner,28,persistent);else call('readNativeFollowAttitude5303e0',attitudeOwner,28,persistent);
   let attracted=false;if(!nil(first.fieldc)&&v(first.fieldc,0x18c,34)>0&&v(first.fieldc,0x18c,28)>0){createNativeTraitMapping(null,world).decay(persistent);attracted=((persistent.field4+persistent.field14)|0)>=50;}
   const config=new DataView(bytes.buffer,bytes.byteOffset+88,36);config.setInt32(8,1,true);config.setInt32(28,1,true);config.setInt32(32,1,true);config.setInt32(12,0,true);config.setInt32(24,2,true);
   if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
   if(low(v(actor,0x26c,first.fieldc))){const table=actor.execution.field0,args=Array.from({length:9},(_,i)=>config.getInt32(i*4,true));if(!low(inherited(actor,table,0x814,first,...args,1)))return finish(0);}
   let multiplier;if((near&&v(actor,0x18c,1)===0)||attracted){multiplier=3;const r=ref(40,empty());links.assign(second,r.fieldc);retire(r);}else multiplier=distance>0?0.5:0.1;
   if(low(v(first.fieldc,0x260))&&low(world.queryNativeFollowGoalHistory51c1f0===undefined?createNativeGoalHistoryQuery(world).recent(actor.execution.field3d50,descriptor.field20,attracted?60:180):call('queryNativeFollowGoalHistory51c1f0',actor.execution.field3d50,descriptor.field20,attracted?60:180))&&((randomSample(()=>call('nextRandom'))>>2)%100)<95)return finish(0);
   let relationship=0;const nullRef=ref(40,empty()),target=first.fieldc;
   if(target!==nullRef.fieldc){const targetRef=ref(24,target);data=value(88,100,100);const personality=v(actor,0x2ec);relationship=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,data,targetRef):call('evaluateNativeSocialGoalRelationship530b00',personality,data,targetRef);data.field0=0x5b6888;data=null;retire(targetRef,true);}retire(nullRef,true);
   const reset=ref(40,empty());links.assign(second,reset.fieldc);retire(reset,true);
   priorityOut.field0=mode!==0||[20,5,6,21,4].includes(priority)?75:25;
   value28.field0=near||attracted?(actor.execution.field3e04<<1):actor.execution.field3e04;
   const species=v(actor,0x18c,1),roll=(randomSample(()=>call('nextRandom'))>>2)%100;value2c.field0=roll<(species===0?50:80)?1:27;value30.field0=0;
   const score=(base,variation,index)=>{data=value(88,base,variation);const personality=v(actor,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,data,index):call('evaluateNativeSocialGoalTrait530a80',personality,data,index);data.field0=0x5b6888;data=null;return result;};
   let sum=score(100,100,3);sum=(sum+score(100,50,1))|0;sum=(sum+score(50,50,2))|0;const last=score(100,50,10),total=(Math.trunc(sum/3)+Math.trunc(last/3)+Math.trunc(relationship/3))|0;return finish(Math.trunc(total*multiplier)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;for(const r of active.reverse())links.destroy(r,0);if(persistent)persistent.field0=0x5b6888;heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
