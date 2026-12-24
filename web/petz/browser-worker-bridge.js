// Worker side of the page bridge: synchronous proxies of the page roots
// (container, option storage, viewport, AudioContext), worker canvases and the
// frame presenter. See browser-native-application-host.js for the page side.
import {createBrowserRemoteWorkerChannel,createBrowserRemoteSharedWord,BROWSER_REMOTE_FOCUS_WORD} from './browser-remote-channel.js';
import {createBrowserRemoteWorkerObjects} from './browser-remote-objects.js';
import {createBrowserWorkerCanvases} from './browser-worker-canvas.js';
import {browserFrameWriteTransfers} from './browser-frame-writes.js';
import {createBrowserRemoteAudioContext} from './browser-remote-audio.js';
import {createBallzScenePoseSender} from './browser-scene-display-list.js';

// Motion payload arrays are owned by this published frame. A frame sent as its writes (an array, with no bitmap)
// transfers their pixels.
export function browserFrameTransfers(bitmap,motion,writes){
 const transfers=Array.isArray(writes)?browserFrameWriteTransfers(writes):[bitmap];
 if(!motion)return transfers;
 // A bitmap, base, owner plane and one moving layer need at most six entries.
 // Use the transfer list itself for these frames. Index larger lists once.
 let seen;
 const add=view=>{
  const buffer=view?.buffer;
  if(!(buffer instanceof ArrayBuffer))return;
  if(seen?seen.has(buffer):transfers.includes(buffer))return;
  if(!seen&&transfers.length===6)seen=new Set(transfers);
  seen?.add(buffer);
  transfers.push(buffer);
 };
 add(motion.base);add(motion.patch?.owner);add(motion.patch?.background?.previous);add(motion.patch?.background?.current);
 for(const layer of motion.patch?.layers??[]){add(layer.mask);add(layer.color);add(layer.under);add(layer.underBackground);}
 return transfers;
}

// Called while capture still owns the unpublished planes. Rain commonly draws
// 255 separate 1x5 layers. Keep the usual byte views on the wire, sharing a
// single transferable allocation among small, independently owned planes.
export function packBrowserWorkerMotionLayers(layers,owner){
 if(layers.length<32)return;
 const tiny=[];
 let bytes=0;
 for(const l of layers){
  const n=l.width*l.height;
  if(n>0&&n<=8&&l.mask?.length===n&&l.color?.length===3*n&&l.under?.length===3*n){
   tiny.push(l);
   bytes+=7*n;
  }
 }
 if(tiny.length<32||bytes>65536)return;
 // Leave any existing shared storage, including subviews and the depth plane,
 // alone. Validate the whole frame before changing its first plane.
 const seen=new Set([owner.buffer]);
 const unique=view=>{
  const buffer=view?.buffer;
  if(!buffer)return true;
  if(seen.has(buffer))return false;
  seen.add(buffer);return true;
 };
 for(const l of layers)if(!unique(l.mask)||!unique(l.color)||!unique(l.under))return;
 const owned=view=>Object.getPrototypeOf(view)===Uint8Array.prototype&&view.buffer instanceof ArrayBuffer&&
  view.byteLength===view.buffer.byteLength&&!view.buffer.resizable;
 for(const l of tiny)if(!owned(l.mask)||!owned(l.color)||!owned(l.under))return;
 const slab=new Uint8Array(bytes);
 let offset=0;
 const copy=view=>{
  const start=offset;
  slab.set(view,start);offset+=view.length;
  return slab.subarray(start,offset);
 };
 for(const l of tiny){l.mask=copy(l.mask);l.color=copy(l.color);l.under=copy(l.under);}
}

