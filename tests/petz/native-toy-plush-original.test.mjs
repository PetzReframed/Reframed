import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform,createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {isNativePlushBehaviorTable} from '../../web/petz/native-plush-behavior.js';
import {createNativePersonalityStartup} from '../../web/petz/native-personality-startup.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';

const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const toyPath=container=>'\\Resource\\'+container.replaceAll('/','\\');
const key=offset=>'field'+offset.toString(16);
const DOG={primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`};

// Plush observation in the shared Family Room world. A plush goes into the Case through
// Case Host +14 and comes back out of its new row on the cursor (the Suitcase path); the
// player drops it on a Red Cat Food Bowl, so Host +8 counts matching scans and pushes
// event 13. The pet is given prior acquaintance with the plush through the original
// Personality learn (530170, what Plan 42 phase 20 does after an investigation): the
// event dispatcher (4ffea0) sends an unknown toy's events to the target reaction instead
// of the goal request, and no unacquainted pet investigated the plush in 3,000 updates.
// The player then picks the plush up near the pet and drops it on the bowl's edge.
// Everything after that is ordinary world updates. timeGetTime follows the simulated
// clock, as production's follows the page's monotonic clock.
async function observePlush(context,{name,pet:petOptions={},updates=Number(process.env.PETZ_PLUSH_UPDATES??600)}){
 let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,...petOptions,afterLiveTicks:async owners=>{
  const {world,heap,shell,area,actor:pet,provider,libraries,source}=owners;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetUpdate','DownloadedScripts'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  world.timeGetTime=()=>(10000+elapsed)>>>0;
  world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
  world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
  if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
  const root=fileURLToPath(new URL('../..',import.meta.url));
  const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
  const resourceRoot=text(shell.field38)+'\\Resource',starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry});
  const starterFactory=createNativeStarterToyFactory(world,heap),familyFactory=createNativeFamilyRoomToyFactory(world,heap);
  const platforms=[createNativeStarterToyModulePlatform({provider:starters,factory:starterFactory,resourceRoot}),createNativeFamilyRoomToyModulePlatform({provider:family,factory:familyFactory,resourceRoot})];
  for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>{const p=platforms.find(p=>p.handlesPath(path));return p?p.hostServices[name](path,...rest):prior.call(world,path,...rest);};}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>{const p=platforms.find(p=>p.owns(module));return p?p.hostServices[name](module,...rest):prior.call(world,module,...rest);};}
  world.castNativeHostToyDownload=(value,...rest)=>(nativeStarterToyKind(value?.execution?.field0)||nativeAdoptionBallKind(value?.execution?.field0))?starterFactory.castDownload(value,...rest):familyFactory.castDownload(value,...rest);
  const registry=createNativeDownloadRegistry(world,heap);
  for(const module of starters.modules.filter(m=>m.container===`Toyz/${name}.toy`)){const path=toyPath(module.container);if(!registry.findPath(2,path,0))registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
  for(const module of family.modules.filter(m=>m.container==='Toyz/Red Cat Food Bowl.toy')){const path=toyPath(module.container);if(!registry.findPath(2,path,0))familyFactory.invokeExport(module,familyFactory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
  const scene=()=>heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50);
  const cs=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root).execution,cursor=world.global66a338;
  let watch=()=>{};const update=createNativeWorldUpdate(shell,world),frame=()=>{const task=update.updateTask();let step=task.next();while(!step.done)step=task.next(true);elapsed+=100;watch();};
  const mouse=(x,y,down,up)=>{const sh=world.getShlGlobals();sh.field300=sh.field2f8;sh.field304=sh.field2fc;sh.field2f8=x;sh.field2fc=y;sh.flag2da=down;sh.flag2db=up;};
  const cell=index=>{const b=heap.bytes(cs.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];};
  const center=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1];
  const drag=(from,to,steps)=>{for(let i=1;i<=steps;i++){mouse(from[0]+((to[0]-from[0])*i/steps|0),from[1]+((to[1]-from[1])*i/steps|0),1,0);frame();}};
  const drop=([x,y])=>{mouse(x,y,0,1);frame();mouse(x,y,0,0);frame();mouse(20,20,0,0);};
  const bowl=createNativeHostToyInitialization(world).initialize(area,ansi('Red Cat Food Bowl'),0,{field0:540,field4:400});assert.ok(bowl);
  // Into the Case: the plush on the cursor, released over the open inventory.
  const first=createNativeHostToyInitialization(world).initialize(area,ansi(name),0,{field0:320,field4:400}),rows=cs.field3dcc,[cx,cy]=cell(0);
  createNativeToyUpdateVirtuals(world)(first,first.execution.field0,0x220,cursor,0);mouse(cx,cy,1,0);frame();drop([cx,cy]);
  assert.ok(!scene().includes(first),`${name} goes into the Case`);assert.equal(cs.field3dcc,rows+1,`${name} becomes a Case row`);
  // Out of the Case: press the new row, carry the plush to the bowl and drop it.
  const row=rows-Math.imul(cs.field3dfc,cs.field3de4),present=new Set(scene()),press=cell(row);mouse(...press,1,0);frame();
  const toy=scene().find(a=>!present.has(a)&&a?.execution?.field0?.module?.container===`Toyz/${name}.toy`);
  assert.ok(toy,`pressing the row adds a ${name}`);assert.equal(nativeAdoptionBallKind(toy.execution.field0),'plush');assert.equal(toy.execution.field3c38,cursor);
  drag(press,[540,400],8);drop([540,400]);assert.notEqual(toy.execution.field3c38,cursor);
  // Prior acquaintance through the original learn body.
  const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);
  const ref=views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
  const links=createNativeReferenceLink(world),people=createNativePersonalityStartup(world);links.assign(ref,toy);people.learn(pet.execution.field3d44,ref);
  assert.equal(people.knows(pet.execution.field3d44,ref),true);links.destroy(ref,0);heap.releaseStackStorage(raw);
  // The player lets the pet settle, then picks the plush up beside it and drops it on the bowl's edge.
  const s=pet.execution,t=toy.execution,module=toy.execution.field0.module,f=name==='Catz Plush'?{count:0x3c70,wait:0x3c74}:{count:0x3c6c,wait:0x3c70};
  const goals=getNativeGoalRegistry(world),goalIndex=Array.from({length:goals.field4},(_,i)=>goals.field0[i]).find(d=>isNativePlushBehaviorTable(d?.field0)&&d.field0.module===module)?.field20;
  assert.ok(Number.isInteger(goalIndex),'the plush goal is in the goal registry');
  const observed={counts:new Set(),reloads:0,goal:0,plan:new Set(),loaded:0,unloaded:false,downloadedActions:new Set()};let lastWait=t[key(f.wait)];
  // A pet may destroy the plush during the observation; once its record is freed there is nothing to watch.
  watch=()=>{try{heap.bytes(toy);}catch{return;}observed.counts.add(t[key(f.count)]);if(t[key(f.wait)]>lastWait+1)observed.reloads++;lastWait=t[key(f.wait)];
   const g=s.field3d50?.field14?.[0];if(g?.field4===goalIndex){observed.goal++;if(g.field44===t.field3c68&&g.field40)observed.plan.add(g.field40.field38);}
   if(s.field338c>0)observed.loaded=Math.max(observed.loaded,s.field338c);else if(observed.loaded>0)observed.unloaded=true;
   if(s.field3030>=100000)observed.downloadedActions.add(s.field3030);};
  let failure=null,ticks=0;
  try{
   for(let i=0;i<200;i++)frame();
   const [px,py]=center(pet),beside=[px+(px<320?380:-380),py];
   mouse(...center(toy),1,0);frame();assert.equal(t.field3c38,cursor,'the player picks the plush up');
   drag(center(toy),beside,10);for(let i=0;i<4;i++){mouse(beside[0]+(i&1?4:-4),beside[1],1,0);frame();}drop(beside);
   for(;ticks<updates;ticks++)frame();
  }catch(error){failure=error;}
  outcome={ticks,failure:failure?String(failure.message).slice(0,300):null,counts:[...observed.counts].sort((a,b)=>a-b),reloads:observed.reloads,goal:observed.goal,phases:[...observed.plan].sort((a,b)=>a-b),loaded:observed.loaded,unloaded:observed.unloaded,downloadedActions:[...observed.downloadedActions]};
  context.diagnostic(JSON.stringify(outcome));if(failure)context.diagnostic(failure.stack.split('\n').slice(0,20).join(' | '));
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');},primaryRetired:!live(pet)};
 }});
 return outcome;
}
function check(outcome,{walked}={}){
 assert.equal(outcome.failure,null,'no native boundary during the plush observation');
 assert.ok(outcome.counts.includes(14),'Host +8 counts 14 matching scans');
 assert.ok(outcome.reloads>=1,'the plush plays its sound and pushes event 13');
 assert.ok(outcome.loaded>=1,'the plush goal Execute and the toy +1ec load the downloaded actions into the pet');
 assert.ok(outcome.unloaded,'the downloaded actions are removed again once the pet leaves the plush goal');
 // The cat answers event 13 (priority 0x4b) and walks towards the plush for about 30
 // updates. The dog answers the player's cursor (0x62) while the plush is still held,
 // so the phase 5 tail releases the goal within that update (the holder is the cursor).
 if(walked){assert.ok(outcome.goal>=1,'the pet keeps the plush goal');assert.ok(outcome.phases.includes(5),'the plush plan walks to the plush (phase 4 starts the walk, 5 follows it)');}
}
test('saved test male cat and a Catz Plush taken out of the Case',async context=>{
 if(process.env.PETZ_PLUSH!=='1'){context.skip('Set PETZ_PLUSH=1 for the plush observation (about eight minutes)');return;}
 const outcome=await observePlush(context,{name:'Catz Plush'});if(outcome)check(outcome,{walked:true});
});
test('saved test male dog and a Dogz Plush taken out of the Case',async context=>{
 if(process.env.PETZ_PLUSH!=='1'){context.skip('Set PETZ_PLUSH=1 for the plush observation (about eight minutes)');return;}
 const outcome=await observePlush(context,{name:'Dogz Plush',pet:DOG});if(outcome)check(outcome);
});
