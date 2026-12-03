// Runs the Application startup regression inside a dedicated worker with the
// production page bridge (check_browser_application_startup.py --worker).
import {connectBrowserWorkerPage} from '../../web/petz/browser-worker-bridge.js';
import {runApplicationStartupCase} from './browser-application-startup-fixture.mjs';
// Imported on demand by the composition; loaded here while the page is online.
import '../../web/petz/native-renderer-margin-initialization.js';
import {nativeWasmKernels,nativeWasmKernelsLoaded} from '../../web/petz/native-wasm-kernels.js';

let bridge=null;
const plain=value=>JSON.parse(JSON.stringify(value,(_k,v)=>typeof v==='function'||typeof v==='bigint'?undefined:v));
self.onmessage=async({data})=>{
 if(data.w!==undefined){bridge.dispatch(data);return;}
 if(data.k!=='run')return;
 bridge=connectBrowserWorkerPage({buffer:data.buffer,roots:data.roots});
 try{
  const result=await runApplicationStartupCase(data.payload,bridge.container,{updateCount:data.updateCount,virtualTime:data.virtualTime,speed:data.speed??1,deferredRefresh:data.deferredRefresh,closeAfterRun:data.closeAfterRun??false,trace:data.trace??false,replayFiles:data.replayFiles,replayWorkload:data.replayWorkload,restoredRoomSet:data.restoredRoomSet,firstMeasured:data.firstMeasured,allocationPort:data.allocationPort,replayEndpointsOnly:data.replayEndpointsOnly,travel:data.travel,seededUuids:data.seededUuids,optionStorage:bridge.optionStorage,audioContext:bridge.audioContext,framePresenter:bridge.presenter()});
  bridge.flush();self.postMessage({k:'done',result:plain(result)});
 }catch(error){bridge.flush();self.postMessage({k:'done',error:`${error?.message}\n${error?.stack}`});}
};
// Install the handler first, then settle the asynchronous loader before the page
// goes offline. Static import evaluation alone does not establish WASM readiness.
const wasmMode=new URL(self.location.href).searchParams.get('wasm_mode')??'on';
nativeWasmKernelsLoaded.then(()=>{
 const wasm={ready:nativeWasmKernels.ready,simd:nativeWasmKernels.simd};
 if(!['on','off'].includes(wasmMode)||wasm.ready!==(wasmMode==='on'))throw Error('Worker WASM readiness differs from requested mode');
 self.postMessage({k:'ready',wasm});
}).catch(error=>self.postMessage({k:'ready',error:error.message}));
