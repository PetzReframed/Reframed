import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeAsianTempleAreaTable} from './native-asian-temple-construction.js';
import {createNativeAsianTempleProps} from './native-asian-temple-props.js';
import {createNativeArabiaLifecycle} from './native-arabia-lifecycle.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// AsianTemple.env Area_AsianTemple: RunClicks +0 10002120, RunUpdate +8 10002190,
// RealFillOnce +1c 10002960, RealGoToArea +78 10002560 (Sprite_SleepingMonkey into
// +21c), RealExitArea +7c 100026e0, InitTempAlpo +8c 10002700 (Snow and Rain
// Sprite_AT_Weather, Sprite_DayToCloudy_AT), KillTempAlpo +90 10002900, +cc
// 10001ed0 (false), +e8 10001ee0 (true), SetHostCharacterInfo +f8 10002a60,
// MakeHostCharacter +138 10002a50 (an empty body: the temple never makes a host)
// and KillHostCharacter +13c 10002af0. Inherited slots keep the DownloadArea/Area
// bodies; +120 is CheckForMiniGameStart 4adb70 and +134 CreateHostCharacter 4b0e20.
const MINI_GAME_RECT=[0x1c6,0x109,0x235,0x174]; //RunClicks 10002120: the sleeping monkey
const KEYS=['AsianTemple DogHostInfo Key','AsianTemple CatHostInfo Key']; //10007874, 10007858
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export const NATIVE_ASIAN_TEMPLE_MINI_GAME_RECT=Object.freeze(MINI_GAME_RECT);
export function createNativeAsianTempleLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native AsianTemple lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native AsianTemple lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,rand2=()=>((rand()%201)-100)|0; //rand2(-100,100) 490bc0
 const props=createNativeAsianTempleProps(world),playback=createNativeFilmstripPlayback(world);
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeAsianTempleLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native AsianTemple lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const make=(area,kind)=>{const raw=props.allocate(kind==='atweather'?0x3c94:kind==='atmonkey'?0x3c74:0x3c6c);try{return props.construct(raw,area.field0.module,kind);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}};
 const id=()=>call('mapNativeLoadInfoId',4000); //GetNewSessionID(4000) 4ac930
 const day=area=>Number((nativeRuntimeMemoryFor(area.field690).bytes(area.field690,0x14,1)[0])===0);
 // RealGoToArea 10002560: Area 4aefd0, then with the mini-game flag the Sleeping Monkey into +21c, +2dc(id, library).
 function goTo(area){const result=createNativeFamilyRoomLifecycle(world).enter(area);
  if(area.flag9d8&255){area.field21c=make(area,'atmonkey');const monkey=area.field21c;props.invoke(monkey,monkey.execution.field0,0x2dc,id(),area.fieldaec);}
  return result;}
 // RealExitArea 100026e0: KillHostCharacter, then DownloadArea 4b0d50 (Area 4af3c0 deletes +21c).
 function exit(area){invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);}
 // InitTempAlpo 10002700: Snow (+c88) and Rain (+c8c), each with "cloudy" while the day/night
 // controller's +14 is clear, then the DayToCloudy sprite (+c90).
 function initTemp(area){
  for(const [offset,name] of [['fieldc88','Snow'],['fieldc8c','Rain']]){area[offset]=make(area,'atweather');const w=area[offset];props.invoke(w,w.execution.field0,0x2d8,id(),name,day(area),area.fieldaec);}
  area.fieldc90=make(area,'atcloudy');const c=area.fieldc90;props.invoke(c,c.execution.field0,0x2d8,id(),area.fieldaec);}
 // KillTempAlpo 10002900: delete the three (slot 0 with 1) and clear their slots.
 function killTemp(area){for(const offset of['fieldc88','fieldc8c','fieldc90']){const a=area[offset];if(!nil(a)){props.invoke(a,a.execution.field0,0,1);area[offset]=null;}}}
 // RealFillOnce 10002960(mode, explicit): the Bacon Treat Box on the first fill only, at a random
 // point (x drawn first) below max(bottom-250, horizon at the centre), deflated by 50.
 function fillOnce(area,_mode,explicit){if(Number(explicit)&255)return;return frame(area,0x18,(h,raw,v)=>{const r=shell(),left=typeof r.field2ac==="object"?r.field2ac.field0??r.field2ac.left:r.field2ac,top=r.field2b0,right=r.field2b4,bottom=r.field2b8,centre=v.record(0,8),point=v.record(8,8);
  centre.field0=Math.trunc((right+left)/2);centre.field4=Math.trunc((top+bottom)/2);const horizon=invoke(area,area.field0,0xbc,centre);
  const y0=(Math.max((bottom-250)|0,horizon)+50)|0,x=rand(),y=rand(),height=((bottom-50)-y0)|0,width=((right-50)-(left+50))|0;if(height===0||width===0)throw Error(`Native AsianTemple integer divide by zero (RealFillOnce rectangle ${left},${y0},${right},${bottom}).`);
  point.field4=((y%height)+y0)|0;point.field0=((x%width)+left+50)|0;
  return invoke(area,area.field0,0x20,cstring('Bacon Treat Box'),0,point);});} //Host +20 InitFillToyz 4c0a80
 // RunClicks 10002120: Host::RunClicks, the monkey hidden while the mini-game runs, then CheckForMiniGameStart.
 function* clicksTask(area,updateScenePhase){yield* updateScenePhase(area,0); //Host::RunClicks 4c0b50
  const monkey=area.field21c;props.invoke(monkey,monkey.execution.field0,0x2d8,(area.field9d4.flag14&255)?0:1);
  frame(area,0x10,(h,raw,v)=>{const rect=v.record(0,16);[rect.field0,rect.field4,rect.field8,rect.fieldc]=MINI_GAME_RECT;return invoke(area,area.field0,0x120,rect);});}
 const sound=(area,out,id,pan)=>{if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)===true)return out;const res=createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,out,id,0,100,pan,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out);return res;};
 // RunUpdate 100021ec..100022bd: on every twentieth tick a 25% chance of a chime: below 8 the
 // gong 0xf2; otherwise behind <6 and <10 draws one of 0xf0/0xf1 (signed rand%2). Pan rand2(-100,100).
 function chimes(area){if((shell().field368%20)!==0)return;if(rand()%100>=25)return;frame(area,20,(h,raw,v)=>{const out=v.record(0,20);
  if(rand()%100<8){sound(area,out,0xf2,rand2());return;}
  if(rand()%100>=6)return;if(rand()%100>=10)return;const id=(0xf0+(rand()%2))|0;sound(area,out,id,rand2());});}
 const byte=(p,o)=>nativeRuntimeMemoryFor(p).bytes(p,o,1)[0];
 // 100022bd..1000247a: the weather sprites follow day and night, and the cloud transition +9c0.
 function weather(area){const reset=a=>playback.reset(a.execution.field3c24,0);
  for(const offset of['fieldc8c','fieldc88']){const night=Number(byte(area.field690,0x14)===0),a=area[offset];if(night!==(a.execution.flag3c81&255)){a.execution.flag3c81=night;reset(a);}}
  const mode=area.field9c0>>>0,cloud=area.fieldc90;
  if(mode===1){playback.selectNamed(cloud.execution.field3c24,'DayToCloudyanim');area.field9c0=3;return;}
  if(mode===2){playback.selectReverse(cloud.execution.field3c24,'DayToCloudyanim');area.field9c0=3;for(const offset of['fieldc8c','fieldc88']){const a=area[offset];if(a.execution.flag3c60&255){a.execution.flag3c60=0;reset(a);}}return;}
  if(mode===3){const stack=cloud.execution.field3c24.field114;if((stack.field90|0)<=(stack.field98|0))area.field9c0=4;return;}
  if(mode===0||mode===4)for(const [offset,flag] of[['fieldc8c',0xc],['fieldc88',0xd]]){const on=Number(byte(area.field9b8,flag)!==0),a=area[offset];if((a.execution.flag3c60&255)!==on){a.execution.flag3c60=on;reset(a);}}}
 // RunUpdate 10002190.
 function* runUpdateTask(area,updateScenePhase){nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=0; //Shell +1 = 0
  if(world.runNativeAsianTempleBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeAsianTempleBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  if(!(area.field9d4.flag14&255)&&(shell().field368%20)===0&&nil(area.fieldc6c.fieldc)&&shell().field368>50)invoke(area,area.field0,0x138);
  chimes(area);weather(area);}
 // KillHostCharacter 10002af0 (the same body as Arabia's 10002180).
 function killHost(area){const link=area.fieldc6c,host=link.fieldc;if(nil(host))return;createNativeScriptSpriteAttachment(world).invoke(host,host.execution.field0,0x3a0,5,0x29a);
  createNativeActorRemoval(world).invoke(link.fieldc,link.fieldc.execution.field0,0x6c,1);if(!nil(link.fieldc)){createNativeReferenceLink(world).detach(link);link.fieldc=null;}area.flagc84=0;
  const app=call('getNativeApplicationGlobals');if(!nil(app.field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);}
 // SetHostCharacterInfo 10002a60: the pet's +4b64 word under the species' data-file key.
 function setHostInfo(area,pet){const dog=Number(createNativePetMating(world).child(pet,pet.execution.field0,0x18))&255;return frame(area,0x208,(h,raw)=>{const key=h.bytes(raw,8,0x100),value=h.bytes(raw,4,4);
  key.set(cstring(dog?KEYS[0]:KEYS[1]));value.set(h.bytes(pet,0x4b64,4));createNativeOptionWriting(world).write(world.global6658d0,key,value,4,3);});} //CDataFile::SetInstData 477ab0
 function invoke(area,table,slot,...args){
  if(world.invokeNativeAsianTempleLifecycleVirtual!==undefined)return call('invokeNativeAsianTempleLifecycleVirtual',area,table,slot,...args);
  if(isNativeAsianTempleAreaTable(table)){
   if(slot===0x8c)return initTemp(area);
   if(slot===0x90)return killTemp(area);
   if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0x78)return goTo(area);
   if(slot===0x7c)return exit(area);
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0xcc)return 0;
   if(slot===0xe4)return 0; //inherited 4b2670
   if(slot===0xe8)return 1;
   if(slot===0x120)return createNativeArabiaLifecycle(world).checkMiniGame(area,...args); //Area::CheckForMiniGameStart 4adb70
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0x138)return; //10002a50: an empty body
   if(slot===0x13c)return killHost(area);
   if(slot===0xf8)return setHostInfo(area,...args);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeAsianTempleLifecycleVirtual',area,table,slot,...args);
 }
 return{initTemp,killTemp,fillOnce,goTo,exit,killHost,setHostInfo,invoke,runUpdateTask,clicksTask,weather,
  runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),runClicks:(...a)=>runNativeSynchronousTask(clicksTask(...a))};
}
