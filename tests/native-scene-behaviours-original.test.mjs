import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {isNativeBreedVtable} from '../web/native-breed-startup-values.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {isNativeFlowersTable} from '../web/native-sprite-flowers.js';
import {nativePetEventRow} from '../web/native-pet-event-insertion.js';
import {createNativePetLocomotionVirtuals} from '../web/native-pet-locomotion-virtuals.js';
import {NATIVE_CASE_TABLES} from '../web/native-case-construction.js';

const label=a=>{const t=a.execution.field0;return t?.module?.container?`${t.module.container}:${(t.rva??0).toString(16)}`:`EXE:${Number(t?.address??0).toString(16)}`;};

// ---- The Back Yard ----
const ansiName=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const kindOf=a=>nativeFamilyRoomToyKind(a?.execution?.field0);
// The pet goes to the Back Yard with the Go To request; ordinary updates do the rest.
async function toBackYard(owners){
 const {world,heap,step}=owners;
 const scene=await installOriginalScene(owners,'backYard',{toys:['Watering Can','Flowers','Stick']});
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
const DOG={primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`};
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
  for(let i=0;i<10;i++)step(`wait${round}_${i}`,{x:900,y:100},false);
  let point=freePoint(sled,actors().filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')).concat([kase,actor]));assert.ok(point,'part of the Sled is free to press');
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
 context.diagnostic(JSON.stringify({entered,left,steps:ride.length,positions:new Set(ride.map(e=>`${e.after.x},${e.after.y}`)).size,maxSpeed:Math.max(...ride.map(e=>e.speed)),jumps:jumps.map(e=>({t:e.t,from:e.before.centre,to:e.after,around:ride.filter(x=>Math.abs(x.t-e.t)<=4).map(x=>`${x.t}:${x.rect.left},${x.rect.top},${x.rect.right},${x.rect.bottom}:${x.speed.toFixed(1)}:${x.state}:${x.riding}`)})),last:ride.at(-1)}));
 assert.notEqual(entered,null,'the cat jumps on the Sled (its riding state)');
 assert.ok(ride.some(e=>e.speed>=10),'the Sled is launched');
 assert.ok(new Set(ride.map(e=>`${e.after.x},${e.after.y}`)).size>10,'and slides');
 // Sprite_Sled_X1 move wraps a Sled that left the screen to the other edge. (Once,
 // after the riding speed fell below 2, the observed Sled was also set back 76 pixels
 // up to the height it was dropped at, with the dropped speed; not yet explained.)
 assert.ok(jumps.filter(e=>Math.abs(e.after.x-e.before.centre.x)>40).every(e=>offScreen(e.before.rect)),'it re-enters from the other edge only after leaving the screen');
 assert.ok(left,'the ride ends');assert.ok(speed()<10,'with the Sled below speed 10');
}));
