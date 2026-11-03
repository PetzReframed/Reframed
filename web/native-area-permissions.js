import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable,nativeEditorAreaTables} from './native-editor-area-construction.js';
// Area+b0 4ad510..4ad526 returns a borrowed Region from the live field668
// vector. Its field4 is the full signed rectangle count. Modifier+8 belongs
// to the supplied dynamic receiver and remains explicit for foreign tables.
export function createNativeAreaPermissions(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Area permissions require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Area permissions require synchronous ${name}.`);return r;};
 // The Editor Area (Editor.env Area_Editor 202dc) is known: its +b0 thunk 1001a834 is Area::GetAdjRegion 4ad510 and its
 // +ec thunk 1001a7ec is Area::GetHasClimbableWalls 4b2670 (pinned by tests/test_native_editor_media.py).
 const known=t=>isNativeAdoptionAreaTable(t)||isNativeEditorAreaTable(t)||(isNativeFamilyRoomAreaTable(t)||(isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t)))||[0x5b590c,0x5b7c54,0x5b5a7c].includes(t?.address);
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
 function modifier(receiver,table,slot,...args){if(slot===8&&editorListener(table))return editorRegion(receiver,args[0]>>>0);return call('invokeUnknownNativeAreaPermissionModifierVirtual',receiver,table,slot,...args);}
 return{invoke,modifier};
}
