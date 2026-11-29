import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// Host::InitFillToyz4c0a80. Module discovery463600 and XDownload→ToySprite
// RTTI remain explicit native services; a failed load cannot register a toy.
export function createNativeHostToyInitialization(world){
 const fail=name=>{throw new Error(`Native Host toy initialization requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 function toyVirtual(actor,table,slot,...args){
  if(world.invokeNativeHostToyVirtual!==undefined)return call('invokeNativeHostToyVirtual',actor,table,slot,...args);
  if(!(isNativeEnchantedBoxTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);
 }
 function initialize(host,name,selector,point){
  if(host.flag109){const count=host.field114;if(call('getNativeHostToyLimit',0)>=count)return null;}
  const supplied=call('getNativeHostToyInitializationScratch',host,0x10c),owner=nativeRuntimeMemoryFor(supplied),heap=owner??nativeRuntimeMemoryFor(host),owned=!owner;
  if(!heap||(owned&&(!(supplied instanceof Uint8Array)||supplied.length<0x10c))||(!owned&&heap.bytes(supplied).length<0x10c))fail('actual automatic bytes in Host heap');
  const raw=owned?heap.registerStackStorage(supplied):supplied;
  try{const result=body(host,name,selector,point,heap,raw);if(owned)heap.releaseStackStorage(raw);return result;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function body(host,name,selector,point,heap,raw){
  const bytes=heap.bytes(raw),path=bytes.subarray(8);let at=0;
  const put=byte=>{if(at>=path.length)fail('native sprintf backing');path[at++]=byte;};
  for(const c of '\\Resource\\Toyz\\')put(c.charCodeAt(0));
  if(!(name instanceof Uint8Array))fail('ANSI name bytes');
  let terminated=false;for(const byte of name){if(!byte){terminated=true;break;}put(byte);}if(!terminated)fail('terminated ANSI name');
  for(const c of '.toy')put(c.charCodeAt(0));put(0);
  const loaded=world.loadNativeHostToyDownload===undefined?createNativeDownloadLoading(world,heap).load(2,path,selector):call('loadNativeHostToyDownload',2,path,selector);
  const captured=loaded?.execution?.field0??loaded?.field0,known=isNativeEnchantedBoxTable(captured)||nativeFamilyRoomToyKind(captured)||isNativePictureFrameTable(captured)||nativeStarterToyKind(captured)||nativeAdoptionBallKind(captured);
  const toy=world.castNativeHostToyDownload===undefined&&(loaded===null||loaded===0||known)?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');
  if(toy===null||toy===0)return null;
  const table=toy.field0??toy.execution?.field0;
  toyVirtual(toy,table,0x2d8,1,0);
  const live=toy.field0??toy.execution?.field0;
  // The point argument is sampled after the first callback, y before x.
  const y=point.field4,x=point.field0,owner=heap.owner(raw),offset=bytes.byteOffset-heap.bytes(owner).byteOffset;
  const output=createNativeHeapRecordViews(heap,owner).record(offset,8);
  toyVirtual(toy,live,0x38,output,x,y);
  const parentTable=host.field0;
  if(world.invokeNativeHostToyParentVirtual!==undefined)call('invokeNativeHostToyParentVirtual',host,parentTable,0x14,toy,0);
  else if((isNativeFamilyRoomAreaTable(parentTable)||(isNativeNurseryAreaTable(parentTable)||isNativeSceneAreaTable(parentTable)))||isNativeAdoptionAreaTable(parentTable)||isNativeEditorAreaTable(parentTable)||parentTable===NATIVE_AREA_TABLES.root||parentTable===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(parentTable))createNativeSceneMembership(world).moveToArea(world.global66a810,toy,host,-1);
  else call('invokeNativeHostToyParentVirtual',host,parentTable,0x14,toy,0);
  return toy;
 }
 return {initialize};
}
