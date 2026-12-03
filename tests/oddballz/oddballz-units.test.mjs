// Creature units (web/oddballz/units.js; docs oddballz/several-creatures-out.md, "Several creatures out"), without the original assets:
// the view a creature's routines are given, the guard on that view, the functions the toys, Food and the frame reach
// "the creature" through, the shell's duties inside the Cat's update, and the parts several units need (the shell
// view, whose egg is out, the creature a toy concerns, a unit's sprite lookup with the shared eyes, the one sound
// device). The playpens made here have one creature; several out are in oddballz-units-rules and -play.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCreatureView,createOddballzShellView,createOddballzUnitLookup,exchangeOddballzLooseEyes,oddballzCreatureFor,oddballzOfType,
 oddballzOwnEggOut,oddballzUnitBusy,oddballzUnitOf,oddballzUnits,recordOddballzCreatures,tellOddballzCreatures,
 ODDBALLZ_EYE_EXCHANGE_MARGIN,ODDBALLZ_SHELL_FORWARDS,ODDBALLZ_UNITS_DEFAULT,ODDBALLZ_UNITS_LIMIT,ODDBALLZ_VIEW_FORWARDS} from '../../web/oddballz/units.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {initializeOddballzCatSound,playOddballzCatSound} from '../../web/oddballz/cat-sound.js';
