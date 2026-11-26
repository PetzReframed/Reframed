import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {registerToys} from './native-scene-travel-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeBallStaticGlobals} from '../../web/petz/native-adoption-ball-update.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativePersonalityStartup} from '../../web/petz/native-personality-startup.js';
import {createNativePetGoalTargetInfo} from '../../web/petz/native-pet-goal-target-info.js';
import {createNativePetSocialPair} from '../../web/petz/native-pet-social-pair.js';
import {createNativePersonalityPairWriting} from '../../web/petz/native-personality-pair-writing.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {nativeRuntimePointerKey} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaCaseMovement} from '../../web/petz/native-area-case-movement.js';
import {createNativePetTargetGate} from '../../web/petz/native-pet-target-gate.js';

// Two friendly dogs playing catch (Goal tossSpriteWithPet, GoalTossSpriteWithPet 54f880, and Plan 98, 56ca30) in a
// world of ordinary updates: the thrower holds the toy at the bottom left of the view and throws it (State 79,
// 4fb250), the other dog waits facing it (State 80, 4fb430) and catches it once the thrower is four frames from the
// end of its throw (State 81, 4fb5d0): on its second update it makes the thrower let go (+3a0), takes the toy in its
// own mouth (AttachSprite, Pet +394, 4b6c90) and hands it its +274. It then throws back, or on a 15% roll ends the game.
// The test plays until one catch takes the toy from the throwing dog's mouth into the catching dog's mouth and that
// dog then throws back or ends the game.
//
// The two dogs are the test dog pair, built through the port's adoption (native-built-pet-fixture.js), in one Family
// Room; the startup fixture's cat is put away first, so only the dogs play. How the game starts:
// - The first dog's goal is started directly, as an event reaction adds a goal (GoalToken 51a460 through GoalManager
//   +10): Goal tossSpriteWithPet with the toy, the other dog and role 1 (+28), at the priority its filter (54f2e0)
//   gives, 98. Waiting for a dog to choose it by itself (Event 19 and a personality roll, with the toy drawn among
//   every toy it knows) takes thousands of updates of other play.
// - The other dog joins by itself: Plan 98 phase 8 sends it Event 29 (0x1d) with the toy and the thrower, and its own
//   event dispatch, GoalManager +3c and the same filter add Goal tossSpriteWithPet with role 0, which goes straight to
//   the catching phases (40..52). For that the two dogs are friends and know the toy, as two dogs that play together
//   are: the filter asks MatchRelationships (551d70) for relationship type 1 or 2 both ways, which SetFreshPetAffinity
//   (575400) draws when two pets meet, so the pair is given type 1 after that draw; and GoalManager +3c and the event
//   dispatch go on only for a toy the dog knows, which each dog learns as investigating a toy ends (LearnAboutSprite
//   530170). The catcher's filter refuses a toy of weight (adjective 8) 50 or more, so a toy drawn that heavy is
//   placed again. When the other dog answers with another goal, or a game ends before such a catch, the first dog
//   invites again (see invite below).
// Nothing else is assigned: the mouse rests and only platform time advances, 100 ms per update.
//
// The Case. AttachSprite asks Pet +350 (4b6cff), whether the Case is in the room, and then whether the toy and the
// grabbing dog are each on the Case, Pet +354 (4b59e0: the sprite's rectangle overlaps the Case's columns and its
// bottom lies below the Case's top less half the sprite's height) at 4b6d10 and 4b6d1f, and returns without taking the
// toy when the two differ (4b6d25 cmp, 4b6d27 jne). The thrower stands at the bottom left of the view (Plan 98 phase
// 0, left + 50, bottom - 150), where the Case is when it arrives. A thrown toy is still held: the throw's script
// carries it towards the catcher, so beside the Case the toy in the air and the catcher are often on different sides
// of the rule, and many catches are refused, as in the original. Seen in the port: toy [211,421,233,443] on the Case's
// rows and dog [350,590,484,707] below them, or toy [117,369,139,391] above them and dog [204,540,340,654] on them,
// with the Case at [151,436,458,668]. Every grab of the toss states is recorded with those inputs, and every test
// requires each grab to be refused exactly when one of AttachSprite's refusals applies.
// - The catch tests put the Case at the right edge of the view first, where a player may keep it: the player carries
//   the Case like a toy (Sprite_Case::RunClicksGrabbed 4e2090, RunClicksDropped 4e20b0), and its place is saved as
//   "Case Spot", written by its destruction and read by its initialization. The test moves it through the Case's own
//   SetDrawRect (+2c) and FixRects (+1ac, 4e26c0), the calls Sprite_Case::AreaMoveCode (4e32b0) makes to move it.
//   The throw and the catch then lie clear of it, and the first catch takes the toy.
// - The Case test leaves the Case where it arrives and requires at least one grab refused by the Case rule and one
//   that takes the toy.
//
// The Hermit Crab. A toss goal with a crab goes on only while a pet holds the crab or the crab is out of its shell.
// Pet +35c (CharacterSprite::IsSpriteInStrongContainer1, 4b5c00), which the toss filter (54f2e0) asks of a supplied
// toy and the goal asks as it starts with role 1 (54f880, which then ends it at once, status 5), answers true for a
// sprite of adjective 2 = 10, the crab, whose walking byte +3c6c is clear, unless a pet holds it (its first test,
// GetSpriteHoldingThis and the holder's +10). Out of its shell the crab cannot be picked up: Sprite_Crab::Open (498100)
// and RunUpdate (497890) clear its +214 through +218(0), so AttachSprite refuses it (4b6cf5), and a pet that reaches it
// sends it back into its shell. A crab placed on the floor stays in its shell for 300 to 2299 updates (Sprite_Crab
// 4974b0). Its test checks +35c's answer for the crab on the floor and in the first dog's mouth, and before
// each invitation puts the crab in the first dog's mouth as State 18 (4fb880) holds a toy it picks up: Pet +394 at the
// carrying ball, +3cb0, which ResetDockingVariables (4f5ba0) sets to MapFromUBall 3 (4f5bda..4f5bfa; 4fb9e0..4fb9fc),
// once the Case rule above lets the dog take it (the other dog lets go first, +3a0, as in State 81). A sprite held at
// any other ball, as at the catching ball State 81 grabs with (MapFromUBall 20, 4fb689..4fb697), is let go when a goal
// is added at the top in place of a temporary one (+138 set): AddGoal (51b7c0) then calls MaybeAddPauseGoal (551fd0),
// which calls +3a0 unless +3310 is MapFromUBall 3 (55203c..55205d). Held at the catching ball, the crab can thus fall
// as the toss goal is added, and the goal then finds it in its shell on the floor and ends.
// Even held, the crab does not get a game going. playWithSprite's filter (545ac0) gives a sprite of adjective 36 above
// 50 (the crab's is 75) priority 99 unless Shell +2b is set, and a dog soon takes up playWithSprite with the crab. At
// 99 that goal takes the top from the toss goal (98), which is temporary (+138, set by 54f880 as it starts), so AddGoal
// overwrites it (51b977..51b984). The other dog, playing with the crab at 99, does not take up the toss goal Event 29
// offers. The crab's test requires the +35c answers and the first dog's toss goal giving way to playWithSprite with the
// crab at priority 99, not a catch.
//
// The view is 1024 by 768, as in tests/petz/native-pet-tug-pointer-original.test.mjs. In a 640 by 480 view the
// throwing spot is row 330, near the floor's far edge, and the catcher can wait in State 8 (StateWaitBelowHorizon,
// 527af0) on its way to its place (Plan 98 phase 45) and never reach phase 52, so no throw comes.
// PETZ_TOSS_CATCH_UPDATES bounds the updates after the first invitation (6000).
// Production's automatic-stack providers, both the ones a loop installs and the ones assigned one by one (the Snowball
// goal's among them), as native-saved-pet-world-fixture.js installs them with its startup mice.
const applicationSource=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
const productionStackNames=[...new Set([...[...applicationSource.matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1))),...[...applicationSource.matchAll(/getNative(\w+)StackBytes[=:]/g)].map(m=>m[1])])];
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const TOSS_GOAL=101; // goal registry index of tossSpriteWithPet (class 20103)
const TOSS_PLAN=98;
const PLAY_GOAL=70; // playWithSprite
const toCrab=r=>r.goal===PLAY_GOAL&&r.priority===99&&r.toy; // a give-way record (playCatch's gaveWay) to the crab
const [THROW,WAIT,CATCH]=[79,80,81];
const UPDATES=Number(process.env.PETZ_TOSS_CATCH_UPDATES??6000),GAMES=8,VIEW=[1024,768];

