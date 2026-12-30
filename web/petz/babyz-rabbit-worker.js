import {connectBrowserWorkerPage} from './browser-worker-bridge.js';
import {createBrowserBallzPoseLink} from './browser-ballz-pose-link.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {createBrowserGpuDrawingSetting} from './browser-general-options-extension.js';
import {limitBrowserPictureCodecSlots} from '../shared/browser-picture-codec-slots.js';
import {loadBabyzRabbitAssets} from './babyz-rabbit-assets.js';
import {createBabyzRabbitWorld} from './native-babyz-rabbit-world.js';

let bridge=null,worldInstance=null;
const post=(message,transfer=[])=>self.postMessage(message,transfer);
const poseLink=createBrowserBallzPoseLink({request:()=>post({k:'poseWorker'})});
const serializeError=error=>({
 m:String(error?.message??error),
 n:error?.name??'Error',
 s:String(error?.stack??''),
});

async function create({
 buffer,
 roots,
 pictureSlots,
 assetBase='/api/native-application/',
 geometry,
 muted=false,
 frameRate:fps=60,
 gpuDrawing:gpu=null,
 frameInterpolation='pose',
 hexOptions=null,
}){
 if(pictureSlots!==undefined)limitBrowserPictureCodecSlots(pictureSlots);
 bridge=connectBrowserWorkerPage({buffer,roots,post,packFrameTransfers:true});
 const frameRate=createBrowserFrameRateSetting({defaultFps:fps});
 const gpuDrawing=createBrowserGpuDrawingSetting({
  detect:()=>gpu?.available===true,
  storage:{
   getItem:()=>typeof gpu?.chosen==='boolean'?String(gpu.chosen):null,
   setItem(){},
   removeItem(){},
  },
 });
 const {payload}=await loadBabyzRabbitAssets({
  base:assetBase,
  onProgress:progress=>post({k:'progress',v:progress}),
 });
 const presenter=bridge.presenter({
  interpolation:frameInterpolation,
  poseWorker:poseLink,
  gpuDrawing,
 });
 worldInstance=await createBabyzRabbitWorld({
  payload,
  payloadOwned:true,
  container:bridge.container,
  audioContext:bridge.audioContext,
  delegatePresenter:presenter,
  frameRate,
  gpuDrawing,
  frameInterpolation,
  hexOptions,
  geometry,
  muted,
  onState:state=>post({k:'state',v:state}),
  onBallImpulse:impulse=>post({k:'ballImpulse',v:impulse}),
  onFoodConsumed:event=>post({k:'foodConsumed',v:event}),
  onFailure:error=>post({k:'failure',e:serializeError(error)}),
 });
 return worldInstance.getState();
}

async function runCommand(name,args){
 const a=Array.isArray(args)?args:[];
 switch(name){
  case 'create':return create(a[0]??{});
  case 'spawnRabbit':return worldInstance.spawnRabbit(a[0]);
  case 'despawnRabbit':return worldInstance.despawnRabbit();
  case 'callRabbit':return worldInstance.callRabbit(a[0]);
  case 'pointer':return worldInstance.pointer(a[0]);
  case 'releasePointerCapture':return worldInstance.releasePointerCapture();
  case 'syncProxies':return worldInstance.syncProxies(a[0]);
  case 'setMuted':return worldInstance.setMuted(a[0]);
  case 'close':{
   if(!worldInstance)return true;
   const target=worldInstance;
   worldInstance=null;
   await target.close();
   return true;
  }
  default:
   throw Error(`Unknown Babyz rabbit worker command: ${String(name)}`);
 }
}

self.onmessage=event=>{
 const data=event.data;
 if(data?.k==='posePort'){
  poseLink.attach(data.port);
  return;
 }
 if(data?.k!=='command')return;
 const {i,name,args}=data;
 runCommand(name,args).then(
  value=>post({k:'result',i,v:value}),
  error=>post({k:'result',i,e:serializeError(error)}),
 );
};

