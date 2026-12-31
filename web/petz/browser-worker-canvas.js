// Canvases created by worker code draw into a worker OffscreenCanvas. The page
// element (the mirror) carries style, attributes, layout and events. A canvas
// inserted into the page sends a bitmap after the worker task that drew into
// it; a native display backing is never inserted, and the frame presenter sends
// its pixels to the visible canvas it is bound to.
const NO_DRAW=new Set(['measureText','getImageData','isPointInPath','isPointInStroke','getTransform','getLineDash','getContextAttributes','createLinearGradient','createRadialGradient','createConicGradient','createPattern','createImageData','save','restore','setTransform','resetTransform','translate','rotate','scale','transform','setLineDash','beginPath','closePath','moveTo','lineTo','rect','arc','arcTo','ellipse','bezierCurveTo','quadraticCurveTo','roundRect','clip']);
const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const nativeFn=fn=>typeof fn==='function'&&Function.prototype.toString.call(fn).endsWith('{ [native code] }');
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
  const offscreen=new OffscreenCanvas(300,150),state={offscreen,attached:false,scheduled:false,context:null,canvas:null,recordable:false,record:null,rgba:null,rgbaWords:null,fullImageData:null,rgbaValid:true,offscreenDirty:false};
  let sequence=0,delivered=0,nativeCtx=null,nativePut=null;
  let dirtyX0=Infinity,dirtyY0=Infinity,dirtyX1=0,dirtyY1=0,dirtyRectCount=0,dirtyRectPixels=0;
  const MAX_DIRTY_RECTS=16,dirtyRects=new Int32Array(MAX_DIRTY_RECTS*4);
  let blitScratch=null,blitScratchWords=null;
  function markDirtyRect(x0,y0,x1,y1){
   if(x0<dirtyX0)dirtyX0=x0;if(y0<dirtyY0)dirtyY0=y0;
   if(x1>dirtyX1)dirtyX1=x1;if(y1>dirtyY1)dirtyY1=y1;
   if(dirtyRectCount<MAX_DIRTY_RECTS){
    const base=dirtyRectCount*4;
    dirtyRects[base]=x0;dirtyRects[base+1]=y0;dirtyRects[base+2]=x1-x0;dirtyRects[base+3]=y1-y0;
    dirtyRectPixels+=(x1-x0)*(y1-y0);
   }
   dirtyRectCount++;
   state.offscreenDirty=true;
  }
  function flushOffscreen(){
   if(!state.offscreenDirty)return;
   state.offscreenDirty=false;
   const x0=dirtyX0,y0=dirtyY0,x1=dirtyX1,y1=dirtyY1,rc=dirtyRectCount,rp=dirtyRectPixels;
   dirtyX0=Infinity;dirtyY0=Infinity;dirtyX1=0;dirtyY1=0;dirtyRectCount=0;dirtyRectPixels=0;
   if(nativeCtx&&nativePut&&typeof ImageData==='function'&&state.rgbaValid&&offscreen.width>0&&offscreen.height>0){
    const cw=offscreen.width,ch=offscreen.height,len=cw*ch*4;
    let img;
    if(state.rgba&&state.rgba.length===len){
     img=state.fullImageData;
     if(!img||img.data!==state.rgba||img.width!==cw||img.height!==ch)img=state.fullImageData=new ImageData(state.rgba,cw,ch);
    }else img=new ImageData(new Uint8ClampedArray(len),cw,ch);
    const fx=Math.max(0,x0),fy=Math.max(0,y0),fw=Math.min(cw,x1)-fx,fh=Math.min(ch,y1)-fy;
    if(fw<=0||fh<=0)return;
    if(rc>0&&rc<=MAX_DIRTY_RECTS&&rp*10<fw*fh*7){
     for(let i=0,base=0;i<rc;i++,base+=4)nativePut.call(nativeCtx,img,0,0,dirtyRects[base],dirtyRects[base+1],dirtyRects[base+2],dirtyRects[base+3]);
    }else nativePut.call(nativeCtx,img,0,0,fx,fy,fw,fh);
   }
  }
  const isNativeOffscreen=nativeFn(globalThis.OffscreenCanvas)&&typeof ImageData==='function';
  function canDeferShadowPut(image,dx,dy){
   if(!isNativeOffscreen||!state.recordable||state.attached||!state.rgbaValid)return false;
   const data=image?.data,iw=image?.width,ih=image?.height,cw=offscreen.width,ch=offscreen.height;
   return data instanceof Uint8ClampedArray&&(image.colorSpace??'srgb')==='srgb'&&
    Number.isInteger(dx)&&Number.isInteger(dy)&&Number.isInteger(iw)&&Number.isInteger(ih)&&
    iw>0&&ih>0&&data.length===iw*ih*4&&cw>0&&ch>0&&cw*ch<=4096*2048;
  }
  function deferShadowPut(image,dx,dy){
   if(!canDeferShadowPut(image,dx,dy))return false;
   syncShadowPut(image,dx,dy,0,0,image.width,image.height);
   if(state.record)state.record.wrote(image,dx,dy);
   const x0=Math.max(0,dx),y0=Math.max(0,dy),x1=Math.min(offscreen.width,dx+image.width),y1=Math.min(offscreen.height,dy+image.height);
   if(x0<x1&&y0<y1)markDirtyRect(x0,y0,x1,y1);
   return true;
  }
  function blitBgrShadow(sourcePixels,first,step,width,height,dstX,dstY){
   if(!isNativeOffscreen||!littleEndian||!state.recordable||state.attached||!state.rgbaValid)return false;
   const cw=offscreen.width,ch=offscreen.height;
   const recordBusy=state.record?.isBusy?.()===true;
   const pixelLimit=recordBusy?16384:4096;
   if(cw<=0||ch<=0||cw*ch>4096*2048||
      !Number.isInteger(width)||!Number.isInteger(height)||!Number.isInteger(dstX)||!Number.isInteger(dstY)||
      width<=0||height<=0||width*height>=pixelLimit||
      dstX<0||dstY<0||dstX+width>cw||dstY+height>ch)return false;
   if(!state.rgba||state.rgba.length!==cw*ch*4){
    state.rgba=new Uint8ClampedArray(cw*ch*4);
    state.rgbaWords=new Uint32Array(state.rgba.buffer);
    state.fullImageData=null;
   }
   const dstWords=state.rgbaWords;
   if(state.record&&!recordBusy){
    if(!blitScratch){blitScratch=new Uint8ClampedArray(4096*4);blitScratchWords=new Uint32Array(blitScratch.buffer);}
    const recWords=blitScratchWords;
    for(let r=0,srcRow=first,dstRow=dstY*cw+dstX,recIdx=0;r<height;r++,srcRow+=step,dstRow+=cw){
     for(let c=0,s=srcRow,d=dstRow;c<width;c++,s+=3,d++,recIdx++){
      const w=(0xff000000|(sourcePixels[s]<<16)|(sourcePixels[s+1]<<8)|sourcePixels[s+2])>>>0;
      dstWords[d]=w;recWords[recIdx]=w;
     }
    }
    state.record.wrote({data:blitScratch.subarray(0,width*height*4),width,height,colorSpace:'srgb'},dstX,dstY);
   }else{
    for(let r=0,srcRow=first,dstRow=dstY*cw+dstX;r<height;r++,srcRow+=step,dstRow+=cw){
     for(let c=0,s=srcRow,d=dstRow;c<width;c++,s+=3,d++){
      dstWords[d]=(0xff000000|(sourcePixels[s]<<16)|(sourcePixels[s+1]<<8)|sourcePixels[s+2])>>>0;
     }
    }
    if(recordBusy)state.record.wroteBytes(width*height*4);
   }
   markDirtyRect(dstX,dstY,dstX+width,dstY+height);
   return true;
  }
  function syncShadowPut(image,dx,dy,sx=0,sy=0,sw=image?.width,sh=image?.height){
   if(!state.recordable){state.rgbaValid=false;return;}
   const data=image?.data,iw=image?.width,ih=image?.height,cw=offscreen.width,ch=offscreen.height;
   if(!(data instanceof Uint8ClampedArray)||(image.colorSpace??'srgb')!=='srgb'||
      !(Number.isInteger(dx)&&Number.isInteger(dy)&&Number.isInteger(sx)&&Number.isInteger(sy)&&
        Number.isInteger(sw)&&Number.isInteger(sh)&&Number.isInteger(iw)&&Number.isInteger(ih))||
      data.length!==iw*ih*4||cw<=0||ch<=0||cw*ch>4096*2048){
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
   if(!state.rgba||state.rgba.length!==cw*ch*4){
    state.rgba=new Uint8ClampedArray(cw*ch*4);
    state.rgbaWords=new Uint32Array(state.rgba.buffer);
    state.fullImageData=null;
   }
   const dst=state.rgba,rowBytes=copyW*4;
   if(copyW===cw&&copyW===iw&&dstX===0&&srcX===0){
    dst.set(data.subarray(srcY*iw*4,(srcY+copyH)*iw*4),dstY*cw*4);
    state.rgbaValid=true;
    return;
   }
   if(copyW<=128&&littleEndian&&data.byteOffset%4===0&&dst.byteOffset%4===0){
    const srcWords=new Uint32Array(data.buffer,data.byteOffset,iw*ih),dstWords=state.rgbaWords;
    for(let r=0,sRow=srcY*iw+srcX,dRow=dstY*cw+dstX;r<copyH;r++,sRow+=iw,dRow+=cw){
     for(let c=0;c<copyW;c++)dstWords[dRow+c]=srcWords[sRow+c];
    }
   }else{
    for(let r=0;r<copyH;r++){
     const from=((srcY+r)*iw+srcX)*4,to=((dstY+r)*cw+dstX)*4;
     dst.set(data.subarray(from,from+rowBytes),to);
    }
   }
   state.rgbaValid=true;
  }
  function fastShadowBytes(x,y,sw,sh){
   const cw=offscreen.width,ch=offscreen.height;
   if(!state.recordable||!state.rgbaValid||cw<=0||ch<=0||cw*ch>4096*2048||
      !(Number.isInteger(x)&&Number.isInteger(y)&&Number.isInteger(sw)&&Number.isInteger(sh))||
      sw<=0||sh<=0||x<0||y<0||x+sw>cw||y+sh>ch){
    flushOffscreen();
    return null;
   }
   if(!state.rgba)return new Uint8ClampedArray(sw*sh*4);
   if(state.rgba.length!==cw*ch*4){flushOffscreen();return null;}
   const src=state.rgba,rowBytes=sw*4;
   if(sw===cw&&x===0){
    return src.slice(y*cw*4,(y+sh)*cw*4);
   }
   const out=new Uint8ClampedArray(sw*sh*4);
   if(rowBytes<=64&&out.byteOffset%4===0&&src.byteOffset%4===0){
    const dstWords=new Uint32Array(out.buffer,out.byteOffset,sw*sh);
    const srcWords=state.rgbaWords??(state.rgbaWords=new Uint32Array(src.buffer,src.byteOffset,cw*ch));
    for(let r=0,dstIdx=0,srcIdx=y*cw+x;r<sh;r++,srcIdx+=cw){
     for(let c=0;c<sw;c++)dstWords[dstIdx++]=srcWords[srcIdx+c];
    }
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
  state.flushOffscreen=flushOffscreen;
  function publishAttached(){
   state.scheduled=false;const order=++sequence;
   flushOffscreen();
   void createImageBitmap(offscreen).then(image=>{
    if(order<delivered){image.close();return;}
    const result=send(canvas,image,null,0,null,false);delivered=order;return result;
   },error=>{
    if(order>=delivered)throw error;
   });
  }
  // With an image and its place: a putImageData call. Without: any other change of the canvas.
  function dirty(image,x,y,sx,sy,sw,sh,cleared=false){
   if(image)syncShadowPut(image,x,y,sx,sy,sw,sh);else if(!cleared)state.rgbaValid=false;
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
   nativeCtx=native;nativePut=native.putImageData;
   const methods=new Map();
   state.context=new Proxy(native,{
    get(target,k){
     if(k==='canvas')return canvas;
     const value=Reflect.get(target,k,target);if(typeof value!=='function')return value;
     let method=methods.get(k);
     if(!method){
      method=k==='getImageData'?(...args)=>{
       const hit=fastShadowRead(...args);
       if(hit)return hit;
       flushOffscreen();
       return value.apply(target,args);
      }:NO_DRAW.has(k)?value.bind(target):k==='putImageData'?(...args)=>{
       if(args.length===3&&target.putImageData===nativePut&&deferShadowPut(args[0],args[1],args[2]))return undefined;
       flushOffscreen();
       const result=value.apply(target,args);
       dirty(...args);
       return result;
      }:(...args)=>{
       flushOffscreen();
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
   state.recordable=registerBrowserWorkerDisplayContext(state.context,native,dirty,deferShadowPut,blitBgrShadow)===true;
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
     state.rgba=null;state.rgbaWords=null;state.fullImageData=null;state.rgbaValid=true;state.offscreenDirty=false;
     dirtyX0=Infinity;dirtyY0=Infinity;dirtyX1=0;dirtyY1=0;dirtyRectCount=0;dirtyRectPixels=0;
     dirty(null,0,0,0,0,0,0,true);return true;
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
    state.flushOffscreen?.();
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
