// Egg copies out in the playpen (web/oddballz/egg-copies.js; docs oddballz.md "Egg copies"): the stock playpen of
// oddballz-units-stage-fixture.mjs with the Walret's and the Honker's eggs and copies of the Honker's. Two eggs of one
// type are taken out and hatched by the pointer; what each creature saves goes by its own egg's names, and each is
// the other's OddLove (units.js, OddLove with several out: "same type can be the love"). The storage's part, with a modelled
// browser, is tests/oddballz/oddballz-egg-copies.test.mjs; here the scene's writers only record what they are given.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {takeOutEgg,unitsPlaypen,unitsState,waitForHatch,UNITS_DROPS,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';
import {addOddballzEggCopies,copyOddballzEgg,deleteOddballzEggCopy,oddballzEggCopySlot,writeOddballzEggCopies,ODDBALLZ_EGG_COPIES_ROW} from '../../web/oddballz/egg-copies.js';
import {oddballzEggsAtHome} from '../../web/oddballz/egg.js';

const PAIR=UNITS_EGGS.slice(0,2),TYPE='HK';
const present={skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !PAIR.every(([directory,code])=>sweepEggPresent(directory,code))&&'The two original eggs are unavailable'};
const heardEvents=cat=>cat.heard.filter(([kind])=>kind==='event').map(([,event])=>event);
const loved=cat=>heardEvents(cat).filter(event=>event===171).length;
function clock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return ()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
}
// The playpen with what a page gives it for saving: the maps of the saved rows, and writers that record.
// listed(scene): the copies the saved list names at this start. ages: the age each Honker egg is hatched with.
async function playpen(t,{listed=()=>[],age=30}={}){
 const writes=[],lists=[];
 const stage=await unitsPlaypen({eggs:PAIR,creatures:5,beforeStep:clock(t),change(scene){
  const profiles=scene.creatureProfiles;
  profiles.integers=new Map();profiles.learned=new Map();profiles.paint=new Map();
  const copies=listed(scene);
  if(copies.length)profiles.toyOptions.set(ODDBALLZ_EGG_COPIES_ROW,writeOddballzEggCopies(copies));
  addOddballzEggCopies(scene);
  // Old enough for the OddLove event (over 17, 10d8:0626): row 20 is the age an egg is hatched with.
  for(const egg of scene.eggs)if(egg.code===TYPE)profiles.integers.set(`${egg.tray}/${egg.slot-1}/20`,age);
  scene.writeCreatureProfile=delta=>{writes.push(delta);};
  scene.writeEggCopies=async change=>{lists.push(change);return true;};
 }});
 return{...stage,writes,lists,row:key=>stage.w.crate.eggs.find(egg=>egg.code===TYPE&&egg.key===key)};
}
// That crate row's egg taken out and hatched: its creature.
function hatch(stage,row,drop){
 const unit=takeOutEgg(stage,TYPE,drop,row);
 assert.ok(unit,(row.key??TYPE)+' was not taken out of the crate; '+unitsState(stage.w));
 waitForHatch(stage,unit,TYPE);
 return unit.cat;
}
// What a checkpoint of the creatures out writes about what they learned and wear: [tray, slot, learned file, coat].
function checkpoint({w,writes}){
 writes.length=0;w.checkpointActiveCreature({continuing:true});
 return writes.filter(delta=>delta.brain).map(delta=>[delta.tray,delta.slot,delta.code,delta.paintStem]).sort((a,b)=>a[1]-b[1]);
}

