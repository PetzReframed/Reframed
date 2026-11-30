import {createNativePetRegistryLoading} from './native-pet-registry-loading.js';
import {createNativeRuntimeInitialization} from './native-runtime-initialization.js';
import {formatNativeShellVersion} from './native-shell-version.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeShellResourceInitialization} from './native-shell-resource-initialization.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeShellStartupMedia} from './native-shell-startup-media.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Complete4795c0..479b3d outer. Version formatting and option reads/writes
// have recovered defaults; saved catalog loaders/localtime remain explicit.
const PLAIN_WALLPAPER=Uint8Array.from('Plain\0',c=>c.charCodeAt(0)); //the Playpen's wallpaper with nothing stored (below)
const initial=[['First Time Run',0x1d,1],['Number Conceptions',0x20,4],['Time First Launched',0x24,4],['Number Times Run',0x358,4]];
const active=[['Auto Save Photos',0x3e4,1],['Photo Has Background',0x3e5,1],['Camera Movie Mode',0x3e6,1],['Max Number Movies',0x3e8,4],['Play Sound Effects',0x3ec,1],['Play Area Sounds',0x3ed,1],['Only Sound in Front',0x3ee,1],['Cover Mouse Hole',0x3ef,1],['No Hosts in Scene',0x3f0,1],['Want Banner Help',0x3f1,1],['Want Door Locked',0x3f2,1],['Start in Fullscreen',0x3f3,1],['Pets in Playpen',0x348,16]];
const debug=[['Debug To Mono',3,1],['Keypress Debug Stuff',6,0],['Fast Render',4,0],['Very Fast Render',5,0],['VRec Test Data',7,0],['Profile Info',8,0],['Debug Screen Saver',9,0],['Test Exceptions',10,0],['Hyper Mode',11,0],['Show Slider Brain',12,0],['Show Goals',13,0],['Show Emotions',14,0],['Show Palette Ramp',15,0],['Longevity',16,0],['No Pets in SSV',17,0],['No XCursor',19,0],['Search Files First',0x1a,0],['Search Resources First',0x1b,0],['Search Default',0x1c,1]];
export function createNativeShellStartup(world){
 const fail=name=>{throw Error(`Native shell startup requires ${name}.`);},nil=x=>x===null||x===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const global=name=>{if(world[name]===undefined)fail(name);return world[name];};
 const options=createNativeOptionStorage(world);
 // Exact active launch-day block; caller supplies the existing four-byte
 // automatic cell. It performs no resource/runtime initialization. Adopted-pet
 // loading (4d93d0) may suspend on its re-ID save's durable write (4d9d20).
 function* loadAdoptedPetsForLaunchTask(shell,scratch){
  const heap=nativeRuntimeMemoryFor(shell);if(!heap)fail('actual shared shell');
  const b=heap.bytes(scratch,0,4),local=new DataView(b.buffer,b.byteOffset,4),at=(offset,size)=>heap.bytes(shell,offset,size);
  const putByte=(offset,value)=>{at(offset,1)[0]=value;};
  const read=(name,offset,size)=>world.readNativeShellOption477e40===undefined?options.read(global('global6658d0'),name,at(offset,size),size,3,0):call('readNativeShellOption477e40',global('global6658d0'),name,at(offset,size),size,3,0);
  const write=(name,offset,size,type)=>world.writeNativeShellOption477ab0===undefined?createNativeOptionWriting(world).write(global('global6658d0'),name,at(offset,size),size,type):call('writeNativeShellOption477ab0',global('global6658d0'),name,at(offset,size),size,type);
    read('Time Last Launched',0x360,4);
    const localtime=world.localtime;if(typeof localtime!=='function')fail('localtime');
    const day=value=>{if(value?.then)fail('synchronous localtime');const owner=nativeRuntimeMemoryFor(value);if(owner){const b=owner.bytes(value);return new DataView(b.buffer,b.byteOffset,b.length).getInt32(0x1c,true);}const yday=value?.field1c;if(Number.isInteger(yday))return yday|0;fail('actual localtime tm_yday');};
    local.setInt32(0,day(localtime.call(world,at(0x35c,4))),true);
    const previous=localtime.call(world,at(0x360,4)),capturedDay=local.getInt32(0,true),previousDay=day(previous);putByte(0x364,Number(capturedDay!==previousDay));
    yield* resolveNativeTaskResultTask(world.loadNativeAdoptedPets4d93d0===undefined?createNativePetRegistryLoading(world,call('getNativePetRegistry')).loadTask():call('loadNativeAdoptedPets4d93d0'));write('Time Last Launched',0x35c,4,3);
 }
 function* initializeTask(shell){
  const heap=nativeRuntimeMemoryFor(shell);if(!heap)fail('actual shared shell');const raw=heap.bytes(shell),data=new DataView(raw.buffer,raw.byteOffset,raw.length),scratch=heap.registerStackStorage(new Uint8Array(4));
  const at=(offset,size)=>heap.bytes(shell,offset,size),byte=offset=>data.getUint8(offset),putByte=(offset,value)=>data.setUint8(offset,value),putWord=(offset,value)=>data.setInt32(offset,value,true);
  const read=(name,offset,size,type=3,readOnly=0)=>world.readNativeShellOption477e40===undefined?options.read(global('global6658d0'),name,at(offset,size),size,type,readOnly):call('readNativeShellOption477e40',global('global6658d0'),name,at(offset,size),size,type,readOnly);
  const write=(name,offset,size,type)=>world.writeNativeShellOption477ab0===undefined?createNativeOptionWriting(world).write(global('global6658d0'),name,at(offset,size),size,type):call('writeNativeShellOption477ab0',global('global6658d0'),name,at(offset,size),size,type);
  function writeString(name,offset,size){const text=at(offset,size),end=text.indexOf(0);if(end<0)fail('terminated native path');write(name,offset,end+1,1);}
  function loadString(id,offset,size){const owner=call('getShlGlobals');return world.loadNativeShellString441950===undefined?createNativeLoadStringA(world).loadStringA(owner.field518,id,at(offset,size),size):call('loadNativeShellString441950',owner.field518,id,at(offset,size),size);}
  const activeMode=()=>{const live=call('getShlGlobals');return nil(live)||!nil(live.field30);};
  try{
   if(world.initializeNativeShellTitle479250===undefined)formatNativeShellVersion(at(0x555,256),data.getInt32(0x34,true));else call('initializeNativeShellTitle479250',at(0x555,256),data.getInt32(0x34,true));
   // Port deviation (docs petz/world/playpen.md#the-wallpaper): with nothing stored the Playpen has the Plain wallpaper,
   // the plain grey tile. The original starts +3f4 from string 0x1b5a, "Logo", before this read. Logo stays the
   // wallpaper shown for a missing or unreadable file (native-playpen-area.js) and General Options' row for an unknown
   // name (native-general-options.js).
   at(0x3f4,260).fill(0);at(0x3f4,260).set(PLAIN_WALLPAPER);read('Playpen Wallpaper',0x3f4,260,1);
   writeString('Petz Root Path',0x38,260);writeString('Petz Full Program Name',0x13c,260);
   putByte(0x28,1);putWord(0x274,2);
   if(world.initializeNativeShellResources479b90===undefined)createNativeShellResourceInitialization(world).initialize(shell);else call('initializeNativeShellResources479b90',shell);
   if(world.initializeNativeShellCatalog4d6f60===undefined)createNativeShellStartupMedia(world).initializeBitmaps(global('global66a968'));else call('initializeNativeShellCatalog4d6f60',global('global66a968'));
   if(world.initializeNativeShellCatalog4d70f0===undefined)createNativeShellStartupMedia(world).initializeLabels(global('global66a948'));else call('initializeNativeShellCatalog4d70f0',global('global66a948'));
   for(const [name,offset,size] of initial)read(name,offset,size);
   if(byte(0x1d)!==0)putWord(0x370,20);
   if(activeMode()){
    for(const [name,offset,size] of active)read(name,offset,size);
    // Per-room host preferences replace the legacy global checkbox after its saved byte is read.
    world.nativeHostOptions?.migrateLegacy(byte(0x3f0)!==0);
    // Original bug correction: General Options40b8d8 writes this byte but startup omits it.
    const weatherDefault=byte(0x4f8);if(!read('Weather Enabled',0x4f8,1)||byte(0x4f8)>1)putByte(0x4f8,weatherDefault);
    loadString(0x1c02,0x240,50);read('Last User Name Entered',0x240,50,1);
    write('Run Mode',0x278,4,3);read('Last Run Mode',0x27c,4);
   }
   //478060 reads a one-byte automatic argument initialized to the default.
   for(const [name,offset,fallback] of debug){const value=heap.registerStackStorage(Uint8Array.of(fallback));try{if(world.readNativeShellOption477e40===undefined)options.read(global('global6658d0'),name,value,1,3,1);else call('readNativeShellOption477e40',global('global6658d0'),name,value,1,3,1);putByte(offset,value[0]);heap.releaseStackStorage(value);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(value);throw error;}}
   putWord(0x14,-1);read('Cprintf Channels',0x14,4);putByte(0x12,0);
   if(world.initializeNativeRuntime4bbb70===undefined)createNativeRuntimeInitialization(world).initialize();else call('initializeNativeRuntime4bbb70');
   if(activeMode()){
    yield* loadAdoptedPetsForLaunchTask(shell,scratch);
   }
   const defaults=byte(0x1c),files=byte(0x1a),resources=byte(0x1b);
   if(Number(defaults!==0)+Number(files!==0)+Number(resources!==0)!==1){putByte(0x1a,0);putByte(0x1b,0);putByte(0x1c,1);}
   if(byte(0x1a)!==0)putByte(0x18,1);else{byte(0x1b);putByte(0x18,0);}
   heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 const initialize=shell=>runNativeSynchronousTask(initializeTask(shell)),loadAdoptedPetsForLaunch=(shell,scratch)=>runNativeSynchronousTask(loadAdoptedPetsForLaunchTask(shell,scratch));
 return {initialize,initializeTask,loadAdoptedPetsForLaunch,hostServices:{initializeNativeShellStartup4795c0:initialize}};
}
