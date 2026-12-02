import {familyRoomOutlet} from './native-restored-room-outlets.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {isNativeFamilyRoomAreaTable,createNativeFamilyRoomConstruction,nativeFamilyRoomTables} from './native-family-room-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeFamilyRoomBehaviorRegistration} from './native-family-room-behavior-registration.js';

// Family Room.env +f4=10003bf0 and Host OnceOnly+1c=10003af0.
// RealInitArea and background initialization are separate operations.
const names=Object.freeze(Object.fromEntries(['Cuckoo Clock','Yellow Picture Frame','White Pillow','Wool Scratching Post','Blue Pillow','Blue Dog Brush'].map(name=>[name,Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0))])));
const ledgeTables=new WeakMap(),downloadTables=new WeakMap();
export const isNativeFamilyRoomLedgeTable=table=>Boolean(table?.module&&ledgeTables.get(table.module)===table);
export function createNativeFamilyRoomInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Family Room initialization requires ${name}.`);const value=world[name](...args);if(value?.then)throw new Error(`Native Family Room initialization requires synchronous ${name}.`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const nil=value=>value===null||value===0;
 function allocate(size,allocator=world.allocateNativePetConstruction){if(typeof allocator!=='function')throw new Error('Native Family Room requires PetzNew.');const raw=allocator.call(world,Math.max(size>>>0,1));if(raw?.then)throw new Error('Native Family Room requires synchronous PetzNew.');if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Family Room allocation failed.'),{nativeCode:state.code});}
 function getSprite(module,loadInfo,library){
  const selector=loadInfo.field308>>>0;if(selector>4)return null;
  nativeFamilyRoomTables(module);
  if(selector===0){const raw=allocate(0xc8c),area=createNativeFamilyRoomConstruction(world).construct(raw,module);use('initializeNativeFamilyRoomDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,loadInfo,library);return area.fieldae8;}
  const raw=allocate(8),target=record(raw,0,8,[0,4]);target.field0={address:0x5aa31c};target.field4=null;
  if(!downloadTables.has(module))downloadTables.set(module,Object.freeze({module,rva:0x7838}));target.field0=downloadTables.get(module);
  // Original secondary +4 inherits4635f0: supplied owner is stored, not cloned.
  target.field4=library;return target;
 }
 function record(raw,offset,length,pointers=[]){
  const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),base=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset;
  const views=createNativeHeapRecordViews(heap,owner);for(const p of pointers)views.pointers.add(base+offset+p);return views.record(base+offset,length);
 }
 function scratch(area,size,body){const supplied=call('getNativeFamilyRoomInitializationScratch',area,size),heap=nativeRuntimeMemoryFor(area),owner=nativeRuntimeMemoryFor(supplied),owned=owner===null||owner===undefined;
  if(!heap||owned&&(!(supplied instanceof Uint8Array)||supplied.length<size)||!owned&&(owner!==heap||heap.bytes(supplied).length<size))throw new Error('Native Family Room initialization requires shared automatic storage.');
  const raw=owned?heap.registerStackStorage(supplied):supplied;
  try{const result=body(record(raw,0,size));if(owned)heap.releaseStackStorage(raw);return result;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(area,captured,slot,...args){
  if(!isNativeFamilyRoomAreaTable(captured))return call('invokeUnknownNativeFamilyRoomVirtual',area,captured,slot,...args);
  if(slot===0xf4)return configureRegions(area);
  if(slot===0x30)return initialize(area);
  if(slot===0x14){createNativeSceneMembership(world).moveToArea(world.global66a810,args[0],area,-1);return true;}
  if(slot===0x1c)return onceOnly(area,...args);
  if(slot===0x20)return world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,...args):call('initializeNativeHostToy',area,...args);
  return call('invokeUnknownNativeFamilyRoomVirtual',area,captured,slot,...args);
 }
 function configureRegions(area){return scratch(area,16,rect=>configureRegionsBody(area,rect));}
 function configureRegionsBody(area,rect){
  const add=createNativeRegionAdd(world).add;
  const store=row=>{rect.field0=row[0];rect.field4=row[1];rect.field8=row[2];rect.fieldc=row[3];};
  const region=(base,offset)=>record(base,offset,52,[0,12]);
  for(const row of [[0,0,243,140],[0,140,111,224],[0,224,82,289],[243,135,317,289],[243,0,300,135],[300,0,755,116],[755,0,813,289],[735,135,755,289]]){
   store(row);add(region(area.field668,0x9c),rect);
  }
  // The last three source blocks capture the region receiver amid stores.
  let target=region(area.field668,0x9c);store([126,140,224,152]);add(target,rect);
  target=region(area.field668,0x9c);store([813,233,1024,289]);add(target,rect);
  if(world.restoredFamilyRoom===true)return;
  target=region(area.field668,0x2a4);store(familyRoomOutlet);add(target,rect);
 }
 function onceOnly(area,mode,explicit){return scratch(area,8,point=>onceOnlyBody(area,mode,explicit,point));}
 function onceOnlyBody(area,mode,explicit,point){
  const add=(name,x,y)=>{const captured=area.field0;point.field0=x;point.field4=y;invoke(area,captured,0x20,names[name],0,point);};
  if((Number(explicit)&255)===0){add('Cuckoo Clock',140,55);add('Yellow Picture Frame',547,55);}
  if(mode===0||mode===2){add('White Pillow',355,405);add('Wool Scratching Post',85,470);}
  if(mode===1||mode===2){add('Blue Pillow',428,430);add('Blue Dog Brush',380,109);}
 }
 function reserve(area,offset,required){
  const key=n=>`field${(offset+n).toString(16)}`,capacity=area[key(8)];if(required<=capacity)return;
  const old=area[key(0)],next=Math.max(required,1,(capacity*2)|0);area[key(8)]=next;
  const raw=allocate(Math.imul(next,4)),heap=nativeRuntimeMemoryFor(raw),count=area[key(4)];area[key(0)]=raw;
  for(let i=0;i<count;i++)heap.writePointer(raw,i*4,null);
  const copyCount=area[key(4)],destination=area[key(0)];for(let i=0;i<copyCount;i++)heap.writePointer(destination,i*4,heap.readPointer(old,i*4));
  if(!nil(old))call('freeNativePetConstruction',old);
 }
 function initialize(area){if(!isNativeFamilyRoomAreaTable(area.field0))throw new Error('Native Family Room requires canonical Area.');return scratch(area,0x40,automatic=>initializeBody(area,automatic));}
 function initializeBody(area,automatic){
  const module=area.field0.module,heap=nativeRuntimeMemoryFor(area),rect=record(automatic,4,16);
  use('initializeNativeFamilyRoomDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
  const initialAllocator=world.allocateNativePetConstruction;
  if(!ledgeTables.has(module))ledgeTables.set(module,Object.freeze({module,rva:0x7828}));
  // Both ledges remain admitted even when the original viewport mode omits Lairs.
  for(const row of [[320,115,735,125],[125,235,205,250]]){
   const raw=allocate(48,initialAllocator);rect.field0=row[0];rect.field4=row[1];rect.field8=row[2];rect.fieldc=row[3];let ledge;
   try{ledge=createNativeAdoptionAreaInitialization(world).constructLedge(raw,rect,1,1);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
   ledge.field0=ledgeTables.get(module);reserve(area,0x658,(area.field65c+1)|0);
   const count=(area.field65c+1)|0,storage=area.field658;area.field65c=count;heap.writePointer(storage,(count-1)*4,null);heap.writePointer(storage,(count-1)*4,ledge);
  }
  if(call('getShell').field278!==1){
   reserve(area,0x680,2);const count=area.field684;if(count<2){const storage=area.field680;for(let i=count;i<2;i++)heap.writePointer(storage,i*4,null);}area.field684=2;
   const lairs=createNativeFamilyRoomLair(world);
   for(let index=0;index<2;index++){
    const raw=allocate(0x3c6c,index===0?initialAllocator:world.allocateNativePetConstruction);let actor;
    try{actor=lairs.construct(raw,module);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
    const storage=area.field680,library=area.fieldaec;heap.writePointer(storage,index*4,actor);
    const captured=actor.execution.field0,id=call('mapNativeLoadInfoId',1000);
    lairs.invoke(actor,captured,0x2d8,id,library,index===0?'\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Lair_A.spr':'\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Lair_B.spr',rect);
   }
   for(let index=0;index<2;index++){const storage=area.field680,captured=area.field0,actor=heap.readPointer(storage,index*4);invoke(area,captured,0x14,actor,0);}
  }
  const library=area.fieldaec;
  return use('registerNativeFamilyRoomWatchFireGoal',(m,l,goal)=>createNativeFamilyRoomBehaviorRegistration(world).register(m,l,goal),module,library,record(automatic,0x14,0x2c));
 }
 return {getSprite,configureRegions,onceOnly,initialize,invoke};
}
