import {connectBrowserWorkerPage} from './browser-worker-bridge.js';
import {limitBrowserPictureCodecSlots} from '../shared/browser-picture-codec-slots.js';
import {loadBabyzRabbitAssets} from './babyz-rabbit-assets.js';
import {createBabyzRabbitWorld} from './native-babyz-rabbit-world.js';

let bridge=null,worldInstance=null;
const post=(message,transfer=[])=>self.postMessage(message,transfer);
const serializeError=error=>({
 m:String(error?.message??error),
 n:error?.name??'Error',
 s:String(error?.stack??''),
});

async function create({buffer,roots,pictureSlots,assetBase='/api/native-application/',geometry,muted=false}){
 if(pictureSlots!==undefined)limitBrowserPictureCodecSlots(pictureSlots);
 bridge=connectBrowserWorkerPage({buffer,roots,post,packFrameTransfers:true});
 const {payload}=await loadBabyzRabbitAssets({
  base:assetBase,
  onProgress:progress=>post({k:'progress',v:progress}),
 });
 const presenter=bridge.presenter({interpolation:'none'});
 worldInstance=await createBabyzRabbitWorld({
  payload,
  payloadOwned:true,
  container:bridge.container,
  audioContext:bridge.audioContext,
  geometry,
  muted,
  onFrame:sourceCanvas=>{presenter.invalidate(sourceCanvas);},
  onState:state=>post({k:'state',v:state}),
  onBallImpulse:impulse=>post({k:'ballImpulse',v:impulse}),
  onFoodConsumed:event=>post({k:'foodConsumed',v:event}),
  onFailure:error=>post({k:'failure',e:serializeError(error)}),
 });
 return worldInstance.getState();
}

const commands={
 create,
 spawnRabbit:options=>worldInstance.spawnRabbit(options),
 despawnRabbit:()=>worldInstance.despawnRabbit(),
 callRabbit:point=>worldInstance.callRabbit(point),
 pointer:event=>worldInstance.pointer(event),
 releasePointerCapture:()=>worldInstance.releasePointerCapture(),
 syncProxies:snapshot=>worldInstance.syncProxies(snapshot),
 setMuted:value=>worldInstance.setMuted(value),
 close:async()=>{
  if(!worldInstance)return true;
  const target=worldInstance;
  worldInstance=null;
  await target.close();
  return true;
 },
};

self.onmessage=event=>{
 const data=event.data;
 if(data?.k!=='command')return;
 const {i,name,args=[]}=data;
 Promise.resolve()
  .then(()=>commands[name](...args))
  .then(
   value=>post({k:'result',i,v:value}),
   error=>post({k:'result',i,e:serializeError(error)}),
  );
};
