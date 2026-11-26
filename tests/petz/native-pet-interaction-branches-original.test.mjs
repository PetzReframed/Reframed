import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction,relationsOf,relationshipBytesOf,PETTING,putOtherPetsAway} from './native-player-interaction-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativePetState9} from '../../web/petz/native-pet-state9.js';
import {createNativePetState10} from '../../web/petz/native-pet-state10.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {sprayRig} from './native-spray-fixture.js';
import {constructNativeParameterizedEmotionToken} from '../../web/petz/native-pet-emotions.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeTraitMapping} from '../../web/petz/native-trait-mapping.js';
import {createNativePetLocomotionVirtuals} from '../../web/petz/native-pet-locomotion-virtuals.js';
import {createNativePetSocialAwareness} from '../../web/petz/native-pet-social-awareness.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetPeerRelationshipUpdate} from '../../web/petz/native-pet-peer-relationship-update.js';

// A point over the topmost projected ball among `balls` (native picker 457d00), or null.
function pointOver(world,actor,rect,balls){
 const contact=createNativePettingContact(actor,world),s=actor.execution,r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}
 return hits.length?hits[hits.length>>1]:null;
}
// Carrying helpers over the player-interaction fixture: a right press on the
// scruff (model ball 2, as the pet input phase 4d2860 tests) enters State 9;
// moves keep the right button held; the release enters StateDropped (State 10).
function carrying({world,actor,s,rect,step,settle}){
 const scruff=createNativePettingContact(actor,world).getModelBall(2),cursor=world.global66a338,st10=createNativePetState10(world);
 const ball=i=>{const p=st10.invoke(actor,s.field0,0xf8,{},st10.invoke(actor,s.field0,0xe8,i));return{x:p.field0,y:p.field4};};
 function grab(label){
  for(let tick=0;tick<40;tick++){
   settle(300);const point=pointOver(world,actor,rect,[scruff]);
   if(point===null){step(`${label}wait${tick}`,rect(),{});continue;}
   step(`${label}${tick}`,point,{right:true});
   if(actor.stateMachine.field4===9){assert.equal(s.field3c38,cursor,'the cursor holds the pet');return point;}
   step(`${label}up${tick}`,point,{});
  }
  assert.fail('a right press on the scruff enters held State 9');
 }
 // Move with the right button held, at most `pace` pixels per update on each axis.
 function carry(label,from,to,pace=12){
  let point=from;
  for(let tick=0;tick<200&&(point.x!==to.x||point.y!==to.y);tick++){
   point={x:point.x+Math.max(-pace,Math.min(pace,to.x-point.x)),y:point.y+Math.max(-pace,Math.min(pace,to.y-point.y))};
   step(`${label}${tick}`,point,{right:true});assert.equal(actor.stateMachine.field4,9,'the pet stays held');
  }
  return point;
 }
 // Ordinary updates with no button until `done` or `limit`; returns the distinct states seen.
 // Each entry is a distinct state with the goals (id/priority) seen on entering it.
 function follow(label,point,limit,done=()=>false){
  const states=[];let tick=0;
  for(;tick<limit&&!done();tick++){step(`${label}${tick}`,point,{});const state=actor.stateMachine.field4;if(states.at(-1)?.state!==state)states.push({state,tick,goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field38}`)});}
  return states;
 }
 return{grab,carry,follow,ball,st10,nearDoor:()=>createNativePetState9(world).nearDoor(actor)!==0};
}
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
// Registers a published toy module's LoadInfo as a downloaded toy and places one
// in the Family Room by name through Host toy initialization (as the spray rig does).
async function placeToy({world,heap,provider,libraries,source,shell,area},name,at){
 world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
 const family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap);
 const root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),platform=createNativeFamilyRoomToyModulePlatform({provider:family,factory,resourceRoot:root+'\\Resource'});
 for(const n of['loadLibraryA','loadLibraryExA']){const prior=world[n];world[n]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[n](path,...rest):prior.call(world,path,...rest);}
 for(const n of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[n];world[n]=(module,...rest)=>platform.owns(module)?platform.hostServices[n](module,...rest):prior.call(world,module,...rest);}
 {const prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>factory.castDownload(value,...rest)??(prior?prior.call(world,value,...rest):null);}
 const container=`Toyz/${name}.toy`,path=`\\Resource\\Toyz\\${name}.toy`,registry=createNativeDownloadRegistry(world,heap);
 for(const module of family.modules.filter(m=>m.container===container))if(!registry.findPath(2,path,0))factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
 return createNativeHostToyInitialization(world).initialize(area,ansi(name),0,{field0:at.x,field4:at.y});
}
// Emotions the punishment (+8ac 57aa70) hands to the emotion manager, recorded
// through the optional host hook around the default EmotionToken construction.
function watchEmotions(world){
 const seen=[],prior=world.constructNativeGoalNotificationEmotion4ff140;
 world.constructNativeGoalNotificationEmotion4ff140=(actor,output,id,strength,first,second)=>{seen.push({actor,id,strength});return constructNativeParameterizedEmotionToken(world,output,id,strength,first,second);};
 return{seen,restore:()=>{world.constructNativeGoalNotificationEmotion4ff140=prior;}};
}
// Ledge vector of the current Area (Area +658, count +65c); ledge rectangle +c..+18.
function areaLedges(world,heap){const a=world.global66a820;return Array.from({length:a.field65c},(_,i)=>heap.readPointer(a.field658,i*4));}
function ledgeOccupants(heap,ledge){return Array.from({length:ledge.field20},(_,i)=>heap.readPointer(ledge.field1c,i*16+12));}

// StateDropped's ledge outcome (509821, Pet +95c 580c70): the cat is carried by
// the scruff until balls 6 and 8 hang over the Family Room's upper ledge
// [320,115,735,125] (ball 8 at most 150 above its top), and released there.
test('StateDropped puts a cat released over a Family Room ledge on that ledge (State 49)',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,s}=owners,c=carrying(owners),ledge=areaLedges(world,heap).find(l=>l.fieldc===320&&l.field10===115);
 assert.ok(ledge,'the Family Room owns the upper ledge');assert.equal(ledge.flag29,1);
 const over=()=>{const six=c.ball(6),eight=c.ball(8);return six.x>ledge.fieldc-20&&six.x<ledge.field14+20&&eight.x>ledge.fieldc-20&&eight.x<ledge.field14+20&&eight.y>ledge.field10-150&&eight.y<ledge.field10;};
 const from=c.grab('grab');let point=c.carry('carry',from,{x:500,y:20});
 assert.ok(over(),'balls 6 and 8 hang over the ledge');assert.ok(!c.nearDoor());
 const before=ledgeOccupants(heap,ledge).length;
 owners.step('drop',point,{});
 const entered=actor.stateMachine.field4;
 context.diagnostic(JSON.stringify({entered,ledge:s.field4968===ledge,occupants:ledgeOccupants(heap,ledge).length,before}));
 assert.equal(entered,49,'StateDropped enters State 49');
 assert.equal(s.field4968,ledge,'the pet keeps the ledge at +495c');
 assert.ok(ledgeOccupants(heap,ledge).includes(actor),'the pet joins the ledge occupant list');
 // State 49 scripts ball 4 onto the ledge top and, when the script completes,
 // adds goal 5 (BeOnLedge) at priority 100, whose plan keeps the pet in State 48.
 // The cat leaves when another goal outranks BeOnLedge; when that comes depends on the cat (the built test cat
 // leaves after about 1,200 updates).
 const states=c.follow('after',point,3000,()=>![49,48].includes(actor.stateMachine.field4));
 context.diagnostic(JSON.stringify({states,occupants:ledgeOccupants(heap,ledge).includes(actor),ledgeRef:s.field4968===ledge}));
 assert.deepEqual(states.slice(0,2).map(e=>e.state),[49,48],'the pet lands on the ledge and stays on it (State 48)');
 assert.ok(states[1].goals.includes('5/100'),'completing State 49 adds goal 5 at priority 100');
 assert.ok(![49,48].includes(actor.stateMachine.field4),'the pet leaves the ledge through ordinary updates');
}));

// The sprayed reaction's +79c branch (HandleOnLedge 5009e0): the cat is put on
// the upper ledge as above and, while StateBeOnLedge (48) runs, sprayed with the
// Water Spray Bottle taken from the Case. Pet +7b4 (501de0) still pauses and
// punishes through +8ac, but +79c keeps the event in +3ea4 for State 48, stamps
// +3ecc and returns true, so no sprayed goal (92) is added. In the same update
// State 48's recent-event step answers a kept event 14 from an adjective-18
// sprite younger than five seconds (+84(2, 5), action 474, the fall queued
// through +51c, the cat's 1418 or 329, +4b88 set) and clears the kept row.
test('a cat sprayed while on a ledge keeps the spray event for State 48 instead of taking the sprayed goal',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,s,info,step,rect}=owners,c=carrying(owners);
 // State 48's first completed script draws its fall (20% on this wide ledge). The player puts the cat back on
 // the ledge until a drop whose draw keeps it there, so it is still on the ledge with +4b88 clear when sprayed.
 let point,onLedge;
 for(let attempt=0;;attempt++){
  const from=c.grab(`grab${attempt}`);point=c.carry(`carry${attempt}`,from,{x:500,y:20});step(`drop${attempt}`,point,{});
  assert.equal(actor.stateMachine.field4,49,'StateDropped puts the cat on the ledge');
  onLedge=c.follow(`land${attempt}`,point,60,()=>actor.stateMachine.field4===48);
  assert.equal(actor.stateMachine.field4,48,'the cat stays on the ledge in State 48');
  c.follow(`script${attempt}`,point,60,()=>s.flag4b88!==0||actor.stateMachine.field4!==48);
  if(s.flag4b88===0&&actor.stateMachine.field4===48)break;
  assert.ok(attempt<10,'a drop on the ledge whose fall draw keeps the cat there');
  c.follow(`fall${attempt}`,point,300,()=>![48,49].includes(actor.stateMachine.field4));
 }
 // Each update during the spray: state, +4b88, kept event id (+3ea8) and rectangle bottom.
 const trace=[],before=relationsOf(heap,info),stamp=s.field3ecc;
 const traced={...owners,step:(label,at,press)=>{const out=step(label,at,press);trace.push({label,state:actor.stateMachine.field4,f4b88:s.flag4b88,kept:s.field3ea8,bottom:rect().bottom});return out;}};
 const rig=await sprayRig(traced,'Water Spray Bottle',{inCase:true});
 try{
  assert.equal(rig.adjective(rig.bottle,18),100,'the Water Spray Bottle publishes adjective 18 = 100');
  assert.equal(s.flag4b88,0);
  rig.spray('ledge',()=>rig.hits().length>0,1,{carry:12,pace:60,hold:1});
  const hit=rig.hits()[0],after=relationsOf(heap,info),at=trace.findIndex(t=>t.f4b88===1);
  context.diagnostic(JSON.stringify({onLedge,hit:hit&&{goals:hit.goals},stamp:[stamp,s.field3ecc],trace:trace.map(t=>`${t.label}:${t.state}:${t.f4b88}:${t.kept}:${t.bottom}`),changed:Object.keys(after).filter(k=>after[k]!==before[k]).map(k=>`${k}:${before[k]}->${after[k]}`)}));
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat on the ledge');
  assert.ok(!hit.goals.some(([id])=>id===92),'+79c handles the event: no sprayed goal');
  assert.notEqual(s.field3ecc,stamp,'+79c stamps the kept ledge event time (+3ecc)');
  assert.ok((after['100/20000']??0)<(before['100/20000']??0),'the punishment still weakens the cursor association');
  assert.ok(at>0&&trace[at].state===48&&trace[at].kept===-1,'State 48 answers the kept event in the hit update (+4b88) and clears it');
  const lowest=Math.min(...trace.slice(at,at+10).map(t=>t.bottom));
  assert.ok(lowest<trace[at].bottom-100,'the cat leaps up from the ledge');
  const leaves=c.follow('leave',point,300,()=>actor.stateMachine.field4!==48);
  context.diagnostic(JSON.stringify({lowest,leaves,bottom:rect().bottom}));
  assert.notEqual(actor.stateMachine.field4,48,'the cat leaves State 48 through ordinary updates');
  assert.ok(rect().bottom>300,'and comes down to the floor');
 }finally{rig.restore();}
}));

// StateDropped's wall-cling outcome (509ae2..509e44): a cat released while the
// mouse moves at a rounded speed of 41..149 toward the view edge it faces away
// from (+374 > 0 tests the left edge +2ac, < 0 the right edge +2b4), so that its
// +318 x plus three times the last horizontal move is within its width (+3e04)
// of that edge, queues no plain landing (0x40000062): it scripts ball 4 to 4
// pixels inside the edge and plays 0x20c and 0x130. Released this high, the cat
// also takes the fall action 0x84 first (more than half its height above the
// floor), so after clinging it falls and lands (0x85).
test('StateDropped makes a cat thrown toward a view edge cling to the wall',context=>observePlayerInteraction(context,async owners=>{
 const {world,actor,s,step,rect,shell}=owners,c=carrying(owners),relative=()=>createNativePetRelativePoint(world).relativePoint(actor,{},actor);
 // Carried to y 220: the saved male cat the test read before, released from y 300, was
 // not more than half its height above the floor, so it took no fall action 0x84 (nor 0x85).
 const from=c.grab('grab');let point=c.carry('carry',from,{x:320,y:220});
 const facing=c.st10.invoke(actor,s.field0,0x374,actor),left=facing>0,edge=left?shell.field2ac.left:shell.field2b4,move=left?-60:60;
 // Line up so that +318 x plus three times the release move lands on the edge.
 const want=edge-3*move;point=c.carry('line',point,{x:point.x+(want-relative().field0),y:point.y});
 const before={x:relative().field0,width:s.field3e04,facing};
 const release={x:point.x+move,y:point.y};step('throw',release,{});
 const entered={state:actor.stateMachine.field4,action:s.field4b30,speed:Math.hypot(shell.field2f8-shell.field300,shell.field2fc-shell.field304)};
 const trace=[];for(let tick=0;tick<300&&actor.stateMachine.field4===10;tick++){step(`cling${tick}`,release,{});const r=rect();trace.push({action:s.field4b30,left:r.left,right:r.right});}
 context.diagnostic(JSON.stringify({before,entered,after:actor.stateMachine.field4,trace:trace.map(t=>`${t.action}:${t.left}-${t.right}`)}));
 assert.equal(entered.state,10,'the release enters StateDropped away from the Door');
 assert.ok(entered.speed>40&&entered.speed<150,'at a wall-cling speed');
 assert.ok(left?trace.some(t=>t.left<=edge+10):trace.some(t=>t.right>=edge-10),'the cat is scripted onto the view edge');
 assert.ok(trace.some(t=>t.action===0x85),'then lands');
 assert.ok(![9,10,13].includes(actor.stateMachine.field4),'and leaves StateDropped normally');
}));

// StateDropped's basket outcome (50978f, Pet +3f8 4b8310): a Wicker Basket
// (Sprite_Bask, whose +240 answers the basket predicate 5b63e4) is placed in the
// Family Room; the cat is carried until its own +318 point lies in the basket's
// relative rectangle raised by 50, and released. +4ac (4f9020) gives the basket
// type, the pet links the basket at +4b10 and enters State 17
// (StateDroppedInBasket), which scripts it in and, when the script completes,
// adds goal 45 toward the basket at priority 100.
test('StateDropped drops a cat released over a Wicker Basket into it (State 17)',context=>observePlayerInteraction(context,async owners=>{
 const {world,actor,s,step,rect}=owners,c=carrying(owners),relative=()=>createNativePetRelativePoint(world).relativePoint(actor,{},actor);
 // The cat is carried 20 pixels inside the raised rectangle: with the saved male cat the test read
 // before, the first update inside it was 2 pixels from its left edge, and the release left the pet's +318 outside.
 const basket=await placeToy(owners,'Wicker Basket',{x:450,y:420});
 assert.equal(nativeFamilyRoomToyKind(basket.execution.field0),'bask','a Wicker Basket is placed in the Family Room');
 for(let tick=0;tick<20;tick++)step(`land${tick}`,{x:100,y:100},{});
 const box=()=>c.st10.invoke(actor,s.field0,0x328,{},basket),inside=(m=0)=>{const p=relative(),r=box();return p.field0>=r.field0+m&&p.field0<r.field8-m&&p.field4>=r.field4-50+m&&p.field4<r.fieldc-50-m;};
 const from=c.grab('grab');let point=from;
 for(let tick=0;tick<120&&!inside(20);tick++){const p=relative(),r=box(),want={x:(r.field0+r.field8)>>1,y:((r.field4+r.fieldc)>>1)-50};point=c.carry(`over${tick}`,point,{x:point.x+Math.max(-12,Math.min(12,want.x-p.field0)),y:point.y+Math.max(-12,Math.min(12,want.y-p.field4))});}
 assert.ok(inside(),'the cat hangs over the basket');assert.ok(!c.nearDoor());
 step('drop',point,{});
 const entered={state:actor.stateMachine.field4,basket:s.field4b1c===basket,type:s.field3e84,mode:s.field3e88};
 // State 17 itself ends with its script; the basket state (40) then runs goal 45's plan.
 const states=c.follow('in',point,200,()=>actor.stateMachine.field4===40);
 context.diagnostic(JSON.stringify({basketRect:box(),entered,states,after:actor.stateMachine.field4}));
 assert.equal(entered.state,17,'StateDropped enters State 17');
 assert.ok(entered.basket,'the pet links the basket (+4b10)');
 assert.ok(entered.type>=1&&entered.type<=3,'+4ac gives a basket type');
 // +4ac (4f9020) answers type 2 when the pet is released with its own point below the basket's, and type 1
 // otherwise for a pet older than 30. A type 1 pet goes straight to the basket state (40); a type 2 or 3 pet,
 // raised 20 above the basket by State 17 (its +38, AlpoSprite::SetDrawPoint), climbs in first (State 41).
 assert.deepEqual(states.slice(1).map(x=>x.state),entered.type===1?[40]:[41,40],'the completed drop script hands the pet to the basket states');
 assert.ok(states[1].goals.includes('45/100'),'with goal 45 at priority 100');
}));

// Petting a pet in a basket: HandlePetting (51eb60) casts
// the pet's Host +3b64 to AlpoSprite (51ed79, __RTDynamicCast Host 63bf30 ->
// AlpoSprite 63bfb0). In the Wicker Basket that is the basket, whose +8
// (GetIsAlpo 4cfdb0) and +240 (Sprite_Bask IsBasketLike 4cfdb0) answer true, so
// a stroke resets the stack (+84(0, 5)), sets +4a7c and returns; StatePetting is
// not entered and the basket state (40) answers the petting through +3b8/+3b0.
test('petting a cat lying in a Wicker Basket defers to the basket state (+4a7c)',context=>observePlayerInteraction(context,async owners=>{
 const {world,actor,s,step,rect}=owners,c=carrying(owners),relative=()=>createNativePetRelativePoint(world).relativePoint(actor,{},actor);
 const basket=await placeToy(owners,'Wicker Basket',{x:450,y:420});
 for(let tick=0;tick<20;tick++)step(`land${tick}`,{x:100,y:100},{});
 const box=()=>c.st10.invoke(actor,s.field0,0x328,{},basket),inside=(m=0)=>{const p=relative(),r=box();return p.field0>=r.field0+m&&p.field0<r.field8-m&&p.field4>=r.field4-50+m&&p.field4<r.fieldc-50-m;};
 const from=c.grab('grab');let point=from;
 for(let tick=0;tick<120&&!inside(20);tick++){const p=relative(),r=box(),want={x:(r.field0+r.field8)>>1,y:((r.field4+r.fieldc)>>1)-50};point=c.carry(`over${tick}`,point,{x:point.x+Math.max(-12,Math.min(12,want.x-p.field0)),y:point.y+Math.max(-12,Math.min(12,want.y-p.field4))});}
 step('drop',point,{});
 c.follow('in',point,200,()=>actor.stateMachine.field4===40);
 assert.equal(actor.stateMachine.field4,40,'the cat lies in the basket (State 40)');
 assert.equal(s.field3b64,basket.execution.field3430,'its Host is the basket Host');
 let deferred=-1;const states=new Set();
 for(let tick=0;tick<30&&actor.stateMachine.field4===40;tick++){const r=rect();step(`stroke${tick}`,{x:((r.left+r.right)>>1)+(tick%2?6:-6),y:(r.top+r.bottom)>>1},true);states.add(actor.stateMachine.field4);if(deferred<0&&s.flag4a7c===1)deferred=tick;}
 context.diagnostic(JSON.stringify({deferred,states:[...states],flag:s.flag4a7c}));
 assert.ok(deferred>=0,'a stroke on the basketed cat sets +4a7c');
 assert.ok(!PETTING.includes(actor.stateMachine.field4)&&!states.has(0x34),'StatePetting is not entered from the basket');
}));

const DOG={primaryPet:BUILT_PETS.maleDog};
// The punishment's emotion step (+8ac 57aa70, 57ac56..57af84): a pet that fails
// percentChance(MapTraitToRange(1, 70, 10)) and is not never-afraid (+75c,
// trait 3 = 100), or whose trait 13 is above 20, is fearful and gets emotion 6
// toward the bottle and the thrower (97, or 95..100 on a 75% roll), then
// emotion 6 at 99 toward its control sprite or the goal's plan target. The built
// test male dog (trait 1 = 100: a 10% calm chance; trait 3 = 86, so not
// never-afraid; trait 13 = 0) is sprayed with the Water Spray Bottle until a
// spray rolls fearful.
test('a sprayed dog that rolls fearful gets emotion 6 instead of emotion 4',context=>observePlayerInteraction(context,async owners=>{
 const {world,actor,s}=owners,watch=watchEmotions(world),rig=await sprayRig(owners,'Water Spray Bottle',{inCase:true});
 const trait=i=>createNativePetLocomotionVirtuals(world).invoke(actor,s.field0,0x414,actor,i);
 try{
  const rounds=[];let seen=0;
  rig.spray('fear',()=>{const mine=watch.seen.slice(seen).filter(e=>e.actor===actor).map(e=>`${e.id}/${e.strength}`);seen=watch.seen.length;rounds.push(mine);return mine.some(e=>e.startsWith('6/'));},6);
  context.diagnostic(JSON.stringify({calmChance:createNativeTraitMapping(actor,world).map(1,70,10),trait1:trait(1),trait3:trait(3),trait13:trait(13),rounds,hits:rig.hits().map(h=>({goal:h.goal,goals:h.goals}))}));
  assert.ok(trait(3)<100&&trait(13)<=20,'the dog is not never-afraid and fearfulness comes from the calm roll');
  const fearful=rounds.find(r=>r.some(e=>e.startsWith('6/'))),fear=fearful?.filter(e=>e.startsWith('6/'));
  assert.ok(fearful,'a spray rolls fearful');
  const strength=Number(fear[0].split('/')[1]);
  assert.ok(strength===97||(strength>=95&&strength<=100),'emotion 6 toward the bottle and thrower at 97 or 95..100');
  assert.ok(fear.length===1||fear[1]==='6/99','then, with a control sprite or plan target, emotion 6 at 99');
  assert.ok(!fearful.includes('4/100'),'no calm emotion 4 for that spray');
  // The emotion manager runs EmotionFear (Pet +780, 535900) every 20 updates while
  // the emotion lives: goal 46 at 99 on a MapTraitToRange(13, 0, 100) roll, else
  // goal 81 toward the first target (the bottle) at 98 or 99.
  const goals=new Set();for(let tick=0;tick<200;tick++){owners.step(`after${tick}`,{x:20,y:20},{});for(const g of s.field3d50.field14)if(g.field4>0)goals.add(`${g.field4}/${g.field38}`);}
  context.diagnostic(JSON.stringify({goals:[...goals],state:actor.stateMachine.field4}));
  assert.ok(goals.has('46/99')||[...goals].some(g=>/^81\/9[89]$/.test(g)),'EmotionFear adds goal 46 or goal 81');
 }finally{rig.restore();watch.restore();}
},DOG));

// The punishment's goal-61 branch (57aa70, 57ac9c..57b05f): when the punished
// goal is 61 (Naughty), a dog (+18c(1) = 1) gets emotion 10 at 100 toward that
// goal's plan targets instead of emotion 4 or 6 (a cat gets none and the
// punishment stops there). The test male dog picks goal 61 on his own
// after being sprayed; he is sprayed again while it runs. EmotionShame (Pet
// +78c, 536170) then gives him goal 24 at 98 on the fresh emotion.
// Goal 61 comes only from his own automatic goal request (Pet +2d8, 51f860,
// request modes 2 and 3). He took it soon after a spray had sent him running
// away (goal 81), and not while busy with a bottle: one carried beside him for
// 2,000 updates kept him fetching it (goal 69), and one lying in the room kept
// him fetching and chewing it. The startup fixture's young cat, who drew him to
// goals toward her, is put out through the Door first. Each round the player
// waits with an empty hand away from him, up to 1,000 updates, for goal 61, and
// then sprays him: the hit of a round in which goal 61 runs is the one tested,
// and the other rounds' sprays are the sprays he picks goal 61 after. The
// bottle is held still before it is let go: let go in motion it is thrown, and
// its mist can miss him. A hit is identified by the goal HandleDisciplined
// punishes (the rig's `punished`): a dog that has just turned to the released
// bottle (chewing it, goal 15) is punished for goal 61 when that goal was the
// one his new goal displaced within five seconds.
test('a dog sprayed while running goal 61 gets emotion 10 and then goal 24',context=>observePlayerInteraction(context,async owners=>{
 const {world,actor,s,step}=owners,watch=watchEmotions(world),rig=await sprayRig(owners,'Water Spray Bottle',{inCase:true});
 const current=()=>s.field3d50.field14[0]?.field4;
 try{
  const away=putOtherPetsAway(owners);
  rig.spray('first',()=>rig.hits().length>0,2);
  let hit=null;const tries=[];
  for(let round=0;round<8&&!hit;round++){
   let waited=0;for(;waited<1000&&current()!==61;waited++)step(`naughty${round}wait${waited}`,{x:20,y:20},{});
   const naughty=current()===61,before=rig.hits().length,seen=watch.seen.length;
   rig.spray(`naughty${round}`,()=>rig.hits().length>before,1,{carry:20,hold:4});
   const h=rig.hits().slice(before)[0];tries.push({round,waited,naughty,goal:h?.goal,punished:h?.punished,emotions:watch.seen.slice(seen).filter(e=>e.actor===actor).map(e=>`${e.id}/${e.strength}`)});
   if(h?.punished===61)hit={...h,emotions:tries.at(-1).emotions};
  }
  context.diagnostic(JSON.stringify({away,tries}));
  assert.ok(hit,'a spray lands while goal 61 runs');
  assert.deepEqual(hit.emotions,['10/100'],'the punished goal 61 gives the dog emotion 10 at 100 only');
  assert.notEqual(hit.log,s.field3e4c,'the punishment goes on to the punishment log');
  const goals=new Set();for(let tick=0;tick<100;tick++){step(`shame${tick}`,{x:20,y:20},{});for(const g of s.field3d50.field14)if(g.field4>0)goals.add(`${g.field4}/${g.field38}`);}
  context.diagnostic(JSON.stringify({goals:[...goals]}));
  assert.ok(goals.has('24/98'),'EmotionShame adds goal 24 at 98');
 }finally{rig.restore();watch.restore();}
},DOG));

// The Love Potion's romance step (module 100012f0, 10001631..100017f6), after
// each pet hit: Pet +420 lists the other pets and only the first is visited; a
// 40% roll on the mist lets the sprayed pet learn that pet (+764, its social
// pair frame) when its Personality does not know it or has no pair row for it,
// and a further 35% roll runs Pet +59c(peer, 1) (its automatic frame). The test
// male cat, matured by launch-day aging, is sprayed beside the test female cat
// until a hit passes both rolls. The same launch ages her to 51: her first
// update earns the Happy Pet Certificate, whose notice goes to the game's window.
const LAUNCH_DAY={currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()};
test('the Love Potion romance step runs Pet +59c after its two rolls pass',context=>observePlayerInteraction(context,async owners=>{
 const {actor,companionActor}=owners,rig=await sprayRig(owners,'Love Potion Bottle');
 const name=p=>p===actor?'test':p===companionActor?'companion':'other';
 try{
  rig.spray('love',()=>rig.romance.some(r=>r.updates.length>0),30);
  const romance=rig.romance.map(r=>({updates:r.updates.map(name),learned:r.learned.map(name),draws:r.draws,before:[...r.before].map(([p,v])=>[name(p),v.slice(0,2)]),after:[...r.after].map(([p,v])=>[name(p),v.slice(0,2)])}));
  context.diagnostic(JSON.stringify({draws:rig.draws,hits:rig.events.filter(e=>e.id===14).map(e=>name(e.pet)),romance}));
  const reached=rig.romance.find(r=>r.updates.length>0);
  assert.ok(reached,'a hit passes the 40% and 35% rolls and runs Pet +59c');
  assert.ok(reached.draws.some(d=>d<40)&&reached.draws.some(d=>d<35),'both romance rolls pass in that mist update');
  assert.ok(rig.romance.some(r=>r.learned.length>0),'an earlier passing 40% roll lets a sprayed cat learn the first listed pet (+764)');
  // With the room's third cat listed first, Pet +59c stops at its second +760 test (see the next test): no energy or fullness becomes 80.
  const changed=[...reached.after].filter(([p,v])=>v[0]!==reached.before.get(p)[0]||v[1]!==reached.before.get(p)[1]);
  context.diagnostic(JSON.stringify({mated:changed.map(([p,v])=>[name(p),v.slice(0,2)])}));
 }finally{rig.restore();}
},{launchDay:LAUNCH_DAY,familyMode:2,companionPet:BUILT_PETS.femaleCat,createWindowHandle:createNativeShellMessageWindow}));

// Which +59c gate the run above stops at: Pet +420 (GetOtherPetSprites 4b8d30)
// lists the current Area's pets, and the startup fixture's young female Alley
// Cat comes first. The test male cat knows her (+760 GetSpriteRelationship
// 5751e0: Personality DoIKnowOfSprite), but she does not know him, so +59c
// returns at its second +760 test; she is also below breedable age (+48c,
// 4db340: age 30). In a real two-cat session the pair is alone: here the Alley
// Cat is put away first, carried by the scruff to the Door and released
// (StateDropped's State 13), and the test male cat is then sprayed until a hit
// passes both romance rolls. Pet +59c(companion, 1) (ModifyCourtshipStage
// 52a630) then passes every gate: both know each other, same species, opposite
// sex, both at breedable age, neither loyal to an earlier mate (+574), both
// fertile (+578), neither a parent (+594), mutual horniness (+58c: breeding
// drive 77 + 77 capped at 100 for +2b8) and at least GetCourtshipRate (+598:
// 1 when both breeding drives exceed 50) minutes since PetzInfo +5bbd0. It
// writes the pair's temporary affinity on both Personalities and sets energy
// and fullness (biorhythms 0 and 1) of both cats to 80.
test('the Love Potion romance passes every Pet +59c gate when the cats are alone',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,companionActor,step,info}=owners,m=world.global66a810;
 const pets=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>isNativeBreedVtable(a?.execution?.field0)&&a.execution.field3b64===world.global66a820);
 const other=pets().find(a=>a!==actor&&a!==companionActor);assert.ok(other,'the Family Room holds a third cat');
 const rectOf=a=>()=>{const r=createNativePetSocialAwareness(world).invoke(a,a.execution.field0,0x328,{},a);return{left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};};
 // The Door (Sprite_Door root 5bad18), found by its table so that no door-selection draw is spent.
 const doors=heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a?.execution?.field0===NATIVE_DOOR_TABLES.root).map(a=>{const d=a.execution;return{x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1,host:d.field3b64?.field0===NATIVE_CASE_TABLES.host?'case':String(d.field3b64?.field0?.address)};});
 context.diagnostic('doors '+JSON.stringify(doors));const door=doors.find(d=>d.host==='case');
 const c=carrying({...owners,actor:other,s:other.execution,rect:rectOf(other)}),relative=a=>{const p=createNativePetRelativePoint(world).relativePoint(a,{},a);return{x:p.field0,y:p.field4};};
 let point=c.grab('away');
 for(let tick=0;tick<150;tick++){const p=relative(other),dx=door.x-p.x,dy=door.y-p.y;if(Math.hypot(dx,dy)<20)break;point=c.carry(`toDoor${tick}`,point,{x:point.x+Math.max(-12,Math.min(12,dx)),y:point.y+Math.max(-12,Math.min(12,dy))});}
 step('putAway',point,{});
 assert.equal(other.stateMachine.field4,13,'released by the Door, the third cat goes out through it (State 13)');
 for(let tick=0;tick<400&&pets().includes(other);tick++)step(`leaving${tick}`,{x:20,y:20},{});
 assert.deepEqual(pets().sort((a,b)=>(a===actor)-(b===actor)),[companionActor,actor],'only the pair is left in the Family Room');
 const name=p=>p===actor?'test':p===companionActor?'companion':'other';
 const before=[actor,companionActor].map(p=>relationshipBytesOf(world,p.execution.field4b64)),relationsBefore=[actor,companionActor].map(p=>relationsOf(heap,p.execution.field4b64));
 // Every +59c child result, recorded around the default bodies (no result is changed).
 const gates=[],defaultChild=createNativePetPeerRelationshipUpdate(world).child;let gate=null;
 world.invokeNativePeerRelationshipUpdateVirtual=function(a,t,slot,...args){
  const self=world.invokeNativePeerRelationshipUpdateVirtual;delete world.invokeNativePeerRelationshipUpdateVirtual;
  let r;try{r=defaultChild(a,t,slot,...args);}finally{world.invokeNativePeerRelationshipUpdateVirtual=self;}
  if(gate&&gate.steps.length<40)gate.steps.push(`${name(a)}+${slot.toString(16)}${args[0]?.execution?'('+name(args[0])+')':''}=${slot===0x760?args[1].flag4:typeof r==='object'?'ref':r}`);
  return r;};
 const rig=await sprayRig(owners,'Love Potion Bottle'),frame=world.getNativePetPeerRelationshipUpdateStackBytes;
 // Each +59c call takes its 112-byte frame first: a new gate record starts there.
 world.getNativePetPeerRelationshipUpdateStackBytes=function(pet,...rest){gate={who:name(pet),time:world.nextUnixTime(null),courtship:pet.execution.field4b64.field5bbd0,steps:[]};gates.push(gate);return frame.call(this,pet,...rest);};
 try{
  const mated=()=>rig.romance.some(r=>r.updates.length>0&&[actor,companionActor].every(p=>r.after.get(p)[0]===80&&r.after.get(p)[1]===80));
  rig.spray('love',mated,40);
  const romance=rig.romance.map(r=>({updates:r.updates.map(name),learned:r.learned.map(name),draws:r.draws,before:[...r.before].map(([p,v])=>[name(p),v.slice(0,2),v[6]]),after:[...r.after].map(([p,v])=>[name(p),v.slice(0,2),v[6]])}));
  const after=[actor,companionActor].map(p=>relationshipBytesOf(world,p.execution.field4b64));
  const relationsAfter=[actor,companionActor].map(p=>relationsOf(heap,p.execution.field4b64)),changes=relationsAfter.map((r,i)=>Object.keys({...r,...relationsBefore[i]}).filter(k=>r[k]!==relationsBefore[i][k]).map(k=>`${k}:${relationsBefore[i][k]}->${r[k]}`));
  context.diagnostic(JSON.stringify({gates:gates.filter(g=>g.steps.length),changes}));
  context.diagnostic(JSON.stringify({romance,courtship:[actor,companionActor].map(p=>p.execution.field4b64.field5bbd0),savedRelationshipsChanged:after.map((b,i)=>b.length!==before[i].length||b.some((x,j)=>x!==before[i][j]))}));
  const reached=rig.romance.find(r=>r.updates.length>0&&[actor,companionActor].every(p=>r.after.get(p)[0]===80));
  assert.ok(reached,'a romance passes every +59c gate: energy and fullness of both cats become 80');
  assert.ok([actor,companionActor].every(p=>reached.after.get(p)[1]===80));
  assert.ok(reached.draws.some(d=>d<40)&&reached.draws.some(d=>d<35),'after both romance rolls pass');
  // The passing call reads every gate and ends with the four trait setters (+730: energy and fullness of both).
  const passed=gates.find(g=>g.steps.filter(x=>/\+730\(/.test(x)).length>=4&&g.steps.some(x=>/\+598\(/.test(x)));
  assert.ok(passed,'one +59c call passes every gate');
  for(const slot of['760','48c','574','578','58c','594','590','598'])assert.ok(passed.steps.some(x=>x.includes(`+${slot}`)),`+${slot} is read`);
 }finally{world.getNativePetPeerRelationshipUpdateStackBytes=frame;rig.restore();delete world.invokeNativePeerRelationshipUpdateVirtual;}
},{launchDay:LAUNCH_DAY,familyMode:2,companionPet:BUILT_PETS.femaleCat,createWindowHandle:createNativeShellMessageWindow}));
