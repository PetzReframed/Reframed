import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {nativePetzInfoTraits} from '../web/native-petz-info-storage.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';

// Production's automatic-stack name lists; each provider takes its size as the last argument.
const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));

// Food-bowl observation: a real Red Cat Food Bowl is placed in the Family Room
// through Host::InitFillToyz and the saved test male cat is made hungry through
// his fullness trait (row 1) only. Ordinary updates then decide what he does.
const updates=Number(process.env.PETZ_BOWL_UPDATES??2000),stepMs=Number(process.env.PETZ_BOWL_STEP_MS??100);
const ansi=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)).concat(0));
export async function observeBowlEating(context,{fullness=5,bowlName='Red Cat Food Bowl',bowlPoint={field0:320,field4:Number(process.env.PETZ_BOWL_Y??400)}}={}){let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async owners=>{
  const{world,heap,shell,area,actor:pet,provider,libraries,source}=owners;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  world.getNativeHostToyInitializationScratch??=(_host,n)=>new Uint8Array(n);world.getNativeHostToyLimit??=()=>-1;
  // Register the bowl modules' LoadInfo rows through their own GetLoadInfo, as the catalog scan does.
  const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap),registry=createNativeDownloadRegistry(world,heap);
  // The saved-pet world's breed platform replaces the module services after startup;
  // chain the Family Room toy platform in front of them so a toy path can load again.
  const root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),toyPlatform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot:root+'\Resource'});
  for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>toyPlatform.handlesPath(path)?toyPlatform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>toyPlatform.owns(module)?toyPlatform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
  if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
  for(const module of toys.modules.filter(m=>/Bowl|Leftovers/.test(m.container))){const path='\\Resource\\'+module.container.replaceAll('/','\\'),owned=libraries.clone(createBorrowedNativeResourceLibrary([module]));factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,owned);}
  const bowl=createNativeHostToyInitialization(world).initialize(area,ansi(bowlName),0,bowlPoint);assert.ok(bowl,'bowl constructed in the Family Room');
  const traits=nativePetzInfoTraits(pet.execution.field4b64.field9b0.field0);traits[1].field4=fullness;
  const recovers=[],eatLog=[];const s=pet.execution,b=bowl.execution,trace=[],seen=new Map(),events=[];
  const goal=()=>{const g=s.field3d50?.field14?.[0];return g?{goal:g.field4,plan:g.field44,phase:g.field40?.field38}:null;};
  const point=()=>[b.field140,b.field144];let last=point(),moves=0,eatEntries=0,eatEnds=new Map(),mouthHolds=0,wasEating=false;
  globalThis.__petzBowlTrace={bowl,log:[],eat:[]};const update=createNativeWorldUpdate(shell,world);let failure=null,ticks=0;const amount0=b.field3c6c;
  try{for(;ticks<updates;ticks++){
   await (async()=>{const task=update.updateTask();let step=task.next();while(!step.done)step=task.next(true);})();elapsed+=stepMs;
   const g=goal(),state=s.field3d04,key=`${g?.goal}/${g?.plan}/${state}`;seen.set(key,(seen.get(key)??0)+1);
   for(const e of globalThis.__petzBowlTrace.log)if(e.recover)recovers.push(ticks);const p=point();if(p[0]!==last[0]||p[1]!==last[1]){moves++;const kicks=globalThis.__petzBowlTrace.log.splice(0);if(g?.goal===23&&events.length<80)events.push({t:ticks,kicks,bottom:b.field14c,target:s.field3dd4===bowl,mode:b.field3c10,move:[last,p],pet:[s.field140,s.field144,s.field148,s.field14c,s.field3c84,s.field3c88,s.field3b8c],order:[s.field3b94,b.field3b94],goal:g,state,held:s.field330c===bowl});last=p;}
   if(s.field330c===bowl)mouthHolds++;
   if((state===37||wasEating)&&eatLog.length<12)eatLog.push({t:ticks,state,phase:g?.phase,held:s.field330c===bowl,heading:s.field374??null,snap:[s.field4b70,s.field4b74],bowl:[b.field140,b.field144,b.field148,b.field14c],pet:[s.field140,s.field144,s.field148,s.field14c],action:s.field4b30,target:s.field4b1c===bowl});const eating=state===37;if(eating&&!wasEating){eatEntries++;}if(!eating&&wasEating){const k=`${g?.goal}/${g?.plan}/${g?.phase}`;eatEnds.set(k,(eatEnds.get(k)??0)+1);}wasEating=eating;
   if(ticks%250===0)trace.push(`${ticks}:${key}:${b.field3c6c}`);
  }}catch(error){failure=error;}
  outcome={ticks,failure:failure?String(failure.message).slice(0,300):null,bites:amount0-b.field3c6c,amount:b.field3c6c,fullness:traits[1].field4,moves,mouthHolds,eatEntries,eatEnds:[...eatEnds]};
  context.diagnostic(JSON.stringify(outcome));{const sh=world.getShlGlobals?.()??shell,r=sh.field2ac;context.diagnostic('screen '+JSON.stringify({rect:[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom],taskbar:sh.flag3f1,bowl:[b.field140,b.field144,b.field148,b.field14c]}));}context.diagnostic('recovers '+recovers.length+' '+recovers.slice(0,20).join(','));context.diagnostic('eatlog '+JSON.stringify(eatLog));context.diagnostic('eatexits '+JSON.stringify(globalThis.__petzBowlTrace.eat.slice(0,12)));context.diagnostic('trace '+trace.join(' '));
  context.diagnostic('goal/plan/state '+JSON.stringify([...seen].sort((a,b)=>b[1]-a[1]).slice(0,30)));
  context.diagnostic('bowl moves '+JSON.stringify(events.slice(0,80)));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');assert.match(intent.relativePath,/^\\Adopted Petz\\Pouncer\.pet$/);},primaryRetired:!live(pet)};
 }});
 return outcome;
}
test('a hungry saved test male cat with a real food bowl in the Family Room',async context=>{
 const outcome=await observeBowlEating(context);if(outcome===null)return;
 assert.equal(outcome.failure,null,'no native boundary during the bowl observation');
});
