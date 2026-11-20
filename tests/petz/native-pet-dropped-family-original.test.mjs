import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativePetSocialAwareness} from '../../web/petz/native-pet-social-awareness.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativePetState9} from '../../web/petz/native-pet-state9.js';
import {createNativeDoorSelection} from '../../web/petz/native-door-selection.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetAreaExit} from '../../web/petz/native-pet-area-exit.js';
import {createNativeGoalManagerQueries} from '../../web/petz/native-goal-manager-queries.js';

// Production's automatic-stack name lists; each provider takes its size as the last argument.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const NURSERY_SOURCES=['import json','from server.petz.import_assets import load_project_assets','from server.petz.native_nursery_resources import native_nursery_resource_packet','from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources','a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))'].join('\n');

// A point over the topmost projected ball among `balls` (native picker 457d00), or null.
function pointOver(world,actor,rect,balls){
 const contact=createNativePettingContact(actor,world),s=actor.execution,r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}
 return hits.length?hits[hits.length>>1]:null;
}

// StateDropped's family outcomes need a mother with newborns. The generated
// pregnancy of the test cats (selected native Mate, as in the family session
// test) is restored and delivered through ordinary updates into the Nursery,
// with only platform time advanced. A newborn is then carried by the scruff to
// the Nursery's Door (right button, Shell mouse fields only) and released: a
// dependent pet (Pet +138 GetIsDependent, PetzInfo +5bbb2) by the Door
// (5095cb) copies banner row 18 and, when +480 GetIsInfant holds (age 6..11),
// gets goal 68 at 99; it does not go out through the Door (State 13 requires
// +138 clear). A newborn is age 0, so only the banner follows.
test('StateDropped keeps a newborn released by the Nursery Door inside',async context=>{
 const jobs=new Map();let messages=null,outcome=null;
 try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,parentCompletion)=>{
  const{world,heap,shell,area,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64;
  const result=spawnSync('.venv/Scripts/python.exe',['-c',NURSERY_SOURCES],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
  const nursery=await installOriginalNurseryFixture({...owners,source:JSON.parse(result.stdout),assert});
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
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);await parentCompletion.commitNativeWrite(step.value);const t=Math.floor(nowMs/1000);filesystem.mountFile({path:String.raw`C:\Petz5`+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const update=createNativeWorldUpdate(shell,world);let ticks=0;
  while(ticks<20&&((info.field5bb90!==null&&info.field5bb90!==0)||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;}
  assert.ok(ticks<20,'native birth finishes in the Nursery');
  const scene=()=>heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50);
  const children=Array.from({length:pregnancy.offspringCount},(_,i)=>{const childInfo=info['field'+(0x5bc10+i*16).toString(16)];return scene().find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo));});
  assert.ok(children.every(Boolean),'the newborns are live actors');
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  // Shell mouse fields only, as the player-interaction fixture's step.
  async function step(point,right){shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2db=shell.flag2da;shell.flag2d1=shell.flag2d0;shell.flag2da=0;shell.flag2d0=right?1:0;shell.flag2ee=0;shell.field2f8=point.x;shell.field2fc=point.y;await finish(update.updateTask());nowMs+=100;}
  try{
   for(let i=0;i<30;i++)await step({x:20,y:20},false);
   const kitten=children[0],k=kitten.execution,cursor=world.global66a338;
   const rect=()=>{const r=createNativePetSocialAwareness(world).invoke(kitten,k.field0,0x328,{},kitten);return{left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};};
   const scruff=createNativePettingContact(kitten,world).getModelBall(2),state9=createNativePetState9(world);
   let point=null;
   for(let tick=0;tick<60&&kitten.stateMachine.field4!==9;tick++){point=pointOver(world,kitten,rect,[scruff]);if(!point){await step({x:20,y:20},false);continue;}await step(point,true);if(kitten.stateMachine.field4!==9)await step(point,false);}
   assert.equal(kitten.stateMachine.field4,9,"a right press on the newborn's scruff holds it");assert.equal(k.field3c38,cursor);
   const d=createNativeDoorSelection(world).select().execution,doorCentre={x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1};
   for(let tick=0;tick<150&&!state9.nearDoor(kitten);tick++){const p=createNativePetRelativePoint(world).relativePoint(kitten,{},kitten);point={x:point.x+Math.max(-12,Math.min(12,doorCentre.x-p.field0)),y:point.y+Math.max(-12,Math.min(12,doorCentre.y-p.field4))};await step(point,true);assert.equal(kitten.stateMachine.field4,9,'the newborn stays held');}
   assert.ok(state9.nearDoor(kitten),'the newborn is carried to the Nursery Door');
   const banner=world.global66a240.execution.field3650,row18=Array.from(heap.bytes(banner,18*576,576)),shown=()=>Array.from(heap.bytes(world.global647d28,0,576));
   const dependent=heap.bytes(k.field4b64,0x5bbb2,1)[0];
   // Records the goals StateDropped adds (GoalManager +10) during the release update,
   // through State 10's optional manager hook around the same default bodies.
   const added=[];world.invokeNativeState10ManagerVirtual=(a,m,t,slot,...args)=>{
    if(slot===0x10){added.push(`${a===kitten?'newborn':a===mother?'mother':'other'}:${args[0].field4}/${args[0].field38}`);return createNativeGoalInsertion(a,world).addGoalTask(m,args[0]);}
    if(slot===0x34)return createNativePetAreaExit(world).invoke(a,m,t,slot,...args);
    if(slot===0xc)return createNativeGoalManagerQueries(world).invoke(m,t,slot,...args);
    return world.callNativePetManagerVirtual(m,slot,...args);};
   try{await step(point,false);}finally{delete world.invokeNativeState10ManagerVirtual;}
   const entered={state:kitten.stateMachine.field4,banner:shown().every((b,i)=>b===row18[i]),added,goals:k.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field38}`)};
   const states=[];for(let tick=0;tick<300&&live(kitten)&&kitten.stateMachine.field4===10;tick++){await step(point,false);}
   outcome={door:doorCentre,dependent,age:nativePetzInfoTraits(k.field4b64.field9b0.field0)[8].field4,entered,after:live(kitten)?kitten.stateMachine.field4:'retired',ofMother:k.field4902===mother.execution.field3694,motherDependent:(mother.execution.field4900<<16)>>16};
   context.diagnostic(JSON.stringify(outcome));
  }finally{
   for(const child of children)if(live(child))await finish(createNativePetDestruction(world).deletePetTask(child,1));
   world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());
  }
  return{commitNativeWrite:parentCompletion.commitNativeWrite,companionRetired:!live(mother),primaryRetired:true};
 },{createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>{});}});}
 finally{messages?.dispose();}
 if(outcome===null)return;
 assert.equal(outcome.dependent,1,'the newborn is dependent (PetzInfo +5bbb2)');
 assert.ok(outcome.ofMother,'its +4902 names the mother');
 assert.equal(outcome.entered.state,10,'a dependent pet by the Door enters StateDropped, not State 13');
 assert.ok(outcome.entered.banner,'StateDropped copies banner row 18');
 // Goal 68 needs +480 GetIsInfant (4cfe00 -> 4db1e0: age 6..11); a newborn is age 0.
 assert.equal(outcome.age,0);assert.deepEqual(outcome.entered.added,[],'a newborn of age 0 is not an infant, so StateDropped adds no goal');
 assert.ok(![9,10,13].includes(outcome.after),'the newborn leaves StateDropped normally');
});
