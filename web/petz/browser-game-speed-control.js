// General Options and Debug share the application's pause boundary. A paused
// game can open General Options and select a running speed from that dialog.
export function createBrowserGameSpeedControl({gameSpeed,debugOptions,debugPause,runWhenIdle,dispatchMenu,onFailure,diagnostics,onRecoveredError}){
 let pausedDialog=null;
 function state(){
  const {paused,canPause,canResume}=debugOptions.status();
  return {rate:gameSpeed.rate,paused,canPause,canResume};
 }
 function recovered(error){
  diagnostics.push(['game-speed',error]);
  onRecoveredError?.(error,'General Options > Game Speed');
 }
 function apply(speed){
  const s=debugOptions.status();
  if(speed===0)return s.canPause?debugOptions.pause().catch(recovered):undefined;
  gameSpeed.set(speed);
  if(s.paused&&s.canResume)return debugOptions.resume().catch(recovered);
 }
 function choose(speed){
  // OK runs inside the native dialog continuation. Wait for its owner to
  // release input and messages before requesting a Debug pause or resume.
  const afterDialog=()=>runWhenIdle(()=>apply(speed));
  return pausedDialog?pausedDialog.then(afterDialog):afterDialog();
 }
 function sendMenuMessage(hwnd,message,command,param){
  const dispatch=()=>dispatchMenu(hwnd,message,command,param);
  if(message!==0x111||command!==0x4e2a||!debugPause.paused)return dispatch();
  if(!pausedDialog&&!debugOptions.status().busy){
   // Dispatch synchronously, just as SendMessage does. The native command
   // queues its dialog task here, so runWhenIdle waits for that exact task.
   pausedDialog=debugPause.run(()=>{dispatch();return runWhenIdle(()=>{});});
   pausedDialog.then(()=>{pausedDialog=null;},error=>{pausedDialog=null;onFailure(error);});
  }
  return 1;
 }
 return Object.freeze({state,choose,sendMenuMessage});
}
