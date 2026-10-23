import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';

// Family Room.env +f4=10003bf0 and Host OnceOnly+1c=10003af0.
// RealInitArea and background initialization are separate operations.
const names=Object.freeze(Object.fromEntries(['Cuckoo Clock','Yellow Picture Frame','White Pillow','Wool Scratching Post','Blue Pillow','Blue Dog Brush'].map(name=>[name,Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0))])));
export function createNativeFamilyRoomInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Family Room initialization requires ${name}.`);const value=world[name](...args);if(value?.then)throw new Error(`Native Family Room initialization requires synchronous ${name}.`);return value;};
 function record(raw,offset,length,pointers=[]){
  const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),base=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset;
  const views=createNativeHeapRecordViews(heap,owner);for(const p of pointers)views.pointers.add(base+offset+p);return views.record(base+offset,length);
 }
 function scratch(area,size){const raw=call('getNativeFamilyRoomInitializationScratch',area,size);if(nativeRuntimeMemoryFor(raw)!==nativeRuntimeMemoryFor(area)||nativeRuntimeMemoryFor(raw).bytes(raw).length<size)throw new Error('Native Family Room initialization requires shared automatic storage.');return record(raw,0,size);}
 function invoke(area,captured,slot,...args){
  if(!isNativeFamilyRoomAreaTable(captured))return call('invokeUnknownNativeFamilyRoomVirtual',area,captured,slot,...args);
  if(slot===0xf4)return configureRegions(area);
  if(slot===0x1c)return onceOnly(area,...args);
  if(slot===0x20)return world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,...args):call('initializeNativeHostToy',area,...args);
  return call('invokeUnknownNativeFamilyRoomVirtual',area,captured,slot,...args);
 }
 function configureRegions(area){
  const rect=scratch(area,16),add=createNativeRegionAdd(world).add;
  const store=row=>{rect.field0=row[0];rect.field4=row[1];rect.field8=row[2];rect.fieldc=row[3];};
  const region=(base,offset)=>record(base,offset,52,[0,12]);
  for(const row of [[0,0,243,140],[0,140,111,224],[0,224,82,289],[243,135,317,289],[243,0,300,135],[300,0,755,116],[755,0,813,289],[735,135,755,289]]){
   store(row);add(region(area.field668,0x9c),rect);
  }
  // The last three source blocks capture the region receiver amid stores.
  let target=region(area.field668,0x9c);store([126,140,224,152]);add(target,rect);
  target=region(area.field668,0x9c);store([813,233,1024,289]);add(target,rect);
  rect.field0=32;target=region(area.field668,0x2a4);rect.field4=234;rect.field8=77;rect.fieldc=292;add(target,rect);
 }
 function onceOnly(area,mode,explicit){
  const point=scratch(area,8);
  const add=(name,x,y)=>{const captured=area.field0;point.field0=x;point.field4=y;invoke(area,captured,0x20,names[name],0,point);};
  if((Number(explicit)&255)===0){add('Cuckoo Clock',140,55);add('Yellow Picture Frame',547,55);}
  if(mode===0||mode===2){add('White Pillow',355,405);add('Wool Scratching Post',85,470);}
  if(mode===1||mode===2){add('Blue Pillow',428,430);add('Blue Dog Brush',380,109);}
 }
 return {configureRegions,onceOnly,invoke};
}