// Option storage is read every update; reads are cached in the worker. Writes go
// through to the page synchronously (failures still reach native code) and
// storage events from other documents drop the affected keys.
function cachedOptionStorage(remote,view){
 const cache=new Map();
 view?.addEventListener('storage',event=>{if(event.key===null)cache.clear();else cache.delete(event.key);});
 return Object.freeze({
  getItem(key){key=String(key);if(!cache.has(key))cache.set(key,remote.getItem(key));return cache.get(key);},
  setItem(key,value){key=String(key);value=String(value);remote.setItem(key,value);cache.set(key,value);},
  removeItem(key){key=String(key);remote.removeItem(key);cache.set(key,null);},
 });
}
// Which window is in front is asked every update. The page counts its focus changes in a shared word
// (mirrorBrowserFocus), and the answer is kept while that count and the list of windows stay the same, so an
// update does not wait for the page. The count is read before the page is asked, so a change during the call
// asks again.
export function cachedForegroundWindowIndex(remote,focus){
 let elements=null,count=0,index=-1;
 return list=>{
  const now=focus.read();
  if(elements===null||now!==count||list.length!==elements.length||list.some((element,i)=>element!==elements[i])){index=remote(list);elements=list.slice();count=now;}
  return index;
 };
}
export function connectBrowserWorkerPage({buffer,roots,post=(message,transfer=[])=>self.postMessage(message,transfer),packFrameTransfers=false}){
 let objects=null;
 const channel=createBrowserRemoteWorkerChannel(buffer,{poke:()=>post({k:'poke'}),handle:request=>objects.invoke(request)});
 // A frame's overlays name their page elements by handle (the page presenter places them).
 function overlay(o){
  const record={seq:o.seq,element:objects.handleOf(o.element),x:o.x,y:o.y,hidden:o.hidden,dx:o.dx,dy:o.dy};
  const styles=o.styles;
  if(styles.length)record.styles=styles.map(([e,k,v])=>[objects.handleOf(e),k,v]);
  if(o.tags)record.tags=o.tags; // Draw name tags on petz (browser-pet-name-tags.js): plain data, drawn by the page
  if(o.geometry!==undefined)record.geometry=o.geometry; // Debug outlines travel with their native frame, without changing its pixels.
  return record;
 }
 // Erase planes are retained by native capture. For a rectangle wholly
 // outside this readback, even a later crossing pose can't sample either
 // plane. Keep its ordered slot and an uploadable BGR rectangle on the wire.
 let emptyBgr;
 const packScenePose=typeof createBallzScenePoseSender==='function'?createBallzScenePoseSender():p=>p;
 // WebGL's vertex shader converts its integer pixel coordinates to float32.
 const pixel=value=>Number.isInteger(value)&&Math.abs(value)<=0x1000000;
 const validRect=r=>r&&pixel(r.x)&&pixel(r.y)&&pixel(r.width)&&pixel(r.height)&&r.width>0&&r.height>0;
 function fullPlane(plane,length){
  return ArrayBuffer.isView(plane)&&Object.getPrototypeOf(plane)===Uint8Array.prototype&&
   !Object.hasOwn(plane,'buffer')&&!Object.hasOwn(plane,'byteOffset')&&!Object.hasOwn(plane,'length')&&
   plane.buffer instanceof ArrayBuffer&&!plane.buffer.resizable&&plane.byteOffset===0&&plane.length===length&&plane.buffer.byteLength===length;
 }
 function sendPoses(canvas,header,owned,planes=[]){
  const base=header.base,whole=owned instanceof ArrayBuffer&&base instanceof Uint8ClampedArray&&base.buffer===owned&&base.byteOffset===0&&base.byteLength===owned.byteLength;
  const message={k:'poses',i:objects.handleOf(canvas),p:header};
  let transfer=whole?[owned,...planes]:planes,pets;
  if(Array.isArray(header.pets))for(let i=0;i<header.pets.length;i++){
   const pet=header.pets[i];
   if(pet?.scenePose&&pet.scenePose.luts){
    pets??=header.pets.slice();
    pets[i]={...pet,scenePose:packScenePose(pet.scenePose)};
   }
  }
  if(validRect(header)&&Array.isArray(header.pets))for(let i=0;i<header.pets.length;i++){
   const pet=(pets??header.pets)[i],e=pet?.erase;
   if(!validRect(e)||(e.width===1&&e.height===1))continue;
   const x=e.x-header.x,y=e.y-header.y,right=x+e.width,bottom=y+e.height;
   if(!pixel(x)||!pixel(y)||!pixel(right)||!pixel(bottom))continue;
   const length=e.width*e.height*3;
   let erase;
   if(x<header.width&&y<header.height&&right>0&&bottom>0){
    // All compositors sample only this header's pixels, even for a late pose.
    // Pack only a substantial crop. The retained capture buffers stay attached.
    if(x>=0&&right<=header.width&&y>=0&&bottom<=header.height)continue;
    // Other placements of the same pet may share these planes in the structured clone.
    if((x<0||right>header.width)&&header.pets.length!==1)continue;
    const left=Math.max(0,x),top=Math.max(0,y),width=Math.min(header.width,right)-left,rows=Math.min(header.height,bottom)-top;
    const rowBytes=width*3,size=rows*rowBytes;
    if(size*2>length||length-size<1024||!fullPlane(e.native,length)||!fullPlane(e.under,length)||
       e.native.buffer===e.under.buffer)continue;
    const first=((top-y)*e.width+left-x)*3,packed=new Uint8Array(2*size);
    if(width===e.width||rows===1){
     packed.set(new Uint8Array(e.native.buffer,first,size));
     packed.set(new Uint8Array(e.under.buffer,first,size),size);
    }else if(rowBytes<=12){
     // A one- to four-column sliver can be tall. Copy its bytes without two views per row.
     for(let row=0,src=first,dst=0;row<rows;row++,src+=e.width*3){
      for(let i=0;i<rowBytes;i++,dst++){packed[dst]=e.native[src+i];packed[size+dst]=e.under[src+i];}
     }
    }else{
     for(let row=0,src=first,dst=0;row<rows;row++,src+=e.width*3,dst+=rowBytes){
      packed.set(new Uint8Array(e.native.buffer,src,rowBytes),dst);
      packed.set(new Uint8Array(e.under.buffer,src,rowBytes),size+dst);
     }
    }
    erase={...e,x:header.x+left,y:header.y+top,width,height:rows,native:packed.subarray(0,size),under:packed.subarray(size)};
    if(transfer===planes)transfer=planes.slice();
    transfer.push(packed.buffer);
   }else{
    if(!(e.native instanceof Uint8Array)||!(e.under instanceof Uint8Array)||e.native.length!==length||e.under.length!==length)continue;
    emptyBgr??=new Uint8Array(3);
    erase={...e,width:1,height:1,native:emptyBgr,under:emptyBgr};
   }
   pets??=header.pets.slice();
   pets[i]={...pet,erase};
  }
  if(pets)message.p={...header,pets};
  post(message,transfer);
 }
 const canvases=createBrowserWorkerCanvases({send:(canvas,bitmap,motion,frame,overlays,expectsPoses,writes)=>post({k:'frame',expectsPoses,i:objects.handleOf(canvas),b:bitmap,m:motion,f:frame,o:overlays&&overlays.map(overlay),...(writes===undefined?null:{w:writes})},browserFrameTransfers(bitmap,motion,writes)),sendPoses,sendPose:(_canvas,pose,planes)=>post({k:'pose',p:pose},planes),sendRetire:canvas=>post({k:'frameRetired',i:objects.handleOf(canvas)})});
 // Queued writes and later() calls left at the end of a task are posted. Releases of page objects are posted as the
 // frames are: the page serves the shared slot as soon as it is written, ahead of frames still queued for it, so a
 // release sent there could free a canvas before the page had taken the last frame that named it.
 objects=createBrowserRemoteWorkerObjects({call:message=>channel.call(message),post:message=>channel.post(message),release:operations=>post({k:'release',o:operations}),canvasFactory:proxy=>canvases.wrap(proxy)});
 const root=(name,info)=>roots[name]===undefined?undefined:objects.proxy(roots[name],info);
 return {
  objects,
  petLimit:root('petLimit'),
  container:root('container'),foregroundWindowIndex:roots.foregroundWindowIndex===undefined?undefined:cachedForegroundWindowIndex(root('foregroundWindowIndex',{f:1}),createBrowserRemoteSharedWord(buffer,BROWSER_REMOTE_FOCUS_WORD)),optionStorage:roots.optionStorage===undefined?undefined:cachedOptionStorage(root('optionStorage'),roots.view===undefined?null:root('view')),viewport:root('viewport',{f:1}),
  audioContext:roots.audioContext===undefined?undefined:createBrowserRemoteAudioContext(root('audioContext'),root('audioSound'),{later:objects.later,flush:objects.flush,state:createBrowserRemoteSharedWord(buffer)}),
  presenter:options=>canvases.presenter({managedIdle:true,...options,clipMotionToBitmap:true,packMotionLayers:packFrameTransfers?packBrowserWorkerMotionLayers:null}),
  flush:()=>objects.flush(),
  // A page-dispatched listener or callback runs as one worker task.
  dispatch(data){try{objects.invoke(data);}catch(error){self.reportError(error);}finally{objects.flush();if(data.e)channel.completeEvent(data.e);}},
 };
}
