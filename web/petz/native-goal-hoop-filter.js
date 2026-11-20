import {createNativeAreaPermissions} from './native-area-permissions.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeGoalGravityFilter} from './native-goal-gravity-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//jumpThroughHoop541b90..542007. First target is borrowed, second is assigned
//the live cursor. Scene permission10 chooses multiplier3 or the live stack1.
//Owner35c/330 and scene b0/modifier8 retain explicit dispatched consumers.
export function createNativeGoalHoopFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native hoop filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native hoop filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGravityFilter(world).child;
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 const permissions=createNativeAreaPermissions(world),permissionVirtual=(...args)=>world.invokeNativeGoalHoopWorldVirtual===undefined?permissions.invoke(...args):call('invokeNativeGoalHoopWorldVirtual',...args),permissionModifier=(...args)=>world.invokeNativeGoalHoopPermissionVirtual===undefined?permissions.modifier(...args):call('invokeNativeGoalHoopPermissionVirtual',...args);
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0)return 0;if(!low(v(actor,0x7e8))&&(actor.execution.field4900&65535)===65535)return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(!low(v(actor,0x14))&&!low(v(actor,0x18)))return 0;
  const target=first.fieldc;if(nil(target)||target===nullSprite()||low(v(actor,0x35c,target)))return 0;
  if(v(first.fieldc,0x18c,2)!==40||!low(v(actor,0x330,first.fieldc))||!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return 0;
  const links=createNativeReferenceLink(world);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native hoop filter requires shared actor.');const bytes=call('getNativeGoalHoopFilterStackBytes',108);if(!(bytes instanceof Uint8Array)||bytes.length!==108)throw Error('Native hoop filter requires exact108-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,108),refs=[];data.setFloat64(4,1,true);let activeValue=null;
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}}}
  function value(offset){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=views.record(offset,32);r.field4=100;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=50;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,index){const r=value(offset),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   const empty=ref(28,nullSprite()),target=first.fieldc;let affinity=0;
   if(target!==empty.fieldc){const retained=ref(12,target),r=value(44),personality=v(actor,0x2ec);affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);endValue();retire(true);}retire();
   let secondEmpty=nil(second.fieldc);if(!secondEmpty){const emptyTarget=nullSprite();secondEmpty=second.fieldc===emptyTarget;}
   if(!secondEmpty){const pointer=cursor();if(second.fieldc!==pointer)return finish(0);}
   else links.assign(second,cursor());
   priorityOut.field0=99;const a=trait(44,5),b=trait(76,10);
   const scene=world.global66a820,permission=permissionVirtual(scene,scene.field0,0xb0,10),modifier=permission.field2c;
   let enabled;if(nil(modifier))enabled=permission.field4;else{const argument=permission.field30;enabled=permissionModifier(modifier,modifier.field0,8,argument);}
   const multiplier=enabled>0?3:data.getFloat64(4,true),score=(a+Math.trunc(b/3)+Math.trunc(affinity/3))|0,result=Math.trunc(score*multiplier);
   return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
