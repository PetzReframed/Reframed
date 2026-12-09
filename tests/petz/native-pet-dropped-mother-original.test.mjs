import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {relationsOf} from './native-player-interaction-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativePetSocialAwareness} from '../../web/petz/native-pet-social-awareness.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativePetAreaExit} from '../../web/petz/native-pet-area-exit.js';
import {createNativeGoalManagerQueries} from '../../web/petz/native-goal-manager-queries.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';

const NURSERY_SOURCES=['import json','from server.petz.import_assets import load_project_assets','from server.petz.native_nursery_resources import native_nursery_resource_packet','from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources','a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))'].join('\n');
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const goalsOf=a=>a.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field38}`);

// A point over the topmost projected ball among `balls` (native picker 457d00), or null.
function pointOver(world,actor,rect,balls){
 const contact=createNativePettingContact(actor,world),s=actor.execution,r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}
 return hits.length?hits[hits.length>>1]:null;
}

// The generated pregnancy of the test cats (selected native Mate, as in the
// dropped-family test) is restored and delivered with only platform time
// advanced. With `nursery`, the original Nursery is registered and the birth
// takes the family there; without it, findNursery (4ced30) finds no scene, so
// requestNursery leaves the pending scene empty and the birth happens in the
// Family Room. body receives the live family and the step helpers.
async function runFamily(context,{nursery:withNursery},body){
 const jobs=new Map();let messages=null,outcome=null;
 try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,parentCompletion)=>{
  const{world,heap,shell,area,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64;
  let nursery=null;
  if(withNursery){const result=spawnSync('.venv/Scripts/python.exe',['-c',NURSERY_SOURCES],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);nursery=await installOriginalNurseryFixture({...owners,source:JSON.parse(result.stdout),assert});}
  for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
  world.reportSoundPlaybackError=()=>{};
  // Production's Oberon initialization constructs the global banner (66a240); the minimal fixture leaves it null.
  if(world.global66a240===null||world.global66a240===undefined){
   world.getNativeBannerSpriteInitializationStackBytes??=(_a,n)=>new Uint8Array(n).fill(0xa5);
   const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
   world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
  }
  let nowMs=(pregnancy.conceptionTime+172801)*1000;
  Object.assign(world,createBrowserSystemTime({now:()=>nowMs}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMs}).hostServices);
  world.getPettingGoalTime=()=>world.nextUnixTime();
  const written=[];
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);written.push(step.value.relativePath);await parentCompletion.commitNativeWrite(step.value);const t=Math.floor(nowMs/1000);filesystem.mountFile({path:String.raw`C:\Petz5`+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const update=createNativeWorldUpdate(shell,world),manager=world.global66a810,home=withNursery?nursery.room:area;let ticks=0;
  while(ticks<20&&((info.field5bb90!==null&&info.field5bb90!==0)||manager.field4.fieldc!==home)){await finish(update.updateTask());ticks++;}
  assert.ok(ticks<20,'native birth finishes');assert.equal(manager.field4.fieldc,home,withNursery?'the birth takes the family to the Nursery':'with no Nursery the family stays in the Family Room');
  const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
  const children=Array.from({length:pregnancy.offspringCount},(_,i)=>{const childInfo=info['field'+(0x5bc10+i*16).toString(16)];return scene().find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo));});
  assert.ok(children.every(Boolean),'the newborns are live actors');
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  const name=a=>a===mother?'mother':children.includes(a)?`newborn${children.indexOf(a)}`:a===null||a===0?'none':'other';
  // Shell mouse fields only, as the player-interaction fixture's step.
  async function step(point,right){shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2db=shell.flag2da;shell.flag2d1=shell.flag2d0;shell.flag2da=0;shell.flag2d0=right?1:0;shell.flag2ee=0;shell.field2f8=point.x;shell.field2fc=point.y;await finish(update.updateTask());nowMs+=100;}
  try{outcome=await body({...owners,mother,info,nursery,update,manager,scene,children,live,name,step,finish,written});}
  finally{
   for(const child of children)if(live(child))await finish(createNativePetDestruction(world).deletePetTask(child,1));
   if(manager.field4.fieldc!==area){world.assignWorldSceneReference(manager.field14,area);await finish(update.transitionOrPauseTask());}
  }
  return{commitNativeWrite:parentCompletion.commitNativeWrite,companionRetired:!live(mother),primaryRetired:!live(owners.actor)};
 },{createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>{});}});}
 finally{messages?.dispose();}
 return outcome;
}

// Go To from the Nursery: the SetArea request the menu's scene rows make
// (4ceb10). The original Nursery's HidePetz (Nursery.env 10002550, its Area +80)
// removes each of its pets through Pet +6c(1). The port keeps a family out when
// the next room is an indoor home room (native-young-pet-rooms.js), so the
// mother and her newborns arrive in the Family Room and nothing is written.
// Area MovePetz (4af810) there compares the previous scene (66a840, g_Oberon
// +30) with "Nursery".
test('Go To from the Nursery to the Family Room takes the mother and her newborns along',async context=>{
 const outcome=await runFamily(context,{nursery:true},async({world,area,mother,children,live,name,step,manager,written})=>{
  for(let i=0;i<30;i++)await step({x:20,y:20},false);
  const before=written.length;
  createNativeOberonInitialization(world).request(manager,ansi('Family Room'));
  for(let i=0;i<20&&manager.field4.fieldc!==area;i++)await step({x:20,y:20},false);
  const result={current:manager.field4.fieldc===area,family:[mother,...children].map(a=>[name(a),live(a)]),written:written.slice(before)};
  context.diagnostic(JSON.stringify(result));return result;
 });
 if(outcome===null)return;
 assert.ok(outcome.current,'Go To enters the Family Room');
 assert.ok(outcome.family.every(([,alive])=>alive),'the mother and her newborns travel to the Family Room');
 assert.deepEqual(outcome.written,[],'no pet file is written');
});

// StateDropped's mother outcomes (509108..5095cb) need a mother whose newborn
// depends on her (Pet +4900 GetDependentID set) in a room other than the
// Nursery. With no Nursery scene registered the birth itself happens in
// the Family Room. Only Shell mouse fields change afterwards: the mother is
// carried by the scruff (right button) and released.
//  - Released more than twice her width (+3e04) from her newborn, away from the
//    Door: goal 34 (goToSprite) at 99 toward the newborn (509527). Her goals'
//    targets are (Empty, newborn): the newborn is the second target.
//  - Released by the Door (AreWeNearPetDoor, within 75 of its centre): she goes
//    out through the Door (State 13) and her young go into the Case with her
//    (port addition, native-pet-state10.js). The original lets her through
//    only while she carries the newborn (+3ef4). Otherwise it copies banner
//    row 19, gives the newborn goal 68 when +480 holds and gives her goals 25
//    and 10 toward it (509108).
test('StateDropped sends a mother released far from her newborn after it and lets her out through the Door with her young',async context=>{
 const outcome=await runFamily(context,{nursery:false},async({world,heap,area,mother,children,live,name,step,scene})=>{
  const m=mother.execution,family=[mother,...children];
  const relative=a=>{const p=createNativePetRelativePoint(world).relativePoint(a,{},a);return{x:p.field0,y:p.field4};};
  const rectOf=a=>()=>{const r=createNativePetSocialAwareness(world).invoke(a,a.execution.field0,0x328,{},a);return{left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};};
  const host=a=>{const h=a.execution.field3b64;return h===world.global66a820?'familyRoom':String(h?.field0?.address??h?.execution?.field0?.address??h);};
  // The mother may be carrying a newborn by then (carryPet); ordinary updates continue until she puts it down.
  for(let i=0;i<40||i<400&&!family.every(a=>a.execution.field3b64===world.global66a820);i++)await step({x:20,y:20},false);
  context.diagnostic('hosts '+JSON.stringify(family.map(a=>[name(a),host(a),a.stateMachine.field4,a.execution.field3b58?.fieldc===world.global66a820])));
  assert.ok(family.every(a=>a.execution.field3b64===world.global66a820),'the mother and her newborns are in the Family Room');
  const dependent=()=>{const id=(m.field4900<<16)>>16;return children.find(c=>live(c)&&((c.execution.field3694<<16)>>16)===id)??null;};
  assert.ok(dependent(),'the mother names a live newborn (+4900)');
  // The Case's Door (the Adoption Center's Door is hosted by Sprite_Adpt), found by its tables so no door-selection draw is spent.
  const doors=scene().filter(a=>a?.execution?.field0===NATIVE_DOOR_TABLES.root).map(a=>{const d=a.execution;return{x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1,host:d.field3b64?.field0===NATIVE_CASE_TABLES.host?'case':String(d.field3b64?.field0?.address)};});
  const doorCentre=doors.find(d=>d.host==='case');assert.ok(doorCentre,'the Case has its Door');
  const near=a=>{const p=relative(a);return Math.round(Math.hypot(p.x-doorCentre.x,p.y-doorCentre.y))<75;};
  const banner=world.global66a240.execution.field3650,row=n=>Array.from(heap.bytes(banner,n*576,576)),shown=()=>Array.from(heap.bytes(world.global647d28,0,576));
  const relationsBefore=family.map(a=>relationsOf(heap,a.execution.field4b64));
  // Carry the mother to `target` (relative point) and release; record what StateDropped adds.
  async function dropMother(label,target,stop=()=>false,pace=12,optional=false){
   const rect=rectOf(mother),scruff=createNativePettingContact(mother,world).getModelBall(2);let point=null;
   for(let tick=0;tick<80&&mother.stateMachine.field4!==9;tick++){point=pointOver(world,mother,rect,[scruff]);if(!point){await step({x:20,y:20},false);continue;}await step(point,true);if(mother.stateMachine.field4!==9)await step(point,false);}
   if(optional&&mother.stateMachine.field4!==9)return{label,notHeld:true,state:mother.stateMachine.field4,carrying:name(m.field3ef4)};
   assert.equal(mother.stateMachine.field4,9,`${label}: a right press on the mother's scruff holds her`);
   for(let tick=0;tick<200&&!stop();tick++){const p=relative(mother),dx=target.x-p.x,dy=target.y-p.y;if(Math.abs(dx)<6&&Math.abs(dy)<6)break;point={x:point.x+Math.max(-pace,Math.min(pace,dx)),y:point.y+Math.max(-pace,Math.min(pace,dy))};await step(point,true);assert.equal(mother.stateMachine.field4,9,`${label}: the mother stays held`);}
   const newborn=dependent(),before={near:near(mother),distance:Math.round(Math.hypot(relative(mother).x-relative(newborn).x,relative(mother).y-relative(newborn).y)),width:m.field3e04,carrying:name(m.field3ef4),newbornAge:nativePetzInfoTraits(newborn.execution.field4b64.field9b0.field0)[8].field4};
   const added=[];world.invokeNativeState10ManagerVirtual=(a,mg,t,slot,...args)=>{
    if(slot===0x10){added.push(`${name(a)}:${args[0].field4}/${args[0].field38}>${args[0].field8.fieldc===world.global66acf8?'Empty':name(args[0].field8.fieldc)},${args[0].field18.fieldc===world.global66acf8?'Empty':name(args[0].field18.fieldc)}`);return createNativeGoalInsertion(a,world).addGoalTask(mg,args[0]);}
    if(slot===0x34)return createNativePetAreaExit(world).invoke(a,mg,t,slot,...args);
    if(slot===0xc)return createNativeGoalManagerQueries(world).invoke(mg,t,slot,...args);
    return world.callNativePetManagerVirtual(mg,slot,...args);};
   try{await step(point,false);}finally{delete world.invokeNativeState10ManagerVirtual;}
   return{label,before,state:live(mother)?mother.stateMachine.field4:'left',added,row19:shown().every((b,i)=>b===row(19)[i]),newborn:name(newborn)};
  }
  // Ordinary updates: the mother's distinct state, first goal, carried sprite and distance to the newborn. They stop when she has left
  // through the Door during an update (her record is freed then).
  async function follow(limit,done=()=>false){const seen=[];for(let tick=0;tick<limit&&live(mother)&&!done();tick++){await step({x:20,y:20},false);if(!live(mother))break;const nb=dependent(),key=`${mother.stateMachine.field4}:${goalsOf(mother)[0]??'-'}:${name(m.field3ef4)}:${nb?Math.round(Math.hypot(relative(mother).x-relative(nb).x,relative(mother).y-relative(nb).y)):'x'}`;if(seen.at(-1)?.key!==key)seen.push({tick,key});}return seen;}
  const apart=()=>{const nb=dependent();return nb?Math.round(Math.hypot(relative(mother).x-relative(nb).x,relative(mother).y-relative(nb).y)):0;};
  // Far: the opposite side of the room from the newborn, on the floor, away from the Door,
  // released once she is more than twice her width from it.
  const nb=relative(dependent()),far={x:nb.x<510?950:70,y:420};
  const away=await dropMother('far',far,()=>apart()>m.field3e04*2+20&&!near(mother));
  const afterAway=await follow(150);
  const atDoor=await dropMother('door',doorCentre,()=>near(mother));
  // She leaves through the Door. The updates go on until her record is freed.
  const afterDoor=await follow(600,()=>!live(mother));
  const result={away,afterAway,atDoor,afterDoor,door:doorCentre,doors,family:family.map(a=>live(a)?{who:name(a),state:a.stateMachine.field4,inRoom:a.execution.field3b64===world.global66a820}:{who:name(a),retired:true}),relations:family.map((a,i)=>live(a)?{before:relationsBefore[i],after:relationsOf(heap,a.execution.field4b64)}:null)};
  context.diagnostic(JSON.stringify(result));return result;
 });
 if(outcome===null)return;
 // Her newborn crawls after her, so she is not always released more than twice her width away.
 if(outcome.away.before.distance>outcome.away.before.width*2&&!outcome.away.before.near)assert.ok(outcome.away.added.includes(`mother:34/99>Empty,${outcome.away.newborn}`),'far from her newborn: goal 34 at 99 toward it');
 else assert.ok(!outcome.away.added.some(g=>g.startsWith('mother:34/')),'within twice her width: no goal 34');
 assert.ok(outcome.atDoor.before.near);
 assert.ok(outcome.atDoor.state===13||outcome.atDoor.state==='left','by the Door she goes out through it (State 13, or already gone within the same update), carrying her newborn or not');
 assert.ok(!outcome.atDoor.added.some(g=>g.startsWith('mother:25/')||g.startsWith('mother:10/')),'no goal sends her after the newborn');
 if(outcome.atDoor.before.carrying==='none')assert.ok(!outcome.atDoor.row19,'banner row 19 is not shown');
 assert.ok(outcome.family.every(f=>f.retired||!f.inRoom),'the parent and all its young have left the room');
});

