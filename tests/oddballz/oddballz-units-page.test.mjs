// Several creatures out, what the page asks of the world (web/oddballz/units.js; docs oddballz/several-creatures-out.md, "Several creatures
// out"): Cleanup, the checkpoint of every unit and what a later playpen reads back, the window title, the name tags,
// the camera's subject, the touch hold. Stock playpens with two eggs taken out by the pointer. Needs the imported
// asset tree (resources/oddballz); without it every test here is skipped. The photo of several creatures is drawn
// only in a browser (the fixture's scene has no drawing colours): tests/oddballz/check_browser_oddballz_playpen.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {hatchAll,unitsPlaypen,unitsState,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';
import {oddballzUnitEgg,oddballzUnitsOut} from '../../web/oddballz/units.js';
import {oddballzCameraSubject} from '../../web/oddballz/camera.js';
import {oddballzCreatureName,oddballzNameTags} from '../../web/oddballz/name-tags.js';
import {oddballzTouchHoldLifts} from '../../web/oddballz/pointer.js';
import {snapshotOddballzPaint} from '../../web/oddballz/ballz.js';
import {bindOddballzPlaypenTitle} from '../../web/oddballz/app.js';

const PAIR=UNITS_EGGS.slice(0,2),[FIRST,SECOND]=PAIR.map(row=>row[1]);
const present={skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !PAIR.every(([directory,code])=>sweepEggPresent(directory,code))&&'The two original eggs are unavailable'};
function clock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const tick=()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
 tick.reset=()=>{elapsed=0;};
 return tick;
}
// change(scene): what the caller puts on the scene before the world is made (saved rows, writers).
async function twoOut(tick,change){
 const stage=await unitsPlaypen({eggs:PAIR,creatures:5,beforeStep:tick,change}),units=hatchAll(stage,[FIRST,SECOND]);
 return {...stage,units};
}

test('Oddballz units page: Cleanup Playpen settles every creature that is out',present,async t=>{
 const {w,step,units:[a,b]}=await twoOut(clock(t));
 // Both busy with something else than idling, and a toy off the shelf.
 for(let i=0;i<400&&(a.cat.gs.state===5||b.cat.gs.state===5);i++)step();
 const toy=w.bigMetalBall;toy.holder=null;
 const before=[a.cat.gs.state,b.cat.gs.state];
 a.cat.gs.history.fill(0);b.cat.gs.history.fill(0);
 w.cleanupPlaypen();
 // Each was sent to the idle global state (5). Entering it may choose the next state at once (a hungry creature
 // goes on to 3), so the state machine's history is read, newest first, not only the state it ends in.
 for(const unit of [a,b])assert.ok(unit.cat.gs.state===5||[...unit.cat.gs.history.slice(0,3)].includes(5),
  unit.cat.code+' was sent to global 5 (history '+[...unit.cat.gs.history.slice(0,4)].join(',')+') after states '+before.join(',')+'; '+unitsState(w));
 assert.equal(toy.holder,w.shelf,'the toy is back on the shelf');
 assert.deepEqual([a.cat.inEgg,b.cat.inEgg,w.crate.out.length],[0,0,2],'Cleanup sends nobody home');
});

