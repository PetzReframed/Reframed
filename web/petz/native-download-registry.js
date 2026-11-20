import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
import {createNativeBreedLoadInfo,nativeLoadInfoStorage} from './native-breed-load-info.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Global descriptor vectors and FindLoadInfo4bb790; exact filename/selector
// predicate463750. Toy exports forward463880 then delete their input library.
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
 function findPath(type,path,selector){return find(type,row=>matches(row,path,selector));}
 function getToyLoadInfo(module,path,library){
  if(![...NATIVE_TOY_RESOURCE_INVENTORY.filter(row=>row.container.startsWith('Toyz/')),...NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY].some(row=>row.container===module?.container&&row.sha256===module?.sha256))fail('verified original toy module');
  return createNativeBreedLoadInfo(world,heap).getLoadInfo(vectors[1],2,path,library);
 }
 return {find,findPath,matches,getToyLoadInfo,toyVector:vectors[1]};
}
