import {isNativeSeedFileName} from './native-family-room-toy-construction.js';
import {isOutletLightRow,isSavedOutletLight} from './native-restored-room-outlets.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';

const stride=0x2b4;
const gardenName='Petz 4 Back Yard Garden';
function seedFile(row){
 const data=new DataView(row.buffer,row.byteOffset,row.byteLength),selector=data.getInt32(0x208,true);
 if(selector!==1)return null;
 const path=row.subarray(0,260),end=path.indexOf(0);
 if(end<0)return null;
 const file=String.fromCharCode(...path.subarray(0,end)).split(/[\\/]/).pop();
 return isNativeSeedFileName(file)?file:null;
}
export function isEditionSpecificRoomActor(room,row,actor){
 if(room==='Back Yard')return seedFile(row)!==null&&Boolean(actor.execution.flag3c70);
 return isOutletLightRow(room,row)&&actor.execution.flag3669===0;
}
export function isSavedGardenPlant(row,world,actor){
 if(actor)return isEditionSpecificRoomActor('Back Yard',row,actor);
 const file=seedFile(row);
 if(file===null)return false;
 if(file.toLowerCase()!=='carrot seeds.toy')return true; // Unrooted flowers and picked flowers have +366a clear.
 // Sprite_Seed_C1 also saves loose Snow decorations, matched on native replay
 // by location and Physical. A packet or a decorative carrot follows ordinary
 // toys between room sets. A live plant belongs to its own garden.
 const options=createNativeOptionStorage(world),total=new Uint8Array(4);
 if(!options.read(world.global6658d0,'Carrot IDTotal Key',total,4,3,1))return true;
 const data=new DataView(row.buffer,row.byteOffset,row.byteLength);
 const x=Math.trunc(((data.getInt32(0x210,true)+data.getInt32(0x218,true))|0)/2);
 const y=Math.trunc(((data.getInt32(0x214,true)+data.getInt32(0x21c,true))|0)/2);
 if(x===0&&y===0)return true;
 const point=new Uint8Array(8),coords=new DataView(point.buffer),physical=new Uint8Array(1);
 for(let i=0,n=new DataView(total.buffer).getInt32(0,true);i<n;i++){
  if(!options.read(world.global6658d0,`Carrot ${i}'s Location`,point,8,3,1)||coords.getInt32(0,true)!==x||coords.getInt32(4,true)!==y)continue;
  options.read(world.global6658d0,`Carrot ${i}'s Physical`,physical,1,3,1);
  return physical[0]!==0;
 }
 return true;
}
export function restoredHostRows(world,room){
 if(room==='Back Yard'&&world.restoredRoomSet?.['Back Yard'])
  return {privateName:gardenName,local:(row,actor)=>isSavedGardenPlant(row,world,actor)};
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
const rowId=row=>new DataView(row.buffer,row.byteOffset,row.byteLength).getUint16(0x20c,true);
export function isFrozenRoomRow(world,room,partition,row){
 const byId=world.nativeInactiveRowsById?.get(room);
 if(!byId)return partition.local(row);
 return byId.get(rowId(row))?.some(old=>old.every((v,i)=>i===0x20e||i===0x20f||v===row[i]))??false;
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
 const reserved=new Set(),byRoom=new Map(),hiddenRows=new Map();
 const reserve=rows=>{for(const row of rows)reserved.add(rowId(row));};
 for(const room of ['Back Yard','Family Room','Kitchen']){
  const partition=restoredHostRows(world,room);
  if(!partition)continue;
  const rows=readMatchingRows(world,room,partition.local);
  byRoom.set(room,rows);reserve(rows);
  const byId=new Map();
  for(const row of rows){const id=rowId(row);if(!byId.has(id))byId.set(id,[]);byId.get(id).push(row);}
  hiddenRows.set(room,byId);
 }
 if(!world.restoredRoomSet?.['Back Yard'])reserve(readMatchingRows(world,gardenName,()=>true));
 world.nativeInactiveRoomRows=byRoom;
 world.nativeInactiveRowsById=hiddenRows;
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
