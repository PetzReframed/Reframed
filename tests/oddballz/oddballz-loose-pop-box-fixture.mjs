import assert from 'node:assert/strict';
import {setOddballzGlobal} from '../../web/oddballz/states.js';

export async function exerciseLoosePopBoxSwat(hatch,prepareScene){
 const {w,pointer,step}=await hatch('MODVARK','AE',1,prepareScene);
 const {cat,jack}=w;
 // The retail crate holds Dynaroo, Modvark's OddLove (1118:217f answers 1), so the missing-partner event 172
 // never comes there. This scene holds one egg and is given the retail crate's answer.
 cat.hasOddLovePartner=true;
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 assert.notEqual(cat.gs.state,28,'the first-hatch state ended');
 assert.equal(jack.holder,w.shelf);
 pointer.moveTo(jack.middle.x,jack.middle.y);step();pointer.leftDown();step();
 assert.equal(jack.held,1);
 pointer.moveTo(cat.middle.x+80,cat.middle.y);step();step();pointer.leftUp();step();
 assert.equal(jack.held,0);assert.equal(jack.holder,null);
 pointer.moveTo(1240,20);
 // Directed. The common Brain's rows for the released box (109, 112, 117) hold no answer, and the toy reaction
 // (10e0:379f) and the look list of local 14 each choose the box on a minority of their draws: a visit can spend
 // a thousand updates on the hand, the Tube or a song. The loose box is made the target and global 15 entered as
 // 10e0:38fa does. Every draw of that entry (1170:0043) is 100: no excited prelude, and the box is not chased
 // instead (global 16 when rand()%101 < slider 1 / 3), so the entry walks (local 24).
 // A swat that finds the sprung box out of reach twice ends in idle (1170:14cd); play is then entered again.
 for(let i=0;i<3;i++)step();
 const play=()=>{
  const draw=w.random.next;w.random.next=()=>100;
  try{cat.targetType=20;setOddballzGlobal(w,15);}finally{w.random.next=draw;}
  assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[15,20,20]);
 };
 play();

 let approached=cat.sm.state===25,hits=0,entries=1;
 for(let tick=0;tick<1000;tick++){
  if((cat.gs.state!==15||cat.targetType!==20)&&entries<5){play();entries++;}
  const swatting=cat.gs.state===15&&cat.sm.state===54&&cat.targetType===20;
  step();
  if(cat.gs.state===15&&cat.targetType===20&&cat.sm.state===25)approached=true;
  if(swatting&&jack.field7e39){
   hits++;
   assert.ok(approached);assert.equal(jack.holder,null);assert.equal(jack.held,0);
   // A successful loose-box hit can consume its second roll and leave the
   // same swatting action active instead of requesting another approach.
   if(cat.gs.state===15&&cat.targetType===20&&cat.sm.state===54)return {w,pointer,step};
  }
 }
 assert.fail('Modvark did not continue swatting after a loose Jack hit; approached='+approached+', hits='+hits+', state '+
  JSON.stringify({globals:[...cat.gs.history],locals:[...cat.sm.history],target:cat.targetType,packet:cat.responsePacket}));
}
