import {NATIVE_GOAL_LABELS,NATIVE_DEFAULT_GOAL_LIBRARY_ID} from './native-goals.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
// Options > Behavior Options (port addition): the goals a kind of pet may start by
// itself. The catalog below is what the window lists; the veto is one test in GoalManager::SearchGoals 51c450
// (native-goal-manager-candidates.js), before a goal's Filter is called. With nothing cleared world.nativeBehaviorVeto
// is null and that test is one property read: no call, no write, no random draw.
// A goal is its descriptor's class id (word +28) in the default library (+24, 'DEF '). Three groups:
// 'goals': the 76 goals of the EXE a search can choose and the Pig module's four.
// 'toyz': the goals toys and rooms register when they load (TOYZ below), which a search chooses like any other. All
//   use the default library, so the same test covers them; the catalog names them here, from the port's registration
//   modules, so a tab lists them whether or not their toy or room was ever loaded.
// 'started': goals with the constant Filter 53ccf0 that the program starts itself (STARTED below). No search reaches
//   them, so they have a second test, in GoalManager::AddGoal 51b7c0 (native-goal-insertion.js), beside the
//   original's own "priority 0: refused" return. Only the five whose starters were all read as add-and-carry-on are
//   listed; the other 26 have no row (local/petz/behavior-options/GOALS2-PROGRESS.md gives each one's reason).
// The port's own goals are not in these groups: they are the first line of each tab's Affinity Goals group
// (NATIVE_AFFINITY_GOALS below).
// only: the species whose pets the goal's Filter does not refuse, read in the ported Filters (IsCat +14, IsDog +18,
// species adjective +18c(1)); a goal without a row is on all four tabs. "Does not refuse" is not "is seen doing it".
// LOCKED: always on: the fallback goal, the needs and baby care. inBasket and beOnLedge were locked
// until their callers were read: a pet the player drops in a basket or on a ledge gets the goal straight
// from its dropped state (native-pet-dropped-states.js, AddGoal at priority 100), and event 51 adds inBasket the same
// way; neither passes the search, so clearing the box only stops a pet from going there by its own choice.
// The plans each goal's Execute starts are not shown: they are on docs/petz/pets/goals.md (The plans each goal starts).
// ABOUT: what else is established about a goal, shown under its line by the window's "?" (each name is the text
// behavior.info.<name> of web/content/ui-en.json). Taken from the docs, where each is read: the species refusals and
// the goals of toys, rooms and the game (docs/petz/pets/goals.md, Behavior Options: the goal veto), the four filters
// of a context-2 search (lure-mouse.md, The goals that compete), lureMouse (lure-mouse.md), the eat filter
// (cats-eat-mice.md, lure-mouse.md), idle (goals.md), nesting and putToBed (breeding-and-litters.md and the original
// bug bugs/original/nesting-and-put-to-bed-search-an-empty-list.md), the Back Yard's bark (behavior-traits.md),
// mate (pigs-and-bunnies.md) and the paired goals (docs/petz/interface/options-windows.md, Behavior Options, and the
// pair goals of goals.md's plans). A goal without a row has nothing established beyond its kinds of pet.
export const NATIVE_BEHAVIOR_SPECIES=Object.freeze(['dogz','catz','pigz','bunnyz','horsez']);
const D='dogz',C='catz',P='pigz',B='bunnyz',H='horsez';
const SEARCHED=[20003,20004,20005,20006,20007,20010,20012,20013,20014,20015,20016,20017,20018,20020,20021,20023,20024,20025,20029,20030,20031,20032,20034,20035,20039,20040,20041,20042,20043,20045,20046,20047,20050,20051,20054,20055,20056,20057,20058,20060,20061,20063,20064,20065,20066,20068,20071,20072,20074,20075,20076,20079,20080,20081,20082,20083,20084,20085,20086,20087,20088,20089,20091,20092,20093,20095,20098,20099,20100,20101,20102,20103,20105,20106,20107,20108];
// Pig.dog's own goals (native-special-breed-initialization.js): every Filter refuses a pet that is not the Pig.
// Horsez's own goals (native-horse-behavior.js): every Filter refuses a pet that is not a horse.
const MODULE={20110:'GoalRooting',20120:'GoalNaughtyMakeAMess',20119:'GoalPigRollOnGround',20121:'GoalPigPushWithNose',
 20130:'GoalGraze',20131:'GoalCanterAndBuck',20132:'GoalPawGround',20133:'GoalEquineRoll'};
