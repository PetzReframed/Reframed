// Port testing controls. The Application owns scheduling and native task
// execution; this controller never changes pet state or advances a fake clock.
// step must deliver one real native timer operation at the caller's safe boundary.
export function createBrowserDebugOptions({snapshot,start,stop,step=null,isBusy=()=>false,geometry=null}={}){
 for(const [name,value]of Object.entries({snapshot,start,stop,isBusy}))if(typeof value!=='function')throw TypeError(`Debug options requires ${name}.`);
 if(step!==null&&typeof step!=='function')throw TypeError('Debug step must be a function.');
 if(geometry!==null&&(typeof geometry.shown!=='function'||typeof geometry.set!=='function'))throw TypeError('Debug geometry requires shown and set.');
 let pending=null;
 function status(){
  const current=snapshot();if(!current||typeof current!=='object'||current?.then)throw TypeError('Debug options requires a synchronous runtime snapshot.');
  // Detached, JSON-compatible diagnostics work identically across the worker
  // bridge and main-thread runtime and cannot mutate native ownership records.
  const runtime=JSON.parse(JSON.stringify(current)),ready=runtime.state==='initialized',running=ready&&runtime.loop?.running===true,busy=pending!==null||Boolean(isBusy());
  const shown=geometry===null?null:geometry.shown();if(geometry!==null&&typeof shown!=='boolean')throw TypeError('Debug geometry requires a boolean visibility state.');
  return{ready,running,paused:ready&&!running,busy,pending,canPause:ready&&running&&!busy,canResume:ready&&!running&&!busy,canStep:ready&&!running&&!busy&&step!==null,geometry:shown,canSetGeometry:ready&&!busy&&geometry!==null,runtime};
 }
 async function perform(name,operation){
  const before=status(),allowed=before[name==='geometry'?'canSetGeometry':name==='pause'?'canPause':name==='resume'?'canResume':'canStep'];
  if(!allowed)throw Error(!before.ready?'Debug controls require an initialized game.':before.busy?'The game is busy. Try again when the current operation finishes.':name==='geometry'?'Room boundary overlay is unavailable.':name==='step'&&step===null?'Single-step is unavailable.':name==='pause'?'The simulation is already paused.':'Pause the simulation before using this control.');
  pending=name;
  try{await operation();}finally{pending=null;}
  return status();
 }
 async function setGeometry(value){if(typeof value!=='boolean')throw TypeError('Debug geometry visibility must be a boolean.');return perform('geometry',()=>geometry.set(value));}
 return Object.freeze({status,pause:()=>perform('pause',stop),resume:()=>perform('resume',start),step:()=>perform('step',step),setGeometry,diagnosticsText:()=>JSON.stringify(status(),null,2)});
}

// Keep already-synthesized WM_TIMER and native input queued while paused.
// Public save/step/close operations temporarily release this ownership before
// acquiring the Application's existing asynchronous boundary, then restore it.
export function createBrowserDebugPauseBoundary({messages,input,start,stop,canHold=()=>true}={}){
 let paused=false,resumeMessages=null,resumeInput=null,active=0;
 function release(){const i=resumeInput,m=resumeMessages;resumeInput=resumeMessages=null;try{i?.();}finally{m?.();}}
 function hold(){if(!paused||active||resumeMessages||!canHold())return;const m=messages.suspend();try{const i=input.suspend();resumeMessages=m;resumeInput=i;}catch(error){m();throw error;}}
 function pause(){stop();paused=true;try{hold();}catch(error){paused=false;throw error;}}
 function resume(){paused=false;release();start();}
 function run(operation){active++;if(active===1)release();let result;try{result=operation();}catch(error){active--;hold();throw error;}return Promise.resolve(result).finally(()=>{active--;hold();});}
 return Object.freeze({pause,resume,run,get paused(){return paused;},get active(){return active!==0;}});
}

// The first synchronous portion of a manual timer delivery needs the same
// native exception handler as WndProc. Resumable portions retain the existing
// native task driver's error owner instead of reporting the failure twice.
export function runBrowserDebugStep(operation,{handleError,onFailure}){
 try{return operation();}catch(error){try{return handleError(error);}catch(failure){onFailure(failure);throw failure;}}
}
