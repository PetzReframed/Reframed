import {browserPictureKeepSlots} from '../shared/browser-picture-codec-slots.js';
import {createBrowserFramePresenter} from './browser-frame-presenter.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {createBrowserGpuDrawingSetting} from './browser-general-options-extension.js';
import {detectBrowserGpu} from './browser-gpu-detection.js';
import {BROWSER_HEX_OPTIONS_KEY} from './browser-hex-options.js';
import {browserNativeApplicationWorkerAvailable,connectBrowserPageWorker} from './browser-native-application-host.js';
import {loadBabyzRabbitAssets} from './babyz-rabbit-assets.js';
import {createBabyzRabbitWorld,createIsolatedRabbitContainer} from './native-babyz-rabbit-world.js';

function getTargetContext(canvas){
 if(!canvas?.getContext)return null;
 return canvas.getContext('2d',{willReadFrequently:true})??canvas.getContext('2d');
}

function drawOntoTargetCanvas(targetCanvas,source){
 if(!targetCanvas||!source)return;
 const ctx=getTargetContext(targetCanvas);
 if(!ctx)return;
 const prevOp=ctx.globalCompositeOperation;
 ctx.globalCompositeOperation='copy';
 ctx.drawImage(source,0,0,targetCanvas.width,targetCanvas.height);
 ctx.globalCompositeOperation=prevOp||'source-over';
}

function createReadOnlyPetzPreferences(view){
 let local=null;
 try{local=view?.localStorage??null;}catch{}
 const readOnlyStorage={
  getItem(key){
   try{return local?.getItem?.(key)??null;}catch{return null;}
  },
  setItem(){},
  removeItem(){},
 };
 const frameRate=createBrowserFrameRateSetting({storage:readOnlyStorage,defaultFps:60});
 const gpuDrawing=createBrowserGpuDrawingSetting({
  storage:readOnlyStorage,
  detect:()=>Boolean(view?.document?.createElement)&&detectBrowserGpu(view),
 });
 const hexOptions=readOnlyStorage.getItem(BROWSER_HEX_OPTIONS_KEY);
 return {frameRate,gpuDrawing,hexOptions};
}

