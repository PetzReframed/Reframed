// What several creatures out share, on stock playpens with two eggs taken out by the pointer (web/oddballz/units.js;
// docs oddballz/several-creatures-out.md): the sound device's count of cache rows in use when a unit is made during play, and the
// Snow's and the ray's meeting with an eye, of which each creature has a pair. Needs the imported asset tree
// (resources/oddballz); without it every test here is skipped. The same without assets, with the sample cache and
// the photo of all: oddballz-units-shared-parts.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {ODDBALLZ_UPDATE_MS,oddballzCreatureBallPoint} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTree,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {hatchAll,takeOutEgg,unitsPlaypen,unitsState,UNITS_DROPS,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';
import {moveOddballzSprite,oddballzNearFunnel} from '../../web/oddballz/egg.js';
import {ejectOddballzEye} from '../../web/oddballz/food.js';
import {applyOddballzSnowContact,recordOddballzSnowContacts} from '../../web/oddballz/snow-collision.js';
import {launchOddballzRayBullet,tickOddballzRayBullet} from '../../web/oddballz/raygun.js';

const PAIR=UNITS_EGGS.slice(0,2),[FIRST,SECOND]=PAIR.map(row=>row[1]);
const present={skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !PAIR.every(([directory,code])=>sweepEggPresent(directory,code))&&'The two original eggs are unavailable'};
function clock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
}

const tipTables=PAIR.map(([directory,code])=>[code,new URL(`eggs/${directory}/odd/text/${code}.stb`,sweepTree)]);
test('hatching a second stock creature preserves the first creature’s tutorial',{
 skip:present.skip||!tipTables.every(([,path])=>existsSync(path))&&'The original egg tip tables are unavailable'
},async t=>{
 const stage=await unitsPlaypen({eggs:PAIR,creatures:2,beforeStep:clock(t),change:scene=>{
  scene.eggTipTables=new Map(tipTables.map(([code,path])=>[code,readFileSync(path)]));
 }});
 const {textTips:tips}=stage.w,introductions=[],show=tips.showEggTip;
 const decoder=new TextDecoder('windows-1252');
 t.mock.method(tips,'showEggTip',(unit,selector)=>{
  show(unit,selector);
  if(selector===0)introductions.push(decoder.decode(tips.tipBuffer.subarray(0,tips.tipBuffer.indexOf(0))));
 });
 hatchAll(stage,[FIRST,SECOND]);
 assert.deepEqual(introductions,['Walret is the most lovable oaf that ever hatched from an egg.']);
});

function dropStockEggAtFunnel({w,pointer,step},code,offset){
 const {shelf,crate}=w,row=crate.eggs.find(egg=>egg.code===code),home=shelf.contents.slots[12+row.slot];
 pointer.moveTo((home.left+home.right)>>1,(home.top+home.bottom)>>1);step();step();
 pointer.leftDown();step();
 const unit=w.allUnits.find(u=>u.egg.held);
 assert.equal(unit?.egg.code,code);assert.equal(unit.shell.eggSlot,row.slot-1);
 pointer.moveTo(shelf.rect.left+offset,shelf.rect.top-150);step();step();
 assert.equal(crate.funnel,1);pointer.leftUp();step();
 assert.equal(unit.egg.falling,1,code+' entered the funnel on a gentle release');
 return unit.egg;
}

test('two stock eggs dropped into the same funnel return to their own slots before the funnel closes',present,async t=>{
 const stage=await unitsPlaypen({eggs:PAIR,creatures:2,beforeStep:clock(t)}),{w,step}=stage;
 const {shelf,crate}=w;
 const first=dropStockEggAtFunnel(stage,FIRST,40),second=dropStockEggAtFunnel(stage,SECOND,110);
 assert.equal(first.falling,1,'the later release overlaps the first fall');
 assert.deepEqual(crate.out,[{tray:1,slot:6},{tray:1,slot:0}]);
 for(let i=0;i<45&&first.falling;i++)step();
 assert.equal(first.holder,shelf);assert.equal(second.falling,1);
 assert.deepEqual([crate.funnel,crate.funnelBusy,crate.out],[1,1,[{tray:1,slot:0}]]);
 assert.deepEqual([shelf.contents.home[19],shelf.contents.home[13]],[1,0]);
 for(let i=0;i<45&&second.falling;i++)step();
 assert.equal(second.holder,shelf);
 assert.deepEqual([crate.funnel,crate.funnelBusy,crate.out],[0,0,[]]);
 assert.deepEqual([shelf.contents.home[19],shelf.contents.home[13]],[1,1]);
});

