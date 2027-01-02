import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeMiniGameController} from './native-mini-game-controller.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeArabiaAreaTable,nativeArabiaTables} from './native-arabia-construction.js';
import {createNativeArabiaVaseLid} from './native-arabia-vase-lid.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeRoomHostList} from './native-room-host-list.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
// Arabia.env Area_Arabia: RunClicks +0 100016f0, RunUpdate +8 10001680 (with
// the street sounds 100013f0), RealFillOnce +1c 10001ce0 (RET 8), RealGoToArea
// +78 100012e0 (four Sprite_StaticVaseLid), RealExitArea +7c 10001a60,
// InitTempAlpo +8c 10001aa0, KillTempAlpo +90 10001c30, +cc 10001210 (false),
// +e8 10001220 (true), SetHostCharacterInfo +f8 100020f0, MakeHostCharacter
// +138 10001cf0 and KillHostCharacter +13c 10002180. Inherited slots keep the
// DownloadArea/Area bodies the Kitchen also inherits; +134 is CreateHostCharacter 4b0e20.
const TOYS=['Olive Treat Dish','Blue Tasselled Pillow','Genie Lamp','Snake Basket','Nest Bed']; //10006144
const GEMS=['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB']; //10006158
const FOLDER='\\Art\\Sprites\\Area\\Arabia\\';
const HOST=[FOLDER,0x3f5,'mt-arabhost.lnz','BEvent_Dog_Mt_arabhost.txt','Arabia DogHostInfo Key',0,0x3ec,'si-arabhost.lnz','BEvent_Cat_Si_arabhost.txt','Arabia CatHostInfo Key',1];
const MINI_GAME_RECT=[0x3c,0x12c,0xa0,0x1cc]; //RunClicks 100016f0: the vases
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export const NATIVE_ARABIA_THEMED_TOYS=Object.freeze(TOYS);
export const NATIVE_ARABIA_HOST_GIFTS=Object.freeze(GEMS);
export const NATIVE_ARABIA_HOST_ARGUMENTS=Object.freeze(HOST);
export function createNativeArabiaLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Arabia lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Arabia lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,links=createNativeReferenceLink(world),hosts=createNativeRoomHostList(world);
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Arabia allocation failed.'),{nativeCode:e.code});}
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeArabiaLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Arabia lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const lidKey=i=>'field'+(0xc88+i*4).toString(16),lids=createNativeArabiaVaseLid(world);
 // XTSmartPtr<...>::operator= (10003450 inline): unlink, store, link to the target's head.
 function assign(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(link,head);}}
 function clear(link){if(nil(link.fieldc))return;links.detach(link);link.fieldc=null;}
 // Toy virtuals reached here: +2d8 InitToyHostStuff, +38 SetDrawPoint (as Host::InitFillToyz 4c0a80).
 function toyVirtual(toy,slot,...args){const table=toy.execution.field0;if(world.invokeNativeArabiaToyVirtual!==undefined)return call('invokeNativeArabiaToyVirtual',toy,table,slot,...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(toy,world).setDrawPoint(...args);if(slot===0x6c)return createNativeActorRemoval(world).invoke(toy,table,slot,...args);
  return createNativeAdoptionStarterToyInitialization(world).invoke(toy,table,slot,...args);}
 function loadToy(h,path){const loaded=world.loadNativeArabiaToy===undefined?createNativeDownloadLoading(world,h).load(2,path,0):call('loadNativeArabiaToy',2,path,0);if(nil(loaded))return null;
  const captured=loaded?.execution?.field0??loaded?.field0;if(world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(captured))return loaded; //a known toy class casts to itself, as in Host::InitFillToyz
  return call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');} //__RTDynamicCast XDownload -> ToySprite
 // RealGoToArea 100012e0: four lids (GetNewSessionID(4000), the Area library), each shown and posed; then Area 4aefd0.
 function goTo(area){if(world.restoredRoomSet?.Arabia)return createNativeFamilyRoomLifecycle(world).enter(area);const module=area.field0.module;
  for(let i=0;i<4;i++){const raw=allocate(0x3c74);let lid;try{lid=lids.construct(raw,module,i);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}area[lidKey(i)]=lid;
   const id=call('mapNativeLoadInfoId',4000);lids.initialize(area[lidKey(i)],id,area.fieldaec);lids.invoke(area[lidKey(i)],area[lidKey(i)].execution.field0,0x2d8,1);lids.playAnim(area[lidKey(i)],i);}
  return createNativeFamilyRoomLifecycle(world).enter(area);}
 // RealExitArea 10001a60: delete the lids (slot 0), KillHostCharacter, DownloadArea 4b0d50.
 function exit(area){for(let i=0;i<4;i++){const lid=area[lidKey(i)];if(!nil(lid)){lids.deleteActor(lid,1);area[lidKey(i)]=null;}}invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);}
 // InitTempAlpo 10001aa0: one of five themed toys at a random point below max(bottom-250, horizon), deflated by 50.
// Test hook (documented in petz/testing/rooms-general.md, "Scene module travel"): world.forceNativeArabiaThemedToy
// names the toy to load; the CRT draw is still made, so the sequence is unchanged. Scene > Room Items
// (browser-cheat-room-items.js) sets it around one InitTempAlpo to make a chosen toy of the table now.
 function initTemp(area){if(world.restoredRoomSet?.Arabia)return;return frame(area,0x20,(h,raw,v)=>{const r=shell(),left=typeof r.field2ac==="object"?r.field2ac.field0??r.field2ac.left:r.field2ac,top=r.field2b0,right=r.field2b4,bottom=r.field2b8,point=v.record(0,8);
  point.field0=Math.trunc((right+left)/2);point.field4=Math.trunc((top+bottom)/2);const horizon=invoke(area,area.field0,0xbc,point);
  const box=[(left+50)|0,(Math.max((bottom-250)|0,horizon)+50)|0,(right-50)|0,(bottom-50)|0];
  const drawn=(rand()>>>0)%5,index=TOYS.includes(world.forceNativeArabiaThemedToy)?TOYS.indexOf(world.forceNativeArabiaThemedToy):drawn;const toy=loadToy(h,cstring('\\Resource\\Toyz\\'+TOYS[index]+'.toy'));assign(area.fieldc98,toy);
  const live=area.fieldc98.fieldc;if(nil(live))return;toyVirtual(live,0x2d8,1,0);
  const height=(box[3]-box[1])|0,width=(box[2]-box[0])|0,x=rand(),y=rand();if(height===0||width===0)throw Error('Native Arabia integer divide by zero.');
  toyVirtual(area.fieldc98.fieldc,0x38,v.record(8,8),((x%width)+box[0])|0,((y%height)+box[1])|0);
  createNativeSceneMembership(world).addToCurrent(world.global66a810,area.fieldc98.fieldc,-1);});} //Oberon::MoveAlpoToHere
 // KillTempAlpo 10001c30: delete the toy only while the Area itself hosts it (a pet carrying it keeps it).
 function killTemp(area){if(world.restoredRoomSet?.Arabia)return;const link=area.fieldc98,toy=link.fieldc;if(nil(toy))return;if(toy.execution.field3b64!==area)return;toyVirtual(toy,0x6c,1);clear(link);}
 // CheckForMiniGameStart Area 4adb70: a press in the rect with no held sprite starts the
 // Area's mini-game with exactly one pet, else posts the 0x20a9 (none) or 0x20aa (too many) notice
 // (the port starts it with one or more pets; see the port addition below).
 function checkMiniGame(area,rect){return frame(area,32,(h,raw,v)=>{
  for(const o of[0,12,16,20])v.pointers.add(o);const vector=v.record(0,12),predicate=v.record(12,16),frames=createNativeWorldFrameOutput(world);let vectorOwned=false,predicateOwned=false;
  const free=clear=>{vectorOwned=false;const p=vector.field0;if(!nil(p)){call('freeNativePetConstruction',p);if(clear)vector.field0=null;}};
  const finish=(result,clear=false)=>{free(clear);return result;};
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);vectorOwned=true;
   const controller=area.field9d4;if(nil(controller)||(controller.flag14&255))return finish(0,true);
   if(!(shell().flag2da&255)||(shell().flag2db&255))return finish(0);
   const cursor=call('getCursorSprite'),table=cursor.execution.field0;
   const grabbing=world.invokeNativeMiniGameLaunchVirtual===undefined?createNativeSpriteHolderQuery(world).child(cursor,table,0x21c):call('invokeNativeMiniGameLaunchVirtual',cursor,table,0x21c);
   if(!nil(grabbing))return finish(0);
   call('getCursorSprite');if(!nil(world.global66a088.fieldc))return finish(0);
   const point=shell(),x=point.field2f8;if(x<rect.field0||x>=rect.field8)return finish(0);const y=point.field2fc;if(y<rect.field4||y>=rect.fieldc)return finish(0);
   // Original-bug fix (petz/world/bugs/original/press-on-the-case-starts-the-mini-game.md): 4adb70 tests only the rectangle, so a press on
   // the Case lying over it also tried the mini-game. A press inside the Case's drawn bounds (+140..+14c),
   // the sprite on top, is the Case's alone.
   const box=world.global66ab54;if(box!=null&&!nil(box)&&castNativeStartupArea(box.execution.field3b64,world)===world.global66a820){const c=box.execution;if(x>=c.field140&&x<c.field148&&y>=c.field144&&y<c.field14c)return finish(0);}
   frames.constructPredicate(predicate,0);predicate.field0={address:0x5a76e0};predicateOwned=true;
   createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0);predicateOwned=false;frames.destroyPredicate(predicate);
   const count=vector.field4;
   // Port addition, not in the original: 4adb70 starts only with exactly one pet and posts the
   // "too many pets" notice 0x20aa for more; the port starts the game with any number of pets and
   // keeps only the no-pet notice 0x20a9. Each game credits every pet in the room.
   if(count!==0){const type=area.fieldae0,live=area.field9d4;if(world.startNativeMiniGame593400!==undefined)call('startNativeMiniGame593400',live,type);else createNativeMiniGameController(world).start(live,type);return finish(1);}
   if(count===0||count>1){const code=count===0?0x20a9:0x20aa;shell().field758=code; //only count 0 reaches here now
    if(Number(world.global6587d0)&255){const notice=createNativeHeapRecordViews(h,raw).record(12,20);/* 4adcaa reuses the predicate's slot; v caches that 16-byte view. */notice.field0=0xf;notice.field8=0;createNativeApplicationNotice(world).queue(world.global6587e0,notice);return finish(0,count===0);}
    call('postMessageA',shell().field540,0x866,0,code);
   }
   return finish(0,count===0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(predicateOwned){predicateOwned=false;frames.destroyPredicate(predicate);}if(vectorOwned)free(true);}throw e;}
 });}
 // RunClicks 100016f0.
 function* clicksTask(area,updateScenePhase){yield* updateScenePhase(area,0);if(world.restoredRoomSet?.Arabia)return; //Host::RunClicks 4c0b50
  const started=frame(area,0x10,(h,raw,v)=>{const rect=v.record(0,16);[rect.field0,rect.field4,rect.field8,rect.fieldc]=MINI_GAME_RECT;return invoke(area,area.field0,0x120,rect);});
  if(Number(started)&255){for(let i=0;i<4;i++)lids.invoke(area[lidKey(i)],area[lidKey(i)].execution.field0,0x2d8,0);return;}
  const controller=area.field9d4;if(nil(controller)||(controller.flag14&255))return;
  for(let i=0;i<4;i++){const lid=area[lidKey(i)];if(Number(lids.invoke(lid,lid.execution.field0,0x2dc))&255)continue;lids.invoke(lid,lid.execution.field0,0x2d8,1);lids.playAnim(lid,i);
   frame(area,0x10,(h,raw,v)=>{const strip=lid.execution.field3c24;if(strip.field8?.address!==0x5a8a54||strip.fieldc!==1)throw Error('Native Arabia requires a loaded Petz5Filmstrip for its bounds (439490).');
    const bounds=createNativeFilmstripFrames(world).rectangle(strip,v.record(0,16),0);lids.invoke(lid,lid.execution.field0,0x48,bounds,1);});}}
 const sound=(area,out,id,pan)=>{if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)===true)return out;const res=createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,out,id,0,100,pan,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out);return res;};
 const rand2=()=>((rand()%201)-100)|0; //rand2(-100,100) 490bc0
 // 100013f0: on every twentieth tick a 25% chance of one street sound.
 function streetSounds(area){if((shell().field368%20)!==0)return;if(rand()%100>=25)return;frame(area,20,(h,raw,v)=>{const out=v.record(0,20);
  if(rand()%100<8){sound(area,out,0xf7+rand()%3,0);return;}
  for(const [chance,base,count] of [[10,0x105,4],[1,0xfa,3],[10,0xfd,5],[10,0x102,2],[1,0x104,2]])if(rand()%100<6&&rand()%100<chance){const id=base+rand()%count;sound(area,out,id,rand2());return;}});}
 // RunUpdate 10001680.
 function* runUpdateTask(area,updateScenePhase){if(!world.restoredRoomSet?.Arabia)h0(area);
  if(world.runNativeArabiaBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeArabiaBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  const controller=area.field9d4;if((world.restoredRoomSet?.Arabia||(!nil(controller)&&!(controller.flag14&255)))&&(shell().field368%20)===0&&hosts.vacancy(area,area.fieldc6c)&&shell().field368>50)invoke(area,area.field0,0x138);
  streetSounds(area);}
 function h0(area){nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=0;} //Shell +1 = 0
 // MakeHostCharacter 10001cf0.
 function makeHost(area){if((area.flagc84&255)&&rand()%100<80)return;
  const pet=invoke(area,area.field0,0x134,...HOST);assign(area.fieldc6c,nil(pet)?null:pet);const host=area.fieldc6c.fieldc;if(nil(host))return;area.flagc84=1;
  world.nativeHostGiftCall?.(GEMS); //Scene > Room Items (browser-cheat-room-items.js): a called host's three gift draws come next
  // Port deviation (bug-fixes.md, "Arabia's host almost never brings a gem or a Scarab"):
  // the original compares both draws with 1 (the gates at 10001dca and 10001de0; Petz 4 the same at 10001c0a and 10001c20), so one
  // host in 100 walks up to the player (goal 0x2a) and one in 10,000 brings a gift. The gates here are 5 and 100: the walk-up
  // stays rare, one host in 20, and every host that walks up brings a gift, so a gift comes with one host in 20 (as with the
  // South Seas' gates, 50 and 10) and a Scarab with one in 60. The gift draw is still made although it always passes; the
  // draws and their order are the original's.
  if(rand()%100>=5)return;let toy=null;
  if(rand()%100<100)toy=giveGem(host,GEMS[(rand()>>>0)%6]);
  const s=host.execution,manager=s.field3d50;createNativePetAreaExit(world).invoke(host,manager,manager.field0,0x34,-1,0); //GoalManager +34 DeleteAllGoalsBeyondIndex
  const empty='global66acf8' in world?world.global66acf8:call('getNativeNullSprite'),table=nativeArabiaTables(area.field0.module).hostLink;
  const temporary=target=>{const ref={field0:table,fieldc:null};ref.field4=ref;ref.field8=ref;assign2(ref,target);return ref;};
  const first=temporary(nil(toy)?empty:toy),second=temporary(world.global66a338),goal={};
  createNativeGoalTokens(host,world).constructParameterizedGoal(goal,0x2a,99,first,second,-1,-1,-1); //GoalToken 51a460
  createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10
  // GoalToken51a460 already retires its by-value first/second arguments.
  const plan=goal.field40;for(const ref of[plan.fielde4,plan.fieldd0,plan.fieldc0,plan.field18,plan.field8,goal.field18,goal.field8])if(ref.field4!==ref){ref.field4.field8=ref.field8;ref.field8.field4=ref.field4;}}
 // 10001df6..10001e79: DLLNew(2, gem, 0) cast to ToySprite, +2d8(1,0), Oberon::MoveAlpoToHere,
 // GetBall +e8 consumes only 3 (RET4); the retained zero is +394's unused third argument.
 // The host holds it (+394: toy, ball, 0, -1, 0, 1, 0), then the gem's SetUsed(host).
 function giveGem(host,name){const toy=loadToy(nativeRuntimeMemoryFor(host),cstring('\\Resource\\Toyz\\'+name+'.toy'));if(nil(toy))return null;
  toyVirtual(toy,0x2d8,1,0);createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);
  const table=host.execution.field0,ball=createNativeFrameConstraints(world).invoke(host,table,0xe8,3);createNativePetPickupAttachment(world).invoke(host,table,0x394,toy,ball,0,-1,0,1,0);
  createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);return toy;}
 function assign2(ref,target){if(nil(target))return;const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];ref.fieldc=target;links.link(ref,head);}
 // KillHostCharacter 10002180: DetachSprites(5,0x29a), delete (+6c), clear the link and visit flag, post 0x85d.
 function killHost(area){const host=area.fieldc6c.fieldc;if(nil(host))return;createNativeScriptSpriteAttachment(world).invoke(host,host.execution.field0,0x3a0,5,0x29a);
  createNativeActorRemoval(world).invoke(area.fieldc6c.fieldc,area.fieldc6c.fieldc.execution.field0,0x6c,1);clear(area.fieldc6c);area.flagc84=0;
  const app=call('getNativeApplicationGlobals');if(!nil(app.field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);}
 // SetHostCharacterInfo 100020f0: the pet's +4b64 word under the species' data-file key.
 function setHostInfo(area,pet){const dog=Number(createNativePetMating(world).child(pet,pet.execution.field0,0x18))&255;return frame(area,0x208,(h,raw)=>{const key=h.bytes(raw,8,0x100),value=h.bytes(raw,4,4);
  key.set(cstring(dog?HOST[4]:HOST[9]));value.set(h.bytes(pet,0x4b64,4)); //the +4b64 DWORD itself
  createNativeOptionWriting(world).write(world.global6658d0,key,value,4,3);});} //CDataFile::SetInstData 477ab0
 function fillOnce(area,mode,explicit){
  if(!world.restoredRoomSet?.['Arabia']||(Number(explicit)&255))return;
  return frame(area,8,(h,raw,v)=>{const point=v.record(0,8);
   for(const [name,x,y] of [["Olive Treat Dish",280,300],["Blue Tasselled Pillow",880,540],["Genie Lamp",900,900],["Snake Basket",1000,900]]){point.field0=x;point.field4=y;invoke(area,area.field0,0x20,cstring(name),0,point);}
  });
 }
 function invoke(area,table,slot,...args){
  if(world.invokeNativeArabiaLifecycleVirtual!==undefined)return call('invokeNativeArabiaLifecycleVirtual',area,table,slot,...args);
  if(isNativeArabiaAreaTable(table)){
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
   if(slot===0x120)return checkMiniGame(area,...args);
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0x138)return makeHost(area);
   if(slot===0x13c)return hosts.killAll(area,area.fieldc6c,()=>killHost(area));
   if(slot===0xf8)return setHostInfo(area,...args);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeArabiaLifecycleVirtual',area,table,slot,...args);
 }
 return{fillOnce,initTemp,killTemp,goTo,exit,makeHost,killHost,setHostInfo,checkMiniGame,invoke,runUpdateTask,clicksTask,
  runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),runClicks:(...a)=>runNativeSynchronousTask(clicksTask(...a))};
}
