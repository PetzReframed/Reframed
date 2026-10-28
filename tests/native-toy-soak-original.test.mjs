import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {createNativeToyResourcesFromPayload} from '../web/native-toy-resources.js';
import {createNativeStarterToyModulePlatform,createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../web/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../web/native-case-construction.js';
import {nativeLoadInfoRows} from '../web/native-breed-load-info.js';
import {createNativeFilmstripFrames} from '../web/native-filmstrip-frames.js';
import {nativeAdoptionBallKind} from '../web/native-adoption-ball-construction.js';
import {nativeStarterToyKind} from '../web/native-adoption-starter-toy-construction.js';
import {createNativeToyUpdateVirtuals} from '../web/native-toy-update-virtuals.js';
import {createNativeBallStaticGlobals} from '../web/native-adoption-ball-update.js';
import {isNativeBreedVtable} from '../web/native-breed-startup-values.js';
import {createNativeBannerSpriteConstruction} from '../web/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../web/native-alpo-id-allocation.js';

const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const toyPath=container=>'\\Resource\\'+container.replaceAll('/','\\');

// Toy batches. Each batch runs in a fresh shared Family Room world.
export const NATIVE_TOY_SOAK_BATCHES={
 balls:['Rubber Star Ball','Yarn Ball','Tennis Ball','Jingle Ball','Soccer Ball','Rubber Duo Ball','Red And Yellow Circus Ball','Striped Circus Ball','Beach Ball','Hair Ball'],
 chews:['Chewy Sneaker','Leprechaun','Wool Chew Doll'],
 discs:['Green Flying Disk','Yellow Flying Disk'],
 dolls:['Scarecrow Ragdoll','Unicorn'],
 held:['Bone','Fish Bone','Stick','Driftwood','Tug Toy'],
 autoroll:['Auto-Rolling Ball'],
 food:['Cheese','Beef Treat Box','Hearts Mug','Plate of Leftovers','Blue Dog Food Bowl','Green Cat Food Bowl','Brown Water Bowl'],
 sprays:['Water Spray Bottle','Flea Spray Bottle','Perfume Spray Bottle','Love Potion Bottle'],
};
const PAIRS={
 cats:{primaryName:'Pouncer',companionName:'Jeep'},
 dogs:{primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`,companionName:'Lass',companionBreed:'Scottie',companionDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`},
};

// Robustness soak: the saved test pair enters the shared Family Room, each toy of
// one batch goes into the Case on the cursor and comes back out of its row
// (the Suitcase path) onto the floor, and the world then runs ordinary updates
// with only platform time advancing. No goal, plan or trait is assigned. The run
// stops at the first thrown native error (an unknown slot or missing route) and
// records which goals and plans the pets ran with which targets.
async function soak(context,species,batch,updates){
 const names=NATIVE_TOY_SOAK_BATCHES[batch];let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,...PAIRS[species],afterLiveTicks:async owners=>{
  const {world,heap,shell,actor:first,companionActor:second,provider,libraries,source,filesystem}=owners;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetUpdate','DownloadedScripts','PetChildFactory','PetChildRestoration','PetDelivery'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
  // Production's Oberon initialization constructs the global banner (66a240); the minimal startup fixture leaves it null.
  if(world.global66a240===null||world.global66a240===undefined){
   world.getNativeBannerSpriteInitializationStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
   world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
  }
  // Scripts can name sounds no original module contains; the native catch continuation skips them.
  const missingSounds=new Set(),strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(actor,code,detail)=>{if(code!=='sound-file-not-found')return strict(actor,code,detail);missingSounds.add(detail.filename);};
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  world.timeGetTime=()=>(10000+elapsed)>>>0;
  for(const[name,value]of Object.entries(createNativeBallStaticGlobals()))world[name]??=value; // production's static initializer
  world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
  world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
  if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
  const root=fileURLToPath(new URL('..',import.meta.url));
  const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from petz.import_assets import load_project_assets;from petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
  const resourceRoot=text(shell.field38)+'\\Resource',starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry});
  const starterFactory=createNativeStarterToyFactory(world,heap),familyFactory=createNativeFamilyRoomToyFactory(world,heap);
  const platforms=[createNativeStarterToyModulePlatform({provider:starters,factory:starterFactory,resourceRoot}),createNativeFamilyRoomToyModulePlatform({provider:family,factory:familyFactory,resourceRoot})];
  for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>{const p=platforms.find(p=>p.handlesPath(path));return p?p.hostServices[name](path,...rest):prior.call(world,path,...rest);};}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>{const p=platforms.find(p=>p.owns(module));return p?p.hostServices[name](module,...rest):prior.call(world,module,...rest);};}
  world.castNativeHostToyDownload=(value,...rest)=>(nativeStarterToyKind(value?.execution?.field0)||nativeAdoptionBallKind(value?.execution?.field0))?starterFactory.castDownload(value,...rest):familyFactory.castDownload(value,...rest);
  const registry=createNativeDownloadRegistry(world,heap);
  for(const name of names){
   const container=`Toyz/${name}.toy`,path=toyPath(container),starter=starters.modules.find(m=>m.container===container),room=family.modules.find(m=>m.container===container);
   assert.ok(starter||room,`${name} is in a toy packet`);if(registry.findPath(2,path,0))continue;
   if(starter)registry.getToyLoadInfo(starter,path,libraries.clone(createBorrowedNativeResourceLibrary([starter])));
   else familyFactory.invokeExport(room,familyFactory.getProcAddress(room,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([room])));
  }
  const scene=()=>heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50);
  const caseActor=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root),cs=caseActor.execution,cursor=world.global66a338;
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  const written=[];
  async function commitNativeWrite(intent){assert.equal(intent.kind,'write');written.push(intent.relativePath);}
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const update=createNativeWorldUpdate(shell,world),frame=async()=>{await finish(update.updateTask());elapsed+=100;};
  // The left button's previous byte (+2db) follows the last update's button (+2da), as the input prelude (403370) shifts it.
  const mouse=(x,y,down)=>{const sh=world.getShlGlobals();sh.field300=sh.field2f8;sh.field304=sh.field2fc;sh.field2f8=x;sh.field2fc=y;sh.flag2db=sh.flag2da;sh.flag2da=down;};
  const cell=index=>{const b=heap.bytes(cs.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];};
  const drag=async(from,to,steps)=>{for(let i=1;i<=steps;i++){mouse(from[0]+((to[0]-from[0])*i/steps|0),from[1]+((to[1]-from[1])*i/steps|0),1);await frame();}};
  const drop=async([x,y])=>{mouse(x,y,0);await frame();mouse(x,y,0);await frame();mouse(20,20,0);};
  // Case rows: the row whose path names the toy, its visible cell, and the slider knob (button 7, rect +3ce4)
  // that scrolls the inventory while it is held (4e4880 follows the cursor along the ToyzA track).
  const rowOf=name=>{const want=('\\'+name+'.toy').toLowerCase();return nativeLoadInfoRows(cs.field3dc8).findIndex(r=>text(r.backing.subarray(0x202,0x202+260)).toLowerCase().endsWith(want));};
  const visible=row=>{const c=row-Math.imul(cs.field3dfc,cs.field3de4);return c>=0&&c<cs.field3e10?c:-1;};
  async function reveal(row){
   if(visible(row)>=0)return;
   let x=(cs.field3ce4+cs.field3cec)>>1;const y=(cs.field3ce8+cs.field3cf0)>>1;
   mouse(x,y,1);await frame();
   const dir=row<Math.imul(cs.field3dfc,cs.field3de4)?-1:1;
   // Long strokes: the knob is grabbed within 60 pixels of the cursor. Fewer updates give a pet in front
   // of the Case less chance to take the click, which releases the knob (4e17a0); see the Case inventory test.
   for(let n=0;n<8&&visible(row)<0;n++){x+=dir*40;mouse(x,y,1);await frame();}
   mouse(x,y,0);await frame();mouse(x,y,0);await frame();
   assert.ok(visible(row)>=0,`the slider reveals Case row ${row} (scroll ${cs.field3de4}/${cs.field3e40}, rows ${cs.field3dcc})`);
  }
  // Each toy goes into the Case on the cursor and comes back out of its new row onto the floor.
  const toys=new Map(),pets=new Map([[first,species==='cats'?'male cat':'male dog'],[second,species==='cats'?'female cat':'female dog']]);
  let failure=null,ticks=0;
  try{
   for(const[i,name]of names.entries()){
    const made=createNativeHostToyInitialization(world).initialize(owners.area,ansi(name),0,{field0:320,field4:400}),[cx,cy]=cell(0);
    assert.ok(made,`${name} is constructed`);
    createNativeToyUpdateVirtuals(world)(made,made.execution.field0,0x220,cursor,0);mouse(cx,cy,1);await frame();await drop([cx,cy]);
    const row=rowOf(name);assert.ok(!scene().includes(made),`${name} goes into the Case`);assert.ok(row>=0,`${name} has a Case row`);
    await reveal(row);const present=new Set(scene()),press=cell(visible(row));mouse(...press,1);await frame();
    const toy=scene().find(a=>!present.has(a)&&a?.execution?.field0?.module?.container===`Toyz/${name}.toy`);
    assert.ok(toy,`pressing the row adds a ${name}`);assert.equal(toy.execution.field3c38,cursor,`${name} comes out on the cursor`);
    const left=Math.max(80,cs.field148+40),to=[left+Math.round(i*(600-left)/Math.max(1,names.length-1)),340+(i%3)*35];await drag(press,to,6);await drop(to);
    assert.notEqual(toy.execution.field3c38,cursor,`${name} is dropped`);toys.set(toy,name);
   }
  }catch(error){failure=error;}
  // Observation: each pet's top goal/plan with its two targets, and who holds each toy.
  const label=a=>a===null||a===undefined||a===0?'-':toys.get(a)??pets.get(a)??(a===cursor?'cursor':a===world.global66acf8?'empty':isNativeBreedVtable(a?.execution?.field0)?'other pet':a?.execution?.field0?.module?.container?.replace(/^.*\/|\.toy$/g,'')??'other');
  const goals=new Map(),holds=new Map(),trace=[];
  const count=(map,key)=>map.set(key,(map.get(key)??0)+1);
  if(!failure)try{for(;ticks<updates;ticks++){
   await frame();
   for(const[a,who]of pets){if(!live(a))continue;const g=a.execution.field3d50?.field14?.[0];if(!g)continue;
    const key=`${who} ${g.field4}/${g.field44} ${label(g.field14)}|${label(g.field24)}`;count(goals,key);const carried=a.execution.field330c;if(carried&&toys.has(carried))count(holds,`${toys.get(carried)} carried by ${who}`);}
   for(const[t,name]of toys){if(!live(t))continue;const h=t.execution.field3c38;if(h&&h!==0)count(holds,`${name} by ${label(h)}`);}
   if(ticks%500===0)trace.push(`${ticks}:${[...pets].map(([a])=>live(a)?`${a.execution.field3d50?.field14?.[0]?.field4}`:'gone').join(',')}`);
   if(![...pets.keys()].some(live))break;
  }}catch(error){failure=error;}
  outcome={species,batch,ticks,failure:failure?String(failure.message).slice(0,400):null,written,missingSounds:[...missingSounds],present:[...pets].filter(([a])=>live(a)).map(([,w])=>w),toysLive:[...toys].filter(([t])=>live(t)).map(([,n])=>n)};
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('trace '+trace.join(' '));
  context.diagnostic('goals '+JSON.stringify([...goals].filter(([k])=>[...toys.values()].some(n=>k.includes(n))).sort((a,b)=>b[1]-a[1])));
  context.diagnostic('all goals '+JSON.stringify([...goals].sort((a,b)=>b[1]-a[1]).slice(0,40)));
  context.diagnostic('holds '+JSON.stringify([...holds].sort((a,b)=>b[1]-a[1])));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  return{commitNativeWrite,primaryRetired:!live(first),companionRetired:!live(second)};
 }});
 return outcome;
}
const updates=Number(process.env.PETZ_TOY_SOAK_UPDATES??3000);
const selected=new Set((process.env.PETZ_TOY_SOAK_BATCH??Object.keys(NATIVE_TOY_SOAK_BATCHES).join(',')).split(','));
for(const species of Object.keys(PAIRS))for(const batch of Object.keys(NATIVE_TOY_SOAK_BATCHES))
 test(`toy soak: saved test ${species} with ${batch}`,async context=>{
  if(process.env.PETZ_TOY_SOAK!=='1'||!selected.has(batch)||(process.env.PETZ_TOY_SOAK_SPECIES&&process.env.PETZ_TOY_SOAK_SPECIES!==species)){context.skip('Set PETZ_TOY_SOAK=1 (with PETZ_TOY_SOAK_BATCH, PETZ_TOY_SOAK_SPECIES and PETZ_TOY_SOAK_UPDATES) for the toy soak');return;}
  const outcome=await soak(context,species,batch,updates);if(!outcome)return;
  assert.equal(outcome.failure,null,'no native boundary during the toy soak');
 });
