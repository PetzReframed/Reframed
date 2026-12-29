import {nativeSamePigBunnyBreed,nativePigBunnyBreed,NATIVE_PIG_BREED_ID} from './native-pigs-bunnies.js';
import {nativeAffinitySameSexLitter,nativeAffinityCrossLitter,nativeAffinityMixedLooksOn,nativeAffinityPartMixing,nativeAffinityMultiFatherCandidate,NATIVE_AFFINITY_CARRIER_GENES,NATIVE_AFFINITY_MIXED_LOOKS_GENES,NATIVE_AFFINITY_PART_MIXING_GENES} from './native-affinity-rules.js';
import {attachNativeUnbornSire,detachNativeUnbornSire,pregnancyHasNativeUnbornSire,rememberNativePregnancySire} from './native-unborn-sire.js';
import {createNativeAffinityLooks} from './native-affinity-looks.js';
import {nativeBehaviorSpecies} from './native-behavior-options.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {NATIVE_BREED_GENOME_EVIDENCE} from './native-breed-genome.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativeGenomeReproduction} from './native-genome-reproduction.js';
import {createNativeGenomeStartup} from './native-genome-startup.js';
import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {createNativeLnzOffspringAppearance} from './native-lnz-offspring-appearance.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeAncestryCopy} from './native-ancestry-copy.js';
import {createNativeAncestryParentAdoption} from './native-ancestry-parent-adoption.js';
import {createNativePetzInfoOwnedDestruction} from './native-petz-info-owned-destruction.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativePetInteractionHistory} from './native-pet-interaction-history.js';
import {createNativeLivePetSave} from './native-live-pet-save.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {randomSample} from './goal-selection.js';
// Mate57f1b0..57f76f. The durable save suspends this entire native continuation.
// Appearance4c7a30 composes the recovered DoLnzMate and phenotype defaults.
export function createNativePetMating(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,fail=n=>{throw Error(`Native pet mating requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;},alloc=n=>call('allocateNativePetConstruction',n),free=p=>call('freeNativePetConstruction',p);
 function child(a,t,slot,...args){
  if(world.invokeNativePetMatingVirtual!==undefined)return call('invokeNativePetMatingVirtual',a,t,slot,...args);
  if(slot===0x14||slot===0x18){const evidence=getNativeBreedVtableEvidence(t),breed=evidence&&NATIVE_BREED_GENOME_EVIDENCE.find(r=>r.name===evidence.name);if(breed)return slot===0x14?breed.cat:breed.dog;if(t?.address===0x5b88c0)return Number(slot===0x14);if(t?.address===0x5b92d8)return Number(slot===0x18);fail('concrete cat/dog predicate');}
  return createNativePetPeerRelationshipUpdate(world).child(a,t,slot,...args);
 }
 // Explicit player choice applies only to this new conception; never edits existing unborn owners.
 // Port tool (Tools > Breed, browser-breed-tool.js): mother names which of the two carries the litter. The routine
 // then skips what belongs to a courtship and a pregnancy that lasts: the gates on the pair's sexes, spaying and
 // maturity, the MATE history records, the durable save and the conception count. The kind of the pair, the
 // mother's free state and the whole litter (gametes, genome, LnZ mixing, ancestry) are the original's. A litter of two
 // kinds (Affinity Goals' litter rules, below) is made as in play, the chosen mother carrying; the tool asks the
 // rules of its pair first (nativeAffinityLitterNeeds).
 function mate(first,second,{litterSize=null,mother=null}={}){
  if(litterSize!==null&&(!Number.isInteger(litterSize)||litterSize<1||litterSize>4))throw TypeError('Choose a litter size from 1 to 4, or natural.');
  if(mother!==null&&mother!==first&&mother!==second)throw TypeError('The chosen mother is one of the pair.');
  return mateTask(first,second,litterSize,mother);
 }
 function* mateTask(first,second,litterSize,chosen){
  const chosenFirst=chosen===first,h=nativeRuntimeMemoryFor(first),bytes=call('getNativePetMatingStackBytes',first,72);if(!h||nativeRuntimeMemoryFor(second)!==h||!(bytes instanceof Uint8Array)||bytes.length!==72)fail('shared actors and72 automatic/argument bytes');
  const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw),dv=new DataView(raw.buffer,raw.byteOffset,raw.length);for(const o of[16,28,40,52,64,68])views.pointers.add(o);const p=at=>h.readPointer(raw,at),put=(at,x)=>h.writePointer(raw,at,x),word=(at,x)=>dv.setInt32(at,x|0,true),read=at=>dv.getInt32(at,true),at=(o,n)=>views.record(o,n);
  put(64,first);put(68,second);let stage=-1,mother,release=true,adding=false,existingCount=0,existingGenome=null,extraGenome=null,extraAncestry=null;
  const reproduction=createNativeGenomeReproduction(world),lnz=createNativeLnzObjectConstruction(world),identity=createNativePetIdentityInfo(world),adoption=createNativeAncestryParentAdoption(world);
  const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),info=a=>a.execution.field4b64;
  const invoke=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
  const vectorRelease=o=>{const value=p(o);if(!nil(value)){free(value);put(o,null);}};
  const destroyGenome=value=>invoke('destroyNativeMatingGenome',x=>createNativeGenomeStartup(mother,world).destroy(x),value);
  const destroyLnz=value=>invoke('destroyNativeMatingLnz',x=>createNativeLnzDestruction(world).destroyAggregate(lnz.view(x)),value);
  const destroyAncestry=value=>createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(value);
  function destroyRows(base,count){for(let i=0;i<count;i++){const value=h.readPointer(base,i*4);if(!nil(value)){const table=createNativeHeapRecordViews(h,value).record(0,16).field0,address=table?.address??table;if([0x5b68b8,0x5b6870,0x5b6864,0x5b687c].includes(address))createNativeGenomeStartup(mother,world).deleteChromosome(value,1);else call('invokeNativeMatingChromosomeDestructor',value,table,1);h.writePointer(base,i*4,null);}}}
  function unwind(){if(stage===6){free(p(40));stage=5;}if(stage===5){vectorRelease(68);stage=2;}if(stage===3||stage===4){free(p(40));stage=2;}if(stage>=2){vectorRelease(28);stage=1;}if(stage>=1){vectorRelease(16);stage=0;}}
  function catchBody(){stage=7;let owner=info(p(52)),value;
   if(adding){
    owner.field5bb90=existingGenome;owner.field5bb8c=existingCount;
    if(!nil(extraAncestry)){destroyAncestry(extraAncestry);free(extraAncestry);extraAncestry=null;}
    for(let offset=0x5bba0+existingCount*4;offset<0x5bbb0;offset+=4){owner=info(p(52));const key='field'+offset.toString(16);value=owner[key];if(!nil(value)){detachNativeUnbornSire(value);destroyLnz(value);free(value);owner[key]=null;}}
    if(!nil(extraGenome)){destroyGenome(extraGenome);free(extraGenome);extraGenome=null;}
   }else{
    value=owner.field5bb94;if(!nil(value)){destroyAncestry(value);free(value);owner.field5bb94=null;}
    for(let offset=0x5bba0;offset<0x5bbb0;offset+=4){owner=info(p(52));const key='field'+offset.toString(16);value=owner[key];if(!nil(value)){destroyLnz(value);free(value);owner[key]=null;}}
    owner=info(p(52));value=owner.field5bb90;if(!nil(value)){destroyGenome(value);free(value);owner.field5bb90=null;}
   }
   void world.global6696c0;const code=world.global6696c0;word(44,code);throw Object.assign(Error('Native Mate catch rethrow'),{nativeCode:read(44)});}
  // Port addition (Affinity Goals' litter rules of two kinds, native-affinity-rules.js): a litter of two kinds takes
  // the carrier's kind. A second gamete of the carrier gives gamete (the other parent's) its chromosome 2, the
  // LnZ genes, so only the carrier's family breeds are gathered, and the genes 4bed10 starts by kind
  // (NATIVE_AFFINITY_CARRIER_GENES); the other parent gives the rest of chromosomes 0 and 1. With mixed looks it gives
  // of chromosome 2 only the genes that choose a breed (NATIVE_AFFINITY_MIXED_LOOKS_GENES), and the other parent keeps
  // his values; with part mixing (a dog and a pig) none of it (NATIVE_AFFINITY_PART_MIXING_GENES). The rows taken out
  // are destroyed with that gamete.
  function carrierLine(gamete,mixed,parts){
   const record=alloc(12);if(nil(record))fail('storage for the carrier\'s gamete');const views=createNativeHeapRecordViews(h,record);views.pointers.add(0);const carrier=views.record(0,12);
   carrier.field0=null;carrier.field4=0;carrier.field8=0;carrier.field0=alloc(0);
   try{invoke('createNativeMatingGamete',reproduction.createGamete,info(mother).field5bb88,carrier);reproduction.takeCarrierLine(gamete,carrier,parts?NATIVE_AFFINITY_PART_MIXING_GENES:mixed?NATIVE_AFFINITY_MIXED_LOOKS_GENES:NATIVE_AFFINITY_CARRIER_GENES);}
   finally{destroyRows(carrier.field0,carrier.field4);if(!nil(carrier.field0))free(carrier.field0);free(record);}
  }
  // Port addition (Affinity Goals' part mixing, native-affinity-rules.js): only a litter of a dog and a pig with part
  // mixing gathers both kinds' breeds, and only its young have both in their genome. For a carrier of the dog kind (a
  // dog or the Pig) every litter keeps to the carrier's kind: the genes of its own gamete that choose a breed of the
  // other kind take its own breed (+3692) and seed (its adult LnZ's, as 4bed10 builds those genes), and the other
  // parent's take the carrier gamete's allele of that gene, unless the litter mixes parts. A gamete without the other
  // kind's breed, as every gamete is but for such young's, is left as it is; nothing is drawn. A pig's genome holds the
  // Pig's breed (an adopted pig's at every such gene, a pig of such a litter on its mother's side); for any other
  // genome of a pig nothing is known to be of the other kind, and it is left as it is.
  const breedGenes=NATIVE_AFFINITY_MIXED_LOOKS_GENES.find(([kind])=>kind===2)[1];
  function keepCarrierKind(maternal,paternal,parts){
   const kind=nativeBehaviorSpecies(mother);if(kind!=='dogz'&&kind!=='pigz')return;
   const pig=kind==='pigz';if(pig&&!reproduction.holdsBreed(info(mother).field5bb88,breedGenes,NATIVE_PIG_BREED_ID))return;
   const foreign=id=>pig?id!==NATIVE_PIG_BREED_ID:id===NATIVE_PIG_BREED_ID;
   const own=()=>{const a=info(mother).field1414,aggregate=nil(a)||a===undefined?null:a instanceof Uint8Array?lnz.view(a):a;return{breed:(mother.execution.field3692<<16)>>16,seed:aggregate?.field1e274?.field8b0?.field104??0};};
   reproduction.keepBreedKind(maternal,breedGenes,foreign,{own});
   if(!parts)reproduction.keepBreedKind(paternal,breedGenes,foreign,{from:maternal});
  }
  try{
   //Port addition (Affinity Goals, native-affinity-rules.js): two pets of two kinds under their pair's litter rule, only while each pig or bunny of the two has its animal on, as for a litter of two pigs or two bunnies (off, that animal keeps the original path, and ensureLnzGenes builds nothing for a pig or a bunny that carries). In play and for Tools > Breed's chosen mother alike. Such a pair passes the test of one species value below, and only such a pair.
   const affinity=world.nativeAffinityRules??null,animalOn=pet=>{const kind=nativeBehaviorSpecies(pet);return kind!=='pigz'&&kind!=='bunnyz'||nativePigBunnyBreed(world,pet)!==null;},crossLitter=affinity!==null&&nativeAffinityCrossLitter(affinity,first,second)&&animalOn(first)&&animalOn(second),mixed=crossLitter&&nativeAffinityMixedLooksOn(affinity),parts=mixed&&nativeAffinityPartMixing(affinity,first,second); //mixed: Affinity Goals' rule mixedLooks for that litter; parts: with it, a dog's and a pig's part mixing
   const initialTable=first.execution.field0;raw[59]=0;const species=child(first,initialTable,0x18c,1);second=p(68);if(species!==v(second,0x18c,1)&&!crossLitter)return raw[59];
   //Port switch (native-pigs-bunnies.js): a pig with a pig or a bunny with a bunny; never pig x dog or bunny x cat, but (Affinity Goals) under their pair's litter rule.
   if(!nativeSamePigBunnyBreed(world,first,second)&&!crossLitter){if(!low(v(first,0x18))&&!low(v(first,0x14)))return raw[59];if(!low(v(second,0x18))&&!low(v(second,0x14)))return raw[59];}
   const a=info(first),b=info(second),sex=low(a.flag5bbb0),otherSex=low(b.flag5bbb0); /*Port deviation (petz/pets/bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md): the original compares the two sex bytes; here a pair is two females, whatever value says female*/
   //Port addition (Affinity Goals, native-affinity-rules.js): rules femaleLitter and maleLitter let a pair of one sex conceive; the caller (first, Plan 52's conceiving role) carries the litter and the other is the father's ancestry slot.
   const sameSexLitter=chosen===null&&sex===otherSex&&affinity!==null&&nativeAffinitySameSexLitter(affinity,first,second);
   if(chosen===null){if((sex===otherSex&&!sameSexLitter)||low(a.flag5bbb1)||low(b.flag5bbb1))return raw[59];if(!low(v(first,0x48c))||!low(v(second,0x48c)))return raw[59];}
   if(chosen===null?sameSexLitter||low(info(first).flag5bbb0):chosenFirst){mother=first;put(64,second);}else{mother=second;put(64,first);}put(52,mother);
   const alreadyPregnant=!nil(info(mother).field5bb90);
   adding=chosen===null&&alreadyPregnant&&!sameSexLitter&&affinity!==null&&nativeAffinityMultiFatherCandidate(affinity,mother,p(64),(m,f)=>pregnancyHasNativeUnbornSire(world,info(m),f));
   if((alreadyPregnant&&!adding)||((Number(mother.execution.field4900)<<16)>>16)!==-1)return raw[59];
   if(adding){existingCount=info(mother).field5bb8c|0;existingGenome=info(mother).field5bb90;}
   if(sameSexLitter){const other=p(64);if(!nil(info(other).field5bb90)||((Number(other.execution.field4900)<<16)>>16)!==-1)return raw[59];} //neither pet of such a pair may be pregnant or keep a dependent child
   //Port switch: a pig or bunny saved without LnZ genes (Petz 4 import, switch-off save) gets them as 4bed10 builds them.
   if(nativeSamePigBunnyBreed(world,first,second))for(const x of[first,second])createNativeGenomeStartup(x,world).ensureLnzGenes(info(x).field5bb88);
   else if(crossLitter)for(const x of mixed?[mother,p(64)]:[mother])createNativeGenomeStartup(x,world).ensureLnzGenes(info(x).field5bb88); //a litter of two kinds: only the carrier's LnZ genes are used, and with mixed looks the other parent's values too
   stage=0;const paternal=at(16,12),maternal=at(28,12);paternal.field0=null;paternal.field4=0;paternal.field8=0;paternal.field0=alloc(0);const father=p(64);stage=1;invoke('createNativeMatingGamete',reproduction.createGamete,info(father).field5bb88,paternal);
   maternal.field0=null;maternal.field4=0;maternal.field8=0;maternal.field0=alloc(0);const maternalInfo=info(mother);stage=2;invoke('createNativeMatingGamete',reproduction.createGamete,maternalInfo.field5bb88,maternal);
   if(crossLitter)carrierLine(paternal,mixed,parts);
   keepCarrierKind(maternal,paternal,parts);
   const allocation=alloc(24);put(40,allocation);stage=3;const genome=nil(allocation)?null:invoke('combineNativeMatingGenome',reproduction.combine,allocation,maternal,paternal),paternalCount=paternal.field4,paternalBuffer=paternal.field0;stage=2;if(adding)extraGenome=genome;destroyRows(paternalBuffer,paternalCount);void paternal.field4;void paternal.field0;const maternalCount=maternal.field4,maternalBuffer=maternal.field0;paternal.field4=0;destroyRows(maternalBuffer,maternalCount);void maternal.field4;void maternal.field0;maternal.field4=0;
   if(mixed&&!parts&&!nil(genome))createNativeAffinityLooks(world).writeGene(genome,p(64)); //mixed looks: the other parent's look by part, kept in the litter's genome (native-affinity-looks.js); with part mixing his gene 0 stays his, as the rest of his chromosome 2
   const remaining=adding?(4-existingCount)|0:4,drawnCount=((randomSample(()=>call('nextRandom'))>>2)%remaining+1)|0,addedCount=litterSize===null?drawnCount:Math.min(litterSize,remaining),startSlot=adding?existingCount:0,count=(startSlot+addedCount)|0;
   info(mother).field5bb8c=count;
   if(!adding){info(mother).field5bb90=genome;const table=mother.execution.field0,sexOwner=info(mother);sexOwner.flag5bb9c=Number(child(mother,table,0x2b8,50))&255;const timestamp=call('nextUnixTime',null);info(mother).field5bb98=timestamp;}
   for(let i=startSlot;i<count;i++){const pending=alloc(0x5a764);put(40,pending);stage=4;const value=nil(pending)?null:invoke('constructNativeMatingLnz',lnz.construct,pending),owner=info(mother);stage=2;owner['field'+(0x5bba0+i*4).toString(16)]=value;}
   put(68,alloc(1));h.bytes(p(68),0,1)[0]=0;stage=5;
   if(adding)info(mother).field5bb90=extraGenome;
   try{for(let i=startSlot;i<count;i++){const owner=info(mother),father=p(64),value=owner['field'+(0x5bba0+i*4).toString(16)];invoke('createNativePregnancyOffspringAppearance',createNativeLnzOffspringAppearance(world).generate,value,mother,father,at(48,4),at(68,4));}}
   finally{if(adding)info(mother).field5bb90=existingGenome;}
   const pending=alloc(52);put(40,pending);stage=6;let ancestry=null;if(!nil(pending)){const owner=info(mother),kind=read(48),sex=owner.flag5bb9c;ancestry=identity.constructAncestry(pending,sex,kind);}stage=5;if(adding)extraAncestry=ancestry;h.bytes(raw,0,16).fill(0);invoke('initializeNativeMatingGuid',createNativeSavedGuid(world).initialize,h.bytes(raw,0,16));const ancestryBytes=h.bytes(ancestry,28,16),ancestryGuid=new DataView(ancestryBytes.buffer,ancestryBytes.byteOffset,16);for(let offset=0;offset<16;offset+=4)ancestryGuid.setInt32(offset,read(offset),true);
   identity.setAncestryBreed(ancestry,p(68));adoption.adoptMother(ancestry,createNativeAncestryCopy(world).clone(info(mother).field5bbb4));const savedFather=p(64);adoption.adoptFather(ancestry,createNativeAncestryCopy(world).clone(info(savedFather).field5bbb4));
   if(adding){
    for(let i=startSlot;i<count;i++){const slotValue=info(mother)['field'+(0x5bba0+i*4).toString(16)];if(!nil(slotValue)&&!nil(extraGenome)&&!nil(extraAncestry))attachNativeUnbornSire(world,slotValue,extraGenome,extraAncestry);}
    if(!nil(extraAncestry)){destroyAncestry(extraAncestry);free(extraAncestry);extraAncestry=null;}
    if(!nil(extraGenome)){destroyGenome(extraGenome);free(extraGenome);extraGenome=null;}
   }else info(mother).field5bb94=ancestry;
   if(chosen===null){const history=createNativePetInteractionHistory(world);invoke('recordNativeMatingHistory',history.record,info(savedFather).field5bb78,0x4d415445,1,60);invoke('recordNativeMatingHistory',history.record,info(mother).field5bb78,0x4d415445,1,60);}
   if(chosen!==null)raw[59]=1;else{const saveTable=mother.execution.field0;if(world.saveNativeMatingPet===undefined&&!getNativeBreedVtableEvidence(saveTable)&&![0x5b7e28,0x5b88c0,0x5b92d8].includes(saveTable?.address))fail('known Pet914 table');const operation=world.saveNativeMatingPet===undefined?createNativeLivePetSave(world).save(mother):world.saveNativeMatingPet(mother,saveTable);if(!operation||typeof operation.next!=='function')fail('save generator');const saved=yield* operation;if(typeof saved!=='boolean'&&!Number.isInteger(saved))fail('save result byte');raw[59]=Number(saved)&255;}
   if(!low(raw[59])){
    if(adding){
     const owner=info(mother);owner.field5bb8c=existingCount;owner.field5bb90=existingGenome;
     views.pointers.delete(64);word(64,existingCount);while(read(64)<4){const liveOwner=info(mother),key='field'+(0x5bba0+read(64)*4).toString(16),value=liveOwner[key];if(!nil(value)){detachNativeUnbornSire(value);destroyLnz(value);free(value);liveOwner[key]=null;}word(64,read(64)+1);}
    }else{
     const owner=info(mother),value=owner.field5bb90;if(!nil(value)){destroyGenome(value);free(value);owner.field5bb90=null;}views.pointers.delete(64);word(64,0);while(read(64)<4){const liveOwner=info(mother),value=liveOwner['field'+(0x5bba0+read(64)*4).toString(16)];if(!nil(value)){destroyLnz(value);free(value);liveOwner['field'+(0x5bba0+read(64)*4).toString(16)]=null;}word(64,read(64)+1);}
    }
   }else if(chosen===null)rememberNativePregnancySire(info(mother),info(savedFather),{reset:!adding});
   const name=p(68);stage=2;if(!nil(name)){free(name);put(68,null);}const maternalBase=p(28);void read(32);stage=1;if(!nil(maternalBase)){free(maternalBase);put(28,null);}const paternalBase=p(16);void read(20);stage=0;if(!nil(paternalBase))free(paternalBase);const result=raw[59];stage=-1;
   if(low(result)&&chosen===null){const shell=call('getShlGlobals'),before=shell.field20;shell.field20=(before+1)|0;const live=call('getShlGlobals'),value=h.bytes(live,0x20,4);invoke('writeNativeMatingConceptionOption',createNativeOptionWriting(world).write,world.global6658d0,'Number Conceptions',value,4,3);}return raw[59];
  }catch(error){if(Number.isInteger(error?.nativeCode)&&stage>=0&&stage<7){unwind();catchBody();}release=Number.isInteger(error?.nativeCode);throw error;}finally{if(release)h.releaseStackStorage(raw);}
 }
 return{mate,child};
}
