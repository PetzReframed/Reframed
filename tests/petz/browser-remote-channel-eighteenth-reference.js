// Reference copy of web/petz/browser-remote-channel.js before the eighteenth speed pass (no posted messages).
// browser-audio-posted-eighteenth-fast.test.mjs compares the current modules with it.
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
const TURN=0,LENGTH=1,PAGE_ACTIVE=2,EVENT_DONE=3,PAGE_WAITING=4,SLOT_BYTES=1<<24,HEADER=16;
const IDLE=0,WORKER=1,PAGE=2;
export function createBrowserRemoteChannelBuffer(){return new SharedArrayBuffer(HEADER*4+SLOT_BYTES);}
export function browserRemoteChannelAvailable(scope=globalThis){return scope.crossOriginIsolated===true&&typeof SharedArrayBuffer==='function'&&typeof Atomics?.wait==='function';}

function slot(buffer){
 const control=new Int32Array(buffer,0,HEADER),bytes=new Uint8Array(buffer,HEADER*4,SLOT_BYTES),encoder=new TextEncoder(),decoder=new TextDecoder();
 function write(message,turn){
  const text=JSON.stringify(message),encoded=encoder.encode(text);
  if(encoded.length>SLOT_BYTES)throw RangeError('Remote call message exceeds the shared slot.');
  bytes.set(encoded);Atomics.store(control,LENGTH,encoded.length);Atomics.store(control,TURN,turn);Atomics.notify(control,TURN);
 }
 // TextDecoder cannot read shared memory directly.
 function read(){const length=Atomics.load(control,LENGTH);return JSON.parse(decoder.decode(bytes.slice(0,length)));}
 return {control,write,read};
}

// Worker side. handle(request) serves page-initiated nested calls.
export function createBrowserRemoteWorkerChannel(buffer,{poke,handle}){
 const {control,write,read}=slot(buffer);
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
  call(request){
   write(request,PAGE);
   if(Atomics.load(control,PAGE_ACTIVE)===0&&Atomics.load(control,PAGE_WAITING)===0)poke();
   const response=receive();
   if(response.r==='x'){const error=Error(response.m);error.name=response.n;throw error;}
   return response.v;
  },
  completeEvent(sequence){Atomics.store(control,EVENT_DONE,sequence);Atomics.notify(control,EVENT_DONE);},
 };
}

// Page side. handle(request) serves worker calls; nested(request) calls the
// worker synchronously and is valid only while a worker call is being served.
export function createBrowserRemotePageChannel(buffer,{handle,lingerMilliseconds=0.25,now=()=>performance.now()}){
 const {control,write,read}=slot(buffer);let depth=0;
 function serveOne(){
  const message=read();depth++;let response;
  try{response={r:'v',v:handle(message)};}catch(error){response={r:'x',m:String(error?.message??error),n:error?.name??'Error'};}
  finally{depth--;}
  write(response,WORKER);
 }
 function serve(){
  Atomics.store(control,PAGE_ACTIVE,1);
  try{
   for(let until=now()+lingerMilliseconds;;){
    if(Atomics.load(control,TURN)===PAGE){serveOne();until=now()+lingerMilliseconds;continue;}
    if(now()>=until)break;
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
 return {serve,nested,awaitEvent,get serving(){return depth>0;}};
}
