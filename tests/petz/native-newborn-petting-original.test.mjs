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
import {createNativePetGoalPause} from '../../web/petz/native-pet-goal-pause.js';

// Owner report RF-92AC547F: petting a newborn kitten in the Nursery stopped the
// game with "Native petting requires mapAndPlayPetSound". HandlePetting
// 51ef1c..51ef2e calls Pet +988 with 0x22 when +47c GetIsNewborn holds; +988 is
// PetSprite::ILoveYouMom 581840 (all three Pet tables), not a sound. It finds
// the mother (+4902) in 66a85c, clears her goals past -1 (+34), drops what she
// holds (+3a0(-1, 666)), gives her goal 0x22 at 99 toward (Empty, newborn) and
// turns her gaze to the newborn (+6c0). The family comes from the saved test
// cats' generated pregnancy, delivered in the original Nursery; only Shell
// mouse fields and platform time change afterwards.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const NURSERY_SOURCES=['import json','from server.petz.import_assets import load_project_assets','from server.petz.native_nursery_resources import native_nursery_resource_packet','from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources','a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))'].join('\n');
const PETTING=[0x34,0x35,0x36,0x37];
// Cat region 1/2 (stroke) and 3/4/5 (reaction) balls of WhichRegionBeingPet's table 4d5bfc.
const CAT_BALLS={stroke:[8,9,10,11,14,15,24,27,28,57,58,59,60,61,62,4,5,6,7,29,30,31,36,37,38,39,40,55,56],three:[16,17,18,19,20,21,22,23,34,35,63,64],four:[0,1,41,42,49,50,51,52,53,54],five:[43,44,45,46,47,48]};

async function runNurseryFamily(context,body){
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
  if(world.global66a240===null||world.global66a240===undefined){
   world.getNativeBannerSpriteInitializationStackBytes??=(_a,n)=>new Uint8Array(n).fill(0xa5);
   const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
   world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
  }
  let nowMs=(pregnancy.conceptionTime+172801)*1000;
  Object.assign(world,createBrowserSystemTime({now:()=>nowMs}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMs}).hostServices);
  world.getPettingGoalTime=()=>world.nextUnixTime();
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);await parentCompletion.commitNativeWrite(step.value);const t=Math.floor(nowMs/1000);filesystem.mountFile({path:String.raw`C:\Petz5`+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const update=createNativeWorldUpdate(shell,world),manager=world.global66a810;let ticks=0;
  while(ticks<20&&((info.field5bb90!==null&&info.field5bb90!==0)||manager.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;}
  assert.equal(manager.field4.fieldc,nursery.room,'the birth takes the family to the Nursery');
  const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
  const children=Array.from({length:pregnancy.offspringCount},(_,i)=>{const childInfo=info['field'+(0x5bc10+i*16).toString(16)];return scene().find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo));});
  assert.ok(children.length>0&&children.every(Boolean),'the newborns are live actors');
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  // Shell mouse fields only: left button (+2da) and its previous value (+2db).
  async function step(point,left){shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2db=shell.flag2da;shell.flag2d1=shell.flag2d0;shell.flag2da=left?1:0;shell.flag2d0=0;shell.flag2ee=0;shell.field2f8=point.x;shell.field2fc=point.y;await finish(update.updateTask());nowMs+=100;}
  try{outcome=await body({...owners,mother,children,live,step});}
  finally{
   for(const child of children)if(live(child))await finish(createNativePetDestruction(world).deletePetTask(child,1));
   if(manager.field4.fieldc!==area){world.assignWorldSceneReference(manager.field14,area);await finish(update.transitionOrPauseTask());}
  }
  return{commitNativeWrite:parentCompletion.commitNativeWrite,companionRetired:!live(mother),primaryRetired:!live(owners.actor)};
 },{createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>{});}});}
 finally{messages?.dispose();}
 return outcome;
}

test('stroking a newborn kitten in the Nursery runs ILoveYouMom (Pet +988) on its mother and keeps petting',async context=>{
 const outcome=await runNurseryFamily(context,async({world,mother,children,live,step})=>{
  const rectOf=a=>()=>{const r=createNativePetSocialAwareness(world).invoke(a,a.execution.field0,0x328,{},a);return{left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};};
  const pointOver=(a,balls)=>{const contact=createNativePettingContact(a,world),r=rectOf(a)(),hits=[];for(let y=r.top;y<r.bottom;y+=2)for(let x=r.left;x<r.right;x+=2)if(balls.includes(contact.pickCartesianBall(a.execution.field3080,{x:r.left,y:r.top},{x,y})))hits.push({x,y});return hits.length?hits[hits.length>>1]:null;};
  const newborn=a=>Number(createNativePetGoalPause(world).child(a,a.execution.field0,0x47c))&255;
  for(let i=0;i<30;i++)await step({x:20,y:20},false);
  const kitten=children.find(c=>live(c)&&newborn(c)&&c.execution.field3d50.flag20)??children.find(c=>live(c)&&newborn(c));
  assert.ok(kitten,'a live newborn kitten (+47c)');
  assert.equal(kitten.execution.field4902&65535,mother.execution.field3694&65535,'its mother is +4902');
  const goals=()=>mother.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>({id:g.field4,priority:g.field38,first:g.field8.fieldc===world.global66acf8?'Empty':g.field8.fieldc===kitten?'kitten':'other',second:g.field18.fieldc===kitten?'kitten':g.field18.fieldc===world.global66acf8?'Empty':'other'}));
  const regions=[],states=new Set(),motherGoals=[];let entered=0;
  for(const [region,balls] of Object.entries(CAT_BALLS)){
   for(let attempt=0;attempt<80;attempt++){
    if(!live(kitten))break;
    const point=pointOver(kitten,balls);if(!point){await step({x:20,y:20},false);continue;}
    const before=kitten.stateMachine.field4;
    for(let stroke=0;stroke<24;stroke++){await step({x:point.x+((stroke&1)?6:-6),y:point.y},true);states.add(kitten.stateMachine.field4);const g=goals();if(g.some(x=>x.id===0x22)&&motherGoals.length<2)motherGoals.push(g);if(PETTING.includes(kitten.stateMachine.field4)&&!PETTING.includes(before))entered++;}
    for(let i=0;i<10;i++)await step({x:20,y:20},false);
    regions.push(region);break;
   }
  }
  const result={regions,states:[...states],entered,motherGoals:motherGoals.slice(0,2),children:children.length};
  context.diagnostic(JSON.stringify(result));return result;
 });
 if(outcome===null)return;
 assert.ok(outcome.regions.length>=2,'several regions were stroked');
 assert.ok(outcome.states.some(s=>PETTING.includes(s)),'the newborn entered a petting state');
 assert.ok(outcome.motherGoals.length>0&&outcome.motherGoals[0].some(g=>g.id===0x22&&g.priority===99&&g.first==='Empty'&&g.second==='kitten'),'the mother gets goal 0x22 at 99 toward (Empty, newborn)');
});
