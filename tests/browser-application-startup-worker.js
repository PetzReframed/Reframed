// Runs the Application startup regression inside a dedicated worker with the
// production page bridge (check_browser_application_startup.py --worker).
import {connectBrowserWorkerPage} from '../web/browser-worker-bridge.js';
import {runApplicationStartupCase} from './browser-application-startup-fixture.mjs';
// Imported on demand by the composition; loaded here while the page is online.
import '../web/native-renderer-margin-initialization.js';

let bridge=null;
const plain=value=>JSON.parse(JSON.stringify(value,(_k,v)=>typeof v==='function'||typeof v==='bigint'?undefined:v));
self.onmessage=async({data})=>{
 if(data.w!==undefined){bridge.dispatch(data);return;}
 if(data.k!=='run')return;
 bridge=connectBrowserWorkerPage({buffer:data.buffer,roots:data.roots});
 try{
  const result=await runApplicationStartupCase(data.payload,bridge.container,{updateCount:data.updateCount,virtualTime:data.virtualTime,speed:data.speed??1,deferredRefresh:data.deferredRefresh,optionStorage:bridge.optionStorage,audioContext:bridge.audioContext,framePresenter:bridge.presenter()});
  bridge.flush();self.postMessage({k:'done',result:plain(result)});
 }catch(error){bridge.flush();self.postMessage({k:'done',error:`${error?.message}\n${error?.stack}`});}
};
// Every static import has evaluated: the page may now go offline.
self.postMessage({k:'ready'});
