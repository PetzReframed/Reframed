import assert from 'node:assert/strict';
import {setOddballzGlobal} from '../../web/oddballz/states.js';

// Directly select the two activities. Their target selection, walking, script
// cues and state transitions run on the stock playpen clock.
export function exerciseStockEatEverything(makeStage,type=25){
 const {w,pointer,step}=makeStage(),{cat,shelf}=w,toy=w.resolveSprite(type);
 const lollipop=type===25,swallowEvent={16:62,17:73,25:94}[type];
 assert.ok(swallowEvent);
 assert.deepEqual([cat.code,cat.inEgg,cat.field94fd],['WA',0,0]);
 for(let tick=0;tick<1200&&cat.gs.state===9;tick++)step();
 assert.notEqual(cat.gs.state,9);
 for(let type=16;type<=26;type++){
  const holder=w.resolveSprite(type).holder;
  assert.ok(holder===shelf||holder===w.resolveSprite(3)||holder===w.resolveSprite(4),'stored toy '+type);
 }
 const cap=Math.max(3,Math.trunc(cat.sliders[5].value/5));
 setOddballzGlobal(w,24);
 assert.equal(cat.field94fd,cap);
 for(let tick=0;tick<480&&cat.gs.state===24;tick++)step();
 assert.deepEqual([cat.gs.state,cat.field94fb],[7,0],'empty room returns from Gathering without using the cap');

 if(type===17){
  const row=new DataView(w.brain.events.buffer,w.brain.events.byteOffset+73*20,20);
  assert.deepEqual([2,8,14].map(at=>row.getInt16(at,true)),[-1,-1,-1],'Walret has no response to swallowing the Seismo-Ball');
 }
 pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();
 assert.equal(toy.held,1);
 if(lollipop)assert.deepEqual([cat.gs.state,...cat.responsePacket.slice(0,3)],[36,25,88,209]);
 if(type===16){
  // Fire the Transformer left of Walret and let its shot finish before
  // selecting Eat Everything. A shot through Walret emits event 64.
  const x=cat.rect.left-45,y=cat.middle.y;
  for(let i=0;i<4;i++){pointer.moveTo(pointer.x+x-toy.middle.x,pointer.y+y-toy.middle.y);step();}
  const start=cat.heard.length;
  pointer.leftUp();step();
  const gunEvents=()=>cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
  for(let i=0;i<45&&!gunEvents().includes(66);i++)step();
  const events=gunEvents();
  assert.ok(events.includes(63)&&events.includes(66)&&!events.includes(64),'Transformer shot events '+JSON.stringify(events));
  assert.ok(w.rayBullet.holder===w.resolveSprite(4));
 }else{pointer.moveTo(cat.middle.x+48,cat.middle.y);step();step();pointer.leftUp();step();}
 assert.equal(toy.holder,null);assert.deepEqual([toy.held,toy.shown],[0,1]);
 setOddballzGlobal(w,32);
 assert.equal(cat.field94fd,cap);
 const locals=[];
 let swallowed=false,recorded=false,visited=false;
 for(let tick=0;tick<1200;tick++){
  if(cat.gs.state===32&&locals.at(-1)!==cat.sm.state)locals.push(cat.sm.state);
  swallowed||=toy.holder===cat&&toy.shown===0;
  recorded||=w.brain.recent.some(([event,detail])=>event===swallowEvent&&detail===-1);
  const slot=cat.field9505.indexOf(type);
  visited=slot>=0&&cat.field95e9[slot]===1;
  if(visited||cat.gs.state!==32)break;
  step();
 }
 const detail=JSON.stringify({locals,global:cat.gs.state,target:cat.targetType,walk:cat.field94b5,
  toy:toy.middle,cat:cat.middle,swallowed,recorded,visited,packet:cat.responsePacket,history:w.brain.history});
 assert.deepEqual(locals.slice(0,5),[69,24,25,39,40],detail);
 assert.ok(swallowed&&recorded,detail);
 if(lollipop){
  assert.deepEqual([cat.gs.state,cat.sm.state,...cat.responsePacket.slice(0,3)],[29,86,25,94,251],detail);
  assert.equal(cat.field9505.indexOf(type),-1,'the singing interruption leaves the consumed Lollipop unrecorded in the visit table');
  assert.ok(!cat.field95e9.some(Boolean),detail);
 }else if(type===16){
  assert.ok(w.brain.history.some(row=>row[1]===62&&row[2]===236),detail+' '+JSON.stringify(w.brain.history));
  assert.deepEqual([cat.gs.state,cat.sm.state,...cat.responsePacket.slice(0,3)],[38,95,16,62,236],detail);
  const {sprite,body}=cat.being;
  assert.deepEqual(Array.from(sprite.history.slice(0,2)),[881,882]);
  assert.ok(cat.shown&&cat.rect.right>cat.rect.left&&cat.rect.bottom>cat.rect.top,
   'the swallowed Transformer response must publish a visible Walret pose');
  // Retail action 881 transitions from the eating pose (state 133) to
  // the drifting pose (state 7), before 882 uses its own sequence.
  assert.ok(body.state[0]>=10600&&body.state[0]<=10615,'Walret transition frame '+body.state[0]);
 }else assert.ok(visited,detail);
 return {w,pointer,step};
}
