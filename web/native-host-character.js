import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows,nativeLoadInfoStorage,createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
// DownloadArea::CreateHostCharacter 4b0e20..4b12a1 (Area +134), shared by every
// scene whose MakeHostCharacter (+138) calls it. Arguments: the scene's art
// folder, then for the dog and the cat a breed class id, LnZ, banner-event
// file, data-file key (unused here) and the +464 mix flag.
//
// Test hook (documented in testing.md, "Scene host characters"): when
// world.acceptNativeHostCharacterRolls is true, the two CRT draws are still
// made but each is accepted as if it were at least 85. Nothing else changes.
// Temporary port safeguard (documented in game-runtime.md, "Scene host characters"):
// the Back Yard asks for the Fantasy Castle's pig and bunny (0x3fc/0x3fd). Pig.dog and
// Bunny.cat register their own goals, plans and state when they initialize, and the port
// does not build those behaviours yet, so CreateHostCharacter stops after the species
// draw and answers null for them. Set this to true when pigs and bunnies are built.
export const NATIVE_PIG_BUNNY_HOSTS_LOADABLE=false;
export function createNativeHostCharacter(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native host character requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native host character requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,shell=()=>call('getShlGlobals'),draw=()=>(call('nextRandom')>>2)%100;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const text=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));};
 const put=(destination,value)=>{const b=Uint8Array.from(value+'\0',c=>c.charCodeAt(0));if(b.length>destination.length)throw Error('Native host character requires bounded strcpy.');destination.set(b);};
 // GetBreedClassLoadInfo 4bb900: the first s_DownloadedPetz row whose class id (+0 WORD) matches.
 function breedLoadInfo(id){const rows=nativeLoadInfoRows(world.global66a598),count=world.global66a59c;for(let i=0;i<count;i++){const row=rows[i];if(((row.field0<<16)>>16)===((id<<16)>>16))return row;}
  throw Error(`Native host character requires installed breed class ${id} (GetBreedClassLoadInfo 4bb900 error 4).`);}
 // 41b990 with PetzMatch 5a76e0 on the current Area (66a820).
 function petCount(h,v){const vector=v.record(0x430,12),frames=createNativeWorldFrameOutput(world);vector.field0=null;vector.field4=0;vector.field8=0;
  vector.field0=call('allocateNativePetConstruction',0);const predicate=frames.constructPredicate({},0);predicate.field0={address:0x5a76e0};
  let count;try{count=createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0);}finally{frames.destroyPredicate(predicate);}
  if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);vector.field0=null;return count;}
 function create(area,folder,dogId,dogLnz,dogBanner,_dogKey,dogMix,catId,catLnz,catBanner,_catKey,catMix){
  const h=nativeRuntimeMemoryFor(area),bytes=call('getNativeHostCharacterStackBytes',area,0x660);if(!(bytes instanceof Uint8Array)||bytes.length!==0x660)throw Error('Native host character requires exact automatic bytes.');
  const raw=h.registerStackStorage(bytes);
  try{const v=createNativeHeapRecordViews(h,h.owner(raw)),info=nativeLoadInfoStorage(h.bytes(raw,0,0x430));createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),-1,null);
   const lnz=h.bytes(raw,0x440,0x100),banner=h.bytes(raw,0x540,0x100);put(lnz,folder);put(banner,folder);
   if(shell().flag3f0&255){h.releaseStackStorage(raw);return null;} //General Options "No Host Characters in Scene"
   const count=petCount(h,v);if(count>0&&count>2){h.releaseStackStorage(raw);return null;}
   const accept=r=>r>=85||world.acceptNativeHostCharacterRolls===true;
   if(!accept(draw())||!accept(draw())){h.releaseStackStorage(raw);return null;}
   const mode=shell().field278,dog=mode===1||(mode===2&&draw()<50);
   const [id,file,events,mix]=dog?[dogId,dogLnz,dogBanner,dogMix]:[catId,catLnz,catBanner,catMix];
   if(!NATIVE_PIG_BUNNY_HOSTS_LOADABLE&&(((id<<16)>>16)===0x3fc||((id<<16)>>16)===0x3fd)){world.nativePigBunnyHostSkipped=(world.nativePigBunnyHostSkipped|0)+1;h.releaseStackStorage(raw);return null;}
   copyNativeLoadInfoBytes(info,breedLoadInfo(id),0x430);put(lnz,text(lnz)+file);put(banner,text(banner)+events);
   info.field0=call('mapNativeLoadInfoId',3000); //GetNewSessionID(3000)
   if(world.initializeNativeSavedGuid46cfa0===undefined)createNativeSavedGuid(world).initialize(h.bytes(raw,0x320,16));else call('initializeNativeSavedGuid46cfa0',h.bytes(raw,0x320,16));
   const loaded=world.loadNativeHostCharacterPet===undefined?createNativeDownloadLoading(world,h).load(0,info.field202,0):call('loadNativeHostCharacterPet',0,info.field202,0);
   const pet=nil(loaded)?null:known(loaded.execution?.field0)?loaded:call('castNativeHostCharacterPet',loaded); //__RTDynamicCast XDownload -> PetSprite
   if(!nil(pet)){const s=pet.execution,trait=()=>nativePetzInfoTraits(s.field4b64.field9b0.field0)[8],biorhythm=createNativePetBiorhythmUpdate(world);
    biorhythm.traitVirtual(trait(),trait().field0,0x10,100);
    s.field3e10=0;s.flag3e14=1;call('initializeNativeBreedVariant',pet,info,text(lnz),1,Number(mix)&255); //+464
    createNativeBannerLoading(world).loadNativeDownloadAreaBanner(area,area.fieldc18,area.fieldc18.field0,text(banner),h.bytes(pet,0x3650,12)); //Area +c18 +8 into pet +3650
    if(!nil(s.field3d50))createNativePetEndFloorPlay(world).enable(s.field3d50,0,pet); //GoalManager +2c(0)
    s.flag3e0c=0;s.flag32a0=0;s.field39a8|=0x200;s.flag490f=1;
    const fudgers=createNativeFudgerControls(pet,world);s.flage4c=1;fudgers.setFudgerNow(0xe18,0);s.flagf04=1;fudgers.setFudgerNow(0xed0,0);
    biorhythm.traitVirtual(trait(),trait().field0,0x10,100);
    if(((dogId<<16)>>16)!==0x3fc&&((catId<<16)>>16)!==0x3fd)createNativeSceneMembership(world).addToCurrent(world.global66a810,pet,-1); //Oberon::MoveAlpoToHere
    createNativePetRestoredAdmission(world).invoke(pet,s.field0,0x91c); //SwitchToNewEnvironment
    if(!nil(s.field3d50)&&!(s.field3d50.flag20&255))s.field3d50.flag20=1;
    // The arrival banner: a random loaded event (idiv by the +3654 count) copied into s_BEvent 647d28.
    const total=s.field3654;if(total===0)throw Error('Native host character integer divide by zero.');
    const index=((call('nextRandom')>>2)%total)|0,from=h.bytes(s.field3650,Math.imul(index,576),576),to=h.bytes(world.global647d28,0,576);for(let i=0;i<576;i+=4)to.set(from.subarray(i,i+4),i);
    const app=call('getNativeApplicationGlobals');if(!nil(app.field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);
   }
   h.releaseStackStorage(raw);return pet;
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 return{create,breedLoadInfo};
}
