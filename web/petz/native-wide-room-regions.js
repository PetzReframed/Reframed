import {refreshWallDecorations} from './native-wall-decorations.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {wideRoomArtBase} from './wide-room-art.js';
import {CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT,WIDE_ROOM_HEIGHT,WIDE_ROOM_WING} from './wide-room-geometry.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeAreaLedgeRegistration} from './native-area-ledge-registration.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeAlpoSpriteTable} from './native-alpo-sprite-tables.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {setWideRoomSurfaceHorizons,clearWideRoomSurfaceHorizons} from './native-wide-room-surface-map.js';

const floorRegions=new Map([
 ['nursery',[4]],
 ['p4-adoptioncenter',[0,2,8]],['p4-backyard',[2,4,8]],['p4-beach',[0,4,8]],
 ['p4-circus',[0,8,10]],['p4-snowscene',[4,8]],['p4-southseas',[0,4,8]],['p4-wildwest',[0,8]],
]);
const skyRooms=new Set(['p4-beach','p4-snowscene','p4-southseas','p4-wildwest']);
const wallRooms=new Set(['p4-familyroom','p4-kitchen','p4-arabia','p4-backyard','p4-wildwest','p4-clothescloset','p4-toycloset']);
const left=-WIDE_ROOM_WING,right=CLASSIC_ROOM_WIDTH+WIDE_ROOM_WING;
const savedFields=['field0','field4','field8','fieldc','field10','field14','field1c','field20','field24','field28'];
const groundFields=['field140','field144','field148','field14c'];
const valid=r=>r[0]<r[2]&&r[1]<r[3];

// Heights follow the exposed ground and the fixtures that cross the classic
// joins. These same bands drive native floor queries and activity selection.
function floorProfile(base,{horizonRight}){
 // The open Nursery floor reaches the baseboard on both sides and between
 // the crib and changing table. Keep the furniture feet and lamp base clear.
 if(base==='nursery')return [[left,64,440],[464,632,440],[912,960,496],[960,right,440]];
 if(base==='p4-kitchen')return [[left,-176,280],[-176,128,352],
  [1024,1184,horizonRight],[1184,right,274]];
 if(base==='p4-wildwest')return [[left,-400,296],[-400,-336,292],[-336,-272,288],
  [-272,-216,284],[-216,-184,280],[-184,-112,276],[-112,-104,272],
  [-104,-64,328],[-64,-8,336],[-8,0,328],[1024,1056,376],
  [1056,1064,328],[1064,1096,312],[1096,1320,296],[1320,right,304]];
 // The Beach's first authored column stands under the umbrella, where the floor
 // begins at the pole's foot. Its left wing is open sand: the floor climbs from
 // that column at the slope the map has on the umbrella's other side, then
 // follows the dune crest. The right wing keeps the authored edge height.
 if(base==='p4-beach')return [[left,-360,192],[-360,-72,184],
  ...Array.from({length:9},(_,step)=>[-72+step*8,-64+step*8,192+step*8])];
 // The restored Arabia room's wall foot is a straight line in each wing. The left wall's foot
 // drops one row every four columns outwards from the old left edge, and the back wall's foot
 // about one row every twenty columns outwards from the old right edge. Each band's floor starts
 // no higher than the lowest row the wall foot reaches in it, so no row of a wall is floor.
 if(base==='p4-arabia')return [
  ...Array.from({length:28},(_,step)=>[left+step*16,left+step*16+16,600-step*4]),
  ...Array.from({length:6},(_,step)=>[1024+step*80,Math.min(right,1104+step*80),452+step*4])];
 return [];
}

