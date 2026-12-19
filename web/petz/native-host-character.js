import {nativeRoomHostAllowed} from './native-room-host-policy.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows,nativeLoadInfoStorage,createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativePigsBunniesOn} from './native-pigs-bunnies.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeRoomHostList,markNativeRoomHostKind,nativeRoomHostKind,nativeRoomHostLimit,nativeRoomHosts} from './native-room-host-list.js';
// DownloadArea::CreateHostCharacter 4b0e20..4b12a1 (Area +134), shared by every
// scene whose MakeHostCharacter (+138) calls it. Arguments: the scene's art
// folder, then for the dog and the cat a breed class id, LnZ, banner-event
// file, data-file key (unused here) and the +464 mix flag.
//
// Test hook (documented in petz/world/hosts.md, "Scene host characters"): when
// world.acceptNativeHostCharacterRolls is true, the two CRT draws are still
// made but each is accepted as if it were at least 85. Nothing else changes.
// Call in Hosts Options (browser-cheat-hosts.js) sets world.nativeHostCharacterCall to {species: 'dog'|'cat'}
// around the room's MakeHostCharacter: the draws are made as always, both are accepted and the called species
// replaces the drawn one.
// Most hosts at once above 1 (native-room-host-list.js): the more-than-two-pets rule counts the player's pets only
// (not the hosts already here), a second host is the other kind (the species draw is still made; none comes when that
// kind is here too or the game has no such animal), and its arrival banner waits while the mailbox still holds one.
// world.nativeHostsWithManyPets (port option, off by default) drops the more-than-two-pets rule at any limit.
// Local Files' Hosts boxes (port addition, native-content-switch.js): a host the player switched off is not made. Every
// draw is still made; the room's other host comes in its place when that one is on, is not here and is an animal this
// game has, and none comes otherwise. A called host that is off does not come.
// The Back Yard asks for the Fantasy Castle's pig and bunny (0x3fc/0x3fd), and the original
// skips MoveAlpoToHere for those ids, so its host is never put in a scene. A room policy
// allowing the existing visitors admits them independently of adoptable special breeds.
// Legacy callers without a room policy retain the pigs-and-bunnies switch behavior.
// Port addition (docs petz/world/hosts.md): the Back Yard's pig or bunny gets its look the way a pig or bunny on offer
// in the Adoption Center does. Its +464 runs in the looks service's adoption scope, as the center's +468 does
// (native-adoption-pet-insertion.js), so a bunny's drawn LnZ seed becomes one of the center's coats or classic looks
// (native-bunny-looks.js). The scope takes no value from the game's random stream.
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
 function petCount(h,v,playersOnly){const vector=v.record(0x430,12),frames=createNativeWorldFrameOutput(world);vector.field0=null;vector.field4=0;vector.field8=0;
  vector.field0=call('allocateNativePetConstruction',0);const predicate=frames.constructPredicate({},0);predicate.field0={address:0x5a76e0};
  let count;try{count=createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0);}finally{frames.destroyPredicate(predicate);}
  if(playersOnly)for(let i=0,n=count;i<n;i++)if(Number(h.readPointer(vector.field0,i*4).execution.flag3e14)&255)count--;
  if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);vector.field0=null;return count;}
 function create(area,folder,dogId,dogLnz,dogBanner,_dogKey,dogMix,catId,catLnz,catBanner,_catKey,catMix){
  const allowed=nativeRoomHostAllowed(world,area);if(allowed===false)return null;
  const h=nativeRuntimeMemoryFor(area),bytes=call('getNativeHostCharacterStackBytes',area,0x660);if(!(bytes instanceof Uint8Array)||bytes.length!==0x660)throw Error('Native host character requires exact automatic bytes.');
  const raw=h.registerStackStorage(bytes);
  try{const v=createNativeHeapRecordViews(h,h.owner(raw)),info=nativeLoadInfoStorage(h.bytes(raw,0,0x430));createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),-1,null);
   const lnz=h.bytes(raw,0x440,0x100),banner=h.bytes(raw,0x540,0x100);put(lnz,folder);put(banner,folder);
   if(allowed===null&&(shell().flag3f0&255)){h.releaseStackStorage(raw);return null;} //General Options "No Host Characters in Scene"
   const limit=nativeRoomHostLimit(world),here=limit>1?nativeRoomHosts(world).map(nativeRoomHostKind):[];
   const count=petCount(h,v,limit>1);if(count>0&&count>2&&world.nativeHostsWithManyPets!==true){h.releaseStackStorage(raw);return null;}
   const called=world.nativeHostCharacterCall?.species,accept=r=>r>=85||world.acceptNativeHostCharacterRolls===true||called!==undefined;
   if(!accept(draw())||!accept(draw())){h.releaseStackStorage(raw);return null;}
   const mode=shell().field278,drawn=mode===1||(mode===2&&draw()<50);let dog=called===undefined?drawn:called==='dog';
   if(here.length){if(called===undefined&&here.includes(dog?'dog':'cat'))dog=!dog;if(here.includes(dog?'dog':'cat')||(dog?mode===0:mode===1)){h.releaseStackStorage(raw);return null;}}
   const off=isDog=>world.nativeContentSwitch?.has('hostz',isDog?dogLnz:catLnz)===true;
   if(off(dog)){if(called!==undefined||off(!dog)||here.includes(dog?'cat':'dog')||(dog?mode===1:mode===0)){h.releaseStackStorage(raw);return null;}dog=!dog;}
   const [id,file,events,mix]=dog?[dogId,dogLnz,dogBanner,dogMix]:[catId,catLnz,catBanner,catMix];
   copyNativeLoadInfoBytes(info,breedLoadInfo(id),0x430);put(lnz,text(lnz)+file);put(banner,text(banner)+events);
   info.field0=call('mapNativeLoadInfoId',3000); //GetNewSessionID(3000)
   if(world.initializeNativeSavedGuid46cfa0===undefined)createNativeSavedGuid(world).initialize(h.bytes(raw,0x320,16));else call('initializeNativeSavedGuid46cfa0',h.bytes(raw,0x320,16));
   const loaded=world.loadNativeHostCharacterPet===undefined?createNativeDownloadLoading(world,h).load(0,info.field202,0):call('loadNativeHostCharacterPet',0,info.field202,0);
   const pet=nil(loaded)?null:known(loaded.execution?.field0)?loaded:call('castNativeHostCharacterPet',loaded); //__RTDynamicCast XDownload -> PetSprite
   if(!nil(pet)){const s=pet.execution,trait=()=>nativePetzInfoTraits(s.field4b64.field9b0.field0)[8],biorhythm=createNativePetBiorhythmUpdate(world);
    biorhythm.traitVirtual(trait(),trait().field0,0x10,100);
    s.field3e10=0;s.flag3e14=1;markNativeRoomHostKind(pet,dog?'dog':'cat');
    const init=()=>call('initializeNativeBreedVariant',pet,info,text(lnz),1,Number(mix)&255); //+464
    if((((id<<16)>>16)===0x3fc||((id<<16)>>16)===0x3fd)&&world.nativeBunnyLooks?.withAdoption)world.nativeBunnyLooks.withAdoption(init);else init(); //the Back Yard's pig or bunny: the Adoption Center's look
    createNativeBannerLoading(world).loadNativeDownloadAreaBanner(area,area.fieldc18,area.fieldc18.field0,text(banner),h.bytes(pet,0x3650,12)); //Area +c18 +8 into pet +3650
    if(!nil(s.field3d50))createNativePetEndFloorPlay(world).enable(s.field3d50,0,pet); //GoalManager +2c(0)
    s.flag3e0c=0;s.flag32a0=0;s.field39a8|=0x200;s.flag490f=1;
    const fudgers=createNativeFudgerControls(pet,world);s.flage4c=1;fudgers.setFudgerNow(0xe18,0);s.flagf04=1;fudgers.setFudgerNow(0xed0,0);
    biorhythm.traitVirtual(trait(),trait().field0,0x10,100);
    if((((dogId<<16)>>16)!==0x3fc&&((catId<<16)>>16)!==0x3fd)||(((id<<16)>>16)===0x3fc?nativePigsBunniesOn(world).pig:((id<<16)>>16)===0x3fd&&nativePigsBunniesOn(world).bunny)||allowed===true)createNativeSceneMembership(world).addToCurrent(world.global66a810,pet,-1); //Oberon::MoveAlpoToHere; the pig or bunny picked comes in while its own animal is on
    createNativePetRestoredAdmission(world).invoke(pet,s.field0,0x91c); //SwitchToNewEnvironment
    if(!nil(s.field3d50)&&!(s.field3d50.flag20&255))s.field3d50.flag20=1;
    // The arrival banner: a random loaded event (idiv by the +3654 count) copied into s_BEvent 647d28.
    const total=s.field3654;if(total===0)throw Error('Native host character integer divide by zero.');
    const index=((call('nextRandom')>>2)%total)|0,from=h.bytes(s.field3650,Math.imul(index,576),576),to=h.bytes(world.global647d28,0,576);if(!createNativeRoomHostList(world).arrivalBanner(from))for(let i=0;i<576;i+=4)to.set(from.subarray(i,i+4),i);
    const app=call('getNativeApplicationGlobals');if(!nil(app.field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);
   }
   h.releaseStackStorage(raw);return pet;
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 return{create,breedLoadInfo};
}
