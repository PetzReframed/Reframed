// The pose drawing worker (browser-ballz-pose-worker.js) as the page and the game see it. Presentation only.
//
// The page starts the worker. On the main-thread runtime the game talks to it directly; on the worker runtime the
// page hands the game worker one port of a channel and the pose worker the other, so jobs go from the game to the
// drawing without passing the page, and the drawn poses go from the drawing to the page without passing the game.

// Whether this page uses the worker: it can start a module worker, it has at least four logical processors (the
// page, the game and the drawing each use one; with fewer the drawing would take time from the game, so a phone
// or a small machine keeps drawing in-between poses as without the worker), and the address does not say
// ?poseWorker=off.
const workerPost=globalThis.Worker?.prototype?.postMessage,portPost=globalThis.MessagePort?.prototype?.postMessage;
export function browserBallzPoseWorkerAllowed(view){
 try{return typeof view?.Worker==='function'&&(view.navigator?.hardwareConcurrency??0)>=4&&new URLSearchParams(view.location?.search??'').get('poseWorker')!=='off';}catch{return false;}
}
// The worker, or null where it is not used or cannot be started.
export function createBrowserBallzPoseWorker(view){
 if(!browserBallzPoseWorkerAllowed(view))return null;
 try{return new view.Worker(new URL('./browser-ballz-pose-worker.js',import.meta.url),{type:'module',name:'petz-poses'});}catch{return null;}
}
// The game's end. The worker is not started with the game: want() asks for it, once, when the frame producer finds
// that updates leave room to capture poses (request(link) then starts it, or asks the page to), so a machine whose
// updates take the whole interval never loads it. attach(port) takes the worker itself or a message port to it.
// live() is true from the worker's 'ready' until it fails (its own report, an error event, a message that cannot
// be sent, or fail()); messages are posted only while live, and listen(fn) receives the worker's messages to the
// game. listen(fn,onFailure) returns an unsubscribe; onFailure is called once
// when the link ends, or immediately if it already ended. The port stays borrowed.
// onRecoveredError(error, where) receives the worker's own report (an exception while drawing, rebuilt as an Error):
// an error the game recovers from, since the game then draws the in-between poses itself (port addition: the page's
// calm report window). The link's other ends are not passed on: a worker that did not load or a message that could
// not be sent is the browser's, and fail() is the game's own decision.
export function createBrowserBallzPoseLink({request=()=>{},onRecoveredError=null}={}){
 const listeners=new Set();let port=null,ready=false,dead=false,asked=false,endpointReuse=false,layoutReuse=false;
 function fail(){
  if(dead)return;dead=true;ready=false;
  const ended=[...listeners];listeners.clear();
  if(port){port.removeEventListener?.('message',message);port.removeEventListener?.('error',fail);port.removeEventListener?.('messageerror',fail);port=null;}
  for(const entry of ended)entry.onFailure?.();
 }
 function message(event){
  const data=event.data;if(!data||typeof data.k!=='string'||dead)return;
  if(data.k==='ready'){ready=true;endpointReuse=data.endpointReuse===true;layoutReuse=data.layoutReuse===true;return;}
  if(data.k==='failed'){fail();onRecoveredError?.(Object.assign(Error(data.e?.m),{name:data.e?.n??'Error',stack:data.e?.s||undefined}),'pose drawing worker');return;}
  if(data.k!=='pose')for(const entry of listeners)entry.fn(data);
 }
 function attach(value){
  if(port||dead||!value)return;port=value;
  port.addEventListener('message',message);
  port.addEventListener('error',fail);port.addEventListener('messageerror',fail);
  port.start?.();
 }
 // A true job-post result means the transport copied the pose buffers and
 // cannot mutate the local capture. Adapters that retain a job do not qualify.
 function copies(post){return (typeof Worker==='function'&&port instanceof Worker&&post===Worker.prototype.postMessage)||
  (typeof MessagePort==='function'&&port instanceof MessagePort&&post===MessagePort.prototype.postMessage);}
 function canReuse(){
  if(!ready||dead||!endpointReuse||Object.hasOwn(port,'postMessage'))return false;
  const proto=Object.getPrototypeOf(port),post=Object.getOwnPropertyDescriptor(proto??{},'postMessage')?.value;
  return Boolean(post&&((post===workerPost&&proto===globalThis.Worker?.prototype)||(post===portPost&&proto===globalThis.MessagePort?.prototype)));
 }
 const link=Object.freeze({attach,reportsCopies:true,get endpointReuse(){return canReuse();},get layoutReuse(){return layoutReuse&&canReuse();},want(){if(asked||dead)return;asked=true;try{request(link);}catch{fail();}},live:()=>ready&&!dead,
  listen(fn,onFailure){if(dead){onFailure?.();return ()=>{};}const entry={fn,onFailure};listeners.add(entry);return ()=>listeners.delete(entry);},fail,
  post(message,transfer=[]){if(!ready||dead)return;try{
   const post=port.postMessage;
   const copied=message.k==='job'&&copies(post);
   post.call(port,message,transfer);return copied;
  }catch{fail();}}});
 return link;
}