function withoutRectangle(rect,mask){
 const x0=Math.max(rect[0],mask[0]),y0=Math.max(rect[1],mask[1]),x1=Math.min(rect[2],mask[2]),y1=Math.min(rect[3],mask[3]);
 if(x0>=x1||y0>=y1)return [rect];
 return [[rect[0],rect[1],rect[2],y0],[rect[0],y1,rect[2],rect[3]],
  [rect[0],y0,x0,y1],[x1,y0,rect[2],y1]].filter(valid);
}
function wallAdditions(base,rows,horizonLeft,horizonRight){
 // Fence mounting belongs to panels, with the structural posts left clear.
 // The final native panel stops at a post before the exposed right-hand wall.
 if(base==='p4-backyard')return [[left,163,-274,280],[-248,163,-24,280],
  [984,134,1210,250],[1228,134,1456,250]];
 // Added wallpaper surrounds the appliance silhouettes. Neither appliance
 // fronts nor the floor below the trim are picture-mounting surfaces.
 if(base==='p4-kitchen')return [[left,0,-176,268],[-176,0,0,152],
  [1024,0,1120,74],[1120,0,1184,146],[1184,0,right,263]];
 const additions=[];
 for(const [x0,x1,horizon,touches]of [[left,0,horizonLeft,r=>r[0]<=0],
  [CLASSIC_ROOM_WIDTH,right,horizonRight,r=>r[2]>=CLASSIC_ROOM_WIDTH-1]]){
  const bands=rows.filter(touches).map(r=>[r[1],horizon>0?Math.min(r[3],horizon):r[3]])
   .filter(r=>r[0]<r[1]).sort((a,b)=>a[0]-b[0]),merged=[];
  for(const band of bands){const previous=merged.at(-1);if(previous&&band[0]<=previous[1])previous[1]=Math.max(previous[1],band[1]);else merged.push([...band]);}
  for(const [top,bottom]of merged)additions.push([x0,top,x1,bottom]);
 }
 // The Toy Closet's plant blocks the original right edge, so its authored
 // mounting bands never reach it. The added wallpaper is usable above the
 // trim, except for the leaves completed just beyond that edge.
 if(base==='p4-toycloset'){
  const bottom=horizonRight>0?Math.min(327,horizonRight):327;
  additions.push(...withoutRectangle([CLASSIC_ROOM_WIDTH,0,right,bottom],[CLASSIC_ROOM_WIDTH,16,1040,312]));
 }
 // The Family Room window sheet includes bare wallpaper to the right of its
 // curtains. Only the visible frame overhang blocks the added wall, not the
 // whole sheet. The original edge band below the window cannot describe the
 // full height of this exposed wallpaper.
 if(base==='p4-familyroom'){
  const bottom=horizonRight>0?Math.min(289,horizonRight):289;
  return [...additions.filter(rect=>rect[0]<0),
   ...withoutRectangle([CLASSIC_ROOM_WIDTH,0,right,bottom],[CLASSIC_ROOM_WIDTH,0,1040,233])];
 }
 return additions;
}

