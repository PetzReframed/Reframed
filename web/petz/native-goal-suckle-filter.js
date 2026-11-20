import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePersonalityTraitDescriptor} from './native-personality-trait-descriptor.js';
//suckleSprite54ebc0..54f25b. Both supplied targets remain owned by the caller.
//The4bdc60 bit4/wildcard check reads the learned DataValue base field4.
export function createNativeGoalSuckleFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native suckle filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native suckle filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0)return 0;if(!nil(call('getShell'))&&low(call('getShell').flag2b))return 0;if(nil(call('getShell').field30))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(priority!==20||nil(first.fieldc))return 0;const supplied=first.fieldc;if(supplied===empty()||low(v(actor,0x35c,supplied))||v(first.fieldc,0x18c,2)!==18||!low(v(actor,0x7f0,first.fieldc)))return 0;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalSuckleFilterStackBytes',144);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==144)throw Error('Native suckle filter requires shared actor and144-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,144),links=createNativeReferenceLink(world),refs=[];data.setInt32(44,0,true);let activeValue=null,persistent=null;
  const finish=result=>{if(persistent){persistent.field0=0x5b6888;persistent=null;}heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base,variation){const r=views.record(offset,32);r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=base;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,index){activeValue=value(offset,base,25);const p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,activeValue,index):call('evaluateNativeSocialGoalTrait530a80',p,activeValue,index);endValue();return score;}
  function relationship(reference){activeValue=value(48,100,100);const p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,activeValue,reference):call('evaluateNativeSocialGoalRelationship530b00',p,activeValue,reference);endValue();return score;}
  try{
   const nullFirst=ref(24,empty()),target=first.fieldc;
   if(target!==nullFirst.fieldc){const retained=ref(8,target);data.setInt32(40,relationship(retained),true);retire();}else data.setInt32(40,0,true);retire();
   if(nil(second.fieldc))return finish(0);const nullTarget=empty(),peer=second.fieldc;if(peer===nullTarget||peer!==cursor()||!low(v(actor,0x7f0,peer))||low(v(actor,0x7f4,second.fieldc)))return finish(0);
   const nullSecond=ref(8,empty()),selected=second.fieldc;let cursorAffinity=0;
   if(selected!==nullSecond.fieldc){const retained=ref(24,selected);cursorAffinity=relationship(retained);retire(true);}retire(true);
   priorityOut.field0=98;data.setUint8(2,Number(v(actor,0x72c,actor,8)<=30));data.setUint8(3,v(actor,0x7f4,first.fieldc));data.setUint8(1,Number(v(actor,0x414,actor,0)<=30&&v(actor,0x414,actor,2)<=30&&v(actor,0x414,actor,1)>=70));
   persistent=value(80,-1,0);const p=v(actor,0x2ec);if(world.readNativeSuckleAttitude5303e0===undefined)createNativePersonalityTraitDescriptor(world).read(p,7,persistent);else call('readNativeSuckleAttitude5303e0',p,7,persistent);
   const mask=persistent.field4,flag=mask===-1||(mask&16)!==0;let base,score;
   if(data.getUint8(2)!==0||data.getUint8(1)!==0||flag){base=500;score=0;}else{if(data.getUint8(3)!==0)return finish(0);const a=trait(48,0,0),b=trait(48,0,2),firstSum=(a+b)|0,c=trait(112,100,1);score=Math.trunc(((firstSum+c)|0)/3);base=data.getInt32(44,true);}
   return finish((score+Math.trunc(cursorAffinity/3)+Math.trunc(data.getInt32(40,true)/3)+base)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();if(persistent)persistent.field0=0x5b6888;heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
