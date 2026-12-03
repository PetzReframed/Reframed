import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {connectBrowserPageWorker} from '../../web/petz/browser-native-application-host.js';
import {connectBrowserWorkerPage} from '../../web/petz/browser-worker-bridge.js';

// Only this fixture's game realm has its timer wrapped. Identify the sampler
// at registration, then count deliveries of exactly that function by identity.
function observe(container,presenter,gate){
 const schedule=globalThis.setTimeout,doc=container.ownerDocument;
 const backing=doc.createElement('canvas'),visible=doc.createElement('canvas');
 backing.width=visible.width=4;backing.height=visible.height=4;
 let idle=null,count=0,identifying=false;
 globalThis.setTimeout=function(fn,delay,...args){
  if(!idle&&identifying&&delay===2&&fn.name==='idle')idle=fn;
  if(fn!==idle||!idle)return schedule.call(this,fn,delay,...args);
  return schedule.call(this,(...values)=>{count++;return fn(...values);},delay,...args);
 };
 const events=[];
 const input=createBrowserApplicationInputPlatform({container,onVisibilityChange:hidden=>{
  if(gate)presenter.setPageHidden(hidden);
  events.push({hidden,count,at:performance.now()});
 }});
 const poses=presenter.poses({world:{},heap:{},surface:{}});
 identifying=true;
 try{presenter.bind(backing,visible);}finally{identifying=false;}
 return {
  sample:()=>({count,events:events.slice(),sampling:poses.stats().idleSampling,at:performance.now(),
   identified:idle!==null,worker:typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope}),
  finish(){input.dispose();presenter.unbind(backing);presenter.dispose?.();globalThis.setTimeout=schedule;}
 };
}

if(typeof document==='undefined'){
 let bridge,observer;
 self.onmessage=({data})=>{
  if(data.w!==undefined){bridge.dispatch(data);return;}
  try{
   if(data.command==='start'){
    bridge=connectBrowserWorkerPage(data);observer=observe(bridge.container,bridge.presenter(),data.gate);
   }
   const result=observer.sample();
   if(data.command==='finish')observer.finish();
   bridge.flush();self.postMessage({k:'probe',result});
  }catch(error){self.postMessage({k:'probe',error:String(error.stack??error)});}
 };
}

export async function startProbe(worker,gate){
 const container=document.body;
 if(!worker){
  const observer=observe(container,createBrowserFramePresenter(window),gate);
  return {sample:observer.sample,finish:observer.finish};
 }
 const thread=new Worker(import.meta.url,{type:'module'});
 let pending;
 const bridge=connectBrowserPageWorker({view:window,worker:thread,roots:{container},onMessage:data=>{
  if(data.k==='probe'&&pending){data.error?pending.reject(Error(data.error)):pending.resolve(data.result);}
 }});
 thread.onerror=e=>pending?.reject(Error(e.message));
 async function command(name){
  let timeout;
  try{return await new Promise((resolve,reject)=>{
   pending={resolve,reject};
   timeout=setTimeout(()=>reject(Error('Worker probe command timed out: '+name)),10000);
   thread.postMessage({command:name,...(name==='start'?{buffer:bridge.buffer,roots:bridge.roots,gate}:{})});
  });}finally{clearTimeout(timeout);pending=null;}
 }
 try{await command('start');}catch(error){bridge.dispose();thread.terminate();throw error;}
 return {sample:()=>command('sample'),async finish(){try{await command('finish');}finally{bridge.dispose();thread.terminate();}}};
}
