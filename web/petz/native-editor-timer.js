import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeEditorAreaTable,isNativeEditorTimerTable} from './native-editor-area-construction.js';

// Editor timer listener100011c0 (37B), callback100134a0 (397B), and
// control invalidation10013630 (167B). The listener uses g_PlaysceneEditor,
// not its incoming receiver or the current playscene. Frames are real shared
// automatic storage; native failures unwind, diagnostic host failures retain it.
export function createNativeEditorTimer(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor timer requires ${n}.`);},captured=(f,n,...a)=>{if(typeof f!=='function')fail(n);const r=f.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),heap=p=>nativeRuntimeMemoryFor(p)??fail('shared native owner');
 const data=p=>{const b=heap(p).bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);},get=(p,o)=>data(p).getInt32(o,true),set=(p,o,x)=>data(p).setInt32(o,x,true),ptr=(p,o)=>heap(p).readPointer(p,o),put=(p,o,x)=>heap(p).writePointer(p,o,x),byte=(p,o)=>heap(p).bytes(p,o,1)[0],putByte=(p,o,x)=>{heap(p).bytes(p,o,1)[0]=x;};
 function automatic(area,n,provider,body){const h=heap(area),bytes=call(provider,area,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail(`actual${n}-byte automatic storage`);const frame=h.registerStackStorage(bytes);try{const result=body(frame,h);h.releaseStackStorage(frame);return result;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(frame);throw error;}}
 // Complete imported Petz5Filmstrip::GetNumFrames435a30..435a6b.
 function frameCount(film){const kind=get(film,0xc);if(kind===2)return 1;if(kind!==1)return 0;const shared=ptr(film,0x148),count=get(shared,0x88);let total=0;if(count>0){const entries=ptr(shared,0x84);for(let i=0;i<count;i++)total=(total+get(ptr(entries,i*4),0x1c))|0;}return total;}
 function invalidateControl(area,hwnd,id,erase){return automatic(area,40,'getNativeEditorControlInvalidationStackBytes',(frame,h)=>{
  const getItem=world.getDlgItem,point=h.bytes(frame,0,8),rect=h.bytes(frame,8,16),client=h.bytes(frame,24,16);set(point,0,0);set(point,4,0);
  call('getClientRect',captured(getItem,'captured GetDlgItem',hwnd,id),client);
  call('getWindowRect',captured(getItem,'captured GetDlgItem',hwnd,id),rect);
  call('screenToClient',hwnd,point);call('offsetRect',rect,get(point,0),get(point,4));
  const bottom=get(rect,12),height=get(client,12),right=get(rect,8),width=get(client,8),top=(bottom-height+1)|0,left=(right-width+1)|0;
  set(rect,4,top);set(rect,0,left);set(rect,12,(height+top+2)|0);set(rect,8,(width+left+2)|0);
  return call('invalidateRect',hwnd,rect,erase);
 });}
 function run(area){if(!isNativeEditorAreaTable(area?.field0??(nativeRuntimeMemoryFor(area)?ptr(area,0):null)))fail('Area to Area_Editor RTTI result');return automatic(area,8,'getNativeEditorTimerStackBytes',(frame,h)=>{
  if(byte(area,0xf5c)){call('destroyWindow',ptr(area,0xf58));put(area,0xf58,null);putByte(area,0xf5c,0);}
  if(byte(area,0xf68)){
   const getShell=world.getShlGlobals,shell=()=>captured(getShell,'captured GetShlGlobals'),point=h.bytes(frame,0,8);set(point,0,0);set(point,4,0);putByte(area,0xf68,0);
   call('clientToScreen',shell().field540,point);shell().flag554=1;
   const application=world.global6587c0;if(application===undefined)fail('global6587c0');putByte(application,0x2d,0);putByte(application,0x2c,0);
   if(!nil(call('getCapture')))call('releaseCapture');
   set(area,0xf6c,(shell().field2f8+get(point,0))|0);const y=(shell().field2fc+get(point,4))|0,hwnd=ptr(area,0xf60),x=get(area,0xf6c);set(area,0xf70,y);
   call('trackPopupMenu',ptr(area,0xf64),2,x,y,0,hwnd,0);
  }
  const preview=ptr(area,0xd3c);if(nil(preview))return;const page=get(area,0xdd4);if(page!==5&&page!==6)return;
  let frameIndex=data(preview).getInt16(0x112,true);const counter=get(area,0xddc);set(area,0xddc,(counter+1)|0);
  if(page===5){if(counter>=1){frameIndex=(frameIndex+1)|0;set(area,0xddc,0);}const count=world.getNativeEditorFilmFrameCount435a30===undefined?frameCount(preview):call('getNativeEditorFilmFrameCount435a30',preview);if(frameIndex>=count)frameIndex=-5;}
  else{if(counter>=1){frameIndex=(frameIndex+get(area,0xdd8))|0;set(area,0xddc,0);}const count=world.getNativeEditorFilmFrameCount435a30===undefined?frameCount(preview):call('getNativeEditorFilmFrameCount435a30',preview);if(frameIndex===((count+4)|0)){frameIndex=(frameIndex-1)|0;set(area,0xdd8,-1);}if(frameIndex===-6){frameIndex=-5;set(area,0xdd8,1);}}
  data(ptr(area,0xd3c)).setInt16(0x112,frameIndex,true);invalidateControl(area,ptr(area,0xf60),0x55f,0);
 });}
 function invoke(_member,table,slot){if(!isNativeEditorTimerTable(table)||slot!==0)fail('canonical Editor timer slot0');const area=world.global66a800;return run(area);}
 return{invoke,run,invalidateControl,frameCount};
}
