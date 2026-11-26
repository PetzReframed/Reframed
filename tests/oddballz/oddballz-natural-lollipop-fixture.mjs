import assert from 'node:assert/strict';
import {oddballzCreatureBallPoint} from '../../web/oddballz/creature.js';
import {oddballzStartupSeed} from '../../web/oddballz/raster.js';
import {setOddballzGlobal} from '../../web/oddballz/states.js';
import {loadStockOddballzTransformResolver} from './oddballz-stock-transform-fixture.mjs';

// AE.lnz names the Lollipop as Modvark's favorite toy. Leave it on the
// shelf for the swat and catch it at its new position on the next update.
// Directed. An untouched room reaches this only through local 14's look list (10e8:2abf: with a tenth of the
// looks, target = the favorite toy +9221 and global 15), within the limit on a minority of visits; the earlier
// form pinned the one swept visit that did. Here the favorite is made the target and global 15 entered as that
// routine does, every draw of the entry (1170:0043) at 100: no excited prelude. The walk, the swat and the
// one-in-two knock through the Shelf (1170:06cc) are Modvark's own; play that ends without the knock is entered again.
export async function exerciseFavoriteLollipopCatch(hatchFirstRetailEgg){
 const {w,pointer,step}=await hatchFirstRetailEgg('MODVARK','AE',11),{cat,lollipop}=w;
 assert.equal(cat.field9221,25);assert.equal(lollipop.holder,w.shelf);
 for(let tick=0;tick<240&&cat.gs.state===28;tick++)step();
 assert.notEqual(cat.gs.state,28,'the first-hatch state ended');
 const play=()=>{
  const draw=w.random.next;w.random.next=()=>100;
  try{cat.targetType=cat.field9221;setOddballzGlobal(w,15);}finally{w.random.next=draw;}
  assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5],[15,25,25]);
 };
 let swatting=false,entries=0;
 for(let tick=0;tick<2200;tick++){
  if((cat.gs.state!==15||cat.targetType!==25)&&lollipop.holder===w.shelf&&entries<8){play();entries++;}
  if(cat.gs.state===15&&cat.sm.state===54&&cat.targetType===25)swatting=true;
  if(w.shelf.field7e39&&lollipop.field7e3b){
   assert.ok(swatting,'play with the favorite toy led to a shelf swat');
   assert.ok(cat.gs.history.includes(3),'the swat requested food while the toy was still shelved');
   step();assert.equal(lollipop.holder,null);
   pointer.moveTo(lollipop.middle.x,lollipop.middle.y);pointer.leftDown();step();
   assert.equal(lollipop.held,1);assert.equal(lollipop.holder,null);
   return;
  }
  step();
 }
 assert.fail('Modvark did not knock its favorite toy off the shelf: '+JSON.stringify({entries,swatting,
  globals:[...cat.gs.history],locals:[...cat.sm.history],target:cat.targetType,packet:cat.responsePacket,
  shelfOpen:w.shelf.field7f73,holder:lollipop.holder===w.shelf?'shelf':lollipop.holder===null?null:'other'}));
}

