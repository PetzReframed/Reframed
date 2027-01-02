import {hiddenWallDecoration} from './native-wall-decorations.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeFlowersTable} from './native-sprite-flowers.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {wideBeachWaveBounds} from './native-wide-beach-wave.js';
import {surfaceMapHorizonAt} from './native-area-surface-map.js';
import {wideRoomSurfaceHorizonSegments} from './native-wide-room-surface-map.js';
import {regionOutlines} from './browser-debug-region-outlines.js';

// Presentation-only snapshots of live native geometry. Never invoke a region
// modifier or hit test: Editor modifiers can change native state and draw RNG.
const LIMIT=4096;
const regionPurposes=Object.freeze({
 0:'Digging and burying',
 2:'Planting seeds',
 3:'Hanging and mounting',
 4:'Running',
 5:'Sniffing target',
 6:'Sky and cloud watching',
 7:'Sunbathing',
 8:'Rolling',
 9:'Claw-sharpening target',
 10:'Hoop preference',
 11:'Decoration placement',
 12:'Carrot orientation',
 13:'Night-light outlet',
});
const regionLabel=index=>'Region '+index+(regionPurposes[index]?': '+regionPurposes[index]:' bounds');
const bytes=value=>nativeRuntimeMemoryFor(value)?.bytes(value)??null;
const ownerBytes=value=>{const h=nativeRuntimeMemoryFor(value);return h?h.bytes(h.owner(value)):null;};
const view=value=>{const b=bytes(value);return b?new DataView(b.buffer,b.byteOffset,b.byteLength):null;};
const ownerView=value=>{const b=ownerBytes(value);return b?new DataView(b.buffer,b.byteOffset,b.byteLength):null;};
const count=(value,available)=>Math.max(0,Math.min(value|0,available,LIMIT));
const rect=(s,offset)=>[0,4,8,12].map(n=>s?.['field'+(offset+n).toString(16)]);
const nativeRect=(s,offset)=>{const d=view(s)??ownerView(s);if(d&&d.byteLength>=offset+16)return[0,4,8,12].map(n=>d.getInt32(offset+n,true));const o=ownerView(s);return o&&o.byteLength>=offset+16?[0,4,8,12].map(n=>o.getInt32(offset+n,true)):rect(s,offset);};
const pointerRows=(value,size,visit)=>{
 const h=nativeRuntimeMemoryFor(value);if(!h)return;
 for(let i=0,n=count(size,h.bytes(value).length/4);i<n;i++){const item=h.readPointer(value,i*4);if(item)visit(item,i);}
};

function frameOrigin(world,bitmap){
 const renderer=world.global668e30,heap=nativeRuntimeMemoryFor(renderer);
 const front=heap?.readPointer(renderer,12),frontHeap=nativeRuntimeMemoryFor(front);
 if(!frontHeap||frontHeap.readPointer(front,0x9c)!==bitmap)return null;
 const data=view(front);
 return{x:data.getInt32(12,true),y:data.getInt32(16,true)};
}

