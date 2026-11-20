import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativeGoalHistoryQuery} from './native-goal-history-query.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//runAround548ad0..548f73. Subtype36 has a separate physiology path.
//Scene permission+b0(4) and its optional modifier retain explicit dispatch.
export function createNativeGoalRunAroundFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native run-around filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native run-around filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child;
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 const permissions=createNativeAreaPermissions(world),permissionVirtual=(...args)=>world.invokeNativeGoalRunAroundWorldVirtual===undefined?permissions.invoke(...args):call('invokeNativeGoalRunAroundWorldVirtual',...args),permissionModifier=(...args)=>world.invokeNativeGoalRunAroundPermissionVirtual===undefined?permissions.modifier(...args):call('invokeNativeGoalRunAroundPermissionVirtual',...args);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  const special=!nil(first.fieldc)&&v(first.fieldc,0x18c,2)===36;
  if(mode!==3&&mode!==2&&(mode!==0||!special))return 0;
  if(!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)&&(v(first.fieldc,0x18c,0)===4||v(first.fieldc,0x18c,0)===5)&&!special)return 0;
  const links=createNativeReferenceLink(world);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native run-around filter requires shared actor.');const bytes=call('getNativeGoalRunAroundFilterStackBytes',80);if(!(bytes instanceof Uint8Array)||bytes.length!==80)throw Error('Native run-around filter requires exact80-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,80),refs=[];data.setInt32(0,0,true);data.setInt32(4,0,true);data.setFloat64(8,1,true);let activeValue=null;
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base=100,variation=100){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=createNativeHeapRecordViews(heap,raw).record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,variation,index){const r=value(offset,base,variation),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   let total,count;
   if(special){
    if(v(actor,0x414,actor,3)<50)return finish(0);
    const r=ref(16,nullSprite());links.assign(first,r.fieldc);retire();
    value28.field0=36;priorityOut.field0=99;count=1;total=trait(16,100,100,3);
   }else{
    const id=descriptor.field20,manager=actor.execution.field3d50;
    const recent=world.queryNativeRunAroundGoalHistory51c1f0===undefined?createNativeGoalHistoryQuery(world).recent(manager,id,180):call('queryNativeRunAroundGoalHistory51c1f0',manager,id,180);
    if(low(recent)&&((call('nextRandom')>>2)%100)<95)return finish(0);
    if(!nil(first.fieldc)){const target=nullSprite();if(first.fieldc!==target)return finish(0);}
    const scene=world.global66a820,permission=permissionVirtual(scene,scene.field0,0xb0,4),modifier=permission.field2c;
    let allowed;if(nil(modifier))allowed=permission.field4;else{const argument=permission.field30;allowed=permissionModifier(modifier,modifier.field0,8,argument);}
    if(allowed===0)return finish(0);
    const r=ref(16,nullSprite());links.assign(first,r.fieldc);retire();total=data.getInt32(0,true);count=data.getInt32(4,true);priorityOut.field0=75;
   }
   if(!nil(second.fieldc)){const target=nullSprite();if(second.fieldc!==target)return finish(0);}
   const r=ref(16,nullSprite());links.assign(second,r.fieldc);retire(true);
   total=(total+trait(48,100,100,0))|0;count=(count+1)|0;
   const multiplier=mode===3?2:data.getFloat64(8,true);
   if(count===-1&&total===-2147483648)throw Object.assign(Error('Native run-around division overflow.'),{nativeCode:0xc0000094});
   const score=count===0?0:Math.trunc(total/count),result=Math.trunc(score*multiplier);return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
