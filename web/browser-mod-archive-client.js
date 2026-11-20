import {readModPackageFile} from './browser-mod-pack.js';
import {ModPackError} from './browser-mod-content-types.js';

// A page-side File read/digest cannot be interrupted. A reopened panel waits for its
// predecessor to release the archive instead of admitting two full archives at once.
let fallbackTail=Promise.resolve();
// Like a full package download, a maximum-size archive gets ten minutes. The
// decoder has a separate budget starting at admission, including module startup.
export const MOD_ARCHIVE_READ_MS=600000;
export function createModArchiveReader(WorkerClass=globalThis.Worker,clock=globalThis){
 const active=new Set();
 let closed=false;
 function read(file,options,signal){
  return new Promise((resolve,fail)=>{
   let worker=null,settled=false,timer=null;
   function finish(callback,value){
    if(settled)return;
    settled=true;active.delete(cancel);signal?.removeEventListener('abort',cancel);
    if(timer!==null)clock.clearTimeout(timer);
    if(worker){worker.onmessage=worker.onerror=worker.onmessageerror=null;worker.terminate();}
    callback(value);
   }
   const cancel=()=>finish(fail,new ModPackError('cancelled'));
   if(closed||signal?.aborted){cancel();return;}
   const deadline=clock.performance.now()+MOD_ARCHIVE_READ_MS;
   const expire=()=>finish(fail,new ModPackError('archive-timeout'));
   const complete=value=>clock.performance.now()>=deadline?expire():finish(resolve,value);
   timer=clock.setTimeout(expire,MOD_ARCHIVE_READ_MS);
   active.add(cancel);signal?.addEventListener('abort',cancel,{once:true});
   if(typeof WorkerClass==='function'){
    try{worker=new WorkerClass(new URL('./browser-mod-archive-worker.js',import.meta.url),{type:'module'});}catch{/* Workers unavailable here. */}
   }
   if(!worker){
    const run=fallbackTail.then(()=>{
     if(settled)return;
     if(clock.performance.now()>=deadline){expire();return;}
     return readModPackageFile(file,options);
    });
    fallbackTail=run.then(complete,error=>finish(fail,error));
    return;
   }
   worker.onmessage=({data})=>{
    if(data?.result)complete(data.result);
    else finish(fail,new ModPackError(data?.error?.code??'archive',data?.error?.detail??'archive worker response'));
   };
   worker.onerror=worker.onmessageerror=()=>finish(fail,new ModPackError('archive','archive worker failed'));
   try{worker.postMessage({file,options});}catch(error){finish(fail,error);}
  });
 }
 return {read,close(){closed=true;for(const cancel of active)cancel();}};
}
