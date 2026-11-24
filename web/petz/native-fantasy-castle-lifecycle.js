import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeFantasyCastleAreaTable} from './native-fantasy-castle-construction.js';
import {createNativeFantasyCastleProps,NATIVE_FANTASY_CASTLE_BOOK_GROUPS as BOOK} from './native-fantasy-castle-props.js';
import {createNativeArabiaLifecycle} from './native-arabia-lifecycle.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Fantasy Castle.env Area_FantasyCastle: RunClicks +0 10002bf0, RunUpdate +8 10002cd0,
// RealFillOnce +1c 10002be0 (ret 8), RealGoToArea +78 10002a50 (Sprite_Armor into +21c and
// Sprite_SpellBook into +c6c), RealExitArea +7c 100027b0, InitTempAlpo +8c 10002400 (Unicorn
// or Cat Night Light), KillTempAlpo +90 100026f0, GetIsIndoor +cc 100022c0 (true), SetAdjRegion
// +f4 10002a00 and SetHostCharacterInfo +f8 10002970. +30 (100027a0) jumps to DownloadArea
// 4b0060 and +f0 stays Area::GetWorldBoundary 4aeab0. The root table ends at +134 (its +138 word
// is the next table's locator), so MakeHostCharacter 100027e0 and KillHostCharacter 100028e0
// are referenced by nothing: the castle never makes a host.
const MINI_GAME_RECT=[0x2fd,0x32,0x339,0x12c]; //RunClicks 10002bf6: the knight
const KEYS=['FantasyCastle DogHostInfo Key','FantasyCastle CatHostInfo Key']; //100078c0, 10007914
const CAT_NIGHT_LIGHT='\\Resource\\Toyz\\Cat Night Light.toy'; //10007154 -> 100071b0
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export const NATIVE_FANTASY_CASTLE_MINI_GAME_RECT=Object.freeze(MINI_GAME_RECT);
// Test hook (documented in petz/testing/rooms-general.md, "Scene module travel"): world.forceNativeFantasyCastleThemedToy
// ('Unicorn' or 'Cat Night Light') makes InitTempAlpo take that branch; its draws are still made. Cheat Options >
// Rooms > Room items (browser-cheat-room-items.js) sets it around one InitTempAlpo to make the chosen toy now.
// InitTempAlpo's toys by Shell +278 (Catz, Dogz, both), by the names the hook takes.
export const NATIVE_FANTASY_CASTLE_THEMED_TOYS=Object.freeze([['Cat Night Light'],['Unicorn'],['Cat Night Light','Unicorn']].map(Object.freeze));
export function createNativeFantasyCastleLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Fantasy Castle lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Fantasy Castle lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2;
 const props=createNativeFantasyCastleProps(world),links=createNativeReferenceLink(world);
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeFantasyCastleLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Fantasy Castle lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const id=()=>call('mapNativeLoadInfoId',4000); //GetNewSessionID(4000) 4ac930
 const play=(book,group)=>world.playNativeFantasyCastleBookGroup===undefined?props.playGroup(book,group):call('playNativeFantasyCastleBookGroup',book,group);
 // Toy virtuals reached here: +2d8 InitToyHostStuff, +38 SetDrawPoint, +6c (as Arabia's).
 function toyVirtual(toy,slot,...args){const table=toy.execution.field0;if(world.invokeNativeFantasyCastleToyVirtual!==undefined)return call('invokeNativeFantasyCastleToyVirtual',toy,table,slot,...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(toy,world).setDrawPoint(...args);if(slot===0x6c)return createNativeActorRemoval(world).invoke(toy,table,slot,...args);
  return createNativeAdoptionStarterToyInitialization(world).invoke(toy,table,slot,...args);}
 // XTSmartPtr<ToySprite>::operator= (100025ae..100025e4 inline): unlink, store, link to the target's head.
 function assign(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(link,head);}}
 function clear(link){if(nil(link.fieldc))return;links.detach(link);link.fieldc=null;}
 function loadToy(h,path){const loaded=world.loadNativeFantasyCastleToy===undefined?createNativeDownloadLoading(world,h).load(2,path,0):call('loadNativeFantasyCastleToy',2,path,0);if(nil(loaded))return null;
  const captured=loaded?.execution?.field0??loaded?.field0;if(world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(captured))return loaded; //a known toy class casts to itself
  return call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');} //DLLNew 463600, __RTDynamicCast XDownload -> ToySprite
 // InitTempAlpo 10002400: the fill rectangle (top max(bottom-250, horizon at the centre)),
 // deflated by 50 (10003160); Shell +278 0 loads the Cat Night Light, 1 asks InitFillToyz for the
 // Unicorn, 2 chooses with an odd/even draw (odd: the Unicorn). Points draw x first.
 function initTemp(area){return frame(area,0x24,(h,raw,v)=>{const r=shell(),left=typeof r.field2ac==='object'?r.field2ac.field0??r.field2ac.left:r.field2ac,top=r.field2b0,right=r.field2b4,bottom=r.field2b8,centre=v.record(0,8),point=v.record(8,8);
  centre.field0=Math.trunc((right+left)/2);centre.field4=Math.trunc((top+bottom)/2);const horizon=invoke(area,area.field0,0xbc,centre);
  const box=[(left+50)|0,(Math.max((bottom-250)|0,horizon)+50)|0,(right-50)|0,(bottom-50)|0],width=(box[2]-box[0])|0,height=(box[3]-box[1])|0;
  const place=()=>{const x=rand(),y=rand();if(height===0||width===0)throw Error('Native Fantasy Castle integer divide by zero.');point.field0=((x%width)+box[0])|0;point.field4=((y%height)+box[1])|0;};
  const mode=shell().field278;if(mode!==0&&mode!==1&&mode!==2)return;
  let unicorn=mode===1;if(mode===2){const n=call('nextRandom')>>2;unicorn=(n&1)===1;}
  if(world.forceNativeFantasyCastleThemedToy==='Unicorn')unicorn=true;else if(world.forceNativeFantasyCastleThemedToy==='Cat Night Light')unicorn=false;
  if(unicorn){place();assign(area.fieldc8c,invoke(area,area.field0,0x20,cstring('Unicorn'),0,point));return;} //Host +20 InitFillToyz 4c0a80
  assign(area.fieldc8c,loadToy(h,cstring(CAT_NIGHT_LIGHT)));const toy=area.fieldc8c.fieldc;if(nil(toy))return;
  toyVirtual(toy,0x2d8,1,0);place();toyVirtual(area.fieldc8c.fieldc,0x38,v.record(16,8),point.field0,point.field4);
  createNativeSceneMembership(world).addToCurrent(world.global66a810,area.fieldc8c.fieldc,-1);});} //Oberon::MoveAlpoToHere
 // KillTempAlpo 100026f0: delete the toy only while the Area itself hosts it (a pet carrying it keeps it).
 function killTemp(area){const link=area.fieldc8c,toy=link.fieldc;if(nil(toy))return;if(toy.execution.field3b64!==area)return;toyVirtual(toy,0x6c,1);clear(link);}
 // RealGoToArea 10002a50: Area 4aefd0, then with the mini-game flag the knight (Sprite_Armor) into
 // +21c with +2dc(id, library), then the spell book into +c6c with +2d8(id, library).
 function goTo(area){const result=createNativeFamilyRoomLifecycle(world).enter(area),module=area.field0.module;
  if(area.flag9d8&255){area.field21c=props.make(module,'fcarmor');const armor=area.field21c;props.invoke(armor,armor.execution.field0,0x2dc,id(),area.fieldaec);}
  area.fieldc6c=props.make(module,'fcbook');const book=area.fieldc6c;props.invoke(book,book.execution.field0,0x2d8,id(),area.fieldaec);
  return result;}
 // RealExitArea 100027b0: delete the book, then DownloadArea 4b0d50 (Area 4af3c0 deletes +21c).
 function exit(area){const book=area.fieldc6c;if(!nil(book)){props.invoke(book,book.execution.field0,0,1);area.fieldc6c=null;}return createNativeFamilyRoomLifecycle(world).exit(area);}
 // RunClicks 10002bf0: Host::RunClicks, the knight hidden while the mini-game runs and shown
 // otherwise, then CheckForMiniGameStart; a start plays the book's "magicBookopen".
 function* clicksTask(area,updateScenePhase){yield* updateScenePhase(area,0); //Host::RunClicks 4c0b50
  const armor=area.field21c;props.invoke(armor,armor.execution.field0,0x2d8,(area.field9d4.flag14&255)?0:1);
  const controller=area.field9d4;if(nil(controller)||(controller.flag14&255))return;
  const started=frame(area,0x10,(h,raw,v)=>{const rect=v.record(0,16);[rect.field0,rect.field4,rect.field8,rect.fieldc]=MINI_GAME_RECT;return invoke(area,area.field0,0x120,rect);});
  if(Number(started)&255)play(area.fieldc6c,BOOK.open);}
 const name=film=>{const b=film.field10;if(!(b instanceof Uint8Array))throw Error('Native Fantasy Castle requires the strip name bytes.');const end=b.indexOf(0);return String.fromCharCode(...b.subarray(0,end<0?b.length:end));};
 // RunUpdate 10002cd0: Shell +1 cleared, Area::RunUpdate, then (mini-game idle) once the book's
 // strip has played out: "magicBookclose" goes on to "magicBookclosestill", which stays; any
 // other group (the opening) goes to "magicBookclose".
 function book(area){if(area.field9d4.flag14&255)return;const b=area.fieldc6c,film=b.execution.field3c24,current=name(film),stack=film.field114;
  if((stack.field90|0)>(stack.field98|0))return;if(current===BOOK.closed)return;play(b,current===BOOK.close?BOOK.closed:BOOK.close);}
 function* runUpdateTask(area,updateScenePhase){nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=0; //Shell +1 = 0
  if(world.runNativeFantasyCastleBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeFantasyCastleBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  book(area);}
 // SetHostCharacterInfo 10002970: the pet's +4b64 word under the species' data-file key (the
 // dog's key is formatted at local +4, the cat's at +0x104).
 function setHostInfo(area,pet){const dog=Number(createNativePetMating(world).child(pet,pet.execution.field0,0x18))&255;return frame(area,0x204,(h,raw)=>{const key=h.bytes(raw,dog?4:0x104,0x100),value=h.bytes(raw,0,4);
  key.set(cstring(dog?KEYS[0]:KEYS[1]));value.set(h.bytes(pet,0x4b64,4));createNativeOptionWriting(world).write(world.global6658d0,key,value,4,3);});} //CDataFile::SetInstData 477ab0
 function invoke(area,table,slot,...args){
  if(world.invokeNativeFantasyCastleLifecycleVirtual!==undefined)return call('invokeNativeFantasyCastleLifecycleVirtual',area,table,slot,...args);
  if(isNativeFantasyCastleAreaTable(table)){
   if(slot===0x8c)return initTemp(area);
   if(slot===0x90)return killTemp(area);
   if(slot===0x1c)return; //10002be0: ret 8
   if(slot===0x78)return goTo(area);
   if(slot===0x7c)return exit(area);
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0xcc)return 1;
   if(slot===0xe4||slot===0xe8)return 0; //inherited 4b2670
   if(slot===0x120)return createNativeArabiaLifecycle(world).checkMiniGame(area,...args); //Area::CheckForMiniGameStart 4adb70
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0xf8)return setHostInfo(area,...args);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeFantasyCastleLifecycleVirtual',area,table,slot,...args);
 }
 return{initTemp,killTemp,goTo,exit,setHostInfo,invoke,runUpdateTask,clicksTask,book,
  runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),runClicks:(...a)=>runNativeSynchronousTask(clicksTask(...a))};
}
