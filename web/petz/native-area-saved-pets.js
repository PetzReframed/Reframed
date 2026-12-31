import {createNativeAdoptionSavedPets} from './native-adoption-saved-pets.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeHostChildrenQuery} from './native-host-children-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeCaseSavedPets} from './native-case-saved-pets.js';
import {isNativeCaseTable} from './native-case-construction.js';
//Area4af5f0: preserve the last nonempty pet snapshot across scene changes.
export function createNativeAreaSavedPets(world){
 const fail=n=>{throw Error(`Native Area saved pets requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const frames=createNativeWorldFrameOutput(world),query=createNativeSceneCandidateQuery(world),links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world),nil=x=>x===null||x===0;
 function predicate(record){const p=frames.constructPredicate(record,0);p.field0=Object.freeze({address:0x5a76e0});return p;}
 function virtual(actor,slot,...args){
  const table=actor.execution.field0;
  if(typeof world.invokeNativeAreaSavedPetVirtual==='function')return call('invokeNativeAreaSavedPetVirtual',actor,table,slot,...args);
  if(slot===0x2e0&&isNativeCaseTable(table))return createNativeCaseSavedPets(world).save(actor,...args);
  if(slot===0x2d8&&isNativeAdoptionSpriteTable(table))return createNativeAdoptionSavedPets(world).save(actor,...args); //4de310
  if(slot===0x6c&&isNativeBreedVtable(table))return createNativeActorRemoval(world).invoke(actor,table,slot,...args); //4d3cd0
  return call('invokeNativeAreaSavedPetVirtual',actor,table,slot,...args);
 }
 function retire(ref){if(ref.field4!==ref){ref.field4.field8=ref.field8;ref.field8.field4=ref.field4;}}
 function save(area){
  const heap=nativeRuntimeMemoryFor(area)??nativeRuntimeMemoryFor(world.global66a0e8);if(!heap)fail('shared automatic storage');
  const raw=heap.registerStackStorage(new Uint8Array(48)),views=createNativeHeapRecordViews(heap,raw);for(let offset=0;offset<48;offset+=4)views.pointers.add(offset);
  try{saveBody(area,views);heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function saveBody(area,views){
  const temporary=views.record(16,16);
  let p=predicate(temporary),count;
  try{count=query.count(area,p,0);}catch(e){if(Number.isInteger(e?.nativeCode))frames.destroyPredicate(p);throw e;}
  frames.destroyPredicate(p);if(!count)return;
  if(!Number.isInteger(world.global66a0ec)||!Number.isInteger(world.global66a0f0)||world.global66a0e8===undefined)fail('initialized saved SpriteReference vector66a0e8');
  for(let i=0;i<world.global66a0ec;i++){const actor=nativeOberonSceneReferences(world.global66a0e8)[i].fieldc;if(!nil(actor))virtual(actor,0x6c,1);}
  const vector={};for(const [field,global] of [['field0','global66a0e8'],['field4','global66a0ec'],['field8','global66a0f0']])Object.defineProperty(vector,field,{get:()=>world[global],set:v=>{world[global]=v;}});
  p=predicate(temporary);try{createNativeHostChildrenQuery(world).query(area,vector,p,16);}catch(e){if(Number.isInteger(e?.nativeCode))frames.destroyPredicate(p);throw e;}frames.destroyPredicate(p);
  const adoption=world.global66aacc;if(adoption===undefined)fail('global66aacc');
  const inAdoption=!nil(adoption)&&castNativeStartupArea(adoption.execution.field3b64,world)===area;
  if(inAdoption)virtual(world.global66aacc,0x2d8,call('getNativeAreaSavedObjectsVector'));
  const outer=refs.caseReference(temporary);let matches=false;
  try{if(!nil(outer.fieldc)){const inner=refs.caseReference(views.record(0,16));matches=!inAdoption&&castNativeStartupArea(inner.fieldc.execution.field3b64,world)===area;retire(inner);}retire(outer);}catch(e){if(Number.isInteger(e?.nativeCode))links.destroy(outer,0);throw e;}
  if(matches){const last=refs.caseReference(views.record(32,16));try{virtual(last.fieldc,0x2e0,call('getNativeAreaSavedObjectsVector'));retire(last);}catch(e){if(Number.isInteger(e?.nativeCode))links.destroy(last,0);throw e;}}
 }
 return{save};
}