import {createOddballzEgg,openOddballzFunnel,takeOddballzEgg,returnOddballzEgg} from '../../web/oddballz/egg.js';
import {createOddballzCat,ODDBALLZ_STATE,tickOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {attachOddballzCatTarget,detachOddballzCatTarget} from '../../web/oddballz/cat-attachment.js';

test('a view reads the world, passes on the words a creature writes, and holds only what its unit owns',()=>{
 const world={held:0,grabWait:0,lightsOn:true,cat:{name:'first'},shell:{x:[0]},updates:7};
 const first=createOddballzCreatureView(world,0);
 assert.equal(first.unit,0);assert.equal(Object.getPrototypeOf(first),world);assert.deepEqual(Object.keys(first),[]);
 assert.equal(first.cat,world.cat);assert.equal(first.shell,world.shell);assert.equal(first.updates,7);
 // The first unit's parts are the world's: one replaced on the world (as the tests do) is the one the view reads.
 world.cat={name:'replaced'};assert.equal(first.cat,world.cat);
 assert.deepEqual(ODDBALLZ_VIEW_FORWARDS,['held','grabWait','lightsOn']);
 first.held=1;first.grabWait=3;first.grabWait--;first.lightsOn=!first.lightsOn;
 assert.deepEqual([world.held,world.grabWait,world.lightsOn],[1,2,false]);
 assert.deepEqual([first.held,first.grabWait,first.lightsOn],[1,2,false]);
 world.held=0;assert.equal(first.held,0);
 // What a part holds is shared as it is: only an assignment of a world field itself needs the view's care.
 first.shell.x[0]=5;assert.equal(world.shell.x[0],5);
 // Another unit owns its parts; the world's are untouched.
 const cat={name:'second'},second=createOddballzCreatureView(world,1,view=>{view.cat=cat;});
 assert.equal(second.unit,1);assert.equal(second.cat,cat);assert.equal(world.cat.name,'replaced');
 second.cat=first.cat;assert.equal(second.cat,world.cat);
 second.held=1;assert.equal(world.held,1);
});

test('under the tests a write of any other world field through a view throws where it happens',()=>{
 const world={held:0,grabWait:0,lightsOn:true,updates:7,place:{x:1,y:2}},view=createOddballzCreatureView(world,0);
 assert.equal(Object.isExtensible(view),false);
 assert.throws(()=>{view.updates=8;},TypeError);assert.throws(()=>{view.updates++;},TypeError);
 assert.throws(()=>{view.place={x:0,y:0};},TypeError);assert.throws(()=>{view.fresh=1;},TypeError);
 assert.deepEqual(world,{held:0,grabWait:0,lightsOn:true,updates:7,place:{x:1,y:2}});
 // The world itself still takes new fields, and the view reads them.
 world.fresh=2;assert.equal(view.fresh,2);
});

test('the room tells every unit, a toy asks for the creature concerned, and a world without a list is its own unit',()=>{
 const heard=[],learned=[],hear=who=>id=>heard.push([who,id]),learn=who=>({recordEvent:(...row)=>learned.push([who,...row])});
 const world={cat:{},event:hear('first'),brain:learn('first')},toy={type:19};
 assert.deepEqual(oddballzUnits(world),[world]);assert.equal(oddballzCreatureFor(world,toy),world);
 tellOddballzCreatures(world,5);recordOddballzCreatures(world,5,-1);
 assert.deepEqual([heard,learned],[[['first',5]],[['first',5,-1]]]);
 const first=createOddballzCreatureView(world,0);
 const second=createOddballzCreatureView(world,1,view=>{view.cat={};view.event=hear('second');view.brain=learn('second');});
 Object.defineProperty(world,'units',{value:[first,second],writable:true,configurable:true});
 assert.deepEqual(Object.keys(world),['cat','event','brain']);
 assert.equal(oddballzUnits(world),world.units);assert.equal(oddballzUnits(second),world.units);
 // Asked by the room, the one unit there is in this stage of the work; asked by a creature's own routine, itself.
 assert.equal(oddballzCreatureFor(world,toy),first);assert.equal(oddballzCreatureFor(first,toy),first);
 assert.equal(oddballzCreatureFor(second,toy),second);
 heard.length=learned.length=0;
 tellOddballzCreatures(world,7);tellOddballzCreatures(second,8);recordOddballzCreatures(world,7,3);
 assert.deepEqual(heard,[['first',7],['second',7],['first',8],['second',8]]);
 assert.deepEqual(learned,[['first',7,3],['second',7,3]]);
 // w.event(n) is "this creature": the first unit's is the world's own, also when a test has replaced it.
 heard.length=0;world.event=hear('replaced');
 first.event(1);second.event(2);tellOddballzCreatures(world,9);
 assert.deepEqual(heard,[['replaced',1],['second',2],['replaced',9],['second',9]]);
});

test('a playpen with one creature is its own first unit; the first unit gets a view when a second is made',()=>{
 const base={left:0,top:0,right:400,bottom:100,width:400,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const w=createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map()},{width:640,height:480},{next:()=>100});
 // Alone, the creature's routines are given the world itself, as before there were units.
 assert.deepEqual([w.units.length,w.allUnits.length,w.units[0]===w,w.allUnits[0]===w,w.unit,w.crate.most],[1,1,true,true,undefined,1]);
 for(const name of ['units','allUnits','unitEntries','splitFirstUnit'])assert.equal(Object.keys(w).includes(name),false,name);
 assert.equal(oddballzCreatureFor(w,w.shelf),w);assert.deepEqual(oddballzUnits(w),[w]);
 // The world's event is the first creature's queue, and the room's telling reaches it once.
 w.cat.events.fill(-1);tellOddballzCreatures(w,3);
 assert.deepEqual([...w.cat.events.slice(0,2)],[3,-1]);
 // What making a second unit does to the first: a view over the world, in both lists, with its own sprite lookup.
 const lookup=w.resolveSprite,unit=w.splitFirstUnit();
 assert.deepEqual([w.units[0]===unit,w.allUnits[0]===unit,Object.getPrototypeOf(unit)===w,unit.unit,w.unit],[true,true,true,0,undefined]);
 for(const part of ['cat','egg','brain','catSprite','shapePercentages','shell','crate','event','loadCreature','centreCat'])assert.equal(unit[part],w[part],part);
 assert.equal(w.resolveSprite,lookup);assert.notEqual(unit.resolveSprite,lookup);
 assert.equal(unit.resolveSprite(8),w.cat);assert.equal(unit.resolveSprite(14),w.egg);assert.equal(unit.resolveSprite(1),w.shelf);
 assert.equal(oddballzCreatureFor(w,w.shelf),unit);assert.equal(oddballzCreatureFor(unit,w.shelf),unit);
 w.cat.events.fill(-1);tellOddballzCreatures(w,4);unit.event(5);
 assert.deepEqual([...w.cat.events.slice(0,3)],[4,5,-1]);
 unit.held=1;assert.equal(w.held,1);unit.held=0;assert.equal(w.held,0);
});

