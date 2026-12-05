import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {wideRoomArtBase} from './wide-room-art.js';
import {CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT,WIDE_ROOM_HEIGHT,WIDE_ROOM_WING,wideFamilyWindow} from './wide-room-geometry.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeAreaLedgeRegistration} from './native-area-ledge-registration.js';

const floorRegions=new Map([
 ['p4-adoptioncenter',[0,2,8]],['p4-backyard',[2,4,8]],['p4-beach',[0,4,7,8]],
 ['p4-circus',[0,8,10]],['p4-snowscene',[4,8]],['p4-southseas',[0,4,8]],['p4-wildwest',[0,8]],
]);
const skyRooms=new Set(['p4-beach','p4-snowscene','p4-southseas','p4-wildwest']);
const wallRooms=new Set(['p4-familyroom','p4-kitchen','p4-arabia','p4-backyard','p4-wildwest','p4-clothescloset','p4-toycloset']);
const left=-WIDE_ROOM_WING,right=CLASSIC_ROOM_WIDTH+WIDE_ROOM_WING;
const savedFields=['field0','field4','field8','fieldc','field10','field14','field1c','field20','field24','field28'];
const groundFields=['field140','field144','field148','field14c'];
const valid=r=>r[0]<r[2]&&r[1]<r[3];

function withoutRectangle(rect,mask){
 const x0=Math.max(rect[0],mask[0]),y0=Math.max(rect[1],mask[1]),x1=Math.min(rect[2],mask[2]),y1=Math.min(rect[3],mask[3]);
 if(x0>=x1||y0>=y1)return [rect];
 return [[rect[0],rect[1],rect[2],y0],[rect[0],y1,rect[2],rect[3]],
  [rect[0],y0,x0,y1],[x1,y0,rect[2],y1]].filter(valid);
}
function wallAdditions(base,rows,horizonLeft,horizonRight){
 const additions=[];
 for(const [x0,x1,horizon,touches]of [[left,0,horizonLeft,r=>r[0]<=0],
  [CLASSIC_ROOM_WIDTH,right,horizonRight,r=>r[2]>=CLASSIC_ROOM_WIDTH-1]]){
  const bands=rows.filter(touches).map(r=>[r[1],horizon>0?Math.min(r[3],horizon):r[3]])
   .filter(r=>r[0]<r[1]).sort((a,b)=>a[0]-b[0]),merged=[];
  for(const band of bands){const previous=merged.at(-1);if(previous&&band[0]<=previous[1])previous[1]=Math.max(previous[1],band[1]);else merged.push([...band]);}
  for(const [top,bottom]of merged)additions.push([x0,top,x1,bottom]);
 }
 // The relocated Family Room window occupies part of the right extension.
 // Its curtain and frame do not become a wall mounting surface.
 const fixture=base==='p4-familyroom'?wideFamilyWindow(base):null;
 if(!fixture)return additions;
 const mask=[fixture.x-WIDE_ROOM_WING,fixture.y,fixture.x-WIDE_ROOM_WING+fixture.width,fixture.y+fixture.height];
 return additions.flatMap(rect=>withoutRectangle(rect,mask));
}