// Goals of toys and rooms: [class id, the module's own goal name, where it comes from]. Read in the registration
// modules (native-plush-behavior.js, native-back-yard-behavior.js, native-family-room-behavior-registration.js,
// native-music-box-behavior.js, native-enchanted-box-properties.js, native-snow-scene-behavior-registration.js,
// native-sled-behavior-registration.js, native-legacy-dogbed-registration.js, native-legacy-skateboard-tables.js).
// The Enchanted Box and the Haunted Box register the Music Box's goal (the same key, so one registry entry). The
// Skateboard's id is the port's (its original 20127 is the Dogbed's). Not listed: the Snowball's
// snowball_hitBySnowball 20126 (its Filter answers 0: the toy starts it) and the Bunny module's never-chosen goal.
const TOYZ=[[20111,'catPlushToy_behavior','Catz Plush'],[20112,'dogPlushToy_behavior','Dogz Plush'],[20117,'parrotPlushToy_behavior','Parrot Plush'],
 [20115,'MusicBox_behavior','Music Box, Enchanted Box And Haunted Box'],[20125,'sled_rideOnSled','Sled'],[20127,'dogbed_rideOnDogbed','Dogbed'],[28673,'skateboard_rideOnSkateboard','Skateboard'],
 [20113,'backyard_distantDogBarking','Back Yard'],[20114,'familyRoom_watchFire','Family Room'],
 [20122,'snowscene_actCold','Snow'],[20123,'snowscene_watchSnowman','Snow'],[20124,'snowscene_runAndSlide','Snow']];
// Started by the game and safe to refuse: each starter builds the goal, hands it to AddGoal (which answers nothing)
// and carries on, and nothing waits for the goal or reads that it is under way. actNeglected (the periodic update
// 51f860), bringToyInShame (peer event 43), clothed (event 15, a garment put on: the reaction, which can be taking
// it off again), investigateSprite (a sprite noticed), painted (the paint brush; the paint itself is on before).
const STARTED=[20001,20009,20019,20049,20069];
const ONLY={20012:[C],20018:[C],20034:[C],20042:[C],20056:[C],20085:[C],20087:[C],20050:[D,C],20013:[C,B],20098:[C,B],
 20010:[D,P],20023:[D,P],20024:[D,P],20066:[D,P],20092:[D,P],20099:[D,P],20102:[D,P],20103:[D,P],20105:[D,P],
 20047:[D,C,P,B],
 20110:[P],20119:[P],20120:[P],20121:[P],
 20130:[H],20131:[H],20132:[H],20133:[H],
 20113:[D,P]}; //Back Yard Filter 100011f0: adjective 1 only
const LOCKED=new Set([20045,20025,20088,20065,20068,20100,20060,20061]);
const PAIRED=['pair'];
const ABOUT={20012:['catFight'],20099:['dogPartner'],20105:['dogPartner'],20058:['mate','pair'],
 20110:['pig'],20120:['pig'],20121:['pig'],20119:['pig','pigRegion'],
 20003:PAIRED,20007:PAIRED,20014:PAIRED,20017:PAIRED,20021:PAIRED,20032:PAIRED,20035:PAIRED,20041:PAIRED,20046:PAIRED,20051:PAIRED,20054:PAIRED,20055:PAIRED,20066:PAIRED,20082:PAIRED,20086:PAIRED,20089:PAIRED,20091:PAIRED,
 20045:['idle'],20025:['eat'],20088:['sleep'],20065:['babyCare'],20068:['babyCare'],20100:['babyCare'],20060:['babyCare'],20061:['babyCare'],
 20047:['inBasket'],20006:['beOnLedge'],20056:['lureMouse'],20004:['affectionToCursor'],20063:['naughty'],20013:['catNap'],20064:['nesting'],20076:['putToBed','pair'],
 20111:['toy','plush'],20112:['toy','plush'],20117:['toy','plush'],20115:['toy','musicBox'],20125:['toy'],20127:['toy'],28673:['toy'],
 20113:['room','distantDog'],20114:['room','watchFire'],20122:['room','snowEvent'],20123:['room','snowEvent'],20124:['room'],
 20001:['actNeglected'],20009:['bringToyInShame'],20019:['clothed'],20049:['investigateSprite'],20069:['painted']};