// A Cat in its egg with no egg out: its update draws once in the egg state (10d8:0386) and stops there.
function eggedCat({double=1,grabWait=0}={}){
 const cat=createOddballzCat(),calls=[];cat.sm.state=ODDBALLZ_STATE.inEgg;
 const w={cat,egg:createOddballzEgg(),crate:{out:[]},shell:{leftDouble:[double],left:[0],right:[0]},grabWait,retail:true,screenSaver:false,
  random:{next(){calls.push('draw');return 0;}},canHatch:()=>false,
  cursorReset(keep){calls.push(['reset',keep]);},cursorRun(resource,hold){calls.push(['run',resource,hold]);},cursorGo(base){calls.push(['go',base]);}};
 return{w,cat,calls};
}
const heard=cat=>cat.heard.filter(([kind])=>kind==='event').map(([,event])=>event);

test('the shell\'s duties in the Cat\'s update are the first creature\'s; the next is handed the double click\'s answer',()=>{
 // Alone, or first in the frame: the call's cue is drawn, the hand reset, the creature called, the hand rested.
 const first=eggedCat();
 assert.equal(tickOddballzCat(first.w),true);
 assert.deepEqual(first.calls,['draw',['reset',0],['run',0,1],['go',0],['go',0],'draw']);
 assert.deepEqual(heard(first.cat),[15]);
 // Next in the frame: called as well, without a second cue, hand reset or resting hand.
 const next=eggedCat();
 assert.equal(tickOddballzCat(next.w,true),true);
 assert.deepEqual(next.calls,['draw']);assert.deepEqual(heard(next.cat),[15]);
 // The answer is the first creature's, whatever the shell shows by then.
 const uncalled=eggedCat();
 assert.equal(tickOddballzCat(uncalled.w,false),false);
 assert.deepEqual(uncalled.calls,['draw']);assert.deepEqual(heard(uncalled.cat),[]);
 // The grab wait: the first creature's update counts it down and it holds the call back; the next leaves it alone.
 const waiting=eggedCat({grabWait:2});
 assert.equal(tickOddballzCat(waiting.w),false);
 assert.equal(waiting.w.grabWait,1);assert.deepEqual(heard(waiting.cat),[]);assert.deepEqual(waiting.calls,[['go',0],'draw']);
 const later=eggedCat({grabWait:2});
 assert.equal(tickOddballzCat(later.w,false),false);
 assert.equal(later.w.grabWait,2);assert.deepEqual(later.calls,['draw']);
 const quiet=eggedCat({double:0});
 assert.equal(tickOddballzCat(quiet.w),false);assert.deepEqual(quiet.calls,[['go',0],'draw']);
});

// ---- Several units (the world option that allows them is off unless a playpen is made with it) ----
const several=(world,views)=>{
 Object.defineProperty(world,'units',{value:views,writable:true,configurable:true});
 Object.defineProperty(world,'allUnits',{value:views,writable:true,configurable:true});
};

test('the desktop playpen admits 100 eggs and frees a place when an egg returns',()=>{
 const eggs=Array.from({length:101},(_,i)=>({code:'AA',tray:1+Math.floor(i/12),slot:1+i%12}));
 const shelf={named:()=>({left:0,top:0,right:240,bottom:100})};
 const world=createOddballzWorld({shelf,eggs,creatures:new Map()},{width:640,height:480},{next:()=>100},{creatures:100});
 const slots=Array.from({length:12},(_,i)=>({left:i*20,top:0,right:i*20+16,bottom:16}));
 const take=i=>{
  const egg=eggs[i];world.crate.tray=egg.tray;
  return takeOddballzEgg(world.crate,world.place,{x:[slots[egg.slot-1].left+1],y:[1]},{paintedTray:{slots}});
 };
 for(let i=0;i<100;i++)assert.equal(take(i).egg?.slot,eggs[i].slot);
 assert.equal(world.crate.out.length,100);
 assert.deepEqual(take(100),{rect:null});
 returnOddballzEgg(world.crate,1,0);
 assert.equal(take(100).egg.tray,9);
 assert.equal(world.crate.out.length,100);
});

