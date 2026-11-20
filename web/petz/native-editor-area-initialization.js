import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeEditorAreaConstruction,nativeEditorAreaTables,isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeEditorCustomScene} from './native-editor-custom-scene.js';

// Editor GetSprite100179e0..10017a87 and RealInitArea1000f160..1000f2ee.
// The module owns its cached Icons filmstrip. The Area owns the Lair vector;
// shrinking it invokes the original empty pointer-element destructor18830.
export function createNativeEditorAreaInitialization(world){
 const fail=name=>{throw Error(`Native Editor initialization requires ${name}.`);},nil=value=>value===null||value===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(size>>>0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor PetzNew failed'),{nativeCode:state.code});}
 function getSprite(module,loadInfo,library){
  const selector=loadInfo.field308>>>0;if(selector>4)return null;const tables=nativeEditorAreaTables(module);
  if(selector===0){const raw=allocate(0x102c),area=use('constructNativeEditorArea',(raw,module)=>createNativeEditorAreaConstruction(world).construct(raw,module),raw,module);use('initializeNativeEditorDownload',(area,info,library)=>createNativeDownloadAreaLoading(world).initialize(area,info,library),area,loadInfo,library);return area.fieldae8;}
  const raw=allocate(8),views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);views.pointers.add(0);views.pointers.add(4);const target=views.record(0,8);
  target.field0=tables.auxiliary;target.field4=null;target.field4=library;return target;
 }
 function invoke(area,captured,slot,...args){
  if(world.invokeNativeEditorAreaVirtual!==undefined)return call('invokeNativeEditorAreaVirtual',area,captured,slot,...args);
  if(!isNativeEditorAreaTable(captured))return call('invokeUnknownNativeEditorAreaVirtual',area,captured,slot,...args);
  if(slot===0x14){createNativeSceneMembership(world).moveToArea(world.global66a810,args[0],area,-1);return true;}
  if(slot===0x30)return initialize(area);
  if(slot===0x98)return createNativeEditorCustomScene(world).load(captured.module,args[0]);
  if(slot===0x138)return createNativeEditorCustomScene(world).initialize(area,args[0]);
  if(slot===0x94||slot===0xf4||slot===0x1c)return; //4098f0,1000f000,10010190 RET8
  return call('invokeUnknownNativeEditorAreaVirtual',area,captured,slot,...args);
 }
 function initialize(area){
  if(!isNativeEditorAreaTable(area.field0))fail('canonical Editor Area');const heap=nativeRuntimeMemoryFor(area),module=area.field0.module,tables=nativeEditorAreaTables(module);
  const bytes=call('getNativeEditorAreaInitializationStackBytes',area,0x14);if(!(bytes instanceof Uint8Array)||bytes.length!==0x14)fail('actual0x14 automatic bytes');
  const frame=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,frame),rect=views.record(4,16);
  try{
   use('initializeNativeEditorDownloadArea',area=>createNativeDownloadAreaInitialization(world).initialize(area),area);
   const global=call('getNativeEditorModuleStaticBytes',module,0x24f44,4);if(nativeRuntimeMemoryFor(global)!==heap)fail('shared module Icons pointer storage');
   if(nil(heap.readPointer(global,0))){
    const raw=allocate(0x150);let strip;
    try{strip=use('constructNativeEditorIcons',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),raw,area.fieldaec);}
    catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
    heap.writePointer(strip,0,tables.icons);heap.writePointer(strip,8,tables.iconsDrawing);heap.writePointer(global,0,strip);
    use('loadNativeEditorIcons',(s,p)=>createNativeFilmstripLoading(world).load(s,p),strip,'\\Art\\Sprites\\Area\\editor\\icons.spr');
   }
   if(area.field688<1){
    const previous=area.field680;area.field688=Math.max(1,area.field688<<1);const raw=allocate(Math.imul(area.field688,4));area.field680=raw;
    const count=area.field684;for(let i=0;i<count;i++)heap.writePointer(raw,i*4,null);
    const copied=area.field684,destination=area.field680;for(let i=0;i<copied;i++)heap.writePointer(destination,i*4,heap.readPointer(previous,i*4));
    if(!nil(previous))call('freeNativePetConstruction',previous);
   }
   const count=area.field684;if(count<1){const storage=area.field680;for(let i=count;i<1;i++)heap.writePointer(storage,i*4,null);}area.field684=1;
   const raw=allocate(0x3c6c),lairs=createNativeFamilyRoomLair(world);let actor;
   try{actor=use('constructNativeEditorLair',(raw,module)=>lairs.construct(raw,module),raw,module);}
   catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
   const library=area.fieldaec,storage=area.field680;rect.field0=1100;rect.field4=275;rect.field8=1101;rect.fieldc=276;
   heap.writePointer(storage,0,actor);const captured=actor.execution.field0,id=call('mapNativeLoadInfoId',1000);
   use('initializeNativeEditorLair',(actor,table,...args)=>lairs.invoke(actor,table,0x2d8,...args),actor,captured,id,library,null,rect);
   const current=area.field680,areaTable=area.field0,target=heap.readPointer(current,0);invoke(area,areaTable,0x14,target,0);
   heap.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(frame);throw error;}
 }
 return {getSprite,initialize,invoke};
}
