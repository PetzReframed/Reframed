import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativePetLnzLoading} from './native-pet-lnz-loading.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// The five host boundaries used by lifecycle4d1270/4d1390. These compose
// existing complete bodies; in particular +18 SUBTRACTS a trait value through
// its captured +10 setter. PetzInfo9b0 is a vector, not the first trait itself.
export function createNativePetLifecycleServices(world){
 const sceneViews=new WeakMap();
 // Only the Area reference ABI is needed here: vbtable at+4 and the head at
 // scene+4+vbtable[1]. Keep the original owner/interior offset and pointer token.
 function sceneView(scene){
  if(!(scene instanceof Uint8Array))return scene;let view=sceneViews.get(scene);if(view)return view;
  const h=nativeRuntimeMemoryFor(scene),owner=h.owner(scene),bytes=h.bytes(scene),offset=bytes.byteOffset-h.bytes(owner).byteOffset,c=createNativeHeapRecordViews(h,owner);
  view=new Proxy({backing:bytes},{get(target,key){if(key==='field4')return h.readPointer(owner,offset+4);if(typeof key==='string'&&/^field[0-9a-f]+$/.test(key)){const at=Number.parseInt(key.slice(5),16);for(const n of[0,4,8])c.pointers.add(offset+at+n);return c.record(offset+at,12);}return Reflect.get(target,key);}});
  h.bindView(view,owner);sceneViews.set(scene,view);return view;
 }

 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address??table);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native pet lifecycle services require ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native pet lifecycle services require synchronous ${name}.`);return value;};
 function petTable(actor,table,slot,...args){if(!known(table))return call('invokeUnknownNativePetLifecycleVirtual',actor,table,slot,...args);if(slot===0x8fc)return createNativePetLnzLoading(actor,world).getBreedIndex(...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);throw Error('Native pet lifecycle services require recovered Pet virtual.');}
 function pet(actor,slot,...args){return petTable(actor,actor.execution.field0,slot,...args);}
 function childIndex(child,table,active){return petTable(child,table,0x8fc,active);}
 function assignPetLifecycleSceneReference(_actor,reference,scene){const projected=sceneView(scene);if(world.assignWorldSceneReference!==undefined)return call('assignWorldSceneReference',reference,projected);createNativeAreaRegistration(world).assign(reference,projected);return scene;}
 function getMyAdoptedPetIndex(actor,active){return pet(actor,0x8fc,active);}
 function getPetLifecycleChildIndex(_actor,child,active){return pet(child,0x8fc,active);}
 function setPetLifecycleBrainValue(_actor,brain,offset,value){const index=offset/0x2c,rows=nativePetzInfoTraits(brain.field0);if(!Number.isInteger(index)||index<0||index>=rows.length)throw Error('Native pet lifecycle services require allocated trait receiver.');const trait=rows[index],table=trait.field0;return createNativePetBiorhythmUpdate(world).traitVirtual(trait,table,0x18,value);}
 function positionPetLifecycleChild(_actor,child,output,x,y){return pet(child,0x38,output,x,y);}
 return{childIndex,hostServices:{assignPetLifecycleSceneReference,getMyAdoptedPetIndex,getPetLifecycleChildIndex,setPetLifecycleBrainValue,positionPetLifecycleChild}};
}
