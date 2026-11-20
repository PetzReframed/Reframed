// Selected test branch only. Scalar observations never retain actors after free.
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {createNativeSceneCandidateQuery} from '../../web/petz/native-scene-candidate-query.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const nil=x=>x===null||x===undefined||x===0;
export function row(actor,heap){const s=actor.execution;return {token:heap.token(actor),module:s.field0?.module?.container??null,rawPath:text(s.field3896),name:text(s.field3696),id:s.field3694&65535,selector:s.field399c,rect:[s.field140,s.field144,s.field148,s.field14c],properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+4*i).toString(16)]),saveable:!!s.flag366a};}
export function retainedTarget(heap,vector,ball){return ball>=0&&ball<vector.field4?heap.readPointer(heap.owner(vector.field0),ball*16+12):null;}
export function attachment(world,host,toy,ball){
 const heap=nativeRuntimeMemoryFor(host),s=host.execution,t=toy.execution,v=s.field329c;
 const retained=retainedTarget(heap,v,ball);
 return {tick:world.getShlGlobals().field368,hostToken:heap.token(host),gift:row(toy,heap),ball,
  root:s.field32fc===toy,forward:s.field3300.fieldc===toy,reciprocal:t.field3314.fieldc===host,
  hostBall:s.field3310,giftBall:t.field3310,ballReference:retained===toy,
  inHost:t.field3b64===s.field3430,registered:world.global66a810.actors.includes(toy)};
}
export function arm(R,G){
 if(G.__southGiftSelection)throw Error('Only one selected attempt');
 if(!R.debugOptions.status().paused)throw Error('Public Debug pause required');
 const {world}=R.owners;
 G.__southGiftSelection={armed:true,active:false,done:false,attempts:0,disclosure:'Selected host acceptance hook and 50%/10% branches; every reached draw is real, no unselected RNG-count parity claim'};
 world.acceptNativeHostCharacterRolls=true;
 return {...G.__southGiftSelection};
}
// Read the same CaseToy predicate and exact direct theme exclusion as HostSave/checkpoint.
export function saveEligible(world,area,actor,temporary){
 const s=actor.execution;if(s.field3b64!==area)return false;
 if(actor===temporary&&castNativeStartupArea(s.field3b64,world)===area&&nil(world.castNativeHost(actor,s.field3b64,'AlpoSprite')))return false;
 if(Number(createNativeSceneCandidateQuery(world).invokeActor(actor,0x68))&255)return false;
 if(s.field0===NATIVE_DOOR_TABLES.root||!(Number(createNativeGoalTargetTypes(world).invoke(actor,s.field0,0x20))&255))return false;
 return !!(s.flag366a&255)&&!(s.field39a8&0x200);
}
export function observe(world){
 const manager=world.global66a810,heap=nativeRuntimeMemoryFor(manager),refs=nativeOberonSceneReferences(manager.field34);
 let area=null;for(let i=0;i<manager.field38;i++){const a=refs[i].fieldc;if(a&&text(a.field32a)==='South Seas'){area=a;break;}}
 if(!area)return null;
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),temporary=area.fieldc90.fieldc;
 const rows=all.filter(a=>saveEligible(world,area,a,temporary)).map(a=>row(a,heap));
 const selected=globalThis.__southGiftSelection,token=selected?.attachment?.gift.token;
 const gift=all.find(a=>heap.token(a)===token),host=all.find(a=>heap.token(a)===selected?.attachment?.hostToken);
 return {tick:world.getShlGlobals().field368,areaToken:heap.token(area),hostLinked:!nil(area.fieldc6c.fieldc),hostRegistered:!!host,rows,
  gift:gift?{...row(gift,heap),inArea:gift.execution.field3b64===area,holder:!nil(gift.execution.field3314.fieldc)}:null,
  selection:selected?JSON.parse(JSON.stringify(selected)):null};
}
