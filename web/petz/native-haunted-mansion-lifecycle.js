import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeHauntedMansionAreaTable} from './native-haunted-mansion-construction.js';
import {createNativeHauntedMansionProps} from './native-haunted-mansion-props.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeArabiaLifecycle} from './native-arabia-lifecycle.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {setNativeHauntedHourlyToy,forgetNativeHauntedHourlyToy,nativeHauntedHourlySlotConsumed} from './native-haunted-mansion-hourly-reference.js';
// Haunted Mansion.env Area_HauntedMansion: RunClicks +0 10003440, RunUpdate +8 10003be0,
// RealFillOnce +1c 100039c0, RealGoToArea +78 10003650, RealExitArea +7c 100034b0, InitTempAlpo
// +8c 10003310 and KillTempAlpo +90 10003320 (both a bare ret), +cc 10003300 (true: indoors) and
// SetAdjRegion +f4 10003520. Everything else imports the DownloadArea/Area/Host bodies (+30
// DownloadArea::RealInitArea 4b0060, +f0 Area::GetWorldBoundary 4aeab0 (the module's
// GetWorldBoundry 10003630 is referenced by nothing), +e4/+e8 false); the table ends at +134, so
// the mansion never makes a host.
// The hourly toy lists by Shell +278 (Catz 1000921c, 54 names; Dogz 10009144, 53; Petz 5
// 100092f8, 57). Preserve original spellings; hourly() corrects the nonexistent
// "Yellow Flying Disc" download to the installed Yellow Flying Disk.toy.
export const NATIVE_HAUNTED_MANSION_HOURLY_TOYS=Object.freeze([
 ["Art Deco Clock","Beef Treat Box","Blue Carpet","Blue Picture Frame","Brown Picture Frame","Bug Barn","Burlap Scratching Post","Candy Hearts","Carnation Seeds","Carrot Seeds","Catnip Plant","Catz Plush","Chewy Sneaker","Cotton Candy Treat Box","Dogz Plush","Fish Food","Flea Circus","Flute","GoldFish Bowl","Green Carpet","Green Picture Frame","Healthy Treat Box","Hearts Mug","Jack O'Lantern","Leprechaun","Love Potion Bottle","Marble Vase","Medicine Bottle","Paint Can","Perfume Spray Bottle","Popcorn Treat Box","Propeller Plane","Red Boomerang","Red Cat Food Bowl","Red Picture Frame","Red Pillow","Red Round Pillow","Red Toy Car","Rose Seeds","Satin Pillow","School Clock","Silver Hoop","Soccer Ball","Stars Mug","Striped Circus Ball","Striped Mug","Surprise","Tall Stool","Tug Toy","Violet Seeds","Xmas Light Box","Xmas Ornament Box","Xmas Tree","Yellow Cat Dancer"],
 ["Art Deco Clock","Beef Treat Box","Blue Carpet","Blue Dog Food Bowl","Blue Picture Frame","Bone Treat Box","Brown Picture Frame","Bug Barn","Candy Hearts","Carnation Seeds","Carrot Seeds","Chewy Sneaker","Cotton Candy Treat Box","Dogz Plush","Fish Food","Flea Circus","Flute","GoldFish Bowl","Green Carpet","Green Picture Frame","Healthy Treat Box","Hearts Mug","Jack O'Lantern","Leprechaun","Love Potion Bottle","Marble Vase","Medicine Bottle","Paint Can","Perfume Spray Bottle","Popcorn Treat Box","Propeller Plane","Red Boomerang","Red Picture Frame","Red Pillow","Red Round Pillow","Red Toy Car","Rose Seeds","Rubber Duo Ball","Satin Pillow","School Clock","Silver Hoop","Soccer Ball","Stars Mug","Striped Circus Ball","Striped Mug","Tall Stool","Tug Toy","Violet Seeds","Wool Chew Doll","Xmas Light Box","Xmas Ornament Box","Xmas Tree","Yellow Flying Disc"],
 ["Art Deco Clock","Blue Carpet","Blue Picture Frame","Bone Treat Box","Brown Picture Frame","Bug Barn","Burlap Scratching Post","Candy Hearts","Carnation Seeds","Carrot Seeds","Catnip Plant","Catz Plush","Chewy Sneaker","Cotton Candy Treat Box","Dogz Plush","Fish Food","Flea Circus","Flute","GoldFish Bowl","Green Carpet","Green Picture Frame","Healthy Treat Box","Hearts Mug","Jack O'Lantern","Leprechaun","Love Potion Bottle","Marble Vase","Medicine Bottle","Paint Can","Perfume Spray Bottle","Popcorn Treat Box","Propeller Plane","Red Boomerang","Red Cat Food Bowl","Red Picture Frame","Red Pillow","Red Round Pillow","Red Toy Car","Rose Seeds","Rubber Duo Ball","Satin Pillow","School Clock","Silver Hoop","Soccer Ball","Stars Mug","Striped Circus Ball","Striped Mug","Surprise","Tall Stool","Tug Toy","Violet Seeds","Wool Chew Doll","Xmas Light Box","Xmas Ornament Box","Xmas Tree","Yellow Cat Dancer","Yellow Flying Disc"]].map(Object.freeze));
