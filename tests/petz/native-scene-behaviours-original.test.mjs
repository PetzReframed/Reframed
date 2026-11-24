import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {isNativeFlowersTable} from '../../web/petz/native-sprite-flowers.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativePetLocomotionVirtuals} from '../../web/petz/native-pet-locomotion-virtuals.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createNativePetState62} from '../../web/petz/native-pet-state62.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';

const label=a=>{const t=a.execution.field0;return t?.module?.container?`${t.module.container}:${(t.rva??0).toString(16)}`:`EXE:${Number(t?.address??0).toString(16)}`;};

// ---- The Back Yard ----
const ansiName=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const kindOf=a=>nativeFamilyRoomToyKind(a?.execution?.field0);
// The pet goes to the Back Yard with the Go To request; ordinary updates do the rest.
async function toBackYard(owners){
 const {world,heap,step}=owners;
 // No Host Characters in Scene (Shell +3f0), as the Snow Scene and South Seas tests set it: the Back Yard's
 // MakeHostCharacter (10003970) otherwise asks for breed classes this world has not installed.
 owners.shell.flag3f0=1;const scene=await installOriginalScene(owners,'backYard',{toys:['Watering Can','Flowers','Stick']});
 scene.travel();for(let n=0;n<10&&world.global66a810.field4.fieldc!==scene.room;n++)step(`go${n}`,{x:100,y:100},false);
 assert.equal(world.global66a810.field4.fieldc,scene.room,'Go To enters the Back Yard');assert.equal(owners.actor.execution.field3b64,scene.room,'the pet comes along');
 const m=world.global66a810,contents=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===scene.room);
 return {...scene,contents};
}
const centre=a=>({x:(a.execution.field140+a.execution.field148)>>1,y:(a.execution.field144+a.execution.field14c)>>1});
const box=a=>({left:a.execution.field140,top:a.execution.field144,right:a.execution.field148,bottom:a.execution.field14c});

// Flower RunUpdate 10002940 calls a butterfly once the flower is full grown
// (frame 0 or 1) out of doors (Back Yard +cc false): the butterfly is loaded
// just off a screen edge (DLLNew(2, Flowers.toy, 1)) and sent to the flower
// (+2ec). Butterfly RunUpdate 10001860 flies it to the top quarter of the
// flower and lands it within 15 pixels (sort depth 0, rest 140..279 ticks).
// Synthetic: the Flower is placed on the lawn by name (Host toy
// initialization), as a Case row would place it.
test('Back Yard: a grown flower calls a butterfly that lands on it',context=>observePlayerInteraction(context,async owners=>{
 const {world,step}=owners,yard=await toBackYard(owners);
 const flower=createNativeHostToyInitialization(world).initialize(yard.room,ansiName('Flowers'),0,{field0:300,field4:560});
 assert.ok(isNativeFlowersTable(flower.execution.field0),'a Flower is placed in the Back Yard');
 const f=flower.execution,start={frame:f.field3c70,timer:f.field3c7c,butterflyTimer:f.field3c88};
 let grown=null,arrived=null,landed=null,bfly=null;const limit=start.timer+start.butterflyTimer+1200;
 for(let tick=0;tick<limit&&!landed;tick++){
  step(`yard${tick}`,{x:900,y:100},false);
  if(grown===null&&f.field3c70<2)grown={tick,frame:f.field3c70};
  for(const a of yard.contents())if(kindOf(a)==='bfly'){
   const b=a.execution;if(!bfly){bfly=a;arrived={tick,at:centre(a),target:b.field3c84.fieldc===flower};}
   if(a===bfly&&(b.flag3ca0&255)&&b.field3c84.fieldc===flower)landed={tick,at:centre(a),depth:b.field3b6c,rest:b.field3c80,flower:box(flower)};
  }
 }
 context.diagnostic(JSON.stringify({start,grown,arrived,landed}));
 assert.ok(grown,'the flower grows to frame 1');
 assert.ok(arrived&&arrived.target,'the grown flower loads a butterfly and sends it to itself');
 assert.ok(arrived.tick>grown.tick&&arrived.tick<=grown.tick+start.butterflyTimer+1,'after its butterfly timer');
 const screen=world.getShlGlobals().field2ac;
 assert.ok(arrived.at.x<screen.left||arrived.at.y<screen.top||arrived.at.x>screen.right||arrived.at.y>screen.bottom,'just off a screen edge');
 assert.ok(landed,'the butterfly lands on the flower');
 assert.equal(landed.depth,0,'landing sorts it at depth 0');assert.ok(landed.rest>=140&&landed.rest<=279,'and rests 140..279 ticks');
}));