test('a unit after the first has its own selected egg on a view of the shell',()=>{
 const shell={eggTray:3,eggSlot:7,field4:0,left:[0,0],x:[5]},view=createOddballzShellView(shell);
 assert.deepEqual([ODDBALLZ_UNITS_DEFAULT,ODDBALLZ_UNITS_LIMIT],[10,100]);assert.deepEqual(ODDBALLZ_SHELL_FORWARDS,['field4','field20c','field20e']);
 assert.deepEqual([view.eggTray,view.eggSlot],[-1,-1]);
 view.eggTray=1;view.eggSlot=4;
 assert.deepEqual([shell.eggTray,shell.eggSlot,view.eggTray,view.eggSlot],[3,7,1,4]);
 // The page's command word and the egg it names are the shell's, whichever unit writes them.
 view.field4=16;view.field20c=0;view.field20e=4;
 assert.deepEqual([shell.field4,shell.field20c,shell.field20e,view.field4],[16,0,4,16]);
 assert.equal(view.left,shell.left);shell.x[0]=9;assert.equal(view.x[0],9);
 assert.throws(()=>{view.active=false;},TypeError);assert.throws(()=>{view.x=[];},TypeError);
 assert.deepEqual(shell.x,[9]);
});

test('a unit\'s egg is out while the entry it put on the crate\'s list is there',()=>{
 const mine={tray:1,slot:0},other={tray:1,slot:3},world={crate:{out:[mine]},unitEntries:[mine]};
 const first=createOddballzCreatureView(world,0),second=createOddballzCreatureView(world,1,view=>{view.cat={};});
 // A unit's view is asked for its own egg, whatever the number of units; a world that is no view (one creature,
 // no unit made) for the crate's first egg out, as the original asks it. The callers use the answer as yes or no.
 assert.equal(oddballzOwnEggOut(first),true);assert.equal(oddballzOwnEggOut({crate:{out:[mine]}}),mine);
 assert.equal(oddballzOwnEggOut({crate:{out:[]}}),null);assert.equal(oddballzUnitBusy({crate:{out:[mine]}}),false);
 several(world,[first,second]);
 assert.deepEqual([oddballzUnitBusy(first),oddballzUnitBusy(second),oddballzOwnEggOut(first),oddballzOwnEggOut(second)],[true,false,true,false]);
 world.unitEntries[1]=other;world.crate.out.push(other);
 assert.equal(oddballzUnitBusy(second),true);
 // The first unit's egg goes home; the same tray and slot taken later by another unit is not the first one's.
 world.crate.out.splice(0,1);world.crate.out.push({tray:1,slot:0});
 assert.deepEqual([oddballzUnitBusy(first),oddballzUnitBusy(second),oddballzOwnEggOut(first)],[false,true,false]);
 const third=createOddballzCreatureView(world,2);
 world.unitEntries[2]=world.crate.out[1];
 for(const unit of [first,second,third])assert.equal(oddballzUnitBusy(unit),world.crate.out.includes(world.unitEntries[unit.unit]));
 world.crate.out.reverse();
 assert.deepEqual([first,second,third].map(oddballzUnitBusy),[false,true,true]);
});

test('with several out, a toy concerns the creature that has it, else the nearest one shown',()=>{
 const cat=(x,y,more)=>({shown:1,middle:{x,y},attachedType:0,...more}),world={cat:cat(100,100)};
 const first=createOddballzCreatureView(world,0),second=createOddballzCreatureView(world,1,view=>{view.cat=cat(900,100);});
 const third=createOddballzCreatureView(world,2,view=>{view.cat=cat(500,500,{shown:0});});
 several(world,[first,second,third]);
 const toy=(x,y,more)=>({type:19,holder:null,middle:{x,y},...more});
 assert.equal(oddballzCreatureFor(world,toy(800,120)),second);
 assert.equal(oddballzCreatureFor(world,toy(150,90)),first);
 assert.equal(oddballzCreatureFor(world,toy(480,500)),first,'a creature that is not shown is passed over');
 second.cat.attachedType=19;
 assert.equal(oddballzCreatureFor(world,toy(100,100)),second,'the creature with the toy in its mouth');
 second.cat.attachedType=0;
 assert.equal(oddballzCreatureFor(world,toy(100,100,{holder:third.cat})),third,'the creature that carries it');
 assert.equal(oddballzCreatureFor(world,toy(100,100,{type:12,eyeCat:second.cat})),second,'the creature whose eye it is');
 assert.equal(oddballzCreatureFor(world,{type:1}),first);assert.equal(oddballzCreatureFor(world),first);
 for(const unit of [first,second,third])assert.equal(oddballzCreatureFor(unit,toy(800,120)),unit,'a creature\'s own routine means itself');
 // A toy's scan over the sprite types meets every creature and every egg; the unit of one it met.
 assert.deepEqual(oddballzOfType({cat:1},8,'found'),['found']);
 assert.deepEqual(oddballzOfType(world,9,'found'),['found']);
 assert.deepEqual(oddballzOfType(world,8,'found').map(found=>found.middle.x),[100,900,500]);
 assert.equal(oddballzUnitOf(world,second.cat),second);assert.equal(oddballzUnitOf(world,{type:8}),first);
});

