// Explicit asynchronous product boundary. No promise enters a native WndProc.
// Posted events retain their order while the native borrowed owners are held.
// keepTimer (a native task): the original keeps its SetTimer while a native
// call runs, so the timer is not killed and restarted around it; a due
// WM_TIMER is delivered once afterwards, or by a modal loop of the task.
export function createBrowserNativeSaveBoundary({container,messages,input,isRunning,start,stop}){
 let saving=false;
 async function run(operation,{keepTimer=false}={}){
  if(saving)throw Error('A native save is already in progress.');
  if(typeof operation!=='function')throw TypeError('Native save requires an operation.');
  saving=true;const running=!keepTimer&&isRunning(),inert=container.inert,focused=container.ownerDocument?.activeElement;let resumeMessages,resumeInput;
  try{
   resumeMessages=messages.suspend();resumeInput=input.suspend();if(!keepTimer)stop();container.inert=true;
   return await operation();
  }finally{
   container.inert=inert;if(!inert&&focused?.isConnected&&container.contains(focused))focused.focus({preventScroll:true});resumeInput?.();
   try{if(running)start();}finally{resumeMessages?.();saving=false;}
  }
 }
 return{run,get saving(){return saving;}};
}
