import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLoadStringA} from './native-load-string.js';

// Complete405240..405338. Confirmation is an explicit suspended native call;
// no Promise is passed through the original synchronous command ABI. The caller
// must hold the world stable while the MessageBox intent awaits a user answer.
export function createNativeApplicationClose(world){
 const fail=name=>{throw Error(`Native application close requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const shell=()=>call('getShlGlobals');
 function* close(app,window){
  const heap=nativeRuntimeMemoryFor(app);if(!heap)fail('actual Application storage');
  const bytes=call('getNativeApplicationCloseStackBytes',512);if(!(bytes instanceof Uint8Array)||bytes.length!==512)fail('512 automatic bytes');
  const stack=heap.registerStackStorage(bytes);
  try{
  {const s=shell();s.field550=(s.field550+1)|0;}
  app.flag2c=0;app.flag2d=0;
  if(world.loadNativeShellString441950===undefined)createNativeLoadStringA(world).loadStringA(shell().field518,0x20b7,bytes,512);
  else call('loadNativeShellString441950',shell().field518,0x20b7,bytes,512);
  const title=world.global658824;if(!(title instanceof Uint8Array))fail('live ANSI title global658824');
  const result=yield Object.freeze({kind:'message-box',parent:shell().field544,message:bytes,title,flags:0x24});
  if(!Number.isInteger(result))fail('MessageBox integer result');
  if(result===6){
   {const s=shell();s.field550=(s.field550-1)|0;}
   const area=world.global66a820;if(!area||!Number.isInteger(area.field53c))fail('current Area field53c');
   if((area.field53c>>>5)&1){heap.releaseStackStorage(stack);return true;}
   if(window===shell().field544){
    call('showWindow',window,0);call('updateWindow',window);app.flag11=1;
    call('postQuitMessage',0);call('destroyWindow',window);
    heap.releaseStackStorage(stack);return true;
   }
  }
  // Intentional original-bug correction: Yes already decremented above.
  // A nonmatching HWND returns false without decrementing a second time.
  if(result!==6){const s=shell();s.field550=(s.field550-1)|0;}
  heap.releaseStackStorage(stack);return false;
  // ErrorType unwinds automatic storage without a local C++ cleanup handler.
  // Contract failures retain the reached frame for diagnosis.
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{close};
}
