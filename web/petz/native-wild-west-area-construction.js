import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';

// Wild West.env4990..4b27. The original factory allocates cb0; virtual head is ca4.
export const NATIVE_WILD_WEST_MODULE_SHA256='8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeWildWestAreaTable=table=>roots.has(table);
export function nativeWildWestAreaTables(module){
 if(module?.container!=='Area/Wild West.env'||module.sha256!==NATIVE_WILD_WEST_MODULE_SHA256)throw Error('Native Wild West requires verified original module.');
 if(!modules.has(module)){
  const table=rva=>Object.freeze({module,rva});
  const row=Object.freeze({root:table(0xb494),download:table(0xb488),banner:table(0xb478),head:table(0xb468),secondary:table(0xb618),ledge:table(0xb5f4),hostLink:table(0xb5d8),vb:Object.freeze({module,rva:0xb5e8,field0:-4,field4:0xca0})});
  modules.set(module,row);roots.add(row.root);registerNativeModuleReleasingReferenceTable(row.hostLink);registerNativeSceneAreaTables('wildWest',row,{extendsWorldTop:false});
 }
 return modules.get(module);
}
export function createNativeWildWestAreaConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeWildWestAreaTables(module),heap=nativeRuntimeMemoryFor(raw);
  if(!heap)throw Error('Native Wild West construction requires shared allocation.');
  const area=createNativeAreaStorage(heap,raw,'wildWest');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldca4;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const link=area.fieldc6c;link.field8=link;link.field4=link;link.fieldc=null;link.field0=t.hostLink;
  for(const offset of [0xc88,0xc8c,0xc90,0xc98,0xc9c])area['field'+offset.toString(16)]=null;
  area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(area.field4.field4+4).toString(16)].field0=t.head;if(!world.restoredRoomSet?.['Wild West']){area.flag694=1;area.flag9d8=1;area.fieldae0=5;}area.field21c=null;area.fieldc94=null;area.fieldca0=null;
  return area;
 }
 return{construct};
}

// Area-only pump ledges have no sprite draw-after link. Native State47 can
// leave a Case-before link behind; keep supported pets above this assembly
// without changing their physical support or native reference ownership.
export function orderNativeWildWestPumpLedgePets(scene,vector,world){
 // Petz 4 uses this ledge type for the building. Only Petz 5 has a pump ledge.
 if(!isNativeWildWestAreaTable(scene.field0)||world.restoredRoomSet?.['Wild West'])return [];
 const heap=nativeRuntimeMemoryFor(scene),pump=scene.fieldc88;if(pump===null||pump===0)return [];
 const p=pump.execution,parts=new Set([pump,p.field3c60,p.field3c64,p.field3c68]),rows=Array.from({length:vector.field4},(_,i)=>heap.readPointer(vector.field0,i*4));
 let last=-1;for(let i=0;i<rows.length;i++)if(parts.has(rows[i]))last=i;
 if(last<0)return [];
 const ledges=new Set();for(let i=0;i<scene.field65c;i++){const ledge=heap.readPointer(scene.field658,i*4);if(ledge.field0===nativeWildWestAreaTables(scene.field0.module).ledge)ledges.add(ledge);}
 const kept=[],moved=[];
 for(let i=0;i<=last;i++){const actor=rows[i],s=actor.execution,t=s.field0,pet=isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
  if(pet&&s.field3b64===scene&&[47,48,49].includes(s.field3d04)&&ledges.has(s.field4968))moved.push(actor);else kept.push(actor);
 }
 if(moved.length)for(const[i,actor]of [...kept,...moved].entries())heap.writePointer(vector.field0,i*4,actor);
 return moved;
}

