// The pose drawing worker: draws pets at in-between poses off the game's thread (browser-ballz-pose-drawer.js has
// the work, browser-ballz-pose-replica.js the drawing). Presentation only: it holds copies, and nothing it does
// reaches the game's heap, its random values or its timing.
//
// The page starts it (browser-ballz-pose-link.js). The game's messages arrive on this worker itself (main-thread
// runtime) or on the port the page passes in {k:'port', port} (worker runtime); messages for the game go back the
// same way. Drawn poses always go to the page, which shows them. {k:'stats', i} is answered with the counters.
import {createBrowserBallzPoseReplica} from './browser-ballz-pose-replica.js';
import {createBrowserBallzPoseDrawer} from './browser-ballz-pose-drawer.js';

// A turn of the event loop between two draws, so a job that arrived meanwhile is seen.
const turn=new MessageChannel(),turns=[];turn.port1.onmessage=()=>turns.shift()?.();
let game=self;
const scratch=typeof WeakRef==='function'?{}:null;
const drawer=createBrowserBallzPoseDrawer({createReplica:()=>createBrowserBallzPoseReplica({clonedGlobals:true,scratch}),toGame:(message,transfer=[])=>game.postMessage(message,transfer),toPage:(message,transfer=[])=>self.postMessage(message,transfer),defer:fn=>{turns.push(fn);turn.port2.postMessage(0);}});
// An exception while drawing is this worker's own failure report: {k:'failed', e} with the error's message, name and
// stack (as the game worker reports its own). The game then draws the in-between poses itself, and the page shows the
// error in its calm report window (browser-ballz-pose-link.js).
function fromGame(event){try{drawer.receive(event.data);}catch(error){game.postMessage({k:'failed',e:{m:String(error?.message??error),n:error?.name??'Error',s:String(error?.stack??'')}});}}
self.onmessage=event=>{
 const data=event.data;
 if(data?.k==='port'){game=data.port;game.onmessage=fromGame;game.postMessage({k:'ready',endpointReuse:true,layoutReuse:true});}
 else if(data?.k==='stats')self.postMessage({k:'stats',i:data.i,v:drawer.stats()});
 else fromGame(event);
};
self.postMessage({k:'ready',endpointReuse:true,layoutReuse:true});
