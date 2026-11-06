import {beginNativeEyePairSelection,endNativeEyePairSelection,applyNativeEyePairInheritance} from './native-eye-pair-inheritance.js';
import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {createNativeLnzMate} from './native-lnz-mate.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePhenotypeAncestors,NATIVE_PHENOTYPE_REFERENCE_TABLE} from './native-phenotype-ancestors.js';
import {createNativeLnzAppearanceDescriptor} from './native-lnz-appearance-descriptor.js';
import {createNativePetLnzLibraries} from './native-pet-lnz-libraries.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLnzLoading} from './native-pet-lnz-loading.js';
import {nativePigBunnyBreed,nativeSamePigBunnyBreed} from './native-pigs-bunnies.js';
const PIG_LNZ='\\PtzFiles\\dog\\pg\\pg.lnz';
// Complete4c7a30..4c7c9a with the recovered DoLnzMate coordinator.
// The default XSexMixTraits coordinator and its recovered children are composed here.
export function createNativeLnzOffspringAppearance(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native offspring appearance requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native offspring appearance requires synchronous ${n}.`);return r;},nil=p=>p===null||p===0,native=e=>Number.isInteger(e?.nativeCode),ancestors=createNativePhenotypeAncestors(world),links=createNativeReferenceLink(world),known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function owner(a,t,s,...args){if(world.invokeNativeOffspringAppearanceVirtual!==undefined)return call('invokeNativeOffspringAppearanceVirtual',a,t,s,...args);if(known(t)){if(s===0x494)return;if(s===0x498)return 0;if(s===0x188)return a.execution.field3692&65535;}return call('invokeUnknownNativeOffspringAppearanceVirtual',a,t,s,...args);}
 function generate(aggregate,mother,father,outPure,outName){if(aggregate instanceof Uint8Array)aggregate=createNativeLnzObjectConstruction(world).view(aggregate);const h=nativeRuntimeMemoryFor(aggregate);if(!h)throw Error('Native offspring appearance requires shared aggregate.');const bytes=call('getNativeLnzOffspringAppearanceStackBytes',140);if(!(bytes instanceof Uint8Array)||bytes.length!==140)throw Error('Native offspring appearance requires exact automatic/argument bytes.');const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw);for(const o of[0,108,112,116,124,128,132,136])v.pointers.add(o);const slot=v.record(0,4),selector=v.record(4,120),ref=v.record(104,16);h.writePointer(raw,124,mother);h.writePointer(raw,128,father);h.writePointer(raw,132,outPure);h.writePointer(raw,136,outName);let stage=-1,eyeSelection=null;
  try{ancestors.constructWeakReference(ref);ref.field0=NATIVE_PHENOTYPE_REFERENCE_TABLE;stage=0;selector.field74=1;const allocated=call('allocateNativePetConstruction',28),prepared=nil(allocated)?null:ancestors.prepareList(allocated);slot.field0=prepared;stage=1;const list=nil(prepared)?null:ancestors.constructList(prepared);stage=0;ancestors.assign(ref,list);stage=2;
   const random=call('nextRandom')|0,m=h.readPointer(raw,124),seed=((random>>2)+1)|0;aggregate.field5a75c=seed;selector.field74=seed;const info=m.execution.field4b64,firstGenome=info.field5bb90,secondGenome=info.field5bb90,first=h.readPointer(firstGenome.field0,8),second=h.readPointer(secondGenome.fieldc,8),name=h.readPointer(raw,136),body=aggregate.field5a760;
   eyeSelection=beginNativeEyePairSelection(selector);
   if(world.buildNativeLnzAppearanceDescriptor===undefined)createNativeLnzAppearanceDescriptor(world).build(body,selector,first,second,name);else call('buildNativeLnzAppearanceDescriptor',body,selector,first,second,name);
   const f=h.readPointer(raw,128);owner(m,m.execution.field0,0x494,aggregate,selector,f);owner(f,f.execution.field0,0x494,aggregate,selector,m);
   if(!(Number(owner(m,m.execution.field0,0x498,aggregate,selector,f))&255)&&!(Number(owner(f,f.execution.field0,0x498,aggregate,selector,m))&255)){const trait=m.execution.field3080;/*port switch (native-pigs-bunnies.js): DoLnzMate needs [Fur Color Areas] and [Fur Markings], which PG.lnz lacks; each piglet is loaded from Pig's own LnZ with its seed.*/if(nativeSamePigBunnyBreed(world,m,f)&&nativePigBunnyBreed(world,m)==='Pig.dog'){if(world.loadNativePigOffspringLnz===undefined)createNativePetLnzLoading(m,world).loadMembers(aggregate,PIG_LNZ,seed,m.execution.field4,()=>null);else call('loadNativePigOffspringLnz',m,aggregate,PIG_LNZ,seed);}else{if(world.doNativeLnzMate===undefined)createNativeLnzMate(world).mix(aggregate.field1e274,aggregate.field3c4e8,selector,trait);else call('doNativeLnzMate',aggregate.field1e274,aggregate.field3c4e8,selector,trait);applyNativeEyePairInheritance(world,eyeSelection,aggregate,m,f);}}
   let pure=0;if(m.execution.field4b64.field5bbb4.flag30!==0&&f.execution.field4b64.field5bbb4.flag30!==0){const first=owner(m,m.execution.field0,0x188)&65535;pure=Number(first===(owner(f,f.execution.field0,0x188)&65535));}const output=h.readPointer(raw,132);if(output instanceof Uint8Array)output[0]=pure;else output.flag0=pure;const descriptors=aggregate.field5a760;if(world.prepareNativeOffspringLnzLibraries===undefined)createNativePetLnzLibraries(m,world).prepare(descriptors,0);else call('prepareNativeOffspringLnzLibraries',descriptors,0);
   ref.field0=NATIVE_PHENOTYPE_REFERENCE_TABLE;slot.field0=ref;const previous=ref.fieldc;stage=3;let next;
   if(!nil(previous)){next=ref.field4;if(next!==ref){previous.fieldc=(previous.fieldc-1)|0;next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;next=ref;}}ref.fieldc=null;if(previous.fieldc<=0){const table=previous.field0;if((table?.address??table)===0x5aaa58)ancestors.deleteList(previous,1);else call('invokeNativePhenotypeAncestorVirtual',previous,table,8,1);next=ref.field4;}}else next=ref.field4;
   if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}h.releaseStackStorage(raw);
  }catch(error){if(native(error)){if(stage===1)call('freeNativePetConstruction',slot.field0);if(stage===0||stage===1||stage===2)ancestors.destroyReference(ref);else if(stage===3)links.destroy(slot.field0,0);h.releaseStackStorage(raw);}throw error;}finally{endNativeEyePairSelection(eyeSelection);}
 }
 return{generate,owner};
}

