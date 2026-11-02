import {createNativePetSaveAll} from './native-pet-save-all.js';

// Save pets (a port control) runs the original's only whole-roster save,
// SaveAdoptedPets 4da0f0, which the original calls from Cleanup 402b60 and from
// the Adopted Petz directory update 41c510. It saves every non-dependent
// PetzInfo in the registry, including pets in the Case, in registry order.
// A declined retry dialog does not stop the remaining pets (4d9d20 returns false).
// The counts are for the page's status line only.
function* counted(iterator,tally){
 let step=iterator.next();
 while(!step.done){const intent=step.value,reply=yield intent;
  if(intent.kind==='write'&&reply===true)tally.saved++;
  else if(intent.kind==='retry-dialog'&&reply!==4)tally.cancelled++;
  step=iterator.next(reply);
 }
 return step.value;
}
export async function saveBrowserNativePets(world,persistence,{resolveRetry}){
 const tally={saved:0,cancelled:0};
 await persistence.save(counted(createNativePetSaveAll(world).saveAll(),tally),{resolveRetry});
 return tally;
}
