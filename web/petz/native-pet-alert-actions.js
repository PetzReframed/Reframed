import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativeScriptCallbacks} from './native-script-callbacks.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
//82056e230..56e288 +82456e2b0..56e5d5 and original57-entry jump table.
//Each row is the exact result for callback11c(1,0)==0/nonzero respectively.
const actions=[[618, 618], [651, 620], [652, 621], [653, 622], [623, 623], [654, 624], [655, 625], [656, 626], [657, 627], [658, 628], [629, 629], [630, 630], [631, 631], [632, 632], [659, 633], [660, 634], [661, 635], [662, 636], [663, 637], [664, 638], [665, 639], [666, 640], [667, 641], [668, 642], [669, 643], [670, 644], [671, 645], [672, 646], [673, 647], [674, 648], [675, 649], [676, 650], [698, 677], [699, 678], [700, 679], [701, 680], [702, 681], [703, 682], [704, 683], [705, 684], [706, 685], [707, 686], [708, 687], [709, 688], [710, 689], [711, 690], [712, 691], [713, 692], [714, 693], [715, 694], [716, 695], [717, 696], [718, 697], [723, 719], [724, 720], [725, 721], [726, 722]];
export function createNativePetAlertActions(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet alert actions requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet alert actions requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function v(actor,slot,...args){const t=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,t,slot,...args);if(known(t)){if(slot===0x94)return createNativeStackScheduling(actor,world).getLayeredFramesRemaining(...args);if(slot===0xb4)return createNativeLayeredActions(actor,world).resetLayeredAction(...args);if(slot===0x824)return map(actor,...args);if(slot===0x11c)return createNativeScriptCallbacks(actor,world).handlePetCallbacks(...args);if(slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,t,slot,...args);if(slot===0xdc)return createNativePetStateGaze(actor,world).setGaze(...args);}return call('invokeUnknownNativePetAlertVirtual',actor,t,slot,...args);}
 function map(actor,event){const variant=v(actor,0x11c,1,0)!==0?1:0,index=((event|0)-1)>>>0;return index<57?actions[index][variant]:0;}
 function alert(actor,event){const remaining=v(actor,0x94,0);if(remaining>0){if(![2,17,24,30,32].includes(event|0))return;v(actor,0xb4,0);}const selected=v(actor,0x824,event);return v(actor,0x8c8,selected,1,0);}
 function look(actor,target){return v(actor,0xdc,1,target,0,2500,0);}
 //56e6c0: cat-only purr level; start/stop cues occur only across zero.
 function purr(actor,level){
  const t=actor.execution.field0,species=world.invokeNativeGoalCandidateOwnerVirtual!==undefined?call('invokeNativeGoalCandidateOwnerVirtual',actor,t,0x18c,1):known(t)?actor.execution.field3ac8:call('invokeUnknownNativePetAlertVirtual',actor,t,0x18c,1);
  if(species===1)return;
  const old=actor.execution.field3e9c;
  if(level!==0&&old===0)v(actor,0x8c8,614,1,0);
  else if(level===0&&old!==0)v(actor,0x8c8,617,1,0);
  actor.execution.field3e9c=level;
 }
 function invoke(actor,table,slot,...args){if(known(table)){if(slot===0x820)return alert(actor,...args);if(slot===0x824)return map(actor,...args);if(slot===0x6c0)return look(actor,...args);}return call('invokeUnknownNativePetAlertVirtual',actor,table,slot,...args);}
 return{alert,map,look,invoke,purr};
}
