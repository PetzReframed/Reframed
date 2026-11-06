// Explicit selected-goal integration fixture. Never a public/natural-goal claim.
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativePetGoalNotification} from '../web/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../web/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../web/native-reference-link.js';
import {createNativeGoalInsertion} from '../web/native-goal-insertion.js';
import {getNativeGoalRegistry} from '../web/native-behavior-registry.js';
import {isNativeBreedVtable} from '../web/native-breed-startup-values.js';
import {isNativeHoleTable} from '../web/native-sprite-hole.js';

export function observe(R,id){
 const {world,manager}=R.owners,area=world.global66a820;
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean);
 const actor=all.find(a=>isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id);
 const s=actor?.execution,g=s?.field3d50.field14[0];
 return {tick:world.getShlGlobals().field368,id,inArea:s?.field3b64===area,
  goal:g?.field4,plan:g?.field40?.field4,action:s?.field4b30,
  holes:all.filter(a=>isNativeHoleTable(a.execution.field0)&&a.execution.field3b64===area)
   .map(a=>({id:a.execution.field3694&65535,depth:a.execution.field3ae4}))};
}

export function selectOnce(R,G,id){
 if(!R.debugOptions.status().paused)throw Error('Selected dig requires public Debug pause');
 if(G.__yardSelectedSetup)throw Error('Only one selected dig insertion is permitted');
 const {world,heap,manager}=R.owners,area=world.global66a820;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 if(text(area.field32a)!=='Back Yard'||world.global66ab54.execution.field3c60!==0)throw Error('Public Back Yard and closed Case required');
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a&&isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id);
 if(!actor||actor.execution.field3b64!==area||(actor.execution.field39a8&0x200))throw Error('Adopted selected pet must be in Back Yard');
 if(observe(R,id).holes.length)throw Error('Selected scenario requires no preexisting Hole');
 const registry=getNativeGoalRegistry(world),dig=Array.from({length:registry.field4},(_,i)=>i).find(i=>registry.field0[i]?.field0?.address===0x5be290);
 if(dig===undefined)throw Error('Original GoalDigUpSprite registry entry required');
 // Mark before allocation: even a failed insertion must never be retried.
 G.__yardSelectedSetup={id,dig,tick:world.getShlGlobals().field368,insertions:1};
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world);
 const raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0);
 createNativeGoalTokens(actor,world).constructGoal(goal);
 try{
  goal.field4=dig;goal.field38=100;goal.field28=0;goal.field2c=0;goal.field30=-1;
  links.assign(goal.field8,world.global66acf8);
  createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);
 }finally{notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);}
 if(actor.execution.field3d50.field14[0].field4!==dig)throw Error('Selected goal did not become top goal');
 // This closure retains only the existing runtime and numeric ID, no actor/view.
 G.__yardSelectedObserve=()=>observe(R,id);
 return {...G.__yardSelectedSetup,paused:R.debugOptions.status().paused};
}
