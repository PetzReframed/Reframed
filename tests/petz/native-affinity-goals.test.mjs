// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): the port's goals for two buddies.
// Their descriptors, registered after the game's own goals and torn down with them; the search passing over a cleared
// one; their Filters (the social wrapper and Pet+810 with Bond With Buddy's range and each model's adult rule, the kind
// and host refusals, Root Together's rooting buddy, half the weight); and their Execute through the goal dispatcher.
// No original file is read: a cat and a dog are stand-ins of CatSprite 5b88c0 and DogSprite 5b92d8, a pig and a bunny
// admitted children of the Pig and Bunny modules.
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {initializeNativeBehaviorRegistryStorage,initializeNativeBehaviorRegistryEntries,clearNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
import {NATIVE_BEHAVIOR_REGISTRY_DATA} from '../../web/petz/native-behavior-registry-data.js';
import {NATIVE_AFFINITY_GOAL_DEFINITIONS,registerNativeAffinityGoals,isNativeAffinityGoalTable,nativeAffinityGoalName,isNativeAffinityChaseRunner,executeNativeRootTogetherTask} from '../../web/petz/native-affinity-goals.js';
import {NATIVE_AFFINITY_GOALS,nativeBehaviorVeto} from '../../web/petz/native-behavior-options.js';
import {NATIVE_DEFAULT_GOAL_LIBRARY_ID} from '../../web/petz/native-goals.js';
import {createNativeGoalCandidateFilters} from '../../web/petz/native-goal-candidate-filters.js';
import {createNativeGoalManagerCandidates,nativeGoalRequestRow} from '../../web/petz/native-goal-manager-candidates.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';

const CAT={address:0x5b88c0},DOG={address:0x5b92d8},PET={address:0x5b7e28};
const breed=async (name,owner={})=>(await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===name),{},owner)).vtable;
const PIG=await breed('Pig.dog'),BUNNY=await breed('Bunny.cat'),HORSE=await breed('Tabby.cat',{container:'Horsez/Mustang.horse'});
const index=name=>NATIVE_AFFINITY_GOALS.findIndex(goal=>goal.name===name);
// A goal's bytes 14..1b as the game's descriptor data has them.
const model=name=>NATIVE_BEHAVIOR_REGISTRY_DATA.goal.find(row=>row.name===name).stores.filter(([at])=>at>=0x14&&at<=0x1b).map(([,,value])=>value);
function registry(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>1};initializeNativeBehaviorRegistryStorage(world);return{heap,world};}

test('each goal is a descriptor of the default library with the port\'s class id and its model\'s bytes; registered again it is found, not added; the teardown frees it',()=>{
 const {heap,world}=registry(),indices=registerNativeAffinityGoals(world);
 assert.deepEqual(indices,[0,1,2,3,4]);assert.equal(world.global66b0c4,5);
 const rows=indices.map(i=>world.global66b0c0[i]);
 assert.deepEqual(rows.map(d=>[isNativeAffinityGoalTable(d.field0),nativeAffinityGoalName(d.field0),d.field4,d.field8,d.fieldc,d.field10,d.field1c.text,d.field20,d.field24,d.field28]),[
  [true,'groomBuddy',null,-1,-1,-1,'groomBuddy',0,NATIVE_DEFAULT_GOAL_LIBRARY_ID,0x7101],[true,'rootTogether',null,-1,-1,-1,'rootTogether',1,NATIVE_DEFAULT_GOAL_LIBRARY_ID,0x7102],
  [true,'playChaseWithBuddy',null,-1,-1,-1,'playChaseWithBuddy',2,NATIVE_DEFAULT_GOAL_LIBRARY_ID,0x7103],[true,'napWithBuddy',null,-1,-1,-1,'napWithBuddy',3,NATIVE_DEFAULT_GOAL_LIBRARY_ID,0x7104],
  [true,'groomWithersWithBuddy',null,-1,-1,-1,'groomWithersWithBuddy',4,NATIVE_DEFAULT_GOAL_LIBRARY_ID,0x7105]]);
 // Bytes 14..1b: Groom Other's for Groom Buddy and Groom Withers With Buddy (a mother with a dependent child may choose it, +19); for Root Together
 // only +16, which AddGoal 51b7c0 reads to keep a goal put aside while it runs, as GoalRooting has it; Run Away Flirt's
 // for Play Chase With Buddy and Sleep Together's for Nap With Buddy. None allows a newborn (+1a) or an infant (+1b).
 const bytes=d=>Array.from({length:8},(_,i)=>d['flag'+(0x14+i).toString(16)]);
 assert.deepEqual(rows.map(bytes),[[1,1,1,0,0,1,0,0],[0,0,1,0,0,0,0,0],[1,0,1,0,0,0,0,0],[0,0,1,0,0,0,0,0],[1,1,1,0,0,1,0,0]]);
 assert.deepEqual([rows[0],rows[2],rows[3],rows[4]].map(bytes),['groomOther','runawayFlirt','sleepTogether','groomOther'].map(model),'the models\' own bytes');
 assert.deepEqual(NATIVE_AFFINITY_GOALS.map(goal=>NATIVE_AFFINITY_GOAL_DEFINITIONS[goal.name].flags),rows.map(bytes));
 assert.deepEqual(NATIVE_AFFINITY_GOALS.map(goal=>NATIVE_AFFINITY_GOAL_DEFINITIONS[goal.name].adultRule),[1,1,0,1,1],'Run Away Flirt\'s adult rule is 0');
 const allocations=heap.diagnostics().heapAllocations;assert.deepEqual(registerNativeAffinityGoals(world),[0,1,2,3,4]);assert.equal(world.global66b0c4,5);assert.equal(heap.diagnostics().heapAllocations,allocations,'found by library and class id');
 clearNativeBehaviorRegistries(world);assert.equal(world.global66b0c4,0);assert.equal(heap.diagnostics().heapAllocations,allocations-5,'every descriptor freed');
});

