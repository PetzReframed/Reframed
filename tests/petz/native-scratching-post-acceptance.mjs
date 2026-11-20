import assert from 'node:assert/strict';
import {createNativeGoalManagerCandidates} from '../../web/petz/native-goal-manager-candidates.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativeGoalTokens,createNativeInteractionTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativePlanSharpenClaws} from '../../web/petz/native-plan-sharpen-claws.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativeActorRemoval} from '../../web/petz/native-actor-removal.js';
import {createNativePetLocomotionVirtuals} from '../../web/petz/native-pet-locomotion-virtuals.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';


// Optional isolated-cat diagnostic. The existing sound allocator is called only
// after the post event8 branch enters soundEvent; virtual defaults stay untouched.
export function observeScratchingPostEffects({world,pets,post,tick}){
 assert.equal(pets.length,1,'effect attribution requires the isolated single-cat fixture');
 const pet=pets[0],prior=world.getNativeFamilyRoomToySoundStackBytes;
 assert.equal(typeof prior,'function');
 const effects={leaf253FrameSamples:0,cue9FrameSamples:0,postSound8Entries:0,postSound8WithCue9:0,soundSamples:[]};
 const selected=()=>pet.execution.field4b30===419&&pet.execution.field4b1c===post;
 const sample=()=>{const s=pet.execution;if(selected()){if(s.field3030===253)effects.leaf253FrameSamples++;if(s.field3068&(1<<9))effects.cue9FrameSamples++;}};
 const restore=()=>{world.getNativeFamilyRoomToySoundStackBytes=prior;};
 const observer={effects,sample,restore};
 world.getNativeFamilyRoomToySoundStackBytes=function(a,size){
  const result=prior.call(this,a,size),s=pet.execution;
  if(a===post&&selected()){
   const row={tick:tick(),leafAction:s.field3030,scriptState:s.field302c,cue9:!!(s.field3068&(1<<9))};
   effects.postSound8Entries++;if(row.cue9)effects.postSound8WithCue9++;if(effects.soundSamples.length<4)effects.soundSamples.push(row);
  }return result;
 };
 return observer;
}

// A +54 terminal reached through synchronous phase10/status5 +50 is the
// finished-action route. Phase7 can also jump to12 after failed docking.
export function createScratchingCompletionObserver(post,onTerminal){
 let successfulAdvance=0,terminalTarget=null,failedDock=false;
 return(slot,goal,forward)=>{
  const advance=slot===0x50&&goal.field14===post&&goal.field44===78&&goal.field40.field38===10&&goal.field40.field34===5;
  if(advance)successfulAdvance++;
  try{
   if(slot===0x54&&terminalTarget===post){onTerminal(successfulAdvance?'action-complete':failedDock?'dock-exhausted':'unclassified-terminal');terminalTarget=null;}
   const result=forward();
   if(slot===0xc&&result.field44===78&&result.field40.field38===12){terminalTarget=result.field14;failedDock=result.field40.field58>2;}
   return result;
  }finally{if(advance)successfulAdvance--;}
 };
}

// Passive writes at original script actionDone (482a29), State1 manager
// completion (504d40), and goal-copy identity. Forward the existing accessors;
// never assign an observer-owned native value or replace virtual dispatch.
export function observeScratchingExecution({pet,post,tick,snapshot}){
 const events=[],restores=[],s=pet.execution,goal=s.field3d50.field14[0];
 const selected=()=>s.field4b30===419&&s.field4b1c===post;
 const record=(kind,value,before)=>{if(events.length<120)events.push({tick:tick(),kind,value,before,after:snapshot()});};
 function watch(object,key,observe){
  const own=Object.getOwnPropertyDescriptor(object,key);let owner=object,descriptor;
  while(owner&&!(descriptor=Object.getOwnPropertyDescriptor(owner,key)))owner=Object.getPrototypeOf(owner);
  assert.ok(descriptor?.get&&descriptor?.set,`native accessor ${key}`);
  Object.defineProperty(object,key,{configurable:true,get(){return descriptor.get.call(this);},set(value){
   const before=observe(value)?snapshot():null;descriptor.set.call(this,value);if(before)record(key,value,before);
  }});
  restores.push(()=>{if(own)Object.defineProperty(object,key,own);else delete object[key];});
 }
 try{
  watch(s,'flag3014',value=>value===1&&selected());
  watch(goal,'field74',value=>value===3&&(selected()||(goal.field4===83&&goal.field14===post)));
  watch(goal,'field4',()=>selected()||(goal.field4===83&&goal.field14===post));
 }catch(error){for(const restore of restores.reverse())restore();throw error;}
 return{events,restore(){for(const restore of restores.reverse())restore();}};
}

