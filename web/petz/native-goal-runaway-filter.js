import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {randomSample} from './goal-selection.js';
//runawayFromSprite549200..54996f. The subtype36 branch relocates the live utility
//target before its late priority/distance checks, including rejected requests.
export function createNativeGoalRunawayFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native runaway filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native runaway filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),inherited=createNativeGoalGiftFilter(world).child,empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function child(a,t,s,...args){if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);if(s===0x28||s===0x34)return createNativePetSocialAwareness(world).invoke(a,t,s,...args);if(s===0x38&&isNativeAlpoDrawPointTable(t))return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args);if(s===0x410&&known(t))return createNativeTraitMapping(a,world).map(...args);return inherited(a,t,s,...args);}
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),chance=()=>((randomSample(()=>call('nextRandom'))>>2)%100);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  const explicit=priority===34,special=!nil(first.fieldc)&&v(first.fieldc,0x18c,2)===36;
  if(mode!==0||!explicit&&!special)return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4){if(!special)return 0;}else if(v(first.fieldc,0x18c,0)===5&&!special)return 0;}
  const high=!nil(first.fieldc)&&v(first.fieldc,0x18c,36)>50;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalRunawayFilterStackBytes',112);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==112)throw Error('Native runaway filter requires shared actor and112-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,112),links=createNativeReferenceLink(world),refs=[];let activeValue=null;
  for(const n of[4,8,12,16,20])data.setInt32(n,0,true);data.setFloat64(24,1,true);
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(base,variation){const r=views.record(80,32);activeValue=r;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=base;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(){const r=value(0,50),p=v(actor,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,r,3):call('evaluateNativeSocialGoalTrait530a80',p,r,3);data.setInt32(12,result,true);endValue();}
  const alert=()=>{if(v(actor,0x18c,1)===0){const table=actor.execution.field0,selected=((randomSample(()=>call('nextRandom'))>>2)%2)===1?0x412:0x5b1;child(actor,table,0x8cc,selected,1,0);}else v(actor,0x820,24);};
  try{
   let timid=v(actor,0x414,actor,3)<25;
   if(special&&!timid){if(v(actor,0x18c,1)===0)timid=true;else if(v(actor,0x414,actor,3)<50){const threshold=v(actor,0x410,3,50,0);timid=chance()<threshold;}else timid=false;}
   let absent=nil(first.fieldc);if(!absent){const target=empty();absent=first.fieldc===target;}
   if(absent){const target=second.fieldc;if(nil(target)||target===empty())return finish(0);links.assign(first,target);}
   let base;
   if(!special){
    if(low(v(actor,0x7f0,first.fieldc))&&!high&&!timid&&!explicit)return finish(0);
    const nullRef=ref(32,empty()),target=first.fieldc;
    if(target===nullRef.fieldc)data.setInt32(16,0,true);
    else{const retained=ref(48,target),r=value(0,100),p=v(actor,0x2ec),affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,r,retained):call('evaluateNativeSocialGoalRelationship530b00',p,r,retained);data.setInt32(16,affinity,true);endValue();retire();}retire();
    if(!low(v(actor,0x7f0,first.fieldc)))data.setFloat64(24,2,true);
    priorityOut.field0=[20,5,6,21,4].includes(priority)?99:98;trait();base=data.getInt32(20,true);data.setInt32(8,1,true);
   }else{
    const shell=call('getShell'),rect=v(actor,0x28),bottom=rect.fieldc,shellHeap=nativeRuntimeMemoryFor(shell);let top;
    if(shellHeap){const b=shellHeap.bytes(shell,0x2b0,4);top=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}else top=typeof shell.field2ac==='object'?('field4'in shell.field2ac?shell.field2ac.field4:shell.field2ac.top):shell.field2b0;
    const distance=(bottom-top)|0;data.setInt32(4,distance,true);
    const maySignal=(distance>300||chance()<30)&&low(actor.execution.flag3ea0);
    const target=first.fieldc,utility=actor.execution.field4aec,targetTable=target.execution.field0,utilityTable=utility.execution.field0,point=child(target,targetTable,0x34,views.record(32,16)),y=point.field4,x=point.field0;
    child(utility,utilityTable,0x38,views.record(48,16),x,y);links.assign(first,actor.execution.field4aec);
    if(!timid){if(maySignal)v(actor,0x6c0,first.fieldc);return finish(0);}
    priorityOut.field0=99;value28.field0=1;
    if(priority===14){base=10000;alert();}
    else if(priority===13){
     if(data.getInt32(4,true)<450){if(maySignal)v(actor,0x6c0,first.fieldc);return finish(0);}
     if(v(actor,0x18c,1)===0){base=10000;if(chance()<50)alert();}
     else{trait();base=data.getInt32(20,true);data.setInt32(8,1,true);}
    }else return finish(0);
   }
   const cleared=ref(64,empty());links.assign(second,cleared.fieldc);retire(true);
   let count=data.getInt32(8,true);if(count!==0){const score=data.getInt32(12,true);if(score===-2147483648&&count===-1)throw Object.assign(Error('Native runaway IDIV overflow.'),{nativeCode:0xc0000094});count=Math.trunc(score/count);}
   const score=(Math.trunc(data.getInt32(16,true)/3)+count+base)|0;data.setInt32(20,score,true);const result=Math.trunc(score*data.getFloat64(24,true));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
