import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//playWithSprite545ac0..546223. Reuses owner argument storage for affinity;
//cursor second-target normalization halves the live multiplier. Target+2ec
//(subtype11), owner84c/35c retain their actual dispatched consumers.
export function createNativeGoalPlaySpriteFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native play-sprite filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native play-sprite filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child;
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if((mode!==0&&mode!==3)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const links=createNativeReferenceLink(world);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native play-sprite filter requires shared actor.');const bytes=call('getNativeGoalPlaySpriteFilterStackBytes',132);if(!(bytes instanceof Uint8Array)||bytes.length!==132)throw Error('Native play-sprite filter requires exact132-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,132),refs=[];data.setFloat64(4,1,true);heap.writePointer(raw,124,owner);data.setInt32(128,mode,true);let activeValue=null;
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base=100,variation=100){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,variation,index){const r=value(offset,base,variation),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   if(!nil(first.fieldc)&&v(first.fieldc,0x18c,2)===11){const unwrapped=ref(12,v(first.fieldc,0x2ec));if(!nil(unwrapped.fieldc))links.assign(first,unwrapped.fieldc);retire();}
   const captured=first.fieldc;let supplied=!nil(captured);if(supplied)supplied=captured!==nullSprite();
   if(supplied){
    if(low(v(actor,0x35c,captured)))return finish(0);
    if(v(first.fieldc,0x18c,27)>=50)data.setFloat64(4,v(actor,0x18c,1)===0?2.5:1.5,true);
    else if(v(first.fieldc,0x18c,36)>50)data.setFloat64(4,10,true);
    else if(v(first.fieldc,0x18c,11)>40&&v(first.fieldc,0x18c,12)<100)data.setFloat64(4,1.5,true);
   }else{links.assign(first,v(actor,0x84c));if(nil(first.fieldc))return finish(0);}
   if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
   const empty=ref(28,nullSprite()),target=first.fieldc;
   if(target!==empty.fieldc){const retained=ref(12,target),r=value(44),personality=v(actor,0x2ec);const score=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);data.setInt32(124,score,true);endValue();retire();}else data.setInt32(124,0,true);retire();
   let secondEmpty=nil(second.fieldc);if(!secondEmpty){const emptyTarget=nullSprite();secondEmpty=second.fieldc===emptyTarget;}
   if(!secondEmpty){const pointer=cursor();if(second.fieldc!==pointer)return finish(0);const r=ref(12,nullSprite());links.assign(second,r.fieldc);retire(true);data.setFloat64(4,data.getFloat64(4,true)*0.5,true);}
   else{const r=ref(28,nullSprite());links.assign(second,r.fieldc);retire();}
   const selected=first.fieldc;let urgent=false;
   if(v(selected,0x18c,36)>50){const shell=call('getShell');urgent=nil(shell)||!low(call('getShell').flag2b);}
   if(urgent)priorityOut.field0=99;
   else if(mode===0&&![20,5,6,21,4].includes(priority))priorityOut.field0=25;
   else{const pointer=cursor();priorityOut.field0=second.fieldc===pointer?98:75;}
   const a=trait(44,100,75,1),b=trait(44,100,75,0),sum=(a+b)|0,c=trait(76,0,50,2),score=(Math.trunc(data.getInt32(124,true)/3)+Math.trunc(c/3)+Math.trunc(sum/2))|0;
   data.setInt32(128,score,true);const result=Math.trunc(score*data.getFloat64(4,true));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
