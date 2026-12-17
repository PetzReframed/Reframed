// The six downloadable creatures against the ordinary toys and food (GAPS
// task 6). Each test hatches its own creature from the original egg with its
// shipped .rdb table and drives one interaction with the pointer. The expected
// responses are read from that table at run time (section 1 rows, section 3
// group rows, the LNZ flavors); the test asserts the event, the selected
// response, that the response is taken up and returns to ordinary play, and
// the state of the toy and creature afterwards.
// Run one creature at a time: --test-name-pattern "download toys: Norvil:".
import test from 'node:test';
import assert from 'node:assert/strict';
import {admission,assertResponse,assertValid,carry,centre,describeStage,downloads,downloadSkip,entryText,eventRow,eventsSince,
 finish,flavorKind,formStem,groupResponse,hatchDownload,holdUntilCalm,mockStageClock,quiet,release,selection,still,take,
 takeJarGrub} from './oddballz-download-toys-fixture.mjs';

const GRUB_SEEDS=6;      // hatches tried for a Grub the creature may eat and does eat
const OFFER_UPDATES=220; // the dangled Grub waiting for the trick (as the startup test)
const EAT_UPDATES=900;   // the released Grub waiting to be swallowed
const TUBE_DROPS=3;      // Liqui-Food drops tried for a first bite
const BITE_UPDATES=700;  // one dropped tube waiting for that bite
const SNOW_SHOTS=4;      // Sno-Blaster releases tried for a hit
const RAY_SHOTS=5;       // Transformer releases tried for a hit that is not a misfire

