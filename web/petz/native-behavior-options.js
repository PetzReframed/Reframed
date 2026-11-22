import {NATIVE_GOAL_LABELS,NATIVE_DEFAULT_GOAL_LIBRARY_ID} from './native-goals.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
// Options > Behavior Options (port addition, owner request 2026-11-22): the goals a kind of pet may start by
// itself. The catalog below is what the window lists; the veto is one test in GoalManager::SearchGoals 51c450
// (native-goal-manager-candidates.js), before a goal's Filter is called. With nothing cleared world.nativeBehaviorVeto
// is null and that test is one property read: no call, no write, no random draw.
// A goal is its descriptor's class id (word +28) in the default library (+24, 'DEF '): the 76 goals of the EXE a
// search can choose (the other 31 have the constant Filter 53ccf0 and are started by the program itself: no row),
// and the Pig module's four. Goals that toys and rooms register are not listed.
// only: the species whose pets the goal's Filter does not refuse, read in the ported Filters (IsCat +14, IsDog +18,
// species adjective +18c(1)); a goal without a row is on all four tabs. "Does not refuse" is not "is seen doing it".
// LOCKED: always on (owner decision): the fallback goal, the needs, baby care, and the two not read to the end.
// PLANS: the plans a goal's Execute starts, shown as information; only where the port's own Execute body and the
// decompiled reading agree (local/petz/behavior-options/BUILD-PROGRESS.md).
export const NATIVE_BEHAVIOR_SPECIES=Object.freeze(['dogz','catz','pigz','bunnyz']);
const D='dogz',C='catz',P='pigz',B='bunnyz';
const SEARCHED=[20003,20004,20005,20006,20007,20010,20012,20013,20014,20015,20016,20017,20018,20020,20021,20023,20024,20025,20029,20030,20031,20032,20034,20035,20039,20040,20041,20042,20043,20045,20046,20047,20050,20051,20054,20055,20056,20057,20058,20060,20061,20063,20064,20065,20066,20068,20071,20072,20074,20075,20076,20079,20080,20081,20082,20083,20084,20085,20086,20087,20088,20089,20091,20092,20093,20095,20098,20099,20100,20101,20102,20103,20105,20106,20107,20108];
// Pig.dog's own goals (native-special-breed-initialization.js): every Filter refuses a pet that is not the Pig.
const MODULE={20110:'GoalRooting',20120:'GoalNaughtyMakeAMess',20119:'GoalPigRollOnGround',20121:'GoalPigPushWithNose'};
const ONLY={20012:[C],20018:[C],20034:[C],20042:[C],20056:[C],20085:[C],20087:[C],20050:[D,C],20013:[C,B],20098:[C,B],
 20010:[D,P],20023:[D,P],20024:[D,P],20066:[D,P],20092:[D,P],20099:[D,P],20102:[D,P],20103:[D,P],20105:[D,P],
 20110:[P],20119:[P],20120:[P],20121:[P]};
const LOCKED=new Set([20045,20025,20088,20065,20068,20100,20060,20061,20047,20006]);
const PLANS={20004:['affectionToCursor','snagHangFromSprite','wantAttention'],20005:['battEyes'],20010:['dig','swatSprite'],20012:['ambushPet','metascript'],
 20013:['catNap','inBasket','metascript','pickUpSprite','swatSprite'],20014:['chaseFlirt'],20017:['circleTogether'],
 20025:['eatCapturedSprite','eatDrinkFromBowl','metascript','snagHangFromSprite','swatSprite'],20031:['bringSpriteToSprite','pushWithNose','swatSprite'],
 20032:['givingGifts'],20034:['beOnLedge','swatSprite'],20040:['carryPet','groomCapturedSprite'],20042:['hairball'],20043:['guardSprites','hoardSprites','swatSprite'],
 20054:['lookAtLover'],20056:['lureMouse','swatSprite'],20058:['mate'],20063:['naughtyMetascript','naughtyMakeAMess'],20064:['sleepOnSprite','sleepTogether','swatSprite'],
 20072:['bringSpriteToSprite','playWithCapturedSprite','swatSprite'],20075:['pushWithNose'],20076:['carryPet','putToBed','swatSprite'],20082:['runAwayFlirt'],
 20083:['hideBehindSprite','jumpToCeiling','runAwayFromSprite'],20088:['goToSprite','metascript','sleepOnSprite'],20099:['stealToy'],20103:['swatSprite','tossSpriteWithPet'],
 20105:['pickUpSprite','swatSprite','tugOnSprite'],20108:['ambushPet'],
 20110:['rooting'],20120:['naughtyMakeAMess'],20119:['pigRollOnGround'],20121:['pushWithNose']};
// The game's own name made readable: the class prefix off and a space before each inner capital ("GoalChaseSprite"
// and "chaseSprite" both read "Chase Sprite"). The words stay the program's.
const readable=name=>{const text=name.replace(/^(Goal|Plan)(?=[A-Z])/,'').replace(/([a-z])([A-Z])/g,'$1 $2');return text[0].toUpperCase()+text.slice(1);};
export const NATIVE_BEHAVIOR_GOALS=Object.freeze([...SEARCHED,...Object.keys(MODULE).map(Number)].map(id=>{
 const name=NATIVE_GOAL_LABELS[id]??MODULE[id];
 return Object.freeze({id,name,label:readable(name),species:Object.freeze(ONLY[id]??NATIVE_BEHAVIOR_SPECIES),locked:LOCKED.has(id),plans:Object.freeze((PLANS[id]??[]).map(readable))});
}));
// One tab's rows, in the catalog's order.
export const nativeBehaviorGoals=species=>NATIVE_BEHAVIOR_GOALS.filter(goal=>goal.species.includes(species));
// The class ids a tab may clear: on that tab and not locked.
const clearable=Object.freeze(Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,new Set(nativeBehaviorGoals(species).filter(goal=>!goal.locked).map(goal=>goal.id))])));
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
// The tab a pet belongs to, from its breed class: the Pig and the Bunny by their modules, any other breed by its
// file's ending, the two base classes CatSprite 5b88c0 and DogSprite 5b92d8; anything else has no tab (never vetoed).
export function nativeBehaviorSpecies(actor){
 const table=actor?.execution?.field0,evidence=getNativeBreedVtableEvidence(table);
 if(evidence)return evidence.kind==='pig'?P:evidence.kind==='bunny'?B:evidence.name.endsWith('.cat')?C:evidence.name.endsWith('.dog')?D:null;
 return table?.address===0x5b88c0?C:table?.address===0x5b92d8?D:null;
}
// Whether the player cleared this goal for this pet's kind. veto is a non-null world.nativeBehaviorVeto.
export function nativeGoalVetoed(veto,actor,descriptor){
 const ids=veto[nativeBehaviorSpecies(actor)];
 return ids!==undefined&&ids!==null&&descriptor.field24===NATIVE_DEFAULT_GOAL_LIBRARY_ID&&ids.has(descriptor.field28&0xffff);
}
