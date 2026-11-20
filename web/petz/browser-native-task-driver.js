import {claimNativeTaskContinuation,failNativeTaskContinuation,nativeTaskContinuationPending} from './native-runtime-continuation.js';

// The native call stack remains suspended across durable writes. Each resume
// executes synchronously under the message owner's capability; no native call
// is replayed and no promise enters WndProc.
// A task's modal loops (DialogBox, MessageBox, the retry box and the common
// file dialogs) let the message owner deliver WM_TIMER meanwhile, as the
// original's modal loops do (browser-message-platform.js enterModal); its timer
// is not stopped (keepTimer). A task queued from such a delivery is nested: it
// runs inside the same boundary, and the outer task resumes only after it ends,
// as a DialogBox cannot return while a modal loop above it runs.
export function createBrowserNativeTaskDriver({messages,boundary,persistence,resolveRetry,resolveMessageBox,resolveDialog,resolvePicture,resolveOpenFile,resolveEditorPlaysceneDelete,resolveAssets,handleError,onFailure}){
 if(typeof onFailure!=='function')throw Error('Native task driver requires a host failure owner.');
 const completions=new WeakMap(),nested=new Map(),running=[];let pending=null;
 async function idle(request){for(let set=nested.get(request);set?.size;)await Promise.allSettled([...set]);}
 async function execute(request){
  const resume=operation=>messages.runNativeTaskContinuation(request,operation);
  const modal=resolve=>typeof resolve==='function'?async intent=>{const exit=messages.enterModal();try{const value=await resolve(intent);await idle(request);return value;}finally{exit();}}:resolve;
  running.push(request);
  try{
   const task=claimNativeTaskContinuation(request);
   const iterator={next:value=>resume(()=>task.next(value)),throw:error=>resume(()=>task.throw(error))};
   return await persistence.save(iterator,{resolveRetry:modal(resolveRetry),resolveMessageBox:modal(resolveMessageBox),resolveDialog:modal(resolveDialog),resolvePicture:modal(resolvePicture),resolveOpenFile:modal(resolveOpenFile),resolveEditorPlaysceneDelete,resolveAssets});
  }catch(error){
   if(nativeTaskContinuationPending(request))try{resume(()=>failNativeTaskContinuation(request,error));}catch(unwound){error=unwound;}
   if(typeof handleError!=='function')throw error;
   return resume(()=>handleError(error));
  }finally{running.pop();nested.delete(request);messages.retireNativeTaskContinuation(request);}
 }
 async function run(request){
  messages.claimNativeTaskContinuation(request);
  return boundary.run(()=>execute(request),{keepTimer:true});
 }
 // A nested task holds timer delivery until its own modal loop opens one.
 async function runNested(request){
  messages.claimNativeTaskContinuation(request);const release=messages.holdModal();
  try{return await execute(request);}finally{release();}
 }
 function queue(request){
  if(pending?.request===request)return false;
  const parent=running.at(-1)??null;
  let resolve,reject;const completion=new Promise((yes,no)=>{resolve=yes;reject=no;});
  // Establish completion at queue time, without entering the native task or
  // save boundary inside WndProc. Public actions can now await this ownership.
  const owner={request,completion};
  const accepted=messages.deferNativeTaskContinuation(request,()=>{
   const finish=(callback,value)=>{if(pending===owner)pending=null;callback(value);};
   (parent?runNested:run)(request).then(value=>finish(resolve,value),error=>finish(reject,error));
  });
  if(!accepted)return false;
  if(parent){let set=nested.get(parent);if(!set)nested.set(parent,set=new Set());set.add(completion);completion.then(()=>set.delete(completion),()=>set.delete(completion));}
  else pending=owner;
  completions.set(request,completion);
  completion.catch(error=>onFailure(error));return true;
 }
 function runWhenIdle(operation){
  if(typeof operation!=='function')throw TypeError('Native task boundary requires a public operation.');
  // Invoke directly when idle: a separate resolved-promise wait would leave
  // another gap before the public operation acquires its save boundary.
  return pending?pending.completion.then(()=>runWhenIdle(operation)):operation();
 }
 return {queue,runWhenIdle,completion:request=>completions.get(request)};
}
