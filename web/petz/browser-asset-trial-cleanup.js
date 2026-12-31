import {nativeRuntimeOptionalOwner} from '../shared/native-runtime-memory.js';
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

function* children(heap,host){
 for(let i=0;i<host.field114;i++){
  const pointer=heap.readPointer(host.field110,i*4);
  if(pointer)yield pointer.execution?pointer:createNativeActorStorage(heap,pointer);
 }
}

// Removal moves a registered toy to the Crib. Keep its children in view
// because destroying a packet schedules its refill for the next pass.
// Removing the seed first would make the live packet dispense another.
export function removeTrialToy({world,heap},toy){
 if(!toy||!nativeRuntimeOptionalOwner(heap,toy))return [];
 const pending=[toy];
 for(const actor of pending){
  const host=actor.execution.field3430;
  if(host.flag8)pending.push(...children(heap,host));
 }
 if(!toy.execution.flag1c8)createNativeActorRemoval(world).invoke(toy,toy.execution.field0,0x6c,1);
 return pending;
}

// Between drafts the cursor remains in the Test Pen. Keep it while clearing
// transient sprites such as crumbs and footprints from the private room.
export async function drainTrialScene({world,heap,drive},area,pending=[]){
 const removal=createNativeActorRemoval(world),manager=world.global66a810;
 const changes=createNativeWorldSceneChanges(world);
 function mark(host){
  let found=false;
  for(const actor of children(heap,host)){
   const nested=actor.execution.field3430;
   if(nested.flag8&&mark(nested))found=true;
   if(heap.token(actor)===heap.token(world.global66a338))continue;
   if(!actor.execution.flag1c8)removal.removeAlpo(actor,1);
   found=true;
  }
  return found;
 }
 // Native removal leaves holes in a Host's array, without reducing field114.
 while(mark(area)||pending.some(actor=>nativeRuntimeOptionalOwner(heap,actor)&&actor.execution.flag1c8)){
  const count=manager.field50;
  await drive(discardWrites(changes.resolveWorldSceneChangesTask(manager)));
  if(manager.field50>=count)throw Error('Could not clear the temporary Playpen.');
 }
}
