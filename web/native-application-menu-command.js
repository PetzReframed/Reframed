import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
//4046b0 entry and complete Exit arm4049ae..4049d8. Other command bodies
//remain explicit until recovered; this arm posts WM_CLOSE to the live Shell.
export function createNativeApplicationMenuCommand(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native application commands require ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native application commands require synchronous ${name}.`);return value;};
 function dispatch(app,hwnd,command,lParam){
  const heap=nativeRuntimeMemoryFor(app);if(!heap)throw Error('Native application commands require shared Application storage.');
  const bytes=call('getNativeApplicationCommandStackBytes',0x58);if(!(bytes instanceof Uint8Array)||bytes.length!==0x58)throw Error('Native application commands require actual 0x58-byte stack storage.');
  const stack=heap.registerStackStorage(bytes);
  try{
   if(command!==0x4e23)throw Error(`Native application command ${command} is not recovered.`);
   const target=call('getShlGlobals').field540;
   call('postMessageA',target,0x10,0,0);
   heap.releaseStackStorage(stack);return 1;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{dispatch,hostServices:{nativeApplicationMessage4046b0:dispatch}};
}
