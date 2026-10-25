import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES as tables} from './native-pet-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';

// Nondeleting CharacterSprite4cadc0..4cae1c. The enclosing PetSprite owns
// its later virtual-head destruction and scalar delete. This body unlinks
// the Character reference without clearing its payload, then tail-calls Alpo.
export function createNativeCharacterDestruction(world){
 function destroy(actor){
  const s=actor.execution,vb=s.field130;
  s.field0=tables.intermediateRoot;
  s.field3430.field0=tables.intermediateUpdate;
  s.field364c.field0=tables.intermediate364c;
  s[`field${((vb.field4+0x130)|0).toString(16)}`].field0=tables.intermediateHead;
  createNativeReferenceLink(world).destroy(s.field3cd0,0);
  if(world.destroyNativeCharacterAlpo===undefined)return createNativeAlpoDestruction(world).destroy(actor);
  if(typeof world.destroyNativeCharacterAlpo!=='function')throw Error('Native Character destruction requires synchronous Alpo destruction.');
  const result=world.destroyNativeCharacterAlpo(actor);
  if(result?.then)throw Error('Native Character destruction requires synchronous Alpo destruction.');
  return result;
 }
 return{destroy};
}
