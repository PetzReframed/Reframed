// Coalesced real-time autosaving. The application polls at completed native
// message boundaries; this owner creates no timer or concurrent native task.
// Leave save (port addition): requestNow(true), when the page is hidden, makes
// the save due at once; the application's next poll runs it at the same safe
// boundary as any other. It is refused while a save is running, while a leave
// request is already waiting, and within LEAVE_SAVE_MIN_GAP of the last save or
// arming, so a page flickering between hidden and shown saves no more often
// than that. requestNow(false), when the page is shown again, puts back the
// deadline a request that has not been served replaced.
// LEAVE_SAVE_NEEDS_AUTOSAVE: a player who turned autosaving off saves by hand,
// so a leave request is refused then. Set it to false to save on leave anyway.
const LEAVE_SAVE_NEEDS_AUTOSAVE=true,LEAVE_SAVE_MIN_GAP=5000;
export function createBrowserPetAutosave({settings,now=()=>performance.now(),tick=()=>null,canSave,runWhenIdle,save,onStatus=()=>{}}){
 let deadline=null,armedAt=null,pending=null,disposed=false,blocked=false,leave=null;
 let status={state:'idle',attempts:0,completed:0,saved:0,failed:0,error:null,durationMs:null,lastStartedAt:null,lastCompletedAt:null,tickBefore:null,tickAfter:null};
 const snapshot=()=>({...status,...settings.snapshot(),armedAt,nextDueAt:deadline}),publish=()=>onStatus(snapshot());
 const reset=()=>{armedAt=now();deadline=armedAt+settings.snapshot().intervalSeconds*1000;blocked=false;leave=null;};
 const enabled=()=>settings.snapshot().enabled||(leave!==null&&!LEAVE_SAVE_NEEDS_AUTOSAVE);
 const unsubscribe=settings.subscribe(()=>{reset();if(status.state!=='saving'){status={...status,state:'idle',error:null};publish();}});
 function manualSaved(result){if(result?.cancelled||result?.failed)return;reset();status={...status,state:'idle',error:null};publish();}
 function requestNow(hidden=true){
  if(!hidden){if(leave){deadline=leave.deadline;blocked=leave.blocked;leave=null;}return false;}
  if(disposed||pending||leave||(LEAVE_SAVE_NEEDS_AUTOSAVE&&!settings.snapshot().enabled))return false;
  if(armedAt!==null&&now()-armedAt<LEAVE_SAVE_MIN_GAP)return false;
  leave={deadline,blocked};deadline=now();armedAt??=deadline;blocked=false;return true;
 }
 function poll(){
  if(disposed||pending||blocked||!enabled())return pending;
  if(deadline===null){reset();return null;}
  if(now()<deadline||!canSave())return null;
  // Queue behind an already-owned native continuation, then recheck settings,
  // Close, input and modal state before taking the save boundary.
  let resolve;pending=new Promise(done=>{resolve=done;});const operation=pending;
  const finish=()=>{pending=null;resolve();};
  try{
   Promise.resolve(runWhenIdle(async()=>{
    if(disposed||blocked||!enabled()||now()<deadline||!canSave())return;
    const started=now();status={...status,state:'saving',attempts:status.attempts+1,saved:0,failed:0,error:null,lastStartedAt:started,tickBefore:tick()};publish();
    try{
     const result=await save();status={...status,...result,state:result.failed?'failed':'saved',completed:status.completed+(result.failed?0:1)};blocked=Boolean(result.failed);
    }catch(error){blocked=true;status={...status,state:'failed',failed:Math.max(1,status.failed),error:String(error?.message??error)};}
    finally{status={...status,lastCompletedAt:now(),durationMs:now()-started,tickAfter:tick()};armedAt=now();deadline=armedAt+settings.snapshot().intervalSeconds*1000;leave=null;publish();}
   })).then(finish,error=>{blocked=true;status={...status,state:'failed',error:String(error?.message??error)};publish();finish();});
  }catch(error){blocked=true;status={...status,state:'failed',error:String(error?.message??error)};publish();finish();}
  return operation;
 }
 return{poll,snapshot,manualSaved,requestNow,dispose(){disposed=true;unsubscribe();},get pending(){return pending;}};
}
