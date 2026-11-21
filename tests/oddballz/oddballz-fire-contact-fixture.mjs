import assert from 'node:assert/strict';
import {loosePogoHitsStockWalret} from './oddballz-pogo-stage-fixture.mjs';

// Directed. Every stimulus is the real one: the Seismo-Ball dropped away from Walret (event 70), the charged
// Robo Pogo hopping into it (139) and past it (137), Fire taken from the Shelf (140) and put back (141). What is
// set, each at the moment the Brain consults the row:
// - the answer. The common row 70 is 189 or 215; WA.RDB rows 137, 140 and 141 hold three answers each. The one
//   under test is selected through the Brain's forced word. Row 139 has the single answer 214.
// - the 112-update protection of 1110:1af4 for rows 137, 140 and 141 (priorities 75, 80, 80). The Pogo answers
//   every contact at priority 100 while it stays charged, so a lower answer is admitted only on a visit where
//   112 quiet updates happen to precede it. The protection is ended as the row is consulted.
// The earlier form dropped Fire beside Walret eight times and pinned the five packets of one visit; a drop
// raises 143, never 141, and its Snow freezes Walret (row 148: 94), which refuses every later answer.
export async function exercisePogoAndFireResponses(hatch){
 const answers=new Map([[70,215],[137,183],[140,191],[141,198]]),unprotected=new Set([137,140,141]);
 const directed=(...args)=>{
  const stage=hatch(...args),{brain,cat}=stage.w,choose=brain.chooseEvent;
  brain.chooseEvent=index=>{
   if(answers.has(index))brain.forced=answers.get(index);
   if(unprotected.has(index))cat.emotionCooldown=0;
   return choose(index);
  };
  return stage;
 };
 await loosePogoHitsStockWalret(directed,({w,pointer,step})=>{
  const {cat}=w,fire=w.resolveSprite(22),pogo=w.resolveSprite(21);
  const responses=[];
  const record=()=>{
   const packet=cat.responsePacket.slice(0,3).join('/');
   if(packet!==responses.at(-1))responses.push(packet);
  };
  const advance=()=>{step();record();};
  const until=(packet,limit,more=()=>true)=>{
   for(let i=0;i<limit&&!responses.includes(packet)&&more();i++)advance();
   assert.ok(responses.includes(packet),'expected '+packet+': '+JSON.stringify({responses,charge:pogo.field7f73,
    state:[cat.gs.state,cat.sm.state],cat:cat.middle,pogo:pogo.middle}));
  };
  const heard=id=>cat.heard.some(([kind,event])=>kind==='event'&&event===id);
  record();
  until('17/70/215',4);
  until('21/139/214',300);
  // 1158:7e11 raises 137 only for a loose Pogo charged to 42 or more that ends a hop within 50 of Walret
  // without touching it.
  until('21/137/183',1500,()=>pogo.field7f73>=42);
  assert.equal(fire.holder,w.shelf);
  const place={...fire.middle};
  pointer.moveTo(place.x,place.y);advance();advance();pointer.leftDown();advance();
  assert.equal(fire.held,1,'the Shelf released Fire');assert.ok(heard(140));
  until('22/140/191',3);
  pointer.moveTo(place.x,place.y);advance();pointer.leftUp();advance();
  assert.equal(fire.holder,w.shelf,'Fire went back to its place on the Shelf');assert.ok(heard(141));
  until('22/141/198',3);
  assert.ok(responses.lastIndexOf('22/140/191')<responses.lastIndexOf('22/141/198'));
 });
}

export async function exerciseRepeatedSnow(hatch,prepare){
 const stage=await exerciseFireContact(hatch,1,prepare),{w,step,pointer}=stage;
 const {cat,snow}=w,fire=w.resolveSprite(22),start=cat.heard.length,flights=[];
 const advance=()=>{
  step();
  if(flights.length<40&&(snow.field7f73||snow.field7fc1===1))
   flights.push([snow.rect.left,snow.rect.top,snow.rect.right,snow.rect.bottom,{...cat.rect}]);
 };
 for(let attempt=0;attempt<4;attempt++){
  pointer.moveTo(fire.middle.x,fire.middle.y);advance();advance();pointer.leftDown();advance();
  if(fire.held){
   for(let i=0;i<8;i++){
    const r=cat.rect;
    pointer.moveTo(pointer.x+Math.trunc((r.left+r.right)/2)+60-fire.middle.x,
                   pointer.y+Math.trunc((r.top+r.bottom)/2)+12-fire.middle.y);advance();
   }
   advance();advance();
  }
  pointer.leftUp();advance();
  for(let i=0;i<12&&snow.field7fc5<2;i++)advance();
  if(snow.field7fc5>=2)break;
 }
 const events=cat.heard.slice(start).filter(([op])=>op==='event').map(([,id])=>id);
 assert.ok(events.includes(147)&&events.includes(148)&&snow.field7fc5>=2,JSON.stringify({events,flights,hits:snow.field7fc5,cat:cat.middle,fire:fire.middle}));
 return stage;
}

export async function exerciseFireContact(hatchFirstRetailEgg,seed=1,prepareScene=null){
 const {w,step,pointer}=await hatchFirstRetailEgg('WALRET','WA',seed,prepareScene),{cat,snow}=w,fire=w.resolveSprite(22);
 assert.equal(fire.holder,w.shelf);assert.equal(snow.holder,w.resolveSprite(4));
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.notEqual(cat.gs.state,28);
 pointer.moveTo(fire.middle.x,fire.middle.y);step();pointer.leftDown();step();
 assert.equal(fire.held,1);assert.equal(fire.holder,null);
 // Snow starts twelve pixels above Fire and travels forty pixels left each tick.
 // Correct the hand position against the live grip and target bounds.
 for(let i=0;i<8;i++){
  const {left,top,right,bottom}=cat.rect;
  pointer.moveTo(pointer.x+Math.trunc((left+right)/2)+60-fire.middle.x,
                 pointer.y+Math.trunc((top+bottom)/2)+12-fire.middle.y);
  step();
 }
 step();step();
 const hits=snow.field7fc5,start=cat.heard.length,originalColours=cat.being.model.colours.slice();
 pointer.leftUp();step();assert.equal(fire.held,0);
 for(let i=0;i<40&&snow.field7fc5===hits;i++)step();
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.equal(snow.field7fc5,hits+1,JSON.stringify({events,cat:cat.rect,fire:fire.rect,snow:snow.rect}));
 assert.ok(events.includes(147)&&events.indexOf(147)<events.indexOf(148));
 assert.ok(w.brain.recent.some(([id,detail])=>id===148&&detail===-1));
 assert.equal(snow.contacts[8],1);assert.equal(snow.field7fc3,1);
 return {w,step,pointer,originalColours};
}