// The game's own name made readable: the class prefix off and a space before each inner capital ("GoalChaseSprite"
// and "chaseSprite" both read "Chase Sprite"). The words stay the program's. A toy's or room's goal reads as where
// it comes from, then its own word after the module prefix ("Family Room: Watch Fire"); one whose only word is
// "behavior" reads as the toy alone.
const readable=name=>{const text=name.replace(/^(Goal|Plan)(?=[A-Z])/,'').replace(/([a-z])([A-Z])/g,'$1 $2');return text[0].toUpperCase()+text.slice(1);};
// port: whether only this port has the line (Behavior Options marks it "(Reframed)"); every goal of these rows is the
// game's own, the port's own goals being NATIVE_AFFINITY_GOALS'.
const row=(id,name,label,group)=>Object.freeze({id,name,label,group,species:Object.freeze(ONLY[id]??NATIVE_BEHAVIOR_SPECIES),locked:LOCKED.has(id),port:false,about:Object.freeze([...(ABOUT[id]??[])])});
const STARTED_IDS=new Set(STARTED);
export const NATIVE_BEHAVIOR_GOALS=Object.freeze([
 ...[...SEARCHED,...Object.keys(MODULE).map(Number)].map(id=>{const name=NATIVE_GOAL_LABELS[id]??MODULE[id];return row(id,name,readable(name),'goals');}),
 ...TOYZ.map(([id,name,source])=>{const word=name.slice(name.indexOf('_')+1);return row(id,name,word==='behavior'?source:source+': '+readable(word),'toyz');}),
 ...STARTED.map(id=>row(id,NATIVE_GOAL_LABELS[id],readable(NATIVE_GOAL_LABELS[id]),'started')),
]);
// One tab's rows, in the catalog's order.
export const nativeBehaviorGoals=species=>NATIVE_BEHAVIOR_GOALS.filter(goal=>goal.species.includes(species));
// Affinity Goals (port addition, petz/pets/affinity.md): the port's goals for two buddies, one for each kind of pet,
// each the first line of its tab's Affinity Goals group and on to begin with. A cleared one is its class id in that
// kind's list, like any goal. [class id, name, kind]; its descriptor, Filter and Execute are native-affinity-goals.js
// (the plans each Execute starts are on petz/pets/affinity.md). They are registered in this order, after the game's own
// goals.
export const NATIVE_AFFINITY_GOALS=Object.freeze([
 [0x7101,'groomBuddy',C],
 [0x7102,'rootTogether',P],
 [0x7103,'playChaseWithBuddy',D],
 [0x7104,'napWithBuddy',B],
 [0x7105,'groomWithersWithBuddy',H],
].map(([id,name,species])=>Object.freeze({id,name,group:'affinity',species:Object.freeze([species]),locked:false,port:true,about:Object.freeze(species===P||species===B?[name,'pigsBunniesSwitch']:species===H?[name,'horsezSwitch']:[name])})));
export const nativeAffinityGoal=species=>NATIVE_AFFINITY_GOALS.find(goal=>goal.species.includes(species))??null;
// The class ids a tab may clear: on that tab and not locked.
const clearable=Object.freeze(Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,new Set([...nativeBehaviorGoals(species),...NATIVE_AFFINITY_GOALS.filter(goal=>goal.species.includes(species))].filter(goal=>!goal.locked).map(goal=>goal.id))])));
// A stored or requested choice made valid: {dogz:[ids],catz:[],pigz:[],bunnyz:[]}, each list ascending and without
// repeats; an id that is not a clearable goal of that tab (unknown, locked, another species') is dropped.
export function normalizeNativeBehaviorOff(off){
 return Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>{const ids=Array.isArray(off?.[species])?off[species]:[];return[species,[...new Set(ids.filter(id=>clearable[species].has(id)))].sort((a,b)=>a-b)];}));
}
// world.nativeBehaviorVeto for a choice: null when no box is cleared, else the cleared class ids of each species
// (null for a species with none).
export function nativeBehaviorVeto(off){
 const valid=normalizeNativeBehaviorOff(off);if(NATIVE_BEHAVIOR_SPECIES.every(species=>valid[species].length===0))return null;
 return Object.freeze(Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,valid[species].length?new Set(valid[species]):null])));
}
// Shared field0-only check for Horsez (.horse) breed vtables (synthesized .horse children reuse Tabby.cat's evidence).
export function isNativeHorseBreedTable(table){
 return table?.animal==='horse'||/^horsez\/|\.horse$/i.test(table?.module?.container??'')||getNativeBreedVtableEvidence(table)?.kind==='horse';
}
// The tab a pet belongs to, from its breed class: the Pig and the Bunny by their modules, any other breed by its
// file's ending, the two base classes CatSprite 5b88c0 and DogSprite 5b92d8; anything else has no tab (never vetoed).
export function nativeBehaviorSpecies(actor){
 const table=actor?.execution?.field0;
 if(isNativeHorseBreedTable(table))return H;
 const evidence=getNativeBreedVtableEvidence(table);
 if(evidence)return evidence.kind==='pig'?P:evidence.kind==='bunny'?B:evidence.name.endsWith('.cat')?C:evidence.name.endsWith('.dog')?D:null;
 return table?.address===0x5b88c0?C:table?.address===0x5b92d8?D:null;
}
// Whether the player cleared this goal for this pet's kind. veto is a non-null world.nativeBehaviorVeto.
export function nativeGoalVetoed(veto,actor,descriptor){
 const ids=veto[nativeBehaviorSpecies(actor)];
 return ids!==undefined&&ids!==null&&descriptor.field24===NATIVE_DEFAULT_GOAL_LIBRARY_ID&&ids.has(descriptor.field28&0xffff);
}
// The same question in GoalManager::AddGoal 51b7c0, for the goals the game starts itself: id is the GoalToken's
// goal number (+4), a registry index. Only a 'started' goal answers true: a goal a search can choose is never
// refused here, so a partner's half of a shared goal and a goal the game hands a pet directly still arrive.
export function nativeGoalStartVetoed(veto,world,actor,id){
 const descriptor=id>=0&&id<world.global66b0c4?world.global66b0c0[id]:null;
 return descriptor!==null&&descriptor!==undefined&&STARTED_IDS.has(descriptor.field28&0xffff)&&nativeGoalVetoed(veto,actor,descriptor);
}
