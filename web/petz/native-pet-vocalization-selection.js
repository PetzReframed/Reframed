import {createNativeBreedFriendlyExpression} from './native-breed-friendly-expression.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeDramaTargetValue} from './native-drama-target-value.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetGoalPairing} from './native-pet-goal-pairing.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
// Pet+81c56de50..56e228; choice helpers490a00/490a30.
export function createNativePetVocalizationSelection(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native vocalization requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native vocalization requires synchronous ${n}.`);return r;};
 function child(actor,table,slot,...args){
  if(world.invokeNativePetVocalizationVirtual!==undefined)return call('invokeNativePetVocalizationVirtual',actor,table,slot,...args);
  if(slot===0x10||slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  if(known(table)){
   if(slot===0x3b8&&isNativeBreedVtable(table))return createNativeBreedFriendlyExpression(world).invoke(actor,table,slot,...args);
   if([0xe8,0x310,0x3c4].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if([0x72c,0x414].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
   if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
   if(slot===0x2ec)return actor.execution.field3d44;
   if(slot===0x920)return createNativePetGoalPairing(world).invoke(actor,table,slot,...args);
   if(slot===0x924){const target=args[0];if(!low(v(actor,0x26c,target)))return 0;return v(target,0x920,actor);}
   if(slot===0x760)return createNativePetGoalTargetInfo(world).invoke(actor,table,slot,...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
   if(slot===0x2b8)return createNativePetGoalPause(world).child(actor,table,slot,...args);
   const aims={0x3b8:[20,20,10,10],0x3c8:[30,30,-40,-40],0x3d0:[70,70,10,10]}[slot];
   if(aims&&!(slot===0x3b8&&isNativeBreedVtable(table))){const controls=createNativeFudgerControls(actor,world);[0x6e8,0x630,0x858,0x7a0].forEach((offset,i)=>controls.setAimTarget(offset,aims[i]));return;}
  }
  return call('invokeUnknownNativePetVocalizationVirtual',actor,table,slot,...args);
 }
 const v=(actor,slot,...args)=>child(actor,actor.execution.field0,slot,...args);
 const choose=values=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native vocalization requires CRT rand.');return values[(n>>2)%values.length];};
 function select(actor,target){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,table=s.field0,old=s.field3310;
  if(old===child(actor,table,0xe8,3)||s.field3ef4!=null&&s.field3ef4!==0)return;
  if(!heap)throw Error('Native vocalization requires shared actor.');
  const bytes=call('getNativePetVocalizationStackBytes',0x34);if(!(bytes instanceof Uint8Array)||bytes.length!==0x34)throw Error('Native vocalization requires exact52-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),locals=views.record(0,0x34);
  const emotion=id=>{const manager=s.field3d54,t=manager.field0;return world.invokeNativePetVocalizationEmotionVirtual!==undefined?call('invokeNativePetVocalizationEmotionVirtual',manager,t,0x1c,id,target):createNativeDramaTargetValue(world).invoke(manager,t,0x1c,id,target);};
  const play=values=>{const event=choose(values);return v(actor,0x820,event);},species=()=>v(actor,0x18c,1)===1;
  try{
   const anger=emotion(6);locals.field18=emotion(1);locals.fieldc=emotion(2);locals.field10=emotion(8);locals.field14=emotion(4);
   locals.field4=0;let otherPair=0,badPair=0;locals.field0=50;locals.field8=v(actor,0x72c,actor,0);
   if(target!==null&&target!==0&&target!==undefined){const pet=low(v(target,0x10)),captured=s.field0;
    if(pet){if(!low(child(actor,captured,0x920,target))&&!low(v(actor,0x924,target))){const pair=views.record(0x1c,8);pair.field0=1;pair.field4=0;const t=s.field0,h=nativeRuntimeMemoryFor(target),guid=h.bytes(target.execution,0x39b4,16),personality=child(actor,t,0x2ec);createNativePetGoalTargetInfo(world).pair(personality,guid,pair);if(pair.field0===2)locals.field4=1;else if(pair.field0===0){if(pair.field4===5)badPair=1;else otherPair=1;}}
    }else{const out=views.record(0x24,16);child(actor,captured,0x760,target,out,0);locals.field0=out.field0;}
   }
   const threshold=v(actor,0x410,0,40,20);
   if(v(actor,0x414,actor,10)===0&&v(actor,0x414,actor,15)<40&&low(v(actor,0x310))){play(species()?[22,46]:[22,57]);}
   else if(anger>50||badPair){v(actor,0x3c4);play(species()?[22,46]:[22,57]);}
   else if(locals.field8<threshold||(locals.field8<((threshold+10)|0)&&low(v(actor,0x2b8,50)))){v(actor,0x3d0);if(low(v(actor,0x2b8,10)))v(actor,0x820,23);else play(species()?[3,40,42]:[28,27,31]);}
   else if(locals.fieldc>50){v(actor,0x3c4);play(species()?[51,46]:[22,57]);}
   else if(locals.field10>50){v(actor,0x3c8);play(species()?[25,7]:[25,7,54]);}
   else if(locals.field14>50||otherPair||locals.field0<25){v(actor,0x3c8);play(species()?[25,48]:[25,7,54]);}
   else if(locals.field18>50||locals.field4||locals.field0===100){v(actor,0x3b8);play(species()?[27,47]:[28,27,31]);}
   else{const captured=s.field0,event=choose([27,28]);child(actor,captured,0x820,event);}
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x81c)return select(actor,...args);return call('invokeUnknownNativePetVocalizationVirtual',actor,table,slot,...args);}
 return{select,invoke,child};
}


