import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeSpriteKinematics} from './native-sprite-kinematics.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {randomSample} from './goal-selection.js';
// Pet+2dc551fd0..5523ee: conditional pause Goal51(priority75) or68(priority99).
// Native gates, registry lookups and shared RNG preserve source evaluation order.
// Owner3a0 uses the source-backed attachment coordinator; its material children remain explicit.
export function createNativePetGoalPause(world){
 const fail=n=>{throw Error(`Native pet goal pause requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const low=n=>(Number(n)&255)!==0,nil=n=>n===null||n===0;
 const nullSprite=()=>('global66acf8' in world)?world.global66acf8:call('getNativeNullSprite');
 const cursor=()=>('global66a338' in world)?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const registry=()=>world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');
 function child(actor,table,slot,...args){
  if(world.invokeNativePetGoalPauseVirtual!==undefined)return call('invokeNativePetGoalPauseVirtual',actor,table,slot,...args);
  if(!known(table)&&!(table===NATIVE_MOUSE_SPRITE_TABLES.root&&slot===0x2b8))return call('invokeUnknownNativePetGoalPauseVirtual',actor,table,slot,...args);
  if(slot===0x2b8)return Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]);
  if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).invoke(actor,table,slot,...args);
  if(slot===0x908)return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
  if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
  if(slot===0x47c){const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[8],captured=trait.field0;
   const age=captured?.address===0x5a95bc?trait.field4:call('invokeNativePetGoalPauseTraitVirtual',trait,captured,0xc);
   return Number(age>=0&&age<6);
  }
  if(slot===0x314){const scoped=new Proxy(world,{get(target,key){if(key==='getSpriteLocation')return (owner,other)=>{const point=createNativePetRelativePoint(world).relativePoint(owner,{},other);return{x:point.field0,y:point.field4};};return Reflect.get(target,key);}});return createNativeSpriteKinematics(actor,scoped).getDistanceToSprite(...args);}
  return call('invokeUnknownNativePetGoalPauseVirtual',actor,table,slot,...args);
 }
 function manager(actor,receiver,slot,...args){const table=receiver.field0;
  if(world.invokeNativePetGoalPauseManagerVirtual!==undefined)return call('invokeNativePetGoalPauseManagerVirtual',actor,receiver,table,slot,...args);
  if(table?.address===0x5bf1ec){if(slot===0xc)return receiver.field14[0];if(slot===0x10)return createNativeGoalInsertion(actor,world).addGoal(receiver,...args);}
  return call('invokeUnknownNativePetGoalPauseManagerVirtual',actor,receiver,table,slot,...args);
 }
 function* managerTask(actor,receiver,slot,...args){const table=receiver.field0;if(world.invokeNativePetGoalPauseManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePetGoalPauseManagerVirtual',actor,receiver,table,slot,...args));if(table?.address===0x5bf1ec&&slot===0x10)return yield* createNativeGoalInsertion(actor,world).addGoalTask(receiver,...args);return yield* resolveNativeTaskResultTask(call('invokeUnknownNativePetGoalPauseManagerVirtual',actor,receiver,table,slot,...args));}
 function* maybeAddTask(actor,finishedId){
  const s=actor.execution,v=(slot,...args)=>child(actor,s.field0,slot,...args);
  if(finishedId===68||finishedId===51)return false;
  if(low(v(0x47c)))return false;
  if(!nil(v(0x908))&&low(v(0x908).flag17))return false;
  const ballTable=s.field0,currentBall=s.field3310;
  if(currentBall!==child(actor,ballTable,0xe8,3))v(0x3a0,-1,0x29a);
  const goal=manager(actor,s.field3d50,0xc);
  let hover;
  if('global66a094' in world)hover=world.global66a094;
  else if(world.global66a088!==undefined)hover=world.global66a088.fieldc;
  else fail('global66a094');
  let liveCursor=cursor(),near=goal.field14===liveCursor;
  if(!near){liveCursor=cursor();near=goal.field24===liveCursor;if(!near&&!nil(hover)){const distance=v(0x314,hover);near=distance<((s.field3e04<<1)|0);}}
  if(goal.field38>=98)return false;
  const id=goal.field4;
  if(id!==-1){const rows=registry(),descriptor=id>=0&&id<rows.field4?rows.field0[id]:null;
   if(nil(descriptor)){const error=Error('Native pause goal descriptor access violation.');error.nativeCode=0xc0000005;throw error;}
   if(low(descriptor.flag15))return false;
  }
  if([36,81,98,103,96].includes(id))return false;
  if(near&&low(v(0x2b8,90)))return false;
  const chooseShort=low(v(0x2b8,20)),heap=nativeRuntimeMemoryFor(actor);
  if(!heap)fail('shared actor storage');
  const bytes=call('getNativePetGoalPauseStackBytes',0x2b8);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x2b8)fail('exact stack bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),cleanup=createNativePetGoalNotification(world),links=createNativeReferenceLink(world);
  const token=cleanup.projectGoal(views,chooseShort?0x158:0x18);let first=null,second=null,active=false;
  const argument=(offset,target)=>{for(const x of [0,4,8,12])views.pointers.add(offset+x);const ref=constructNativeSpriteReference(views.record(offset,16));links.assign(ref,target);return ref;};
  try{
   second=argument(0x298,nullSprite());first=argument(0x2a8,nullSprite());
   const a=first,b=second;first=null;second=null;
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,chooseShort?51:68,chooseShort?75:99,a,b,-1,-1,-1);active=true;
   yield* managerTask(actor,s.field3d50,0x10,token);
   active=false;cleanup.destroyGoal(token);heap.releaseStackStorage(raw);return true;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(first)links.destroy(first,0);if(second)links.destroy(second,0);if(active)cleanup.destroyGoal(token);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x2dc)return maybeAdd(actor,...args);return call('invokeUnknownNativePetGoalPauseVirtual',actor,table,slot,...args);}
 const maybeAdd=(...args)=>runNativeSynchronousTask(maybeAddTask(...args));
 function* invokeTask(actor,table,slot,...args){if(known(table)&&slot===0x2dc)return yield* maybeAddTask(actor,...args);return yield* resolveNativeTaskResultTask(call('invokeUnknownNativePetGoalPauseVirtual',actor,table,slot,...args));}
 return{maybeAdd,maybeAddTask,child,invoke,invokeTask,hostServices:{maybeAddPettingPauseGoalTask:(actor,id)=>invokeTask(actor,actor.execution.field0,0x2dc,id),maybeAddPettingPauseGoal:(actor,id)=>invoke(actor,actor.execution.field0,0x2dc,id)}};
}