test('after the game\'s own 107 goals they are entries 107 to 111, before any goal a toy, room or module registers later; the game\'s goals they model keep their numbers',()=>{
 const {world}=registry();initializeNativeBehaviorRegistryEntries(world);
 assert.equal(NATIVE_BEHAVIOR_REGISTRY_DATA.goal.length,107);assert.equal(world.global66b0c4,107);
 assert.deepEqual(registerNativeAffinityGoals(world),[107,108,109,110,111]);assert.equal(world.global66b0c4,112);
 assert.deepEqual([107,108,109,110,111].map(i=>world.global66b0c0[i].field28),[0x7101,0x7102,0x7103,0x7104,0x7105]);assert.deepEqual([107,110,111].map(i=>world.global66b0c0[i].field20),[107,110,111]);
 // Run Away Flirt is 80 and the Chase Flirt it gives the partner 13 (Plan 75, Plan 14), Sleep Together 87 (Plan 81).
 assert.deepEqual([80,13,87].map(i=>world.global66b0c0[i].field28),[20082,20014,20089]);
 // Plan 14's question: is the goal the chased pet runs Play Chase With Buddy? A read of the registry.
 assert.deepEqual([109,110,107,80,13,-1,111,undefined,'109'].map(id=>isNativeAffinityChaseRunner(world,id)),[true,false,false,false,false,false,false,false,false]);
 assert.equal(isNativeAffinityChaseRunner({},109),false,'a world without a registry');
});