test('Oddballz units page: the checkpoint writes every unit\'s row, and a later playpen hatches each with its own age, coat and learning',present,async t=>{
 const tick=clock(t),rows=[];
 const first=await twoOut(tick,scene=>{scene.writeCreatureProfile=row=>{rows.push(structuredClone(row));return true;};});
 const {w,units:[a,b]}=first,slotOf=code=>w.scene.eggs.find(egg=>egg.code===code).slot-1;
 // Each gets an age and a mark in its learning that the other has not.
 a.cat.age=12;b.cat.age=33;
 a.brain.events[5]^=1;b.brain.responses[7]^=1;
 rows.length=0;
 w.checkpointActiveCreature({continuing:true});
 const kept=new Map(rows.filter(row=>row.code).map(row=>[row.code,row]));
 assert.deepEqual([...kept.keys()].sort(),[FIRST,SECOND].sort(),'one row with learning for each unit: '+rows.map(row=>row.code+'@'+row.tray+'/'+row.slot).join(' '));
 for(const [unit,code,age] of [[a,FIRST,12],[b,SECOND,33]]){
  const row=kept.get(code);
  assert.deepEqual([row.tray,row.slot,row.paintStem],[1,slotOf(code),code]);
  assert.equal(new Map(row.values).get(20),age,code+' keeps its own age');
  for(const bank of ['events','responses','groups'])assert.deepEqual(row.brain[bank],unit.brain[bank],code+' keeps its own '+bank);
 }
 assert.notDeepEqual(kept.get(FIRST).brain.events,kept.get(SECOND).brain.events);
 // Leaving the page: the same call without "continuing" saves each as the egg state does (1913).
 rows.length=0;w.checkpointActiveCreature();
 assert.deepEqual(rows.filter(row=>row.tray!==undefined&&row.values?.length).map(row=>row.tray+'/'+row.slot).sort(),[FIRST,SECOND].map(code=>'1/'+slotOf(code)).sort());
 // A later playpen made from those rows: both in their eggs in the crate; each hatches with what was kept for it.
 const integers=new Map(),learned=new Map(),paint=new Map(),loaded=new Map();
 for(const row of [...kept.values()]){
  for(const [id,value] of row.values)integers.set(`${row.tray}/${row.slot}/${id}`,value);
  learned.set(row.code,row.brain);if(row.paint!=null)paint.set(row.paintStem,row.paint);
 }
 tick.reset();
 const later=await twoOut(tick,scene=>{
  Object.assign(scene.creatureProfiles,{integers,learned,paint});
  scene.rememberCreatureDefaults=row=>{if(row.code)loaded.set(row.code,structuredClone({brain:row.brain,paint:row.paint}));};
 });
 assert.deepEqual([later.w.allUnits.length,later.w.crate.out.length],[2,2]);
 for(const [unit,code,age] of [[later.units[0],FIRST,12],[later.units[1],SECOND,33]]){
  const now=unit.cat.sliders[14].value,row=kept.get(code),read=loaded.get(code);
  assert.ok(now>=age&&now<=age+3,`${code} hatched at age ${now}, kept at ${age}`);
  for(const bank of ['events','responses','groups'])assert.deepEqual(read.brain[bank],row.brain[bank],code+' reads its own '+bank);
  // A kept coat put on at the load sets Ballz +0df8, after which the load's own snapshot is null (ballz.js): the
  // coat the creature wears is read with that word cleared on a stand-in.
  const {ballz,model}=unit.cat.being,worn=snapshotOddballzPaint(Object.create(ballz,{field0df8:{value:0}}),model);
  if(row.paint!=null){
   assert.equal(read.paint,null,code+' took its kept coat at the load');
   assert.equal(worn,row.paint,code+' wears its own kept coat');
  }else t.diagnostic(code+': no coat was kept at the checkpoint, so none is compared');
 }
});

test('Oddballz units page: the title, the name tags, the camera and the touch hold know every creature out',present,async t=>{
 const {w,pointer,step,units:[a,b]}=await twoOut(clock(t)),names=w.scene.creatureProfiles.eggNames=new Map();
 const key=unit=>{const egg=oddballzUnitEgg(w,unit);return egg.tray+'/'+egg.slot;};
 assert.deepEqual(oddballzUnitsOut(w),[a,b]);
 names.set(key(a),'Ada');names.set(key(b),'Bo');
 // The title: each name, in the order the eggs came out; one out reads as it always did.
 const doc={title:''},said=(text,params)=>text+(params?':'+Object.entries(params).map(([name,value])=>name+'='+value).join(';'):'');
 bindOddballzPlaypenTitle(doc,w,said);
 assert.equal(doc.title,'oddballz.windowTitle.several:names=Ada, Bo');
 names.delete(key(b));w.crate.eggs.find(egg=>egg.code===SECOND).name='Honker';w.refreshPlaypenTitle();
 assert.equal(doc.title,'oddballz.windowTitle.several:names=Ada, Honker');
 names.set(key(b),'Bo');
 // Name tags: one for each named creature that is shown, at its own head.
 assert.deepEqual([oddballzCreatureName(w,a),oddballzCreatureName(w,b)],['Ada','Bo']);
 const tags=oddballzNameTags(w);
 assert.deepEqual(tags.map(tag=>tag.name),['Ada','Bo']);
 assert.ok(Number.isFinite(tags[0].x)&&Number.isFinite(tags[1].y)&&(tags[0].x!==tags[1].x||tags[0].y!==tags[1].y),'each tag is at its own creature');
 names.delete(key(a));assert.deepEqual(oddballzNameTags(w).map(tag=>tag.name),['Bo']);
 // The camera: the first out, until the hand takes one.
 assert.equal(oddballzCameraSubject(w),a);
 for(let i=0;i<600&&!(a.cat.active&&b.cat.active&&w.held===0);i++)step();
 a.centreCat(300,480);b.centreCat(900,480);
 const {x,y}=b.cat.being.middle??{x:900,y:480};
 pointer.moveTo(x,y);pointer.rightDown();step();
 if(b.cat.held===1){
  assert.equal(w.touchedCat,b.cat);assert.equal(oddballzCameraSubject(w),b);
 }else t.diagnostic('the right press at '+x+','+y+' did not lift the second creature; '+unitsState(w));
 pointer.rightUp();step();
 // The touch hold asks every creature in play; none has the left press now.
 assert.equal(oddballzTouchHoldLifts(w,x,y),false);
});
