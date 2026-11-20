import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserDirectoryWatchPlatform} from '../../web/petz/browser-directory-watch-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeDirectoryWatchers,initializeNativeDirectoryWatcherGlobals,NATIVE_DIRECTORY_WATCH_THREAD} from '../../web/petz/native-directory-watchers.js';
export async function runDirectoryWatchBrowserCase(){
 const check=(condition,message)=>{if(!condition)throw Error(message);},sleep=()=>new Promise(resolve=>setTimeout(resolve,0));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Game','C:\\Game\\Resource'],currentDirectory:'C:\\Game'}),messages=[],tag='native-directory-watch-proof';
 const receive=event=>{if(event.source===window&&event.data?.tag===tag)messages.push(event.data);};window.addEventListener('message',receive);
 const world={...heap.hostServices,getNativeDirectoryWatcherStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field38:Uint8Array.from('C:\\Game\0',c=>c.charCodeAt(0)),field544:window}),postMessageA:(target,message,wparam,id)=>{check(target===window,'actual message target');target.postMessage({tag,message,wparam,id},location.origin);return 1;}};
 initializeNativeDirectoryWatcherGlobals(world,heap);const native=createNativeDirectoryWatchers(world,heap),platform=createBrowserDirectoryWatchPlatform({filesystem,entry:NATIVE_DIRECTORY_WATCH_THREAD,runThread:owner=>native.run(owner)});Object.assign(world,platform.hostServices);
 const slots=['global6597e4','global6597e8','global6597ec','global6597f0','global6597f4','global6597f8'];let handles=[],owners=[];
 const until=async(predicate,detail)=>{const end=performance.now()+5000;while(!predicate()){if(performance.now()>end)throw Error('Timeout: '+detail);await sleep();}};
 try{
  native.initialize();owners=slots.map(name=>world[name]);handles=owners.map(owner=>owner.field18);await until(()=>platform.diagnostics().waits===6,'six native workers waiting');check(platform.diagnostics().notifications===6,'six live change notifications');
  // Directory names do not satisfy the original FILE_NAME filter1.
  world.createDirectoryA('C:\\Game\\Adopted Petz\\Nested',null);await sleep();check(messages.length===0,'directory creation must not signal file filter');
  filesystem.mountFile({path:'C:\\Game\\Adopted Petz\\A.pet',bytes:Uint8Array.of(1,2,3)});await until(()=>messages.length===1,'first native posted message');check(messages[0].message===0x85f&&messages[0].wparam===0x84a50000&&messages[0].id===owners[0].field10,'native message payload');check(owners[0].flag14===1,'worker paused for real acknowledgement');
  world.setEvent(owners[0].field4);await until(()=>owners[0].flag14===0&&platform.diagnostics().waits===6,'native acknowledgement and rearm');
  filesystem.removeFile('C:\\Game\\Adopted Petz\\A.pet');await until(()=>messages.length===2,'second change after rearm');check(messages[1].id===messages[0].id,'same watcher rearmed');check(owners[0].flag14===1,'second acknowledgement wait');
  // Stop while one worker awaits acknowledgement and five await changes.
  world.setEvent(world.global6597e0);const exits=await Promise.all(handles.map(handle=>platform.joinThread(handle)));check(exits.every(code=>code===0),'native thread exit codes');check(slots.every(name=>world[name]===null)&&world.global6597e0===null,'native global retirement');check(handles.every(handle=>platform.threadStatus(handle).closed),'self-closed thread handles');
  const diagnostics=platform.diagnostics();check(Object.values(diagnostics).every(n=>n===0),'watcher resources released');check(heap.diagnostics().heapAllocations===0&&heap.stackDiagnostics().frames===0,'native heap and stack released');platform.dispose();
  return{workers:handles.length,messages:messages.map(({message,wparam,id})=>({message,wparam,id})),exitCodes:exits,resources:diagnostics,heapAllocations:heap.diagnostics().heapAllocations,stackFrames:heap.stackDiagnostics().frames};
 }finally{window.removeEventListener('message',receive);if(world.global6597e0!==null){world.setEvent(world.global6597e0);await Promise.allSettled(handles.map(handle=>platform.joinThread(handle)));}}
}