// caseAside: the Case goes to the right edge of the view before the game (the catch tests); otherwise it stays where it
// arrives (the Case test). held: the first dog has the toy in its mouth at each invitation (the Hermit Crab, above).
async function playCatch(context,toyName,{caseAside=true,held=false}={}){
 let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,displaySize:VIEW,primaryPet:BUILT_PETS.maleDog,companionPet:BUILT_PETS.femaleDog,afterLiveTicks:async owners=>{
  const {world,heap,shell,actor:first,companionActor:second,filesystem,area}=owners;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of[...productionStackNames,'PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate','PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot','WildWestFind','PetSocialPair','PetGoalTargetInfo','PersonalityPairWrite'])world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  world.getNativeNullSprite??=()=>world.global66acf8;
  // Production's Oberon initialization constructs the global banner (66a240, 4b3d10/4b3f10); the minimal startup
  // fixture leaves it null.
  if(world.global66a240===null||world.global66a240===undefined){
   world.getNativeBannerSpriteInitializationStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
   world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
  }
  for(const[name,value]of Object.entries(createNativeBallStaticGlobals()))world[name]??=value; // production's static initializer
  // Scripts can name sounds that no original module contains; the native catch continuation skips them, as
  // production's diagnostics handler does.
  const missingSounds=new Set(),strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(actor,code,detail)=>{if(code!=='sound-file-not-found')return strict(actor,code,detail);missingSounds.add(detail.filename);};
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  const written=[];
  async function commitNativeWrite(intent){assert.equal(intent.kind,'write');written.push(intent.relativePath);}
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  // The startup fixture's cat leaves through PetSprite deletion with its own save, as a pet put away does.
  const registry=world.global66a810,pets=()=>heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(a=>a&&isNativeBreedVtable(a.execution?.field0));
  for(const other of pets().filter(a=>a!==first&&a!==second)){await finish(createNativePetDestruction(world).deletePetTask(other,1));assert.ok(!live(other),'the startup cat has left');}
  assert.ok(pets().length===2&&pets().includes(first)&&pets().includes(second),'only the two dogs are in the room');
  // Every update counts, the waits between games included; the stack check starts with the first invitation.
  const update=createNativeWorldUpdate(shell,world);let tick=0,baseline=null,unbalanced=null;
  const step=async()=>{tick++;await finish(update.updateTask());elapsed+=100;if(baseline&&unbalanced===null&&JSON.stringify(heap.stackDiagnostics())!==JSON.stringify(baseline))unbalanced={tick,stack:heap.stackDiagnostics()};};
  const goals=p=>p.execution.field3d50.field14.filter(g=>g&&g.field4>0),top=p=>goals(p)[0]??null,toss=p=>goals(p).find(g=>g.field4===TOSS_GOAL)??null;
  // Both dogs have walked in through the Door (State 16 with the GoalManager off) and run their own goals.
  const ready=p=>p.execution.field3d50.flag20&&p.stateMachine.field4!==16;
  for(let n=0;n<600&&!(ready(first)&&ready(second));n++)await step();
  assert.ok(ready(first)&&ready(second),'both dogs have walked in');
  // A game starts with dogs free for it: neither runs a goal of priority 99 or more (the toss goals have 98).
  const busy=p=>(top(p)?.field38??0)>=99,waitIdle=async()=>{let n=0;for(;n<300&&(busy(first)||busy(second));n++)await step();return n;};
  await waitIdle();const settle=tick;
  // The catch tests keep the Case clear of the throw (see above): it goes to the right edge of the view and keeps its rows.
  const kase=world.global66ab54,caseRect=()=>{const s=kase.execution;return[s.field140,s.field144,s.field148,s.field14c];},caseArrived=caseRect();
  if(caseAside){
   const [left,top,right,bottom]=caseArrived,edge=(shell.field2ac.right-20)|0,cases=createNativeAreaCaseMovement(world);
   cases.invoke(kase,kase.execution.field0,0x2c,{field0:(edge-(right-left))|0,field4:top,field8:edge,fieldc:bottom});cases.invoke(kase,kase.execution.field0,0x1ac,1);
   assert.ok(caseRect()[0]>(shell.field2ac.right>>1),'the Case is in the right half of the view');
  }

  await registerToys(owners,[toyName]);
  let toy=null;const weights=[];
  for(let attempt=0;attempt<6&&!toy;attempt++){
   const made=createNativeHostToyInitialization(world).initialize(area,ansi(toyName),0,{field0:420+attempt*40,field4:390});assert.ok(made,`the ${toyName} is placed`);
   weights.push(made.execution.field3ae4);if(made.execution.field3ae4<50)toy=made; // adjective 8 at +3ac4+8*4
  }
  assert.ok(toy,`a ${toyName} light enough to catch: weights ${weights}`);
  const links=createNativeReferenceLink(world),personalities=createNativePersonalityStartup(world),guid=p=>heap.bytes(p,0x39b4,16);
  function learn(pet,target){
   const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(let n=0;n<16;n+=4)views.pointers.add(n);
   const ref=constructNativeSpriteReference(views.record(0,16));links.assign(ref,target);
   try{personalities.learn(pet.execution.field3d44,ref);}finally{links.destroy(ref,0);heap.releaseStackStorage(raw);}
  }
  for(const pet of[first,second])learn(pet,toy);
  const targetInfo=createNativePetGoalTargetInfo(world),social=createNativePetSocialPair(world),pairs=createNativePersonalityPairWriting(world),drawn=[];
  for(const [a,b] of[[first,second],[second,first]]){
   const pair={field0:-1,field4:-1};if(!targetInfo.pair(a.execution.field3d44,guid(b),pair)){social.initialize(a,b);targetInfo.pair(a.execution.field3d44,guid(b),pair);}
   drawn.push([pair.field0,pair.field4]);pairs.set(a.execution.field3d44,guid(b),{field0:1,field4:0});
  }

  const roles=new Map([[first,'first'],[second,'second']]),other=p=>p===first?second:first;
  // One pointer, whichever view of it: compared without issuing a token (native-runtime-memory.js).
  const same=(a,b)=>a===b||(a!=null&&b!=null&&nativeRuntimePointerKey(a)===nativeRuntimePointerKey(b)),dogOf=a=>[first,second].find(p=>same(p,a))??null;
  const holder=()=>same(first.execution.field32fc,toy)?first:same(second.execution.field32fc,toy)?second:null,mouth=()=>roles.get(holder())??null;
  // Every AttachSprite (Pet +394) of the toss states on the toy, with the inputs of its refusals in order (4b6ca4 +358,
  // 4b6cc5 and 4b6cda +18c, 4b6ced +214, then the Case rule above) and whether the toy ended in that dog's mouth. The
  // hook answers through the port's own pickup attachment, so the game runs exactly as without it.
  const grabs=[],plain=createNativePetPickupAttachment(Object.assign(Object.create(world),{invokeNativePickupAttachmentVirtual:undefined}));
  const rect=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];};
  let lastHolder=null;const cameFrom=new Map(),lastState=new Map();
  function inspect(pet){
   const v=(a,slot,...args)=>plain.invoke(a,a.execution.field0,slot,...args),kase=world.global66ab54;
   const row={tick,by:roles.get(pet),state:pet.stateMachine.field4,from:roles.get(lastHolder)??null,enteredFrom:cameFrom.get(pet)??null,otherState:other(pet).stateMachine.field4,
    restricted:Number(v(pet,0x358,toy))&255,weight:v(toy,0x18c,8),grabbable:Number(v(toy,0x214))&255,shelf:Number(v(pet,0x350))&255};
   if(row.shelf){row.toyOnCase=Number(v(pet,0x354,toy,1))&255;row.dogOnCase=Number(v(pet,0x354,pet,1))&255;}
   Object.assign(row,{dog:rect(pet),toy:rect(toy),case:kase?rect(kase):null});return row;
  }
  world.invokeNativePickupAttachmentVirtual=(actor,table,slot,...args)=>{
   const pet=slot===0x394&&same(args[0],toy)?dogOf(actor):null,row=pet&&[THROW,CATCH].includes(pet.stateMachine.field4)?inspect(pet):null;
   const result=plain.invoke(actor,table,slot,...args);
   if(row){row.took=same(pet.execution.field32fc,toy);grabs.push(row);}
   return result;
  };

  const notifications=createNativePetGoalNotification(world),games=[];
  // held: the toy goes into the first dog's mouth at the carrying ball once AttachSprite's Case rule lets the dog take
  // it (waited: the updates that took at the first gift). At the first gift +35c answers for the toy on the floor (the
  // Hermit Crab in its shell: +3c6c clear) and then in the dog's mouth.
  const gate=createNativePetTargetGate(world);let crab=null,waited=null;
  async function give(){
   const v=(a,slot,...args)=>plain.invoke(a,a.execution.field0,slot,...args),onCase=a=>Number(v(first,0x354,a,1))&255;
   const floor={inShell:heap.bytes(toy,0x3c6c,1)[0]===0,refused:gate.test(first,toy)};
   let n=0;for(;n<200&&(Number(v(first,0x350))&255)&&onCase(toy)!==onCase(first);n++)await step();waited??=n;
   if(same(second.execution.field32fc,toy))v(second,0x3a0,-1,0x29a);
   v(first,0x394,toy,v(first,0xe8,3),0,-1,0,1,0);
   crab??={floor,mouth:{held:same(first.execution.field32fc,toy),refused:gate.test(first,toy)}};
  }
  // The first dog's goal, as an event reaction adds one. The other dog may take up another goal instead (GoalManager
  // +48 draws among every goal that answers the event, by score) or be busy; the first dog's plan then fails at phase
  // 17. A game can also end, on the 15% roll, before a catch takes the toy from mouth to mouth. Either way the first dog
  // invites again, up to eight games.
  async function invite(){
   const idle=await waitIdle();if(held&&!same(first.execution.field32fc,toy))await give();
   const raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw);for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
   const token=notifications.projectGoal(views,0),partner=constructNativeSpriteReference(views.record(0x150,16)),target=constructNativeSpriteReference(views.record(0x140,16));
   links.assign(partner,second);links.assign(target,toy);
   createNativeGoalTokens(first,world).constructParameterizedGoal(token,TOSS_GOAL,98,target,partner,1,-1,-1);
   runNativeSynchronousTask(createNativeGoalInsertion(first,world).addGoalTask(first.execution.field3d50,token));notifications.destroyGoal(token);heap.releaseStackStorage(raw);
   assert.ok(toss(first),'the first dog has the toss goal'+(held?`; the toy in its mouth: ${same(first.execution.field32fc,toy)}`:''));games.push({tick,idle,invited:null,answer:null,joined:null});
  }

  const timeline=[],seen=new Map();let exchange=null,failure=null;
  // held: the goal that has the top of the first dog's list when its toss goal, on top until then, leaves the list,
  // with its priority and whether its target is the toy.
  const gaveWay=[];let tossOnTop=false;
  function observe(){
   if(held){const g=top(first);if(tossOnTop&&!toss(first)&&g)gaveWay.push({tick,goal:g.field4,priority:g.field38,toy:same(g.field14,toy)});tossOnTop=g?.field4===TOSS_GOAL;}
   for(const [pet,role] of roles){
    const state=pet.stateMachine.field4,g=top(pet),key=[state,g?.field4,g?.field44,g?.field78].join('|');
    if(lastState.get(pet)!==state){cameFrom.set(pet,lastState.get(pet)??null);lastState.set(pet,state);}
    if(seen.get(pet)!==key){seen.set(pet,key);timeline.push([tick,role,state,g?`${g.field4}/${g.field44}/${g.field78}`:'-',mouth()]);}
   }
   const game=games.at(-1),invited=toss(first),answered=toss(second);
   // Plan 98 phase 8 sends Event 29; by phase 12 the other dog has had it, and its goals show its answer.
   if(game.invited===null&&invited&&invited.field44===TOSS_PLAN&&invited.field78>=12)game.invited=tick;
   if(game.invited!==null&&game.answer===null&&tick>=game.invited+20)game.answer=goals(second).map(g=>`${g.field4}/${g.field38}/${g.field44}/${g.field28}`);
   if(game.joined===null&&answered&&answered.field28===0)game.joined=tick;
   // The catch: a State 81 grab that took the toy from the mouth of the other dog, which was throwing (State 79),
   // while the catcher had been waiting (State 80).
   if(exchange===null){const row=grabs.findLast(r=>r.tick===tick&&r.state===CATCH&&r.took&&r.from!==null&&r.from!==r.by&&r.otherState===THROW&&r.enteredFrom===WAIT);if(row&&mouth()===row.by)exchange={...row,next:null};}
   else if(exchange.next===null){const catcher=exchange.by===roles.get(first)?first:second;if(catcher.stateMachine.field4===THROW)exchange.next={tick,kind:'throws back'};else if(!toss(catcher))exchange.next={tick,kind:'ends the game'};}
   lastHolder=holder();
  }
  // AttachSprite's refusals in its order (4b6cac +358, 4b6cce weight 100, 4b6ce3 adjective 2 = 16, which none of these
  // toys has, 4b6cf5 +214, 4b6d27 the Case rule): a grab must take the toy exactly when none applies.
  const takes=r=>!(r.restricted||r.weight===100||!r.grabbable||(r.shelf&&r.toyOnCase!==r.dogOnCase)),byCase=r=>!r.took&&r.shelf&&r.toyOnCase!==r.dogOnCase;
  // The catch tests end once the catch took the toy from mouth to mouth and the catcher threw back or ended the game;
  // the Case test once it saw a catch refused by the Case rule and a grab that took the toy; the crab's test once the
  // toss goal gave way to playWithSprite with the crab at priority 99.
  let shown=null;const caseMisses=()=>grabs.filter(r=>r.state===CATCH&&byCase(r));
  const done=()=>{if(held)return gaveWay.find(toCrab)?.tick??null;if(caseAside)return exchange?.next?exchange.next.tick:null;if(shown===null&&caseMisses().length&&grabs.some(r=>r.took))shown=tick;return shown;};
  try{
   await invite();baseline=heap.stackDiagnostics();const begin=tick;
   while(tick-begin<UPDATES){
    await step();observe();
    if(done()!==null&&tick>=done()+40)break;
    if(done()===null&&!toss(first)&&!toss(second)&&games.length<GAMES)await invite();
   }
  }catch(error){failure=error;}
  const contrary=grabs.filter(r=>r.took!==takes(r));
  outcome={toy:toyName,caseAside,held,crab,waited,gaveWay,view:VIEW,shellView:{...shell.field2ac},caseArrived,caseAtEnd:caseRect(),weights,settle,drawn,games,exchange,grabs:grabs.length,taken:grabs.filter(r=>r.took).length,refusedByCase:grabs.filter(byCase).length,catchesRefusedByCase:caseMisses().length,contrary,ticks:tick,unbalanced,missingSounds:[...missingSounds],written,failure:failure?String(failure.message).slice(0,400):null};
  // Reported here, before the fixture retires the dogs, so that a stop is reported even if the retirement fails.
  const lines=timeline.length>500?[...timeline.slice(0,150),'...',...timeline.slice(-350)]:timeline;
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('toss grabs '+JSON.stringify(grabs));
  context.diagnostic('timeline [update, dog, state, top goal/plan/phase, toy in the mouth of] '+JSON.stringify(lines));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  return{commitNativeWrite,companionRetired:!live(second),primaryRetired:!live(first)};
 }});
 if(outcome===null)return; // the runner skipped: no imported originals or project Python
 const x=outcome.exchange;
 assert.equal(outcome.failure,null,'nothing stops the game');
 assert.deepEqual(outcome.contrary,[],'every grab of the toss states takes the toy exactly when none of AttachSprite\'s refusals applies (the Case rule: 4b6cff..4b6d27)');
 if(held){
  assert.deepEqual(outcome.crab,{floor:{inShell:true,refused:true},mouth:{held:true,refused:false}},'+35c (4b5c00) refuses the Hermit Crab in its shell on the floor and takes it in the first dog\'s mouth');
  assert.ok(outcome.gaveWay.some(toCrab),'the first dog\'s toss goal gives way to playWithSprite with the crab at priority 99 (adjective 36 above 50: 545ac0)');
 }else{
  assert.ok(outcome.games.some(g=>g.invited!==null),'the first dog picks the toy up and reaches Plan 98 phase 12, past the invitation (Event 29)');
  assert.ok(outcome.games.some(g=>g.joined!==null),'the other dog answers an invitation with its own toss goal, role 0');
  if(caseAside){
   assert.ok(x,'a dog waiting in State 80 catches (State 81) the toy the other dog is throwing (State 79), from its mouth into its own');
   assert.ok(x.next!==null,'and then throws back (State 79) or ends the game');
  }else{
   assert.ok(outcome.catchesRefusedByCase>0,'beside the Case a catch (State 81) is refused because the toy and the catching dog are not both on the Case or both off it');
   assert.ok(outcome.taken>0,'and a grab with both on it or both off it takes the toy');
  }
 }
 assert.equal(outcome.unbalanced,null,'no automatic storage is left registered');
}

