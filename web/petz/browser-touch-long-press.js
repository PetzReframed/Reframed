import {enterWideRoomActorInput,wideRoomInputPixel} from './native-wide-room-input.js';
import {wideRoomActorProjection} from './wide-room-actor-projection.js';
// Port addition (phone touch): may a finger held still on the game become the right button? The touch adapter
// (browser-application-client-input.js) asks once a left press has been held still for half a second. It runs beside
// the game in both runtimes, so this answers at once from the game's own state, between two updates.
// In the original the right button lifts a pet (PetSprite::RunClicks 4d2860). Elsewhere it acts only on the picture
// frames, the Wanted Poster and the Paint Can (AlpoSprite::RunClicks 4a7070 calls +194, which no other class
// overrides), the Editor's outlines and sound list, and in the port's Vase room list; on the Mouse, a curled-up pet
// (4cb680, 576070) and a popup menu the left button does the same. Only on a pet has a held left press started
// nothing to undo: on those toys it has already picked the toy up, in the Editor it has begun a drag or toggled a row.
// So the answer is yes only when all of these hold:
// - the game takes input and has the left button down (Shell +2da), not the right one (+2d0);
// - the hand holds nothing (66a094) and no pet tugs against it (State 59 with the cursor at +4b1c);
// - the cursor's point is not on the Case (66ab54) of the current Area: its buttons act on the left release without
//   claiming the pointer (4e17a0), so a pet behind the Case may claim it while a name tag or Go To waits for that
//   release, which the switch would give it;
// - in the latest update the pointer was claimed (UserStop 66a0a4, told by native-world-update.js) by a pet that is
//   still a live sprite (registry 66a85c) of the current Area, and that pet's own grab test passes at the cursor's
//   point (liftsAt, native-pet-update-phases.js).
// The left press was the game's from the start, so the pet has been petted meanwhile, as a held left button pets in
// the original; a quick click starts petting as well.
import {nativeRuntimeMemoryFor,nativeRuntimePointerKey} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
const nil=v=>v===null||v===0||v===undefined;
export function createBrowserTouchLongPress(world){
 let claimant=null,tick=null;
 world.nativePointerClaimed=actor=>{claimant=actor;tick=world.getShlGlobals().field368;};
 return function lifts(){
  const shell=world.getShlGlobals(),held=world.global66a088===undefined?world.global66a094:world.global66a088.fieldc;
  if(nil(shell)||!((shell.flag28&255)||shell.field274===5)||shell.field550!==0||(shell.flag554&255))return false;
  if(!(shell.flag2da&255)||(shell.flag2d0&255)||tick!==shell.field368||nil(claimant)||!nil(held))return false;
  const heap=nativeRuntimeMemoryFor(world.global66a810),registry=world.global66a85c;if(!heap||nil(registry))return false;
  return heap.scratchTokens(()=>{
   const key=nativeRuntimePointerKey(claimant),area=nativeRuntimePointerKey(world.global66a820),hand=world.global66a338;let pet=null;
   const {x,y}=wideRoomInputPixel(wideRoomActorProjection(world,world.global66ab54),shell.field2f8,shell.field2fc);
   const kase=world.global66ab54?.execution;if(kase&&nativeRuntimePointerKey(kase.field3b64)===area&&x>=kase.field140&&x<kase.field148&&y>=kase.field144&&y<kase.field14c)return false;
   for(let i=0;i<(world.global66a860|0);i++){const pointer=heap.readPointer(registry,i*4);if(nil(pointer))continue;
    const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer),s=actor.execution;if(!isNativeBreedVtable(s.field0))continue;
    if(actor.stateMachine?.field4===59&&s.field4b1c===hand)return false;
    if(nativeRuntimePointerKey(actor)===key&&nativeRuntimePointerKey(s.field3b64)===area)pet=actor;}
   if(pet===null)return false;
   const restorePointer=enterWideRoomActorInput(world,pet);
   try{return createNativePetUpdatePhases(pet,world).liftsAt();}finally{restorePointer?.();}
  });
 };
}
