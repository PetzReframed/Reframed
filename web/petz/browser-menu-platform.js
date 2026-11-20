import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeAnsiText} from './native-ansi-text.js';
// Owned popup-menu data. Insertion snapshots ANSI labels; bitmap handles remain
// borrowed. Rendering/command dispatch can consume items without retaining the
// native caller's temporary MENUITEMINFOA storage.
export function createBrowserMenuPlatform(){
 const menus=new Map();let next=1;
 function createPopupMenu(){const handle=Object.freeze({menu:next++});menus.set(handle,[]);return handle;}
 function destroyMenu(handle){if(!menus.has(handle))return 0;menus.delete(handle);return 1;}
 function insertMenuItemA(handle,item,byPosition,raw){const items=menus.get(handle);if(!items)return 0;const heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Browser menu requires native MENUITEMINFOA storage.');const bytes=heap.bytes(raw,0,44),view=new DataView(bytes.buffer,bytes.byteOffset,44);if(view.getUint32(0,true)!==44)throw Error('Browser menu requires 44-byte MENUITEMINFOA.');const mask=view.getUint32(4,true);if(mask&~0x3b)throw Error('Browser menu requires supported MENUITEMINFOA fields.');const at=byPosition?Math.min(item>>>0,items.length):items.findIndex(row=>row.id===(item>>>0));if(at<0)return 0;let text='';if(mask&0x10){const pointer=heap.readPointer(raw,36);if(pointer!==null&&pointer!==0){const b=heap.bytes(pointer),end=b.indexOf(0);if(end<0)throw Error('Browser menu requires terminated ANSI text.');text=nativeAnsiText(b.subarray(0,end));}}items.splice(at,0,Object.freeze({id:mask&2?view.getUint32(16,true):0,type:mask&0x10?view.getUint32(8,true):0,state:mask&1?view.getUint32(12,true):0,text,submenu:mask&4?heap.readPointer(raw,20):null,checkedBitmap:mask&8?heap.readPointer(raw,24):null,uncheckedBitmap:mask&8?heap.readPointer(raw,28):null,data:mask&0x20?view.getUint32(32,true):0}));return 1;}
 return{items:handle=>menus.has(handle)?menus.get(handle).slice():null,diagnostics:()=>({menus:menus.size}),hostServices:{createPopupMenu,destroyMenu,insertMenuItemA}};
}