test('an eye attached to a creature stays with it until release even when two loose eyes would exchange',()=>{
 const units=[100,500].map(x=>{
  const cat=createOddballzCat();cat.middle={x,y:120};cat.sm.state=21;
  const eye={type:12,holder:null,sm:{state:3},middle:{x:600-x,y:120},rect:{left:590-x,top:110,right:610-x,bottom:130},eyeCat:cat};
  cat.eyes=[eye];return {cat,resolveSprite:type=>type===12?cat.eyes[0]:null};
 });
 const [first,second]=units,world={allUnits:units};
 for(const unit of units)unit.units=units;
 const eyes=units.map(({cat})=>cat.eyes[0]),owners=()=>eyes.map(eye=>eye.eyeCat);
 // 10c0:38da attaches at the mouth without setting the physical holder.
 attachOddballzCatTarget(second,12,7);
 assert.equal(eyes[1].holder,null);assert.equal(eyes[1].field5f,1);
 exchangeOddballzLooseEyes(world);
 assert.equal(owners()[0],first.cat);assert.equal(owners()[1],second.cat);
 detachOddballzCatTarget(second);assert.equal(eyes[1].field5f,0);
 exchangeOddballzLooseEyes(world);
 assert.equal(owners()[0],second.cat);assert.equal(owners()[1],first.cat);
});

