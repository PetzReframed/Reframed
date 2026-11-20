import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Static settings initialization477800 and complete read477e40. The registry
// and CRT file operations are platform inputs; absent values retain output.
export function createNativeOptionStorage(world){
 const fail=name=>{throw new Error(`Native option storage requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=value=>nativeRuntimeMemoryFor(value)?.bytes(value)??(ArrayBuffer.isView(value)?new Uint8Array(value.buffer,value.byteOffset,value.byteLength):fail('byte storage'));
 function ansi(value){if(typeof value==='string')return value.split('\0')[0];const data=bytes(value),end=data.indexOf(0);if(end<0)fail('terminated ANSI text');return String.fromCharCode(...data.subarray(0,end));}
 function initialize(owner){
  const data=bytes(owner);if(data.length<0x3000)fail('three 4096-byte settings names');
  for(const [offset,text] of [[0,'Software\\StudioMythos\\Petz 5'],[0x1000,'4.00.00'],[0x2000,'Software\\StudioMythos\\Petz 5\\4.00.00']]){for(let i=0;i<text.length;i++)data[offset+i]=text.charCodeAt(i);data[offset+text.length]=0;}
  return owner;
 }
 function read(owner,name,destination,size,_type,readOnly){
  // The original copies the value name before its receiver/output guards.
  const key=ansi(name);if(destination===null||destination===0)return false;
  const path=ansi(bytes(owner).subarray(0x2000));if(path==='')return false;
  const handle={field0:null},access=(Number(readOnly)&255)!==0?0x20019:0xf003f;
  let status=call('regOpenKeyExA',0x80000002,path,0,access,handle);
  if(status!==0)return false;
  if((size>>>0)<=2048){const count=new Uint32Array([size>>>0]);status=call('regQueryValueExA',handle.field0,key,null,null,bytes(destination),count);}
  else{
   const fileName=new Uint8Array(260),count=new Uint32Array([260]);status=call('regQueryValueExA',handle.field0,key,null,null,fileName,count);
   if(status===0){
    const file=call('fopen',ansi(fileName),'rb');
    if(file!==null&&file!==0&&call('fread',bytes(destination),1,size>>>0,file)===(size>>>0)&&call('fgetc',file)===-1&&call('fclose',file)===0)status=0;
    else status=0x3f4;
   }else status=0x3f4;
  }
  call('regCloseKey',handle.field0);return status===0;
 }
 return {initialize,read,hostServices:{readNativeAreaHelpOption:read}};
}
