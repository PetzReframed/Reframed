import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal,createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {catMouseWorld,POINTER,SCREEN} from './native-cat-mouse-fixture.js';
import {registerToys} from './native-scene-travel-fixture.js';
import {productionStackNames} from './native-production-stack-names.mjs';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeApplicationUpdate} from '../../web/petz/native-application-update.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeGoalManagerCandidates} from '../../web/petz/native-goal-manager-candidates.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {NATIVE_BEHAVIOR_REGISTRY_DATA} from '../../web/petz/native-behavior-registry-data.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';

// Observation of the lureMouse goal starting by itself (docs petz/pets/lure-mouse.md). The male cat of the
// test pets (a B+W Shorthair, adopted through the port's own adoption path) is the only pet in the Family Room
// with its two Lairs and the start-up Mice on the game's 1,024 by 768 screen. What the test sets is what the
// player can set: Intelligence (behavior trait 10) 100, as Cheat Options' Set trait writes a base, because
// GoalLureMouse::Filter (5425c0) asks for more than 98 (542716); Fullness and Energy 100, as its Set need
// writes them; and a Cheese on the floor, placed by name as a Case row places it (Host::InitFillToyz 4c0a80),
// because the filter's only target is a sprite of adjective 7 = 7. No goal, plan or random value is given.
// - Only an automatic search in context 2 can offer the goal. PetSprite::HandleBiorhythms (51e410) runs its
//   periodic block once every 201 updates, unless the current goal's descriptor has byte +17; after a context-1
//   search it calls PetSprite::GenerateNewGoal (51f860) on a 15% roll, and that searches in context 2 when a
//   second roll of 50% fails and a goal is current: one context-2 search per 2,680 updates on average. Every
//   event 19 (the filter's context-0 arm) carries a second target, another pet or the cursor
//   (HandleSocialAwareness 576cd0), which the filter refuses, so the test asserts that no other search offers it.
// - Each context-2 search offers the goal with weight 100 (MatchAttitude of Intelligence with (100, 100)) against
//   the other candidates; computed from the filters, the goal starts after about 5,400 to 16,000 updates, more
//   while the cat is on a ledge (beOnLedge has byte +17, so no search runs) or asleep (AddGoal refuses).
// - At 50 ms an update Fullness falls 1 point every 612 updates (biorhythm 1, LoadBiorhythms 57db10: one point
//   per 1,800 ticks of 17 ms), so from 100 it stays above 20, where AmIOKToDoStuff (520320) wants it, for the
//   45,000 updates of the default window. The run ends 600 updates after the goal starts.
// - A Cheese is also a treat (Pet +798 500980), which GoalEat::Filter (53c040) offers to eat when the perception
//   scan reports it, at any Fullness. When the cat has eaten it, the test puts another one in the same place, as a
//   player keeps a Cheese out, and counts them.
// - The pointer rests on the floor and moves 8 pixels every 600 updates, through the application input step
//   (402f30), so the cursor's idle count (CursorSprite +3cbc, 4baa00) never reaches the Family Room's 1,200
//   updates, after which event 49 would make the cat lonely or send it out through the pet door.
// Opt-in long original-resource simulation. Set PETZ_NATURAL_LURE_MOUSE=1 to run it.
const enabled=process.env.PETZ_NATURAL_LURE_MOUSE==='1';
// A stop after many minutes is reported with the whole native call chain, not Node's ten frames.
if(enabled)Error.stackTraceLimit=Math.max(Error.stackTraceLimit,100);
const updates=Number(process.env.PETZ_NATURAL_LURE_MOUSE_UPDATES??45000),stepMs=Number(process.env.PETZ_NATURAL_LURE_MOUSE_STEP_MS??50);
// PETZ_NATURAL_LURE_MOUSE_CURSOR_EVERY=N moves the pointer every N updates; 0 leaves it idle.
const cursorEvery=Number(process.env.PETZ_NATURAL_LURE_MOUSE_CURSOR_EVERY??600);
const FOLLOW=600,MAX_CHEESES=40,CHEESE=Object.freeze({x:300,y:640});
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const goalName=id=>NATIVE_BEHAVIOR_REGISTRY_DATA.goal[id]?.name??String(id);

