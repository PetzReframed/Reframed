import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable,nativeEditorAreaTables} from './native-editor-area-construction.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
// Area+b0 4ad510..4ad526 returns a borrowed Region from the live field668
// vector. Its field4 is the full signed rectangle count. Modifier+8 belongs
// to the supplied dynamic receiver and remains explicit for foreign tables.
export function createNativeAreaPermissions(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Area permissions require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Area permissions require synchronous ${name}.`);return r;};
 // The Editor Area (Editor.env Area_Editor 202dc) is known: its +b0 thunk 1001a834 is Area::GetAdjRegion 4ad510 and its
 // +ec thunk 1001a7ec is Area::GetHasClimbableWalls 4b2670 (pinned by tests/petz/test_native_editor_media.py).
 // Screen Saver (5b5d84) and Fullscreen (5b5ec0) inherit both base methods. So does the port's Playpen: Petz 4's lets cats
 // climb its edges (Area_Playpen +a0 there), which is a later stage, so its +ec answers false as the base Area's does.
 const known=t=>isNativeAdoptionAreaTable(t)||isNativeEditorAreaTable(t)||(isNativeFamilyRoomAreaTable(t)||(isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t)))||[0x5b590c,0x5b5d84,0x5b5ec0,0x5b7b10,0x5b7c54,0x5b5a7c].includes(t?.address)||isNativePlaypenAreaTable(t);
 function invoke(area,table,slot,index){
  // Area+ec4b2670..4b2673: base/Crib/Download/Adoption/Family Room/Editor Areas (Editor.env 202dc
  // keeps both exe bodies through its thunks 1001a834/1001a7ec) do not
  // permit wall climbing. Other ENV overrides retain their own dispatch.
  if(slot===0xec&&known(table))return 0;
  if(slot!==0xb0||!known(table))return call('invokeUnknownNativeAreaPermissionVirtual',area,table,slot,index);
  const storage=area.field668,heap=nativeRuntimeMemoryFor(storage),offset=Math.imul(index|0,52);
  if(!heap)throw Error('Native Area permissions require actual Region vector backing.');
  const owner=heap.owner(storage),raw=heap.bytes(storage,offset,52),base=heap.bytes(owner),relative=raw.byteOffset-base.byteOffset,views=createNativeHeapRecordViews(heap,owner);for(const p of[0,12,44])views.pointers.add(relative+p);return views.record(relative,52);
 }
 // Area_Editor's region modifier, its +c6c (table 202a4) +8 1000e750(argument): 0 the hole (+c88, or a below-horizon
 // area's +3cc4), 2 growable (+c8d, or a below area's +3cc9), 3 hangable (an above-horizon area's +3cc1), 8 rollable
 // (+c8c, or a below area's +3cc8); any other argument is 0. Offsets are from the Area (the receiver is Area+c6c).
 const editorListener=t=>t?.module?.container==='Area/Editor.env'&&nativeEditorAreaTables(t.module).listener===t;
 function editorRegion(receiver,argument){const heap=nativeRuntimeMemoryFor(receiver);if(!heap)throw Error('Native Area permissions require the Editor Area storage.');
  const area=heap.owner(receiver),bytes=heap.bytes(area);if(heap.bytes(receiver).byteOffset-bytes.byteOffset!==0xc6c)throw Error('Native Area permissions require the Editor Area region interface at +c6c.');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),any=(vector,test)=>{const n=d.getInt32(vector+4,true),rows=heap.readPointer(area,vector);for(let i=0;i<n;i++)if(test(heap.readPointer(rows,i*4)))return 1;return 0;};
  const i32=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},u8=(p,o)=>heap.bytes(p,o,1)[0];
  switch(argument){case 0:return d.getInt32(0xc88,true)!==0?1:any(0xd0c,o=>i32(o,0x3cc4)!==0);case 2:return bytes[0xc8d]?1:any(0xd0c,o=>u8(o,0x3cc9)!==0);
   case 3:return any(0xd18,o=>u8(o,0x3cc1)!==0);case 8:return bytes[0xc8c]?1:any(0xd0c,o=>u8(o,0x3cc8)!==0);default:return 0;}}
 // The same interface's other slots. +4 1000e4e0(argument, point): GetPropertyAt 1000e520 of the point, kept at +6c with
 // the point at +70/+74; true when it is not zero. +0 1000e6b0(argument, rectangle): the +4 test of the upper left corner,
 // the lower right corner and the centre (each sum halved towards zero). +c 1000ebc0 and +10 1000ebe0(argument): 1000e930
 // fills the rectangle at +17c (Area +de8) and both return it.
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function edge(offset){const owner=shell(),heap=nativeRuntimeMemoryFor(owner);if(heap){const raw=heap.bytes(owner,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof owner.field2ac==='object')return Number(owner.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;return Number(owner['field'+offset.toString(16)])|0;}
 const remainder=(a,b)=>{a|=0;b|=0;if(b===0)throw Object.assign(Error('Native Area permissions IDIV failure.'),{nativeCode:0xc0000094});return(a-Math.imul(Math.trunc(a/b)|0,b))|0;};
 const draw=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Area permissions require a CRT random sample.');return n>>2;};
 function editorArea(receiver){const heap=nativeRuntimeMemoryFor(receiver);if(!heap)throw Error('Native Area permissions require the Editor Area storage.');
  const area=heap.owner(receiver),bytes=heap.bytes(area);if(heap.bytes(receiver).byteOffset-bytes.byteOffset!==0xc6c)throw Error('Native Area permissions require the Editor Area region interface at +c6c.');
  return{heap,area,bytes,d:new DataView(bytes.buffer,bytes.byteOffset,bytes.length)};}
 function editorPoint(receiver,argument,point){const{area,d}=editorArea(receiver),y=point.field4|0,x=point.field0|0;
  const value=Number(createNativeAlpoPhysicsArea(world).editorProperty(area,argument|0,point))|0;
  d.setInt32(0xcd8,value,true);d.setInt32(0xcdc,x,true);d.setInt32(0xce0,y,true);return Number(value!==0);}
 function editorRectangleTest(receiver,argument,r){const test=p=>(Number(modifier(receiver,receiver.field0,4,argument,p))&255)!==0,half=n=>((n|0)-((n|0)>>31))>>1;
  if(!test({field0:r.field0,field4:r.field4}))return 0;if(!test({field0:r.field8,field4:r.fieldc}))return 0;
  return Number(test({field0:half((r.field8+r.field0)|0),field4:half((r.fieldc+r.field4)|0)}));}
 // 1000e880(x, below): the horizon of the column (+bc, DownloadArea::GetHorizonAt 4afd20), then a row from it down to the
 // client's bottom, or for an above-horizon property a row above it.
 function editorRow(heap,area,x,below){const table=heap.readPointer(area,0),point={field0:x,field4:0};
  const horizon=createNativePetRestoredAdmission(world).floor({field0:table,fieldc28:heap.readPointer(area,0xc28)},table,point);
  if(below){if(horizon>=edge(0x2b8))return edge(0x2b8);const sample=draw();return(remainder(sample,(edge(0x2b8)-horizon)|0)+horizon)|0;}
  if(horizon<=edge(0x2b0))return edge(0x2b0);return remainder(draw(),horizon);}
 // 1000e930(argument): 2, 8 and 0 look at the below-horizon areas and the scene's own value, 3 at the above-horizon areas
 // and +c81. Where the whole scene has the property, one random point is taken; where only parts have it, up to 500
 // random points are tried with the +4 test and the last one stays at +de8/+dec with a zero right and bottom.
 function editorRectangle(receiver,argument){const{heap,area,bytes,d}=editorArea(receiver),out=createNativeHeapRecordViews(heap,area).record(0xde8,16);
  const i32=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},u8=(p,o)=>heap.bytes(p,o,1)[0];let some=false,none=false,below=1,whole;
  const scan=(vector,test)=>{const n=d.getInt32(vector+4,true),rows=heap.readPointer(area,vector);for(let i=0;i<n;i++){if(test(heap.readPointer(rows,i*4))){some=true;if(none)break;}else{none=true;if(some)break;}}};
  out.field0=0;out.field4=0;out.field8=0;out.fieldc=0;
  switch(argument){case 2:scan(0xd0c,o=>u8(o,0x3cc9)!==0);whole=bytes[0xc8d]!==0;break;case 8:scan(0xd0c,o=>u8(o,0x3cc8)!==0);whole=bytes[0xc8c]!==0;break;
   case 0:scan(0xd0c,o=>i32(o,0x3cc4)!==0);whole=d.getInt32(0xc88,true)!==0;break;case 3:scan(0xd18,o=>u8(o,0x3cc1)!==0);whole=bytes[0xc81]!==0;below=0;break;default:return out;}
  const pick=()=>{const x=remainder(draw(),edge(0x2b4));out.field0=x;const y=editorRow(heap,area,x,below);out.field4=y;return{field0:x,field4:y};};
  if(whole?!none:!some){if(whole){pick();out.field8=(out.field0+1)|0;out.fieldc=(out.field4+1)|0;}return out;}
  for(let attempt=0;attempt<500;attempt++){const point=pick();if(Number(modifier(receiver,receiver.field0,4,argument,point))&255){out.field8=(out.field0+1)|0;out.fieldc=(out.field4+1)|0;return out;}}
  return out;}
 function modifier(receiver,table,slot,...args){
  if(editorListener(table)){if(slot===8)return editorRegion(receiver,args[0]>>>0);if(slot===4)return editorPoint(receiver,args[0],args[1]);if(slot===0)return editorRectangleTest(receiver,args[0],args[1]);if(slot===0xc||slot===0x10)return editorRectangle(receiver,args[0]>>>0);}
  return call('invokeUnknownNativeAreaPermissionModifierVirtual',receiver,table,slot,...args);}
 return{invoke,modifier};
}