// Explicitly selected Goal83, then ordinary updates: no pose, plan phase, pet
// personality or random result is assigned. The actual manager owns its copy.
export async function acceptScratchingPosts({world,heap,pets,toys,frame,context,priority=99,maxAttempts=2,continuation=false}){
 if(continuation){assert.equal(maxAttempts,1,'continuation never reinserts selected goals');assert.equal(pets.length,1);}
 const tokens=createNativeGoalTokens(pets[0],world),links=createNativeInteractionTokens(world).links,cleanup=createNativePetGoalNotification(world),baseline=heap.stackDiagnostics().frames,unfinished=[];
 for(const [post,name] of toys){
  const pet=pets[0],manager=pet.execution.field3d50;
  let completed=false;
  for(let attempt=0;attempt<maxAttempts&&!completed;attempt++){
  const token=tokens.constructGoal({});
  token.field4=83;token.field38=priority;token.field28=-1;token.field2c=-1;token.field30=-1;
  links.assign(token.field8,post);links.assign(token.field18,world.global66acf8);
  try{const task=createNativeGoalInsertion(pet,world).addGoalTask(manager,token);let step=task.next();while(!step.done){assert.fail('Selected scratching unexpectedly requires asynchronous platform work');}}
  finally{cleanup.destroyGoal(token);}
  const phases=new Set(),actions=new Set(),interruptions=[],progress=[],causes=[];let ticks=0,preempted=false,wasSelected=true,firstLoss=null;const terminals=[],queueChanges=[];let nativeReentries=0;
  const trace=process.env.PETZ_POST_TRACE==='1',priorPlan=world.dispatchPettingPlanTask,priorGoal=world.dispatchPettingGoalTask;
  const snapshot=()=>{const g=manager.field14[0],p=g.field40;return{goal:g.field4,status:g.field34,priority:g.field38,target:g.field14===post?'selected post':toys.get(g.field14)??(g.field14===world.global66a338?'cursor':'other'),plan:g.field44,phase:p.field38,planStatus:p.field34,scriptState:pet.execution.field302c,leafAction:pet.execution.field3030,requestedAction:pet.execution.field4b30,queuedAction:pet.execution.field338c,state:pet.stateMachine.field4};};
  const cause=(kind,before,after)=>{if(!trace)return;if(causes.length>=100)causes.shift();const limit=Error.stackTraceLimit;Error.stackTraceLimit=28;try{causes.push({tick:ticks,kind,before,after,stack:Error().stack.split('\n').slice(2).join(' | ')});}finally{Error.stackTraceLimit=limit;}};
  const priorCandidates=world.enumerateNativeGoalManagerCandidates,priorSelection=world.invokeNativeGoalSelectionManagerVirtual;
  let request=null;
  const label=a=>a===post?'selected post':toys.get(a)??(a===pet?'selected cat':a===world.global66a338?'cursor':a===world.global66acf8?'empty':a===null||a===0?'null':`actor ${a.execution?.field3694 ?? 'unknown'}`);
  if(trace){
   world.enumerateNativeGoalManagerCandidates=function(m,mode,event,first,second){if(m===manager){request={mode,event,first:label(first),second:label(second)};cause('incoming request',snapshot(),request);}return priorCandidates===undefined?createNativeGoalManagerCandidates(world).enumerate(m,mode,event,first,second):priorCandidates.call(this,m,mode,event,first,second);};
   world.invokeNativeGoalSelectionManagerVirtual=function(m,t,slot,g){if(m===manager)cause('selected incoming goal',snapshot(),{request,id:g.field4,priority:g.field38,first:label(g.field8.fieldc),second:label(g.field18.fieldc)});return priorSelection===undefined?createNativeGoalInsertion(m.field10,world).addGoalTask(m,g):priorSelection.call(this,m,t,slot,g);};
  }
  // Observe native slot writes without replacing the backing accessor or value.
  // This catches direct deletion/copy paths that do not dispatch a goal first.
  const activeGoal=manager.field14[0],ownId=Object.getOwnPropertyDescriptor(activeGoal,'field4');
  if(trace){let receiver=activeGoal,descriptor;while(receiver&&!(descriptor=Object.getOwnPropertyDescriptor(receiver,'field4')))receiver=Object.getPrototypeOf(receiver);assert.ok(descriptor?.get&&descriptor?.set);Object.defineProperty(activeGoal,'field4',{configurable:true,get(){return descriptor.get.call(this);},set(value){const previous=descriptor.get.call(this),before=snapshot();descriptor.set.call(this,value);if(previous!==value)cause('native goal id write',before,snapshot());}});}
  if(trace){let last='';world.dispatchPettingPlanTask=function*(a,p){if(a!==pet)return yield* priorPlan.call(this,a,p);const before=snapshot(),key=JSON.stringify(before);if(key!==last){cause('plan entry',before);last=key;}const result=yield* priorPlan.call(this,a,p),after=snapshot();if(JSON.stringify(after)!==key)cause('plan exit',before,after);return result;};world.dispatchPettingGoalTask=function*(a,id,g){if(a!==pet)return yield* priorGoal.call(this,a,id,g);const before=snapshot();cause('goal entry',before);const result=yield* priorGoal.call(this,a,id,g);cause('goal exit',before,snapshot());return result;};}
  const observeEffects=process.env.PETZ_POST_EFFECTS==='1';let effectObserver,executionObserver;
  const previous=world.invokeNativeSharpenClawsManagerVirtual,native=createNativePlanSharpenClaws(new Proxy(world,{get(o,k){return k==='invokeNativeSharpenClawsManagerVirtual'?undefined:Reflect.get(o,k);}})),rect=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];};
  const locomotion=()=>{const s=pet.execution,v=createNativePetLocomotionVirtuals(world),p=v.invoke(pet,s.field0,0x318,{},pet),request={field0:s.field3cc4,field4:s.field3cc8},area=world.global66a820;return{request:[request.field0,request.field4],floor:createNativePetRestoredAdmission(world).floor(area,area.field0,request),point:[p.field0,p.field4],rotation:v.invoke(pet,s.field0,0x374,pet),angles:[s.field3d60,s.field3d64],width:s.field3e04,height:s.field3e08,viewportClass:v.invoke(pet,s.field0,0x53c,pet),requiredViewportClass:s.field3d6c,avoidance:s.flag3dc4,completionGates:{flag3da0:s.flag3da0,field3e20:s.field3e20,flag3d74:s.flag3d74,field4b68:s.field4b68,flag3d75:s.flag3d75},targetRect:rect(s.field3dd4),reached:v.invoke(pet,s.field0,0x540,s.field3dd4)};};
  const terminalObserver=createScratchingCompletionObserver(post,kind=>{terminals.push({tick:ticks,kind});if(!continuation||kind==='action-complete')completed=true;});
  world.invokeNativeSharpenClawsManagerVirtual=(a,m,t,slot,...args)=>{
   if(a!==pet)return native.managerVirtual(a,m,t,slot,...args);
   if([0x50,0x54,0x58].includes(slot))cause(`sharpen manager ${slot.toString(16)}`,snapshot());
   if(slot===0x58&&m.field14[0].field14===post&&interruptions.length<100)interruptions.push({tick:ticks,phase:m.field14[0].field40.field38,pet:rect(pet),post:rect(post)});
   return terminalObserver(slot,m.field14[0],()=>native.managerVirtual(a,m,t,slot,...args));
  };
  try{if(process.env.PETZ_POST_EXECUTION==='1')executionObserver=observeScratchingExecution({pet,post,tick:()=>ticks,snapshot:()=>{const s=pet.execution,p=s.field3418,b=p?heap.bytes(p):null,d=b?new DataView(b.buffer,b.byteOffset,b.length):null;return{...snapshot(),goalResult:manager.field14[0].field74,stack:d?{depth:d.getInt32(0x84,true),action:d.getInt32(0x8c,true),cursor:d.getInt32(0x98,true)}:null};}});if(observeEffects)effectObserver=observeScratchingPostEffects({world,pets,post,tick:()=>ticks});for(;ticks<(continuation?2400:600)&&!completed;ticks++){
   await frame();const goal=manager.field14[0];
   effectObserver?.sample();
   assert.equal(post.execution.field3678.field20,0,'scratching approach never registers a rider callback');
   if(goal.field4===83&&goal.field14===post){if(goal.field44===78)phases.add(goal.field40.field38);actions.add(pet.stateMachine.field4);}
   if(ticks%100===0&&(!continuation||goal.field4===83))progress.push({tick:ticks,target:label(goal.field14),goal:goal.field4,plan:goal.field44,phase:goal.field40?.field38,side:goal.field40?.fieldbc,stored:[goal.field40?.fielda0,goal.field40?.fielda4,goal.field40?.fielda8,goal.field40?.fieldac],pet:rect(pet),post:rect(post),state:pet.stateMachine.field4,locomotion:locomotion()});
   const selected=goal.field4===83&&goal.field14===post;
   if(selected!==wasSelected){
    const queue=manager.field14.slice(0,10).map(g=>({id:g.field4,priority:g.field38,target:label(g.field14)}));
    if(queueChanges.length<40)queueChanges.push({tick:ticks,selected,queue});
    if(selected)nativeReentries++;else if(!completed){preempted=true;firstLoss??={tick:ticks,goal:goal.field4,plan:goal.field44};}
    wasSelected=selected;
   }
   if(!completed&&!selected&&!continuation)break;
   if(interruptions.length&&!continuation)break;
  }}finally{executionObserver?.restore();effectObserver?.restore();if(previous===undefined)delete world.invokeNativeSharpenClawsManagerVirtual;else world.invokeNativeSharpenClawsManagerVirtual=previous;if(trace){if(priorCandidates===undefined)delete world.enumerateNativeGoalManagerCandidates;else world.enumerateNativeGoalManagerCandidates=priorCandidates;if(priorSelection===undefined)delete world.invokeNativeGoalSelectionManagerVirtual;else world.invokeNativeGoalSelectionManagerVirtual=priorSelection;world.dispatchPettingPlanTask=priorPlan;world.dispatchPettingGoalTask=priorGoal;if(ownId)Object.defineProperty(activeGoal,'field4',ownId);else delete activeGoal.field4;}}
  context.diagnostic(JSON.stringify({selectedScratching:name,continuation,priority,maxAttempts,attempt,ticks,completed,preempted,firstLoss,nativeReentries,terminals,queueChanges,phases:[...phases],states:[...actions],interruptions,progress}));
  if(executionObserver)context.diagnostic(JSON.stringify({postExecution:name,events:executionObserver.events}));
  if(trace)context.diagnostic(JSON.stringify({postCausalTrace:name,causes}));
  if(observeEffects)context.diagnostic(JSON.stringify({postEffects:name,attempt,...effectObserver.effects}));
  if(!completed&&!preempted)break;
  }
  if(!completed)unfinished.push(name);
  assert.equal(heap.stackDiagnostics().frames,baseline);
 }
 assert.deepEqual(unfinished,[],continuation?'both posts complete the native scratching action after ordinary reassessment within2400 updates each':'both posts complete real Goal83/Plan78 scratching within their bounded selected attempts');
}