// The toy kinds the toss filter can pick and the catcher's filter takes (adjective 0 = 6, adjective 2 not 16 or 28,
// weight under 50), by the class whose +274 State 81 asks. A ball and a Family Room toy run by default; set
// PETZ_TOSS_CATCH_ALL=1 for every other class. The Hermit Crab has its own test (see above).
const DEFAULT=[['a ball','Tennis Ball'],['a Family Room toy','Arrowhead']];
const MORE=[['a chew toy','Chewy Sneaker'],['a doll','Scarecrow Ragdoll'],['a Flying Disk','Green Flying Disk'],['the Yarn Ball','Yarn Ball'],['a feather','Purple Feather'],['a message bottle','Green Message Bottle'],['a snowball','Snowballz'],['a 3D toy','Bone']];
const needsGame=!process.env.PETZ_GAME_DIR&&'set PETZ_GAME_DIR to the original Petz 5 installation';
for(const [kind,name] of DEFAULT)test(`two friendly dogs play catch with ${kind} (${name}): a throw, the wait, a catch from mouth to mouth and the throw back or the end`,{skip:needsGame},context=>playCatch(context,name));
test('beside the Case a catch takes the toy exactly when the toy and the catching dog are both on the Case or both off it (Tennis Ball)',{skip:needsGame},context=>playCatch(context,'Tennis Ball',{caseAside:false}));
const needsAll=process.env.PETZ_TOSS_CATCH_ALL!=='1'&&'set PETZ_TOSS_CATCH_ALL=1 for every toy class';
for(const [kind,name] of MORE)test(`two friendly dogs play catch with ${kind} (${name})`,{skip:needsGame||needsAll},context=>playCatch(context,name));
test('the Hermit Crab: +35c refuses it in its shell on the floor and takes it in a dog\'s mouth, and the toss goal of the dog holding it gives way to playWithSprite with the crab at priority 99',{skip:needsGame||needsAll},context=>playCatch(context,'Hermit Crab',{held:true}));
