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

// Production's automatic-stack name lists; each provider takes its size as the last argument.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));

// Food-bowl observation: a real Red Cat Food Bowl is placed in the Family Room
// through Host::InitFillToyz and the built test male cat is made hungry through
// his fullness trait (row 1) only. Ordinary updates then decide what he does.
// Regression for the completion-plan bowl TODO: BounceDock's aligned prediction
// (57e0f0) must suppress the automatic transition (Pet +bc = 480a60) so the
// eat dock is predicted in frame 2431, not a walk frame; he then enters State 37
// and bites. PETZ_BOWL_X/PETZ_BOWL_Y move the drop point.
// The default (540,400) is clear of the Case; x=320 overlaps the Case's rect,
// whose obstruction alone keeps the bowl cycling. y=340 rests it on the back floor line.
const updates=Number(process.env.PETZ_BOWL_UPDATES??700),stepMs=Number(process.env.PETZ_BOWL_STEP_MS??100);
const ansi=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)).concat(0));
export async function observeBowlEating(context,{fullness=5,bowlName='Red Cat Food Bowl',modules=/Bowl|Leftovers/,consumable=false,updates:limit=updates,bowlPoint={field0:Number(process.env.PETZ_BOWL_X??540),field4:Number(process.env.PETZ_BOWL_Y??400)}}={}){let outcome=null;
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
  for(const module of toys.modules.filter(m=>modules.test(m.container))){const path='\\Resource\\'+module.container.replaceAll('/','\\'),owned=libraries.clone(createBorrowedNativeResourceLibrary([module]));factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,owned);}
  const bowl=createNativeHostToyInitialization(world).initialize(area,ansi(bowlName),0,bowlPoint);assert.ok(bowl,'bowl constructed in the Family Room');
  const traits=nativePetzInfoTraits(pet.execution.field4b64.field9b0.field0);traits[1].field4=fullness;
  const transitions=[];let lastKey='';const s=pet.execution,b=bowl.execution,trace=[],seen=new Map(),events=[];
  const goal=()=>{const g=s.field3d50?.field14?.[0];return g?{goal:g.field4,plan:g.field44,phase:g.field40?.field38}:null;};
  const point=()=>[b.field140,b.field144];let last=point(),moves=0,eatEntries=0,movesBeforeEating=0,walkUpMoves=0,eatGoalShoves=0,orderShoves=0,drinkEntries=0,eatEnds=new Map(),mouthHolds=0,wasEating=false;
  const update=createNativeWorldUpdate(shell,world);let failure=null,ticks=0;
  // The sprites the original's resting-toy rule would release the bowl for (AlpoSprite::DoDefaultPhysics 4aa17d..,
  // 4ab363..): before the bowl in the Area's list, over its rectangle and more than 10 pixels below its bottom.
  // A sprite earlier in the list has moved already when the bowl's physics runs, so its rectangle before the
  // update or after it counts (one freed during the update has only the first).
  const releases=[],live=a=>{try{heap.bytes(a);return true;}catch{return false;}},box=e=>[e.field140,e.field144,e.field148,e.field14c],behind=()=>{const here=world.global66a820,list=here.field110,at=[...Array(here.field114).keys()].find(i=>heap.readPointer(list,i*4)===bowl)??-1,rows=[];
   for(let i=0;i<at;i++){const other=heap.readPointer(list,i*4);rows.push({other,was:box(other.execution)});}return{bowl:box(b),rows};};
  const under=({bowl:[left,top,right,bottom],rows})=>[...new Set(rows.filter(({other,was})=>[was,...(live(other)?[box(other.execution)]:[])].some(r=>r[0]<right&&r[1]<bottom&&r[2]>left&&r[3]>top&&r[3]>bottom+10)).map(({other})=>other===pet?'pet':'other'))].sort().join('+')||'none';
  // Bowls keep their amount (mugs their drunk flag) at 3c6c; the Cheese has none.
  const amount=()=>consumable?null:b.field3c6c,amount0=amount();
  // A consumable target (the Cheese) is freed once eaten; the run stops there.
  const alive=()=>{try{heap.bytes(bowl);return true;}catch{return false;}};let eatenAt=null;
  try{for(;ticks<limit;ticks++){
   const resting=alive()&&b.field3c10!==3?{sprites:behind(),order:s.field3b7c?.fieldc===bowl}:null;
   await (async()=>{const task=update.updateTask();let step=task.next();while(!step.done)step=task.next(true);})();elapsed+=stepMs;
   if(consumable&&!alive()){eatenAt=ticks;break;}
   const g=goal(),state=s.field3d04,key=`${g?.goal}/${g?.plan}/${state}`;seen.set(key,(seen.get(key)??0)+1);
   if(resting&&g?.goal===23&&b.field3c10===3)releases.push({t:ticks,by:under(resting.sprites),order:resting.order});
   const p=point();if(p[0]!==last[0]||p[1]!==last[1]){moves++;if(eatEntries===0){movesBeforeEating++;if(g?.goal===23)walkUpMoves++;}if(g?.goal===23&&b.field3c10===3){eatGoalShoves++;if(s.field3b7c?.fieldc===bowl)orderShoves++;}if(g?.goal===23&&events.length<80)events.push({t:ticks,bottom:b.field14c,target:s.field3dd4===bowl,mode:b.field3c10,move:[last,p],pet:[s.field140,s.field144,s.field148,s.field14c,s.field3c84,s.field3c88,s.field3b8c],order:[s.field3b94,b.field3b94],goal:g,state,held:s.field330c===bowl});last=p;}
   if(s.field330c===bowl)mouthHolds++;
   {const k=`${g?.goal}/${g?.phase}/${state}`;if(k!==lastKey&&transitions.length<160){transitions.push(`${ticks}:${k}:${g?.goal===23?[s.field140,s.field14c,(g.field40?.field3c)]:''}`);lastKey=k;}}const eating=state===37;if(eating&&!wasEating){eatEntries++;if(s.field4b30===0x19d)drinkEntries++;}if(!eating&&wasEating){const k=`${g?.goal}/${g?.plan}/${g?.phase}`;eatEnds.set(k,(eatEnds.get(k)??0)+1);}wasEating=eating;
   if(ticks%250===0)trace.push(`${ticks}:${key}:${amount()}`);
  }}catch(error){failure=error;}
  const present=alive();
  outcome={ticks,failure:failure?String(failure.message).slice(0,300):null,eatenAt,bites:present&&!consumable?amount0-amount():null,amount:present?amount():null,fullness:traits[1].field4,moves,movesBeforeEating,walkUpMoves,eatGoalShoves,orderShoves,releases,mouthHolds,eatEntries,drinkEntries,eatEnds:[...eatEnds]};
  context.diagnostic(JSON.stringify(outcome));{const sh=world.getShlGlobals?.()??shell,r=sh.field2ac;context.diagnostic('screen '+JSON.stringify({rect:[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom],bannerHelp:sh.flag3f1,bowl:present?[b.field140,b.field144,b.field148,b.field14c]:null}));}context.diagnostic('transitions '+transitions.join(' '));context.diagnostic('trace '+trace.join(' '));
  context.diagnostic('goal/plan/state '+JSON.stringify([...seen].sort((a,b)=>b[1]-a[1]).slice(0,30)));
  context.diagnostic('bowl moves '+JSON.stringify(events.slice(0,80)));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');assert.equal(intent.relativePath,`\\Adopted Petz\\${BUILT_PETS.maleCat.name}.pet`);},primaryRetired:!live(pet)};
 }});
 return outcome;
}
// The built test male cat. During its eating goal the bowl is still released (Alpo state 3) by the original's rule
// for a resting toy, which Plan 24's fix leaves as it is (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md): by the room's other cat, standing over the
// bowl when it comes back from the eating cat's mouth (CharacterSprite::DetachSprites 4b6ee0 appends it to the Area's
// list and orders it against the eating cat alone) or crossing it. The eating cat walking up across it with no order
// set (Host::FixZOrder 4c1ce0 keeps the order of a pair that overlaps) is covered by the fix: Plan 24 marks him for
// re-sorting on every update of the walk (before it, he shoved the bowl once in this run, at update 454).
test('a hungry built test male cat with a real food bowl in the Family Room',async context=>{
 const outcome=await observeBowlEating(context);if(outcome===null)return;
 assert.equal(outcome.failure,null,'no native boundary during the bowl observation');
 if(process.env.PETZ_BOWL_X===undefined&&process.env.PETZ_BOWL_Y===undefined&&updates>=700){
  assert.ok(outcome.eatEntries>=1,'the docked cat enters State 37');
  assert.ok(outcome.bites>=1,'the cat takes bites from the bowl');
  // Bug fix (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md): the original keeps Plan 24's behind-the-bowl order
  // while the cat walks up in front of the bowl, so it shoves the bowl (136
  // moves in this run before the fix). The walk up is goal 23 until the first
  // State 37. Before he is hungry the cat may run across the bowl, and a moving
  // pet kicks every GetAllToys (4b6530) toy under it except its own target
  // (528c30, SetVelocity +298); those moves are not this bug.
  assert.equal(outcome.walkUpMoves,0,'the bowl is not shoved while the cat walks up');
  assert.equal(outcome.orderShoves,0,'no obstruction shove (Alpo state 3) while the bowl order is set');
  assert.deepEqual(outcome.releases.filter(r=>r.by==='none'||r.order),[],'each release during the eating goal is the resting-toy rule, with no bowl order set');
  assert.deepEqual(outcome.releases.filter(r=>r.by.split('+').includes('pet')),[],'the eating cat does not shove his own bowl');
 }
});
// Opt-in (3,000 updates): only a White Water Bowl, and an empty fullness trait.
// The automatic food search leaves water out (FindSomethingToEat 4fef80 asks for
// adjective 7 other than 14), so goal23 takes the bowl only from a goal search
// that carries it, at priority 75 (GoalEat::Filter 53c477..53c597). The built cat
// first investigates the bowl (goal 47, updates 1137 to 1766); goal23 is queued
// at 1767 behind goals of priority 98 and 99 and runs from 2490. He then docks
// through the same aligned BounceDock prediction and drinks at 2547 (State 37
// with action 0x19d). A run of 2,000 updates ends before that.
test('a hungry saved test male cat drinks from a real water bowl',async context=>{
 if(process.env.PETZ_BOWL_DRINK!=='1'){context.skip('Set PETZ_BOWL_DRINK=1 for the long drinking observation');return;}
 const outcome=await observeBowlEating(context,{fullness:0,bowlName:'White Water Bowl',updates:Number(process.env.PETZ_BOWL_DRINK_UPDATES??3000)});if(outcome===null)return;
 assert.equal(outcome.failure,null,'no native boundary during the drinking observation');
 assert.ok(outcome.drinkEntries>=1,'the docked cat drinks from the water bowl');
 // Bug fix (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md): no shove while he holds Plan 24's bowl order. Other
 // shoves in this long run come from the Case after he carries the bowl into its
 // area, and from the scene sort keeping an overlapping pair in its old order.
 assert.equal(outcome.orderShoves,0,'no obstruction shove (Alpo state 3) while the bowl order is set');
 assert.equal(outcome.amount,100,'water bowls never empty');
});
// Opt-in: a Hearts Mug is the only food. The mug is no Sprite_Bowl, so the
// automatic food search (Pet +4e0, adjective 7 != 14) offers it to goal23;
// State 37 casts it to its SpriteDrinkable subobject and drinks (0x19d). The
// first DoDrink empties it (3c6c = 1); IsMoreToDrink then ends the sip.
test('a hungry saved test male cat drinks from a real Hearts Mug',async context=>{
 if(process.env.PETZ_MUG_DRINK!=='1'){context.skip('Set PETZ_MUG_DRINK=1 for the mug drinking observation');return;}
 const outcome=await observeBowlEating(context,{fullness:0,bowlName:process.env.PETZ_MUG_NAME??'Hearts Mug',modules:/Mug/,updates:Number(process.env.PETZ_MUG_UPDATES??1000)});if(outcome===null)return;
 assert.equal(outcome.failure,null,'no native boundary during the mug observation');
 assert.ok(outcome.drinkEntries>=1,'the docked cat drinks from the mug');
 assert.equal(outcome.amount,1,'the first sip empties the mug');
});
// Opt-in: the Cheese is the only food. A hungry cat takes goal 23 for it, but
// the saved test male cat does not like it (+4dc) and snubs it (Plan 86)
// through 3,000 updates. The run would stop when an eaten cheese is freed.
test('a hungry saved test male cat with a real Cheese',async context=>{
 if(process.env.PETZ_CHEESE_EAT!=='1'){context.skip('Set PETZ_CHEESE_EAT=1 for the cheese observation');return;}
 const outcome=await observeBowlEating(context,{fullness:0,bowlName:'Cheese',modules:/Cheese/,consumable:true,updates:Number(process.env.PETZ_CHEESE_UPDATES??1000)});if(outcome===null)return;
 assert.equal(outcome.failure,null,'no native boundary during the cheese observation');
});
