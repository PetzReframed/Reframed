// Browsers expose no Win32 device namespace. Preserve the native failed-open
// contract for MMouse.VxD, without pretending a driver or handle exists.
// lastError is the thread's shared Win32 last-error slot; other opens leave it
// to the platform that serves them.
export function createBrowserDevicePlatform({fallback={},debug=message=>console.debug(message),lastError={value:0}}={}){
 if(typeof debug!=='function')throw TypeError('Browser device platform requires synchronous diagnostics.');
 const delegate=(name,...args)=>{if(typeof fallback[name]!=='function')throw Error(`Browser device platform requires ${name} for nondevice operation.`);return fallback[name](...args);};
 function createFileA(path,access,sharing,security,creation,flags,template){
  if(path!=='\\\\.\\MMouse.VxD')return delegate('createFileA',path,access,sharing,security,creation,flags,template);
  if(access!==0||sharing!==0||(security!==null&&security!==0)||creation!==1||flags!==0x4000000||(template!==null&&template!==0))throw Error('Browser device platform requires original MMouse open arguments.');
  lastError.value=50;return 0xffffffff; // ERROR_NOT_SUPPORTED / INVALID_HANDLE_VALUE
 }
 function getLastError(){return lastError.value;}
 function outputDebugStringA(message){if(typeof message!=='string')throw TypeError('Browser debug output requires text.');const result=debug(message);if(result?.then)throw Error('Browser debug output must be synchronous.');}
 function deviceIoControl(){throw Error('Browser device platform has no acquired device handles.');}
 return{hostServices:{createFileA,getLastError,outputDebugStringA,deviceIoControl}};
}