function collect(world,target,ox,oy){
 const geometry={width:target.width,height:target.height,rects:[],polygons:[]};
 const add=(kind,label,r)=>{
  if(geometry.rects.length>=LIMIT||!r.every(Number.isFinite)||r[2]<=r[0]||r[3]<=r[1])return;
  geometry.rects.push({kind,label,x:r[0]+ox,y:r[1]+oy,width:r[2]-r[0],height:r[3]-r[1]});
 };
 const rectangles=(raw,n,kind,label)=>{
  const d=view(raw);if(!d)return;
  for(let i=0,end=count(n,d.byteLength/16);i<end;i++)add(kind,i===0||kind==='region'?label:'',[0,4,8,12].map(o=>d.getInt32(i*16+o,true)));
 };
 const region=(raw,n,label)=>{
  const d=view(raw);if(!d)return;
  const rows=Array.from({length:count(n,d.byteLength/16)},(_,i)=>[0,4,8,12].map(o=>d.getInt32(i*16+o,true)));
  // Native activity selection uses the stored boxes individually. Merge only
  // their displayed outline so small floor steps do not divide the whole room.
  const outlines=regionOutlines(rows);
  if(outlines===null){rectangles(raw,n,'region',label);return;}
  for(const {points,hole}of outlines){
   const text=hole?'':label;
   if(points.length===4){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    add('region',text,[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]);
   }else if(geometry.polygons.length<LIMIT)geometry.polygons.push({kind:'region',label:text,closed:true,
    points:points.map(([x,y])=>[x+ox,y+oy])});
  }
 };
 const client=world.getShlGlobals?.()?.field2ac;
 if(client)add('room','Room viewport',[client.left,client.top,client.right,client.bottom]);
 else geometry.rects.push({kind:'room',label:'Room viewport',x:0,y:0,width:target.width,height:target.height});
 const area=world.global66a820;if(!area)return geometry;
 // Area::GetAdjRegion: 31 XRegion records, with a live rectangle vector each.
 // A modifier's dynamic region is not represented by these stored rectangles.
 const regions=area.field668,regionsHeap=nativeRuntimeMemoryFor(regions),regionsData=view(regions);
 if(regionsData)for(let i=0,n=count(area.field66c,regionsData.byteLength/52);i<n;i++){
  if(regionsHeap.readPointer(regions,i*52+44))continue;
  region(regionsHeap.readPointer(regions,i*52),regionsData.getInt32(i*52+4,true),regionLabel(i));
 }
 // GetLedgeList borrows these Boundary owners. Their rectangle is at +c.
 pointerRows(area.field658,area.field65c,(ledge,i)=>add('shelf','Ledge '+(i+1),nativeRect(ledge,12)));
 // Show the same authored and added columns used by floor physics. Preserve
 // their step function rather than drawing a slope across an obstacle.
 const areaHeap=nativeRuntimeMemoryFor(area),areaBytes=bytes(area);
 const surface=areaBytes?(areaBytes.length>=0xc2c?areaHeap.readPointer(area,0xc28):null):area.fieldc28;
 const surfaceHeap=nativeRuntimeMemoryFor(surface),surfaceData=view(surface);
 if(surfaceData&&surfaceData.byteLength>=32){
  const horizon=view(surfaceHeap.readPointer(surface,24)),cell=surfaceData.getInt32(20,true);
  const columns=horizon?count(surfaceData.getInt32(16,true),horizon.byteLength/4):0;
  if(columns>0&&cell>0){
   const left=-ox,right=target.width-ox;
   const height=x=>surfaceMapHorizonAt(surface,x)+oy;
   const points=[[0,height(left)]];
   const breaks=new Set();for(let i=1;i<columns;i++)breaks.add(i*cell);
   for(const [start,end]of wideRoomSurfaceHorizonSegments(surface)){breaks.add(start);breaks.add(end);}
   for(const x of [...breaks].sort((a,b)=>a-b)){
    if(x<=left||x>=right)continue;
    points.push([x+ox,height(x-1)],[x+ox,height(x)]);
   }
   points.push([target.width,height(right-1)]);
   geometry.polygons.push({kind:'room',label:'Floor horizon',closed:false,points});
  }
 }
 const seen=new Set();
 function actorGeometry(actor){
  if(seen.has(actor))return;seen.add(actor);
  const s=actor.execution;if(!s||s.flag1c8||hiddenWallDecoration(actor))return;
  const propKind=nativeKitchenPropKind(s.field0);
  if(s.flag3667){
   add('hit','',rect(s,0x140));
   const grab=rect(s,0x3bb0);
   if(grab.some(value=>value!==undefined&&value!==0))add('hit','',grab);
  }
  if(propKind==='bhwave'){
   const r=wideBeachWaveBounds(world,actor,{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c});
   add('region','Wave water',[r.field0,r.field4,r.field8,r.fieldc]);
  }
  if(s.field3678)add('shelf','Sprite boundary',nativeRect(s.field3678,12));
  if(propKind==='salonclosetcase'){
   add('shelf','Closet inventory',rect(s.field3cd0,0));
   add('hit','Closet drop area',rect(s.field3ce0,0));
   rectangles(s.field3d00?.field0,s.field3d00?.field4,'shelf','');
   add('hit','Closet previous',rect(s.field3c60,0));
   add('hit','Closet next',rect(s.field3c70,0));
  }
  if(isNativeKitchenCabinetTable(s.field0)){
   if(s.field353c===2){
    add('shelf','Cabinet inventory',nativeRect(s,0x3c80));
    rectangles(s.field3ca8,s.field3cac,'shelf','');
    add('hit','Cabinet close',nativeRect(s,0x3c70));
   }else add('hit','Cabinet door',nativeRect(s,0x3c60));
  }
  if(isNativeCaseTable(s.field0)){
   const caseBytes=ownerBytes(s),inAdoption=isNativeAdoptionAreaTable(area.field0);
   for(let i=0;i<10;i++){
    if(inAdoption&&(i===0||i===1))continue;
    const enabled=caseBytes&&caseBytes.length>0x3e30+i?(caseBytes[0x3e30+i]&255)!==0:Boolean(s['flag'+(0x3e30+i).toString(16)]);
    if(enabled)add('hit','',nativeRect(s,0x3c74+i*16));
   }
   if(s.field3c60===1){
    add('shelf','Case inventory',nativeRect(s,0x3de8));
    rectangles(s.field3e0c,s.field3e10,'shelf','');
    if((s.field3d30|0)!==0)add('hit','Case scroll',nativeRect(s,0x3ce4));
   }
  }
  if(!s.flag3667){
   const familyKind=nativeFamilyRoomBackgroundKind(s.field0),nurseryKind=nativeNurseryPropKind(s.field0);
   if(familyKind==='background')add('hit','Fireplace switch',nativeRect(s,0x3c60));
   else if(familyKind==='foreground'){
    const r=nativeRect(s,0x140);
    if(world.wideFamilyWindowActive?.()&&Number.isFinite(r[2]))r[2]=Math.min(r[2],world.restoredFamilyRoom===true?963:964);
    add('hit','Window',r);
   }else if(nurseryKind==='window'||propKind==='window'||propKind==='salondoor')add('hit','Window',nativeRect(s,0x140));
   else if(nurseryKind==='mobile')add('hit','Mobile',nativeRect(s,0x140));
   else if(propKind==='sink')add('hit','Sink',nativeRect(s,0x140));
   else if(propKind==='westdoor')add('hit','Saloon door',nativeRect(s,0x140));
   else if(propKind==='westhandle'||propKind==='salonhandle'||propKind==='circuspump')add('hit','Handle',nativeRect(s,0x140));
   else if(propKind==='circusart'&&(s.field3c64|0)>=0)add('hit','Interactive prop',nativeRect(s,0x140));
   else if(s.field0===NATIVE_DOOR_TABLES.root)add('hit','Door',nativeRect(s,0x140));
   else if(s.field0===NATIVE_MOUSE_SPRITE_TABLES.root||nativeFamilyRoomToyKind(s.field0)==='seed'||isNativeFlowersTable(s.field0))add('draw','',nativeRect(s,0x140));
  }
  const kind=nativeEditorOutlineKind(s.field0);
  if(kind&&!['bmp','staticbmp'].includes(kind)){
   if(s.flag3c60)add('region','Custom '+kind+' bounds',rect(s,0x140));
   else{
    const d=view(s.field3c64),points=[];
    if(d)for(let i=0,n=count(s.field3c68,d.byteLength/8);i<n;i++)points.push([d.getInt32(i*8,true)+ox,d.getInt32(i*8+4,true)+oy]);
    if(points.length>1)geometry.polygons.push({kind:kind==='ledge'?'shelf':'region',label:'Custom '+kind,closed:false,points});
   }
  }
  const nested=s.field3430;
  if(nested?.flag8&&nested.field10c===3)pointerRows(nested.field110,nested.field114,actorGeometry);
 }
 pointerRows(area.field110,area.field114,actorGeometry);
 const wave=world.wideSouthSeasWaveGeometry?.();
 if(wave){
  const r=wave.bounds;
  add('region','Wave water',[r.field0,r.field4,r.field8,r.fieldc]);
  geometry.polygons.push({kind:'region',label:'',closed:false,points:wave.crest.map(p=>[p.x+ox,p.y+oy])});
 }
 return geometry;
}