// Create the Petz 5 native Back Yard rabbit engine for Babyz Reframed.
// Runs in a dedicated module Worker when cross-origin isolation and OffscreenCanvas
// are available, falling back seamlessly to an isolated main-thread world otherwise.
export async function createBabyzRabbitEngine({
 targetCanvas,
 audioContext,
 geometry={},
 assetBase='/api/native-application/',
 muted=false,
 preferWorker=true,
 payload=null,
 fetchImpl,
 signal,
 onProgress=()=>{},
 onState=()=>{},
 onBallImpulse=()=>{},
 onFoodConsumed=()=>{},
 onFailure=()=>{},
 workerUrl=new URL('./babyz-rabbit-worker.js',import.meta.url),
}={}){
 const doc=targetCanvas?.ownerDocument??globalThis.document;
 const view=doc?.defaultView??globalThis;
 const width=Math.max(320,Math.trunc(Number(geometry.width)||targetCanvas?.width||1024));
 const height=Math.max(240,Math.trunc(Number(geometry.height)||targetCanvas?.height||768));
 if(targetCanvas){
  if(targetCanvas.width!==width)targetCanvas.width=width;
  if(targetCanvas.height!==height)targetCanvas.height=height;
 }
 const {frameRate,gpuDrawing,hexOptions}=createReadOnlyPetzPreferences(view);
 const hasRaf=typeof view?.requestAnimationFrame==='function'&&typeof view?.cancelAnimationFrame==='function';

 function canvasPixelOpaque(x,y){
  if(!targetCanvas)return false;
  const px=Math.trunc(x),py=Math.trunc(y);
  if(px<0||py<0||px>=width||py>=height)return false;
  const ctx=getTargetContext(targetCanvas);
  if(!ctx)return false;
  return ctx.getImageData(px,py,1,1).data[3]>8;
 }

 const canUseWorker=preferWorker&&!payload&&!fetchImpl&&Boolean(audioContext)&&browserNativeApplicationWorkerAvailable(view);
 if(canUseWorker){
  signal?.throwIfAborted?.();
  const isolated=createIsolatedRabbitContainer(doc,width,height);
  const optionStorage={getItem:()=>null,setItem(){},removeItem(){}};
  const viewport=()=>({left:0,top:0,right:width,bottom:height});
  const worker=new view.Worker(workerUrl,{type:'module'});
  const results=new Map();
  let nextId=1,terminated=false,rafHandle=0,lastPresentedFrames=-1;
  let latestState={present:false,visible:false,held:false,petting:false,cursor:'default',rect:null,fall:0};
  let bridge=null;

  const deserializeError=e=>Object.assign(Error(e?.m??'Rabbit worker error'),{name:e?.n??'Error',stack:e?.s||undefined});
  const postCommand=(name,...args)=>{
   if(terminated)return Promise.reject(Error('Babyz rabbit worker has ended.'));
   const i=nextId++;
   return new Promise((resolve,reject)=>{
    results.set(i,{resolve,reject});
    worker.postMessage({k:'command',i,name,args});
   });
  };

  function stopRafSync(){
   if(rafHandle&&hasRaf){
    view.cancelAnimationFrame(rafHandle);
    rafHandle=0;
   }
  }

  function cleanupWorker(reason=Error('Babyz rabbit worker closed.')){
   if(terminated)return;
   terminated=true;
   stopRafSync();
   worker.onmessage=null;
   worker.onerror=null;
   for(const pending of results.values())pending.reject(reason);
   results.clear();
   try{bridge?.dispose?.();}finally{
    try{worker.terminate();}finally{isolated.dispose();}
   }
  }

  const findVisibleCanvas=()=>
   isolated.container.querySelector('[data-petz-main-window="true"] canvas')
   ??isolated.container.querySelector('[data-desktop-client] canvas');

  const syncTargetCanvas=(force=false)=>{
   if(!targetCanvas)return;
   if(!latestState.present){
    lastPresentedFrames=-1;
    getTargetContext(targetCanvas)?.clearRect(0,0,width,height);
    return;
   }
   const currentFrames=bridge?.presenter?.frames?.()??-1;
   if(!force&&currentFrames>=0&&currentFrames===lastPresentedFrames)return;
   lastPresentedFrames=currentFrames;
   const source=findVisibleCanvas();
   if(source){
    const frame=(doc?.visibilityState==='hidden'?bridge?.presenter?.frameSource?.(source):source)??source;
    if(frame)drawOntoTargetCanvas(targetCanvas,frame);
   }
  };

  const ensureRafSync=()=>{
   if(terminated||!hasRaf||!latestState.present||rafHandle)return;
   const tick=()=>{
    rafHandle=0;
    if(terminated||!latestState.present)return;
    syncTargetCanvas(false);
    rafHandle=view.requestAnimationFrame(tick);
   };
   rafHandle=view.requestAnimationFrame(tick);
  };

  try{
   bridge=connectBrowserPageWorker({
    view,
    worker,
    gpuDrawing,
    poses:true,
    roots:{
     container:isolated.container,
     optionStorage,
     viewport,
     audioContext,
     view,
     foregroundWindowIndex:()=>0,
    },
    onMessage:data=>{
     if(terminated)return;
     switch(data.k){
      case 'result':{
       const pending=results.get(data.i);
       results.delete(data.i);
       if(!pending)break;
       if(data.e)pending.reject(deserializeError(data.e));
       else pending.resolve(data.v);
       break;
      }
      case 'progress':onProgress(data.v);break;
      case 'state':
       latestState=data.v;
       if(latestState.present){
        syncTargetCanvas(false);
        ensureRafSync();
       }else{
        stopRafSync();
        syncTargetCanvas(true);
       }
       onState(latestState);
       break;
      case 'ballImpulse':onBallImpulse(data.v);break;
      case 'foodConsumed':onFoodConsumed(data.v);break;
      case 'failure':onFailure(deserializeError(data.e));break;
     }
    },
   });
   bridge.presenter?.setFrameRate?.(frameRate.fps);
   worker.onerror=event=>{
    event.preventDefault?.();
    onFailure(event.error??Error(event.message||'Rabbit worker failed.'));
   };
   const pictureSlots=view.navigator?browserPictureKeepSlots(view.navigator):undefined;
   latestState=await postCommand('create',{
    buffer:bridge.buffer,
    roots:bridge.roots,
    pictureSlots,
    assetBase,
    geometry:{...geometry,width,height},
    muted,
    frameRate:frameRate.fps,
    gpuDrawing:{available:gpuDrawing.available===true,chosen:gpuDrawing.chosen??null},
    frameInterpolation:'pose',
    hexOptions,
   });
   if(latestState?.present)ensureRafSync();
   return Object.freeze({
    runtime:'worker',
    spawnRabbit:async options=>{
     const next=await postCommand('spawnRabbit',options);
     latestState=next??latestState;
     if(latestState?.present)ensureRafSync();
     return next;
    },
    despawnRabbit:()=>postCommand('despawnRabbit'),
    callRabbit:point=>postCommand('callRabbit',point),
    hitTest:(x,y)=>{
     if(latestState.held)return true;
     const r=latestState.rect;
     if(!r||x<r[0]||x>=r[2]||y<r[1]||y>=r[3])return false;
     syncTargetCanvas(false);
     return canvasPixelOpaque(x,y);
    },
    pointer:event=>{void postCommand('pointer',event).catch(()=>{});return true;},
    releasePointerCapture:()=>{void postCommand('releasePointerCapture').catch(()=>{});},
    syncProxies:snapshot=>{void postCommand('syncProxies',snapshot).catch(()=>{});},
    setMuted:value=>{void postCommand('setMuted',Boolean(value)).catch(()=>{});},
    getState:()=>latestState,
    close:async()=>{
     if(terminated)return;
     try{await postCommand('close');}catch{}
     finally{
      cleanupWorker();
      if(targetCanvas)getTargetContext(targetCanvas)?.clearRect(0,0,width,height);
     }
    },
   });
  }catch(error){
   cleanupWorker(error);
   throw error;
  }
 }

 // Main-thread isolated world fallback.
 const loadedPayload=payload??(await loadBabyzRabbitAssets({
  base:assetBase,
  fetchImpl,
  signal,
  onProgress,
 })).payload;
 let latestState={present:false,visible:false,held:false,petting:false,cursor:'default',rect:null,fall:0};
 const isolated=hasRaf?createIsolatedRabbitContainer(doc,width,height):null;
 const mainPresenter=hasRaf?createBrowserFramePresenter(view,{interpolation:'pose',gpuDrawing}):null;
 mainPresenter?.setFrameRate?.(frameRate.fps);
 let mainClosed=false,mainRaf=0,lastMainFrames=-1;
 const stopMainRaf=()=>{
  if(mainRaf&&hasRaf){
   view.cancelAnimationFrame(mainRaf);
   mainRaf=0;
  }
 };
 const findMainVisibleCanvas=()=>
  isolated?.container.querySelector('[data-petz-main-window="true"] canvas')
  ??isolated?.container.querySelector('[data-desktop-client] canvas');
 const syncMainTarget=(force=false)=>{
  if(!targetCanvas||!mainPresenter)return;
  if(!latestState.present){
   lastMainFrames=-1;
   getTargetContext(targetCanvas)?.clearRect(0,0,width,height);
   return;
  }
  const currentFrames=mainPresenter.frames?.()??-1;
  if(!force&&currentFrames>=0&&currentFrames===lastMainFrames)return;
  lastMainFrames=currentFrames;
  const visible=findMainVisibleCanvas();
  if(visible)drawOntoTargetCanvas(targetCanvas,visible);
 };
 const ensureMainRaf=()=>{
  if(mainClosed||!hasRaf||!mainPresenter||!latestState.present||mainRaf)return;
  const tick=()=>{
   mainRaf=0;
   if(mainClosed||!latestState.present)return;
   syncMainTarget(false);
   mainRaf=view.requestAnimationFrame(tick);
  };
  mainRaf=view.requestAnimationFrame(tick);
 };
 let world=null;
 try{
  world=await createBabyzRabbitWorld({
   payload:loadedPayload,
   payloadOwned:payload===null,
   ...(isolated?{container:isolated.container}:{}),
   document:doc,
   audioContext,
   delegatePresenter:mainPresenter,
   frameRate,
   gpuDrawing,
   frameInterpolation:mainPresenter?'pose':'none',
   hexOptions,
   geometry:{...geometry,width,height},
   muted,
   onFrame:(sourceCanvas,state)=>{
    latestState=state;
    if(!mainPresenter){
     drawOntoTargetCanvas(targetCanvas,sourceCanvas);
    }else if(latestState.present){
     ensureMainRaf();
     mainPresenter.afterPresent?.(()=>{if(!mainClosed)syncMainTarget(false);});
    }else{
     stopMainRaf();
     syncMainTarget(true);
    }
   },
   onState:state=>{
    latestState=state;
    if(mainPresenter){
     if(latestState.present)ensureMainRaf();
     else{stopMainRaf();syncMainTarget(true);}
    }
    onState(state);
   },
   onBallImpulse,
   onFoodConsumed,
   onFailure,
  });
 }catch(error){
  mainClosed=true;
  stopMainRaf();
  mainPresenter?.dispose?.();
  isolated?.dispose?.();
  throw error;
 }
 return Object.freeze({
  runtime:'main',
  spawnRabbit:async options=>{
   const next=await world.spawnRabbit(options);
   latestState=next??latestState;
   if(latestState?.present)ensureMainRaf();
   return next;
  },
  despawnRabbit:()=>world.despawnRabbit(),
  callRabbit:async point=>world.callRabbit(point),
  hitTest:(x,y)=>world.hitTest(x,y)||canvasPixelOpaque(x,y),
  pointer:event=>world.pointer(event),
  releasePointerCapture:()=>world.releasePointerCapture(),
  syncProxies:snapshot=>world.syncProxies(snapshot),
  setMuted:value=>world.setMuted(value),
  getState:()=>world.getState()??latestState,
  close:async()=>{
   mainClosed=true;
   stopMainRaf();
   try{await world.close();}
   finally{
    mainPresenter?.dispose?.();
    isolated?.dispose?.();
    if(targetCanvas)getTargetContext(targetCanvas)?.clearRect(0,0,width,height);
   }
  },
 });
}