export const NATIVE_HAUNTED_MANSION_MINI_GAME_RECT=Object.freeze([0x1c6,0x5a,0x235,0xac]); //RunClicks 10003440: MrBonez
const HOURLY_POINT=[0x8c,0x226]; //(140, 550)
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeHauntedMansionLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Haunted Mansion lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Haunted Mansion lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,props=createNativeHauntedMansionProps(world);
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+rand()%((span+1)|0))|0;}; //rand2 490bc0
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeHauntedMansionLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Haunted Mansion lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const prop=(sprite,slot,...a)=>props.invoke(sprite,sprite.execution.field0,slot,...a);
 const id=()=>call('mapNativeLoadInfoId',4000); //GetNewSessionID(4000) 4ac930
 const fillToy=(area,name,point)=>world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,cstring(name),0,point):call('initializeNativeHostToy',area,cstring(name),0,point); //Host +20 InitFillToyz 4c0a80
 // RealFillOnce 100039c0(mode, explicit): in the fill rectangle (top max(bottom-250, horizon at
 // the centre), deflated by 50 (10003fb0)), at a random point each (x drawn first): the Haunted
 // Box unless explicit; with mode 0 or 2 the Scarecrow Ragdoll and the Spider Snacks Box; with
 // mode 1 or 2 the Paw Night Light.
 function fillOnce(area,mode,explicit){return frame(area,0x20,(h,raw,v)=>{const r=shell().field2ac,left=r.field0??r.left,top=r.field4??r.top,right=r.field8??r.right,bottom=r.fieldc??r.bottom,centre=v.record(0,8);
  centre.field0=Math.trunc((right+left)/2);centre.field4=Math.trunc((top+bottom)/2);const horizon=invoke(area,area.field0,0xbc,centre);
  const box=[(left+50)|0,(Math.max((bottom-250)|0,horizon)+50)|0,(right-50)|0,(bottom-50)|0],width=(box[2]-box[0])|0,height=(box[3]-box[1])|0,point=v.record(8,8);
  const place=name=>{const x=rand(),y=rand();if(height===0||width===0)throw Error('Native Haunted Mansion integer divide by zero.');point.field0=((x%width)+box[0])|0;point.field4=((y%height)+box[1])|0;fillToy(area,name,point);};
  if(!(Number(explicit)&255))place('Haunted Box');
  if(mode===0||mode===2){place('Scarecrow Ragdoll');place('Spider Snacks Box');}
  if(mode===1||mode===2)place('Paw Night Light');});}
 // RealGoToArea 10003650: Area::RealGoToArea 4aefd0; then, with +c7d, the clock into +c6c; with
 // the mini-game flag +9d8, MrBonez into +21c (+2dc); the eyes into +c74 and the bat into +c70;
 // each with its Init (id GetNewSessionID(4000), the Area library +aec).
 function goTo(area){const result=createNativeFamilyRoomLifecycle(world).enter(area),module=area.field0.module;
  if(area.flagc7d&255){area.fieldc6c=props.make(module,'hmclock');prop(area.fieldc6c,0x2d8,id(),area.fieldaec);}
  if(area.flag9d8&255){area.field21c=props.make(module,'hmbonez');prop(area.field21c,0x2dc,id(),area.fieldaec);}
  area.fieldc74=props.make(module,'hmeyes');prop(area.fieldc74,0x2d8,id(),area.fieldaec);
  area.fieldc70=props.make(module,'hmbat');prop(area.fieldc70,0x2d8,id(),area.fieldaec);
  return result;}
 // RealExitArea 100034b0: the clock, the eyes, MrBonez and the bat through slot 0, then DownloadArea 4b0d50.
 function exit(area){for(const key of['fieldc6c','fieldc74','field21c','fieldc70']){const sprite=area[key];if(!nil(sprite)){prop(sprite,0,1);area[key]=null;}}return createNativeFamilyRoomLifecycle(world).exit(area);}
 // RunClicks 10003440: Host::RunClicks, MrBonez hidden while the mini-game runs and shown
 // otherwise, then CheckForMiniGameStart with his rectangle (StartMiniGame is out of scope).
 function* clicksTask(area,updateScenePhase){yield* updateScenePhase(area,0); //Host::RunClicks 4c0b50
  prop(area.field21c,0x2d8,(area.field9d4.flag14&255)?0:1);
  frame(area,0x10,(h,raw,v)=>{const rect=v.record(0,16);[rect.field0,rect.field4,rect.field8,rect.fieldc]=NATIVE_HAUNTED_MANSION_MINI_GAME_RECT;return invoke(area,area.field0,0x120,rect);});}
 function localTime(){const b=new Uint8Array(16),r=call('getLocalTime',b);if(r?.then)throw Error('Native Haunted Mansion lifecycle requires synchronous getLocalTime.');return new DataView(b.buffer).getUint16(10,true);} //wMinute
 const toyVirtual=(toy,slot,...a)=>createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,slot,...a);
 // RunUpdate 10003be0 after Area::RunUpdate. At local minute 0 with no hourly toy: one name of
 // Shell +278's list ((rand>>2) % count, unsigned) through InitFillToyz at (140, 550) into +c78
 // (+c7c cleared). At minute 1 with a toy still at exactly (140, 550): Host::RemAlpo, its deleting
 // destructor, +c78 cleared and +c7c set; otherwise at minute 1 +c78 is only forgotten. Each test
 // reads the clock again. Then 1% (two 10% draws) the bat starts if it is not flying, and 1%
 // (two more) while the mini-game is idle one of the sounds 0xf0..0xf3 (chains, chuckle, clock
 // tick, lightning) at volume 75 with a rand2(-100, 100) pan.
 function hourly(area){
  // A Case admission queues deletion before the destructor runs. Forget that
  // pending gift now as well, so minute 1 cannot destroy a queued actor twice.
  if(!nil(area.fieldc78)&&(area.fieldc78.execution.flag1c8&255))forgetNativeHauntedHourlyToy(area.fieldc78);
  if(localTime()===0&&nil(area.fieldc78)&&!nativeHauntedHourlySlotConsumed(area)){const mode=shell().field278;if(mode===0||mode===1||mode===2){const list=NATIVE_HAUNTED_MANSION_HOURLY_TOYS[mode],selected=list[(rand()>>>0)%list.length],name=selected==='Yellow Flying Disc'?'Yellow Flying Disk':selected;
   setNativeHauntedHourlyToy(area,frame(area,8,(h,raw,v)=>{const p=v.record(0,8);[p.field0,p.field4]=HOURLY_POINT;return fillToy(area,name,p);})??null);area.flagc7c=0;}}
  if(localTime()===1&&!nil(area.fieldc78)){const toy=area.fieldc78,p=frame(area,8,(h,raw,v)=>{const q=toyVirtual(toy,0x34,v.record(0,8));return[q.field0,q.field4];});
   if(p[0]===HOURLY_POINT[0]&&p[1]===HOURLY_POINT[1]){createNativeSceneMembership(world).remove(area,toy);runNativeSynchronousTask(createNativeActorDeletion(world).invokeTask(toy,toy.execution.field0,0,1));setNativeHauntedHourlyToy(area,null);area.flagc7c=1;return;}} //Host::RemAlpo 4c21c0
  if(localTime()===1)setNativeHauntedHourlyToy(area,null);} //reached only when the removal above was not made
 function ambience(area){hourly(area);
  if(rand()%100<10&&rand()%100<10&&!(area.fieldc70.execution.flag3c6c&255))props.startBat(area.fieldc70);
  if(rand()%100<10&&rand()%100<10&&!nil(area.field9d4)&&!(area.field9d4.flag14&255)){const n=rand()%4;frame(area,20,(h,raw,v)=>createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,v.record(0,20),0xf0+n,0,75,rand2(-100,100),0));}} //PlaySoundIndexMaybe +130
 function* runUpdateTask(area,updateScenePhase){nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=0; //Shell +1 = 0
  if(world.runNativeHauntedMansionBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeHauntedMansionBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  ambience(area);}
 function invoke(area,table,slot,...args){
  if(world.invokeNativeHauntedMansionLifecycleVirtual!==undefined)return call('invokeNativeHauntedMansionLifecycleVirtual',area,table,slot,...args);
  if(isNativeHauntedMansionAreaTable(table)){
   if(slot===0x8c||slot===0x90)return; //10003310, 10003320: ret
   if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0x78)return goTo(area);
   if(slot===0x7c)return exit(area);
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0xcc)return 1; //10003300
   if(slot===0xe4||slot===0xe8)return 0; //inherited 4b2670
   if(slot===0x120)return createNativeArabiaLifecycle(world).checkMiniGame(area,...args); //Area::CheckForMiniGameStart 4adb70
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeHauntedMansionLifecycleVirtual',area,table,slot,...args);
 }
 return{fillOnce,goTo,exit,hourly,ambience,invoke,runUpdateTask,clicksTask,
  runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),runClicks:(...a)=>runNativeSynchronousTask(clicksTask(...a))};
}