test('a unit looks up its own creature, egg, points and eyes; two creatures exchange loose eyes of one side when each eye is nearer the other',()=>{
 const shelf={type:1},limbo={type:3},stagePoint={type:6},meeting={type:7};
 // An eye in its socket: state 1, held by the limbo. Loose: another state, on the stage (no holder).
 const eye=type=>({type,sm:{state:1},holder:limbo,middle:{x:0,y:0}});
 const loose=(sprite,x,y)=>{sprite.sm.state=3;sprite.holder=null;sprite.middle={x,y};};
 const home=sprite=>{sprite.sm.state=1;sprite.holder=limbo;};
 const stage=[eye(12),eye(13)];
 const world={cat:{name:'first',sm:{state:21},middle:{x:100,y:100}},egg:{code:'A',middle:{x:50,y:700}},
  resolveSprite:type=>({1:shelf,3:limbo,6:stagePoint,7:meeting,12:stage[0],13:stage[1]})[type]??null};
 const first=createOddballzCreatureView(world,0),second=createOddballzCreatureView(world,1,view=>{
  view.cat={name:'second',sm:{state:21},middle:{x:900,y:100}};view.egg={code:'B',middle:{x:1200,y:700}};view.point={type:6};view.eyePoint={type:7};
 });
 world.cat.eyes=stage.slice();second.cat.eyes=[eye(12),eye(13)];
 for(const unit of [first,second])for(const own of unit.cat.eyes)own.eyeCat=unit.cat;
 world.allUnits=[first,second];world.units=[first,second];
 const mine=createOddballzUnitLookup(world,first),yours=createOddballzUnitLookup(world,second);
 assert.equal(mine(8),world.cat);assert.equal(yours(8),second.cat);assert.equal(mine(14),world.egg);assert.equal(yours(14),second.egg);
 assert.equal(yours(1),shelf);assert.equal(yours(0x10001),shelf,'the type is a signed word');assert.equal(yours(30),null);
 // The destination point and the eyes' meeting point: the stage's for the first unit, its own for another.
 assert.deepEqual([mine(6),yours(6),mine(7),yours(7)],[stagePoint,second.point,meeting,second.eyePoint]);
 // Each has its own pair.
 const [myLeft,myRight]=stage,[yourLeft,yourRight]=second.cat.eyes;
 const pairs=()=>[mine(12),mine(13),yours(12),yours(13)];
 assert.deepEqual(pairs(),[myLeft,myRight,yourLeft,yourRight]);
 assert.deepEqual(oddballzOfType(world,12,myLeft),[myLeft,yourLeft]);assert.deepEqual(oddballzOfType(world,13,myRight),[myRight,yourRight]);
 // Nothing loose, or one creature's eye alone: nothing changes hands, however near the other creature it lies.
 exchangeOddballzLooseEyes(world);assert.deepEqual(pairs(),[myLeft,myRight,yourLeft,yourRight]);
 loose(myLeft,880,100);
 exchangeOddballzLooseEyes(world);
 assert.deepEqual(pairs(),[myLeft,myRight,yourLeft,yourRight],'a creature with both its eyes takes no third');
 assert.equal(oddballzCreatureFor(world,myLeft),first);
 // The second loses its left eye too, and it lies near the first: each eye is nearer the other creature.
 loose(yourLeft,130,100);
 exchangeOddballzLooseEyes(world);
 assert.deepEqual(pairs(),[yourLeft,myRight,myLeft,yourRight]);
 assert.deepEqual([yourLeft.eyeCat,myLeft.eyeCat,myRight.eyeCat,yourRight.eyeCat],[world.cat,second.cat,world.cat,second.cat]);
 assert.equal(oddballzCreatureFor(world,myLeft),second);assert.equal(oddballzCreatureFor(world,yourLeft),first);
 // Asked again nothing moves, and an exchange that would gain less than the margin is not made.
 exchangeOddballzLooseEyes(world);assert.deepEqual(pairs(),[yourLeft,myRight,myLeft,yourRight]);
 yourLeft.middle={x:500+ODDBALLZ_EYE_EXCHANGE_MARGIN/4,y:100};myLeft.middle={x:500-ODDBALLZ_EYE_EXCHANGE_MARGIN/4,y:100};
 exchangeOddballzLooseEyes(world);assert.deepEqual(pairs(),[yourLeft,myRight,myLeft,yourRight]);
 // A right eye never stands in for a left one.
 home(myLeft);loose(yourRight,110,100);
 exchangeOddballzLooseEyes(world);assert.deepEqual(pairs(),[yourLeft,myRight,myLeft,yourRight]);
 // An eye a creature holds (in its mouth) stays that creature's.
 loose(myLeft,120,100);yourLeft.middle={x:880,y:100};yourLeft.holder=world.cat;
 exchangeOddballzLooseEyes(world);assert.deepEqual(pairs(),[yourLeft,myRight,myLeft,yourRight]);
 yourLeft.holder=null;
 // A creature in its egg is found at its egg: the first is home at (50,700), and the eye beside that egg is its own.
 world.cat.sm.state=0x54;yourLeft.middle={x:800,y:650};myLeft.middle={x:60,y:690};
 exchangeOddballzLooseEyes(world);assert.deepEqual(pairs(),[myLeft,myRight,yourLeft,yourRight]);
 // Its unit out of play, the eye is still that creature's for the room.
 world.units=[second];
 assert.equal(oddballzCreatureFor(world,myLeft),first);assert.equal(oddballzCreatureFor(world,yourLeft),second);
 // Every creature has one eye of each side throughout.
 assert.equal(new Set(pairs()).size,4);
});

test('a unit that is being made does not take the first unit\'s egg for its own',()=>{
 // The second unit's creature enters its egg state while the unit is set up, before the unit is listed. Asked then
 // whether "an egg is out", it was answered with the first unit's egg and made its own egg sprite wobble, which has
 // no filmstrip before an egg is taken.
 const entry={tray:1,slot:0},world={crate:{out:[entry]},unitEntries:[entry]};
 const first=createOddballzCreatureView(world,0),second=createOddballzCreatureView(world,1);
 world.allUnits=[first];
 assert.equal(oddballzOwnEggOut(first),true);assert.equal(oddballzOwnEggOut(second),false);
 world.allUnits=[first,second];
 assert.equal(oddballzOwnEggOut(second),false);
 // One creature, no units made: the crate's first egg out, as the original asks.
 assert.equal(oddballzOwnEggOut({crate:{out:[entry]}}),entry);assert.equal(oddballzOwnEggOut({crate:{out:[]}}),null);
});

