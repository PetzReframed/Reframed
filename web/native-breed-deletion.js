import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {getNativeBreedConstructionTables} from './native-breed-construction.js';
import {createNativePetDestruction} from './native-pet-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeTextureBitmap,NATIVE_TEXTURE_BITMAP_VTABLE} from './native-texture-bitmap.js';
// Bunny1240/Pig1f90 own four films. Their sole unwind state destroys PetSprite
// (Bunny's CatSprite4d3e20 tail-jumps to PetSprite). Sheepdog has only a moved head.
export function createNativeBreedDeletion(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native breed deletion requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native breed deletion requires synchronous ${name}.`);return r;};
 function* invokeTask(actor,table,slot,flags){
  const evidence=getNativeBreedVtableEvidence(table);if(slot!==0||!evidence)throw Error('Native breed deletion requires canonical captured root slot0.');
  const head={'Bunny.cat':0x4bf0,'Pig.dog':0x4c08,'Sheepdog.dog':0x4be0}[evidence.name];
  if(head===undefined)return yield* createNativePetDestruction(world).deletePetTask(actor,flags);
  const s=actor.execution,base=function*(){if(world.destroyNativeBreedPet===undefined)return yield* createNativePetDestruction(world).destroyTask(actor);const operation=call('destroyNativeBreedPet',actor);return operation?.next?yield* operation:operation;};
  if(evidence.name!=='Sheepdog.dog'){
   const t=getNativeBreedConstructionTables(table);if(!t)throw Error('Native breed deletion requires constructor-owned derived tables.');const vb=s.field130;
   s.field0=t.root;s.field3430.field0=t.update;s.field364c.field0=t.member364c;actor.stateMachine.field0=t.state;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;
   const first=evidence.name==='Bunny.cat'?0x4bdc:0x4bf4;
   try{for(let i=0;i<4;i++){const key='field'+(first+4*i).toString(16),film=s[key];if(!nil(film)){if(world.invokeNativeBreedDeletionVirtual===undefined){if(film.field0?.rva===(evidence.name==='Bunny.cat'?0x558c:0x8d90))film.field0=NATIVE_TEXTURE_BITMAP_VTABLE; /*the film's own slot 0 (Bunny 100016f0, Pig 100019b0) is ~Petz5Filmstrip 434a70 (ordinal 1097), which stores its table first, then PetzDelete*/createNativeTextureBitmap(world).destroy(film,1);}else call('invokeNativeBreedDeletionVirtual',film,film.field0,0,1);s[key]=null;}}}
   catch(error){if(Number.isInteger(error?.nativeCode))yield* base();throw error;}
  }
  yield* base();createNativeReferenceHeadDestruction(world).destroy(s['field'+head.toString(16)]);if(flags&1)call('freeNativePetConstruction',actor);return actor;
 }
 const invoke=(...args)=>runNativeSynchronousTask(invokeTask(...args));
 return{invoke,invokeTask};
}
