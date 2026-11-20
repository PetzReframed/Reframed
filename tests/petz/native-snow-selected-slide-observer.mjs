import {initializeTracking,produced,filterTracked,currentEpisode} from './native-snow-selected-slide-tracking.mjs';
// Local passive call recorder. No candidate insertion, native query, clock or RNG calls.
const base=w=>w?.[Symbol.for('petz.native.scopedWorldTarget')]??w;
export function createProbe(world,pet,utility,{limit=16000}={}){return initializeTracking({world:base(world),pet,utility,rows:[],next:0,depth:[],error:null,overflow:false,limit});}
const fault=(p,e)=>{p.error??=String(e?.stack??e);};
function begin(p,kind,read){try{if(p.rows.length>=p.limit){p.overflow=true;return null;}const row={id:++p.next,parent:p.depth.at(-1)??null,kind,input:read(),completed:false};p.rows.push(row);p.depth.push(row.id);return row;}catch(e){fault(p,e);return null;}}
function finish(p,row,read){if(!row)return;try{row.output=read();row.completed=true;}catch(e){fault(p,e);}}
function leave(p,row){if(row){const id=p.depth.pop();if(id!==row.id)fault(p,Error('Observer nesting mismatch'));}}
export function syncProbe(p,kind,readBefore,forward,readAfter=()=>null){
 const row=begin(p,kind,readBefore);try{const result=forward();finish(p,row,()=>readAfter(result));return result;}catch(e){p.nativeFault=String(e?.stack??e);if(row)row.nativeError=p.nativeFault;throw e;}finally{leave(p,row);}
}
export function* taskProbe(p,kind,readBefore,forward,readAfter=()=>null){
 const row=begin(p,kind,readBefore);try{const result=yield* forward();finish(p,row,()=>readAfter(result));return result;}catch(e){p.nativeFault=String(e?.stack??e);if(row)row.nativeError=p.nativeFault;throw e;}finally{leave(p,row);}
}
const active=(w,actor)=>{const p=globalThis.__snowSlideProbe;return p&&base(w)===p.world&&actor===p.pet?p:null;};
const scalarGoal=g=>({status:g.field34,plan:g.field44,action:g.field68,target:g.field14});
// References in output are immediately reduced to identity booleans, never exported/retained.
const target=(p,x)=>x===p.utility?'utility':x===p.world.global66acf8?'empty':'other';
export function filterProbe(w,args,forward){const[d,a,mode,event,priority,first,second]=args,p=active(w,a);if(!p)return forward();return filterTracked(p,d,()=>({first:target(p,first.fieldc),second:target(p,second.fieldc),priority:priority.field0}),()=>syncProbe(p,'filter',()=>({mode,event,first:target(p,first.fieldc),second:target(p,second.fieldc),priority:priority.field0}),forward,result=>({score:result,priority:priority.field0,first:target(p,first.fieldc),second:target(p,second.fieldc)})));}
export function goalProbe(w,args,forward){const[d,a,g]=args,p=active(w,a);if(!p)return forward();const read=()=>{const s=scalarGoal(g);return{...s,target:target(p,s.target),generation:currentEpisode(p)};};return syncProbe(p,'goal',read,forward,read);}
const planState=(p,plan)=>({generation:currentEpisode(p),id:plan.field4,status:plan.field34,phase:plan.field38,cycles:plan.field50,action:plan.field28,target:target(p,plan.field14),registeredPlan:p.utility.execution.field3c60,registeredState:p.utility.execution.field3c64});
export function* planProbe(w,args,forward){const[d,a,plan]=args,p=active(w,a);if(!p)return yield*forward();return yield*taskProbe(p,'plan',()=>planState(p,plan),forward,()=>planState(p,plan));}
const state=(p,enter,exit)=>{const s=p.pet.execution;return{generation:currentEpisode(p),enter,exit,state:s.field3d04,cues:s.field3068,sliding:s.flag4b89,speed:s.field4b90,heading:s.field4b94,rect:[s.field140,s.field144,s.field148,s.field14c],registeredState:p.utility.execution.field3c64};};
export function* stateProbe(w,args,forward){const[d,a,enter,exit]=args,p=active(w,a);if(!p)return yield*forward();return yield*taskProbe(p,'state',()=>state(p,enter,exit),forward,()=>state(p,enter,exit));}
export function eventProbe(w,area,key,forward){const p=globalThis.__snowSlideProbe;if(!p||base(w)!==p.world||key!=='fieldcb8'||area.fieldcb8!==p.utility)return forward();return produced(p,()=>syncProbe(p,'event',()=>({event:13,first:'utility',second:'empty'}),forward));}
export function* virtualProbe(w,a,kind,slot,args,forward){const p=active(w,a);if(!p)return yield*forward();
 const generation=currentEpisode(p),planRow=[...p.rows].reverse().find(r=>r.kind==='plan'&&p.depth.includes(r.id)),terminal=kind==='manager'&&slot===0x54&&generation!==null&&planRow?.input.phase===8&&planRow.input.generation===generation,prior=p.finishing;
 if(terminal)p.finishing=generation;
 try{const result=yield*taskProbe(p,kind,()=>({generation,slot,args:args.map(x=>typeof x==='number'?x:target(p,x)),terminal}),forward);if(terminal){const episode=p.episodes.find(e=>e.generation===generation);if(episode){episode.terminalCompleted=true;episode.outcome='terminal';episode.endedTick=p.shell?.field368??null;}}return result;}finally{p.finishing=prior;}
}
// invoke() is evaluated by the original task expression before this wrapper;
// delegation resumes that exact iterator, with no delayed/repeated invocation.
export function ownerTaskProbe(w,a,slot,args,iterator){return virtualProbe(w,a,'owner',slot,args,()=>iterator);}
function completedParentChain(byId,row,g){const seen=new Set();let id=row.parent;while(id!=null){if(seen.has(id))return false;seen.add(id);const parent=byId.get(id);if(!parent?.completed)return false;const generation=parent.input?.generation??parent.output?.generation;if(generation!=null&&generation!==g)return false;id=parent.parent;}return true;}
export function completedGeneration(p,g){
 if(p.error||p.overflow||p.nativeFault)return false;
 const episode=p.episodes.find(e=>e.generation===g);if(!episode||(episode.outcome&&episode.outcome!=='terminal'))return false;
 const request=p.requests.find(r=>r.id===episode.request),producer=p.producers.find(r=>r.id===episode.producer),delivery=p.deliveries.find(r=>r.id===episode.delivery);
 if(episode.source==='controlled-selected'){if(p.selectedGeneration!==g||!p.selection?.completed||p.selection.calls!==1||episode.selection!==p.selection.id)return false;}else return false; // This checker accepts only its declared single selection, never later natural episodes.
 const rows=p.rows,byId=new Map(rows.map(r=>[r.id,r])),validCache=new Map(),valid=r=>{if(!validCache.has(r.id))validCache.set(r.id,!!r.completed&&completedParentChain(byId,r,g));return validCache.get(r.id);},done=(kind,predicate)=>rows.some(r=>valid(r)&&r.kind===kind&&predicate(r));
 const action=done('goal',r=>r.output.generation===g&&r.input.status===0&&r.output.action===460&&r.output.plan===p.utility.execution.field3c60);
 const launch=done('state',r=>r.input.generation===g&&r.input.state===r.input.registeredState&&!r.input.sliding&&r.output.sliding&&r.output.speed>0&&rows.some(c=>valid(c)&&c.kind==='exit-test'&&c.parent===r.id&&c.input.generation===g&&c.input.reason==='cue27'&&c.input.value===true));
 const motion=done('state',r=>r.input.generation===g&&r.input.state===r.input.registeredState&&r.input.sliding&&r.input.speed>0&&r.output.speed===r.input.speed-1&&r.input.rect.some((v,i)=>v!==r.output.rect[i]));
 return action&&launch&&motion&&rows.some(r=>valid(r)&&r.kind==='manager'&&r.input.terminal&&r.input.generation===g&&rows.some(q=>q.id===r.parent&&q.kind==='plan'&&valid(q)&&q.input.phase===8&&q.input.generation===g)&&rows.some(e=>valid(e)&&e.kind==='owner'&&e.parent===r.parent&&e.id<r.id&&e.input.generation===g&&e.input.slot===0x8a8&&e.input.args[0]==='utility'&&e.input.args[1]==='empty'&&e.input.args[2]===1&&e.input.args[3]===0));
}
export function completedEpisode(p){return p.episodes.some(e=>completedGeneration(p,e.generation));}