// GoalManager::SearchGoals 51c450 with recorded stand-ins for the Filters and willingness (native-behavior-options.test.mjs).
function search(table,goals){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),views=createNativeHeapRecordViews(heap,alloc(0x24));for(const n of[0,4,0x10])views.pointers.add(n);
 const manager=views.record(0,0x24),owner={execution:{field0:table,field3d44:{personality:true}}},head={field0:{address:0x5a76ac}};head.field4=head;head.field8=head;const target={field130:{field4:0},head};
 Object.assign(manager,{field0:{address:0x5bf1ec},field4:alloc(1),field8:0,fieldc:0,field10:owner});
 const events=[],descriptors=goals.map(([classId,weight,draws],i)=>({field0:{address:100+i},field20:i+10,field1c:`goal${i}`,field24:NATIVE_DEFAULT_GOAL_LIBRARY_ID,field28:classId,weight,draws}));
 let seed=12345,drawn=0;const next=()=>{drawn++;seed=(Math.imul(seed,214013)+2531011)|0;return(seed>>>16)&0x7fff;};
 const world={...heap.hostServices,global66acf8:null,global66b0c0:descriptors,global66b0c4:descriptors.length,getNativeGoalManagerCandidatesStackBytes:n=>new Uint8Array(n).fill(165),resolveReferenceLinkHead:value=>value.head,
  invokeNativeGoalCandidateDescriptorVirtual(d,_table,_slot,_actor,_mode,priority,out){let sum=0;for(let i=0;i<d.draws;i++)sum+=next();events.push(['filter',d.field28,sum]);out.value=priority+1;return d.weight;},
  evaluateNativePersonalityGoalWillingness52fcd0:(_personality,token)=>{events.push(['willing',token.field4]);return 100;}};
 const run=()=>{createNativeGoalManagerCandidates(world).enumerate(manager,1,7,target,null);
  return{events,rows:Array.from({length:manager.field8},(_,i)=>{const r=nativeGoalRequestRow(manager.field4,i);return[r.field4,r.field34,r.field38];}),drawn,seed,frames:heap.stackDiagnostics().frames};};
 return{world,run};
}
const GOALS=[[20015,3,2],[20045,50,0],[20042,5,2],[20010,4,1],[20081,6,3]],LATER=[20114,7,1];
test('cleared on its tab, Groom Buddy is passed over before its Filter: the same Filter calls, draws and rows as a registry without it, but for the index of a goal registered after it',()=>{
 const plain=search(CAT,[...GOALS,LATER]).run(),cleared=search(CAT,[...GOALS,[0x7101,9,2],LATER]);cleared.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:[0x7101]});const run=cleared.run();
 const shifted=at=>at===16?15:at;
 assert.deepEqual(run.events.map(([kind,value,...rest])=>[kind,kind==='willing'?shifted(value):value,...rest]),plain.events);assert.deepEqual([run.drawn,run.seed,run.frames],[plain.drawn,plain.seed,0]);
 assert.deepEqual(run.rows.map(([at,...rest])=>[shifted(at),...rest]),plain.rows);
 // Ticked, it is searched like any goal; cleared for another kind, a cat still searches it.
 for(const veto of [null,nativeBehaviorVeto({pigz:[0x7102]})]){const on=search(CAT,[...GOALS,[0x7101,9,2],LATER]);on.world.nativeBehaviorVeto=veto;const result=on.run();
  assert.deepEqual(result.events.filter(e=>e[0]==='filter').map(e=>e[1]),[...GOALS.map(g=>g[0]),0x7101,20114]);assert.equal(result.drawn,plain.drawn+2);}
});
test('cleared on their tabs, Play Chase With Buddy and Nap With Buddy are passed over before their Filters, as any cleared goal',()=>{
 for(const [table,classId,veto] of [[DOG,0x7103,{dogz:[0x7103]}],[BUNNY,0x7104,{bunnyz:[0x7104]}]]){
  const plain=search(table,[...GOALS,LATER]).run(),cleared=search(table,[...GOALS,[classId,9,2],LATER]);cleared.world.nativeBehaviorVeto=nativeBehaviorVeto(veto);const run=cleared.run(),shifted=at=>at===16?15:at;
  assert.deepEqual(run.events.map(([kind,value,...rest])=>[kind,kind==='willing'?shifted(value):value,...rest]),plain.events,String(classId));assert.deepEqual([run.drawn,run.seed],[plain.drawn,plain.seed]);
  const on=search(table,[...GOALS,[classId,9,2],LATER]).run();assert.ok(on.events.some(e=>e[0]==='filter'&&e[1]===classId),'ticked, it is searched');
 }
});

