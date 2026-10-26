// Reached synchronous Win32 readonly file ABI over browser-mounted CRT files.
// Handles belong to this adapter; event/device handles retain their prior owner.
export function createBrowserNativeReadFilePlatform({filesystem,fallback={}}){
 const files=filesystem.hostServices,handles=new WeakMap();let open=0,lastError=null;
 const foreign=(name,...args)=>{if(typeof fallback[name]!=='function')throw Error(`Native read-file platform requires ${name} for foreign operation.`);return fallback[name](...args);};
 const failed=()=>{lastError=6;return 0;};
 function createFileA(path,access,sharing,security,creation,flags,template){
  if((access>>>0)!==0x80000000||sharing!==1||(security!==null&&security!==0)||creation!==3||flags!==0||(template!==null&&template!==0))return foreign('createFileA',path,access,sharing,security,creation,flags,template);
  const file=files.fopen(path,'rb');if(file===null){lastError=2;return 0xffffffff;}const handle=Object.freeze({});handles.set(handle,{file,closed:false});open++;lastError=null;return handle;
 }
 function getFileSize(handle,high){const state=handles.get(handle);if(!state)return foreign('getFileSize',handle,high);if(state.closed){failed();return 0xffffffff;}const position=files.ftell(state.file);if(files.fseek(state.file,0,2)!==0){lastError=87;return 0xffffffff;}const size=files.ftell(state.file);files.fseek(state.file,position,0);if(high!==null&&high!==0)high.value=Math.floor(size/0x100000000);return size>>>0;}
 function readFile(handle,destination,count,read,overlapped){const state=handles.get(handle);if(!state)return foreign('readFile',handle,destination,count,read,overlapped);if(state.closed)return failed();if((overlapped!==null&&overlapped!==0)||!(destination instanceof Uint8Array)||!Number.isInteger(count)||count<0||count>destination.length)throw Error('Native read-file platform requires bounded synchronous buffer.');read.value=files.fread(destination,1,count,state.file);return 1;}
 function closeHandle(handle){const state=handles.get(handle);if(!state)return foreign('closeHandle',handle);if(state.closed)return failed();if(files.fclose(state.file)!==0)return failed();state.closed=true;open--;return 1;}
 return{hostServices:{createFileA,getFileSize,readFile,closeHandle,getLastError:()=>lastError===null?foreign('getLastError'):lastError},diagnostics:()=>({openFiles:open})};
}
