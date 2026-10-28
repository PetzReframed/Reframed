// Resumable native execution owns its existing generator and first yielded
// platform intent. Resumption never re-enters or replays the native caller.
const continuations=new WeakMap();
const fail=message=>{throw Error(`Native continuation requires ${message}.`);};
const state=value=>continuations.get(value)??fail('its opaque owned task');
function iterator(value){if(!value||typeof value.next!=='function'||typeof value.throw!=='function')fail('synchronous generator iterator');return value;}
function step(value){if(!value||typeof value!=='object'||value.then||typeof value.done!=='boolean')fail('synchronous iterator result');return value;}
export const isNativeTaskContinuation=value=>value!==null&&typeof value==='object'&&continuations.has(value);
// Settle one already-called task-capable boundary without replaying its caller.
export function* resolveNativeTaskResultTask(value){
 if(value?.then)fail('synchronous task result, not a Promise');
 if(isNativeTaskContinuation(value))return yield* claimNativeTaskContinuation(value);
 if(value&&typeof value.next==='function'&&typeof value.throw==='function')return yield* value;
 return value;
}
// Explicit native call stack. Inside driveNativeTaskCallsTask, a call made
// through callNativeTaskResultTask is yielded to the driver instead of being
// delegated with yield*: the caller's generators stay suspended (off the
// JavaScript stack) while the callee runs as the driver's next frame, then
// resume with its value or failure, in the order yield* gives. Native mutual
// recursion that the original keeps on its 1 MB stack, such as a plan
// re-entering the state machine on each immediate arrival, then costs one call's
// JavaScript frames instead of all of them (a worker's stack overflowed at 32
// such levels). Platform intents pass through the driver unchanged, so callers
// iterating the driven task see only those. runNativeTask also accepts calls.
const calls=new WeakSet();let driving=0;
function* callFrames(frames){
 let method='next',input;
 for(;;){
  const frame=frames[frames.length-1];let result;driving++;
  try{result=step(frame[method](input));}
  catch(error){frames.pop();if(frames.length===0)throw error;method='throw';input=error;continue;}
  finally{driving--;}
  if(result.done){frames.pop();if(frames.length===0)return result.value;method='next';input=result.value;continue;}
  if(calls.has(result.value)){frames.push(result.value.task);method='next';input=undefined;continue;}
  try{input=yield result.value;method='next';}catch(error){input=error;method='throw';}
 }
}
export function* driveNativeTaskCallsTask(task){iterator(task);return driving>0?yield* task:yield* callFrames([task]);}
export function* callNativeTaskResultTask(value){
 if(driving>0&&value&&typeof value.next==='function'&&typeof value.throw==='function'&&!isNativeTaskContinuation(value)){const call=Object.freeze({kind:'native-task-call',task:value});calls.add(call);return yield call;}
 return yield* resolveNativeTaskResultTask(value);
}
export function runNativeTask(task){iterator(task);let first=step(task.next());if(!first.done&&calls.has(first.value)){task=callFrames([task,first.value.task]);first=step(task.next());}if(first.done)return first.value;const result=Object.freeze({kind:'native-task-continuation'});continuations.set(result,{task,first,claimed:false,pending:true});return result;}
export function runNativeSynchronousTask(task){const result=runNativeTask(task);if(isNativeTaskContinuation(result)){const error=Error('Native synchronous task reached an asynchronous platform intent.');error.continuation=result;throw error;}return result;}
export function claimNativeTaskContinuation(value){const s=state(value);if(s.claimed||!s.pending)fail('one claim of a pending task');s.claimed=true;let initial=true;
 const advance=(method,input)=>{if(!s.pending)fail('pending task before resumption');try{const result=step(s.task[method](input));if(result.done)s.pending=false;return result;}catch(error){s.pending=false;throw error;}};
 return Object.freeze({next(input){if(initial){if(!s.pending)fail('pending task before initial intent');initial=false;return s.first;}return advance('next',input);},throw(error){initial=false;return advance('throw',error);},[Symbol.iterator](){return this;}});
}
export function failNativeTaskContinuation(value,error){const s=state(value);if(!s.pending)fail('pending task before failure');try{const result=step(s.task.throw(error));if(!result.done)fail('non-yielding failure unwind');}finally{s.pending=false;}throw error;}
export function nativeTaskContinuationPending(value){return state(value).pending;}
