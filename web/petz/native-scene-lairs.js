import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeLairPhases} from './native-lair-phases.js';

// Rooms without authored entrances use invisible lairs beyond the room edges.
// The Area owns their vector and destroys the actors through its normal teardown.
export function createNativeSceneLairs(world){
 const added=new WeakMap();
 function ensure(area,create=true){
  let actors=added.get(area);if(!actors&&!create)return;
  const heap=nativeRuntimeMemoryFor(area);if(!heap)throw Error('Scene entrances require a native Area.');
  const fresh=!actors;
  if(!actors){
   if(area.field684>0)return;
   const lairs=createNativeFamilyRoomLair(world),membership=createNativeSceneMembership(world),vector=world.allocateNativePetConstruction(12);
   actors=[];
   // Publish each owned actor as it is made so ordinary Area cleanup owns it.
   world.freeNativePetConstruction(area.field680);area.field680=vector;area.field684=0;area.field688=3;
   for(let i=0;i<3;i++){
    const actor=lairs.construct(world.allocateNativePetConstruction(0x3c6c));
    heap.writePointer(vector,i*4,actor);area.field684++;actors.push(actor);
    lairs.initialize(actor,world.mapNativeLoadInfoId(1000),null,null,{field0:-40,field4:500,field8:-20,fieldc:520});
    membership.moveToArea(world.global66a810,actor,area,-1);
   }
   added.set(area,actors);
  }
  const rect=world.getShlGlobals().field2ac,left=rect.field0??rect.left,right=rect.field8??rect.right,bottom=rect.fieldc??rect.bottom;
  actors.forEach((actor,i)=>{
   const x=i===1?right+20:left-40,y=bottom-120-i*40,s=actor.execution;
   if(s.field140===x&&s.field144===y)return;
   createNativeAlpoDrawPoint(actor,world).setDrawRect({field0:x,field4:y,field8:x+20,fieldc:y+20});
   createNativeLairPhases(world).geometry(actor,1);
  });
  // Entry already distributed the shared mice before a Scene toggle created these lairs.
  if(fresh)createNativeAreaActivation(world).distribute(area);
 }
 return{ensure};
}
