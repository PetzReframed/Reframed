import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {NATIVE_PLAYPEN_AREA_TABLES} from './native-playpen-area-tables.js';
// Area/Crib and the three special Areas inherit ShowWind4ae970..4ae9a6, as the port's Playpen does.
// The ShowWindow import is captured before its first call; globals are live.
export function createNativeApplicationSceneWindow(world){
 function invoke(area,slot){
  if(slot===0x108&&(area?.field0===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(area?.field0)||(isNativeFamilyRoomAreaTable(area?.field0)||(isNativeNurseryAreaTable(area?.field0)||isNativeSceneAreaTable(area?.field0)))||isNativeEditorAreaTable(area?.field0)))return createNativeAreaActivation(world).showWindow();
  if(slot!==0x108||![NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib,...['screenSaver','fullscreen','transitory'].map(k=>NATIVE_SPECIAL_AREA_TABLES[k]),NATIVE_PLAYPEN_AREA_TABLES.root].includes(area?.field0))throw Error('Native Application scene window requires recovered canonical Area +108.');
  if(typeof world.showWindow!=='function'||typeof world.updateWindow!=='function'||typeof world.getShlGlobals!=='function')throw Error('Native Application scene window requires Win32 window services.');
  const call=(fn,...args)=>{const value=fn.call(world,...args);if(value?.then)throw Error('Native Application scene window requires synchronous service.');return value;};
  const first=call(world.getShlGlobals).field540,show=world.showWindow;call(show,first,5);const current=call(world.getShlGlobals).field540;call(world.updateWindow,current);
  if(world.global6587fc===undefined)throw Error('Native Application scene window requires global6587fc.');call(show,world.global6587fc,0);
 }
 return{invoke};
}
