import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetSocialPair} from './native-pet-social-pair.js';
import {createNativeRelationshipManager} from './native-relationship-manager.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativePersonalityPairWriting} from './native-personality-pair-writing.js';
import {nativeGenomeValueAt} from './native-genome-startup.js';
import {BEHAVIOR_TRAIT_NAMES} from './goal-selection.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeApplicationCaseMessages} from './native-application-case-messages.js';
import {createNativePetLifecycle} from './native-pet-lifecycle.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {isNativeHorseBreedTable} from './native-behavior-options.js';
import {nativePigsBunniesOn} from './native-pigs-bunnies.js';
import {createBrowserCheatNeglect,BROWSER_CHEAT_NEGLECT_ACTIONS,browserCheatLeave} from './browser-cheat-neglect.js';
import {BrowserCheatRefusal,browserCheatSaid} from './browser-cheat-options.js';

// Biorhythms in the saved channel order (petz/formats/save-formats.md); age (8) is Set age.
export const BROWSER_CHEAT_NEEDS=Object.freeze(['Energy','Fullness','Fatness','Sickness','Catnip effect','Fleas','Breeding drive','Neglect']);
// Their names in the catalog, as the window's (browser-cheat-panel.js): Set need's result is cheats.result.need.<name>.
const NEED_KEYS=Object.freeze(['energy','fullness','fatness','sickness','catnip','fleas','breeding','neglect']);
// PetzInfo +5bc44: a wins / played pair per game, in the Petz Profile's order
// (string 0x1bdd); Mr Bonez 58e4b0 adds a win to +5bc4c and a game to +5bc50.
export const BROWSER_CHEAT_MINI_GAMES=Object.freeze(['Obstacle Course','Mr Bonez','Mr Knight','Prairie Dogs','Scarab Crunch']);
// 57eb30 makes a pregnancy due two whole days of time() after +5bb98.
export const BROWSER_CHEAT_PREGNANCY_SECONDS=172800;
export const BROWSER_CHEAT_PREGNANCY_STEPS=Object.freeze([3600,21600,43200,86400]);
// PetzInfo age stages of growth (biorhythm 8): Newborn 0-5 (GetIsNewborn
// 4db1a0), Infant from GetInfantAge 4db1d0 (6), Juvenile from GetJuvenileAge
// 4db210 (12), Adult from GetAdultAge 4db2b0 (30); the Petz Profile's age word
// uses the same ranges. Restoring a mother's children (4d1590) makes a
// dependent child of the Juvenile age independent.
export const BROWSER_CHEAT_GROWTH_STAGES=Object.freeze([0,6,12,30]);
// Pig and Bunny use their Petz 4 life-stage words (string 1100: Piglet, Baby-Bunny). Horse uses Foal.
const stageName=(i,species)=>['Newborn','Infant',species==='dog'?'Puppy':species==='cat'?'Kitten':species==='pig'?'Piglet':species==='bunny'?'Baby-Bunny':species==='horse'?'Foal':'Juvenile','Adult'][i];
const nil=x=>x===null||x===0,heapOf=x=>nativeRuntimeMemoryFor(x),same=(a,b)=>!nil(a)&&!nil(b)&&heapOf(a)===heapOf(b)&&heapOf(a).token(a)===heapOf(b).token(b);
// A later sibling's own GUID, as the next launch gives it. Siblings born together keep the GUID that child creation
// (57eb70) gave the litter until the next launch registers them (4d96ac): there the duplicate repair (4d9190) finds
// the earlier sibling's row first, the file times are equal (one mother file), so the later sibling gets a new GUID
// (46cfa0) in its row and ancestry +1c, and +9bc takes the QueryPerformanceCounter low DWORD. child: its PetzInfo.
// Also used by Tools > Breed (browser-breed-tool.js), whose kids are saved on their own at once.
export function renewNativeSiblingGuid(world,child){
 const rows=world.global66aa04,heap=heapOf(child),guid=heap.bytes(child.field5bbb4,0x1c,16);
 let row=0;for(;row<rows;row++)if(same(heapOf(world.global66aa10).readPointer(world.global66aa10,row*16+12),child))break;
 if(row===rows)throw Error('A newborn has no registry row.');
 const counter=heap.registerStackStorage(new Uint8Array(8));
 try{world.queryPerformanceCounter(heap.bytes(counter,0,8));const identity=heapOf(world.global66aa00).bytes(world.global66aa00,row*0x430+0x320,16);(world.initializeNativeSavedGuid46cfa0??createNativeSavedGuid(world).initialize).call(world,identity);
  const a=new DataView(identity.buffer,identity.byteOffset,16),b=new DataView(guid.buffer,guid.byteOffset,16);for(let k=0;k<16;k+=4)b.setUint32(k,a.getUint32(k,true),true);heap.bytes(child,0x9bc,4).set(heap.bytes(counter,0,4));}
 finally{heap.releaseStackStorage(counter);}
}

