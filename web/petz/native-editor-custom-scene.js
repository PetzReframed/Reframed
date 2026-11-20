import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeEditorAreaTables,isNativeEditorAreaTable,createNativeEditorAreaConstruction} from './native-editor-area-construction.js';
import {createNativeSurfaceMapAllocation} from './native-surface-map-allocation.js';
import {createNativeAreaConstruction} from './native-area-construction.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeEditorAreaInitialization} from './native-editor-area-initialization.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeHostSavedObjects} from './native-host-saved-objects.js';
// Complete Editor custom-scene factory1000bdc0..1000be33 and name
// initializer1000be40..1000c00a. The module current-pointer is not a finally:
// native/host failures retain the source prefix and leave it installed.
export function createNativeEditorCustomScene(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Editor custom scene requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Editor custom scene requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0;
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 function allocate(size){const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const error=call('getRawMemoryErrorState');error.code=1;error.parameter=String(size>>>0);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor custom scene PetzNew failed'),{nativeCode:error.code});}
 function invoke(area,table,slot,...args){if(world.invokeNativeEditorCustomSceneVirtual!==undefined)return call('invokeNativeEditorCustomSceneVirtual',area,table,slot,...args);if(isNativeEditorAreaTable(table)&&slot===0x138)return initialize(area,...args);return createNativeEditorAreaInitialization(world).invoke(area,table,slot,...args);}
 // RealInitArea4ad790 dispatches Area+f4 and Area+c. The Editor table holds
 // 1000f000 (RET) and thunk1001a1aa to Host::LoadToyz4c15d0.
 const areaVirtual=(a,slot)=>{if(world.initializeNativeAreaVirtual===undefined&&isNativeEditorAreaTable(a.field0)){if(slot===0xf4)return;if(slot===0xc)return createNativeHostSavedObjects(world).load(a);}return call('initializeNativeAreaVirtual',a,slot);};
 const scoped=new Proxy(world,{get(target,key){if(key==='initializeNativeAreaVirtual')return areaVirtual;const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(world):value;}});
 function load(module,name){nativeEditorAreaTables(module);const raw=allocate(0x102c);let area;
  try{area=use('constructNativeEditorArea',(p,m)=>createNativeEditorAreaConstruction(world).construct(p,m,1),raw,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}
  const captured=area.field0;area.fielddd4=22;invoke(area,captured,0x138,name);return area;
 }
 function initialize(area,name){
  if(!isNativeEditorAreaTable(area.field0))throw Error('Native Editor custom scene requires canonical Editor Area.');
  const heap=nativeRuntimeMemoryFor(area),module=area.field0.module,tables=nativeEditorAreaTables(module),bytes=call('getNativeEditorCustomSceneStackBytes',area,0x24);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x24)throw Error('Native Editor custom scene requires0x24 automatic bytes.');
  const frame=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,frame),rect=views.record(0x14,16),global=call('getNativeEditorModuleStaticBytes',module,0x24ed8,4);
  if(nativeRuntimeMemoryFor(global)!==heap)throw Error('Native Editor custom scene requires shared current-editor pointer.');
  try{
   heap.writePointer(global,0,area);const raw=allocate(32);let surface;
   try{surface=createNativeSurfaceMapAllocation(world).construct(raw,96,128,8,null,null,null);surface.field0=tables.surface;}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}
   area.fieldc28=surface;const source=nativeRuntimeMemoryFor(name)?.bytes(name)??name;if(!(source instanceof Uint8Array)||source.indexOf(0)<0)throw Error('Native Editor custom scene requires terminated ANSI name.');
   const count=source.indexOf(0)+1,target=heap.bytes(area),input=new DataView(source.buffer,source.byteOffset,source.length),output=new DataView(target.buffer,target.byteOffset,target.length);let copiedBytes=0;for(;copiedBytes+4<=count;copiedBytes+=4)output.setUint32(0x32a+copiedBytes,input.getUint32(copiedBytes,true),true);for(;copiedBytes<count;copiedBytes++)output.setUint8(0x32a+copiedBytes,input.getUint8(copiedBytes));
   use('initializeNativeEditorCustomBaseArea',a=>createNativeAreaConstruction(scoped).initialize(a),area);
   const av=createNativeHeapRecordViews(heap,heap.owner(area));av.pointers.add(0xdbc);createNativeMenuStrings(world).assignText(av.record(0xdbc,4),name);
   if(area.field688<1){const old=area.field680;area.field688=Math.max(1,area.field688<<1);const replacement=allocate(Math.imul(area.field688,4));area.field680=replacement;const count=area.field684;for(let i=0;i<count;i++)heap.writePointer(replacement,i*4,null);const copied=area.field684,destination=area.field680;for(let i=0;i<copied;i++)heap.writePointer(destination,i*4,heap.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
   const countBefore=area.field684;if(countBefore<1){const storage=area.field680;for(let i=countBefore;i<1;i++)heap.writePointer(storage,i*4,null);}area.field684=1;
   const rawLair=allocate(0x3c6c),lairs=createNativeFamilyRoomLair(world);let actor;
   try{actor=use('constructNativeEditorLair',(p,m)=>lairs.construct(p,m),rawLair,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',rawLair);throw e;}
   const library=area.fieldaec,storage=area.field680;rect.field0=1100;rect.field4=275;rect.field8=1101;rect.fieldc=276;heap.writePointer(storage,0,actor);
   const captured=actor.execution.field0,id=call('mapNativeLoadInfoId',1000);use('initializeNativeEditorLair',(a,t,...args)=>lairs.invoke(a,t,0x2d8,...args),actor,captured,id,library,0,rect);
   const current=area.field680,areaTable=area.field0,targetActor=heap.readPointer(current,0);invoke(area,areaTable,0x14,targetActor,0);
   const sound=area.fieldae8,owner={execution:sound,backing:sound.backing};heap.bindView(owner,heap.owner(sound));use('loadNativeEditorCustomSounds',(a,n)=>createNativeSoundStartup(a,world).load(n),owner,null);
   heap.writePointer(global,0,null);heap.releaseStackStorage(frame);
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(frame);throw e;}
 }
 return{load,initialize,invoke};
}
