import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeSceneAreaTable,nativeSceneExtendsWorldTop} from './native-scene-area-tables.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {createNativeWildWestAreaLifecycle} from './native-wild-west-area-lifecycle.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';

// Area +f0 GetWorldBoundary: how far outside the window a sprite of this room may be. This is the one place
// that answers it; the toy physics dispatcher, the playpen clip, and every scene's own virtual dispatcher ask here.
// - base: Area::GetWorldBoundary 4aeab0 copies the shell's client RECT (+2ac left, +2b0 top, +2b4 right, +2b8
//   bottom) and moves every edge 200 further out. The exe's Area, Crib and DownloadArea, the Family Room, Fantasy
//   Castle, Haunted Mansion, Kitchen, Nursery and Salon keep it.
// - Nine modules call 4aeab0 and raise the top by another 1,000: Adoption Center 100031e0, Arabia 10001850,
//   AsianTemple 10002540, Back Yard 100029c0, Beach 10002cb0, Circus 10003330, Editor 1000f010, Snow Scene
//   10002cb0, South Seas 10001a70.
// - Wild West.env 100055f0 calls 4aeab0, raises the top by 1,000 and moves each side another 200 out. That body
//   is the Wild West lifecycle's boundary(); it calls base() here directly, as the original calls 4aeab0.
export function createNativeAreaWorldBoundary(world){
 function client(){if(typeof world.getShlGlobals!=='function')throw Error('Native Area world boundary requires getShlGlobals.');const r=world.getShlGlobals().field2ac;return{left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom};}
 // rect: the client rectangle with named edges, when the caller has already read it.
 function base(out,rect=client()){out.field0=(rect.left-200)|0;out.field8=(rect.right+200)|0;out.field4=(rect.top-200)|0;out.fieldc=(rect.bottom+200)|0;return out;}
 function invoke(area,table,out,rect){
  if((table===NATIVE_SPECIAL_AREA_TABLES.screenSaver||table===NATIVE_SPECIAL_AREA_TABLES.transitory))return base(out,rect);
  if(isNativePlaypenAreaTable(table))return base(out,rect); //the port's Playpen keeps Area's 4aeab0
  if(isNativeWildWestAreaTable(table))return createNativeWildWestAreaLifecycle(world).boundary(area,out,rect);
  if(isNativeAdoptionAreaTable(table)||isNativeEditorAreaTable(table)||nativeSceneExtendsWorldTop(table)){base(out,rect);out.field4=(out.field4-1000)|0;return out;}
  if(table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib||table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeFamilyRoomAreaTable(table)||isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))return base(out,rect);
  throw Error('Native Area world boundary requires a known Area table.');
 }
 return{base,invoke};
}
