import {createNativeTraitMapping} from './native-trait-mapping.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//sleep54ac70..54b2e1. Attached target selection bypasses affinity; low
//physiology branches publish priorities without a random draw.
export function createNativeGoalSleepFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native sleep filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native sleep filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child;
 const v=(a,s,...args)=>s===0x410&&world.invokeNativeGoalCandidateOwnerVirtual===undefined?createNativeTraitMapping(a,world).map(...args):child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if((mode!==0&&mode!==1)||nil(call('getShell').field30))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const links=createNativeReferenceLink(world);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native sleep filter requires shared actor.');const bytes=call('getNativeGoalSleepFilterStackBytes',120);if(!(bytes instanceof Uint8Array)||bytes.length!==120)throw Error('Native sleep filter requires exact120-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,120),refs=[];data.setInt32(8,0,true);data.setInt32(12,0,true);data.setFloat64(16,1,true);let activeValue=null;
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base=100,variation=100){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,variation,index){const r=value(offset,base,variation),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   const attached=actor.execution.field4900&65535;
   if(attached!==65535){
    let count=world.global66a860,registry,embedded=false;if(count===undefined){registry=world.global66a85c;if(registry!==null&&typeof registry==='object'){const n=registry.field4;embedded=Number.isInteger(n);if(embedded)count=n;}}
    if(!Number.isInteger(count))throw Error('Native sleep requires global66a860.');let target=null;
    if(count>0){const storage=embedded?registry.field0:world.global66a85c,rows=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage;for(let i=0;i<count;i++)if((rows[i].execution.field3694&65535)===attached){const live=embedded?world.global66a85c.field0:world.global66a85c;target=(nativeRuntimeMemoryFor(live)?.pointerWords(live)??live)[i];break;}}
    const selected=ref(24,target);links.assign(first,selected.fieldc);retire();
   }else{
    const captured=first.fieldc;let supplied=!nil(captured);if(supplied)supplied=captured!==nullSprite();
    if(!supplied){const empty=ref(40,nullSprite());links.assign(first,empty.fieldc);retire();}
    else{
     if(low(v(actor,0x35c,captured))||!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
     const empty=ref(40,nullSprite()),target=first.fieldc;
     if(target!==empty.fieldc){const retained=ref(24,target),r=value(56),personality=v(actor,0x2ec);const score=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);data.setInt32(8,score,true);endValue();retire();}else data.setInt32(8,0,true);retire();
    }
   }
   if(!nil(second.fieldc)){const empty=nullSprite();if(second.fieldc!==empty)return finish(0);}
   const empty=ref(40,nullSprite());links.assign(second,empty.fieldc);retire();
   const physiology=v(actor,0x72c,actor,0);let score=0;
   if(physiology<10){data.setInt32(12,25,true);priorityOut.field0=99;value28.field0=1;data.setFloat64(16,10,true);}
   else if(physiology<30){data.setInt32(12,25,true);priorityOut.field0=75;value28.field0=0;}
   else{
    const target=first.fieldc;if(target===nullSprite()||v(target,0x18c,8)<75||v(first.fieldc,0x18c,23)<75||physiology>=75)return finish(0);
    const threshold=v(actor,0x410,0,100,25);if(((call('nextRandom')>>2)%100)>=threshold)return finish(0);
    score=trait(88,0,100,0);priorityOut.field0=mode===0&&![20,5,6,21,4].includes(priority)?25:75;value28.field0=Number(physiology<40);
   }
   const sum=(Math.trunc(data.getInt32(8,true)/3)+score+data.getInt32(12,true))|0;data.setInt32(12,sum,true);const result=Math.trunc(sum*data.getFloat64(16,true));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