for(const creature of downloads){
 const [,code,name]=creature,skip=downloadSkip(creature),options=skip?{skip}:{};
 const title=what=>`download toys: ${name}: ${what}`;

 // 1. A Grub from the Grubz Hole is dangled for a trick, released as the
 // reward, eaten, and the swallow row of the table answers.
 test(title('Grub reward'),options,async t=>{
  const clock=mockStageClock(t),declined=[];
  let done=null;
  for(let seed=1;seed<=GRUB_SEEDS&&!done;seed++){
   const stage=await hatchDownload(creature,seed,clock),{w,pointer,step,bank,log}=stage,{cat,brain}=w;
   quiet(stage,'before the Grub offer');
   const grub=takeJarGrub(stage),flavor=grub.field7f71,love=cat.field921d;
   const decline=reason=>{declined.push(`seed ${seed}, Grub ${grub.type} (flavor ${flavor}): ${reason}`);};
   // 1198:00be refuses a poison Grub and 1178:149b takes the Grub Love type
   // to global 14 instead of training. Neither is eaten: another hatch.
   if(flavor===cat.field9225){decline('its flavor is the poison flavor');continue;}
   if(love>=1&&love<=3&&grub.type===love+8){decline('it is the Grub Love type');continue;}
   const kind=grub.type-9,trickEvent=25+5*kind,eatEvent=24+5*kind;
   const trickRow=eventRow(bank,trickEvent),eatRow=eventRow(bank,eatEvent),group=groupResponse(bank,eatEvent,flavor);
   assert.ok(trickRow.ids.length>0&&trickRow.ids.every(id=>id>=252&&id<=281),`${name}: row ${trickEvent} lists tricks ${JSON.stringify(trickRow.ids)}`);

   // Dangle it in front of the head (global 41 walks up, 10f0 queues the trick event).
   let mark=log.length;
   pointer.moveTo(cat.middle.x+16,cat.middle.y);step();
   for(let tick=0;tick<OFFER_UPDATES&&cat.sm.state!==99&&grub.held;tick++){
    const reach=centre(cat.being.body.targetRectangle(cat.baseSize.width,cat.baseSize.height,4));
    pointer.moveTo(pointer.x+reach.x-grub.middle.x,pointer.y+reach.y-grub.middle.y);
    step();
   }
   if(cat.sm.state!==99||!grub.held){
    decline(`no trick in ${OFFER_UPDATES} updates (global ${cat.gs.state}, local ${cat.sm.state}, target ${cat.targetType})`);continue;
   }
   // The latest selection is the trick now running (an earlier one may have been declined).
   const trick=assertResponse(stage,mark,trickEvent,trickRow.ids,'the dangled Grub',true);
   const trickId=trick.packet[2];
   assert.deepEqual(cat.responsePacket.slice(0,3),[grub.type,trickEvent,trickId],describeStage(stage));
   const live=eventRow({events:brain.events},trickEvent),before=live.slots.find(slot=>slot.id===trickId)?.weight;
   assert.ok(Number.isInteger(before),`${name}: the live row ${trickEvent} still lists trick ${trickId}`);

   // Let go while it performs: 10e0:259f rewards the trick once.
   mark=log.length;
   const heard=cat.heard.length,rate=cat.being.model.learningRate;
   pointer.leftUp();
   for(let tick=0;tick<5&&grub.held;tick++)step();
   assert.deepEqual([grub.held,w.held],[0,0],describeStage(stage));
   assert.equal(eventRow({events:brain.events},trickEvent).slots.find(slot=>slot.id===trickId)?.weight,Math.min(100,before+rate),
    `${name}: the released Grub rewards trick ${trickId} by the learning rate ${rate}; ${describeStage(stage)}`);

   const path=[];
   let swallowed=false;
   for(let tick=0;tick<EAT_UPDATES&&!swallowed;tick++){
    const key=cat.gs.state+'/'+cat.sm.state;
    if(path.at(-1)!==key&&path.length<60)path.push(key);
    step();
    swallowed=eventsSince(cat,heard).includes(eatEvent);
   }
   if(!swallowed){decline(`released but not eaten in ${EAT_UPDATES} updates (global/local path ${path.join(' ')})`);continue;}
   assert.ok(brain.recent.some(([id,detail])=>id===eatEvent&&detail===flavor),
    `${name}: the swallow recorded event ${eatEvent} with flavor ${flavor}; ${describeStage(stage)}`);
   // The event was queued inside the Cat's own update; the Brain answers on the next one.
   for(let tick=0;tick<3&&!selection(log,mark,group?-2:eatEvent);tick++)step();
   let response;
   if(group){
    response=assertResponse(stage,mark,-2,[group.id],`group row ${group.row} for the swallowed flavor ${flavor}`).packet[2];
   }else if(eatRow.ids.length){
    response=assertResponse(stage,mark,eatEvent,eatRow.ids,'the swallowed Grub').packet[2];
    assert.deepEqual(cat.responsePacket.slice(0,3),[grub.type,eatEvent,response],describeStage(stage));
   }else{
    const found=selection(log,mark,eatEvent);
    assert.ok(found&&found.packet[2]===-1&&!found.won,`${name}: row ${eatEvent} has no response, so none may run; ${entryText(found?.entry)}`);
    response='none (the table has no row)';
   }
   const {updates,path:after}=finish(stage,'the swallowed Grub');
   for(let tick=0;tick<200&&grub.behavior.state!==1;tick++)step();
   assert.equal(grub.behavior.state,1,`${name}: the eaten Grub is back in the Grubz Hole; ${describeStage(stage)}`);
   assertValid(stage,'after the Grub');
   done=`seed ${seed}: Grub ${grub.type} (flavor ${flavor}), trick ${trickId} for event ${trickEvent}, weight ${before} -> ${Math.min(100,before+rate)}; `+
    `eating path ${path.join(' ')}; event ${eatEvent} -> response ${response}; ordinary play after ${updates} updates (${after.join(' ')})`;
  }
  for(const line of declined)t.diagnostic(`${name} Grub not used: ${line}`);
  assert.ok(done,`${name}: no hatch in seeds 1..${GRUB_SEEDS} ate a rewarded Grub: ${declined.join('; ')}`);
  t.diagnostic(`${name} Grub reward: ${done}`);
 });

 // 2. The Liqui-Food tube is taken from the Shelf and dropped beside the
 // creature; the first bite reports the tube's flavor to the Brain.
 test(title('Liqui-Food'),options,async t=>{
  const stage=await hatchDownload(creature,1,mockStageClock(t)),{w,step,bank,log}=stage,{cat,brain}=w;
  const tube=w.resolveSprite(24),shelved=()=>tube.holder===w.shelf||tube.holder===w.resolveSprite(3);
  quiet(stage,'before the Liqui-Food offer');
  assert.ok(tube.holder===w.shelf,`${name}: the tube starts on the Shelf`);
  const flavor=tube.field7f71,taste=flavorKind(cat,bank,53,flavor),dropRow=eventRow(bank,49),biteRow=eventRow(bank,53);
  t.diagnostic(`${name} Liqui-Food: starting flavor ${flavor} is ${taste.kind} (favourite ${cat.field9223}, poison ${cat.field9225}`+
   `${taste.group?`, group row ${taste.group.row} -> response ${taste.group.id}`:', no group row'}); row 49 ${JSON.stringify(dropRow.ids)}, row 53 ${JSON.stringify(biteRow.ids)}`);
  assert.ok(dropRow.ids.length>0,`${name}: row 49 answers a nearby drop`);
  // 1110:1e34: 194 sends the creature to eat the event's source, 202 to eat the tube.
  const eating=dropRow.ids.find(id=>id===194||id===202);
  const drops=taste.kind==='poison'||eating===undefined?1:TUBE_DROPS,chosen=[];
  let bite=false,recorded=false,mark=0,amount=100;
  for(let drop=0;drop<drops&&!bite;drop++){
   take(stage,tube,'the Liqui-Food tube');
   // 1130:0ed6 asks 1150:2814 on every release: a toy let go with the pointer
   // inside the open Shelf's toy rectangle (+8249) goes back to its slot
   // (event 46), wherever the creature stands. A creature that answers the
   // pickup by coming for the tube ends up at the Shelf, so the tube is first
   // carried well clear of it and the creature left to follow.
   const bounds=w.shelf.contents.toyBounds,{width,height}=w.stage;
   const clearX=bounds.left>width-bounds.right?Math.max(120,bounds.left-420):Math.min(width-120,bounds.right+420);
   const clearY=Math.max(120,Math.min(height-120,cat.middle.y));
   carry(stage,tube,()=>({x:clearX,y:clearY}),4);
   holdUntilCalm(stage,tube,'the Liqui-Food tube');
   // Beside the creature, on the side away from the Shelf if it stands at it.
   const beside=()=>{
    const point={x:cat.middle.x+20,y:cat.middle.y};
    if(point.x>=bounds.left-40&&point.x<=bounds.right+40&&point.y>=bounds.top-40&&point.y<=bounds.bottom+40)
     point.x=bounds.left>width-bounds.right?bounds.left-60:bounds.right+60;
    return point;
   };
   carry(stage,tube,beside,6);still(stage,2);
   const hand={x:w.shell.x[0],y:w.shell.y[0]};
   assert.ok(hand.x<bounds.left||hand.x>bounds.right||hand.y<bounds.top||hand.y>bounds.bottom,
    `${name}: the hand is outside the Shelf's toy rectangle ${JSON.stringify(bounds)} at ${JSON.stringify(hand)}; ${describeStage(stage)}`);
   // Directed choice among the row's own alternatives, as the startup tests
   // do, so that the drop leads to eating.
   if(eating!==undefined)brain.forced=eating;
   mark=log.length;
   const heard=cat.heard.length;
   amount=tube.field7f73;
   release(stage,tube,'the Liqui-Food tube');
   brain.forced=-1;
   const events=eventsSince(cat,heard);
   assert.ok(events.includes(49),`${name}: a gentle drop beside the creature is event 49, heard ${JSON.stringify(events)}; `+
    `tube ${JSON.stringify(tube.rect)} speed ${tube.speed}; ${describeStage(stage)}`);
   assert.ok(tube.holder===null&&tube.shown===1,`${name}: the dropped tube lies loose; ${describeStage(stage)}`);
   const dropped=assertResponse(stage,mark,49,dropRow.ids,'the dropped tube');
   if(eating!==undefined)assert.equal(dropped.packet[2],eating,`${name}: the directed row-49 choice; ${entryText(dropped.entry)}`);
   chosen.push(dropped.packet[2]);
   if(eating===undefined)break;
   for(let tick=0;tick<BITE_UPDATES&&!bite;tick++){
    step();
    bite=eventsSince(cat,heard).some(id=>id===53||id===55)||tube.field7f73<amount;
    if(bite)recorded=brain.recent.some(([id,detail])=>id===53&&detail===flavor);
   }
  }
  t.diagnostic(`${name} Liqui-Food: row-49 responses ${JSON.stringify(chosen)}${eating===undefined?'':' (directed)'}`);
  if(eating===undefined){
   // Not driven further: no row-49 response of this creature goes to eat, so a
   // bite needs the hunger-driven idle choice (10b8:1c48), which the pointer cannot schedule.
   t.diagnostic(`${name} Liqui-Food: the ${taste.kind} flavor response was NOT driven: row 49 has no eating response (194 or 202)`);
  }else if(taste.kind==='poison'){
   // 10d0:1234 refuses the poison flavor on reaching the tube: no bite, no event 53.
   assert.ok(!bite&&tube.field7f73===amount,`${name}: the poison flavor is not eaten; ${describeStage(stage)}`);
  }else{
   assert.ok(bite,`${name}: no bite in ${drops} drops of ${BITE_UPDATES} updates; ${describeStage(stage)}`);
   assert.ok(recorded,`${name}: the first bite recorded event 53 with flavor ${flavor}; ${describeStage(stage)}`);
   assert.equal(tube.field7f73,amount-5,`${name}: one bite takes five from the tube; ${describeStage(stage)}`);
   for(let tick=0;tick<3&&!selection(log,mark,taste.group?-2:53);tick++)step();
   if(taste.group){
    // Favourite or allergy: the section 3 row for (53, flavor) is the pending response.
    const reaction=assertResponse(stage,mark,-2,[taste.group.id],`the ${taste.kind} flavor ${flavor} (group row ${taste.group.row})`);
    t.diagnostic(`${name} Liqui-Food: ${taste.kind} flavor ${flavor} -> response ${reaction.packet[2]} (${reaction.how})`);
   }else if(biteRow.ids.length){
    const reaction=assertResponse(stage,mark,53,biteRow.ids,`the neutral flavor ${flavor}`);
    t.diagnostic(`${name} Liqui-Food: neutral flavor ${flavor} -> response ${reaction.packet[2]} (${reaction.how})`);
   }else{
    // Neutral with no row 53: the Brain is asked and answers nothing; the meal goes on.
    const found=selection(log,mark,53);
    assert.ok(found&&found.packet[2]===-1&&!found.won,`${name}: row 53 has no response, so none may run; ${entryText(found?.entry)}`);
    assert.ok(!log.slice(mark).some(entry=>entry.pending),`${name}: no group row answers the neutral flavor ${flavor}`);
    t.diagnostic(`${name} Liqui-Food: neutral flavor ${flavor} -> no response (no row 53, no group row); the creature keeps eating`);
   }
  }
  const {updates,path}=finish(stage,'the Liqui-Food drop');
  t.diagnostic(`${name} Liqui-Food: ordinary play after ${updates} updates (${path.join(' ')}); tube amount ${tube.field7f73}, ${shelved()?'on the Shelf':'not on the Shelf'}`);
  // 1158:a746 puts an emptied tube back on the Shelf, full, with the Shelf's flavor.
  if(shelved())assert.deepEqual([tube.field7f73,tube.field7f71],[100,w.shelf.field8267+1],describeStage(stage));
  else assert.ok(tube.field7f73>0&&tube.field7f73<=100,describeStage(stage));
  assertValid(stage,'after the Liqui-Food');
 });

 // 3. The Sno-Blaster (the Fire toy) is dropped beside the creature and its
 // Snow shot lands.
 test(title('Sno-Blaster'),options,async t=>{
  const stage=await hatchDownload(creature,1,mockStageClock(t)),{w,step,bank,log}=stage,{cat,snow}=w;
  const fire=w.resolveSprite(22),limbo=w.resolveSprite(4),hitRow=eventRow(bank,148);
  quiet(stage,'before the Sno-Blaster');
  assert.ok(fire.holder===w.shelf&&snow.holder===limbo,`${name}: the Sno-Blaster starts on the Shelf with its Snow away`);
  assert.ok(hitRow.ids.length>0,`${name}: row 148 answers a Snow hit`);
  let mark=0,events=[],shots=0;
  for(;shots<SNOW_SHOTS&&!events.includes(148);shots++){
   if(snow.holder===null)for(let tick=0;tick<120&&snow.holder===null;tick++)step();
   take(stage,fire,'the Sno-Blaster');
   // Snow starts twelve pixels above Fire and flies forty pixels left each update.
   carry(stage,fire,()=>{const {x,y}=centre(cat.rect);return {x:x+60,y:y+12};},8);still(stage,2);
   mark=log.length;
   const heard=cat.heard.length;
   release(stage,fire,'the Sno-Blaster');
   for(let tick=0;tick<40&&!(events=eventsSince(cat,heard)).some(id=>id===148||id===150);tick++)step();
  }
  assert.ok(events.includes(148),`${name}: no Snow hit in ${shots} releases, last events ${JSON.stringify(events)}; `+
   `fire ${JSON.stringify(fire.rect)} snow ${JSON.stringify(snow.rect)}; ${describeStage(stage)}`);
  assert.ok(events.includes(147)&&events.indexOf(147)<events.indexOf(148),`${name}: the launch (147) precedes the hit (148): ${JSON.stringify(events)}`);
  assert.ok(w.brain.recent.some(([id,detail])=>id===148&&detail===-1),describeStage(stage));
  assert.equal(snow.contacts[8],1,`${name}: the Snow contact was the creature`);
  const hit=assertResponse(stage,mark,148,hitRow.ids,'the Snow hit');
  // Original rule: a dropped Sno-Blaster stays loose where it fell.
  assert.deepEqual([fire.holder,fire.held,fire.shown],[null,0,1],describeStage(stage));
  const launch=selection(log,mark,147);
  const {updates,path}=finish(stage,'the Snow hit');
  for(let tick=0;tick<200&&snow.holder===null;tick++)step();
  assert.ok(snow.holder===limbo&&snow.field7f73===0,`${name}: the spent Snow is put away; ${describeStage(stage)}`);
  assertValid(stage,'after the Snow hit');
  t.diagnostic(`${name} Sno-Blaster: hit on release ${shots}; event 147 -> ${launch?launch.packet[2]:'not asked'}`+
   `${launch&&!(launch.won&&admission(launch.entry).ok)?' (not taken up)':''}; event 148 -> response ${hit.packet[2]} of ${JSON.stringify(hitRow.ids)} (${hit.how}); `+
   `ordinary play after ${updates} updates (${path.join(' ')})`);
 });

 // 4. Fire is lifted off the Shelf, shown beside the creature and put back.
 test(title('Fire'),options,async t=>{
  const stage=await hatchDownload(creature,1,mockStageClock(t)),{w,pointer,step,bank,log}=stage,{cat,snow}=w;
  const fire=w.resolveSprite(22),limbo=w.resolveSprite(4),liftRow=eventRow(bank,140),backRow=eventRow(bank,141);
  quiet(stage,'before Fire is lifted');
  assert.ok(fire.holder===w.shelf,`${name}: Fire starts on the Shelf`);
  assert.ok(liftRow.ids.length>0,`${name}: row 140 answers Fire leaving the Shelf`);
  const home={...fire.middle},fear=cat.sliders[7].value;
  let mark=log.length,heard=cat.heard.length;
  take(stage,fire,'Fire');
  for(let tick=0;tick<2&&!eventsSince(cat,heard).includes(140);tick++)step();
  assert.ok(eventsSince(cat,heard).includes(140),`${name}: lifting Fire off the Shelf is event 140; ${describeStage(stage)}`);
  assert.equal(fire.holder,null);
  const lifted=assertResponse(stage,mark,140,liftRow.ids,'Fire lifted off the Shelf');
  // Within reach: level with the creature, on the side with more room.
  const side=cat.middle.x<w.stage.width/2?150:-150;
  carry(stage,fire,()=>({x:cat.middle.x+side,y:cat.middle.y-60}),6);
  holdUntilCalm(stage,fire,'Fire');
  assert.ok(snow.holder===limbo,`${name}: a held Fire does not shoot`);
  // Original rule: a toy released inside the Shelf's toy bounds goes back to its slot.
  mark=log.length;heard=cat.heard.length;
  pointer.moveTo(home.x,home.y);step();step();
  release(stage,fire,'Fire');
  assert.ok(eventsSince(cat,heard).includes(141),`${name}: putting Fire back is event 141, heard ${JSON.stringify(eventsSince(cat,heard))}; ${describeStage(stage)}`);
  assert.ok(fire.holder===w.shelf&&fire.shown===0,`${name}: Fire is back on the Shelf; ${describeStage(stage)}`);
  assert.ok(snow.holder===limbo&&!eventsSince(cat,heard).includes(147),`${name}: returning Fire does not launch Snow`);
  let back='none (the table has no row)';
  if(backRow.ids.length)back=assertResponse(stage,mark,141,backRow.ids,'Fire put back').packet[2];
  else{
   const found=selection(log,mark,141);
   assert.ok(found&&found.packet[2]===-1&&!found.won,`${name}: row 141 has no response, so none may run; ${entryText(found?.entry)}`);
  }
  // Jester's row 141 can answer with 198 (play with the source). A swat
  // through the open Shelf (1170:06cc) knocks Fire loose and DroppedA1 fires.
  if(back===198){
   assert.deepEqual([cat.gs.state,cat.targetType],[15,22],describeStage(stage));
   let swatted=false;
   for(let tick=0;tick<1800&&!fire.field7e3b;tick++){
    swatted||=cat.gs.state===15&&cat.sm.state===54&&cat.targetType===22;
    step();
   }
   assert.ok(swatted&&w.shelf.field7e39&&fire.field7e3b&&fire.holder===w.shelf,describeStage(stage));
   assert.ok(!eventsSince(cat,heard).includes(147),`${name}: no launch before the knock-off`);
   step();
   assert.deepEqual([fire.holder,fire.held,fire.shown],[null,0,1],describeStage(stage));
  }
  const {updates,path}=finish(stage,'Fire put back');
  const shots=eventsSince(cat,heard).filter(id=>id>=147&&id<=150);
  if(back===198){
   assert.deepEqual(shots,[147,150],`${name}: the knocked-off Fire shoots once and misses; ${describeStage(stage)}`);
   assertResponse(stage,mark,150,eventRow(bank,150).ids,'the Snow miss');
   assert.equal(fire.holder,null,describeStage(stage));
  }else{
   assert.deepEqual(shots,[],`${name}: Fire stays put away and never shoots`);
   assert.ok(fire.holder===w.shelf,describeStage(stage));
  }
  assert.ok(snow.holder===limbo&&snow.field7fc5===0,describeStage(stage));
  assertValid(stage,'after Fire');
  t.diagnostic(`${name} Fire: event 140 -> response ${lifted.packet[2]} of ${JSON.stringify(liftRow.ids)} (${lifted.how}, Fear ${fear} before); `+
   `event 141 -> response ${back}; ordinary play after ${updates} updates (${path.join(' ')})`);
 });

 // 5. A double click on the empty playpen whistles for the creature.
 test(title('whistle'),options,async t=>{
  const stage=await hatchDownload(creature,1,mockStageClock(t)),{w,pointer,step,bank,log}=stage,{cat}=w;
  const row=eventRow(bank,15);
  quiet(stage,'before the whistle');
  assert.ok(row.ids.length>0,`${name}: row 15 answers the whistle`);
  const x=cat.middle.x<w.stage.width/2?cat.middle.x+160:cat.middle.x-160;
  const y=Math.max(60,Math.min(w.shelf.rect.top-60,cat.middle.y+10));
  pointer.moveTo(x,y);step();
  for(let tick=0;tick<5&&w.grabWait;tick++)step();
  assert.deepEqual([w.grabWait,w.held],[0,0]);
  const mark=log.length,heard=cat.heard.length;
  pointer.leftDoubleClick();step();
  assert.equal(w.shell.leftDouble[0],1);
  assert.ok(eventsSince(cat,heard).includes(15),`${name}: the double click is event 15; ${describeStage(stage)}`);
  assert.ok(w.brain.recent.some(([id,detail])=>id===15&&detail===-1),describeStage(stage));
  const called=assertResponse(stage,mark,15,row.ids,'the whistle'),id=called.packet[2];
  if(id!==181){
   assert.deepEqual(called.entry.after.stored.slice(0,3),[5,15,id],entryText(called.entry));
   // The whistle response is the one a following reward or Snow hit trains.
   assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,id],describeStage(stage));
  }
  // The hand stays where it whistled, then leaves for a far corner.
  const {updates,path}=finish(stage,'the whistle',{away:300});
  assertValid(stage,'after the whistle');
  t.diagnostic(`${name} whistle: event 15 -> response ${id} of ${JSON.stringify(row.ids)} (${called.how}); `+
   `ordinary play after ${updates} updates (${path.join(' ')})`);
 });

 // 6. The Transformer is dropped beside the creature; its beam lands and the
 // creature takes one of the forms its own model lists.
 test(title('Transformer'),options,async t=>{
  const stage=await hatchDownload(creature,1,mockStageClock(t)),{w,step,bank,log}=stage,{cat,brain}=w;
  const gun=w.resolveSprite(16),bullet=w.rayBullet,limbo=w.resolveSprite(4);
  quiet(stage,'before the Transformer');
  assert.ok(gun.holder===w.shelf&&bullet.holder===limbo,`${name}: the Transformer starts on the Shelf with its beam away`);
  assert.equal(w.rayOption(),0,'Make Permanent is off: a hit is event 64');
  const row=eventRow(bank,64),switches=Array.from(cat.farminatorSwitches),forms=switches.map(n=>9199+n);
  assert.ok(row.ids.includes(154),`${name}: row 64 offers the Transformer response 154, ${JSON.stringify(row.ids)}`);
  let form=-1,shots=0,misfires=0,hit=null;
  for(;shots<RAY_SHOTS&&form===-1;shots++){
   quiet(stage,'before a Transformer shot');
   take(stage,gun,'the Transformer');
   // The beam starts fifteen pixels below-left of the gun and flies forty pixels left each update.
   carry(stage,gun,()=>{const {x,y}=centre(cat.rect);return {x:x+95,y:y-15};},4);still(stage,1);
   // Skorch's row 64 also lists 236 and 293: direct its own 154 so the shot shows a form.
   if(row.ids.length>1)brain.forced=154;
   const mark=log.length,heard=cat.heard.length;
   release(stage,gun,'the Transformer');
   let events=[];
   for(let tick=0;tick<45&&!(events=eventsSince(cat,heard)).some(id=>id>=64&&id<=66);tick++)step();
   brain.forced=-1;
   assert.ok(events.includes(63),`${name}: the dropped Transformer fires (event 63), heard ${JSON.stringify(events)}; ${describeStage(stage)}`);
   // Original rule: the dropped gun stays loose and the spent beam goes back to Limbo.
   assert.deepEqual([gun.holder,gun.held,gun.shown],[null,0,1],describeStage(stage));
   if(!events.includes(64)){t.diagnostic(`${name} Transformer: release ${shots+1} missed (events ${JSON.stringify(events)})`);continue;}
   assert.ok(bullet.holder===limbo&&bullet.field7f75===0,`${name}: the beam is spent; ${describeStage(stage)}`);
   assert.ok(brain.recent.some(([id,detail])=>id===64&&detail===-1),describeStage(stage));
   hit=assertResponse(stage,mark,64,row.ids,'the Transformer hit');
   assert.equal(hit.packet[2],154,`${name}: the hit selects response 154; ${entryText(hit.entry)}`);
   const {after}=hit.entry;
   if(after.form===-1){
    // 10f8:00af: one shot in ten misfires into response 91 or 93 and no form is taken.
    assert.ok(after.global===26&&[91,93].includes(after.stored[2]),`${name}: a shot without a form is the native misfire; ${entryText(hit.entry)}`);
    misfires++;t.diagnostic(`${name} Transformer: release ${shots+1} misfired into response ${after.stored[2]}`);
    finish(stage,'the Transformer misfire');
    continue;
   }
   form=after.form;
  }
  assert.notEqual(form,-1,`${name}: no form after ${shots} releases (${misfires} misfires); ${describeStage(stage)}`);
  assert.ok(forms.includes(form),`${name}: form ${form} is one of its own switches ${JSON.stringify(switches)} + 9199`);
  const stem=formStem(form),source=w.scene.resolveTransformation(code,form);
  // oddballz/milestones-and-limits.md, "Response sweep: Transformer forms and camouflage".
  assert.ok(code==='GZ'?['PIG','FROG','KANGAROO'].includes(stem):/^FUTURE(9|1[0-4])$/.test(stem),`${name}: form ${form} is ${stem}`);
  assert.ok(source?.model?.valid,`${name}: ${stem} resolves in its own egg`);
  assert.equal(source.stem,stem);
  assert.equal(cat.field920d,form);
  const timer=hit.entry.after.timed.findIndex((value,i)=>i%2===0&&value===154);
  assert.ok(timer>=0&&hit.entry.after.timed[timer+1]>0,`${name}: response 154 runs on a timer; ${entryText(hit.entry)}`);
  const {updates,path}=finish(stage,'the Transformer hit');
  assertValid(stage,'transformed');
  // 1110:010d: when the timer runs out the creature is itself again.
  let restore=0;
  for(;restore<900&&cat.field920d!==-1;restore++)step();
  assert.equal(cat.field920d,-1,`${name}: ${stem} did not expire in 900 updates; timers ${JSON.stringify(Array.from(cat.timedEmotions))}; ${describeStage(stage)}`);
  finish(stage,'the restored creature');
  assertValid(stage,'after the Transformer');
  t.diagnostic(`${name} Transformer: hit on release ${shots} (${misfires} misfires); event 64 -> response 154${row.ids.length>1?' (directed)':''}; `+
   `switches ${JSON.stringify(switches)}, form ${form} ${stem}; ordinary play after ${updates} updates (${path.join(' ')}); restored after ${restore} more`);
 });
}
