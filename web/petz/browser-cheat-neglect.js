import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';
import {createNativeRunawayPetCommand} from './native-runaway-pet-command.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeAdoptedPetsDirectoryUpdate} from './native-adopted-pets-directory-update.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetzProfile} from './native-petz-profile.js';
import {removeNativeRosterPetTask} from './native-pet-removal.js';
import {BrowserCheatRefusal,browserCheatSaid} from './browser-cheat-options.js';

// File Manager and Pet Manager neglect actions, for a pet out in the game or
// put away in the Case. What the game does, which these drive:
// - PetzInfo::GetIsRunaway (4db3b0): a pet runs away once neglect (biorhythm
//   7) reaches its own limit (PetzInfo +28, 80..100 from InitNewPetSprite
//   57e7d0), unless +5bc6c is 2 (re-adopted twice, DoReAdoptPet 40a220). A
//   dependent newborn (+5bbb2) or a mother of one (+5bc10) never does: the
//   check halves her neglect instead.
// - The check runs when the player takes a pet out of the Case
//   (ThisPetIsStillHere 415900, native-runaway-pet-command.js): the Runaway
//   Petz dialog (180), then the file moves to RunAway Petz and the roster rows
//   are erased. A pet out in a room never leaves; it has to be put away first.
// - Neglect grows at launch (4d982f, native-pet-registry-normalization.js)
//   from the play (+30/+34) and feeding (+38/+3c) times. The two neglect
//   protection options only discount time there, so they never stop these.
// Neglect sets neglect to the pet's limit, puts a pet that is out away as the
// game does (Pet +6c(1), then the scene changes save it, 4d0220; a pet already
// in the Case is saved, as the next save would), then takes it out of the Case
// through 415900: the player sees the original dialog and the pet ends in
// RunAway Petz as a naturally neglected pet does. File > Local Files' Petz folder
// deletes a pet with remove (browser-local-files-pets.js): a pet that is out is
// put away the same way, then removed for good (native-pet-removal.js); owned
// lists the pets it may choose from, out or in the Case, by roster id.
// Reset neglect gives a pet the state of one just played with and fed: neglect
// 0 (a new pet's, LoadPetBiorhythms 57db10), both care times now, as
// GotPlayedWith 520630 and PetJustAteSomething 4fe890 write them, and no
// runaway date (+5bc70); the pet is saved. Restore takes a pet file from
// RunAway Petz (415900's move) or Returned Petz (the Petz Profile's Return,
// 40def0, which only moves the file and erases the roster rows) back to Adopted
// Petz, lets the game load it as it loads any pet file found there
// (DirSpyTask::UpdateAdoptedPets 41c510, watcher held as Import From does),
// resets its neglect (its care times are old) and saves it: it is a pet in the
// Case again. A file whose pet is in the roster again (same GUID) is not offered.
// What they did and why they did not are sentences of the catalog (browser-cheat-options.js: cheats.result.*,
// cheats.refusal.*); a pet's name is a value of the sentence, as the game has it.
export const BROWSER_CHEAT_NEGLECT_ACTIONS=Object.freeze(['neglect-pet','reset-neglect','restore-pet']);
const nil=x=>x===null||x===0||x===undefined;
const latin=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));};
const ansi=text=>Uint8Array.from(text+'\0',c=>c.charCodeAt(0)&255);
const state=info=>{const b=nativeRuntimeMemoryFor(info).bytes(info,0x5bc6c,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
// Which of the two a pet allows (the rules above, and the Profile's Return's for removal).
export const browserCheatRemovable=info=>!info.flag5bbb2&&nil(info.field5bc10);
export const browserCheatLeave=info=>{const canDelete=browserCheatRemovable(info);return{canDelete,canNeglect:canDelete&&state(info)!==2};};
export function createBrowserCheatNeglect(world,{live,drive}){
 const traits=createNativePetBiorhythmUpdate(world),heap=x=>nativeRuntimeMemoryFor(x);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Neglect cheats require ${n}.`);return world[n](...a);};
 const count=()=>world.global66aa04|0,descriptor=i=>nativeLoadInfoRows(world.global66aa00)[i],infoAt=i=>heap(world.global66aa10).readPointer(world.global66aa10,i*16+12),idAt=i=>descriptor(i).field0&65535;
 const indexOf=id=>{for(let i=0;i<count();i++)if(idAt(i)===id)return i;return -1;};
 const sceneIds=()=>{const ids=new Set(),scene=world.global66a85c;for(let i=0;i<(world.global66a860|0);i++){const pet=heap(scene).readPointer(scene,i*4);if(!nil(pet))ids.add(pet.execution.field3694&65535);}return ids;};
 const root=()=>{const p=world.getShlGlobals().field38;return latin(heap(p)?.bytes(p)??p);};
 const neglect=info=>nativePetzInfoTraits(info.field9b0.field0)[7];
 const setNeglect=(info,value)=>{const trait=neglect(info);traits.traitVirtual(trait,trait.field0,0x10,value);return traits.traitVirtual(trait,trait.field0,0xc);};
 // The pets in the Case: roster rows that are not out (the Profile's Return test, scene vector 66a85c).
 function away(){const out=new Set(live().map(x=>x.actor.execution.field3694&65535)),scene=sceneIds(),rows=[];
  for(let i=0;i<count();i++){const id=idAt(i);if(out.has(id)||scene.has(id))continue;const info=infoAt(i);rows.push({index:i,info,row:{id:`case:${heap(info).token(info)}:${id}`,name:latin(descriptor(i).field2),away:true,female:!!info.flag5bbb0,dependent:!!info.flag5bbb2,...browserCheatLeave(info)}});}
  return rows;
 }
 // The pets that left: the files in RunAway Petz and Returned Petz, by name and kind.
 const FOLDERS={runaway:'RunAway Petz',returned:'Returned Petz'};
 function guid(path){const f=call('fopen',ansi(path),ansi('rb'));if(nil(f))return null;try{const header=new Uint8Array(0x330);return call('fread',header,1,0x330,f)===0x330?header.subarray(0x320):null;}finally{call('fclose',f);}}
 function left(){
  const out=new Uint8Array(320),view=new DataView(out.buffer),rows=[],roster=Array.from({length:count()},(_,i)=>descriptor(i).field320);
  for(const [kind,folder]of Object.entries(FOLDERS)){const handle=call('findFirstFileA',`${root()}\\${folder}\\*.pet`,out);if(handle===-1)continue;
   do{if(!(view.getUint32(0,true)&16)){const file=latin(out.subarray(44,304)),id=guid(`${root()}\\${folder}\\${file}`);if(!id||!roster.some(g=>id.every((b,k)=>b===g[k])))rows.push({id:`${kind}:${file}`,name:file.replace(/\.pet$/i,''),folder,file});}}while(call('findNextFileA',handle,out));call('findClose',handle);}
  return rows;
 }
 const stored=()=>({awayPets:away().map(x=>x.row)});
 function target(petId){
  const x=live().find(x=>x.row.id===petId);if(x)return{actor:x.actor,info:x.info,name:x.row.name,id:x.actor.execution.field3694&65535};
  const y=away().find(y=>y.row.id===petId);return y?{actor:null,info:y.info,name:y.row.name,id:idAt(y.index)}:null;
 }
 const save=t=>drive(createNativePetSaveCoordinator(world).save(descriptor(indexOf(t.id)),t.info,1));
 // Pet +6c(1), as Area::HidePetz (4af5f0) puts pets away; the scene changes (4ce070) delete the sprite and save the pet (4d0220).
 async function putAway(t){
  createNativeActorRemoval(world).invoke(t.actor,t.actor.execution.field0,0x6c,1);
  await drive(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(world.global66a810));
  return !live().some(x=>(x.actor.execution.field3694&65535)===t.id)&&!sceneIds().has(t.id);
 }
 function reset(info){
  setNeglect(info,0);const now=world.nextUnixTime(null);for(const key of ['field30','field34','field38','field3c'])info[key]=now;heap(info).bytes(info,0x5bc70,16).fill(0);
 }
 async function restore(value){
  const row=left().find(r=>r.id===value);if(!row)throw new BrowserCheatRefusal('cheats.refusal.leftPetGone');
  const before=new Set(Array.from({length:count()},(_,i)=>idAt(i)));
  const moved=await drive((function*(){
   let target=`${root()}\\Adopted Petz\\${row.name}.pet`;for(let n=2;;n++){const f=call('fopen',ansi(target),ansi('rb'));if(nil(f))break;call('fclose',f);target=`${root()}\\Adopted Petz\\${row.name}${n}.pet`;}
   const monitor=world.global6597e4;if(!nil(monitor)){monitor.flag14=1;call('resetEvent',monitor.field0);}
   try{if(!Number(yield* resolveNativeTaskResultTask(call('moveNativePetFileTask',ansi(`${root()}\\${row.folder}\\${row.file}`),ansi(target)))))return false;
    yield* resolveNativeTaskResultTask(world.updateNativeAdoptedPets41c510===undefined?createNativeAdoptedPetsDirectoryUpdate(world).updateTask(world.global6597e4,'\\Adopted Petz'):call('updateNativeAdoptedPets41c510',world.global6597e4,'\\Adopted Petz'));
    call('getNativeApplicationGlobals').flag168=0;} //as File > Import From does after its rescan (404c05): the player asked for this pet, so no "Petz changed" warning
   finally{const after=world.global6597e4;if(!nil(after)){after.flag15=1;call('setEvent',after.field0);after.flag14=0;}}
   return true;
  })());
  if(!moved)throw new BrowserCheatRefusal('cheats.refusal.restoreNotMoved',{name:row.name});
  let index=-1;for(let i=0;i<count();i++)if(!before.has(idAt(i))){index=i;break;}
  if(index<0)throw new BrowserCheatRefusal('cheats.refusal.restoreNotLoaded',{name:row.name});
  // Its saved id (LoadInfo +0) is free in the roster (the rescan sees to that), but a pet in the
  // scene (a walk-in stray, an Adoption Center slot pet) may hold it since; then it takes a free
  // one, as the launch's re-ID does (4d982f), and the save below writes it.
  const scene=sceneIds();if(scene.has(idAt(index))){const taken=new Set([...Array.from({length:count()},(_,i)=>idAt(i)),...scene]);let free=3000;while(taken.has(free))free++;if(free>3999)throw new BrowserCheatRefusal('cheats.refusal.noFreeId');descriptor(index).field0=free;}
  const t={info:infoAt(index),id:idAt(index),name:latin(descriptor(index).field2)};reset(t.info);
  if(!await save(t))throw new BrowserCheatRefusal('cheats.refusal.restoreNotSaved',{name:t.name});
  return {name:t.name,...browserCheatSaid('message','cheats.result.restored',{name:t.name})};
 }
 async function apply(action,petId){
  if(typeof drive!=='function')throw new BrowserCheatRefusal('cheats.refusal.neglectNoStorage');
  if(action==='restore-pet')return restore(petId);
  const t=target(petId);if(!t)throw new BrowserCheatRefusal('cheats.refusal.notOwned');
  if(action==='reset-neglect'){reset(t.info);if(!await save(t))throw new BrowserCheatRefusal('cheats.refusal.resetNotSaved',{name:t.name});return browserCheatSaid('message','cheats.result.neglectReset',{name:t.name});}
  if(!nil(world.getShlGlobals().field550))throw new BrowserCheatRefusal('cheats.refusal.windowOpen');
  const leave=browserCheatLeave(t.info);
  if(!leave.canDelete)throw new BrowserCheatRefusal(t.info.flag5bbb2?'cheats.refusal.neglectNewborn':'cheats.refusal.neglectMother',{name:t.name});
  if(!leave.canNeglect)throw new BrowserCheatRefusal('cheats.refusal.neglectReadopted',{name:t.name});
  if(setNeglect(t.info,t.info.field28)<t.info.field28)throw new BrowserCheatRefusal('cheats.refusal.neglectLimit',{name:t.name});
  if(t.actor){if(!await putAway(t))throw new BrowserCheatRefusal('cheats.refusal.notPutAway',{name:t.name});}else if(!await save(t))throw new BrowserCheatRefusal('cheats.refusal.notSaved',{name:t.name});
  await drive(createNativeRunawayPetCommand(world).checkTask(t.id));
  if(indexOf(t.id)>=0)throw new BrowserCheatRefusal('cheats.refusal.didNotRunAway',{name:t.name});
  return browserCheatSaid('message','cheats.result.ranAway',{name:t.name});
 }
 // The player's pets by roster id, out in the game or in the Case.
 const owned=()=>[
  ...live().map(({actor,row})=>({id:actor.execution.field3694&65535,out:true,petId:row.id,canNeglect:row.canNeglect})),
  ...away().map(({index,row})=>({id:idAt(index),out:false,petId:row.id,canNeglect:row.canNeglect})),
 ];
 // A pet removed for good. Refusals are codes: window (a game window is open), newborn, mother (the Profile's Return's
 // rules), missing (not the player's pet now), put-away, failed.
 async function remove(id){
  if(typeof drive!=='function')return{ok:false,code:'failed'};
  const x=live().find(x=>(x.actor.execution.field3694&65535)===id),y=x?null:away().find(y=>idAt(y.index)===id);
  const t=x?{actor:x.actor,info:x.info,name:x.row.name,id}:y?{actor:null,info:y.info,name:y.row.name,id}:null;if(!t)return{ok:false,code:'missing'};
  if(!nil(world.getShlGlobals().field550))return{ok:false,code:'window'};
  if(!browserCheatLeave(t.info).canDelete)return{ok:false,code:t.info.flag5bbb2?'newborn':'mother'};
  if(t.actor&&!await putAway(t))return{ok:false,code:'put-away'};
  if(!await drive(removeNativeRosterPetTask(world,indexOf(t.id)))||indexOf(t.id)>=0)return{ok:false,code:'failed'};
  return{ok:true,name:t.name};
 }
 // Save every affected pet before releasing any roster references. This
 // deliberately bypasses Return's file move and Delete's storage intent.
 async function unload(ids){
  const active=live(),targets=[];
  for(const id of ids){
   const index=indexOf(id);
   if(index<0)return{ok:false,code:'busy'};
   const info=infoAt(index);
   if(!browserCheatRemovable(info))return{ok:false,code:info.flag5bbb2?'pet-newborn':'pet-mother'};
   const actor=active.find(x=>(x.actor.execution.field3694&65535)===id)?.actor;
   if(!actor&&sceneIds().has(id))return{ok:false,code:'busy'};
   targets.push({actor,info,id});
  }
  for(const t of targets){
   if(t.actor&&!await putAway(t))return{ok:false,code:'pet-put-away'};
   if(!await save(t))return{ok:false,code:'pet-store'};
  }
  const profile=createNativePetzProfile(world);
  for(const i of ids.map(indexOf).sort((a,b)=>b-a))profile.unload(i);
  if(!nil(world.global66ab54))profile.reindexCase(world.global66ab54);
  return{ok:true};
 }
 async function rescan(){
  // An explicit scan must not consume the monitor's skip-next-notice flag.
  await drive(createNativeAdoptedPetsDirectoryUpdate(world).updateTask(null,'\\Adopted Petz'));
  call('getNativeApplicationGlobals').flag168=0;
  if(!nil(world.global66ab54))createNativePetzProfile(world).reindexCase(world.global66ab54);
 }
 return{stored,apply,owned,remove,unload,rescan};
}