// The social wrapper (native-goal-candidate-filters.js) for one of the goals, with recorded answers for the pets'
// virtuals: Pet+47c (newborn), +480 (infant), +930 (visiting host), +14 (IsCat), +18 (IsDog) and Pet+810, the
// relationship filter.
function filter(name,{pet,peer}){
 // The registration replaces the registry's list, so the index is taken before the list is read.
 const {heap,world}=registry(),at=registerNativeAffinityGoals(world)[index(name)],descriptor=world.global66b0c0[at];
 const bytes=new Uint8Array(40),view=new DataView(bytes.buffer);for(let i=0;i<10;i++)view.setInt32(i*4,0x12340000+i,true);
 const answers={host:new Set(),newborn:false,infant:false,weight:37},events=[];
 Object.assign(world,{nextRandom:()=>assert.fail('the Filter draws nothing of its own'),getNativeGoalCandidateFilterStackBytes:n=>(assert.equal(n,40),bytes.slice()),
  invokeNativeGoalCandidateOwnerVirtual(actor,table,slot,...args){events.push([actor,slot,...args]);
   if(slot===0x47c)return Number(answers.newborn);if(slot===0x480)return Number(answers.infant);if(slot===0x930)return Number(answers.host.has(actor));if(slot===0x14)return Number(table?.address===0x5b88c0);if(slot===0x18)return Number(table?.address===0x5b92d8);if(slot===0x810)return answers.weight;return 0;}});
 const parameters=[1,7,{field0:0},{fieldc:null},{fieldc:peer},{field0:-1},{field0:-1},{field0:-1}],api=createNativeGoalCandidateFilters(world);
 const run=()=>{events.length=0;return api.invoke(descriptor,descriptor.field0,0xc,pet,...parameters);};
 return{heap,descriptor,answers,events,parameters,run,slots:()=>events.map(e=>e[1]),relationship:()=>events.find(e=>e[1]===0x810)};
}
const cat=()=>({execution:{field0:CAT,field4900:-1}}),dog=()=>({execution:{field0:DOG,field4900:-1}}),pig=()=>({execution:{field0:PIG,field4900:-1}}),bunny=()=>({execution:{field0:BUNNY,field4900:-1}}),horse=()=>({execution:{field0:HORSE,field4900:-1}});
const refused=(label,f)=>{assert.equal(f.run(),0,label);assert.equal(f.relationship(),undefined,label);assert.equal(f.parameters[2].field0,0,label);assert.equal(f.heap.stackDiagnostics().frames,0,label);};
test('Groom Buddy\'s Filter: a cat and a buddy cat, Pet+810 with Bond With Buddy\'s range (type 2 at level 0 each way, adult rule 1), half its weight and the priority Pet+810 gives',()=>{
 const pets={pet:cat(),peer:cat()},f=filter('groomBuddy',pets);
 assert.equal(f.run(),18,'37 halved');assert.deepEqual(f.slots(),[0x47c,0x480,0x930,0x930,0x14,0x14,0x810]);
 // Pet+810(goal, owner, the eight parameters, the nine configuration DWORDs, -1), asked of the choosing pet.
 const call=f.relationship();assert.equal(call[0],pets.pet);assert.equal(call[2],f.descriptor.field20);assert.equal(call[3],pets.pet);
 assert.deepEqual(call.slice(4,12),f.parameters);assert.deepEqual(call.slice(12),[0x12340001,0x12340002,2,0,0x12340005,0x12340006,2,0,1,-1]);
 assert.equal(f.parameters[2].field0,0,'Groom Buddy keeps the priority Pet+810 gives');assert.equal(f.heap.stackDiagnostics().frames,0);
 for(const [weight,result] of [[75,37],[1,0],[0,0]]){f.answers.weight=weight;assert.equal(f.run(),result,String(weight));}
 // A mother with a dependent child may choose it, as Groom Other.
 const mother=cat();mother.execution.field4900=3;assert.equal(filter('groomBuddy',{pet:mother,peer:cat()}).run(),18);
});
test('Groom Buddy\'s Filter refuses, before Pet+810 and without a draw: no partner, itself, an unknown sprite, a host, a dog or a pig, a newborn or an infant',()=>{
 refused('no partner',filter('groomBuddy',{pet:cat(),peer:null}));
 const self=cat();refused('itself',filter('groomBuddy',{pet:self,peer:self}));
 refused('unknown sprite',filter('groomBuddy',{pet:cat(),peer:{execution:{field0:{address:0x9999}}}}));
 for(const who of ['pet','peer']){const pets={pet:cat(),peer:cat()},f=filter('groomBuddy',pets);f.answers.host.add(pets[who]);refused('a visiting host as '+who,f);}
 for(const other of [dog(),pig()]){refused('partner '+(other.execution.field0===DOG?'dog':'pig'),filter('groomBuddy',{pet:cat(),peer:other}));refused('a '+(other.execution.field0===DOG?'dog':'pig')+' choosing',filter('groomBuddy',{pet:other,peer:cat()}));}
 for(const age of ['newborn','infant']){const f=filter('groomBuddy',{pet:cat(),peer:cat()});f.answers[age]=true;refused(age,f);}
});
test('Root Together\'s Filter: a pig whose buddy pig is rooting, by the Pig module\'s GoalRooting or by this goal; priority 75 and half the weight; any other buddy is refused',()=>{
 const ROOTING=41,rooting=(current,{table={address:0x5bf1ec}}={})=>{const buddy=pig();Object.assign(buddy.execution,{field4be8:ROOTING,field3d50:{field0:table,field14:current===undefined?[]:[{field4:current}]}});return buddy;};
 const f=filter('rootTogether',{pet:pig(),peer:rooting(ROOTING)});
 assert.equal(f.run(),18);assert.equal(f.parameters[2].field0,75);assert.deepEqual(f.relationship().slice(12),[0x12340001,0x12340002,2,0,0x12340005,0x12340006,2,0,1,-1]);
 assert.deepEqual(f.slots(),[0x47c,0x480,0x930,0x930,0x810],'a pig is known by its module: no IsCat asked');
 const joining=filter('rootTogether',{pet:pig(),peer:null});joining.parameters[4].fieldc=rooting(joining.descriptor.field20);assert.equal(joining.run(),18,'a buddy that roots beside another');
 const none=filter('rootTogether',{pet:pig(),peer:rooting(ROOTING)});none.answers.weight=0;assert.equal(none.run(),0);assert.equal(none.parameters[2].field0,0,'no priority without a weight');
 refused('another goal',filter('rootTogether',{pet:pig(),peer:rooting(5)}));refused('no goal',filter('rootTogether',{pet:pig(),peer:rooting(undefined)}));refused('goal -1',filter('rootTogether',{pet:pig(),peer:rooting(-1)}));
 refused('no GoalManager',filter('rootTogether',{pet:pig(),peer:rooting(ROOTING,{table:{address:0x1234}})}));
 refused('a cat buddy',filter('rootTogether',{pet:pig(),peer:{execution:{...cat().execution,field4be8:ROOTING,field3d50:{field0:{address:0x5bf1ec},field14:[{field4:ROOTING}]}}}}));
 refused('a cat choosing',filter('rootTogether',{pet:cat(),peer:rooting(ROOTING)}));
 const mother=pig();mother.execution.field4900=3;refused('a pig with a dependent child',filter('rootTogether',{pet:mother,peer:rooting(ROOTING)}));
});
test('Play Chase With Buddy\'s Filter: two dogs by IsDog, Pet+810 with the buddy range and Run Away Flirt\'s adult rule 0, half its weight and Pet+810\'s priority; a cat, a pig, a host, the young and a dog with a dependent child are refused before Pet+810',()=>{
 const pets={pet:dog(),peer:dog()},f=filter('playChaseWithBuddy',pets);
 assert.equal(f.run(),18,'37 halved');assert.deepEqual(f.slots(),[0x47c,0x480,0x930,0x930,0x18,0x18,0x810],'IsDog of both pets');
 const call=f.relationship();assert.equal(call[2],f.descriptor.field20);assert.deepEqual(call.slice(12),[0x12340001,0x12340002,2,0,0x12340005,0x12340006,2,0,0,-1],'type 2 at level 0 each way, adult rule 0');
 assert.equal(f.parameters[2].field0,0,'the priority Pet+810 gives (98)');
 for(const other of [cat(),pig()]){const kind=other.execution.field0===CAT?'cat':'pig';refused('a '+kind+' partner',filter('playChaseWithBuddy',{pet:dog(),peer:other}));refused('a '+kind+' choosing',filter('playChaseWithBuddy',{pet:other,peer:dog()}));}
 for(const who of ['pet','peer']){const pets={pet:dog(),peer:dog()},f=filter('playChaseWithBuddy',pets);f.answers.host.add(pets[who]);refused('a visiting host as '+who,f);}
 for(const age of ['newborn','infant']){const f=filter('playChaseWithBuddy',{pet:dog(),peer:dog()});f.answers[age]=true;refused(age,f);}
 const parent=dog();parent.execution.field4900=3;refused('a dog with a dependent child (Run Away Flirt\'s +19 is 0)',filter('playChaseWithBuddy',{pet:parent,peer:dog()}));
});
test('Nap With Buddy\'s Filter: two bunnies of the Bunny module, Pet+810 with the buddy range and Sleep Together\'s adult rule 1, half its weight; a cat, a pig, a host and a bunny with a dependent child are refused',()=>{
 const f=filter('napWithBuddy',{pet:bunny(),peer:bunny()});
 assert.equal(f.run(),18);assert.deepEqual(f.slots(),[0x47c,0x480,0x930,0x930,0x810],'a bunny is known by its module: no IsCat asked');
 assert.deepEqual(f.relationship().slice(12),[0x12340001,0x12340002,2,0,0x12340005,0x12340006,2,0,1,-1]);assert.equal(f.parameters[2].field0,0);
 for(const other of [cat(),pig()]){const kind=other.execution.field0===CAT?'cat':'pig';refused('a '+kind+' partner',filter('napWithBuddy',{pet:bunny(),peer:other}));refused('a '+kind+' choosing',filter('napWithBuddy',{pet:other,peer:bunny()}));}
 for(const who of ['pet','peer']){const pets={pet:bunny(),peer:bunny()},f=filter('napWithBuddy',pets);f.answers.host.add(pets[who]);refused('a visiting host as '+who,f);}
 const mother=bunny();mother.execution.field4900=3;refused('a bunny with a dependent child (Sleep Together\'s +19 is 0)',filter('napWithBuddy',{pet:mother,peer:bunny()}));
});

