import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
import {createNativeBreedLoadInfo,nativeLoadInfoStorage} from './native-breed-load-info.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Global descriptor vectors and FindLoadInfo4bb790; exact filename/selector
// predicate463750. Toy exports forward463880 then delete their input library.
const pathIndexCaches=new WeakMap();
function catalogStamp(raw,count){
 let h=0x811c9dc5;
 for(let i=0;i<count;i++){
  const base=i*0x430;
  h=Math.imul(h^(raw[base]|(raw[base+1]<<8)),0x01000193);
  h=Math.imul(h^(raw[base+0x308]|(raw[base+0x309]<<8)),0x01000193);
  for(let k=0x20e;k<=0x226;k+=6)h=Math.imul(h^raw[base+k],0x01000193);
 }
 return h>>>0;
}
function buildPathIndex(raw,count){
 const map=new Map(),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 for(let i=0;i<count;i++){
  const base=i*0x430,start=base+0x202,limit=start+260;
  let end=start,path='';
  while(end<limit&&raw[end]!==0){
   const code=raw[end++];
   if(code>=128)return null;
   path+=String.fromCharCode(code>=65&&code<=90?code+32:code);
  }
  if(end===limit)return null;
  const key=path+'\0'+view.getInt32(base+0x308,true);
  if(!map.has(key))map.set(key,i);
 }
 return map;
}
export function createNativeDownloadRegistry(world,heap){
 const fail=n=>{throw new Error(`Native download registry requires ${n}.`);};
 const fields=[['global66a598','global66a59c','global66a5a0'],['global66a348','global66a34c','global66a350'],['global66a578','global66a57c','global66a580']];
 const vectors=fields.map(names=>Object.defineProperties({},Object.fromEntries(['field0','field4','field8'].map((key,index)=>[key,{get(){if(world[names[index]]===undefined)fail(names[index]);return world[names[index]];},set(value){world[names[index]]=value;}}]))));
 const text=value=>{if(typeof value==='string')return value.split('\0')[0];if(!(value instanceof Uint8Array))fail('ANSI bytes');const end=value.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...value.subarray(0,end));};
 function matches(row,path,selector){
  if(row.field308!==(selector|0))return false;
  const a=text(path),b=text(row.field202);
  if(world.compareNativeLoadInfoNames!==undefined)return world.compareNativeLoadInfoNames(a,b)===0;
  if([...a,...b].some(c=>c.charCodeAt(0)>=128))fail('ANSI stricmp platform callback');
  return a.toLowerCase()===b.toLowerCase();
 }
 function find(type,predicate){
  type>>>=0;if(type>4)return null;const vector=vectors[type<2?0:type<4?1:2];
  // Both vector pointer and count are reloaded around each predicate callback.
  for(let i=0;i<vector.field4;i++){
   const backing=vector.field0,memory=nativeRuntimeMemoryFor(backing);
   if(!memory)fail('shared descriptor vector');
   const row=nativeLoadInfoStorage(memory.bytes(backing,i*0x430,0x430));
   if((Number(predicate(row))&255)!==0)return row;
  }
  return null;
 }
 function findPath(type,path,selector){
  const slot=(type>>>0)<2?0:(type>>>0)<4?1:(type>>>0)===4?2:-1;
  if(slot>=0&&world.compareNativeLoadInfoNames===undefined){
   const vector=vectors[slot],count=vector.field4|0;
   if(count>=16){
    const backing=vector.field0,memory=nativeRuntimeMemoryFor(backing);
    if(memory){
     const query=text(path);
     let ascii=true;
     for(let i=0;i<query.length;i++)if(query.charCodeAt(i)>=128){ascii=false;break;}
     if(ascii){
      const raw=memory.bytes(backing,0,count*0x430),stamp=catalogStamp(raw,count);
      let caches=pathIndexCaches.get(world);
      if(!caches){caches=[null,null,null];pathIndexCaches.set(world,caches);}
      let entry=caches[slot];
      if(!entry||entry.backing!==backing||entry.count!==count||entry.stamp!==stamp){
       entry=caches[slot]={backing,count,stamp,map:buildPathIndex(raw,count)};
      }
      if(entry.map){
       const index=entry.map.get(query.toLowerCase()+'\0'+(selector|0));
       if(index===undefined)return null;
       const row=nativeLoadInfoStorage(memory.bytes(backing,index*0x430,0x430));
       if(matches(row,query,selector))return row;
      }
     }
    }
   }
  }
  return find(type,row=>matches(row,path,selector));
 }
 function getToyLoadInfo(module,path,library){
  if(![...NATIVE_TOY_RESOURCE_INVENTORY.filter(row=>row.container.startsWith('Toyz/')),...NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY].some(row=>row.container===module?.container&&row.sha256===module?.sha256))fail('verified original toy module');
  return createNativeBreedLoadInfo(world,heap).getLoadInfo(vectors[1],2,path,library);
 }
 return {find,findPath,matches,getToyLoadInfo,toyVector:vectors[1]};
}
