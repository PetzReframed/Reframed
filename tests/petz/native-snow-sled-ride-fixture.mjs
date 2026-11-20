import {nativeSledBehaviorTables} from '../../web/petz/native-sled-behavior-registration.js';
import {createNativeSledBehavior} from '../../web/petz/native-sled-behavior.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
const rect=s=>[s.field140,s.field144,s.field148,s.field14c];
export function setup(R,id){
 const {world:w,heap:h,manager:m}=R.owners,area=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const sleds=all.filter(a=>a.execution.field0?.module?.container==='Toyz/Sled.toy'&&a.execution.field3b64===area);
 if(sleds.length!==1)throw Error('Exactly one directly owned stock Sled required');
 const sled=sleds[0],s=sled.execution,pet=all.find(a=>(a.execution.field3694&65535)===id),ground=area.fieldae4;
 const bytes=h.bytes(sled),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),c=w.global66ab54;
 return {tick:w.getShlGlobals().field368,scene:String.fromCharCode(...area.field32a).split('\0')[0],sled:{token:h.token(sled),id:s.field3694&65535,rect:rect(s),held:s.field3c38===w.global66a338,speed:d.getFloat64(0x3bd0,true)},ground:{name:String.fromCharCode(...ground.execution.field3696).split('\0')[0],rect:rect(ground.execution)},pet:pet?{id,rect:rect(pet.execution),inArea:pet.execution.field3b64===area}:null,case:{rect:rect(c.execution),held:c.execution.field3c38===w.global66a338,handle:Array.from(new Int32Array(h.bytes(c,0x3bb0,16).slice().buffer))}};
}
export function selectOnce(R,id){
 const before=setup(R,id),{world:w,heap:h,manager:m}=R.owners;
 if(!R.debugOptions.status().paused||before.scene!=='Snow Scene'||!before.pet?.inArea)throw Error('Paused Snow Scene and resident cat required');
 if(globalThis.__sledRideProbe)throw Error('Only one selected Sled instruction allowed');
 const all=m.actors.slice(0,m.actorCount),sled=all.find(a=>a&&h.token(a)===before.sled.token),pet=all.find(a=>a&&(a.execution.field3694&65535)===id);
 const table=nativeSledBehaviorTables(sled.execution.field0.module).goal,registry=getNativeGoalRegistry(w),goalId=Array.from({length:registry.field4},(_,i)=>i).find(i=>registry.field0[i]?.field0===table);
 if(goalId===undefined||registry.field0[goalId].field20!==goalId)throw Error('Canonical registered Sled goal required');
 const links=createNativeReferenceLink(w),notify=createNativePetGoalNotification(w),args=h.registerStackStorage(new Uint8Array(32)),v=createNativeHeapRecordViews(h,args);
 for(let i=0;i<32;i+=4)v.pointers.add(i);
 const second=constructNativeSpriteReference(v.record(16,16)),first=constructNativeSpriteReference(v.record(0,16));
 let argsLive=true,consumed=false,raw=null,goal=null,score,priority={field0:0};
 const p={world:w,pet,sled,id,goalId,planId:sled.execution.field3c68,stateId:sled.execution.field3c6c,rows:[],approach:[],history:[],firstObservedLoss:null,selected:false,error:null,overflow:false,insertions:0};
 globalThis.__sledRideProbe=p;
 try{
  links.assign(first,sled);links.assign(second,w.global66acf8);
  score=createNativeSledBehavior(w).filter(registry.field0[goalId],pet,0,0,priority,first,second);
  if(!(score>0))return {accepted:false,before,score,priority:priority.field0};
  raw=h.registerStackStorage(new Uint8Array(0x190));goal=notify.projectGoal(createNativeHeapRecordViews(h,raw),0x4c);
  createNativeGoalTokens(pet,w).constructParameterizedGoal(goal,goalId,priority.field0,first,second,-1,-1,-1);consumed=true;
  h.releaseStackStorage(args);argsLive=false;p.insertions++;
  createNativeGoalInsertion(pet,w).addGoal(pet.execution.field3d50,goal);
  const current=pet.execution.field3d50.field14[0];
  if(current.field4!==goalId||current.field14!==sled)throw Error('Selected Sled goal not retained');
  p.selected=true;recordCurrent(p);
  return {accepted:true,before,score,priority:priority.field0,goalId,planId:p.planId,stateId:p.stateId,insertions:p.insertions};
 }finally{
  if(argsLive){if(!consumed){links.destroy(first,0);links.destroy(second,0);}h.releaseStackStorage(args);}
  if(goal)notify.destroyGoal(goal);if(raw)h.releaseStackStorage(raw);
 }
}
function snapshot(p){
 const {world:w,pet,sled}=p,s=pet.execution,t=sled.execution,bytes=nativeRuntimeMemoryFor(sled).bytes(sled),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 // Read the real shared allocation, never an object-copy physics projection.
 const goalTarget=s.field3d50.field14[0].field14,ts=goalTarget?.execution;
 const goalTargetInfo=ts?{id:ts.field3694&65535,module:ts.field0?.module?.container??null,rva:ts.field0?.rva??null}:null;
 return {goalTargetInfo,tick:w.getShlGlobals().field368,state:s.field3d04,cues:s.field3068,riding:!!s.flag4b6c,drawFlag:s.flag214,relativeTarget:s.field3b7c.fieldc===sled,target:s.field4b1c===sled,speed:d.getFloat64(0x3bd0,true),angle:d.getFloat64(0x3bd8,true),petRect:rect(s),sledRect:rect(t),frame:t.field3c24.field112,goal:s.field3d50.field14[0].field4,plan:s.field3d50.field14[0].field40.field4,phase:s.field3d50.field14[0].field40.field38};
}
export function* observeState(world,owner,enter,exit,original){
 const p=globalThis.__sledRideProbe;
 if(!p||p.world!==(world?.[Symbol.for('petz.native.scopedWorldTarget')]??world)||owner!==p.pet)return yield* original(owner,enter,exit);
 let row;try{if(p.rows.length>=1500)p.overflow=true;else{row={enter,exit,before:snapshot(p),completed:false};p.rows.push(row);}}catch(e){p.error=String(e.stack??e);}
 try{const result=yield* original(owner,enter,exit);if(row){row.completed=true;try{row.after=snapshot(p);}catch(e){p.error=String(e.stack??e);}}return result;}catch(e){if(row)row.error=String(e.stack??e);throw e;}
}
export function probe(){const p=globalThis.__sledRideProbe;if(!p)throw Error('No Sled probe');recordCurrent(p);return {current:snapshot(p),approach:p.approach,history:p.history,firstObservedLoss:p.firstObservedLoss,rows:p.rows,error:p.error,overflow:p.overflow,stateId:p.stateId,planId:p.planId,goalId:p.goalId};}

