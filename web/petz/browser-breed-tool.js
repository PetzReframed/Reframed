import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativePetChildFactory} from './native-pet-child-factory.js';
import {createNativePetLifecycle} from './native-pet-lifecycle.js';
import {createNativePetzInfoOwnedDestruction} from './native-petz-info-owned-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeApplicationCaseMessages} from './native-application-case-messages.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeWorldAdmissionRealization} from './native-world-admission-realization.js';
import {createNativePetSaveFraming} from './native-pet-save-framing.js';
import {createNativeLnzSaveWriting} from './native-lnz-save-writing.js';
import {createNativePetSaveOutput} from './native-pet-save-output.js';
import {createNativePetSaveDeserialization} from './native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from './native-pet-save-input.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {nativePigsBunniesOn} from './native-pigs-bunnies.js';
import {nativeAffinityLitterNeeds,nativeAffinityMixedLooksOn,nativeAffinityPartMixingOn} from './native-affinity-rules.js';
import {renewNativeSiblingGuid} from './browser-cheat-pets.js';
import {BROWSER_BREED_LIMITS,BROWSER_BREED_KINDS,browserBreedLitters,browserBreedFatherShares,browserBreedSexes,browserBreedMother} from './browser-breed-options.js';

// Tools > Breed (port addition): kids of two of the player's pets, made at once. Every kid is made by the game's
// own routines, in the order a natural litter takes over two days and a growing up:
// 1. PetSprite::Mate 57f1b0 (native-pet-mating.js, with the tool's mother): the gametes, the litter's genome, one
//    DoLnzMate look for each child and the litter's ancestry, as a pending litter in the mother's PetzInfo. A
//    litter is 1 to 4, so more kids are more litters of the same pair.
// 2. The child factory 57eb70 (native-pet-child-factory.js) for each child, as the delivery 4d1390 calls it: a new
//    pet of the child's breed with the genome, the look, a free ID, the name the game suggests (the breed's name
//    and a number, free among the player's pet files and names), its roster row and its picture.
// 3. What makes a grown child a pet of its own, from the independence branch of 4d1590
//    (native-pet-child-restoration.js): the mother's child slot is cleared and the dependent byte +5bbb2 is 0.
// 4. Pet +6c(1) and the scene changes (4ce070): 4d0220 takes the picture and saves the kid as its own file. It
//    waits in Pick A Pet. "Out in the room" then takes kids out as the Case's pet list does (WM_COMMAND through
//    4ce4b0, 415900, Case +2dc), while the Case has an empty slot.
// What the tool itself writes, which the original never does in this order:
// - the mother (mate's option), whatever the pets' age or spaying: of a female and a male of one kind; of two of one
//   sex only while that sex's litter rule of Behavior Options > Affinity Goals is in effect for their kind; of two
//   kinds only while their pair's litter rule is (both chains for two of one sex), the kids then of the mother's kind,
//   made by Mate as a litter of two kinds in play is (pairing below, native-affinity-rules.js);
// - age: the age trait through its setter (Trait +10) with the geometry reload, as Cheat Options' Set age; without
//   a chosen age 12, the Juvenile age at which the game makes a child independent (GetJuvenileAge 4db210) and
//   which Adopt Now gives: the original has no pet of its own younger than that;
// - sex: +5bbb0, mirrored in the ancestry record +31 as 4d1590 does for every restored child;
// - the name: one of the kids' list in place of the factory's (rename below);
// - a later sibling's own GUID (renewNativeSiblingGuid), which the next launch would give;
// - the family tree (trim): parents' records above the kept generations are destroyed and every kept record's
//   generation count +2c is set again by the rule of AdoptMother / AdoptFather (4ef0b0, 4ef140); "none" also moves
//   the birth time +14 to the adoption time +18, so the kid is an adopted pet (IsAdopted 4da2c0: no mother record).
// Left out on purpose: the delivery 4d1390 (it changes the mother's needs, ties her to the newborn and posts the
// birth notice) and the rest of 4d1590 (the mother leaves, the Growing Up notice). The mother's pending litter is
// retired as after a delivery (4d12a3) and her litter count, conception time and LnZ seed are put back, so she is
// as she was. The tool draws none of the game's numbers: every draw of a litter is the game's, from its shared random
// stream, and the kids' names are drawn by the window's randomness, as the adoption dice is.
//
// A parent that is put away. Mate, DoLnzMate and the child factory run on pet sprites (the breed's virtual
// functions, the mother's ball data, the sprite's type and breed), so a put-away parent takes part through a
// stand-in sprite, which the game's own routines make and remove (standIn, release):
// - Its PetzInfo is a copy: the roster's record written by the game's save framing (4d8aa0) and read back by its
//   loader (4d8150) into a new PetzInfo, which takes the record's place in the roster row for as long as the
//   stand-in lives. Everything Init writes into a pet that comes out lands in the copy: the refreshed needs of
//   LoadBiorhythms 57db10, the courtship timers +5bbd0 / +5bbd4, the matchmaker ID, the sprites it learns, and the
//   day's history sample of the save preparation 4d9f00. The pet's own record is not read or written again.
// - The sprite is loaded by the body the game uses for a pet that stays in the Case, the screen saver's load of
//   4f2f93 (native-world-admission-realization.js): the breed's sprite (463600), the roster row's PetzInfo bound
//   to it, Init (+468) and the mark +39a8 0x200. A pet with that mark is never pictured, synchronized or saved
//   (57f840, 57f770, 4d0220), so the pet's file is not written.
// - It leaves by Pet +6c(1) and the scene changes, as an Adoption Center pet that was not adopted does, before
//   the game updates or draws again: it is never shown, heard or met by another pet. Then the roster row gets
//   the pet's own record back and the copy is destroyed.
// Of what taking a pet out of the Case does, this skips: the Case command and its runaway check 415900 (the pet is
// not coming out, so neglect decides nothing here); the Case slot, its roster index and the Case's redraw (no slot
// is used, so a full room cannot stop it); the draw and stamp of Shell +370 / +36c that the Case's admission
// 4e37b0 makes; the Petz II sex question (dialog 167: a pet that still needs it is not offered); and the entrance
// through the Door, which is played by updates the stand-in never gets. A put-away pet that is pregnant or keeps
// a newborn litter in its file is not offered either: the screen saver's load leaves those in the Case too.
// Random numbers: the tool still draws none of the game's, but Init draws its own for each stand-in, as for any pet
// that comes out (one in InitInternals, the needs of LoadBiorhythms for a pet away for more than half an hour, the
// Door choice of State 14), so the game's stream moves on as if those pets had been taken out.
const nil=x=>x===null||x===0||x===undefined;
const latin=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));};
const refuse=(code,args={})=>{throw Object.assign(Error('Breed: '+code),{breedCode:code,breedArgs:args});};
// An ancestry record (AncestryInfo, 52 bytes): +0 mother, +4 father, +14 born, +18 adopted, +2c generations.
const records=new WeakMap();
function record(p){let v=records.get(p);if(!v){const h=nativeRuntimeMemoryFor(p);v=createNativeHeapRecordViews(h,h.bytes(p,0,52));for(const o of[0,4,8,12,16])v.pointers.add(o);records.set(p,v);}return v.record(0,52);}
// Keeps `keep` generations of records above this one (0: none) and destroys the ones above them, as AdoptMother and
// AdoptFather destroy a parent they replace. Returns this record's generation count, set again in every kept
// record by their rule: 1 without parents, else the larger parent's and 1.
export function trimNativeAncestry(world,p,keep){
 const r=record(p);let most=0;
 for(const key of['field0','field4']){const parent=r[key];if(nil(parent))continue;
  if(keep>0){most=Math.max(most,trimNativeAncestry(world,parent,keep-1));continue;}
  createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(parent);world.freeNativePetConstruction(parent);r[key]=null;}
 r.field2c=most+1;return most+1;
}
// live(): the pets out ({actor, info, row}, browser-cheat-pets.js); drive: the game's pet storage; kidNames: the
// kids' names (browser-pet-names.js createBrowserKidNames), or null for the factory's.
export function createBrowserBreedTool(world,{live,drive=null,kidNames=null}){
 const traits=createNativePetBiorhythmUpdate(world),mating=createNativePetMating(world),links=createNativeReferenceLink(world),heapOf=x=>nativeRuntimeMemoryFor(x);
 const count=()=>world.global66aa04|0,descriptor=i=>nativeLoadInfoRows(world.global66aa00)[i],infoAt=i=>heapOf(world.global66aa10).readPointer(world.global66aa10,i*16+12);
 const indexOf=id=>{for(let i=0;i<count();i++)if((descriptor(i).field0&65535)===id)return i;return -1;};
 const out=id=>live().some(x=>(x.actor.execution.field3694&65535)===id);
 const sceneIds=()=>{const ids=new Set(),scene=world.global66a85c;for(let i=0;i<(world.global66a860|0);i++){const pet=heapOf(scene).readPointer(scene,i*4);if(!nil(pet))ids.add(pet.execution.field3694&65535);}return ids;};
 // The pets in the Case that can be parents: the roster rows without a sprite, but for a dependent newborn (it is in
 // its mother's file) and a pet still marked for its Petz II sex (LoadInfo +314 & 0xc00). A row's kind: +310 is the
 // species and +314 bit 3 marks the pig and the bunny, which breed while their animal is on.
 function stored(){
  const taken=sceneIds(),rows=[];for(const x of live())taken.add(x.actor.execution.field3694&65535);
  for(let index=0;index<count();index++){
   const d=descriptor(index),id=d.field0&65535,info=infoAt(index);
   if(taken.has(id)||nil(info)||info.flag5bbb2||d.field314&0xc00)continue;
   const special=(d.field314>>>3)&1,kind=special?(d.field310===0?'bunny':'pig'):(d.field310===0?'cat':'dog');
   rows.push({index,info,row:{id:'case:'+id,name:latin(d.field2),species:special&&!nativePigsBunniesOn(world)[kind]?null:kind,female:info.flag5bbb0!==0,age:nativePetzInfoTraits(info.field9b0.field0)[8].field4,pregnant:!nil(info.field5bb90),raisingLitter:!nil(info.field5bc10),away:true}});
  }
  return rows;
 }
 // The Case's slots (2, or more with PETZ_MAX_PETS: native-case-slots.js). No kid can come out without the Case,
 // outside a running game (Shell +2c, +30) or in the Adoption Center, where a pet command adopts instead (4ce4b0).
 function room(){
  const box=world.global66ab54,shell=world.getShlGlobals?.();if(nil(box)||!shell?.flag2c||!shell.field30)return{most:0,free:0,slot:undefined};
  const s=box.execution,slots=world.nativeCaseSlots,most=slots?slots.max:2,empty=Array.from({length:most},(_,k)=>k).filter(k=>nil(slots?slots.target(s,k):s['field'+(0x3d98+k*16).toString(16)].fieldc));
  const adoption=createNativeAreaLookup(world).find(world.global66a810,'Adoption Center'),adopting=!nil(adoption)&&world.global66a810.field4.fieldc===adoption;
  return{most,free:adopting?0:empty.length,slot:adopting?undefined:empty[0]};
 }
 function parentGuid(info){
  if(nil(info.field5bbb4))return null;
  const guid=heapOf(info).bytes(info.field5bbb4,0x1c,16);
  return guid.some(byte=>byte!==0)?Array.from(guid,byte=>byte.toString(16).padStart(2,'0')).join(''):null;
 }
 const brief=({row,info})=>({id:row.id,guid:parentGuid(info),name:row.name,species:row.species,female:row.female,age:row.age,pregnant:row.pregnant,raisingLitter:row.raisingLitter,away:row.away===true});
 // Whether two pets may be parents together under the Behavior Options rules in effect now (world.nativeAffinityRules,
 // which the settings' subscriber keeps current, the rules Mate asks): null, or the refusal as the window words it.
 // never: no rule lets them have kids together (a pet of no kind that breeds here: a pig or a bunny while its animal is
 // off); needs: the rules still to tick (nativeAffinityLitterNeeds; every two kinds have a litter rule).
 function pairing(a,b){
  const kindA=BROWSER_BREED_KINDS[a.species],kindB=BROWSER_BREED_KINDS[b.species];
  const needs=kindA&&kindB?nativeAffinityLitterNeeds(world.nativeAffinityRules??null,kindA,a.female,kindB,b.female):'never';
  return needs===null?null:needs==='never'?{code:'never',args:{first:a.name,second:b.name}}:{code:'needs',args:needs};
 }
 // blocked: for each pet, the pets it may not be paired with and why, so the window greys them and says which box to
 // tick; the tool asks again when it breeds. mixedLooks: whether kids of two kinds take after both parents in their
 // looks (Affinity Goals' rule mixedLooks in effect), for the window's mother line; partMixing: whether a dog's and a
 // pig's kids also take parts from both (with it, the Dogz with Pigz litter rule in effect).
 function snapshot(){
  const rows=[...live(),...stored()].map(brief),blocked={},rules=world.nativeAffinityRules??null;
  for(const a of rows)for(const b of rows){if(a===b)continue;const why=pairing(a,b);if(why)(blocked[a.id]??={})[b.id]=why;}
  return{pets:rows,blocked,room:(({most,free})=>({most,free}))(room()),mixedLooks:nativeAffinityMixedLooksOn(rules),partMixing:nativeAffinityPartMixingOn(rules)};
 }
 // The stand-in of a put-away parent (header): {actor, info, row} as a pet out, and what release puts back.
 function standIn({index,info:real,row}){
  const registry=world.getNativePetRegistry(),reference=()=>registry.infoRows()[index],framed=createNativePetSaveFraming(world).frame(descriptor(index),real);
  if(!framed.success)refuse('parent',{name:row.name});
  const raw=world.allocateNativePetConstruction(0x5bc88);heapOf(raw).bytes(raw).fill(0);
  const copy=constructNativePetzInfo(raw,world),header=world.allocateNativePetConstruction(0x430),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  const destroy=()=>createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);
  let valid=false;
  try{valid=createNativePetSaveDeserialization(reader).read(createNativePetSaveInput(framed.bytes),header,copy,false,new Uint8Array(1),new Uint8Array(1));}
  catch(error){destroy();throw error;}
  finally{world.freeNativePetConstruction(header);}
  if(!valid){destroy();refuse('parent',{name:row.name});}
  heapOf(copy).bytes(copy,4,1)[0]=0; //as the file loader 4d8eb0 leaves +4 after a read
  registry.assignInfo(reference(),copy);
  let actor=null;
  try{actor=createNativeWorldAdmissionRealization(world).loadUnsaved(index);}
  finally{if(nil(actor)){registry.assignInfo(reference(),real);destroy();}}
  if(nil(actor))refuse('parent',{name:row.name});
  return{actor,info:copy,row,index,real,destroy};
 }
 async function release(standIns){
  if(!standIns.length)return;
  const removal=createNativeActorRemoval(world),registry=world.getNativePetRegistry(),ids=standIns.map(x=>x.actor.execution.field3694&65535);
  for(const {actor} of standIns)removal.invoke(actor,actor.execution.field0,0x6c,1);
  await drive(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(world.global66a810));
  // The roster rows are the pets' own again whatever follows; a stand-in still in the scene keeps its copy.
  for(const {index,real} of standIns)registry.assignInfo(registry.infoRows()[index],real);
  const left=sceneIds();if(ids.some(id=>left.has(id)))throw Error('A put-away parent\'s stand-in could not be removed.');
  for(const {info:copy,destroy} of standIns){
   for(let slot=0;slot<4;slot++){const child=copy['field'+(0x5bc04+slot*16).toString(16)];if(!nil(child.fieldc)){if(child.field4!==child)links.detach(child);child.fieldc=null;}}
   destroy();
  }
 }
 // An unborn child's two LnZ get their text from the save of the pregnant mother that ends Mate: the PetzInfo writer
 // (4db450) writes each unborn child through the LnZ aggregate writer 4c7580, and its LnZ writer 46f4d0 writes an
 // LnZ that has no text yet with 46f580 into a stream the LnZ keeps (+8b4). The child factory's LnZ assignment
 // 4c7450 copies that text, so a child cannot be made without it. The tool's Mate does not save the mother, so
 // that one writer runs here for each unborn child, into an output that is thrown away.
 const writeUnborn=unborn=>{const output=createNativePetSaveOutput();if(world.writeNativeLnzSaveAggregate===undefined)createNativeLnzSaveWriting(world).writeAggregate(unborn,output);else world.writeNativeLnzSaveAggregate(unborn,output);};
 // A kid's name (port addition), in place of the factory's: a name of the kids' list that none of the player's pets
 // has, by their names in the roster (66aa00, LoadInfo +2) as the adoption dice reads them, and that no other kid of
 // this press got (others). It is drawn by the window's randomness, never the game's stream, and written where the
 // birth notice's naming (DoBirthDialog 4129f0) writes the name its dialog gives a newborn: the ancestry record and
 // the roster row, which the kid's file, its Petz Profile and its name tag read. Without the list, or with every name
 // of it taken, the kid keeps the factory's name.
 function rename(child,list,others){
  const name=list&&kidNames.draw(list,[...Array.from({length:count()},(_,i)=>latin(descriptor(i).field2)),...others]);if(!name)return;
  createNativePetIdentityInfo(world).setAncestryName(child.execution.field4b64.field5bbb4,name);
  descriptor(indexOf(child.execution.field3694&65535)).field2.set(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));
 }
 // Steps 3 and the tool's own writes, for the child the factory has just made in the mother's slot `index`.
 function settle(mother,index,child,{age,sex,tree,sibling}){
  const info=child.execution.field4b64,ancestry=info.field5bbb4;
  if(sibling)renewNativeSiblingGuid(world,info);
  if(sex!==null)info.flag5bbb0=sex;
  ancestry.flag31=info.flag5bbb0;
  const trait=nativePetzInfoTraits(info.field9b0.field0)[8];traits.traitVirtual(trait,trait.field0,0x10,age);createNativePetLnzGeometry(child,world).reload();child.execution.field3e44=age;
  const slot=mother.info['field'+(0x5bc04+index*16).toString(16)];if(!nil(slot.fieldc)){if(slot.field4!==slot)links.detach(slot);slot.fieldc=null;}
  info.flag5bbb2=0;
  if(tree==='none'){trimNativeAncestry(world,ancestry,0);const r=record(ancestry);r.field18=r.field14;r.field14=0;}
  else if(tree!==null)trimNativeAncestry(world,ancestry,tree+1);
  return{id:child.execution.field3694&65535,name:latin(ancestry.field8),female:info.flag5bbb0!==0,age,saved:false,out:false};
 }
 // Passes a task's intents on and notes the pets whose file was written.
 function* watch(task,written){let step=task.next();while(!step.done){const intent=step.value,answer=yield intent;if(intent?.kind==='write'&&answer===true)written.add(intent.name);step=task.next(answer);}return step.value;}
 async function putAway(kids){
  const removal=createNativeActorRemoval(world),written=new Set();
  for(const kid of kids)removal.invoke(kid.actor,kid.actor.execution.field0,0x6c,1);
  await drive(watch(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(world.global66a810),written));
  for(const kid of kids){
   if(out(kid.id))return'away';
   // 4d0220 saves a pet only in a running game (Shell +2c, +30); a kid it did not write is saved as Save Petz saves it (4d9d20).
   kid.saved=written.has(kid.name);
   if(!kid.saved){const index=indexOf(kid.id);kid.saved=index>=0&&Boolean(await drive(createNativePetSaveCoordinator(world).save(descriptor(index),infoAt(index),1)));}
   if(!kid.saved)return'save';
  }
  return null;
 }
 async function takeOut(id,slot){
  const box=world.global66ab54,shell=world.getShlGlobals(),heap=heapOf(box),result=heap.registerStackStorage(new Uint8Array(4));
  box.execution.field3dc0=slot;
  try{await drive(world.nativeApplicationMessage4ce4b0Task===undefined?createNativeApplicationCaseMessages(world).dispatchTask(world.global66a810,shell.field540,0x111,id,0,result):world.nativeApplicationMessage4ce4b0Task(world.global66a810,shell.field540,0x111,id,0,result));}
  finally{heap.releaseStackStorage(result);}
  return out(id);
 }
 // {made: [{name, female, age, saved, out}], mother, father (or fathers), stopped}. stopped: null, or why fewer kids
 // than asked were made or kept: 'conceive', 'child', 'away', 'save'. A refusal before anything is made is thrown with its code.
 async function breed({firstId,secondId,fatherIds,count:wanted,age=null,sex=null,tree=null,destination='case'}){
  if(typeof drive!=='function')refuse('storage');
  const all=[...live(),...stored()],a=all.find(x=>x.row.id===firstId),multi=Array.isArray(fatherIds);
  if(multi){
   if(!a)refuse('gone');
   if(!a.row.female)refuse('multiMother');
   const fathers=fatherIds.map(id=>all.find(x=>x.row.id===id));
   if(fathers.some(x=>!x))refuse('gone');
   if(new Set([a,...fathers]).size!==1+fathers.length)refuse('same');
   const nonMale=fathers.find(x=>x.row.female);
   if(nonMale)refuse('multiFather',{name:nonMale.row.name});
   for(const f of fathers){const blocked=pairing(a.row,f.row);if(blocked)refuse(blocked.code,blocked.args);}
   for(const x of [a,...fathers])if(x.row.away&&(x.row.pregnant||x.row.raisingLitter))refuse('awayFamily',{name:x.row.name});
   if(a.row.pregnant)refuse('pregnant',{name:a.row.name});
   if(a.row.raisingLitter)refuse('litter',{name:a.row.name});
   const list=kidNames===null?null:await kidNames.load();
   const standIns=[],made=[];let stopped=null,names;
   try{
    const preparePet=x=>{if(!x.row.away)return x;const pet=standIn(x);standIns.push(pet);return pet;};
    const mother=preparePet(a),liveFathers=fathers.map(preparePet),info=mother.info;
    for(const father of liveFathers)if(mother.row.species===father.row.species&&mating.child(mother.actor,mother.actor.execution.field0,0x18c,1)!==mating.child(father.actor,father.actor.execution.field0,0x18c,1))refuse('never',{first:mother.row.name,second:father.row.name});
    names={mother:mother.row.name,fathers:liveFathers.map(f=>f.row.name)};
    const kept={count:info.field5bb8c,time:info.field5bb98,sex:info.flag5bb9c,seed:info.field4c},sexes=browserBreedSexes(wanted,sex),shares=browserBreedFatherShares(wanted,fatherIds);
    for(let k=0;k<shares.length&&!stopped;k++){
     const father=liveFathers[k];
     for(const size of browserBreedLitters(shares[k].count)){
      const kids=[];
      const task=mating.mate(mother.actor,father.actor,{litterSize:size,mother:mother.actor}),conceived=task.next();
      if(!conceived.done||!(Number(conceived.value)&255)){if(!made.length)refuse('conceive');stopped='conceive';break;}
      try{
       for(let index=0;index<size;index++)writeUnborn(heapOf(info).readPointer(info,0x5bba0+index*4));
       for(let index=0;index<size;index++){
        const child=world.createPetLifecycleChild===undefined?createNativePetChildFactory(world).create(mother.actor,index):world.createPetLifecycleChild(mother.actor,index);
        if(nil(child)){stopped='child';break;}
        rename(child,list,[...made,...kids].map(kid=>kid.name));
        kids.push({actor:child,...settle(mother,index,child,{age:age??BROWSER_BREED_LIMITS.age[0],sex:sexes[made.length+kids.length],tree,sibling:index>0}),father:father.row.name});
       }
      }catch(error){
       if(!Number.isInteger(error?.nativeCode))throw error;stopped='child';
      }finally{
       createNativePetLifecycle(mother.actor,world).retirePregnancyOwners();
       info.field5bb8c=kept.count;info.field5bb98=kept.time;info.flag5bb9c=kept.sex;info.field4c=kept.seed;
      }
      stopped=await putAway(kids)??stopped;
      made.push(...kids.map(({actor,...kid})=>kid));
      if(stopped)break;
     }
    }
   }finally{await release(standIns);}
   if(destination==='room')for(const kid of made){if(!kid.saved)continue;const {slot}=room();if(slot===undefined)break;kid.out=await takeOut(kid.id,slot);if(!kid.out)break;}
   return{made:made.map(({id,...kid})=>kid),...names,stopped};
  }
  const b=all.find(x=>x.row.id===secondId),never=()=>refuse('never',{first:a.row.name,second:b.row.name});
  if(!a||!b)refuse('gone');
  if(a===b)refuse('same');
  const blocked=pairing(a.row,b.row);if(blocked)refuse(blocked.code,blocked.args);
  for(const x of [a,b])if(x.row.away&&(x.row.pregnant||x.row.raisingLitter))refuse('awayFamily',{name:x.row.name});
  const chosen=browserBreedMother(a.row,b.row)===a.row?a:b;
  if(chosen.row.pregnant)refuse('pregnant',{name:chosen.row.name});
  if(chosen.row.raisingLitter)refuse('litter',{name:chosen.row.name});
  // The kids' names, loaded by the first press that gets this far (null: the factory's names).
  const list=kidNames===null?null:await kidNames.load();
  const standIns=[],made=[];let stopped=null,names;
  try{
   const [first,second]=[a,b].map(x=>{if(!x.row.away)return x;const pet=standIn(x);standIns.push(pet);return pet;});
   // Pets of one kind: the species value test of the game's own mating, asked of the sprites. Two kinds share it or
   // not (a dog and a cat do not): their pair's litter rule decided (pairing), and Mate lifts the test for it.
   if(a.row.species===b.row.species&&mating.child(first.actor,first.actor.execution.field0,0x18c,1)!==mating.child(second.actor,second.actor.execution.field0,0x18c,1))never();
   const mother=chosen===a?first:second,father=mother===first?second:first,info=mother.info;names={mother:mother.row.name,father:father.row.name};
   const kept={count:info.field5bb8c,time:info.field5bb98,sex:info.flag5bb9c,seed:info.field4c},sexes=browserBreedSexes(wanted,sex);
   for(const size of browserBreedLitters(wanted)){
    const kids=[];
    const task=mating.mate(first.actor,second.actor,{litterSize:size,mother:mother.actor}),conceived=task.next();
    if(!conceived.done||!(Number(conceived.value)&255)){if(!made.length)refuse('conceive');stopped='conceive';break;}
    try{
     for(let index=0;index<size;index++)writeUnborn(heapOf(info).readPointer(info,0x5bba0+index*4));
     for(let index=0;index<size;index++){
      const child=world.createPetLifecycleChild===undefined?createNativePetChildFactory(world).create(mother.actor,index):world.createPetLifecycleChild(mother.actor,index);
      if(nil(child)){stopped='child';break;}
      rename(child,list,[...made,...kids].map(kid=>kid.name));
      kids.push({actor:child,...settle(mother,index,child,{age:age??BROWSER_BREED_LIMITS.age[0],sex:sexes[made.length+kids.length],tree,sibling:index>0})});
     }
    }catch(error){
     // A native error of the factory (the child's breed file is not installed: code 6) has unwound itself; the kids already made are kept.
     if(!Number.isInteger(error?.nativeCode))throw error;stopped='child';
    }finally{
     createNativePetLifecycle(mother.actor,world).retirePregnancyOwners();
     info.field5bb8c=kept.count;info.field5bb98=kept.time;info.flag5bb9c=kept.sex;info.field4c=kept.seed;
    }
    stopped=await putAway(kids)??stopped;
    made.push(...kids.map(({actor,...kid})=>kid));
    if(stopped)break;
   }
  }finally{await release(standIns);}
  if(destination==='room')for(const kid of made){if(!kid.saved)continue;const {slot}=room();if(slot===undefined)break;kid.out=await takeOut(kid.id,slot);if(!kid.out)break;}
  return{made:made.map(({id,...kid})=>kid),...names,stopped};
 }
 return{snapshot,breed};
}
