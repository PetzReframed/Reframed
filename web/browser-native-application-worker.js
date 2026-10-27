// Dedicated worker that owns one native Application, its message queue, timers
// and native drawing. Page objects (the game container, its document and
// window, option storage, the viewport) are synchronous remote proxies; the page
// presents canvases and forwards events. See browser-native-application-host.js.
import {createBrowserRemoteWorkerChannel} from './browser-remote-channel.js';
import {createBrowserRemoteWorkerObjects} from './browser-remote-objects.js';
import {createBrowserWorkerCanvases} from './browser-worker-canvas.js';
import {createBrowserRemoteAudioContext} from './browser-remote-audio.js';
import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {loadNativeApplicationPayload} from './native-application-loader.js';

let objects=null,channel=null,application=null,snapshotTimer=0;
const closeRequests=new Map();let nextCloseRequest=1;
const post=(message,transfer=[])=>self.postMessage(message,transfer);
const failure=error=>({m:String(error?.message??error),n:error?.name??'Error',s:String(error?.stack??'')});
function publishSnapshot(){if(application)post({k:'snapshot',v:JSON.parse(JSON.stringify(application.snapshot()))});}

async function create({buffer,roots,uiConfiguration,storageNamespace}){
 channel=createBrowserRemoteWorkerChannel(buffer,{poke:()=>post({k:'poke'}),handle:request=>objects.invoke(request)});
 const canvases=createBrowserWorkerCanvases({send:(canvas,bitmap)=>post({k:'frame',i:objects.handleOf(canvas),b:bitmap},[bitmap])});
 objects=createBrowserRemoteWorkerObjects({call:message=>channel.call(message),canvasFactory:proxy=>canvases.wrap(proxy)});
 const container=objects.proxy(roots.container),optionStorage=objects.proxy(roots.optionStorage),viewport=objects.proxy(roots.viewport,{f:1});
 const audioContext=createBrowserRemoteAudioContext(objects.proxy(roots.audioContext));
 const [{createBrowserNativeApplication},payload,petStorage]=await Promise.all([import('./browser-native-application.js'),loadNativeApplicationPayload(),openBrowserNativePetStorage()]);
 application=await createBrowserNativeApplication({uiConfiguration,payload,container,optionStorage,audioContext,petStorage,storageNamespace,framePresenter:canvases.presenter(),
  viewport:()=>viewport(),
  onFailure:error=>{publishSnapshot();post({k:'failure',e:failure(error)});},
  onCloseRequest:request=>{const id=nextCloseRequest++;closeRequests.set(id,request);post({k:'closeRequest',i:id});}});
 snapshotTimer=setInterval(publishSnapshot,50);
}

const commands={
 create,
 initialize:()=>application.initialize(),
 start:()=>application.start(),
 stop:()=>application.stop(),
 savePets:()=>application.savePets(),
 close:async id=>{const request=id===null?null:closeRequests.get(id);try{return await application.close(request);}finally{closeRequests.delete(id);}},
 failCloseRequest:(id,error)=>{const request=closeRequests.get(id);closeRequests.delete(id);request.commands.fail(Object.assign(Error(error.m),{name:error.n}));},
};

self.onmessage=async({data})=>{
 if(data.w!==undefined){
  // Page-dispatched listener or callback: one worker task per invocation.
  try{objects.invoke(data);}catch(error){self.reportError(error);}
  finally{objects.flush();if(data.e)channel.completeEvent(data.e);}
  return;
 }
 if(data.k!=='command')return;
 try{const value=await commands[data.name](...data.args);objects?.flush();publishSnapshot();post({k:'result',i:data.i,v:value===undefined?null:JSON.parse(JSON.stringify(value))});}
 catch(error){objects?.flush();publishSnapshot();post({k:'result',i:data.i,e:failure(error)});}
};
self.addEventListener('error',event=>{post({k:'failure',e:failure(event.error??event.message)});if(snapshotTimer)clearInterval(snapshotTimer);});
self.addEventListener('unhandledrejection',event=>post({k:'failure',e:failure(event.reason)}));
