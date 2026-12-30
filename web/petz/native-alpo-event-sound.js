import {surfaceMapIndex,surfaceMapMaterial} from './native-area-surface-map.js';
import {wideRoomSurfaceHorizonAt} from './native-wide-room-surface-map.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeSoundCacheStorage} from './native-sound-cache-storage.js';
import {createNativeSoundMixer} from './native-sound-mixer.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSoundStartup,NATIVE_SOUND_MIXER_VTABLE} from './native-sound-startup.js';
import {createNativeSoundPlayback} from './native-sound-playback.js';
import {NATIVE_SPRITE_CONSTRUCTION_VTABLES} from './native-sprite-construction.js';
//4a8ce0..4a925b. Rows are [random divisor, sound base, actual automatic offset].
const materials=[0,4,1,2,2,3,4,4,4,1,4,1,4,1,4,2];
const groups=[[[3,42,320],[3,29,40],[6,10,480],[8,50,80],[3,29,360]],[[4,35,120],[7,16,560],[5,0,160],[2,48,400],[7,16,200]],[[3,45,520],[3,32,240],[6,10,440],[4,58,280],[3,32,600]],[[3,39,0],[3,23,20],[5,5,60],[2,50,100],[3,23,140]]];
const events={0:[2,26,180],1:[2,26,220],2:[2,26,260],3:[2,48,300],4:[2,26,340],15:[0,62,380],16:[0,63,420],17:[4,65,460],18:[0,64,500],19:[0,69,540],20:[0,70,580],21:[0,71,620]};
const actors=new WeakMap();
export function createNativeAlpoEventSound(world,invokeVirtual){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Alpo event sound requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native Alpo event sound requires synchronous ${name}.`);return value;};
 const virtual=(...args)=>invokeVirtual?invokeVirtual(...args):call('invokeNativeAlpoEventSoundVirtual',...args);
 function stopAll(){
  const enter=world.enterCriticalSection;if(typeof enter!=='function')throw Error('Native Alpo event sound requires enterCriticalSection.');
  const globals=call('getNativeSoundMixerGlobals'),lock=globals.field662070;enter.call(world,lock);
  let slots;
  for(let i=0;i<(globals.field65b390>>>0);i++){
   enter.call(world,lock);slots??=nativeSoundCacheStorage(globals).slots;const handle=slots[i].handle,index=handle[0],slot=slots[index];if(!slot)throw Error('Native Alpo event sound requires allocated buffer handle.');const stored=slot.handle;
   if(index===stored[0]&&handle[1]===stored[1]&&handle[4]===stored[4]&&(handle[2]&255)&&(stored[2]&255)){
    const buffer=slot.field120,status=call('invokeNativeSoundBuffer',buffer,buffer.field0,0x48);slot.flag150=0;
    if(status===0&&slot.field14c!==1){const current=slot.field120;call('invokeNativeSoundBuffer',current,current.field0,0x34,0);}
   }
   call('leaveCriticalSection',lock);
  }
  call('leaveCriticalSection',lock);
 }
 function destroy(sound){
  const base=()=>{sound.field0=NATIVE_SPRITE_CONSTRUCTION_VTABLES.baseRoot;const library=sound.field4;if(library!==null&&library!==0){createNativeResourceLibrary(world).deleteLibrary(library,1);sound.field4=null;}};
  sound.field0=NATIVE_SPRITE_CONSTRUCTION_VTABLES.base;
  try{for(const offset of [0x24,0x20,0x28]){const field='field'+offset.toString(16),target=sound[field];if(target===null||target===0)continue;const table=target.field0;
    if(offset===0x28&&table===NATIVE_SOUND_MIXER_VTABLE)createNativeSoundMixer(world).deleteMixer(target,1);
    else if(offset!==0x28&&table===NATIVE_RAW_MEMORY_VTABLE)createNativeMemoryDestruction(world).deleteMemory(target,1);
    else call('invokeUnknownNativeAlpoSoundDestructor',target,table,0,1);
    sound[field]=null;
   }}catch(error){if(Number.isInteger(error?.nativeCode))base();throw error;}base();
 }
 function soundActor(){const sound=world.global669f40,heap=nativeRuntimeMemoryFor(sound);if(!heap)throw Error('Native Alpo event sound requires constructed global669f40.');if(!actors.has(sound)){const actor={execution:sound};heap.bindView(actor,heap.owner(sound));actors.set(sound,actor);}return actors.get(sound);}
 function initialize(storage){const heap=nativeRuntimeMemoryFor(storage);if(!heap||heap.bytes(storage).length!==0x194)throw Error('Native Alpo event sound requires original static span669f30..66a0c4.');const v=createNativeHeapRecordViews(heap,storage);for(const n of [0,4,0x20,0x24,0x28])v.pointers.add(16+n);const sound=v.record(16,0x180),guard=v.record(0,1),loaded=v.record(0x190,1);
  v.embed(sound,'field2c',heap.bytes(storage).subarray(16+0x2c,16+0x130));world.global669f40=sound;Object.defineProperty(world,'global669f30',{configurable:true,get:()=>guard.flag0,set:x=>{guard.flag0=x;}});Object.defineProperty(world,'global66a0c0',{configurable:true,get:()=>loaded.flag0,set:x=>{loaded.flag0=x;}});
  sound.field0=NATIVE_SPRITE_CONSTRUCTION_VTABLES.baseRoot;sound.field4=null;sound.field0=NATIVE_SPRITE_CONSTRUCTION_VTABLES.base;sound.flag18=0;for(const n of [0x1c,0x20,0x28,0x24])sound['field'+n.toString(16)]=n===0x1c?0:null;sound.flag2c=0;sound.fieldc=0;sound.field10=0;sound.flag14=0;sound.field8=100;
  const exit=()=>{const bits=world.global669f30;if(!(bits&4)){world.global669f30=bits|4;world.destroyNativeAlpoGlobalSound48ba10===undefined?destroy(world.global669f40):call('destroyNativeAlpoGlobalSound48ba10',world.global669f40);}};call('registerNativeExitHandler',exit);return sound;
 }
 const scalar=(value,offset)=>{const heap=nativeRuntimeMemoryFor(value);if(heap){const b=heap.bytes(value);return new DataView(b.buffer,b.byteOffset,b.byteLength).getInt32(offset,true);}return value['field'+offset.toString(16)];};
 function areaVirtual(area,table,slot,point){
  if(world.invokeNativeAlpoEventSoundAreaVirtual!==undefined)return call('invokeNativeAlpoEventSoundAreaVirtual',area,table,slot,point);
  if(isNativePlaypenAreaTable(table)&&area?.babyzSurfaceMap&&(slot===0xb4||slot===0xb8)){
   const map=area.babyzSurfaceMap,first=call('getShlGlobals'),left=scalar(first,0x2ac),top=scalar(first,0x2b0),right=scalar(first,0x2b4),bottom=scalar(first,0x2b8);
   let x=Math.min(Math.max(point.field0,left),right),y=Math.min(Math.max(point.field4,top),bottom);
   if(x===right&&right>left)x=(x-1)|0;if(y===bottom&&bottom>top)y=(y-1)|0;
   const size=scalar(map,0x14);if(size===0)throw Error('Native Alpo event sound division by zero.');
   const heap=nativeRuntimeMemoryFor(map),material=surfaceMapMaterial(heap.bytes(heap.readPointer(map,8)),scalar(map,0x10),size,x,y);
   if(slot===0xb4)return material;
   const ground=[0,1,2,0,0,0,5,0,0,0,0,1,3,0,0,0][material]??0;
   return ground===3?0:[1,2,4].includes(ground)?1:ground===5?2:3;
  }
  if(slot===0xb8&&(table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib||
     table===NATIVE_SPECIAL_AREA_TABLES.screenSaver||table===NATIVE_SPECIAL_AREA_TABLES.fullscreen||
     table===NATIVE_SPECIAL_AREA_TABLES.transitory||isNativePlaypenAreaTable(table)))return 3;
  // The Editor Area's table (Editor.env 100202dc) holds import thunks for both slots: +b4 1001a82e to DownloadArea::GetSurfaceAt
  // 4afc60 and +b8 1001a828 to GetSurfaceAdjAt 4b04e0. An Editor room's SurfaceMap cells stay zero (only its horizon is set,
  // 10003aa3), so a custom playscene answers surface 0, whose DownloadArea default +c2c is 0: adjective 3, no contact sound.
  if(table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))||isNativeEditorAreaTable(table)){
   if(slot===0xb8){const index=areaVirtual(area,area.field0,0xb4,point),value=scalar(area,(0xc2c+Math.imul(index,4))|0);return value===3?0:[1,2,4].includes(value)?1:value===5?2:3;}
   if(slot===0xb4){const map=area.fieldc28,y0=point.field4,x0=point.field0,first=call('getShlGlobals');let x=x0<=scalar(first,0x2ac)?scalar(first,0x2ac):x0;x=x>=scalar(first,0x2b4)?scalar(first,0x2b4):x;let y=y0<=scalar(first,0x2b0)?scalar(first,0x2b0):y0;y=y>=scalar(first,0x2b8)?scalar(first,0x2b8):y;
    if(x===scalar(call('getShlGlobals'),0x2b4))x=(x-1)|0;if(y===scalar(call('getShlGlobals'),0x2b8))y=(y-1)|0;
    const size=scalar(map,0x14);if(size===0)throw Error('Native Alpo event sound division by zero.');const heap=nativeRuntimeMemoryFor(map),pixels=heap.bytes(heap.readPointer(map,8));
    // A widescreen wing takes its materials from the nearest authored column. Where the wing's own
    // floor starts above that column's floor, the added rows take the column's floor material: the
    // sand under the Beach's widened dune, not the sky the column has at that height. Where it
    // starts below that column's floor, the rows above it take the material above the column's
    // floor: the Arabia room's added wall, not the stone the column has at that height.
    const added=wideRoomSurfaceHorizonAt(map,x);
    if(added!==undefined){
     const authored=scalar(heap.readPointer(map,0x18),surfaceMapIndex(Math.trunc(x/size),scalar(map,0x10))*4);
     y=y>=added?Math.max(y,authored):Math.min(y,authored-1);
    }
    return surfaceMapMaterial(pixels,scalar(map,0x10),size,x,y);
   }
  }
  return call('invokeUnknownNativeAlpoEventSoundAreaVirtual',area,table,slot,point);
 }
 //4a9320: surface-specific release sound captures both receivers before point lookup.
 function surface(actor){
  if(!(world.global66a0c0&255))return;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeAlpoEventSoundStackBytes',actor,48);
  if(!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native Alpo event sound requires48-byte automatic storage.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);
  try{const table=actor.execution.field0,area=world.global66a820,areaTable=area.field0,point=virtual(actor,table,0x34,views.record(0,8));
   const type=areaVirtual(area,areaTable,0xb8,point);
   if(type===0||type===1||type===2){const index=((call('nextRandom')>>2)%7)+(type===0?79:72),out=views.record(type===0?28:8,20),result=[];
    for(let i=0;i<5;i++)Object.defineProperty(result,i,{get:()=>out['field'+(i*4).toString(16)],set:value=>{out['field'+(i*4).toString(16)]=value;}});
    if(world.playNativeAlpoGlobalSound===undefined)createNativeSoundPlayback(soundActor(),world).play(result,index,actor.execution,0);else call('playNativeAlpoGlobalSound',soundActor(),result,index,actor.execution,0);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function handle(actor,event,material){const loaded=world.global66a0c0;if(loaded===undefined)throw Error('Native Alpo event sound requires loader byte66a0c0.');const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeAlpoEventSoundStackBytes',actor,640);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==640)throw Error('Native Alpo event sound requires640-byte automatic storage.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution;
  try{
   if(!(loaded&255)){const sound=soundActor(),ready=world.loadNativeAlpoGlobalSound===undefined?createNativeSoundStartup(sound,world).load('\\Art\\AutoBuild\\Sounds_Global.txt'):call('loadNativeAlpoGlobalSound',sound,'\\Art\\AutoBuild\\Sounds_Global.txt');world.global66a0c0=Number(ready)&255;if(!(Number(ready)&255)){heap.releaseStackStorage(raw);return;}}
   if(event===1)virtual(actor,s.field0,0x2ac);
   if(material===-1)material=virtual(actor,s.field0,0x18c,7);
   const index=(material-8)>>>0,group=index<=15?materials[index]:4,row=group<4?((event>>>0)<=4?groups[group][event]:null):events[event];if(!row){heap.releaseStackStorage(raw);return;}
   if(group===4&&(event===17||event===18)){const mixer=s.field28;if(mixer!==null&&mixer!==0)world.stopNativeAlpoEventMixer431690===undefined?stopAll():call('stopNativeAlpoEventMixer431690',mixer);}
   const [divisor,base,offset]=row,indexSound=divisor?((call('nextRandom')>>2)%divisor)+base:base,out=views.record(offset,20),result=[];
   for(let i=0;i<5;i++)Object.defineProperty(result,i,{get:()=>out['field'+(i*4).toString(16)],set:value=>{out['field'+(i*4).toString(16)]=value;}});
   if(world.playNativeAlpoGlobalSound===undefined)createNativeSoundPlayback(soundActor(),world).play(result,indexSound,s,0);else call('playNativeAlpoGlobalSound',soundActor(),result,indexSound,s,0);
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{initialize,handle,surface,areaVirtual,stopAll,destroy};
}
