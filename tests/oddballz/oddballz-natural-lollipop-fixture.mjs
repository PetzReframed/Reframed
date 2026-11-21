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
export async function exerciseFloorLollipop(hatchWalret,route){
 const gathering=route==='gather';
 const resolve=await loadStockOddballzTransformResolver();
 const {w,pointer,step}=hatchWalret(oddballzStartupSeed(),resolve,({w,pointer,step})=>{
  const toy=w.lollipop;
  pointer.moveTo(toy.middle.x,toy.middle.y);step();pointer.leftDown();step();
  assert.equal(toy.held,1);
  pointer.moveTo(670,390);step();step();pointer.leftUp();step();
  assert.equal(toy.holder,null);assert.equal(toy.held,0);
 });
 const {cat,lollipop}=w;
 if(gathering){
  // Put Walret beside the floor toy without picking it back up.
  for(let tick=0;tick<480&&cat.gs.state===9;tick++)step();
  const coat=oddballzCreatureBallPoint(cat.being,36,cat.rect);
  pointer.moveTo(coat.x,coat.y);pointer.rightDown();step();
  assert.equal(cat.held,1,'the player picked up the hatched Walret');
  pointer.moveTo(lollipop.middle.x-95,lollipop.middle.y);step();step();pointer.rightUp();step();
  // Local 35 waits until both sampled right-button levels are up (10e0:5e5d).
  assert.equal(cat.held,1);step();
  assert.deepEqual([cat.held,lollipop.held,lollipop.holder?.type??null],[0,0,null]);
 }
 // These are recorded player inputs. The stock Brain and its RNG make all decisions.
 let previousLook=false,selectedFromLook=false;
 const ready=()=>gathering?cat.gs.state===24&&cat.sm.state===70:
  cat.gs.state===4&&cat.sm.state===44&&cat.field94e1===(route==='early pickup'?1:3);
 for(let tick=0;tick<6200;tick++){
  if(previousLook&&cat.gs.state===4&&cat.targetType===25)selectedFromLook=true;
  if(ready()&&cat.targetType===25)break;
  previousLook=cat.sm.state===14&&cat.lookObjects[cat.field93e7-1]===25;
  step();
 }
 assert.ok(ready()&&cat.targetType===25,'Walret reached the recorded floor interaction');
 assert.equal(lollipop.held,0);
 if(gathering){
  assert.equal(cat.field9503,25);
  assert.ok(cat.sm.history.includes(25),'Walret walked to its chosen floor toy');
  assert.deepEqual([lollipop.holder,cat.attachedType],[null,0]);
 }else{
  assert.ok(selectedFromLook,'Walret chose feeding directly after looking at the loose Lollipop');
  assert.equal(cat.attachedType,25);
  assert.ok(w.brain.recent.some(([event,flavor])=>event===95&&flavor===lollipop.field7f71));
 }
 pointer.moveTo(lollipop.middle.x,lollipop.middle.y);pointer.leftDown();step();
 assert.equal(lollipop.held,1);
 if(route==='early pickup'){
  assert.deepEqual(cat.responsePacket.slice(0,3),[25,90,192]);
  assert.deepEqual([cat.gs.state,cat.attachedType],[26,0]);
  return;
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
