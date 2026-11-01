import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetSocialPair} from './native-pet-social-pair.js';
import {createNativePersonalityPairWriting} from './native-personality-pair-writing.js';
import {nativeGenomeValueAt} from './native-genome-startup.js';
import {BEHAVIOR_TRAIT_NAMES} from './goal-selection.js';

// Biorhythms in the saved channel order (save-formats.md); age (8) is Set age.
export const BROWSER_CHEAT_NEEDS=Object.freeze(['Energy','Fullness','Fatness','Sickness','Catnip effect','Fleas','Breeding drive','Neglect']);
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
const stageName=(i,species)=>['Newborn','Infant',species==='dog'?'Puppy':species==='cat'?'Kitten':'Juvenile','Adult'][i];

// Deliberate player cheats. Preserve native owners and save format: Trait+10
// (45b590) changes needs/growth, 57da00 rebuilds growth geometry, and 57eb30
// tests the existing pregnancy timestamp. Delivery remains in the normal loop.
// Pair cheats call the original bodies: PetSprite::Mate 57f1b0 (conception and
// its own durable save, through drive) and the writes of the courtship stage
// in ModifyCourtshipStage 52a630.
export function createBrowserCheatPets(world,{pets,manager,drive=null}){
 const nil=x=>x===null||x===0,traits=createNativePetBiorhythmUpdate(world),mating=createNativePetMating(world);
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
   const complete=pregnant&&!!info.flag5bbb0&&Number.isInteger(info.field5bb8c)&&info.field5bb8c>=1&&info.field5bb8c<=4&&!nil(info.field5bb94)&&Array.from({length:info.field5bb8c},(_,i)=>info['field'+(0x5bba0+i*4).toString(16)]).every(x=>!nil(x));
   const table=s.field0,dog=(Number(mating.child(actor,table,0x18))&255)!==0,cat=(Number(mating.child(actor,table,0x14))&255)!==0,raw=attitudes(info),scores=games(info);
   const row={id:`${heap.token(actor)}:${heap.token(info)}:${id}`,name:text(descriptor.field2),age:values[8].field4,ageMin:0,ageMax:100,dependent,pregnant,canSetAge:!dependent&&!pregnant,canFinishPregnancy:!dependent&&complete&&s.field4bd0===0,
    species:dog?'dog':cat?'cat':null,female:!!info.flag5bbb0,spayed:!!info.flag5bbb1,adult:values[8].field4>=30,raisingLitter:((s.field4900<<16)>>16)!==-1,certificate:!!info.flag5bc80,
    needs:BROWSER_CHEAT_NEEDS.map((_,i)=>values[i].field4),
    personality:raw?BEHAVIOR_TRAIT_NAMES.map((name,i)=>{const v=nativeGenomeValueAt(raw,32,i);return{name,value:v.field4,categorical:v.flag12!==0};}):[],
    miniGames:BROWSER_CHEAT_MINI_GAMES.map((name,i)=>({name,wins:scores.getInt32(i*8,true),played:scores.getInt32(i*8+4,true)}))};
   // Grow up: the later stages; a dependent youngster only up to independence.
   const stage=BROWSER_CHEAT_GROWTH_STAGES.findLastIndex(age=>row.age>=age);row.stage=stageName(stage,row.species);
   row.growUp=BROWSER_CHEAT_GROWTH_STAGES.map((value,i)=>({value,stage:stageName(i,row.species)})).filter((t,i)=>i>stage&&(!dependent||t.value<=12));
   if(dependent){const mother=descriptors.find(r=>(r.field0&65535)===(s.field4902&65535));if(mother)row.mother=text(mother.field2);}
   if(row.canFinishPregnancy){const elapsed=(clock(actor)-info.field5bb98)|0;row.pregnancy={elapsedSeconds:elapsed,dueSeconds:BROWSER_CHEAT_PREGNANCY_SECONDS};}
   result.push({actor,info,values,row});
  }
  return result;
 }
 function snapshot(){return live().map(x=>x.row);}
 const set=(actor,index,amount)=>{const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[index];traits.traitVirtual(trait,trait.field0,0x10,amount);};
 const whole=(value,min,max,label)=>{if(!Number.isInteger(value)||value<min||value>max)throw Error(`${label} must be a whole number from ${min} to ${max}.`);return value;};
 const keep=' Use Save pets to keep the change.';
 // The checks of 57f1b0 (and the courtship gates of 52a630 that make a pair
 // eligible) as explicit refusals, so a cheat cannot write state the original
 // never reaches.
 function couple(a,b,purpose){
  if(!b)throw Error('Choose a partner that is currently out in the game.');
  if(a.actor===b.actor)throw Error('Choose two different pets.');
  for(const x of [a,b])if(x.row.dependent||!x.row.adult)throw Error(`${x.row.name} is not an adult (age / growth 30 or more).`);
  if(!a.row.species||a.row.species!==b.row.species||mating.child(a.actor,a.actor.execution.field0,0x18c,1)!==mating.child(b.actor,b.actor.execution.field0,0x18c,1))throw Error('Both pets must be cats or both dogs.');
  if(a.row.female===b.row.female)throw Error(`${purpose} needs a female and a male.`);
  for(const x of [a,b])if(x.row.spayed)throw Error(`${x.row.name} is spayed or neutered.`);
  const mother=a.row.female?a:b;return{mother,father:mother===a?b:a};
 }
 function love(a,b){
  const pair=couple(a,b,'Love'),target=createNativePetGoalTargetInfo(world),social=createNativePetSocialPair(world),writer=createNativePersonalityPairWriting(world);
  const guid=x=>nativeRuntimeMemoryFor(x).bytes(x,0x39b4,16);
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
 async function makePregnant(a,b){
  const {mother,father}=couple(a,b,'A pregnancy');
  if(mother.row.pregnant)throw Error(`${mother.row.name} is already pregnant.`);
  if(mother.row.raisingLitter)throw Error(`${mother.row.name} is still raising a litter.`);
  if(typeof drive!=='function')throw Error('A pregnancy needs the game\'s pet storage, which is not available.');
  // 57f1b0 writes the pregnancy and saves the mother itself, as natural mating does.
  const saved=await drive(mating.mate(a.actor,b.actor));
  if(!(Number(saved)&255))throw Error(nil(mother.info.field5bb90)?`${mother.row.name} could not be made pregnant; her pregnancy could not be saved.`:'The pregnancy was not created.');
  return `${mother.row.name} is now pregnant by ${father.row.name} with ${mother.info.field5bb8c} unborn. The pregnancy has been saved.`;
 }
 function apply({action,petId,partnerId,value,need,trait,game,wins,played,seconds}={}){
  const all=live(),selected=all.find(x=>x.row.id===petId);
  if(!selected)throw Error('Choose a pet that is currently out in the game.');
  const {actor,info,row}=selected;
  if(action==='love'||action==='make-pregnant'){const partner=all.find(x=>x.row.id===partnerId);return action==='love'?love(selected,partner):makePregnant(selected,partner);}
  if(action==='satisfy-needs'){
   // Native LoadBiorhythms57db10 establishes these refreshed channels; do not
   // overwrite fatness2, fleas5, neglect7 or growth8.
   for(const[index,amount]of [[0,100],[1,50],[3,0],[4,0],[6,0]])set(actor,index,amount);
   return `${row.name}'s needs have been refreshed.${keep}`;
  }
  // Sickness is biorhythm 3: the cure branch of 502430 (MSCK) sets it to 0.
  if(action==='heal'){set(actor,3,0);return `${row.name}'s sickness has been cleared.${keep}`;}
  if(action==='set-need'){
   whole(need,0,BROWSER_CHEAT_NEEDS.length-1,'The need');whole(value,0,100,BROWSER_CHEAT_NEEDS[need]);
   set(actor,need,value);return `${row.name}'s ${BROWSER_CHEAT_NEEDS[need].toLowerCase()} is now ${value}.${keep}`;
  }
  if(action==='set-trait'){
   whole(trait,0,21,'The trait');const raw=attitudes(info);if(!raw)throw Error(`${row.name} has no personality record.`);
   const v=nativeGenomeValueAt(raw,32,trait);if(v.flag12!==0)throw Error(`${BEHAVIOR_TRAIT_NAMES[trait]} is a category, not a 0–100 value.`);
   v.field4=whole(value,0,100,BEHAVIOR_TRAIT_NAMES[trait]);return `${row.name}'s ${BEHAVIOR_TRAIT_NAMES[trait]} is now ${value}.${keep}`;
  }
  // DoSpayPetDialog 40dbf0 refuses a pregnant (+5bb90) or spayed (+5bbb1) pet,
  // then sets +5bbb1. The original has no way back; reversing it is a cheat.
  if(action==='spay'){
   if(row.pregnant)throw Error(`${row.name} is pregnant and cannot be spayed.`);if(row.spayed)throw Error(`${row.name} is already ${row.female?'spayed':'neutered'}.`);
   info.flag5bbb1=1;return `${row.name} is now ${row.female?'spayed':'neutered'}.${keep}`;
  }
  if(action==='unspay'){if(!row.spayed)throw Error(`${row.name} is not ${row.female?'spayed':'neutered'}.`);info.flag5bbb1=0;return `${row.name} can have a litter again.${keep}`;}
  // PetSprite::RunUpdate 4d2eaa sets +5bc80 when it awards the certificate,
  // and never awards it again while the flag is set.
  if(action==='award-certificate'){if(row.certificate)throw Error(`${row.name} already has the Happy Pet Certificate.`);info.flag5bc80=1;return `${row.name} now has the Happy Pet Certificate.${keep}`;}
  if(action==='revoke-certificate'){if(!row.certificate)throw Error(`${row.name} has no Happy Pet Certificate.`);info.flag5bc80=0;return `${row.name}'s Happy Pet Certificate has been removed; the game awards it again when it is earned.${keep}`;}
  if(action==='set-mini-game'){
   whole(game,0,BROWSER_CHEAT_MINI_GAMES.length-1,'The game');whole(played,0,9999,'Games played');whole(wins,0,played,'Wins');
   const scores=games(info);scores.setInt32(game*8,wins,true);scores.setInt32(game*8+4,played,true);
   return `${row.name}'s ${BROWSER_CHEAT_MINI_GAMES[game]} results are now ${wins} / ${played}.${keep}`;
  }
  // Grow up writes growth through the trait setter, as the launch-day aging of
  // LoadAdoptedPets (4d93d0, +3 or +6 a new day) does. HandleBiorhythms 51e410
  // sees the new value on the pet's next update and rebuilds its geometry
  // (+8f0, 57da00). A dependent child at the Juvenile age is made independent
  // by the game itself (4d1590, notice 0x864, command 411770, dialog 186 and
  // its own save) when its mother is next restored with her family.
  if(action==='grow-up'){
   if(!row.growUp.length)throw Error(row.dependent?`${row.name} is already old enough to grow up; the game makes it independent when its family next comes out (Save pets, reload the page and take its mother out of the Case).`:`${row.name} is already an adult.`);
   const target=row.growUp.find(t=>t.value===value);if(!target)throw Error(`Choose a later age stage for ${row.name}.`);
   set(actor,8,value);
   if(row.dependent&&value>=12)return `${row.name} is now old enough to be independent (growth ${value}). The game makes it independent when ${row.mother??'its mother'}'s family next comes out: use Save pets, reload the page and take ${row.mother??'its mother'} out of the Case if she is not already out; the Growing Up message then appears.`;
   return `${row.name} is now ${/^[AIE]/.test(target.stage)?'an':'a'} ${target.stage.toLowerCase()} (growth ${value}); the game updates its size on its next update.${keep}`;
  }
  if(action==='set-age'){
   if(!row.canSetAge)throw Error(row.dependent?`Set age cannot be changed for a dependent youngster: it cannot run the game's growing up. Use Grow up for ${row.name}.`:'Growth cannot be changed for a pregnant pet.');
   if(!Number.isInteger(value)||value<0||value>100)throw Error('Age / growth must be a whole number from 0 to 100.');
   set(actor,8,value);createNativePetLnzGeometry(actor,world).reload();actor.execution.field3e44=value;
   return `${row.name}'s age / growth is now ${value}.${keep}`;
  }
  if(action==='finish-pregnancy'||action==='speed-up-pregnancy'){
   if(!row.canFinishPregnancy)throw Error('Choose a pregnant pet with a complete unborn litter that is not already being delivered.');
   const now=clock(actor);
   if(!Number.isInteger(now)||now< -0x80000000||now>0x7fffffff)throw Error('Pregnancy requires the native signed game clock.');
   if(action==='finish-pregnancy'){info.field5bb98=(now-BROWSER_CHEAT_PREGNANCY_SECONDS)|0;return `${row.name}'s existing pregnancy is now due. Resume the game outside the Nursery to begin the normal delivery.`;}
   if(!BROWSER_CHEAT_PREGNANCY_STEPS.includes(seconds))throw Error('Choose how far to advance the pregnancy.');
   const elapsed=(now-info.field5bb98)|0;
   if(elapsed<0||elapsed+seconds>=BROWSER_CHEAT_PREGNANCY_SECONDS)throw Error('That would make the pregnancy due. Use Finish current pregnancy instead.');
   info.field5bb98=(info.field5bb98-seconds)|0;
   const left=BROWSER_CHEAT_PREGNANCY_SECONDS-elapsed-seconds;
   return `${row.name}'s pregnancy is ${Math.floor(left/3600)} h ${Math.floor(left%3600/60)} min from due.${keep}`;
  }
  throw Error('Unknown pet cheat action.');
 }
 return{snapshot,apply};
}
