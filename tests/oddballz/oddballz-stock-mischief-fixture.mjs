import {stockVisitDateRows} from './oddballz-stock-clock-fixture.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {oddballzCreatureBallPoint} from '../../web/oddballz/creature.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {setOddballzGlobal} from '../../web/oddballz/states.js';

export async function hatchModvark(hatchFirstRetailEgg,seed,extraProfile=[]){
 const root=new URL('../../resources/oddballz/eggs/MODVARK/',import.meta.url);
 const room=await hatchFirstRetailEgg('MODVARK','AE',seed,scene=>{
  const bank=path=>readOddballzSpeciesBrain(readFileSync(new URL(path,root)),scene.brainDefaults);
  scene.eggBrainTables=new Map([['AE',{RDB:bank('odx/text/AE.rdb'),SDB:bank('odd/text/AE.sdb')}]]);
  const {tray,slot}=scene.eggs.find(egg=>egg.code==='AE'),prefix=tray+'/'+(slot-1)+'/';
  // Original INI ids 6/7/10/13 are Liveliness/Energy/Fullness/Fear.
  // Selector 19 requires Liveliness >= 50 and Fear < 50. A rested,
  // recently fed Modvark also gets past the sleep and hunger checks.
  const values=[[6,78],[7,84],[10,85],[13,14],...extraProfile,...stockVisitDateRows()];
  scene.creatureProfiles={integers:new Map(values.map(([id,value])=>[prefix+id,value])),learned:new Map(),paint:new Map()};
 });
 const {cat}=room.w;
 assert.ok(cat.sliders[0].value>=50&&cat.sliders[7].value<50,'the loaded profile qualifies for mischief');
 return room;
}

export async function reachStockModvarkFlight(hatchFirstRetailEgg){
 // Event 169 is the periodic Happiness >90 event, not the pickup event.
 // AE.lnz normally centers Happiness at 80 +/- 10. Start from a happy
 // saved visit and let the original slider and AE.RDB choose the outcome.
 const {w,pointer,step}=await hatchModvark(hatchFirstRetailEgg,5,[[17,100]]);
 const {cat}=w,toy=w.resolveSprite(23),seen={},calendar=[],offers=[];
 function advance(){
  const due=cat.field920f===0;
  step();
  const [source,event,response]=cat.responsePacket;
  if(due)calendar.push({state:cat.gs.state,fullness:cat.sliders[4].value,energy:cat.sliders[1].value,
   happiness:cat.sliders[11].value,event,response});
  if(source===23&&event===151&&response===216&&cat.gs.state===9&&cat.sm.state===32&&cat.being.sprite.lookSprite===toy)
   seen.watch={source,event};
  if(seen.watch&&response===237&&cat.gs.state===39){
   seen.flight??={source,event};
   if(cat.sm.state===25&&cat.field94df===1){
    seen.start??={...cat.middle};
    if(cat.middle.x!==seen.start.x||cat.middle.y!==seen.start.y)seen.moved=true;
   }
  }
 }
 pointer.moveTo(toy.middle.x,toy.middle.y);advance();pointer.leftDown();advance();
 assert.equal(toy.held,1);
 offers.push(cat.responsePacket.slice(0,3));
 // AE.RDB also accepts Beg and Play on this pickup. Return the held toy
 // to its original slot and offer it again once the prior reaction cools.
 // A loose regrasp is event 153 and cannot witness the shelf pickup.
 const home=w.shelf.contents.slots[11];
 for(let attempt=0;attempt<4&&!seen.watch&&cat.responsePacket[2]!==216;attempt++){
  pointer.moveTo((home.left+home.right)>>1,(home.top+home.bottom)>>1);advance();pointer.leftUp();advance();
  assert.equal(toy.holder,w.shelf);
  pointer.moveTo(8,8);advance();
  for(let tick=0;tick<112&&cat.emotionCooldown>0;tick++)advance();
  pointer.moveTo(toy.middle.x,toy.middle.y);advance();pointer.leftDown();advance();
  assert.equal(toy.held,1);
  offers.push(cat.responsePacket.slice(0,3));
 }
 pointer.moveTo(Math.trunc(w.stage.width/8),Math.trunc(w.stage.height*0.6));advance();
 advance();advance();pointer.leftUp();advance();
 assert.deepEqual([toy.held,toy.holder,toy.speed],[0,null,0]);pointer.moveTo(8,8);advance();
 for(let tick=0;tick<1800&&!seen.moved;tick++)advance();
 assert.ok(seen.watch&&seen.flight&&seen.moved,JSON.stringify({offers,seen,calendar,global:cat.gs.state,local:cat.sm.state,point:cat.middle}));
 assert.equal(seen.watch.source,23);
 return {w,cat,pointer,advance,seen};
}

