import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeBeachProps} from './native-beach-props.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';

const contacts=new WeakMap();

// The visible wave supplies its projected coverage. Only simulation updates
// deliver Beach's event 14, once per twentieth tick, through a real SpriteRef.
export function createWideSouthSeasWaveContact(world){
 if(contacts.has(world))return contacts.get(world);
 const props=createNativeBeachProps(world),events=createNativePetEventInsertion(world),query=createNativeSceneCandidateQuery(world);
 let owner=null,sender=null,lastTick=null;
 function retire(area=null){
  if(area!==null&&area!==owner)return;
  const previous=sender;sender=null;owner=null;lastTick=null;
  if(previous)props.deleteActor(previous,1);
 }
 function source(area,module,bounds){
  if(!sender){
   sender=props.make(module,'bhwave');owner=area;
   const s=sender.execution;
   // Prop class, Ocean Wave type, and the wet/paint reaction adjective. The
   // source has no film or scene membership, so it cannot wash away toys.
   s.field3ac4=4;s.field3acc=36;s.field3b3c=100;
   nativeRuntimeMemoryFor(sender).bytes(sender,0x3696,11).set(Uint8Array.from('Ocean Wave\0',c=>c.charCodeAt(0)));
  }
  const s=sender.execution;
  s.field140=bounds.field0;s.field144=bounds.field4;s.field148=bounds.field8;s.field14c=bounds.fieldc;
  return sender;
 }
 function update(area){
  if(area!==world.global66a820||!world.restoredRoomSet?.['South Seas Island'])return 0;
  if(owner!==null&&owner!==area)retire();
  const tick=world.getShlGlobals().field368|0;
  if(tick%20!==0||lastTick===tick)return 0;
  const geometry=world.wideSouthSeasWaveGeometry?.();
  if(!geometry)return 0;
  const module=world.wideSouthSeasWaveModule?.();
  if(!module)return 0;
  lastTick=tick;
  const vector={field0:null,field4:0,field8:0};let hits=0;
  try{
   query.enumerate(area,vector,{field0:NATIVE_PET_SCENE_PREDICATE,fieldc:0},0);
   for(let i=0;i<vector.field4;i++){
    const pet=nativeRuntimeMemoryFor(vector.field0).readPointer(vector.field0,i*4),s=pet.execution;
    if(!geometry.intersects({field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c}))continue;
    const wave=source(area,module,geometry.bounds),empty='global66acf8'in world?world.global66acf8:world.getNativeNullSprite();
    events.invoke(pet,s.field0,0x790,14,wave,empty);hits++;
   }
  }finally{if(vector.field0!==null)world.freeNativePetConstruction(vector.field0);}
  return hits;
 }
 const api={update,retire};contacts.set(world,api);return api;
}