export {appendProbe,resetEventProbe,destroyEventProbe,dispatchProbe,requestProbe,candidateRows,choiceProbe,selectionBoundary,insertionBoundary,insertedGoal,deletionBoundary,deletionComplete} from './native-snow-selected-slide-tracking.mjs';

// Capture only already-evaluated original scalars; no native or eligibility queries.
export function exitValue(w,a,reason,value,details=null){
 const p=active(w,a);if(!p)return value;
 try{syncProbe(p,'exit-test',()=>({generation:currentEpisode(p),tick:p.shell?.field368??null,reason,value,details}),()=>value);}catch(e){fault(p,e);}
 return value;
}
export function* exitTask(w,a,reason,iterator){
 const p=active(w,a);if(!p)return yield*iterator;
 return yield*taskProbe(p,'state-exit',()=>({generation:currentEpisode(p),tick:p.shell?.field368??null,reason}),()=>iterator);
}


// Diagnostic-only script route capture. Metadata failures never bypass the native call.
function scriptActive(w,a){const p=active(w,a);return p?.scriptEnabled?p:null;}
export function scriptSnapshot(p){
 const h=p.heap,a=p.pet;if(h.owner(a)!==p.scriptOwner)throw Error('Script actor allocation changed');h.bytes(a);
 const s=a.execution,records=a.stackReset,ref=records.activeStack;
 const stack=typeof ref==='number'?records.stacks[ref]:ref;
 const b=h.bytes(stack,0,0xa4),v=new DataView(b.buffer,b.byteOffset,b.byteLength),end=v.getInt32(0x90,true),cursor=v.getInt32(0x98,true);
 if(end<0||cursor<0||cursor>end||end>1000000)throw Error('Invalid diagnostic script cursor');
 const ptr=h.readPointer(stack,0x9c),n=Math.min(12,end-cursor),words=[];
 if(n){const raw=h.bytes(ptr,cursor*4,n*4),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);for(let i=0;i<n;i++)words.push(view.getUint32(i*4,true));}
 return{currentAction:s.field3030,entryExitState:s.field302c,previousState:s.field3028,depth:s.field2d64,frame:s.field2f94,rootDone:s.flag3014,cues:s.field3068,lastUpdatedTick:s.field3e18,cursor,end,words};
}
export function scriptMapping(w,a,requested,resolved,forward){const p=scriptActive(w,a);if(!p)return forward();return syncProbe(p,'script-mapping',()=>({generation:currentEpisode(p),requested,resolved}),forward);}
export function storedSelection(w,a,action,reference,ownSource,baseFrame,count,variant,offset){
 const p=scriptActive(w,a);if(!p)return;
 syncProbe(p,'script-selection',()=>({generation:currentEpisode(p),action,reference,ownSource,baseFrame,count,variant,offset}),()=>undefined);
}
export function storedPush(w,a,args,forward){const p=scriptActive(w,a);if(!p)return forward();return syncProbe(p,'script-push',()=>({generation:currentEpisode(p),action:args[0]}),forward,result=>({variant:result}));}
export function scriptPop(w,a,status,forward){const p=scriptActive(w,a);if(!p)return forward();return syncProbe(p,'script-pop',()=>({generation:currentEpisode(p),vm:scriptSnapshot(p)}),forward,skipped=>({skipped,status:status.field0,vm:scriptSnapshot(p)}));}
export function scriptDiagnostic(p){
 if(p.error||p.nativeFault||p.overflow)return null;
 const rows=p.rows,byId=new Map(rows.map(r=>[r.id,r]));
 const completedAncestors=(row,g)=>{const seen=new Set();let parent=row.parent;while(parent!=null){if(seen.has(parent))return false;seen.add(parent);const ancestor=byId.get(parent);if(!ancestor?.completed)return false;const generation=ancestor.input?.generation??ancestor.output?.generation;if(generation!=null&&generation!==g)return false;parent=ancestor.parent;}return true;};
 for(const exit of rows){
  if(!exit.completed||exit.kind!=='state-exit'||exit.input.reason!=='script')continue;
  const g=exit.input.generation,state=byId.get(exit.parent),episode=p.episodes.find(e=>e.generation===g);
  if(g==null||!episode||!state?.completed||state.kind!=='state'||state.input.generation!==g)continue;
  const request=p.requests.find(r=>r.id===episode.request),producer=p.producers.find(r=>r.id===episode.producer),delivery=p.deliveries.find(r=>r.id===episode.delivery);
  if(!request?.completed||!producer?.completed||!delivery?.dispatched||request.delivery!==delivery.id||delivery.producer!==producer.id)continue;
  const pops=rows.filter(r=>r.completed&&r.kind==='script-pop'&&r.parent===state.id&&r.input.generation===g&&r.id<exit.id);
  const mappings=rows.filter(r=>r.completed&&['script-mapping','script-direct'].includes(r.kind)&&r.input.generation===g&&r.id<exit.id);
  const chains=mappings.map(m=>({mapping:m,pushes:rows.filter(r=>r.completed&&r.kind==='script-push'&&r.parent===m.id&&r.input.generation===g).map(push=>({push,selections:rows.filter(r=>r.completed&&r.kind==='script-selection'&&r.parent===push.id&&r.input.generation===g)}))})).filter(c=>c.pushes.some(x=>x.selections.length));
  if(completedAncestors(exit,g)&&pops.some(r=>completedAncestors(r,g))&&chains.some(c=>completedAncestors(c.mapping,g)&&c.pushes.some(x=>completedAncestors(x.push,g)&&x.selections.some(r=>completedAncestors(r,g)))))return{generation:g,stateId:state.id,exitId:exit.id,popIds:pops.map(r=>r.id),mappingIds:chains.map(c=>c.mapping.id)};
 }
 return null;
}

export function scriptDirect(w,a,slot,requested,resolved,forward){const p=scriptActive(w,a);if(!p)return forward();return syncProbe(p,'script-direct',()=>({generation:currentEpisode(p),slot,requested,resolved}),forward);}
export function* scriptPlanAction(w,args,forward){const[d,slot,a,action]=args,p=scriptActive(w,a);if(!p)return yield*forward();return yield*taskProbe(p,'script-plan-action',()=>({generation:currentEpisode(p),slot,action}),forward);}
