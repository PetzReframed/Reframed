import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalPlaySpriteExecution} from './native-goal-play-sprite-execution.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Goal29/table5be204:53e1e0..53e416; four entries at53e418. No automatic locals/EH.
export function createNativeGoalGiveGiftSolo(world){
 const fallback=createNativeGoalPlaySpriteExecution(world),links=createNativeReferenceLink(world),low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native give-gift-solo goal requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native give-gift-solo goal requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(actor,table,slot,...args){return world.invokeNativeGiveGiftSoloVirtual===undefined?fallback.child(actor,table,slot,...args):call('invokeNativeGiveGiftSoloVirtual',actor,table,slot,...args);}
 function execute(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=token.field34,v=(slot,...args)=>child(actor,s.field0,slot,...args);
  token.flag139=1;
  if(status===4){token.field34=5;return;}
  if(status===3){
   const phase=token.field3c;
   if(phase>=2){if(phase!==2||(randomSample(()=>call('nextRandom'))>>2)%100>=50){token.field34=5;return;}token.field3c=3;}
   fallback.manager(actor,0xc).field34=0;fallback.manager(actor,0x14);return;
  }
  if(status!==0)return;
  if(low(v(0x35c,token.field14))){token.field34=5;return;}
  if(token.field3c!==3){if(low(v(0x358,token.field14)))token.field3c=0;else{const attached=s.field330c,target=token.field14;token.field3c=attached===target?2:1;}}
  switch(token.field3c){
   case 0:token.field44=96;return;
   case 1:{let plan=64;if(low(v(0x39c))&&low(v(0x330,token.field14))&&Boolean(call('getShell').field30))plan=83;token.field44=plan;token.field68=0;token.field6c=0;return;}
   case 2:{const arg=token.field28;token.field44=6;token.field68=arg;return;}
   case 3:{
    if(low(v(0x35c,token.field14))){token.field34=5;return;}
    const first=token.field40.field8;token.field44=69;links.assign(first,token.field14);
    const target=token.field24;links.assign(token.field40.field18,target);token.field98=0;return;
   }
  }
 }
 return{execute,child};
}