test('Groom Withers With Buddy\'s Filter and Execute: two horses of a Horsez breed table, Pet+810 with buddy range and adult rule 1, half its weight, and Groom Other\'s Execute 341/342',()=>{
 const f=filter('groomWithersWithBuddy',{pet:horse(),peer:horse()});
 assert.equal(f.run(),18);assert.deepEqual(f.slots(),[0x47c,0x480,0x930,0x930,0x810],'a horse is known by its breed table: no IsCat asked');
 assert.deepEqual(f.relationship().slice(12),[0x12340001,0x12340002,2,0,0x12340005,0x12340006,2,0,1,-1]);assert.equal(f.parameters[2].field0,0);
 for(const other of [cat(),dog(),pig(),bunny()]){refused('non-horse partner',filter('groomWithersWithBuddy',{pet:horse(),peer:other}));refused('non-horse choosing',filter('groomWithersWithBuddy',{pet:other,peer:horse()}));}
 const {world:registered}=registry();registerNativeAffinityGoals(registered);
 const goals={field0:[0,1,2,3,4].map(i=>registered.global66b0c0[i]),field4:5},events=[],owner={execution:{field0:PET,field3d50:{}}};
 const api=createNativePetGoalDispatch({getNativeGoalRegistry:()=>goals,invokeNativeGroomOtherVirtual:(actor,_table,slot,...args)=>events.push(['groom',actor,slot,...args])});
 const token={field34:0};api.dispatchGoal(owner,index('groomWithersWithBuddy'),token);
 assert.equal(token.flag139,1);assert.deepEqual(events,[['groom',owner,0x804,token,341,342,-2]]);
});

