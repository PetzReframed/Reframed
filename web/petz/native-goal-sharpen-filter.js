import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//sharpenClawsOnSprite549da0..54a40e. Region count and selected rectangle
//are deliberately reloaded around RNG/modifier callbacks.86c stays explicit.
export function createNativeGoalSharpenFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native sharpen filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native sharpen filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child;
 const v=(a,s,...args)=>s===0x38&&world.invokeNativeGoalCandidateOwnerVirtual===undefined&&isNativeAlpoDrawPointTable(a.execution.field0)?createNativeAlpoDrawPoint(a,world).setDrawPoint(...args):child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if((mode!==0&&mode!==3)||v(actor,0x18c,1)!==0||nil(call('getShell').field30)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(!low(v(actor,0x14))&&!low(v(actor,0x18)))return 0;
  const links=createNativeReferenceLink(world);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native sharpen filter requires shared actor.');const bytes=call('getNativeGoalSharpenFilterStackBytes',116);if(!(bytes instanceof Uint8Array)||bytes.length!==116)throw Error('Native sharpen filter requires exact116-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,116),refs=[];data.setInt32(8,0,true);data.setFloat64(12,1,true);let activeValue=null;
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base=100,variation=100){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,variation,index){const r=value(offset,base,variation),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   const captured=first.fieldc;let supplied=!nil(captured);if(supplied)supplied=captured!==nullSprite();
   if(supplied){if(low(v(actor,0x35c,captured))||v(first.fieldc,0x18c,8)<100)return finish(0);}
   else{
    const selected=v(actor,0x86c),scene=world.global66a820,permissions=createNativeAreaPermissions(world);
    const region=world.invokeNativeGoalSharpenWorldVirtual===undefined?permissions.invoke(scene,scene.field0,0xb0,9):call('invokeNativeGoalSharpenWorldVirtual',scene,scene.field0,0xb0,9);
    function count(){const owner=region.field2c;if(nil(owner))return region.field4;const argument=region.field30,table=owner.field0;return world.invokeNativeGoalSharpenPermissionVirtual===undefined?permissions.modifier(owner,table,8,argument):call('invokeNativeGoalSharpenPermissionVirtual',owner,table,8,argument);}
    const available=count();
    if(available>0&&(nil(selected)||((call('nextRandom')>>2)%100)<40)){
     const divisor=count(),sample=call('nextRandom')>>2;if(divisor===0||(sample===-2147483648&&divisor===-1))throw Object.assign(Error('Native sharpen division failure.'),{nativeCode:0xc0000094});const index=sample%divisor;
     function rectangle(){const owner=region.field2c;if(!nil(owner)){const argument=region.field30,table=owner.field0;return world.invokeNativeGoalSharpenPermissionVirtual===undefined?permissions.modifier(owner,table,0x10,argument):call('invokeNativeGoalSharpenPermissionVirtual',owner,table,0x10,argument);}const storage=region.field0,memory=nativeRuntimeMemoryFor(storage),base=memory.owner(storage),bytes=memory.bytes(storage,index*16,16),offset=bytes.byteOffset-memory.bytes(base).byteOffset;return createNativeHeapRecordViews(memory,base).record(offset,16);}
     data.setInt32(20,rectangle().field0,true);const y=rectangle().field4,utility=actor.execution.field4aec;v(utility,0x38,views.record(20,16),data.getInt32(20,true),y);links.assign(first,actor.execution.field4aec);
    }else{if(nil(selected))return finish(0);links.assign(first,selected);}
   }
   const utilityForAffinity=actor.execution.field4aec;
   if(first.fieldc!==utilityForAffinity){
    if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
   const empty=ref(36,nullSprite()),target=first.fieldc;
   if(target!==empty.fieldc){const retained=ref(20,target),r=value(52),personality=v(actor,0x2ec);const score=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);data.setInt32(8,score,true);endValue();retire();}else data.setInt32(8,0,true);retire();
   }
   let secondEmpty=nil(second.fieldc);if(!secondEmpty){const emptyTarget=nullSprite();secondEmpty=second.fieldc===emptyTarget;}
   if(!secondEmpty){const pointer=cursor();if(second.fieldc!==pointer)return finish(0);const r=ref(36,nullSprite());links.assign(second,r.fieldc);retire();data.setFloat64(12,0.5,true);}
   else{const r=ref(36,nullSprite());links.assign(second,r.fieldc);retire();}
   let lowerPriority=false;if(mode===0&&![20,5,6,21,4].includes(priority)){const utility=actor.execution.field4aec;lowerPriority=first.fieldc!==utility;}
   if(lowerPriority)priorityOut.field0=25;
   else{const pointer=cursor();priorityOut.field0=second.fieldc===pointer?98:75;}
   const score=trait(84,100,100,9),sum=(50+Math.trunc(score/3)+Math.trunc(data.getInt32(8,true)/3))|0;data.setInt32(8,sum,true);
   const result=Math.trunc(sum*data.getFloat64(12,true));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
