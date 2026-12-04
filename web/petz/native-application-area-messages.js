import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeApplicationUpdate} from './native-application-update.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
// Area4ad4d0, DownloadArea4b0b60, ScreenSaver4b29c0 and Transitory4b23b0.
// Unrecovered message-specific children stay explicit; unrelated messages
// return the original zero without pretending those children ran.
export function createNativeApplicationAreaMessages(world){
 const fail=n=>{throw Error(`Native Area window messages require ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},shell=()=>call('getShlGlobals'),nil=x=>x===null||x===0;
 const byte=(area,offset,value)=>{const b=nativeRuntimeMemoryFor(area)?.bytes(area);if(!b)fail('shared Area bytes');if(value===undefined)return b[offset];b[offset]=value;};
 const result=(output,value)=>{if(output?.field0!==undefined)output.field0=value;else{const b=nativeRuntimeMemoryFor(output)?.bytes(output)??output;if(!(b instanceof Uint8Array)||b.length<4)fail('LRESULT storage');new DataView(b.buffer,b.byteOffset,4).setInt32(0,value,true);}};
 function invoke(area,slot,hwnd,message,wParam,lParam,output){if(slot!==0x88)fail('Area message slot88');const table=area?.field0;
  if(table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib||table===NATIVE_SPECIAL_AREA_TABLES.fullscreen)return 0;
  if(isNativePlaypenAreaTable(table))return 0; //Petz 4's Playpen 4acca0 keeps its window place on WM_WINDOWPOSCHANGED; the port keeps none
  if(table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))||isNativeEditorAreaTable(table)){
   if(message===0x47&&area===world.global66a820&&hwnd===shell().field540){if(world.invokeNativeAreaWindowMessageVirtual===undefined)createNativeAreaActivation(world).checkWindowChanges(area,world.global66a0c8,hwnd,message,wParam,lParam);else call('invokeNativeAreaWindowMessageVirtual',area,table,0x6c,world.global66a0c8,hwnd,message,wParam,lParam);} //4b0b60 -> Area::RealCheckForWindowChanges 4aee50
   return 0;
  }
  if(table===NATIVE_SPECIAL_AREA_TABLES.transitory){
   if(area!==world.global66a820||hwnd!==shell().field540)return 0;
   // The installed overlay stays visible when a click through its backdrop activates another app.
   // Ordinary application activation still handles keyboard capture, cursor state and background audio.
   if(message===0x1c&&!wParam&&!world.desktopSceneAvailable){world.global66a138=1;call('showWindow',shell().field540,7);byte(area,0xaf8,1);world.global66a138=0;}
   else if(message===0x46&&byte(area,0xaf8)){byte(area,0xaf8,0);createNativeApplicationUpdate(world).acquireDisplay();if(world.desktopSceneAvailable){
     const stage=world.global668e30,bytes=nativeRuntimeMemoryFor(stage).bytes(stage);
     bytes[0x10]=1;bytes[0x11]=1;
    }else{const mode=call('invokeNativeAreaWindowMessageVirtual',area,table,0x54);call('nativeAreaWindowMessage48df00',world.global668e30,mode);}createNativeApplicationUpdate(world).releaseDisplay();}
   return 0;
  }
  if(table===NATIVE_SPECIAL_AREA_TABLES.screenSaver){
   if(message===0x857&&(wParam>>>16)===0x84a5){call('nativeAreaWindowMessage4b2b40',area,hwnd,wParam,lParam);return 1;}
   if(message===2&&hwnd===area.fieldb0c){area.fieldb0c=null;return 1;}
   if(message===0x85b&&(wParam>>>0)===0x84a50000){byte(area,0xb24);shell().field368;area.fieldb20;result(output,Number((byte(area,0xb24)!==0&&area.fieldb20!==shell().field368)||shell().flag29!==0));return 1;}
   if(message===0x85c&&(wParam>>>0)===0x84a50000){call('nativeAreaWindowMessage47a3a0',call('getNativeShellGlobalStorage').global668a84);return 1;}
   if(!nil(shell())&&shell().flag2b){
    if(world.nativeAreaWindowMessage4b3000!==undefined)return call('nativeAreaWindowMessage4b3000',area,hwnd,message,wParam,lParam,output);
    if(message===0x859&&(wParam>>>0)===0x84a50000){world.global66a1b0=1;call('setForegroundWindow',hwnd);return 1;}
    if(message===0x112&&wParam===0xf140)return 1;
    // Standalone presentation: the desktop saver host owns wake input; normal
    // paints use the same game canvas and composed stage as the main window.
   }
   return 0;
  }
  fail('canonical Area table');
 }
 return{invoke};
}