test('the window title names up to five creatures that are out and counts the rest',async()=>{
 const {bindOddballzPlaypenTitle}=await import('../../web/oddballz/app.js');
 const doc={title:''},eggs=Array.from({length:8},(_,i)=>({name:'Breed'+i,tray:1,slot:i+1}));
 const world={crate:{eggs,out:[]},scene:{creatureProfiles:{eggNames:new Map([['1/1','Bo']])}}};
 bindOddballzPlaypenTitle(doc,world,(key,values)=>key+' '+JSON.stringify(values??{}));
 const out=count=>{world.crate.out=eggs.slice(0,count).map(egg=>({tray:egg.tray,slot:egg.slot-1}));world.refreshPlaypenTitle();return doc.title;};
 assert.equal(out(5),'oddballz.windowTitle.several {"names":"Breed0, Bo, Breed2, Breed3, Breed4"}');
 assert.equal(out(6),'oddballz.windowTitle.more {"names":"Breed0, Bo, Breed2, Breed3","count":2}');
 assert.equal(out(8),'oddballz.windowTitle.more {"names":"Breed0, Bo, Breed2, Breed3","count":4}');
});

test('a funnel that two things fall into stays open until the last of them has landed',()=>{
 const base={left:0,top:0,right:400,bottom:100,width:400,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const w=createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map()},{width:640,height:480},{next:()=>100});
 const other={egg:{falling:1},cat:{sm:{state:0}}};
 w.units=[{egg:w.egg,cat:w.cat},other];
 const state=()=>[w.crate.funnel,w.crate.funnelBusy];
 openOddballzFunnel(w,1);w.crate.funnelBusy=1;
 // The first egg lands while another unit's egg still falls: the funnel is left open and busy for that one.
 openOddballzFunnel(w,0,w.egg);assert.deepEqual(state(),[1,1]);
 // The same while another creature is being drawn in (local 0x25).
 other.egg.falling=0;other.cat.sm.state=0x25;
 openOddballzFunnel(w,0,w.egg);assert.deepEqual(state(),[1,1]);
 other.cat.sm.state=5;
 openOddballzFunnel(w,0,w.egg);assert.deepEqual(state(),[0,0]);
 // Moving the Shelf requests a close directly, even while something is falling.
 openOddballzFunnel(w,1);w.crate.funnelBusy=1;other.egg.falling=1;
 openOddballzFunnel(w,0);assert.deepEqual(state(),[0,0]);
});

test('five creatures sound on the one device of three channels, each with its own egg\'s voice',()=>{
 const encode=text=>new TextEncoder().encode(text),codes=['WA','HK','QP','AN','DI'];
 const path=code=>'\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
 const table=code=>encode('Sounds root path=.\n'+'one\n'.repeat(13)+'PTZFILES\\ODD\\'+code+'\\SOUNDS\\'+code+'_A.WAV\n');
 const played=[],shell={active:true};
 const shelfSound=createOddballzShelfSound({table:encode('Sounds root path=Sounds\none\n'),bytes:new Map(),
  eggWaves:new Map(codes.map((code,i)=>[code,new Map([[code+'_A',Uint8Array.of(82,73,70,70,i)]])]))},
  {running:true,playWave(bytes){if(bytes)played.push(bytes[4]);return 1;}},{next:()=>42},()=>570);
 shelfSound.bindShell(shell);
 const scene={catSoundTables:new Map(codes.map(code=>[path(code),table(code)]))},shared=shelfSound.soundContext.shared;
 const worlds=codes.map(code=>({shell,shelfSound,scene,random:{next:()=>42},cat:{being:{model:{sounds:path(code)},ballz:{textureOverride:null}}}}));
 for(const [unit,w] of worlds.entries()){
  initializeOddballzCatSound(w);
  if(unit)shelfSound.selectEgg(codes[unit],unit);else shelfSound.selectEgg(codes[unit]);
 }
 // The first unit selecting again (a tray voice, a reload) keeps the other units' eggs served.
 shelfSound.selectEgg(codes[0]);
 assert.equal(new Set(worlds.map(w=>w.cat.sound)).size,5,'each creature has its own sound owner');
 assert.equal(shared.channels.length,3);
 for(const [unit,w] of worlds.entries()){
  playOddballzCatSound(w,13);
  assert.equal(played.length,unit+1,codes[unit]+' is admitted');
  assert.equal(played[unit],unit,codes[unit]+' sounds its own egg\'s recording');
  assert.equal(shared.channels.length,3);assert.equal(shared.field6a72,(unit+1)%3,'the three channels are taken in turn');
  assert.equal(shared.channels.filter(channel=>channel!==null).length,Math.min(3,unit+1));
 }
});

