import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeBallStateCapacity} from './native-retained-vector.js';

// Case +2e0, 4e3d20..4e3e16. The caller owns the vector and its two
// SpriteReferences. No exception cleanup is installed by this native body.
// 4ca670 reserve is the same row construction/assignment/destruction sequence
// as the existing social candidate vector; both use 4b9460 SpriteReference rows.
export function createNativeCaseSavedPets(world){
 const rows=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world);
 function save(actor,output){
  // Port addition (PETZ_MAX_PETS, native-case-slots.js): n rows, one per logical slot; 2 without it.
  const slots=world.nativeCaseSlots,n=slots?slots.extent(actor.execution):2;
  const count=output.field4,old=output.field0;
  rows.destroyRows(old,count);
  const capacity=output.field8;output.field4=0;
  if(capacity<n)rows.reserve(output,nativeBallStateCapacity(output,n));
  const current=output.field4;
  if(current<n)rows.constructRows(output.field0,current,n-current);
  else if(current>n){
   const raw=output.field0;
   // The source captures the excess row range before invoking destructors.
   for(let i=n;i<current;i++)rows.destroyRows(rows.refAt(raw,i),1);
  }
  output.field4=n;
  for(let i=0;i<n;i++){
   const raw=output.field0,target=i>=2?slots.target(actor.execution,i):actor.execution[i===0?'field3da4':'field3db4'];
   links.assign(rows.refAt(raw,i),target);
  }
 }
 return {save};
}