test('Oddballz egg copies: two eggs of one type are out together, each saved under its own names, and each is the other’s OddLove',present,async t=>{
 const stage=await playpen(t,{listed:scene=>[{code:TYPE,n:1,...oddballzEggCopySlot(scene.eggs)}]}),{w}=stage;
 const stock=stage.row(undefined),copy=stage.row('HK~1');
 assert.deepEqual([copy.code,copy.name,copy.tray,copy.copy,copy.filmstrip],[TYPE,stock.name,1,1,stock.filmstrip],'the copy is the egg of its type');
 assert.ok(copy.slot>Math.max(...w.crate.eggs.filter(egg=>!egg.key).map(egg=>egg.slot)),'after the installed eggs: slot '+copy.slot);
 assert.equal(oddballzEggsAtHome(w.crate).length,3);
 const first=hatch(stage,stock,UNITS_DROPS[0]),second=hatch(stage,copy,UNITS_DROPS[1]);
 const [a,b]=[first,second].map(cat=>w.allUnits.find(unit=>unit.cat===cat));
 assert.deepEqual([a.cat.code,b.cat.code,a.cat.being.model.breedName,b.cat.being.model.breedName],[TYPE,TYPE,'Honker','Honker']);
 assert.deepEqual([[a.shell.eggTray,a.shell.eggSlot],[b.shell.eggTray,b.shell.eggSlot]],[[1,stock.slot-1],[1,copy.slot-1]],unitsState(w));
 assert.notEqual(a.brain,b.brain,'each has its own Brain tables');
 // The OddLove event (171): for the one hatching beside a creature of its own type, and for that creature.
 assert.ok(a.cat.age>17&&b.cat.age>17,'both are old enough: '+a.cat.age+', '+b.cat.age);
 assert.deepEqual([loved(a.cat),loved(b.cat)],[1,1],unitsState(w));
 // Every row the playpen wrote for a slot so far went to the slot of an egg that is out, and a copy is not
 // announced as a newly installed egg (cat-sound.js: "Brand New Egg", row 137).
 const slots=new Set(stage.writes.filter(delta=>delta.slot!==undefined).map(delta=>delta.tray+'/'+delta.slot));
 assert.deepEqual([...slots].sort(),[`1/${stock.slot-1}`,`1/${copy.slot-1}`].sort());
 assert.equal(stage.writes.some(delta=>delta.newEggSlots?.some(egg=>egg.slot===copy.slot-1)),false);
 // What each learned and wears is saved by its own egg: the installed egg under the type's code, as always.
 assert.deepEqual(checkpoint(stage),[[1,stock.slot-1,TYPE,TYPE],[1,copy.slot-1,'HK~1','HK~1']]);
});

test('Oddballz egg copies: a copy made while the game runs lies in the crate at once, hatches as a fresh egg, and is not deleted while it is out',present,async t=>{
 const stage=await playpen(t),{w}=stage;
 for(let i=0;i<4;i++)stage.step();
 assert.equal(oddballzEggsAtHome(w.crate).length,2);
 const stock=stage.row(undefined),made=await copyOddballzEgg(w,stock),copy=made.egg;
 assert.deepEqual([copy.key,copy.tray,copy.slot,copy.copy],['HK~1',1,Math.max(...PAIR.map(([,code])=>w.crate.eggs.find(egg=>egg.code===code).slot))+1,1]);
 assert.deepEqual(stage.lists,[{text:'HK~1@1/'+copy.slot,expected:undefined,clear:[{tray:1,slot:copy.slot-1,key:'HK~1'}]}]);
 stage.step();
 assert.equal(oddballzEggsAtHome(w.crate).length,3);assert.equal(w.publishShelfContents().home[12+copy.slot],1,'the Shelf shows an egg in its slot');
 const cat=hatch(stage,copy,UNITS_DROPS[0]);
 // The installed Honker would hatch at 30 here; the copy read none of its rows.
 assert.ok(cat.age<30,'age '+cat.age);
 assert.deepEqual(checkpoint(stage),[[1,copy.slot-1,'HK~1','HK~1']]);
 assert.deepEqual(await deleteOddballzEggCopy(w,copy),{refused:'out'});
 assert.equal(w.crate.eggs.includes(copy),true);assert.equal(stage.lists.length,1,'nothing was asked of the storage');
 // The installed egg comes out beside it as before, under the type's own names.
 const other=hatch(stage,stock,UNITS_DROPS[1]);
 assert.ok(other.age>=30&&other.age>cat.age,'ages '+other.age+', '+cat.age);
 assert.deepEqual(checkpoint(stage),[[1,stock.slot-1,TYPE,TYPE],[1,copy.slot-1,'HK~1','HK~1']]);
});