// Actual native row snapshots and Host::Load, restricted to the two requested
// rows. One saved row deliberately carries the original missing -1 property.
export async function restoreScratchingPosts({world,heap,area,toys,frame,context}){
 const rows=[...toys],raw=heap.registerStackStorage(new Uint8Array(rows.length*0x2b4)),count=heap.registerStackStorage(new Uint8Array(4)),saved=rows.map(([a,name])=>({name,id:a.execution.field3694,boundary:a.execution.field3678})),snapshot=createNativeHostObjectSaving(world),options=createNativeOptionWriting(world),name=String.fromCharCode(...area.field9).split('\0')[0];
 try{
  rows.forEach(([a],i)=>snapshot.snapshot(heap.bytes(raw,i*0x2b4,0x2b4),a));
  new DataView(raw.buffer,raw.byteOffset,raw.length).setInt32(0x220+35*4,-1,true);
  new DataView(count.buffer,count.byteOffset,4).setInt32(0,rows.length,true);
  options.write(world.global6658d0,`Host ${name}'s ListSize`,count,4,3);
  options.write(world.global6658d0,`Host ${name}'s AlpoInfo`,raw,raw.length,3);
 }finally{heap.releaseStackStorage(count);heap.releaseStackStorage(raw);}
 for(const [a]of rows)createNativeActorRemoval(world).invoke(a,a.execution.field0,0x6c,1);
 for(let n=0;n<5;n++)await frame();
 for(const [i,[a]]of rows.entries()){assert.throws(()=>heap.bytes(a),/freed/);assert.throws(()=>heap.bytes(saved[i].boundary),/freed/,'Alpo destruction retires the approach boundary');}
 const prior=world.readNativeHostOption;world.readNativeHostOption=undefined;
 try{createNativeHostSavedObjects(world).load(area);}finally{world.readNativeHostOption=prior;}
 const children=heap.pointerWords(area.field110).slice(0,area.field114);toys.clear();
 for(const row of saved){const actor=children.find(a=>a.execution.field3694===row.id);assert.ok(actor,`${row.name}: native load preserves identity`);const s=actor.execution;assert.equal(s.field3b50,100);assert.ok(s.field3678&&s.field3678!==row.boundary,'native load creates a fresh boundary');toys.set(actor,row.name);}
 for(let n=0;n<5;n++)await frame();
 for(const [a]of toys){const s=a.execution,b=s.field3678;assert.deepEqual([b.fieldc,b.field10,b.field14,b.field18],[s.field140,s.field144,s.field148,s.field144+1]);}
 context.diagnostic(JSON.stringify({postNativeSaveReload:true,originalUnsetPropertyRepaired:true,identities:saved.map(r=>r.id),oldBoundariesRetired:true}));
}
