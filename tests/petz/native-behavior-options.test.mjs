// Behavior Options (port addition): the catalog, the stored choice and the veto in GoalManager::SearchGoals 51c450.
// No original file is read here. The pets are stand-ins of the two base classes (CatSprite 5b88c0, DogSprite
// 5b92d8); pets of all four kinds adopted through the port's own code are in native-behavior-options-original.test.mjs.
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalManagerCandidates,nativeGoalRequestRow} from '../../web/petz/native-goal-manager-candidates.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_BEHAVIOR_GOALS,NATIVE_BEHAVIOR_SPECIES,nativeBehaviorGoals,nativeBehaviorVeto,nativeBehaviorSpecies,nativeGoalVetoed,normalizeNativeBehaviorOff} from '../../web/petz/native-behavior-options.js';
import {createBrowserBehaviorSettings,BROWSER_BEHAVIOR_OPTIONS_KEY} from '../../web/petz/browser-behavior-options.js';
import {NATIVE_BEHAVIOR_REGISTRY_DATA} from '../../web/petz/native-behavior-registry-data.js';
import {NATIVE_DEFAULT_GOAL_LIBRARY_ID,NATIVE_GOAL_LABELS} from '../../web/petz/native-goals.js';

const CAT={address:0x5b88c0},DOG={address:0x5b92d8},PET={address:0x5b7e28};
const LOCKED=[20025,20045,20060,20061,20065,20068,20088,20100];
// The 31 goals whose Filter is the constant 53ccf0: the program starts them itself, so they have no row.
const GAME_STARTED=['actNeglected','adoptionKitFaceoff','bringSpriteToSprite','bringToyInShame','carryPet','clothed','emotional','enterPetDoor','exploreOceanWaves','goToOpenFullscreenArea','goToSprite','greetNewSpecies','greetUser','hostPassThrough','insanity','investigateSprite','lonely','lookAroundAtToys','metascript','mountSprite','nudged','painted','pause','postMating','reactToSound','reactToYesNo','sleepwalk','sprayed','ssBringProp','ssIdle','trainTricks'];
const registered=new Map(NATIVE_BEHAVIOR_REGISTRY_DATA.goal.map(row=>[row.stores.find(([offset])=>offset===40)[2],row.name]));
const ids=species=>nativeBehaviorGoals(species).map(goal=>goal.id);

// goals: [class id, weight, random draws its Filter makes]. The Filter and willingness are recorded stand-ins; the
// enumeration, its rows and its GoalTokens are the real 51c450.
function fixture(table,goals,{library=NATIVE_DEFAULT_GOAL_LIBRARY_ID}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),views=createNativeHeapRecordViews(heap,alloc(0x24));for(const n of[0,4,0x10])views.pointers.add(n);
 const manager=views.record(0,0x24),owner={execution:{field0:table,field3d44:{personality:true}}},head={field0:{address:0x5a76ac}};head.field4=head;head.field8=head;const target={field130:{field4:0},head};
 Object.assign(manager,{field0:{address:0x5bf1ec},field4:alloc(1),field8:0,fieldc:0,field10:owner});
 const events=[],descriptors=goals.map(([classId,weight,draws],i)=>({field0:{address:100+i},field20:i+10,field1c:`goal${i}`,field24:library,field28:classId,weight,draws}));
 let seed=12345,drawn=0;const next=()=>{drawn++;seed=(Math.imul(seed,214013)+2531011)|0;return(seed>>>16)&0x7fff;};
 const world={...heap.hostServices,global66acf8:null,global66b0c0:descriptors,global66b0c4:descriptors.length,getNativeGoalManagerCandidatesStackBytes:n=>new Uint8Array(n).fill(165),resolveReferenceLinkHead:value=>value.head,
  invokeNativeGoalCandidateDescriptorVirtual(d,_table,_slot,_actor,_mode,priority,out){let sum=0;for(let i=0;i<d.draws;i++)sum+=next();events.push(['filter',d.field28,sum]);out.value=priority+1;return d.weight;},
  evaluateNativePersonalityGoalWillingness52fcd0:(_personality,token)=>{events.push(['willing',token.field4]);return 100;}};
 const run=()=>{createNativeGoalManagerCandidates(world).enumerate(manager,1,7,target,null);
  return{events,rows:Array.from({length:manager.field8},(_,i)=>{const r=nativeGoalRequestRow(manager.field4,i);return[r.field4,r.field34,r.field38];}),drawn,seed,frames:heap.stackDiagnostics().frames};};
 return{world,owner,descriptors,run};
}
// chaseSprite 20015, idle 20045 (locked), hairball 20042 (Catz only), burySprite 20010 (dog kind), runAround 20081.
const GOALS=[[20015,3,2],[20045,50,0],[20042,5,2],[20010,4,1],[20081,6,3]];

