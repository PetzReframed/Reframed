import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';
import {nativeRoomHostAllowed} from './native-room-host-policy.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetBiorhythmPosition} from './native-pet-biorhythm-position.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeRoomHostList,nativeRoomHosts,nativeRoomHostKind,nativeRoomHostLimit,nativeRoomHostsParked} from './native-room-host-list.js';
// Cheat Options > Rooms > Hosts (port addition): call one of the current room's hosts, or send one that is here
// away, through the original paths. Each scene keeps its host in one XTSmartPtr (Back Yard +cb8, the others +c6c)
// beside a visit flag (Snow Scene +c7c, Back Yard +cc8, the others +c84); with Most hosts at once above 1
// (native-room-host-list.js) the pointer holds the newest host and the room's other hosts are in the pet roster.
// - Call runs the room's own MakeHostCharacter (+138) at once, as its RunUpdate does every twentieth tick: the
//   visit flag is cleared first (so the 80% repeat-visit skip does not apply; it is put back if no host comes) and
//   world.nativeHostCharacterCall makes CreateHostCharacter (4b0e20) accept its two arrival draws and make the called
//   species. Everything else is the room's: the breed, LnZ and banner, the walk in from beyond the left edge
//   (SwitchToNewEnvironment 57e710), the visit flag, the gift and goal-42 chances. Hosts Options' No hosts, more than
//   two pets and a running mini-game refuse it as they refuse a natural visit. Above 1 it is allowed while fewer
//   hosts than the most at once are here, for a kind not already here (the pointer first lets its host go).
// - Send back gives the chosen host the leaving steps EmotionFear (535900, 535a4b..535af6) and GenerateNewGoal
//   (51f860) give a host (+930): an off-edge point (+984, 5817b0) for the utility sprite (+4aec +38), GoalManager
//   +34(-1, 0), DetachSprites +3a0(5, 0x29a), +4b8a and goal 34 at 99 toward the utility sprite with +28 = +3e04.
//   Plan 34 (55bcc0, at 55bf63) removes it once it is wholly off screen: the room's SetHostCharacterInfo (+f8), Pet
//   +6c(1) and message 0x85d. The room's own visits then go on as after any visit.
// - Most hosts at once and Hosts visit even with many pets out are Hosts Options' (browser-host-options.js); the
//   state reads them as the game does (world.nativeHostLimit, world.nativeHostsWithManyPets).
// A refusal is thrown as its reason code (the panel words it from ui-en.json, cheats.hosts.reason.*).
const ROOMS=Object.freeze({arabia:['fieldc6c','flagc84'],snowScene:['fieldc6c','flagc7c'],circus:['fieldc6c','flagc84'],southSeas:['fieldc6c','flagc84'],wildWest:['fieldc6c','flagc84'],backYard:['fieldcb8','flagcc8']});
const hostsOf=new Map(NATIVE_ROOM_HOSTS.map(room=>[room.key,room.original]));
const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
// The buttons' state from what the room shows; a reason is a code of cheats.hosts.reason.*. hosts: the hosts here
// ({state, held}); limit: the most at once ('present' at 1, one host at a time; 'full' above it).
export function browserCheatHostButtons({choices=0,policy=null,hosts=[],limit=1,miniGame=false,pets=0,changing=false}={}){
 const call=changing?'changing':!choices&&!hosts.length?'noHosts':policy?policy:hosts.length>=limit?(limit>1?'full':'present'):!choices?'full':miniGame?'miniGame':pets>2?'pets':null;
 const one=host=>{const reason=changing?'changing':host.state!=='present'?host.state:host.held?'held':null;return{allowed:reason===null,reason};};
 const send=changing?{allowed:false,reason:'changing'}:!hosts.length?{allowed:false,reason:choices?'none':'noHosts'}:one(hosts[0]);
 return{call:{allowed:call===null,reason:call},send};
}
export function createBrowserCheatHosts(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Cheat hosts require ${n}.`);return world[n](...a);};
 const shell=()=>call('getShlGlobals'),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const list=createNativeRoomHostList(world);
 // Most hosts at once and many pets out, as the game reads them (set from Hosts Options).
 const visits=()=>({mostAtOnce:nativeRoomHostLimit(world),withManyPets:world.nativeHostsWithManyPets===true});
 const edge=(sh,offset)=>{const h=nativeRuntimeMemoryFor(sh);if(h){const b=h.bytes(sh,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof sh.field2ac==='object')return sh.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]];return sh['field'+offset.toString(16)];};
 // PlanGoToSprite's off-screen test (55bcc0): the draw rectangle (+28 = +140) wholly outside Shell +2ac..+2b8.
 const outside=s=>{const sh=shell();return edge(sh,0x2ac)>=s.field148||edge(sh,0x2b0)>=s.field14c||edge(sh,0x2b4)<=s.field140||edge(sh,0x2b8)<=s.field144;};
 // The hosts this game can make: the species Shell +278 allows (CreateHostCharacter) with its breed installed (4bb900),
 // and not one switched off in Local Files' Hosts folder (native-content-switch.js); off: those switched off instead.
 function choices(key,off=false){const mode=shell().field278,breeds=createNativeHostCharacter(world);
  return(hostsOf.get(key)??[]).filter(host=>(host.species==='dog'?mode!==0:mode!==1)&&(world.nativeContentSwitch?.has('hostz',host.lnz)===true)===off&&(()=>{try{breeds.breedLoadInfo(host.breedId);return true;}catch{return false;}})()).map(host=>({id:`${key}-${host.species}`,species:host.species}));}
 // Which host it is: the kind it was made as, else its breed module (the same file whichever folder it came from).
 function identify(key,host){const kind=nativeRoomHostKind(host);if(kind)return`${key}-${kind}`;const name=getNativeBreedVtableEvidence(host.execution.field0)?.name;const row=(hostsOf.get(key)??[]).find(h=>`${h.breed}.${h.species==='dog'?'dog':'cat'}`===name);return row?`${key}-${row.species}`:null;}
 // Leaving: marked for deletion (+6c(1)), or +4b8a with goal 34 toward the utility sprite or goal 42 in its
 // walk-off phase 3. Arriving: the entry countdown (+4928, 57e710) or still wholly off screen.
 function state(host){const s=host.execution;if(low(s.flag1c8))return'leaving';
  if(low(s.flag4b8a)&&(s.field3d50?.field14??[]).some(g=>g&&((g.field4===34&&g.field8?.fieldc===s.field4aec)||(g.field4===42&&g.field3c===3))))return'leaving';
  return s.field4928>0||outside(s)?'arriving':'present';}
 // CreateHostCharacter's count: 41b990 on the current Area with PetzMatch 5a76e0 (above 1 the player's pets only).
 function pets(playersOnly){const frames=createNativeWorldFrameOutput(world),predicate=frames.constructPredicate({},0);predicate.field0={address:0x5a76e0};
  let count;try{count=createNativeSceneCandidateQuery(world).count(world.global66a820,predicate,0);}finally{frames.destroyPredicate(predicate);}return playersOnly?count-nativeRoomHosts(world).length:count;}
 function policy(area){const allowed=nativeRoomHostAllowed(world,area);if(allowed===null)return low(shell().flag3f0)?'allOff':null;return allowed?null:world.nativeHostOptions?.snapshot?.().disableAll===true?'allOff':'policy';}
 // A mini-game controller (Area +9d4) whose +14 is set: Arabia's RunUpdate and Wild West's MakeHostCharacter wait.
 function miniGame(area){const c=area.field9d4;if(nil(c))return false;const h=nativeRuntimeMemoryFor(c);return h?h.bytes(c,0x14,1)[0]!==0:low(c.flag14);}
 // The hosts here: the pointer's (the newest) and, when a room let one go, the other live hosts of the roster.
 function present(room){const own=room.area[ROOMS[room.key][0]]?.fieldc,others=nativeRoomHostLimit(world)>1||nativeRoomHostsParked(world,room.area)?nativeRoomHosts(world).filter(host=>host!==own):[];return nil(own)?others:[...others,own];}
 function status(room){
  const most=visits();
  const slots=ROOMS[room.key];if(!slots)return{choices:[],hosts:[],current:null,visits:most,...browserCheatHostButtons()};
  if(room.area!==world.global66a820)return{choices:[],hosts:[],current:null,visits:most,...browserCheatHostButtons({changing:true})};
  const limit=nativeRoomHostLimit(world),here=present(room).map(host=>({id:identify(room.key,host),state:state(host),held:host.execution.field3c38===world.global66a338})),ids=new Set(here.map(host=>host.id));
  const all=choices(room.key),offered=limit>1?all.filter(choice=>!ids.has(choice.id)):all,unticked=choices(room.key,true).filter(choice=>!ids.has(choice.id)),hosts=here.map(host=>({...host,send:browserCheatHostButtons({choices:all.length,hosts:[host]}).send}));
  const buttons=browserCheatHostButtons({choices:offered.length,policy:policy(room.area),hosts:here,limit,miniGame:miniGame(room.area),pets:here.length>=limit||most.withManyPets?0:pets(limit>1)});
  if(!all.length&&!unticked.length&&!here.length)buttons.call={allowed:false,reason:'noHosts'};
  // No host is left to call only because the others are switched off in Local Files' Hosts folder.
  else if(unticked.length&&!offered.length&&(buttons.call.reason==='noHosts'||(buttons.call.reason==='full'&&here.length<limit)))buttons.call={allowed:false,reason:'localFiles'};
  return{choices:offered,unticked:unticked.length,hosts,current:hosts[0]??null,visits:most,...buttons};
 }
 function callHost(room,hostId){
  const now=status(room);if(!now.call.allowed)throw Error(now.call.reason);const chosen=now.choices.find(choice=>choice.id===hostId);if(!chosen)throw Error('changed');
  const area=room.area,[link,visit]=ROOMS[room.key];if(!nil(area[link].fieldc)&&!list.vacancy(area,area[link]))throw Error('full'); //above 1 the pointer lets its host go
  const before=area[visit];let host=null;area[visit]=0;world.nativeHostCharacterCall=Object.freeze({species:chosen.species});
  try{createNativeSceneAreaVirtuals(world).invoke(area,area.field0,0x138);host=area[link].fieldc;} //MakeHostCharacter
  finally{delete world.nativeHostCharacterCall;if(nil(host))area[visit]=before;}
  if(nil(host))throw Error('noArrival');
 }
 // GoalToken 51a460(id, priority, first, second, +28, +2c, +30) through GoalManager +10, as EmotionFear adds it.
 function* addGoalTask(owner,id,priority,firstTarget,secondTarget,a28,a2c,a30){
  const heap=nativeRuntimeMemoryFor(owner),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const goal=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));let live=true,made=null;
  try{links.assign(second,secondTarget);links.assign(first,firstTarget);
   createNativeGoalTokens(owner,world).constructParameterizedGoal(goal,id,priority,first,second,a28,a2c,a30);live=false;made=goal;
   yield* createNativeGoalInsertion(owner,world).addGoalTask(owner.execution.field3d50,goal);notifications.destroyGoal(goal);made=null;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(made)notifications.destroyGoal(made);if(live){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
 }
 // Send back the chosen host (hostId), or the first when none is named.
 function sendHost(room,hostId){
  const now=status(room),index=hostId===undefined?0:now.hosts.findIndex(host=>host.id===hostId);if(!now.hosts.length)throw Error(now.send.reason);if(index<0)throw Error('changed');
  if(!now.hosts[index].send.allowed)throw Error(now.hosts[index].send.reason);
  const host=present(room)[index],s=host.execution,t=s.field0,m=s.field3d50;
  const anchor={get field0(){return s.field4b70;},set field0(x){s.field4b70=x;},get field4(){return s.field4b74;},set field4(y){s.field4b74=y;}};
  createNativePetBiorhythmPosition(world).invoke(host,t,0x984,m.field10,anchor); //GetAnyOffEdgePoint into +4b70/+4b74
  createNativeAlpoDrawPoint(s.field4aec,world).setDrawPoint({},s.field4b70,s.field4b74); //utility +38
  const utility=s.field4aec;createNativePetAreaExit(world).invoke(host,m,m.field0,0x34,-1,0); //GoalManager +34(-1, 0)
  createNativePetGoalPause(world).child(host,t,0x3a0,5,0x29a);s.flag4b8a=1; //DetachSprites
  runNativeSynchronousTask(addGoalTask(host,34,99,utility,empty(),s.field3e04,-1,-1));
 }
 return Object.freeze({status,call:callHost,send:sendHost,visits});
}
