// The pose drawing worker (browser-ballz-pose-worker.js) as the page and the game see it. Presentation only.
//
// The page starts the worker. On the main-thread runtime the game talks to it directly; on the worker runtime the
// page hands the game worker one port of a channel and the pose worker the other, so jobs go from the game to the
// drawing without passing the page, and the drawn poses go from the drawing to the page without passing the game.

// Whether this page uses the worker: it can start a module worker, it has at least four logical processors (the
// page, the game and the drawing each use one; with fewer the drawing would take time from the game, so a phone
// or a small machine keeps drawing in-between poses as without the worker), and the address does not say
// ?poseWorker=off.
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
// game.
export function createBrowserBallzPoseLink({request=()=>{}}={}){
 const listeners=[];let port=null,ready=false,dead=false,asked=false;
 function attach(value){
  if(port||dead||!value)return;port=value;
  port.addEventListener('message',event=>{
   const data=event.data;if(!data||typeof data.k!=='string'||dead)return;
   if(data.k==='ready'){ready=true;return;}
   if(data.k==='failed'){dead=true;return;}
   if(data.k!=='pose')for(const fn of listeners)fn(data);
  });
  port.addEventListener('error',()=>{dead=true;});port.addEventListener('messageerror',()=>{dead=true;});
  port.start?.();
 }
 const link=Object.freeze({attach,want(){if(asked||dead)return;asked=true;try{request(link);}catch{dead=true;}},live:()=>ready&&!dead,listen(fn){listeners.push(fn);},fail(){dead=true;},
  post(message,transfer=[]){if(!ready||dead)return;try{port.postMessage(message,transfer);}catch{dead=true;}}});
 return link;
}