test('the catalog lists the 76 goals a search can choose and the Pig module\'s four, the toy and room goals and five game-started ones, by tab, with eight locked on each',()=>{
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES,['dogz','catz','pigz','bunnyz']);
 const of=group=>NATIVE_BEHAVIOR_GOALS.filter(goal=>goal.group===group),exe=of('goals').filter(goal=>goal.id<=20108),module=of('goals').filter(goal=>goal.id>20108);
 assert.equal(exe.length,76);assert.equal(NATIVE_BEHAVIOR_GOALS.length,76+4+12+5);assert.equal(new Set(NATIVE_BEHAVIOR_GOALS.map(goal=>goal.id)).size,NATIVE_BEHAVIOR_GOALS.length);
 assert.deepEqual([...new Set(NATIVE_BEHAVIOR_GOALS.map(goal=>goal.group))],['goals','toyz','started'],'the three groups, in the order the window shows them');
 for(const goal of exe){assert.ok(registered.has(goal.id),String(goal.id));assert.ok(!GAME_STARTED.includes(registered.get(goal.id)),registered.get(goal.id));assert.equal(goal.name,NATIVE_GOAL_LABELS[goal.id]);}
 assert.equal(registered.size-exe.length,GAME_STARTED.length,'every registered goal is one a search can choose or game-started');
 for(const goal of of('started')){assert.ok(GAME_STARTED.includes(registered.get(goal.id)),goal.name);assert.equal(goal.name,NATIVE_GOAL_LABELS[goal.id]);}
 assert.deepEqual(of('started').map(goal=>registered.get(goal.id)),['actNeglected','bringToyInShame','clothed','investigateSprite','painted']);
 assert.deepEqual(module.map(goal=>[goal.id,goal.name,goal.species]),[[20110,'GoalRooting',['pigz']],[20119,'GoalPigRollOnGround',['pigz']],[20120,'GoalNaughtyMakeAMess',['pigz']],[20121,'GoalPigPushWithNose',['pigz']]]);
 // boxes = rows - locked
 assert.deepEqual(Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>{const rows=nativeBehaviorGoals(species);return[species,[rows.length,rows.filter(goal=>goal.locked).length]];})),{dogz:[84,8],catz:[83,8],pigz:[87,8],bunnyz:[75,8]});
 assert.deepEqual(Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,['goals','toyz','started'].map(group=>nativeBehaviorGoals(species).filter(goal=>goal.group===group).length)])),{dogz:[67,12,5],catz:[67,11,5],pigz:[70,12,5],bunnyz:[59,11,5]});
 // inBasket and beOnLedge are boxes since their callers were read (2026-11-23); no toy, room or game-started goal is locked.
 for(const id of [20047,20006])assert.equal(NATIVE_BEHAVIOR_GOALS.find(goal=>goal.id===id).locked,false,String(id));
 assert.ok([...of('toyz'),...of('started')].every(goal=>!goal.locked));
 for(const species of NATIVE_BEHAVIOR_SPECIES)assert.deepEqual(nativeBehaviorGoals(species).filter(goal=>goal.locked).map(goal=>goal.id),LOCKED,species);
 // The species rules read in the ported Filters.
 const tabs=id=>NATIVE_BEHAVIOR_SPECIES.filter(species=>ids(species).includes(id));
 for(const id of [20012,20018,20034,20042,20056,20085,20087])assert.deepEqual(tabs(id),['catz'],String(id));
 assert.deepEqual(tabs(20050),['dogz','catz']);
 for(const id of [20013,20098])assert.deepEqual(tabs(id),['catz','bunnyz'],String(id));
 for(const id of [20010,20023,20024,20066,20092,20099,20102,20103,20105])assert.deepEqual(tabs(id),['dogz','pigz'],String(id));
 for(const id of [20015,20058,20045,20081])assert.deepEqual(tabs(id),NATIVE_BEHAVIOR_SPECIES,String(id));
});
test('names are the program\'s own, made readable: the class prefix off and a space before each inner capital',()=>{
 const label=id=>NATIVE_BEHAVIOR_GOALS.find(goal=>goal.id===id).label,plans=id=>NATIVE_BEHAVIOR_GOALS.find(goal=>goal.id===id).plans;
 assert.deepEqual([20015,20003,20045,20083,20086,20110,20121].map(label),['Chase Sprite','Adult And Child Together','Idle','Run Away From Sprite','Show Off','Rooting','Pig Push With Nose']);
 for(const goal of NATIVE_BEHAVIOR_GOALS){if(goal.group!=='toyz'){assert.equal(goal.label.replaceAll(' ',''),goal.name.replace(/^Goal/,''),goal.name);assert.match(goal.label,/^[A-Z][A-Za-z ]+$/);}for(const plan of goal.plans)assert.match(plan,/^[A-Z][A-Za-z ]+$/);}
 assert.deepEqual(plans(20013),['Cat Nap','In Basket','Metascript','Pick Up Sprite','Swat Sprite']);assert.deepEqual(plans(20015),['Chase Sprite']);assert.deepEqual(plans(20110),['Rooting']);
 // Plans read in the port's Execute bodies (2026-11-23): every goal of the game's own has its list; the pair goals
 // share the Pet +804 helper's two; a toy's or room's goal shows none.
 for(const goal of NATIVE_BEHAVIOR_GOALS)assert.equal(goal.plans.length>0,goal.group!=='toyz',goal.name);
 for(const id of [20003,20007,20021,20035,20041,20046,20051,20055,20086,20091])assert.deepEqual(plans(id),['Get Face To Face','Maltoscript'],String(id));
 assert.deepEqual([20006,20047,20016,20045,20066,20087,20001,20009,20069].map(plans),[['Be On Ledge'],['In Basket','Swat Sprite'],['Chew On Sprite','Pick Up Sprite','Snag Hang From Sprite','Swat Sprite'],['Cat Moment','Metascript'],['Get Face To Face','Nip At Pet'],['Be On Ledge'],['Act Neglected'],['Bring Toy In Shame','Pick Up Sprite'],['Painted']]);
 // A toy's or room's goal reads as where it comes from and its own word; its name is the module's string.
 assert.deepEqual(NATIVE_BEHAVIOR_GOALS.filter(goal=>goal.group==='toyz').map(goal=>[goal.id,goal.name,goal.label,goal.species.length]),[
  [20111,'catPlushToy_behavior','Catz Plush',4],[20112,'dogPlushToy_behavior','Dogz Plush',4],[20117,'parrotPlushToy_behavior','Parrot Plush',4],[20115,'MusicBox_behavior','Music Box, Enchanted Box and Haunted Box',4],
  [20125,'sled_rideOnSled','Sled: Ride On Sled',4],[20127,'dogbed_rideOnDogbed','Dogbed: Ride On Dogbed',4],[28673,'skateboard_rideOnSkateboard','Skateboard: Ride On Skateboard',4],
  [20113,'backyard_distantDogBarking','Back Yard: Distant Dog Barking',2],[20114,'familyRoom_watchFire','Family Room: Watch Fire',4],
  [20122,'snowscene_actCold','Snow Scene: Act Cold',4],[20123,'snowscene_watchSnowman','Snow Scene: Watch Snowman',4],[20124,'snowscene_runAndSlide','Snow Scene: Run And Slide',4]]);
 assert.deepEqual(NATIVE_BEHAVIOR_GOALS.find(goal=>goal.id===20113).species,['dogz','pigz'],'the Back Yard goal\'s Filter takes the dog kind only');
 // Every plan shown is a registered plan's name (the Pig module's two are its own).
 const known=new Set(NATIVE_BEHAVIOR_REGISTRY_DATA.plan.map(row=>row.name.toLowerCase()).concat(['rooting','pigrollonground']));
 for(const goal of NATIVE_BEHAVIOR_GOALS)for(const plan of goal.plans)assert.ok(known.has(plan.replaceAll(' ','').toLowerCase()),goal.name+': '+plan);
});
test('a choice is made valid: unknown, locked and other-species ids are dropped, and nothing cleared is null',()=>{
 assert.deepEqual(normalizeNativeBehaviorOff(null),{dogz:[],catz:[],pigz:[],bunnyz:[]});
 assert.deepEqual(normalizeNativeBehaviorOff({dogz:[20042,20015,20015,20045,99,20010],catz:[20081,20010,20042,'20015'],pigz:[20110,20050],bunnyz:'x'}),{dogz:[20010,20015],catz:[20042,20081],pigz:[20110],bunnyz:[]});
 assert.equal(nativeBehaviorVeto(null),null);assert.equal(nativeBehaviorVeto({dogz:[],catz:[],pigz:[],bunnyz:[]}),null);
 for(const id of LOCKED)assert.equal(nativeBehaviorVeto(Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[id]]))),null,'a locked goal cannot be vetoed: '+id);
 const veto=nativeBehaviorVeto({catz:[20042,20045]});assert.deepEqual([veto.dogz,veto.pigz,veto.bunnyz],[null,null,null]);assert.deepEqual([...veto.catz],[20042]);
 // Toy, room and game-started goals are ids in the same lists; the Back Yard goal is no Catz row, the Snowball's
 // goal 20126 and a game-started goal that is not offered (sprayed 20094) are no row at all.
 assert.deepEqual(normalizeNativeBehaviorOff({dogz:[20113,20114,20001,20047],catz:[20113,20114,28673,20126,20094,20069,20006]}),{dogz:[20001,20047,20113,20114],catz:[20006,20069,20114,28673],pigz:[],bunnyz:[]});
});
// The goals of toys and rooms register when their toy or room loads, after the EXE's, with the default library and
// their own class ids. The catalog names them without any registry, so a tab lists them before the room was ever
// entered; the veto is the same test once the descriptor is there.
test('a room\'s goal is listed and can be cleared before the room is ever entered, changes nothing while its descriptor is absent, and is passed over once it is registered',()=>{
 assert.ok(nativeBehaviorGoals('catz').some(goal=>goal.id===20114&&goal.group==='toyz'),'listed with no registry and no room');
 const veto=nativeBehaviorVeto({catz:[20114,20115],dogz:[20113]});assert.deepEqual([...veto.catz],[20114,20115]);
 // The room not loaded: its descriptor is not in the registry, and the search is as with no veto.
 const plain=fixture(CAT,GOALS).run(),absent=fixture(CAT,GOALS);absent.world.nativeBehaviorVeto=veto;assert.deepEqual(absent.run(),plain);
 // Entered: watchFire 20114 and the Music Box's goal 20115 follow the EXE's goals in the registry.
 const LOADED=[...GOALS,[20114,7,1],[20115,9,2],[20113,2,1]],open=fixture(CAT,LOADED).run();
 assert.deepEqual(open.events.filter(e=>e[0]==='filter').map(e=>e[1]),LOADED.map(g=>g[0]));assert.equal(open.rows.length,8);
 const entered=fixture(CAT,LOADED);entered.world.nativeBehaviorVeto=veto;const run=entered.run();
 assert.deepEqual(run.events.filter(e=>e[0]==='filter').map(e=>e[1]),[20015,20045,20042,20010,20081,20113],'the two cleared for cats are passed over; the Back Yard goal is cleared for dogs only');
 assert.equal(run.drawn,open.drawn-3,'their Filters drew nothing');assert.equal(run.rows.length,6);assert.equal(run.frames,0);
 const dog=fixture(DOG,LOADED);dog.world.nativeBehaviorVeto=veto;assert.deepEqual(dog.run().events.filter(e=>e[0]==='filter').map(e=>e[1]),[20015,20045,20042,20010,20081,20114,20115]);
 // The Skateboard's goal carries the port's class id 0x7001.
 const board=fixture(CAT,[[28673,4,1],[20015,3,0]]);board.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:[28673]});assert.deepEqual(board.run().rows.map(r=>r[0]),[11]);
});
test('a pet\'s tab comes from its class; a sprite that is no cat or dog kind is never vetoed',()=>{
 assert.equal(nativeBehaviorSpecies({execution:{field0:CAT}}),'catz');assert.equal(nativeBehaviorSpecies({execution:{field0:DOG}}),'dogz');
 for(const actor of [{execution:{field0:PET}},{execution:{}},null])assert.equal(nativeBehaviorSpecies(actor),null);
 const veto=nativeBehaviorVeto({catz:[20015],dogz:[20015]}),goal={field24:NATIVE_DEFAULT_GOAL_LIBRARY_ID,field28:20015};
 assert.equal(nativeGoalVetoed(veto,{execution:{field0:CAT}},goal),true);assert.equal(nativeGoalVetoed(veto,{execution:{field0:PET}},goal),false);
 // Another library's goal with the same class number (a toy's or a room's) is not this goal.
 assert.equal(nativeGoalVetoed(veto,{execution:{field0:CAT}},{field24:0x50494720,field28:20015}),false);
});