// A mother changing area with her newborn: Area MovePetz (4af810) admits every
// travelling pet through SwitchToNewEnvironment (+91c, 57e710), which sets +4928
// to 20. Twenty updates later RunUpdate's CarryBaby (580f50) picks the dependent
// (+4900) up, and 4d3060..4d315b queues goal 10 (carryPet) at 99 toward (Empty,
// newborn) with 1, -1, -1. The port had neither CarryBaby's attachment slots nor
// the goal and stopped there. With no Nursery the birth happens in the Family
// Room; once the mother has come in (+3e0c clear) Go To takes the family to the
// Back Yard. The Back Yard is no room for young pets, so the trip is made with
// Parents And Babies In Every Room on (world.nativeGameplay.familiesInAllRooms).
// Without it Area MovePetz puts the family in the Case.
test('a mother taken to the Back Yard with her newborn picks it up and queues goal 10 twenty updates later',async context=>{
 const outcome=await runFamily(context,{nursery:false},async owners=>{
  const{world,mother,children,name,step,manager}=owners,m=mother.execution,family=[mother,...children];
  for(let i=0;i<400&&(i<10||m.flag3e0c||!family.every(a=>a.execution.field3b64===world.global66a820));i++)await step({x:20,y:20},false);
  assert.equal(m.flag3e0c,0,'the mother has come in');
  const id=(m.field4900<<16)>>16,dependent=children.find(c=>((c.execution.field3694<<16)>>16)===id);
  assert.ok(dependent,'the mother names a newborn (+4900)');
  world.nativeGameplay={...world.nativeGameplay,familiesInAllRooms:true};
  const yard=await installOriginalScene(owners,'backYard',{toys:['Watering Can','Flowers','Stick']});yard.travel();
  for(let i=0;i<20&&manager.field4.fieldc!==yard.room;i++)await step({x:20,y:20},false);
  assert.equal(manager.field4.fieldc,yard.room,'Go To enters the Back Yard');
  // The GoalToken is built in RunUpdate's own frame, at +1c.
  let frame=null;const provide=world.getNativePetUpdateStackBytes;world.getNativePetUpdateStackBytes=(a,n)=>{const bytes=provide(a,n);if(a===mother)frame=bytes;return bytes;};
  const countdown=[m.field4928];
  for(let i=0;i<20;i++){await step({x:20,y:20},false);countdown.push(m.field4928);}
  world.getNativePetUpdateStackBytes=provide;
  const view=new DataView(frame.buffer,frame.byteOffset,frame.length),token=[0x20,0x54,0x44,0x48,0x4c].map(o=>view.getInt32(o,true));
  const goal=m.field3d50.field14.find(g=>g.field4===10&&g.field38===99);
  const queued={countdown,token,goal:goal?[goal.field8.fieldc===world.global66acf8?'Empty':name(goal.field8.fieldc),name(goal.field18.fieldc),goal.field28,goal.field2c,goal.field30]:null,carrying:name(m.field3ef4),dependent:name(dependent)};
  // Goal 10 then runs through PlanCarryPet with ordinary updates.
  const after=[];for(let tick=0;tick<150;tick++){await step({x:20,y:20},false);const key=`${mother.stateMachine.field4}:${goalsOf(mother)[0]??'-'}:${name(m.field3ef4)}`;if(after.at(-1)?.key!==key)after.push({tick,key});}
  const result={queued,after};context.diagnostic(JSON.stringify(result));return result;
 });
 if(outcome===null)return;
 const {queued}=outcome;
 assert.deepEqual(queued.countdown,Array.from({length:21},(_,i)=>20-i),'+4928 counts down from 20 after the move');
 assert.deepEqual(queued.token,[10,99,1,-1,-1],'GoalToken(10, 99, ..., 1, -1, -1) at RunUpdate frame +1c');
 assert.deepEqual(queued.goal,['Empty',queued.dependent,1,-1,-1],'goal 10 at 99 toward (Empty, newborn)');
 assert.equal(queued.carrying,queued.dependent,'CarryBaby attached the newborn');
});
