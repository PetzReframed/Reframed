import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';

export const NATIVE_EDITOR_SCENE_NAME_DIALOG=Object.freeze({address:0x100173b0});
// Editor.env DialogProc100173b0 casts g_PlaysceneEditor and forwards to10010430.
// Validation belongs to Save10010550: this dialog accepts even another invalid name.
export function createNativeEditorSceneName(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Editor scene name requires ${name}.`);return world[name](...args);};
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const text=p=>{const b=bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 function* showTask(area,id,param){const h=nativeRuntimeMemoryFor(area);return yield Object.freeze({kind:'dialog',module:call('getShlGlobals').field518,id,parent:h.readPointer(area,0xf60),procedure:NATIVE_EDITOR_SCENE_NAME_DIALOG,param});}
 function procedure(hwnd,message,wParam,lParam){const area=world.global66a800,h=nativeRuntimeMemoryFor(area);
  if(!h)throw Error('Native Editor scene name requires g_PlaysceneEditor.');
  if((message>>>0)===0x110){
   if(lParam){const control=call('getDlgItem',hwnd,0x562),prompt=new Uint8Array(call('getWindowTextLengthA',control)+1);call('getDlgItemTextA',hwnd,0x562,prompt,prompt.length);call('setDlgItemTextA',hwnd,0x562,ansi(text(prompt).replace('%s',text(h.readPointer(area,0xfb0)))));call('setDlgItemTextA',hwnd,0x4f5,h.readPointer(area,0xdbc));}
   call('sendDlgItemMessageA',hwnd,0x4f5,0xb1,0,-1);call('setFocus',call('getDlgItem',hwnd,0x4f5));return 0;
  }
  if((message>>>0)===0x111){
   if((wParam>>>0)===1){const v=createNativeHeapRecordViews(h,area);v.pointers.add(0xdbc);(world.readNativeEditorDialogString491360??createNativeEditorAreaExit(world).readDialogString)(v.record(0xdbc,4),hwnd,0x4f5);call('endDialog',hwnd,1);}
   else if((wParam>>>0)===2)call('endDialog',hwnd,2);
  }
  return 0;
 }
 return{showTask,procedure};
}