test('no veto, a null veto and a veto of another kind\'s goals give the same Filter calls, rows and random state',()=>{
 const plain=fixture(CAT,GOALS).run();
 assert.deepEqual(plain.events.filter(e=>e[0]==='filter').map(e=>e[1]),GOALS.map(g=>g[0]));assert.equal(plain.drawn,8);assert.equal(plain.rows.length,5);assert.equal(plain.frames,0);
 const variants={absent:w=>{assert.equal('nativeBehaviorVeto' in w,false);},null:w=>{w.nativeBehaviorVeto=null;},empty:w=>{w.nativeBehaviorVeto=nativeBehaviorVeto({dogz:[],catz:[],pigz:[],bunnyz:[]});},
  // The same goals cleared for dogs, pigs and bunnies: a cat is not touched.
  others:w=>{w.nativeBehaviorVeto=nativeBehaviorVeto({dogz:[20015,20081,20010],pigz:[20015,20081,20010],bunnyz:[20015,20081]});assert.notEqual(w.nativeBehaviorVeto,null);}};
 for(const [name,prepare] of Object.entries(variants)){const f=fixture(CAT,GOALS);prepare(f.world);assert.deepEqual(f.run(),plain,name);}
 // With nothing cleared the veto is one read of the world property, once per reached descriptor, and nothing else.
 const f=fixture(CAT,GOALS);let reads=0;Object.defineProperty(f.world,'nativeBehaviorVeto',{get(){reads++;return null;}});assert.deepEqual(f.run(),plain);assert.equal(reads,GOALS.length);
});
test('a cleared goal\'s Filter is not called and draws nothing; the goals around it are searched as before',()=>{
 const plain=fixture(CAT,GOALS).run(),f=fixture(CAT,GOALS);f.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:[20015,20042]});const run=f.run();
 assert.deepEqual(run.events.filter(e=>e[0]==='filter').map(e=>e[1]),[20045,20010,20081]);assert.equal(run.drawn,4,'8 draws less the two cleared Filters\' 2 + 2');
 assert.deepEqual(run.events.filter(e=>e[0]==='willing').map(e=>e[1]),[11,13,14],'no GoalToken or willingness for a cleared goal');
 assert.deepEqual(run.rows.map(r=>[r[0],r[1]]),[[11,100],[13,8],[14,12]]);assert.equal(run.frames,0);
 assert.deepEqual(plain.rows.map(r=>[r[0],r[1]]),[[10,6],[11,100],[12,10],[13,8],[14,12]]);
 // Everything cleared that can be: the locked fallback is still offered, so the row list is never empty because of the window.
 const all=fixture(CAT,GOALS);all.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:ids('catz')});assert.deepEqual(all.run().rows.map(r=>r[0]),[11,13],'idle (locked) and burySprite (not a Catz row: its own Filter decides)');
});
// Owner decision 2026-11-22: the boxes apply by the kind of animal, hosts included. The veto asks the searching pet's
// class and nothing else, so two pets of different kinds in one room (a player's dog and a visiting cat, here two
// managers over one registry and one world) each follow their own tab.
test('every pet of a kind follows that kind\'s tab, whoever it is: a cat beside a dog has its cleared goal passed over and the dog does not',()=>{
 const veto=nativeBehaviorVeto({catz:[20015]});
 const room=fixture(DOG,GOALS),visitor=fixture(CAT,GOALS);visitor.world.nativeBehaviorVeto=veto;room.world.nativeBehaviorVeto=veto;
 assert.deepEqual(visitor.run().events.filter(e=>e[0]==='filter').map(e=>e[1]),[20045,20042,20010,20081],'the cat: chaseSprite is passed over');
 assert.deepEqual(room.run().events.filter(e=>e[0]==='filter').map(e=>e[1]),GOALS.map(g=>g[0]),'the dog: no box of its kind changed, nothing passed over');
 // Nothing about the pet but its class is asked: any other field of the actor may be anything.
 const marked={execution:{field0:CAT,field3d44:{personality:true},flag1c8:1,field4b64:null,host:true}},goal={field24:NATIVE_DEFAULT_GOAL_LIBRARY_ID,field28:20015};
 assert.equal(nativeGoalVetoed(veto,marked,goal),true);assert.equal(nativeGoalVetoed(veto,{execution:{field0:DOG,host:true}},goal),false);
 const read=[],watched={execution:new Proxy({field0:CAT},{get(target,key){read.push(key);return target[key];}})};assert.equal(nativeGoalVetoed(veto,watched,goal),true);assert.deepEqual(read,['field0']);
});
test('a locked goal cannot be cleared through the stored choice, and a choice for one kind does not reach another',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))},settings=createBrowserBehaviorSettings({storage});
 settings.apply({off:{catz:[20045,20025,20015],dogz:[20081]}});assert.deepEqual(settings.snapshot().off,{dogz:[20081],catz:[20015],pigz:[],bunnyz:[]});
 const veto=nativeBehaviorVeto(settings.snapshot().off);
 const cat=fixture(CAT,GOALS);cat.world.nativeBehaviorVeto=veto;assert.deepEqual(cat.run().events.filter(e=>e[0]==='filter').map(e=>e[1]),[20045,20042,20010,20081],'idle stays; runAround is cleared for dogs only');
 const dog=fixture(DOG,GOALS);dog.world.nativeBehaviorVeto=veto;assert.deepEqual(dog.run().events.filter(e=>e[0]==='filter').map(e=>e[1]),[20015,20045,20042,20010],'chaseSprite is cleared for cats only');
 // A goal of another library that happens to carry a cleared class number is searched.
 const toy=fixture(CAT,GOALS,{library:0x50494720});toy.world.nativeBehaviorVeto=veto;assert.equal(toy.run().rows.length,5);
});

