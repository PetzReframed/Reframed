import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeNightLightTable} from './native-toy-night-light.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';

// The Physical byte distinguishes a hanging decoration from a loose toy.
// Tree ornaments and things being carried belong to their own hosts.
export function isMountedWallDecoration(s){
 if(s.flag3669!==0||s.field3c38)return false;
 const kind=nativeFamilyRoomToyKind(s.field0);
 return kind==='clock'||isNativePictureFrameTable(s.field0)||
  ((kind==='xmaslight'||kind==='xmasornament')&&!s.flag3c6c);
}

// Keep the original Host row and rectangle. Unavailable sprites would also
// disappear from saves, so omit these only from interaction and drawing.
const hidden=new WeakMap();
export function hiddenWallDecoration(actor){
 const area=hidden.get(actor);
 if(!area)return false;
 if(actor.execution.field3b64===area&&isMountedWallDecoration(actor.execution))return true;
 hidden.delete(actor);
 return false;
}

function fits(world,area,s){
 const {left,top,right,bottom}=world.getShlGlobals().field2ac;
 if(s.field140<left||s.field144<top||s.field148>right||s.field14c>bottom)return false;
 // Night lights mount at outlets. Custom room predicates own their own
 // placement rules and can have side effects when called.
 if(isNativeNightLightTable(s.field0))return true;
 const wall=createNativeAreaPermissions(world).invoke(area,area.field0,0xb0,3);
 if(wall.field2c)return true;
 let remaining=(s.field148-s.field140)*(s.field14c-s.field144);
 for(let i=0;i<wall.field4;i++){
  const bytes=nativeRuntimeMemoryFor(wall.field0).bytes(wall.field0,i*16,16);
  const r=new DataView(bytes.buffer,bytes.byteOffset,16);
  const width=Math.min(s.field148,r.getInt32(8,true))-Math.max(s.field140,r.getInt32(0,true));
  const height=Math.min(s.field14c,r.getInt32(12,true))-Math.max(s.field144,r.getInt32(4,true));
  if(width>0&&height>0)remaining-=width*height;
  if(remaining<=0)return true;
 }
 return false;
}

// Recheck after entry, viewport changes and installation of extended walls.
// A window can occupy what was bare wallpaper in the other room set.
export function refreshWallDecorations(world,area){
 if(!area?.field114||!(area.field66c>3)||isNativePlaypenAreaTable(area.field0))return;
 const heap=nativeRuntimeMemoryFor(area.field110);
 if(!heap)return;
 for(let i=0;i<area.field114;i++){
  const actor=heap.readPointer(area.field110,i*4),s=actor?.execution;
  if(!s||!isMountedWallDecoration(s)||s.field3b64!==area)continue;
  const show=fits(world,area,s);
  if(show===!hidden.has(actor))continue;
  if(show)hidden.delete(actor);else hidden.set(actor,area);
  s.flag137=1;s.flag13c=1;
  if(world.global668e30)world.global668e30.flag10=1;
 }
}
