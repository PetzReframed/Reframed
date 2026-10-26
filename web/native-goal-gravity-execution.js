import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalPlaySpriteExecution} from './native-goal-play-sprite-execution.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Goal32/table5be470: GoalGravityGame53ee80..53f038; no automatic locals or EH.
export function createNativeGoalGravityExecution(world){
 const fallback=createNativeGoalPlaySpriteExecution(world),links=createNativeReferenceLink(world),low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native gravity goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native gravity goal requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(a,t,slot,...args){return world.invokeNativeGravityGoalVirtual===undefined?fallback.child(a,t,slot,...args):call('invokeNativeGravityGoalVirtual',a,t,slot,...args);}
 function execute(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=token.field34,v=(slot,...args)=>child(actor,s.field0,slot,...args);
  token.flag139=1;
  if(status===4){token.field34=5;return;}
  if(status===3){
   if(token.field3c>=2&&(randomSample(()=>call('nextRandom'))>>2)%100>=80){token.field34=5;return;}
   fallback.manager(actor,0xc).field34=0;fallback.manager(actor,0x14);return;
  }
  if(status!==0)return;
  if(low(v(0x35c,token.field14))){token.field34=5;return;}
  if(low(v(0x358,token.field14)))token.field3c=0;
  else{const attached=s.field330c,target=token.field14;token.field3c=attached===target?2:1;}
  switch(token.field3c){
   case 0:token.flag138=0;token.field44=96;return;
   case 1:{
    let plan=64;
    if(low(v(0x39c))&&low(v(0x330,token.field14))&&call('getShell').field30)plan=83;
    token.field44=plan;token.field68=0;token.field6c=0;return;
   }
   case 2:{token.flag138=1;token.field44=5;token.field68=0;const target='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');links.assign(token.field40.field8,target);return;}
  }
 }
 return{execute,child};
}
