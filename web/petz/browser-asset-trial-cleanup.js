import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';

// As in the pet editor, acknowledge the deleting destructors' writes in memory.
function* discardWrites(task){
 let step=task.next();
 while(!step.done){
  const intent=step.value;
  step=task.next(intent?.kind==='write'?true:yield intent);
 }
 return step.value;
}

// Between drafts the cursor remains in the Test Pen. Keep it while clearing
// transient sprites such as crumbs and footprints from the private room.
export async function drainTrialScene({world,heap,drive},area){
 const removal=createNativeActorRemoval(world),manager=world.global66a810;
 const changes=createNativeWorldSceneChanges(world);
 function mark(host){
  let found=false;
  for(let i=0;i<host.field114;i++){
   const pointer=heap.readPointer(host.field110,i*4);
   if(!pointer)continue;
   const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer);
   const nested=actor.execution.field3430;
   if(nested.flag8&&mark(nested))found=true;
   if(heap.token(actor)===heap.token(world.global66a338))continue;
   if(!actor.execution.flag1c8)removal.removeAlpo(actor,1);
   found=true;
  }
  return found;
 }
 // Native removal leaves holes in a Host's array, without reducing field114.
 while(mark(area)){
  const count=manager.field50;
  await drive(discardWrites(changes.resolveWorldSceneChangesTask(manager)));
  if(manager.field50>=count)throw Error('Could not clear the temporary Playpen.');
 }
}
