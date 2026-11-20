import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {randomSample} from './goal-selection.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//tugOnSprite54fdb0..5505cf. Persistent stack totals, two native priority
//branches, overlapped DataValue/reference84 and owned relationship scopes.
export function createNativeGoalTugFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native tug filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native tug filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0||v(actor,0x18c,1)!==1||nil(call('getShell').field30)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalTugFilterStackBytes',184);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==184)throw Error('Native tug filter requires shared actor and184-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,184),links=createNativeReferenceLink(world),refs=[];for(const offset of[8,64,68,72,80])data.setInt32(offset,0,true);let activeValue=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,offset===84?32:16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base,variation){for(let n=0;n<16;n+=4)views.pointers.delete(offset+n);const r=views.record(offset,32);activeValue=r;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=base;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(index,variation){const r=value(84,100,variation),p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,r,index):call('evaluateNativeSocialGoalTrait530a80',p,r,index);endValue();return score;}
  function pointerToSecond(){heap.writePointer(raw,76,heap.bytes(second,12,4));}
  function secondTarget(){return heap.readPointer(heap.readPointer(raw,76),0);}
  function relationship(target,refOffset,nullOffset,valueOffset,storeOffset){const blank=ref(nullOffset,empty()),selected=target();let score=0;if(selected!==blank.fieldc){const retained=ref(refOffset,selected),r=value(valueOffset,100,100),p=v(actor,0x2ec);score=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,r,retained):call('evaluateNativeSocialGoalRelationship530b00',p,r,retained);if(storeOffset!==null)data.setInt32(storeOffset,score,true);endValue();retire(true);}else if(storeOffset!==null)data.setInt32(storeOffset,0,true);retire(true);return score;}
  function divide(a,b){if(b===0||(a===-2147483648&&b===-1))throw Object.assign(Error('Native tug filter IDIV fault.'),{nativeCode:0xc0000094});return Math.trunc(a/b)|0;}
  try{
   if(priority===19){const captured=actor.execution.field0,target=second.fieldc;pointerToSecond();if(!low(child(actor,captured,0x26c,target))||!low(v(secondTarget(),0x18)))return finish(0);const threshold=v(actor,0x7f8);if(((randomSample(()=>call('nextRandom'))>>2)%100)>=threshold)return finish(0);if(low(v(actor,0x7e0,secondTarget(),19,0)))return finish(0);
    if(!nil(first.fieldc)){const target=empty();if(first.fieldc!==target)return finish(0);}links.assign(first,v(actor,0x87c));if(nil(first.fieldc))return finish(0);
    const peer=secondTarget(),table=actor.execution.field0;data.setInt32(124,1,true);data.setInt32(128,0,true);data.setInt32(140,2,true);data.setInt32(144,0,true);data.setInt32(148,0,true);let mutual=low(child(actor,table,0x920,peer));if(!mutual)mutual=low(v(peer,0x920,actor));data.setUint8(8,Number(mutual));
    let flag=data.getInt32(8,true),capturedTable=actor.execution.field0,config=Array.from({length:9},(_,i)=>data.getInt32(116+i*4,true));if(!low(child(actor,capturedTable,0x818,...config,flag)))return finish(0);
    if(!data.getUint8(8)){capturedTable=actor.execution.field0;config=Array.from({length:9},(_,i)=>data.getInt32(116+i*4,true));if(!low(child(actor,capturedTable,0x814,second,...config,1)))return finish(0);}
    const a=trait(1,100),b=trait(0,100);data.setInt32(80,(a+b)|0,true);data.setInt32(8,2,true);
   }else if(priority===20){const supplied=first.fieldc;if(nil(supplied)||supplied===empty()||low(v(actor,0x35c,supplied))||v(first.fieldc,0x18c,2)!==35)return finish(0);pointerToSecond();const target=cursor();if(secondTarget()!==target)return finish(0);data.setInt32(72,500,true);const a=trait(0,50),b=trait(1,50);data.setInt32(68,(a+b)|0,true);data.setInt32(64,2,true);
   }else return finish(0);
   if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);relationship(()=>first.fieldc,12,84,116,60);
   const captured=actor.execution.field0;if(!low(child(actor,captured,0x7f0,secondTarget()))||low(v(actor,0x7f4,secondTarget())))return finish(0);const affinity=relationship(secondTarget,44,28,152,null);
   priorityOut.field0=98;let count=data.getInt32(8,true),a=count===0?0:divide(data.getInt32(80,true),count);count=data.getInt32(64,true);const b=count===0?0:divide(data.getInt32(68,true),Math.imul(count,3));return finish((a+b+Math.trunc(affinity/3)+Math.trunc(data.getInt32(60,true)/3)+data.getInt32(72,true))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
