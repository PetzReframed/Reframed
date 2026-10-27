// Canvases created by worker code draw into a worker OffscreenCanvas. The page
// element (the mirror) carries style, attributes, layout and events. A canvas
// inserted into the page sends a bitmap after the worker task that drew into
// it; a native display backing is never inserted, and the frame presenter sends
// its pixels to the visible canvas it is bound to.
const NO_DRAW=new Set(['measureText','getImageData','isPointInPath','isPointInStroke','getTransform','getLineDash','getContextAttributes','createLinearGradient','createRadialGradient','createConicGradient','createPattern','createImageData','save','restore','setTransform','resetTransform','translate','rotate','scale','transform','setLineDash','beginPath','closePath','moveTo','lineTo','rect','arc','arcTo','ellipse','bezierCurveTo','quadraticCurveTo','roundRect','clip']);
export const WORKER_CANVAS=Symbol('worker canvas');
export function createBrowserWorkerCanvases({send}){
 // send(canvas, bitmap): deliver a snapshot to the page element of canvas.
 function snapshot(state,target){return createImageBitmap(state.offscreen).then(image=>send(target,image));}
 function wrap(mirror){
  const offscreen=new OffscreenCanvas(300,150),state={offscreen,attached:false,scheduled:false,context:null,canvas:null};
  function dirty(){if(!state.attached||state.scheduled)return;state.scheduled=true;queueMicrotask(()=>{state.scheduled=false;void snapshot(state,canvas);});}
  function context(kind,options){
   if(kind!=='2d')throw TypeError('Worker canvases support only 2d contexts.');
   if(state.context)return state.context;
   const native=offscreen.getContext('2d',options);if(!native)return null;
   const methods=new Map();
   state.context=new Proxy(native,{
    get(target,k){
     if(k==='canvas')return canvas;
     const value=Reflect.get(target,k,target);if(typeof value!=='function')return value;
     let method=methods.get(k);if(!method){method=(...args)=>{const result=value.apply(target,args);if(!NO_DRAW.has(k))dirty();return result;};methods.set(k,method);}
     return method;
    },
    set(target,k,value){return Reflect.set(target,k,value,target);},
   });
   return state.context;
  }
  const canvas=new Proxy(mirror,{
   get(target,k,receiver){
    if(k===WORKER_CANVAS)return state;
    if(k==='width'||k==='height')return offscreen[k];
    if(k==='getContext')return context;
    if(k==='__remoteAttach')return ()=>{state.attached=true;};
    const value=Reflect.get(target,k,receiver);
    return value;
   },
   set(target,k,value,receiver){
    if(k==='width'||k==='height'){offscreen[k]=value;dirty();return true;}
    return Reflect.set(target,k,value,receiver);
   },
  });
  state.canvas=canvas;return canvas;
 }
 // Worker-side frame presenter: same contract as createBrowserFramePresenter.
 function presenter(){
  const visibles=new Map(),pending=new Set();let scheduled=false;
  function present(){scheduled=false;for(const backing of pending){const visible=visibles.get(backing);if(visible)void snapshot(backing[WORKER_CANVAS],visible);}pending.clear();}
  function invalidate(backing){if(!visibles.has(backing))return;pending.add(backing);if(!scheduled){scheduled=true;queueMicrotask(present);}}
  return Object.freeze({
   bind(backing,visible){if(!backing?.[WORKER_CANVAS]||!visible?.[WORKER_CANVAS])throw TypeError('Worker presenter requires worker canvases.');if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');visibles.set(backing,visible);invalidate(backing);},
   unbind(backing){visibles.delete(backing);pending.delete(backing);},
   invalidate,
   pending:()=>pending.size,
  });
 }
 return {wrap,presenter};
}
