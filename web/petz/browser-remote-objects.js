import {browserMenuShortcutEvent,browserPhotoShortcutEvent,browserClientGameKeyPrevented} from './browser-keybind-settings.js';

// Page objects as seen from the game worker, and worker functions as seen from
// the page. Property reads, method calls and constructors are synchronous calls
// on the live page object. Property writes are queued in order and delivered
// before the next synchronous call or at the end of the worker task, so every
// later read observes them. Values cross by handle (objects, functions) or by
// copy (primitives, plain objects, arrays, typed arrays, DOMRect). Anything
// else fails explicitly. A later() method call is queued with the writes; the
// worker names its result objects (negative handles) in advance. With post,
// the end-of-task delivery does not wait for the page.
//
// Each side releases what the other sent once its own copy is collected: the
// worker its page-object proxies, the page its worker-function stubs. A
// release carries how many copies the releasing side received, and the sender
// keeps a handle it sent again meanwhile.

const MARK='$';
// A worker object passed to the page may observe it (worker canvases record
// insertion); symbol reads on remote proxies stay local.
export const REMOTE_ATTACH=Symbol('remote attach');
function encodeNumber(v){return Number.isNaN(v)?{[MARK]:'n',v:'NaN'}:v===Infinity?{[MARK]:'n',v:'Infinity'}:v===-Infinity?{[MARK]:'n',v:'-Infinity'}:Object.is(v,-0)?{[MARK]:'n',v:'-0'}:v;}
function decodeNumber(v){return v==='NaN'?NaN:v==='Infinity'?Infinity:v==='-Infinity'?-Infinity:-0;}
const typedArrays=new Map([Uint8Array,Uint8ClampedArray,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array].map(type=>[type.name,type]));
function encodeTyped(value){
 const bytes=new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
 if(typeof bytes.toBase64==='function'){
  const encoded=bytes.toBase64();
  return {[MARK]:'t',c:value.constructor.name,d:encoded};
 }
 let text='';
 for(let i=0;i<bytes.length;i+=0x8000)text+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
 return {[MARK]:'t',c:value.constructor.name,d:btoa(text)};
}
function decodeBytes(encoded){
 if(typeof encoded==='string'&&typeof Uint8Array.fromBase64==='function'){
  try{return Uint8Array.fromBase64(encoded);}
  catch(error){if(!(error instanceof SyntaxError))throw error;}
 }
 // Preserve atob's input coercion and InvalidCharacterError for malformed messages.
 const text=atob(encoded),bytes=new Uint8Array(text.length);
 for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
 return bytes;
}
function decodeTyped(value){
 const bytes=decodeBytes(value.d);
 switch(value.c){
  case 'Uint8Array':return bytes;
  case 'Uint8ClampedArray':return new Uint8ClampedArray(bytes.buffer);
  case 'Int8Array':return new Int8Array(bytes.buffer);
  case 'Uint16Array':return new Uint16Array(bytes.buffer);
  case 'Int16Array':return new Int16Array(bytes.buffer);
  case 'Uint32Array':return new Uint32Array(bytes.buffer);
  case 'Int32Array':return new Int32Array(bytes.buffer);
  case 'Float32Array':return new Float32Array(bytes.buffer);
  case 'Float64Array':return new Float64Array(bytes.buffer);
  default:throw TypeError(`Unsupported remote typed array ${value.c}.`);
 }
}
const plain=value=>{const p=Object.getPrototypeOf(value);return p===Object.prototype||p===null;};
// Define own data properties even for a key named __proto__.
const copyRecord=(record,convert)=>Object.fromEntries(Object.entries(record).map(([key,value])=>[key,convert(value)]));
// A page array marked here crosses to the worker by copy (each item encoded)
// instead of by handle, so one call can return several page objects.
const copies=new WeakSet();
export function browserRemoteCopy(array){if(!Array.isArray(array))throw TypeError('Only arrays cross by copy.');copies.add(array);return array;}