test('original: the male cat at Intelligence 100 with a Cheese in the Family Room chooses the lureMouse goal in a context-2 search and starts Plan 49',{skip:!enabled&&'set PETZ_NATURAL_LURE_MOUSE=1 (long native simulation, up to 45,000 updates)'},async context=>{
 const primary=BUILT_PETS.maleCat;let outcome=null;
 const petFile=new RegExp(String.raw`^\\Adopted Petz\\${primary.name}\.pet$`);
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,mice:true,displaySize:[...SCREEN],primaryPet:primary,createWindowHandle:createNativeShellMessageWindow,afterLiveTicks:async owners=>{
  const {world,heap,shell,filesystem,actor,area}=owners,s=actor.execution,manager=s.field3d50;
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  const registry=world.global66a810,scene=()=>heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(Boolean);
  const writes=[],mount=intent=>{const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+intent.relativePath,bytes:intent.bytes,stat:{mtime:t,ctime:t}});};
  // The start-up fixture's cat is deleted (PetSprite deletion with its own save), so the test cat is the only pet.
  const others=scene().filter(a=>a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.equal(others.length,1,'the start-up fixture has one pet besides the test cat');
  const removal=createNativePetDestruction(world).deletePetTask(others[0],1);
  for(let step=removal.next(),count=0;!step.done;step=removal.next(true)){assert.ok(++count<=12,'bounded native writes per operation');assert.equal(step.value.kind,'write');mount(step.value);}
  assert.ok(!live(others[0]),'the start-up pet is deleted');
  const cat=catMouseWorld(owners);
  cat.personality(10).field4=100;cat.setNeed(1,100);cat.setNeed(0,100);
  await registerToys(owners,['Cheese']);
  const putCheese=()=>{const toy=createNativeHostToyInitialization(world).initialize(area,ansi('Cheese'),0,{field0:CHEESE.x,field4:CHEESE.y});assert.equal(toy?.execution?.field0?.module?.container,'Toyz/Cheese.toy');assert.equal(nativeFamilyRoomToyKind(toy.execution.field0),'food');return toy;};
  let cheese=putCheese(),cheeses=1;
  const goals=getNativeGoalRegistry(world),lure=Array.from({length:goals.field4},(_,i)=>i).find(i=>goals.field0[i]?.field0?.address===0x5be614);
  assert.ok(lure!==undefined,'GoalLureMouse is registered');
  // Every search of the cat: the request rows NewAddGoalFromToDoList (51c910) draws from, read as raw DWORDs
  // (goal +4, weight +34, priority +38, stride 3c) after SearchGoals (51c450) has written them.
  let ticks=0;const searches=[0,0,0,0],offered=[0,0,0,0],offers=[],totals=[],competitors=new Map();
  const rows=m=>{const n=m.field8|0;if(n<=0)return[];const b=heap.bytes(m.field4,0,n*0x3c),d=new DataView(b.buffer,b.byteOffset,b.byteLength);return Array.from({length:n},(_,i)=>({id:d.getInt32(i*0x3c+4,true),weight:d.getInt32(i*0x3c+0x34,true),priority:d.getInt32(i*0x3c+0x38,true)}));};
  const prior=world.enumerateNativeGoalManagerCandidates;
  world.enumerateNativeGoalManagerCandidates=function(m,mode,event,first,second){
   const result=prior===undefined?createNativeGoalManagerCandidates(world).enumerate(m,mode,event,first,second):prior.call(this,m,mode,event,first,second);
   if(m===manager&&mode>=0&&mode<=3){
    searches[mode]++;const list=rows(m),own=list.find(r=>r.id===lure),total=list.reduce((t,r)=>t+r.weight,0);
    if(own){offered[mode]++;offers.push({tick:ticks,mode,event,weight:own.weight,priority:own.priority,total});}
    if(mode===2){totals.push(total);for(const r of list)if(r.id!==lure){const c=competitors.get(r.id)??{n:0,weight:0,priority:r.priority};c.n++;c.weight+=r.weight;competitors.set(r.id,c);}}
   }
   return result;};
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');assert.equal(step.value.kind,'write');writes.push(step.value.relativePath);if(petFile.test(step.value.relativePath))assert.equal(inspectPetAppearance(step.value.bytes).payloadChecksumVerified,true);mount(step.value);step=task.next(true);}return step.value;}
  let moveCursor=()=>{};if(cursorEvery>0){const app={flag10:0,flag2c:0,flag2d:0,flag2e:0,flag2f:0},input=createNativeApplicationUpdate(world),x0=POINTER.x,y0=POINTER.y;let x=x0;
   world.getNativeApplicationInputScratch??=()=>new Uint8Array(32);world.getCursorPos=p=>{p.x=(x+shell.field2bc)|0;p.y=(y0+shell.field2c0)|0;return true;};
   world.clientToScreen??=()=>true;world.getClientRect??=(_hwnd,r)=>{r.left=r.top=0;r.right=SCREEN[0];r.bottom=SCREEN[1];return true;};world.offsetRect??=(r,dx,dy)=>{r.left+=dx;r.right+=dx;r.top+=dy;r.bottom+=dy;return true;};
   moveCursor=tick=>{x=Math.floor(tick/cursorEvery)%2===1?(x0+8)|0:x0;input.inputPrelude(app,true);assert.deepEqual([shell.field2f8,shell.field2fc],[x,y0],'cursor reaches Shell client position');};}
  const held=g=>g.field4===lure,label=g=>g.field4<0?'-':`${goalName(g.field4)}/${g.field44}`;
  const baitRect=()=>{const b=s.field4aec.execution;return[b.field140,b.field144,b.field148,b.field14c].join(',');};
  // The fixture's Host toy scratch stays registered until the world ends, so the stack baseline is taken again
  // after each Cheese is put out; every update must leave it as it found it.
  const update=createNativeWorldUpdate(shell,world),seen=new Map(),trace=[],follow=[],bait=baitRect();
  let stackBaseline=heap.stackDiagnostics(),queued=null,started=null,startPlan=null,startStatus=null,baitMoved=null,miceOut=0,failure=null,stop=null;
  try{for(;ticks<updates;ticks++){
   moveCursor(ticks);await finish(update.updateTask());assert.deepEqual(heap.stackDiagnostics(),stackBaseline);elapsed+=stepMs;
   if(!live(actor)||world.global66a810.field4.fieldc!==area){stop='the cat or the Family Room is gone';break;}
   const g=s.field3d50.field14[0],key=label(g);seen.set(key,(seen.get(key)??0)+1);
   if(queued===null&&s.field3d50.field14.some(held))queued=ticks;
   if(started===null&&held(g)&&(g.field44===49||g.field44===96)){started=ticks;startPlan=g.field44;startStatus=g.field34;}
   if(started!==null){
    const state=held(g)?`${g.field34}:${g.field3c}/${g.field44}/${g.field40?.field4??-1}:${g.field40?.field38??-1}`:`ended, ${key}`;if(follow.at(-1)?.state!==state)follow.push({tick:ticks,state});
    if(baitMoved===null&&baitRect()!==bait)baitMoved=ticks;if(cat.mice.some(m=>m.execution.field3d00.field4!==1&&m.execution.field3d00.field4!==2))miceOut++;
    if(ticks>=started+FOLLOW)break;
   }
   if(!live(cheese)||!scene().includes(cheese)){if(cheeses>=MAX_CHEESES){stop=`the cat ate ${cheeses} Cheeses`;break;}cheese=putCheese();cheeses++;stackBaseline=heap.stackDiagnostics();}
   if(ticks%1000===0){trace.push(`${ticks}:${key}`);console.log('natural lure progress '+JSON.stringify({ticks,goal:key,searches,offered,cheeses}));}
  }}catch(error){failure=error;}
  const mean=a=>a.length?Math.round(a.reduce((t,v)=>t+v,0)/a.length):null;
  const pet=live(actor)?{intelligence:cat.personality(10).field4,fullness:cat.fullness(),energy:cat.need(0).field4,inFamilyRoom:s.field3b64===area}:{retired:true};
  outcome={ticks,queued,started,startPlan,startStatus,stop,searches,offered,queuedByContextTwo:queued!==null&&offers.some(o=>o.mode===2&&o.tick===queued),offers:offers.slice(0,20),
   contextTwo:{count:totals.length,meanTotal:mean(totals),minTotal:totals.length?Math.min(...totals):null,maxTotal:totals.length?Math.max(...totals):null},cheeses,baitMoved,miceOut,
   pet,cursorIdle:world.global66a338?.execution?.field3cbc,mice:cat.mice.map(m=>m.execution.field3d00.field4),otherWrites:[...new Set(writes.filter(p=>!petFile.test(p)))],failure:failure?String(failure.message).slice(0,300):null};
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('goal trace '+trace.join(' '));
  context.diagnostic('context-2 competitors (goal, searches, mean weight, priority) '+JSON.stringify([...competitors].sort((a,b)=>b[1].n-a[1].n).map(([id,c])=>[goalName(id),c.n,Math.round(c.weight/c.n),c.priority])));
  context.diagnostic('goal/plan frequencies '+JSON.stringify([...seen].sort((a,b)=>b[1]-a[1]).slice(0,30)));
  context.diagnostic('after the start '+JSON.stringify(follow.slice(0,60)));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
 }});
 if(outcome===null)return; // the runner skipped: no imported originals or project Python here
 assert.equal(outcome.failure,null,'no native boundary is reached during the observation');
 assert.equal(outcome.stop,null,'the cat stays in the Family Room with a Cheese out');
 assert.ok(outcome.queued!==null,`the lureMouse goal is chosen within ${updates} updates`);
 assert.deepEqual([outcome.offered[0],outcome.offered[1],outcome.offered[3]],[0,0,0],'no search but a context-2 one offers the goal');
 assert.equal(outcome.queuedByContextTwo,true,'a context-2 search of the update that queued it offered it');
 assert.ok(outcome.started!==null,'the goal becomes the current goal');
 assert.equal(outcome.startPlan,49,'its first plan is Plan 49 (GoalLureMouse::Execute 542b10, phase 0)');
});