test('a stock creature released on the floor stays out while another egg holds the funnel open',present,async t=>{
 const stage=await unitsPlaypen({eggs:PAIR,creatures:2,beforeStep:clock(t)}),{w,pointer,step}=stage;
 const [{cat}]=hatchAll(stage,[FIRST]),{crate,shelf}=w;
 const egg=dropStockEggAtFunnel(stage,SECOND,40);
 const lift=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(lift.x,lift.y);pointer.rightDown();step();
 assert.deepEqual([cat.held,cat.sm.state,w.held],[1,0x23,1],unitsState(w));
 pointer.moveTo(420,360);step();step();
 const {x,y}=cat.being.middle;
 assert.equal(oddballzNearFunnel(shelf.rect,x,y),false);
 pointer.rightUp();step();assert.equal(cat.held,1);
 step();
 assert.deepEqual([egg.falling,crate.funnel,crate.funnelBusy],[1,1,1]);
 assert.deepEqual([cat.held,cat.shown,cat.out,w.held],[0,1,1,0],unitsState(w));
 assert.ok(cat.sm.history.includes(0x24),'the creature went through the normal floor release');
 for(let i=0;i<45&&egg.falling;i++)step();
 assert.equal(egg.holder,shelf);
 assert.deepEqual([crate.funnel,crate.funnelBusy,crate.out],[0,0,[{tray:1,slot:6}]]);
 assert.deepEqual([cat.shown,cat.out],[1,1]);
});

test('Oddballz units: a unit made during play leaves the sound device\'s count of rows in use as it is',present,async t=>{
 const stage=await unitsPlaypen({eggs:PAIR,creatures:5,beforeStep:clock(t)}),{w}=stage,device=w.shelfSound.soundContext.shared;
 hatchAll(stage,[FIRST]);
 assert.equal(w.allUnits.length,1);
 // Five cache rows hold a sample that sounds or has just ended. (This playpen's output is silent, so no sound is
 // admitted and nothing else moves the count.) The second egg is pressed in the crate: its unit is made, with its
 // creature's sound owner and its two eyes'.
 device.field6a5c=5;
 const unit=takeOutEgg(stage,SECOND,UNITS_DROPS[1]);
 assert.ok(unit,'the second egg was not taken out; '+unitsState(w));
 assert.equal(w.allUnits.length,2);
 assert.notEqual(unit.cat.sound,w.cat.sound,'the unit has a sound owner of its own');
 assert.equal(device.field6a5c,5,'1018:00b0 cleared the count for each owner it made');
});

test('Oddballz units: the Snow and the ray meet the eye they overlap, the first creature\'s or the second\'s',present,async t=>{
 const stage=await unitsPlaypen({eggs:PAIR,creatures:5,beforeStep:clock(t)}),{w}=stage,[a,b]=hatchAll(stage,[FIRST,SECOND]);
 const eyes=[a.resolveSprite(12),b.resolveSprite(12)],{snow,rayBullet:bullet}=w;
 assert.ok(snow&&bullet,'this playpen has the Sno-Blaster\'s snow and the Transformer\'s ray');
 assert.notEqual(eyes[0],eyes[1]);
 // Both creatures stand in the lower half of the stage and lose their left eye; the eyes are put out of the way,
 // low on the left.
 a.centreCat(250,480);b.centreCat(1000,480);
 ejectOddballzEye(eyes[0],a,14);ejectOddballzEye(eyes[1],b,14);
 const park=eye=>Object.assign(eye.rect,{left:10,top:700,right:20,bottom:710});
 eyes.forEach(park);
 for(const [index,eye] of eyes.entries()){
  const whose=index?'the second creature\'s eye':'the first creature\'s eye',other=eyes[1-index],untouched=[other.speed,other.angle];
  // The Snow lies over this eye alone.
  Object.assign(eye.rect,{left:600,top:100,right:640,bottom:140});Object.assign(snow.rect,eye.rect);
  const flags=recordOddballzSnowContacts(snow,w);
  assert.equal(flags[12],1,'the Snow meets '+whose);assert.equal(snow.hitEyes[0],eye);
  eye.speed=0;eye.field823b=10;
  applyOddballzSnowContact(snow,w,12);
  assert.equal(eye.field823b,40,whose+' is the one counted');
  assert.ok(Math.abs(eye.speed-50)<.001,whose+' is the one thrown: '+eye.speed);
  park(eye);
  // The ray, fired from the top of the stage, where nothing else lies in its way.
  eye.speed=0;
  moveOddballzSprite(w.resolveSprite(16),640,120,w.stage);launchOddballzRayBullet(bullet,w);
  tickOddballzRayBullet(bullet,w);
  assert.equal(bullet.holder,null,'the ray is in flight; '+unitsState(w));
  const r=bullet.rect;
  Object.assign(eye.rect,{left:r.left-45,top:r.top-1,right:r.right-35,bottom:r.bottom+1});
  tickOddballzRayBullet(bullet,w);
  assert.equal(bullet.contacts[12],1,'the ray meets '+whose+'; '+unitsState(w));assert.equal(bullet.hitEyes[0],eye);
  assert.ok(Math.abs(eye.speed-50)<.001,whose+' is thrown by the ray: '+eye.speed);
  assert.notEqual(bullet.holder,null,'the ray is spent');
  assert.deepEqual([other.speed,other.angle],untouched,'the other creature\'s eye is left as it lay');
  park(eye);
 }
});