// Event 14 rows from `source` on `pet`'s queue, read before its own update
// (phase 8) consumes them, with the pet's goals after that update.
function watchEvents(world,pet,source){
 const seen=[],dispatch=world.dispatchWorldSpriteUpdateTask;
 world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  let row=null;if(a===pet&&phase===8){const q=a.execution.field4b48;for(let i=0;i<q.field4;i++){const r=nativePetEventRow(q.field0,i);if(r.field4===14&&r.field8.fieldc===source)row={stamp:a.execution.field3ecc,now:world.nextUnixTime(null),second:r.field18.fieldc,before:a.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field38,g.field28])};}}
  const result=yield* dispatch.call(this,a,receiver,phase,...rest);
  if(row){row.after=a.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field38,g.field28]);seen.push(row);}
  return result;};
 return {seen,restore:()=>{world.dispatchWorldSpriteUpdateTask=dispatch;}};
}
// Picks the Watering Can up with a press and carries it, with the button held,
// so that its pour rectangle (Sprite_WCan RunUpdate 4a5ed0: the left quarter
// of its lower half) covers the centre of `target`, until done() or limit.
// A point of `toy` that no other toy, the Case or a pet covers (they draw above it).
function freePoint(toy,cover){
 const inside=(p,b)=>p.x>=b.left&&p.x<b.right&&p.y>=b.top&&p.y<b.bottom,b=box(toy),others=cover.filter(a=>a!==toy).map(box);
 for(let fy=.5;fy<.95;fy+=.1)for(let fx=.1;fx<.95;fx+=.05){const p={x:Math.round(b.left+(b.right-b.left)*fx),y:Math.round(b.top+(b.bottom-b.top)*fy)};if(!others.some(o=>inside(p,o)))return p;}
 return null;
}
// Closes the open Case with its button 5 (Case RunClicks 4e1a..: size 0/1 toggle).
function closeCase(owners,kase){
 const {heap,step,shell}=owners,r=new Int32Array(heap.bytes(kase,0x3c74+5*16,16).slice().buffer),button={x:(r[0]+r[2])>>1,y:(r[1]+r[3])>>1};
 step('close',button,true);shell.flag2db=1;step('closed',button,false);shell.flag2db=0;assert.equal(kase.execution.field3c60,0,'the Case is closed');
}
function pourOn(owners,can,target,done,limit=300,cover=[]){
 const {world,step}=owners,cursor=world.global66a338;let point=freePoint(can,cover);assert.ok(point,'part of the Watering Can is free to press');
 step('grab',point,true);assert.equal(can.execution.field3c38,cursor,'the Watering Can is picked up with a press');
 for(let tick=0;tick<limit&&!done();tick++){
  const c=box(can),spout={x:c.left+((c.right-c.left)>>3),y:(c.bottom+((c.top+c.bottom)>>1))>>1},want=centre(target);
  point={x:point.x+Math.max(-20,Math.min(20,want.x-spout.x)),y:point.y+Math.max(-20,Math.min(20,want.y-spout.y))};
  step(`pour${tick}`,point,true);
 }
 return point;
}
const DOG={primaryPet:BUILT_PETS.maleDog};
// EventWateringCan (Pet +7dc 503b40): a dog that is not timid (trait 3 below 50
// and a MapTraitToRange(3, 20, 0) roll) is woken if asleep and, unless busy,
// gets goal 24 at 99 with one of fifteen startled actions; a timid one is
// punished and gets goal 92 at 100. Synthetic: none beyond the player's input.
test('Back Yard: the Watering Can poured on a dog sends Event 14 and the dog reacts',context=>observePlayerInteraction(context,async owners=>{
 const {world,actor,step,shell}=owners,yard=await toBackYard(owners);
 const can=yard.contents().find(a=>kindOf(a)==='wcan');assert.ok(can,'the first visit places the Watering Can');
 // Pet +79c (5009e0) swallows events within five seconds of +3ecc, which is also
 // stamped when the pet is built; the player waits that out (100 ms per update).
 for(let i=0;i<60;i++)step(`land${i}`,{x:900,y:100},false);
 const trait3=createNativePetLocomotionVirtuals(world).invoke(actor,actor.execution.field0,0x414,actor,3),events=watchEvents(world,actor,can);
 try{
  const kase=yard.contents().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root),cover=()=>yard.contents().filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')||isNativeBreedVtable(a.execution.field0)).concat([kase]);
  if(!freePoint(can,cover()))closeCase(owners,kase);
  // A pet may stand over the can; the player waits until part of it is free to press.
  for(let i=0;i<300&&!freePoint(can,cover());i++)step(`clear${i}`,{x:900,y:100},false);
  // Pour until a hit finds the dog free (a hit on a dog busy with a priority-100
  // goal, or already startled, changes nothing).
  const reacted=h=>h.after[0]&&(h.after[0][0]===24&&h.after[0][1]===99||h.after[0][0]===92);
  const point=pourOn(owners,can,actor,()=>events.seen.some(reacted),400,cover());
  const poured=can.execution.flag3c68;shell.flag2db=1;step('release',{x:point.x+300,y:point.y},false);shell.flag2db=0;
  // The startled action reaches the pet's action (+4b30) through Plan 25's +6e0.
  const played=new Set([actor.execution.field4b30]);for(let i=0;i<40;i++){step(`after${i}`,{x:point.x+300,y:point.y},false);played.add(actor.execution.field4b30);}
  const hits=events.seen.map(h=>({...h,second:h.second===world.global66a338?'cursor':label(h.second)}));
  context.diagnostic(JSON.stringify({trait3,poured,hits:hits.map(h=>({stamp:h.stamp,now:h.now,before:h.before,after:h.after})),played:[...played],state:actor.stateMachine.field4}));
  assert.ok(hits.length>0,'the pour pushes Event 14 (can, cursor) on the dog');assert.ok(hits.every(h=>h.second==='cursor'));
  for(const h of hits.slice(0,hits.findIndex(reacted)))assert.ok(h.before[0][1]>=100||h.before[0][0]===24&&h.before[0][1]===99,'a hit changes nothing only on a busy dog');
  const hit=hits.find(reacted);assert.ok(hit,'a hit on the free dog makes it react');const goal=hit.after[0];
  if(goal[0]===92){assert.ok(trait3<50,'only a timid dog takes the sprayed goal');assert.equal(goal[1],100);}
  else{assert.deepEqual(goal.slice(0,2),[24,99],'a bold dog is startled: goal 24 at 99');assert.ok([...played].some(x=>[0xb4,0xaf,0xb0,0xb2,0xb3,0xbc,0xb5,0xb6,0xb7,0xb8,0xbb,0xac,0xc2,0xc5,0xc8].includes(x)),'and plays one of the fifteen startled actions');}
 }finally{events.restore();}
},DOG));

