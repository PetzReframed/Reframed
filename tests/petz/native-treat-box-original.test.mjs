import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';

// Production's automatic-stack name lists; each provider takes its size as the last argument.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));

// Treat box observation: a real Beef Treat Box is placed in the Family Room
// through Host::InitFillToyz, which runs InitToyHostStuff and dispenses its first
// treat through the module's own DLLNew(2, path, 1). The saved test male cat is
// made hungry through his fullness trait (row 1); ordinary updates follow. He
// chooses the eat goal, stalks and pounces on a treat, carries it and eats it
// (Pet +4d4, then the +7b8 eat-event reaction) within the first 600 updates.
const updates=Number(process.env.PETZ_TREAT_UPDATES??600),stepMs=100;
const ansi=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)).concat(0));
test('a real Beef Treat Box in the Family Room dispenses a treat, refills when emptied, and a hungry cat eats a treat',async context=>{
 let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async owners=>{
  const{world,heap,shell,area,actor:pet,provider,libraries,source}=owners;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  world.getNativeHostToyInitializationScratch??=(_host,n)=>new Uint8Array(n);world.getNativeHostToyLimit??=()=>-1;
  const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap),registry=createNativeDownloadRegistry(world,heap);
  const root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),toyPlatform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot:root+'\\Resource'});
  for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>toyPlatform.handlesPath(path)?toyPlatform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>toyPlatform.owns(module)?toyPlatform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
  {const prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>factory.castDownload(value,...rest)??(prior?prior.call(world,value,...rest):null);}
  if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
  for(const module of toys.modules.filter(m=>/Treat Box/.test(m.container))){const path='\\Resource\\'+module.container.replaceAll('/','\\'),owned=libraries.clone(createBorrowedNativeResourceLibrary([module]));factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,owned);}
  const box=createNativeHostToyInitialization(world).initialize(area,ansi('Beef Treat Box'),0,{field0:320,field4:400});assert.ok(box,'treat box constructed in the Family Room');
  assert.equal(nativeFamilyRoomToyKind(box.execution.field0),'tbox');
  const host=box.execution.field3430,inside=()=>{const out=[];for(let i=0;i<host.field114;i++){const value=heap.readPointer(host.field110,i*4);if(value!==null&&value!==0)out.push(value);}return out;};
  const first=inside();assert.equal(first.length,1,'InitToyHostStuff dispensed one treat');
  const treat=first[0];assert.equal(nativeFamilyRoomToyKind(treat.execution.field0),'treat');assert.equal(treat.execution.field3acc,33);assert.equal(treat.execution.field3b64,host);
  // Taking the treat out (as the cursor or a pet does) leaves the box empty, so it dispenses again.
  createNativeSceneMembership(world).addToCurrent(world.global66a810,treat,-1);
  const second=inside();assert.equal(second.length,1,'an emptied box refills at once');assert.notEqual(second[0],treat);assert.notEqual(treat.execution.field3b64,host);
  const traits=nativePetzInfoTraits(pet.execution.field4b64.field9b0.field0);traits[1].field4=5;
  const s=pet.execution,seen=new Map(),update=createNativeWorldUpdate(shell,world);let failure=null,ticks=0,mouthTreats=0,eats=0,meals=0,fullness=traits[1].field4;
  const treats=new Set([treat,second[0]]);
  try{for(;ticks<updates;ticks++){
   await (async()=>{const task=update.updateTask();let step=task.next();while(!step.done)step=task.next(true);})();elapsed+=stepMs;
   for(const child of inside())treats.add(child);
   if(traits[1].field4>fullness)meals++;fullness=traits[1].field4;
   if(treats.has(s.field330c))mouthTreats++;if(s.field3d04===36)eats++;
   const key=`${s.field3d50?.field14?.[0]?.field4}/${s.field3d04}`;seen.set(key,(seen.get(key)??0)+1);
  }}catch(error){failure=error;}
  outcome={ticks,failure:failure?String(failure.message).slice(0,300):null,dispensed:treats.size,mouthTreats,eats,meals,fullness:traits[1].field4};
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('goal/state '+JSON.stringify([...seen].sort((a,b)=>b[1]-a[1]).slice(0,20)));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');assert.equal(intent.relativePath,`\\Adopted Petz\\${BUILT_PETS.maleCat.name}.pet`);},primaryRetired:!live(pet)};
 }});
 if(outcome===null)return;
 assert.equal(outcome.failure,null,'no native boundary during the treat box observation');
 assert.ok(outcome.mouthTreats>0,'the cat carried a treat in his mouth');
 assert.ok(outcome.meals>0,'eating a treat raised his fullness');
});
