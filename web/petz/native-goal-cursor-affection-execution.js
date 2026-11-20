import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Goal3 CursorAffection, complete536e40..536fe2. No automatic objects/EH.
export function createNativeGoalCursorAffectionExecution(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native cursor affection goal requires ${name}.`);const value=world[name].call(world,...args);if(value?.then)throw Error(`Native cursor affection goal requires synchronous ${name}.`);return value;};
 function child(actor,table,slot,...args){
  if(world.invokeNativeCursorAffectionGoalVirtual!==undefined)return call('invokeNativeCursorAffectionGoalVirtual',actor,table,slot,...args);
  if(known(table)){if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);}
  return call('invokeUnknownNativeCursorAffectionGoalVirtual',actor,table,slot,...args);
 }
 const v=(actor,slot,...args)=>child(actor,actor.execution.field0,slot,...args);
 function execute(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
  token.flag139=1;
  if(status!==0){if(status>2&&status<=4)token.field34=5;return;}
  token.flag138=1;
  const first=v(actor,0x410,0,0,25),random=world.nextRandom;
  if(typeof random!=='function')throw Error('Native cursor affection goal requires nextRandom.');
  const draw=()=>(randomSample(()=>random.call(world))>>2)%100;
  if(draw()<first){const second=v(actor,0x410,1,0,25);if(draw()<second){
   token.field44=83;token.field68=0;token.field6c=0;
   const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'),links=createNativeReferenceLink(world);
   links.assign(token.field40.field8,cursor);links.assign(token.field8,cursor);return;
  }}
  if(v(actor,0x18c,1)===1){const chance=v(actor,0x410,9,0,50);if(draw()<chance){token.field44=107;return;}}
  token.field44=2;
 }
 return{execute,child};
}