// The display hook retains only the last displayed transform while disabled. There
// are no geometry scans, native writes, or overlay elements until enabled.
export function createBrowserDebugGeometry(world,{client,canvas,overlay}){
 let enabled=false,disposed=false,element=null,ownerClient=null,seq=0,ox=0,oy=0,hasBlit=false,lastTarget=null,lastArea=null,pendingArea=null;
 function host(){
  const owner=client();if(element&&ownerClient===owner)return element;
  if(element){element.hidden=true;element.remove();}
  ownerClient=owner;element=owner.ownerDocument.createElement('div');
  element.dataset.debugGeometry='true';element.setAttribute('aria-hidden','true');
  Object.assign(element.style,{position:'absolute',left:'0',top:'0',width:'0',height:'0',zIndex:'0',pointerEvents:'none'});
  owner.appendChild(element);return element;
 }
 function publish(geometry,immediate=false){
  const target=geometry===null?element:host();
  if(!target)return;
  if(geometry===null)target.hidden=true;
  overlay({seq:++seq,element:target,x:0,y:0,hidden:geometry===null,actor:null,styles:[],geometry,immediate});
 }
 function clear(){if(element)publish(null,true);}
 function refresh(immediate=false){
  const target=canvas();
  if(enabled&&!disposed&&hasBlit&&target===lastTarget&&target&&lastArea===world.global66a820&&!pendingArea)publish(collect(world,target,ox,oy),immediate);
 }
 function display(target,write){
  if(disposed||!target||target!==canvas())return;
  const area=world.global66a820;
  if(pendingArea&&pendingArea!==area)return;
  if(pendingArea===area)pendingArea=null;
  if(lastArea!==area||lastTarget!==target){hasBlit=false;lastArea=area;lastTarget=target;}
  if(write){
   const origin=frameOrigin(world,write.source);if(!origin)return;
   // The front surface includes the renderer margin, which the screen copy removes.
   // Capture both together so toggles retain the transform of the displayed frame.
   ox=origin.x+write.x-write.sourceX;oy=origin.y+write.y-write.sourceY;hasBlit=true;
  }
  if(enabled)refresh();
 }
 function set(value){
  if(disposed)return false;
  const next=Boolean(value);if(next===enabled)return enabled;enabled=next;
  if(enabled)refresh(true);else clear();
  return enabled;
 }
 function sceneRequested(scene){
  if(disposed)return;
  const waiting=Boolean(pendingArea);
  pendingArea=scene&&scene!==world.global66a820?scene:null;
  if(pendingArea)clear();else if(waiting)refresh(true);
 }
 function dispose(){if(disposed)return;enabled=false;clear();disposed=true;hasBlit=false;element?.remove();element=null;}
 return Object.freeze({shown:()=>enabled,set,display,sceneRequested,dispose});
}
