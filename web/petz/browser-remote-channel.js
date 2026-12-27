// Synchronous calls between the game worker and the page over one shared slot.
// Only the worker starts a conversation (a DOM/platform call on a page object).
// While the page services it, page code may call worker functions (for example
// focus listeners that the browser runs inside focus()); those nested calls use
// the same slot in strict stack order. Page events never interrupt a running
// worker task: they arrive by postMessage and run at the worker's next task
// boundary, while the page waits (bounded) for their completion.
// Requires cross-origin isolation (SharedArrayBuffer).
// PAGE_WAITING: the page holds an Atomics.waitAsync on TURN, so the worker's
// notify wakes it without a posted message and without the page spinning.
// A posted message (post) uses the slot without an answer: the worker goes on,
// and its next use of the slot waits until the page has taken it. The page
// handles it outside any worker call, so page code it runs cannot call the
// worker synchronously.
// SHARED_WORD: Int32 cells the page writes for the worker to read without a call
// (createBrowserRemoteSharedWord): BROWSER_REMOTE_AUDIO_WORD holds the AudioContext
// state, BROWSER_REMOTE_FOCUS_WORD a count of focus changes.
const TURN=0,LENGTH=1,PAGE_ACTIVE=2,EVENT_DONE=3,PAGE_WAITING=4,SHARED_WORD=5,SLOT_BYTES=1<<24,HEADER=16;
const IDLE=0,WORKER=1,PAGE=2;
export function createBrowserRemoteChannelBuffer(){return new SharedArrayBuffer(HEADER*4+SLOT_BYTES);}
export function browserRemoteChannelAvailable(scope=globalThis){return scope.crossOriginIsolated===true&&typeof SharedArrayBuffer==='function'&&typeof Atomics?.wait==='function';}
export const BROWSER_REMOTE_AUDIO_WORD=0,BROWSER_REMOTE_FOCUS_WORD=1,BROWSER_REMOTE_STATE_WORD=2,BROWSER_REMOTE_TICK_WORD=3,BROWSER_REMOTE_CAR_WORD=4;
export function createBrowserRemoteSharedWord(buffer,word=BROWSER_REMOTE_AUDIO_WORD){const control=new Int32Array(buffer,0,HEADER),at=SHARED_WORD+word;return {read:()=>Atomics.load(control,at),write:value=>{Atomics.store(control,at,value);}};}

function slot(buffer){
 const control=new Int32Array(buffer,0,HEADER),bytes=new Uint8Array(buffer,HEADER*4,SLOT_BYTES),encoder=new TextEncoder(),decoder=new TextDecoder();
 // Probe this realm's encoder with no payload. Some engines accept ordinary
 // destinations but reject a SharedArrayBuffer-backed view.
 let direct=false;
 if(typeof encoder.encodeInto==='function'){
  try{direct=encoder.encodeInto('',bytes).written===0;}catch{/* retain the copying path */}
 }
 function write(message,turn){
  const text=JSON.stringify(message);
  let length;
  // Three UTF-8 bytes per UTF-16 code unit is an upper bound, including
  // paired surrogates. A direct write here cannot run out of room.
  if(direct&&typeof text==='string'&&text.length<=Math.floor(SLOT_BYTES/3)){
   length=encoder.encodeInto(text,bytes).written;
  }else{
   const encoded=encoder.encode(text);
   if(encoded.length>SLOT_BYTES)throw RangeError('Remote call message exceeds the shared slot.');
   bytes.set(encoded);length=encoded.length;
  }
  Atomics.store(control,LENGTH,length);Atomics.store(control,TURN,turn);Atomics.notify(control,TURN);
 }
 // The sender waits for TURN before reusing these bytes. Nested calls and
 // posted messages finish decoding before dispatch or acknowledgement.
 let sharedDecode;
 function read(){
  const length=Atomics.load(control,LENGTH);
  if(sharedDecode===undefined){
   let text;
   try{text=decoder.decode(bytes.subarray(0,length));sharedDecode=true;}
   catch(error){if(!(error instanceof TypeError))throw error;sharedDecode=false;}
   if(sharedDecode)return JSON.parse(text);
  }
  const input=sharedDecode?bytes.subarray(0,length):bytes.slice(0,length);
  return JSON.parse(decoder.decode(input));
 }
 return {control,write,read};
}