// 10e8:2be8 can select a loose Lollipop during local 14. Offer it by hand
// after Walret chooses to eat; the first stock lick records the toy's flavor.
export async function exerciseFloorLollipop(hatchWalret,route,takeJarGrub){
 const gathering=route==='gather',highMood=route==='high mood';
 const gatherSelection=route==='gather selection',flingInterrupted=route==='make a mess interrupted';
 const directedFling=route==='directed fling',gatheringSetup=gathering||directedFling;
 const makeAMess=directedFling||flingInterrupted;
 const earlyPickup=route==='early pickup'||route==='early pickup continues';
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=hatchWalret(oddballzStartupSeed(),resolve,({w,pointer,step})=>{
  const toy=w.lollipop;
  pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();
  assert.equal(toy.held,1);
  pointer.moveTo(670,390);step();step();pointer.leftUp();step();
  assert.deepEqual([toy.holder,toy.held],[null,0]);
  if(gatheringSetup){
   // Walret's stock fasting schedule suppresses the idle tube choice in
   // darkness. Set up the room before the selected Cat leaves its egg.
   assert.equal(w.cat.inEgg,1);
   const light=w.resolveSprite(26);
   pointer.moveTo(light.middle.x,light.middle.y);step();pointer.leftDown();step();pointer.leftUp();step();
   assert.deepEqual([w.lightsOn,light.field7f73],[false,0]);
   const putAway=[w.shelf,w.resolveSprite(3),w.funnel];
   const loose=[];
   for(let id=16;id<=26;id++)if(!putAway.includes(w.resolveSprite(id).holder))loose.push(id);
   assert.deepEqual(loose,[25],'only the Lollipop starts on the floor');
   pointer.moveTo(670,390);
  }
 });
 const {cat,lollipop}=w;
 // These are recorded player inputs. The stock Brain and its RNG make all decisions.
 let previousLook=false,selectedFromLook=false,floorLicks=0,shelvedBox=false;
 let gatheredFromIdle=false,messEntry,carriedLollipop=false,fling;
 let gatheredLollipop=false,directed=false;
 const approaches=[],feedingExits=[],gatheringExits=[],messExits=[],flingFrames=[];
 const choices=new Set();
 // Record changes at the state write so nested same-tick choices remain visible.
 let globalState=cat.gs.state;
 Object.defineProperty(cat.gs,'state',{get:()=>globalState,set(state){
  if(globalState===5&&state===24)gatheredFromIdle=true;
  if(globalState===4&&state!==4)feedingExits.push({update:w.updates,to:state,local:cat.sm.state,
   cat:{...cat.middle},toy:{...lollipop.middle},walks:cat.field93e7,target:cat.field94b5,
   packet:cat.responsePacket.slice(0,3),mood:cat.sliders[11].value,rng:w.random.state});
  if(globalState===24&&state!==24)gatheringExits.push({update:w.updates,to:state,local:cat.sm.state,
   target:cat.field9503,attached:cat.attachedType,remembered:Array.from(cat.field9505).filter(Boolean),
   packet:cat.responsePacket.slice(0,3)});
  if(globalState===31&&state!==31)messExits.push({update:w.updates,to:state,local:cat.sm.state,
   target:cat.field9503,packet:cat.responsePacket.slice(0,3),speed:lollipop.speed,mood:cat.sliders[11].value});
  if(state===31)messEntry={update:w.updates,from:globalState,packet:cat.responsePacket.slice(0,3),mood:cat.sliders[11].value};
  globalState=state;
 }});
 let gatherChoice;
 if(gatheringSetup||gatherSelection){
  let target=cat.field9503;
  const putAway=[w.shelf,w.resolveSprite(3),w.funnel];
  // 1128:0191 draws the index immediately before assigning the target.
  Object.defineProperty(cat,'field9503',{get:()=>target,set(type){
   if(!gatherChoice&&cat.gs.state===24&&type>0){
    const candidates=[];
    for(let id=16;id<=26;id++)if(!putAway.includes(w.resolveSprite(id).holder))candidates.push(id);
    gatherChoice={type,candidates,draw:(w.random.state>>>16)&0x7fff};
   }
   target=type;
  }});
 }
 if(gatheringSetup){
  for(let tick=0;tick<3&&!cat.field93e5;tick++)step();
  assert.deepEqual([w.lightsOn,cat.field93e5,cat.sliders[4].value],[false,1,100]);
 }else{
  // Feed one real Grub before the idle Gathering choice. Its bite raises
  // fullness through 10d0:1be3, and leaves the Lollipop loose on the floor.
  const grub=takeJarGrub({w,pointer,step}),biteEvent=24+5*(grub.type-9);
  assert.notEqual(grub.field7f71,cat.field9225);
  const fullness=cat.sliders[4].value;
  pointer.moveTo(cat.middle.x+16,cat.middle.y);step();step();step();
  pointer.leftUp();step();
  const bit=()=>w.brain.recent.some(([event,flavor])=>event===biteEvent&&flavor===grub.field7f71);
  for(let tick=0;tick<360&&!(bit()&&grub.holder===w.resolveSprite(3));tick++)step();
  assert.ok(bit(),'Walret records the Jar Grub flavor on its stock swallow cue');
  assert.deepEqual([grub.holder?.type,grub.shown,grub.held,lollipop.holder],[3,0,0,null]);
  assert.ok(cat.sliders[4].value>fullness,'the swallowed Grub increased fullness');
 }
 const moodInterrupt=()=>feedingExits.find(({to,local,target,packet})=>
  to===13&&local===25&&target===25&&packet[0]===8&&packet[1]===169&&packet[2]===213);
 const messInterrupt=()=>messExits.find(({to,local,target,packet})=>
  to===13&&local===74&&target===25&&packet[0]===8&&packet[1]===169&&packet[2]===213);
 const ready=()=>makeAMess?Boolean(flingInterrupted?carriedLollipop&&messInterrupt():fling):
  gatherSelection?Boolean(gatherChoice):highMood?Boolean(moodInterrupt()):cat.targetType===25&&(gathering?
  cat.gs.state===24&&cat.sm.state===70:
  cat.gs.state===4&&cat.sm.state===44&&cat.field94e1===(earlyPickup?1:3));
 for(let tick=0;tick<6200;tick++){
  if(previousLook&&cat.gs.state===4&&cat.targetType===25)selectedFromLook=true;
  if(cat.targetType===25){
   const phase=cat.gs.state+','+cat.sm.state;
   if(!choices.has(phase))approaches.push({update:w.updates,phase,cat:{...cat.middle},toy:{...lollipop.middle},width:cat.baseSize.width,
    rng:w.random.state,packet:cat.responsePacket.slice(0,3),cooldown:cat.emotionCooldown});
   choices.add(phase);
   if(cat.gs.state===4&&cat.sm.state===44)floorLicks=Math.max(floorLicks,cat.field94e1);
  }
  if(cat.gs.state===31&&cat.field9503===25&&cat.attachedSprite===lollipop&&cat.attachedBall===7&&lollipop.field5f)carriedLollipop=true;
  if(directedFling&&cat.gs.state===24){
   if(cat.attachedSprite===lollipop&&cat.attachedBall===7&&lollipop.field5f)gatheredLollipop=true;
   const slot=cat.field9505.indexOf(25);
   if(gatheredLollipop&&!directed&&slot>=0){
    assert.deepEqual([lollipop.holder,lollipop.held,cat.attachedType],[null,0,0]);
    assert.deepEqual([...cat.field9551.subarray(2*slot,2*slot+2)],[lollipop.middle.x,lollipop.middle.y]);
    const limit=cat.field94fd;
    assert.ok(limit>=3);
    // Direct only the activity choice. The inherited Gathering limit, loose
    // target selection, mouth pickup, script variant and impulse stay live.
    setOddballzGlobal(w,31);
    assert.equal(cat.field94fd,limit);
    directed=true;
   }
  }
  if(makeAMess&&carriedLollipop){
   const {action,cues,history}=cat.being.sprite;
   if(cat.gs.state===31&&cat.sm.state===74){
    const last=flingFrames.at(-1);
    if(!last||last.action!==action||last.cues!==cues||last.attachment!==cat.attachedType||last.speed!==lollipop.speed){
     flingFrames.push({update:w.updates,action,cues,attachment:cat.attachedType,speed:lollipop.speed});
    }
   }
   if(cat.gs.state===31&&(cues&0x70)&&history.includes(779)&&cat.attachedType===0&&lollipop.speed>0)fling={speed:lollipop.speed};
  }
  if(ready())break;
  previousLook=cat.sm.state===14&&cat.lookObjects[cat.field93e7-1]===25;
  const box=highMood&&!shelvedBox?w.resolveSprite(20):null;
  if(gatheringSetup&&w.updates===441){
   // A stock Egg Info release plays one random button sound just before
   // this visit's first idle choice. WA.RDB has no response for event 11.
   w.publishShelfContents();
   const info=w.shelf.contents.buttons[1];
   pointer.moveTo((info.left+info.right)>>1,(info.top+info.bottom)>>1);pointer.leftDown();step();
   assert.equal(w.shelf.pressedButton,1);
   pointer.leftUp();step();
   assert.equal(w.shell.field4,15);
   pointer.moveTo(670,390);
  }else if(box&&box.holder===null&&!box.field5f&&box.shown&&box.takeable&&!box.speed&&!w.held&&cat.gs.state!==24){
   // Tidy up the other toy before the Gathering decision. The Pop Box
   // pickup itself tells Walret event 111, so the gesture must finish
   // before the Lollipop walk begins.
   const shelf=w.shelf;
   const r=Object.values(box.clampRect).some(Boolean)?box.clampRect:box.rect;
   pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);pointer.leftDown();step();
   assert.equal(box.held,1,'the hand takes the loose Pop Box before Gathering');
   w.publishShelfContents();
   const slot=shelf.contents.slots[4];
   pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);step();step();pointer.leftUp();step();
   assert.equal(box.holder,shelf,'the player put the Pop Box back on the Shelf');
   shelvedBox=true;
  }else step();
 }
 assert.ok(ready(),JSON.stringify({route,approaches,feedingExits,gatherChoice,gatheringExits,
  selectedFromLook,floorLicks,messEntry,messExits,flingFrames,gatheredLollipop,directed,carriedLollipop,
  choices:[...choices],target:cat.targetType,cat:cat.middle,toy:lollipop.middle}));
 assert.equal(lollipop.held,0);
 if(makeAMess){
  assert.ok(messEntry&&choices.has('31,25')&&choices.has('31,70'),'Walret chose, walked to and lifted the loose toy');
  assert.ok(cat.being.sprite.history.includes(779),'the stock fling action played');
  assert.deepEqual([cat.attachedType,lollipop.field5f,lollipop.holder],[0,0,null]);
  if(flingInterrupted){
   const exit=messInterrupt();
   assert.deepEqual(messEntry.packet,[8,169,221]);
   assert.ok(exit.mood>90&&flingFrames.some(({action})=>action===779));
   assert.ok(flingFrames.every(({cues,speed})=>!(cues&0x70)&&speed===0));
   assert.equal(exit.speed,0,'leaving the action releases the toy without a fling impulse');
   assert.equal(lollipop.speed,0);
   return;
  }
  assert.ok(gatheredFromIdle&&gatheredLollipop&&directed,'the directed choice follows the real Gathering return');
  assert.equal(messEntry.from,24);
  const position={...lollipop.middle},{speed}=fling;
  assert.ok(speed>98&&speed<=100,`the native 100-pixel fling impulse was ${speed}`);
  step();
  assert.notDeepEqual(lollipop.middle,position,'the released Lollipop moves across the floor');
  assert.deepEqual([lollipop.holder,lollipop.held],[null,0]);
  return {...messEntry,speed};
 }
 if(gatherSelection){
  const {type,candidates,draw}=gatherChoice;
  assert.ok(gatheredFromIdle,'Walret entered Gathering through the ordinary idle chooser');
  assert.deepEqual([type,cat.gs.state,cat.sm.state,cat.field9503,cat.field94b5,cat.targetType,cat.field94fb],[20,24,24,20,20,20,1]);
  assert.deepEqual([w.resolveSprite(20).holder,lollipop.holder],[null,null]);
  assert.ok(candidates.includes(25),'the loose Lollipop was also eligible');
  assert.equal(candidates[draw%candidates.length],type);
  return gatherChoice;
 }
 if(highMood){
  assert.ok(selectedFromLook,'Walret chose feeding directly after looking at the loose Lollipop');
  const start=approaches.find(({phase})=>phase==='4,45'),exit=moodInterrupt();
  assert.ok(start&&choices.has('4,25')&&start.update<exit.update);
  const distance=({cat,toy})=>Math.hypot(cat.x-toy.x,cat.y-toy.y);
  assert.ok(distance(start)>2*start.width&&distance(exit)<start.width,'Walret walked to within one body width of the floor toy');
  assert.ok(exit.mood>90&&exit.walks>0&&exit.walks<=20,'the calendar response interrupted an active walk');
  assert.deepEqual([lollipop.holder,cat.attachedType,floorLicks],[null,0,0]);
  return;
 }
 if(gathering){
  assert.equal(cat.field9503,25);
  assert.ok(cat.sm.history.includes(25),'Walret walked to its chosen floor toy');
  assert.deepEqual([lollipop.holder,cat.attachedType],[null,0]);
 }else{
  assert.ok(selectedFromLook,'Walret chose feeding directly after looking at the loose Lollipop');
  assert.equal(cat.attachedType,25);
  assert.ok(w.brain.recent.some(([event,flavor])=>event===95&&flavor===lollipop.field7f71));
 }
 if(route==='early pickup'){
  // In this stock visit the live random stream advances while the first
  // lick is still shown. A later pickup exercises response 192.
  for(let tick=0;tick<9;tick++)step();
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94e1,lollipop.holder,lollipop.held],[4,44,1,null,0]);
 }
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);pointer.leftDown();step();
 assert.equal(lollipop.held,1);
 if(route==='early pickup'){
  assert.deepEqual(cat.responsePacket.slice(0,3),[25,90,192]);
  assert.deepEqual([cat.gs.state,cat.attachedType],[26,0]);
  return;
 }
 if(route==='early pickup continues'){
  // Response 201 restarts GS4 and clears the floor lick count while the
  // same Lollipop stays in hand for the next lick.
  assert.deepEqual(cat.responsePacket.slice(0,3),[25,90,201]);
  assert.deepEqual([cat.gs.state,cat.targetType,cat.field94e1,lollipop.holder],[4,25,0,null]);
 }
 for(let tick=0;tick<360;tick++){
  const mouth=oddballzCreatureBallPoint(cat.being,55,cat.rect);
  pointer.moveTo(mouth.x,mouth.y);
  const licks=cat.field94e1;
  const fromHand=cat.gs.state===4&&cat.sm.state===43&&lollipop.held===1;
  step();
  if(fromHand&&cat.gs.state===4&&cat.sm.state===43&&cat.field94e1>licks){
   assert.equal(cat.attachedType,25);
   assert.ok(w.brain.recent.some(([event,flavor])=>event===95&&flavor===lollipop.field7f71));
   return;
  }
 }
 assert.fail('Walret did not lick the toy while it was in the player’s hand');
}
