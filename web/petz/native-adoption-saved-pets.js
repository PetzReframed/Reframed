import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeBallStateCapacity} from './native-retained-vector.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
// Sprite_Adpt +2d8, 4de310..4de4a9: on Area exit the caller's two saved
// SpriteReferences are rebuilt from the pets the current Area holds (41b990,
// flags 2); a pet answering +68 (unavailable) is saved as null. Rows follow
// the Case's 4b9460/4b9ba0 sequence. The native loop writes one row per pet
// without a bound; more than two pets would overrun the two rows.
export function createNativeAdoptionSavedPets(world){
 const rows=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world),frames=createNativeWorldFrameOutput(world),nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Adoption saved pets requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Adoption saved pets requires synchronous ${n}.`);return r;};
 function save(_actor,output){
  const local={field0:call('allocateNativePetConstruction',0),field4:0,field8:0};
  rows.destroyRows(output.field0,output.field4);output.field4=0;
  if(output.field8<2)rows.reserve(output,nativeBallStateCapacity(output,2));
  const current=output.field4;
  if(current<2)rows.constructRows(output.field0,current,2-current);
  else if(current>2){const raw=output.field0;for(let i=2;i<current;i++)rows.destroyRows(rows.refAt(raw,i),1);}
  output.field4=2;
  const predicate=frames.constructPredicate({},0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;predicate.fieldc=0;
  try{createNativeSceneCandidateQuery(world).query(world.global66a820,local,predicate,2);}finally{frames.destroyPredicate(predicate);}
  const heap=world.nativeRuntimeMemory??call('getNativeRuntimeMemory');
  for(let i=0;i<local.field4;i++){
   if(i>=2)throw Error('Native Adoption saved pets reached the original unbounded third-row write.');
   const pet=heap.readPointer(local.field0,i*4),target=Number(pet.execution.flag1c8)&255?null:pet; //+68 420c90
   links.assign(rows.refAt(output.field0,i),target);
  }
  if(!nil(local.field0))call('freeNativePetConstruction',local.field0);
 }
 return{save};
}
