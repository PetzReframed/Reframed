import {createNativeApplicationWindowProcedure} from './native-application-window-procedure.js';
import {createNativeApplicationClose} from './native-application-close.js';
// Product async boundary around native405240 and the retained402fb0 snapshot.
// No later command or fast timer tail runs until each actual modal returns.
// Teardown belongs to the caller, strictly after this continuation completes.
export async function runBrowserNativeCloseConfirmation({world,application,request=null,resolveMessageBox,runContinuation}){
 let command=request?.commands;
 try{for(;;){
  const current=command;
  let confirmation;
  try{
   confirmation=createNativeApplicationClose(world).close(current?current.application:application,current?current.window:world.getShlGlobals().field544);
   let step=confirmation.next();while(!step.done)step=confirmation.next(await resolveMessageBox(step.value));
  }catch(error){if(confirmation){try{confirmation.throw(error);}catch(failure){error=failure;}}if(current?.pending)current.fail(error);throw error;}
  if(!current)break;
  command=runContinuation(()=>current.resume());
  if(!command){runContinuation(()=>request.finish());break;}
 }
 // The suspended call still belongs to the original WndProc ErrorType catch.
 }catch(error){if(!request)throw error;createNativeApplicationWindowProcedure(world).handleError(error);}
 return Boolean(application.flag11);
}
