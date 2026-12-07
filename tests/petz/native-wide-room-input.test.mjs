import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createNativeApplicationPopup} from '../../web/petz/native-application-popup.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
test('queued Case menus add window position, client inset and room origin once',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const windows=createBrowserWindowPlatform(heap),hwnd={},menu={};
 const rect={left:35,top:45,right:1435,bottom:845};
 windows.bindWindow(hwnd,{element:{style:{}},rect,viewport:()=>rect,repaint:()=>{},
  clientInsets:()=>({left:3,top:25,right:3,bottom:3})});
 const record=heap.registerStackStorage(new Uint8Array(20));
 const buffer=heap.registerStackStorage(new Uint8Array(8)),d=new DataView(buffer.buffer,buffer.byteOffset,8);
 new DataView(record.buffer,record.byteOffset,20).setInt32(0,9,true);heap.writePointer(record,4,menu);
 const shell={field540:hwnd,field2bc:448,field2c0:0,field274:0,flag50c:1};
 let placed;
 const world={getShlGlobals:()=>shell,
  showNativeBrowserPopup407cc0:(_owner,_menu,_flags,x,y)=>{placed={x,y};}};
 d.setInt32(0,130,true);d.setInt32(4,180,true);
 windows.hostServices.clientToScreen(hwnd,buffer);
 shell.field504=d.getInt32(0,true);shell.field508=d.getInt32(4,true);
 createNativeApplicationPopup(world).show({},record);
 assert.deepEqual(placed,{x:616,y:250});
 heap.releaseStackStorage(buffer);heap.releaseStackStorage(record);
});