// Scalar-only history. Loss is the first OBSERVED replacement, not an assertion
// of the exact native instruction at which another goal replaced this one.
export function recordCurrent(p){
 try{
  const q=snapshot(p),key=JSON.stringify([q.state,q.goal,q.plan,q.phase,q.target,q.riding]);
  if(key!==p.lastHistoryKey){if(p.history.length>=1500)p.overflow=true;else{p.history.push(q);p.lastHistoryKey=key;}}
  if(p.selected&&q.goal!==p.goalId&&p.firstObservedLoss===null)p.firstObservedLoss=Object.freeze({...q,goalTargetInfo:q.goalTargetInfo?Object.freeze({...q.goalTargetInfo}):null});
 }catch(e){p.error=String(e.stack??e);}
}
export function* observeApproach(world,owner,kind,token,original){
 const p=globalThis.__sledRideProbe;
 if(!p||p.world!==(world?.[Symbol.for('petz.native.scopedWorldTarget')]??world)||owner!==p.pet)return yield* original();
 const tokenHeap=nativeRuntimeMemoryFor(token);
 const scalar=()=>{
  const current=snapshot(p);
  if(tokenHeap){try{tokenHeap.bytes(token);}catch(e){if(String(e.message).includes('allocation that has not been freed'))return {current,retired:true};throw e;}}
  return {current,retired:false,id:token.field4,status:token.field34,phase:token.field38,...(kind==='goal'?{retry:token.field134}:{attempts:token.field58}),targetIsSled:token.field14===p.sled};
 };
 let row;
 try{if(p.approach.length>=3000)p.overflow=true;else{row={kind,before:scalar(),completed:false};p.approach.push(row);}recordCurrent(p);}catch(e){p.error=String(e.stack??e);}
 try{const result=yield* original();if(row){row.completed=true;try{row.after=scalar();}catch(e){p.error=String(e.stack??e);}}recordCurrent(p);return result;}
 catch(e){if(row)row.error=String(e.stack??e);throw e;}
}
