import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeTextureBitmap,createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation,failNativeTaskContinuation} from './native-runtime-continuation.js';

// GetDepth4359b0 and CheckForValidBitmap436ef0..43759d BMP paths.
// JPEG-specific libjpeg setup/read-header4370e0 remains an explicit dependency.
const waiting=new WeakMap(),taskMessages=new WeakMap();
export function createNativeEditorBitmap(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor bitmap requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 function depth(bitmap,index){if(bitmap.fieldc===2)return bitmap.field11c.field8>>>0;if(bitmap.fieldc!==1)return 0;const shared=bitmap.field148,n=shared.field88>>>0,raw=shared.field84,h=nativeRuntimeMemoryFor(raw),at=i=>h?h.readPointer(raw,i*4):raw[i],frame=(index<<16)>>16;let i=1;while(i<n&&(frame>>>0)>=(at(i).field14>>>0))i++;const selected=at(i-1);if(i===n&&(frame>>>0)>=((selected.field1c+selected.field14)>>>0))return 0;return at(i-1).field0>>>0;}
 // ErrorMessage 401380 (436f8f, 436fde, ...) is a modal MessageBox with one button, and nothing after the call reads its
 // answer. The Editor's readers that validate a picture are not tasks, so a box that has to wait for the player is handed
 // to the application's task owner, as a window procedure hands on a task that reached a modal: the boxes of one run
 // are shown in their order, each with the text of its own file, and the reader goes on with the next picture at once.
 // Inside DoWM_TIMER the original queues the error itself (6587d0) and nothing waits.
 function notify(code,path,clear){
  if(world.reportNativeEditorBitmapError401380!==undefined)return call('reportNativeEditorBitmapError401380',code,path,0x15ad,0x1589,0x84a50000,clear);
  const owner=call('getNativeRuntimeMemory'),captured=taskMessages.get(owner);if(captured){captured.push({code,path:bytes(path).slice(),clear});return;}
  const box=runNativeTask(createNativeErrorMessage(world).show(code,bytes(path),0x15ad,0x1589,0x84a50000,clear));if(!isNativeTaskContinuation(box))return box;
  let boxes=waiting.get(owner);if(!boxes)waiting.set(owner,boxes=[]);boxes.push(box);if(boxes.length>1)return; // one list per game: callers pass scoped views of the world
  const all=runNativeTask(function*(){while(boxes.length){try{yield* claimNativeTaskContinuation(boxes[0]);}finally{boxes.shift();}}}());
  try{if(call('queueNativeApplicationTask',all)===false)fail('exclusive task ownership for the message');}catch(error){boxes.length=0;failNativeTaskContinuation(all,error);}
 }
 // Save's synchronous serializers can fail after opening a bitmap notice. Keep that notice on Save's own
 // continuation, before its typed catch opens the save-failure box, instead of scheduling two modal owners.
 function* withMessagesTask(receiver,operation){
  const owner=nativeRuntimeMemoryFor(receiver),boxes=[];if(!owner||owner!==call('getNativeRuntimeMemory'))fail('the Area and messages to share their runtime');if(taskMessages.has(owner))fail('one bitmap message capture per synchronous serialization');
  let result,error,failed=false;taskMessages.set(owner,boxes);
  try{result=operation();}catch(e){error=e;failed=true;}finally{taskMessages.delete(owner);}
  // CheckForValidBitmap may set the throwing error after ErrorMessage(clear=1). Its suspended message must
  // finish first; keep the already-produced error for the caller's original typed catch after it returns.
  const state=boxes.length&&failed&&Number.isInteger(error?.nativeCode)?call('getRawMemoryErrorState'):null,code=state?.code,parameter=state?.parameter instanceof Uint8Array?state.parameter.slice():state?.parameter;
  for(const box of boxes)yield* createNativeErrorMessage(world).show(box.code,box.path,0x15ad,0x1589,0x84a50000,box.clear);
  if(state){state.code=code;state.parameter=parameter;}
  if(failed)throw error;return result;
 }
 function check(receiver,path,show=1,throwing=0){const h=nativeRuntimeMemoryFor(receiver),supplied=call('getNativeEditorBitmapStackBytes',receiver,0x3f0);if(!h||!(supplied instanceof Uint8Array)||supplied.length!==0x3f0)fail('actual0x3f0 automatic bytes');const raw=h.registerStackStorage(supplied),film=createNativeTextureBitmapStorage(h.bytes(raw,0x25c,0x150)),bitmap=createNativeTextureBitmap(world),memoryApi=createNativeRawMemory(world),destroyMemory=createNativeMemoryDestruction(world);let filmReady=false,memoryReady=false,memory;
  const retire=()=>{if(memoryReady){memoryReady=false;destroyMemory.destroy(memory);}if(filmReady){filmReady=false;bitmap.destroy(film,0);}};
  //490050 copies1023 bytes then writes its terminator at2045, outside the
  // separately owned error-global buffer. Preserve that explicit boundary.
  const error=(code,line)=>{const state=call('getRawMemoryErrorState'),b=bytes(path),n=b.indexOf(0);if(n<0)fail('terminated native error parameter');if(n>=0x3ff)fail('original490050 overflow into adjacent error-global backing');state.parameter=String.fromCharCode(...b.subarray(0,n));state.code=code;call('reportRawMemoryDiagnostic',0x63ac58,0x63e1c0,line,code);throw Object.assign(Error('Native bitmap validation failed'),{nativeCode:state.code});};
  try{bitmap.construct(film,null);filmReady=true;memory=memoryApi.construct(h.bytes(raw,0x3bc,32),null);memoryReady=true;let result;
   try{result=world.loadNativeEditorBitmapValidationMemory===undefined?createNativeMemoryLoading(world).load(memory,path,'rb',0,throwing):call('loadNativeEditorBitmapValidationMemory',memory,path,'rb',0,throwing);}catch(e){if(!Number.isInteger(e?.nativeCode))throw e;const state=call('getRawMemoryErrorState');if(show&255)notify(state.code,path,0);call('reportRawMemoryDiagnostic',0x63ac58,0x63e1c0,0x4d2,state.code);throw Object.assign(Error('Native bitmap file validation load failed'),{nativeCode:state.code});}
   if(result!==0){if(show&255)notify(result,path,1);retire();h.releaseStackStorage(raw);return result;}
   const b=bytes(path),end=b.indexOf(0);if(end<0)fail('terminated filename');let dot=-1;for(let i=0;i<end;i++)if(b[i]===46)dot=i;const extension=dot<0?'':String.fromCharCode(...b.subarray(dot,end)).toLowerCase();
   if(extension.startsWith('.jpg')||extension.startsWith('.jpeg')){try{call('validateNativeEditorJpegHeader4370e0',memory,h.bytes(raw,0,0x234));result=0;}catch(e){if(!Number.isInteger(e?.nativeCode))throw e;if(show&255)notify(0x41,path,1);const state=call('getRawMemoryErrorState');state.previousCode=state.code;state.code=0;if(throwing&255)error(0x41,0x4f9);result=0x41;}}
   else{const pixels=memoryApi.lock(memory,0,0);if((memory.field8>>>0)<54){memoryApi.unlock(memory);if(show&255)notify(0x41,path,1);retire();h.releaseStackStorage(raw);return 0x41;}const source=bytes(pixels);h.bytes(raw,0x3ac,14).set(source.subarray(0,14));h.bytes(raw,0x234,40).set(source.subarray(14,54));memoryApi.unlock(memory);const d=new DataView(supplied.buffer,supplied.byteOffset,supplied.length);if(d.getUint16(0x3ac,true)!==0x4d42){if(show&255)notify(0x41,path,1);result=0x41;}else if(d.getUint32(0x244,true)!==0){if(show&255)notify(0x40,path,1);result=0x40;}if((throwing&255)&&result!==0)error(result,0x535);}
   retire();h.releaseStackStorage(raw);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)){retire();h.releaseStackStorage(raw);}throw e;}
 }
 return{depth,check,withMessagesTask};
}