// ---- Snow Scene ----
const text0=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// GoalRideOnSled (Sled.toy) is searched in context 0 only with the Sled as the
// first target. HandleEvents (4ffea0) searches with each event's sprites, and
// AlpoSprite::RunClicksDropped (4a7720) pushes event 3 (or 5 when thrown) with
// the dropped toy to every pet. So the cat sees the Sled when the player drops
// it. The filter needs the Sled's centre on the Snow ground object and the Sled
// still; the cat then takes the Sled's plan, jumps on (the Sled's riding state)
// and rides until the Sled drops below speed 10 (Sprite_Sled_X1 move).
// Synthetic: the General Options "No Host Characters in Scene" box is ticked
// (Shell +3f0; the fixture installs only the test cat's breed, not the host's),
// and the player closes the Case (its button 5), which the first fill left
// lying over the Sled. Everything else is real mouse input and ordinary updates.
test('Snow Scene: a cat rides the Sled after the player drops it near him',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,step,s,shell}=owners;
 shell.flag3f0=1;const scene=await installOriginalScene(owners,'snowScene',{toys:['Coal Bag','Sled','Carrot Seeds']});
 scene.travel();for(let n=0;n<10&&world.global66a810.field4.fieldc!==scene.room;n++)step(`go${n}`,{x:100,y:100},false);
 assert.equal(world.global66a810.field4.fieldc,scene.room,'Go To enters the Snow Scene');assert.equal(actor.execution.field3b64,scene.room,'the cat comes along');
 const m=world.global66a810,actors=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===scene.room);
 const sled=actors().find(a=>a.execution.field0?.module?.container==='Toyz/Sled.toy'),snow=actors().find(a=>text0(heap.bytes(a,0x3696,32))==='Snow'),kase=actors().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root);
 assert.ok(sled&&snow&&kase,'the first fill places the Sled; the scene has its Snow ground');
 const speed=()=>{const b=heap.bytes(sled);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);};
 for(let i=0;i<30;i++)step(`land${i}`,{x:900,y:100},false);
 closeCase(owners,kase);
 const cursor=world.global66a338,inside=(p,b)=>p.x>=b.left&&p.x<b.right&&p.y>=b.top&&p.y<b.bottom,plan=sled.execution.field3c68,state=sled.execution.field3c6c;
 const riding=()=>s.field3d50.field14.find(g=>g.field4>0&&g.field44===plan);
 const drops=[];let chosen=null;
 for(let round=0;round<10&&!chosen;round++){
  // Every pet draws above the Sled and takes the press: the other cat comes to a dropped toy too. The player
  // waits ten updates, and then until part of the Sled is free.
  const cover=()=>actors().filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')||isNativeBreedVtable(a.execution.field0)).concat([kase]);
  for(let i=0;i<200&&(i<10||!freePoint(sled,cover()));i++)step(`wait${round}_${i}`,{x:900,y:100},false);
  let point=freePoint(sled,cover());assert.ok(point,'part of the Sled is free to press');
  step(`grab${round}`,point,true);assert.equal(sled.execution.field3c38,cursor,'a press picks the Sled up');
  const p=box(actor),want={x:Math.min(900,Math.max(200,p.right+100)),y:Math.min(700,Math.max(450,p.bottom))};
  for(let t=0;t<40;t++){const c=centre(sled);point={x:point.x+Math.max(-15,Math.min(15,want.x-c.x)),y:point.y+Math.max(-15,Math.min(15,want.y-c.y))};step(`carry${round}_${t}`,point,true);}
  for(let t=0;t<5;t++)step(`hold${round}_${t}`,point,true);
  shell.flag2db=1;step(`drop${round}`,point,false);shell.flag2db=0;
  drops.push({round,at:centre(sled),onSnow:inside(centre(sled),box(snow))});
  for(let t=0;t<150&&!chosen;t++){step(`after${round}_${t}`,{x:900,y:100},false);const g=riding();if(g)chosen={round,tick:t,goal:g.field4,priority:g.field38};}
 }
 context.diagnostic(JSON.stringify({drops,chosen}));
 assert.ok(chosen,'after a drop the cat chooses the Sled goal');assert.equal(chosen.priority,98,'at priority 98');
 // Follow the goal: the cat jumps on (the riding state) and rides until the Sled stops.
 const ride=[];let entered=null,left=null;
 for(let t=0;t<900&&left===null;t++){
  const before={rect:box(sled),centre:centre(sled)};step(`ride${t}`,{x:900,y:100},false);
  const st=actor.stateMachine.field4;if(entered===null&&st===state)entered=t;
  if(entered!==null){ride.push({t,before,after:centre(sled),rect:box(sled),speed:speed(),pet:centre(actor),state:st,riding:sled.execution.flag3669});if(st!==state)left={t,state:st,goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field38}`)};}
 }
 const screen=world.getShlGlobals().field2ac,offScreen=r=>r.right<screen.left||r.left>screen.right;
 const jumps=ride.filter(e=>Math.abs(e.after.x-e.before.centre.x)>40||Math.abs(e.after.y-e.before.centre.y)>40);
 context.diagnostic(JSON.stringify({entered,left,steps:ride.length,positions:new Set(ride.map(e=>`${e.after.x},${e.after.y}`)).size,maxSpeed:Math.max(...ride.map(e=>e.speed)),jumps:jumps.map(e=>({t:e.t,from:e.before.centre,to:e.after,around:ride.filter(x=>Math.abs(x.t-e.t)<=4).map(x=>`${x.t}:${x.rect.left},${x.rect.top},${x.rect.right},${x.rect.bottom}:${x.speed.toFixed(1)}:${x.state}:${x.riding}`)})),last:ride.at(-1),screen}));
 assert.notEqual(entered,null,'the cat jumps on the Sled (its riding state)');
 assert.ok(ride.some(e=>e.speed>=10),'the Sled is launched');
 assert.ok(new Set(ride.map(e=>`${e.after.x},${e.after.y}`)).size>10,'and slides');
 // Sprite_Sled_X1 move wraps a Sled that left the screen to the other edge.
 assert.ok(jumps.filter(e=>Math.abs(e.after.x-e.before.centre.x)>40).every(e=>offScreen(e.before.rect)),'it re-enters from the other edge only after leaving the screen');
 // Alpo DoDefaultPhysics 4ac387..4ac58b: once rolling stops a toy (speed below 1 gives
 // 0) whose grab rectangle is below the screen bottom (less 35 with On-screen Tips),
 // the toy is tossed back at (1-friction)*70+2 with its top set to that bottom. The
 // riding angle drifts down, so a Sled can stop below the bottom and come back up.
 const bottom=screen.bottom-(world.getShlGlobals().flag3f1?35:0),toss=(1-(100-sled.execution.field3aec)*0.01)*70+2;
 const recovered=e=>{const i=ride.indexOf(e);return i>0&&ride[i-1].speed<1&&e.before.rect.top>=bottom&&e.rect.top===bottom&&e.speed===toss;};
 assert.ok(jumps.filter(e=>Math.abs(e.after.y-e.before.centre.y)>40).every(recovered),'a vertical jump is only the toss back from below the screen bottom');
 assert.ok(left,'the ride ends');assert.ok(speed()<10,'with the Sled below speed 10');
}));

// ---- The Beach ----
// Every toy the Beach loads by name: InitTempAlpo's crab, shells and fill toys, the first fill's
// Green Flying Disk and the wave's wash-up list.
const BEACH_TOYS=['Beach Ball','Fish Bone','Stick','Hermit Crab','Green Shell','Purple Shell','Red Shell','White Shell','Green Flying Disk','Red Boomerang','Driftwood','Plate of Leftovers','Catz Plush','Dogz Plush'];
const f64=(heap,a,o)=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(o,true);};
const i32=(heap,a,o)=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);};
async function toBeach(owners){
 const {world,heap,step}=owners;
 const scene=await installOriginalScene(owners,'beach',{toys:BEACH_TOYS});
 // Every LnZ load (a 3D toy such as the Fish Bone or Stick) reseeds the CRT from GetTickCount/17
 // (native-lnz-sections.js); the fixture's tick count is a constant, so it follows the simulated
 // clock here, as production's getTickCount follows the page clock.
 world.getNativeLnzSectionTickCount=()=>owners.now()>>>0;
 const m=world.global66a810,contents=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===scene.room);
 const go=(name,until)=>{createNativeOberonInitialization(world).request(m,ansiName(name));for(let n=0;n<10&&!until();n++)step(`go${name}${n}`,{x:100,y:100},false);};
 const visit=()=>{go('Beach',()=>m.field4.fieldc===scene.room);assert.equal(m.field4.fieldc,scene.room,'Go To enters the Beach');assert.equal(owners.actor.execution.field3b64,scene.room,'the pet comes along');};
 const leave=()=>go('Family Room',()=>m.field4.fieldc!==scene.room);
 return {...scene,contents,visit,leave};
}
const container=a=>a?.execution?.field0?.module?.container;
const pets=list=>list.filter(a=>isNativeBreedVtable(a.execution.field0));
const overlap=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;

// Beach InitTempAlpo 10002da0 loads the Hermit Crab behind a 30% draw on each visit. Sprite_Crab
// RunUpdate 497890: a resting crab counts its wait down and walks out at 0 (1000..1199 ticks, CrabA);
// while walking it lists the Area's sprites (Match 5a79b8) and a pet whose rectangle overlaps its
// own sends it into its shell (300..2299 ticks, HideA). Setup: Go To the Beach, and back to the
// Family Room and the Beach again until a visit draws the crab; then ordinary updates with the
// cursor off the screen. Synthetic: none beyond the travel fixture.
// The overlap is read as the crab reads it, in its own update: the pets' rectangles and its walking
// one just before that update runs (it compares them before it moves). After the update a hiding crab
// has its HideA frame and a pet may have walked on, so a pet that touched only its edge no longer overlaps.
test('Beach: a walking Hermit Crab goes into its shell when a pet walks into it',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step}=owners,beach=await toBeach(owners);
 let crab=null,visits=0;
 for(;visits<12&&!crab;visits++){if(visits)beach.leave();beach.visit();crab=beach.contents().find(a=>container(a)==='Toyz/Hermit Crab.toy');}
 assert.ok(crab,'a visit draws the Hermit Crab');
 const walking=()=>heap.bytes(crab)[0x3c6c],start=i32(heap,crab,0x3c68);
 let walked=null,hid=null,touching=0;const path=new Set(),dispatch=world.dispatchWorldSpriteUpdateTask;
 world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){if(a===crab&&phase===8)touching=pets(beach.contents()).filter(p=>overlap(box(p),box(crab))).length;return yield* dispatch.call(this,a,receiver,phase,...rest);};
 try{
  for(let tick=0;tick<start+1300&&!hid;tick++){
   const was=walking();touching=0;step(`crab${tick}`,{x:900,y:100},false);
   if(!was&&walking()&&!walked)walked={tick,wait:i32(heap,crab,0x3c68)};
   if(walked&&walking())path.add(JSON.stringify(centre(crab)));
   if(walked&&was&&!walking())hid={tick,wait:i32(heap,crab,0x3c68),pets:touching,afterUpdate:pets(beach.contents()).filter(p=>overlap(box(p),box(crab))).length};
  }
 }finally{world.dispatchWorldSpriteUpdateTask=dispatch;}
 context.diagnostic(JSON.stringify({visits,start,walked,steps:path.size,hid}));
 assert.ok(walked,'the crab walks out');assert.ok(walked.tick>=start-1&&walked.tick<=start+1,'when its wait runs out');
 assert.ok(walked.wait>=1000&&walked.wait<=1199,'for 1000..1199 ticks');
 assert.ok(path.size>3,'and moves');
 assert.ok(hid,'it goes into its shell');assert.ok(hid.pets>0,'because a pet overlaps it');
 assert.ok(hid.wait>=300&&hid.wait<=2299,'and rests 300..2299 ticks');
}));

// Red Boomerang (Sprite_Toss_B1) RunClicksDropped 10001790: a release at or above the resting speed
// 30 throws it. m = min(trunc((|last mouse step| - 30) / 25), 7) + 1; the crossing count is min(m, 4),
// the turn (12 - m) x 0.01 a tick (sign by an odd draw) and the speed m + 20, with event 5 to the
// pets. Host RunUpdate 100013f0 turns it each tick; each time its heading crosses the thrown heading
// the count drops, and at 0 it lands: DroppedA/RestingA and the resting speed, then ordinary
// friction. In flight, more than 100 pixels past a screen edge it comes back at the opposite edge.
// Synthetic: the Red Boomerang is placed on the sand by name (Host toy initialization), as a Case
// row would place it (the wave washes one up on about one crest in several thousand). Everything else is mouse
// input: a press, six carried steps and a 153-pixel release step.
test('Beach: a thrown Red Boomerang circles back over the throw point and lands',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,step,shell}=owners,beach=await toBeach(owners);beach.visit();
 for(let i=0;i<30;i++)step(`land${i}`,{x:900,y:100},false);
 const boom=createNativeHostToyInitialization(world).initialize(beach.room,ansiName('Red Boomerang'),0,{field0:500,field4:600});
 assert.equal(container(boom),'Toyz/Red Boomerang.toy');
 for(let i=0;i<5;i++)step(`rest${i}`,{x:900,y:100},false);
 const kase=beach.contents().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root);
 let point=freePoint(boom,beach.contents().filter(a=>container(a)?.startsWith('Toyz/')||isNativeBreedVtable(a.execution.field0)).concat(kase?[kase]:[]));assert.ok(point,'part of the boomerang is free to press');
 step('grab',point,true);assert.equal(boom.execution.field3c38,world.global66a338,'a press picks the boomerang up');
 for(let t=0;t<6;t++){point={x:point.x-40,y:point.y-10};step(`carry${t}`,point,true);}
 const release={x:point.x-150,y:point.y-30},m=Math.min(Math.trunc((Math.trunc(Math.hypot(150,30))-30)/25),7)+1;
 shell.flag2db=1;step('throw',release,false);shell.flag2db=0;
 const at=()=>({count:i32(heap,boom,0x3c68),landed:heap.bytes(boom)[0x3c80],resting:heap.bytes(boom)[0x3669],speed:f64(heap,boom,0x3bd0)});
 const thrown={...at(),turn:f64(heap,boom,0x3c78),centre:centre(boom)};
 assert.equal(thrown.resting,0,'the release throws it');assert.equal(thrown.count,Math.min(m,4));assert.equal(thrown.speed,m+20);
 assert.ok(Math.abs(Math.abs(thrown.turn)-(12-m)*0.01)<1e-12,'turning (12 - m)/100 a tick');
 const screen=world.getShlGlobals().field2ac,off=r=>r.right<screen.left||r.left>screen.right||r.bottom<screen.top||r.top>screen.bottom;
 const watching=t=>{const goal=actor.execution.field3d50.field14.find(g=>g.field4===47&&Object.values(g).some(v=>v&&typeof v==='object'&&v.fieldc===boom));return goal?{t,priority:goal.field38}:null;};
 // A cat may pounce on the flying boomerang and catch it (State 32), as the built test cat does: the player holds
 // the cat by the scruff (a right press on model ball 2) while it flies, so the flight is the boomerang's own.
 let investigated=watching(-1),hold=null;const contact=createNativePettingContact(actor,world),scruff=contact.getModelBall(2);
 for(let tick=0;tick<40&&actor.stateMachine.field4!==9;tick++){
  const r=owners.rect();hold=null;for(let y=r.top;y<r.bottom&&!hold;y++)for(let x=r.left;x<r.right&&!hold;x++)if(contact.pickCartesianBall(actor.execution.field3080,{x:r.left,y:r.top},{x,y})===scruff)hold={x,y};
  if(hold)step(`hold${tick}`,hold,{right:true});if(actor.stateMachine.field4!==9)step(`seek${tick}`,hold??{x:900,y:100},{});
 }
 assert.equal(actor.stateMachine.field4,9,'the player holds the cat');
 const crossings=[],jumps=[];let landed=null,stopped=null,prev={box:box(boom),centre:centre(boom),count:thrown.count};
 for(let t=0;t<900&&!stopped;t++){
  step(`fly${t}`,hold,{right:true});const now=at(),c=centre(boom);
  if(now.count<prev.count)crossings.push({t,at:c});
  if(!landed&&(Math.abs(c.x-prev.centre.x)>60||Math.abs(c.y-prev.centre.y)>60))jumps.push({t,before:prev.box,after:box(boom)});
  if(!landed&&now.landed)landed={t,...now,at:c};
  if(landed&&now.resting&&now.speed===0)stopped={t,at:c};
  investigated??=watching(t);
  prev={box:box(boom),centre:c,count:now.count};
 }
 context.diagnostic(JSON.stringify({m,thrown,crossings,jumps:jumps.length,landed,stopped,investigated}));
 assert.equal(crossings.length,thrown.count,'each crossing of the thrown heading drops the count');
 for(const x of crossings)assert.ok(Math.hypot(x.at.x-thrown.centre.x,x.at.y-thrown.centre.y)<120,'and comes back near the throw point');
 assert.ok(jumps.every(j=>off(j.before)),'it re-enters at the opposite edge only after leaving the screen');
 assert.ok(landed&&landed.count===0&&landed.t===crossings.at(-1).t,'it lands at the last crossing');
 assert.ok(stopped,'and slides to rest');
 assert.ok(investigated,'the thrown boomerang draws the pet (goal 47 on it)');
}));

// ---- South Seas ----
const SOUTH_SEAS_TOYS=['Purple Feather','Red Feather','Blue Feather','DoubloonA','DoubloonB','DoubloonC','Coconut','Pirate Flag','Pirate Skull','Parrot Plush','Treasure Chest','Mosquito','Beetle','Blue Butterfly','Red Butterfly','Green Message Bottle','Clear Message Bottle','Brown Message Bottle','Ruby','Diamond','Emerald','Sapphire'];
// Goals of `pet` holding `sprite` in one of their references.
const goalsOn=(pet,sprite)=>pet.execution.field3d50.field14.filter(g=>g.field4>0&&Object.values(g).some(v=>v&&typeof v==='object'&&v.fieldc===sprite)).map(g=>g.field4);
// South Seas InitTempAlpo 10001b00 loads one of 18 themed toys per visit ((rand>>2)%18; the
// Treasure Chest is row 10). The Chest (Sprite_Tcst_X1) has adjectives 0 = 6, 2 = 63, 8 = 100; its
// own code is the latch and its contents, nothing for pets. A pet lists it by itself
// (CharacterSprite::GetAllToys 4b6530) and investigates it (goal 47). For a toy of adjective
// 8 = 100 GoalPlayWithSprite::Execute (546230, 5463cb..546405) takes Plan 96 only, PlanSwatSprite
// (56be60): the pet goes to the toy (reached, 5285b0, when the centres are within half its +3e04
// plus both rectangles' half-widths) and swats it in State 62 (StateSwatting 578bb0). At cue 7
// the swat connects when GetSwatMissDistance
// (579d10) is 50 or less: 0 with the paw inside the toy's rectangle, 1000 with the pet drawn
// behind the Case and its paw inside the Case's rectangle, as it is for a Chest left beside the
// open Case. A contact gives the toy the velocity (+298 SetVelocity 4a89e0) of a point 100 -
// adjective 8 / 2 = 50 along the pet's rotation turned up to 49 angle units to the paw's side
// (5793d4..57946b), and the toy slides. Setup: Go To the South Seas and back until a visit draws
// the Chest; after 30 updates the player closes the Case, presses the Chest, carries it beside
// the cat, clear of the Case, and releases it, and does so again every 200 updates while the cat
// has no goal on it (up to eight times).
// Synthetic: the General Options "No Host Characters in Scene" box is ticked (the fixture installs
// no host breed). The South Seas sound list names env_ocean08.wav, which the module does not ship
// (see the quirk); production records the not-found sound as a diagnostic, and so does this test
// (the audio fixture would throw).
test('South Seas: a cat plays with the Treasure Chest after the player drops it beside him',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,step,shell}=owners;
 shell.flag3f0=1;const scene=await installOriginalScene(owners,'southSeas',{toys:SOUTH_SEAS_TOYS});
 world.getNativeLnzSectionTickCount=()=>owners.now()>>>0;
 const missing=new Set(),report=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(a,code,detail)=>{if(code!=='sound-file-not-found')return report(a,code,detail);missing.add(String(detail?.filename));};
 const m=world.global66a810,contents=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===scene.room);
 const go=(name,until)=>{createNativeOberonInitialization(world).request(m,ansiName(name));for(let n=0;n<10&&!until();n++)step(`go${name}${n}`,{x:100,y:100},false);};
 let chest=null,visits=0;
 for(;visits<40&&!chest;visits++){if(visits)go('Family Room',()=>m.field4.fieldc!==scene.room);go('South Seas',()=>m.field4.fieldc===scene.room);assert.equal(m.field4.fieldc,scene.room,'Go To enters the South Seas');chest=contents().find(a=>container(a)==='Toyz/Treasure Chest.toy');}
 assert.ok(chest,'a visit draws the Treasure Chest');
 assert.deepEqual([0,2,8].map(i=>chest.execution[`field${(0x3ac4+i*4).toString(16)}`]),[6,63,100],'the Chest is a toy (adjective 0 = 6) of adjective 8 = 100');
 const kase=contents().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root),cursor=world.global66a338,speed=()=>f64(heap,chest,0x3bd0);
 const drops=[];let investigated=null,played=null,swatted=null,kick=null,now=0;
 // A swat's contact, seen around the swatting pet's own update: the Chest, at rest and not held
 // before it, has a velocity when it returns. The heading is in the pet's angle units (256 a
 // turn, 0 towards the viewer), as ProjectPoint lays the point out.
 const dispatch=world.dispatchWorldSpriteUpdateTask;
 world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  const s=a.execution,g=isNativeBreedVtable(s?.field0)&&a.stateMachine?.field4===62&&s.field4b1c===chest?s.field3d50.field14[0]:null;
  const before=g&&g.field4===70?{plan:g.field40.field4,rest:speed()===0&&chest.execution.field3c38!==cursor,at:centre(chest)}:null;
  const result=yield* dispatch.call(this,a,receiver,phase,...rest);
  if(before){const pet=a===actor?'built':'other';if(!swatted)swatted={tick:now,pet,plan:before.plan};
   if(!kick&&before.rest&&speed()>0){const angle=f64(heap,chest,0x3bd8),heading=Math.atan2(-Math.cos(angle),Math.sin(angle))*128/Math.PI,rotation=createNativePetState62(world).invoke(a,s.field0,0x374,a);
    kick={tick:now,pet,plan:before.plan,speed:speed(),turn:((heading-rotation+128)%256+256)%256-128,from:before.at,moved:0};}}
  return result;};
 function drop(n){
  const cover=contents().filter(a=>a!==chest&&(container(a)?.startsWith('Toyz/')||isNativeBreedVtable(a.execution.field0))).concat(kase?[kase]:[]);
  let point=freePoint(chest,cover);if(!point)return;
  step(`grab${n}`,point,true);assert.equal(chest.execution.field3c38,cursor,'a press picks the Chest up');
  const p=box(actor),want={x:Math.min(560,Math.max((kase?box(kase).right:0)+130,p.right+90)),y:Math.min(420,Math.max(330,p.bottom-30))};
  for(let t=0;t<40;t++){const c=centre(chest);point={x:point.x+Math.max(-15,Math.min(15,want.x-c.x)),y:point.y+Math.max(-15,Math.min(15,want.y-c.y))};step(`carry${n}_${t}`,point,true);}
  for(let t=0;t<5;t++)step(`hold${n}_${t}`,point,true);
  shell.flag2db=1;step(`drop${n}`,point,false);shell.flag2db=0;drops.push({tick:now,at:centre(chest),clear:!kase||box(chest).left>=box(kase).right});
 }
 try{
  for(let tick=0;tick<2400&&!(kick&&tick>kick.tick+5);tick++){now=tick;
   if(tick===30&&kase?.execution.field3c60)closeCase(owners,kase);
   if(!kick&&(drops.length?tick%200===30&&drops.length<8&&!goalsOn(actor,chest).length:tick>=30))drop(drops.length);
   step(`chest${tick}`,{x:900,y:100},false);
   for(const p of pets(contents())){const g=goalsOn(p,chest);
    if(!investigated&&g.includes(47))investigated={tick,drops:drops.length};
    if(!played&&drops.length&&g.includes(70))played={tick,drops:drops.length,pet:p===actor?'built':'other'};}
   if(kick&&chest.execution.field3c38!==cursor){const c=centre(chest);kick.moved=Math.max(kick.moved,Math.round(Math.hypot(c.x-kick.from.x,c.y-kick.from.y)));}
  }
 }finally{world.dispatchWorldSpriteUpdateTask=dispatch;}
 context.diagnostic(JSON.stringify({visits,drops,investigated,played,swatted,kick,missing:[...missing]}));
 assert.ok(investigated,'a pet investigates the Chest (goal 47)');
 assert.ok(drops.length>0&&drops.every(d=>d.clear),'the player drops the Chest clear of the Case');
 assert.ok(played,'after a drop a pet chooses to play with the Chest (goal 70, PlaySprite)');
 assert.ok(swatted,'and swats at it (State 62 with the Chest as target under goal 70)');assert.equal(swatted.plan,96,'with Plan 96, the plan of a toy of adjective 8 = 100');
 assert.ok(kick,'a swat connects: the swatting pet gives the Chest, at rest, a velocity');assert.equal(kick.plan,96);
 assert.ok(Math.abs(kick.speed-50)<=1,'of 100 - adjective 8 / 2 = 50');
 assert.ok(Math.abs(kick.turn)<=51,'along the rotation of the pet, turned by less than 50 angle units');
 assert.ok(kick.moved>40,'and the Chest slides away with the cursor off it');
},{primaryPet:BUILT_PETS.maleCat}));
