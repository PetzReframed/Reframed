import {readModPackageFile} from './browser-mod-pack.js';

export async function readModArchiveMessage({file,options},post){
 try{
  const result=await readModPackageFile(file,options),record=result.pack??result;
  const buffers=new Set([record.manifestBytes.buffer]);
  for(const [,member] of record.files)buffers.add(member.buffer);
  post({result},[...buffers]);
 }catch(error){
  post({error:{code:error.code??'archive',detail:String(error.detail??error.message).slice(0,160)}});
 }
}

if(typeof DedicatedWorkerGlobalScope!=='undefined'&&globalThis instanceof DedicatedWorkerGlobalScope){
 globalThis.onmessage=event=>readModArchiveMessage(event.data,(data,transfer)=>globalThis.postMessage(data,transfer));
}
