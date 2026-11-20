import {createBrowserMessagePlatform} from './browser-message-platform.js';
import {createNativeShellTimer} from './native-shell-timer.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

const worldOwners=new WeakMap(),applicationOwners=new WeakMap();
// Application-owned message/timer lifetime, not a world constructor. Callers
// construct native state and bind this HWND to their window/surface providers
// before start(). Other window messages still require their actual procedure.
export function createBrowserNativeRuntimeLoop({world,application,shell,dispatchMessage,messagePlatform,...platformOptions}){
 const fail=message=>{throw Error(`Browser native runtime loop requires ${message}.`);};
 if(!world||typeof world!=='object'||!application||typeof application!=='object')fail('world and application owners');
 const memory=nativeRuntimeMemoryFor(shell);
 if(!memory||nativeRuntimeMemoryFor(application)!==memory)fail('application and shell in one native heap');
 if(application.field1c===shell||nativeRuntimeMemoryFor(application.field1c)!==memory)fail('a distinct shared world controller in application field1c');
 const controller=application.field1c;
 if(typeof world.getShlGlobals!=='function'||world.getShlGlobals()!==shell)fail('the live world shell');
 if(worldOwners.has(world)||applicationOwners.has(application))fail('exclusive world/application message ownership');
 const borrowed=messagePlatform!==undefined;if(borrowed){if(!messagePlatform?.ownsWindow?.(shell.field544))fail('existing timer window owned by supplied message platform');if(dispatchMessage!==undefined)fail('existing window procedure retained by its owner');}else if(shell.field544!==null&&shell.field544!==0)fail('an unbound native timer window');
 if(dispatchMessage!==undefined&&typeof dispatchMessage!=='function')fail('synchronous window procedure');
 let disposed=false,running=false,fault=null;
 const priorWindow=shell.field544,platform=messagePlatform??createBrowserMessagePlatform(memory,platformOptions);
 // All writes and native global reads use the caller's world. Only the four
// message imports belong to this adapter; no simulation callback is replaced.
 const services=platform.hostServices,adapter=new Proxy(world,{get(target,key){if(Object.hasOwn(services,key))return services[key];const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;},set(target,key,value){return Reflect.set(target,key,value,target);}}),timer=createNativeShellTimer(adapter);
 const live=()=>{if(disposed)fail('a live loop');if(fault)throw fault;if(platform.diagnostics().faulted)fail('message platform without a dispatch fault');};
 const hwnd=borrowed?shell.field544:platform.createWindow(message=>{
  try{
   if(message.message===0x113&&message.wParam===1003){timer.dispatch(application);return;}
   if(!dispatchMessage)fail(`a window procedure for message 0x${message.message.toString(16)}`);
   const result=dispatchMessage(message,application,world);if(result?.then)fail('synchronous window procedure');return result;
  }catch(error){fault=error;running=false;throw error;}
 });
 try{if(!borrowed)shell.field544=hwnd;}catch(error){platform.dispose();throw error;}
 const token={};worldOwners.set(world,token);applicationOwners.set(application,token);
 function start(){live();if(running)return; if(world.getShlGlobals()!==shell||application.field1c!==controller||shell.field544!==hwnd)fail('unchanged live application/shell/window ownership');timer.start();running=true;}
 // Native KillTimer does not discard a WM_TIMER already synthesized by Peek.
 // stop() consequently does not promise to drain messages; dispose() does.
 function stop(){live();if(shell.field544!==hwnd)fail('the owned timer window');timer.stop();running=false;}
 function dispose(){if(disposed)return;if(borrowed){if(running&&!platform.diagnostics().faulted)timer.stop();}else platform.dispose();running=false;disposed=true;if(!borrowed&&shell.field544===hwnd)shell.field544=priorWindow;if(worldOwners.get(world)===token)worldOwners.delete(world);if(applicationOwners.get(application)===token)applicationOwners.delete(application);}
 return Object.freeze({hwnd,hostServices:services,start,stop,dispose,diagnostics:()=>({...platform.diagnostics(),running:running&&!platform.diagnostics().faulted,disposed,fault})});
}
