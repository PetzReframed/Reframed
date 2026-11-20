import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallKind,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeToyPlush} from '../../web/petz/native-toy-plush.js';
import {createNativePlushBehavior,nativePlushBehaviorTables,isNativePlushBehaviorTable,nativePlushScript} from '../../web/petz/native-plush-behavior.js';
import {initializeNativeBehaviorRegistries,clearNativeBehaviorRegistries,getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry} from '../../web/petz/native-behavior-registry.js';
import {isNativeToyClassOverride} from '../../web/petz/native-toy-class-overrides.js';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeToySpawn} from '../../web/petz/native-toy-spawn.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';

const LAYOUTS={'Catz Plush':[0x3cb4,0x3ca8,0x3c70],'Dogz Plush':[0x3cac,0x3ca0,0x3c6c],'Parrot Plush':[0x3cac,0x3ca0,0x3c6c]};
const rand=percent=>percent*4; // (rand>>2)%100 === percent
const key=o=>`field${o.toString(16)}`;
// A heap-backed world with one plush toy; +18c reads adjectives from +3ac4 for every actor.
function fixture(name,{draws=[]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),queue=[...draws],events=[];
 const heads=new Map(),head=t=>{if(!heads.has(t)){const h={};h.field4=h;h.field8=h;heads.set(t,h);}return heads.get(t);};
 const world={...heap.hostServices,global66acf8:{tag:'empty',field130:{field4:0}},resolveReferenceLinkHead:head,nextRandom:()=>{if(!queue.length)throw Error('unexpected rand');return queue.shift();},
  invokeNativePetCandidateActorVirtual:(actor,table,slot,index)=>{assert.equal(slot,0x18c);return actor.execution[key(0x3ac4+index*4)];},
  notifyNativeToyEvent4cefd0:(...args)=>events.push(['notify',...args.map(x=>x===toy?'toy':x?.tag??x)]),
  selectNativeToyFilmstrip4351a0:(film,group)=>events.push(['group',group])};
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name}.toy`);
 const toy=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(LAYOUTS[name][0]),'plush',module);
 const sprite=(adjectives,rect=[0,0,100,100])=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x3c6c),'alpo'),s=a.execution;s.field0={address:0x7777};for(const [i,v] of Object.entries(adjectives))s[key(0x3ac4+i*4)]=v;[s.field140,s.field144,s.field148,s.field14c]=rect;return a;};
 const returns={};
 const virtual=(actor,table,slot,...args)=>{
  if(slot===0x28){const s=actor.execution;return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};}
  if(slot===0x190){actor.execution[key(0x3ac4+args[0]*4)]=args[1];return;}
  events.push([slot,...args.filter(x=>typeof x!=='object'||x===null)]);
  return typeof returns[slot]==='function'?returns[slot](...args):returns[slot];
 };
 [toy.execution.field140,toy.execution.field144,toy.execution.field148,toy.execution.field14c]=[10,10,50,50];
 return{heap,world,toy,s:toy.execution,events,queue,returns,sprite,virtual,plush:createNativeToyPlush(world,virtual),module};
}
// The current area: a Host whose +110/+114 hold the scanned children.
function area(f,children){const raw=f.heap.hostServices.allocateNativePetConstruction(Math.max(4,children.length*4));children.forEach((c,i)=>f.heap.writePointer(raw,i*4,c));f.world.global66a820={field110:raw,field114:children.length,flag109:0};
 f.world.invokeNativeSceneCandidateActorVirtual=(actor,table,slot)=>slot===0x68?0:slot===0x10?Number(actor.execution.flagPet??0):slot===0x1c?Number(actor.execution.flagMouse??0):0;}

test('GetSprite: Catz at 0x3cb4 with its head at +3ca8, Dogz and Parrot four bytes lower; counters 0 and sound -1',()=>{
 for(const [name,[size,head,tail]] of Object.entries(LAYOUTS)){
  const {heap,toy,s,module}=fixture(name);
  assert.equal(heap.bytes(toy).length,size,name);assert.equal(nativeAdoptionBallKind(s.field0),'plush',name);
  assert.equal(nativeAdoptionBallHeadOffset(s.field0),head,name);assert.equal(s[key(head)].field0.module,module,name);
  assert.deepEqual([s[key(tail)],s[key(tail+4)],s[key(tail+8)]],[0,0,-1],name);
  assert.equal(s.field366c,5,name);
  for(const slot of [0x19c,0x1ec,0x274,0x2a8,0x2e4])assert.ok(isNativeToyClassOverride(s.field0,slot),name);
 }
});

test('+2e4 writes the property rows, clears the patch stamps and registers the module plan, Catz state and goal once',()=>{
 for(const name of Object.keys(LAYOUTS)){
  const draws=Array.from({length:8},(_,i)=>(i+1)*4*7),f=fixture(name,{draws:[0,...draws,...draws]}),{world,toy,s}=f;
  world.getRawMemoryLibrary=library=>({library});world.deleteRawMemoryLibrary=()=>{};initializeNativeBehaviorRegistries(world); // PlanSwitchSprite draws once
  // 12b0's frame: Catz saves three registers, Dogz and Parrot four (EBX too).
  const frames=[],reserve=f.heap.registerStackStorage;f.heap.registerStackStorage=raw=>{frames.push(raw.length);return reserve.call(f.heap,raw);};
  s.field4={tag:'library'};f.plush.properties(toy,1,0);f.heap.registerStackStorage=reserve;
  assert.ok(frames.includes(name==='Catz Plush'?0x50:0x54),name);assert.ok(!frames.includes(name==='Catz Plush'?0x54:0x50),name);
  const two={'Catz Plush':38,'Dogz Plush':39,'Parrot Plush':71}[name];
  assert.deepEqual([2,6,7].map(i=>s[key(0x3ac4+i*4)]),[two,{'Catz Plush':8,'Dogz Plush':9,'Parrot Plush':5}[name],10],name);
  assert.equal(s[key(0x3ac4+10*4)],(draws[2]>>2)%5+28,name);
  const goals=getNativeGoalRegistry(world),plans=getNativePlanRegistry(world),states=getNativeActionRegistry(world),tables=nativePlushBehaviorTables(s.field0.module);
  const goal=goals.field0[goals.field4-1],plan=plans.field0[s.field3c68];
  assert.equal(goal.field0,tables.goal);assert.equal(plan.field0,tables.plan);assert.ok(isNativePlushBehaviorTable(goal.field0));
  assert.equal(goal.field28,{'Catz Plush':0x4e8f,'Dogz Plush':0x4e90,'Parrot Plush':0x4e95}[name]);assert.equal(goal.field18,1);assert.equal(plan.field14,{'Catz Plush':0x6e,'Dogz Plush':0x6f,'Parrot Plush':0x72}[name]);
  if(name==='Catz Plush'){assert.equal(states.field0[s.field3c6c].field0,tables.state);assert.equal(states.field0[s.field3c6c].field10,0x61fe);}
  else assert.equal(tables.state,undefined);
  // A second plush of the same module finds the same descriptors.
  const counts=[goals.field4,plans.field4,states.field4],planIndex=s.field3c68;f.plush.properties(toy,1,0);
  assert.deepEqual([goals.field4,plans.field4,states.field4],counts,name);assert.equal(s.field3c68,planIndex,name);
  clearNativeBehaviorRegistries(world);assert.equal(goals.field4,0);
 }
});

test('Host +8: a countdown, then 14 matching scans before the sound, the countdown and event 13; a miss plays the parting sound',()=>{
 const f=fixture('Catz Plush'),{toy,s,events}=f,runs=[];
 const box=f.sprite({0:6,2:5,7:2},[0,0,20,20]);area(f,[f.sprite({0:6,2:6},[200,200,300,300]),box]);
 s.field3c74=2;f.plush.runUpdate(toy,a=>runs.push(a));assert.equal(s.field3c74,1);assert.equal(runs.length,1);
 s.field3c74=0;for(let i=0;i<14;i++)f.plush.runUpdate(toy,()=>{});assert.equal(s.field3c70,14);assert.equal(events.length,0);
 f.plush.runUpdate(toy,()=>{});assert.deepEqual(events,[[0x2a4,2,0,100,0,0],['notify',13,'toy','empty',0]]);
 assert.deepEqual([s.field3c78,s.field3c74],[2,35]);
 events.length=0;s.field3c74=0;box.execution.field140=500;box.execution.field148=600;f.plush.runUpdate(toy,()=>{});
 assert.deepEqual(events,[[0x2a4,4,0,100,0,0]]);assert.deepEqual([s.field3c70,s.field3c78],[0,-1]);
 // A mouse (adjective 0 with +1c) is sound 0 and parts with sound 1; Dogz reads adjective 2 only.
 const mouse=f.sprite({0:0},[0,0,20,20]);mouse.execution.flagMouse=1;area(f,[mouse]);assert.equal(f.plush.classify('cat',mouse),0);
 const dog=fixture('Dogz Plush');area(dog,[]);assert.deepEqual([dog.plush.classify('dog',dog.sprite({0:0,2:4})),dog.plush.classify('dog',dog.sprite({2:6})),dog.plush.classify('cat',dog.sprite({0:1,2:6}))],[0,5,-1]);
});

test('Parrot Host +8: a sticky 10% flag, any adjective 2 of 5, 6 or 63; random sound and group; the count is never reset',()=>{
 // +2b8 is the imported percentChance 420b90: one rand per roll (rand(50) misses the 10%).
 const f=fixture('Parrot Plush',{draws:[rand(50),rand(1),rand(7)]}),{toy,s,events}=f;
 area(f,[f.sprite({0:0,2:63},[0,0,20,20])]);s.field3c6c=14;
 f.plush.runUpdate(toy,()=>{});
 assert.deepEqual(events,[['group','DroppedA'],[0x2a4,1,0,100,0,0],['notify',13,'toy','empty',0]]);assert.equal(s.field3c70,50);
 events.length=0;s.field3c70=0;area(f,[]);f.plush.runUpdate(toy,()=>{});assert.deepEqual(events,[]);assert.equal(s.field3c6c,14);
});

test('+2a8 and +274: the 20% plush sound with its countdown, then PlayFoleySound; used pushes a group then foley 1',()=>{
 const f=fixture('Dogz Plush',{draws:[rand(5),rand(3),rand(10),rand(2)]}),{toy,s,events}=f; // percentChance(20) draws before the countdown test
 f.world.playNativeToyFoleySound4a8ce0=(actor,event,flavor)=>events.push(['foley',event,flavor]);
 f.plush.sound(toy,7,-1);assert.deepEqual(events,[['foley',7,-1]]);
 events.length=0;f.plush.sound(toy,1,-1);
 assert.deepEqual(events,[[0x2a4,3,0,100,0,0],['notify',13,'toy','empty',0],['foley',1,-1]]);assert.equal(s.field3c70,45);
 events.length=0;f.plush.sound(toy,5,2);assert.deepEqual(events,[['foley',5,2]]);assert.equal(f.queue.length,1); // the roll passes, the countdown is still running
 // +274: the strip is at its end in a fresh toy, so a chew group is pushed, then +2a8(1,-1).
 s.field3c24={field114:{field90:0,field98:0}};events.length=0;f.plush.setUsed(toy);assert.deepEqual(events,[['group','ChewC'],[0x2a8,1,-1]]);
 const parrot=fixture('Parrot Plush',{draws:[rand(4),rand(30),rand(5)]});parrot.s.field3c24={field114:{field90:0,field98:0}};parrot.plush.setUsed(parrot.toy);
 assert.deepEqual(parrot.events,[['group','TurnRight'],[0x2a4,5,0,100,0,0]]);
});

test('+1ec: the pet slot among the area pets, four pet gates, a 180-tick timeGetTime/17 stamp, then LoadDownloadedScripts',()=>{
 const f=fixture('Catz Plush'),{toy,s,world}=f,loads=[];
 const other=f.sprite({}),pet=createNativeActorStorage(f.heap,f.heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');pet.execution.field0={address:0x7777};other.execution.flagPet=1;pet.execution.flagPet=1;area(f,[other,pet]);
 const p=pet.execution;p.field3d50={flag20:1};let now=3077;world.timeGetTime=()=>now;
 world.loadNativeDownloadedScripts47d2f0=(...args)=>{loads.push(args);return 1;};s.field4={tag:'library'};
 const script=nativePlushScript('Toyz/Catz Plush.toy',false);assert.equal(script,'\\ptzfiles\\cat\\_cat_chew_c1\\_cat_chew_c1.scp');
 assert.equal(f.plush.patch(toy,pet,script,0),1);assert.equal(s.field3c80,181);assert.equal(s.field3c9c,pet);assert.equal(s.field3ca0,1);
 assert.deepEqual(loads,[[pet,script,0,s.field4]]);
 assert.equal(f.plush.patch(toy,pet,script,0),0);now=17*362;assert.equal(f.plush.patch(toy,pet,script,0),1);
 for(const [field,value] of [['field338c',1],['flag3389',1],['flag3e0c',1]]){now+=17*400;p[field]=value;assert.equal(f.plush.patch(toy,pet,script,0),0,field);p[field]=0;}
 p.field3d50={flag20:0};now+=17*400;assert.equal(f.plush.patch(toy,pet,script,0),0);
});

// Goal, plan and state bodies through stub routes.
function behavior(name,{draws=[],returns={}}={}){
 const f=fixture(name,{draws:[0,...draws]}),{world,heap}=f,events=[];
 world.getRawMemoryLibrary=()=>({});world.deleteRawMemoryLibrary=()=>{};initializeNativeBehaviorRegistries(world); // PlanSwitchSprite draws once
 f.s.field4=null;f.plush.properties(f.toy,0,0);
 const goal=getNativeGoalRegistry(world).field0[getNativeGoalRegistry(world).field4-1],plan=getNativePlanRegistry(world).field0[f.s.field3c68];
 const pet=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');pet.execution.field0={address:0x5b88c0};Object.assign(pet,{kind:'pet',id:1,guidHex:'a'.repeat(32)});
 const manager={tag:'manager'};pet.execution.field3d50=manager;
 const name_=x=>x===pet?'P':x===f.toy?'T':x===manager?'M':x?.tag??x;
 const ownerVirtual=(a,t,slot,...args)=>{events.push([name_(a),slot,...args.map(name_)]);const r=returns[slot];return typeof r==='function'?r(...args):r;};
 const managerVirtual=(a,slot,...args)=>{events.push(['m',slot,...args.map(x=>x?.field4!==undefined&&slot===0x10?['goal',x.field4,name_(x.field8.fieldc),name_(x.field18.fieldc),x.field28,x.field2c]:name_(x))]);return slot===0xc?{field4:77,field14:f.toy}:undefined;};
 const toyVirtual=(toy,t,slot,...args)=>{events.push(['toy',slot,...args.map(name_)]);return returns.patch??1;};
 world.invokeNativePetCandidateActorVirtual=(actor,t,slot,index)=>actor===pet?(returns.species??2):actor.execution[key(0x3ac4+index*4)];
 return{...f,goal,plan,pet,events,routes:{ownerVirtual,managerVirtual,toyVirtual},api:createNativePlushBehavior(world)};
}
const token=(target,fields={})=>({field34:0,field38:0x19,field14:target,field8:{fieldc:target},...fields});

test('goal Execute: the toy +1ec loads the cat or dog script, the pet records the goal and the registered plan runs',()=>{
 const b=behavior('Catz Plush',{draws:[rand(70)]}),{api,goal,pet,toy,events,routes}=b;toy.execution.field3ac4+=0;toy.execution[key(0x3ac4+8)]=38;
 const t=token(toy);api.executeGoal(goal,pet,t,routes);
 assert.deepEqual(events,[['toy',0x1ec,'P','\\ptzfiles\\cat\\_cat_chew_c1\\_cat_chew_c1.scp',0],['m',0xc]]);
 assert.equal(pet.execution.field3ce0,77);assert.equal(t.flag138,1);assert.equal(t.field44,toy.execution.field3c68);assert.equal(t.field34,0);
 const dog=behavior('Dogz Plush',{draws:[rand(70)],returns:{species:1,patch:0}}),d=token(dog.toy);dog.api.executeGoal(dog.goal,dog.pet,d,dog.routes);
 assert.deepEqual(dog.events,[['toy',0x1ec,'P','\\ptzfiles\\dog\\_dog_chew_d1\\_dog_chew_d1.scp',0]]);assert.equal(d.field34,5);
 const busy=behavior('Parrot Plush',{draws:[rand(70)]});busy.pet.execution.field338c=1;const p=token(busy.toy);busy.api.executeGoal(busy.goal,busy.pet,p,busy.routes);assert.equal(p.field34,5);assert.deepEqual(busy.events,[]);
 const done=token(toy,{field34:3});api.executeGoal(goal,pet,done,routes);assert.equal(done.field34,5);
});

test('goal Execute with the cursor priority: a willing pet takes a follow-up goal instead (Respond 22d0)',()=>{
 // rand<50 for the follow-up; IsWilling: an awake pet is always willing; Respond: trait2 < 50 and trait3 < 50 with rand<90 -> goal 81.
 const b=behavior('Catz Plush',{draws:[rand(10),rand(5)],returns:{0x414:()=>40,0x310:0}}),{api,goal,pet,toy,events,routes}=b;
 b.world.invokeNativeMusicBoxWillingnessVirtual=(a,t,slot,...args)=>routes.ownerVirtual(a,t,slot,...args);
 const t=token(toy,{field38:0x62});api.executeGoal(goal,pet,t,routes);
 assert.equal(t.field34,5);assert.equal(t.flag138,1);
 assert.deepEqual(events.filter(e=>e[0]==='m'),[['m',0x10,['goal',0x51,'T','empty',0,-1]]]);
});

test('plan Execute: phases 0 (drop into the module state or DropSprite2), 6, 8, 12 and 16, and the phase%4 tail',()=>{
 const dog=behavior('Dogz Plush',{returns:{0x33c:()=>null}}),plan=(phase,extra={})=>({field4:5,field34:1,field38:phase,field14:dog.toy,field24:{tag:'R'},field8:{fieldc:dog.toy},...extra});
 dog.world.invokeNativePlushPlanVirtual=(a,t,slot,...args)=>dog.routes.ownerVirtual(a,t,slot,...args);
 dog.world.invokeNativePlushPlanManagerVirtual=(m,t,slot,...args)=>dog.routes.managerVirtual(dog.pet,slot,...args);
 let p=plan(0);dog.api.executePlan(dog.plan,dog.pet,p);assert.deepEqual(dog.events,[['P',0x678,0x4e,0]]);
 dog.events.length=0;p=plan(8);dog.api.executePlan(dog.plan,dog.pet,p);assert.deepEqual(dog.events,[['P',0x18c,1],['P',0x6d4,0x47d,0,'T','R']]);
 dog.events.length=0;p=plan(16);dog.api.executePlan(dog.plan,dog.pet,p);assert.deepEqual(dog.events,[['m',0xc],['P',0x8a8,'T','empty',1,0],['m',0x54]]);
 dog.events.length=0;p=plan(2);dog.api.executePlan(dog.plan,dog.pet,p);assert.deepEqual(dog.events,[['m',0x50,p]]);assert.equal(p.field34,5);
 dog.events.length=0;dog.queue.push(rand(89));p=plan(6);dog.api.executePlan(dog.plan,dog.pet,p);assert.deepEqual(dog.events,[['m',0x68,p,12]]);
 dog.events.length=0;dog.queue.push(rand(90));p=plan(6);dog.api.executePlan(dog.plan,dog.pet,p);assert.deepEqual(dog.events,[['m',0x50,p]]);
 // Phase 4 walks to the plush and glares when the attitude is at most cMidDataValueValue (50).
 dog.world.getNativeAttitudeTowardsSprite52fb70=(personality,ref)=>{assert.equal(ref.fieldc,dog.toy);return 50;};dog.returns[0x2ec]={tag:'personality'};dog.pet.execution.field3e04=33;
 dog.events.length=0;p=plan(4);dog.api.executePlan(dog.plan,dog.pet,p);assert.deepEqual(dog.events,[['P',0x740],['P',0x6b8,'T'],['P',0x2ec],['P',0x3c8]]);assert.deepEqual([dog.pet.execution.field3d5c,dog.pet.execution.field3d68],[33,40]);
 const parrot=behavior('Parrot Plush',{draws:[rand(95)],returns:{0x414:()=>60,0x18c:()=>1}});
 parrot.world.invokeNativePlushPlanVirtual=(a,t,slot,...args)=>parrot.routes.ownerVirtual(a,t,slot,...args);
 parrot.world.invokeNativePlushPlanManagerVirtual=(m,t,slot,...args)=>parrot.routes.managerVirtual(parrot.pet,slot,...args);
 const q={field4:5,field34:1,field38:12,field14:parrot.toy,field8:{fieldc:parrot.toy}};parrot.api.executePlan(parrot.plan,parrot.pet,q);
 assert.deepEqual(parrot.events,[['P',0x414,'P',2],['P',0x18c,1],['P',0x6d8,100002,0,'T','T']]);
 // Status 0: a plush the pet does not hold jumps to phase 4.
 dog.events.length=0;p=plan(0,{field34:0});dog.api.executePlan(dog.plan,dog.pet,p);assert.equal(p.field34,1);assert.deepEqual(dog.events.map(e=>e[1]),[0x33c,0x68]);
});

test('Catz plan phase 0 drops through plan +c into the registered StateCatPlushToyDropSprite',()=>{
 const cat=behavior('Catz Plush'),states=[];cat.world.invokeNativePlushPlanVirtual=(a,t,slot,...args)=>cat.routes.ownerVirtual(a,t,slot,...args);
 cat.world.petStateMachineNewState=(pet,state)=>states.push(state);
 cat.api.executePlan(cat.plan,cat.pet,{field4:5,field34:1,field38:0,field14:cat.toy,field8:{fieldc:cat.toy}});
 assert.deepEqual(cat.events,[['P',0x84,0,5]]);assert.equal(cat.pet.execution.field4b30,0x4e);assert.deepEqual(states,[cat.toy.execution.field3c6c]);
 // Without a toy the drop falls back to StateDropSprite 25.
 states.length=0;cat.events.length=0;cat.api.executePlan(cat.plan,cat.pet,{field4:5,field34:1,field38:0,field14:0,field8:{fieldc:null}});assert.deepEqual(states,[25]);
});

test('StateCatPlushToyDropSprite: the drop state without its sound; the registered state index reaches it',()=>{
 const cat=behavior('Catz Plush'),{pet,api,world}=cat,events=[],state=getNativeActionRegistry(world).field0[cat.toy.execution.field3c6c];
 world.global66a860=0;world.global66a85c=null;pet.execution.field4900=-1;pet.execution.field4b30=0x4e;pet.execution.field3068=8;pet.execution.field3ef4={tag:'carried'};
 world.invokeNativeDropSpriteStateVirtual=(a,t,slot,...args)=>{events.push([slot,...args.filter(x=>typeof x!=='object')]);if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x100)return{tag:'held'};};
 world.invokeNativeDropSpriteManagerVirtual=(m,t,slot,...args)=>events.push(['m',slot,...args]);
 api.executeState(state,pet,1,0);
 assert.deepEqual(events,[[0x8b8,0x4e],[0x4a0],[0x100],[0x738,0],[0x3a0,-1,666],['m',0x5c,3]]);
});

test('the three Plush modules spawn by \\Resource\\Toyz path, register their behaviors in InitToy and keep the library until the registries clear',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell})=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource'});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 const registry=createNativeDownloadRegistry(world,heap),spawner=createNativeToySpawn(world,heap);
 for(const name of Object.keys(LAYOUTS)){
  const module=toys.modules.find(m=>m.container===`Toyz/${name}.toy`),path=`\\Resource\\Toyz\\${name}.toy`,library=libraries.clone(createBorrowedNativeResourceLibrary([module]));
  registry.getToyLoadInfo(module,path,library);
  const before=platform.diagnostics().outstandingModules,toy=spawner.spawn(path),s=toy.execution,table=s.field0;
  assert.equal(table.module,module);assert.equal(nativeAdoptionBallKind(table),'plush');
  const goals=getNativeGoalRegistry(world).field4;
  try{spawner.toyVirtual(toy,table,0x2d8,1,0);}finally{automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));automatic.length=0;}
  assert.equal(spawner.toyVirtual(toy,table,0x18c,2),{'Catz Plush':38,'Dogz Plush':39,'Parrot Plush':71}[name]);
  assert.equal(getNativeGoalRegistry(world).field4,goals+1,name);assert.equal(getNativePlanRegistry(world).field0[s.field3c68].field0.module,module,name);
  const queue={field0:world.allocateNativePetConstruction(0),field4:0,field8:0};world.getNativeResourceLibraryModuleQueue=()=>queue;
  spawner.toyVirtual(toy,table,0,1);createNativeModuleUnloading(world).flush();
  assert.equal(platform.diagnostics().outstandingModules,before+1,`${name}: the registered descriptors still own the module library`);
 }
 const before=platform.diagnostics().outstandingModules;clearNativeBehaviorRegistries(world);createNativeModuleUnloading(world).flush();
 assert.equal(platform.diagnostics().outstandingModules,before-3);
}));