// Deliberate player cheats. Preserve native owners and save format: Trait+10
// (45b590) changes needs/growth, 57da00 rebuilds growth geometry, and 57eb30
// tests the existing pregnancy timestamp. Delivery remains in the normal loop.
// Pair cheats call the original bodies: PetSprite::Mate 57f1b0 (conception and
// its own durable save, through drive) and the writes of the courtship stage
// in ModifyCourtshipStage 52a630.
export function createBrowserCheatPets(world,{pets,manager,drive=null}){
 const traits=createNativePetBiorhythmUpdate(world),mating=createNativePetMating(world);
 const text=bytes=>new TextDecoder('windows-1252').decode(bytes.subarray(0,bytes.indexOf(0)<0?bytes.length:bytes.indexOf(0)));
 const clock=actor=>world.getPettingGoalTime===undefined?world.nextUnixTime(null):world.getPettingGoalTime(actor);
 // GoalDescriptor +5bb84 (genome 532a90): +4 the 22 32-byte DataValues, +8 their count.
 const attitudes=info=>{const owner=info.field5bb84;if(nil(owner))return null;const heap=nativeRuntimeMemoryFor(owner),b=heap.bytes(owner),values=heap.readPointer(owner,4);return new DataView(b.buffer,b.byteOffset,b.byteLength).getInt32(8,true)===22&&!nil(values)?values:null;};
 const games=info=>new DataView(info.field5bc44.buffer,info.field5bc44.byteOffset,40);
 function live(){
  const descriptors=pets.descriptorRows(),result=[];
  for(const actor of manager.actors.slice(0,manager.actorCount)){
   if(nil(actor))continue;
   const heap=nativeRuntimeMemoryFor(actor);
   if(!heap||heap.bytes(actor).length<0x4b68)continue;
   const s=actor.execution,id=s.field3694&65535;
   if(id<3000||id>3999||s.field39a8&0x200)continue;
   const descriptor=descriptors.find(row=>(row.field0&65535)===id);
   if(!descriptor)continue;
   const info=s.field4b64;if(nil(info))continue;
   if(nativeRuntimeMemoryFor(info)!==heap)continue;
   const values=nativePetzInfoTraits(info.field9b0.field0),dependent=!!info.flag5bbb2,pregnant=!nil(info.field5bb90);
   const complete=pregnant /*a female's, or a carrying male's (Affinity Goals' maleLitter, port addition: the game delivers his litter too)*/&&Number.isInteger(info.field5bb8c)&&info.field5bb8c>=1&&info.field5bb8c<=4&&!nil(info.field5bb94)&&Array.from({length:info.field5bb8c},(_,i)=>info['field'+(0x5bba0+i*4).toString(16)]).every(x=>!nil(x));
   const table=s.field0,dog=(Number(mating.child(actor,table,0x18))&255)!==0,cat=(Number(mating.child(actor,table,0x14))&255)!==0,horse=isNativeHorseBreedTable(table),special=getNativeBreedVtableEvidence(table)?.name,pigBunny=special==='Pig.dog'?'pig':special==='Bunny.cat'?'bunny':null,raw=attitudes(info),scores=games(info);
   const row={id:`${heap.token(actor)}:${heap.token(info)}:${id}`,name:text(descriptor.field2),age:values[8].field4,ageMin:6,ageMax:100,dependent,pregnant,canSetAge:!dependent&&!pregnant,canFinishPregnancy:!dependent&&complete&&s.field4bd0===0,
    species:dog?'dog':cat?'cat':horse&&world.nativeHorses!==false?'horse':pigBunny&&nativePigsBunniesOn(world)[pigBunny]?pigBunny:null, /*port switches: a pig, bunny or horse breeds with its own breed while its animal is on*/female:!!info.flag5bbb0,spayed:!!info.flag5bbb1,adult:values[8].field4>=30,raisingLitter:((s.field4900<<16)>>16)!==-1,certificate:!!info.flag5bc80,
    needs:BROWSER_CHEAT_NEEDS.map((_,i)=>values[i].field4),
    personality:raw?BEHAVIOR_TRAIT_NAMES.map((name,i)=>{const v=nativeGenomeValueAt(raw,32,i);return{name,value:v.field4,categorical:v.flag12!==0};}):[],
    miniGames:BROWSER_CHEAT_MINI_GAMES.map((name,i)=>({name,wins:scores.getInt32(i*8,true),played:scores.getInt32(i*8+4,true)})),...browserCheatLeave(info)};
   // Grow up: the later stages; a dependent youngster only up to independence
   // (12 again when it is already that old, which makes it independent now).
   const stage=BROWSER_CHEAT_GROWTH_STAGES.findLastIndex(age=>row.age>=age);row.stage=stageName(stage,row.species??(horse?'horse':pigBunny));
   row.growUp=BROWSER_CHEAT_GROWTH_STAGES.map((value,i)=>({value,stage:stageName(i,row.species??(horse?'horse':pigBunny))})).filter((t,i)=>dependent?t.value<=12&&(i>stage||t.value===12):i>stage);
   if(dependent){const mother=descriptors.find(r=>(r.field0&65535)===(s.field4902&65535));if(mother)row.mother=text(mother.field2);}
   if(row.canFinishPregnancy){const elapsed=(clock(actor)-info.field5bb98)|0;row.pregnancy={elapsedSeconds:elapsed,dueSeconds:BROWSER_CHEAT_PREGNANCY_SECONDS};}
   result.push({actor,info,values,row});
  }
  return result;
 }
 // Reproductive edits are refused while native owners belong to delivery or a dependent family.
 // A settled -1 lifecycle is safe for an independent, nonpregnant pet; abortion needs phase 0.
 function reproductionSafe(x){const {actor,info,row}=x,s=actor.execution;
  return !row.dependent&&!row.raisingLitter&&[0,-1].includes(s.field4bd0)&&
   [0,1,2,3].every(i=>nil(info['field'+(0x5bc10+i*16).toString(16)]));
 }
 function matingBusy(actor){const s=actor.execution;if(actor.stateMachine?.field4===72||actor.stateMachine?.field8===72)return true;
  const goals=s.field3d50?.field14;return !!goals&&Array.from({length:10},(_,i)=>goals[i]).some(g=>g?.field4===56||g?.field40?.field4===52);
 }
 function reproductiveRows(all){for(const x of all){const safe=reproductionSafe(x)&&!matingBusy(x.actor)&&!all.some(peer=>peer!==x&&matingBusy(peer.actor)&&
   (peer.actor.execution.field4b2c===x.actor||Array.from({length:10},(_,i)=>peer.actor.execution.field3d50?.field14?.[i]).some(g=>(g?.field4===56||g?.field40?.field4===52)&&[g.field14,g.field24,g.field40?.field14,g.field40?.field24].includes(x.actor))));
  x.row.canStopPregnancy=safe&&x.row.canFinishPregnancy;
  x.row.canSwapSex=safe&&!nil(x.info.field5bbb4)&&(!x.row.pregnant||x.row.canStopPregnancy);
 }return all;}
 // A shared litter GUID does not identify a single sibling. Wait for registration
 // to give each pet its own identity before offering an edit for that pair.
 const guid=actor=>heapOf(actor).bytes(actor,0x39b4,16);
 const equal=(a,b)=>world.uuidEqual(a,b,{})!==0;
 const identifier=actor=>actor.execution.field3692&65535;
 function socialPets(all){
  const ready=all.filter(x=>x.info.field5bb7c&&x.actor.execution.field3d44&&guid(x.actor).some(Boolean));
  return ready.filter(x=>!ready.some(y=>x!==y&&equal(guid(x.actor),guid(y.actor))));
 }
 // Affinity (52fba0) averages one identity's learned values. The social pair
 // (enemy, neutral or buddy) is a separate row keyed by GUID alone.
 const pairs=createNativePetGoalTargetInfo(world),relationships=createNativeRelationshipManager(world);
 function learned(matrix,peer){
  const h=heapOf(matrix),raw=h.bytes(matrix),count=new DataView(raw.buffer,raw.byteOffset).getInt32(16,true);
  const rows=h.readPointer(matrix,12),identity=guid(peer);
  for(let i=0;i<count;i++){
   if(!equal(identity,h.bytes(rows,36*i+16,16)))continue;
   const row=relationships.row(rows,i,36);
   if((row.field20&65535)!==identifier(peer))continue;
   const words=offset=>{const bytes=h.bytes(h.readPointer(matrix,offset));return new DataView(bytes.buffer,bytes.byteOffset,bytes.length);};
   const ids=h.bytes(row.field4,0,row.field8*4),indexes=new DataView(ids.buffer,ids.byteOffset,ids.length);
   const entries=Array.from({length:row.field8},(_,j)=>indexes.getInt32(4*j,true)*4);
   return {entries,values:words(36),times:words(48)};
  }
  return null;
 }
 const total=({entries,values})=>entries.reduce((sum,i)=>sum+values.getInt32(i,true),0);
 const score=data=>data?.entries.length?Math.max(0,Math.min(100,50+Math.trunc(total(data)/data.entries.length))):50;
 function snapshot(){
  const all=reproductiveRows(live()),out=socialPets(all);
  for(const x of out)x.row.affinities=out.filter(y=>y!==x).map(y=>{
   const pair={};pairs.pair(x.actor.execution.field3d44,guid(y.actor),pair);
   return {id:y.row.id,value:score(learned(x.info.field5bb7c,y.actor)),relationship:pair.field0,stage:pair.field4};
  });
  return all.map(x=>x.row);
 }
 function setAffinity(matrix,peer,value){
  const data=learned(matrix,peer);
  if(score(data)===value)return;
  if(!data){
   // The ordinary learning category (20000) creates both indexes and the timestamp.
   const ref=constructNativeSpriteReference({});
   createNativeReferenceLink(world).assign(ref,peer);
   relationships.add(matrix,ref,20000,value-50,{isPet:()=>true,identifier,guid,equal});
   return;
  }
  // Shift the existing scores together without disturbing another pet's values.
  const {entries,values,times}=data,now=world.nextUnixTime(null);
  let delta=(value-50)*entries.length-total(data);
  // Visit the entries nearest the limit first. The rest can absorb the remaining shift.
  const sign=Math.sign(delta);
  entries.sort((a,b)=>sign*(values.getInt32(b,true)-values.getInt32(a,true)));
  for(const [i,at] of entries.entries()){
   const old=values.getInt32(at,true),shift=Math.trunc(delta/(entries.length-i));
   const next=Math.max(-100,Math.min(100,old+shift));
   if(old===next)continue;
   values.setInt32(at,next,true);times.setInt32(at,now,true);delta-=next-old;
  }
 }
 function editPair(all,selected,partnerId,action,value,mutual){
  const out=socialPets(all),other=out.find(x=>x.row.id===partnerId),affinity=action==='set-affinity';
  if(!out.includes(selected)||!other||other===selected)throw new BrowserCheatRefusal('cheats.refusal.otherPet');
  whole(value,0,affinity?100:2,affinity?'Affinity':'Relationship');
  const writer=createNativePersonalityPairWriting(world);
  for(const [x,y] of mutual?[[selected,other],[other,selected]]:[[selected,other]]){
   if(affinity)setAffinity(x.info.field5bb7c,y.actor,value);
   else{
    const p=x.actor.execution.field3d44,id=guid(y.actor);
    writer.clearTemporary(p,id);writer.set(p,id,{field0:value,field4:0});
   }
  }
  const actors={name:selected.row.name,other:other.row.name};
  if(affinity)return kept(mutual?'cheats.result.affinityBoth':'cheats.result.affinity',{...actors,value});
  const relationship={key:['cheats.enemy','cheats.neutral','cheats.buddy'][value]};
  return kept(mutual?'cheats.result.relationshipBoth':'cheats.result.relationship',{...actors,relationship});
 }
 function stopPregnancy(x){
  createNativePetLifecycle(x.actor,world).retirePregnancyOwners();
  x.info.field5bb8c=0;x.info.field5bb98=0;x.info.flag5bb9c=0;x.actor.execution.flag4bcd=0;
 }
 // AssociationMatrix rows (5314c0/530940): retain base pairs and ambiguous
 // temporary social/family levels 0..2; only courtship levels 3/4 are retired.
 function clearCourtship(selected,all){
  const heap=nativeRuntimeMemoryFor(selected.info),identity=heap.bytes(selected.info.field5bbb4,0x1c,16),infos=new Set(all.map(x=>x.info));
  if(world.global66aa10&&Number.isInteger(world.global66aa04))for(let i=0;i<world.global66aa04;i++){const info=heap.readPointer(world.global66aa10,i*16+12);if(!nil(info))infos.add(info);}
  for(const info of infos){const matrix=info.field5bb7c;if(nil(matrix))continue;const h=nativeRuntimeMemoryFor(matrix),b=h.bytes(matrix),d=new DataView(b.buffer,b.byteOffset,b.byteLength),rows=h.readPointer(matrix,60);
   for(let i=0;i<d.getInt32(64,true);i++){const r=h.bytes(rows,i*36,36),v=new DataView(r.buffer,r.byteOffset,36);
    if(info!==selected.info&&!r.subarray(0,16).every((b,n)=>b===identity[n]))continue;
    if(r[32]&&v.getInt32(24,true)===2&&[3,4].includes(v.getInt32(28,true)))r[32]=0;
   }
  }
 }

 const setInfo=(info,index,amount)=>{const trait=nativePetzInfoTraits(info.field9b0.field0)[index];traits.traitVirtual(trait,trait.field0,0x10,amount);},set=(actor,index,amount)=>setInfo(actor.execution.field4b64,index,amount);
 const growth=info=>nativePetzInfoTraits(info.field9b0.field0)[8].field4;
 // A dependent's litter: the children in its mother's slots (+5bc10+i*16), as her file saves them and 4d1590
 // restores them. Her PetzInfo is her registry row's (66aa10), whether she is out or in the Case.
 function litterOf(child,all){
  const id=child.actor.execution.field4902&65535,index=pets.descriptorRows().findIndex(r=>(r.field0&65535)===id);
  const mother=all.find(x=>(x.actor.execution.field3694&65535)===id)?.info??(index>=0&&world.global66aa10&&index<world.global66aa04?heapOf(world.global66aa10).readPointer(world.global66aa10,index*16+12):null);
  return nil(mother)?[]:[0,1,2,3].map(i=>mother['field'+(0x5bc10+i*16).toString(16)]).filter(c=>!nil(c));
 }
 const whole=(value,min,max,label)=>{if(!Number.isInteger(value)||value<min||value>max)throw Error(`${label} must be a whole number from ${min} to ${max}.`);return value;};
 // What a cheat did, in the catalog's words (browser-cheat-options.js browserCheatSaid): kept, a change in memory until
 // File > Save Petz, says so in a second sentence (cheats.result.keep). Why it did not is a BrowserCheatRefusal.
 // Sentences the window never shows stay as written: a number or a step it checks before it asks (whole and the like),
 // Love and Make pregnant, which have no control in it (Tools > Breed took their place), and the checks that only a
 // fault of the port could fail (a newborn's registry row, the game clock).
 const said=(key,values)=>browserCheatSaid('message',key,values),kept=(key,values)=>said('cheats.result.keep',{result:{key,values}});
 const keep=' Use File > Save Petz to keep the change.';
 // The checks of 57f1b0 (and the courtship gates of 52a630 that make a pair
 // eligible) as explicit refusals, so a cheat cannot write state the original
 // never reaches.
 function couple(a,b,purpose){
  if(!b)throw Error('Choose a partner that is currently out in the game.');
  if(a.actor===b.actor)throw Error('Choose two different pets.');
  for(const x of [a,b])if(x.row.dependent||!x.row.adult)throw Error(`${x.row.name} is not an adult (age / growth 30 or more).`);
  if(!a.row.species||a.row.species!==b.row.species||mating.child(a.actor,a.actor.execution.field0,0x18c,1)!==mating.child(b.actor,b.actor.execution.field0,0x18c,1))throw Error(nativePigsBunniesOn(world).pig||nativePigsBunniesOn(world).bunny?'Both pets must be cats, dogs, pigs or bunnies of the same kind.':'Both pets must be cats or both dogs.');
  if(a.row.female===b.row.female)throw Error(`${purpose} needs a female and a male.`);
  for(const x of [a,b])if(x.row.spayed)throw Error(`${x.row.name} is spayed or neutered.`);
  const mother=a.row.female?a:b;return{mother,father:mother===a?b:a};
 }
 function love(a,b){
  const pair=couple(a,b,'Love'),target=createNativePetGoalTargetInfo(world),social=createNativePetSocialPair(world),writer=createNativePersonalityPairWriting(world);
  // 52a630 first gives a pet without a relationship row one through Pet+764
  // (575400); its writes then change only existing rows, in both pets.
  for(const [x,y] of [[a.actor,b.actor],[b.actor,a.actor]])if(!target.pair(x.execution.field3d44,guid(y),{field0:1,field4:0}))social.initialize(x,y);
  // The last courtship stage: temporary type 2 at level 4, the range GoalMate
  // (543020) asks of both pets. 52a630 stamps +5bbd0 and sets energy and
  // fullness of both to 80 (+730) with every stage it writes.
  for(const [x,y] of [[a.actor,b.actor],[b.actor,a.actor]])writer.setTemporary(x.execution.field3d44,guid(y),{field0:2,field4:4});
  for(const x of [a,b])x.info.field5bbd0=world.nextUnixTime(null);
  for(const x of [a,b]){set(x.actor,0,80);set(x.actor,1,80);}
  return `${pair.mother.row.name} and ${pair.father.row.name} are now in love (their last courtship stage).${keep}`;
 }
 async function makePregnant(a,b,litterSize){
  const {mother,father}=couple(a,b,'A pregnancy');
  if(mother.row.pregnant)throw Error(`${mother.row.name} is already pregnant.`);
  if(mother.row.raisingLitter)throw Error(`${mother.row.name} is still raising a litter.`);
  if(typeof drive!=='function')throw Error('A pregnancy needs the game\'s pet storage, which is not available.');
  // 57f1b0 writes the pregnancy and saves the mother itself, as natural mating does.
  const saved=await drive(mating.mate(a.actor,b.actor,{litterSize}));
  if(!(Number(saved)&255))throw Error(nil(mother.info.field5bb90)?`${mother.row.name} could not be made pregnant; her pregnancy could not be saved.`:'The pregnancy was not created.');
  return `${mother.row.name} is now pregnant by ${father.row.name} with ${mother.info.field5bb8c} unborn. The pregnancy has been saved.`;
 }
 // Every later sibling of a litter born together gets its own GUID (renewNativeSiblingGuid).
 function repairSiblingGuids(mother){
  const seen=[];let repaired=0;
  for(let i=0;i<4;i++){
   const child=mother['field'+(0x5bc10+i*16).toString(16)];if(nil(child))continue;
   const guid=heapOf(child).bytes(child.field5bbb4,0x1c,16);
   if(seen.some(g=>g.every((b,k)=>b===guid[k]))){renewNativeSiblingGuid(world,child);repaired++;}
   seen.push(guid.slice());
  }
  return repaired;
 }
 // The family's Case round trip at once, through the game's own steps, as when
 // the family is put away and its mother is next taken out in another room:
 // 1. The Nursery's HidePetz (10002550) gives every pet of the family Pet
 //    +6c(1); the world's scene changes (4ce070) delete them, saving the
 //    mother with her litter (4d0220).
 // 2. The Case slot is pressed (Sprite_Case::PickPetz 4e3420 keeps it in
 //    +3dc0) and the pet list's choice is WM_COMMAND with her ID, which the
 //    main window passes to 4ce4b0: 415900, then the Case's +2dc takes her out
 //    (a new sprite: 4d0e20 sets +4bd0 to 0).
 // 3. Her first update's lifecycle step (4d1270, which PetSprite::RunUpdate
 //    4d2d90 runs after AlpoSprite::RunUpdate) restores her children (4d1590):
 //    a child of the Juvenile age is detached, she leaves (+6c(1)) and notice
 //    0x864 is posted, whose command 411770 shows the Growing Up dialog.
 // 4. The game then takes the family to the Nursery, whose entry puts away
 //    every pet without a child or the dependent flag (10002405..10002419):
 //    the independent kittens get Pet +6c(1) and are saved as they go (4d0220).
 // Here the family is already in the Nursery, so 2-4 run at once in place.
 function roundTrip(child,all){
  const motherId=child.actor.execution.field4902&65535,mother=all.find(x=>(x.actor.execution.field3694&65535)===motherId),box=world.global66ab54,shell=world.getShlGlobals?.();
  const slot=nil(box)||box===undefined?undefined:world.nativeCaseSlots?[world.nativeCaseSlots.firstEmpty(box.execution)].find(i=>i>=0):[0,1].find(i=>nil(box.execution['field'+(0x3d98+i*16).toString(16)].fieldc)); //PETZ_MAX_PETS: any empty logical slot (native-case-slots.js)
  return !mother||typeof drive!=='function'||slot===undefined||!shell?.flag2c||!shell.field30?null:{motherId,mother,box,shell,slot};
 }
 async function independence({motherId,mother,box,shell,slot},all){
  const repaired=repairSiblingGuids(mother.info),removal=createNativeActorRemoval(world),scenes=()=>drive(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(world.global66a810));
  const litter=new Set([0,1,2,3].map(i=>mother.info['field'+(0x5bc10+i*16).toString(16)]).filter(c=>!nil(c)).map(c=>heapOf(c).token(c)));
  for(const x of all)if(x===mother||x.row.dependent&&(x.actor.execution.field4902&65535)===motherId)removal.invoke(x.actor,x.actor.execution.field0,0x6c,1);
  await scenes();
  if(live().some(x=>(x.actor.execution.field3694&65535)===motherId))throw new BrowserCheatRefusal('cheats.refusal.familyNotPutAway',{name:mother.row.name});
  box.execution.field3dc0=slot;
  const heap=heapOf(mother.info),out=heap.registerStackStorage(new Uint8Array(4));
  try{await drive(world.nativeApplicationMessage4ce4b0Task===undefined?createNativeApplicationCaseMessages(world).dispatchTask(world.global66a810,shell.field540,0x111,motherId,0,out):world.nativeApplicationMessage4ce4b0Task(world.global66a810,shell.field540,0x111,motherId,0,out));}
  finally{heap.releaseStackStorage(out);}
  const again=live().find(x=>(x.actor.execution.field3694&65535)===motherId);if(!again)throw new BrowserCheatRefusal('cheats.refusal.motherNotTakenOut',{name:mother.row.name});
  if(world.updatePetLifecycle===undefined)createNativePetLifecycle(again.actor,world).updatePetLifecycle();else world.updatePetLifecycle(again.actor);
  const grown=live().filter(x=>litter.has(heapOf(x.info).token(x.info))&&!x.row.dependent&&nil(x.info.field5bc10));
  for(const x of grown)removal.invoke(x.actor,x.actor.execution.field0,0x6c,1);
  await scenes();
  return{mother:mother.row.name,repaired,independent:grown.map(x=>x.row.name)};
 }
 // CreateHeadShot (4d3620, Pet +474) of a pet out in the world, by its own
 // rule: a pet whose +4900 names a live pet (a mother with her newborn) gets the
 // combined picture. A pet in the Case has no sprite to render; the game
 // retakes its picture when it is next taken out and put away (4d0220).
 async function retake(targets,all){
  if(typeof drive!=='function')throw new BrowserCheatRefusal('cheats.refusal.picturesNoStorage');
  const picture=createNativePetPicture(world),ids=new Set(all.map(x=>x.actor.execution.field3694&65535)),saves=[];
  for(const x of targets){const partner=x.actor.execution.field4900&65535;if(partner!==65535&&!ids.has(partner))throw new BrowserCheatRefusal('cheats.refusal.newbornNotOut',{name:x.row.name});}
  for(const x of targets){picture.capture(x.actor);const owner=x.row.dependent?all.find(m=>(m.actor.execution.field3694&65535)===(x.actor.execution.field4902&65535)):x;if(owner&&!saves.includes(owner))saves.push(owner);}
  // Saved as Save pets saves them (SaveAnAdoptedPet 4d9d20); a newborn's picture is in its mother's file.
  const descriptors=pets.descriptorRows();let saved=0;
  for(const x of saves){const id=x.actor.execution.field3694&65535,descriptor=descriptors.find(row=>(row.field0&65535)===id);if(await drive(createNativePetSaveCoordinator(world).save(descriptor,x.info,1)))saved++;else throw new BrowserCheatRefusal('cheats.refusal.pictureNotSaved',{name:x.row.name});}
  return said('cheats.result.retook',{count:targets.length,pets:{key:'count.pet',values:{count:saved}}});
 }
 const neglect=createBrowserCheatNeglect(world,{live,drive});
 function apply({action,petId,partnerId,mutual=false,value,need,trait,game,wins,played,seconds,litterSize=null}={}){
  if(BROWSER_CHEAT_NEGLECT_ACTIONS.includes(action))return neglect.apply(action,petId);
  if(action==='make-pregnant'&&litterSize!==null&&(!Number.isInteger(litterSize)||litterSize<1||litterSize>4))throw TypeError('Choose a litter size from 1 to 4, or natural.');
  if(action==='retake-pictures'){const all=live();if(!all.length)throw new BrowserCheatRefusal('cheats.refusal.noPetsOut');return retake(all,all);}
  const all=reproductiveRows(live()),selected=all.find(x=>x.row.id===petId);
  if(!selected)throw new BrowserCheatRefusal('cheats.refusal.notOut');
  const {actor,info,row}=selected;
  if(action==='set-affinity'||action==='set-relationship')return editPair(all,selected,partnerId,action,value,mutual);
  if(action==='love'||action==='make-pregnant'){const partner=all.find(x=>x.row.id===partnerId);return action==='love'?love(selected,partner):makePregnant(selected,partner,litterSize);}
  if(action==='satisfy-needs'){
   // Native LoadBiorhythms57db10 establishes these refreshed channels; do not
   // overwrite fatness2, fleas5, neglect7 or growth8.
   for(const[index,amount]of [[0,100],[1,50],[3,0],[4,0],[6,0]])set(actor,index,amount);
   return kept('cheats.result.needsRefreshed',{name:row.name});
  }
  // Sickness is biorhythm 3: the cure branch of 502430 (MSCK) sets it to 0.
  if(action==='heal'){set(actor,3,0);return kept('cheats.result.healed',{name:row.name});}
  if(action==='set-need'){
   whole(need,0,BROWSER_CHEAT_NEEDS.length-1,'The need');whole(value,0,100,BROWSER_CHEAT_NEEDS[need]);
   set(actor,need,value);return kept('cheats.result.need.'+NEED_KEYS[need],{name:row.name,value});
  }
  // A trait's name stays as the window lists it (BEHAVIOR_TRAIT_NAMES).
  if(action==='set-trait'){
   whole(trait,0,21,'The trait');const raw=attitudes(info);if(!raw)throw new BrowserCheatRefusal('cheats.refusal.noPersonality',{name:row.name});
   const v=nativeGenomeValueAt(raw,32,trait);if(v.flag12!==0)throw new BrowserCheatRefusal('cheats.refusal.traitCategory',{trait:BEHAVIOR_TRAIT_NAMES[trait]});
   v.field4=whole(value,0,100,BEHAVIOR_TRAIT_NAMES[trait]);return kept('cheats.result.trait',{name:row.name,trait:BEHAVIOR_TRAIT_NAMES[trait],value});
  }
  // DoSpayPetDialog 40dbf0 refuses a pregnant (+5bb90) or spayed (+5bbb1) pet,
  // then sets +5bbb1. The original has no way back; reversing it is a cheat.
  if(action==='spay'){
   if(row.pregnant)throw new BrowserCheatRefusal('cheats.refusal.spayPregnant',{name:row.name});if(row.spayed)throw new BrowserCheatRefusal(row.female?'cheats.refusal.alreadySpayed':'cheats.refusal.alreadyNeutered',{name:row.name});
   info.flag5bbb1=1;return kept(row.female?'cheats.result.spayed':'cheats.result.neutered',{name:row.name});
  }
  if(action==='unspay'){if(!row.spayed)throw new BrowserCheatRefusal(row.female?'cheats.refusal.notSpayed':'cheats.refusal.notNeutered',{name:row.name});info.flag5bbb1=0;return kept('cheats.result.unspayed',{name:row.name});}
  // PetSprite::RunUpdate 4d2eaa sets +5bc80 when it awards the certificate,
  // and never awards it again while the flag is set.
  if(action==='award-certificate'){if(row.certificate)throw new BrowserCheatRefusal('cheats.refusal.hasCertificate',{name:row.name});info.flag5bc80=1;return kept('cheats.result.certificateAwarded',{name:row.name});}
  if(action==='revoke-certificate'){if(!row.certificate)throw new BrowserCheatRefusal('cheats.refusal.noCertificate',{name:row.name});info.flag5bc80=0;return kept('cheats.result.certificateRemoved',{name:row.name});}
  // A mini-game's name stays as the window lists it (BROWSER_CHEAT_MINI_GAMES).
  if(action==='set-mini-game'){
   whole(game,0,BROWSER_CHEAT_MINI_GAMES.length-1,'The game');whole(played,0,9999,'Games played');whole(wins,0,played,'Wins');
   const scores=games(info);scores.setInt32(game*8,wins,true);scores.setInt32(game*8+4,played,true);
   return kept('cheats.result.miniGame',{name:row.name,game:BROWSER_CHEAT_MINI_GAMES[game],wins,played});
  }
  // Grow up writes growth through the trait setter, as the launch-day aging of
  // LoadAdoptedPets (4d93d0, +3 or +6 a new day) does. HandleBiorhythms 51e410
  // sees the new value on the pet's next update and rebuilds its geometry
  // (+8f0, 57da00). A dependent child at the Juvenile age is made independent
  // by the game itself (4d1590, notice 0x864, command 411770, dialog 186 and
  // its own save) when its mother is next restored with her family.
  // A litter grows up together: the launch-day step ages every pet of the registry alike, the newborns in a
  // mother's file included, so 4d1590 finds a litter of age as a whole. Restoring part of one keeps the younger
  // children in their slots (her file then holds fewer records than its count) and posts 0x864 even when the
  // first child stayed, whose portrait dialog 186 draws unconditionally
  // (petz/interface/bugs/port/growing-up-part-of-a-litter-stopped-the-game.md). So the rest of a dependent's
  // litter grows with it, through the same setter.
  if(action==='retake-picture')return retake([selected],all);
  if(action==='grow-up'){
   if(!row.growUp.length)throw new BrowserCheatRefusal('cheats.refusal.alreadyAdult',{name:row.name});
   const target=row.growUp.find(t=>t.value===value);if(!target)throw new BrowserCheatRefusal('cheats.refusal.laterStage',{name:row.name});
   if(row.age<value)set(actor,8,value);
   const along=row.dependent?litterOf(selected,all).filter(c=>growth(c)<value):[];for(const c of along)setInfo(c,8,value);
   // The sentence of what grew, followed by the littermates that grew with it.
   const record=(key,values)=>along.length?{key:'cheats.result.littermates',values:{result:{key,values},names:along.map(c=>text(c.field5bbb4.field8))}}:{key,values};
   if(row.dependent&&value>=12){const plan=roundTrip(selected,all);if(!plan){const later=record(row.mother==null?'cheats.result.independentLaterNoMother':'cheats.result.independentLater',{name:row.name,value,...(row.mother==null?{}:{mother:row.mother})});return said(later.key,later.values);}
    return independence(plan,all).then(done=>done.repaired?said('cheats.result.independentNowGuids',{name:row.name,value,mother:done.mother,names:done.independent,count:done.repaired}):said('cheats.result.independentNow',{name:row.name,value,mother:done.mother,names:done.independent}));}
   // The stage's own sentence: Infant, Juvenile, Puppy, Kitten, Piglet, Baby-Bunny, Foal or Adult (stageName).
   const grown=record('cheats.result.grown.'+target.stage.toLowerCase(),{name:row.name,value});return kept(grown.key,grown.values);
  }
  if(action==='set-age'){
   if(!row.canSetAge)throw new BrowserCheatRefusal(row.dependent?'cheats.refusal.setAgeDependent':'cheats.refusal.setAgePregnant',{name:row.name});
   // Minimum 6 (GetInfantAge 4db1d0) keeps an independent pet out of the 0-5 newborn stage (GetIsNewborn 4db1a0).
   if(!Number.isInteger(value)||value<6||value>100)throw Error('Age / growth must be a whole number from 6 to 100.');
   set(actor,8,value);createNativePetLnzGeometry(actor,world).reload();actor.execution.field3e44=value;
   return kept('cheats.result.age',{name:row.name,value});
  }
  if(action==='stop-pregnancy'){
   if(!row.canStopPregnancy)throw new BrowserCheatRefusal('cheats.refusal.cannotStopPregnancy');
   stopPregnancy(selected);return kept('cheats.result.pregnancyStopped',{name:row.name});
  }
  if(action==='swap-sex'){
   if(!row.canSwapSex)throw new BrowserCheatRefusal('cheats.refusal.cannotSwapSex');
   if(row.pregnant)stopPregnancy(selected);
   clearCourtship(selected,all);info.flag5bbb0=Number(!row.female);info.field5bbb4.flag31=info.flag5bbb0;
   return kept('cheats.result.'+(info.flag5bbb0?'nowFemale':'nowMale')+(row.pregnant?'Stopped':''),{name:row.name});
  }
  if(action==='finish-pregnancy'||action==='speed-up-pregnancy'){
   if(!row.canFinishPregnancy)throw new BrowserCheatRefusal('cheats.refusal.noCompletePregnancy');
   const now=clock(actor);
   if(!Number.isInteger(now)||now< -0x80000000||now>0x7fffffff)throw Error('Pregnancy requires the native signed game clock.');
   if(action==='finish-pregnancy'){info.field5bb98=(now-BROWSER_CHEAT_PREGNANCY_SECONDS)|0;return said('cheats.result.pregnancyDue',{name:row.name});}
   if(!BROWSER_CHEAT_PREGNANCY_STEPS.includes(seconds))throw Error('Choose how far to advance the pregnancy.');
   const elapsed=(now-info.field5bb98)|0;
   if(elapsed<0||elapsed+seconds>=BROWSER_CHEAT_PREGNANCY_SECONDS)throw new BrowserCheatRefusal('cheats.refusal.wouldBeDue');
   info.field5bb98=(info.field5bb98-seconds)|0;
   const left=BROWSER_CHEAT_PREGNANCY_SECONDS-elapsed-seconds;
   return kept('cheats.result.pregnancyLeft',{name:row.name,hours:Math.floor(left/3600),minutes:Math.floor(left%3600/60)});
  }
  throw Error('Unknown pet cheat action.');
 }
 return{snapshot,apply,live,stored:neglect.stored,owned:neglect.owned,remove:neglect.remove,unload:neglect.unload,rescan:neglect.rescan}; //owned, remove: File > Local Files' Petz folder (browser-local-files-pets.js); live: the pets out, for Tools > Breed (browser-breed-tool.js)
}
