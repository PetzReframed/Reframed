import {createNativePetzProfile,NATIVE_RETURN_PET_DIALOG} from './native-petz-profile.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';

// Port addition: a pet removed from the player for good. It is the Petz
// Profile's Return (40def0, native-petz-profile.js) with its two questions
// answered Yes (the page asked its own) and the file deleted instead of moved
// to Returned Petz, so it cannot come back; the Case slots are then re-indexed
// (4e4ff0) as after the Profile's Return. The rules stay the original's: a pet
// out in a room (scene vector 66a85c: error 0x49), a dependent newborn and a
// mother of one are refused. True once the file is deleted and the roster row
// erased. Shared by rehoming (native-adoption-rehome.js) and Cheat Options'
// Delete pet (browser-cheat-neglect.js), each driving it through pet storage.
export function* removeNativeRosterPetTask(world,index){
 const nil=x=>x===null||x===0||x===undefined,profile=createNativePetzProfile(world),inner=profile.returnPet(index);let step=inner.next();
 while(!step.done){let intent=step.value;
  if(intent?.kind==='dialog'&&intent.procedure===NATIVE_RETURN_PET_DIALOG){step=inner.next(1);continue;}
  if(intent?.kind==='file-move')intent=Object.freeze({kind:'file-delete',path:intent.source});
  step=inner.next(yield intent);}
 if(!step.value)return false;
 const local=createNativePetStartupWorldReferences(world).caseReference();if(!nil(local.fieldc))profile.reindexCase(local.fieldc);createNativeReferenceLink(world).destroy(local,0);
 return true;
}
