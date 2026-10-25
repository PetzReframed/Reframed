//402390..402424. Only native ErrorType exceptions are caught by the original
// WndProc; implementation faults must propagate. The fixed6587c0 Application
// owner is distinct from the object returned by478410.
export function createNativeApplicationWindowProcedure(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native application window procedure requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native application window procedure requires synchronous ${name}.`);return value;};
 function dispatch(hwnd,message,wParam,lParam){
  if(!world.global6587c0)throw Error('Native application window procedure requires global6587c0.');
  try{return call('dispatchNativeApplicationMessage403590',world.global6587c0,hwnd,message,wParam,lParam);}
  catch(error){return handleError(error);}
 }
 function handleError(error){if(!Number.isInteger(error?.nativeCode))throw error;const code=error.nativeCode;world.global6587c0.field14=code;world.global6587c0.flag11=1;call('postQuitMessage',0);call('nativeApplicationDiagnostic',0x63abdc,code);return 0;}
 return{dispatch,handleError};
}
