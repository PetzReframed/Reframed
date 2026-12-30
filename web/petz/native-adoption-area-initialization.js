import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeAdoptionDownloadObjects} from './native-adoption-download-objects.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeDownloadAreaConstruction,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeAdoptionSpriteInitialization} from './native-adoption-sprite-initialization.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';

// Original Adoption Center.env: RealInitArea10002820, region override10002b40,
// OnceOnly10002d10. Child creation uses original InitAdpt; no ENV code executes.
const ledgeTables=new WeakMap();
export const NATIVE_LEDGE_TABLE=Object.freeze({address:0x5b6ffc});
export const isNativeAdoptionLedgeTable=table=>table===NATIVE_LEDGE_TABLE||Boolean(table?.module&&ledgeTables.get(table.module)===table);
const names=Object.freeze(Object.fromEntries(['Milk Bottle','Yarn Ball','Bone','Rubber Star Ball'].map(name=>[name,Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0))])));
export function createNativeAdoptionAreaInitialization(world){
 const fail=n=>{throw new Error(`Native Adoption Area initialization requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const nil=x=>x===null||x===0;
 const memory=value=>{const heap=nativeRuntimeMemoryFor(value);if(!heap)fail('actual shared bytes');return heap;};
 function record(value,offset,length,pointers=[]){const heap=memory(value),owner=heap.owner(value),base=heap.bytes(value).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);for(const p of pointers)views.pointers.add(base+offset+p);return views.record(base+offset,length);}
 function scratch(area,size,body){const heap=memory(area),supplied=call('getNativeAdoptionAreaScratch',area,size),owner=nativeRuntimeMemoryFor(supplied),owned=!owner;if((owned&&(!(supplied instanceof Uint8Array)||supplied.length<size))||(!owned&&(owner!==heap||heap.bytes(supplied).length<size)))fail('actual automatic bytes');const raw=owned?heap.registerStackStorage(supplied):supplied;try{const result=body(raw);if(owned)heap.releaseStackStorage(raw);return result;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){memory(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native adoption allocation failure.'),{nativeCode:state.code,parameter:state.parameter});}
 const free=raw=>{if(!nil(raw))call('freeNativePetConstruction',raw);};
 const integers=raw=>memory(raw).pointerWords(raw);
 function invoke(area,captured,slot,...args){
  if(!isNativeAdoptionAreaTable(captured))return call('invokeUnknownNativeAdoptionAreaVirtual',area,captured,slot,...args);
  if(slot===0xf4)return configureRegions(area);
  if(slot===0x20)return use('initializeNativeHostToy',(host,...values)=>createNativeHostToyInitialization(world).initialize(host,...values),area,...args);
  if(slot===0x1c)return onceOnly(area,...args);
  if(slot===0x14){createNativeSceneMembership(world).moveToArea(world.global66a810,args[0],area,-1);return true;}
  return call('invokeUnknownNativeAdoptionAreaVirtual',area,captured,slot,...args);
 }
 function configureRegions(area){return scratch(area,16,raw=>configureRegionsBody(area,raw));}
 function configureRegionsBody(area,raw){
  const rect=record(raw,0,16),add=createNativeRegionAdd(world).add;
  // Reload field668 for every append: callbacks may replace the region vector.
  const rows=world.restoredRoomSet?.['Adoption Center'] ? [
   [0,50,350,230,750],[0,500,350,680,368],[0,824,350,950,368],[0,500,368,950,550],
   [0x1a0,50,350,230,750],[0x1a0,500,350,680,368],[0x1a0,824,350,950,368],[0x1a0,500,368,950,550],
   [0x68,0,320,240,768],[0x68,240,333,279,374],[0x68,240,606,345,768],[0x68,345,666,475,768],
   [0x68,462,320,680,368],[0x68,824,320,1024,368],[0x68,462,368,1024,560],[0x68,406,396,462,521],
   [0x68,567,560,1024,635],[0x68,675,635,1024,700],[0x68,842,700,1024,768],[0x1d4,830,310,831,311]
  ] : [[0xd0,0,352,1024,768],[0xd0,595,306,1024,352],
   [0x104,68,550,91,570],[0x104,710,573,733,594],[0x104,932,442,950,460],[0x104,35,430,53,445],
   [0x16c,469,621,745,765],[0x16c,337,504,586,603],[0x1d4,830,310,831,311]];
  for(const [offset,x0,y0,x1,y1] of rows){
   rect.field0=x0;rect.field4=y0;rect.field8=x1;rect.fieldc=y1;
   const target=record(area.field668,offset,0x34,[0,12]);add(target,rect);
  }
 }
 function onceOnly(area,mode,_explicit){return scratch(area,8,raw=>onceOnlyBody(area,mode,raw));}
 function onceOnlyBody(area,mode,raw){
  const point=record(raw,0,8);
  const add=(name,x,y)=>{const captured=area.field0;point.field0=x;point.field4=y;invoke(area,captured,0x20,names[name],0,point);};
  if(mode===0||mode===2){add('Milk Bottle',112,315);add('Yarn Ball',495,435);}
  if(mode===1||mode===2){add('Bone',200,415);add('Rubber Star Ball',85,338);}
 }
 function constructLedge(raw,rect,first,second){
  const ledge=record(raw,0,0x30,[0,4,8,0x1c]);
  ledge.field8=ledge;ledge.field4=ledge;ledge.field0={address:0x5a76d0};
  // Preserve source DWORD read/store order even for aliased rectangle storage.
  for(const offset of [0,4,8,12])ledge[`field${(12+offset).toString(16)}`]=rect[`field${offset.toString(16)}`];
  ledge.field1c=null;ledge.field20=0;ledge.field24=0;
  try{ledge.field1c=allocate(0);}catch(error){if(Number.isInteger(error?.nativeCode)){ledge.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(ledge);}throw error;}
  ledge.flag29=Number(second)&255;ledge.field2c=0;ledge.flag28=Number(first)&255;ledge.field0=NATIVE_LEDGE_TABLE;return ledge;
 }
 function appendLedge(area,ledge){
  const required=(area.field65c+1)|0,capacity=area.field660;
  if(required>capacity){
   const next=Math.max(required,1,(capacity*2)|0),old=area.field658;area.field660=next;
   const raw=allocate(Math.imul(next,4)),count=area.field65c;area.field658=raw;
   for(let i=0;i<count;i++)integers(raw)[i]=null;
   const copyCount=area.field65c,destination=area.field658;
   for(let i=0;i<copyCount;i++)integers(destination)[i]=integers(old)[i];
   void area.field65c;free(old);
  }
  const count=area.field65c,output=area.field658;area.field65c=(count+1)|0;
  integers(output)[count]=null;integers(output)[count]=ledge;
 }
 function getSprite(module,loadInfo,library){
  const selector=loadInfo.field308>>>0;
  if(selector>4)return null;
  if(selector!==0)return use('getNativeAdoptionAuxiliaryDownload',(...args)=>createNativeAdoptionDownloadObjects(world).getSprite(...args),module,loadInfo,library);
  const raw=allocate(0xc84);
  const area=createNativeDownloadAreaConstruction(world).constructAdoption(raw,module);
  createNativeDownloadAreaLoading(world).initialize(area,loadInfo,library);
  return area.fieldae8;
 }
 function initialize(area){return scratch(area,0x20,automatic=>initializeBody(area,automatic));}
 function initializeBody(area,automatic){
  if(!isNativeAdoptionAreaTable(area.field0))fail('canonical ENV Area receiver');
  const module=area.field0.module;
  use('initializeNativeAdoptionDownloadArea',owner=>createNativeDownloadAreaInitialization(world).initialize(owner),area);
  createNativeAdoptionSpriteInitialization(world).createEnvironmentSprite(module,world.restoredRoomSet?.['Adoption Center'] ? area.fieldaec : undefined);
  const captured=area.field0;invoke(area,captured,0x14,world.global66aacc,0);
  const sample=call('nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)fail('MSVCRT rand');
  area.flagc6c=Number(((sample>>2)%100)<25);
  area.fieldc70=(call('getShell').field368+2400)|0;
  const raw=allocate(0x30),rect=record(automatic,0x10,16);let ledge;
  rect.field0=720;rect.field4=191;rect.field8=975;rect.fieldc=193;
  try{ledge=constructLedge(raw,rect,1,1);}catch(error){if(Number.isInteger(error?.nativeCode))free(raw);throw error;}
  if(!ledgeTables.has(module))ledgeTables.set(module,Object.freeze({module,rva:0x5e04}));
  ledge.field0=ledgeTables.get(module);appendLedge(area,ledge);
 }
 return {getSprite,initialize,configureRegions,onceOnly,constructLedge,appendLedge,invoke,
  hostServices:{invokeNativeAdoptionAreaVirtual:invoke}};
}
