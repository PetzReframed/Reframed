import {isNativeSeedFileName} from './native-family-room-toy-construction.js';
import {isSavedOutletLight} from './native-restored-room-outlets.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';

const stride=0x2b4;
const gardenName='Petz 4 Back Yard Garden';
function gardenPlant(row){
 const selector=new DataView(row.buffer,row.byteOffset,row.byteLength).getInt32(0x208,true);
 if(selector!==1)return false;
 const path=row.subarray(0,260),end=path.indexOf(0);
 if(end<0)return false;
 return isNativeSeedFileName(String.fromCharCode(...path.subarray(0,end)).split(/[\\/]/).pop());
}
export function restoredHostRows(world,room){
 if(room==='Back Yard'&&world.restoredRoomSet?.['Back Yard'])
  return {privateName:gardenName,local:gardenPlant};
 if((room==='Family Room'&&world.restoredFamilyRoom)||(room==='Kitchen'&&world.restoredRoomSet?.Kitchen))
  return {privateName:null,local:row=>isSavedOutletLight(room,row,world)};
 return null;
}

// Keep original Petz 5 rows in their native namespace even when the restored
// room is saved empty. New shared toys and their nested Hosts still use that
// namespace. Both option pairs participate in the same checkpoint transaction.
export function preservedClassicRows(world,room,partition){
 if(world.nativeInactiveRoomRows?.has(room))return world.nativeInactiveRoomRows.get(room);
 return readMatchingRows(world,room,partition.local);
}
function readMatchingRows(world,room,matches){
 const store=createNativeOptionStorage(world),size=new Uint8Array(4),prefix="Host "+room+"'s ";
 if(!store.read(world.global6658d0,prefix+'ListSize',size,4,3,0))return [];
 const count=new DataView(size.buffer).getInt32(0,true);
 if(!count)return [];
 if(count<0||count>Math.floor(0x7fffffff/stride))throw Error('Invalid saved room object count');
 const bytes=new Uint8Array(count*stride);
 if(!store.read(world.global6658d0,prefix+'AlpoInfo',bytes,bytes.length,3,0))throw Error('Cannot preserve saved '+room+' objects');
 const keep=[];
 for(let offset=0;offset<bytes.length;offset+=stride){
  const row=bytes.subarray(offset,offset+stride);
  if(matches(row))keep.push(row.slice());
 }
 return keep;
}
// The opposite room set cannot change its planted or mounted objects during
// this runtime. Keep their sparse rows once, and keep their IDs out of new
// allocations so new toys cannot overwrite name-and-ID options such as Physical.
export function reserveInactiveRoomObjects(world){
 const reserved=new Set(),byRoom=new Map();
 const reserve=rows=>{for(const row of rows)reserved.add(new DataView(row.buffer,row.byteOffset,row.byteLength).getUint16(0x20c,true));};
 for(const room of ['Back Yard','Family Room','Kitchen']){
  const partition=restoredHostRows(world,room);
  if(!partition)continue;
  const rows=readMatchingRows(world,room,partition.local);
  byRoom.set(room,rows);reserve(rows);
 }
 if(!world.restoredRoomSet?.['Back Yard'])reserve(readMatchingRows(world,gardenName,gardenPlant));
 world.nativeInactiveRoomRows=byRoom;
 world.nativeInactiveRoomIds=reserved;
}
export function savePrivateHostRows(world,hostName,rows){
 const prefix="Host "+hostName+"'s ";
 if(!rows.length){
  const options=createNativeCaseOptions(world);
  for(const suffix of ['ListSize','AlpoInfo'])options.removeOption(world.global6658d0,prefix+suffix);
  return;
 }
 const bytes=new Uint8Array(rows.length*stride);
 rows.forEach((row,i)=>bytes.set(row,i*stride));
 const size=new Uint8Array(4);new DataView(size.buffer).setInt32(0,rows.length,true);
 const options=createNativeOptionWriting(world);
 options.write(world.global6658d0,prefix+'ListSize',size,4,3);
 options.write(world.global6658d0,prefix+'AlpoInfo',bytes,bytes.length,3);
}
