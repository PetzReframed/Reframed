import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeGoalPlaySpriteExecution} from './native-goal-play-sprite-execution.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {nativeAffinityAfterGoal} from './native-affinity-rules.js';
// Goal11 CatFight538800..53894a; Goal106 WrestlePet551520..551636.
export function createNativeGoalPeerCombat(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native peer combat requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native peer combat requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0;
 function manager(actor,slot,...args){const receiver=actor.execution.field3d50,table=receiver.field0;if(world.invokeNativePeerCombatManagerVirtual!==undefined)return call('invokeNativePeerCombatManagerVirtual',actor,receiver,table,slot,...args);if(slot===0x34)return createNativePetAreaExit(world).invoke(actor,receiver,table,slot,...args);return createNativeGoalPlaySpriteExecution(world).manager(actor,slot);}
 function execute(input,token,id){
  if(id!==11&&id!==106)throw Error('Native peer combat requires Goal11 or Goal106.');
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34,cat=id===11;token.flag139=0;
  if(status===4){token.field34=5;return;}
  if(status===3){
   const phase=token.field3c;
   if(phase===1&&world.nativeAffinityRules)nativeAffinityAfterGoal(world,actor,token); //the fight is done (Affinity Goals' friendsFallOut, native-affinity-rules.js)
   if(cat){if(!((phase===0&&token.field6c!==0)||phase===1)){token.field34=5;return;}token.field3c=(phase+1)|0;manager(actor,0xc).field34=0;manager(actor,0x14);}
   else{if(phase!==0||token.field6c===0){token.field34=5;return;}manager(actor,0xc).field34=0;token.field3c=1;manager(actor,0x14);}
   return;
  }
  if(status!==0)return;
  const initiator=token.field28;token.flag138=1;if(initiator===0&&token.field2c!==0&&token.field3c===0)token.field3c=1;
  const phase=token.field3c;
  if(phase===1){if(cat)token.field38=100;token.field44=cat?11:109;token.field68=initiator;return;}
  if(cat&&phase===2){manager(actor,0x34,0,0);token.field38=98;token.field44=53;token.field68=404;token.field6c=0;token.field70=0;return;}
  if(phase!==0)return;
  token.field44=3;const target=token.field24,table=actor.execution.field0,result=world.invokeNativePeerCombatVirtual===undefined?createNativeGoalTargetTypes(world).invoke(actor,table,0x26c,target):call('invokeNativePeerCombatVirtual',actor,table,0x26c,target);
  if(!(Number(result)&255)){token.field34=5;return;}
  const peer=token.field24;
  if(cat){const empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');if(peer===empty){token.field34=5;return;}}
  else if(peer===actor){token.field34=5;return;}
  const other=manager(peer,0xc);
  if((cat||!nil(other))&&other.field4===id){const otherInitiator=other.field28,liveInitiator=token.field28;if(otherInitiator===liveInitiator){token.field34=5;return;}}
  const first=token.field28,second=token.field2c;token.field68=first;token.field6c=second;
 }
 return{execute};
}
