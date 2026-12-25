// Canvases created by worker code draw into a worker OffscreenCanvas. The page
// element (the mirror) carries style, attributes, layout and events. A canvas
// inserted into the page sends a bitmap after the worker task that drew into
// it; a native display backing is never inserted, and the frame presenter sends
// its pixels to the visible canvas it is bound to.
const NO_DRAW=new Set(['measureText','getImageData','isPointInPath','isPointInStroke','getTransform','getLineDash','getContextAttributes','createLinearGradient','createRadialGradient','createConicGradient','createPattern','createImageData','save','restore','setTransform','resetTransform','translate','rotate','scale','transform','setLineDash','beginPath','closePath','moveTo','lineTo','rect','arc','arcTo','ellipse','bezierCurveTo','quadraticCurveTo','roundRect','clip']);
import {REMOTE_ATTACH} from './browser-remote-objects.js';
import {createBrowserFrameProducer,carryBrowserFrameOverlays} from './browser-frame-producer.js';
import {registerBrowserWorkerDisplayContext} from './browser-surface-platform.js';
import {createBrowserFrameWriteRecord} from './browser-frame-writes.js';
export const WORKER_CANVAS=Symbol('worker canvas');
export function createBrowserWorkerCanvases({send,sendPoses=()=>{},sendPose=()=>{},sendRetire=()=>{}}){
 // send(canvas, bitmap, motion, frame, overlays, expectsPoses, writes): deliver a frame to the page element of
 // canvas, as a snapshot (writes true when the page is to keep it for writes that follow, else absent) or, with
 // bitmap null, as the writes since the frame before (browser-frame-writes.js);
 // sendPoses(canvas, poses) delivers that frame's in-between poses, and sendPose(canvas, pose) one
 // pose that follows its frame's poses (a pet drawn here while the pose drawing worker draws the others).
 function wrap(mirror){
  const offscreen=new OffscreenCanvas(300,150),state={offscreen,attached:false,scheduled:false,context:null,canvas:null,recordable:false,record:null,rgba:null,rgbaValid:false};
  let sequence=0,delivered=0;
  function syncShadowPut(image,dx,dy,sx=0,sy=0,sw=image?.width,sh=image?.height){
   if(!state.recordable){state.rgbaValid=false;return;}
   const data=image?.data,iw=image?.width,ih=image?.height,cw=offscreen.width,ch=offscreen.height;
   if(!(data instanceof Uint8ClampedArray)||(image.colorSpace??'srgb')!=='srgb'||
      ![dx,dy,sx,sy,sw,sh,iw,ih].every(Number.isInteger)||data.length!==iw*ih*4||cw<=0||ch<=0||cw*ch>4096*2048){
    state.rgbaValid=false;return;
   }
   if(sw<0){sx+=sw;sw=-sw;}if(sh<0){sy+=sh;sh=-sh;}
   if(sx<0){sw+=sx;sx=0;}if(sy<0){sh+=sy;sy=0;}
   if(sx+sw>iw)sw=iw-sx;if(sy+sh>ih)sh=ih-sy;
   if(sw<=0||sh<=0)return;
   let dstX=dx+sx,dstY=dy+sy,srcX=sx,srcY=sy,copyW=sw,copyH=sh;
   if(dstX<0){srcX-=dstX;copyW+=dstX;dstX=0;}
   if(dstY<0){srcY-=dstY;copyH+=dstY;dstY=0;}
   if(dstX+copyW>cw)copyW=cw-dstX;
   if(dstY+copyH>ch)copyH=ch-dstY;
   if(copyW<=0||copyH<=0)return;
   const fullCover=dstX===0&&dstY===0&&copyW===cw&&copyH===ch;
   if(!state.rgbaValid&&!fullCover)return;
   if(!state.rgba||state.rgba.length!==cw*ch*4){state.rgba=new Uint8ClampedArray(cw*ch*4);}
   const dst=state.rgba,rowBytes=copyW*4;
   if(copyW===cw&&copyW===iw&&dstX===0&&srcX===0){
    dst.set(data.subarray(srcY*iw*4,(srcY+copyH)*iw*4),dstY*cw*4);
    state.rgbaValid=true;
    return;
   }
   for(let r=0;r<copyH;r++){
    const from=((srcY+r)*iw+srcX)*4,to=((dstY+r)*cw+dstX)*4;
    dst.set(data.subarray(from,from+rowBytes),to);
   }
   state.rgbaValid=true;
  }
  function fastShadowBytes(x,y,sw,sh){
   const cw=offscreen.width,ch=offscreen.height;
   if(!state.recordable||!state.rgbaValid||!state.rgba||state.rgba.length!==cw*ch*4||
      ![x,y,sw,sh].every(Number.isInteger)||sw<=0||sh<=0||x<0||y<0||x+sw>cw||y+sh>ch)return null;
   const out=new Uint8ClampedArray(sw*sh*4),src=state.rgba,rowBytes=sw*4;
   if(sw===cw&&x===0){
    out.set(src.subarray(y*cw*4,(y+sh)*cw*4),0);
   }else{
    for(let r=0;r<sh;r++){
     const from=((y+r)*cw+x)*4;
     out.set(src.subarray(from,from+rowBytes),r*rowBytes);
    }
   }
   return out;
  }
  function fastShadowRead(x,y,sw,sh){
   if(typeof ImageData!=='function')return null;
   const out=fastShadowBytes(x,y,sw,sh);
   return out?new ImageData(out,sw,sh):null;
  }
  state.readRgba=fastShadowBytes;
  function publishAttached(){
   state.scheduled=false;const order=++sequence;
   void createImageBitmap(offscreen).then(image=>{
    if(order<delivered){image.close();return;}
    const result=send(canvas,image,null,0,null,false);delivered=order;return result;
   },error=>{
    if(order>=delivered)throw error;
   });
  }
  // With an image and its place: a putImageData call. Without: any other change of the canvas.
  function dirty(image,x,y,sx,sy,sw,sh){
   if(image)syncShadowPut(image,x,y,sx,sy,sw,sh);else state.rgbaValid=false;
   if(state.record){if(image)state.record.wrote(image,x,y,sx,sy,sw,sh);else state.record.drew();}
   if(!state.attached||state.scheduled)return;
   state.scheduled=true;
   queueMicrotask(publishAttached);
  }
  function context(kind,options){
   if(kind!=='2d')throw TypeError('Worker canvases support only 2d contexts.');
   if(state.context)return state.context;
   // The frame producer reads this canvas back after every publication for the in-between frames
   // (browser-frame-producer.js). With willReadFrequently the browser keeps the canvas in memory, so that read is a
   // copy and not a transfer back from the graphics card, which held the game thread between two updates.
   const native=offscreen.getContext('2d',{...options,willReadFrequently:true});if(!native)return null;
   const methods=new Map();
   state.context=new Proxy(native,{
    get(target,k){
     if(k==='canvas')return canvas;
     const value=Reflect.get(target,k,target);if(typeof value!=='function')return value;
     let method=methods.get(k);
     if(!method){
      method=k==='getImageData'?(...args)=>fastShadowRead(...args)??value.apply(target,args):NO_DRAW.has(k)?value.bind(target):k==='putImageData'?(...args)=>{
       const result=value.apply(target,args);
       dirty(...args);
       return result;
      }:(...args)=>{
       const result=value.apply(target,args);
       dirty();
       return result;
      };
      methods.set(k,method);
     }
     return method;
    },
    set(target,k,value){return Reflect.set(target,k,value,target);},
   });
   // Only a canvas whose writes are the browser's own putImageData is sent as its writes.
   state.recordable=registerBrowserWorkerDisplayContext(state.context,native,dirty)===true;
   return state.context;
  }
  // The proxy's target is a local object and every other trap forwards to the
  // mirror. With the mirror itself as target, each read here (width and height
  // too) made the engine check the target's own property descriptor: a
  // synchronous page call per blit.
  const canvas=new Proxy({},{
   get(_target,k,receiver){
    if(k===WORKER_CANVAS)return state;
    if(k==='width'||k==='height')return offscreen[k];
    if(k==='getContext')return context;
    if(k===REMOTE_ATTACH)return ()=>{state.attached=true;};
    const value=Reflect.get(mirror,k,receiver);
    return value;
   },
   set(_target,k,value,receiver){
    if(k==='width'||k==='height'){
     offscreen[k]=value;
     state.rgba=null;state.rgbaValid=false;
     dirty();return true;
    }
    return Reflect.set(mirror,k,value,receiver);
   },
   has:(_target,k)=>Reflect.has(mirror,k),
   ownKeys:()=>Reflect.ownKeys(mirror),
   getOwnPropertyDescriptor:(_target,k)=>Reflect.getOwnPropertyDescriptor(mirror,k),
   defineProperty:(_target,k,descriptor)=>Reflect.defineProperty(mirror,k,descriptor),
   deleteProperty:(_target,k)=>Reflect.deleteProperty(mirror,k),
  });
  state.canvas=canvas;return canvas;
 }
 function presenter(options={}){
  const pending=new WeakMap(),delivered=new WeakMap(),bound=new WeakMap(),roomFrames=new WeakMap();
  let latestSnapshot=0;
  function canDeliver(backing,current,frame){return current()&&frame>=(delivered.get(backing)??-1);}
  const producer=createBrowserFrameProducer({...options,canvasFor:backing=>backing[WORKER_CANVAS].offscreen,
   readRgba:(backing,x,y,w,h)=>backing[WORKER_CANVAS]?.readRgba?.(x,y,w,h)??null,
   snapshot(backing,visible,motion,frame,overlays,current,expectsPoses){
    latestSnapshot=frame;
    // Carry unshown style changes before this frame's latest position/styles.
    const records=carryBrowserFrameOverlays(pending.get(backing)?.records,overlays);
    const token=records?{records}:null;
    if(token)pending.set(backing,token);
    const state=backing[WORKER_CANVAS];
    if(state.recordable&&!state.record&&bound.has(backing))state.record=createBrowserFrameWriteRecord(state.offscreen);
    // kept: a snapshot the page keeps as its copy of this canvas, which later frames' writes change.
    const record=state.record,writes=record?.take(),kept=writes===null;
    const deliver=image=>{
     delivered.set(backing,frame);if(token&&pending.get(backing)===token)pending.delete(backing);
     send(visible,image,motion,frame,records,expectsPoses,image?(kept?true:undefined):writes);
     const room=roomFrames.get(backing);
     if(room&&frame>room.after){roomFrames.delete(backing);room.complete();}
    };
    if(writes){deliver(null);return;}
    if(kept)record.snapshot();
    return createImageBitmap(state.offscreen).then(image=>{
     if(kept)record.settled();
     if(!canDeliver(backing,current,frame)){image.close();return;}
     deliver(image);
    },error=>{
     if(kept)record.settled(true);
     // A retired or superseded frame can no longer affect this window.
     if(canDeliver(backing,current,frame))throw error;
    });
   },sendPoses,sendPose,transferLocalPoses:true});
  return Object.freeze({...producer,
   afterRoomFrame(backing,complete){roomFrames.set(backing,{after:latestSnapshot,complete});},
   bind(backing,visible){if(!backing?.[WORKER_CANVAS]||!visible?.[WORKER_CANVAS])throw TypeError('Worker presenter requires worker canvases.');producer.bind(backing,visible);bound.set(backing,visible);},
   unbind(backing){const visible=bound.get(backing);if(backing?.[WORKER_CANVAS])backing[WORKER_CANVAS].record=null;roomFrames.delete(backing);pending.delete(backing);delivered.delete(backing);bound.delete(backing);producer.unbind(backing);if(visible)sendRetire(visible);}
  });
 }

 return {wrap,presenter};
}
