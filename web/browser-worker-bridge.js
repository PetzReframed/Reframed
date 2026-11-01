// Worker side of the page bridge: synchronous proxies of the page roots
// (container, option storage, viewport, AudioContext), worker canvases and the
// frame presenter. See browser-native-application-host.js for the page side.
import {createBrowserRemoteWorkerChannel,createBrowserRemoteSharedWord} from './browser-remote-channel.js';
import {createBrowserRemoteWorkerObjects} from './browser-remote-objects.js';
import {createBrowserWorkerCanvases} from './browser-worker-canvas.js';
import {createBrowserRemoteAudioContext} from './browser-remote-audio.js';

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
export function connectBrowserWorkerPage({buffer,roots,post=(message,transfer=[])=>self.postMessage(message,transfer)}){
 let objects=null;
 const channel=createBrowserRemoteWorkerChannel(buffer,{poke:()=>post({k:'poke'}),handle:request=>objects.invoke(request)});
 // A frame's overlays name their page elements by handle (the page presenter places them).
 const overlay=o=>({seq:o.seq,element:objects.handleOf(o.element),x:o.x,y:o.y,hidden:o.hidden,dx:o.dx,dy:o.dy,styles:o.styles.map(([e,k,v])=>[objects.handleOf(e),k,v])});
 const canvases=createBrowserWorkerCanvases({send:(canvas,bitmap,motion,frame,overlays)=>post({k:'frame',i:objects.handleOf(canvas),b:bitmap,m:motion,f:frame,o:overlays&&overlays.map(overlay)},[bitmap]),sendPoses:(canvas,poses)=>post({k:'poses',i:objects.handleOf(canvas),p:poses})});
 // Queued writes and later() calls left at the end of a task are posted.
 objects=createBrowserRemoteWorkerObjects({call:message=>channel.call(message),post:message=>channel.post(message),canvasFactory:proxy=>canvases.wrap(proxy)});
 const root=(name,info)=>roots[name]===undefined?undefined:objects.proxy(roots[name],info);
 return {
  objects,
  container:root('container'),optionStorage:roots.optionStorage===undefined?undefined:cachedOptionStorage(root('optionStorage'),roots.view===undefined?null:root('view')),viewport:root('viewport',{f:1}),
  audioContext:roots.audioContext===undefined?undefined:createBrowserRemoteAudioContext(root('audioContext'),root('audioSound'),{later:objects.later,state:createBrowserRemoteSharedWord(buffer)}),
  presenter:options=>canvases.presenter(options),
  flush:()=>objects.flush(),
  // A page-dispatched listener or callback runs as one worker task.
  dispatch(data){try{objects.invoke(data);}catch(error){self.reportError(error);}finally{objects.flush();if(data.e)channel.completeEvent(data.e);}},
 };
}
