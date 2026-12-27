import {createNativeEditorTimer} from './native-editor-timer.js';
import {isNativeEditorTimerTable} from './native-editor-area-construction.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation,failNativeTaskContinuation,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeWorldUpdate} from './native-world-update.js';
import {createNativeApplicationUpdate} from './native-application-update.js';
import {createNativeApplicationCommands,isNativeApplicationCloseContinuation} from './native-application-commands.js';
import {createNativePhotoDialog} from './native-photo-dialog.js';
// Original404310..404443 (307 bytes), SHA256
//54f8d558ba7f502d2dd9024153c07a74d169b263e0a3167f829c77e23907f6f1.
// Startup40229d and alternate loop402e70 request SetTimer(HWND,1003,50,NULL).
// Delivery is WM_TIMER1003, not elapsed-time accumulation. The platform owns
// message coalescing. Fast mode posts ONE additional message only to an empty
// queue. No browser timer, RAF, catch-up or wall-clock sampling is invented.
// All provider calls synchronous, world as this. Unrecovered reached children
// remain explicit for other listener tables: dispatchNativeTimerMember
// (member,capturedTable,0). Canonical Editor listeners execute100011c0 below.
// DlgGlobals +29 (the Case camera, Shell request 5, or the space bar) runs
// DoPhotoDialog 418900(+38) as a task when no photo dialog is open (+28):
// native-photo-dialog.js; applyNativeTimerOption418900 remains a test override.
// peekMessageA takes actual caller-supplied28-byte MSG scratch, NULL,0,0,0.
export function createNativeShellTimer(world){
 const fail=name=>{throw new Error(`Native shell timer requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value&&typeof value.then==='function')fail(`synchronous ${name}`);return value;};
 const shell=()=>call('getShlGlobals'), options=()=>call('getPetLifecycleGlobals');
 const read=(object,key)=>{const value=object?.[key];if(!Number.isInteger(value))fail(key);return value;};
 const byte=(object,offset)=>read(object,`flag${offset}`);
 let appUpdate,appCommands,editorTimer,photoDialog;
 const worldUpdaters=new WeakMap();
 function updaterFor(s){
  let u=worldUpdaters.get(s);
  if(!u){u=createNativeWorldUpdate(s,world);worldUpdaters.set(s,u);}
  return u;
 }
 function start(){call('setTimer',shell().field544,1003,50,null);}
 function stop(){call('killTimer',shell().field544,1003);}
 function* dispatchTask(application){
  const initialShell=shell();
  if(byte(initialShell,'29')){yield* updaterFor(initialShell).transitionOrPauseTask();return;}
  if(byte(application,'11'))return;
  if(read(options(),'field34')!==0){
   if(read(options(),'field34')>0){
    if(world.nativeTimerCountdownDiagnostic!==undefined)call('nativeTimerCountdownDiagnostic',4,0x63ae50,read(options(),'field34')); //404368 calls 4098f0: RET
    const current=options();current.field34=(read(current,'field34')-1)|0;
   }
   return;
  }
  if(byte(options(),'29')){
   if(!byte(options(),'28')){if(world.applyNativeTimerOption418900!==undefined)call('applyNativeTimerOption418900',read(options(),'field38'));else yield* (photoDialog??=createNativePhotoDialog(world)).photoTask(read(options(),'field38'));}
   if(!byte(shell(),'3e6'))options().flag29=0;
  }
  // Port addition: a new size the page asked for since the last update (the Playpen following the page) is applied
  // first, once, so the update runs on it (browser-native-stage.js).
  if(world.applyNativeStage!==undefined)call('applyNativeStage');
  if(world.updateNativeApplication402f30Task!==undefined)yield* call('updateNativeApplication402f30Task',application);
  else if(world.updateNativeApplication402f30!==undefined)call('updateNativeApplication402f30',application);
  else{
   const r=runNativeTask((appUpdate??=createNativeApplicationUpdate(world)).updateNativeApplication402f30Task(application));
   if(isNativeTaskContinuation(r))yield* claimNativeTaskContinuation(r);
  }
  for(let i=0;i<read(application,'field4');i++){
   const array=application.field0, memory=nativeRuntimeMemoryFor(array);
   const member=memory?memory.readPointer(array,i*4):array[i];
   if(!member)fail(`application member ${i}`);
   const memberMemory=nativeRuntimeMemoryFor(member),table=memberMemory?memberMemory.readPointer(member,0):member.field0;
   if(world.dispatchNativeTimerMember!==undefined)call('dispatchNativeTimerMember',member,table,0);
   else if(isNativeEditorTimerTable(table))(editorTimer??=createNativeEditorTimer(world)).invoke(member,table,0);
   else call('dispatchNativeTimerMember',member,table,0);
  }
  if(read(application,'field24')>0){
   const continuation=world.processNativeApplicationCommands402fb0===undefined?(appCommands??=createNativeApplicationCommands(world)).processNativeApplicationCommands402fb0(application):call('processNativeApplicationCommands402fb0',application);
   if(isNativeTaskContinuation(continuation))yield* resolveNativeTaskResultTask(continuation); //Adopt Now dialogs/writes
   else if(isNativeApplicationCloseContinuation(continuation)){
    let tailPending=true;const finish=()=>{if(!tailPending||!continuation.batchComplete)fail('one completed suspended command batch before timer tail');tailPending=false;finishTimer();};
    try{call('queueNativeApplicationClose',Object.freeze({commands:continuation,finish}));}
    catch(error){if(continuation.pending)continuation.fail(error);throw error;}
    return;
   }
  }
  finishTimer();
 }
 function finishTimer(){
  if(!shell())return;
  if(!byte(shell(),'b'))return;
  const scratch=call('getNativeTimerMessageScratch');
  if(!(scratch instanceof Uint8Array)||scratch.length!==28)fail('actual28-byte MSG scratch');
  if(!call('peekMessageA',scratch,null,0,0,0))call('postMessageA',shell().field544,0x113,1003,0);
 }
 function dispatch(application){const result=runNativeTask(dispatchTask(application));if(isNativeTaskContinuation(result)){try{call('queueNativeApplicationTask',result);}catch(error){failNativeTaskContinuation(result,error);}return;}return result;}
 return {start,stop,dispatch,dispatchTask};
}