test('Root Together\'s Execute: Plan 34 to the buddy at the pig\'s width, then the Pig module\'s rooting plan as GoalRooting starts it, then done',()=>{
 const events=[],empty={},reference={fieldc:empty},pig={execution:{field0:PET,field3e04:44,field4bdc:91,field3d50:{}}},token={field34:0,field3c:0,field40:{field18:reference}};
 const services={ownerVirtual:(...args)=>events.push(['owner',...args]),*managerVirtualTask(...args){events.push(['manager',...args]);},assign:(...args)=>events.push(['assign',...args]),empty:()=>empty};
 const run=()=>{const task=executeNativeRootTogetherTask(pig,token,services);while(!task.next().done);};
 run();assert.deepEqual([token.flag138,token.field44,token.field68,token.field6c,token.field70],[1,34,0,44,-1]);assert.deepEqual(events,[]);
 token.field34=3;run();assert.deepEqual([token.field34,token.field3c],[0,1]);assert.deepEqual(events,[['manager',pig,0x14]]);
 events.length=0;run();assert.deepEqual([token.field44,token.field68,token.field6c,token.field70],[91,1,0,0]);assert.deepEqual(events,[['owner',pig,PET,0x3a0,5,666],['assign',reference,empty]]);
 events.length=0;token.field34=3;run();assert.equal(token.field34,5);assert.deepEqual(events,[],'rooted: done');
 for(const status of [1,2,5]){token.field34=status;run();assert.equal(token.field34,status);}token.field34=4;run();assert.equal(token.field34,5);assert.deepEqual(events,[]);
});
test('the dispatcher runs each goal\'s own Execute: Root Together through the pig\'s virtuals, Groom Buddy as Groom Other\'s Execute with the paired actions 341 and 342',()=>{
 const {world:registered}=registry();registerNativeAffinityGoals(registered);
 const goals={field0:[registered.global66b0c0[0],registered.global66b0c0[1],{field0:{address:0x5be4e8}}],field4:3},events=[],empty={},reference={fieldc:empty};
 const owner={execution:{field0:PET,field3e04:44,field4bdc:91,field3d50:{}}};
 const api=createNativePetGoalDispatch({getNativeGoalRegistry:()=>goals,getNativeCurrentPet:()=>empty,callNativePetManagerVirtual:(_manager,...args)=>events.push(['manager',...args]),
  callNativePetGoalOwnerVirtual:(_owner,...args)=>events.push(['owner',...args]),invokeNativeGroomOtherVirtual:(actor,_table,slot,...args)=>events.push(['groom',actor,slot,...args])});
 const token={field34:0,field3c:0,field40:{field18:reference}};
 api.dispatchGoal(owner,index('rootTogether'),token);assert.deepEqual([token.field44,token.field6c],[34,44]);
 token.field34=3;api.dispatchGoal(owner,index('rootTogether'),token);assert.deepEqual(events,[['manager',0x14]]);
 events.length=0;api.dispatchGoal(owner,index('rootTogether'),token);assert.deepEqual([token.field44,token.field68],[91,1]);assert.deepEqual(events,[['owner',0x3a0,5,666]]);assert.equal(reference.fieldc,empty);
 for(const id of [index('groomBuddy'),2]){events.length=0;const groom={field34:0};api.dispatchGoal(owner,id,groom);assert.equal(groom.flag139,1);assert.deepEqual(events,[['groom',owner,0x804,groom,341,342,-2]],String(id));}
});
test('the dispatcher runs Play Chase With Buddy as Run Away Flirt\'s Execute with its own index, and Nap With Buddy as Sleep Together\'s',()=>{
 const {world:registered}=registry();registerNativeAffinityGoals(registered);
 const goals={field0:[0,1,2,3].map(i=>registered.global66b0c0[i]),field4:4},chase=index('playChaseWithBuddy');assert.equal(goals.field0[chase].field20,chase);
 const owner={execution:{field0:PET,field3d50:{}}},current={field4:-1,field28:1},buddy={execution:{field3d50:{field0:{address:0x5bf1ec},field14:[current]}}};
 // Run Away Flirt's Execute reads the buddy's current goal (its manager +c, slot 0) and nothing else.
 const api=createNativePetGoalDispatch({getNativeGoalRegistry:()=>goals,invokeNativeRunawayFlirtManagerVirtual:(actor,manager,_table,slot)=>{assert.equal(actor,owner);assert.equal(manager,buddy.execution.field3d50);assert.equal(slot,0xc);return manager.field14[0];}});
 // Plan 75 in the role the search gave (1 on a nearby pet): a buddy running this same goal in the same role makes it take
 // the other; a buddy running Run Away Flirt (80) or another goal does not.
 for(const [goal,role,want] of [[chase,1,0],[chase,0,1],[80,1,1],[13,1,1]]){
  Object.assign(current,{field4:goal,field28:role});const token={field34:0,field28:1,field24:buddy};api.dispatchGoal(owner,chase,token);
  assert.deepEqual([token.flag139,token.flag138,token.field44,token.field28,token.field68],[1,1,75,want,want],`${goal} ${role}`);
 }
 for(const status of [3,4]){const done={field34:status,field24:buddy};api.dispatchGoal(owner,chase,done);assert.equal(done.field34,5);}
 // Plan 81 with the goal's role and mode, as Sleep Together's Execute 54bab0; 3 and 4 end it.
 const nap={field34:0,field28:1,field2c:-1};api.dispatchGoal(owner,index('napWithBuddy'),nap);
 assert.deepEqual([nap.flag139,nap.flag138,nap.field44,nap.field68,nap.field6c],[0,1,81,1,-1]);
 for(const status of [3,4]){const done={field34:status};api.dispatchGoal(owner,index('napWithBuddy'),done);assert.equal(done.field34,5);}
 const running={field34:1};api.dispatchGoal(owner,index('napWithBuddy'),running);assert.equal(running.field34,1);
});