// Solid lower stones/trough (port): interior eight-pixel bands of the original
// PUMP_X1/PumpA frame [81,385,329,690]. Every band pixel is nontransparent;
// tiny isolated runs are omitted. The shaft above y578 is deliberately absent.
// Original-resource tests pin these bands against the verified module artwork.
export const NATIVE_WILD_WEST_PUMP_BASE_BANDS=Object.freeze([
 [145,578,191,586],[236,578,298,586],[115,586,297,594],[108,594,313,602],
 [106,602,320,610],[102,610,126,618],[128,610,319,618],[102,618,287,626],
 [291,618,320,626],[104,626,275,634],[300,626,310,634],[102,634,268,642],
 [94,642,264,650],[97,650,263,658],[139,658,154,666],[159,658,187,666],
 [192,658,252,666],[143,666,148,674],[158,666,191,674],[203,666,247,674],
 [249,666,261,674],[160,674,193,682],[210,674,252,682],[190,682,194,690],
].map(Object.freeze));

// Constrain a moving toy's ground-contact edge, not its whole picture. A tall
// toy behind the pump can overlap the artwork without hitting the base. Swept
// contact catches fast throws even when the final position is past the stones.
// No persistent collider, support reference, or scene allocation is introduced.
export function constrainNativeWildWestPumpToy(scene,actor,initial,rect,normal=null){
 if(!scene||!isNativeWildWestAreaTable(scene.field0))return false;
 const s=actor.execution,t=s.field0;
 if(s.field3b64!==scene||s.field3c38!==null&&s.field3c38!==0||s.field3c10===2||isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address))return false;
 const pump=scene.fieldc88;if(!pump||nativeKitchenPropKind(pump.execution.field0)!=='westpump'||pump.execution.field3b64!==scene)return false;
 const width=initial.field8-initial.field0,height=rect.fieldc-rect.field4;
 if(width<=0||height<=0)return false;
 const ox=pump.execution.field140-81,oy=pump.execution.field14c-690;
 const boxes=NATIVE_WILD_WEST_PUMP_BASE_BANDS.map(([l,top,r,b])=>[l+ox-width,top+oy,r+ox,b+oy]);
 const x=initial.field0,y=initial.fieldc,dx=rect.field0-x,dy=rect.fieldc-y;
 const inside=(px,py)=>boxes.some(([l,top,r,b])=>px>l&&px<r&&py>=top&&py<b);
 let nx,ny,normalX=0,normalY=0;
 if(inside(x,y)){
  // A toy released inside the base leaves by the nearest open boundary of
  // the complete union, rather than being pushed into an adjacent row band.
  let distance=Infinity;
  for(const [l,top,r,b]of boxes)for(const [px,py]of[[l,y],[r,y],[x,top-1],[x,b]]){
   const d=Math.abs(px-x)+Math.abs(py-y);if(d<distance&&!inside(px,py)){distance=d;nx=px;ny=py;normalX=Math.sign(px-x);normalY=Math.sign(py-y);}
  }
 }else{
  let first=Infinity;
  for(const [l,top,r,b]of boxes){
   if(dx===0&&(x<=l||x>=r)||dy===0&&(y<top||y>=b))continue;
   const ax=dx===0?-Infinity:Math.min((l-x)/dx,(r-x)/dx),bx=dx===0?Infinity:Math.max((l-x)/dx,(r-x)/dx);
   const ay=dy===0?-Infinity:Math.min((top-y)/dy,(b-y)/dy),by=dy===0?Infinity:Math.max((top-y)/dy,(b-y)/dy);
   const enter=Math.max(ax,ay),leave=Math.min(bx,by);
   if(enter>=0&&enter<=1&&enter<leave&&enter<first){first=enter;normalX=ax>=ay?-Math.sign(dx):0;normalY=ay>=ax?-Math.sign(dy):0;}
  }
  if(first===Infinity)return false;
  nx=x+dx*first;ny=y+dy*first;
  nx=dx>0?Math.floor(nx):Math.ceil(nx);ny=dy>0?Math.floor(ny)-1:Math.ceil(ny);
 }
 if(nx===undefined)return false;
 if(normal){const length=Math.hypot(normalX,normalY);normal.x=normalX/length;normal.y=normalY/length;}
 rect.field0=nx;rect.field8=nx+width;rect.fieldc=ny;rect.field4=ny-height;return true;
}