// Add only new-room pixels. Authored rectangles, gaps and object targets in
// the original center retain their exact coordinates and eligibility.
export function wideRoomRegionAdditions(key,index,rows,{horizonLeft=0,horizonRight=0}={},maskRows=[]){
 if(!rows.length)return [];
 const base=wideRoomArtBase(key),floor=floorRegions.get(base)?.includes(index),sky=index===6&&skyRooms.has(base),soil=base==='p4-backyard'&&index===0;
 if(index===3&&wallRooms.has(base))return wallAdditions(base,rows,horizonLeft,horizonRight);
 if(!floor&&!sky&&!soil)return [];
 const minimum=Math.min(...rows.map(r=>r[0])),maximum=Math.max(...rows.map(r=>r[2]));
 const atLeft=rows.filter(r=>r[0]===minimum),atRight=rows.filter(r=>r[2]===maximum);
 if(sky||soil||base==='p4-southseas'){
  const additions=atLeft.map(r=>[left,sky?r[1]:Math.max(horizonLeft,r[1]),0,r[3]]);
  if(!soil)additions.push(...atRight.map(r=>[CLASSIC_ROOM_WIDTH,sky?r[1]:Math.max(horizonRight,r[1]),right,r[3]]));
  return additions.filter(valid);
 }
 const additions=[[left,Math.max(horizonLeft,Math.min(...atLeft.map(r=>r[1]))),0,WIDE_ROOM_HEIGHT],
  [CLASSIC_ROOM_WIDTH,Math.max(horizonRight,Math.min(...atRight.map(r=>r[1]))),right,WIDE_ROOM_HEIGHT]];
 if(base==='p4-adoptioncenter'){
  const intervals=maskRows.filter(r=>r[1]<CLASSIC_ROOM_HEIGHT&&r[3]>=CLASSIC_ROOM_HEIGHT)
   .map(r=>[Math.max(0,r[0]),Math.min(CLASSIC_ROOM_WIDTH,r[2])]).filter(r=>r[0]<r[1]).sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const interval of intervals){const previous=merged.at(-1);if(previous&&interval[0]<=previous[1])previous[1]=Math.max(previous[1],interval[1]);else merged.push([...interval]);}
  // The widescreen painting's last stepping stone ends before y=820.
  // Keep its path gap through that band, then allow the uninterrupted lawn.
  const pathBottom=820;
  for(const [from,to]of merged)additions.push([from,CLASSIC_ROOM_HEIGHT,to,pathBottom]);
  if(merged.length)additions.push([0,pathBottom,CLASSIC_ROOM_WIDTH,WIDE_ROOM_HEIGHT]);
 }else additions.push([0,CLASSIC_ROOM_HEIGHT,CLASSIC_ROOM_WIDTH,WIDE_ROOM_HEIGHT]);
 return additions.filter(valid);
}

function horizon(area){
 const map=area.fieldc28,heap=nativeRuntimeMemoryFor(map);
 if(!heap)return {horizonLeft:0,horizonRight:0};
 const columns=heap.readPointer(map,24),memory=nativeRuntimeMemoryFor(columns);
 if(!memory)return {horizonLeft:0,horizonRight:0};
 const bytes=memory.bytes(columns);
 if(bytes.length<4)return {horizonLeft:0,horizonRight:0};
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 return {horizonLeft:data.getInt32(0,true),horizonRight:data.getInt32(bytes.length-4,true)};
}

