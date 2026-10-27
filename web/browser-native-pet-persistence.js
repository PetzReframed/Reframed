import {nativeUnixTime} from './browser-system-time.js';
// Drives native 4d9d20 yielded writes across the durable browser boundary.
// Files become visible to the native scanner only after the head transaction.
// File times are the native signed32-bit time_t, wrapped after 2038 like time().
export async function createBrowserNativePetPersistence({store,filesystem,now=Date.now}){
 const heads=new Map();for(const file of await store.loadFiles()){filesystem.mountFile(file);heads.set(file.key,file);}
 async function save(iterator,{resolveRetry,resolveMessageBox,resolveDialog}={}){
  let step=iterator.next(),writeError=null;
  while(!step.done){const intent=step.value;
   if(intent.kind==='write'){
    const name=intent.name+'.pet';if(intent.relativePath!=='\\Adopted Petz\\'+name)throw Error('Native save requires its original adopted-pet filename.');
    const key=name.toLowerCase(),prior=heads.get(key),seconds=nativeUnixTime(now()),stat={ctime:prior?.stat.ctime??seconds,mtime:seconds};let committed;
    try{committed=await store.commit({name,bytes:intent.bytes,stat,expectedId:prior?.id??null});writeError=null;}
    catch(error){writeError=error;step=iterator.next(false);continue;}
    heads.set(key,committed);filesystem.mountFile({path:committed.path,bytes:intent.bytes,stat:committed.stat});step=iterator.next(true);
   }else if(intent.kind==='retry-dialog'){
    if(typeof resolveRetry!=='function')throw Error('Native failed save requires its retry-dialog owner.');
    step=iterator.next(await resolveRetry(intent,writeError));
   }else if(intent.kind==='message-box'){
    if(typeof resolveMessageBox!=='function')throw Error('Native message box requires its dialog owner.');
    step=iterator.next(await resolveMessageBox(intent));
   }else if(intent.kind==='dialog'){
    if(typeof resolveDialog!=='function')throw Error('Native modal dialog requires its dialog owner.');
    step=iterator.next(await resolveDialog(intent));
   }else throw Error('Unknown native save intent.');
  }
  return step.value;
 }
 return{save};
}