test('with two creatures out a creature\'s stop silences its own sounds on the mixer; with one out it stops the device, as the original',()=>{
 const encode=text=>new TextEncoder().encode(text),codes=['WA','HK'];
 const path=code=>'\\ptzfiles\\odd\\'+code.toLowerCase()+'\\'+code.toLowerCase()+'_snd.txt';
 const table=code=>encode('Sounds root path=.\n'+'one\n'.repeat(13)+'PTZFILES\\ODD\\'+code+'\\SOUNDS\\'+code+'_A.WAV\n');
 // Unsigned 8-bit mono PCM behind one 44-byte header, its first sample the mark the test knows it by.
 const wave=mark=>{
  const bytes=new Uint8Array(44+64),view=new DataView(bytes.buffer);
  bytes.set([82,73,70,70],0);view.setUint32(4,36+64,true);bytes.set([87,65,86,69,102,109,116,32],8);
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,22050,true);view.setUint32(28,22050,true);
  view.setUint16(32,1,true);view.setUint16(34,8,true);bytes.set([100,97,116,97],36);view.setUint32(40,64,true);bytes[44]=mark;
  return bytes;
 };
 // A mixing output that records: what sounds now (by mark), and what a stop ended.
 const playing=new Map(),ended=[];let handles=0;
 const end=handle=>{const entry=playing.get(handle);playing.delete(handle);ended.push(entry.sample.bytes[44]);entry.done();};
 const output={running:true,playWave:()=>1,samplesPlaying:()=>playing.size,
  startSample(sample,done){playing.set(handles,{sample,done});return handles++;},
  stopSample(handle,sample){if(playing.get(handle)?.sample===sample)end(handle);},
  stopAllSamples(){for(const handle of [...playing.keys()])end(handle);}};
 const sounding=()=>[...playing.values()].map(entry=>entry.sample.bytes[44]).sort();
 const shell={active:true},shelfSound=createOddballzShelfSound({table:encode('Sounds root path=Sounds\none\n'),bytes:new Map(),
  eggWaves:new Map(codes.map((code,i)=>[code,new Map([[code+'_A',wave(i+1)]])]))},output,{next:()=>42},()=>570);
 shelfSound.bindShell(shell);
 const scene={catSoundTables:new Map(codes.map(code=>[path(code),table(code)]))},shared=shelfSound.soundContext.shared;
 // Two units of one playpen, as units.js knows them: each with the entry of its egg on the crate's list while it is out.
 const crate={out:[]},unitEntries=[{tray:1,slot:0},{tray:1,slot:1}];
 const worlds=codes.map((code,unit)=>({unit,shell,shelfSound,scene,crate,unitEntries,random:{next:()=>42},cat:{being:{model:{sounds:path(code)},ballz:{textureOverride:null}}}}));
 for(const [unit,w] of worlds.entries()){
  w.allUnits=worlds;initializeOddballzCatSound(w);
  if(unit)shelfSound.selectEgg(codes[unit],unit);else shelfSound.selectEgg(codes[unit]);
 }
 const [first,second]=worlds;
 // Both out, both sounding: the first one's stop ends its own sample and leaves the other's playing.
 crate.out=[...unitEntries];
 playOddballzCatSound(first,13);playOddballzCatSound(second,13);
 assert.deepEqual(sounding(),[1,2]);
 first.cat.sound.stop();
 assert.deepEqual([sounding(),ended,shared.epoch],[[2],[1],0],'the other creature goes on sounding, and no other owner is told its sounds are over');
 assert.deepEqual([first.cat.sound.primaryId,first.cat.sound.secondaryId],[-1,-1],'its own queue is free again');
 assert.equal(second.cat.sound.secondaryId,13);
 // A stop with nothing of its own sounding ends nothing.
 first.cat.sound.stop();assert.deepEqual([sounding(),ended],[[2],[1]]);
 // One creature out (the first one's egg is home): its stop is the original's, every sample of the device.
 playOddballzCatSound(first,13);assert.deepEqual(sounding(),[1,2]);
 crate.out=[unitEntries[1]];
 second.cat.sound.stop();
 assert.deepEqual([sounding(),ended,shared.epoch],[[],[1,2,1],42]);
});
