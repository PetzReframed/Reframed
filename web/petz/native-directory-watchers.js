import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

//41bbe0 startup; inlined41c190 constructors;41c200 destruction;41c250 worker
//and41c3b0 retirement. Blocking Win32 waits suspend only the logical browser
//worker. Its returned exit code represents ExitThread, never a main-loop wait.
export const NATIVE_DIRECTORY_WATCH_THREAD=Object.freeze({address:0x41c250});
const slots=['global6597e4','global6597e8','global6597ec','global6597f0','global6597f4','global6597f8'];
const suffixes=['\\Adopted Petz','\\Resource\\Toyz','\\Resource\\Clothes','\\Resource\\Dogz','\\Resource\\Catz','\\Resource\\Area'];
const nil=value=>value===null||value===0;
const owners=new WeakMap();
export function initializeNativeDirectoryWatcherGlobals(world,heap){
 const raw=heap.registerStaticStorage(new Uint8Array(28));
 for(const [i,name]of ['global6597e0',...slots].entries()){
  if(Object.hasOwn(world,name))throw Error(`Native directory watchers require unclaimed ${name}.`);
  Object.defineProperty(world,name,{enumerable:true,configurable:true,get:()=>heap.readPointer(raw,i*4),set:value=>heap.writePointer(raw,i*4,value)});
 }
 return raw;
}
export function createNativeDirectoryWatchers(world,heap){
 const fail=name=>{throw Error(`Native directory watchers require ${name}.`);};
 const capture=name=>{const callback=world[name];if(typeof callback!=='function')fail(name);return(...args)=>{const value=callback.call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};};
 const call=(name,...args)=>capture(name)(...args),global=name=>{if(world[name]===undefined)fail(name);return world[name];};
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const ansi=p=>{if(typeof p==='string')return p.split('\0')[0];const b=bytes(p);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){heap.bytes(raw).fill(0);return raw;}const error=call('getRawMemoryErrorState');error.parameter=String(size>>>0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native watcher allocation failed'),{nativeCode:error.code});}
 function storage(value){
  if(nativeRuntimeMemoryFor(value)!==heap)fail('shared32-byte watcher');const raw=heap.owner(value);if(heap.bytes(raw).length!==32)fail('32-byte watcher owner');if(owners.has(raw))return raw;
  const views=createNativeHeapRecordViews(heap,raw);for(const offset of[0,4,8,12,24,28])views.pointers.add(offset);const record=views.record(0,32);
  for(const name of ['field0','field4','field8','fieldc','field10','field18','field1c','flag14','flag15'])Object.defineProperty(raw,name,{enumerable:true,get:()=>record[name],set:value=>{record[name]=value;}});
  owners.set(raw,record);return raw;
 }
 function construct(raw,path,event,directory){
  const owner=storage(raw);owner.flag14=0;owner.flag15=0;
  const text=ansi(path),allocation=allocate(text.length+1),source=typeof path==='string'?Uint8Array.from(path+'\0',c=>c.charCodeAt(0)):bytes(path),count=source.indexOf(0)+1;
  if(count===0)fail('live path terminator');const target=heap.bytes(allocation);for(let i=0;i<count;){const width=i+4<=count?4:1;target.set(source.slice(i,i+width),i);i+=width;}owner.field1c=allocation;
  (directory??capture('createDirectoryA'))(owner.field1c,null);const create=event??capture('createEventA');owner.field0=create(null,1,1,null);owner.field4=create(null,0,0,null);owner.field8=global('global6597e0');
  const id=createNativeHeapRecordViews(heap,raw).record(16,4);owner.field18=call('createThread',null,0,NATIVE_DIRECTORY_WATCH_THREAD,owner,0,id);return owner;
 }
 function initialize(){
  const scratch=call('getNativeDirectoryWatcherStackBytes',0x108);if(!(scratch instanceof Uint8Array)||scratch.length!==0x108)fail('actual0x108 automatic bytes');
  const frame=heap.registerStackStorage(scratch),path=heap.bytes(frame,4,260);let temporary=null,constructing=false;
  try{
   const event=capture('createEventA');if(nil(global('global6597e0')))world.global6597e0=event(null,1,0,null);const directory=capture('createDirectoryA');
   for(let index=0;index<slots.length;index++){
    if(!nil(global(slots[index])))continue;
    const value=ansi(call('getShlGlobals').field38)+suffixes[index];for(let i=0;i<=value.length;i++){if(i>=path.length)fail('native sprintf backing');path[i]=i===value.length?0:value.charCodeAt(i);}
    temporary=allocate(32);heap.writePointer(frame,0,temporary);constructing=true;const owner=construct(temporary,path,event,directory);constructing=false;world[slots[index]]=owner;
   }
   heap.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructing&&!nil(temporary))call('freeNativePetConstruction',temporary);heap.releaseStackStorage(frame);}throw error;}
 }
 function destroy(owner){
  const close=capture('closeHandle');for(const offset of[4,0,24]){const handle=owner[`field${offset.toString(16)}`];if(!nil(handle))close(handle);}
  const path=owner.field1c;if(!nil(path)){call('freeNativePetConstruction',path);owner.field1c=null;}
 }
 function retire(owner,code){
  for(const name of slots){const current=global(name);if(current!==owner)continue;if(!nil(current)){destroy(current);call('freeNativePetConstruction',heap.owner(current));world[name]=null;}break;}
  if(slots.every(name=>nil(global(name)))){const stop=global('global6597e0');if(!nil(stop)){call('closeHandle',stop);world.global6597e0=null;}}
  return code; //41c4f9 ExitThread: the async worker ends here.
 }
 async function run(owner){
  const notification=call('findFirstChangeNotificationA',owner.field1c,0,1);
  const post=(message,wparam)=>{const id=owner.field10,window=call('getShlGlobals').field544;return call('postMessageA',window,message,wparam,id);};
  if(notification===-1||notification===0xffffffff){const error=call('getLastError');post(0x85e,error);return retire(owner,error);}
  const wait=world.waitForNativeDirectoryWatcherEvents;if(typeof wait!=='function')fail('waitForNativeDirectoryWatcherEvents');
  const stopped=()=>{call('findCloseChangeNotification',notification);return retire(owner,0);};
  const suspend=async handle=>{owner.fieldc=handle;return (await wait.call(world,2,[owner.field8,owner.fieldc],0,-1))|0;};
  for(;;){
   let result=await suspend(notification);if(result===0)return stopped();
   if(result!==-1){
    result=await suspend(owner.field0);if(result===0)return stopped();
    owner.flag14=1;call('resetEvent',owner.field0);post(0x85f,0x84a50000);
    result=await suspend(owner.field4);if(result===0)return stopped();
    call('setEvent',owner.field0);owner.flag14=0;
   }
   if(!call('findNextChangeNotification',notification)){const error=call('getLastError');post(0x85e,error);call('findCloseChangeNotification',notification);return retire(owner,error);}
  }
 }
 return{initialize,construct,destroy,retire,run,hostServices:{nativeApplicationInitialize41bbe0:initialize}};
}

//4042d0..4042f0. SetEvent failure is ignored; a thrown host/native error
//retains flag14 because the original clear follows the platform call.
export function resumeNativeDirectoryWatcher(world,owner,force){
 if((force&255)!==0)owner.flag15=1;
 const event=owner.field0,setEvent=world.setEvent;
 if(typeof setEvent!=='function')throw Error('Native directory watcher requires setEvent.');
 const result=setEvent.call(world,event);
 if(result?.then)throw Error('Native directory watcher requires synchronous setEvent.');
 owner.flag14=0;
}