// ---------------------------------------------------------------- worker side
// call(request) performs one synchronous page call and returns its decoded value;
// post(request), when given, delivers queued operations without an answer.
// release(operations), when given, delivers the proxy releases instead, after the
// queued operations: on the path of the worker's other messages to the page, so a
// release reaches the page after every message that named its handle (a frame
// naming its canvas, browser-worker-bridge.js).
export function createBrowserRemoteWorkerObjects({call,post=null,release=null,canvasFactory=null}){
 const proxies=new Map(),handleOf=new WeakMap(),functions=new Map(),functionIds=new WeakMap(),functionsSent=new Map(),pending=[],releases=release?[]:pending,methodMarker={};
 let nextFunction=1,nextLater=-1,flushScheduled=false;
 // A release carries how many copies of the handle this side received, so the page keeps an object
 // it sent again meanwhile (the new copy then builds a fresh proxy here).
 const received=new Map();
 const released=typeof FinalizationRegistry==='function'?new FinalizationRegistry(id=>{const ref=proxies.get(id);if(ref&&!ref.deref()){proxies.delete(id);releases.push({d:id,n:received.get(id)??0});received.delete(id);schedule();}}):null;
 function schedule(){if(!flushScheduled){flushScheduled=true;queueMicrotask(flush);}}
 function flush(){flushScheduled=false;if(pending.length)(post??call)({o:pending.splice(0)});if(releases!==pending&&releases.length)release(releases.splice(0));}
 function request(q){const message={q};if(pending.length)message.o=pending.splice(0);return decode(call(message));}
 function encode(value){
  if(value===undefined)return {[MARK]:'u'};
  if(value===null||typeof value==='string'||typeof value==='boolean')return value;
  if(typeof value==='number')return encodeNumber(value);
  const handle=handleOf.get(value);if(handle!==undefined){value[REMOTE_ATTACH]?.();return {[MARK]:'h',i:handle};}
  // A function keeps its id; a released one is held again when sent again.
  if(typeof value==='function'){let id=functionIds.get(value);if(id===undefined){id=nextFunction++;functionIds.set(value,id);}functions.set(id,value);functionsSent.set(id,(functionsSent.get(id)??0)+1);return {[MARK]:'w',i:id};}
  if(ArrayBuffer.isView(value)&&typedArrays.get(value.constructor.name)===value.constructor)return encodeTyped(value);
  if(Array.isArray(value))return value.map(encode);
  if(typeof value==='object'&&plain(value))return {[MARK]:'o',v:copyRecord(value,encode)};
  throw TypeError(`Value cannot cross to the page: ${Object.prototype.toString.call(value)}.`);
 }
 function decode(value){
  if(value===null||typeof value!=='object')return value;
  if(Array.isArray(value))return value.map(decode);
  switch(value[MARK]){
   case 'u':return undefined;
   case 'n':return decodeNumber(value.v);
   case 't':return decodeTyped(value);
   case 'o':return copyRecord(value.v,decode);
   case 'w':{const fn=functions.get(value.i);if(!fn)throw Error('Unknown worker function handle.');return fn;}
   case 'h':received.set(value.i,(received.get(value.i)??0)+1);return proxy(value.i,value);
   case 'm':return methodMarker;
  }
  throw TypeError('Malformed remote value.');
 }
 function proxy(id,info={}){
  const known=proxies.get(id)?.deref();if(known)return known;
  let result;
  if(info.f)result=new Proxy(function(){},{apply:(_t,self,args)=>request({a:id,t:encode(self),g:args.map(encode)}),construct:(_t,args)=>request({n:id,g:args.map(encode)}),get:(_t,k)=>k===Symbol.toPrimitive?undefined:request({p:id,k:String(k)})});
  else result=remote(id);
  if(info.c&&canvasFactory)result=canvasFactory(result,id);
  handleOf.set(result,id);proxies.set(id,new WeakRef(result));released?.register(result,id);
  return result;
 }
 function remote(id){
  const methods=new Map();
  return new Proxy({},{
   get(_t,k){
    if(typeof k==='symbol'){
     if(k===Symbol.iterator)return function*(){const length=request({p:id,k:'length'});for(let i=0;i<length;i++)yield request({p:id,k:String(i)});};
     return undefined;
    }
    // A key once read as a built-in method of this page object stays one (DOM
    // and storage methods are not replaced), so its stub is reused without a read.
    let method=methods.get(k);if(method)return method;
    const value=request({p:id,k});
    if(value!==methodMarker)return value;
    {method=function(...args){const self=this===undefined||this===globalThis?id:handleOf.get(this);if(self===undefined)throw TypeError(`Remote method ${k} requires a page receiver.`);return request({c:self,k,g:args.map(encode)});};methods.set(k,method);}
    return method;
   },
   set(_t,k,value){if(typeof k==='symbol')throw TypeError('Symbol properties cannot be written on page objects.');methods.delete(k);pending.push({s:id,k,v:encode(value)});schedule();return true;},
   has(_t,k){return typeof k==='symbol'?false:request({h:id,k});},
   deleteProperty(_t,k){methods.delete(String(k));pending.push({x:id,k:String(k)});schedule();return true;},
   ownKeys(){return request({y:id});},
   getOwnPropertyDescriptor(_t,k){return typeof k==='symbol'?undefined:{configurable:true,enumerable:true,writable:true,value:this.get(_t,k)};},
  });
 }
 // Queues target[k](...args) on the page in order with the property writes.
 // results 0: no result; 1: the result object; n>1: the n objects of the
 // resulting array. Each is a new page object, returned here as a proxy.
 // A page exception is reported like a failed queued write.
 function later(target,k,args,results=0){
  const self=handleOf.get(target);if(self===undefined)throw TypeError(`Remote method ${k} requires a page receiver.`);
  const op={l:self,k,g:args.map(encode)},ids=Array.from({length:results},()=>nextLater--);
  if(results===1)op.r=ids[0];else if(results>1)op.a=ids;
  pending.push(op);schedule();
  const values=ids.map(id=>{received.set(id,1);return proxy(id);});
  return results===1?values[0]:results>1?values:undefined;
 }
 // The page collected its stub after receiving n copies of the function;
 // copies sent since then keep it.
 function releaseFunction(id,n){const sent=functionsSent.get(id)??0;if(sent>n){functionsSent.set(id,sent-n);return;}functionsSent.delete(id);functions.delete(id);}
 // Page-initiated calls: worker functions, invoked nested or after posting,
 // posted function releases ({w, r: copies received}) and posted operation
 // failures ({w: 0, x}).
 function invoke(message){
  if(message.x!==undefined){const error=Error(message.x.m);error.name=message.x.n;throw error;}
  if(message.r!==undefined){releaseFunction(message.w,message.r);return null;}
  const fn=functions.get(message.w);if(!fn)throw Error('Unknown worker function handle.');
  return encode(fn.apply(decode(message.t),decode(message.g)));
 }
 return {proxy,encode,decode,invoke,flush,later,handleOf:value=>handleOf.get(value),get pending(){return pending.length;}};
}