export async function observeStockModvarkFlight(hatchFirstRetailEgg){
 const {w,cat,pointer,advance,seen}=await reachStockModvarkFlight(hatchFirstRetailEgg);
 // 10d8:11e2 can repeat flight legs. Catch the moving body and gently
 // release it on the open floor to exercise a bounded native flight exit.
 const grip=oddballzCreatureBallPoint(cat,36);
 pointer.moveTo(grip.x,grip.y);pointer.rightDown();advance();
 assert.deepEqual([cat.held,w.held,cat.sm.state],[1,1,35],'right-click catches the flying Modvark');
 pointer.moveTo(480,320);advance();advance();
 pointer.rightUp();advance();
 const released=[[cat.gs.state,cat.sm.state]];
 advance();released.push([cat.gs.state,cat.sm.state]);
 assert.deepEqual([cat.held,w.held],[0,0],'floor release frees both Modvark and the hand');
 assert.ok(cat.sm.history.includes(36),'floor release runs the post-dangling local');
 // 10e0:6852 can enter idle directly, or select navigation first.
 for(const [global,local] of released)if(global===7)assert.equal(local,23);
 assert.ok(released[1][0]===7||released[1][0]===5&&released[1][1]===14,
  'floor release ends in navigation or idle: '+JSON.stringify(released));
 return seen;
}

// The Cat can return from GatheringDecide to GS7 within the same tick that idle chooses 31/32.
export async function observeStockModvarkMischief(hatchFirstRetailEgg,seed,expected,directed=false){
 const {w,step}=await hatchModvark(hatchFirstRetailEgg,seed),{cat}=w,visits=new Set();
 if(directed){
  // Directed native idle entry. This is a separate CRT stream for the
  // activity choice. The passive stock case keeps the hatch stream.
  const live=w.random;
  w.random=createOddballzRandom(11);
  try{setOddballzGlobal(w,5);}finally{w.random=live;}
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field94fd,cat.attachedType],[31,69,5,0,0]);
 }
 for(let tick=0;tick<1800;tick++){
  const before=cat.gs.state;
  visits.add(before+'/'+cat.sm.state);
  step();
  const history=Array.from(cat.gs.history),i=history.indexOf(expected);
  // 10b8:18a8 adds both GS31 and GS32 to the same candidate list.
  // Eating objects may legitimately happen earlier in this undisturbed visit.
  if(directed&&i<0)assert.fail('Directed idle missed Make a Mess: '+JSON.stringify(history));
  if(i<0)continue;
  const activity=history[i];
  assert.equal(history[i+1],5,'the ordinary idle activity selected the gathering response');
  assert.ok(cat.sm.history.includes(69),'the selected activity evaluated its gathering candidates');
  if(i===0)continue;
  assert.equal(cat.field94fd,0);
  if(directed){
   // This single-egg crate lacks Modvark's OddLove partner. The native
   // 172/244 response interrupts the gathering script before any toy is taken.
   assert.deepEqual(history.slice(0,3),[26,31,5]);
   assert.deepEqual(cat.responsePacket,[8,172,244,-1,-1,50,112]);
   assert.deepEqual([cat.sm.state,cat.targetType,cat.attachedType,cat.field9503],[79,8,0,0]);
  }else assert.deepEqual(history.slice(i-1,i+1),[7,activity],'the empty collection returns to navigation');
  assert.ok(cat.field9505.every(type=>type===0));
  return {seed,tick,activity};
 }
 return {seed,visits:[...visits],personality:[cat.sliders[0].value,cat.sliders[7].value]};
}