// Worker side. handle(request) serves page-initiated nested calls.
export function createBrowserRemoteWorkerChannel(buffer,{poke,handle}){
 const {control,write,read}=slot(buffer);let posted=false,depth=0;
 function settle(){if(!posted)return;while(Atomics.load(control,TURN)===PAGE)Atomics.wait(control,TURN,PAGE);posted=false;}
 function send(request){settle();write(request,PAGE);if(Atomics.load(control,PAGE_ACTIVE)===0&&Atomics.load(control,PAGE_WAITING)===0)poke();}
 function call(request){
  send(request);
  let response;depth++;try{response=receive();}finally{depth--;}
  if(response.r==='x'){const error=Error(response.m);error.name=response.n;throw error;}
  return response.v;
 }
 function receive(){
  for(;;){
   Atomics.wait(control,TURN,PAGE);
   if(Atomics.load(control,TURN)!==WORKER)continue;
   const message=read();
   if(message.r!==undefined){Atomics.store(control,TURN,IDLE);return message;}
   let response;try{response={r:'v',v:handle(message)};}catch(error){response={r:'x',m:String(error?.message??error),n:error?.name??'Error'};}
   write(response,PAGE);
  }
 }
 return {
  call,
  // Inside a call (serving a nested page call) the page is waiting for the
  // slot, so a post is a call.
  post(request){if(depth){call(request);return;}send({a:request});posted=true;},
  completeEvent(sequence){Atomics.store(control,EVENT_DONE,sequence);Atomics.notify(control,EVENT_DONE);},
 };
}

// Page side. handle(request) serves worker calls; nested(request) calls the
// worker synchronously and is valid only while a worker call is being served.
// handle(request,true) runs a posted message; it returns nothing.
export function createBrowserRemotePageChannel(buffer,{handle,lingerMilliseconds=0.25,now=()=>performance.now()}){
 const {control,write,read}=slot(buffer);let depth=0;
 function serveOne(){
  const message=read();
  if(message.a!==undefined){try{handle(message.a,true);}finally{Atomics.store(control,TURN,IDLE);Atomics.notify(control,TURN);}return false;}
  depth++;let response;
  try{response={r:'v',v:handle(message)};}catch(error){response={r:'x',m:String(error?.message??error),n:error?.name??'Error'};}
  finally{depth--;}
  write(response,WORKER);
  return true;
 }
 function serve(){
  Atomics.store(control,PAGE_ACTIVE,1);
  try{
   let shouldLinger=false,until=0;
   for(;;){
    if(Atomics.load(control,TURN)===PAGE){
     if(serveOne()){shouldLinger=true;until=now()+lingerMilliseconds;}
     else if(shouldLinger){until=now()+lingerMilliseconds;}
     continue;
    }
    if(!shouldLinger||now()>=until)break;
   }
  }finally{Atomics.store(control,PAGE_ACTIVE,0);}
  if(Atomics.load(control,TURN)===PAGE)serve();
 }
 function nested(request){
  if(depth===0)throw Error('Synchronous worker calls require an active worker call.');
  write(request,WORKER);
  for(;;){
   if(Atomics.load(control,TURN)!==PAGE)continue;
   const message=read();
   if(message.r!==undefined){
    if(message.r==='x'){const error=Error(message.m);error.name=message.n;throw error;}
    return message.v;
   }
   depth++;let response;try{response={r:'v',v:handle(message)};}catch(error){response={r:'x',m:String(error?.message??error),n:error?.name??'Error'};}finally{depth--;}
   write(response,WORKER);
  }
 }
 // Waits for a posted event's completion while serving the worker's calls.
 function awaitEvent(sequence,timeoutMilliseconds){
  Atomics.store(control,PAGE_ACTIVE,1);
  try{
   for(const until=now()+timeoutMilliseconds;Atomics.load(control,EVENT_DONE)<sequence;){
    if(Atomics.load(control,TURN)===PAGE){serveOne();continue;}
    if(now()>=until)return false;
   }
   return true;
  }finally{Atomics.store(control,PAGE_ACTIVE,0);if(Atomics.load(control,TURN)===PAGE)serve();}
 }
 // Between worker calls the page waits asynchronously for the next request.
 function arm(){
  if(typeof Atomics.waitAsync!=='function')return;
  const value=Atomics.load(control,TURN);
  if(value===PAGE){serve();queueMicrotask(arm);return;}
  const wait=Atomics.waitAsync(control,TURN,value);
  if(!wait.async){queueMicrotask(arm);return;}
  Atomics.store(control,PAGE_WAITING,1);
  wait.value.then(()=>{Atomics.store(control,PAGE_WAITING,0);if(Atomics.load(control,TURN)===PAGE)serve();arm();});
 }
 arm();
 // Serves what the worker left in the slot, so a posted message is handled
 // before the worker's later postMessage messages.
 function drain(){if(Atomics.load(control,TURN)===PAGE)serve();}
 return {serve,drain,nested,awaitEvent,get serving(){return depth>0;}};
}
