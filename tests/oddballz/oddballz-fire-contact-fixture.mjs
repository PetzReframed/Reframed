import assert from 'node:assert/strict';
import {loosePogoHitsStockWalret} from './oddballz-pogo-stage-fixture.mjs';

export async function exercisePogoAndFireResponses(hatch){
 await loosePogoHitsStockWalret(hatch,({w,pointer,step})=>{
  const {cat}=w,fire=w.resolveSprite(22);
  const responses=[];
  const advance=()=>{
   step();
   const packet=cat.responsePacket.slice(0,3).join('/');
   if(packet!==responses.at(-1))responses.push(packet);
  };
  for(let shot=0;shot<8&&!responses.includes('22/141/198');shot++){
   pointer.moveTo(fire.middle.x,fire.middle.y);advance();advance();pointer.leftDown();advance();
   if(fire.held){
    for(let i=0;i<6;i++){
     const r=cat.rect;
     pointer.moveTo(pointer.x+Math.trunc((r.left+r.right)/2)+60-fire.middle.x,
                    pointer.y+Math.trunc((r.top+r.bottom)/2)+12-fire.middle.y);advance();
    }
    advance();advance();
   }
   pointer.leftUp();advance();
   for(let i=0;i<8;i++)advance();
  }
  assert.deepEqual(responses,['17/70/215','21/139/214','21/137/183','22/140/191','22/141/198']);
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