// ------------------------------------------------------------------ page side
// Cancelable page events wait (bounded) for the worker listener so its
// preventDefault applies; pointer movement and non-cancelable events do not.
// The worker's only wheel listener (the game client's WM_MOUSEWHEEL) always
// cancels, so the page cancels a wheel itself and does not wait.
// Typed text (beforeinput insertText) into an edit marked data-native-subclassed
// is inserted by the worker's WM_CHAR procedure (browser-intro-dialog-platform.js):
// the page cancels the browser's insertion itself and still waits, so a worker
// answering after the bound inserts it late but once, never twice.
// Until the worker has inserted such text, the edit owes the player letters that are not in it yet,
// and anything the browser did to the edit meanwhile (Backspace, paste, a caret key, a press) would
// land before them. So while text is owed, later events aimed at that edit wait for the worker up to
// eventHoldMilliseconds instead: the worker runs events in the order posted, so when it has answered
// the held event the text is in and the browser's action follows it, as on the main thread, where a
// busy game holds every key back. A worker that does not answer within the hold is not waited for like
// that again until it answers an event (a dead worker cannot freeze the page key after key).
const ASYNC_EVENTS=new Set(['pointermove','pointerrawupdate','mousemove','wheel']);
const CLIENT_INTERACTIVE_SELECTOR='input,textarea,select,button,[contenteditable]:not([contenteditable="false"]),[role="dialog"],[role="menu"],[data-native-popup],[data-native-scroll-code]';
// Gameplay events on a bound native client surface have deterministic browser
// cancellation rules, so the page applies preventDefault() immediately and posts
// without spinning the main thread on awaitEvent() while the worker runs a tick.
function handleAsyncNativeClientEvent(event){
 const target=event.target;
 if(typeof target?.closest!=='function')return false;
 const type=event.type;
 if(type==='keydown'||type==='keyup'){
  if(event.isComposing||target.closest(CLIENT_INTERACTIVE_SELECTOR))return false;
  const active=target.ownerDocument?.activeElement,client=active?.closest?.('[data-native-client="true"]');
  if(!client||client.closest('[inert]')||active.closest?.(CLIENT_INTERACTIVE_SELECTOR))return false;
  if(browserClientGameKeyPrevented(event))event.preventDefault();
  return true;
 }
 const client=target.closest('[data-native-client="true"]');
 if(!client||client.closest('[inert]')||target.closest(CLIENT_INTERACTIVE_SELECTOR))return false;
 if(type==='click')return true;
 if(type==='contextmenu'){event.preventDefault();return true;}
 if(type==='pointerdown'||type==='pointerup'){
  if(event.pointerType==='mouse'||(event.pointerType==='pen'&&event.isPrimary))return true;
  if(event.pointerType==='touch'&&event.isPrimary!==false){event.preventDefault();return true;}
  return false;
 }
 if(type==='mousedown'||type==='mouseup'){
  if(target.dataset?.nativeAlternate==='true')return false;
  if(event.button===0||event.button===1||event.button===2){
   if(type==='mousedown')client.focus?.({preventScroll:true});
   event.preventDefault();
   return true;
  }
 }
 return false;
}
export function createBrowserRemotePageObjects({view=globalThis,nested,isServing,post,awaitEvent,eventTimeoutMilliseconds=250,eventHoldMilliseconds=5000,onEventTimeout=()=>{}}){
 // The desktop trial creates its canvas and events in the embedded game window.
 // Its DOM constructors differ from those in the window that loaded this module.
 const {HTMLCanvasElement,DOMRectReadOnly,Event}=view;
 const objects=new Map(),ids=new WeakMap(),stubs=new Map(),sent=new Map(),stubsReceived=new Map();let nextId=1,sequence=0,asyncError=null,owed=null,answering=true;
 // A stub is held weakly when the page can observe its collection; the
 // worker then drops its function unless it sent it again meanwhile (the new
 // copy builds a fresh stub here).
 const weak=typeof FinalizationRegistry==='function'&&typeof WeakRef==='function';
 const collected=weak?new FinalizationRegistry(id=>{const ref=stubs.get(id);if(ref&&!ref.deref()){stubs.delete(id);const n=stubsReceived.get(id)??0;stubsReceived.delete(id);post({w:id,r:n});}}):null;
 function register(value){let id=ids.get(value);if(id===undefined){id=nextId++;ids.set(value,id);objects.set(id,value);}return id;}
 function object(id){if(!objects.has(id))throw Error('Released or unknown page object handle.');return objects.get(id);}
 function encode(value){
  if(value===undefined)return {[MARK]:'u'};
  if(value===null||typeof value==='string'||typeof value==='boolean')return value;
  if(typeof value==='number')return encodeNumber(value);
  if(typeof value==='bigint')throw TypeError('BigInt cannot cross to the worker.');
  if(value.__workerFunction!==undefined)return {[MARK]:'w',i:value.__workerFunction};
  if(ArrayBuffer.isView(value)){
   const type=value.constructor,known=typedArrays.get(type.name);
   if(known&&(type===known||type===view[type.name]))return encodeTyped(value);
  }
  if(copies.has(value))return value.map(encode);
  if(typeof DOMRectReadOnly==='function'&&value instanceof DOMRectReadOnly){const {x,y,width,height,top,right,bottom,left}=value;return {[MARK]:'o',v:{x,y,width,height,top,right,bottom,left}};}
  const info={[MARK]:'h',i:register(value)};sent.set(info.i,(sent.get(info.i)??0)+1);
  if(typeof value==='function')info.f=1;
  else if(typeof HTMLCanvasElement==='function'&&value instanceof HTMLCanvasElement)info.c=1;
  return info;
 }
 function decode(value){
  if(value===null||typeof value!=='object')return value;
  if(Array.isArray(value))return value.map(decode);
  switch(value[MARK]){
   case 'u':return undefined;
   case 'n':return decodeNumber(value.v);
   case 't':return decodeTyped(value);
   case 'o':return copyRecord(value.v,decode);
   case 'h':return object(value.i);
   case 'w':return stub(value.i);
  }
  throw TypeError('Malformed remote value.');
 }
 function stub(id){
  if(weak)stubsReceived.set(id,(stubsReceived.get(id)??0)+1);
  let fn=weak?stubs.get(id)?.deref():stubs.get(id);if(fn)return fn;
  fn=function(...args){
   const message={w:id,t:encode(this===view||this===globalThis?undefined:this),g:args.map(encode)};
   if(isServing())return decode(nested(message));
   const event=args[0];
   if(typeof Event==='function'&&event instanceof Event&&(browserPhotoShortcutEvent(event)||browserMenuShortcutEvent(event)))event.preventDefault();
   if(typeof Event==='function'&&event instanceof Event&&event.type==='wheel')event.preventDefault();
   const typed=typeof Event==='function'&&event instanceof Event&&event.type==='beforeinput'&&event.inputType==='insertText'&&typeof event.data==='string'&&event.target?.dataset?.nativeSubclassed==='true';if(typed)event.preventDefault();
   if(typeof Event==='function'&&event instanceof Event&&!typed&&handleAsyncNativeClientEvent(event)){post(message);return undefined;}
   if(typeof Event==='function'&&event instanceof Event&&event.cancelable&&!ASYNC_EVENTS.has(event.type)){
    message.e=++sequence;post(message);const held=owed!==null&&event.target===owed;
    if(awaitEvent(message.e,held?eventHoldMilliseconds:eventTimeoutMilliseconds)){owed=null;answering=true;}
    else{if(held){owed=null;answering=false;}else if(typed&&answering)owed=event.target;onEventTimeout(event);}
    return undefined;
   }
   post(message);return undefined;
  };
  Object.defineProperty(fn,'__workerFunction',{value:id});
  if(weak){stubs.set(id,new WeakRef(fn));collected.register(fn,id);}else stubs.set(id,fn);
  return fn;
 }
 // A later() result is registered under the worker's handle, as sent once.
 function name(id,value){if(value===null||typeof value!=='object')throw TypeError('A later page call must return page objects.');objects.set(id,value);if(!ids.has(value))ids.set(value,id);sent.set(id,1);}
 function apply(op){
  if(op.s!==undefined){object(op.s)[op.k]=decode(op.v);return;}
  if(op.l!==undefined){
   const target=object(op.l),method=target[op.k];if(typeof method!=='function')throw TypeError(`Page object has no method ${op.k}.`);
   const value=method.apply(target,decode(op.g));
   if(op.r!==undefined)name(op.r,value);
   else if(op.a!==undefined){if(!Array.isArray(value)||value.length!==op.a.length)throw TypeError('A later page call must return its objects.');op.a.forEach((id,i)=>name(id,value[i]));}
   return;
  }
  if(op.x!==undefined){delete object(op.x)[op.k];return;}
  if(op.d!==undefined){const n=sent.get(op.d)??0;if(op.n!==undefined&&n>op.n){sent.set(op.d,n-op.n);return;}sent.delete(op.d);const value=objects.get(op.d);objects.delete(op.d);if(value!==undefined&&ids.get(value)===op.d)ids.delete(value);}
 }
 // A posted message (posted true) only carries operations. Their failure is
 // posted back and thrown in a worker task, as a failed end-of-task flush threw.
 function handle(message,posted=false){
  if(message.o)for(const op of message.o){try{apply(op);}catch(error){asyncError??=error;}}
  if(posted){if(asyncError){const error=asyncError;asyncError=null;post({w:0,x:{m:String(error?.message??error),n:error?.name??'Error'}});}return null;}
  if(asyncError){const error=asyncError;asyncError=null;throw error;}
  const q=message.q;if(!q)return null;
  // Built-in methods have no prototype; constructors (Image, Event) cross as functions.
  if(q.p!==undefined){const target=object(q.p),value=target[q.k];return typeof value==='function'&&value.prototype===undefined&&value.__workerFunction===undefined?{[MARK]:'m'}:encode(value);}
  if(q.c!==undefined){const target=object(q.c),method=target[q.k];if(typeof method!=='function')throw TypeError(`Page object has no method ${q.k}.`);return encode(method.apply(target,decode(q.g)));}
  if(q.a!==undefined)return encode(Reflect.apply(object(q.a),decode(q.t),decode(q.g)));
  if(q.n!==undefined)return encode(Reflect.construct(object(q.n),decode(q.g)));
  if(q.h!==undefined)return q.k in object(q.h);
  if(q.y!==undefined)return Reflect.ownKeys(object(q.y)).filter(k=>typeof k==='string');
  throw TypeError('Unknown remote request.');
 }
 return {register,encode,decode,handle,object};
}
