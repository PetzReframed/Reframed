import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeModuleLoading} from './native-module-loading.js';
//477ab0..477e34, plus441840/490540 filename filtering. All platform file/
//registry calls preserve actual return status and ownership; no OS writes here.
export function createNativeOptionWriting(world){
 const fail=name=>{throw Error(`Native option writing requires ${name}.`);},nil=x=>x===null||x===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=value=>nativeRuntimeMemoryFor(value)?.bytes(value)??(value instanceof Uint8Array?value:fail('actual byte storage'));
 function text(value){if(typeof value==='string')return value.split('\0')[0];const b=bytes(value),end=b.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,end));}
 function write(owner,name,source,size,type){
  if(world.retiringDormantRoom)return;
  const heap=nativeRuntimeMemoryFor(owner);if(!heap)fail('shared settings storage');
  const raw=heap.registerStackStorage(new Uint8Array(0x310)),handle={field0:null},count=new Uint32Array([260]);
  const put=(offset,value)=>{const valueText=text(value);for(let i=0;i<=valueText.length;i++){if(offset+i>=raw.length)fail('reached automatic byte');raw[offset+i]=i===valueText.length?0:valueText.charCodeAt(i);}return raw.subarray(offset);};
  const nameText=()=>text(raw.subarray(8));
  const create=path=>call('regCreateKeyExA',0x80000002,path,0,null,0,0xf003f,null,handle,null);
  const set=(name,data,length,kind)=>call('regSetValueExA',handle.field0,name,0,kind,data,length);
  const resolve=name=>createNativeModuleLoading(world).resolve(name,null);
  try{
   put(8,name);
   if(nil(source)||text(bytes(owner).subarray(0x2000))===''){heap.releaseStackStorage(raw);return;}
   if(create(text(bytes(owner).subarray(0x2000)))===0){
    if((size>>>0)<=2048)set(nameText(),bytes(source),size>>>0,type);
    else{
     const filename=raw.subarray(0x108,0x20c);let file=null;
     const status=call('regQueryValueExA',handle.field0,nameText(),null,null,filename,count);
     // Source captures fopen once and reuses it across path-resolution callbacks.
     const fopen=world.fopen;if(typeof fopen!=='function')fail('fopen');
     const open=path=>{const f=fopen.call(world,path,'wb');if(f?.then)fail('synchronous fopen');if(f===undefined)fail('file handle or NULL');return f;};
     if(status===0)file=open(text(filename));
     let mayWrite=true;
     if(nil(file)){
      call('createDirectoryA',text(resolve('\\Resource\\Keys')),null);
      put(0x20c,nameText());const original=text(raw.subarray(0x20c));let end=original.length;while(end&&original.charCodeAt(end-1)===32)end--;
      const clean=original.slice(0,end).split('').filter(c=>!('\\/:*?<>|"'.includes(c))).join('');put(0x20c,clean);
      put(0x108,`\\Resource\\Keys\\${text(raw.subarray(0x20c))}.lkv`);
      const path=resolve(raw.subarray(0x108));file=open(text(path));
      if(!nil(file))mayWrite=set(nameText(),bytes(path),text(path).length+1,1)===0;
     }
     if(!nil(file)){
      if(mayWrite&&call('fwrite',bytes(source),1,size>>>0,file)===(size>>>0)&&call('fclose',file)===0)file=null;
      if(!nil(file))call('fclose',file);
     }
    }
    call('regCloseKey',handle.field0);
   }
   // This registration runs even if opening the application's own key failed.
   if(nameText()==='Petz Root Path'&&create('SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Petz 5.exe')===0){
    if(set('Path',bytes(source),size>>>0,1)===0){put(0x108,text(source)+'\\Petz 5.exe');const path=raw.subarray(0x108);set(null,path,text(path).length+1,1);}
    call('regCloseKey',handle.field0);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return {write,hostServices:{writeNativeShellOption477ab0:write}};
}
