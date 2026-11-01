import {claimNativeTaskContinuation,failNativeTaskContinuation,nativeTaskContinuationPending} from './native-runtime-continuation.js';

// The native call stack remains suspended across durable writes. Each resume
// executes synchronously under the message owner's capability; no native call
// is replayed and no promise enters WndProc.
export function createBrowserNativeTaskDriver({messages,boundary,persistence,resolveRetry,resolveMessageBox,resolveDialog,resolvePicture,resolveOpenFile,handleError,onFailure}){
 if(typeof onFailure!=='function')throw Error('Native task driver requires a host failure owner.');
 const completions=new WeakMap();let pending=null;
 async function run(request){
  messages.claimNativeTaskContinuation(request);
  return boundary.run(async()=>{
   const resume=operation=>messages.runNativeTaskContinuation(request,operation);
   try{
    const task=claimNativeTaskContinuation(request);
    const iterator={next:value=>resume(()=>task.next(value)),throw:error=>resume(()=>task.throw(error))};
    return await persistence.save(iterator,{resolveRetry,resolveMessageBox,resolveDialog,resolvePicture,resolveOpenFile});
   }catch(error){
    if(nativeTaskContinuationPending(request))try{resume(()=>failNativeTaskContinuation(request,error));}catch(unwound){error=unwound;}
    if(typeof handleError!=='function')throw error;
    return resume(()=>handleError(error));
   }finally{messages.retireNativeTaskContinuation(request);}
  });
 }
 function queue(request){
  if(pending?.request===request)return false;
  let resolve,reject;const completion=new Promise((yes,no)=>{resolve=yes;reject=no;});
  // Establish completion at queue time, without entering the native task or
  // save boundary inside WndProc. Public actions can now await this ownership.
  const owner={request,completion};
  const accepted=messages.deferNativeTaskContinuation(request,()=>{
   const finish=(callback,value)=>{if(pending===owner)pending=null;callback(value);};
   run(request).then(value=>finish(resolve,value),error=>finish(reject,error));
  });
  if(!accepted)return false;
  pending=owner;completions.set(request,completion);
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