test('the stored choice: one versioned record, read back, validated, and told to the game when it changes',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 assert.equal(BROWSER_BEHAVIOR_OPTIONS_KEY,'petz-port.behavior-options');
 const settings=createBrowserBehaviorSettings({storage}),heard=[];settings.subscribe(value=>heard.push(value));
 assert.deepEqual(settings.snapshot(),{off:{dogz:[],catz:[],pigz:[],bunnyz:[]}});assert.equal(values.size,0,'the default is not written');
 settings.apply({off:{catz:[20042,20015],pigz:[20110]}});
 assert.deepEqual(JSON.parse(values.get(BROWSER_BEHAVIOR_OPTIONS_KEY)),{version:1,off:{dogz:[],catz:[20015,20042],pigz:[20110],bunnyz:[]}});assert.equal(heard.length,1);assert.deepEqual(heard[0],settings.snapshot());
 settings.apply(settings.snapshot());assert.equal(heard.length,1,'an unchanged choice writes and tells nothing');
 // A snapshot is a copy.
 settings.snapshot().off.catz.push(20081);assert.deepEqual(settings.snapshot().off.catz,[20015,20042]);
 assert.deepEqual(createBrowserBehaviorSettings({storage}).snapshot(),settings.snapshot(),'read back by the next game');
 // Cancel's way back: the opening snapshot applied again.
 const opening=settings.snapshot();settings.apply({off:{dogz:[20015]}});settings.apply(opening);assert.deepEqual(settings.snapshot(),opening);
 for(const bad of [null,{},{off:null},{off:{catz:'20015'}},{off:{catz:[20015.5]}},{off:{dogz:['20015']}}])assert.throws(()=>settings.apply(bad),/Invalid behavior options/);
 // Records this version cannot read count as nothing cleared; unknown ids in a readable one are dropped.
 for(const text of ['{','null','[]',JSON.stringify({version:2,off:{catz:[20015]}}),JSON.stringify({version:1,off:7})]){values.set(BROWSER_BEHAVIOR_OPTIONS_KEY,text);assert.deepEqual(createBrowserBehaviorSettings({storage}).snapshot().off,{dogz:[],catz:[],pigz:[],bunnyz:[]},text);}
 values.set(BROWSER_BEHAVIOR_OPTIONS_KEY,JSON.stringify({version:1,off:{catz:[20015,20045,1],horsez:[20015]}}));assert.deepEqual(createBrowserBehaviorSettings({storage}).snapshot().off,{dogz:[],catz:[20015],pigz:[],bunnyz:[]});
 // The record did not change with the toy, room and game-started goals (they are more ids in the same lists): a
 // record the first version wrote reads as it was, and one with the new ids is kept.
 const first=JSON.stringify({version:1,off:{dogz:[20015],catz:[20042,20081],pigz:[20110],bunnyz:[20013]}});values.set(BROWSER_BEHAVIOR_OPTIONS_KEY,first);
 const kept=createBrowserBehaviorSettings({storage});assert.deepEqual(kept.snapshot().off,JSON.parse(first).off);
 kept.apply({off:{dogz:[20015,20113,20069],catz:[20042,20081,20047],pigz:[20110],bunnyz:[20013]}});assert.deepEqual(JSON.parse(values.get(BROWSER_BEHAVIOR_OPTIONS_KEY)),{version:1,off:{dogz:[20015,20069,20113],catz:[20042,20047,20081],pigz:[20110],bunnyz:[20013]}});
 // Storage that throws: the game still runs, with the choice kept for this session.
 const broken=createBrowserBehaviorSettings({storage:{getItem(){throw Error('blocked');},setItem(){}}});assert.deepEqual(broken.snapshot().off.catz,[]);
});