export function createNativeWideRoomRegions(world){
 const boundaries=createNativeSpriteBoundary(world),ledges=createNativeAreaLedgeRegistration(world);
 let active=null;
 function restore(){
  const previous=active;if(!previous)return;
  active=null;
  for(const {record,saved}of previous.records)for(const field of savedFields)record[field]=saved[field];
  if(previous.wall){
   const wall=previous.wall;
   if(wall.registered)ledges.remove(previous.area,wall.added);
   boundaries.destroy(wall.added,1);
   boundaries.setRectangle(wall.original,wall.saved);
  }
  // Snow's temporary ground can be destroyed before the Area exit callback.
  if(previous.ground&&previous.area.fieldae4===previous.ground.actor){
   for(const field of groundFields)previous.ground.actor.execution[field]=previous.ground.saved[field];
  }
  for(const allocation of previous.allocations)world.freeNativePetConstruction(allocation);
 }
 function apply(area,key){
  const base=wideRoomArtBase(key),storage=area?.field668;
  if(active&&active.area===area&&active.storage===storage&&active.key===base)return true;
  restore();
  const heap=nativeRuntimeMemoryFor(storage);
  if((!floorRegions.has(base)&&!wallRooms.has(base))||!heap||!(area.field66c>0))return false;
  const owner=heap.owner(storage),offset=heap.bytes(storage).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);
  const records=[];
  for(let index=0;index<area.field66c;index++){
   const at=offset+index*52;for(const pointer of[at,at+12,at+44])views.pointers.add(pointer);
   records.push(views.record(at,52));
  }
  const rowsOf=record=>{
   if(!record||record.field2c||!record.field4)return [];
   const bytes=heap.bytes(record.field0,0,record.field4*16),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   return Array.from({length:record.field4},(_,index)=>[0,4,8,12].map(n=>data.getInt32(index*16+n,true)));
  };
  const edge=horizon(area),maskRows=rowsOf(records[2]),pending={area,storage,key:base,records:[],allocations:[],ground:null,wall:null};
  function allocate(size){
   const value=world.allocateNativePetConstruction(size);
   if(!value)throw Error('Wide room regions require allocated native vectors.');
   pending.allocations.push(value);return value;
  }
  try{
   for(const [index,record]of records.entries()){
    const rows=rowsOf(record),additions=wideRoomRegionAdditions(base,index,rows,edge,maskRows);
    if(!additions.length)continue;
    const saved=Object.fromEntries(savedFields.map(field=>[field,record[field]])),all=[...rows,...additions],count=all.length;
    const rectangles=allocate(count*16),weights=allocate(count*4),rowBytes=heap.bytes(rectangles),weightBytes=heap.bytes(weights);
    const rowData=new DataView(rowBytes.buffer,rowBytes.byteOffset,rowBytes.byteLength),weightData=new DataView(weightBytes.buffer,weightBytes.byteOffset,weightBytes.byteLength);
    rowBytes.set(heap.bytes(saved.field0,0,rows.length*16));weightBytes.set(heap.bytes(saved.fieldc,0,rows.length*4));
    for(let i=rows.length;i<count;i++){
     const r=all[i];for(let n=0;n<4;n++)rowData.setInt32(i*16+n*4,r[n],true);
     weightData.setInt32(i*4,Math.imul(r[2]-r[0],r[3]-r[1]),true);
    }
    const replacement={field0:rectangles,field4:count,field8:count,fieldc:weights,field10:count,field14:count,
     field1c:Math.min(...all.map(r=>r[0])),field20:Math.min(...all.map(r=>r[1])),field24:Math.max(...all.map(r=>r[2])),field28:Math.max(...all.map(r=>r[3]))};
    pending.records.push({record,saved,replacement});
   }
   const ground=base==='p4-snowscene'?area.fieldae4:null;
   if(ground?.execution)pending.ground={actor:ground,saved:Object.fromEntries(groundFields.map(field=>[field,ground.execution[field]]))};
  }catch(error){for(const allocation of pending.allocations)world.freeNativePetConstruction(allocation);throw error;}
  active=pending;
  try{
   for(const {record,replacement}of pending.records)Object.assign(record,replacement);
   if(pending.ground)Object.assign(pending.ground.actor.execution,{field140:left,field148:right,field14c:WIDE_ROOM_HEIGHT});
   if(base==='p4-adoptioncenter')for(let i=0;i<area.field65c;i++){
    const original=heap.readPointer(area.field658,i*4);
    if(original.fieldc!==720||original.field10!==191||original.field14!==975||original.field18!==193)continue;
    // Two exposed wall tops, with a gap for the facade and its bushes.
    const raw=world.allocateNativePetConstruction(48);let added;
    try{added=boundaries.construct(raw,{field0:left,field4:191,field8:40,fieldc:193},original.flag28,original.flag29);}
    catch(error){world.freeNativePetConstruction(raw);throw error;}
    const wall=pending.wall={original,added,registered:false,
     saved:{field0:original.fieldc,field4:original.field10,field8:original.field14,fieldc:original.field18}};
    boundaries.setRectangle(original,{...wall.saved,field8:right});
    ledges.add(area,added);wall.registered=true;break;
   }
  }catch(error){restore();throw error;}
  return true;
 }
 return {apply,restore};
}