// Authored rectangles and object targets retain their coordinates. The Back
// Yard's missing right fence panel also completes its short native-edge gap.
export function wideRoomRegionAdditions(key,index,rows,{horizonLeft=0,horizonRight=0}={},maskRows=[]){
 if(!rows.length)return [];
 const base=wideRoomArtBase(key),floor=floorRegions.get(base)?.includes(index),sky=index===6&&skyRooms.has(base),soil=base==='p4-backyard'&&index===0;
 if(index===3&&wallRooms.has(base))return wallAdditions(base,rows,horizonLeft,horizonRight);
 if(!floor&&!sky&&!soil)return [];
 if(base==='nursery')return [[left,512,right,WIDE_ROOM_HEIGHT]];
 if(base==='p4-wildwest'&&floor)return [...floorProfile(base,{horizonLeft,horizonRight})
  .map(([x0,x1,y])=>[x0,y,x1,WIDE_ROOM_HEIGHT]),[0,CLASSIC_ROOM_HEIGHT,CLASSIC_ROOM_WIDTH,WIDE_ROOM_HEIGHT]];
 const minimum=Math.min(...rows.map(r=>r[0])),maximum=Math.max(...rows.map(r=>r[2]));
 const atLeft=rows.filter(r=>r[0]===minimum),atRight=rows.filter(r=>r[2]===maximum);
 if(sky||soil||base==='p4-southseas'){
  const additions=atLeft.map(r=>[left,sky?r[1]:Math.max(horizonLeft,r[1]),0,r[3]]);
  // Wild West's sky ends at the building inside the original room. Its right
  // wing continues the wooden wall, whose mounting band is extended separately.
  if(!soil&&!(sky&&base==='p4-wildwest'))additions.push(...atRight.map(r=>[CLASSIC_ROOM_WIDTH,sky?r[1]:Math.max(horizonRight,r[1]),right,r[3]]));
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
 const retainedLedges=new Map();
 let active=null;
 function releaseLedgeOccupants(area,ledge,retained=null){
  const heap=nativeRuntimeMemoryFor(area),physics=createNativeAlpoPhysicsArea(world);
  for(let i=0;i<area.field114;i++){
   const actor=heap.readPointer(area.field110,i*4),s=actor?.execution,table=s?.field0;
   if(!isNativeBreedVtable(table)&&![0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){
    if(!isNativeAlpoSpriteTable(table))continue;
    const bytes=heap.bytes(actor);
    if(bytes.length<0x3c60||s?.field367c!==ledge)continue;
    const x=(s.field140+s.field148)/2;
    if(retained&&x>=retained.field0&&x<retained.field8)continue;
    // Toy physics keeps a raw mount pointer, outside Boundary's reference
    // list. Use its displaced-mount fall state before freeing the support.
    Object.assign(s,{field367c:null,field3680:0,field3684:0,field3688:0,field368c:0,field3c10:0,flag3c14:1});
    const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    data.setFloat64(0x3bd0,0,true);data.setFloat64(0x3bd8,(world.global66a078??Math.PI)*0.5,true);
    continue;
   }
   const x=(s.field140+s.field148)/2;
   if(retained&&s.field367c===ledge&&x>=retained.field0&&x<retained.field8)continue;
   const manager=s.field3d50,affected=[];
   for(let index=0;index<10;index++){
    const goal=manager.field14[index];
    if(goal.field4!==-1&&goal.field40.fieldcc===ledge)affected.push(index);
   }
   // Exit OnLedge while its occupancy pointer still names a live Boundary.
   const selected=s.field4968===ledge||s.field4bbc===ledge;
   if(s.field367c===ledge||affected.includes(0)||(selected&&[29,43,44,45,46,47,48,49].includes(actor.stateMachine.field4)))createNativePetState(actor,world).newState(0);
   // Native goal copying leaves embedded ledge references in their slots.
   for(const index of affected)physics.assign(manager.field14[index].field40.fieldc0,null);
   const cleanup=createNativePettingCleanup(actor,world);
   for(const index of affected.reverse())cleanup.deleteGoal(manager,index,0);
   if(s.field4968===ledge)physics.assign(s.field495c,null);
   if(s.field4bbc===ledge)physics.assign(s.field4bb0,null);
  }
 }
 function restoreLedges(previous){
  if(previous.wall){
   const wall=previous.wall;
   if(wall.registered)ledges.remove(previous.area,wall.added);
   releaseLedgeOccupants(previous.area,wall.added);
   boundaries.destroy(wall.added,1);
   releaseLedgeOccupants(previous.area,wall.original,wall.saved);
   boundaries.setRectangle(wall.original,wall.saved);
  }
  for(const entry of previous.ledges){
   if(entry.added){
    if(entry.registered)ledges.remove(previous.area,entry.ledge);
    releaseLedgeOccupants(previous.area,entry.ledge);
    boundaries.destroy(entry.ledge,1);
   }else{
    releaseLedgeOccupants(previous.area,entry.ledge,entry.saved);
    boundaries.setRectangle(entry.ledge,entry.saved);
   }
  }
 }
 function restoreActive(travel=false){
  const previous=active;if(!previous)return;
  active=null;
  if(previous.surface)clearWideRoomSurfaceHorizons(previous.surface);
  for(const {record,saved}of previous.records)for(const field of savedFields)record[field]=saved[field];
  if(!travel)refreshWallDecorations(world,previous.area);
  // Loose toys survive room travel and keep raw pointers to their supports.
  // Keep those supports registered until Classic or an edition change, rather
  // than briefly enabling fall physics while the next backdrop loads.
  if(travel&&(previous.wall||previous.ledges.length))retainedLedges.set(previous.area,
   {area:previous.area,storage:previous.storage,key:previous.key,wall:previous.wall,ledges:previous.ledges});
  else restoreLedges(previous);
  // Snow's temporary ground can be destroyed before the Area exit callback.
  if(previous.ground&&previous.area.fieldae4===previous.ground.actor){
   for(const field of groundFields)previous.ground.actor.execution[field]=previous.ground.saved[field];
  }
  for(const allocation of previous.allocations)world.freeNativePetConstruction(allocation);
 }
 function restoreArea(area){
  if(active?.area===area)restoreActive();
  const previous=retainedLedges.get(area);
  if(previous){retainedLedges.delete(area);restoreLedges(previous);}
 }
 function restore(){
  restoreActive();
  for(const area of retainedLedges.keys())restoreArea(area);
 }
 function mounted(actor){
  const s=actor?.execution,area=s?.field3b64,ledge=s?.field367c;
  if(!ledge||s.field3c38)return false;
  const installation=active?.area===area?active:retainedLedges.get(area);
  return Boolean(installation&&(installation.wall?.original===ledge||installation.wall?.added===ledge||
   installation.ledges.some(entry=>entry.ledge===ledge)));
 }
 // Port design: a window smaller than the wide room shows only part of it, and the room's client follows that
 // crop (browser-native-stage.js). Pets choose where to dig, run around, roll and watch the sky from these
 // regions, and the original's regions lie inside its client, so each added rectangle keeps only the part the
 // window shows. The authored rectangles stay exact. A resize fits them again at the next update (fit).
 function visible(){const r=world.getShlGlobals().field2ac;return [r.left,r.top,r.right,r.bottom];}
 function write(installation,bounds){
  const heap=nativeRuntimeMemoryFor(installation.storage);
  for(const {record,rows,additions,rectangles,weights,capacity}of installation.records){
   const shown=additions.map(([x0,y0,x1,y1])=>[Math.max(x0,bounds[0]),Math.max(y0,bounds[1]),Math.min(x1,bounds[2]),Math.min(y1,bounds[3])]).filter(valid);
   // Run Around uses the exact corners of one chosen rectangle. Leave
   // the original stopping room at each edge of the visible floor.
   if(installation.key==='nursery')for(const r of shown){
    const quarter=Math.floor((r[2]-r[0])/4);
    r[0]+=Math.min(75,quarter);r[2]-=Math.min(74,quarter);
    r[3]-=Math.min(118,Math.floor((r[3]-r[1])/2));
   }
   const all=[...rows,...shown],count=all.length,rowBytes=heap.bytes(rectangles),weightBytes=heap.bytes(weights);
   const rowData=new DataView(rowBytes.buffer,rowBytes.byteOffset,rowBytes.byteLength),weightData=new DataView(weightBytes.buffer,weightBytes.byteOffset,weightBytes.byteLength);
   for(let i=rows.length;i<count;i++){
    const r=all[i];for(let n=0;n<4;n++)rowData.setInt32(i*16+n*4,r[n],true);
    weightData.setInt32(i*4,Math.imul(r[2]-r[0],r[3]-r[1]),true);
   }
   Object.assign(record,{field0:rectangles,field4:count,field8:capacity,fieldc:weights,field10:count,field14:capacity,
    field1c:count?Math.min(...all.map(r=>r[0])):0,field20:count?Math.min(...all.map(r=>r[1])):0,
    field24:count?Math.max(...all.map(r=>r[2])):0,field28:count?Math.max(...all.map(r=>r[3])):0});
  }
  installation.bounds=bounds;
  refreshWallDecorations(world,installation.area);
 }
 function fit(){
  if(!active)return false;
  const bounds=visible();
  if(active.bounds?.every((value,i)=>value===bounds[i]))return false;
  write(active,bounds);return true;
 }
 function apply(area,key){
  const base=wideRoomArtBase(key),storage=area?.field668;
  if(active&&active.area===area&&active.storage===storage&&active.key===base)return true;
  restoreActive();
  const heap=nativeRuntimeMemoryFor(storage);
  if((!floorRegions.has(base)&&!wallRooms.has(base))||!heap||!(area.field66c>0)){restoreArea(area);return false;}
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
  const edge=horizon(area),maskRows=rowsOf(records[2]),pending={area,storage,key:base,records:[],allocations:[],ground:null,wall:null,ledges:[],surface:null};
  const retained=retainedLedges.get(area);
  if(retained){
   retainedLedges.delete(area);
   if(retained.storage===storage&&retained.key===base){pending.wall=retained.wall;pending.ledges=retained.ledges;}
   else restoreLedges(retained);
  }
  function allocate(size){
   const value=world.allocateNativePetConstruction(size);
   if(!value)throw Error('Wide room regions require allocated native vectors.');
   pending.allocations.push(value);return value;
  }
  try{
   for(const [index,record]of records.entries()){
    const rows=rowsOf(record),additions=wideRoomRegionAdditions(base,index,rows,edge,maskRows);
    if(!additions.length)continue;
    // The Nursery needs a single run across the room. Keeping its old
    // rectangle as a second choice would still send pets into the crib.
    if(base==='nursery')rows.length=0;
    const saved=Object.fromEntries(savedFields.map(field=>[field,record[field]])),capacity=rows.length+additions.length;
    const rectangles=allocate(capacity*16),weights=allocate(capacity*4);
    heap.bytes(rectangles).set(heap.bytes(saved.field0,0,rows.length*16));heap.bytes(weights).set(heap.bytes(saved.fieldc,0,rows.length*4));
    pending.records.push({record,saved,rows,additions,rectangles,weights,capacity});
   }
   const ground=base==='p4-snowscene'?area.fieldae4:null;
   if(ground?.execution)pending.ground={actor:ground,saved:Object.fromEntries(groundFields.map(field=>[field,ground.execution[field]]))};
  }catch(error){restoreLedges(pending);for(const allocation of pending.allocations)world.freeNativePetConstruction(allocation);throw error;}
  active=pending;
  try{
   const profile=floorProfile(base,edge);
   if(profile.length&&nativeRuntimeMemoryFor(area.fieldc28)){
    pending.surface=area.fieldc28;setWideRoomSurfaceHorizons(pending.surface,profile);
   }
   write(pending,visible());
   if(pending.ground)Object.assign(pending.ground.actor.execution,{field140:left,field148:right,field14c:WIDE_ROOM_HEIGHT});
   if(base==='p4-adoptioncenter'&&!pending.wall)for(let i=0;i<area.field65c;i++){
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
   if(!pending.ledges.length&&(base==='p4-backyard'||base==='p4-wildwest'||base==='p4-kitchen'))for(let i=0;i<area.field65c;i++){
    const original=heap.readPointer(area.field658,i*4),yard=base==='p4-backyard',kitchen=base==='p4-kitchen';
    const match=yard?[40,147,480,152]:kitchen?[275,150,425,165]:[42,158,151,160];
    if([original.fieldc,original.field10,original.field14,original.field18].some((v,n)=>v!==match[n]))continue;
    if(yard){
     const saved={field0:original.fieldc,field4:original.field10,field8:original.field14,fieldc:original.field18};
     pending.ledges.push({ledge:original,saved,added:false});
     boundaries.setRectangle(original,{...saved,field0:left});
    }
    // The Kitchen's dishwasher stands across the old left edge, and the wide picture shows its whole
    // top. The top takes a ledge like the counter's, on the counter ledges' rows and inside the top's
    // slanted ends at every row.
    const rows=yard?[[984,120,right,125]]:kitchen?[[-148,150,5,165]]:[[-400,175,-210,177],[-181,165,0,167]];
    for(const [x0,y0,x1,y1]of rows){
     const raw=world.allocateNativePetConstruction(48);let ledge;
     try{ledge=boundaries.construct(raw,{field0:x0,field4:y0,field8:x1,fieldc:y1},original.flag28,original.flag29);}
     catch(error){world.freeNativePetConstruction(raw);throw error;}
     const entry={ledge,added:true,registered:false};pending.ledges.push(entry);
     ledges.add(area,ledge);entry.registered=true;
    }
    break;
   }
  }catch(error){restoreActive();throw error;}
  return true;
 }
 return {apply,fit,restore,restoreArea,mounted,leave:()=>restoreActive(true),end:()=>restoreActive()};
}
